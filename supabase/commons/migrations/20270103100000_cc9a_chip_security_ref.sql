-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CC-9a — a cat's microchip and Security's reference on a feeding station. Contract docs/plans/CC-9a-contract.md.
--
-- jc_cats.chip: 'unscanned' (every cat today) | 'none' | 'chipped'; jc_cats.chip_number: optional, only with 'chipped'.
--   The status goes to the whole cat team, the number to coordinators and community admins only (jc_cat_register).
-- jc_cat_stations.security_ref: Security's own reference for the station, optional, for the cat team only (jc_cat_programme).
-- Residents' functions (jc_cats_public, jc_cat_places) and jc_cat_json, which they share, don't change.
-- Four functions get new bodies with the same names, parameters and permissions. A page from before this change sends none of
-- the new fields, and then nothing in them changes.
-- Rollback: tests/sql/rollback/20270103100000_cc9a_chip_security_ref.down.sql (the numbers, statuses and references typed since are lost)

set local lock_timeout = '5s';

alter table public.jc_cats
  add column chip        text not null default 'unscanned' check (chip in ('unscanned', 'none', 'chipped')),
  add column chip_number text check (chip_number ~ '^[0-9A-Z]{9,15}$'),
  add constraint jc_cats_chip_number_needs_chip check (chip_number is null or chip = 'chipped');

alter table public.jc_cat_stations
  add column security_ref text check (char_length(security_ref) between 1 and 40);

create or replace function public.jc_cat_register() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  return jsonb_build_object(
    'can_edit', v_coord,
    'cats', coalesce((
      -- CC-9: the chip's status for the whole cat team, its number for coordinators only
      select jsonb_agg(jc_cat_json(k, true) || jsonb_build_object('chip', k.chip)
                       || case when v_coord then jsonb_build_object('chip_number', k.chip_number) else '{}'::jsonb end
                       order by k.merged_into is not null, k.num)
        from jc_cats k where k.community_id = v_comm and (v_coord or k.merged_into is null)), '[]'::jsonb));
end;
$$;

