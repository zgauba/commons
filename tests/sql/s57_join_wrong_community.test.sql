-- JWC — Join: wrong-community help (docs/plans/JWC-contract.md).
-- Done-when: row 1 J01–J06 (WRONG_COMMUNITY, names nothing, no account; a code valid nowhere stays BAD_CODE) ·
-- row 2 J07–J11 (same counter and 10 / hour limit; a good join still works; one jc_join signature) ·
-- row 4 J12–J16 (jc_join_open: true / false only, callable signed out).
-- Own communities (testville57 with a join code, testville57b with a join code, testville57c with none): never a real
-- community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  u1 uuid := '00000000-0000-4000-8000-000000005701';  -- wrong-community attempts
  u2 uuid := '00000000-0000-4000-8000-000000005702';  -- rate limit
  u3 uuid := '00000000-0000-4000-8000-000000005703';  -- a good join
  k int := 0; i int; v jsonb; v_err text; c0 bigint; c1 bigint; b boolean;
begin
  execute $f$create function pg_temp.s57_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute 'grant execute on function pg_temp.s57_as(uuid) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (u1, 'u1@s57.test'), (u2, 'u2@s57.test'), (u3, 'u3@s57.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville57',  'Testville 57',  24.53, 54.43, '{"events": {"enabled": true}}'),
    ('testville57b', 'Testville 57b', 24.53, 54.43, '{"events": {"enabled": true}}'),
    ('testville57c', 'Testville 57c', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values
    ('testville57', 'north', 'North'), ('testville57b', 'north', 'North'), ('testville57c', 'north', 'North');
  perform jc_code_set('testville57',  'join',      'S57-JOIN-CODE-01');
  perform jc_code_set('testville57b', 'join',      'S57B-JOIN-CODE-01');
  perform jc_code_set('testville57b', 'community', 'S57B-ADMIN-CODE-01');
  perform jc_code_set('testville57c', 'community', 'S57C-ADMIN-CODE-01');   -- 57c: no join code (not open yet)

  -- ---------- row 1: another community's join code → WRONG_COMMUNITY, naming nothing ----------
  execute 'set local role authenticated';
  perform pg_temp.s57_as(u1);
  v_err := null; begin v := jc_join('testville57', 'S57B-JOIN-CODE-01'); exception when others then v_err := sqlerrm; end;
  if v_err is not null or v ->> 'error' is distinct from 'WRONG_COMMUNITY' then
    raise exception 'FAIL J01 another community''s join code: % / %', v_err, v; end if;
  if v is distinct from '{"error": "WRONG_COMMUNITY"}'::jsonb or v::text ~* 'testville|57b' then
    raise exception 'FAIL J02 the answer says more than the code: %', v; end if;
  v := jc_join('testville57', 'nothing-anywhere-57');
  if v is distinct from '{"error": "BAD_CODE"}'::jsonb then raise exception 'FAIL J03 a code valid nowhere: %', v; end if;
  v := jc_join('testville57', ' s57b-join-code- 01 ');                     -- same canonical form as the join code
  if v ->> 'error' is distinct from 'WRONG_COMMUNITY' then raise exception 'FAIL J04 canonical form not matched: %', v; end if;
  v := jc_join('testville57', 'S57B-ADMIN-CODE-01');                      -- another community's ADMIN code: never hinted
  if v ->> 'error' is distinct from 'BAD_CODE' then raise exception 'FAIL J05 an admin code was recognised: %', v; end if;
  v := jc_join('testville57c', 'S57-JOIN-CODE-01');                       -- the incident: a closed community, a real code
  if v ->> 'error' is distinct from 'WRONG_COMMUNITY' then raise exception 'FAIL J06 closed community: %', v; end if;
  v := jc_join('testville57', null);                                      -- db review L4: no code / empty code
  if v ->> 'error' is distinct from 'BAD_CODE' then raise exception 'FAIL J06c null code: %', v; end if;
  v := jc_join('testville57', '');
  if v ->> 'error' is distinct from 'BAD_CODE' then raise exception 'FAIL J06d empty code: %', v; end if;
  execute 'reset role';
  if exists (select 1 from jc_accounts where user_id = u1) then raise exception 'FAIL J06b an account was created'; end if;
  k := k + 9;

  -- ---------- row 2: counted and limited exactly like BAD_CODE ----------
  select last_value into c0 from jc_join_fail_count;
  execute 'set local role authenticated';
  perform pg_temp.s57_as(u2);
  v := jc_join('testville57', 'S57B-JOIN-CODE-01');
  execute 'reset role';
  select last_value into c1 from jc_join_fail_count;
  if c1 - c0 is distinct from 1::bigint then raise exception 'FAIL J07 wrong-community added % to the join-failure counter', c1 - c0; end if;
  if (select r.n from jc_rate r where r.user_id = u2 and r.bucket = 'join') is distinct from 1 then
    raise exception 'FAIL J08 the attempt did not take from the join limit'; end if;
  execute 'set local role authenticated';
  for i in 2..10 loop
    v := jc_join('testville57', case when i % 2 = 0 then 'nothing-anywhere-57' else 'S57B-JOIN-CODE-01' end);
    if v ->> 'error' not in ('BAD_CODE', 'WRONG_COMMUNITY') then raise exception 'FAIL J09 attempt %: %', i, v; end if;
  end loop;
  v_err := null; begin perform jc_join('testville57', 'S57B-JOIN-CODE-01'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'RATE_LIMITED' then raise exception 'FAIL J10 11th attempt (wrong community): %', v_err; end if;
  perform pg_temp.s57_as(u3);
  v_err := null; begin v := jc_join('testville57', 'S57-JOIN-CODE-01'); exception when others then v_err := sqlerrm; end;
  execute 'reset role';
  if v_err is not null or v ? 'error' or not exists (select 1 from jc_accounts where user_id = u3 and community_id = 'testville57') then
    raise exception 'FAIL J11 the right code no longer joins: % / %', v_err, v; end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'jc_join') <> 1
     or (select pg_get_function_identity_arguments(p.oid) || ' -> ' || pg_get_function_result(p.oid)
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'jc_join')
        is distinct from 'p_community text, p_code text -> jsonb' then
    raise exception 'FAIL J11b jc_join signature changed'; end if;
  k := k + 6;

  -- ---------- row 4: jc_join_open — true / false only, signed out ----------
  if jc_join_open('testville57') is distinct from true then raise exception 'FAIL J12 open community reads closed'; end if;
  if jc_join_open('testville57c') is distinct from false then raise exception 'FAIL J13 community with no join code reads open'; end if;
  if jc_join_open('nowhere-57') is distinct from false or jc_join_open(null) is distinct from false then
    raise exception 'FAIL J14 unknown / null id is not false'; end if;
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  v_err := null; begin b := jc_join_open('testville57b'); exception when others then v_err := sqlerrm; end;
  if v_err is null and jc_join_open('testville57c') is distinct from false then v_err := 'closed community read open'; end if;
  execute 'reset role';
  if v_err is not null or b is distinct from true then raise exception 'FAIL J15 anon read: % / %', v_err, b; end if;
  if (select pg_get_function_result(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'jc_join_open') is distinct from 'boolean' then
    raise exception 'FAIL J16 jc_join_open answers more than true / false'; end if;
  k := k + 5;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
