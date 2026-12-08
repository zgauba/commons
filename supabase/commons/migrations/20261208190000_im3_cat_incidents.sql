-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- IM-3 Cats road incidents, DB only (docs/plans/IM-incident-map.md; contract docs/plans/IM-3-contract.md, agreed by
-- Zee 2026-12-08, D1–D3 as recommended). No screens: the app arrives in IM-4.
--
-- 1. jc_cat_incidents: where (pin required), when, outcome (injured · killed · near_miss), a register cat or a
--    description, a note. The reporter is an account id only: no name column (the name is joined at read, so a deleted
--    account leaves no name behind). Kept forever, like sightings.
-- 2. Programme (coordinators, volunteers, community admins — jc_cat_reader()):
--    jc_cat_incident_add(p_fields)            log one. Volunteers may date it 14 days back, coordinators to 2024-01-01.
--                                             A coordinator's "killed" with a register cat marks the cat Deceased in
--                                             the same step (plan decision 1), via jc_cat_save.
--    jc_cat_incident_edit(p_id, p_fields)     coordinators only (D2); any subset of the add keys.
--    jc_cat_incident_mark_deceased(p_id)      coordinators only: the "Mark ⟨cat⟩ deceased" button on a volunteer's entry.
--    jc_cat_incident_points(p_days)           the programme map: every non-hidden incident in the period, cap 2,000.
--    jc_cat_activity / jc_cat_log_hide / jc_cat_log_json: kind 'incident' (bodies = live + lines marked "IM-3",
--                                             signatures unchanged). Incidents are never in a station's list.
-- 3. Residents (anyone signed in to the community, Cats module on):
--    jc_cat_incidents_public(p_days)          exactly lat, lng (rounded to 4 places, D1), day (local date), outcome.
--                                             No id, cat, description, note, reporter or time. Hidden never shown.
-- Internal (no grants): jc_cat_incident_check (validates + normalises the fields), jc_cat_incident_deceased.
-- +5 authenticated functions (126 → 131); anon unchanged (3).
--
-- Down: tests/sql/rollback/20261208190000_im3_cat_incidents.down.sql (rehearsed: contract row 8). It re-creates the
--   three replaced functions from their pre-IM-3 live bodies, drops the seven new functions and the table — which loses
--   every recorded incident once real ones exist. Roll the app back first (IM-4 calls the new functions).
--   'cat_incident_edit' rows stay in jc_admin_log (harmless).

-- ---------- 1. table ----------
create table public.jc_cat_incidents (
  id           uuid primary key default gen_random_uuid(),
  community_id text not null references public.jc_communities(id),
  happened_at  timestamptz not null,
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  outcome      text not null check (outcome in ('injured', 'killed', 'near_miss')),
  cat_id       uuid references public.jc_cats(id),
  description  text check (description is null or char_length(description) between 1 and 200),
  note         text check (note is null or char_length(note) between 1 and 500),
  logged_at    timestamptz not null default now(),
  logged_by    uuid references auth.users(id) on delete set null,
  edited_at    timestamptz,
  edited_by    uuid references auth.users(id) on delete set null,
  hidden_at    timestamptz,
  hidden_by    uuid references auth.users(id) on delete set null,
  check (cat_id is not null or description is not null)
);
create index jc_cat_incidents_comm_idx on public.jc_cat_incidents (community_id, happened_at desc, id desc);   -- db M5
create index jc_cat_incidents_cat_idx on public.jc_cat_incidents (cat_id) where cat_id is not null;
alter table public.jc_cat_incidents enable row level security;
revoke all on table public.jc_cat_incidents from public, anon, authenticated;