create or replace function public.jc_cat_save(p_cat uuid, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_id uuid := p_cat; k public.jc_cats%rowtype; v_num int; v_n int; i int;
        v_area uuid; v_station uuid; v_son date; v_ton date; v_key text;
        v_text text[] := array['name', 'old_id', 'coat', 'story', 'status_source', 'sterilised_source', 'tnvr_place', 'chip_number'];
        v_lim  int[]  := array[40, 40, 120, 1000, 120, 120, 120, 40];
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) x
                 where x not in ('name', 'old_id', 'coat', 'story', 'status_source', 'sterilised_source', 'tnvr_place',
                                 'sex', 'life_stage', 'status', 'ear_tip', 'ear_side', 'sterilised', 'tnvr',
                                 'status_on', 'tnvr_on', 'area_id', 'station_id', 'confirmed', 'chip', 'chip_number'))
     or (p_fields ? 'sex' and coalesce(p_fields ->> 'sex', '') not in ('female', 'male', 'unknown'))
     or (p_fields ? 'life_stage' and coalesce(p_fields ->> 'life_stage', '') not in ('kitten', 'adult', 'senior', 'unknown'))
     or (p_fields ? 'status' and coalesce(p_fields ->> 'status', '') not in
          ('community', 'clinic', 'foster', 'adopted', 'transferred', 'missing', 'deceased', 'unknown'))
     or (p_fields ? 'ear_tip' and coalesce(p_fields ->> 'ear_tip', '') not in ('present', 'absent', 'unclear'))
     or (p_fields ? 'sterilised' and coalesce(p_fields ->> 'sterilised', '') not in ('yes', 'no', 'unknown'))
     or (p_fields ? 'chip' and coalesce(p_fields ->> 'chip', '') not in ('unscanned', 'none', 'chipped'))   -- CC-9
     or (p_fields ? 'tnvr' and coalesce(p_fields ->> 'tnvr', '') not in ('none', 'needed', 'booked', 'captured', 'clinic', 'returned'))
     or (p_fields ? 'ear_side' and jsonb_typeof(p_fields -> 'ear_side') <> 'null' and coalesce(p_fields ->> 'ear_side', '') not in ('left', 'right'))
     or (p_fields ? 'confirmed' and jsonb_typeof(p_fields -> 'confirmed') <> 'boolean')
     or exists (select 1 from unnest(array['status_on', 'tnvr_on', 'area_id', 'station_id']) f
                 where p_fields ? f and jsonb_typeof(p_fields -> f) not in ('string', 'null'))
     -- dates strictly YYYY-MM-DD (Postgres would also take 'yesterday', 'epoch' …)
     or exists (select 1 from unnest(array['status_on', 'tnvr_on']) f
                 where jsonb_typeof(p_fields -> f) = 'string' and (p_fields ->> f) !~ '^\d{4}-\d{2}-\d{2}$') then
    raise exception 'BAD_FIELDS';
  end if;
  for i in 1 .. array_length(v_text, 1) loop
    v_key := v_text[i];
    if p_fields ? v_key and (jsonb_typeof(p_fields -> v_key) not in ('string', 'null')
                             or char_length(p_fields ->> v_key) > v_lim[i] * 4
                             or char_length(case when v_key = 'story' then jc_clean_text(p_fields ->> v_key)
                                                 else jc_clean_line(p_fields ->> v_key) end) > v_lim[i]) then
      raise exception 'BAD_FIELDS';
    end if;
  end loop;
  begin
    if p_fields ? 'status_on' then v_son := (p_fields ->> 'status_on')::date; end if;
    if p_fields ? 'tnvr_on' then v_ton := (p_fields ->> 'tnvr_on')::date; end if;
    if p_fields ? 'area_id' then v_area := (p_fields ->> 'area_id')::uuid; end if;
    if p_fields ? 'station_id' then v_station := (p_fields ->> 'station_id')::uuid; end if;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'BAD_FIELDS';
  end;
  if v_son not between date '2000-01-01' and current_date + 1 or v_ton not between date '2000-01-01' and current_date + 1 then
    raise exception 'BAD_FIELDS'; end if;
  if v_id is null then
    perform pg_advisory_xact_lock(hashtext('jc_cat_num'), hashtext(v_comm));
    select count(*) filter (where merged_into is null), coalesce(max(num), 0) + 1 into v_n, v_num
      from jc_cats where community_id = v_comm;
    if v_n >= 2000 or v_num > 9999 then raise exception 'TOO_MANY'; end if;
    begin
      insert into jc_cats (community_id, num, name, coat, created_by, updated_by)
      values (v_comm, v_num, jc_clean_line(p_fields ->> 'name'), jc_clean_line(p_fields ->> 'coat'), auth.uid(), auth.uid())
      returning * into k;
    exception when check_violation or not_null_violation then raise exception 'BAD_FIELDS';
    end;
    v_id := k.id;
  else
    select * into k from jc_cats where id = v_id and community_id = v_comm for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if k.merged_into is not null then raise exception 'MERGED'; end if;
  end if;
  -- a new / changed area or station must be active (shared lock, so it can't be archived meanwhile — db L2); an
  -- unchanged one is fine even if archived since (the editor sends the whole form back)
  if v_area is not null and v_area is distinct from k.area_id then
    perform 1 from jc_cat_areas where id = v_area and community_id = v_comm and archived_at is null for share;
    if not found then raise exception 'BAD_AREA'; end if;
  end if;
  if v_station is not null and v_station is distinct from k.station_id then
    perform 1 from jc_cat_stations where id = v_station and community_id = v_comm and archived_at is null for share;
    if not found then raise exception 'BAD_STATION'; end if;
  end if;

  begin
    update jc_cats set
      name              = case when p_fields ? 'name' then jc_clean_line(p_fields ->> 'name') else name end,
      old_id            = case when p_fields ? 'old_id' then jc_clean_line(p_fields ->> 'old_id') else old_id end,
      coat              = case when p_fields ? 'coat' then jc_clean_line(p_fields ->> 'coat') else coat end,
      story             = case when p_fields ? 'story' then jc_clean_text(p_fields ->> 'story') else story end,
      sex               = coalesce(p_fields ->> 'sex', sex),
      life_stage        = coalesce(p_fields ->> 'life_stage', life_stage),
      status            = coalesce(p_fields ->> 'status', status),
      status_on         = case when p_fields ? 'status_on' then v_son else status_on end,
      status_source     = case when p_fields ? 'status_source' then jc_clean_line(p_fields ->> 'status_source') else status_source end,
      ear_tip           = coalesce(p_fields ->> 'ear_tip', ear_tip),
      -- a side sent with no ear tip is refused (the table CHECK → BAD_FIELDS); a tip changed away drops the old side
      ear_side          = case when p_fields ? 'ear_side' then p_fields ->> 'ear_side'
                               when coalesce(p_fields ->> 'ear_tip', ear_tip) <> 'present' then null else ear_side end,
      sterilised        = coalesce(p_fields ->> 'sterilised', sterilised),
      sterilised_source = case when p_fields ? 'sterilised_source' then jc_clean_line(p_fields ->> 'sterilised_source') else sterilised_source end,
      tnvr              = coalesce(p_fields ->> 'tnvr', tnvr),
      tnvr_on           = case when p_fields ? 'tnvr_on' then v_ton else tnvr_on end,
      tnvr_place        = case when p_fields ? 'tnvr_place' then jc_clean_line(p_fields ->> 'tnvr_place') else tnvr_place end,
      -- no area given but a station: the station's area (db L2: a cat with a station always has an area)
      area_id           = case when p_fields ? 'area_id' and v_area is not null then v_area
                               when (p_fields ? 'area_id' or area_id is null) and v_station is not null
                                 then (select s.area_id from jc_cat_stations s where s.id = v_station)
                               when p_fields ? 'area_id' then null else area_id end,
      station_id        = case when p_fields ? 'station_id' then v_station else station_id end,
      -- CC-9: a number sent without Chipped is refused (the table CHECK → BAD_FIELDS), and so is one of dashes only, which tidies
      -- to ''; a blank one clears it; a status changed away drops the old number
      chip              = coalesce(p_fields ->> 'chip', chip),
      chip_number       = case when p_fields ? 'chip_number'
                                 then upper(translate(jc_clean_line(p_fields ->> 'chip_number'), '٠١٢٣٤٥٦٧٨٩ .-', '0123456789'))
                               when coalesce(p_fields ->> 'chip', chip) <> 'chipped' then null else chip_number end,
      confirmed         = coalesce((p_fields ->> 'confirmed')::boolean, confirmed),
      updated_at        = now(), updated_by = auth.uid()
     where id = v_id;
  exception when check_violation or not_null_violation then raise exception 'BAD_FIELDS';
  end;
  -- the usual station must sit in the usual area — checked when either changes (a station later moved to another
  -- area by CC-2 doesn't block unrelated edits of its cats)
  if exists (select 1 from jc_cats c join jc_cat_stations s on s.id = c.station_id
              where c.id = v_id and s.area_id <> c.area_id
                and (c.area_id is distinct from k.area_id or c.station_id is distinct from k.station_id)) then
    raise exception 'BAD_STATION';
  end if;

  -- the status history: the first entry on create, then one per change of status / date / source
  if p_cat is null or (p_fields ? 'status' and p_fields ->> 'status' <> k.status)
     or (p_fields ? 'status_on' and v_son is distinct from k.status_on)
     or (p_fields ? 'status_source' and jc_clean_line(p_fields ->> 'status_source') is distinct from k.status_source) then
    insert into jc_cat_status_log (cat_id, status, status_on, source, logged_by)
    select id, status, status_on, status_source, auth.uid() from jc_cats where id = v_id;
  end if;

  perform jc_admin_log_add(v_comm, 'cat_save', jsonb_build_object(
    'cat_id', v_id, 'new', p_cat is null, 'fields', (select jsonb_agg(x order by x) from jsonb_object_keys(p_fields) x)));
  return jc_cat_register();
end;
$$;

create or replace function public.jc_cat_programme()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_coord boolean;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');                       -- coordinator or community admin
  return jsonb_build_object(
    'can_edit', v_coord,
    'areas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'name', a.name, 'archived', a.archived_at is not null,
               'stations', (select count(*) from jc_cat_stations s where s.area_id = a.id and s.archived_at is null))
             order by a.archived_at is not null, lower(a.name), a.id)
        from jc_cat_areas a
       where a.community_id = v_comm and (v_coord or a.archived_at is null)), '[]'::jsonb),
    'stations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'code', 'S-' || lpad(s.num::text, 3, '0'), 'area_id', s.area_id,
               'lat', s.lat, 'lng', s.lng, 'landmark', s.landmark, 'access_notes', s.access_notes,
               'security_ref', s.security_ref,                                              -- CC-9
               'private', s.private, 'located_at', s.located_at, 'archived', s.archived_at is not null,
               'people', coalesce((
                 select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                          'user_id', case when v_coord then p.user_id end, 'role', p.role,
                          'name', coalesce(a.display_name, case when v_coord then jc_mask_email(u.email) end)))
                        order by array_position(array['lead', 'feeder', 'backup'], p.role), lower(a.display_name), p.user_id)
                   from jc_cat_station_people p
                   join jc_accounts a on a.user_id = p.user_id
                   join auth.users u on u.id = p.user_id
                  where p.station_id = s.id
                    and exists (select 1 from jc_module_admins ma
                                 where ma.user_id = p.user_id and ma.community_id = v_comm
                                   and ma.scope in ('cats', 'cats_vol') and ma.granted_at <= p.assigned_at)), '[]'::jsonb),
               'moves', coalesce((
                 select jsonb_agg(jsonb_build_object('lat', m.lat, 'lng', m.lng, 'landmark', m.landmark,
                                                     'from', m.from_at, 'until', m.until_at)
                                  order by m.until_at desc, m.id)
                   from (select * from jc_cat_station_moves m0 where m0.station_id = s.id
                          order by m0.until_at desc, m0.id limit 10) m), '[]'::jsonb))
             order by s.num)
        from jc_cat_stations s
       where s.community_id = v_comm and (v_coord or s.archived_at is null)), '[]'::jsonb),
    -- the people picker (coordinators only): everyone holding a Cats role here
    'people', case when v_coord then coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', x.user_id, 'scope', x.scope,
               'name', coalesce(a.display_name, jc_mask_email(u.email)),
               'email_masked', jc_mask_email(u.email))                                  -- ME: lookalike names
             order by lower(coalesce(a.display_name, u.email)), x.user_id)
        from (select ma.user_id, min(ma.scope) as scope                     -- 'cats' < 'cats_vol'
                from jc_module_admins ma
               where ma.community_id = v_comm and ma.scope in ('cats', 'cats_vol')
               group by ma.user_id) x
        join jc_accounts a on a.user_id = x.user_id
        join auth.users u on u.id = x.user_id), '[]'::jsonb) else '[]'::jsonb end);
