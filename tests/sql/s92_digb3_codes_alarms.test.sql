-- s92 — DIG-b3: asking for a code, telling the platform owner, the health check (contract docs/plans/DIG-b3-contract.md rows 1–10, 12, 13, 15–17, 21).
-- Migration: 20261231100000_digb3_codes_alarms.sql. Own communities (testville92*), never a real one. Nothing is sent: web calls are only queued on the copy.
-- now() never moves inside the transaction: stored times are moved instead (s92_old), and a community's time zone (s92_clock).
do $t$
declare
  a constant text := 'testville92'; b constant text := 'testville92b';
  fns constant text[] := array['digest_alarm', 'digest_alarms_untold', 'digest_alarms_given', 'digest_alarms_read', 'digest_key', 'digest_codes_over', 'digest_codes_stopped', 'digest_codes_full',
    'digest_code_morning', 'digest_code_state', 'digest_code_clear', 'digest_wake', 'digest_codes_sweep', 'digest_minute', 'digest_someone_due', 'digest_watch',
    'digest_askers', 'digest_bounced_by', 'digest_codes_resume', 'digest_codes_since', 'digest_code_barred',
    'jc_digest_refused', 'jc_digest_key', 'jc_digest_code_ask', 'jc_digest_code_take', 'jc_digest_code_done'];
  kinds5 constant text[] := array['event_open', 'admin_full'];
  r record; v jsonb; w jsonb; e text; c text; id1 uuid; n int; q bigint; on0 text; before text; utc constant timestamp := now() at time zone 'UTC';
