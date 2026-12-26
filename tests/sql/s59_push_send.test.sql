-- WP-c — web push sender (server half). Contract docs/plans/WP-c-contract.md:
--   row 1 W01–W08 (+ 00_grants G01/G02) · row 2 W10–W33 · row 3 W40–W58 · row 6 W60–W62 (SQL half; the handler half
--   is tests/push/) · row 7 W70–W82 · row 8 W90–W99.
-- Each fails on the code live before WP-c (no jc_push_queue, jc_push_test, jc_push_claim, jc_push_done …).
-- Own communities (testville59, testville59b, testville59c) — never a real community. Run via tests/sql/build_dryrun.sh.
-- Inside one transaction now() never moves: waits and claims are arranged by backdating columns as postgres.

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000005901';  -- community admin of testville59 (community code)
  ea uuid := '00000000-0000-4000-8000-000000005902';  -- Events admin (role) of testville59
  r1 uuid := '00000000-0000-4000-8000-000000005903';  -- resident, home signed up to ev1
  r2 uuid := '00000000-0000-4000-8000-000000005904';  -- resident of testville59b
  r3 uuid := '00000000-0000-4000-8000-000000005905';  -- resident, no home, no role
  mo uuid := '00000000-0000-4000-8000-000000005906';  -- resident of testville59c (Events off)
  nd uuid := '00000000-0000-4000-8000-000000005907';  -- member with no device
  ex uuid := '00000000-0000-4000-8000-000000005908';  -- has an expired row
  cr uuid := '00000000-0000-4000-8000-000000005909';  -- row claimed 2 minutes ago by another run
  cs uuid := '00000000-0000-4000-8000-000000005910';  -- row claimed 11 minutes ago (a run that died)
  b1 uuid := '00000000-0000-4000-8000-000000005911';  -- community admin of testville59b
  pk  text := repeat('Bx_-', 21) || 'Bx1';
  au  text := repeat('Ab-_', 5) || 'Zz';
  ev1 uuid; ev_closed uuid; ev_draft uuid; ev_c uuid; h1 uuid;
  d1 uuid; d2 uuid; d3 uuid; d4 uuid; d6 uuid; d7 uuid;
  q_r1t bigint; q_r1c bigint; q_ea bigint; q_cs bigint; q_cr bigint; q_due bigint;
  v jsonb; p jsonb; k int := 0; n int; m int; i int; msg text; s text; nonce text; ok_wo boolean;
  o int := 12 - extract(hour from now() at time zone 'UTC')::int;
  tz_day text := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
