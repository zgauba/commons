-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CMP-c1 — residents report the status of every place, courts included. Contract docs/plans/CMP-c-contract.md, rows 1 to 8;
-- plan docs/plans/CMP-plan.md, section 4.
--
-- 1. jc_place_reports: the kind `not_open` ("Not open yet"); `superseded` = it no longer counts: that home has
--    answered again since, or neighbours changed the status against it.
--    jc_places.facility_id: a court's row. It holds only the status and what reports hang on; name, kind and pin are read from
--    Bookings (jc_facilities). Made at the first report or when an admin sets the status; never shown as a place of its own.
-- 2. Helpers, callable by no client role: jc_place_courts (the published courts as places, while Bookings is on),
--    jc_places_shown (places and courts, for the lists), jc_court_row (makes a court's row), jc_place_votes (the answers that
--    count), jc_place_report_any (the rules, for a place or a court).
-- 3. Rules changed: no 30-day limit per place. Each home's latest answer counts; one home alone changes nothing, and a
--    home counts only while someone who lived there when it answered still does. Two "Not open
--    yet" on an Open place -> Not confirmed and Places to Check. 20 reports a day per home, places and courts together, stays.
-- 4. New for signed-in members: jc_court_report (as jc_place_report), jc_admin_court_status_set (Community admins).
-- 5. New bodies, same signatures: jc_place_json, jc_places_list, jc_place_report, jc_admin_places_list, jc_admin_place_save,
--    jc_admin_place_remove, jc_admin_place_check. From 20261221130000, the only migration that defines them.
-- 6. EXISTING ROWS: where a home had answered about the same place more than once, only its latest answer keeps counting; the
--    earlier ones are marked `superseded` and lose their note. No place's status changes, no row is deleted.
-- records_retention, Bookings' functions, cron and triggers are not touched.
-- Rollback: tests/sql/rollback/20270102100000_cmp_c1_reports.down.sql

set local lock_timeout = '5s';

-- ---------- 1. tables ----------
alter table public.jc_place_reports drop constraint jc_place_reports_kind_check;
alter table public.jc_place_reports add constraint jc_place_reports_kind_check
  check (kind in ('open', 'temp_closed', 'closed_good', 'never', 'not_open', 'details', 'pin'));
alter table public.jc_place_reports add column superseded boolean not null default false;
-- what homes had already sent, by the rule new reports follow (jc_place_report_any)
update public.jc_place_reports r
   set superseded = true, to_check = r.to_check and r.kind = 'temp_closed', note = null
  from (select id, row_number() over (partition by place_id, home_id, case when kind in ('details', 'pin') then kind else 'status' end
                                      order by created_at desc, id desc) nth
          from public.jc_place_reports) x
 where x.id = r.id and x.nth > 1;

alter table public.jc_places add column facility_id uuid;
alter table public.jc_places add constraint jc_places_facility_key unique (facility_id);
alter table public.jc_places add constraint jc_places_facility_fkey
  foreign key (facility_id, community_id) references public.jc_facilities (id, community_id) on delete cascade;
alter table public.jc_places add constraint jc_places_court_not_coming check (facility_id is null or status <> 'coming');

-- ---------- 2. helpers (no client role) ----------
-- Every published court of the community as a place, while Bookings is on; none while it is off. A court nobody has reported is
-- Open and has no id. `kind` is Bookings' own (tennis, basketball, football).
create function public.jc_place_courts(p_comm text) returns setof public.jc_places
language sql stable set search_path = public, pg_temp
as $$
  select r.*
    from jc_facilities f
    join jc_communities c on c.id = f.community_id and coalesce((c.modules -> 'bookings' ->> 'enabled')::boolean, false)
    left join jc_places p on p.facility_id = f.id
   cross join lateral jsonb_populate_record(null::jc_places, jsonb_build_object(
           'id', p.id, 'community_id', f.community_id, 'grp', 'sport', 'kind', f.kind, 'name_en', f.name_en, 'name_ar', f.name_ar,
           'note_en', f.location_note, 'lat', f.lat, 'lng', f.lng, 'status', coalesce(p.status, 'open'),
           'status_at', p.status_at, 'checked_at', p.checked_at, 'created_at', p.created_at, 'updated_at', p.updated_at,
           'updated_by', p.updated_by, 'facility_id', f.id)) r
   where f.community_id = p_comm and f.status = 'published';
