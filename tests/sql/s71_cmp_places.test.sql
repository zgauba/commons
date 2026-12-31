-- CMP-a — The Community map shows places: tables, resident list, Report Status rules, admin writes, import, Places to
-- Check, the "Show homes" switch, retention. Migration 20261221130000_cmp_a_places.
-- Done-when (docs/plans/CMP-contract.md): row 1 CP01–CP07 · row 2 CP10–CP29 · row 3 CP30–CP64 · row 4 is the whole
-- rolled-back run + 00_grants (CMP block) + CP70 (retention step). Each fails on the code live before CMP (no
-- jc_places, no jc_place_* functions, the directory ignores modules.community.homes, retention keeps place reports).
-- Own communities testville71 / testville71b, never a real one. Every place name is a placeholder marked "(sample)".
-- now() is frozen inside the dry-run transaction, so ages are made by writing past timestamps as postgres
-- (pg_temp.s71_pg steps out to postgres and back).

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000007101';  -- community admin of testville71 (community code)
  r1 uuid := '00000000-0000-4000-8000-000000007102';  -- residents with homes 711..714
  r2 uuid := '00000000-0000-4000-8000-000000007103';
  r3 uuid := '00000000-0000-4000-8000-000000007104';
  r4 uuid := '00000000-0000-4000-8000-000000007105';
  rn uuid := '00000000-0000-4000-8000-000000007106';  -- member with no home
  ea uuid := '00000000-0000-4000-8000-000000007107';  -- Events-only admin
  pa uuid := '00000000-0000-4000-8000-000000007108';  -- Pets-only admin
  ba uuid := '00000000-0000-4000-8000-000000007109';  -- Bookings-only admin
  a2 uuid := '00000000-0000-4000-8000-000000007110';  -- community admin of testville71b
  rb uuid := '00000000-0000-4000-8000-000000007111';  -- resident of testville71b
  h1 uuid; h2 uuid; h3 uuid; h4 uuid; u uuid;
  k int := 0; n int; i int; m0 bigint; m1 bigint; v jsonb; w jsonb; e text; s text; f text; g text; seen timestamptz;
  pu uuid; pc uuid; pk uuid; pd uuid; po uuid; pb uuid; px uuid; pp uuid; pq uuid; p7 uuid; p5 uuid; pr uuid;
  pdev uuid; pcom uuid; rep uuid; rows jsonb;
  pay text := '{"group": "parks", "kind": "playground", "name_en": "Small Play Area 2 (sample)", "lat": 24.531, "lng": 54.431, "status": "open", "ref": "S71-1"}';