-- ---------- 2. internal: validate + normalise ----------
-- p_old null = a new incident (every rule applies); else an edit: keys left out keep their stored value, and the cat
-- and date rules run only for keys the caller sends (a cat merged since, or an old date, never blocks a note fix).
create function public.jc_cat_incident_check(p_fields jsonb, p_comm text, p_coord boolean, p_old public.jc_cat_incidents)
returns public.jc_cat_incidents
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare r public.jc_cat_incidents%rowtype; v_new boolean := p_old.id is null; v_tz text;
begin
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) x
                 where x not in ('cat_id', 'description', 'happened_at', 'lat', 'lng', 'outcome', 'note'))
     or exists (select 1 from unnest(array['cat_id', 'description', 'happened_at', 'outcome', 'note']) t
                 where p_fields ? t and jsonb_typeof(p_fields -> t) not in ('string', 'null'))
     or (p_fields ? 'lat') <> (p_fields ? 'lng')
     or (p_fields ? 'lat' and (jsonb_typeof(p_fields -> 'lat') not in ('number', 'null')
                               or jsonb_typeof(p_fields -> 'lng') not in ('number', 'null')
                               or jsonb_typeof(p_fields -> 'lat') <> jsonb_typeof(p_fields -> 'lng')))
     or char_length(p_fields ->> 'description') > 1000 or char_length(p_fields ->> 'note') > 2000
     or (p_old.id is not null and p_fields = '{}'::jsonb) then                         -- db L4: an empty edit
    raise exception 'BAD_FIELDS';
  end if;
  if v_new then r.community_id := p_comm; else r := p_old; end if;

  if v_new or p_fields ? 'outcome' then
    if coalesce(p_fields ->> 'outcome', '') not in ('injured', 'killed', 'near_miss') then raise exception 'BAD_OUTCOME'; end if;
    r.outcome := p_fields ->> 'outcome';
  end if;

  if v_new or p_fields ? 'lat' then
    if jsonb_typeof(p_fields -> 'lat') is distinct from 'number' then raise exception 'NO_PIN'; end if;
    begin                                                                -- 1e400
      r.lat := (p_fields ->> 'lat')::double precision; r.lng := (p_fields ->> 'lng')::double precision;
    exception when others then raise exception 'BAD_FIELDS';
    end;
    if r.lat not between -90 and 90 or r.lng not between -180 and 180 then raise exception 'BAD_FIELDS'; end if;
  end if;

  if p_fields ? 'cat_id' then
    begin r.cat_id := nullif(p_fields ->> 'cat_id', '')::uuid;
    exception when others then raise exception 'BAD_FIELDS';
    end;
    if r.cat_id is not null
       and not exists (select 1 from jc_cats where id = r.cat_id and community_id = p_comm and merged_into is null) then
      raise exception 'BAD_CAT';
    end if;
  end if;
  if p_fields ? 'description' then r.description := jc_clean_line(p_fields ->> 'description'); end if;
  if p_fields ? 'note' then r.note := jc_clean_text(p_fields ->> 'note'); end if;
  if char_length(r.description) > 200 or char_length(r.note) > 500 then raise exception 'BAD_FIELDS'; end if;
  if r.cat_id is null and r.description is null then raise exception 'NO_CAT'; end if;

  if v_new or p_fields ? 'happened_at' then
    if coalesce(p_fields ->> 'happened_at', '') = '' then
      if not v_new then raise exception 'BAD_DATE'; end if;
      r.happened_at := now();
    else
      -- db M4: an ISO date-time with an explicit offset only ('yesterday', 'now' or a bare date would be read in the
      -- session's zone, UTC, not the community's)
      if (p_fields ->> 'happened_at') !~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}(:?\d{2})?)$' then
        raise exception 'BAD_DATE';
      end if;
      begin r.happened_at := (p_fields ->> 'happened_at')::timestamptz;
      exception when others then raise exception 'BAD_DATE';
      end;
    end if;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = p_comm;
    if r.happened_at > now() + interval '5 minutes'
       or (not p_coord and r.happened_at < now() - interval '14 days')                       -- plan decision 4
       or r.happened_at < (date '2024-01-01')::timestamp at time zone v_tz then
      raise exception 'BAD_DATE';
    end if;
  end if;
  return r;
end;
$$;

