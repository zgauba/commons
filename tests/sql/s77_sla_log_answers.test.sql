-- SLA: the activity log says that a home signed up, never what it answered (contract docs/plans/SLA-contract.md).
-- SL01–SL14. Fails on the jc_event_signup before 20261225120000 (SL01: the answers are in jc_state_log).
-- Own community testville77: never a real one. Run only inside a paste built by tests/sql/build_dryrun.sh.

do $t$
declare
  u1 uuid := '00000000-0000-4000-8000-000000007701';  -- home 1: the household that signs up
  u2 uuid := '00000000-0000-4000-8000-000000007702';  -- home 2: organizer (events + community)
  first_set constant jsonb := '{"gate": "garden", "lights": true, "extra": "TYPED-ONE-S77"}';
  second_set constant jsonb := '{"gate": "front", "lights": false, "extra": "TYPED-TWO-S77"}';
  leak constant text := 'garden|front|gate|lights|extra|TYPED-|NOTE-';  -- question names, answers, note
  v jsonb; e jsonb; v_ev uuid; v_entry uuid; p record; n int; n_all bigint; k int := 0;
  sig_before text; sig_after text; o1 bigint; o2 bigint; o3 bigint; o4 bigint; o5 bigint; o13 bigint; o11 bigint;
begin
  -- ---------- setup (as postgres) ----------
  execute $f$create function pg_temp.s77_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute 'grant execute on function pg_temp.s77_as(uuid) to authenticated';
  insert into auth.users (id, email) values (u1, 'a@s77.test'), (u2, 'b@s77.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville77', 'Testville 77', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville77', 'north', 'North');
  perform jc_code_set('testville77', 'join', 'S77-JOIN-CODE-01');
  insert into jc_events (community_id, slug, title_en, kind, status, signups_open, payload_schema)
  values ('testville77', 'lamps', 'Lamps', 'homes', 'live', true,
          '{"fields": {"gate": {"type": "enum", "values": ["front", "garden"], "required": true, "pin": "ring"},
                       "lights": {"type": "bool"},
                       "extra": {"type": "text", "max": 60}}}')
  returning id into v_ev;

  execute 'set local role authenticated';
  perform pg_temp.s77_as(u1);
  perform jc_join('testville77', 'S77-JOIN-CODE-01');
  perform jc_home_claim('north', 'villa', null, '1');
  perform jc_home_pin_set(24.5310, 54.4310);
  perform pg_temp.s77_as(u2);
  perform jc_join('testville77', 'S77-JOIN-CODE-01');
  perform jc_home_claim('north', 'villa', null, '2');
  perform pg_temp.jc_test_role(u2, 'events');
  perform pg_temp.jc_test_role(u2, 'community');

  -- ---------- signing up ----------
  perform pg_temp.s77_as(u1);
  perform jc_event_signup(v_ev, first_set || '{"note": "NOTE-ONE-S77"}');
  execute 'reset role';
  select id into v_entry from jc_event_entries where event_id = v_ev;
  if exists (select 1 from jc_state_log where community_id = 'testville77' and value::text ~ leak) then
    raise exception 'FAIL SL01 answers or note in the log after signing up'; end if;
  select count(*) into n from jc_state_log where community_id = 'testville77' and event_id = v_ev and entry_id = v_entry
     and field = 'signup' and value = '"in"' and actor = u1 and at = now();
  if n <> 1 then raise exception 'FAIL SL02 the sign-up is not logged with who and which event (rows=%)', n; end if;
  k := k + 2;

  -- ---------- changing the answers; leaving and coming back ----------
  execute 'set local role authenticated';
  perform jc_event_signup(v_ev, second_set || '{"note": "NOTE-TWO-S77"}');
  execute 'reset role';
  select count(*), count(*) filter (where value = '"in"' and actor = u1 and entry_id = v_entry) into n, n_all
    from jc_state_log where event_id = v_ev and field = 'signup';
  if (n, n_all) is distinct from (2, 2::bigint)
     or exists (select 1 from jc_state_log where community_id = 'testville77' and value::text ~ leak) then
    raise exception 'FAIL SL03 changed answers: rows=% clean=%', n, n_all; end if;
  execute 'set local role authenticated';
  perform jc_entry_withdraw(v_ev);
  perform jc_event_signup(v_ev, first_set || '{"note": "NOTE-ONE-S77"}');
  execute 'reset role';
  select count(*), count(*) filter (where value = '"in"' and actor = u1 and entry_id = v_entry) into n, n_all
    from jc_state_log where event_id = v_ev and field = 'signup';
  if (n, n_all) is distinct from (3, 3::bigint)
     or (select count(*) from jc_state_log where event_id = v_ev and field = 'status' and value = '"withdrawn"') <> 1
     or exists (select 1 from jc_state_log where community_id = 'testville77' and value::text ~ leak)
     or exists (select 1 from jc_admin_log where community_id = 'testville77' and target::text ~ leak) then
    raise exception 'FAIL SL04 signing up again: rows=% clean=%', n, n_all; end if;
  k := k + 2;

  -- ---------- the main copy and the organizers' list ----------
  execute 'set local role authenticated';
  v := jc_event_get(v_ev) -> 'mine';
  if v -> 'payload' is distinct from first_set or v ->> 'note' is distinct from 'NOTE-ONE-S77' then
    raise exception 'FAIL SL08 the household''s own answers: %', v; end if;
  perform pg_temp.s77_as(u2);
  select x into e from jsonb_array_elements(jc_admin_entries_list(v_ev)) x where x ->> 'number' = '1';
  if e -> 'payload' is distinct from first_set or e ->> 'note' is distinct from 'NOTE-ONE-S77' then
    raise exception 'FAIL SL09 the organizers'' list: %', e; end if;
  k := k + 2;

  -- ---------- blanking the old copies: the statement of 20261225120000, over rows as the old body wrote them.
  -- Kept to testville77, so the suite never touches a real community; the migration file itself over all rows: contract row 3
  execute 'reset role';
  insert into jc_state_log (community_id, event_id, entry_id, field, value, actor, at)
    values ('testville77', v_ev, v_entry, 'signup', first_set, u1, now() - interval '3 days') returning id into o1;
  insert into jc_state_log (community_id, event_id, entry_id, field, value, actor, at)
    values ('testville77', v_ev, v_entry, 'signup', '{}', null, now() - interval '4 days') returning id into o2;
  insert into jc_state_log (community_id, field, value, actor, at)
    values ('testville77', 'booking', '{"booking_id": "b77"}', u1, now() - interval '3 days') returning id into o3;
  insert into jc_state_log (community_id, event_id, entry_id, field, value, actor, at)
    values ('testville77', v_ev, v_entry, 'supply_level', 'null', u1, now() - interval '3 days') returning id into o4;
  insert into jc_state_log (community_id, event_id, entry_id, field, value, actor, at)
    values ('testville77', v_ev, v_entry, 'supply_level', '40', u1, now() - interval '3 days') returning id into o5;
  -- everything the statement must leave alone: whole rows of the other fields, and all but the value of the sign-ups
  select md5(string_agg(case when field = 'signup' then (to_jsonb(l) - 'value')::text else to_jsonb(l)::text end, '|' order by id))
    into sig_before from jc_state_log l where community_id = 'testville77';
  update public.jc_state_log set value = '"in"'
   where community_id = 'testville77' and field = 'signup' and value is distinct from '"in"'::jsonb;
  get diagnostics n = row_count;
  if n <> 2 or exists (select 1 from jc_state_log where community_id = 'testville77' and field = 'signup' and value is distinct from '"in"'::jsonb) then
    raise exception 'FAIL SL05 old answers left (changed=%)', n; end if;
  select md5(string_agg(case when field = 'signup' then (to_jsonb(l) - 'value')::text else to_jsonb(l)::text end, '|' order by id))
    into sig_after from jc_state_log l where community_id = 'testville77';
  if sig_after is distinct from sig_before
     or (select value from jc_state_log where id = o3) is distinct from '{"booking_id": "b77"}'::jsonb
     or (select value from jc_state_log where id = o4) is distinct from 'null'::jsonb
     or (select value from jc_state_log where id = o5) is distinct from '40'::jsonb
     or not exists (select 1 from jc_state_log where id = o1 and actor = u1 and event_id = v_ev and at = now() - interval '3 days') then
    raise exception 'FAIL SL06 blanking touched something else'; end if;
  update public.jc_state_log set value = '"in"'
   where community_id = 'testville77' and field = 'signup' and value is distinct from '"in"'::jsonb;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL SL07 a second run changed % rows', n; end if;
  k := k + 3;

  -- ---------- the readers of the log ----------
  execute 'set local role authenticated';
  perform pg_temp.s77_as(u2);
  v := jc_admin_report() -> 'state_changes_24h';
  if v is distinct from '{"signup": 3, "status": 1}'::jsonb then raise exception 'FAIL SL10 App Health counts: %', v; end if;
  execute 'reset role';
  v := jc_health('testville77');
  if not (v ? 'ok' and v ? 'maintenance_ok' and v ? 'cron_active') then raise exception 'FAIL SL11 jc_health: %', v; end if;
  insert into jc_state_log (community_id, event_id, entry_id, field, value, actor, at)
    values ('testville77', v_ev, v_entry, 'signup', '"in"', u1, now() - interval '13 months') returning id into o13;
  insert into jc_state_log (community_id, event_id, entry_id, field, value, actor, at)
    values ('testville77', v_ev, v_entry, 'signup', '"in"', u1, now() - interval '11 months') returning id into o11;
  perform jc_private.records_retention();
  if exists (select 1 from jc_state_log where id = o13) or not exists (select 1 from jc_state_log where id = o11) then
    raise exception 'FAIL SL12 the 12-month clean-up'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s77_as(u1);
  perform jc_account_delete('DELETE');
  execute 'reset role';
  if exists (select 1 from jc_state_log where actor = u1)
     or not exists (select 1 from jc_state_log where id = o1 and actor is null and event_id = v_ev and value = '"in"')
     or exists (select 1 from jc_state_log where community_id = 'testville77' and value::text ~ leak) then
    raise exception 'FAIL SL13 log after the account is deleted'; end if;
  k := k + 4;

  -- ---------- the function's outside ----------
  select pg_get_function_identity_arguments(f.oid) args, f.prorettype::regtype::text ret, l.lanname::text lang,
         f.provolatile::text vol, f.prosecdef def, f.proconfig cfg,
         (select array_agg(a.grantee::regrole::text order by a.grantee::regrole::text) from aclexplode(f.proacl) a
           where a.privilege_type = 'EXECUTE') grantees
    into p from pg_proc f join pg_language l on l.oid = f.prolang
   where f.pronamespace = 'public'::regnamespace and f.proname = 'jc_event_signup';
  if (p.args, p.ret, p.lang, p.vol, p.def) is distinct from ('p_event uuid, p_payload jsonb', 'jsonb', 'plpgsql', 'v', true)
     or p.cfg is distinct from array['search_path=public, pg_temp']
     or p.grantees is distinct from array['authenticated', 'postgres', 'service_role']
     or (select count(*) from pg_proc where proname = 'jc_event_signup' and pronamespace = 'public'::regnamespace) <> 1 then
    raise exception 'FAIL SL14 signature, security or grants changed: %', p; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