begin
  execute $f$create function pg_temp.s59_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s59_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s59_as(uuid), pg_temp.s59_err(text) to authenticated, service_role';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (a1, 'a1@s59.test'), (ea, 'ea@s59.test'), (r1, 'r1@s59.test'),
    (r2, 'r2@s59.test'), (r3, 'r3@s59.test'), (mo, 'mo@s59.test'), (nd, 'nd@s59.test'), (ex, 'ex@s59.test'),
    (cr, 'cr@s59.test'), (cs, 'cs@s59.test'), (b1, 'b1@s59.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values      -- local noon: claims hold at night (NTF-a)
    ('testville59', 'Testville 59', 24.53, 54.43, tz_day, '{"events": {"enabled": true}}'),
    ('testville59b', 'Testville 59b', 24.53, 54.43, tz_day, '{"events": {"enabled": true}}'),
    ('testville59c', 'Testville 59c', 24.53, 54.43, tz_day, '{"events": {"enabled": false}}');
  insert into jc_villages (community_id, key, name_en) values
    ('testville59', 'north', 'North'), ('testville59b', 'north', 'North'), ('testville59c', 'north', 'North');
  perform jc_code_set('testville59', 'join', 'S59-JOIN-CODE-01');
  perform jc_code_set('testville59', 'community', 'S59-COMMUNITY-01');
  perform jc_code_set('testville59b', 'join', 'S59-JOIN-CODE-02');
  perform jc_code_set('testville59b', 'community', 'S59-COMMUNITY-02');
  perform jc_code_set('testville59c', 'join', 'S59-JOIN-CODE-03');
  insert into jc_events (community_id, slug, title_en, title_ar, status, signups_open, payload_schema, starts_at) values
    ('testville59', 's59-one', 'Old title', 'عنوان قديم', 'live', true, '{"fields": {}}', now() + interval '3 days')
    returning id into ev1;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville59', 's59-closed', 'Closed', 'live', false, '{"fields": {}}', now() + interval '3 days') returning id into ev_closed;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville59', 's59-draft', 'Draft', 'draft', true, '{"fields": {}}', now() + interval '3 days') returning id into ev_draft;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville59c', 's59-c', 'Elsewhere', 'live', true, '{"fields": {}}', now() + interval '3 days') returning id into ev_c;

  execute 'set local role authenticated';
  perform pg_temp.s59_as(a1); perform jc_join('testville59', 'S59-JOIN-CODE-01'); perform jc_admin_unlock('S59-COMMUNITY-01');
  perform pg_temp.s59_as(b1); perform jc_join('testville59b', 'S59-JOIN-CODE-02'); perform jc_admin_unlock('S59-COMMUNITY-02');
  perform pg_temp.s59_as(r2); perform jc_join('testville59b', 'S59-JOIN-CODE-02');
  perform pg_temp.s59_as(mo); perform jc_join('testville59c', 'S59-JOIN-CODE-03');
  foreach s in array array[ea::text, r1::text, r3::text, nd::text, ex::text, cr::text, cs::text] loop
    perform pg_temp.s59_as(s::uuid); perform jc_join('testville59', 'S59-JOIN-CODE-01');
  end loop;
  perform pg_temp.jc_test_role(ea, 'events');
  execute 'reset role';

  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville59', 'north', 'villa', 'S59-1')
    returning id into h1;
  insert into jc_home_members (user_id, community_id, home_id, via) values (r1, 'testville59', h1, 'claim');
  insert into jc_event_entries (event_id, community_id, home_id, status) values (ev1, 'testville59', h1, 'in');

  -- devices (as postgres: WP-a's subscribe is proved in s58)
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang, fail_count) values
    (r1, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d1', pk, au, 'en', 2) returning id into d1;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values
    (r1, 'testville59', 'https://web.push.apple.com/s59-d2', pk, au, 'ar') returning id into d2;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang, fail_count) values
    (ea, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d3', pk, au, 'en', 4) returning id into d3;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang, fail_count) values
    (cs, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d4', pk, au, 'en', 1) returning id into d4;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values
    (ea, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d6', pk, au, 'en') returning id into d6;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values
    (ea, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d7', pk, au, 'en') returning id into d7;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values
    (r2, 'testville59b', 'https://fcm.googleapis.com/fcm/send/s59-d8', pk, au, 'en'),
    (r3, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d9', pk, au, 'en'),
    (mo, 'testville59c', 'https://fcm.googleapis.com/fcm/send/s59-d10', pk, au, 'en'),
    (ex, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d11', pk, au, 'en'),
    (cr, 'testville59', 'https://fcm.googleapis.com/fcm/send/s59-d12', pk, au, 'en');
  -- kinds (as postgres, so r3 can hold event_todo without the scope: the claim must catch it)
  insert into jc_push_prefs (user_id, kinds) values
    (r1, array['event_open', 'event_changed']), (r3, array['event_open', 'event_changed', 'event_todo']),
    (ea, array['event_todo']), (mo, array['event_open']), (r2, array['event_open']);

  -- ================= row 1: jc_push_test =================
  execute 'set local role authenticated';
  perform pg_temp.s59_as(nd);
  msg := pg_temp.s59_err('select jc_push_test()');
  if msg is distinct from 'NO_DEVICE' then raise exception 'FAIL W01 no device: %', msg; end if;
  perform pg_temp.s59_as(r1);
  v := jc_push_test();
  if v is distinct from '{"queued": true, "devices": 2}'::jsonb then raise exception 'FAIL W02 answer: %', v; end if;
  execute 'reset role';
  if exists (select 1 from jc_push_queue where user_id = nd) then raise exception 'FAIL W01b NO_DEVICE queued a row'; end if;
  select count(*) into n from jc_push_queue where community_id like 'testville59%';
  select id into q_r1t from jc_push_queue where user_id = r1 and kind = 'test' and ref = '' and jc_push_queue.n = 1 and sent_at is null
     and not_before = now() and expires_at = now() + interval '1 hour' and community_id = 'testville59';
  if n <> 1 or q_r1t is null then raise exception 'FAIL W03 exactly one due test row for the caller (% rows)', n; end if;
  execute 'set local role authenticated';
  for i in 2..5 loop perform jc_push_test(); end loop;
  msg := pg_temp.s59_err('select jc_push_test()');
  if msg is distinct from 'RATE_LIMITED' then raise exception 'FAIL W04 6th call in an hour: %', msg; end if;
  execute 'reset role';
  if (select count(*) from jc_push_queue where community_id like 'testville59%') <> 1 then
    raise exception 'FAIL W05 repeat presses added rows'; end if;
  msg := pg_temp.s59_err(format('insert into jc_push_queue (user_id, community_id, kind, expires_at) values (%L, %L, %L, now() + interval ''1 hour'')',
                                r1, 'testville59', 'test'));
  if msg not like 'duplicate key value violates unique constraint "jc_push_queue_unsent"%' then
    raise exception 'FAIL W06 a second unsent row for (user, kind, ref): %', msg; end if;
  -- privileges: members call jc_push_test only; the Edge Function's key calls claim / done / keys only
  if has_function_privilege('anon', 'public.jc_push_test()', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_push_test()', 'execute')
     or has_function_privilege('service_role', 'public.jc_push_test()', 'execute') then
    raise exception 'FAIL W07 jc_push_test privileges'; end if;
  foreach s in array array['public.jc_push_claim(int)', 'public.jc_push_done(jsonb)', 'public.jc_push_vapid()'] loop
    if has_function_privilege('anon', s, 'execute') or has_function_privilege('authenticated', s, 'execute')
       or not has_function_privilege('service_role', s, 'execute') then raise exception 'FAIL W08 % privileges', s; end if;
  end loop;
  foreach s in array array['public.jc_push_due()', 'public.jc_push_retention()', 'public.jc_push_report(text)',
                           'jc_private.push_vapid_private()', 'jc_private.push_is_events_admin(uuid, text)'] loop
    if has_function_privilege('anon', s, 'execute') or has_function_privilege('authenticated', s, 'execute')
       or has_function_privilege('service_role', s, 'execute') then raise exception 'FAIL W08b % callable by an API role', s; end if;
  end loop;
  k := k + 9;

  -- ================= row 2: claim =================
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values
    (r1, 'testville59', 'event_changed', ev1::text, now() + interval '1 day') returning id into q_r1c;
  insert into jc_push_queue (user_id, community_id, kind, ref, n, expires_at) values
    (ea, 'testville59', 'event_todo', '', 3, now() + interval '1 day') returning id into q_ea;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, claimed_at) values
    (cs, 'testville59', 'test', '', now() + interval '1 hour', now() - interval '11 minutes') returning id into q_cs;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, claimed_at) values
    (cr, 'testville59', 'test', '', now() + interval '1 hour', now() - interval '2 minutes') returning id into q_cr;
  insert into jc_push_queue (user_id, community_id, kind, ref, not_before, expires_at) values
    (r1, 'testville59', 'event_open', ev1::text, now() + interval '1 hour', now() + interval '1 day') returning id into q_due;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values
    (r2, 'testville59', 'event_open', ev1::text, now() + interval '1 day'),          -- not_member (now in 59b)
    (r1, 'testville59', 'event_starting', ev1::text, now() + interval '1 day'),      -- kind_off
    (mo, 'testville59c', 'event_open', ev_c::text, now() + interval '1 day'),        -- module_off
    (r3, 'testville59', 'event_open', ev_draft::text, now() + interval '1 day'),     -- event_gone
    (r3, 'testville59', 'event_open', ev_closed::text, now() + interval '1 day'),    -- signups_closed
    (r3, 'testville59', 'event_changed', ev1::text, now() + interval '1 day'),       -- not_signed_up
    (r3, 'testville59', 'event_todo', '', now() + interval '1 day'),                 -- not_admin
    (nd, 'testville59', 'test', '', now() + interval '1 day'),                       -- no_device
    (ex, 'testville59', 'test', '', now() - interval '1 minute');                    -- expired
  -- payload text is built at send time: the title edited after enqueue is the one handed out
  update jc_events set title_en = 'New title', title_ar = 'عنوان جديد' where id = ev1;

  execute 'set local role service_role';
  v := jc_push_claim(100);
  execute 'reset role';
  if jsonb_array_length(v) <> 3 then raise exception 'FAIL W10 people handed out: %', v; end if;
  select x into p from jsonb_array_elements(v) x where x -> 'items' @> jsonb_build_array(jsonb_build_object('id', q_r1t));
  if p is null or jsonb_array_length(p -> 'items') <> 2 or jsonb_array_length(p -> 'devices') <> 2
     or not (p -> 'items' @> jsonb_build_array(jsonb_build_object('id', q_r1c, 'kind', 'event_changed', 'ref', ev1::text,
                                                                  'title_en', 'New title', 'title_ar', 'عنوان جديد'))) then
    raise exception 'FAIL W11 r1 person (items + devices + current title): %', p; end if;
  if not (p -> 'devices' @> jsonb_build_array(jsonb_build_object('id', d1, 'endpoint', 'https://fcm.googleapis.com/fcm/send/s59-d1',
                                                                 'p256dh', pk, 'auth', au, 'lang', 'en'),
                                              jsonb_build_object('id', d2, 'lang', 'ar'))) then
    raise exception 'FAIL W12 r1 devices: %', p -> 'devices'; end if;
  if p ? 'user_id' or (p -> 'items' -> 0) ? 'user_id' then raise exception 'FAIL W13 claim hands out account ids'; end if;
  if not (v @> jsonb_build_array(jsonb_build_object('items', jsonb_build_array(jsonb_build_object('id', q_ea, 'n', 3, 'kind', 'event_todo')))))
     or not (v @> jsonb_build_array(jsonb_build_object('items', jsonb_build_array(jsonb_build_object('id', q_cs, 'kind', 'test'))))) then
    raise exception 'FAIL W14 organizer + stale-claim people: %', v; end if;
  k := k + 5;
  -- the closed rows, each with its reason, none sent
  for s, msg in select x.u || '|' || x.kind || '|' || x.ref, x.reason from (values
      (r2::text, 'event_open', ev1::text, 'not_member'), (r1::text, 'event_starting', ev1::text, 'kind_off'),
      (mo::text, 'event_open', ev_c::text, 'module_off'), (r3::text, 'event_open', ev_draft::text, 'event_gone'),
      (r3::text, 'event_open', ev_closed::text, 'signups_closed'), (r3::text, 'event_changed', ev1::text, 'not_signed_up'),
      (r3::text, 'event_todo', '', 'not_admin'), (nd::text, 'test', '', 'no_device'), (ex::text, 'test', '', 'expired')) x(u, kind, ref, reason)
  loop
    if not exists (select 1 from jc_push_queue q where q.user_id::text || '|' || q.kind || '|' || q.ref = s
                     and q.sent_at = now() and q.error = msg) then
      raise exception 'FAIL W15 % not closed as %: %', s, msg,
        (select jsonb_agg(to_jsonb(q) - 'user_id') from jc_push_queue q where q.user_id::text || '|' || q.kind || '|' || q.ref = s); end if;
    k := k + 1;
  end loop;
  if not exists (select 1 from jc_push_queue where id = q_due and sent_at is null and claimed_at is null) then
    raise exception 'FAIL W24 a row not yet due was touched'; end if;
  if not exists (select 1 from jc_push_queue where id = q_cr and sent_at is null and claimed_at = now() - interval '2 minutes') then
    raise exception 'FAIL W25 a row another run holds was taken'; end if;
  if (select count(*) from jc_push_queue where id in (q_r1t, q_r1c, q_ea, q_cs) and claimed_at = now() and sent_at is null) <> 4 then
    raise exception 'FAIL W26 handed-out rows not marked claimed'; end if;
  execute 'set local role service_role';
  v := jc_push_claim(100);
  execute 'reset role';
  if v <> '[]'::jsonb then raise exception 'FAIL W27 claimed rows handed out twice: %', v; end if;
  -- the unsent index covers claimed rows too: WP-d's enqueue while a row is out becomes an update, never a 2nd row
  msg := pg_temp.s59_err(format('insert into jc_push_queue (user_id, community_id, kind, expires_at) values (%L, %L, %L, now() + interval ''1 day'')',
                                ea, 'testville59', 'event_todo'));
  if msg not like 'duplicate key value violates unique constraint "jc_push_queue_unsent"%' then
    raise exception 'FAIL W28 second unsent row while one is claimed: %', msg; end if;
  k := k + 4;

  -- ================= row 3: done =================
  execute 'set local role authenticated';
  perform pg_temp.s59_as(r1);
  msg := pg_temp.s59_err('select jc_push_done(''{"rows": [], "devices": []}''::jsonb)');
  if msg not like 'permission denied%' then raise exception 'FAIL W40 a member reached jc_push_done: %', msg; end if;
  execute 'reset role'; execute 'set local role service_role';
  foreach s in array array[
      '{"rows": [{"id": 1, "outcome": "bogus"}], "devices": []}',
      '{"rows": [{"id": "x", "outcome": "sent"}], "devices": []}',
      '{"rows": [], "devices": [{"id": "not-a-uuid", "result": "ok"}]}',
      '{"rows": [], "devices": [{"id": "00000000-0000-4000-8000-000000000000", "result": "fail"}]}',
      '{"rows": {}, "devices": []}', '[]'] loop
    msg := pg_temp.s59_err(format('select jc_push_done(%L::jsonb)', s));
    if msg is distinct from 'BAD_RESULTS' then raise exception 'FAIL W41 % accepted: %', s, msg; end if;
  end loop;
  execute 'reset role';
  k := k + 2;
  -- more claimed rows for the outcome cases
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, claimed_at) values
    (cr, 'testville59', 'event_open', ev1::text, now() + interval '2 minutes', now()),     -- retry, expires first
    (r3, 'testville59', 'test', '', now() + interval '1 hour', now()),                    -- release
    (cs, 'testville59', 'event_open', ev1::text, now() + interval '1 day', now());        -- too_large
  execute 'set local role service_role';
  v := jc_push_done(jsonb_build_object(
    'rows', jsonb_build_array(
      jsonb_build_object('id', q_r1t, 'outcome', 'sent'), jsonb_build_object('id', q_r1c, 'outcome', 'sent'),
      jsonb_build_object('id', q_ea, 'outcome', 'failed'), jsonb_build_object('id', q_cs, 'outcome', 'retry'),
      jsonb_build_object('id', q_due, 'outcome', 'sent'),                                   -- not claimed: ignored
      jsonb_build_object('id', (select id from jc_push_queue where user_id = cr and kind = 'event_open'), 'outcome', 'retry'),
      jsonb_build_object('id', (select id from jc_push_queue where user_id = r3 and kind = 'test' and sent_at is null), 'outcome', 'release'),
      jsonb_build_object('id', (select id from jc_push_queue where user_id = cs and kind = 'event_open'), 'outcome', 'too_large')),
    'devices', jsonb_build_array(
      jsonb_build_object('id', d1, 'result', 'ok', 'status', 201),
      jsonb_build_object('id', d2, 'result', 'gone', 'status', 410),
      jsonb_build_object('id', d3, 'result', 'fail', 'status', 403),
      jsonb_build_object('id', d6, 'result', 'fail', 'status', 400),
      jsonb_build_object('id', d7, 'result', 'fail', 'status', 302),
      jsonb_build_object('id', d4, 'result', 'transient', 'status', 503)),
    'error', 'ea: http 403'));
  execute 'reset role';
  if v is distinct from '{"people": 1, "gone": 1, "removed_after_failures": 1}'::jsonb then raise exception 'FAIL W42 answer: %', v; end if;
  if not exists (select 1 from jc_push_subs where id = d1 and fail_count = 0 and last_error is null) then raise exception 'FAIL W43 2xx did not clear failures'; end if;
  if exists (select 1 from jc_push_subs where id = d2) then raise exception 'FAIL W44 410 device kept'; end if;
  if not exists (select 1 from jc_push_gone g where g.community_id = 'testville59' and g.n = 1 and g.at = now()) then raise exception 'FAIL W45 gone not recorded per community'; end if;
  if exists (select 1 from jc_push_subs where id = d3) then raise exception 'FAIL W46 5th failure in a row kept the device'; end if;
  if not exists (select 1 from jc_push_subs where id = d6 and fail_count = 1 and last_error = 'http 400') then
    raise exception 'FAIL W47 4xx: %', (select to_jsonb(s2) - 'p256dh' - 'auth' from jc_push_subs s2 where id = d6); end if;
  if not exists (select 1 from jc_push_subs where id = d7 and fail_count = 1 and last_error = 'redirect 302') then raise exception 'FAIL W48 redirect'; end if;
  if not exists (select 1 from jc_push_subs where id = d4 and fail_count = 1 and last_error is null) then raise exception 'FAIL W49 5xx counted against the device'; end if;
  if exists (select 1 from jc_push_subs where char_length(last_error) > 20) then raise exception 'FAIL W50 last_error longer than a status'; end if;
  if (select count(*) from jc_push_queue where id in (q_r1t, q_r1c) and sent_at = now() and error is null) <> 2 then raise exception 'FAIL W51 sent rows'; end if;
  if not exists (select 1 from jc_push_queue where id = q_ea and sent_at = now() and error = 'not_delivered') then raise exception 'FAIL W52 failed row'; end if;
  if not exists (select 1 from jc_push_queue where id = q_cs and sent_at is null and claimed_at is null and not_before = now() + interval '5 minutes') then
    raise exception 'FAIL W53 retry row'; end if;
  if not exists (select 1 from jc_push_queue where user_id = cr and kind = 'event_open' and sent_at = now() and error = 'expired') then
    raise exception 'FAIL W54 retry past expiry not closed as expired'; end if;
  if not exists (select 1 from jc_push_queue where user_id = r3 and kind = 'test' and sent_at is null and claimed_at is null and not_before = now()) then
    raise exception 'FAIL W55 released row'; end if;
  if not exists (select 1 from jc_push_queue where user_id = cs and kind = 'event_open' and sent_at = now() and error = 'too_large') then
    raise exception 'FAIL W56 too_large row'; end if;
  if not exists (select 1 from jc_push_queue where id = q_due and sent_at is null and claimed_at is null) then raise exception 'FAIL W57 an unclaimed row was finished'; end if;
  if not exists (select 1 from jc_maintenance_log where job = 'push_send' and at = now() and affected = 1 and error = 'ea: http 403') then
    raise exception 'FAIL W58 push_send log row'; end if;
  k := k + 16;
  -- review fixes ------------------------------------------------------------------
  -- W100 (DB review H1): enqueueing again while the row is out un-claims it, so done can't swallow the newer change
  update jc_push_queue set claimed_at = now(), not_before = now() where id = q_due;
  perform jc_private.push_enqueue(r1, 'testville59', 'event_open', ev1::text, now(), now() + interval '2 days');
  if not exists (select 1 from jc_push_queue q where q.id = q_due and q.n = 2 and q.claimed_at is null
                   and q.expires_at = now() + interval '2 days') then raise exception 'FAIL W100 re-enqueue did not un-claim'; end if;
  execute 'set local role service_role';
  perform jc_push_done(jsonb_build_object('rows', jsonb_build_array(jsonb_build_object('id', q_due, 'outcome', 'sent')), 'devices', '[]'::jsonb));
  execute 'reset role';
  if not exists (select 1 from jc_push_queue where id = q_due and sent_at is null) then raise exception 'FAIL W101 newer change swallowed by done'; end if;
  update jc_push_queue q set n = 999 where q.id = q_due;
  perform jc_private.push_enqueue(r1, 'testville59', 'event_open', ev1::text, now(), now() + interval '2 days');
  if (select q.n from jc_push_queue q where q.id = q_due) <> 999 then raise exception 'FAIL W102 n cap'; end if;
  if (select count(*) from jc_push_queue where user_id = r1 and kind = 'event_open' and sent_at is null) <> 1 then
    raise exception 'FAIL W103 enqueue added a second unsent row'; end if;
  update jc_push_queue set not_before = now() + interval '1 hour' where id = q_due;
  -- W104 (DB M2 / security M2): a run where nothing got through strikes no device (a bad VAPID pair must not wipe
  -- everyone); the status is still recorded. bad_device always strikes. A delivered push refreshes last seen.
  update jc_push_subs set fail_count = 4, last_error = null where id = d6;
  update jc_push_subs set fail_count = 0, last_error = null, last_seen_at = now() - interval '30 days' where id in (d7, d1);
  execute 'set local role service_role';
  perform jc_push_done(jsonb_build_object('rows', '[]'::jsonb, 'devices', jsonb_build_array(
    jsonb_build_object('id', d6, 'result', 'fail', 'status', 403), jsonb_build_object('id', d4, 'result', 'fail', 'status', 401))));
  execute 'reset role';
  if not exists (select 1 from jc_push_subs where id = d6 and fail_count = 4 and last_error = 'http 403') then
    raise exception 'FAIL W104 a nothing-delivered run struck (or deleted) a device'; end if;
  execute 'set local role service_role';
  -- a bad key alone (nothing delivered: could be our library) records but doesn't strike; a host off the list strikes
  perform jc_push_done(jsonb_build_object('rows', '[]'::jsonb, 'devices', jsonb_build_array(
    jsonb_build_object('id', d7, 'result', 'bad_device', 'reason', 'bad_key'),
    jsonb_build_object('id', d4, 'result', 'bad_device', 'reason', 'bad_endpoint'))));
  if not exists (select 1 from jc_push_subs where id = d7 and fail_count = 0 and last_error = 'bad_key')
     or not exists (select 1 from jc_push_subs where id = d4 and fail_count = 2 and last_error = 'bad_endpoint') then
    raise exception 'FAIL W105 bad_device without a delivery'; end if;
  perform jc_push_done(jsonb_build_object('rows', '[]'::jsonb, 'devices', jsonb_build_array(
    jsonb_build_object('id', d7, 'result', 'bad_device', 'reason', 'bad_key'),
    jsonb_build_object('id', d1, 'result', 'ok', 'status', 201))));
  execute 'reset role';
  if not exists (select 1 from jc_push_subs where id = d7 and fail_count = 1 and last_error = 'bad_key') then raise exception 'FAIL W105b bad_key in a delivering run'; end if;
  update jc_push_subs set fail_count = 1, last_error = null where id = d4;
  if not exists (select 1 from jc_push_subs where id = d1 and last_seen_at = now()) then raise exception 'FAIL W106 delivery did not refresh last seen'; end if;
  -- W107 (DB L1): a row with no id, a fractional id, a bad_device without a known reason → BAD_RESULTS
  execute 'set local role service_role';
  foreach s in array array['{"rows": [{"outcome": "sent"}], "devices": []}', '{"rows": [{"id": 1.5, "outcome": "sent"}], "devices": []}',
                           '{"rows": [], "devices": [{"id": "00000000-0000-4000-8000-000000000000", "result": "bad_device", "reason": "x"}]}'] loop
    msg := pg_temp.s59_err(format('select jc_push_done(%L::jsonb)', s));
    if msg is distinct from 'BAD_RESULTS' then raise exception 'FAIL W107 % accepted: %', s, msg; end if;
  end loop;
  execute 'reset role';
  -- W108 (DB L3): a row in flight past its expiry is left for done, not closed as expired under it
  update jc_push_queue set claimed_at = now() - interval '1 minute', expires_at = now() - interval '1 second', not_before = now()
   where id = q_cs;
  execute 'set local role service_role';
  perform jc_push_claim(100);
  execute 'reset role';
  if not exists (select 1 from jc_push_queue where id = q_cs and sent_at is null) then raise exception 'FAIL W108 in-flight row closed'; end if;
  update jc_push_queue set claimed_at = null, expires_at = now() + interval '1 hour', not_before = now() + interval '5 minutes' where id = q_cs;
  -- W109: the enqueue helper is no API role's
  if has_function_privilege('authenticated', 'jc_private.push_enqueue(uuid, text, text, text, timestamptz, timestamptz)', 'execute')
     or has_function_privilege('service_role', 'jc_private.push_enqueue(uuid, text, text, text, timestamptz, timestamptz)', 'execute') then
    raise exception 'FAIL W109 push_enqueue callable'; end if;
  k := k + 10;
  -- an organizer who lost the scope since enqueue is closed at send time
  delete from jc_module_admins where user_id = ea and community_id = 'testville59';
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values (ea, 'testville59', 'event_todo', '', now() + interval '1 day');
  update jc_push_queue set not_before = now() + interval '1 hour' where user_id in (r3, cs) and sent_at is null;   -- out of the way
  execute 'set local role service_role';
  v := jc_push_claim(100);
  execute 'reset role';
  if v <> '[]'::jsonb or not exists (select 1 from jc_push_queue where user_id = ea and kind = 'event_todo' and error = 'not_admin') then
    raise exception 'FAIL W29 lost organizer scope still sent: %', v; end if;
  k := k + 1;

  -- ================= row 6 (SQL half): the push_send nonce is single-use =================
  nonce := jc_cron_nonce_new('push_send');
  execute 'set local role service_role';
  if jc_cron_nonce_use(nonce, 'photo_purge') then raise exception 'FAIL W60 push nonce opened another job'; end if;
  if not jc_cron_nonce_use(nonce, 'push_send') then raise exception 'FAIL W61 fresh nonce refused'; end if;
  if jc_cron_nonce_use(nonce, 'push_send') then raise exception 'FAIL W62 nonce used twice'; end if;
  execute 'reset role';
  k := k + 3;

  -- ================= row 7: health + App Health =================
  -- nothing in the dry run's queue but this slice's rows: make none of them wait
  update jc_push_queue set not_before = now() + interval '1 hour' where sent_at is null;
  v := jc_health('testville59');
  ok_wo := (v ->> 'cron_active')::boolean and (v ->> 'maintenance_ok')::boolean
           and (v ->> 'snapshot_age_minutes') is not null and (v ->> 'snapshot_age_minutes')::int < 180;
  if (v ->> 'push_ok')::boolean is not true or (v ->> 'ok')::boolean is distinct from ok_wo then
    raise exception 'FAIL W70 nothing waiting changed ok: %', v; end if;
  update jc_push_queue set not_before = now() - interval '29 minutes' where id = q_cs;
  if (jc_health('testville59') ->> 'push_ok')::boolean is not true then raise exception 'FAIL W71 29 minutes flagged'; end if;
  update jc_push_queue set not_before = now() - interval '31 minutes' where id = q_cs;
  execute 'set local role anon';
  v := jc_health('testville59');
  execute 'reset role';
  if (v ->> 'push_ok')::boolean is not false or (v ->> 'ok')::boolean is not false then raise exception 'FAIL W72 31 minutes not flagged: %', v; end if;
  update jc_push_queue set expires_at = now() where id = q_cs;   -- an expired row is not a backlog
  if (jc_health('testville59') ->> 'push_ok')::boolean is not true then raise exception 'FAIL W73 expired row flagged'; end if;
  update jc_push_queue set expires_at = now() + interval '1 hour' where id = q_cs;
  -- the newest sender run (later done calls above logged no error): one that failed, with its text
  insert into jc_maintenance_log (job, affected, error) values ('push_send', 0, 'S59 last run error');
  -- App Health as a community admin (not owner) of testville59
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, sent_at) values
    (r2, 'testville59b', 'test', '', now() + interval '1 hour', now());                     -- the other community's sent push
  insert into jc_push_gone (community_id, n) values ('testville59b', 4);
  execute 'set local role authenticated';
  perform pg_temp.s59_as(a1);
  v := jc_admin_report() -> 'push';
  execute 'reset role';
  if v -> 'sent_24h' is distinct from '{"test": 1, "event_changed": 1}'::jsonb then raise exception 'FAIL W74 sent by kind: %', v; end if;
  if (v ->> 'gone_24h')::int <> 1 then raise exception 'FAIL W75 gone count: %', v; end if;
  if (v ->> 'backlog')::boolean is not true or (v ->> 'oldest_due_minutes')::int <> 31 then raise exception 'FAIL W76 backlog / oldest: %', v; end if;
  if (v ->> 'last_run_failed')::boolean is not true or v ? 'last_error' then raise exception 'FAIL W77 non-owner sees the error text: %', v; end if;
  -- the other community's admin sees only theirs
  execute 'set local role authenticated';
  perform pg_temp.s59_as(b1);
  v := jc_admin_report() -> 'push';
  execute 'reset role';
  if v -> 'sent_24h' is distinct from '{"test": 1}'::jsonb or (v ->> 'gone_24h')::int <> 4 or (v ->> 'backlog')::boolean is not false
     or v -> 'oldest_due_minutes' <> 'null'::jsonb then
    raise exception 'FAIL W78 other community: %', v; end if;
  -- the platform owner sees the error text
  insert into jc_platform_owners (user_id) values (a1);
  execute 'set local role authenticated';
  perform pg_temp.s59_as(a1);
  v := jc_admin_report() -> 'push';
  execute 'reset role';
  if v ->> 'last_error' is distinct from 'S59 last run error' then raise exception 'FAIL W79 owner error text: %', v; end if;
  delete from jc_platform_owners where user_id = a1;
  k := k + 10;

  -- ================= row 8: retention + schedules =================
  delete from jc_push_queue where community_id like 'testville59%';
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, created_at, sent_at) values
    (r1, 'testville59', 'event_open', ev1::text, now(), now() - interval '8 days', now() - interval '8 days'),
    (r1, 'testville59', 'event_changed', ev1::text, now(), now() - interval '6 days', now() - interval '6 days');
  update jc_push_subs set last_seen_at = now() - interval '91 days' where id = d6;
  update jc_push_subs set last_seen_at = now() - interval '89 days' where id = d7;
  perform jc_push_retention();
  if exists (select 1 from jc_push_queue where user_id = r1 and kind = 'event_open') then raise exception 'FAIL W90 8-day row kept'; end if;
  if not exists (select 1 from jc_push_queue where user_id = r1 and kind = 'event_changed') then raise exception 'FAIL W91 6-day row deleted'; end if;
  if exists (select 1 from jc_push_subs where id = d6) or not exists (select 1 from jc_push_subs where id = d7) then
    raise exception 'FAIL W92 device retention (90 days)'; end if;
  v := jc_maintenance_status();
  if not (v ? 'push_purge') or (v -> 'push_purge' ->> 'never_run')::boolean or v -> 'push_purge' ->> 'error' is not null
     or v ? 'push_send' then raise exception 'FAIL W93 status: %', v; end if;
  if not exists (select 1 from cron.job where jobname = 'jc-push-purge' and schedule = '30 3 * * *' and active
                   and command = 'select public.jc_push_retention()') then raise exception 'FAIL W94 purge cron'; end if;
  select command into s from cron.job where jobname = 'jc-push-send' and schedule = '* * * * *' and active;
  if s is null or s not like '%/functions/v1/jc-push-send%' or s not like '%where public.jc_push_due()%' then
    raise exception 'FAIL W95 send cron: %', s; end if;
  -- idle: the minute command queues no request and mints no nonce
  update jc_push_queue set sent_at = now() where sent_at is null;
  if jc_push_due() then raise exception 'FAIL W96 setup: something is still due in the dry run'; end if;
  -- W96b: without the VAPID private key a due row does not wake the function (the backlog flag reports it instead)
  delete from vault.secrets where name = 'jc_push_vapid_private';
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values (r3, 'testville59', 'test', '', now() + interval '1 hour');
  if jc_push_due() then raise exception 'FAIL W96b due without a VAPID key'; end if;
  delete from jc_push_queue where user_id = r3 and sent_at is null;
  perform vault.create_secret('S59-private-vapid-placeholder', 'jc_push_vapid_private');
  select count(*) into n from net.http_request_queue;
  select count(*) into m from jc_cron_nonces where job = 'push_send';
  execute s;
  if (select count(*) from net.http_request_queue) <> n or (select count(*) from jc_cron_nonces where job = 'push_send') <> m then
    raise exception 'FAIL W97 idle minute queued a request'; end if;
  -- one due row: exactly one request to the function, carrying a fresh push_send nonce
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values (r1, 'testville59', 'test', '', now() + interval '1 hour');
  execute s;
  if (select count(*) from net.http_request_queue) <> n + 1 then raise exception 'FAIL W98 due minute did not post once'; end if;
  if not exists (select 1 from net.http_request_queue q join jc_cron_nonces c on c.nonce = q.headers ->> 'x-jc-cron'
                  where q.url = 'https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-push-send'
                    and q.method = 'POST' and c.job = 'push_send' and c.used_at is null) then
    raise exception 'FAIL W99 request: %', (select jsonb_agg(jsonb_build_object('url', url, 'method', method)) from net.http_request_queue); end if;
  k := k + 11;

  -- ================= row 2 (cap): at most 100 people per claim =================
  delete from jc_push_queue where community_id like 'testville59%';
  insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000059' || lpad(g::text, 5, '0'))::uuid, 'bulk' || g || '@s59.test' from generate_series(1, 101) g;
  insert into jc_accounts (user_id, community_id)
  select ('00000000-0000-4000-8000-0000059' || lpad(g::text, 5, '0'))::uuid, 'testville59' from generate_series(1, 101) g;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select ('00000000-0000-4000-8000-0000059' || lpad(g::text, 5, '0'))::uuid, 'testville59',
         'https://fcm.googleapis.com/fcm/send/s59-bulk-' || g, pk, au, 'en' from generate_series(1, 101) g;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at)
  select ('00000000-0000-4000-8000-0000059' || lpad(g::text, 5, '0'))::uuid, 'testville59', 'test', '', now() + interval '1 hour'
    from generate_series(1, 101) g;
  execute 'set local role service_role';
  n := jsonb_array_length(jc_push_claim(500));
  m := jsonb_array_length(jc_push_claim(1));
  execute 'reset role';
  if n <> 100 or m <> 1 then raise exception 'FAIL W30 claim cap: % then %', n, m; end if;
  k := k + 1;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id like 'testville59%';

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's59_push_send: % checks passed', k;
end
$t$;
