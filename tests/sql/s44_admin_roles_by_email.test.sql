-- AG-1a — give admin roles by email (DB half).
-- Done-when (docs/plans/AG-1a-contract.md): row 1 AG01–AG08 · row 2 AG10–AG18 · row 3 AG20–AG23 · row 4 AG30–AG36 ·
-- row 5 AG40–AG41 · row 5b AG45–AG48. Reviews 2026-12-10: AG06 per admin, AG18 give limit, AG21b only the roles shown,
-- AG36 a non-community code unlock. Two admins stepping down at once can't run in one DO block: it rests on the shared
-- advisory lock (same key as jc_module_admin_revoke), traced by both reviews. Each fails on the code live before AG-1a (the functions / keys / role don't exist).
-- LAD-b (docs/plans/LAD-b-contract.md), second block: row 1 LAD01–LAD03 · row 2 LAD04–LAD07 · row 3 LAD08–LAD10b ·
-- row 4 LAD11–LAD12 · row 4b LAD18 · row 5 LAD13–LAD17 · row 6 LAD06–LAD07. On the function live before LAD-b the block
-- stops at LAD13 (the second word was refused); LAD15–LAD17 pass before and after (regression guards). A refused call's
-- "nothing changed" checks (LAD02–LAD03b, LAD17) run after s44_err rolled its subtransaction back, as an RPC call does.
-- Own communities (testville44, testville44b, testville44c, testville44d) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004401';  -- community admin (community code)
  ca uuid := '00000000-0000-4000-8000-000000004402';  -- second community admin (given by email)
  r1 uuid := '00000000-0000-4000-8000-000000004403';  -- resident with a home and a name
  r2 uuid := '00000000-0000-4000-8000-000000004404';  -- resident, no home, no name
  ea uuid := '00000000-0000-4000-8000-000000004405';  -- Events-only admin (by link)
  ob uuid := '00000000-0000-4000-8000-000000004406';  -- member of testville44b
  mk uuid := '00000000-0000-4000-8000-000000004407';  -- Marketplace-only admin
  o2 uuid := '00000000-0000-4000-8000-000000004408';  -- community admin of testville44b
  v jsonb; k int := 0; n int; e text; s text; tok text; m_r1 text; m_ea text;
begin
  execute $f$create function pg_temp.s44_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s44_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s44_as(uuid), pg_temp.s44_err(text) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s44.test'), (ca, 'ca@s44.test'), (r1, 'Rana.One@S44.test'),
    (r2, 'r2@s44.test'), (ea, 'ea@s44.test'), (ob, 'ob@s44.test'), (mk, 'mk@s44.test'), (o2, 'o2@s44.test');
  m_r1 := jc_mask_email('Rana.One@S44.test'); m_ea := jc_mask_email('ea@s44.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville44', 'Testville 44', 24.53, 54.43,
     '{"events": {"enabled": true}, "bookings": {"enabled": true}, "pets": {"enabled": true}, "cats": {"enabled": true}}'),
    ('testville44b', 'Testville 44b', 24.53, 54.43, '{}');
  insert into jc_villages (community_id, key, name_en) values ('testville44', 'north', 'North');
  perform jc_code_set('testville44', 'join', 'S44-JOIN-CODE-01');
  perform jc_code_set('testville44', 'community', 'S44-COMMUNITY-01');
  perform jc_code_set('testville44b', 'join', 'S44-JOIN-CODE-02');
  perform jc_code_set('testville44b', 'community', 'S44-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s44_as(c1); perform jc_join('testville44', 'S44-JOIN-CODE-01'); perform jc_admin_unlock('S44-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  perform jc_display_name_set('Cee');
  foreach s in array array[ca::text, r1::text, r2::text, ea::text, mk::text] loop
    perform pg_temp.s44_as(s::uuid); perform jc_join('testville44', 'S44-JOIN-CODE-01');
  end loop;
  perform pg_temp.s44_as(r1); perform jc_display_name_set('Rana'); perform jc_home_claim('north', 'villa', null, '44');
  perform pg_temp.s44_as(ob); perform jc_join('testville44b', 'S44-JOIN-CODE-02');
  perform pg_temp.s44_as(o2); perform jc_join('testville44b', 'S44-JOIN-CODE-02');
  -- ea becomes Events admin through an invite link (the old way)
  perform pg_temp.s44_as(c1); tok := jc_module_admin_link_create('events') ->> 'token';
  perform pg_temp.s44_as(ea); perform jc_module_admin_accept(tok);

  -- ---------- row 1: find ----------
  perform pg_temp.s44_as(c1);
  -- AG01 exact address, case and outer spaces ignored: name, named, masked email, home, roles
  v := jc_admin_member_find('  rana.one@s44.TEST ');
  if v ->> 'user_id' <> r1::text or v ->> 'name' <> 'Rana' or (v ->> 'named')::boolean is not true
     or v ->> 'email_masked' <> m_r1 or v ->> 'village' <> 'north' or v ->> 'number' <> '44' or v ->> 'type' <> 'villa'
     or v -> 'roles' <> '[]'::jsonb or v ? 'error' then
    raise exception 'FAIL AG01 find: %', v; end if;
  k := k + 1;
  -- AG02 no name, no home: the masked email stands in for the name; home fields empty; roles listed
  v := jc_admin_member_find('ea@s44.test');
  if (v ->> 'named')::boolean is not false or v ->> 'name' <> m_ea
     or v ->> 'village' is not null or v -> 'roles' <> '["events"]'::jsonb then
    raise exception 'FAIL AG02 unnamed / roles: %', v; end if;
  -- a code unlock counts as a held role too
  if jc_admin_member_find('c1@s44.test') -> 'roles' <> '["community"]'::jsonb then raise exception 'FAIL AG02b code role'; end if;
  k := k + 2;
  -- AG03 every miss is the same answer: unknown address, other community, empty, malformed, partial
  foreach s in array array['nobody@s44.test', 'ob@s44.test', '', '   ', 'rana.one', '@s44.test', 'rana.one@s44', '%@s44.test'] loop
    v := jc_admin_member_find(s);
    if v is distinct from '{"error": "NOT_FOUND"}'::jsonb then raise exception 'FAIL AG03 % → %', to_json(s), v; end if;
    k := k + 1;
  end loop;
  v := jc_admin_member_find(null);
  if v is distinct from '{"error": "NOT_FOUND"}'::jsonb then raise exception 'FAIL AG03n null → %', v; end if;
  k := k + 1;
  -- AG04 a module-only admin and a resident are refused
  perform pg_temp.s44_as(ea);
  e := pg_temp.s44_err('select jc_admin_member_find(''r2@s44.test'')');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL AG04 events admin: %', e; end if;
  perform pg_temp.s44_as(r1);
  e := pg_temp.s44_err('select jc_admin_member_find(''r2@s44.test'')');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL AG04b resident: %', e; end if;
  k := k + 2;
  -- AG05 the 31st lookup in an hour is refused. A miss counts: it answers (never raises), so its increment is part of
  -- a call that succeeds — in one transaction this proves the mechanism, not a separate commit.
  perform pg_temp.s44_as(c1);
  execute 'reset role';
  select coalesce(max(r.n), 0) into n from jc_rate r where r.user_id = c1 and r.bucket = 'admin_find';
  execute 'set local role authenticated';
  perform jc_admin_member_find('nobody-x@s44.test');
  execute 'reset role';
  if (select r.n from jc_rate r where r.user_id = c1 and r.bucket = 'admin_find') <> n + 1 then
    raise exception 'FAIL AG05a a miss was not counted'; end if;
  execute 'set local role authenticated';
  n := n + 1;
  for i in 1..(30 - n) loop perform jc_admin_member_find('nobody' || i || '@s44.test'); end loop;
  e := pg_temp.s44_err('select jc_admin_member_find(''rana.one@s44.test'')');
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL AG05 31st lookup: %', e; end if;
  k := k + 2;

  -- ---------- row 2: give ----------
  perform pg_temp.s44_as(c1);
  -- AG10 one or more roles at once; answer lists the roles added; saved; logged with ids + roles only
  v := jc_admin_roles_give(r1, array['pets', 'events', 'pets']);
  if v -> 'added' <> '["events", "pets"]'::jsonb then raise exception 'FAIL AG10 added: %', v; end if;
  execute 'reset role';
  if (select count(*) from jc_module_admins where user_id = r1 and community_id = 'testville44' and scope in ('pets', 'events')
        and granted_by = c1 and seen_at is null) <> 2 then raise exception 'FAIL AG10b rows'; end if;
  if not exists (select 1 from jc_admin_log where community_id = 'testville44' and actor = c1 and action = 'admin_roles_give'
                   and target = jsonb_build_object('user_id', r1, 'scopes', '["events", "pets"]'::jsonb)) then
    raise exception 'FAIL AG10c log'; end if;
  execute 'set local role authenticated';
  k := k + 3;
  -- AG11 held roles are skipped; all held → ALREADY_ADMIN (nothing logged twice)
  perform pg_temp.s44_as(c1);
  v := jc_admin_roles_give(r1, array['pets', 'bookings']);
  if v -> 'added' <> '["bookings"]'::jsonb then raise exception 'FAIL AG11 skip held: %', v; end if;
  e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, array[''pets'', ''events''])', r1));
  if e is distinct from 'ALREADY_ADMIN' then raise exception 'FAIL AG11b all held: %', e; end if;
  k := k + 2;
  -- AG12 empty list / unknown role / null role / too many → BAD_SCOPE, nothing saved
  foreach s in array array['{}', '{cats,owner}', '{Pets}', '{join}', '{NULL}'] loop
    e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, %L::text[])', r2, s));
    if e is distinct from 'BAD_SCOPE' then raise exception 'FAIL AG12 % → %', s, e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, null)', r2));
  if e is distinct from 'BAD_SCOPE' then raise exception 'FAIL AG12n null list: %', e; end if;
  execute 'reset role';
  if exists (select 1 from jc_module_admins where user_id = r2) then raise exception 'FAIL AG12b saved'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- AG13 other community / unknown user / null → NOT_FOUND
  perform pg_temp.s44_as(c1);
  e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, array[''pets''])', ob));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL AG13 other community: %', e; end if;
  e := pg_temp.s44_err('select jc_admin_roles_give(''00000000-0000-4000-8000-0000000044ff'', array[''pets''])');
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL AG13b unknown: %', e; end if;
  e := pg_temp.s44_err('select jc_admin_roles_give(null, array[''pets''])');
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL AG13c null: %', e; end if;
  k := k + 3;
  -- AG14 a module-only admin (even holding that module) and a resident are refused
  perform pg_temp.s44_as(ea);
  e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, array[''events''])', r2));
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL AG14 events admin: %', e; end if;
  perform pg_temp.s44_as(r2);
  e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, array[''pets''])', r2));
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL AG14b resident: %', e; end if;
  k := k + 2;
  -- AG15 the new Pets admin passes the Pets gate; before the role they didn't
  perform pg_temp.s44_as(r2);
  e := pg_temp.s44_err('select jc_admin_pets_list()');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL AG15a resident pets list: %', e; end if;
  perform pg_temp.s44_as(r1);
  if jc_admin_pets_list() is null then raise exception 'FAIL AG15 pets gate'; end if;
  if jc_admin_events_list() is null then raise exception 'FAIL AG15b events gate'; end if;
  k := k + 3;
  -- AG16 a community role given by email makes a community admin (passes the community gate)
  perform pg_temp.s44_as(c1); perform jc_admin_roles_give(ca, array['community']);
  perform pg_temp.s44_as(ca);
  if jc_admin_homes_list() is null then raise exception 'FAIL AG16 community gate'; end if;
  -- AG06 the lookup limit is per admin: c1 is still at its limit, ca finds
  if jc_admin_member_find('r2@s44.test') ->> 'user_id' <> r2::text then raise exception 'FAIL AG06 per admin'; end if;
  perform pg_temp.s44_as(c1);
  e := pg_temp.s44_err('select jc_admin_member_find(''r2@s44.test'')');
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL AG06b c1 no longer limited: %', e; end if;
  k := k + 3;
  -- AG07 spaces inside, two addresses, an over-long input: each the same NOT_FOUND (ca has lookups left)
  perform pg_temp.s44_as(ca);
  foreach s in array array['rana one@s44.test', 'rana.one@s44.test, r2@s44.test', 'rana.one@s44.test r2@s44.test',
                           repeat('a', 400) || '@s44.test'] loop
    v := jc_admin_member_find(s);
    if v is distinct from '{"error": "NOT_FOUND"}'::jsonb then raise exception 'FAIL AG07 % → %', left(s, 40), v; end if;
    k := k + 1;
  end loop;
  -- AG08 the lookup follows the caller's community: testville44b's admin finds its own member, not testville44's
  perform pg_temp.s44_as(o2); perform jc_admin_unlock('S44-COMMUNITY-02');
  if jc_admin_member_find('OB@s44.test') ->> 'user_id' is distinct from ob::text then raise exception 'FAIL AG08 own member'; end if;
  v := jc_admin_member_find('rana.one@s44.test');
  if v is distinct from '{"error": "NOT_FOUND"}'::jsonb then raise exception 'FAIL AG08b other community → %', v; end if;
  k := k + 2;
  -- AG17 the cats roles are given too
  perform pg_temp.s44_as(c1);
  if jc_admin_roles_give(r2, array['cats_vol', 'cats']) -> 'added' <> '["cats", "cats_vol"]'::jsonb then raise exception 'FAIL AG17 cats'; end if;
  k := k + 1;

  -- ---------- row 3: told once ----------
  -- AG20 the member sees their new roles, sorted
  perform pg_temp.s44_as(r1);
  if jc_me_get() -> 'new_roles' <> '["bookings", "events", "pets"]'::jsonb then
    raise exception 'FAIL AG20 new_roles: %', jc_me_get() -> 'new_roles'; end if;
  -- AG21 acknowledging the roles shown removes only those (and answers jc_me_get); the roles stay
  v := jc_admin_roles_seen(array['events', 'pets']);
  if v -> 'new_roles' <> '["bookings"]'::jsonb or v -> 'admin_scopes' <> '["bookings", "events", "pets"]'::jsonb then
    raise exception 'FAIL AG21 seen: %', v; end if;
  -- AG21b a role not shown stays new; acknowledging it empties the list
  if jc_admin_roles_seen(array['bookings']) -> 'new_roles' <> '[]'::jsonb or jc_me_get() -> 'new_roles' <> '[]'::jsonb then
    raise exception 'FAIL AG21b'; end if;
  k := k + 3;
  -- AG22 a role accepted through a link is never "new"
  perform pg_temp.s44_as(ea);
  if jc_me_get() -> 'new_roles' <> '[]'::jsonb then raise exception 'FAIL AG22 link role is new'; end if;
  -- AG23 a member with no roles has an empty list; a non-member can't acknowledge
  perform pg_temp.s44_as(ob);
  if jc_me_get() -> 'new_roles' <> '[]'::jsonb then raise exception 'FAIL AG23 no roles'; end if;
  perform pg_temp.s44_as('00000000-0000-4000-8000-0000000044fe');
  e := pg_temp.s44_err('select jc_admin_roles_seen(array[''pets''])');
  if e is distinct from 'NOT_MEMBER' then raise exception 'FAIL AG23b non-member: %', e; end if;
  k := k + 3;

  -- ---------- row 4: step down ----------
  -- AG30 leaving a role removes it (and its code unlock), logs the role only, answers jc_me_get
  perform pg_temp.s44_as(r1);
  v := jc_admin_step_down('bookings');
  if v -> 'admin_scopes' <> '["events", "pets"]'::jsonb then raise exception 'FAIL AG30 step down: %', v -> 'admin_scopes'; end if;
  execute 'reset role';
  if not exists (select 1 from jc_admin_log where actor = r1 and action = 'admin_step_down'
                   and target ->> 'scope' = 'bookings' and not target ? 'user_id') then raise exception 'FAIL AG30b log'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- AG31 a code unlock is removed too: c1 holds community by code only; with ca (community by email) still there
  perform pg_temp.s44_as(c1); tok := jc_module_admin_link_create('pets') ->> 'token';
  execute 'reset role';                                                 -- FBR M2: c1 back to code-only (setup named it)
  delete from jc_module_admins where user_id = c1 and scope = 'community';
  execute 'set local role authenticated';
  v := jc_admin_step_down('community');
  if v -> 'admin_scopes' <> '[]'::jsonb then raise exception 'FAIL AG31 code unlock kept: %', v -> 'admin_scopes'; end if;
  execute 'reset role';
  if exists (select 1 from jc_admin_grants where user_id = c1 and scope = 'community') then raise exception 'FAIL AG31b grant row'; end if;
  -- AG32 their open links were cancelled
  if exists (select 1 from jc_module_admin_links where created_by = c1 and used_at is null and revoked_at is null) then
    raise exception 'FAIL AG32 link still open'; end if;
  execute 'set local role authenticated';
  k := k + 3;
  -- AG33 the last community admin can't leave: LAST_ADMIN, nothing removed
  perform pg_temp.s44_as(ca);
  e := pg_temp.s44_err('select jc_admin_step_down(''community'')');
  if e is distinct from 'LAST_ADMIN' then raise exception 'FAIL AG33 last admin: %', e; end if;
  if jc_me_get() -> 'admin_scopes' <> '["community"]'::jsonb then raise exception 'FAIL AG33b role removed'; end if;
  k := k + 2;
  -- AG34 a role not held → NOT_FOUND; AG35 unknown role → BAD_SCOPE
  perform pg_temp.s44_as(r1);
  e := pg_temp.s44_err('select jc_admin_step_down(''bookings'')');
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL AG34 not held: %', e; end if;
  foreach s in array array['owner', 'Pets', ''] loop
    e := pg_temp.s44_err(format('select jc_admin_step_down(%L)', s));
    if e is distinct from 'BAD_SCOPE' then raise exception 'FAIL AG35 % → %', to_json(s), e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s44_err('select jc_admin_step_down(null)');
  if e is distinct from 'BAD_SCOPE' then raise exception 'FAIL AG35n null: %', e; end if;
  k := k + 2;
  -- AG36 an events role (not community) goes with step down (RE-2: was an events code unlock)
  perform pg_temp.s44_as(r2); perform pg_temp.jc_test_role(r2, 'events');
  if not (jc_me_get() -> 'admin_scopes' ? 'events') then raise exception 'FAIL AG36a unlock'; end if;
  if jc_admin_step_down('events') -> 'admin_scopes' ? 'events' then raise exception 'FAIL AG36 events role kept'; end if;
  execute 'reset role';
  if exists (select 1 from jc_module_admins where user_id = r2 and scope = 'events') then raise exception 'FAIL AG36b role row'; end if;
  execute 'set local role authenticated';
  k := k + 2;

  -- ---------- row 5: masked email on the Admins list ----------
  -- AG40 every admin row carries email_masked; AG41 the old keys are still there
  perform pg_temp.s44_as(ca);
  v := jc_module_admins_list('pets');
  if jsonb_array_length(v -> 'admins') <> 1 or v #>> '{admins,0,email_masked}' <> m_r1 or v #>> '{admins,0,name}' <> 'Rana' then
    raise exception 'FAIL AG40 pets list: %', v -> 'admins'; end if;
  if not (v -> 'admins' -> 0 ?& array['user_id', 'name', 'village', 'type', 'building', 'number', 'granted_at',
                                       'last_used_at', 'via', 'idle']) or not (v ?& array['scope', 'admins', 'links']) then
    raise exception 'FAIL AG41 keys: %', v; end if;
  k := k + 2;

  -- ---------- row 5b: marketplace ----------
  -- AG45 given by email, listed, in admin_scopes
  perform pg_temp.s44_as(ca);
  if jc_admin_roles_give(mk, array['marketplace']) -> 'added' <> '["marketplace"]'::jsonb then raise exception 'FAIL AG45 give'; end if;
  if jsonb_array_length(jc_module_admins_list('marketplace') -> 'admins') <> 1 then raise exception 'FAIL AG45b list'; end if;
  perform pg_temp.s44_as(mk);
  if jc_me_get() -> 'admin_scopes' <> '["marketplace"]'::jsonb then raise exception 'FAIL AG45c scopes'; end if;
  k := k + 3;
  -- AG46 holding it passes no other gate
  foreach s in array array['jc_admin_homes_list()', 'jc_admin_events_list()', 'jc_admin_facilities_list()',
                           'jc_admin_pets_list()', 'jc_cat_programme()', 'jc_admin_member_find(''r2@s44.test'')'] loop
    e := pg_temp.s44_err('select ' || s);
    if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL AG46 % → %', s, e; end if;
    k := k + 1;
  end loop;
  -- AG47 a marketplace link can be made, accepted and removed; AG48 stepped down from
  perform pg_temp.s44_as(ca); tok := jc_module_admin_link_create('marketplace') ->> 'token';
  perform pg_temp.s44_as(r2); if jc_module_admin_accept(tok) ->> 'scope' <> 'marketplace' then raise exception 'FAIL AG47 accept'; end if;
  perform pg_temp.s44_as(ca);
  v := jc_module_admin_revoke('marketplace', r2, null);
  if jsonb_array_length(v -> 'admins') <> 1 then raise exception 'FAIL AG47b revoke: %', v -> 'admins'; end if;
  perform pg_temp.s44_as(mk);
  if jc_admin_step_down('marketplace') -> 'admin_scopes' <> '[]'::jsonb then raise exception 'FAIL AG48 step down'; end if;
  k := k + 3;

  -- AG18 giving is limited to 20 an hour per admin (security review M1): ca at 20 → refused, nothing saved
  execute 'reset role';
  insert into jc_rate (user_id, bucket, window_start, n) values (ca, 'admin_give', now(), 20)
  on conflict (user_id, bucket) do update set window_start = now(), n = 20;
  execute 'set local role authenticated';
  perform pg_temp.s44_as(ca);
  e := pg_temp.s44_err(format('select jc_admin_roles_give(%L, array[''bookings''])', r2));
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL AG18 give limit: %', e; end if;
  execute 'reset role';
  if exists (select 1 from jc_module_admins where user_id = r2 and scope = 'bookings') then raise exception 'FAIL AG18b saved'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  execute 'reset role';                                          -- ends as postgres, like every slice

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's44_admin_roles_by_email: % checks passed', k;
end
$t$;