-- ---------- 3. internal: a killed register cat → Deceased (via jc_cat_save: same checks + status history) ----------
-- Returns true when the status changed. The cat row is locked first, so two coordinators at once add one entry
-- (add locks it before its insert: db H1). A merge between the resolve and the lock makes jc_cat_save raise MERGED and
-- the call fails whole; trying again works (db L1, accepted). Editing a processed entry never re-runs this (db L5).
create function public.jc_cat_incident_deceased(p_inc public.jc_cat_incidents) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_cat uuid; v_status text; v_tz text;
begin
  if p_inc.outcome <> 'killed' or p_inc.cat_id is null then return false; end if;
  select coalesce(k0.merged_into, k0.id) into v_cat from jc_cats k0 where k0.id = p_inc.cat_id;
  select status into v_status from jc_cats where id = v_cat and community_id = p_inc.community_id for update;
  if not found or v_status = 'deceased' then return false; end if;
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = p_inc.community_id;
  perform jc_cat_save(v_cat, jsonb_build_object(
    'status', 'deceased',
    'status_on', to_char((p_inc.happened_at at time zone v_tz)::date, 'YYYY-MM-DD'),
    'status_source', 'Road incident'));
  return true;
end;
$$;

-- ---------- 4. add / edit / mark deceased ----------
create function public.jc_cat_incident_add(p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean; r public.jc_cat_incidents%rowtype;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  r := jc_cat_incident_check(p_fields, v_comm, v_coord, null);
  perform jc_rate_take(auth.uid(), 'cat_log', 60, interval '1 hour');
  -- db H1: lock the cat before the insert. The insert's foreign-key check takes a share lock on it, so two coordinators
  -- logging "killed" for one cat would each hold one and then deadlock on the status lock.
  if v_coord and r.outcome = 'killed' and r.cat_id is not null then
    perform 1 from jc_cats where id = r.cat_id for update;
  end if;
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, cat_id, description, note, logged_by)
  values (v_comm, r.happened_at, r.lat, r.lng, r.outcome, r.cat_id, r.description, r.note, auth.uid())
  returning * into r;
  if v_coord then perform jc_cat_incident_deceased(r); end if;                -- plan decision 1: coordinators only
  return jsonb_build_object('incident', jc_cat_log_json('incident', r.id, v_coord, auth.uid()));
end;
$$;

