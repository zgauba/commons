-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Undo of 20270102100000_cmp_c1_reports.sql: the seven functions as they were before it; its five helpers and two functions go.
-- Undo the app's pull request (CMP-c2) first: it calls jc_court_report.
-- DELETES ROWS: what residents said about courts, courts' statuses, "Not open yet" reports and replaced reports. Notes and older answers that the migration
-- retired do not come back. Places and their statuses stay as they are now. The 30-day limit per place is back.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20270102100000';

set local lock_timeout = '5s';

drop function public.jc_admin_court_status_set(uuid, text);
drop function public.jc_court_report(uuid, text, text, double precision, double precision);

create or replace function public.jc_place_json(p public.jc_places, p_admin boolean, p_home uuid, p_tz text) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  with r as (
    select kind, count(distinct home_id) n, max(created_at) last_at
      from jc_place_reports
     where place_id = p.id and kind in ('open', 'temp_closed')
       and created_at >= p.status_at and created_at > now() - interval '180 days'
     group by kind)
  select jsonb_build_object(
           'id', p.id, 'group', p.grp, 'kind', p.kind, 'name_en', p.name_en, 'name_ar', p.name_ar,
           'note_en', p.note_en, 'note_ar', p.note_ar, 'lat', p.lat, 'lng', p.lng, 'status', p.status,
           'checked', to_char(p.checked_at at time zone p_tz, 'YYYY-MM'),
           'open_count', coalesce((select n from r where kind = 'open'), 0),
           'open_last', (select (last_at at time zone p_tz)::date from r where kind = 'open'),
           'closed_count', coalesce((select n from r where kind = 'temp_closed'), 0),
           'closed_last', (select (last_at at time zone p_tz)::date from r where kind = 'temp_closed'),
           'again_on', (select ((max(created_at) + interval '30 days') at time zone p_tz)::date
                          from jc_place_reports
                         where place_id = p.id and home_id = p_home and created_at > now() - interval '30 days'
                        having count(*) > 0))
         || case when p_admin then jsonb_build_object(
                   'source', p.source, 'evidence', p.evidence, 'ref', p.ref, 'status_at', p.status_at,
                   'checked_at', p.checked_at, 'created_at', p.created_at, 'updated_at', p.updated_at)
                 else '{}'::jsonb end;
$$;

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
      from jc_places p where p.community_id = v_comm), '[]'::jsonb);
end;
$$;

