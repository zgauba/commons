-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- IM-2 Cats colonies (docs/plans/IM-incident-map.md; contract docs/plans/IM-2-contract.md, agreed by Zee 2026-12-08,
-- D1–D3 as recommended). A colony is a sighting with a headcount and a "new colony" flag: no new record type (Q4).
--
-- jc_cat_sightings gains:
--   - headcount smallint, null or 1–200 (D3: allowed on any sighting; same cap as a visit's headcount)
--   - new_colony boolean not null default false
--   - a colony has its own pin, no station, and 2+ cats (D2: stations are the managed colonies; an area-only colony
--     would never reach the map)
-- Replaced, signatures unchanged (each body = the live body + the lines marked "IM-2"):
--   - jc_cat_sighting_add(p_fields): accepts keys headcount (whole number 1–200, else BAD_COUNT) and new_colony
--     (true / false, else BAD_FIELDS); a colony with a station or no pin → COLONY_PIN; with no headcount or under 2 →
--     COLONY_COUNT. A call without the new keys (cached pages) saves exactly as before.
--   - jc_cat_log_json: the sighting entry carries headcount + new_colony (programme readers only, as today).
--   - jc_cat_map_points: each point carries headcount + new_colony (programme only, as today).
-- No new function, no grant change, no resident-callable function returns the new columns.
--
-- Down: (1) re-create jc_cat_sighting_add from 20261118220000_cc4_cat_visits_sightings.sql, jc_cat_log_json from
--   20261119180000_cc5_cat_vet_log.sql and jc_cat_map_points from 20261208100000_im1_cat_map_points.sql (CREATE OR
--   REPLACE); (2) alter table jc_cat_sightings drop constraint jc_cat_sightings_colony_check, drop column new_colony,
--   drop column headcount — this loses every recorded headcount and colony flag once real ones exist. Roll the app back
--   first (review I5): the old jc_cat_sighting_add answers BAD_FIELDS to an app that sends headcount / new_colony.

alter table public.jc_cat_sightings
  add column headcount smallint check (headcount between 1 and 200),
  add column new_colony boolean not null default false,
  add constraint jc_cat_sightings_colony_check
    check (not new_colony or (lat is not null and station_id is null and coalesce(headcount, 0) >= 2));   -- review M1: a null headcount fails too

create or replace function public.jc_cat_sighting_add(p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_cat uuid; v_desc text; v_note text; v_at timestamptz; v_station uuid; v_area uuid;
        v_lat double precision; v_lng double precision; v_id uuid;
        v_head smallint; v_colony boolean := false;                                   -- IM-2
begin
  v_comm := jc_cat_reader();
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) x
                 where x not in ('cat_id', 'description', 'seen_at', 'station_id', 'area_id', 'lat', 'lng', 'note',
                                 'headcount', 'new_colony'))                         -- IM-2
     or exists (select 1 from unnest(array['cat_id', 'description', 'seen_at', 'station_id', 'area_id', 'note']) t
                 where p_fields ? t and jsonb_typeof(p_fields -> t) not in ('string', 'null'))
     or (p_fields ? 'new_colony' and jsonb_typeof(p_fields -> 'new_colony') not in ('boolean', 'null'))   -- IM-2
     or (p_fields ? 'lat') <> (p_fields ? 'lng')
     or (p_fields ? 'lat' and jsonb_typeof(p_fields -> 'lat') <> 'null'
         and (jsonb_typeof(p_fields -> 'lat') <> 'number' or jsonb_typeof(p_fields -> 'lng') <> 'number'))
     or char_length(p_fields ->> 'description') > 1000 or char_length(p_fields ->> 'note') > 2000 then
    raise exception 'BAD_FIELDS';
  end if;
  -- IM-2: headcount = a whole number 1–200 (JSON number only; 2.0 and 1e2 are whole numbers, like a visit's count;
  -- "5", 2.5, 0, -0, 201, 1e400 → BAD_COUNT). The pattern is tested before any cast (review I1: CASE, not OR order)
  if p_fields ? 'headcount' and jsonb_typeof(p_fields -> 'headcount') <> 'null' then
    if (case when jsonb_typeof(p_fields -> 'headcount') <> 'number' then true
            when (p_fields ->> 'headcount') !~ '^[0-9]{1,3}(\.0+)?$' then true
            else (p_fields ->> 'headcount')::numeric not between 1 and 200 end) then
      raise exception 'BAD_COUNT';
    end if;
    v_head := (p_fields ->> 'headcount')::numeric::smallint;
  end if;
  v_colony := coalesce((p_fields ->> 'new_colony')::boolean, false);                -- IM-2
  begin
    v_cat := nullif(p_fields ->> 'cat_id', '')::uuid;
    v_station := nullif(p_fields ->> 'station_id', '')::uuid;
    v_area := nullif(p_fields ->> 'area_id', '')::uuid;
  exception when others then raise exception 'BAD_FIELDS';
  end;
  if v_cat is not null and not exists (select 1 from jc_cats where id = v_cat and community_id = v_comm and merged_into is null) then
    raise exception 'BAD_CAT';
  end if;
  v_desc := jc_clean_line(p_fields ->> 'description');
  v_note := jc_clean_text(p_fields ->> 'note');
  if char_length(v_desc) > 200 or char_length(v_note) > 500 then raise exception 'BAD_FIELDS'; end if;
  if v_cat is null and v_desc is null then raise exception 'NO_CAT'; end if;
  if coalesce(p_fields ->> 'seen_at', '') = '' then v_at := now();
  else
    begin v_at := (p_fields ->> 'seen_at')::timestamptz; exception when others then raise exception 'BAD_DATE'; end;
  end if;
  if v_at > now() + interval '5 minutes' or v_at < now() - interval '14 days' then raise exception 'BAD_DATE'; end if;
  if v_station is not null then
    select area_id into v_area from jc_cat_stations where id = v_station and community_id = v_comm and archived_at is null;
    if not found then raise exception 'BAD_STATION'; end if;
  elsif v_area is not null
        and not exists (select 1 from jc_cat_areas where id = v_area and community_id = v_comm and archived_at is null) then
    raise exception 'BAD_AREA';
  end if;
  if jsonb_typeof(p_fields -> 'lat') = 'number' then
    begin                                                                -- security L2: 1e400
      v_lat := (p_fields ->> 'lat')::double precision; v_lng := (p_fields ->> 'lng')::double precision;
    exception when others then raise exception 'BAD_FIELDS';
    end;
    if v_lat not between -90 and 90 or v_lng not between -180 and 180 then raise exception 'BAD_FIELDS'; end if;
  end if;
  if v_station is null and v_lat is null and v_area is null then raise exception 'NO_PLACE'; end if;
  -- IM-2 (D2): a new colony has its own pin, never a station, and 2+ cats
  if v_colony and (v_station is not null or v_lat is null) then raise exception 'COLONY_PIN'; end if;
  if v_colony and coalesce(v_head, 0) < 2 then raise exception 'COLONY_COUNT'; end if;
  perform jc_rate_take(auth.uid(), 'cat_log', 60, interval '1 hour');
  insert into jc_cat_sightings (community_id, cat_id, description, seen_at, station_id, area_id, lat, lng, note,
                                logged_by, logged_name, headcount, new_colony)              -- IM-2
  values (v_comm, v_cat, v_desc, v_at, v_station, v_area, v_lat, v_lng, v_note, auth.uid(),
          left((select display_name from jc_accounts where user_id = auth.uid()), 80), v_head, v_colony)
  returning id into v_id;
  return jsonb_build_object('sighting', jc_cat_log_json('sighting', v_id, jc_admin_has('cats'), auth.uid()));
