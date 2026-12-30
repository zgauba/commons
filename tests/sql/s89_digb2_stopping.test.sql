-- s89 — DIG-b2: what the function that hears from Resend needs (contract docs/plans/DIG-b2-contract.md rows 8, 9, 10).
-- Migration: 20261230150000_digb2_stopping.sql. Own community (testville89), never a real one. Nothing is sent.
-- now() never moves inside the transaction, so stored times are moved instead.
do $t$
declare
  a constant text := 'testville89';
  fns constant text[] := array['digest_hook_secret', 'jc_digest_hook_secret', 'jc_digest_hook_failed'];
  r record; e text; web0 bigint; push0 bigint; on0 text;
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
         perform set_config('s89.k', (coalesce(nullif(current_setting('s89.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-0000000890' || lpad(i::text, 2, '0'))::uuid $b$ $f$,
    $f$create function @mail(i int) returns text language sql immutable as $b$ select 'u' || i || chr(64) || 's89.test' $b$ $f$,
    -- a member with a home, turned on two hours ago and confirmed an hour ago
    $f$create function @reader(i int) returns void language plpgsql as $b$ declare h uuid; begin
         insert into auth.users (id, email, created_at) values (@u(i), @mail(i), now());
         insert into jc_accounts (user_id, community_id, display_name) values (@u(i), 'testville89', 'S89name' || i);
         insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville89', 'north', 'villa', 'S89-' || i) returning id into h;
         insert into jc_home_members (user_id, community_id, home_id, via) values (@u(i), 'testville89', h, 'claim');
         perform @on(i); end $b$ $f$,
    $f$create function @on(i int) returns void language sql as $b$
         insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
         values (@u(i), 'testville89', 'daily', 'en', md5('s89' || i), now() - interval '2 hours', now() - interval '1 hour', jc_private.digest_fp(@u(i), @mail(i))) $b$ $f$,
    $f$create function @say(p_id text, i int, p_what text, p_ago interval) returns text language sql as $b$
         select concat_ws(' ', v ->> 'changed', v ->> 'counted', v ->> 'raised') from @srv(format('jc_digest_mail(%L, %L, %L, %L)', p_id, @mail(i), p_what, now() - p_ago)) v $b$ $f$,
    -- on, paused as …, or off (the settings are gone)
    $f$create function @is(i int) returns text language sql as $b$ select coalesce((select coalesce(paused, 'on') from jc_digest_prefs where user_id = @u(i)), 'off') $b$ $f$,
    $f$create function @alarms() returns text language sql as $b$
         select coalesce(string_agg(what || case when holds then '*' else '' end || case when lifted_at is null then '' else '-' end || case when told_at is null then '?' else '' end, ' ' order by id), '') from jc_digest_alarms $b$ $f$,
    $f$create function @failed(p_ago interval) returns text language sql as $b$ select @srv(format('jc_digest_hook_failed(%L)', now() - p_ago)) #>> '{}' $b$ $f$,
    $f$create function @locked() returns bigint language sql as $b$
         select count(*) from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2 and mode = 'ExclusiveLock'
            and classid::bigint = hashtext('jc_digest')::bigint & 4294967295 and objid::bigint = hashtext('messages')::bigint & 4294967295 $b$ $f$
  ] loop
    execute replace(e, '@', 'pg_temp.s89_');
  end loop;
  select count(*) into web0 from net.http_request_queue; select count(*) into push0 from jc_push_queue;
  select string_agg(id, ' ' order by id) into on0 from jc_communities where digest_on;

  -- ================= row 10: who may call it, and where the secret comes from =================
  perform pg_temp.s89_t('H01 three functions, and what else has their names', (select string_agg(p.pronamespace::regnamespace || '.' || p.proname, ', ' order by p.proname) from pg_proc p where p.proname = any (fns)),
    'jc_private.digest_hook_secret, public.jc_digest_hook_failed, public.jc_digest_hook_secret');
  for r in select p.oid, p.oid::regprocedure::text as fn, p.proname, x.ro from pg_proc p cross join unnest(array['anon', 'authenticated', 'service_role']) x(ro) where p.proname = any (fns) loop
    perform pg_temp.s89_t('H02 ' || r.ro || ' and ' || r.fn, has_function_privilege(r.ro, r.oid, 'execute')::text, (r.ro = 'service_role' and r.proname like 'jc\_%')::text);
  end loop;
  perform pg_temp.s89_t('H03 run by their owner, with a fixed search path', (select count(*)::text from pg_proc where proname = any (fns) and prosecdef and exists (select 1 from unnest(proconfig) c where c like 'search\_path=%')), '3');
  delete from vault.secrets where name = 'jc_resend_hook_secret';                                     -- rolled back with the run
  perform pg_temp.s89_t('H04 no secret set', pg_temp.s89_srv('jc_digest_hook_secret()')::text, null);
  perform vault.create_secret('S89-hook-placeholder', 'jc_resend_hook_secret');
  perform pg_temp.s89_t('H05 the server reads it', pg_temp.s89_srv('jc_digest_hook_secret()') #>> '{}', 'S89-hook-placeholder');
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values (a, a, 24.53, 54.43, 'Asia/Dubai', '{"events":{"enabled":true},"pets":{"enabled":true},"community":{"enabled":true}}');
  insert into jc_villages (community_id, key, name_en) values (a, 'north', 'North');
  update jc_communities set digest_on = true where id = a;
  for i in 1..4 loop perform pg_temp.s89_reader(i); end loop;
  for r in select ro, u, c from (values ('anon', null::uuid), ('authenticated', pg_temp.s89_u(1))) x(ro, u) cross join unnest(array['jc_digest_hook_secret()', 'jc_private.digest_hook_secret()', 'jc_digest_hook_failed(null)']) c loop
    perform pg_temp.s89_t('H06 ' || r.ro || ' calls ' || r.c, (coalesce(pg_temp.s89_run(r.ro, r.u, r.c) ->> 'raised', '') like 'permission denied%')::text, 'true');
  end loop;

  -- ================= row 8: late, and twice =================
  delete from jc_digest_alarms where true; delete from jc_digest_mail_events where true;
  -- turned on two hours ago, confirmed an hour ago
  perform pg_temp.s89_t('H10 unsubscribed before that: ' || w.ago, pg_temp.s89_say(null, 1, 'unsubscribed', w.ago) || ' ' || pg_temp.s89_is(1), 'false true on')
     from unnest(array['3 hours', '90 minutes', '61 minutes']::interval[]) w(ago);
  perform pg_temp.s89_t('H11 after it', pg_temp.s89_say(null, 1, 'unsubscribed', '59 minutes'), 'true true');
  perform pg_temp.s89_t('H12 is off', pg_temp.s89_is(1), 'off');
  perform pg_temp.s89_t('H13 the same one again', pg_temp.s89_say(null, 1, 'unsubscribed', '59 minutes'), 'false true');
  perform pg_temp.s89_on(1); update jc_digest_prefs set turned_on_at = now() - interval '20 minutes', confirmed_at = now() - interval '10 minutes' where user_id = pg_temp.s89_u(1);
  perform pg_temp.s89_t('H14 and once more, after turning on again', pg_temp.s89_say(null, 1, 'unsubscribed', '59 minutes') || ' ' || pg_temp.s89_is(1), 'false true on');
  perform pg_temp.s89_t('H15 a new one', pg_temp.s89_say(null, 1, 'unsubscribed', '5 minutes'), 'true true');
  perform pg_temp.s89_t('H16 is off again', pg_temp.s89_is(1), 'off');

  perform pg_temp.s89_t('H20 a bounce', pg_temp.s89_say('b1', 2, 'bounced', '5 minutes'), 'true true');
  perform pg_temp.s89_t('H21 pauses', pg_temp.s89_is(2), 'bounced');
  perform pg_temp.s89_t('H22 the same one again', pg_temp.s89_say('b1', 2, 'bounced', '5 minutes'), 'false true');
  perform pg_temp.s89_t('H23 a report', pg_temp.s89_say('r1', 3, 'reported', '5 minutes'), 'true true');
  perform pg_temp.s89_t('H24 pauses', pg_temp.s89_is(3), 'reported');
  perform pg_temp.s89_t('H25 the same one again', pg_temp.s89_say('r1', 3, 'reported', '5 minutes'), 'false true');
  perform pg_temp.s89_t('H26 each counted once', (select string_agg(id || ' ' || what, ', ' order by id) from jc_digest_mail_events), 'b1 bounced, r1 reported');
  perform pg_temp.s89_t('H27 one report, one alarm, nobody held', pg_temp.s89_alarms() || ' ' || jc_private.digest_held(), 'report? false');
  perform pg_temp.s89_t('H28 nobody else changed', pg_temp.s89_is(4), 'on');

  -- ================= row 9: the alarm =================
  delete from jc_digest_alarms where true;
  -- two at once must take turns. A lock stays until the transaction ends, so first: it isn't there yet
  perform pg_temp.s89_t('H29 not locked yet', pg_temp.s89_locked()::text, '0');
  for r in select * from (values ('0 minutes', 'false'), ('59 minutes', 'false'), ('60 minutes', 'true')) x(ago, want) loop
    perform pg_temp.s89_t('H30 still failing after ' || r.ago, pg_temp.s89_failed(r.ago::interval), r.want);
    perform pg_temp.s89_t('H31 the alarms after ' || r.ago, pg_temp.s89_alarms(), case r.want when 'true' then 'messages?' else '' end);
  end loop;
  perform pg_temp.s89_t('H31b locked while it writes', pg_temp.s89_locked()::text, '1');
  perform pg_temp.s89_t('H31c before it looks for another', (select (position('pg_advisory_xact_lock' in prosrc) between 1 and position('from jc_digest_alarms' in prosrc))::text from pg_proc where proname = 'jc_digest_hook_failed'), 'true');
  perform pg_temp.s89_t('H32 a second the same day', pg_temp.s89_failed('5 hours') || ' ' || pg_temp.s89_srv('jc_digest_hook_failed(null)')::text, 'false false');
  update jc_digest_alarms set told_at = now() where true;
  perform pg_temp.s89_t('H33 told already: still one a day', pg_temp.s89_failed('5 hours'), 'false');
  update jc_digest_alarms set at = at - interval '23 hours 59 minutes' where true;
  perform pg_temp.s89_t('H34 a day less a minute', pg_temp.s89_failed('5 hours'), 'false');
  update jc_digest_alarms set at = at - interval '1 minute' where true;
  perform pg_temp.s89_t('H35 a day later', pg_temp.s89_failed('5 hours'), 'true');
  delete from jc_digest_alarms where true;
  perform pg_temp.s89_t('H36 one that cannot be read: at once', pg_temp.s89_srv('jc_digest_hook_failed(null)')::text, 'true');
  perform pg_temp.s89_t('H37 one row, that says only what and when', (select string_agg(x.key, ' ' order by x.key) from jc_digest_alarms m cross join jsonb_each(to_jsonb(m)) x where x.value <> 'null'), 'at holds id what');
  perform pg_temp.s89_t('H38 it holds nobody', jc_private.digest_held()::text, 'false');
  begin
    update jc_digest_alarms set holds = true where what = 'messages'; raise exception 'FAIL H39 it can hold everyone';
  exception when check_violation then perform pg_temp.s89_t('H39 and never can', 'refused', 'refused'); end;
  -- held by hand: an alarm neither lifts it nor adds to it
  perform jc_private.digest_hold('by_hand'); delete from jc_digest_alarms where what = 'messages';
  perform pg_temp.s89_t('H40 while everyone is held', pg_temp.s89_failed('2 hours'), 'true');
  perform pg_temp.s89_t('H41 the hold is as it was', pg_temp.s89_alarms() || ' ' || jc_private.digest_held(), 'by_hand* messages? true');
  -- the clean-up keeps it until it is told, and a year after that
  update jc_digest_alarms set at = now() - interval '13 months' where what = 'messages'; perform jc_private.records_retention();
  perform pg_temp.s89_t('H42 not told yet: kept', pg_temp.s89_alarms(), 'by_hand* messages?');
  update jc_digest_alarms set told_at = now() - interval '13 months' where what = 'messages'; perform jc_private.records_retention();
  perform pg_temp.s89_t('H43 told over a year ago: gone', pg_temp.s89_alarms(), 'by_hand*');

  -- ================= row 12: nothing went out, and the switch is where it was =================
  perform pg_temp.s89_t('H50 nothing was queued', (select count(*) from net.http_request_queue) - web0 || ' ' || (select count(*) from jc_push_queue) - push0, '0 0');
  perform pg_temp.s89_t('H51 on in no other community than before', (select string_agg(id, ' ' order by id) from jc_communities where digest_on and id <> a), on0);
  perform pg_temp.s89_t('H52 no scheduled job', (select count(*)::text from cron.job where command ~* 'digest_hook'), '0');

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s89.k')::int)::text, true);
  raise notice 's89_digb2_stopping: % checks passed', current_setting('s89.k');
end
$t$;