create or replace function public.jc_place_report(p_place uuid, p_kind text, p_note text, p_lat double precision,
                                       p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid; v_comm text; v_home uuid; c record; pl public.jc_places; v_note text; v_last timestamptz;
  n int; v_first timestamptz; v_outcome text := 'counted';
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');
  if v_home is null then raise exception 'NO_HOME'; end if;
  if p_kind is null or p_kind not in ('open', 'temp_closed', 'closed_good', 'never', 'details', 'pin') then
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
  select * into pl from jc_places where id = p_place and community_id = v_comm for no key update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select max(created_at) into v_last from jc_place_reports
   where place_id = p_place and home_id = v_home and created_at > now() - interval '30 days';
  if v_last is not null then
    raise exception 'RATE_LIMITED' using detail = to_char(((v_last + interval '30 days') at time zone c.tz)::date, 'YYYY-MM-DD');
  end if;
  select count(*), min(created_at) into n, v_first from jc_place_reports
   where home_id = v_home and created_at > now() - interval '24 hours';
  if n >= 20 then
    raise exception 'RATE_LIMITED' using detail = to_char(((v_first + interval '24 hours') at time zone c.tz)::date, 'YYYY-MM-DD');
  end if;

  -- clock_timestamp: a report that waited on the place lock behind an admin's status change counts after it (review 5)
  insert into jc_place_reports (place_id, community_id, home_id, kind, note, lat, lng, to_check, created_at)
  values (p_place, v_comm, v_home, p_kind, v_note,
          case when p_kind = 'pin' then round(p_lat::numeric, 6) end, case when p_kind = 'pin' then round(p_lng::numeric, 6) end,
          p_kind in ('closed_good', 'never', 'details', 'pin'), clock_timestamp());

  if p_kind in ('open', 'temp_closed') then
    -- the earliest report of each home that counts (at or after status_at, within 180 days); two homes = the rule
    select count(*), min(f) into n, v_first from (
      select min(created_at) f from jc_place_reports
       where place_id = p_place and kind = p_kind and created_at >= pl.status_at and created_at > now() - interval '180 days'
       group by home_id) h;
    if p_kind = 'open' then
      if pl.status = 'open' then
        update jc_places set checked_at = now() where id = p_place;
        v_outcome := 'checked';
      elsif n >= 2 then
        -- updated_at moves so an admin's open edit form gets STALE instead of overwriting the flip (review 1)
        update jc_places set status = 'open', status_at = v_first, checked_at = now(), updated_at = clock_timestamp()
         where id = p_place;
        v_outcome := 'opened';
      end if;
    elsif n >= 2 and pl.status in ('open', 'unconfirmed', 'coming') then
      update jc_place_reports set to_check = true
       where place_id = p_place and kind = 'temp_closed' and created_at >= pl.status_at
         and created_at > now() - interval '180 days' and not to_check;
      if pl.status = 'coming' then
        v_outcome := 'to_check';
      else
        update jc_places set status = 'closed_now', status_at = v_first, updated_at = clock_timestamp() where id = p_place;
        v_outcome := 'closed';
      end if;
    end if;
  else
    v_outcome := 'to_check';
  end if;

  select * into pl from jc_places where id = p_place;
  return jsonb_build_object('place', jc_place_json(pl, false, v_home, c.tz), 'outcome', v_outcome);
end;
$$;

create or replace function public.jc_admin_places_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_tz text;
begin
  v_comm := jc_assert_admin('community');
  select tz into v_tz from jc_communities where id = v_comm;
  return jsonb_build_object(
    'places', coalesce((select jsonb_agg(jc_place_json(p, true, null, v_tz) order by p.grp, p.name_en, p.id)
                          from jc_places p where p.community_id = v_comm), '[]'::jsonb),
    'checks', coalesce((
      select jsonb_agg(jsonb_build_object('place', i.place_id, 'kind', i.kind, 'report', i.report, 'homes', i.homes,
                                          'last', (i.last_at at time zone v_tz)::date, 'note', i.note,
                                          'lat', i.lat, 'lng', i.lng) order by i.last_at desc, i.report)
        from (select r.place_id, r.kind, (array_agg(r.id order by r.created_at desc, r.id))[1] report,
                     count(distinct r.home_id) homes, max(r.created_at) last_at,
                     max(r.note) note, max(r.lat) lat, max(r.lng) lng
                from jc_place_reports r
               where r.community_id = v_comm and r.to_check
               group by r.place_id, r.kind, case when r.kind in ('details', 'pin') then r.id end) i), '[]'::jsonb),
    'stale', coalesce((select jsonb_agg(p.id order by coalesce(p.checked_at, p.status_at), p.id)
                         from jc_places p
                        where p.community_id = v_comm and p.status = 'open'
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
    select count(*) into n from jc_places where community_id = v_comm;
    if n >= 1000 then raise exception 'TOO_MANY'; end if;
    if f ->> 'ref' is not null and exists (select 1 from jc_places where community_id = v_comm and ref = f ->> 'ref') then
      raise exception 'BAD_FIELDS' using detail = 'ref';
    end if;
    pl := jc_place_write(v_comm, null, f, false);
  else
    select * into pl from jc_places where id = p_id and community_id = v_comm for no key update;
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
  delete from jc_places where id = p_id and community_id = v_comm;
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
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into rp from jc_place_reports where id = p_report and place_id = p_place and to_check;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_action is null or not (
       (rp.kind = 'temp_closed' and p_action in ('keep_closed', 'reopen', 'dismiss'))
    or (rp.kind in ('closed_good', 'never') and p_action in ('keep', 'dismiss'))
    or (rp.kind = 'details' and p_action = 'dismiss')
    or (rp.kind = 'pin' and p_action in ('use_pin', 'keep_pin', 'dismiss'))) then
    raise exception 'BAD_FIELDS' using detail = 'action';
  end if;
  if p_action = 'reopen' then
    update jc_places set status = 'open', status_at = clock_timestamp(), checked_at = now(), updated_at = clock_timestamp(),
                         updated_by = auth.uid()
     where id = p_place;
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
  perform jc_admin_log_add(v_comm, 'place_check', jsonb_build_object('place', p_place));
  select * into pl from jc_places where id = p_place;
  return jc_place_json(pl, true, null, (select tz from jc_communities where id = v_comm));
end;
$$;

drop function public.jc_place_report_any(uuid, uuid, text, text, double precision, double precision);
drop function public.jc_place_votes(uuid, timestamptz);
drop function public.jc_court_row(uuid, text);
drop function public.jc_places_shown(text);
drop function public.jc_place_courts(text);

delete from public.jc_places where facility_id is not null;                          -- their reports go with them
delete from public.jc_place_reports where kind = 'not_open' or superseded;
alter table public.jc_places drop constraint jc_places_court_not_coming, drop constraint jc_places_facility_fkey,
  drop constraint jc_places_facility_key, drop column facility_id;
alter table public.jc_place_reports drop column superseded;
alter table public.jc_place_reports drop constraint jc_place_reports_kind_check;
alter table public.jc_place_reports add constraint jc_place_reports_kind_check
  check (kind in ('open', 'temp_closed', 'closed_good', 'never', 'details', 'pin'));