-- ---------- LAD-b: the last community admin deletes their account ----------
do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000004411';  -- community admin, added by name; the last one in the end
  a2 uuid := '00000000-0000-4000-8000-000000004412';  -- second community admin, added by name; leaves first
  rs uuid := '00000000-0000-4000-8000-000000004413';  -- resident, no role
  r3 uuid := '00000000-0000-4000-8000-000000004414';  -- resident, no role (uses the second word)
  se uuid := '00000000-0000-4000-8000-000000004415';  -- Events-only admin
  co uuid := '00000000-0000-4000-8000-000000004416';  -- testville44d: admin by the community code alone
  k int := 0; n int; e text; s text; d text; v jsonb;
begin
  insert into auth.users (id, email) values (a1, 'a1@s44.test'), (a2, 'a2@s44.test'), (rs, 'rs@s44.test'),
    (r3, 'r3@s44.test'), (se, 'se@s44.test'), (co, 'co@s44.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville44c', 'Testville 44c', 24.53, 54.43, '{"events": {"enabled": true}, "pets": {"enabled": true}}'),
    ('testville44d', 'Testville 44d', 24.53, 54.43, '{}');
  insert into jc_villages (community_id, key, name_en) values ('testville44c', 'north', 'North');
  perform jc_code_set('testville44c', 'join', 'S44-JOIN-CODE-03');
  perform jc_code_set('testville44c', 'community', 'S44-COMMUNITY-03');
  perform jc_code_set('testville44d', 'join', 'S44-JOIN-CODE-04');
  perform jc_code_set('testville44d', 'community', 'S44-COMMUNITY-04');

  execute 'set local role authenticated';
  foreach s in array array[a1::text, a2::text, rs::text, r3::text, se::text] loop
    perform pg_temp.s44_as(s::uuid); perform jc_join('testville44c', 'S44-JOIN-CODE-03');
  end loop;
  perform pg_temp.jc_test_role(a1, 'community'); perform pg_temp.jc_test_role(a2, 'community');
  perform pg_temp.jc_test_role(se, 'events');
  perform pg_temp.s44_as(co); perform jc_join('testville44d', 'S44-JOIN-CODE-04'); perform jc_admin_unlock('S44-COMMUNITY-04');

  -- ---------- row 5: nothing changes for a person who is not a community admin ----------
  -- LAD15–LAD17 any other word, an empty word and no word → CONFIRM_REQUIRED, nothing deleted
  perform pg_temp.s44_as(rs);
  foreach s in array array['delete', 'DELETE ', 'DELETE_LAST', 'yes', ''] loop
    e := pg_temp.s44_err(format('select jc_account_delete(%L)', s));
    if e is distinct from 'CONFIRM_REQUIRED' then raise exception 'FAIL LAD15 % → %', to_json(s), e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s44_err('select jc_account_delete(null)');
  if e is distinct from 'CONFIRM_REQUIRED' then raise exception 'FAIL LAD16 null: %', e; end if;
  execute 'reset role';
  if not exists (select 1 from auth.users where id = rs) or not exists (select 1 from jc_accounts where user_id = rs) then
    raise exception 'FAIL LAD17 a refused word deleted the account'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- LAD13 a resident: DELETE deletes at once; an Events-only admin too; the second word from a resident also deletes
  perform pg_temp.s44_as(rs); perform jc_account_delete('DELETE');
  perform pg_temp.s44_as(se); perform jc_account_delete('DELETE');
  perform pg_temp.s44_as(r3); perform jc_account_delete('DELETE_LAST_ADMIN');
  execute 'reset role';
  if exists (select 1 from auth.users where id in (rs, se, r3)) then raise exception 'FAIL LAD13 not deleted'; end if;
  -- LAD14 none of them wrote the admin line
  if exists (select 1 from jc_admin_log where community_id = 'testville44c' and action = 'admin_account_delete') then
    raise exception 'FAIL LAD14 a non-admin deletion wrote admin_account_delete'; end if;
  execute 'set local role authenticated';
  k := k + 2;

  -- ---------- row 3: a community admin who is not the last one ----------
  perform pg_temp.s44_as(a2);
  perform jc_module_admin_link_create('events'); perform jc_module_admin_link_create('pets');
  execute 'reset role';
  select count(*) into n from jc_module_admin_links
   where community_id = 'testville44c' and created_by = a2 and used_at is null and revoked_at is null;
  if n <> 2 then raise exception 'FAIL LAD08 fixture: % open links', n; end if;
  execute 'set local role authenticated';
  -- LAD08 deleted at the first call, no LAST_ADMIN
  perform pg_temp.s44_as(a2);
  e := pg_temp.s44_err('select jc_account_delete(''DELETE'')');
  if e is not null then raise exception 'FAIL LAD08 not-last admin refused: %', e; end if;
  execute 'reset role';
  if exists (select 1 from auth.users where id = a2) then raise exception 'FAIL LAD08b not deleted'; end if;
  -- LAD09 the other admin is still an admin
  if not jc_community_admin_is(a1, 'testville44c') or jc_community_admin_count('testville44c') <> 1 then
    raise exception 'FAIL LAD09 other admin'; end if;
  -- LAD10 exactly one log row, details exactly last_admin false + the count; LAD10b both links cancelled
  select count(*), min(target::text) into n, d from jc_admin_log
   where community_id = 'testville44c' and action = 'admin_account_delete';
  if n <> 1 or d::jsonb <> '{"last_admin": false, "links_cancelled": 2}'::jsonb then
    raise exception 'FAIL LAD10 log: % rows, %', n, d; end if;
  if exists (select 1 from jc_module_admin_links where community_id = 'testville44c' and used_at is null and revoked_at is null) then
    raise exception 'FAIL LAD10b a link is still open'; end if;
  execute 'set local role authenticated';
  k := k + 5;

  -- ---------- row 1: the last community admin, the ordinary word ----------
  -- a1 holds the role both ways (by name and by the code) and has a home: still one admin, counted once (review L1, L2)
  perform pg_temp.s44_as(a1); perform jc_admin_unlock('S44-COMMUNITY-03'); perform jc_home_claim('north', 'villa', null, '45');
  perform jc_module_admin_link_create('events');
  -- LAD01 refused with LAST_ADMIN
  e := pg_temp.s44_err('select jc_account_delete(''DELETE'')');
  if e is distinct from 'LAST_ADMIN' then raise exception 'FAIL LAD01 last admin: %', e; end if;
  -- LAD02 nothing changed: still signed up, still an admin
  if not (jc_me_get() -> 'admin_scopes' ? 'community') then raise exception 'FAIL LAD02 role removed'; end if;
  execute 'reset role';
  if not exists (select 1 from auth.users where id = a1) or not exists (select 1 from jc_accounts where user_id = a1) then
    raise exception 'FAIL LAD02b account gone'; end if;
  if not exists (select 1 from jc_home_members where user_id = a1) then raise exception 'FAIL LAD02c home membership gone'; end if;
  if (select count(*) from jc_module_admins where user_id = a1 and scope = 'community') <> 1
     or (select count(*) from jc_admin_grants where user_id = a1 and scope = 'community') <> 1 then
    raise exception 'FAIL LAD02d a role row is gone'; end if;
  -- LAD03 their link is still open and the log has no new row
  select count(*) into n from jc_module_admin_links
   where community_id = 'testville44c' and created_by = a1 and used_at is null and revoked_at is null;
  if n <> 1 then raise exception 'FAIL LAD03 link: % open', n; end if;
  select count(*) into n from jc_admin_log where community_id = 'testville44c' and action = 'admin_account_delete';
  if n <> 1 then raise exception 'FAIL LAD03b log rows: %', n; end if;
  execute 'set local role authenticated';
  k := k + 7;

  -- ---------- rows 2 and 6: the second word ----------
  -- LAD04 deleted; LAD05 the community has no community admin and the link is cancelled
  perform pg_temp.s44_as(a1); perform jc_account_delete('DELETE_LAST_ADMIN');
  execute 'reset role';
  if exists (select 1 from auth.users where id = a1) then raise exception 'FAIL LAD04 not deleted'; end if;
  if jc_community_admin_count('testville44c') <> 0 then raise exception 'FAIL LAD05 admins left'; end if;
  if exists (select 1 from jc_module_admin_links where community_id = 'testville44c' and used_at is null and revoked_at is null) then
    raise exception 'FAIL LAD05b link still open'; end if;
  -- LAD06 exactly one new row, details exactly last_admin true + the count (no other key: no person in it)
  select count(*), min(target::text) into n, d from jc_admin_log
   where community_id = 'testville44c' and action = 'admin_account_delete' and target ->> 'last_admin' = 'true';
  if n <> 1 or d::jsonb <> '{"last_admin": true, "links_cancelled": 1}'::jsonb then
    raise exception 'FAIL LAD06 log: % rows, %', n, d; end if;
  select count(*) into n from jc_admin_log where community_id = 'testville44c' and action = 'admin_account_delete';
  if n <> 2 then raise exception 'FAIL LAD06b log rows: %', n; end if;
  -- LAD07 the rows name no one once the accounts are gone
  if exists (select 1 from jc_admin_log where community_id = 'testville44c' and action = 'admin_account_delete' and actor is not null) then
    raise exception 'FAIL LAD07 actor kept'; end if;
  execute 'set local role authenticated';
  k := k + 6;

  -- ---------- row 4: an admin by the community code alone, the last one ----------
  perform pg_temp.s44_as(co);
  if not (jc_me_get() -> 'admin_scopes' ? 'community') then raise exception 'FAIL LAD11 fixture: no code role'; end if;
  e := pg_temp.s44_err('select jc_account_delete(''DELETE'')');
  if e is distinct from 'LAST_ADMIN' then raise exception 'FAIL LAD11 code-only last admin: %', e; end if;
  perform jc_account_delete('DELETE_LAST_ADMIN');
  execute 'reset role';
  if exists (select 1 from auth.users where id = co) then raise exception 'FAIL LAD12 not deleted'; end if;
  if (select target from jc_admin_log where community_id = 'testville44d' and action = 'admin_account_delete')
     is distinct from '{"last_admin": true, "links_cancelled": 0}'::jsonb then raise exception 'FAIL LAD12b log'; end if;
  k := k + 3;

  -- ---------- row 4b: the shared lock, taken before the admins are counted ----------
  d := pg_get_functiondef('public.jc_account_delete(text)'::regprocedure);
  if position('pg_advisory_xact_lock(hashtext(''jc_community_admins''), hashtext(v_comm))' in d) = 0
     or position('pg_advisory_xact_lock(hashtext(''jc_community_admins'')' in d) > position('jc_community_admin_count(' in d) then
    raise exception 'FAIL LAD18 lock missing or after the count'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's44 LAD-b: % checks passed', k;
end
$t$;