$$;

-- What the lists show: the community's own places, and its courts.
create function public.jc_places_shown(p_comm text) returns setof public.jc_places
language sql stable set search_path = public, pg_temp
as $$
  select * from jc_places where community_id = p_comm and facility_id is null
  union all
  select * from jc_place_courts(p_comm);
$$;

-- The row a court's status and reports hang on. The name is only a filler: it is never read.
create function public.jc_court_row(p_facility uuid, p_comm text) returns void
language sql set search_path = public, pg_temp
as $$
  insert into jc_places (community_id, grp, kind, name_en, status, status_at, facility_id)
  values (p_comm, 'sport', 'court', 'court', 'open', clock_timestamp(), p_facility)
  on conflict (facility_id) do nothing;
$$;

-- The answers about a place's status that count: each home's latest, given since the status last changed (p_since) and within
-- 180 days, while someone who already lived in that home when it was given still does. So one person who moves from one home
-- number to the next is still one home, and a new family doesn't bring back what the one before it said.
create function public.jc_place_votes(p_place uuid, p_since timestamptz) returns setof public.jc_place_reports
language sql stable set search_path = public, pg_temp
as $$
  select r.* from jc_place_reports r
   where r.place_id = p_place and r.kind in ('open', 'temp_closed', 'not_open') and not r.superseded
     and r.created_at >= p_since and r.created_at > now() - interval '180 days'
     and exists (select 1 from jc_home_members m where m.home_id = r.home_id and m.joined_at <= r.created_at);
$$;

create or replace function public.jc_place_json(p public.jc_places, p_admin boolean, p_home uuid, p_tz text) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  with r as (
    select kind, count(distinct home_id) n, max(created_at) last_at
      from jc_place_votes(p.id, p.status_at)   -- CMP-c: each home's latest answer
     group by kind)
  select jsonb_build_object(
           'id', p.id, 'group', p.grp, 'kind', p.kind, 'name_en', p.name_en, 'name_ar', p.name_ar,
           'note_en', p.note_en, 'note_ar', p.note_ar, 'lat', p.lat, 'lng', p.lng, 'status', p.status,
           'checked', to_char(p.checked_at at time zone p_tz, 'YYYY-MM'),
           'open_count', coalesce((select n from r where kind = 'open'), 0),
           'open_last', (select (last_at at time zone p_tz)::date from r where kind = 'open'),
           'closed_count', coalesce((select n from r where kind = 'temp_closed'), 0),
           'closed_last', (select (last_at at time zone p_tz)::date from r where kind = 'temp_closed'),
           'notopen_count', coalesce((select n from r where kind = 'not_open'), 0),                          -- CMP-c
           'notopen_last', (select (last_at at time zone p_tz)::date from r where kind = 'not_open'),        -- CMP-c
           'court', p.facility_id,                        -- CMP-c: the court's id in Bookings; null on a place
           'again_on', null)                              -- CMP-c: no limit per place; the key stays for pages from before
         || case when p_admin then jsonb_build_object(
                   'source', p.source, 'evidence', p.evidence, 'ref', p.ref, 'status_at', p.status_at,
                   'checked_at', p.checked_at, 'created_at', p.created_at, 'updated_at', p.updated_at)
                 else '{}'::jsonb end;
$$;

-- One home's report on a place (p_place) or a court (p_facility): exactly one of the two. Outcomes: opened, closed,
-- unconfirmed (the status changed) · checked ("open" on an Open one) · to_check (an admin decides) · counted.
create function public.jc_place_report_any(p_place uuid, p_facility uuid, p_kind text, p_note text,
                                           p_lat double precision, p_lng double precision) returns jsonb
