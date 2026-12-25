-- TAP: typed answers stay with the household and the organizers (contract docs/plans/TAP-contract.md). TA01–TA17.
-- Fails on the jc_event_get before 20261225110000 (TA01: the neighbour receives the typed text).
-- Own community testville76: never a real one. Run only inside a paste built by tests/sql/build_dryrun.sh.

do $t$
declare
  u1 uuid := '00000000-0000-4000-8000-000000007601';  -- home 1: the household that types an answer
  u2 uuid := '00000000-0000-4000-8000-000000007602';  -- home 2: the neighbour
  u3 uuid := '00000000-0000-4000-8000-000000007603';  -- home 3: events organizer
  typed constant text := 'TYPED-ANSWER-S76';
  full_answers constant jsonb := jsonb_build_object('gate', 'garden', 'lights', true, 'extra', 'TYPED-ANSWER-S76');
  shared constant jsonb := '{"gate": "garden", "lights": true}';
  v jsonb; e jsonb; v_ev uuid; h1 uuid; keys text[]; k int := 0; p record;
begin
  -- ---------- setup (as postgres) ----------
  execute $f$create function pg_temp.s76_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  -- home 1's row in the event as the caller receives it
  execute $f$create function pg_temp.s76_row(d jsonb, h text) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(d -> 'entries') x where x ->> 'number' = h $b$$f$;
  execute 'grant execute on function pg_temp.s76_as(uuid), pg_temp.s76_row(jsonb, text) to authenticated';
  insert into auth.users (id, email) values (u1, 'a@s76.test'), (u2, 'b@s76.test'), (u3, 'c@s76.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville76', 'Testville 76', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville76', 'north', 'North');
  perform jc_code_set('testville76', 'join', 'S76-JOIN-CODE-01');
  insert into jc_events (community_id, slug, title_en, kind, status, signups_open, payload_schema)
  values ('testville76', 'lamps', 'Lamps', 'homes', 'live', true,
          '{"fields": {"gate": {"type": "enum", "values": ["front", "garden"], "required": true, "pin": "ring"},
                       "lights": {"type": "bool"},
                       "extra": {"type": "text", "max": 60}}}')
  returning id into v_ev;

  execute 'set local role authenticated';
  perform pg_temp.s76_as(u1);
  perform jc_join('testville76', 'S76-JOIN-CODE-01');
  h1 := (jc_home_claim('north', 'villa', null, '1') -> 'home' ->> 'id')::uuid;
  perform jc_home_pin_set(24.5310, 54.4310);
  perform pg_temp.s76_as(u2);
  perform jc_join('testville76', 'S76-JOIN-CODE-01');
  perform jc_home_claim('north', 'villa', null, '2');
  perform jc_home_pin_set(24.5320, 54.4320);
  perform pg_temp.s76_as(u3);
  perform jc_join('testville76', 'S76-JOIN-CODE-01');
  perform jc_home_claim('north', 'villa', null, '3');
  perform pg_temp.jc_test_role(u3, 'events');

  perform pg_temp.s76_as(u1);
  perform jc_event_signup(v_ev, full_answers || '{"note": "Ring twice"}');

  -- ---------- the neighbour ----------
  perform pg_temp.s76_as(u2);
  v := jc_event_get(v_ev);
  if v::text like '%' || typed || '%' then raise exception 'FAIL TA01 a neighbour receives the typed answer: %', v -> 'entries'; end if;
  v := jc_event_signup(v_ev, '{"gate": "front"}');
  if v::text like '%' || typed || '%' then raise exception 'FAIL TA02 signing up returns the typed answer: %', v -> 'entries'; end if;
  e := pg_temp.s76_row(v, '1');
  if e -> 'payload' is distinct from shared then raise exception 'FAIL TA03 pick-one and yes/no for a neighbour: %', e; end if;
  if e ->> 'note' is distinct from 'Ring twice' then raise exception 'FAIL TA04 the note: %', e; end if;
  select array_agg(x order by x) into keys from jsonb_object_keys(e) x;
  if keys is distinct from array['building', 'event_pin', 'id', 'lat', 'live_state', 'lng', 'mine', 'note', 'number',
                                 'payload', 'reported_out', 'supply_level', 'type', 'village'] then
    raise exception 'FAIL TA05 keys of an entry: %', keys; end if;
  k := k + 5;

  -- ---------- your own ----------
  perform pg_temp.s76_as(u1);
  v := jc_event_get(v_ev);
  if v -> 'mine' -> 'payload' is distinct from full_answers then raise exception 'FAIL TA06 own answers: %', v -> 'mine'; end if;
  -- the form re-sends the whole of mine.payload + the note
  v := jc_event_signup(v_ev, (v -> 'mine' -> 'payload') || jsonb_build_object('note', v -> 'mine' ->> 'note'));
  if v -> 'mine' -> 'payload' is distinct from full_answers or v -> 'mine' ->> 'note' is distinct from 'Ring twice' then
    raise exception 'FAIL TA07 re-sent answers: %', v -> 'mine'; end if;
  k := k + 2;

  -- ---------- a question the event doesn't mark as pick-one or yes/no (written past the checks, as postgres) ----------
  execute 'reset role';
  update jc_events set payload_schema = jsonb_set(jsonb_set(payload_schema,
           '{fields,untyped}', '{"label_en": "No type"}'), '{fields,later}', '{"type": "date"}') where id = v_ev;
  update jc_event_entries set payload = full_answers || jsonb_build_object('removed', typed, 'untyped', typed, 'later', typed)
   where event_id = v_ev and home_id = h1;
  execute 'set local role authenticated';
  perform pg_temp.s76_as(u2);
  v := jc_event_get(v_ev);
  if pg_temp.s76_row(v, '1') -> 'payload' is distinct from shared or v::text like '%' || typed || '%' then
    raise exception 'FAIL TA08 unknown questions sent: %', pg_temp.s76_row(v, '1'); end if;
  execute 'reset role';
  update jc_event_entries set payload = jsonb_build_object('extra', typed) where event_id = v_ev and home_id = h1;
  execute 'set local role authenticated';
  e := pg_temp.s76_row(jc_event_get(v_ev), '1');
  if e -> 'payload' is distinct from '{}'::jsonb then raise exception 'FAIL TA09 nothing left must be {}: %', e; end if;
  execute 'reset role';
  update jc_event_entries set payload = full_answers where event_id = v_ev and home_id = h1;
  -- "No" is an answer too
  update jc_event_entries set payload = '{"gate": "front", "lights": false}' where event_id = v_ev and home_id <> h1;
  execute 'set local role authenticated';
  perform pg_temp.s76_as(u1);
  e := pg_temp.s76_row(jc_event_get(v_ev), '2');
  if e -> 'payload' is distinct from '{"gate": "front", "lights": false}'::jsonb then raise exception 'FAIL TA16 a No answer: %', e; end if;
  -- an event with no questions at all still opens
  execute 'reset role';
  select payload_schema into v from jc_events where id = v_ev;
  update jc_events set payload_schema = '{}' where id = v_ev;
  execute 'set local role authenticated';
  e := pg_temp.s76_row(jc_event_get(v_ev), '2');
  if e -> 'payload' is distinct from '{}'::jsonb then raise exception 'FAIL TA17 no questions: %', e; end if;
  execute 'reset role';
  update jc_events set payload_schema = v where id = v_ev;
  update jc_event_entries set payload = '{"gate": "front"}' where event_id = v_ev and home_id <> h1;
  execute 'set local role authenticated';
  k := k + 4;

  -- ---------- organizers ----------
  perform pg_temp.s76_as(u3);
  e := pg_temp.s76_row(jsonb_build_object('entries', jc_admin_entries_list(v_ev)), '1');
  if e -> 'payload' is distinct from full_answers then raise exception 'FAIL TA10 organizer list: %', e; end if;
  k := k + 1;

  -- ---------- the other member screens, while live ----------
  perform pg_temp.s76_as(u2);
  v := jsonb_build_array(jc_event_stats_get(v_ev), jc_events_list(), jc_my_history(), jc_home_for_me());
  if v::text like '%' || typed || '%' then raise exception 'FAIL TA11 typed answer on another screen: %', v; end if;
  if v -> 0 -> 'payload' is distinct from '{"gate": {"front": 1, "garden": 1}, "lights": {"true": 1}}'::jsonb then
    raise exception 'FAIL TA11b live numbers: %', v -> 0; end if;
  k := k + 2;

  -- ---------- closed ----------
  perform pg_temp.s76_as(u3);
  perform jc_event_close(v_ev, 'lamps');
  perform pg_temp.s76_as(u2);
  v := jc_event_get(v_ev);
  if v -> 'entries' is distinct from 'null'::jsonb or v::text like '%' || typed || '%'
     or v -> 'stats' -> 'payload' is distinct from '{"gate": {"front": 1, "garden": 1}, "lights": {"true": 1}}'::jsonb then
    raise exception 'FAIL TA12 closed event for a neighbour: %', v; end if;
  perform pg_temp.s76_as(u1);
  v := jc_event_get(v_ev);
  if v -> 'mine' -> 'payload' is distinct from full_answers then raise exception 'FAIL TA13 own answers, closed: %', v -> 'mine'; end if;
  perform pg_temp.s76_as(u3);
  e := pg_temp.s76_row(jsonb_build_object('entries', jc_admin_entries_list(v_ev)), '1');
  if e -> 'payload' is distinct from full_answers then raise exception 'FAIL TA14 organizer list, closed: %', e; end if;
  k := k + 3;

  -- ---------- the function's outside ----------
  execute 'reset role';
  select pg_get_function_identity_arguments(f.oid) args, f.prorettype::regtype::text ret, l.lanname::text lang,
         f.provolatile::text vol, f.prosecdef def, f.proconfig cfg,
         (select array_agg(a.grantee::regrole::text order by a.grantee::regrole::text) from aclexplode(f.proacl) a
           where a.privilege_type = 'EXECUTE') grantees
    into p from pg_proc f join pg_language l on l.oid = f.prolang
   where f.pronamespace = 'public'::regnamespace and f.proname = 'jc_event_get';
  if (p.args, p.ret, p.lang, p.vol, p.def) is distinct from ('p_event uuid', 'jsonb', 'plpgsql', 's', true)
     or p.cfg is distinct from array['search_path=public, pg_temp']
     or p.grantees is distinct from array['authenticated', 'postgres', 'service_role']
     or (select count(*) from pg_proc where proname = 'jc_event_get' and pronamespace = 'public'::regnamespace) <> 1 then
    raise exception 'FAIL TA15 signature, security or grants changed: %', p; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