end;
$$;

create or replace function public.jc_cat_log_json(p_kind text, p_id uuid, p_coord boolean, p_me uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v public.jc_cat_visits%rowtype; s public.jc_cat_sightings%rowtype; w public.jc_cat_vet_visits%rowtype; v_tz text; r jsonb;
begin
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

create or replace function public.jc_cat_map_points(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_since timestamptz; v_points jsonb; v_n int; v_unplaced int;
begin
  v_comm := jc_cat_reader();
  if p_days is not null and p_days not in (30, 90, 365) then raise exception 'BAD_FIELDS'; end if;
  v_since := case when p_days is null then '-infinity'::timestamptz else now() - make_interval(days => p_days) end;

  with s as (
    select g.id, g.seen_at, g.cat_id, g.description, g.station_id, g.headcount, g.new_colony,   -- IM-2
           coalesce(g.lat, st.lat) as lat, coalesce(g.lng, st.lng) as lng,
           case when g.lat is not null then 'pin' when st.id is not null then 'station' end as placed
      from jc_cat_sightings g
      left join jc_cat_stations st on st.id = g.station_id and st.community_id = v_comm
     where g.community_id = v_comm and g.hidden_at is null and g.seen_at >= v_since
  ), placed as (
    select * from s where lat is not null order by seen_at desc, id desc limit 2001
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'seen_at', p.seen_at, 'lat', p.lat, 'lng', p.lng, 'placed', p.placed,
           'station_id', case when p.placed = 'station' then p.station_id end,
           'cat', case when k.id is not null then jsonb_build_object(
                    'id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name) end,
           'description', p.description,
           'headcount', p.headcount, 'new_colony', p.new_colony)                    -- IM-2
           order by p.seen_at desc, p.id desc) filter (where p.rn <= 2000), '[]'::jsonb),
         count(*)
    into v_points, v_n
    from (select placed.*, row_number() over (order by seen_at desc, id desc) rn from placed) p
    left join jc_cats k0 on k0.id = p.cat_id and k0.community_id = v_comm              -- review: same guard as stations
    left join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) and k.community_id = v_comm;

  -- the same join as the points (review): a sighting with no pin and no usable station is counted, never lost
  select count(*) into v_unplaced
    from jc_cat_sightings g
    left join jc_cat_stations st on st.id = g.station_id and st.community_id = v_comm
   where g.community_id = v_comm and g.hidden_at is null and g.seen_at >= v_since
     and g.lat is null and st.id is null;

  return jsonb_build_object('points', v_points, 'truncated', v_n > 2000, 'unplaced', v_unplaced, 'days', p_days);
end;
$$;
