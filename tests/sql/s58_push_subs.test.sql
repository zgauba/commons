-- WP-a — web push device subscriptions and preferences (DB). Contract docs/plans/WP-a-contract.md:
--   row 1 P01–P12 · row 2 P20–P47 · row 3 P50–P66 (+ 00_grants G01/G02) · row 4 P70–P82 · row 5 P90–P94 ·
--   row 6 P100–P106 (+ the whole suite green in both parts) · review fixes P107–P108.
-- Each fails on the code live before WP-a (no jc_push_* function or table exists).
-- Own communities (testville58, testville58b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).
-- Note: inside one transaction now() never moves, so "oldest device" is arranged by backdating last_seen_at as postgres.

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000005801';  -- community admin (community code)
  ea uuid := '00000000-0000-4000-8000-000000005802';  -- Events admin (role)
  pa uuid := '00000000-0000-4000-8000-000000005803';  -- Pets admin (role): not an Events admin
  r1 uuid := '00000000-0000-4000-8000-000000005804';  -- resident, account A
  r2 uuid := '00000000-0000-4000-8000-000000005805';  -- resident of testville58b, account B
  rl uuid := '00000000-0000-4000-8000-000000005806';  -- rate limit
  nm uuid := '00000000-0000-4000-8000-000000005807';  -- signed in, no community account
  dl uuid := '00000000-0000-4000-8000-000000005808';  -- deletes their account
  pk  text := repeat('Bx_-', 21) || 'Bx1';            -- 87 base64url characters
  pk2 text := repeat('Qz9_', 21) || 'Qz9';
  au  text := repeat('Ab-_', 5) || 'Zz';              -- 22
  au2 text := repeat('Yy0-', 5) || 'Yy';
  fcm text := 'https://fcm.googleapis.com/fcm/send/s58-device-';
  e1 text := 'https://fcm.googleapis.com/fcm/send/s58-device-1';
  e2 text := 'https://updates.push.services.mozilla.com/wpush/v2/s58-device-2';
  e3 text := 'https://web.push.apple.com/QAbC-s58-device-3';
  e4 text := 'https://wns2-par02p.notify.windows.com/w/?token=s58-device-4';
  e5 text := 'https://fcm.googleapis.com/fcm/send/s58-device-5';
  e6 text := 'https://fcm.googleapis.com/fcm/send/s58-device-6';
  e7 text := 'https://fcm.googleapis.com/fcm/send/s58-device-7';
  priv text := 'S58-PRIVATE-VAPID-never-shown-0123456789';
  pub  text := 'BS58publicVapidKey-0123456789';
  v jsonb; outs text := ''; k int := 0; n int; i int; msg text; s text; snap text; ts timestamptz;
