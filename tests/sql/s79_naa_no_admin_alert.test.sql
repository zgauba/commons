-- NAA — tell the operator when a community is left with no community admin.
-- Done-when (docs/plans/NAA-contract.md): row 1 NAA01–NAA04b · row 2 NAA05, NAA05b · row 3 NAA06–NAA08 · row 4 NAA09,
-- NAA10 · row 5 NAA11, NAA11b · row 7 NAA12–NAA13d · row 8 NAA14 · row 11b's test send NAA15. Database review of
-- 2026-12-25: NAA01b, NAA01c (each reporting condition on its own), NAA06b (an accepted email), NAA13b–d. Before NAA the functions and the
-- table do not exist, so the block stops at its first scan.
-- Own communities (testville79a to testville79h) — never a real community. Real communities are in the database
-- during the run, so every check looks at the test communities only. now() does not move inside one transaction:
-- "a week later" is made by moving told_at back. Run via tests/sql/build_dryrun.sh (rolls back; nothing is sent).

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000007901';  -- 79a: the only community admin; a named person
  m1 uuid := '00000000-0000-4000-8000-000000007902';  -- 79a: a member with no role
  b1 uuid := '00000000-0000-4000-8000-000000007903';  -- 79b: the only member, and its admin
  c1 uuid := '00000000-0000-4000-8000-000000007904';  -- 79c: admin by the community code alone
  d1 uuid := '00000000-0000-4000-8000-000000007905';  -- 79d: the only member, and its admin; deleted "from the dashboard"
  g1 uuid := '00000000-0000-4000-8000-000000007906';  -- 79e: an admin who stays
  h1 uuid := '00000000-0000-4000-8000-000000007907';  -- 79g: a member; 79g never has an admin
  k int := 0; n int; s text; v jsonb; r1 bigint; r2 bigint; rb bigint; rg bigint; rh bigint;