create function public.jc_cat_incident_edit(p_id uuid, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; o public.jc_cat_incidents%rowtype; r public.jc_cat_incidents%rowtype; v_keys jsonb;
begin
  v_comm := jc_cat_reader();
  if not jc_admin_has('cats') then raise exception 'NOT_ADMIN'; end if;          -- D2: coordinators only
  select * into o from jc_cat_incidents where id = p_id and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  r := jc_cat_incident_check(p_fields, v_comm, true, o);
  update jc_cat_incidents
     set happened_at = r.happened_at, lat = r.lat, lng = r.lng, outcome = r.outcome, cat_id = r.cat_id,
         description = r.description, note = r.note, edited_at = now(), edited_by = auth.uid()
   where id = p_id;
  -- ids and field names only: never note or description text
  select coalesce(jsonb_agg(x order by x), '[]'::jsonb) into v_keys from jsonb_object_keys(p_fields) x;
  perform jc_admin_log_add(v_comm, 'cat_incident_edit', jsonb_build_object('id', p_id, 'fields', v_keys));
  return jsonb_build_object('incident', jc_cat_log_json('incident', p_id, true, auth.uid()));
end;
$$;

create function public.jc_cat_incident_mark_deceased(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; r public.jc_cat_incidents%rowtype;
begin
  v_comm := jc_cat_reader();
  if not jc_admin_has('cats') then raise exception 'NOT_ADMIN'; end if;
  select * into r from jc_cat_incidents where id = p_id and community_id = v_comm and hidden_at is null;   -- security L1
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.outcome <> 'killed' or r.cat_id is null then raise exception 'NOT_KILLED'; end if;
  perform jc_cat_incident_deceased(r);                                         -- already Deceased: no second entry
  return jsonb_build_object('incident', jc_cat_log_json('incident', p_id, true, auth.uid()));
end;
$$;

-- ---------- 5. programme map ----------
create function public.jc_cat_incident_points(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_tz text; v_since timestamptz; v_points jsonb; v_n int;
begin
  v_comm := jc_cat_reader();
  if p_days is not null and p_days not in (30, 90, 365) then raise exception 'BAD_FIELDS'; end if;
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v_comm;
  -- security M1: the period starts at local midnight (same rule as the residents' read)
  v_since := case when p_days is null then '-infinity'::timestamptz
                  else (((now() at time zone v_tz)::date - p_days)::timestamp) at time zone v_tz end;
  with p as (
    select i.*, row_number() over (order by i.happened_at desc, i.id desc) rn
      from (select * from jc_cat_incidents
             where community_id = v_comm and hidden_at is null and happened_at >= v_since
             order by happened_at desc, id desc limit 2001) i
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'happened_at', p.happened_at, 'lat', p.lat, 'lng', p.lng, 'outcome', p.outcome,
           'cat', case when k.id is not null then jsonb_build_object(
                    'id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name) end,
           'description', p.description)
           order by p.happened_at desc, p.id desc) filter (where p.rn <= 2000), '[]'::jsonb),
         count(*)
    into v_points, v_n
    from p
    left join jc_cats k0 on k0.id = p.cat_id and k0.community_id = v_comm
    left join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) and k.community_id = v_comm;
  return jsonb_build_object('points', v_points, 'truncated', v_n > 2000, 'days', p_days);
end;
$$;

-- ---------- 6. residents: an explicit field list, never jc_cat_log_json (plan premortem #6) ----------
create function public.jc_cat_incidents_public(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_tz text; v_since timestamptz; v_items jsonb; v_n int;
begin
  select o_community into v_comm from jc_me();
  perform jc_module_on(v_comm, 'cats');
  if p_days is not null and p_days not in (30, 90, 365) then raise exception 'BAD_FIELDS'; end if;
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v_comm;
  -- security M1: the period starts at local midnight, so a pin leaves it at a day boundary, never at its own time
  -- (a "now − N days" cut would let a resident who polls learn each incident's time of day)
  v_since := case when p_days is null then '-infinity'::timestamptz
                  else (((now() at time zone v_tz)::date - p_days)::timestamp) at time zone v_tz end;
  -- the newest 2,001 by time are kept, then ordered by day, never time. Past 2,000 the row left out is the last of the
  -- oldest day in (outcome, lat, lng) order, not necessarily the oldest incident (db M5)
  with i as (
    select round(lat::numeric, 4) as lat, round(lng::numeric, 4) as lng,
           (happened_at at time zone v_tz)::date as day, outcome
      from jc_cat_incidents
     where community_id = v_comm and hidden_at is null and happened_at >= v_since
     order by happened_at desc, id desc limit 2001
  ), n as (
    select i.*, row_number() over (order by day desc, outcome, lat, lng) rn from i
  )
  select coalesce(jsonb_agg(jsonb_build_object('lat', lat, 'lng', lng, 'day', day, 'outcome', outcome)
                            order by day desc, outcome, lat, lng) filter (where rn <= 2000), '[]'::jsonb),
         count(*)
    into v_items, v_n from n;
  return jsonb_build_object('items', v_items, 'truncated', v_n > 2000, 'days', p_days);
end;
$$;

-- ---------- 7. replaced: the Activity feed, hide, entry JSON (live bodies + "IM-3" lines) ----------
create or replace function public.jc_cat_activity(p_station uuid, p_cat uuid, p_kind text, p_before timestamptz, p_before_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean; v_me uuid := auth.uid(); v_tz text; v_cats uuid[]; v_items jsonb; v_n int;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  if p_kind is not null and p_kind not in ('visit', 'sighting', 'problem', 'unidentified', 'vet', 'incident') then raise exception 'BAD_FIELDS'; end if;  -- IM-3
  if p_station is not null and not exists (select 1 from jc_cat_stations where id = p_station and community_id = v_comm) then
    raise exception 'NOT_FOUND';
  end if;
  if p_cat is not null then
    if not exists (select 1 from jc_cats where id = p_cat and community_id = v_comm) then raise exception 'NOT_FOUND'; end if;
    select array_agg(id) into v_cats from jc_cats where community_id = v_comm and (id = p_cat or merged_into = p_cat);
  end if;
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v_comm;
  with e as (
    select 'visit' as kind, v.id,
           case when v.visited_on = (v.logged_at at time zone v_tz)::date then v.logged_at
                else (v.visited_on + time '12:00') at time zone v_tz end as at
      from jc_cat_visits v
     where v.community_id = v_comm and (v_coord or v.hidden_at is null or v.logged_by = v_me)
       and coalesce(p_kind, 'visit') in ('visit', 'problem') and (p_kind is distinct from 'problem' or v.problem is not null)
       and (p_station is null or v.station_id = p_station)
       and (p_cat is null or exists (select 1 from jc_cat_visit_cats vc where vc.visit_id = v.id and vc.cat_id = any (v_cats)))
    union all
    select 'sighting', s.id, s.seen_at
      from jc_cat_sightings s
     where s.community_id = v_comm and (v_coord or s.hidden_at is null or s.logged_by = v_me)
       and coalesce(p_kind, 'sighting') in ('sighting', 'unidentified') and (p_kind is distinct from 'unidentified' or s.cat_id is null)
       and (p_station is null or s.station_id = p_station)
       and (p_cat is null or s.cat_id = any (v_cats))
    union all                                                        -- CC-5: vet visits (never in a station's list)
    select 'vet', w.id,
           case when w.visited_on = (w.logged_at at time zone v_tz)::date then w.logged_at
                else (w.visited_on + time '12:00') at time zone v_tz end
      from jc_cat_vet_visits w
     where w.community_id = v_comm and (v_coord or w.hidden_at is null)
       and coalesce(p_kind, 'vet') = 'vet' and p_station is null
       and (p_cat is null or exists (select 1 from jc_cat_vet_cats vc where vc.visit_id = w.id and vc.cat_id = any (v_cats)))
    union all                                                        -- IM-3: road incidents (never in a station's list)
    select 'incident', i.id, i.happened_at
      from jc_cat_incidents i
     where i.community_id = v_comm and (v_coord or i.hidden_at is null or i.logged_by = v_me)
       and coalesce(p_kind, 'incident') = 'incident' and p_station is null
       and (p_cat is null or i.cat_id = any (v_cats))
  ), page as (
    select * from e
     where p_before is null or (e.at, e.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))
     order by e.at desc, e.id desc limit 51
  )
  select coalesce(jsonb_agg(jc_cat_log_json(kind, id, v_coord, v_me) order by at desc, id desc) filter (where rn <= 50), '[]'::jsonb),
         count(*)
    into v_items, v_n
    from (select page.*, row_number() over (order by at desc, id desc) rn from page) x;
  return jsonb_build_object('items', v_items, 'more', v_n > 50, 'can_edit', v_coord);
end;
$$;

create or replace function public.jc_cat_log_hide(p_kind text, p_id uuid, p_hidden boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean; v_by uuid; v_at timestamptz; v_hidden timestamptz; v_hid_by uuid;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  if p_kind is null or p_kind not in ('visit', 'sighting', 'vet', 'incident') or p_hidden is null then raise exception 'BAD_FIELDS'; end if;  -- security L4; IM-3
  if p_kind = 'vet' and not v_coord then raise exception 'NOT_ADMIN'; end if;  -- CC-5: coordinators only (db L3: before the lock)
  if p_kind = 'visit' then
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'vet' then                                          -- CC-5
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_vet_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'incident' then                                     -- IM-3
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_incidents where id = p_id and community_id = v_comm for update;
  else
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_sightings where id = p_id and community_id = v_comm for update;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not (v_coord or (v_by = auth.uid() and v_at > now() - interval '24 hours')) then raise exception 'NOT_ADMIN'; end if;
  -- security M1: an author never undoes a coordinator's hide
  if not v_coord and not p_hidden and v_hidden is not null and v_hid_by is distinct from auth.uid() then raise exception 'NOT_ADMIN'; end if;
  if p_kind = 'visit' then
    update jc_cat_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                             hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'vet' then                                          -- CC-5
    update jc_cat_vet_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                 hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'incident' then                                     -- IM-3
    update jc_cat_incidents set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  else
    update jc_cat_sightings set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  end if;
  if (v_hidden is not null) <> p_hidden then
    perform jc_admin_log_add(v_comm, 'cat_log_hide', jsonb_build_object('kind', p_kind, 'id', p_id, 'hidden', p_hidden));
  end if;
  return jsonb_build_object(p_kind, jc_cat_log_json(p_kind, p_id, v_coord, auth.uid()));
end;
$$;

create or replace function public.jc_cat_log_json(p_kind text, p_id uuid, p_coord boolean, p_me uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v public.jc_cat_visits%rowtype; s public.jc_cat_sightings%rowtype; w public.jc_cat_vet_visits%rowtype; v_tz text; r jsonb;
        i public.jc_cat_incidents%rowtype;                            -- IM-3
begin
  if p_kind = 'incident' then                                        -- IM-3: programme readers only (never residents)
    select * into i from jc_cat_incidents where id = p_id;
    return jsonb_build_object(
      'kind', 'incident', 'id', i.id, 'at', i.happened_at, 'happened_at', i.happened_at, 'logged_at', i.logged_at,
      'outcome', i.outcome, 'lat', i.lat, 'lng', i.lng,
      'cat', (select jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name,
                                        'status', k.status)
                from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) where k0.id = i.cat_id),
      'description', i.description, 'note', i.note,
      'by', (select left(a.display_name, 80) from jc_accounts a where a.user_id = i.logged_by),   -- joined, never stored
      'edited', i.edited_at is not null,
      'mine', i.logged_by is not distinct from p_me and p_me is not null,
      'hidden', i.hidden_at is not null,
      'can_hide', p_coord or (i.logged_by = p_me and i.logged_at > now() - interval '24 hours'
                              and (i.hidden_at is null or i.hidden_by = p_me)),
      'can_edit', p_coord,
      'can_mark_deceased', p_coord and i.outcome = 'killed' and i.hidden_at is null and exists (   -- security L1
         select 1 from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id)
          where k0.id = i.cat_id and k.status <> 'deceased'));
  end if;
  if p_kind = 'vet' then                                             -- CC-5
    select * into w from jc_cat_vet_visits where id = p_id;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = w.community_id;
    return jsonb_build_object(
      'kind', 'vet', 'id', w.id,
      'at', case when w.visited_on = (w.logged_at at time zone v_tz)::date then w.logged_at
                 else (w.visited_on + time '12:00') at time zone v_tz end,
      'visited_on', w.visited_on, 'logged_at', w.logged_at,
      'clinic', w.clinic, 'done', to_jsonb(w.done), 'vaccine', w.vaccine, 'vaccine_name', w.vaccine_name,
      'next_due', w.next_due, 'overdue', w.next_due is not null and w.next_due < (now() at time zone v_tz)::date,
      'shared', w.shared,
      -- invoice number + Drive link: coordinators, or everyone once shared
      'invoice_no', case when p_coord or w.shared then w.invoice_no end,
      'doc_url', case when p_coord or w.shared then w.doc_url end,
      'note', w.note, 'by', w.logged_name,
      'mine', w.logged_by is not distinct from p_me and p_me is not null,
      'hidden', w.hidden_at is not null,
      'can_hide', p_coord,
      'cats', coalesce((
        select jsonb_agg(jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
                         order by k.num)
          from (select distinct coalesce(k0.merged_into, k0.id) as cid
                  from jc_cat_vet_cats vc join jc_cats k0 on k0.id = vc.cat_id
                 where vc.visit_id = w.id) x
          join jc_cats k on k.id = x.cid), '[]'::jsonb));
  end if;
  if p_kind = 'visit' then
    select * into v from jc_cat_visits where id = p_id;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v.community_id;
    select jsonb_build_object(
      'kind', 'visit', 'id', v.id,
      'at', case when v.visited_on = (v.logged_at at time zone v_tz)::date then v.logged_at
                 else (v.visited_on + time '12:00') at time zone v_tz end,
      'visited_on', v.visited_on, 'logged_at', v.logged_at,
      'station', jsonb_build_object('id', st.id, 'code', 'S-' || lpad(st.num::text, 3, '0'), 'landmark', st.landmark,
                                    'area_id', st.area_id),
      'food', v.food, 'water', v.water, 'cleaned', v.cleaned,
      'headcount', v.headcount, 'unfamiliar', v.unfamiliar, 'kittens', v.kittens,
      'problem', v.problem, 'note', v.note, 'by', v.logged_name,
      'mine', v.logged_by is not distinct from p_me and p_me is not null,
      'hidden', v.hidden_at is not null,
      'can_hide', p_coord or (v.logged_by = p_me and v.logged_at > now() - interval '24 hours'
                              and (v.hidden_at is null or v.hidden_by = p_me)),
      'cats', coalesce((
        select jsonb_agg(jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
                         order by k.num)
          from (select distinct coalesce(k0.merged_into, k0.id) as cid
                  from jc_cat_visit_cats vc join jc_cats k0 on k0.id = vc.cat_id
                 where vc.visit_id = v.id) x
          join jc_cats k on k.id = x.cid), '[]'::jsonb))
      into r
      from jc_cat_stations st where st.id = v.station_id;
    return r;
  end if;
  select * into s from jc_cat_sightings where id = p_id;
  return jsonb_build_object(
    'kind', 'sighting', 'id', s.id, 'at', s.seen_at, 'seen_at', s.seen_at, 'logged_at', s.logged_at,
    'cat', (select jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
              from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) where k0.id = s.cat_id),
    'description', s.description,
    'station', (select jsonb_build_object('id', st.id, 'code', 'S-' || lpad(st.num::text, 3, '0'), 'landmark', st.landmark,
                                          'area_id', st.area_id)
                  from jc_cat_stations st where st.id = s.station_id),
    'area_id', s.area_id, 'lat', s.lat, 'lng', s.lng, 'note', s.note, 'by', s.logged_name,
    'headcount', s.headcount, 'new_colony', s.new_colony,                         -- IM-2
    'linked', s.linked_at is not null,
    'mine', s.logged_by is not distinct from p_me and p_me is not null,
    'hidden', s.hidden_at is not null,
    'can_hide', p_coord or (s.logged_by = p_me and s.logged_at > now() - interval '24 hours'
                            and (s.hidden_at is null or s.hidden_by = p_me)));
end;
$$;

-- ---------- 8. grants ----------
revoke all on function public.jc_cat_incident_check(jsonb, text, boolean, public.jc_cat_incidents) from public, anon, authenticated;
revoke all on function public.jc_cat_incident_deceased(public.jc_cat_incidents) from public, anon, authenticated;
revoke all on function public.jc_cat_incident_add(jsonb), public.jc_cat_incident_edit(uuid, jsonb),
  public.jc_cat_incident_mark_deceased(uuid), public.jc_cat_incident_points(integer),
  public.jc_cat_incidents_public(integer) from public, anon;
grant execute on function public.jc_cat_incident_add(jsonb), public.jc_cat_incident_edit(uuid, jsonb),
  public.jc_cat_incident_mark_deceased(uuid), public.jc_cat_incident_points(integer),
  public.jc_cat_incidents_public(integer) to authenticated;
