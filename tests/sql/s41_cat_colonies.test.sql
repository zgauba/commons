-- IM-2 — Cats colonies: headcount + new_colony on sightings.
-- Done-when (docs/plans/IM-2-contract.md): row 2 (what is stored, what is refused, a call without the new keys saves as
-- before), row 3 (map points carry headcount + new_colony), row 4 (a resident still gets NOT_ADMIN; no resident read
-- returns the new columns).
--   CO01 stored + returned · CO02 refusals · CO03 old callers unchanged · CO04 map points + residents · CO05 table rule
-- Own community (testville41) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004101';  -- community admin (community code)
  co uuid := '00000000-0000-4000-8000-000000004102';  -- Cats coordinator by invite
  vo uuid := '00000000-0000-4000-8000-000000004103';  -- Cats volunteer by invite
  r2 uuid := '00000000-0000-4000-8000-000000004104';  -- resident
  v jsonb; x jsonb; k int := 0; s text; tok text; e text;
  a1 uuid; st1 uuid; cat1 uuid; si_col uuid; si_head uuid; si_old uuid;
begin
  execute $f$create function pg_temp.s41_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s41_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s41_as(uuid), pg_temp.s41_err(text) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s41.test'), (co, 'co@s41.test'), (vo, 'vo@s41.test'), (r2, 'r2@s41.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville41', 'Testville 41', 24.53, 54.43, '{"cats": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville41', 'north', 'North');
  perform jc_code_set('testville41', 'join', 'S41-JOIN-CODE-01');
  perform jc_code_set('testville41', 'community', 'S41-COMMUNITY-01');

  execute 'set local role authenticated';
  perform pg_temp.s41_as(c1); perform jc_join('testville41', 'S41-JOIN-CODE-01'); perform jc_admin_unlock('S41-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  foreach s in array array[co::text, vo::text, r2::text] loop
    perform pg_temp.s41_as(s::uuid); perform jc_join('testville41', 'S41-JOIN-CODE-01');
  end loop;
  foreach s in array array['cats:' || co, 'cats_vol:' || vo] loop
    perform pg_temp.s41_as(c1);
    tok := jc_module_admin_link_create(split_part(s, ':', 1)) ->> 'token';
    perform pg_temp.s41_as(split_part(s, ':', 2)::uuid);
    perform jc_module_admin_accept(tok);
  end loop;
  execute 'reset role';

  insert into jc_cat_areas (community_id, name) values ('testville41', 'Site') returning id into a1;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark)
    values ('testville41', 1, a1, 24.5, 54.4, 'Gate') returning id into st1;
  insert into jc_cats (community_id, num, name) values ('testville41', 1, 'Tom') returning id into cat1;

  -- ---------- CO01 stored + returned ----------
  execute 'set local role authenticated';
  perform pg_temp.s41_as(vo);                                   -- a volunteer may log a colony
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Six behind the site office', 'lat', 24.51, 'lng', 54.41,
         'area_id', a1, 'headcount', 6, 'new_colony', true));
  si_col := (v #>> '{sighting,id}')::uuid;
  if v -> 'sighting' @> '{"headcount": 6, "new_colony": true}'::jsonb is not true then
    raise exception 'FAIL CO01a colony entry: %', v; end if;
  execute 'reset role';
  if (select (headcount, new_colony) from jc_cat_sightings where id = si_col) is distinct from (6::smallint, true) then
    raise exception 'FAIL CO01b colony row'; end if;
  execute 'set local role authenticated';
  v := jc_cat_sighting_add(jsonb_build_object('cat_id', cat1, 'station_id', st1, 'headcount', 5));   -- D3: any sighting
  si_head := (v #>> '{sighting,id}')::uuid;
  if v -> 'sighting' @> '{"headcount": 5, "new_colony": false}'::jsonb is not true then
    raise exception 'FAIL CO01c headcount on a plain sighting: %', v; end if;
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Edge', 'lat', 24.5, 'lng', 54.4, 'headcount', 200,
         'new_colony', true));                                    -- 200 is allowed, 2 is the colony floor
  if (v #>> '{sighting,headcount}')::int <> 200 then raise exception 'FAIL CO01d 200: %', v; end if;
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Pair', 'lat', 24.5, 'lng', 54.4, 'headcount', 2,
         'new_colony', true));
  if (v #>> '{sighting,new_colony}')::boolean is not true then raise exception 'FAIL CO01e colony of 2: %', v; end if;
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Nulls', 'area_id', a1, 'headcount', null, 'new_colony', null));
  if v -> 'sighting' @> '{"headcount": null, "new_colony": false}'::jsonb is not true then
    raise exception 'FAIL CO01f explicit nulls: %', v; end if;
  -- review L1/L2: 2.0 and 1e2 are whole numbers (a visit's count accepts them too); new_colony false with a station is fine
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Two', 'area_id', a1, 'headcount', 2.0));
  if (v #>> '{sighting,headcount}')::int <> 2 then raise exception 'FAIL CO01h 2.0: %', v; end if;
  v := jc_cat_sighting_add('{"description": "Hundred", "headcount": 1e2}'::jsonb || jsonb_build_object('area_id', a1));
  if (v #>> '{sighting,headcount}')::int <> 100 then raise exception 'FAIL CO01i 1e2: %', v; end if;
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Not one', 'station_id', st1, 'headcount', 3, 'new_colony', false));
  if v -> 'sighting' @> '{"headcount": 3, "new_colony": false}'::jsonb is not true then raise exception 'FAIL CO01j: %', v; end if;
  -- the Activity list carries both (jc_cat_log_json via jc_cat_activity)
  perform pg_temp.s41_as(co);
  x := (select e0 from jsonb_array_elements(jc_cat_activity(null, null, null, null, null) -> 'items') e0
         where e0 ->> 'id' = si_col::text);
  if x @> '{"kind": "sighting", "headcount": 6, "new_colony": true}'::jsonb is not true then
    raise exception 'FAIL CO01g activity entry: %', x; end if;
  k := k + 10;

  -- ---------- CO02 refusals ----------
  perform pg_temp.s41_as(vo);
  foreach s in array array[
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 0}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 201}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 2.5}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": -3}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": "5"}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 1e400}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": [5]}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "new_colony": "yes"}|BAD_FIELDS',
    '{"description": "x", "area_id": "' || a1 || '", "new_colony": 1}|BAD_FIELDS',
    '{"description": "x", "station_id": "' || st1 || '", "headcount": 4, "new_colony": true}|COLONY_PIN',
    '{"description": "x", "station_id": "' || st1 || '", "lat": 24.5, "lng": 54.4, "headcount": 4, "new_colony": true}|COLONY_PIN',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 4, "new_colony": true}|COLONY_PIN',
    '{"description": "x", "lat": 24.5, "lng": 54.4, "new_colony": true}|COLONY_COUNT',
    '{"description": "x", "lat": 24.5, "lng": 54.4, "headcount": 1, "new_colony": true}|COLONY_COUNT',
    '{"description": "x", "lat": 24.5, "lng": 54.4, "colony": true}|BAD_FIELDS',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": -0}|BAD_COUNT',                   -- review L1 edges
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 99999999999999999999}|BAD_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "headcount": 2.01}|BAD_COUNT',
    '{"description": "x", "lat": 24.5, "lng": 54.4, "headcount": null, "new_colony": true}|COLONY_COUNT',
    '{"description": "x", "area_id": "' || a1 || '", "lat": null, "lng": null, "headcount": 3, "new_colony": true}|COLONY_PIN'] loop
    e := pg_temp.s41_err(format('select jc_cat_sighting_add(%L::jsonb)', split_part(s, '|', 1)));
    if e is distinct from split_part(s, '|', 2) then raise exception 'FAIL CO02 % → % (want %)', split_part(s, '|', 1), e, split_part(s, '|', 2); end if;
    k := k + 1;
  end loop;
  perform pg_temp.s41_as(r2);                                   -- residents still can't log at all
  if pg_temp.s41_err(format('select jc_cat_sighting_add(%L::jsonb)', '{"description": "x", "lat": 24.5, "lng": 54.4, "headcount": 3, "new_colony": true}'))
     is distinct from 'NOT_ADMIN' then raise exception 'FAIL CO02r resident logs a colony'; end if;
  k := k + 1;

  -- ---------- CO03 a call without the new keys saves exactly as before ----------
  perform pg_temp.s41_as(vo);
  v := jc_cat_sighting_add(jsonb_build_object('description', 'Old app', 'station_id', st1));
  si_old := (v #>> '{sighting,id}')::uuid;
  execute 'reset role';                                         -- rows are read as postgres (RPC-only table)
  if (select (headcount, new_colony, station_id, area_id) from jc_cat_sightings where id = si_old)
       is distinct from (null::smallint, false, st1, a1) then raise exception 'FAIL CO03a defaults'; end if;
  -- a stray report closed as a sighting inserts without them
  insert into jc_cat_sightings (community_id, description, seen_at, area_id) values ('testville41', 'Report close', now(), a1)
    returning id into si_old;
  if (select (headcount, new_colony) from jc_cat_sightings where id = si_old) is distinct from (null::smallint, false) then
    raise exception 'FAIL CO03b direct insert defaults'; end if;
  k := k + 2;

  -- ---------- CO04 map points carry both; residents still refused ----------
  execute 'set local role authenticated';
  perform pg_temp.s41_as(co);
  v := jc_cat_map_points(90);
  if (select p from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_col::text)
       @> '{"headcount": 6, "new_colony": true, "placed": "pin"}'::jsonb is not true then
    raise exception 'FAIL CO04a colony point: %', v; end if;
  if (select p from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_head::text)
       @> '{"headcount": 5, "new_colony": false, "placed": "station"}'::jsonb is not true then
    raise exception 'FAIL CO04b plain point: %', v; end if;
  perform pg_temp.s41_as(r2);
  if pg_temp.s41_err('select jc_cat_map_points(90)') is distinct from 'NOT_ADMIN' then raise exception 'FAIL CO04c resident map'; end if;
  if pg_temp.s41_err('select jc_cat_activity(null, null, null, null, null)') is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL CO04d resident activity'; end if;
  execute 'reset role';
  -- no function a resident may call mentions the new columns, apart from the three programme-only ones above
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname like 'jc\_%'
                and has_function_privilege('authenticated', p.oid, 'execute')
                and p.prosrc ~ '(new_colony|\.headcount|''headcount'')'
                and p.proname not in ('jc_cat_sighting_add', 'jc_cat_map_points', 'jc_cat_visit_add', 'jc_cat_activity',
                                      'jc_cat_log_hide', 'jc_cat_sighting_link')
                and p.prosrc ~ 'jc_cat_sightings') then
    raise exception 'FAIL CO04e another callable function reads the colony columns: %',
      (select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname like 'jc\_%' and has_function_privilege('authenticated', p.oid, 'execute')
          and p.prosrc ~ '(new_colony|\.headcount|''headcount'')' and p.prosrc ~ 'jc_cat_sightings'
          and p.proname not in ('jc_cat_sighting_add', 'jc_cat_map_points', 'jc_cat_visit_add', 'jc_cat_activity',
                                'jc_cat_log_hide', 'jc_cat_sighting_link'));
  end if;
  if has_function_privilege('authenticated', 'public.jc_cat_log_json(text, uuid, boolean, uuid)', 'execute') then
    raise exception 'FAIL CO04f jc_cat_log_json became callable'; end if;
  k := k + 5;

  -- ---------- CO05 the table rule holds even past the function ----------
  if pg_temp.s41_err($q$insert into jc_cat_sightings (community_id, description, seen_at, station_id, headcount, new_colony)
       values ('testville41', 'x', now(), '$q$ || st1 || $q$', 3, true)$q$) not like '%jc_cat_sightings_colony_check%' then
    raise exception 'FAIL CO05a colony at a station stored'; end if;
  if pg_temp.s41_err($q$insert into jc_cat_sightings (community_id, description, seen_at, lat, lng, headcount, new_colony)
       values ('testville41', 'x', now(), 24.5, 54.4, 1, true)$q$) not like '%jc_cat_sightings_colony_check%' then
    raise exception 'FAIL CO05b colony of 1 stored'; end if;
  if pg_temp.s41_err($q$insert into jc_cat_sightings (community_id, description, seen_at, lat, lng, new_colony)
       values ('testville41', 'x', now(), 24.5, 54.4, true)$q$) not like '%jc_cat_sightings_colony_check%' then
    raise exception 'FAIL CO05d colony with no headcount stored (review M1)'; end if;
  if pg_temp.s41_err($q$insert into jc_cat_sightings (community_id, description, seen_at, area_id, headcount)
       values ('testville41', 'x', now(), '$q$ || a1 || $q$', 0)$q$) not like '%jc_cat_sightings_headcount_check%' then
    raise exception 'FAIL CO05c headcount 0 stored'; end if;
  k := k + 4;                                                    -- ends as postgres, like every slice

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's41_cat_colonies: % checks passed', k;
end
$t$;