language plpgsql set search_path = public, pg_temp
as $$
declare
  v_user uuid; v_comm text; v_home uuid; c record; pl public.jc_places; v_note text;
  n int; v_first timestamptz; v_outcome text := 'counted';
  c_status constant text[] := array['open', 'temp_closed', 'closed_good', 'never', 'not_open'];
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');
  if p_facility is not null then perform jc_module_on(v_comm, 'bookings'); end if;
  if v_home is null then raise exception 'NO_HOME'; end if;
  if p_kind is null or p_kind <> all (c_status || array['details', 'pin']) then
    raise exception 'BAD_FIELDS' using detail = 'kind';
  end if;
  v_note := jc_info_text(jsonb_build_object('note', p_note), 'note', 200, false);
  if v_note is not null and p_kind <> 'details' then raise exception 'BAD_FIELDS' using detail = 'note'; end if;
  if (p_kind = 'pin') <> (p_lat is not null and p_lng is not null) or (p_kind <> 'pin' and (p_lat is not null or p_lng is not null)) then
    raise exception 'BAD_FIELDS' using detail = 'pin';
  end if;
  select map_lat, map_lng, tz into c from jc_communities where id = v_comm;
  if p_kind = 'pin' and (p_lat not between -90 and 90 or p_lng not between -180 and 180
                         or jc_place_km(c.map_lat, c.map_lng, p_lat, p_lng) > 15) then
    raise exception 'BAD_FIELDS' using detail = 'pin';
  end if;
  -- one home at a time (the daily cap counts across places), then the place row (the two-home rule counts on it)
  perform pg_advisory_xact_lock(hashtextextended('jc_place_report:' || v_home::text, 0));
  if p_facility is not null then
    if not exists (select 1 from jc_place_courts(v_comm) x where x.facility_id = p_facility) then raise exception 'NOT_FOUND'; end if;
    perform jc_court_row(p_facility, v_comm);
    select * into pl from jc_places where facility_id = p_facility and community_id = v_comm for no key update;
  else
    select * into pl from jc_places where id = p_place and community_id = v_comm and facility_id is null for no key update;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  select count(*), min(created_at) into n, v_first from jc_place_reports
   where home_id = v_home and created_at > now() - interval '24 hours';
  if n >= 20 then
    raise exception 'RATE_LIMITED' using detail = to_char(((v_first + interval '24 hours') at time zone c.tz)::date, 'YYYY-MM-DD');
  end if;

  -- the home's latest answer counts: a status answer replaces its earlier one, a details or pin report its earlier one of
  -- that sort. Replaced reports are marked, not deleted (the daily stop counts them). One that only waits for an admin leaves
  -- Places to Check; temp_closed / not_open are there only once two homes agreed, and stay until an admin acts.
  -- A replaced note is gone: nobody will read it again. What a family said that lived here before is not this one's to replace
  update jc_place_reports
     set superseded = true, to_check = to_check and kind in ('temp_closed', 'not_open'), note = null
   where place_id = pl.id and home_id = v_home and not superseded
     and (kind = p_kind or (kind = any (c_status) and p_kind = any (c_status)))
     and created_at >= (select min(m.joined_at) from jc_home_members m where m.home_id = v_home);

  -- clock_timestamp: a report that waited on the place lock behind an admin's status change counts after it (review 5)
  insert into jc_place_reports (place_id, community_id, home_id, kind, note, lat, lng, to_check, created_at)
  values (pl.id, v_comm, v_home, p_kind, v_note,
          case when p_kind = 'pin' then round(p_lat::numeric, 6) end, case when p_kind = 'pin' then round(p_lng::numeric, 6) end,
          p_kind in ('closed_good', 'never', 'details', 'pin'), clock_timestamp());

  if p_kind in ('open', 'temp_closed', 'not_open') then
    -- two homes = the rule; v_first = the earliest of the answers that count
    select count(distinct home_id), min(created_at) into n, v_first from jc_place_votes(pl.id, pl.status_at) where kind = p_kind;
    if p_kind = 'open' then
      if pl.status = 'open' then
        update jc_places set checked_at = now() where id = pl.id;
        v_outcome := 'checked';
      elsif n >= 2 then
        -- updated_at moves so an admin's open edit form gets STALE instead of overwriting the flip (review 1)
        update jc_places set status = 'open', status_at = v_first, checked_at = now(), updated_at = clock_timestamp()
         where id = pl.id;
        v_outcome := 'opened';
      end if;
    elsif p_kind = 'not_open' then
      if n >= 2 and pl.status = 'open' then
        update jc_place_reports set to_check = true
         where id in (select x.id from jc_place_votes(pl.id, pl.status_at) x where x.kind = 'not_open');
        update jc_places set status = 'unconfirmed', status_at = v_first, updated_at = clock_timestamp() where id = pl.id;
        v_outcome := 'unconfirmed';
      end if;
    elsif n >= 2 and pl.status in ('open', 'unconfirmed', 'coming') then
      update jc_place_reports set to_check = true
       where id in (select x.id from jc_place_votes(pl.id, pl.status_at) x where x.kind = 'temp_closed');
      if pl.status = 'coming' then
        v_outcome := 'to_check';
      else
        update jc_places set status = 'closed_now', status_at = v_first, updated_at = clock_timestamp() where id = pl.id;
        v_outcome := 'closed';
      end if;
    end if;
    -- status_at is when the first of the agreeing homes said it, so that their answers still count. Other answers given in between
    -- are from before the change as well: they stop counting (contract row 2)
    if v_outcome in ('opened', 'closed', 'unconfirmed') then
      update jc_place_reports set superseded = true
       where place_id = pl.id and kind in ('open', 'temp_closed', 'not_open') and kind <> p_kind and not superseded;
    end if;
  else
    v_outcome := 'to_check';
  end if;

  if p_facility is not null then select * into pl from jc_place_courts(v_comm) x where x.facility_id = p_facility;
  else select * into pl from jc_places where id = pl.id; end if;
  return jsonb_build_object('place', jc_place_json(pl, false, v_home, c.tz), 'outcome', v_outcome);