begin
  execute $f$create function pg_temp.s79_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s79_mail(p_ref bigint) returns jsonb language sql as
    $b$ select convert_from(q.body, 'utf8')::jsonb from net.http_request_queue q where q.id = p_ref $b$$f$;
  execute $f$create function pg_temp.s79_sent(p_subject text) returns int language sql as
    $b$ select count(*)::int from net.http_request_queue q
         where q.url = 'https://api.resend.com/emails' and convert_from(q.body, 'utf8')::jsonb ->> 'subject' = p_subject $b$$f$;
  execute 'grant execute on function pg_temp.s79_as(uuid) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  delete from vault.secrets where name in ('jc_resend_api_key', 'jc_feedback_to');   -- rolled back with the run
  perform vault.create_secret('re_test_key_s79', 'jc_resend_api_key');
  perform vault.create_secret('owner@s79.test', 'jc_feedback_to');
  insert into auth.users (id, email) values (a1, 'a1@s79.test'), (m1, 'm1@s79.test'), (b1, 'b1@s79.test'),
    (c1, 'c1@s79.test'), (d1, 'd1@s79.test'), (g1, 'g1@s79.test'), (h1, 'h1@s79.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  select 'testville79' || x, 'Testville 79' || x, 24.53, 54.43, '{}' from unnest(array['a', 'b', 'c', 'd', 'e', 'f', 'g']) x;
  -- 79h: no member and never seen with an admin; only an organizer-log line. Its name needs escaping in the HTML.
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values ('testville79h', 'Tom & <Testville> 79h', 24.53, 54.43, '{}');
  insert into jc_admin_log (community_id, action) values ('testville79h', 'admin_account_delete');
  foreach s in array array['a', 'b', 'c', 'd', 'e', 'g'] loop
    perform jc_code_set('testville79' || s, 'join', 'S79-JOIN-CODE-0' || s);
  end loop;
  perform jc_code_set('testville79c', 'community', 'S79-COMMUNITY-0c');

  execute 'set local role authenticated';
  perform pg_temp.s79_as(a1); perform jc_join('testville79a', 'S79-JOIN-CODE-0a'); perform jc_display_name_set('Aya Seventynine');
  perform pg_temp.s79_as(m1); perform jc_join('testville79a', 'S79-JOIN-CODE-0a'); perform jc_display_name_set('Mona Stillhere');
  perform pg_temp.s79_as(b1); perform jc_join('testville79b', 'S79-JOIN-CODE-0b');
  perform pg_temp.s79_as(c1); perform jc_join('testville79c', 'S79-JOIN-CODE-0c'); perform jc_admin_unlock('S79-COMMUNITY-0c');
  perform pg_temp.s79_as(d1); perform jc_join('testville79d', 'S79-JOIN-CODE-0d');
  perform pg_temp.s79_as(g1); perform jc_join('testville79e', 'S79-JOIN-CODE-0e');
  perform pg_temp.s79_as(h1); perform jc_join('testville79g', 'S79-JOIN-CODE-0g');
  perform pg_temp.jc_test_role(a1, 'community'); perform pg_temp.jc_test_role(b1, 'community');
  perform pg_temp.jc_test_role(d1, 'community'); perform pg_temp.jc_test_role(g1, 'community');
  execute 'reset role';

  -- ---------- row 4: quiet when there is nothing to say ----------
  perform jc_private.no_admin_scan();
  -- NAA09 every test community that has an admin: remembered, not told, nothing queued
  select count(*) into n from jc_no_admin_alerts
   where community_id in ('testville79a', 'testville79b', 'testville79c', 'testville79d', 'testville79e')
     and had_admin_at is not null and told_at is null and ref is null;
  if n <> 5 then raise exception 'FAIL NAA09 % of 5 remembered and quiet', n; end if;
  -- NAA10 never had an admin or a member: no row, no email
  if exists (select 1 from jc_no_admin_alerts where community_id = 'testville79f')
     or pg_temp.s79_sent('Testville 79f has no community admin') <> 0 then raise exception 'FAIL NAA10 empty community reported'; end if;
  -- NAA01b members but never an admin (only the "has a member" condition holds): reported by the first run
  select ref into rg from jc_no_admin_alerts where community_id = 'testville79g' and told_at is not null and had_admin_at is null;
  if rg is null or pg_temp.s79_sent('Testville 79g has no community admin') <> 1 then raise exception 'FAIL NAA01b'; end if;
  -- NAA01c no member, never seen with an admin, one organizer-log line (only that condition holds): reported
  select ref into rh from jc_no_admin_alerts where community_id = 'testville79h' and told_at is not null and had_admin_at is null;
  if rh is null or pg_temp.s79_sent('Tom & <Testville> 79h has no community admin') <> 1 then raise exception 'FAIL NAA01c'; end if;
  -- NAA11b the name is escaped in the HTML, and the member count reads right for 0
  v := pg_temp.s79_mail(rh);
  if position('Tom &amp; &lt;Testville&gt; 79h has no community admin' in v ->> 'html') = 0
     or position('<Testville>' in v ->> 'html') > 0 or position('0 members,' in v ->> 'text') = 0 then
    raise exception 'FAIL NAA11b escaping: %', v ->> 'text'; end if;
  k := k + 5;

  -- ---------- row 1: the last admin deletes their account ----------
  execute 'set local role authenticated';
  perform pg_temp.s79_as(a1); perform jc_account_delete('DELETE_LAST_ADMIN');
  perform pg_temp.s79_as(b1); perform jc_account_delete('DELETE_LAST_ADMIN');
  execute 'reset role';
  perform jc_private.no_admin_scan();
  -- NAA01 exactly one email about 79a
  if pg_temp.s79_sent('Testville 79a has no community admin') <> 1 then raise exception 'FAIL NAA01 emails for 79a'; end if;
  -- NAA02 its sender and recipient; NAA03 the table says told, with that request
  select ref into r1 from jc_no_admin_alerts where community_id = 'testville79a' and told_at is not null;
  v := pg_temp.s79_mail(r1);
  if v is null or v ->> 'from' <> 'Commons <feedback@commons.ae>' or v -> 'to' <> '["owner@s79.test"]'::jsonb
     or v ->> 'subject' <> 'Testville 79a has no community admin' then raise exception 'FAIL NAA02 request: %', v - 'html'; end if;
  -- NAA04 one maintenance-log row for it
  if (select count(*) from jc_maintenance_log where job = 'no_admin_alert' and ref = r1 and affected = 1 and error is null) <> 1 then
    raise exception 'FAIL NAA04 log row'; end if;
  -- NAA04b the only member was the admin: no account is left, still reported
  if exists (select 1 from jc_accounts where community_id = 'testville79b') then raise exception 'FAIL NAA04b fixture: an account is left'; end if;
  select ref into rb from jc_no_admin_alerts where community_id = 'testville79b' and told_at is not null;
  if rb is null or pg_temp.s79_sent('Testville 79b has no community admin') <> 1 then raise exception 'FAIL NAA04b not reported'; end if;
  k := k + 5;

  -- ---------- row 5: the email names no person, and says what to do ----------
  -- NAA11
  s := (v ->> 'text') || ' ' || (v ->> 'html');
  if position('Testville 79a' in s) = 0 or position('Change the community code.' in v ->> 'text') = 0
     or position('Change the community code.' in v ->> 'html') = 0
     or position('Give the new code to the person who should run it.' in v ->> 'text') = 0
     or position('Give the new code to the person who should run it.' in v ->> 'html') = 0
     or position('testville79a' in s) = 0 or position('1 member,' in s) = 0 then
    raise exception 'FAIL NAA11 words: %', v ->> 'text'; end if;
  -- m1 is still a member, with a name, when this email is built; the operator's address belongs in "to" only
  if s ilike '%s79.test%' or s ilike '%Mona Stillhere%' or s ilike '%Aya Seventynine%' or position(a1::text in s) > 0 or position(m1::text in s) > 0 then
    raise exception 'FAIL NAA11 a person is in the email'; end if;
  k := k + 2;

  -- ---------- row 2: the other causes ----------
  -- NAA05 the only admin's code unlock lapsed (61 days unused)
  update jc_admin_grants set last_used_at = now() - interval '61 days' where user_id = c1 and scope = 'community';
  if jc_community_admin_count('testville79c') <> 0 then raise exception 'FAIL NAA05 fixture: still an admin'; end if;
  -- NAA05b the only member and admin is deleted straight from the accounts table (no Commons function, no log line)
  delete from auth.users where id = d1;
  if exists (select 1 from jc_accounts where community_id = 'testville79d')
     or exists (select 1 from jc_admin_log where community_id = 'testville79d') then raise exception 'FAIL NAA05b fixture'; end if;
  perform jc_private.no_admin_scan();
  if pg_temp.s79_sent('Testville 79c has no community admin') <> 1 then raise exception 'FAIL NAA05 lapse not reported'; end if;
  if pg_temp.s79_sent('Testville 79d has no community admin') <> 1 then raise exception 'FAIL NAA05b direct delete not reported'; end if;
  k := k + 2;

  -- ---------- row 3: no nagging ----------
  -- NAA06 that run, and one more, sent nothing new about 79a
  perform jc_private.no_admin_scan();
  if pg_temp.s79_sent('Testville 79a has no community admin') <> 1
     or (select ref from jc_no_admin_alerts where community_id = 'testville79a') is distinct from r1 then
    raise exception 'FAIL NAA06 repeated'; end if;
  -- NAA07 eight days later: one more
  update jc_no_admin_alerts set told_at = now() - interval '8 days' where community_id = 'testville79a';
  perform jc_private.no_admin_scan();
  select ref into r2 from jc_no_admin_alerts where community_id = 'testville79a';
  if pg_temp.s79_sent('Testville 79a has no community admin') <> 2 or r2 is not distinct from r1
     or (select told_at from jc_no_admin_alerts where community_id = 'testville79a') <> now() then
    raise exception 'FAIL NAA07 weekly reminder'; end if;
  -- NAA08 the admin comes back (told is cleared), then goes again: reported on the next run
  update jc_admin_grants set last_used_at = now() where user_id = c1 and scope = 'community';
  perform jc_private.no_admin_scan();
  if (select told_at from jc_no_admin_alerts where community_id = 'testville79c') is not null then raise exception 'FAIL NAA08a told kept'; end if;
  update jc_admin_grants set last_used_at = now() - interval '61 days' where user_id = c1 and scope = 'community';
  perform jc_private.no_admin_scan();
  if pg_temp.s79_sent('Testville 79c has no community admin') <> 2 then raise exception 'FAIL NAA08 not reported again'; end if;
  -- NAA06b the provider accepted 79a's second email: the request is ticked off, told stays, no error, nothing new
  insert into net._http_response (id, status_code, content, created) values (r2, 200, '{"id":"x"}', now());
  select count(*) into n from jc_maintenance_log where job = 'no_admin_alert' and error is not null;
  perform jc_private.no_admin_scan();
  if (select ref from jc_no_admin_alerts where community_id = 'testville79a') is not null
     or (select told_at from jc_no_admin_alerts where community_id = 'testville79a') is distinct from now()
     or (select count(*) from jc_maintenance_log where job = 'no_admin_alert' and error is not null) <> n
     or pg_temp.s79_sent('Testville 79a has no community admin') <> 2 then raise exception 'FAIL NAA06b accepted email'; end if;
  k := k + 5;

  -- ---------- row 7: a send that cannot happen is not lost ----------
  -- NAA12 the address is missing: nothing queued, nothing marked as told
  delete from vault.secrets where name = 'jc_feedback_to';
  update jc_no_admin_alerts set told_at = now() - interval '8 days' where community_id = 'testville79a';
  select count(*) into n from net.http_request_queue;
  perform jc_private.no_admin_scan();
  if (select count(*) from net.http_request_queue) <> n
     or (select told_at from jc_no_admin_alerts where community_id = 'testville79a') <> now() - interval '8 days' then
    raise exception 'FAIL NAA12 sent or marked without an address'; end if;
  perform vault.create_secret('owner@s79.test', 'jc_feedback_to');
  -- NAA12b the key is missing: the same
  delete from vault.secrets where name = 'jc_resend_api_key';
  perform jc_private.no_admin_scan();
  if (select count(*) from net.http_request_queue) <> n
     or (select told_at from jc_no_admin_alerts where community_id = 'testville79a') <> now() - interval '8 days' then
    raise exception 'FAIL NAA12b sent or marked without a key'; end if;
  perform vault.create_secret('re_test_key_s79', 'jc_resend_api_key');
  update jc_no_admin_alerts set told_at = now() where community_id = 'testville79a';
  -- NAA13 the provider refused 79b's email: an error row, and 79b is sent again
  insert into net._http_response (id, status_code, content, created) values (rb, 403, 'refused', now());
  perform jc_private.no_admin_scan();
  if not exists (select 1 from jc_maintenance_log where job = 'no_admin_alert' and affected = 0
                  and error like 'email ' || rb || ' failed: 403%') then raise exception 'FAIL NAA13 no error row'; end if;
  if pg_temp.s79_sent('Testville 79b has no community admin') <> 2
     or (select ref from jc_no_admin_alerts where community_id = 'testville79b') is not distinct from rb then
    raise exception 'FAIL NAA13 not sent again'; end if;
  -- NAA13b a timeout (an answer with no status): an error row, sent again
  insert into net._http_response (id, error_msg, timed_out, created) values (rg, 'Timeout was reached', true, now());
  perform jc_private.no_admin_scan();
  if not exists (select 1 from jc_maintenance_log where job = 'no_admin_alert' and error like 'email ' || rg || ' failed:%Timeout%')
     or pg_temp.s79_sent('Testville 79g has no community admin') <> 2 then raise exception 'FAIL NAA13b timeout'; end if;
  -- NAA13c no answer after an hour: left alone. NAA13d no answer after three hours: recorded, sent again
  update jc_no_admin_alerts set told_at = now() - interval '1 hour' where community_id = 'testville79h';
  perform jc_private.no_admin_scan();
  if (select ref from jc_no_admin_alerts where community_id = 'testville79h') is distinct from rh
     or pg_temp.s79_sent('Tom & <Testville> 79h has no community admin') <> 1 then raise exception 'FAIL NAA13c too early'; end if;
  update jc_no_admin_alerts set told_at = now() - interval '3 hours' where community_id = 'testville79h';
  perform jc_private.no_admin_scan();
  if not exists (select 1 from jc_maintenance_log where job = 'no_admin_alert' and error = 'email ' || rh || ' got no answer')
     or pg_temp.s79_sent('Tom & <Testville> 79h has no community admin') <> 2 then raise exception 'FAIL NAA13d no answer'; end if;
  k := k + 7;

  -- ---------- row 8: only the database runs it ----------
  -- NAA14
  if has_function_privilege('anon', 'jc_private.no_admin_scan()', 'execute')
     or has_function_privilege('authenticated', 'jc_private.no_admin_scan()', 'execute')
     or has_function_privilege('anon', 'jc_private.no_admin_alert_send(text, boolean)', 'execute')
     or has_function_privilege('authenticated', 'jc_private.no_admin_alert_send(text, boolean)', 'execute')
     or has_table_privilege('anon', 'public.jc_no_admin_alerts', 'select')
     or has_table_privilege('authenticated', 'public.jc_no_admin_alerts', 'select')
     or has_table_privilege('anon', 'public.jc_no_admin_alerts', 'insert, update, delete, truncate')
     or has_table_privilege('authenticated', 'public.jc_no_admin_alerts', 'insert, update, delete, truncate') then
    raise exception 'FAIL NAA14 grants'; end if;
  if (select count(*) from cron.job where jobname = 'jc-no-admin-alert' and schedule = '10 * * * *'
                                       and command = 'select jc_private.no_admin_scan()') <> 1 then raise exception 'FAIL NAA14b job'; end if;
  k := k + 2;

  -- ---------- row 11b's tool: the marked test send ----------
  -- NAA15 a test send says so, marks nothing as told, and the scan never sends one
  r1 := jc_private.no_admin_alert_send('testville79e', true);
  v := pg_temp.s79_mail(r1);
  if v ->> 'subject' <> '[Test] Testville 79e has no community admin' or position('This is a test.' in v ->> 'text') = 0
     or position('This is a test.' in v ->> 'html') = 0 then raise exception 'FAIL NAA15 test send: %', v - 'html'; end if;
  if (select told_at from jc_no_admin_alerts where community_id = 'testville79e') is not null
     or exists (select 1 from net.http_request_queue q where q.id <> r1
                 and convert_from(q.body, 'utf8')::jsonb ->> 'subject' like '[Test]%') then raise exception 'FAIL NAA15b'; end if;
  k := k + 2;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's79_naa_no_admin_alert: % checks passed', k;
end
$t$;