begin
  execute $f$create function pg_temp.s58_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s58_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s58_sub(e text, p text, a text, l text) returns text language plpgsql as
    $b$ begin perform jc_push_subscribe(e, p, a, l); return null; exception when others then return sqlerrm; end $b$$f$;
  -- everything WP-a stores for this slice's people and communities (as postgres)
  execute $f$create function pg_temp.s58_snap() returns text language sql as $b$
    select md5(coalesce((select string_agg(row(s.*)::text, '|' order by s.endpoint) from public.jc_push_subs s
                          where s.community_id like 'testville58%'), '')
            || coalesce((select string_agg(row(p.*)::text, '|' order by p.user_id) from public.jc_push_prefs p
                          where p.user_id::text like '00000000-0000-4000-8000-0000000058%'), '')
            || coalesce((select string_agg(row(r.*)::text, '|' order by r.user_id) from public.jc_rate r
                          where r.bucket = 'push_subscribe' and r.user_id::text like '00000000-0000-4000-8000-0000000058%'), '')) $b$$f$;
  execute 'grant execute on function pg_temp.s58_as(uuid), pg_temp.s58_err(text), pg_temp.s58_sub(text, text, text, text) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  delete from vault.secrets where name in ('jc_push_vapid_public', 'jc_push_vapid_private');   -- rolled back with the run
  insert into auth.users (id, email) values (a1, 'a1@s58.test'), (ea, 'ea@s58.test'), (pa, 'pa@s58.test'),
    (r1, 'r1@s58.test'), (r2, 'r2@s58.test'), (rl, 'rl@s58.test'), (nm, 'nm@s58.test'), (dl, 'dl@s58.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville58', 'Testville 58', 24.53, 54.43, '{"events": {"enabled": true}, "pets": {"enabled": true}}'),
    ('testville58b', 'Testville 58b', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville58', 'north', 'North'), ('testville58b', 'north', 'North');
  perform jc_code_set('testville58', 'join', 'S58-JOIN-CODE-01');
  perform jc_code_set('testville58', 'community', 'S58-COMMUNITY-01');
  perform jc_code_set('testville58b', 'join', 'S58-JOIN-CODE-02');

  execute 'set local role authenticated';
  perform pg_temp.s58_as(a1); perform jc_join('testville58', 'S58-JOIN-CODE-01'); perform jc_admin_unlock('S58-COMMUNITY-01');
  perform pg_temp.s58_as(r2); perform jc_join('testville58b', 'S58-JOIN-CODE-02');
  foreach s in array array[ea::text, pa::text, r1::text, rl::text, dl::text] loop
    perform pg_temp.s58_as(s::uuid); perform jc_join('testville58', 'S58-JOIN-CODE-01');
  end loop;
  perform pg_temp.jc_test_role(ea, 'events');
  perform pg_temp.jc_test_role(pa, 'pets');

  -- ================= row 1: register, refresh, at most 5 devices =================
  perform pg_temp.s58_as(r1);
  v := jc_push_status(e1);
  if v -> 'devices' <> '0' or v -> 'this_device' <> 'false' then raise exception 'FAIL P01 status before any device: %', v; end if;
  v := jc_push_subscribe(e1, pk, au, 'en'); outs := outs || v::text;
  if v -> 'devices' <> '1' or v -> 'this_device' <> 'true' then raise exception 'FAIL P02 subscribe answer: %', v; end if;
  execute 'reset role';
  select count(*) into n from jc_push_subs where user_id = r1;
  if n <> 1 or not exists (select 1 from jc_push_subs where endpoint = e1 and user_id = r1 and community_id = 'testville58'
                             and p256dh = pk and auth = au and lang = 'en' and fail_count = 0) then
    raise exception 'FAIL P03 one stored row with the given values (% rows)', n; end if;
  -- refresh: same endpoint again → same row, new keys / language / last seen, failures cleared
  update jc_push_subs set last_seen_at = now() - interval '3 days', fail_count = 3, last_error = '410 Gone' where endpoint = e1;
  select id into s from jc_push_subs where endpoint = e1;
  execute 'set local role authenticated';
  v := jc_push_subscribe(e1, pk2, au2, 'ar'); outs := outs || v::text;
  execute 'reset role';
  if (select count(*) from jc_push_subs where user_id = r1) <> 1 then raise exception 'FAIL P04 refresh added a row'; end if;
  if not exists (select 1 from jc_push_subs where endpoint = e1 and id::text = s and p256dh = pk2 and auth = au2 and lang = 'ar'
                   and last_seen_at = now()) then raise exception 'FAIL P05 refresh did not update keys / lang / last seen'; end if;
  if not exists (select 1 from jc_push_subs where endpoint = e1 and fail_count = 0 and last_error is null) then
    raise exception 'FAIL P06 refresh kept the old failure state'; end if;
  k := k + 6;
  -- every allowed push service
  execute 'set local role authenticated';
  perform jc_push_subscribe(e2, pk, au, 'en');
  perform jc_push_subscribe(e3, pk, au, 'en');
  perform jc_push_subscribe(e4, pk, au, 'en');
  v := jc_push_subscribe(e5, pk, au, 'en'); outs := outs || v::text;
  if v -> 'devices' <> '5' then raise exception 'FAIL P07 four services + fcm → 5 devices: %', v; end if;
  perform pg_temp.s58_as(ea);                          -- an endpoint of exactly 1024 characters is accepted
  msg := pg_temp.s58_sub(rpad(fcm, 1024, 'a'), pk, au, 'en');
  if msg is not null then raise exception 'FAIL P08 1024-character endpoint refused: %', msg; end if;
  -- a 6th device removes the account's least recently seen (e2 here), never the one just registered
  execute 'reset role';
  update jc_push_subs set last_seen_at = now() - x.age from (values (e1, interval '10 min'), (e2, interval '50 min'),
    (e3, interval '40 min'), (e4, interval '30 min'), (e5, interval '20 min')) x(e, age) where endpoint = x.e;
  execute 'set local role authenticated';
  perform pg_temp.s58_as(r1);
  v := jc_push_subscribe(e6, pk, au, 'en'); outs := outs || v::text;
  execute 'reset role';
  if (select count(*) from jc_push_subs where user_id = r1) <> 5 or v -> 'devices' <> '5' then
    raise exception 'FAIL P09 6th device left % rows', (select count(*) from jc_push_subs where user_id = r1); end if;
  if exists (select 1 from jc_push_subs where endpoint = e2)
     or (select array_agg(endpoint order by endpoint) from jc_push_subs where user_id = r1)
        is distinct from (select array_agg(x order by x) from unnest(array[e1, e3, e4, e5, e6]) x) then
    raise exception 'FAIL P10 the oldest (e2) was not the one removed'; end if;
  -- a refreshed device counts as recent: e1 is made oldest, refreshed, then a new device removes e3 instead
  update jc_push_subs set last_seen_at = now() - interval '60 min' where endpoint = e1;
  execute 'set local role authenticated';
  perform jc_push_subscribe(e1, pk, au, 'en');
  perform jc_push_subscribe(e7, pk, au, 'en');
  execute 'reset role';
  if (select array_agg(endpoint order by endpoint) from jc_push_subs where user_id = r1)
     is distinct from (select array_agg(x order by x) from unnest(array[e1, e4, e5, e6, e7]) x) then
    raise exception 'FAIL P11 refresh-then-new: %', (select array_agg(endpoint) from jc_push_subs where user_id = r1); end if;
  if (select count(*) from jc_push_subs where user_id = ea) <> 1 then raise exception 'FAIL P12 another account''s devices touched'; end if;
  k := k + 6;

  -- ================= row 2: BAD_SUBSCRIPTION (nothing stored or changed) and RATE_LIMITED =================
  snap := pg_temp.s58_snap();
  execute 'set local role authenticated';
  perform pg_temp.s58_as(r1);
  i := 20;
  foreach s in array array[
      'http://fcm.googleapis.com/fcm/send/s58-x',                 -- P20 http
      'https://example.com/push/1',                               -- P21 another host
      'https://fcm.googleapis.com.evil.com/fcm/send/s58-x',       -- P22 allowed host as a prefix
      'https://evil.com/?fcm.googleapis.com',                     -- P23 allowed host in the query
      'https://x@fcm.googleapis.com/fcm/send/s58-x',              -- P24 userinfo
      'https://evil.com@fcm.googleapis.com/fcm/send/s58-x',       -- P25 userinfo naming another host
      'https://fcm.googleapis.com:443/fcm/send/s58-x',            -- P26 a port
      'https://fcm.googleapis.com',                               -- P27 no path
      'https://notify.windows.com/w/s58',                         -- P28 the Windows suffix with no sub-host
      'https://evilnotify.windows.com/w/s58',                     -- P29 not ".notify.windows.com"
      'https://a.notify.windows.com.evil.com/w/s58',              -- P30 Windows suffix as a prefix
      'HTTPS://fcm.googleapis.com/fcm/send/s58-x',                -- P31 scheme not https:// as browsers send it
      'https://fcm.googleapis.com/fcm/send/s58 x',                -- P32 whitespace in the path
      'https://fcm.googleapis.com/fcm/send/s58' || chr(10) || 'x',-- P33 newline in the path
      ''] loop                                                    -- P34 empty
    msg := pg_temp.s58_sub(s, pk, au, 'en');
    if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P% endpoint %: %', i, s, msg; end if;
    i := i + 1; k := k + 1;
  end loop;
  msg := pg_temp.s58_sub(null, pk, au, 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P35 null endpoint: %', msg; end if;
  msg := pg_temp.s58_sub(rpad(fcm, 1025, 'a'), pk, au, 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P36 1025-character endpoint: %', msg; end if;
  msg := pg_temp.s58_sub(e7, left(pk, 86), au, 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P37 p256dh of 86: %', msg; end if;
  msg := pg_temp.s58_sub(e7, pk || 'A', au, 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P38 p256dh of 88: %', msg; end if;
  msg := pg_temp.s58_sub(e7, left(pk, 85) || '+/', au, 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P39 p256dh with + and / (not base64url): %', msg; end if;
  msg := pg_temp.s58_sub(e7, left(pk, 86) || '=', au, 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P40 p256dh with padding: %', msg; end if;
  msg := pg_temp.s58_sub(e7, pk, left(au, 21), 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P41 auth of 21: %', msg; end if;
  msg := pg_temp.s58_sub(e7, pk, au || 'A', 'en');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P42 auth of 23: %', msg; end if;
  msg := pg_temp.s58_sub(e7, pk, au, 'fr');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P43 language fr: %', msg; end if;
  msg := pg_temp.s58_sub(e7, pk, au, 'EN');
  if msg is distinct from 'BAD_SUBSCRIPTION' then raise exception 'FAIL P44 language EN: %', msg; end if;
  k := k + 10;
  execute 'reset role';
  if pg_temp.s58_snap() is distinct from snap then raise exception 'FAIL P45 a refused subscribe changed what is stored'; end if;
  k := k + 1;
  -- RATE_LIMITED: 20 calls in the hour pass (refreshes of one device), the 21st is refused and stores nothing
  execute 'set local role authenticated';
  perform pg_temp.s58_as(rl);
  for i in 1..20 loop perform jc_push_subscribe(fcm || 'rl', pk, au, 'en'); end loop;
  execute 'reset role'; snap := pg_temp.s58_snap(); execute 'set local role authenticated';
  msg := pg_temp.s58_sub(fcm || 'rl-new', pk, au, 'en');
  if msg is distinct from 'RATE_LIMITED' then raise exception 'FAIL P46 21st subscribe in an hour: %', msg; end if;
  execute 'reset role';
  if pg_temp.s58_snap() is distinct from snap or (select count(*) from jc_push_subs where user_id = rl) <> 1 then
    raise exception 'FAIL P47 the rate-limited call stored something'; end if;
  k := k + 2;

  -- ================= row 3: nobody reaches another person's devices =================
  execute 'set local role authenticated';
  perform pg_temp.s58_as(r2);
  v := jc_push_unsubscribe(e7); outs := outs || v::text;
  execute 'reset role';
  if not exists (select 1 from jc_push_subs where endpoint = e7 and user_id = r1) then
    raise exception 'FAIL P50 B unsubscribed A''s endpoint'; end if;
  if v -> 'this_device' <> 'false' or v -> 'devices' <> '0' then raise exception 'FAIL P51 B learned about A''s device: %', v; end if;
  execute 'set local role authenticated';
  v := jc_push_status(e7); outs := outs || v::text;
  if v -> 'this_device' <> 'false' or v -> 'devices' <> '0' then raise exception 'FAIL P52 B''s status shows A''s device: %', v; end if;
  -- the endpoint A holds, registered by B → moves to B (and B's community)
  v := jc_push_subscribe(e7, pk2, au2, 'ar'); outs := outs || v::text;
  execute 'reset role';
  if (select count(*) from jc_push_subs where endpoint = e7) <> 1
     or not exists (select 1 from jc_push_subs where endpoint = e7 and user_id = r2 and community_id = 'testville58b') then
    raise exception 'FAIL P53 endpoint did not move to B'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s58_as(r1);
  v := jc_push_status(e7); outs := outs || v::text;
  if v -> 'this_device' <> 'false' or v -> 'devices' <> '4' then raise exception 'FAIL P54 A still has the moved endpoint: %', v; end if;
  -- the answer's shape: exactly these four keys
  if (select array_agg(x order by x) from jsonb_object_keys(v) x) <> array['devices', 'kinds', 'public_key', 'this_device'] then
    raise exception 'FAIL P55 status keys: %', v; end if;
  -- signed in without a community account: refused by all four
  perform pg_temp.s58_as(nm);
  msg := pg_temp.s58_err(format('select jc_push_subscribe(%L, %L, %L, %L)', fcm || 'nm', pk, au, 'en'));
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL P56 no-account subscribe: %', msg; end if;
  msg := pg_temp.s58_err(format('select jc_push_status(%L)', e1));
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL P57 no-account status: %', msg; end if;
  msg := pg_temp.s58_err(format('select jc_push_unsubscribe(%L)', e1));
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL P58 no-account unsubscribe: %', msg; end if;
  msg := pg_temp.s58_err('select jc_push_prefs_set(array[''event_open''])');
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL P59 no-account prefs: %', msg; end if;
  execute 'reset role';
  if exists (select 1 from jc_push_subs where user_id = nm) or exists (select 1 from jc_push_prefs where user_id = nm) then
    raise exception 'FAIL P60 a no-account user stored something'; end if;
  -- signed out (anon): none of the four; WP-a adds nothing anon can call; authenticated gains exactly these four
  if has_function_privilege('anon', 'public.jc_push_subscribe(text, text, text, text)', 'execute')
     or has_function_privilege('anon', 'public.jc_push_unsubscribe(text)', 'execute')
     or has_function_privilege('anon', 'public.jc_push_status(text)', 'execute')
     or has_function_privilege('anon', 'public.jc_push_prefs_set(text[])', 'execute') then
    raise exception 'FAIL P61 anon can call a push function'; end if;
  if exists (select 1 from pg_proc pr where pr.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace)
              and pr.proname like '%push%' and has_function_privilege('anon', pr.oid, 'execute')) then
    raise exception 'FAIL P62 anon gained a push function'; end if;
  if (select array_agg(pr.proname::text order by pr.proname) from pg_proc pr
       where pr.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace) and pr.proname like '%push%'
         and has_function_privilege('authenticated', pr.oid, 'execute'))
     is distinct from array['jc_push_numbers', 'jc_push_opened', 'jc_push_prefs_set', 'jc_push_prefs_set_v2', 'jc_push_status', 'jc_push_subscribe', 'jc_push_test', 'jc_push_unsubscribe'] then   -- WP-c: + jc_push_test; NTF-a: + _v2; NTK-a: + _numbers, _opened
    raise exception 'FAIL P63 authenticated push functions are not exactly WP-a''s four + WP-c''s jc_push_test'; end if;
  if has_function_privilege('authenticated', 'jc_private.push_vapid_public()', 'execute') then
    raise exception 'FAIL P64 members can read Vault through jc_private'; end if;
  -- both tables: RLS on, no policies, no grants to the API roles
  if exists (select 1 from pg_class where oid in ('public.jc_push_subs'::regclass, 'public.jc_push_prefs'::regclass)
              and not relrowsecurity)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('jc_push_subs', 'jc_push_prefs')) then
    raise exception 'FAIL P65 RLS off or a policy exists'; end if;
  if has_table_privilege('anon', 'public.jc_push_subs', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_push_subs', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.jc_push_prefs', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_push_prefs', 'select,insert,update,delete') then
    raise exception 'FAIL P66 a push table is granted to anon / authenticated'; end if;
  k := k + 17;

  -- ================= row 4: kinds start OFF; exact kinds; BAD_KIND; event_todo for Events admins =================
  execute 'set local role authenticated';
  perform pg_temp.s58_as(r1);
  v := jc_push_status(e1);
  if v -> 'kinds' <> '[]'::jsonb then raise exception 'FAIL P70 kinds on before choosing: %', v; end if;
  execute 'reset role';
  if exists (select 1 from jc_push_prefs where user_id in (r1, r2, ea, rl)) then raise exception 'FAIL P71 a device turned kinds on'; end if;
  execute 'set local role authenticated';
  v := jc_push_prefs_set(array['event_changed', 'event_open', 'event_changed']); outs := outs || v::text;
  if v -> 'kinds' <> '["event_open", "event_changed"]'::jsonb then raise exception 'FAIL P72 chosen kinds (deduplicated): %', v; end if;
  if jc_push_status(e1) -> 'kinds' <> '["event_open", "event_changed"]'::jsonb then raise exception 'FAIL P73 status kinds after set'; end if;
  execute 'reset role'; snap := pg_temp.s58_snap(); execute 'set local role authenticated';
  msg := pg_temp.s58_err('select jc_push_prefs_set(array[''event_open'', ''event_bogus''])');
  if msg is distinct from 'BAD_KIND' then raise exception 'FAIL P74 unknown kind: %', msg; end if;
  msg := pg_temp.s58_err('select jc_push_prefs_set(array[''event_open'', null])');
  if msg is distinct from 'BAD_KIND' then raise exception 'FAIL P75 null kind: %', msg; end if;
  msg := pg_temp.s58_err('select jc_push_prefs_set(null)');
  if msg is distinct from 'BAD_KIND' then raise exception 'FAIL P76 null list: %', msg; end if;
  msg := pg_temp.s58_err('select jc_push_prefs_set(array[''event_todo''])');
  if msg is distinct from 'NOT_ADMIN' then raise exception 'FAIL P77 resident event_todo: %', msg; end if;
  perform pg_temp.s58_as(pa);
  msg := pg_temp.s58_err('select jc_push_prefs_set(array[''event_open'', ''event_todo''])');
  if msg is distinct from 'NOT_ADMIN' then raise exception 'FAIL P78 Pets admin event_todo: %', msg; end if;
  execute 'reset role';
  if pg_temp.s58_snap() is distinct from snap then raise exception 'FAIL P79 a refused prefs call changed something'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s58_as(a1);
  v := jc_push_prefs_set(array['event_todo']); outs := outs || v::text;
  if v -> 'kinds' <> '["event_todo"]'::jsonb then raise exception 'FAIL P80 community admin event_todo: %', v; end if;
  perform pg_temp.s58_as(ea);
  v := jc_push_prefs_set(array['event_todo', 'event_starting', 'event_changed', 'event_open']); outs := outs || v::text;
  if v -> 'kinds' <> '["event_open", "event_changed", "event_starting", "event_todo"]'::jsonb then
    raise exception 'FAIL P81 Events admin all four: %', v; end if;
  v := jc_push_prefs_set('{}'); outs := outs || v::text;
  if v -> 'kinds' <> '[]'::jsonb or jc_push_status(null) -> 'kinds' <> '[]'::jsonb then
    raise exception 'FAIL P82 empty list turns everything off: %', v; end if;
  k := k + 13;

  -- ================= row 5: unsubscribe; account deletion clears both tables =================
  perform pg_temp.s58_as(r1);
  v := jc_push_unsubscribe(e5); outs := outs || v::text;
  if v -> 'devices' <> '3' or v -> 'this_device' <> 'false' then raise exception 'FAIL P90 unsubscribe answer: %', v; end if;
  execute 'reset role';
  if exists (select 1 from jc_push_subs where endpoint = e5) or (select count(*) from jc_push_subs where user_id = r1) <> 3 then
    raise exception 'FAIL P91 unsubscribe left the row'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s58_as(dl);
  perform jc_push_subscribe(fcm || 'dl-1', pk, au, 'en');
  perform jc_push_subscribe(fcm || 'dl-2', pk, au, 'ar');
  perform jc_push_prefs_set(array['event_open']);
  execute 'reset role';
  if (select count(*) from jc_push_subs where user_id = dl) <> 2 or not exists (select 1 from jc_push_prefs where user_id = dl) then
    raise exception 'FAIL P92 deletion fixture not stored'; end if;
  execute 'set local role authenticated';
  msg := pg_temp.s58_err('select jc_account_delete(''DELETE'')');
  if msg is not null then raise exception 'FAIL P93 account deletion failed: %', msg; end if;
  execute 'reset role';
  if exists (select 1 from auth.users where id = dl) or exists (select 1 from jc_push_subs where user_id = dl)
     or exists (select 1 from jc_push_prefs where user_id = dl) or exists (select 1 from jc_push_subs where endpoint like fcm || 'dl-%') then
    raise exception 'FAIL P94 the deleted account''s devices or kinds remain'; end if;
  k := k + 5;

  -- ================= row 6: public key from Vault or null; this_device; never the private key =================
  execute 'set local role authenticated';
  perform pg_temp.s58_as(r1);
  v := jc_push_status(e1);
  if v ? 'public_key' is false or v -> 'public_key' <> 'null'::jsonb then raise exception 'FAIL P100 public_key without a secret: %', v; end if;
  execute 'reset role';
  perform vault.create_secret(pub, 'jc_push_vapid_public');
  perform vault.create_secret(priv, 'jc_push_vapid_private');
  execute 'set local role authenticated';
  v := jc_push_status(e1); outs := outs || v::text;
  if v ->> 'public_key' is distinct from pub then raise exception 'FAIL P101 public_key from Vault: %', v; end if;
  if v -> 'this_device' <> 'true' then raise exception 'FAIL P102 own endpoint not this_device'; end if;
  if jc_push_status(e7) -> 'this_device' <> 'false' or jc_push_status(null) -> 'this_device' <> 'false'
     or jc_push_status(fcm || 'never-registered') -> 'this_device' <> 'false' then
    raise exception 'FAIL P103 this_device true for an endpoint the caller does not hold'; end if;
  v := jc_push_subscribe(e1, pk, au, 'en'); outs := outs || v::text;
  v := jc_push_unsubscribe(e4); outs := outs || v::text;
  v := jc_push_prefs_set(array['event_open']); outs := outs || v::text;
  perform pg_temp.s58_as(r2);
  outs := outs || jc_push_status(e7)::text;
  -- every answer collected in this slice: no endpoint, no subscription key, never the private key
  if strpos(outs, priv) > 0 then raise exception 'FAIL P104 the private VAPID key was returned'; end if;
  if outs ~ 'https?://' or strpos(outs, 's58-device') > 0 then raise exception 'FAIL P105 an endpoint was returned'; end if;
  if strpos(outs, pk) > 0 or strpos(outs, pk2) > 0 or strpos(outs, au) > 0 or strpos(outs, au2) > 0 then
    raise exception 'FAIL P106 a subscription key was returned'; end if;
  execute 'reset role';
  k := k + 7;

  -- ---------- review fixes (DB review M1, L5) ----------
  if (select confdeltype from pg_constraint where conrelid = 'public.jc_push_subs'::regclass and contype = 'f'
        and confrelid = 'public.jc_communities'::regclass) <> 'c' then
    raise exception 'FAIL P107 jc_push_subs.community_id does not cascade on community delete'; end if;
  if pg_temp.s58_err(format('update jc_push_subs set last_error = %L where endpoint = %L', repeat('x', 501), e1)) is null then
    raise exception 'FAIL P108 a 501-character last_error was stored'; end if;
  k := k + 2;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
