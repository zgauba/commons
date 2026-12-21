-- AM-1a — community admins switch modules on / off (DB half).
-- Done-when (docs/plans/AM-1a-contract.md): row 1 MS01–MS06 · row 2 MS10–MS14 · row 3 MS20–MS28 · row 4 MS30–MS31 · reviews 2026-12-11: MS07–MS09 (shapes), MS15 (anon), MS04c, MS31 (both directions).
-- Each fails on the code live before AM-1a (jc_admin_module_set doesn't exist).
-- Own communities (testville45, testville45b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004501';  -- community admin (community code)
  r1 uuid := '00000000-0000-4000-8000-000000004502';  -- resident with a home and a pet
  ea uuid := '00000000-0000-4000-8000-000000004503';  -- Events-only admin (by link)
  pa uuid := '00000000-0000-4000-8000-000000004504';  -- Pets-only admin (by link)
  cc uuid := '00000000-0000-4000-8000-000000004505';  -- Cats coordinator (by link)
  c2 uuid := '00000000-0000-4000-8000-000000004506';  -- community admin of testville45b
  v jsonb; before jsonb; other jsonb; k int := 0; n int; n2 int; e text; s text; tok text;
begin
  execute $f$create function pg_temp.s45_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s45_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s45_as(uuid), pg_temp.s45_err(text) to authenticated';
  execute 'grant execute on function pg_temp.s45_err(text) to anon';   -- MS15: the refusal must come from jc_admin_module_set

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s45.test'), (r1, 'r1@s45.test'), (ea, 'ea@s45.test'),
    (pa, 'pa@s45.test'), (cc, 'cc@s45.test'), (c2, 'c2@s45.test');
  -- testville45 has no `cats` key (like the real island today); bookings carries its own settings
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville45', 'Testville 45', 24.53, 54.43,
     '{"events": {"enabled": true}, "bookings": {"enabled": true, "per_home_active": 2, "per_home_per_day": 1},
       "pets": {"enabled": true}}'),
    ('testville45b', 'Testville 45b', 24.53, 54.43,
     '{"events": {"enabled": true}, "pets": {"enabled": false}}');
  insert into jc_villages (community_id, key, name_en) values ('testville45', 'north', 'North');
  insert into jc_events (community_id, slug, title_en, status) values ('testville45', 'picnic45', 'Picnic', 'live');
  insert into jc_cats (community_id, num, name) values ('testville45', 1, 'Tabby');
  perform jc_code_set('testville45', 'join', 'S45-JOIN-CODE-01');
  perform jc_code_set('testville45', 'community', 'S45-COMMUNITY-01');
  perform jc_code_set('testville45b', 'join', 'S45-JOIN-CODE-02');
  perform jc_code_set('testville45b', 'community', 'S45-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s45_as(c1); perform jc_join('testville45', 'S45-JOIN-CODE-01'); perform jc_admin_unlock('S45-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  foreach s in array array[r1::text, ea::text, pa::text, cc::text] loop
    perform pg_temp.s45_as(s::uuid); perform jc_join('testville45', 'S45-JOIN-CODE-01');
  end loop;
  perform pg_temp.s45_as(c2); perform jc_join('testville45b', 'S45-JOIN-CODE-02'); perform jc_admin_unlock('S45-COMMUNITY-02');
  perform pg_temp.jc_test_role(c2, 'community');   -- FBR M2: only a named community admin adds admins
  perform pg_temp.s45_as(r1); perform jc_home_claim('north', 'villa', null, '45');
  perform jc_pet_save(null, '{"species": "dog", "name": "Rolo"}');
  perform pg_temp.s45_as(c1); perform jc_admin_facility_save(null, '{"kind": "tennis", "name_en": "Court 45"}');
  -- module-only admins, the invite-link way (cats needs the module on to accept? no: the scope is per person)
  foreach s in array array['events', 'pets', 'cats'] loop
    perform pg_temp.s45_as(c1); tok := jc_module_admin_link_create(s) ->> 'token';
    perform pg_temp.s45_as(case s when 'events' then ea when 'pets' then pa else cc end);
    perform jc_module_admin_accept(tok);
  end loop;
  execute 'reset role';
  select modules into other from jc_communities where id = 'testville45b';
  execute 'set local role authenticated';

  -- ---------- row 1: switching ----------
  perform pg_temp.s45_as(c1);
  -- MS01 off: only pets.enabled changes; the answer is the community's modules
  v := jc_admin_module_set('pets', false);
  if v is distinct from '{"events": {"enabled": true}, "bookings": {"enabled": true, "per_home_active": 2, "per_home_per_day": 1},
                          "pets": {"enabled": false}}'::jsonb then
    raise exception 'FAIL MS01 pets off: %', v; end if;
  k := k + 1;
  -- MS02 bookings off and on again: its own settings survive both writes
  perform jc_admin_module_set('bookings', false);
  v := jc_admin_module_set('bookings', true);
  if v -> 'bookings' is distinct from '{"enabled": true, "per_home_active": 2, "per_home_per_day": 1}'::jsonb
     or v -> 'events' is distinct from '{"enabled": true}'::jsonb then
    raise exception 'FAIL MS02 bookings settings kept: %', v; end if;
  k := k + 1;
  -- MS03a a module with no entry reads as off: the public config doesn't say on, a resident's Cats call is refused
  if (jc_config_get('testville45') #>> '{modules,cats,enabled}')::boolean is true then
    raise exception 'FAIL MS03a config cats before: %', jc_config_get('testville45') -> 'modules'; end if;
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_cats_public()');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL MS03b cats missing key → %', e; end if;
  perform pg_temp.s45_as(c1);
  k := k + 2;
  -- MS03 a module with no entry yet: cats on creates {"enabled": true}
  v := jc_admin_module_set('cats', true);
  if v -> 'cats' is distinct from '{"enabled": true}'::jsonb then raise exception 'FAIL MS03 cats created: %', v; end if;
  k := k + 1;
  -- MS04 one log row per real change, with module + state only (pets off, bookings off, bookings on, cats on)
  execute 'reset role';
  select count(*) into n from jc_admin_log where community_id = 'testville45' and action = 'module_set';
  if n <> 4 then raise exception 'FAIL MS04 log rows: %', n; end if;
  if not exists (select 1 from jc_admin_log where community_id = 'testville45' and action = 'module_set'
                  and target = '{"module": "pets", "on": false}'::jsonb) then
    raise exception 'FAIL MS04b log content'; end if;
  -- MS04c the "on" state is logged as on, and the actor is the admin who switched
  if not exists (select 1 from jc_admin_log where community_id = 'testville45' and action = 'module_set'
                  and target = '{"module": "cats", "on": true}'::jsonb and actor = c1) then
    raise exception 'FAIL MS04c on + actor'; end if;
  k := k + 3;
  -- MS05 the same state again: nothing changes, no log row, the answer is still the modules
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c1);
  execute 'reset role';
  select modules into before from jc_communities where id = 'testville45';
  execute 'set local role authenticated';
  v := jc_admin_module_set('pets', false);
  if v is distinct from before then raise exception 'FAIL MS05 same-state answer: %', v; end if;
  execute 'reset role';
  select count(*) into n from jc_admin_log where community_id = 'testville45' and action = 'module_set';
  if n <> 4 then raise exception 'FAIL MS05b same state logged: %', n; end if;
  if (select modules from jc_communities where id = 'testville45') is distinct from before then
    raise exception 'FAIL MS05c same state changed modules'; end if;
  k := k + 3;
  -- MS06 switching a missing module off creates {"enabled": false}? No: a missing key already reads as off,
  -- so it is the same state — nothing is written
  update jc_communities set modules = modules - 'cats' where id = 'testville45';
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c1);
  v := jc_admin_module_set('cats', false);
  if v ? 'cats' then raise exception 'FAIL MS06 missing + off wrote a key: %', v; end if;
  execute 'reset role';
  select count(*) into n from jc_admin_log where community_id = 'testville45' and action = 'module_set';
  if n <> 4 then raise exception 'FAIL MS06b missing + off logged: %', n; end if;
  k := k + 1;
  update jc_communities set modules = jsonb_set(modules, '{cats}', '{"enabled": true}') where id = 'testville45';
  k := k + 1;

  -- ---------- row 2: refusals (nothing changes, no log row) ----------
  select modules into before from jc_communities where id = 'testville45';
  select count(*) into n from jc_admin_log where community_id = 'testville45' and action = 'module_set';
  execute 'set local role authenticated';
  -- MS10 module-only admins and a resident
  foreach s in array array[ea::text, pa::text, cc::text, r1::text] loop
    perform pg_temp.s45_as(s::uuid);
    e := pg_temp.s45_err('select jc_admin_module_set(''pets'', true)');
    if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL MS10 % → %', s, e; end if;
    k := k + 1;
  end loop;
  -- MS11 modules that can't be switched
  perform pg_temp.s45_as(c1);
  foreach s in array array['', 'Events', 'directory', 'Community', 'Marketplace', 'Borrow'] loop   -- R6a: 'community', MK-a: 'marketplace', MK-d: 'borrow' are switchable now
    e := pg_temp.s45_err(format('select jc_admin_module_set(%L, true)', s));
    if e is distinct from 'BAD_MODULE' then raise exception 'FAIL MS11 % → %', to_json(s), e; end if;
    k := k + 1;
  end loop;
  -- MS12 a null module
  e := pg_temp.s45_err('select jc_admin_module_set(null, true)');
  if e is distinct from 'BAD_MODULE' then raise exception 'FAIL MS12 null module → %', e; end if;
  k := k + 1;
  -- MS13 a null state
  e := pg_temp.s45_err('select jc_admin_module_set(''pets'', null)');
  if e is distinct from 'BAD_VALUE' then raise exception 'FAIL MS13 null state → %', e; end if;
  k := k + 1;
  -- MS15 anon can't call it at all
  execute 'reset role'; execute 'set local role anon';
  e := pg_temp.s45_err('select jc_admin_module_set(''pets'', true)');
  if e is distinct from 'permission denied for function jc_admin_module_set' then raise exception 'FAIL MS15 anon → %', e; end if;
  execute 'reset role'; execute 'set local role authenticated';
  k := k + 1;
  -- MS14 none of the above changed anything or logged anything
  execute 'reset role';
  if (select modules from jc_communities where id = 'testville45') is distinct from before then
    raise exception 'FAIL MS14 a refusal changed modules'; end if;
  select count(*) into n2 from jc_admin_log where community_id = 'testville45' and action = 'module_set';
  if n2 <> n then raise exception 'FAIL MS14b a refusal logged: % → %', n, n2; end if;
  k := k + 2;

  -- ---------- row 3: residents feel it at once; rows are kept ----------
  select count(*) into n from jc_pets where community_id = 'testville45';
  execute 'set local role authenticated';
  -- MS20 pets is off (MS01): a resident's Pets call is refused, the public config says off
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_pets_list(''all'')');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL MS20 pets off → %', e; end if;
  if (jc_config_get('testville45') #>> '{modules,pets,enabled}')::boolean is not false then
    raise exception 'FAIL MS20b config pets: %', jc_config_get('testville45') -> 'modules'; end if;
  k := k + 2;
  -- MS21 switched back on: the call works again
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('pets', true);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_pets_list(''all'')');
  if e is not null then raise exception 'FAIL MS21 pets on → %', e; end if;
  k := k + 1;
  -- MS22 every pet is still there
  execute 'reset role';
  select count(*) into n2 from jc_pets where community_id = 'testville45';
  if n < 1 or n2 <> n then raise exception 'FAIL MS22 pets kept: % → %', n, n2; end if;
  k := k + 1;
  -- MS23 cats switched on where there was no key (MS03): the public config shows it on
  if (jc_config_get('testville45') #>> '{modules,cats,enabled}')::boolean is not true then
    raise exception 'FAIL MS23 config cats: %', jc_config_get('testville45') -> 'modules'; end if;
  k := k + 1;

  -- MS24 Bookings is the compliance kill switch: switched off, a resident's Bookings call is refused
  select count(*) into n from jc_facilities where community_id = 'testville45';
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('bookings', false);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_facilities_list()');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL MS24 bookings off → %', e; end if;
  k := k + 1;
  -- MS25 switched back on: the call works again and lists the court
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('bookings', true);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_facilities_list()');
  if e is not null then raise exception 'FAIL MS25 bookings on → %', e; end if;
  k := k + 1;
  -- MS26 the court is still there, settings kept
  execute 'reset role';
  select count(*) into n2 from jc_facilities where community_id = 'testville45';
  if n < 1 or n2 <> n then raise exception 'FAIL MS26 courts kept: % → %', n, n2; end if;
  if (select modules -> 'bookings' from jc_communities where id = 'testville45')
     is distinct from '{"enabled": true, "per_home_active": 2, "per_home_per_day": 1}'::jsonb then
    raise exception 'FAIL MS26b bookings settings'; end if;
  k := k + 2;

  -- MS27 Events (the launch module): off → a resident's Events call is refused; on → works; events kept
  select count(*) into n from jc_events where community_id = 'testville45';
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('events', false);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_events_list()');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL MS27 events off → %', e; end if;
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('events', true);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_events_list()');
  if e is not null then raise exception 'FAIL MS27b events on → %', e; end if;
  execute 'reset role';
  select count(*) into n2 from jc_events where community_id = 'testville45';
  if n < 1 or n2 <> n then raise exception 'FAIL MS27c events kept: % → %', n, n2; end if;
  k := k + 3;
  -- MS28 Cats where the key exists (on since MS03 / restored after MS06): off → refused; on → works; cats kept
  select count(*) into n from jc_cats where community_id = 'testville45';
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('cats', false);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_cats_public()');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL MS28 cats off → %', e; end if;
  perform pg_temp.s45_as(c1); perform jc_admin_module_set('cats', true);
  perform pg_temp.s45_as(r1);
  e := pg_temp.s45_err('select jc_cats_public()');
  if e is not null then raise exception 'FAIL MS28b cats on → %', e; end if;
  execute 'reset role';
  select count(*) into n2 from jc_cats where community_id = 'testville45';
  if n < 1 or n2 <> n then raise exception 'FAIL MS28c cats kept: % → %', n, n2; end if;
  k := k + 3;

  -- ---------- row 4: only the admin's own community ----------
  -- MS30 testville45b untouched by every switch above
  if (select modules from jc_communities where id = 'testville45b') is distinct from other then
    raise exception 'FAIL MS30 other community changed'; end if;
  if exists (select 1 from jc_admin_log where community_id = 'testville45b' and action = 'module_set') then
    raise exception 'FAIL MS30b other community logged'; end if;
  k := k + 2;
  -- MS31 the other direction: testville45b's own admin switches there; testville45 is untouched
  select modules into before from jc_communities where id = 'testville45';
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c2);
  v := jc_admin_module_set('pets', true);
  if v -> 'pets' is distinct from '{"enabled": true}'::jsonb then raise exception 'FAIL MS31 45b pets: %', v; end if;
  execute 'reset role';
  if (select modules from jc_communities where id = 'testville45') is distinct from before then
    raise exception 'FAIL MS31b testville45 changed'; end if;
  k := k + 2;

  -- ---------- review cases: odd shapes (hand-edited flags) ----------
  -- MS07 modules = '{}': switching on creates just that key
  update jc_communities set modules = '{}' where id = 'testville45b';
  execute 'set local role authenticated';
  perform pg_temp.s45_as(c2);
  v := jc_admin_module_set('cats', true);
  if v is distinct from '{"cats": {"enabled": true}}'::jsonb then raise exception 'FAIL MS07 empty modules: %', v; end if;
  k := k + 1;
  -- MS08 an entry that isn't an object reads as off and is replaced by an object, never an array
  execute 'reset role';
  update jc_communities set modules = '{"pets": true}' where id = 'testville45b';
  execute 'set local role authenticated';
  v := jc_admin_module_set('pets', false);
  if v is distinct from '{"pets": true}'::jsonb then raise exception 'FAIL MS08 scalar + off: %', v; end if;
  v := jc_admin_module_set('pets', true);
  if v is distinct from '{"pets": {"enabled": true}}'::jsonb then raise exception 'FAIL MS08b scalar + on: %', v; end if;
  k := k + 2;
  -- MS09 a non-boolean enabled reads as off, no cast error, and keeps the entry's other settings
  execute 'reset role';
  update jc_communities set modules = '{"bookings": {"enabled": "maybe", "per_home_active": 3}}' where id = 'testville45b';
  execute 'set local role authenticated';
  e := pg_temp.s45_err('select jc_admin_module_set(''bookings'', true)');
  if e is not null then raise exception 'FAIL MS09 odd enabled → %', e; end if;
  execute 'reset role';
  if (select modules -> 'bookings' from jc_communities where id = 'testville45b')
     is distinct from '{"enabled": true, "per_home_active": 3}'::jsonb then
    raise exception 'FAIL MS09b odd enabled result'; end if;
  k := k + 2;
  execute 'reset role';                                          -- ends as postgres, like every slice

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's45_module_switch: % checks passed', k;
end
$t$;