begin
  foreach e in array array[
    $f$create function @run(p_role text, p_user uuid, p_call text) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
         execute format('set local role %I', p_role);
         begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return v; end $b$ $f$,
    $f$create function @srv(c text) returns jsonb language sql as $b$ select @run('service_role', null, c) $b$ $f$,
    $f$create function @t(p_label text, p_got text, p_want text) returns void language plpgsql as $b$ begin
         if p_got is distinct from p_want then raise exception 'FAIL % got: % | want: %', p_label, p_got, p_want; end if;
         perform set_config('s92.k', (coalesce(nullif(current_setting('s92.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-000000092' || lpad(i::text, 3, '0'))::uuid $b$ $f$,
    $f$create function @mail(i int) returns text language sql immutable as $b$ select 'u' || i || chr(64) || 's92.test' $b$ $f$,
    $f$create function @member(i int, p_c text) returns void language plpgsql as $b$ begin
         insert into auth.users (id, email, created_at) values (@u(i), @mail(i), now());
         insert into jc_accounts (user_id, community_id, display_name) values (@u(i), p_c, 'S92name' || i); end $b$ $f$,
    -- the digest turned on, not confirmed; and confirmed 5 days ago
    $f$create function @on(i int) returns void language sql as $b$
         insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at) select @u(i), community_id, 'daily', case when i % 2 = 0 then 'ar' else 'en' end, md5('s92' || i), now() - interval '6 days' from jc_accounts where user_id = @u(i) $b$ $f$,
    $f$create function @confirmed(i int) returns void language sql as $b$ update jc_digest_prefs set confirmed_at = now() - interval '5 days', confirmed_fp = jc_private.digest_fp(@u(i), @mail(i)) where user_id = @u(i) $b$ $f$,
    $f$create function @ask(i int) returns text language sql as $b$ select concat_ws(' ', v ->> 'state', v ->> 'seconds', v ->> 'raised') from @run('authenticated', @u(i), 'jc_digest_code_ask()') v $b$ $f$,
    $f$create function @take() returns jsonb language sql as $b$ select @srv('jc_digest_code_take()') $b$ $f$,
    $f$create function @done(p uuid, p_what text, p_n int default null) returns text language sql as $b$ select @srv(format('jc_digest_code_done(%L, %L, %L)', p, p_what, p_n)) #>> '{}' $b$ $f$,
    -- what the person's screen gets, and what is stored
    $f$create function @state(i int) returns text language sql as $b$ select @run('authenticated', @u(i), 'jc_digest_get()') -> 'code' ->> 'state' $b$ $f$,
    $f$create function @raw(i int) returns text language sql as $b$ select coalesce((select code_ask_state from jc_digest_prefs where user_id = @u(i)), 'none') $b$ $f$,
    -- everything about codes that much older
    $f$create function @old(p interval) returns void language sql as $b$
         update jc_digest_prefs set code_ask_at = code_ask_at - p, code_ask_moved = code_ask_moved - p, code_ask_due = code_ask_due - p, code_at = code_at - p where user_id::text like '00000000-0000-4000-8000-000000092%';
         update jc_digest_asks set asked_at = array(select t - p from unnest(asked_at) t) where true; update jc_digest_watch set woke_at = woke_at - p $b$ $f$,
    -- an account that asked for a code at an address nobody has any more
    $f$create function @dead(i int) returns text language sql as $b$
         insert into jc_digest_asks (who, asked_at, acct) values (encode(sha256(convert_to('gone' || i || chr(64) || 's92.test', 'UTF8')), 'hex'), array[now()], 'acct' || i) on conflict do nothing;
         select 'gone' || i || chr(64) || 's92.test' $b$ $f$,
    $f$create function @clean() returns void language sql as $b$
         delete from jc_digest_alarms where true; delete from jc_digest_mail_events where true; delete from jc_digest_asks where true; delete from jc_digest_prefs where true; delete from jc_digest_mornings where true;
         delete from jc_digest_run_readers where true; delete from jc_digest_runs where true; delete from jc_push_queue where kind = 'digest_alarm'; update jc_digest_watch set day = null, ours = 0, theirs = 0, ran_at = now(), woke_at = null, codes_from = null $b$ $f$,
    $f$create function @alarms() returns text language sql as $b$
         select coalesce(string_agg(what || case when holds then '*' else '' end || case when why is null then '' else ':' || why end || case when told_at is null then '?' else '' end, ' ' order by id), '') from jc_digest_alarms $b$ $f$,
    $f$create function @web() returns bigint language sql as $b$ select count(*) from net.http_request_queue where url like '%/jc-email-send' $b$ $f$,
    $f$create function @say(p_id text, p_mail text, p_what text, p_ago interval) returns text language sql as $b$
         select concat_ws(' ', v ->> 'changed', v ->> 'counted', v ->> 'raised') from @srv(format('jc_digest_mail(%L, %L, %L, %L)', p_id, p_mail, p_what, now() - p_ago)) v $b$ $f$,
    -- one value, read when it is this call's turn: a plain subquery is read before the calls beside it have done anything
    $f$create function @one(q text) returns text language plpgsql as $b$ declare v text; begin execute 'select (' || q || ')::text' into v; return v; end $b$ $f$,
    -- the local time in one community, on today's UTC date; its runs and notes move along
    $f$create function @clock(p_c text, t time) returns void language plpgsql as $b$ declare o interval := date_trunc('second', now() at time zone 'UTC')::time - t; z text; old text := (select tz from jc_communities where id = p_c); begin
         z := case when p_c = 'testville92' then '<s92>' else '<s92b>' end || case when o < interval '0' then '-' else '+' end || to_char(case when o < interval '0' then -o else o end, 'HH24:MI:SS');
         update jc_communities set tz = z where id = p_c; update jc_digest_runs set tz = z where tz = old; update jc_digest_mornings set tz = z where tz = old; end $b$ $f$,
    $f$create function @watch() returns void language sql as $b$ select jc_private.digest_watch() $b$ $f$,
    -- the owner's rows of the new kind: who, and how each ended
    $f$create function @rows() returns text language sql as $b$ select coalesce(string_agg(right(user_id::text, 3)::int || case when sent_at is null then '' else ':' || coalesce(error, 'sent') end, ' ' order by id), '') from jc_push_queue where kind = 'digest_alarm' $b$ $f$,
    $f$create function @claim() returns jsonb language sql as $b$ select coalesce(jsonb_agg(i), '[]') from jsonb_array_elements(@srv('jc_push_claim(100)')) p cross join jsonb_array_elements(p -> 'items') i where i ->> 'kind' = 'digest_alarm' $b$ $f$,
    $f$create function @says(v jsonb) returns text language sql as $b$ select string_agg(concat_ws(':', x ->> 'what', x ->> 'why', x ->> 'n', case when (x ->> 'holds')::boolean then 'held' end), ' ' order by (x ->> 'id')::bigint) from jsonb_array_elements(v -> 0 -> 'alarms') x $b$ $f$,
    $f$create function @result(v jsonb, p_outcome text) returns void language sql as $b$
         select @srv(format('jc_push_done(%L)', jsonb_build_object('rows', (select jsonb_agg(jsonb_build_object('id', i -> 'id', 'outcome', p_outcome)) from jsonb_array_elements(v) i), 'devices', '[]'::jsonb, 'error', null))) $b$ $f$,
    $f$create function @later(p interval) returns void language sql as $b$ update jc_push_queue set created_at = created_at - p, sent_at = sent_at - p where kind = 'digest_alarm' $b$ $f$,
    -- where a code stands as a number of its own: the digest's tables, web calls, job logs, notifications
    $f$create function @find(p_code text) returns text language plpgsql as $b$ declare t text; n int; v text := ''; begin
         foreach t in array (select array_agg('public.' || relname order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'jc\_digest\_%')
                            || array['net.http_request_queue', 'net._http_response', 'public.jc_maintenance_log', 'cron.job', 'cron.job_run_details', 'public.jc_cron_nonces', 'public.jc_push_queue', 'public.jc_admin_log'] loop
           execute format('select count(*) from (select x::text || %s as s from %s x) y where s ~ %L', case t when 'net.http_request_queue' then 'coalesce(convert_from(x.body, ''UTF8''), '''')' else '''''' end, t, '(^|[^0-9a-zA-Z./$])' || p_code || '($|[^0-9a-zA-Z./])') into n;
           if n > 0 then v := concat_ws(' ', nullif(v, ''), t); end if;
         end loop; return v; end $b$ $f$
  ] loop
    execute replace(e, '@', 'pg_temp.s92_');
  end loop;
  select string_agg(id, ' ' order by id) into on0 from jc_communities where digest_on;

  -- ================= row 17: who may call what; row 19: the jobs =================
  perform pg_temp.s92_t('J01 the functions', (select count(*)::text from pg_proc where proname = any (fns) and pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace)), '26');
  for r in select p.oid, p.oid::regprocedure::text as fn, p.proname, x.ro from pg_proc p cross join unnest(array['anon', 'authenticated', 'service_role']) x(ro) where p.proname = any (fns) loop
    perform pg_temp.s92_t('J02 ' || r.ro || ' and ' || r.fn, has_function_privilege(r.ro, r.oid, 'execute')::text,
      case r.ro when 'anon' then 'false' when 'authenticated' then (r.proname = 'jc_digest_code_ask')::text else (r.proname like 'jc\_%' and r.proname <> 'jc_digest_code_ask')::text end);
  end loop;
  perform pg_temp.s92_t('J03 run by their owner, with a fixed search path', (select count(*)::text from pg_proc where proname = any (fns) and prosecdef and exists (select 1 from unnest(proconfig) x where x like 'search\_path=%')), '26');
  perform pg_temp.s92_t('J04 the new tables are closed', (select string_agg(c1.relname || c1.relrowsecurity || (select bool_or(has_table_privilege(x, c1.oid, 'select,insert,update,delete')) from unnest(array['anon', 'authenticated', 'service_role']) x), ' ' order by c1.relname)
    from pg_class c1 where c1.oid in ('public.jc_digest_watch'::regclass, 'public.jc_digest_mornings'::regclass)), 'jc_digest_morningstruefalse jc_digest_watchtruefalse');
  perform pg_temp.s92_t('J05 two jobs', (select string_agg(jobname || ' ' || schedule || ' ' || command || ' ' || active, ', ' order by jobname) from cron.job where jobname ~ 'digest|email' or command ~ 'digest'),
    'jc-digest-watch */10 * * * * select jc_private.digest_watch() true, jc-email-send * * * * * select jc_private.digest_minute() true');
  perform pg_temp.s92_t('J06 no web call in the watch', (select count(*)::text from pg_proc where proname in ('digest_watch', 'digest_someone_due') and prosrc ~ 'net\.|digest_wake|digest_minute'), '0');
  perform pg_temp.s92_t('J07 the kind', (select concat_ws(' ', module, scope, sort, has_ref) from jc_push_kinds where kind = 'digest_alarm'), '1 f');

  -- ================= people =================
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'Asia/Dubai', '{"events":{"enabled":true},"pets":{"enabled":true},"community":{"enabled":true}}' from unnest(array[a, b]) x;
  insert into jc_villages (community_id, key, name_en) values (a, 'north', 'North');
  for i in 1..40 loop perform pg_temp.s92_member(i, case when i in (31, 39) then b else a end); end loop;
  perform pg_temp.s92_clean();
  perform jc_private.digest_hold('by_hand');                                   -- as on live: codes go all the same
  delete from vault.secrets where name = 'jc_resend_digest_key';               -- rolled back with the run
  perform pg_temp.s92_t('J10 the digest is off here: nobody can ask', pg_temp.s92_ask(1), 'DIGEST_OFF');
  update jc_communities set digest_on = true where id in (a, b);
  perform pg_temp.s92_t('J11 nothing chosen', pg_temp.s92_ask(1), 'DIGEST_OFF');
  perform pg_temp.s92_t('J12 a visitor', pg_temp.s92_run('anon', null, 'jc_digest_code_ask()') ->> 'raised', 'permission denied for function jc_digest_code_ask');
  perform pg_temp.s92_t('J13 the key: not set', pg_temp.s92_srv('jc_digest_key()')::text, null);
  for i in 1..6 loop perform pg_temp.s92_on(i); end loop;
  perform pg_temp.s92_t('J14 nothing about a code on the screen before asking', (pg_temp.s92_run('authenticated', pg_temp.s92_u(1), 'jc_digest_get()') ? 'code')::text, 'false');

  -- ================= row 5: waking the sender =================
  -- DIG-b4: the daily check would be due here too, and add a call. Its own checks: s93
  if exists (select 1 from pg_attribute where attrelid = 'public.jc_digest_watch'::regclass and attname = 'checked_at' and not attisdropped) then execute 'update jc_digest_watch set checked_at = now()'; end if;
  perform pg_temp.s92_t('J20 without a key, asking', pg_temp.s92_ask(1), 'sending');
  perform jc_private.digest_minute();
  perform pg_temp.s92_t('J21 makes no call', pg_temp.s92_web()::text, '0');
  perform vault.create_secret('S92-placeholder', 'jc_resend_digest_key');
  perform pg_temp.s92_t('J22 the server reads the key', pg_temp.s92_srv('jc_digest_key()') #>> '{}', 'S92-placeholder');
  perform jc_private.digest_minute();
  perform pg_temp.s92_t('J23 a wish that was missed: the job calls', pg_temp.s92_web()::text, '1');
  update jc_digest_watch set woke_at = now() - interval '4 seconds'; perform jc_private.digest_minute(); perform pg_temp.s92_t('J27 called 4 seconds ago: not again', pg_temp.s92_web()::text, '1');
  update jc_digest_watch set woke_at = now() - interval '5 seconds';
  perform pg_temp.s92_t('J24 asking calls at once', pg_temp.s92_ask(2) || ' ' || pg_temp.s92_web(), 'sending 2');
  perform pg_temp.s92_t('J25 the call carries the single-use number and nothing else', (select string_agg(distinct (select string_agg(k, ' ' order by k) from jsonb_object_keys(h.headers) k) || ' ' || convert_from(h.body, 'UTF8') || ' ' || (h.headers ->> 'x-jc-cron' ~ '^[0-9a-f]{48}$'), ',')
    from net.http_request_queue h where url like '%/jc-email-send'), 'Content-Type x-jc-cron {} true');
  -- Save, ask and Off in a loop, and asking again while a wish waits
  for i in 1..5 loop delete from jc_digest_prefs where user_id = pg_temp.s92_u(6); perform pg_temp.s92_on(6); perform pg_temp.s92_ask(6); end loop; perform pg_temp.s92_t('J28 the same moment, five wishes: no call more', pg_temp.s92_raw(6) || ' ' || pg_temp.s92_web(), 'waiting 2');
  perform pg_temp.s92_old('61 seconds'); perform pg_temp.s92_t('J29 asked again while it waits: no call', pg_temp.s92_ask(6) || ' ' || pg_temp.s92_web(), 'sending 2'); delete from jc_digest_prefs where user_id = pg_temp.s92_u(6); perform pg_temp.s92_on(6);
  c := (select headers ->> 'x-jc-cron' from net.http_request_queue where url like '%/jc-email-send' order by id desc limit 1);
  perform pg_temp.s92_t('J26 it works once, and for this job only', (pg_temp.s92_srv(format('jc_cron_nonce_use(%L, %L)', c, 'push_send')) #>> '{}') || ' ' || (pg_temp.s92_srv(format('jc_cron_nonce_use(%L, %L)', c, 'email_send')) #>> '{}') || ' ' || (pg_temp.s92_srv(format('jc_cron_nonce_use(%L, %L)', c, 'email_send')) #>> '{}'), 'false true false');

  -- ================= row 1: each code to its own address =================
  v := pg_temp.s92_take(); w := pg_temp.s92_take();
  perform pg_temp.s92_t('J30 one call gives id, address, code and language', (select string_agg(k, ' ' order by k) from jsonb_object_keys(v) k), 'address code id lang');
  perform pg_temp.s92_t('J31 two people, each their own', (select string_agg(x ->> 'address' || ' ' || (x ->> 'lang'), ', ' order by x ->> 'address') from unnest(array[v, w]) x), pg_temp.s92_mail(1) || ' en, ' || pg_temp.s92_mail(2) || ' ar');
  perform pg_temp.s92_t('J32 nobody else waits', pg_temp.s92_take()::text, null);
  for r in select x, case when x ->> 'address' = pg_temp.s92_mail(1) then 1 else 2 end as i from unnest(array[v, w]) x loop
    perform pg_temp.s92_t('J33 the code isn''t readable anywhere', pg_temp.s92_find(r.x ->> 'code'), '');                                          -- row 4
    perform pg_temp.s92_t('J34 reported', pg_temp.s92_state(r.i) || ' ' || pg_temp.s92_done((r.x ->> 'id')::uuid, 'sent', 5) || ' ' || pg_temp.s92_state(r.i), 'sending true sent');
  end loop;
  insert into jc_maintenance_log (job, affected, error) values ('push_send', 0, 'code ' || (v ->> 'code'));
  perform pg_temp.s92_t('J35 the search does find one', pg_temp.s92_find(v ->> 'code'), 'public.jc_maintenance_log');
  delete from jc_maintenance_log where error = 'code ' || (v ->> 'code');
  perform pg_temp.s92_t('J36 the other one''s code doesn''t work', pg_temp.s92_run('authenticated', pg_temp.s92_u(case when v ->> 'address' = pg_temp.s92_mail(1) then 1 else 2 end), format('jc_digest_confirm(%L)', w ->> 'code')) ->> 'error', case when v ->> 'code' = w ->> 'code' then null else 'BAD_CODE' end);
  perform pg_temp.s92_t('J37 their own does', pg_temp.s92_run('authenticated', pg_temp.s92_u(case when v ->> 'address' = pg_temp.s92_mail(1) then 1 else 2 end), format('jc_digest_confirm(%L)', v ->> 'code')) ->> 'state', 'on');
  perform pg_temp.s92_t('J38 confirmed: the wish is gone at once', pg_temp.s92_raw(case when v ->> 'address' = pg_temp.s92_mail(1) then 1 else 2 end), 'none');       -- row 21
  -- the address changes between asking and sending
  perform pg_temp.s92_t('J39 asks', pg_temp.s92_ask(3), 'sending');
  update auth.users set email = 'new' || chr(64) || 's92.test' where id = pg_temp.s92_u(3);
  v := pg_temp.s92_take();
  perform pg_temp.s92_t('J40 the code goes to the new address', v ->> 'address', 'new' || chr(64) || 's92.test');
  perform pg_temp.s92_t('J41 and only there', pg_temp.s92_take()::text, null);
  perform pg_temp.s92_done((v ->> 'id')::uuid, 'sent'); update auth.users set email = pg_temp.s92_mail(3) where id = pg_temp.s92_u(3);

  -- ================= row 2: one a minute, three a day =================
  delete from jc_digest_asks where true;
  perform pg_temp.s92_t('J50 two taps at once', pg_temp.s92_ask(4) || ', ' || pg_temp.s92_ask(4), 'sending, wait 60');
  v := pg_temp.s92_take();
  perform pg_temp.s92_t('J51 one code', (v is not null)::text || ' ' || (pg_temp.s92_take() is null), 'true true');
  perform pg_temp.s92_done((v ->> 'id')::uuid, 'sent');
  perform pg_temp.s92_t('J52 the settings are locked before the look', (select (position('for update' in prosrc) between 1 and position('digest_code_state' in prosrc))::text from pg_proc where proname = 'jc_digest_code_ask'), 'true');
  perform pg_temp.s92_t('J62 a wish is locked while it is handed out, and one that is locked is passed over', (select (prosrc ~ 'from jc_digest_prefs[^;]*for update skip locked;')::text from pg_proc where proname = 'jc_digest_code_take'), 'true');
  perform pg_temp.s92_t('J53 counted once', (select max(cardinality(asked_at))::text from jc_digest_asks), '1');
  perform pg_temp.s92_old('59 seconds'); perform pg_temp.s92_t('J54 after 59 seconds', pg_temp.s92_ask(4), 'wait 1');
  delete from jc_digest_prefs where user_id = pg_temp.s92_u(4); perform pg_temp.s92_on(4);      -- Off and On
  perform pg_temp.s92_t('J55 also after Off and On', pg_temp.s92_ask(4) || ' ' || pg_temp.s92_raw(4), 'wait 1 none');
  perform pg_temp.s92_old('1 second'); perform pg_temp.s92_t('J56 after 60', pg_temp.s92_ask(4), 'sending');
  v := pg_temp.s92_take(); perform pg_temp.s92_done((v ->> 'id')::uuid, 'sent'); perform pg_temp.s92_old('1 minute');
  perform pg_temp.s92_t('J57 the third', pg_temp.s92_ask(4), 'sending'); v := pg_temp.s92_take(); perform pg_temp.s92_done((v ->> 'id')::uuid, 'sent'); perform pg_temp.s92_old('1 minute');
  perform pg_temp.s92_t('J58 the fourth is told at once', pg_temp.s92_ask(4) || ' ' || pg_temp.s92_raw(4), 'limit sent');
  perform pg_temp.s92_t('J59 and gets nothing', pg_temp.s92_take()::text, null);
  -- deleted and signed up again with the same address
  update auth.users set email = 'gone' || chr(64) || 's92.test' where id = pg_temp.s92_u(4); update auth.users set email = pg_temp.s92_mail(4) where id = pg_temp.s92_u(5);
  perform pg_temp.s92_t('J60 the limit stays with the address', pg_temp.s92_ask(5), 'limit');
  perform pg_temp.s92_old('24 hours'); perform pg_temp.s92_t('J61 a day later', pg_temp.s92_ask(5), 'sending');

  -- name+1@ and name+2@ are one address; the email goes where it was typed
  perform pg_temp.s92_clean(); for i in 21..29 loop perform pg_temp.s92_on(i); update auth.users set email = 'Tag' || case when i = 21 then '' else '+' || i end || chr(64) || 's92.test' where id = pg_temp.s92_u(i); end loop;
  e := ''; for i in 21..24 loop e := e || pg_temp.s92_ask(i) || ' ' || coalesce(pg_temp.s92_take() ->> 'address', 'nothing') || ', '; perform pg_temp.s92_old('61 seconds'); end loop;
  perform pg_temp.s92_t('J63 three codes for one address with or without a +tag', e, replace('sending Tag@s92.test, sending Tag+22@s92.test, sending Tag+23@s92.test, limit nothing, ', '@', chr(64)));
  -- only what stands between + and the at sign goes
  perform pg_temp.s92_t('J64 ' || q1, (select count(distinct who)::text from unnest(array[q1, q2]) adr cross join jc_private.digest_askers(null, replace(adr, '@', chr(64)))), q3)
    from (values ('a+1@s92.test', 'A@s92.test', '1'), ('a+1+2@s92.test', 'a@s92.test', '1'), ('+a@s92.test', '+b@s92.test', '2'), ('a@s92.test', 'a@s93.test', '2'), ('a.b@s92.test', 'ab@s92.test', '2'), ('a@x+y.test', 'a@x.test', '2'), ('A.b.c+x@Gmail.com', 'abc@googlemail.com', '1'), ('a.b@gmail.com', 'ac@gmail.com', '2'), ('a.b@gmail.com.test', 'ab@gmail.com.test', '2'), ('a.b@notgmail.com', 'ab@notgmail.com', '2')) z(q1, q2, q3);
  -- one home: 5 in 24 hours, whoever asks; the others' minute is their own
  perform pg_temp.s92_clean(); insert into jc_homes (community_id, village_key, home_type, number_raw) values (a, 'north', 'villa', 'S92-1'), (a, 'north', 'villa', 'S92-2');
  for i in 21..29 loop perform pg_temp.s92_on(i); update auth.users set email = pg_temp.s92_mail(i) where id = pg_temp.s92_u(i); end loop;
  insert into jc_home_members (user_id, community_id, home_id, via) select pg_temp.s92_u(x), a, (select id from jc_homes where community_id = a and number_raw = case when x = 27 then 'S92-2' else 'S92-1' end), 'claim' from generate_series(21, 27) x;
  e := ''; for i in 21..25 loop e := e || pg_temp.s92_ask(i) || ' '; if pg_temp.s92_take() is null then e := e || 'nothing '; end if; end loop;
  perform pg_temp.s92_t('J65 five people of one home, one after the other', e, 'sending sending sending sending sending ');
  perform pg_temp.s92_t('J66 the sixth; the next home; somebody without a home', pg_temp.s92_ask(26) || ' ' || pg_temp.s92_ask(27) || ' ' || pg_temp.s92_ask(28), 'limit sending sending');
  perform pg_temp.s92_t('J67 the home stands there only as a fingerprint with times', (select count(*) || ' ' || max(cardinality(asked_at)) || ' ' || count(*) filter (where who !~ '^[0-9a-f]{64}$' or acct !~ '^[0-9a-f]{64}$') from jc_digest_asks), '11 5 0');
  perform pg_temp.s92_old('23 hours 59 minutes'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J68 kept until the day is over', pg_temp.s92_ask(26) || ' ' || (select count(*) from jc_digest_asks), 'limit 11');
  perform pg_temp.s92_old('1 minute'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J69 then gone, and the home may ask again', (select count(*) from jc_digest_asks) || ' ' || pg_temp.s92_ask(26), '0 sending');
  -- without a home: 10 in 24 hours for all of them together; a home's own 5 are apart
  perform pg_temp.s92_clean(); perform pg_temp.s92_on(21), pg_temp.s92_on(28), pg_temp.s92_on(29); for i in 1..9 loop perform jc_private.digest_code_new(pg_temp.s92_u(28)); delete from jc_digest_asks z where who in (select who from jc_private.digest_askers(pg_temp.s92_u(28), pg_temp.s92_mail(28)) where most = 3); end loop;
  perform pg_temp.s92_t('J86 the tenth, the eleventh, somebody with a home', pg_temp.s92_ask(28) || ' ' || (pg_temp.s92_take() is not null) || ' ' || pg_temp.s92_ask(29) || ' ' || pg_temp.s92_ask(21), 'sending true limit sending');
  perform pg_temp.s92_t('J87 the alarm for a lost code comes before the day''s row, as in the job; the row before the alarm for a full day', (select (position('code_lost' in prosrc) between 1 and position('update jc_digest_watch' in prosrc) and position('update jc_digest_watch' in prosrc) < position('''codes_full''' in prosrc))::text from pg_proc where proname = 'jc_digest_code_done'), 'true');
  -- two of one home ask when one code is left: the second ends as failed, without an alarm
  perform pg_temp.s92_clean(); for i in 21..26 loop perform pg_temp.s92_on(i); perform pg_temp.s92_ask(i); end loop; for i in 1..6 loop v := pg_temp.s92_take(); end loop;
  perform pg_temp.s92_t('J83 six ask at once: five codes', coalesce(v::text, 'nothing') || ' ' || (select string_agg(code_ask_state || many, ' ' order by code_ask_state) from (select code_ask_state, count(*) as many from jc_digest_prefs group by 1) z) || pg_temp.s92_alarms(), 'nothing failed1 taken5');

  -- ================= row 3: handed out once; rows 3 and 5: 3 and 10 minutes =================
  perform pg_temp.s92_clean(); for i in 1..8 loop perform pg_temp.s92_on(i); end loop; update auth.users set email = pg_temp.s92_mail(5) where id = pg_temp.s92_u(5);
  update auth.users set email = pg_temp.s92_mail(4) where id = pg_temp.s92_u(4);
  perform pg_temp.s92_ask(1); v := pg_temp.s92_take(); id1 := (v ->> 'id')::uuid;
  perform pg_temp.s92_t('J70 taken, no answer: not again', pg_temp.s92_take()::text, null);
  perform pg_temp.s92_old('2 minutes 59 seconds'); perform jc_private.digest_minute();
  perform pg_temp.s92_t('J71 just under 3 minutes', pg_temp.s92_state(1) || ' ' || pg_temp.s92_ask(1) || ' ' || coalesce(pg_temp.s92_take()::text, 'nothing') || pg_temp.s92_alarms(), 'sending sending nothing');
  perform pg_temp.s92_old('1 second');
  perform pg_temp.s92_t('J72 at 3 minutes, before the job has looked', pg_temp.s92_raw(1) || ' ' || pg_temp.s92_state(1), 'taken failed');
  perform jc_private.digest_minute();
  perform pg_temp.s92_t('J73 and after', pg_temp.s92_raw(1) || ' ' || coalesce(pg_temp.s92_take()::text, 'nothing') || ' ' || pg_temp.s92_alarms(), 'failed nothing code_lost?');
  perform pg_temp.s92_t('J74 an answer that comes late counts', pg_temp.s92_done(id1, 'sent') || ' ' || pg_temp.s92_state(1), 'true sent');
  perform pg_temp.s92_t('J75 they can ask anew, with another repeat key', pg_temp.s92_ask(1) || ' ' || (pg_temp.s92_take() ->> 'id' <> id1::text), 'sending true');
  perform pg_temp.s92_t('J76 an answer to the old one changes nothing', pg_temp.s92_done(id1, 'failed') || ' ' || pg_temp.s92_raw(1), 'false taken');
  delete from jc_digest_alarms where true;
  perform pg_temp.s92_ask(2); perform pg_temp.s92_old('9 minutes 59 seconds'); perform jc_private.digest_codes_sweep(); delete from jc_digest_alarms where true;       -- the first person's, over 3 minutes
  perform pg_temp.s92_t('J77 nobody dealt with it for just under 10 minutes', pg_temp.s92_raw(2) || pg_temp.s92_alarms(), 'waiting');
  n := pg_temp.s92_web(); update jc_digest_watch set woke_at = null; perform jc_private.digest_minute(); perform pg_temp.s92_t('J78 the job still calls', (pg_temp.s92_web() - n)::text, '1');
  perform pg_temp.s92_old('1 second'); n := pg_temp.s92_web();
  perform pg_temp.s92_t('J79 10 minutes: never sent', pg_temp.s92_state(2) || ' ' || coalesce(pg_temp.s92_take()::text, 'nothing'), 'failed nothing');
  perform jc_private.digest_minute(); perform pg_temp.s92_t('J80 failed, one alarm, no call', pg_temp.s92_raw(2) || ' ' || pg_temp.s92_alarms() || ' ' || (pg_temp.s92_web() - n), 'failed code_lost? 0');
  perform pg_temp.s92_ask(3); perform pg_temp.s92_old('11 minutes'); perform jc_private.digest_minute(); perform pg_temp.s92_t('J81 a second the same day: no second alarm', pg_temp.s92_raw(3) || ' ' || pg_temp.s92_alarms(), 'failed code_lost?');
  update jc_digest_alarms set at = at - interval '24 hours 1 second' where true;
  perform pg_temp.s92_ask(4); perform pg_temp.s92_old('11 minutes'); perform jc_private.digest_minute(); perform pg_temp.s92_t('J82 a day later: another', pg_temp.s92_alarms(), 'code_lost? code_lost?');

  -- ================= row 6: 70 a day =================
  perform pg_temp.s92_clean(); perform pg_temp.s92_clock(a, '10:00'); for i in 1..12 loop perform pg_temp.s92_on(i); end loop;
  update jc_digest_watch set day = utc::date, ours = 69, theirs = 3;
  perform pg_temp.s92_ask(1); perform pg_temp.s92_old('30 seconds'); perform pg_temp.s92_ask(2);
  perform pg_temp.s92_t('J90 the 70th goes', (pg_temp.s92_take() ->> 'address'), pg_temp.s92_mail(1));
  perform pg_temp.s92_t('J91 the 71st, asked before the day was full, doesn''t', coalesce(pg_temp.s92_take()::text, 'nothing') || ' ' || pg_temp.s92_state(2) || ' ' || pg_temp.s92_alarms(), 'nothing morning codes_full?');
  perform pg_temp.s92_t('J92 the next is told so at once', pg_temp.s92_ask(3) || ' ' || pg_temp.s92_raw(3), 'morning morning');
  perform pg_temp.s92_t('J93 again: the same answer', pg_temp.s92_ask(3) || ' ' || pg_temp.s92_alarms(), 'morning codes_full?');
  perform pg_temp.s92_t('J94 with the date', (select (code_ask_due at time zone (select tz from jc_communities where id = a))::date::text from jc_digest_prefs where user_id = pg_temp.s92_u(3)), pg_temp.s92_run('authenticated', pg_temp.s92_u(3), 'jc_digest_get()') -> 'code' ->> 'date');
  update jc_digest_watch set ours = 5, theirs = 0; perform pg_temp.s92_ask(4); v := pg_temp.s92_take();
  perform pg_temp.s92_t('J95 Resend''s count is higher', pg_temp.s92_done((v ->> 'id')::uuid, 'sent', 70) || ' ' || pg_temp.s92_ask(5), 'true morning');
  update jc_digest_watch set theirs = 69; perform pg_temp.s92_t('J96 at 69 it goes', pg_temp.s92_ask(6) || ' ' || (pg_temp.s92_take() ->> 'address'), 'sending ' || pg_temp.s92_mail(6));
  update jc_digest_watch set day = utc::date - 1, ours = 99, theirs = 99; perform pg_temp.s92_t('J97 a new UTC day', pg_temp.s92_ask(7) || ' ' || (pg_temp.s92_take() ->> 'address') || ' ' || pg_temp.s92_one('select ours || '' '' || theirs || '' '' || (day = (now() at time zone ''UTC'')::date) from jc_digest_watch'), 'sending ' || pg_temp.s92_mail(7) || ' 1 0 true');
  update jc_digest_watch set day = utc::date - 1; perform pg_temp.s92_done((select code_ask_id from jc_digest_prefs where user_id = pg_temp.s92_u(7)), 'sent', 98); perform pg_temp.s92_t('J98 yesterday''s count isn''t today''s', (select theirs::text from jc_digest_watch), '0');
  -- handed out before midnight, answered after it: the new day has a count of its own by then
  delete from jc_digest_alarms where true; update jc_digest_watch set day = utc::date, ours = 2, theirs = 1; update jc_digest_prefs set code_at = (utc::date::timestamp - interval '1 second') at time zone 'UTC', code_ask_moved = now() - interval '1 minute', code_ask_state = 'taken' where user_id = pg_temp.s92_u(7); id1 := (select code_ask_id from jc_digest_prefs where user_id = pg_temp.s92_u(7));
  perform pg_temp.s92_t('J84 sent just before midnight, 99 that day', pg_temp.s92_done(id1, 'sent', 99) || ' ' || pg_temp.s92_one('select ours || '' '' || theirs from jc_digest_watch') || ' ' || jc_private.digest_codes_full(), 'true 2 1 false');
  update jc_digest_prefs set code_ask_state = 'taken' where user_id = pg_temp.s92_u(7);
  perform pg_temp.s92_t('J85 that day was full: this one isn''t', pg_temp.s92_done(id1, 'full', 100) || ' ' || pg_temp.s92_one('select ours || '' '' || theirs from jc_digest_watch') || ' ' || jc_private.digest_codes_full() || ' ' || pg_temp.s92_raw(7) || ' ' || pg_temp.s92_one('select code_ask_due < now() + interval ''31 hours'' from jc_digest_prefs where user_id = pg_temp.s92_u(7)') || ' ' || pg_temp.s92_alarms(), 'true 2 1 false morning true codes_full?');
  delete from jc_digest_prefs where user_id = pg_temp.s92_u(7); id1 := gen_random_uuid();
  -- Resend says the day is full
  update jc_digest_watch set day = utc::date, ours = 5, theirs = 5; perform pg_temp.s92_ask(8); v := pg_temp.s92_take(); delete from jc_digest_alarms where true;
  perform pg_temp.s92_t('J99 full at Resend', pg_temp.s92_done((v ->> 'id')::uuid, 'full', null) || ' ' || pg_temp.s92_state(8) || ' ' || pg_temp.s92_alarms() || ' ' || pg_temp.s92_ask(9), 'true morning codes_full? morning');
  perform pg_temp.s92_t('J100 another repeat key, the code ended, not counted as one of the 3', (select (code_ask_id::text <> v ->> 'id') || ' ' || (code_hash is null) from jc_digest_prefs where user_id = pg_temp.s92_u(8))
    || ' ' || (select count(*) from jc_digest_asks where who = encode(sha256(convert_to(pg_temp.s92_mail(8), 'UTF8')), 'hex')), 'true true 0');
  -- the morning
  for r in select * from (values ('Asia/Dubai', '2026-12-30 10:00+00', '2026-12-31 07:00'), ('Asia/Dubai', '2026-12-30 23:59+00', '2026-12-31 07:00'), ('Asia/Dubai', '2026-12-31 00:00+00', '2027-01-01 07:00'),
      ('Pacific/Kiritimati', '2026-12-30 10:00+00', '2027-01-01 07:00'), ('Pacific/Pago_Pago', '2026-12-30 10:00+00', '2026-12-31 07:00'), ('UTC', '2026-12-30 03:00+00', '2026-12-31 07:00')) x(z, at, want) loop
    update jc_communities set tz = r.z where id = b;
    perform pg_temp.s92_t('J101 07:00 after the UTC day, ' || r.z || ' ' || r.at, to_char(jc_private.digest_code_morning(b, r.at::timestamptz) at time zone r.z, 'YYYY-MM-DD HH24:MI'), r.want);
  end loop;
  perform pg_temp.s92_t('J102 waiting for the morning isn''t missed', (select count(*)::text from jc_digest_prefs where code_ask_state = 'morning'), '5');      -- 2, 3, 5, 8, 9
  update jc_digest_prefs set code_ask_due = now() + interval '1 second', code_ask_at = now() - interval '15 hours' - user_id_n * interval '1 minute' from (select user_id as uid, right(user_id::text, 3)::int as user_id_n from jc_digest_prefs) z where user_id = uid and code_ask_state = 'morning';
  update jc_digest_watch set day = utc::date - 1, woke_at = null; n := pg_temp.s92_web(); perform jc_private.digest_minute();
  perform pg_temp.s92_t('J103 06:59', coalesce(pg_temp.s92_take()::text, 'nothing') || ' ' || (pg_temp.s92_web() - n) || ' ' || pg_temp.s92_raw(3), 'nothing 0 morning');
  update jc_digest_prefs set code_ask_due = now() where code_ask_state = 'morning'; perform jc_private.digest_minute();
  perform pg_temp.s92_t('J104 07:00: they go by themselves', (pg_temp.s92_web() - n) || ' ' || pg_temp.s92_state(3), '1 sending');
  e := ''; for i in 1..6 loop v := pg_temp.s92_take(); exit when v is null; e := e || (v ->> 'address') || ' '; end loop;
  perform pg_temp.s92_t('J105 oldest first', e, (select string_agg(pg_temp.s92_mail(x), ' ' order by o) || ' ' from unnest(array[9, 8, 5, 3, 2]) with ordinality t(x, o)));
  perform pg_temp.s92_t('J106 valid 24 hours from now, not from the asking', (select (code_at = now())::text from jc_digest_prefs where user_id = pg_temp.s92_u(9)), 'true');
  -- the month is full, or a code failed at Resend: failed, and an alarm
  delete from jc_digest_alarms where true; perform pg_temp.s92_ask(10); v := pg_temp.s92_take();
  perform pg_temp.s92_t('J107 failed', pg_temp.s92_done((v ->> 'id')::uuid, 'failed', 80) || ' ' || pg_temp.s92_state(10) || ' ' || pg_temp.s92_alarms() || ' ' || pg_temp.s92_one('select theirs from jc_digest_watch'), 'true failed code_lost? 80');
  perform pg_temp.s92_t('J108 nonsense', string_agg(pg_temp.s92_srv(x) ->> 'raised', ' '), 'BAD_RESULTS BAD_RESULTS BAD_RESULTS BAD_RESULTS')
    from unnest(array['jc_digest_code_done(null, ''sent'', 1)', format('jc_digest_code_done(%L, ''lost'', 1)', id1), format('jc_digest_code_done(%L, null, 1)', id1), format('jc_digest_code_done(%L, ''sent'', -1)', id1)]) x;

  -- ================= row 7: blocked at Resend =================
  perform pg_temp.s92_clean(); perform jc_private.digest_hold('by_hand'); for i in 1..2 loop perform pg_temp.s92_on(i); end loop;
  perform pg_temp.s92_ask(1); v := pg_temp.s92_take();
  perform pg_temp.s92_t('J110 blocked, reported twice', pg_temp.s92_done((v ->> 'id')::uuid, 'blocked') || ' ' || pg_temp.s92_done((v ->> 'id')::uuid, 'blocked') || ' ' || pg_temp.s92_state(1), 'true false blocked');
  perform pg_temp.s92_t('J111 the code is ended', pg_temp.s92_run('authenticated', pg_temp.s92_u(1), format('jc_digest_confirm(%L)', v ->> 'code')) ->> 'error', 'CODE_OVER');
  perform pg_temp.s92_t('J112 nobody is held or told, and the email isn''t counted', pg_temp.s92_alarms() || ' ' || pg_temp.s92_one('select ours from jc_digest_watch'), 'by_hand* 0');

  -- ================= row 8: dead addresses =================
  perform pg_temp.s92_clean(); perform pg_temp.s92_on(1), pg_temp.s92_on(2), pg_temp.s92_on(3); perform pg_temp.s92_confirmed(3);
  perform pg_temp.s92_ask(1); v := pg_temp.s92_take(); perform pg_temp.s92_done((v ->> 'id')::uuid, 'sent');
  perform pg_temp.s92_t('J120 it came back: that person is paused', pg_temp.s92_say('c1', pg_temp.s92_mail(1), 'code_bounced', '0') || ' ' || pg_temp.s92_one('jc_private.digest_state(pg_temp.s92_u(1))'), 'true true bounced');
  perform pg_temp.s92_t('J121 the same message again', pg_temp.s92_say('c1', pg_temp.s92_mail(1), 'code_bounced', '0') || ' ' || pg_temp.s92_one('select string_agg(id || '' '' || what, '','') from jc_digest_mail_events'), 'false true c1 code');
  perform pg_temp.s92_say('c2', pg_temp.s92_dead(1), 'code_bounced', '0');                                                       -- an account that is deleted by now
  perform pg_temp.s92_t('J122 two in a day: codes still go', jc_private.digest_codes_stopped() || pg_temp.s92_alarms(), 'false');
  perform pg_temp.s92_say('c3', pg_temp.s92_dead(2), 'code_bounced', '0');
  perform pg_temp.s92_t('J123 three: codes stop, the owner is told, nobody is held', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms() || ' ' || jc_private.digest_held(), 'true codes? false');
  perform pg_temp.s92_t('J124 asking', pg_temp.s92_ask(2) || ' ' || pg_temp.s92_raw(2), 'failed none');
  for r in select g, (array[10, 50])[case when g <= 10 then 1 else 2 end] as upto from generate_series(4, 50) g loop
    perform pg_temp.s92_say('c' || r.g, pg_temp.s92_dead(r.g), 'code_bounced', '0');
    if r.g in (10, 50) then perform pg_temp.s92_t('J125 ' || r.g || ' of them', pg_temp.s92_alarms() || ' ' || jc_private.digest_held() || ' ' || jc_private.digest_state(pg_temp.s92_u(3)), 'codes? false on'); end if;
  end loop;
  -- 5 and 6 within 30 days, never 3 in one
  delete from jc_digest_mail_events where true; delete from jc_digest_alarms where true;
  for i in 1..5 loop perform pg_temp.s92_say('m' || i, pg_temp.s92_dead(i), 'code_bounced', i * interval '5 days'); end loop;
  perform pg_temp.s92_t('J126 five in 30 days', jc_private.digest_codes_stopped() || pg_temp.s92_alarms(), 'false');
  perform pg_temp.s92_say('m6', pg_temp.s92_dead(6), 'code_bounced', '29 days'); perform pg_temp.s92_t('J127 six', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms(), 'true codes?');
  update jc_digest_mail_events set at = now() - interval '30 days' where id = 'm6'; perform pg_temp.s92_t('J128 one is 30 days old: they go again', jc_private.digest_codes_stopped()::text, 'false');
  -- stopped while a wish waits
  perform pg_temp.s92_ask(2); perform pg_temp.s92_say('m7', pg_temp.s92_dead(7), 'code_bounced', '1 hour'), pg_temp.s92_say('m8', pg_temp.s92_dead(8), 'code_bounced', '1 hour');
  perform pg_temp.s92_t('J129 stopped after the asking', coalesce(pg_temp.s92_take()::text, 'nothing') || ' ' || pg_temp.s92_state(2), 'nothing failed');
  -- unmarked ones are the digest's, as before; the two are never added up
  delete from jc_digest_mail_events where true; delete from jc_digest_alarms where true;
  perform pg_temp.s92_say('d1', 'x', 'bounced', '0'), pg_temp.s92_say('d2', 'x', 'bounced', '0'), pg_temp.s92_say('c1', pg_temp.s92_dead(1), 'code_bounced', '0'), pg_temp.s92_say('c2', pg_temp.s92_dead(2), 'code_bounced', '0');
  perform pg_temp.s92_t('J130 two of each', jc_private.digest_codes_stopped() || pg_temp.s92_alarms(), 'false');
  perform pg_temp.s92_say('d3', 'x', 'bounced', '0'); perform pg_temp.s92_t('J131 a third unmarked one holds everyone', pg_temp.s92_alarms(), 'bounces*?');
  delete from jc_digest_mail_events where true; delete from jc_digest_alarms where true; perform jc_private.digest_hold('by_hand');
  perform pg_temp.s92_say('c' || i, pg_temp.s92_dead(i), 'code_bounced', '0') from generate_series(1, 4) i;
  perform pg_temp.s92_t('J132 held by hand already: the hold is as it was', pg_temp.s92_alarms(), 'by_hand* codes?');
  -- an account is counted once, but every one that came back is kept: at the second it gets no more, and the owner is told once
  perform pg_temp.s92_clean(); perform pg_temp.s92_on(1);
  for i in 1..3 loop delete from jc_digest_prefs where user_id = pg_temp.s92_u(2); perform pg_temp.s92_on(2); update auth.users set email = 'dead' || i || chr(64) || 's92.test' where id = pg_temp.s92_u(2); perform pg_temp.s92_ask(2); v := pg_temp.s92_take(); perform pg_temp.s92_done((v ->> 'id')::uuid, 'sent'); perform pg_temp.s92_old('61 seconds'); end loop;
  update auth.users set email = pg_temp.s92_mail(2) where id = pg_temp.s92_u(2);      -- none of the three is anybody's by now
  c := encode(sha256(convert_to(pg_temp.s92_u(2)::text, 'UTF8')), 'hex');
  perform pg_temp.s92_say('a1', 'dead1' || chr(64) || 's92.test', 'code_bounced', '0'); perform pg_temp.s92_t('J135 one came back: nothing yet', jc_private.digest_code_barred(c) || pg_temp.s92_alarms(), 'false');
  perform pg_temp.s92_say('a2', 'dead2' || chr(64) || 's92.test', 'code_bounced', '0'), pg_temp.s92_say('a2', 'dead2' || chr(64) || 's92.test', 'code_bounced', '0');
  delete from jc_digest_asks where who = c;      -- not the day's limit
  perform pg_temp.s92_t('J136 the second: this account gets no more, everyone else does', pg_temp.s92_ask(2) || ' ' || pg_temp.s92_ask(1) || ' ' || pg_temp.s92_alarms(), 'blocked sending code_account?');
  perform pg_temp.s92_say('a3', 'dead3' || chr(64) || 's92.test', 'code_bounced', '0');
  perform pg_temp.s92_t('J137 a third that was on its way: kept, told once, codes go on', (select count(*) || ' ' || count(*) filter (where acct = c) from jc_digest_mail_events) || ' ' || jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms(), '3 3 false code_account?');
  -- it asked before the second came back
  update jc_digest_prefs set code_ask_id = gen_random_uuid(), code_ask_state = 'waiting', code_ask_at = now() - interval '1 second', code_ask_moved = now() where user_id = pg_temp.s92_u(2);
  perform pg_temp.s92_t('J138 a wish that waits: no code either', (select string_agg(coalesce(pg_temp.s92_take() ->> 'address', 'nothing'), ' ') from generate_series(1, 2)) || ' ' || pg_temp.s92_state(2) || ' ' || (select count(*) from jc_digest_asks where who = c), pg_temp.s92_mail(1) || ' nothing blocked 0');
  update jc_digest_mail_events set at = now() - interval '29 days 23 hours' where true; perform pg_temp.s92_t('J230 still so on the 30th day', jc_private.digest_code_barred(c)::text, 'true');
  update jc_digest_mail_events set at = now() - interval '30 days' where id <> 'a1'; perform pg_temp.s92_t('J231 and no longer after', jc_private.digest_code_barred(c)::text, 'false');
  -- three times two: different accounts are counted
  perform pg_temp.s92_clean(); perform pg_temp.s92_say('x' || i, pg_temp.s92_dead(i % 2), 'code_bounced', '0') from generate_series(1, 4) i;
  perform pg_temp.s92_t('J232 four from two accounts', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms(), 'false code_account? code_account?');
  perform pg_temp.s92_say('x5', pg_temp.s92_dead(5), 'code_bounced', '0'); perform pg_temp.s92_t('J233 a third account', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms(), 'true code_account? code_account? codes?');
  perform pg_temp.s92_clean(); perform pg_temp.s92_say('n' || i, 'nobody' || i, 'code_bounced', '0') from generate_series(1, 9) i; perform pg_temp.s92_say('n0', null, 'code_bounced', '0');
  perform pg_temp.s92_t('J139 nobody knows whose: one together, and nobody is told that an account gets no more', (select string_agg(distinct acct, ' ') || ' ' || count(*) from jc_digest_mail_events) || ' ' || jc_private.digest_codes_stopped() || jc_private.digest_code_barred('unknown') || pg_temp.s92_alarms(), 'unknown 10 falsefalse');
  -- by hand: codes go again, and what came back before doesn't count any more
  perform pg_temp.s92_clean(); perform pg_temp.s92_on(2); perform pg_temp.s92_t('J220 nothing to lift', jc_private.digest_codes_resume()::text, 'false'); update jc_digest_watch set codes_from = null;
  perform pg_temp.s92_say('c' || i, pg_temp.s92_dead(i), 'code_bounced', '1 minute') from generate_series(1, 3) i;
  perform pg_temp.s92_t('J221 lifted by hand', pg_temp.s92_ask(2) || ' ' || jc_private.digest_codes_resume() || ' ' || pg_temp.s92_one('jc_private.digest_codes_stopped()') || ' ' || pg_temp.s92_ask(2), 'failed true false sending');
  update jc_digest_watch set codes_from = now() - interval '30 seconds'; update jc_digest_alarms set at = now() - interval '31 seconds' where true;
  perform pg_temp.s92_say('c' || i, pg_temp.s92_dead(i), 'code_bounced', '0') from generate_series(4, 5) i; perform pg_temp.s92_t('J222 two new ones', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms(), 'false codes?');
  perform pg_temp.s92_say('c6', pg_temp.s92_dead(6), 'code_bounced', '0'); perform pg_temp.s92_t('J223 a third: stopped again, and told again the same day', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_alarms(), 'true codes? codes?');
  perform jc_private.digest_hold('reports'); perform jc_private.digest_codes_resume(); perform pg_temp.s92_t('J224 it doesn''t lift a hold, nor what the hold stops', jc_private.digest_held() || ' ' || jc_private.digest_codes_stopped(), 'true true');
  -- the same line lets a single account through, and it counts again from there
  c := encode(sha256(convert_to(pg_temp.s92_u(3)::text, 'UTF8')), 'hex'); perform pg_temp.s92_clean(); perform pg_temp.s92_on(3); insert into jc_digest_mail_events (id, what, at, acct) select 'o' || i, 'code', now() - interval '1 minute', c from generate_series(1, 2) i;
  perform pg_temp.s92_t('J234 let through by hand', pg_temp.s92_ask(3) || ' ' || jc_private.digest_codes_resume() || ' ' || pg_temp.s92_ask(3), 'blocked false sending');
  update jc_digest_watch set codes_from = now() - interval '30 seconds'; perform pg_temp.s92_say('o3', pg_temp.s92_mail(3), 'code_bounced', '0'), pg_temp.s92_say('o4', pg_temp.s92_mail(3), 'code_bounced', '0');
  perform pg_temp.s92_t('J235 two more came back after it: no more again, told again', jc_private.digest_code_barred(c) || ' ' || pg_temp.s92_alarms(), 'true code_account?');
  -- row 9: a reported code stops codes for a day, a second account's until lifted, and holds nobody
  perform pg_temp.s92_clean(); perform pg_temp.s92_on(1), pg_temp.s92_on(2), pg_temp.s92_on(3); perform pg_temp.s92_confirmed(1), pg_temp.s92_confirmed(3);
  perform pg_temp.s92_t('J225 a code is reported: that person is paused, codes stop, the owner is told', pg_temp.s92_say('s1', pg_temp.s92_mail(1), 'code_reported', '0') || ' ' || pg_temp.s92_one('jc_private.digest_state(pg_temp.s92_u(1))') || ' ' || pg_temp.s92_one('jc_private.digest_codes_stopped()') || ' ' || pg_temp.s92_ask(2) || ' ' || pg_temp.s92_alarms(), 'true true reported true failed code_report?');
  perform pg_temp.s92_t('J236 whoever reported it gets no more', pg_temp.s92_ask(1), 'blocked');
  update jc_digest_mail_events set at = now() - interval '23 hours 59 minutes' where true; perform pg_temp.s92_t('J237 23 hours 59 minutes', jc_private.digest_codes_stopped()::text, 'true');
  update jc_digest_mail_events set at = now() - interval '24 hours' where true; perform pg_temp.s92_say('s1b', pg_temp.s92_mail(1), 'code_reported', '25 hours');
  perform pg_temp.s92_t('J238 24 hours: codes go again, but not to that account; its second report is no second account', jc_private.digest_codes_stopped() || ' ' || pg_temp.s92_ask(2) || ' ' || pg_temp.s92_ask(1), 'false sending blocked');
  perform pg_temp.s92_say('s2', pg_temp.s92_mail(2), 'code_reported', '25 hours'); perform pg_temp.s92_t('J239 a second account: stopped, with no end after a day', jc_private.digest_codes_stopped()::text, 'true');
  perform pg_temp.s92_t('J240 the owner reads how many people', (select string_agg(x ->> 'n', ' ') from jsonb_array_elements(jc_private.digest_alarms_untold()) x), '2 2 2');
  perform pg_temp.s92_t('J226 it holds nobody', jc_private.digest_held() || ' ' || jc_private.digest_state(pg_temp.s92_u(3)), 'false on');
  perform pg_temp.s92_say('r1', 'x', 'reported', '0'); perform pg_temp.s92_t('J227 nor does it count with a digest''s', jc_private.digest_held() || ' ' || right(pg_temp.s92_alarms(), 20), 'false code_report? report?');
  update jc_digest_mail_events set at = at - interval '1 minute' where true; perform jc_private.digest_codes_resume(); perform pg_temp.s92_t('J228 the same line lifts it, for the two as well', jc_private.digest_codes_stopped() || ' ' || jc_private.digest_code_barred((select acct from jc_digest_mail_events where id = 's1')), 'false false');
  update jc_digest_watch set codes_from = null; update jc_digest_mail_events set at = now() - interval '30 days' where id = 's2'; perform pg_temp.s92_t('J229 or 30 days', jc_private.digest_codes_stopped()::text, 'false');
  -- a digest that is reported: as before
  perform pg_temp.s92_clean(); perform pg_temp.s92_say('r1', 'x', 'reported', '0'); perform pg_temp.s92_t('J133 a report', pg_temp.s92_alarms() || ' ' || jc_private.digest_codes_stopped(), 'report? false');
  perform pg_temp.s92_say('r2', 'x', 'reported', '0'); perform pg_temp.s92_t('J134 a second holds everyone, and stops codes', pg_temp.s92_alarms() || ' ' || jc_private.digest_codes_stopped(), 'report? reports*? true');

  -- ================= row 10: refused =================
  for r in select * from (values ('key', 'key'), ('limit', 'limit'), ('domain', 'domain'), ('closed', 'closed'), ('unknown', 'unknown'), ('something else', 'unknown'), (null, 'unknown')) x(why, want) loop
    delete from jc_digest_alarms where true; perform pg_temp.s92_srv(format('jc_digest_refused(%L)', r.why));
    perform pg_temp.s92_t('J140 refused: ' || coalesce(r.why, 'nothing said'), pg_temp.s92_alarms() || ' ' || jc_private.digest_codes_stopped(), 'refused*:' || r.want || '? true');
  end loop;
  perform pg_temp.s92_srv('jc_digest_refused(''domain'')'); perform pg_temp.s92_t('J141 again: one alarm, and the reason once it is known', pg_temp.s92_alarms(), 'refused*:domain?');
  perform pg_temp.s92_srv('jc_digest_refused(''key'')'); perform pg_temp.s92_t('J142 the first reason stays', pg_temp.s92_alarms(), 'refused*:domain?');
  for r in select * from (values ('by_hand', 'false'), ('reports', 'true'), ('bounces', 'true'), ('refused', 'true')) x(why, want) loop
    delete from jc_digest_alarms where true; perform jc_private.digest_hold(r.why); perform pg_temp.s92_t('J143 held: ' || r.why || ', are codes stopped', jc_private.digest_codes_stopped()::text, r.want);
    if r.why <> 'by_hand' then delete from jc_digest_alarms where true; perform jc_private.digest_hold('by_hand'); perform jc_private.digest_hold(r.why); perform pg_temp.s92_t('J144 by hand, then ' || r.why, jc_private.digest_codes_stopped()::text, 'true');
      perform jc_private.digest_resume(); perform pg_temp.s92_t('J145 lifted', jc_private.digest_codes_stopped()::text, 'false'); perform jc_private.digest_hold('by_hand'); perform pg_temp.s92_t('J146 and held by hand again', jc_private.digest_codes_stopped()::text, 'false'); end if;
  end loop;
  perform pg_temp.s92_clean(); perform pg_temp.s92_on(1); perform pg_temp.s92_ask(1); v := pg_temp.s92_take(); perform pg_temp.s92_srv('jc_digest_refused(''key'')');
  perform pg_temp.s92_t('J147 the wish failed, with one alarm', pg_temp.s92_done((v ->> 'id')::uuid, 'refused') || ' ' || pg_temp.s92_state(1) || ' ' || pg_temp.s92_alarms(), 'true failed refused*:key?');

  -- ================= rows 12, 13: the owner's phone. 11 and 12 are owners (12 in the other community), 13 a community admin, 14 a member, 15 a former owner, 16 an owner without a phone =================
  perform pg_temp.s92_clean(); perform pg_temp.s92_clock(a, '10:00'), pg_temp.s92_clock(b, '10:00');
  update jc_accounts set community_id = b where user_id = pg_temp.s92_u(12); delete from jc_platform_owners where true;
  insert into jc_platform_owners (user_id) select pg_temp.s92_u(x) from unnest(array[11, 16]) x; insert into jc_module_admins (user_id, community_id, scope) values (pg_temp.s92_u(13), a, 'community');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) select user_id, community_id, 'https://fcm.googleapis.com/fcm/send/s92-' || right(user_id::text, 2), repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en'
    from jc_accounts where user_id in (select pg_temp.s92_u(x) from unnest(array[11, 12, 13, 14, 15]) x);
  delete from jc_push_prefs where user_id in (select pg_temp.s92_u(x) from generate_series(11, 16) x);      -- every switch off
  insert into jc_push_prefs (user_id, kinds) values (pg_temp.s92_u(13), kinds5), (pg_temp.s92_u(14), kinds5);
  perform pg_temp.s92_watch(); perform pg_temp.s92_t('J150 nothing to tell', pg_temp.s92_rows(), '');
  insert into jc_digest_alarms (what) values ('report'), ('messages'), ('stuck'), ('no_run'), ('codes'); perform pg_temp.s92_watch(), pg_temp.s92_watch();
  perform pg_temp.s92_t('J151 five alarms, two looks: one row, for the owner with a phone', pg_temp.s92_rows(), '11');
  insert into jc_push_queue (user_id, community_id, kind, expires_at) select user_id, community_id, 'digest_alarm', now() + interval '1 hour' from jc_accounts where user_id in (pg_temp.s92_u(13), pg_temp.s92_u(14), pg_temp.s92_u(15));
  v := pg_temp.s92_claim();
  perform pg_temp.s92_t('J152 nobody else gets one, even if a row is planted', pg_temp.s92_rows(), '11 13:not_admin 14:not_admin 15:not_admin');
  perform pg_temp.s92_t('J153 all five are in it', jsonb_array_length(v) || ' ' || pg_temp.s92_says(v), '1 report messages stuck no_run codes');
  perform pg_temp.s92_t('J154 nothing in it but this', (select string_agg(distinct k, ' ' order by k) from jsonb_array_elements(v -> 0 -> 'alarms') x cross join jsonb_object_keys(x) k), 'id what');
  delete from jc_push_queue where error = 'not_admin' and kind = 'digest_alarm';
  insert into jc_digest_alarms (what) values ('code_lost'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J155 one that comes while it is on its way: no second row, nothing told yet', pg_temp.s92_rows() || ' ' || (select count(*) from jc_digest_alarms where told_at is null), '11 6');
  perform pg_temp.s92_result(v, 'sent'); perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J156 sent: the five are told, the sixth waits', pg_temp.s92_rows() || ' ' || pg_temp.s92_alarms(), '11:sent report messages stuck no_run codes code_lost?');
  perform pg_temp.s92_later('59 minutes'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J157 59 minutes', pg_temp.s92_rows(), '11:sent');
  perform pg_temp.s92_later('1 minute'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J158 60 minutes', pg_temp.s92_rows(), '11:sent 11');
  v := pg_temp.s92_claim(); perform pg_temp.s92_t('J159 only the new one', pg_temp.s92_says(v), 'code_lost');
  perform pg_temp.s92_result(v, 'failed'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J160 not delivered: still not told', pg_temp.s92_rows() || ' ' || right(pg_temp.s92_alarms(), 10), '11:sent 11:not_delivered code_lost?');
  perform pg_temp.s92_later('60 minutes'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J161 tried again the next hour', pg_temp.s92_rows(), '11:sent 11:not_delivered 11');
  v := pg_temp.s92_claim(); perform pg_temp.s92_result(v, 'retry'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J162 the phone''s service is away: the same row, not told', pg_temp.s92_rows() || ' ' || right(pg_temp.s92_alarms(), 10), '11:sent 11:not_delivered 11 code_lost?');
  update jc_push_queue set not_before = now() where kind = 'digest_alarm' and sent_at is null; insert into jc_digest_alarms (what) values ('codes_full'); v := pg_temp.s92_claim();
  perform pg_temp.s92_t('J163 what came meanwhile goes along', pg_temp.s92_says(v), 'code_lost codes_full');
  perform pg_temp.s92_result(v, 'sent'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J164 told', (select count(*)::text from jc_digest_alarms where told_at is null), '0');
  -- one that ran out unsent, and that the sender hasn't closed: it doesn't stand in the way
  insert into jc_digest_alarms (what) values ('run'); perform pg_temp.s92_later('2 hours'); perform pg_temp.s92_watch(); update jc_push_queue set expires_at = now() + interval '1 second' where kind = 'digest_alarm' and sent_at is null; perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J176 still good: no second', pg_temp.s92_rows(), '11:sent 11:not_delivered 11:sent 11'); update jc_push_queue set expires_at = now(), claimed_at = now() - interval '10 minutes' where kind = 'digest_alarm' and sent_at is null; perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J178 run out while it is being sent: left alone', (select (expires_at = now() and claimed_at is not null)::text from jc_push_queue where kind = 'digest_alarm' and sent_at is null), 'true');
  update jc_push_queue set claimed_at = now() - interval '10 minutes 1 second' where kind = 'digest_alarm' and sent_at is null; perform pg_temp.s92_watch(), pg_temp.s92_watch();
  perform pg_temp.s92_t('J177 run out: the same row is good again, for 12 hours', pg_temp.s92_rows() || ' ' || (select expires_at >= now() + interval '12 hours' and claimed_at is null from jc_push_queue where kind = 'digest_alarm' and sent_at is null), '11:sent 11:not_delivered 11:sent 11 true'); delete from jc_push_queue where kind = 'digest_alarm' and sent_at is null; delete from jc_digest_alarms where what = 'run';
  perform pg_temp.s92_later('2 hours'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J165 told once: nothing more', pg_temp.s92_rows(), '11:sent 11:not_delivered 11:sent');
  -- over already, still told; numbers and reasons are the real ones
  perform pg_temp.s92_clean(); perform pg_temp.s92_say('r' || i, 'x', 'reported', i * interval '1 day') from generate_series(1, 3) i; perform pg_temp.s92_say('b' || i, 'x', 'bounced', '0') from generate_series(1, 4) i; perform pg_temp.s92_srv('jc_digest_refused(''limit'')');
  perform pg_temp.s92_watch(); v := pg_temp.s92_claim(); perform pg_temp.s92_t('J166 the numbers and the reason', pg_temp.s92_says(v), 'report reports:3:held reports:3:held bounces:4:held refused:limit:held');
  perform jc_private.digest_resume(); perform pg_temp.s92_result(v, 'release'); v := pg_temp.s92_claim(); perform pg_temp.s92_t('J167 lifted by now: told, without "everyone is on hold"', pg_temp.s92_says(v), 'report reports:3 reports:3 bounces:4 refused:limit');
  perform jc_private.digest_alarms_read(); perform pg_temp.s92_result(v, 'release'); v := pg_temp.s92_claim(); perform pg_temp.s92_t('J168 marked as read by hand: the row is closed', pg_temp.s92_rows(), '11:over');
  -- two owners
  perform pg_temp.s92_clean(); insert into jc_platform_owners (user_id) values (pg_temp.s92_u(12)); insert into jc_digest_alarms (what) values ('report'); perform pg_temp.s92_watch(); v := pg_temp.s92_claim();
  perform pg_temp.s92_t('J169 two owners: both', pg_temp.s92_rows() || ' ' || jsonb_array_length(v), '11 12 2');
  perform pg_temp.s92_result(jsonb_build_array(v -> 0), 'failed'), pg_temp.s92_result(jsonb_build_array(v -> 1), 'sent'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J170 one phone took it: told', pg_temp.s92_alarms(), 'report');
  delete from jc_platform_owners where user_id in (pg_temp.s92_u(11), pg_temp.s92_u(12)); perform pg_temp.s92_clean(); insert into jc_digest_alarms (what) values ('report'); perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J171 no phone at all: no row, not told', pg_temp.s92_rows() || pg_temp.s92_alarms(), 'report?');
  -- at night; and the switches
  insert into jc_platform_owners (user_id) values (pg_temp.s92_u(11)); perform pg_temp.s92_clock(a, '23:00'); perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J172 at 23:00 it waits until 07:00', (select to_char(not_before at time zone (select tz from jc_communities where id = a), 'HH24:MI') from jc_push_queue where kind = 'digest_alarm') || ' ' || jsonb_array_length(pg_temp.s92_claim()), '07:00 0');
  update jc_push_queue set not_before = now() where kind = 'digest_alarm'; perform pg_temp.s92_t('J173 also one that was due by day', jsonb_array_length(pg_temp.s92_claim()) || ' ' || pg_temp.s92_rows(), '0 11');
  perform pg_temp.s92_t('J174 it can''t be chosen or switched off', pg_temp.s92_run('authenticated', pg_temp.s92_u(11), x) ->> 'raised', 'BAD_KIND') from unnest(array[$q$jc_push_prefs_set_v2('{digest_alarm}', '{digest_alarm}')$q$, $q$jc_push_prefs_set('{digest_alarm}')$q$]) x;
  perform pg_temp.s92_t('J175 the other switches are as they were', (select array_to_string(kinds, ' ') from jc_push_prefs where user_id = pg_temp.s92_u(13)) || coalesce((select ' ' || array_to_string(kinds, ' ') from jc_push_prefs where user_id = pg_temp.s92_u(11)), ''), array_to_string(kinds5, ' '));

  -- ================= row 15: a morning with readers due and no run =================
  for r in select * from (values
      ('due, no run',            '09:00', '12:00', '',        'no_run?'),
      ('11:50',                  '11:50', '12:00', '',        'no_run?'),
      ('11:59 isn''t noon',      '10:00', '11:59', '',        ''),
      ('before 09:00',           '08:59', '12:00', '',        ''),
      ('first look at 12:00',    '12:00', '14:00', '',        ''),
      ('held',                   '10:00', '12:00', 'held',    'by_hand*'),
      ('held later',             '10:00', '12:00', 'held2',   'by_hand*'),
      ('switched off',           '10:00', '12:00', 'off',     ''),
      ('switched off later',     '10:00', '12:00', 'off2',    ''),
      ('nobody',                 '10:00', '12:00', 'nobody',  ''),
      ('weekly, another day',    '10:00', '12:00', 'weekly',  ''),
      ('weekly, today',          '10:00', '12:00', 'today',   'no_run?'),
      ('weekly, second try',     '10:00', '12:00', 'second',  'no_run?'),
      ('no room today',          '10:00', '12:00', 'full',    ''),
      ('a run, done',            '10:00', '12:00', 'done',    ''),
      ('a run, still going',     '10:00', '12:00', 'going',   ''),
      ('a run after the look',   '10:00', '12:00', 'done2',   ''),
      ('the same, still going',  '10:00', '12:00', 'going2',  ''),
      ('yesterday''s still open','10:00', '12:00', 'old',     'run?')) x(name, look, noon, how, want) loop
    perform pg_temp.s92_clean(); update jc_communities set digest_on = (id = a and r.how <> 'off') where id in (a, b); perform pg_temp.s92_clock(a, r.look::time); perform pg_temp.s92_on(1);
    if r.how <> 'nobody' then perform pg_temp.s92_confirmed(1); end if;
    if r.how in ('weekly', 'today', 'second') then
      update jc_digest_prefs set how = 'weekly', weekly_on = utc::date - 8, weekly_day = (extract(dow from utc)::int + case r.how when 'weekly' then 3 when 'today' then 0 else 6 end) % 7 where user_id = pg_temp.s92_u(1); end if;
    if r.how = 'full' then insert into jc_digest_runs (day, tz, stage, sent) values (utc::date, 'Pacific/Apia', 'done', 20); end if;      -- another time zone's run used the first weeks' 20
    if r.how = 'held' then perform jc_private.digest_hold('by_hand'); end if;
    if r.how in ('done', 'going') then insert into jc_digest_runs (day, tz, stage) select utc::date, tz, case r.how when 'done' then 'done' else 'sending' end from jc_communities where id = a; end if;
    if r.how = 'old' then insert into jc_digest_runs (day, tz, stage) select utc::date - 1, tz, 'emptying' from jc_communities where id = a; end if;
    before := (select string_agg(p::text, ' ') from jc_digest_prefs p) || (select count(*) from jc_digest_runs);
    perform pg_temp.s92_watch(), pg_temp.s92_watch();
    perform pg_temp.s92_t('J180 ' || r.name || ': the look changes nothing', (select string_agg(p::text, ' ') from jc_digest_prefs p) || (select count(*) from jc_digest_runs), before);
    if r.how in ('done2', 'going2') then insert into jc_digest_runs (day, tz, stage) select utc::date, tz, case r.how when 'done2' then 'done' else 'sending' end from jc_communities where id = a; end if;
    if r.how = 'held2' then perform jc_private.digest_hold('by_hand'); end if;
    if r.how = 'off2' then update jc_communities set digest_on = false where id = a; end if;
    perform pg_temp.s92_clock(a, r.noon::time); perform pg_temp.s92_watch(), pg_temp.s92_watch();
    perform pg_temp.s92_t('J181 ' || r.name, pg_temp.s92_alarms(), r.want);
  end loop;
  -- turned on at 14:00
  perform pg_temp.s92_clean(); perform pg_temp.s92_clock(a, '10:00'); perform pg_temp.s92_watch(); perform pg_temp.s92_clock(a, '14:00'); perform pg_temp.s92_on(1), pg_temp.s92_confirmed(1); perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J182 turned on at 14:00', pg_temp.s92_alarms(), '');
  -- two time zones: b's noon comes first; a's an hour later adds nothing
  perform pg_temp.s92_clean(); update jc_communities set digest_on = true where id in (a, b); perform pg_temp.s92_on(1), pg_temp.s92_confirmed(1), pg_temp.s92_on(31), pg_temp.s92_confirmed(31);
  perform pg_temp.s92_clock(a, '10:59'), pg_temp.s92_clock(b, '11:59'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J183 two time zones noted', (select count(*) from jc_digest_mornings) || pg_temp.s92_alarms(), '2');
  perform pg_temp.s92_clock(a, '11:00'), pg_temp.s92_clock(b, '12:00'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J184 noon in one', pg_temp.s92_alarms() || ' ' || (select count(*) from jc_digest_mornings where over), 'no_run? 1');
  perform pg_temp.s92_clock(a, '12:00'), pg_temp.s92_clock(b, '13:00'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J185 and in the other: one for that morning', pg_temp.s92_alarms() || ' ' || (select count(*) from jc_digest_mornings where over), 'no_run? 2');
  update jc_communities set digest_on = (id = a) where id in (a, b); update jc_digest_mornings set day = day - 1, noted_at = noted_at - interval '1 day' where true; update jc_digest_alarms set at = at - interval '1 day' where true;
  perform pg_temp.s92_clock(a, '10:00'); perform pg_temp.s92_watch(); perform pg_temp.s92_clock(a, '12:00'); perform pg_temp.s92_watch(); perform pg_temp.s92_t('J186 the next morning: another', pg_temp.s92_alarms(), 'no_run? no_run?');
  -- a run is starting this moment (a lock of ours is no obstacle to ourselves, so: the look asks for it without waiting)
  perform pg_temp.s92_t('J187 it never waits for a run that is starting', (select (prosrc like '%pg_try_advisory_xact_lock(hashtext(''jc_digest''), hashtext(''run''))%')::text from pg_proc where proname = 'digest_someone_due'), 'true');

  -- ================= row 16: jc_health =================
  perform pg_temp.s92_clean(); insert into jc_digest_alarms (what, at) values ('report', now() - interval '23 hours 59 minutes');
  for r in select * from (values
      ('23 h 59',              '',                                                                                        'true'),
      ('24 h',                 'update jc_digest_alarms set at = now() - interval ''24 hours'' where true',               'false'),
      ('told',                 'update jc_digest_alarms set told_at = now() where true',                                  'true'),
      ('untold again',         'update jc_digest_alarms set told_at = null where true',                                   'false'),
      ('marked as read by hand', 'select jc_private.digest_alarms_read()',                                                'true'),
      ('the watch: 59 minutes', 'update jc_digest_watch set ran_at = now() - interval ''59 minutes''',                    'true'),
      ('61 minutes',           'update jc_digest_watch set ran_at = now() - interval ''61 minutes''',                     'false'),
      ('it runs again',        'select jc_private.digest_watch()',                                                        'true'),
      ('its job is gone',      'select cron.unschedule(''jc-digest-watch'')',                                             'false'),
      ('and back',             'select cron.schedule(''jc-digest-watch'', ''*/10 * * * *'', ''select jc_private.digest_watch()'')', 'true')) x(name, does, want) loop
    if r.does <> '' then execute r.does; end if;
    v := pg_temp.s92_run('anon', null, format('jc_health(%L)', a));
    perform pg_temp.s92_t('J190 ' || r.name, v ->> 'digest_ok', r.want);
  end loop;
  perform pg_temp.s92_t('J191 a visitor reads', (select string_agg(k, ' ' order by k) from jsonb_object_keys(v) k), 'cron_active digest_ok maintenance_ok ok push_ok snapshot_age_minutes');
  -- with everything else green, it decides
  perform jc_snapshot_run(); n := (select count(*) from cron.job where jobname = 'jc-hourly-snapshot'); if n = 0 then perform cron.schedule('jc-hourly-snapshot', '0 * * * *', 'select 1'); end if;      -- s6 removes it in its test
  delete from jc_maintenance_log where error is not null; delete from jc_push_queue where sent_at is null;
  v := jc_health(a);
  if (v ->> 'cron_active')::boolean and (v ->> 'maintenance_ok')::boolean and (v ->> 'push_ok')::boolean then
    perform pg_temp.s92_t('J192 all green', v ->> 'ok', 'true'); insert into jc_digest_alarms (what, at) values ('report', now() - interval '25 hours');
    perform pg_temp.s92_t('J193 the owner wasn''t reached: not ok', jc_health(a) ->> 'ok', 'false');
  else raise exception 'FAIL J192 something else is red, so this proves nothing: %', v; end if;
  if n = 0 then perform cron.unschedule('jc-hourly-snapshot'); end if;
  -- an error in the watch leaves its time alone, and doesn't stop the rest
  perform pg_temp.s92_clean(); update jc_digest_watch set ran_at = now() - interval '30 minutes'; insert into jc_digest_alarms (what) values ('report'); perform pg_temp.s92_clock(a, '10:00');
  alter table jc_digest_mornings rename to jc_digest_mornings_s92; perform pg_temp.s92_watch(); alter table jc_digest_mornings_s92 rename to jc_digest_mornings;
  perform pg_temp.s92_t('J194 one part fails: the owner is still told, and the time stays', pg_temp.s92_rows() || ' ' || (select (ran_at = now() - interval '30 minutes')::text from jc_digest_watch), '11 true');

  -- ================= row 21: what is kept, and for how long =================
  perform pg_temp.s92_clean(); for i in 1..4 loop perform pg_temp.s92_on(i); perform pg_temp.s92_ask(i); end loop;
  update jc_digest_prefs set code_ask_state = (array['sent', 'blocked', 'failed', 'morning'])[right(user_id::text, 1)::int], code_ask_due = case when right(user_id::text, 1) = '4' then now() + interval '5 hours' end,
                             code_ask_moved = now() - interval '23 hours 59 minutes' where true;
  perform pg_temp.s92_watch(); perform pg_temp.s92_t('J200 23 h 59', concat_ws(' ', pg_temp.s92_raw(1), pg_temp.s92_raw(2), pg_temp.s92_raw(3), pg_temp.s92_raw(4)), 'sent blocked failed morning');
  update jc_digest_prefs set code_ask_moved = now() - interval '24 hours' where true;
  perform pg_temp.s92_watch(); perform pg_temp.s92_t('J201 24 h: gone, but not one for the morning', concat_ws(' ', pg_temp.s92_raw(1), pg_temp.s92_raw(2), pg_temp.s92_raw(3), pg_temp.s92_raw(4)), 'none none none morning');
  perform pg_temp.s92_t('J202 nothing of it stays', (select num_nonnulls(code_ask_id, code_ask_state, code_ask_at, code_ask_due, code_ask_moved)::text from jc_digest_prefs where user_id = pg_temp.s92_u(1)), '0');
  -- Off, and a deleted account, while a wish waits and while one is out
  delete from jc_digest_asks where true; perform pg_temp.s92_ask(1); perform pg_temp.s92_ask(2); v := pg_temp.s92_take();
  perform pg_temp.s92_run('authenticated', pg_temp.s92_u(2), 'jc_digest_off()'); delete from auth.users where id = pg_temp.s92_u(1);
  perform pg_temp.s92_t('J203 Off and deleted: no wish, no code', (select count(*) from jc_digest_prefs where user_id in (pg_temp.s92_u(1), pg_temp.s92_u(2))) || ' ' || coalesce(pg_temp.s92_take()::text, 'nothing') || ' ' || pg_temp.s92_done((v ->> 'id')::uuid, 'sent', 9) || ' ' || pg_temp.s92_one('select theirs from jc_digest_watch'), '0 nothing false 0');
  insert into jc_digest_mail_events (id, what, at, acct) values ('old', 'code', now() - interval '32 days', 'x'), ('new', 'code', now() - interval '31 days 23 hours', 'y'), ('old2', 'code_report', now() - interval '32 days', 'x');
  insert into jc_digest_mornings (tz, day, noted_at) values ('UTC', utc::date - 2, now() - interval '2 days'), ('Asia/Dubai', utc::date - 1, now() - interval '47 hours 59 minutes');
  insert into jc_digest_alarms (what, at, told_at) values ('codes', now() - interval '13 months', now() - interval '12 months'), ('no_run', now() - interval '13 months', now() - interval '12 months' + interval '1 hour'), ('code_lost', now() - interval '13 months', null);
  perform jc_private.records_retention(); perform pg_temp.s92_watch();
  perform pg_temp.s92_t('J204 32 days, 2 days, 12 months after being told', (select string_agg(id, ' ') from jc_digest_mail_events) || ' ' || (select string_agg(tz, ' ') from jc_digest_mornings where noted_at < now() - interval '1 day') || ' ' || pg_temp.s92_alarms(), 'new Asia/Dubai no_run code_lost?');
  insert into jc_push_queue (user_id, community_id, kind, created_at, expires_at, sent_at) values (pg_temp.s92_u(13), a, 'digest_alarm', now() - interval '7 days 1 minute', now(), now()), (pg_temp.s92_u(14), a, 'digest_alarm', now() - interval '6 days 23 hours', now(), now());
  perform jc_push_retention(); perform pg_temp.s92_t('J205 a queued notification: 7 days', (select string_agg(right(user_id::text, 2), ' ') from jc_push_queue where kind = 'digest_alarm' and created_at < now() - interval '1 day'), '14');

  -- ================= the switch is where it was =================
  perform pg_temp.s92_t('J210 on in no other community than before', (select string_agg(id, ' ' order by id) from jc_communities where digest_on and id not in (a, b)), on0);
  update jc_communities set digest_on = false where id in (a, b);
  perform pg_temp.s92_clean(); delete from jc_push_queue where user_id::text like '00000000-0000-4000-8000-000000092%';       -- leave nothing due for later slices
  delete from jc_platform_owners where true; perform jc_private.digest_hold('by_hand');

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s92.k')::int)::text, true);
  raise notice 's92_digb3_codes_alarms: % checks passed', current_setting('s92.k');
end
$t$;