end;
$function$;

create or replace function public.jc_cat_station_save(p_station uuid, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_id uuid := p_station; s public.jc_cat_stations%rowtype; v_area uuid; v_num int;
        v_lat double precision; v_lng double precision; v_moved boolean := false; v_n int; v_d int; v_l int;
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) k
                 where k not in ('area_id', 'lat', 'lng', 'landmark', 'access_notes', 'private', 'archived', 'people', 'security_ref'))
     or (p_fields ? 'lat') <> (p_fields ? 'lng')
     or (p_fields ? 'lat' and (jsonb_typeof(p_fields -> 'lat') <> 'number' or jsonb_typeof(p_fields -> 'lng') <> 'number'))
     or (p_fields ? 'area_id' and jsonb_typeof(p_fields -> 'area_id') <> 'string')
     or (p_fields ? 'landmark' and jsonb_typeof(p_fields -> 'landmark') not in ('string', 'null'))
     or (p_fields ? 'access_notes' and jsonb_typeof(p_fields -> 'access_notes') not in ('string', 'null'))
     or (p_fields ? 'security_ref' and jsonb_typeof(p_fields -> 'security_ref') not in ('string', 'null'))   -- CC-9
     or (p_fields ? 'private' and jsonb_typeof(p_fields -> 'private') <> 'boolean')
     or (p_fields ? 'archived' and jsonb_typeof(p_fields -> 'archived') <> 'boolean')
     or (p_fields ? 'people' and case when jsonb_typeof(p_fields -> 'people') = 'array'
                                      then jsonb_array_length(p_fields -> 'people') > 20 else true end)
     or char_length(p_fields ->> 'landmark') > 400 or char_length(p_fields ->> 'access_notes') > 2000
     or char_length(p_fields ->> 'security_ref') > 160 or char_length(jc_clean_line(p_fields ->> 'security_ref')) > 40
     or char_length(jc_clean_line(p_fields ->> 'landmark')) > 120
     or char_length(jc_clean_text(p_fields ->> 'access_notes')) > 400 then
    raise exception 'BAD_FIELDS';
  end if;

  begin
    if p_fields ? 'lat' then v_lat := (p_fields ->> 'lat')::double precision; v_lng := (p_fields ->> 'lng')::double precision; end if;
    if p_fields ? 'area_id' then v_area := (p_fields ->> 'area_id')::uuid; end if;
  exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'BAD_FIELDS';
  end;
  if v_lat not between -90 and 90 or v_lng not between -180 and 180 then raise exception 'BAD_FIELDS'; end if;
  if v_area is not null then
    -- shared lock: an area can't be archived while a station is being put in it
    perform 1 from jc_cat_areas where id = v_area and community_id = v_comm and archived_at is null for share;
    if not found then raise exception 'BAD_AREA'; end if;
  end if;

  if p_fields ? 'people' then
    if exists (select 1 from jsonb_array_elements(p_fields -> 'people') e
                where jsonb_typeof(e) is distinct from 'object'
                   or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(e) = 'object' then e else '{}' end) k
                               where k not in ('user_id', 'role'))
                   or jsonb_typeof(e -> 'user_id') is distinct from 'string'
                   or coalesce(e ->> 'role', '') not in ('lead', 'feeder', 'backup')) then
      raise exception 'BAD_FIELDS';
    end if;
    begin
      select count(*), count(distinct (e ->> 'user_id')::uuid), count(*) filter (where e ->> 'role' = 'lead')
        into v_n, v_d, v_l from jsonb_array_elements(p_fields -> 'people') e;
    exception when invalid_text_representation then raise exception 'BAD_FIELDS';
    end;
    if v_n <> v_d or v_l > 1 then raise exception 'BAD_FIELDS'; end if;
    if exists (select 1 from jsonb_array_elements(p_fields -> 'people') e
                where not exists (select 1 from jc_module_admins ma
                                   where ma.user_id = (e ->> 'user_id')::uuid and ma.community_id = v_comm
                                     and ma.scope in ('cats', 'cats_vol'))) then
      raise exception 'NOT_VOLUNTEER';
    end if;
  end if;

  if v_id is null then
    -- security M1: the private flag is a required choice on a new station (no fail-open default)
    if v_area is null or v_lat is null or not p_fields ? 'private' or (p_fields -> 'archived') = 'true'::jsonb then
      raise exception 'BAD_FIELDS'; end if;
    perform pg_advisory_xact_lock(hashtext('jc_cat_station_num'), hashtext(v_comm));
    select count(*) filter (where archived_at is null), coalesce(max(num), 0) + 1 into v_n, v_num
      from jc_cat_stations where community_id = v_comm;
    if v_n >= 200 then raise exception 'TOO_MANY'; end if;
    insert into jc_cat_stations (community_id, num, area_id, lat, lng, created_by, updated_by)
    values (v_comm, v_num, v_area, v_lat, v_lng, auth.uid(), auth.uid())
    returning id into v_id;
  else
    select * into s from jc_cat_stations where id = v_id and community_id = v_comm for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- database M1: the station's own area too, so a restore / edit can't race an area archive
    perform 1 from jc_cat_areas where id = s.area_id for share;
    if v_lat is not null and (v_lat <> s.lat or v_lng <> s.lng) then
      insert into jc_cat_station_moves (station_id, lat, lng, landmark, from_at, moved_by)
      values (s.id, s.lat, s.lng, s.landmark, s.located_at, auth.uid());
      v_moved := true;
    end if;
  end if;

  begin
    update jc_cat_stations set
      area_id      = coalesce(v_area, area_id),
      lat          = coalesce(v_lat, lat),
      lng          = coalesce(v_lng, lng),
      located_at   = case when v_moved then now() else located_at end,
      landmark     = case when p_fields ? 'landmark' then jc_clean_line(p_fields ->> 'landmark') else landmark end,
      access_notes = case when p_fields ? 'access_notes' then jc_clean_text(p_fields ->> 'access_notes') else access_notes end,
      security_ref = case when p_fields ? 'security_ref' then jc_clean_line(p_fields ->> 'security_ref') else security_ref end,
      private      = coalesce((p_fields ->> 'private')::boolean, private),
      archived_at  = case when not p_fields ? 'archived' then archived_at
                          when (p_fields ->> 'archived')::boolean then coalesce(archived_at, now()) end,
      updated_at   = now(), updated_by = auth.uid()
     where id = v_id;
  exception when check_violation or not_null_violation then raise exception 'BAD_FIELDS';
  end;
  -- a restored station can't sit in an archived area
  if exists (select 1 from jc_cat_stations st join jc_cat_areas a on a.id = st.area_id
              where st.id = v_id and st.archived_at is null and a.archived_at is not null) then
    raise exception 'BAD_AREA';
  end if;

  if p_fields ? 'people' then
    -- RMV: whoever is left out and still has a Cats role isn't the person who runs Commons
    perform jc_private.runs_commons_guard(p.user_id) from jc_cat_station_people p
      where p.station_id = v_id
        and not exists (select 1 from jsonb_array_elements(p_fields -> 'people') e where (e ->> 'user_id')::uuid = p.user_id)
        and exists (select 1 from jc_module_admins ma
                     where ma.user_id = p.user_id and ma.community_id = v_comm and ma.scope in ('cats', 'cats_vol'));
    delete from jc_cat_station_people where station_id = v_id;
    insert into jc_cat_station_people (station_id, user_id, role)
    select v_id, (e ->> 'user_id')::uuid, e ->> 'role' from jsonb_array_elements(p_fields -> 'people') e;
  end if;

  -- never the content (a private spot must not land in the log): which station, which fields, moved or not
  perform jc_admin_log_add(v_comm, 'cat_station_save', jsonb_build_object(
    'station_id', v_id, 'new', p_station is null, 'moved', v_moved,
    'fields', (select jsonb_agg(k order by k) from jsonb_object_keys(p_fields) k)));
  return jc_cat_programme();
end;
$$;