end;
$$;

revoke all on function public.jc_place_courts(text), public.jc_places_shown(text), public.jc_court_row(uuid, text),
  public.jc_place_votes(uuid, timestamptz), public.jc_place_report_any(uuid, uuid, text, text, double precision, double precision) from public, anon, authenticated, service_role;

-- ---------- 3. residents ----------
create or replace function public.jc_places_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_tz text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');
  select tz into v_tz from jc_communities where id = v_comm;
  return coalesce((
    select jsonb_agg(jc_place_json(p, false, v_home, v_tz) order by p.grp, p.name_en, p.id)
      from jc_places_shown(v_comm) p), '[]'::jsonb);
end;
$$;

create or replace function public.jc_place_report(p_place uuid, p_kind text, p_note text, p_lat double precision,
                                                  p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  return jc_place_report_any(p_place, null, p_kind, p_note, p_lat, p_lng);   -- a court's row is NOT_FOUND here
end;
$$;

create function public.jc_court_report(p_facility uuid, p_kind text, p_note text, p_lat double precision,
                                       p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  return jc_place_report_any(null, p_facility, p_kind, p_note, p_lat, p_lng);
end;
$$;

-- ---------- 4. community admins ----------
create or replace function public.jc_admin_places_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_tz text;
begin
  v_comm := jc_assert_admin('community');
  select tz into v_tz from jc_communities where id = v_comm;
  return jsonb_build_object(
    'places', coalesce((select jsonb_agg(jc_place_json(p, true, null, v_tz) order by p.grp, p.name_en, p.id)
                          from jc_places_shown(v_comm) p), '[]'::jsonb),
    'checks', coalesce((
      select jsonb_agg(jsonb_build_object('place', i.place_id, 'kind', i.kind, 'report', i.report, 'homes', i.homes,
                                          'last', (i.last_at at time zone v_tz)::date, 'note', i.note,
                                          'lat', i.lat, 'lng', i.lng) order by i.last_at desc, i.report)
        from (select r.place_id, r.kind, (array_agg(r.id order by r.created_at desc, r.id))[1] report,
                     -- CMP-c: as jc_place_votes, so one person who moved is one home; never 0, the item is there
                     greatest(1, count(distinct r.home_id) filter (where exists (
                       select 1 from jc_home_members m where m.home_id = r.home_id and m.joined_at <= r.created_at))) homes, max(r.created_at) last_at,
                     max(r.note) note, max(r.lat) lat, max(r.lng) lng
                from jc_place_reports r
               where r.community_id = v_comm and r.to_check
                 -- CMP-c: a court's items show only while the court does
                 and r.place_id in (select x.id from jc_places_shown(v_comm) x)
               group by r.place_id, r.kind, case when r.kind in ('details', 'pin') then r.id end) i), '[]'::jsonb),
    'stale', coalesce((select jsonb_agg(p.id order by coalesce(p.checked_at, p.status_at), p.id)
                         from jc_places_shown(v_comm) p
                        where p.status = 'open' and (p.facility_id is null or p.checked_at is not null)   -- CMP-c: a court nobody has checked has no date
                          and coalesce(p.checked_at, p.status_at) < now() - interval '6 months'), '[]'::jsonb));
end;
$$;

create or replace function public.jc_admin_place_save(p_id uuid, p_place jsonb, p_seen timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; f jsonb; pl public.jc_places; n int;
begin
  v_comm := jc_assert_admin('community');
  f := jc_place_fields(p_place, v_comm);
  if p_id is null then
    -- the community row lock serialises creates, so two admins can't both pass the cap (NO KEY UPDATE: R6a review M2)
    perform 1 from jc_communities where id = v_comm for no key update;
    select count(*) into n from jc_places where community_id = v_comm and facility_id is null;
    if n >= 1000 then raise exception 'TOO_MANY'; end if;
    if f ->> 'ref' is not null and exists (select 1 from jc_places where community_id = v_comm and ref = f ->> 'ref') then
      raise exception 'BAD_FIELDS' using detail = 'ref';
    end if;
    pl := jc_place_write(v_comm, null, f, false);
  else
    select * into pl from jc_places where id = p_id and community_id = v_comm and facility_id is null for no key update;   -- CMP-c: a court is edited in Bookings
    if not found then raise exception 'NOT_FOUND'; end if;
    -- compared to the millisecond: a browser Date keeps milliseconds only (R6a review M3)
    if p_seen is null or date_trunc('milliseconds', pl.updated_at) is distinct from date_trunc('milliseconds', p_seen) then
      raise exception 'STALE';
    end if;
    if f ->> 'ref' is not null and exists (select 1 from jc_places where community_id = v_comm and ref = f ->> 'ref'
                                                                      and id <> p_id) then
      raise exception 'BAD_FIELDS' using detail = 'ref';
    end if;
    pl := jc_place_write(v_comm, p_id, f, false);
  end if;
  perform jc_admin_log_add(v_comm, 'place_save', jsonb_build_object('place', pl.id));
  return jc_place_json(pl, true, null, (select tz from jc_communities where id = v_comm));
end;
$$;

create or replace function public.jc_admin_place_remove(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  delete from jc_places where id = p_id and community_id = v_comm and facility_id is null;   -- CMP-c: a court is removed in Bookings
  if not found then raise exception 'NOT_FOUND'; end if;
  perform jc_admin_log_add(v_comm, 'place_remove', jsonb_build_object('place', p_id));
  return jsonb_build_object('removed', p_id);
end;
$$;

create or replace function public.jc_admin_place_check(p_place uuid, p_action text, p_report uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; pl public.jc_places; rp public.jc_place_reports;
begin
  v_comm := jc_assert_admin('community');
  select * into pl from jc_places where id = p_place and community_id = v_comm for no key update;
  if not found or (pl.facility_id is not null
                   and not exists (select 1 from jc_place_courts(v_comm) x where x.facility_id = pl.facility_id)) then
    raise exception 'NOT_FOUND';
  end if;
  select * into rp from jc_place_reports where id = p_report and place_id = p_place and to_check;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_action is null or not (
       (rp.kind = 'temp_closed' and p_action in ('keep_closed', 'reopen', 'dismiss'))
    or (rp.kind = 'not_open' and p_action in ('keep', 'reopen', 'dismiss'))   -- CMP-c
    or (rp.kind in ('closed_good', 'never') and p_action in ('keep', 'dismiss'))
    or (rp.kind = 'details' and p_action = 'dismiss')
    or (rp.kind = 'pin' and p_action in ('use_pin', 'keep_pin', 'dismiss'))) then
    raise exception 'BAD_FIELDS' using detail = 'action';
  end if;
  if p_action = 'reopen' then
    update jc_places set status = 'open', status_at = clock_timestamp(), checked_at = now(), updated_at = clock_timestamp(),
                         updated_by = auth.uid()
     where id = p_place;
  elsif p_action = 'use_pin' and pl.facility_id is not null then   -- CMP-c: a court's pin lives in Bookings
    update jc_facilities set lat = rp.lat, lng = rp.lng where id = pl.facility_id and community_id = v_comm;
  elsif p_action = 'use_pin' then
    update jc_places set lat = rp.lat, lng = rp.lng, updated_at = clock_timestamp(), updated_by = auth.uid()
     where id = p_place;
  end if;
  if rp.kind in ('details', 'pin') then
    delete from jc_place_reports where id = rp.id;
  else
    -- only what the admin saw: `report` is the item's latest report at list time; newer ones come back as a new item
    delete from jc_place_reports where place_id = p_place and kind = rp.kind and to_check and created_at <= rp.created_at;
  end if;
  perform jc_admin_log_add(v_comm, 'place_check', case when pl.facility_id is null then jsonb_build_object('place', p_place)
                                                       else jsonb_build_object('court', pl.facility_id, 'action', p_action) end);   -- use_pin changes Bookings
  if pl.facility_id is not null then select * into pl from jc_place_courts(v_comm) x where x.facility_id = pl.facility_id;
  else select * into pl from jc_places where id = p_place; end if;
  return jc_place_json(pl, true, null, (select tz from jc_communities where id = v_comm));
end;
$$;

-- Set a published court's status by hand, also one nobody has reported. Reports from before a change stop counting.
create function public.jc_admin_court_status_set(p_facility uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; pl public.jc_places;
begin
  v_comm := jc_assert_admin('community');
  if p_status is null or p_status not in ('open', 'unconfirmed', 'closed_now') then
    raise exception 'BAD_FIELDS' using detail = 'status';
  end if;
  if not exists (select 1 from jc_place_courts(v_comm) x where x.facility_id = p_facility) then raise exception 'NOT_FOUND'; end if;
  perform jc_court_row(p_facility, v_comm);
  perform 1 from jc_places where facility_id = p_facility and community_id = v_comm for no key update;   -- a report on its way goes first
  update jc_places
     set status_at = case when status <> p_status then clock_timestamp() else status_at end,
         status = p_status,
         checked_at = case when p_status = 'open' then now() else checked_at end,
         updated_at = clock_timestamp(), updated_by = auth.uid()
   where facility_id = p_facility and community_id = v_comm;
  perform jc_admin_log_add(v_comm, 'court_status', jsonb_build_object('court', p_facility, 'status', p_status));
  select * into pl from jc_place_courts(v_comm) x where x.facility_id = p_facility;
  return jc_place_json(pl, true, null, (select tz from jc_communities where id = v_comm));
end;
$$;

revoke all on function public.jc_court_report(uuid, text, text, double precision, double precision),
  public.jc_admin_court_status_set(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.jc_court_report(uuid, text, text, double precision, double precision),
  public.jc_admin_court_status_set(uuid, text) to authenticated;
