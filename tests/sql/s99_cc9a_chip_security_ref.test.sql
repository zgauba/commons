-- s99 — CC-9a: a cat's microchip and Security's reference on a station (contract docs/plans/CC-9a-contract.md rows 1 to 6).
-- Migration: 20270103100000_cc9a_chip_security_ref.sql. Own community (testville99), never a real one. Every number is made up.
do $t$
declare
  co uuid := '00000000-0000-4000-8000-000000009901';  -- Cats coordinator
  ca uuid := '00000000-0000-4000-8000-000000009902';  -- community admin
  vo uuid := '00000000-0000-4000-8000-000000009903';  -- Cats volunteer
  re uuid := '00000000-0000-4000-8000-000000009904';  -- resident
  pe uuid := '00000000-0000-4000-8000-000000009905';  -- Pets admin
  u uuid; v text; x jsonb; c record; k int := 0; ar uuid; st uuid; cat1 uuid; cat2 uuid; n int;
begin
  execute $f$create function pg_temp.s99_do(u uuid, q text) returns text language plpgsql as
    $b$ declare r text; begin
      perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
      begin execute q into r; exception when others then r := sqlerrm; end;
      execute 'reset role'; perform set_config('request.jwt.claims', '', true); return r; end $b$$f$;
  execute $f$create function pg_temp.s99_cat(u uuid, id uuid) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(pg_temp.s99_do(u, 'select jc_cat_register()')::jsonb -> 'cats') x where x ->> 'id' = id::text $b$$f$;
  execute $f$create function pg_temp.s99_save(u uuid, id uuid, f jsonb) returns text language sql as
    $b$ select left(pg_temp.s99_do(u, format('select jc_cat_save(%L, %L)', id, f)), 40) $b$$f$;

  insert into auth.users (id, email) select i, 'u' || right(i::text, 4) || '@s99.test' from unnest(array[co, ca, vo, re, pe]) i;
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville99', 'testville99', 24.53, 54.43, '{"pets":{"enabled":true},"cats":{"enabled":true}}');
  insert into jc_accounts (user_id, community_id, display_name) select i, 'testville99', 'Person (sample)' from unnest(array[co, ca, vo, re, pe]) i;
  insert into jc_module_admins (user_id, community_id, scope) values
    (co, 'testville99', 'cats'), (ca, 'testville99', 'community'), (vo, 'testville99', 'cats_vol'), (pe, 'testville99', 'pets');
  insert into jc_cat_areas (community_id, name) values ('testville99', 'Souk') returning id into ar;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark, security_ref) values ('testville99', 1, ar, 24.53, 54.43, 'Gate', 'SEC-0') returning id into st;
  insert into jc_cats (community_id, num, name) values ('testville99', 1, 'Miso') returning id into cat1;
  insert into jc_cats (community_id, num, name) values ('testville99', 2, 'Tofu') returning id into cat2;

  -- row 1: every cat starts at Not scanned, with no number; nothing else about it moves
  x := pg_temp.s99_cat(co, cat1);
  if x ->> 'chip' is distinct from 'unscanned' or not x ? 'chip_number' or x ->> 'chip_number' is not null then raise exception 'FAIL H01 start: %', x; end if;
  select count(*) into n from jc_cats where chip <> 'unscanned' or chip_number is not null;
  if n <> 0 then raise exception 'FAIL H02 % other cats changed', n; end if;
  k := k + 2;

  -- row 2: each status; a number only with Chipped; tidied (spaces, dashes, small letters, Arabic digits)
  for c in select * from (values
      ('{"chip":"none"}', 'none', null), ('{"chip":"chipped"}', 'chipped', null),
      ('{"chip":"chipped","chip_number":"985 141-000.123 456"}', 'chipped', '985141000123456'),
      ('{"chip":"chipped"}', 'chipped', '985141000123456'),                   -- the status again, no number sent: the number stays
      ('{"name":"Miso"}', 'chipped', '985141000123456'),                      -- a page from before the change: nothing moves
      ('{"chip":"chipped","chip_number":"٩٨٥١٤١٠٠٠١٢٣٤٥٧"}', 'chipped', '985141000123457'),
      ('{"chip_number":"0a1b2c3d4"}', 'chipped', '0A1B2C3D4'),
      ('{"chip_number":"  "}', 'chipped', null), ('{"chip_number":"985141000123456"}', 'chipped', '985141000123456'),
      ('{"chip":"none"}', 'none', null),                                       -- changed away: the number goes with it
      ('{"chip":"chipped"}', 'chipped', null), ('{"chip":"unscanned","chip_number":null}', 'unscanned', null)) t(f, chip, num) loop
    v := pg_temp.s99_save(co, cat1, c.f::jsonb); x := pg_temp.s99_cat(co, cat1);
    if v not like '{%' or x ->> 'chip' is distinct from c.chip or x ->> 'chip_number' is distinct from c.num then
      raise exception 'FAIL H03 % gave % / % / %', c.f, v, x ->> 'chip', x ->> 'chip_number'; end if;
    k := k + 1;
  end loop;
  -- a new cat can start with both
  v := pg_temp.s99_save(ca, null, '{"name":"Nori","chip":"chipped","chip_number":"985141000999999"}');
  select count(*) into n from jc_cats where community_id = 'testville99' and name = 'Nori' and chip = 'chipped' and chip_number = '985141000999999';
  if v not like '{%' or n <> 1 then raise exception 'FAIL H04 new cat: %', v; end if;
  k := k + 1;

  -- row 3: refused, and nothing is kept
  perform pg_temp.s99_save(co, cat2, '{"chip":"chipped","chip_number":"985141000123456"}');
  foreach v in array array['{"chip":"maybe"}', '{"chip":null}', '{"chip":1}', '{"chip":"none","chip_number":"985141000123456"}',
      '{"chip_number":"12345678"}', '{"chip_number":"1234567890123456"}', '{"chip_number":"98514100012345é"}',
      '{"chip_number":985141000123456}', '{"chip_number":"985141000123456<b>"}', '{"chip_number":"-"}', '{"chip_number":" . - "}'] loop
    if pg_temp.s99_save(co, cat2, v::jsonb) is distinct from 'BAD_FIELDS' then raise exception 'FAIL H05 not refused: %', v; end if;
    k := k + 1;
  end loop;
  if pg_temp.s99_save(co, cat1, '{"chip_number":"985141000123456"}') is distinct from 'BAD_FIELDS' then raise exception 'FAIL H06 number without Chipped'; end if;
  x := pg_temp.s99_cat(co, cat2);
  if x ->> 'chip' is distinct from 'chipped' or x ->> 'chip_number' is distinct from '985141000123456' then raise exception 'FAIL H07 a refused save left a mark: %', x; end if;
  k := k + 2;

  -- row 4: who sees what. Coordinator and community admin: both. Volunteer: the status, never the number. Residents: neither
  foreach u in array array[co, ca] loop
    if pg_temp.s99_cat(u, cat2) ->> 'chip_number' is distinct from '985141000123456' then raise exception 'FAIL H08 % can''t see the number', u; end if;
    k := k + 1;
  end loop;
  x := pg_temp.s99_cat(vo, cat2);
  if x ->> 'chip' is distinct from 'chipped' or x ? 'chip_number' then raise exception 'FAIL H09 volunteer: %', x; end if;
  k := k + 1;
  foreach u in array array[vo, re, pe, co] loop
    for c in select unnest(array['select jc_cats_public()', 'select jc_cat_places()', 'select jc_cat_activity(null, null, null, null, null)', 'select jc_cat_programme()', 'select jc_cat_register()',
        'select jc_cat_map_points(90)', 'select jc_cat_reports_list(''open'')', 'select jc_cat_incidents_public(90)', 'select jc_cat_incident_points(90)',
        'select jc_cat_protocols_public()', 'select jc_cat_protocols_programme()', 'select jc_stray_reports_mine()', 'select jc_home_for_me()']) q loop
      v := pg_temp.s99_do(u, c.q);
      if coalesce(v, '') !~ '^[{[]' and not (u <> co and v is not distinct from 'NOT_ADMIN') then raise exception 'FAIL H10a % got % from %', u, v, c.q; end if;
      if u <> co and (v like '%985141000%' or v like '%chip_number%') then raise exception 'FAIL H10 % sees a number in %', u, c.q; end if;
      if (u in (re, pe) or c.q ~ 'public|places') and v ~ 'chip|security_ref|SEC-0' then raise exception 'FAIL H11 residents'' function names it: %', c.q; end if;
      k := k + 1;
    end loop;
  end loop;
  foreach u in array array[vo, re, pe] loop
    if pg_temp.s99_save(u, cat2, '{"chip":"none"}') is distinct from 'NOT_ADMIN' then raise exception 'FAIL H12 % may write', u; end if;
    k := k + 1;
  end loop;

  -- every function in the database, not only the ones called above: these alone name the new columns (CVP's two change the chip and show it to nobody), and nobody reads the tables themselves
  select string_agg(p.oid::regproc::text, ' ' order by p.proname) into v from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace) and p.prosrc ~ '\mchip\M|chip_number|security_ref';
  if v is distinct from 'jc_private.cat_vet_apply jc_private.cat_vet_undo jc_cat_programme jc_cat_register jc_cat_save jc_cat_station_save' then raise exception 'FAIL H12a functions naming the new columns: %', v; end if;
  select string_agg(p.oid::regproc::text, ' ' order by p.proname) into v from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace) and p.prokind = 'f'
     and p.prorettype in ('public.jc_cats'::regtype, 'public.jc_cat_stations'::regtype);
  if v is not null then raise exception 'FAIL H12b functions handing out whole rows: %', v; end if;
  -- nor hands out a row of either table whole, under any alias or variable name; proved on three made-up functions that do
  execute $f$create function pg_temp.s99_whole() returns text language sql as
    $b$ select string_agg(distinct p.proname, ' ' order by p.proname) from pg_proc p
          cross join lateral (select m[1] a from regexp_matches(p.prosrc, '\mjc_cat(?:s|_stations)\M\s+(?:as\s+)?(\w+)', 'gi') m
                              union select m[1] from regexp_matches(p.prosrc, '(\w+)\s+(?:public\.)?jc_cat(?:s|_stations)\M', 'gi') m) n
         where p.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace)
           and p.prosrc ~* ('\m(to_jsonb?|row_to_json|jsonb?_agg|array_agg)\(\s*' || n.a || '\s*(,|\)|order\M)|''\s*,\s*' || n.a || '\s*[,)]|\m' || n.a || '\.\*') $b$$f$;
  v := pg_temp.s99_whole();
  if v is not null then raise exception 'FAIL H12d functions handing out whole rows: %', v; end if;
  create function public.s99_probe1() returns jsonb language sql as 'select jsonb_agg(zz order by zz.num) from jc_cats zz';
  create function public.s99_probe2() returns jsonb language sql as 'select jsonb_build_object(''cat'', zz) from jc_cats as zz limit 1';
  create function public.s99_probe3() returns jsonb language plpgsql as 'declare zz public.jc_cat_stations; begin return to_jsonb(zz); end';
  v := pg_temp.s99_whole();
  drop function public.s99_probe1(), public.s99_probe2(), public.s99_probe3();
  if v is distinct from 's99_probe1 s99_probe2 s99_probe3' then raise exception 'FAIL H12e the check above misses a whole row: %', v; end if;
  foreach u in array array[vo, re, co] loop
    if coalesce(pg_temp.s99_do(u, 'select chip_number from jc_cats limit 1'), '') !~ 'permission denied'
       or coalesce(pg_temp.s99_do(u, 'select security_ref from jc_cat_stations limit 1'), '') !~ 'permission denied' then raise exception 'FAIL H12c % reads a table', u; end if;
    k := k + 1;
  end loop;
  k := k + 4;

  -- row 5: Security's reference
  for c in select * from (values ('{"security_ref":"  SEC-14 / B "}', 'SEC-14 / B'), ('{"landmark":"Gate 2"}', 'SEC-14 / B'),
      ('{"security_ref":"١٤"}', '١٤'), ('{"security_ref":null}', null), (format('{"security_ref":"%s"}', repeat('x', 40)), repeat('x', 40)),
      ('{"security_ref":"SEC-14"}', 'SEC-14')) t(f, want) loop
    v := left(pg_temp.s99_do(co, format('select jc_cat_station_save(%L, %L)', st, c.f)), 40);
    foreach u in array array[co, ca, vo] loop
      select y into x from jsonb_array_elements(pg_temp.s99_do(u, 'select jc_cat_programme()')::jsonb -> 'stations') y where y ->> 'id' = st::text;
      if v not like '{%' or x ->> 'security_ref' is distinct from c.want then raise exception 'FAIL H13 % for %: % / %', c.f, u, v, x ->> 'security_ref'; end if;
      k := k + 1;
    end loop;
  end loop;
  foreach v in array array['{"security_ref":14}', format('{"security_ref":"%s"}', repeat('x', 41)), '{"security_ref":["a"]}'] loop
    if pg_temp.s99_do(co, format('select jc_cat_station_save(%L, %L)', st, v)) is distinct from 'BAD_FIELDS' then raise exception 'FAIL H14 not refused: %', v; end if;
    k := k + 1;
  end loop;
  foreach u in array array[vo, re, pe] loop
    if pg_temp.s99_do(u, format('select jc_cat_station_save(%L, %L)', st, '{"security_ref":"X"}')) is distinct from 'NOT_ADMIN' then raise exception 'FAIL H15 % writes', u; end if;
    k := k + 1;
  end loop;
  v := pg_temp.s99_do(ca, format('select jc_cat_station_save(%L, %L)', st, '{"security_ref":"SEC-14"}'));
  if v not like '{%' or v !~ 'SEC-14' then raise exception 'FAIL H15a a community admin can''t write it: %', left(v, 40); end if;
  v := pg_temp.s99_do(re, 'select jc_cat_places()');
  if v !~ 'Gate 2' or v ~ 'SEC-|security_ref' then raise exception 'FAIL H16 residents and the public station: %', v; end if;
  k := k + 2;

  -- row 6: the organizer log names the fields, never the number or the reference; a merge and its undo leave both cats' chips alone
  select count(*) into n from jc_admin_log l where l.community_id = 'testville99' and (l::text ~ '985141000|SEC-14');
  if n <> 0 then raise exception 'FAIL H17 the log holds a number or a reference'; end if;
  select count(*) into n from jc_admin_log l where l.community_id = 'testville99' and l::text ~ 'chip_number';
  if n = 0 then raise exception 'FAIL H18 the log doesn''t name the field'; end if;
  v := pg_temp.s99_do(co, format('select jc_cat_merge(%L, %L)', cat2, cat1));
  if v not like '{%' or pg_temp.s99_cat(co, cat2) -> 'merged_into' ->> 'id' is distinct from cat1::text then raise exception 'FAIL H19a no merge: %', left(v, 40); end if;
  if pg_temp.s99_cat(co, cat1) ->> 'chip' is distinct from 'unscanned' or pg_temp.s99_cat(co, cat2) ->> 'chip_number' is distinct from '985141000123456'
     or pg_temp.s99_do(vo, 'select jc_cat_register()') ~ '985141000' then raise exception 'FAIL H19 merge'; end if;
  v := pg_temp.s99_do(co, format('select jc_cat_unmerge(%L)', cat2));
  if v not like '{%' or pg_temp.s99_cat(co, cat2) -> 'merged_into' ->> 'id' is not null then raise exception 'FAIL H20a still merged: %', left(v, 40); end if;
  if pg_temp.s99_cat(co, cat2) ->> 'chip_number' is distinct from '985141000123456' then raise exception 'FAIL H20 unmerge'; end if;
  k := k + 6;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's99_cc9a_chip_security_ref: % checks passed', k;
end
$t$;
