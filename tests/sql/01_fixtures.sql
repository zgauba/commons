-- Shared fixtures for the SQL suite. build_dryrun.sh puts this file in EVERY part, after 00_grants and
-- before the slices, so anything defined here exists for every slice. Everything rolls back with the run.
--
-- THE RULE: a test never reads or writes a real community (Jubail, e2e, any future one). Every slice
-- creates its own community inside the dry-run transaction and uses only that. build_dryrun.sh refuses to
-- build a paste if a test file names the real community (the check lists the offending lines).
--
-- How to set up a slice (copy one of these into the slice's setup block, as postgres, before any role switch):
--
--   1. Small community (most slices): own ids `testvilleNN` / `testvilleNNb` (NN = slice number), one village.
--        insert into jc_communities (id, name_en, map_lat, map_lng, modules)
--        values ('testville45', 'Testville 45', 24.53, 54.43, '{"events": {"enabled": true}}');
--        insert into jc_villages (community_id, key, name_en) values ('testville45', 'north', 'North');
--        perform jc_code_set('testville45', 'join', 'S45-JOIN-CODE-01');
--
--   2. Island-shaped community (when a test needs real-world village structure):
--        perform pg_temp.jc_test_island('testisle45');
--      gives 8 villages (6 delivered, 2 upcoming with a delivery label, `marina` is a sub-village of `harbour`),
--      every module switched OFF (bookings keeps its quota rules: 1 per home per day, 2 active), Dubai time,
--      map centre 24.552 / 54.49, and no codes: set the ones the slice needs with jc_code_set.
--      Village keys: east, future (upcoming), harbour, marina (in harbour), hills, far (upcoming), shore, souk.
--
-- Call fixture helpers as postgres only (in setup, before `set local role authenticated`): they insert directly
-- and have no grant to authenticated. Module keys the fixture leaves out fall back to the code's defaults.
-- Global jobs (jc_snapshot_run, jc_pets_retention, jc_purge_orphan_users) and global counts DO see real rows:
-- assert on your own community's rows, or compare before/after, never on a global total.
-- Before shipping a fixture change, also run the suite with --residents (build_dryrun.sh), so it is proved to pass
-- while the real communities hold residents.
--
-- Ids must match ^[a-z][a-z0-9-]{1,30}$ and be unique across the suite (grep tests/sql before picking one).
-- Test users: fixed uuids '00000000-0000-4000-8000-0000000NNxxx' with emails '<name>@sNN.test'.

create or replace function pg_temp.jc_test_island(p_id text) returns void
language plpgsql as $f$
begin
  insert into jc_communities (id, name_en, name_ar, map_lat, map_lng, map_zoom, tz, modules)
  values (p_id, 'Test Isle ' || p_id, 'جزيرة الاختبار', 24.552, 54.49, 13, 'Asia/Dubai',
          '{"bookings": {"enabled": false, "per_home_active": 2, "per_home_per_day": 1},
            "events": {"enabled": false}, "pets": {"enabled": false}}');
  insert into jc_villages (community_id, key, name_en, name_ar, sort, status, delivery_label) values
    (p_id, 'east',    'East',    'الشرق',  10, 'delivered', null),
    (p_id, 'future',  'Future',  'المستقبل', 20, 'upcoming',  'Late 2027'),
    (p_id, 'harbour', 'Harbour', 'المرفأ', 30, 'delivered', null),
    (p_id, 'hills',   'Hills',   'التلال', 40, 'delivered', null),
    (p_id, 'far',     'Far',     'البعيد', 50, 'upcoming',  '2030'),
    (p_id, 'shore',   'Shore',   'الشاطئ', 60, 'delivered', null),
    (p_id, 'souk',    'Souk',    'السوق',  70, 'delivered', null);
  insert into jc_villages (community_id, key, name_en, name_ar, sort, status, parent_key)
  values (p_id, 'marina', 'Marina', 'المرسى', 31, 'delivered', 'harbour');
end
$f$;

-- RE-2: the shared events organizer code is retired, so an events organizer in a test is an AG-1 `events` role
-- (jc_module_admins), exactly what a community admin gives by email. Gives p_user the role p_scope in the community
-- of p_user's account. Callable mid-test from any role: it steps out to postgres for the insert and puts the caller's
-- role back (granted to authenticated for that reason only; it rolls back with the run like every fixture).
create or replace function pg_temp.jc_test_role(p_user uuid, p_scope text) returns void
language plpgsql as $f$
declare r text := current_user;
begin
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope)
  select p_user, a.community_id, p_scope from jc_accounts a where a.user_id = p_user;
  if not found then raise exception 'jc_test_role: % has no account', p_user; end if;
  if r <> current_user then execute format('set local role %I', r); end if;
end
$f$;
grant execute on function pg_temp.jc_test_role(uuid, text) to authenticated;