begin
  -- before CMP-a is applied live, a dry run of the live schema has nothing to test here (the CMP block in 00_grants
  -- is skipped the same way); with the migration in the run, every check below must pass
  if to_regclass('public.jc_places') is null then raise notice 's71_cmp_places: skipped (no jc_places)'; return; end if;
  execute $f$create function pg_temp.s71_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  -- the error code, then '/' + the error's detail when it has one (BAD_FIELDS names the field)
  execute $f$create function pg_temp.s71_err(q text) returns text language plpgsql as
    $b$ declare d text; begin execute q; return null;
        exception when others then get stacked diagnostics d = pg_exception_detail;
          return sqlerrm || coalesce('/' || nullif(d, ''), ''); end $b$$f$;
  -- run one statement as postgres from any role, then put the caller's role back (test-only, rolls back)
  execute $f$create function pg_temp.s71_pg(q text) returns void language plpgsql as
    $b$ declare r text := current_user; begin execute 'reset role'; execute q;
        if r <> current_user then execute format('set local role %I', r); end if; end $b$$f$;
  -- a place's resident row as r sees it
  execute $f$create function pg_temp.s71_row(p uuid) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(jc_places_list()) x where (x ->> 'id')::uuid = p $b$$f$;
  -- report and return the outcome
  execute $f$create function pg_temp.s71_rep(p uuid, kd text) returns text language sql as
    $b$ select jc_place_report(p, kd, null, null, null) ->> 'outcome' $b$$f$;
  execute 'grant execute on function pg_temp.s71_as(uuid), pg_temp.s71_err(text), pg_temp.s71_pg(text),
           pg_temp.s71_row(uuid), pg_temp.s71_rep(uuid, text) to authenticated';
  execute 'grant execute on function pg_temp.s71_err(text) to anon';   -- the refusal must come from the function

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (a1, 'a1@s71.test'), (r1, 'r1@s71.test'), (r2, 'r2@s71.test'),
    (r3, 'r3@s71.test'), (r4, 'r4@s71.test'), (rn, 'rn@s71.test'), (ea, 'ea@s71.test'), (pa, 'pa@s71.test'),
    (ba, 'ba@s71.test'), (a2, 'a2@s71.test'), (rb, 'rb@s71.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
    ('testville71', 'Testville 71', 24.53, 54.43, 'Asia/Dubai',
     '{"events": {"enabled": true}, "pets": {"enabled": true}, "bookings": {"enabled": true}, "community": {"enabled": true}}'),
    ('testville71b', 'Testville 71b', 24.53, 54.43, 'Asia/Dubai', '{"community": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville71', 'north', 'North'), ('testville71b', 'south', 'South');
  perform jc_code_set('testville71', 'join', 'S71-JOIN-CODE-01');
  perform jc_code_set('testville71', 'community', 'S71-COMMUNITY-01');
  perform jc_code_set('testville71b', 'join', 'S71-JOIN-CODE-02');
  perform jc_code_set('testville71b', 'community', 'S71-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s71_as(a1); perform jc_join('testville71', 'S71-JOIN-CODE-01'); perform jc_admin_unlock('S71-COMMUNITY-01');
  perform pg_temp.s71_as(r1); perform jc_join('testville71', 'S71-JOIN-CODE-01');
  h1 := (jc_home_claim('north', 'villa', null, '711') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s71_as(r2); perform jc_join('testville71', 'S71-JOIN-CODE-01');
  h2 := (jc_home_claim('north', 'villa', null, '712') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s71_as(r3); perform jc_join('testville71', 'S71-JOIN-CODE-01');
  h3 := (jc_home_claim('north', 'villa', null, '713') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s71_as(r4); perform jc_join('testville71', 'S71-JOIN-CODE-01');
  h4 := (jc_home_claim('north', 'villa', null, '714') -> 'home' ->> 'id')::uuid;
  foreach s in array array[rn::text, ea::text, pa::text, ba::text] loop
    perform pg_temp.s71_as(s::uuid); perform jc_join('testville71', 'S71-JOIN-CODE-01');
  end loop;
  perform pg_temp.s71_as(a2); perform jc_join('testville71b', 'S71-JOIN-CODE-02'); perform jc_admin_unlock('S71-COMMUNITY-02');
  perform pg_temp.s71_as(rb); perform jc_join('testville71b', 'S71-JOIN-CODE-02');
  perform jc_home_claim('south', 'villa', null, '715');
  perform pg_temp.jc_test_role(ea, 'events');
  perform pg_temp.jc_test_role(pa, 'pets');
  perform pg_temp.jc_test_role(ba, 'bookings');
  -- they have lived there for two years: a test that makes a report older must not make it older than its family
  perform pg_temp.s71_pg($q$update jc_home_members set joined_at = now() - interval '2 years' where community_id = 'testville71'$q$);
  if h1 is null or h2 is null or h3 is null or h4 is null then raise exception 'FAIL CP00 fixtures: homes not claimed'; end if;

  -- ================= row 3: admin writes =================
  perform pg_temp.s71_as(a1);
  -- CP30 one add per named kind, each in its group
  for g, f in select * from (values ('parks', 'playground'), ('parks', 'park'), ('transport', 'bus_stop'),
                                    ('faith', 'community_centre'), ('faith', 'mosque'), ('sport', 'pool'),
                                    ('marina', 'beach'), ('shops', 'shop'), ('shops', 'clinic')) x(gg, kd) loop
    v := jc_admin_place_save(null, jsonb_build_object('group', g, 'kind', f, 'name_en', 'Sample ' || f || ' (sample)'), null);
    if v ->> 'group' <> g or v ->> 'kind' <> f or v ->> 'status' <> 'unconfirmed' then
      raise exception 'FAIL CP30 add %/%: %', g, f, v; end if;
  end loop;
  k := k + 1;
  -- CP31 refused fields, each named: kind outside its group, unknown group, long name, swapped lat / lng (> 15 km),
  -- a lone lat, an unknown key, a bad status / source, a future checked-on date
  foreach s in array array[
      '{"group": "shops", "kind": "playground", "name_en": "X (sample)"}|BAD_FIELDS/kind',
      '{"group": "zoo", "kind": "other", "name_en": "X (sample)"}|BAD_FIELDS/group',
      '{"group": "parks", "kind": "park", "name_en": "' || repeat('x', 61) || '"}|BAD_FIELDS/name_en',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "lat": 54.43, "lng": 24.53}|BAD_FIELDS/pin',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "lat": 24.53}|BAD_FIELDS/pin',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "lng": 54.43}|BAD_FIELDS/pin',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "lat": 1e400, "lng": 54.43}|BAD_FIELDS/pin',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "owner": "x"}|BAD_FIELDS/place',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "status": "gone"}|BAD_FIELDS/status',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "source": "rumour"}|BAD_FIELDS/source',
      '{"group": "parks", "kind": "park", "name_en": "X (sample)", "checked_on": "2099-01-01"}|BAD_FIELDS/checked_on'] loop
    e := pg_temp.s71_err(format('select jc_admin_place_save(null, %L::jsonb, null)', split_part(s, '|', 1)));
    if e is distinct from split_part(s, '|', 2) then raise exception 'FAIL CP31 % → %', split_part(s, '|', 2), e; end if;
  end loop;
  k := k + 1;
  -- CP32 add an open place with a pin, a note and the admin fields
  v := jc_admin_place_save(null, '{"group": "parks", "kind": "playground", "name_en": "Small Play Area (sample)",
        "name_ar": "منطقة لعب (عينة)", "note_en": "Shaded (sample)", "lat": 24.531, "lng": 54.431,
        "status": "open", "source": "site_visit", "evidence": "Visited (sample)", "ref": "S71-1"}', null);
  po := (v ->> 'id')::uuid;
  if v ->> 'status' <> 'open' or v ->> 'source' <> 'site_visit' or v ->> 'ref' <> 'S71-1' or (v ->> 'lat')::float <> 24.531
     or v ->> 'checked_at' is null or v ->> 'name_ar' <> 'منطقة لعب (عينة)' then
    raise exception 'FAIL CP32 add open: %', v; end if;
  k := k + 1;
  -- CP33 edit with the stamp it read; STALE with an old stamp; a ref another place has is refused
  -- (the place is made a second older first: two saves within one millisecond carry the same stamp)
  seen := (v ->> 'updated_at')::timestamptz - interval '1 second';
  perform pg_temp.s71_pg(format('update jc_places set updated_at = %L where id = %L', seen, po));
  w := jc_admin_place_save(po, pay::jsonb, seen);
  if w ->> 'name_en' <> 'Small Play Area 2 (sample)' or (w ->> 'updated_at')::timestamptz <= seen or w ->> 'source' is not null then
    raise exception 'FAIL CP33 edit: %', w; end if;
  e := pg_temp.s71_err(format('select jc_admin_place_save(%L, %L::jsonb, %L)', po, pay, seen));
  if e is distinct from 'STALE' then raise exception 'FAIL CP33b stale → %', e; end if;
  e := pg_temp.s71_err('select jc_admin_place_save(null, ''{"group": "parks", "kind": "park", "name_en": "X (sample)", "ref": "S71-1"}'', null)');
  if e is distinct from 'BAD_FIELDS/ref' then raise exception 'FAIL CP33c ref twice → %', e; end if;
  k := k + 3;
  -- CP34 an admin sets any status
  foreach s in array array['closed_now', 'coming', 'unconfirmed', 'open'] loop
    w := jc_admin_place_save(po, (pay::jsonb) || jsonb_build_object('status', s), (w ->> 'updated_at')::timestamptz);
    if w ->> 'status' <> s then raise exception 'FAIL CP34 status %: %', s, w; end if;
  end loop;
  k := k + 1;
  -- CP35 a member, an Events-, Pets- or Bookings-only admin can call no admin function
  foreach u in array array[r1, ea, pa, ba] loop
    perform pg_temp.s71_as(u);
    foreach s in array array['select jc_admin_places_list()',
        format('select jc_admin_place_save(null, %L::jsonb, null)', pay),
        format('select jc_admin_places_import(%L::jsonb)', jsonb_build_array(pay::jsonb - 'ref')),
        format('select jc_admin_place_remove(%L)', po), format('select jc_admin_place_check(%L, ''dismiss'', %L)', po, po),
        format('select jc_admin_places_still_open(array[%L]::uuid[])', po), 'select jc_admin_community_homes_set(false)'] loop
      e := pg_temp.s71_err(s);
      if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL CP35 % ran %: %', u, s, e; end if;
    end loop;
  end loop;
  k := k + 1;
  -- CP36 another community's admin can't see, edit or remove this community's place
  perform pg_temp.s71_as(a2);
  pb := (jc_admin_place_save(null, '{"group": "food", "kind": "cafe", "name_en": "Corner Cafe (sample)", "status": "open"}', null) ->> 'id')::uuid;
  if (jc_admin_places_list() -> 'places')::text like '%' || po::text || '%'
     or pg_temp.s71_err(format('select jc_admin_place_save(%L, %L::jsonb, now())', po, pay)) is distinct from 'NOT_FOUND'
     or pg_temp.s71_err(format('select jc_admin_place_remove(%L)', po)) is distinct from 'NOT_FOUND' then
    raise exception 'FAIL CP36 cross-community admin'; end if;
  k := k + 1;
  -- CP37 every place write logged one row naming the place id only (CP30 9 adds + CP32 + CP33 + CP34 4 = 15 saves)
  perform pg_temp.s71_pg($q$create temp table s71_log as select * from jc_admin_log where community_id = 'testville71'$q$);
  execute 'reset role';
  select count(*) into n from s71_log where action = 'place_save';
  if n <> 15 or exists (select 1 from s71_log where action like 'place%' and
                         (select array_agg(kk) from jsonb_object_keys(target) kk) is distinct from array['place']) then
    raise exception 'FAIL CP37 admin log: % rows', n; end if;
  if (select count(*) from s71_log where action = 'place_save' and target = jsonb_build_object('place', po)) <> 6 then
    raise exception 'FAIL CP37b log rows for one place'; end if;
  drop table s71_log;
  execute 'set local role authenticated';
  k := k + 2;

  -- CP38 developer source: a new place sent Open is stored Not confirmed; Coming soon stays; an admin can set it Open
  perform pg_temp.s71_as(a1);
  v := jc_admin_place_save(null, '{"group": "food", "kind": "restaurant", "name_en": "New Diner (sample)", "status": "open",
                                    "source": "developer", "ref": "S71-DEV"}', null);
  pdev := (v ->> 'id')::uuid;
  w := jc_admin_place_save(null, '{"group": "shops", "kind": "supermarket", "name_en": "Future Grocer (sample)",
                                    "status": "coming", "source": "developer"}', null);
  pcom := (w ->> 'id')::uuid;
  if v ->> 'status' <> 'unconfirmed' or w ->> 'status' <> 'coming' then raise exception 'FAIL CP38 developer add: % / %', v, w; end if;
  v := jc_admin_place_save(pdev, '{"group": "food", "kind": "restaurant", "name_en": "New Diner (sample)", "status": "open",
                                    "source": "developer", "ref": "S71-DEV"}', (v ->> 'updated_at')::timestamptz);
  if v ->> 'status' <> 'open' then raise exception 'FAIL CP38b admin sets open: %', v; end if;
  k := k + 2;

  -- ---------- import ----------
  select count(*) into n from jc_admin_places_list() x, jsonb_array_elements(x -> 'places');
  -- CP40 three rows added (one a developer "open" → Not confirmed, one Coming soon developer row stays Coming soon)
  rows := '[{"ref": "S71-I1", "group": "transport", "kind": "bus_stop", "name_en": "Stop A (sample)", "lat": 24.532, "lng": 54.432, "status": "open", "source": "operator"},
            {"ref": "S71-I2", "group": "marina", "kind": "beach", "name_en": "Beach B (sample)", "status": "open", "source": "developer"},
            {"ref": "S71-I3", "group": "schools", "kind": "nursery", "name_en": "Nursery C (sample)", "status": "coming", "source": "developer", "checked_on": "2026-11-01"}]';
  v := jc_admin_places_import(rows);
  if v is distinct from '{"added": 3, "updated": 0}'::jsonb then raise exception 'FAIL CP40 import: %', v; end if;
  w := jc_admin_places_list() -> 'places';
  if (select x ->> 'status' from jsonb_array_elements(w) x where x ->> 'ref' = 'S71-I2') <> 'unconfirmed'
     or (select x ->> 'status' from jsonb_array_elements(w) x where x ->> 'ref' = 'S71-I3') <> 'coming'
     or (select x ->> 'status' from jsonb_array_elements(w) x where x ->> 'ref' = 'S71-I1') <> 'open'
     or jsonb_array_length(w) <> n + 3 then
    raise exception 'FAIL CP40b import statuses: %', w; end if;
  k := k + 2;
  -- CP41 the same refs again update (no second copy); the developer "open" row stays Not confirmed
  v := jc_admin_places_import(replace(rows::text, '(sample)', '2 (sample)')::jsonb);
  w := jc_admin_places_list() -> 'places';
  if v is distinct from '{"added": 0, "updated": 3}'::jsonb or jsonb_array_length(w) <> n + 3
     or (select x ->> 'name_en' from jsonb_array_elements(w) x where x ->> 'ref' = 'S71-I1') <> 'Stop A 2 (sample)'
     or (select x ->> 'status' from jsonb_array_elements(w) x where x ->> 'ref' = 'S71-I2') <> 'unconfirmed' then
    raise exception 'FAIL CP41 re-import: % / %', v, w; end if;
  -- CP41b a re-import row without status / pin columns keeps the place's status and pin (only its keys change)
  v := jc_admin_places_import('[{"ref": "S71-I1", "name_en": "Stop A 3 (sample)"}]');
  w := (select x from jsonb_array_elements(jc_admin_places_list() -> 'places') x where x ->> 'ref' = 'S71-I1');
  if v is distinct from '{"added": 0, "updated": 1}'::jsonb or w ->> 'name_en' <> 'Stop A 3 (sample)' or w ->> 'status' <> 'open'
     or (w ->> 'lat')::float <> 24.532 or w ->> 'kind' <> 'bus_stop' or w ->> 'source' <> 'operator' then
    raise exception 'FAIL CP41b partial re-import: %', w; end if;
  k := k + 2;
  -- CP42 501 rows → TOO_MANY, nothing written
  e := pg_temp.s71_err(format('select jc_admin_places_import(%L::jsonb)',
         (select jsonb_agg(jsonb_build_object('group', 'parks', 'kind', 'park', 'name_en', 'Park ' || x || ' (sample)'))
            from generate_series(1, 501) x)));
  if e is distinct from 'TOO_MANY/500' or jsonb_array_length(jc_admin_places_list() -> 'places') <> n + 3 then
    raise exception 'FAIL CP42 501 rows → %', e; end if;
  k := k + 1;
  -- CP43 one bad row → nothing written, the row and the field named
  foreach s in array array[
      '[{"group": "parks", "kind": "park", "name_en": "Ok (sample)"}, {"group": "parks", "kind": "bus_stop", "name_en": "Bad (sample)"}]|BAD_FIELDS/2:kind',
      '[{"group": "parks", "kind": "park", "name_en": "Ok (sample)"}, {"group": "parks", "kind": "park", "name_en": "Ok (sample)"}, {"group": "parks", "kind": "park", "name_en": "' || repeat('x', 61) || '"}]|BAD_FIELDS/3:name_en',
      '[{"group": "parks", "kind": "park", "name_en": "Ok (sample)"}, {"group": "parks", "kind": "park", "name_en": "Far (sample)", "lat": 54.43, "lng": 24.53}]|BAD_FIELDS/2:pin',
      '[{"ref": "S71-Z", "group": "parks", "kind": "park", "name_en": "Ok (sample)"}, {"ref": "S71-Z", "group": "parks", "kind": "park", "name_en": "Twin (sample)"}]|BAD_FIELDS/2:ref',
      '[{"group": "nope", "kind": "park", "name_en": "Ok (sample)"}]|BAD_FIELDS/1:group',
      '[{"group": "parks", "kind": "park", "name_en": "Ok (sample)"}, {"group": "parks", "kind": "park", "name_en": "Huge (sample)", "lat": 1e999, "lng": 1}]|BAD_FIELDS/2:pin'] loop
    e := pg_temp.s71_err(format('select jc_admin_places_import(%L::jsonb)', split_part(s, '|', 1)));
    if e is distinct from split_part(s, '|', 2) then raise exception 'FAIL CP43 % → %', split_part(s, '|', 2), e; end if;
  end loop;
  if jsonb_array_length(jc_admin_places_list() -> 'places') <> n + 3 then raise exception 'FAIL CP43b something was written'; end if;
  k := k + 2;
  -- CP44 each imported place logged once per import (3 + 3 + 1), naming the place only
  execute 'reset role';
  if (select count(*) from jc_admin_log where community_id = 'testville71' and action = 'place_import') <> 7
     or exists (select 1 from jc_admin_log where community_id = 'testville71' and action = 'place_import'
                  and (select array_agg(kk) from jsonb_object_keys(target) kk) is distinct from array['place']) then
    raise exception 'FAIL CP44 import log'; end if;
  execute 'set local role authenticated'; perform pg_temp.s71_as(a1);
  k := k + 1;

  -- ---------- 6 months: Places to Check ----------
  -- CP45 an Open place last checked 7 months ago is in the stale list; one checked 5 months ago is not
  p7 := (jc_admin_place_save(null, '{"group": "sport", "kind": "gym", "name_en": "Old Gym (sample)", "status": "open"}', null) ->> 'id')::uuid;
  p5 := (jc_admin_place_save(null, '{"group": "sport", "kind": "court", "name_en": "Side Court (sample)", "status": "open"}', null) ->> 'id')::uuid;
  perform pg_temp.s71_pg(format($q$update jc_places set checked_at = now() - interval '7 months', status_at = now() - interval '8 months' where id = %L$q$, p7));
  perform pg_temp.s71_pg(format($q$update jc_places set checked_at = now() - interval '5 months', status_at = now() - interval '8 months' where id = %L$q$, p5));
  v := jc_admin_places_list() -> 'stale';
  if not v @> to_jsonb(array[p7]) or v @> to_jsonb(array[p5]) then raise exception 'FAIL CP45 stale: %', v; end if;
  k := k + 1;
  -- CP46 no place changes status from age alone: the 7-month place is still Open to residents
  perform pg_temp.s71_as(r1);
  v := pg_temp.s71_row(p7);
  if v ->> 'status' <> 'open' or v ->> 'checked' <> to_char((now() - interval '7 months') at time zone 'Asia/Dubai', 'YYYY-MM') then
    raise exception 'FAIL CP46 age: %', v; end if;
  k := k + 1;
  -- CP47 Mark All Still Open: open places among the ids get checked now; others untouched; logged per place
  perform pg_temp.s71_as(a1);
  v := jc_admin_places_still_open(array[p7, p5, pcom, pb]);
  if v ->> 'marked' <> '2' or (jc_admin_places_list() -> 'stale') @> to_jsonb(array[p7]) then
    raise exception 'FAIL CP47 still open: %', v; end if;
  k := k + 1;

  -- ================= row 1: residents read places =================
  perform pg_temp.s71_as(r1);
  v := jc_places_list();
  -- CP01 every place of this community and none of another's
  execute 'reset role';
  select count(*) into n from jc_places where community_id = 'testville71';
  execute 'set local role authenticated'; perform pg_temp.s71_as(r1);
  if jsonb_array_length(v) <> n or v::text like '%' || pb::text || '%' then raise exception 'FAIL CP01 list: % of %', jsonb_array_length(v), n; end if;
  -- CP02 exactly the resident keys
  if exists (select 1 from jsonb_array_elements(v) x
              where (select array_agg(kk order by kk) from jsonb_object_keys(x) kk) is distinct from
                    array['again_on', 'checked', 'closed_count', 'closed_last', 'court', 'group', 'id', 'kind', 'lat', 'lng', 'name_ar',
                          'name_en', 'note_ar', 'note_en', 'notopen_count', 'notopen_last', 'open_count', 'open_last', 'status']) then
    raise exception 'FAIL CP02 keys: %', v -> 0; end if;
  -- CP03 never source, evidence, ref, updated_by, a home or a person
  if v::text ~ '(S71-|Visited|site_visit|developer|operator)' or v::text like '%' || a1::text || '%'
     or v::text like '%' || h1::text || '%' then
    raise exception 'FAIL CP03 leak: %', v; end if;
  k := k + 3;
  -- CP04 the other community's member sees only theirs
  perform pg_temp.s71_as(rb);
  v := jc_places_list();
  if jsonb_array_length(v) <> 1 or (v -> 0 ->> 'id')::uuid <> pb then raise exception 'FAIL CP04 other community: %', v; end if;
  k := k + 1;
  -- CP05 The Community off: MODULE_OFF for residents; admins still work
  perform pg_temp.s71_pg($q$update jc_communities set modules = jsonb_set(modules, '{community,enabled}', 'false') where id = 'testville71'$q$);
  perform pg_temp.s71_as(r1);
  if pg_temp.s71_err('select jc_places_list()') is distinct from 'MODULE_OFF'
     or pg_temp.s71_err(format('select jc_place_report(%L, ''open'', null, null, null)', po)) is distinct from 'MODULE_OFF' then
    raise exception 'FAIL CP05 module off'; end if;
  perform pg_temp.s71_as(a1);
  if jsonb_array_length(jc_admin_places_list() -> 'places') <> n then raise exception 'FAIL CP05b admin while off'; end if;
  perform pg_temp.s71_pg($q$update jc_communities set modules = jsonb_set(modules, '{community,enabled}', 'true') where id = 'testville71'$q$);
  k := k + 2;
  -- CP06 anon can call nothing new (the full list is 00_grants G01)
  execute 'set local role anon';
  if pg_temp.s71_err('select jc_places_list()') not like 'permission denied%'
     or pg_temp.s71_err(format('select jc_place_report(%L, ''open'', null, null, null)', po)) not like 'permission denied%' then
    raise exception 'FAIL CP06 anon'; end if;
  execute 'set local role authenticated';
  k := k + 1;
  -- CP07 both tables: RLS on, no policies, no grant to anon / authenticated
  execute 'reset role';
  if exists (select 1 from pg_class where oid in ('public.jc_places'::regclass, 'public.jc_place_reports'::regclass)
              and not relrowsecurity)
     or exists (select 1 from pg_policies where tablename in ('jc_places', 'jc_place_reports'))
     or has_table_privilege('authenticated', 'public.jc_places', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.jc_place_reports', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_place_reports', 'select,insert,update,delete') then
    raise exception 'FAIL CP07 tables'; end if;
  -- CP27 the report row has no column for the person
  if (select array_agg(column_name::text order by column_name) from information_schema.columns
       where table_schema = 'public' and table_name = 'jc_place_reports')
     is distinct from array['community_id', 'created_at', 'home_id', 'id', 'kind', 'lat', 'lng', 'note', 'place_id', 'superseded', 'to_check'] then
    raise exception 'FAIL CP27 report columns'; end if;
  execute 'set local role authenticated';
  k := k + 2;

  -- ================= row 2: report rules =================
  perform pg_temp.s71_as(a1);
  pu := (jc_admin_place_save(null, '{"group": "parks", "kind": "park", "name_en": "Pocket Park (sample)", "lat": 24.533, "lng": 54.433}', null) ->> 'id')::uuid;
  pk := (jc_admin_place_save(null, '{"group": "food", "kind": "cafe", "name_en": "Kiosk (sample)", "status": "closed_now"}', null) ->> 'id')::uuid;
  pd := (jc_admin_place_save(null, '{"group": "shops", "kind": "pharmacy", "name_en": "Pharmacy (sample)"}', null) ->> 'id')::uuid;
  pc := (jc_admin_place_save(null, '{"group": "sport", "kind": "track", "name_en": "Loop Track (sample)", "status": "coming"}', null) ->> 'id')::uuid;
  px := (jc_admin_place_save(null, '{"group": "transport", "kind": "parking", "name_en": "Car Park (sample)", "status": "open", "lat": 24.534, "lng": 54.434}', null) ->> 'id')::uuid;
  pp := (jc_admin_place_save(null, '{"group": "marina", "kind": "marina", "name_en": "Boat Dock (sample)", "status": "open"}', null) ->> 'id')::uuid;
  pq := (jc_admin_place_save(null, '{"group": "faith", "kind": "other", "name_en": "Prayer Room (sample)"}', null) ->> 'id')::uuid;
  pr := (jc_admin_place_save(null, '{"group": "schools", "kind": "school", "name_en": "School (sample)"}', null) ->> 'id')::uuid;

  -- CP10 one home's "open" leaves a Not confirmed place Not confirmed
  perform pg_temp.s71_as(r1);
  if pg_temp.s71_rep(pu, 'open') <> 'counted' or pg_temp.s71_row(pu) ->> 'status' <> 'unconfirmed'
     or (pg_temp.s71_row(pu) ->> 'open_count')::int <> 1 then
    raise exception 'FAIL CP10 one home: %', pg_temp.s71_row(pu); end if;
  -- CP11 the same home again at once (CMP-c: no 30-day limit): taken, and still one home; again_on is always empty
  if pg_temp.s71_rep(pu, 'open') <> 'counted' or pg_temp.s71_row(pu) ->> 'status' <> 'unconfirmed'
     or (pg_temp.s71_row(pu) ->> 'open_count')::int <> 1 or pg_temp.s71_row(pu) -> 'again_on' <> 'null'::jsonb then
    raise exception 'FAIL CP11 again: %', pg_temp.s71_row(pu); end if;
  k := k + 2;
  -- CP12 a second home's "open" makes it Open; counts with the latest date; another home's again_on is null.
  -- The first report is made an hour old first: the flip's status_at is that report's time, so both still count.
  perform pg_temp.s71_pg(format($q$update jc_places set status_at = now() - interval '2 hours', updated_at = now() - interval '2 hours' where id = %L$q$, pu));
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '1 hour' where place_id = %L$q$, pu));
  perform pg_temp.s71_as(a1);
  seen := (select (x ->> 'updated_at')::timestamptz from jsonb_array_elements(jc_admin_places_list() -> 'places') x
            where (x ->> 'id')::uuid = pu);
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(pu, 'open') <> 'opened' then raise exception 'FAIL CP12 second home'; end if;
  perform pg_temp.s71_as(a1);
  -- CP29 a flip by residents makes an admin's open edit form STALE (it can't save the old status back)
  if pg_temp.s71_err(format('select jc_admin_place_save(%L, ''{"group": "parks", "kind": "park", "name_en": "Pocket Park (sample)"}'', %L)', pu, seen))
     is distinct from 'STALE' then raise exception 'FAIL CP29 flip → stale'; end if;
  if (select (x ->> 'status_at')::timestamptz from jsonb_array_elements(jc_admin_places_list() -> 'places') x
       where (x ->> 'id')::uuid = pu) <> now() - interval '1 hour' then
    raise exception 'FAIL CP12c status_at = the earliest counted report'; end if;
  perform pg_temp.s71_as(r3);
  v := pg_temp.s71_row(pu);
  if v ->> 'status' <> 'open' or (v ->> 'open_count')::int <> 2
     or v ->> 'open_last' <> to_char((now() at time zone 'Asia/Dubai')::date, 'YYYY-MM-DD')
     or v ->> 'again_on' is not null or v ->> 'checked' is null then
    raise exception 'FAIL CP12b open: %', v; end if;
  k := k + 4;
  -- CP13 two homes' "Temporarily closed" on an Open place → Closed for now at once, and into Places to Check.
  -- The first is made 30 minutes old: after the flip both closed reports count, and neither "open" does: the hour-old one,
  -- and the one given between the two (CMP-c: it is from before the change)
  if pg_temp.s71_rep(pu, 'temp_closed') <> 'counted' or pg_temp.s71_row(pu) ->> 'status' <> 'open' then
    raise exception 'FAIL CP13 first closed report'; end if;
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '30 minutes' where place_id = %L and home_id = %L$q$, pu, h3));
  perform pg_temp.s71_as(r4);
  if pg_temp.s71_rep(pu, 'temp_closed') <> 'closed' then raise exception 'FAIL CP13b second'; end if;
  v := pg_temp.s71_row(pu);
  if v ->> 'status' <> 'closed_now' or (v ->> 'closed_count')::int <> 2 or (v ->> 'open_count')::int <> 0 then
    raise exception 'FAIL CP13c: %', v; end if;
  perform pg_temp.s71_as(a1);
  if not exists (select 1 from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
                  where (x ->> 'place')::uuid = pu and x ->> 'kind' = 'temp_closed' and (x ->> 'homes')::int = 2) then
    raise exception 'FAIL CP13d to check: %', jc_admin_places_list() -> 'checks'; end if;
  k := k + 3;
  -- CP14 the same on a Not confirmed place
  perform pg_temp.s71_as(r1); perform pg_temp.s71_rep(pd, 'temp_closed');
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(pd, 'temp_closed') <> 'closed' or pg_temp.s71_row(pd) ->> 'status' <> 'closed_now' then
    raise exception 'FAIL CP14 unconfirmed → closed'; end if;
  k := k + 1;
  -- CP15 on a Coming soon place: Places to Check, status stays Coming soon
  perform pg_temp.s71_as(r1); perform pg_temp.s71_rep(pc, 'temp_closed');
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(pc, 'temp_closed') <> 'to_check' or pg_temp.s71_row(pc) ->> 'status' <> 'coming' then
    raise exception 'FAIL CP15 coming soon'; end if;
  perform pg_temp.s71_as(a1);
  if not exists (select 1 from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
                  where (x ->> 'place')::uuid = pc and x ->> 'kind' = 'temp_closed') then
    raise exception 'FAIL CP15b to check'; end if;
  k := k + 2;
  -- CP16 two homes' "open" on a Coming soon place make it Open
  perform pg_temp.s71_as(r3); perform pg_temp.s71_rep(pc, 'open');
  perform pg_temp.s71_as(r4);
  if pg_temp.s71_rep(pc, 'open') <> 'opened' or pg_temp.s71_row(pc) ->> 'status' <> 'open' then
    raise exception 'FAIL CP16 coming → open'; end if;
  k := k + 1;
  -- CP17 on a Closed for now place "Temporarily closed" changes nothing (not even Places to Check)
  perform pg_temp.s71_as(r1); perform pg_temp.s71_rep(pk, 'temp_closed');
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(pk, 'temp_closed') <> 'counted' or pg_temp.s71_row(pk) ->> 'status' <> 'closed_now' then
    raise exception 'FAIL CP17 closed stays'; end if;
  perform pg_temp.s71_as(a1);
  if exists (select 1 from jsonb_array_elements(jc_admin_places_list() -> 'checks') x where (x ->> 'place')::uuid = pk) then
    raise exception 'FAIL CP17b no item'; end if;
  k := k + 2;
  -- CP18 two homes' "open" make a Closed for now place Open again
  perform pg_temp.s71_as(r3); perform pg_temp.s71_rep(pk, 'open');
  perform pg_temp.s71_as(r4);
  if pg_temp.s71_rep(pk, 'open') <> 'opened' or pg_temp.s71_row(pk) ->> 'status' <> 'open' then
    raise exception 'FAIL CP18 reopen'; end if;
  k := k + 1;
  -- CP19 Closed for good, Never opened, Wrong details (note), Pin in the wrong spot: Places to Check only
  perform pg_temp.s71_as(r1);
  if pg_temp.s71_rep(px, 'closed_good') <> 'to_check' then raise exception 'FAIL CP19 closed for good'; end if;
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(px, 'never') <> 'to_check' then raise exception 'FAIL CP19 never'; end if;
  perform pg_temp.s71_as(r3);
  if jc_place_report(px, 'details', '  Opening hours changed (sample)  ', null, null) ->> 'outcome' <> 'to_check' then
    raise exception 'FAIL CP19 details'; end if;
  perform pg_temp.s71_as(r4);
  if jc_place_report(px, 'pin', null, 24.5351, 54.4351) ->> 'outcome' <> 'to_check' then raise exception 'FAIL CP19 pin'; end if;
  v := pg_temp.s71_row(px);
  if v ->> 'status' <> 'open' or (v ->> 'lat')::float <> 24.534 or (v ->> 'lng')::float <> 54.434 then
    raise exception 'FAIL CP19b changed: %', v; end if;
  perform pg_temp.s71_as(a1);
  v := jc_admin_places_list() -> 'checks';
  if (select count(*) from jsonb_array_elements(v) x where (x ->> 'place')::uuid = px) <> 4
     or not exists (select 1 from jsonb_array_elements(v) x where (x ->> 'place')::uuid = px and x ->> 'kind' = 'details'
                      and x ->> 'note' = 'Opening hours changed (sample)')
     or not exists (select 1 from jsonb_array_elements(v) x where (x ->> 'place')::uuid = px and x ->> 'kind' = 'pin'
                      and (x ->> 'lat')::float = 24.5351)
     or v::text like '%' || h3::text || '%' or v::text like '%' || r3::text || '%' then
    raise exception 'FAIL CP19c items: %', v; end if;
  k := k + 3;
  -- CP28 the report row holds the home, the choice, the date and the note
  execute 'reset role';
  if not exists (select 1 from jc_place_reports where place_id = px and home_id = h3 and kind = 'details'
                   and note = 'Opening hours changed (sample)' and created_at between now() and clock_timestamp() and lat is null) then
    raise exception 'FAIL CP28 report row'; end if;
  execute 'set local role authenticated';
  k := k + 1;
  -- CP20 Drop a Pin on a place with none: still unpinned until the admin uses the suggested pin
  perform pg_temp.s71_as(r1);
  if pg_temp.s71_err(format('select jc_place_report(%L, ''pin'', null, 24.536, 54.436)', pp)) is not null
     or pg_temp.s71_row(pp) -> 'lat' <> 'null'::jsonb then
    raise exception 'FAIL CP20 drop a pin: %', pg_temp.s71_row(pp); end if;
  perform pg_temp.s71_as(a1);
  select (x ->> 'report')::uuid into rep from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
   where (x ->> 'place')::uuid = pp and x ->> 'kind' = 'pin';
  v := jc_admin_place_check(pp, 'use_pin', rep);
  if (v ->> 'lat')::float <> 24.536 or (v ->> 'lng')::float <> 54.436 then raise exception 'FAIL CP20b use pin: %', v; end if;
  perform pg_temp.s71_as(r1);
  if (pg_temp.s71_row(pp) ->> 'lat')::float <> 24.536 then raise exception 'FAIL CP20c resident sees pin'; end if;
  k := k + 3;
  -- CP21 a report from before the last status change doesn't count
  perform pg_temp.s71_as(r1); perform pg_temp.s71_rep(pq, 'open');
  perform pg_temp.s71_pg(format($q$update jc_places set status_at = now() - interval '10 days' where id = %L$q$, pq));
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '11 days' where place_id = %L$q$, pq));
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(pq, 'open') <> 'counted' or pg_temp.s71_row(pq) ->> 'status' <> 'unconfirmed'
     or (pg_temp.s71_row(pq) ->> 'open_count')::int <> 1 then
    raise exception 'FAIL CP21 before status change: %', pg_temp.s71_row(pq); end if;
  k := k + 1;
  -- CP22 a report more than 180 days old doesn't count; one 179 days old does
  perform pg_temp.s71_as(r1); perform pg_temp.s71_rep(pr, 'open');
  perform pg_temp.s71_pg(format($q$update jc_places set status_at = now() - interval '400 days' where id = %L$q$, pr));
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '181 days' where place_id = %L$q$, pr));
  perform pg_temp.s71_as(r2);
  if pg_temp.s71_rep(pr, 'open') <> 'counted' then raise exception 'FAIL CP22 181 days counted'; end if;
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '179 days' where place_id = %L and home_id = %L$q$, pr, h1));
  -- r2's report leaves the window too, so r3's makes exactly two homes only if the 179-day one counts (review 3)
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '181 days' where place_id = %L and home_id = %L$q$, pr, h2));
  perform pg_temp.s71_as(r3);
  if pg_temp.s71_rep(pr, 'open') <> 'opened' then raise exception 'FAIL CP22b 179 days'; end if;
  k := k + 2;
  -- CP23 the same home on the same Open place, twice in a row and again after a month: taken each time (CMP-c)
  perform pg_temp.s71_as(r1);
  if pg_temp.s71_rep(p5, 'open') <> 'checked' or pg_temp.s71_rep(p5, 'open') <> 'checked' then
    raise exception 'FAIL CP23 at once'; end if;
  perform pg_temp.s71_pg(format($q$update jc_place_reports set created_at = now() - interval '31 days' where place_id = %L and home_id = %L$q$, p5, h1));
  if pg_temp.s71_rep(p5, 'open') <> 'checked' or pg_temp.s71_row(p5) -> 'again_on' <> 'null'::jsonb then
    raise exception 'FAIL CP23b after a month'; end if;
  k := k + 2;
  -- CP24 a member with no home: NO_HOME
  perform pg_temp.s71_as(rn);
  if pg_temp.s71_err(format('select jc_place_report(%L, ''open'', null, null, null)', po)) is distinct from 'NO_HOME' then
    raise exception 'FAIL CP24 no home'; end if;
  k := k + 1;
  -- CP25 bad fields and another community's place
  perform pg_temp.s71_as(r1);
  foreach s in array array[
      format('select jc_place_report(%L, ''open'', ''a note'', null, null)|BAD_FIELDS/note', po),
      format('select jc_place_report(%L, ''details'', %L, null, null)|BAD_FIELDS/note', po, repeat('x', 201)),
      format('select jc_place_report(%L, ''pin'', null, 54.43, 24.53)|BAD_FIELDS/pin', po),
      format('select jc_place_report(%L, ''pin'', null, 24.53, null)|BAD_FIELDS/pin', po),
      format('select jc_place_report(%L, ''open'', null, 24.53, 54.43)|BAD_FIELDS/pin', po),
      format('select jc_place_report(%L, ''gone'', null, null, null)|BAD_FIELDS/kind', po),
      format('select jc_place_report(%L, ''open'', null, null, null)|NOT_FOUND', pb)] loop
    e := pg_temp.s71_err(split_part(s, '|', 1));
    if e is distinct from split_part(s, '|', 2) then raise exception 'FAIL CP25 % → %', split_part(s, '|', 2), e; end if;
  end loop;
  k := k + 1;
  -- CP26 the 21st report from one home in a day: RATE_LIMITED
  perform pg_temp.s71_as(a1);
  perform jc_admin_places_import((select jsonb_agg(jsonb_build_object('group', 'parks', 'kind', 'other',
                                    'name_en', 'Bench ' || x || ' (sample)', 'ref', 'S71-D' || x)) from generate_series(1, 21) x));
  execute 'reset role';
  select count(*) into m0 from jc_place_reports where home_id = h4 and created_at > now() - interval '24 hours';
  execute 'set local role authenticated';
  perform pg_temp.s71_as(r4);
  i := 0; e := null;
  for u in select (x ->> 'id')::uuid from jsonb_array_elements(jc_places_list()) x where x ->> 'name_en' like 'Bench %' loop
    e := pg_temp.s71_err(format('select jc_place_report(%L, ''never'', null, null, null)', u));
    exit when e is not null;
    i := i + 1;
  end loop;
  execute 'reset role';
  select count(*) into n from jc_place_reports where home_id = h4 and created_at > now() - interval '24 hours';
  execute 'set local role authenticated';
  if e is null or e not like 'RATE_LIMITED/%' or n <> 20 or i <> 20 - m0 then
    raise exception 'FAIL CP26 daily cap: % after % (% today)', e, i, n; end if;
  k := k + 1;

  -- ================= row 3: Places to Check actions =================
  perform pg_temp.s71_as(a1);
  execute 'reset role';
  select count(*) into m0 from jc_admin_log where community_id = 'testville71' and action = 'place_check';
  execute 'set local role authenticated';
  -- CP50 wrong action for the item; an item of another place
  select (x ->> 'report')::uuid into rep from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
   where (x ->> 'place')::uuid = pu and x ->> 'kind' = 'temp_closed';
  if pg_temp.s71_err(format('select jc_admin_place_check(%L, ''use_pin'', %L)', pu, rep)) is distinct from 'BAD_FIELDS/action'
     or pg_temp.s71_err(format('select jc_admin_place_check(%L, ''dismiss'', %L)', px, rep)) is distinct from 'NOT_FOUND' then
    raise exception 'FAIL CP50 refusals'; end if;
  k := k + 1;
  -- CP51 Keep Closed: stays closed, the item's reports are gone
  v := jc_admin_place_check(pu, 'keep_closed', rep);
  execute 'reset role';
  if v ->> 'status' <> 'closed_now' or exists (select 1 from jc_place_reports where place_id = pu and to_check) then
    raise exception 'FAIL CP51 keep closed: %', v; end if;
  execute 'set local role authenticated';
  -- CP52 Reopen: Open, reports gone
  select (x ->> 'report')::uuid into rep from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
   where (x ->> 'place')::uuid = pd and x ->> 'kind' = 'temp_closed';
  v := jc_admin_place_check(pd, 'reopen', rep);
  execute 'reset role';
  if v ->> 'status' <> 'open' or exists (select 1 from jc_place_reports where place_id = pd and to_check) then
    raise exception 'FAIL CP52 reopen: %', v; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- CP53 Keep It (closed for good), Dismiss (never opened), Dismiss (details), Keep Pin: nothing changes on the place,
  -- each item's reports are gone
  foreach s in array array['closed_good|keep', 'never|dismiss', 'details|dismiss', 'pin|keep_pin'] loop
    select (x ->> 'report')::uuid into rep from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
     where (x ->> 'place')::uuid = px and x ->> 'kind' = split_part(s, '|', 1);
    v := jc_admin_place_check(px, split_part(s, '|', 2), rep);
    if v ->> 'status' <> 'open' or (v ->> 'lat')::float <> 24.534 then raise exception 'FAIL CP53 %: %', s, v; end if;
    execute 'reset role';
    if exists (select 1 from jc_place_reports where place_id = px and kind = split_part(s, '|', 1)) then
      raise exception 'FAIL CP53b % reports left', s; end if;
    execute 'set local role authenticated';
  end loop;
  if exists (select 1 from jsonb_array_elements(jc_admin_places_list() -> 'checks') x where (x ->> 'place')::uuid = px) then
    raise exception 'FAIL CP53c items left'; end if;
  k := k + 2;
  -- CP56 acting on an item deletes only the reports the admin saw: a newer one comes back as a new item
  select (x ->> 'report')::uuid into rep from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
   where (x ->> 'place')::uuid = pc and x ->> 'kind' = 'temp_closed';
  perform pg_temp.s71_pg(format($q$insert into jc_place_reports (place_id, community_id, home_id, kind, to_check, created_at)
                                   values (%L, 'testville71', %L, 'temp_closed', true, clock_timestamp() + interval '1 minute')$q$, pc, h3));
  perform jc_admin_place_check(pc, 'dismiss', rep);
  if (select (x ->> 'homes')::int from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
       where (x ->> 'place')::uuid = pc and x ->> 'kind' = 'temp_closed') is distinct from 1 then
    raise exception 'FAIL CP56 newer report kept: %', jc_admin_places_list() -> 'checks'; end if;
  k := k + 1;
  -- CP54 every action logged one row naming the place only (use_pin in CP20 came before m0)
  execute 'reset role';
  select count(*) into m1 from jc_admin_log where community_id = 'testville71' and action = 'place_check';
  if m1 - m0 <> 7 or exists (select 1 from jc_admin_log where community_id = 'testville71' and action = 'place_check'
                                 and target <> jsonb_build_object('place', target ->> 'place')) then
    raise exception 'FAIL CP54 check log: %', m1 - m0; end if;
  execute 'set local role authenticated';
  k := k + 1;
  -- CP55 Remove: the place and its reports go; logged
  perform jc_admin_place_remove(pk);
  execute 'reset role';
  if exists (select 1 from jc_places where id = pk) or exists (select 1 from jc_place_reports where place_id = pk)
     or not exists (select 1 from jc_admin_log where action = 'place_remove' and target = jsonb_build_object('place', pk)) then
    raise exception 'FAIL CP55 remove'; end if;
  execute 'set local role authenticated'; perform pg_temp.s71_as(a1);
  if pg_temp.s71_err(format('select jc_admin_place_remove(%L)', pk)) is distinct from 'NOT_FOUND' then
    raise exception 'FAIL CP55b remove twice'; end if;
  k := k + 2;

  -- ================= row 3: Show homes =================
  -- CP60 never set: the directory lists the homes as before
  perform pg_temp.s71_as(r1);
  v := jc_directory_list();
  if jsonb_array_length(v) <> 4 or exists (select 1 from jsonb_array_elements(v) x
       where (select array_agg(kk order by kk) from jsonb_object_keys(x) kk)
             is distinct from array['building', 'lat', 'lng', 'number', 'type', 'village']) then
    raise exception 'FAIL CP60 homes on: %', v; end if;
  k := k + 1;
  -- CP61 off: members get an empty list; only community.homes is written; logged
  perform pg_temp.s71_as(a1);
  v := jc_admin_community_homes_set(false);
  if v -> 'community' is distinct from '{"enabled": true, "homes": false}'::jsonb then raise exception 'FAIL CP61 flag: %', v; end if;
  perform pg_temp.s71_as(r1);
  if jc_directory_list() <> '[]'::jsonb then raise exception 'FAIL CP61b directory off'; end if;
  execute 'reset role';
  if not exists (select 1 from jc_admin_log where community_id = 'testville71' and action = 'homes_set'
                   and target = '{"on": false}'::jsonb and actor = a1) then raise exception 'FAIL CP61c log'; end if;
  execute 'set local role authenticated';
  k := k + 3;
  -- CP62 switching The Community off and on keeps the homes setting
  perform pg_temp.s71_as(a1);
  perform jc_admin_module_set('community', false);
  perform jc_admin_module_set('community', true);
  perform pg_temp.s71_as(r1);
  if jc_directory_list() <> '[]'::jsonb
     or jc_config_get('testville71') #>> '{modules,community,homes}' is distinct from 'false' then
    raise exception 'FAIL CP62 off / on keeps homes'; end if;
  k := k + 1;
  -- CP63 on again: the homes are back
  perform pg_temp.s71_as(a1);
  perform jc_admin_community_homes_set(true);
  perform pg_temp.s71_as(r1);
  if jsonb_array_length(jc_directory_list()) <> 4 then raise exception 'FAIL CP63 homes back'; end if;
  k := k + 1;
  -- CP64 the other community is untouched (never set → homes listed)
  perform pg_temp.s71_as(rb);
  if jsonb_array_length(jc_directory_list()) <> 1 then raise exception 'FAIL CP64 other community'; end if;
  k := k + 1;

  -- ================= row 4: retention =================
  -- CP70 the nightly run deletes place reports older than 180 days and keeps a 179-day-old one
  execute 'reset role';
  update jc_place_reports set created_at = now() - interval '181 days' where place_id = pq;
  update jc_place_reports set created_at = now() - interval '179 days' where place_id = pr and home_id = h1;
  perform jc_private.records_retention();
  if exists (select 1 from jc_place_reports where place_id = pq)
     or not exists (select 1 from jc_place_reports where place_id = pr and home_id = h1)
     or (select error from jc_maintenance_log where job = 'records_purge' order by id desc limit 1) is not null then
    raise exception 'FAIL CP70 retention'; end if;
  k := k + 1;
  -- CP71 the kind list: every group has `other`, and the eleven kinds Zeeshan named are each in their group
  if exists (select 1 from jsonb_each(jc_place_kinds()) g where not (g.value ? 'other'))
     or not (jc_place_kind_ok('sport', 'court') and jc_place_kind_ok('sport', 'pitch') and jc_place_kind_ok('parks', 'playground')
             and jc_place_kind_ok('transport', 'bus_stop') and jc_place_kind_ok('faith', 'community_centre')
             and jc_place_kind_ok('faith', 'mosque') and jc_place_kind_ok('sport', 'pool') and jc_place_kind_ok('parks', 'park')
             and jc_place_kind_ok('marina', 'beach') and jc_place_kind_ok('shops', 'shop') and jc_place_kind_ok('shops', 'clinic'))
     or (select count(*) from jsonb_object_keys(jc_place_kinds())) <> 8 then
    raise exception 'FAIL CP71 kinds'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's71_cmp_places: % checks passed', k;
end
$t$;
