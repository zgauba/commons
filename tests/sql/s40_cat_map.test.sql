-- IM-1 — Cats map: sightings as pins (jc_cat_map_points).
-- Done-when (docs/plans/IM-1-contract.md, row 3): a resident gets NOT_ADMIN; a hidden sighting is never returned
-- (not even to the volunteer who logged it); nothing older than the period; at most 2,000 points with truncated.
-- Plus: a station-placed sighting is drawn at its station's pin; an area-only one is counted, not drawn; no ids,
-- names or notes in a point; another community's sightings never appear; bad period refused; module off refused.
--   MP01 who may read · MP02 placement + count · MP03 hidden / period / other community · MP04 cap · MP05 input
-- Own communities (testville40, testville40b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004001';  -- community admin (community code)
  co uuid := '00000000-0000-4000-8000-000000004002';  -- Cats coordinator by invite
  vo uuid := '00000000-0000-4000-8000-000000004003';  -- Cats volunteer by invite
  r2 uuid := '00000000-0000-4000-8000-000000004004';  -- resident
  ob uuid := '00000000-0000-4000-8000-000000004005';  -- coordinator of ANOTHER community
  v jsonb; k int := 0; s text; tok text; n int;
  a1 uuid; st1 uuid; cat1 uuid; cat2 uuid; si_pin uuid; si_st uuid; si_area uuid; si_hid uuid; si_old uuid; si_b uuid;
begin
  execute $f$create function pg_temp.s40_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s40_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s40_ids(d jsonb) returns text[] language sql as
    $b$ select coalesce(array_agg(x ->> 'id' order by x ->> 'id'), '{}') from jsonb_array_elements(d -> 'points') x $b$$f$;
  execute 'grant execute on function pg_temp.s40_as(uuid), pg_temp.s40_err(text), pg_temp.s40_ids(jsonb) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s40.test'), (co, 'co@s40.test'), (vo, 'vo@s40.test'),
    (r2, 'r2@s40.test'), (ob, 'ob@s40.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville40', 'Testville 40', 24.53, 54.43, '{"cats": {"enabled": true}}'),
    ('testville40b', 'Testville 40b', 24.53, 54.43, '{"cats": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville40', 'north', 'North'), ('testville40b', 'north', 'North');
  perform jc_code_set('testville40', 'join', 'S40-JOIN-CODE-01');
  perform jc_code_set('testville40', 'community', 'S40-COMMUNITY-01');
  perform jc_code_set('testville40b', 'join', 'S40-JOIN-CODE-02');
  perform jc_code_set('testville40b', 'community', 'S40-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s40_as(c1); perform jc_join('testville40', 'S40-JOIN-CODE-01'); perform jc_admin_unlock('S40-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  perform pg_temp.s40_as(ob); perform jc_join('testville40b', 'S40-JOIN-CODE-02'); perform jc_admin_unlock('S40-COMMUNITY-02');
  perform pg_temp.jc_test_role(ob, 'community');   -- FBR M2: only a named community admin adds admins
  foreach s in array array[co::text, vo::text, r2::text] loop
    perform pg_temp.s40_as(s::uuid); perform jc_join('testville40', 'S40-JOIN-CODE-01');
  end loop;
  foreach s in array array['cats:' || co, 'cats_vol:' || vo] loop
    perform pg_temp.s40_as(c1);
    tok := jc_module_admin_link_create(split_part(s, ':', 1)) ->> 'token';
    perform pg_temp.s40_as(split_part(s, ':', 2)::uuid);
    perform jc_module_admin_accept(tok);
  end loop;
  execute 'reset role';

  insert into jc_cat_areas (community_id, name) values ('testville40', 'Shore') returning id into a1;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark, access_notes)
    values ('testville40', 3, a1, 24.5, 54.4, 'By the bins', 'Gate code secret') returning id into st1;
  insert into jc_cats (community_id, num, name) values ('testville40', 1, 'Gwen') returning id into cat1;
  insert into jc_cats (community_id, num, name, merged_into, merged_at)
    values ('testville40', 2, 'Gwen dup', cat1, now()) returning id into cat2;

  insert into jc_cat_sightings (community_id, cat_id, seen_at, lat, lng, note, logged_by, logged_name)
    values ('testville40', cat2, now() - interval '2 days', 24.51, 54.41, 'Limping near gate', vo, 'Vee Volunteer')
    returning id into si_pin;                                                       -- pinned, a merged cat
  insert into jc_cat_sightings (community_id, description, seen_at, station_id, area_id, logged_by)
    values ('testville40', 'Grey tabby', now() - interval '3 days', st1, a1, vo) returning id into si_st;
  insert into jc_cat_sightings (community_id, description, seen_at, area_id, logged_by)
    values ('testville40', 'Black kitten', now() - interval '4 days', a1, vo) returning id into si_area;
  insert into jc_cat_sightings (community_id, description, seen_at, lat, lng, logged_by, hidden_at, hidden_by)
    values ('testville40', 'Hidden one', now() - interval '1 day', 24.52, 54.42, vo, now(), co) returning id into si_hid;
  insert into jc_cat_sightings (community_id, description, seen_at, lat, lng, logged_by)
    values ('testville40', 'Old one', now() - interval '100 days', 24.52, 54.42, vo) returning id into si_old;
  insert into jc_cat_sightings (community_id, description, seen_at, lat, lng, logged_by)
    values ('testville40b', 'Other place', now() - interval '1 day', 24.52, 54.42, ob) returning id into si_b;

  -- ---------- MP01 who may read ----------
  execute 'set local role authenticated';
  perform pg_temp.s40_as(r2);
  if pg_temp.s40_err('select jc_cat_map_points(90)') is distinct from 'NOT_ADMIN' then raise exception 'FAIL MP01a resident reads'; end if;
  perform pg_temp.s40_as(co);
  if jsonb_array_length(jc_cat_map_points(90) -> 'points') <> 2 then raise exception 'FAIL MP01b coordinator: %', jc_cat_map_points(90); end if;
  perform pg_temp.s40_as(vo);
  if jsonb_array_length(jc_cat_map_points(90) -> 'points') <> 2 then raise exception 'FAIL MP01c volunteer'; end if;
  perform pg_temp.s40_as(c1);
  if jsonb_array_length(jc_cat_map_points(90) -> 'points') <> 2 then raise exception 'FAIL MP01d community admin'; end if;
  k := k + 4;

  -- ---------- MP02 placement + the unplaced count ----------
  perform pg_temp.s40_as(co);
  v := jc_cat_map_points(90);
  if pg_temp.s40_ids(v) <> (select array_agg(x order by x) from unnest(array[si_pin::text, si_st::text]) x) then
    raise exception 'FAIL MP02a points: %', v; end if;
  if (select p from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_st::text)
       @> jsonb_build_object('lat', 24.5, 'lng', 54.4, 'placed', 'station', 'station_id', st1) is not true then
    raise exception 'FAIL MP02b station-placed at the station pin: %', v; end if;
  if (select p from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_pin::text)
       @> jsonb_build_object('lat', 24.51, 'placed', 'pin', 'cat', jsonb_build_object('id', cat1, 'code', 'C-001', 'name', 'Gwen')) is not true
     or (select p -> 'station_id' from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_pin::text) <> 'null'::jsonb then
    raise exception 'FAIL MP02c pinned + merged cat shows the cat it was merged into: %', v; end if;
  if (v ->> 'unplaced')::int <> 1 or (v ->> 'truncated')::boolean then raise exception 'FAIL MP02d unplaced / truncated: %', v; end if;
  if v::text ~ '(Limping|Vee|Gate code|logged_by|user_id|@s40)' or v::text like '%' || vo::text || '%' then
    raise exception 'FAIL MP02e notes / names / ids in the points: %', v; end if;
  k := k + 5;

  -- ---------- MP03 hidden, period, other community ----------
  perform pg_temp.s40_as(vo);                                  -- the volunteer logged the hidden one: still not returned
  if si_hid::text = any (pg_temp.s40_ids(jc_cat_map_points(null))) then raise exception 'FAIL MP03a hidden to its author'; end if;
  perform pg_temp.s40_as(co);
  if si_hid::text = any (pg_temp.s40_ids(jc_cat_map_points(null))) then raise exception 'FAIL MP03b hidden to a coordinator'; end if;
  if si_old::text = any (pg_temp.s40_ids(jc_cat_map_points(90))) then raise exception 'FAIL MP03c older than 90 days'; end if;
  if not si_old::text = any (pg_temp.s40_ids(jc_cat_map_points(365))) then raise exception 'FAIL MP03d 365 misses it'; end if;
  if not si_old::text = any (pg_temp.s40_ids(jc_cat_map_points(null))) then raise exception 'FAIL MP03e all misses it'; end if;
  if si_pin::text = any (pg_temp.s40_ids(jc_cat_map_points(30))) is not true then raise exception 'FAIL MP03f 30 days'; end if;
  if si_b::text = any (pg_temp.s40_ids(jc_cat_map_points(null))) then raise exception 'FAIL MP03g other community'; end if;
  perform pg_temp.s40_as(ob);
  if pg_temp.s40_ids(jc_cat_map_points(null)) <> array[si_b::text] then raise exception 'FAIL MP03h other coordinator sees ours'; end if;
  k := k + 8;

  -- ---------- MP06 review cases: own pin beats the station; hidden area-only not counted; another community's cat ----------
  execute 'reset role';
  insert into jc_cat_sightings (community_id, description, seen_at, station_id, area_id, lat, lng)
    values ('testville40', 'Pin and station', now() - interval '5 days', st1, a1, 24.55, 54.45) returning id into si_area;
  insert into jc_cat_sightings (community_id, description, seen_at, area_id, hidden_at)
    values ('testville40', 'Hidden area-only', now() - interval '5 days', a1, now());
  insert into jc_cats (community_id, num, name) values ('testville40b', 1, 'Elsewhere') returning id into cat2;
  insert into jc_cat_sightings (community_id, cat_id, seen_at, lat, lng)
    values ('testville40', cat2, now() - interval '6 days', 24.56, 54.46) returning id into si_hid;
  execute 'set local role authenticated';
  perform pg_temp.s40_as(co);
  v := jc_cat_map_points(90);
  if (select p from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_area::text)
       @> '{"lat": 24.55, "lng": 54.45, "placed": "pin"}'::jsonb is not true then raise exception 'FAIL MP06a own pin wins: %', v; end if;
  if (v ->> 'unplaced')::int <> 1 then raise exception 'FAIL MP06b hidden area-only counted: %', v ->> 'unplaced'; end if;
  if (select p -> 'cat' from jsonb_array_elements(v -> 'points') p where p ->> 'id' = si_hid::text) <> 'null'::jsonb
     or v::text like '%Elsewhere%' then raise exception 'FAIL MP06c another community''s cat named: %', v; end if;
  k := k + 3;

  -- ---------- MP04 cap at 2,000 (exactly 2,000: not truncated; one more: truncated) ----------
  execute 'reset role';
  insert into jc_cat_sightings (community_id, description, seen_at, lat, lng)
    select 'testville40', 'Bulk', now() - make_interval(mins => g), 24.5, 54.4
      from generate_series(1, 2000 - jsonb_array_length(v -> 'points')) g;
  execute 'set local role authenticated';
  perform pg_temp.s40_as(co);
  v := jc_cat_map_points(90);
  if jsonb_array_length(v -> 'points') <> 2000 or (v ->> 'truncated')::boolean then
    raise exception 'FAIL MP04c exactly 2,000: % points, truncated %', jsonb_array_length(v -> 'points'), v ->> 'truncated'; end if;
  execute 'reset role';
  insert into jc_cat_sightings (community_id, description, seen_at, lat, lng)
    values ('testville40', 'Bulk', now() - interval '3 hours', 24.5, 54.4);
  execute 'set local role authenticated';
  perform pg_temp.s40_as(co);
  v := jc_cat_map_points(90);
  if jsonb_array_length(v -> 'points') <> 2000 or not (v ->> 'truncated')::boolean then
    raise exception 'FAIL MP04a cap: % points, truncated %', jsonb_array_length(v -> 'points'), v ->> 'truncated'; end if;
  if (v -> 'points' -> 0 ->> 'seen_at')::timestamptz < (v -> 'points' -> 1999 ->> 'seen_at')::timestamptz then
    raise exception 'FAIL MP04b newest first'; end if;
  k := k + 3;

  -- ---------- MP05 input + module off ----------
  if pg_temp.s40_err('select jc_cat_map_points(7)') is distinct from 'BAD_FIELDS' then raise exception 'FAIL MP05a bad period'; end if;
  execute 'reset role';
  update jc_communities set modules = '{"cats": {"enabled": false}}' where id = 'testville40';
  execute 'set local role authenticated';
  perform pg_temp.s40_as(co);
  if pg_temp.s40_err('select jc_cat_map_points(90)') is distinct from 'MODULE_OFF' then
    raise exception 'FAIL MP05b module off: %', pg_temp.s40_err('select jc_cat_map_points(90)'); end if;
  execute 'reset role';
  k := k + 2;                                                    -- ends as postgres, like every slice

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's40_cat_map: % checks passed', k;
end
$t$;
