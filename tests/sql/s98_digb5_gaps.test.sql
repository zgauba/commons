-- s98 — DIG-b5, part 1: who may still get the digest, asked just before Send (contract docs/plans/DIG-b5-gaps-contract.md rows 1 to 3 and 9).
-- Migration: 20261231150000_digb5_gaps.sql. Own communities (testville98*), never a real one. Nothing is sent.
-- Waiting for a deletion that has begun needs two sessions: tests/sql/probes/digb4_morning.mjs. Here only that both locks are there, and in which order.
do $t$
declare
  a constant text := 'testville98'; b constant text := 'testville98b'; r record; e text; v jsonb; w jsonb; run bigint; i int; on0 text; src text;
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
         perform set_config('s98.k', (coalesce(nullif(current_setting('s98.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-00000098' || lpad(i::text, 4, '0'))::uuid $b$ $f$,
    $f$create function @mail(i int) returns text language sql immutable as $b$ select 'u' || i || chr(64) || 's98.test' $b$ $f$,
    $f$create function @last(p_run bigint, p_lang text) returns text language sql as $b$ select coalesce(v ->> 'raised', coalesce(v ->> 'why', 'go') || ' ' || (v ->> 'ready')) from (select @srv(format('jc_digest_run_last(%s, %L)', p_run, p_lang)) as v) x $b$ $f$,
    $f$create function @open(p_run bigint, p_key text) returns text language sql as $b$ select @srv(format('jc_digest_run_open(%s)', p_run)) ->> p_key $b$ $f$,
    -- sent, failed and nothing new, as the run and the day's counts have them
    $f$create function @counts(p_run bigint) returns text language sql as $b$ select concat_ws(' ', sent, failed, nothing, (select coalesce(sum(n), 0) from jc_digest_counts where what in ('sent', 'failed'))) from jc_digest_runs where id = p_run $b$ $f$,
    $f$create function @states(p_run bigint) returns text language sql as $b$ select string_agg(coalesce(right(contact_id, 1), '-') || ':' || state, ' ' order by contact_id) from jc_digest_run_readers where run_id = p_run $b$ $f$,
    -- eight readers: 1 to 4 in the first community, 5 to 8 in the second; even = Arabic; 3 and 7 weekly. Everything on, no hold, half past nine
    $f$create function @clean() returns void language plpgsql as $b$ declare i int; o interval := date_trunc('second', now() at time zone 'UTC')::time - time '09:30'; begin
         delete from jc_digest_alarms where true; delete from jc_digest_run_readers where true; delete from jc_digest_runs where true; delete from jc_digest_prefs where true; delete from jc_digest_contacts where true; delete from jc_digest_counts where true;
         update jc_communities set digest_on = id like 'testville98%' where digest_on is distinct from (id like 'testville98%');
         update jc_communities set tz = '<s98>' || case when o < interval '0' then '-' else '+' end || to_char(case when o < interval '0' then -o else o end, 'HH24:MI:SS') where id like 'testville98%';
         for i in 1..8 loop
           insert into auth.users (id, email, created_at) values (@u(i), @mail(i), now()) on conflict (id) do nothing;
           insert into jc_accounts (user_id, community_id, display_name) select @u(i), case when i < 5 then 'testville98' else 'testville98b' end, 'S98name' || i where not exists (select 1 from jc_accounts where user_id = @u(i));
           insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp, daily_at)
             select @u(i), community_id, case when i in (3, 7) then 'weekly' else 'daily' end, case when i % 2 = 0 then 'ar' else 'en' end, md5('s98' || i), now() - interval '6 days', now() - interval '5 days', jc_private.digest_fp(@u(i), @mail(i)), now() - interval '2 days' from jc_accounts where user_id = @u(i);
           perform jc_private.digest_contact_save(@u(i), 'r' || i, now());
         end loop;
         update jc_digest_prefs set weekly_on = current_date - 8 where how = 'weekly'; end $b$ $f$,
    -- a run in which all eight are ready and the last check has said yes
    $f$create function @sending() returns bigint language plpgsql as $b$ declare v_run bigint; begin perform @clean();
         insert into jc_digest_runs (day, tz, stage) select (now() at time zone tz)::date, tz, 'sending' from jc_communities where id = 'testville98' returning id into v_run;
         insert into jc_digest_run_readers (run_id, community_id, user_id, contact_id, how, lang, own_day, turn, state, holds, read_at, built_at)
           select v_run, p.community_id, p.user_id, k.contact_id, p.how, p.lang, case when p.how = 'weekly' then (now() at time zone c.tz)::date end, 1, 'ready', true, now(), now() from jc_digest_prefs p join jc_digest_contacts k using (user_id) join jc_communities c on c.id = p.community_id;
         return v_run; end $b$ $f$
  ] loop execute replace(e, '@', 'pg_temp.s98_'); end loop;
  select string_agg(id, ' ' order by id) into on0 from jc_communities where digest_on;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'UTC', '{}' from unnest(array[a, b]) x;

  -- ================= row 9: who may call it =================
  perform pg_temp.s98_t('N01 run by its owner, with a fixed search path and at most 3 seconds'' wait for a lock', (select prosecdef || ' ' || (select string_agg(x, '; ' order by x) from unnest(proconfig) x) from pg_proc where oid = 'public.jc_digest_run_last(bigint,text)'::regprocedure), 'true lock_timeout=3s; search_path=public, pg_temp');
  for r in select unnest(array['anon', 'authenticated']) as ro loop
    perform pg_temp.s98_t('N02 not for ' || r.ro, pg_temp.s98_run(r.ro, null, 'jc_digest_run_last(1, ''en'')') ->> 'raised', 'permission denied for function jc_digest_run_last');
  end loop;
  select regexp_replace(prosrc, '--[^\n]*', '', 'g') into src from pg_proc where oid = 'public.jc_digest_run_last(bigint,text)'::regprocedure;      -- the code, not what its comments say
  perform pg_temp.s98_t('N03 waits for a deletion: the run, the sign-ins, the settings, only then who may still get it', (position('for update' in src) between 1 and position('from auth.users' in src))::text || (position('from auth.users' in src) < position('from jc_digest_prefs' in src)) || (position('from jc_digest_prefs' in src) < position('digest_run_why' in src)) || (select count(*) from regexp_matches(src, 'for key share', 'g')), 'truetruetrue2');
  perform pg_temp.s98_t('N04 lifts no hold, turns no switch, calls nobody, gives no address', (src ~* 'digest_resume|digest_on\s*=|lifted_at|\mnet\.|\mvault\.|\mcron\.|\memail\M|\mexecute\M')::text, 'false');

  -- ================= row 1: a whole community switched off =================
  run := pg_temp.s98_sending();
  perform pg_temp.s98_t('N10 nobody has left: all four of each language, twice the same', concat_ws(' | ', pg_temp.s98_last(run, 'en'), pg_temp.s98_last(run, 'en'), pg_temp.s98_last(run, 'ar')), 'go ["r1", "r3", "r5", "r7"] | go ["r1", "r3", "r5", "r7"] | go ["r2", "r4", "r6", "r8"]');
  update jc_communities set digest_on = false where id = b;
  perform pg_temp.s98_t('N11 the run itself sees nothing: another community is on', coalesce(pg_temp.s98_open(run, 'why'), 'null') || ' ' || pg_temp.s98_open(run, 'ready'), 'null {"ar": ["r2", "r4", "r6", "r8"], "en": ["r1", "r3", "r5", "r7"]}');
  perform pg_temp.s98_t('N12 its English readers are out', pg_temp.s98_last(run, 'en'), 'go ["r1", "r3"]');
  perform pg_temp.s98_t('N13 the Arabic ones not yet: theirs may have been sent already', pg_temp.s98_states(run), '1:ready 2:ready 3:ready 4:ready 5:over 6:ready 7:over 8:ready');
  perform pg_temp.s98_t('N14 still sending, nobody counted', pg_temp.s98_open(run, 'stage') || ' ' || pg_temp.s98_counts(run), 'sending 0 0 0 0');
  perform pg_temp.s98_t('N15 and the Arabic ones', pg_temp.s98_last(run, 'ar'), 'go ["r2", "r4"]');
  foreach e in array array['daily', 'weekly'] loop perform pg_temp.s98_srv(format('jc_digest_run_result(%s, %L, null, ''sent'')', run, e)); end loop;
  perform pg_temp.s98_t('N16 four sent, none failed', pg_temp.s98_open(run, 'stage') || ' ' || pg_temp.s98_counts(run), 'emptying 4 0 0 4');
  perform pg_temp.s98_t('N17 those left out are where they were: the next digest covers this morning, and the second try is kept', (select string_agg(right(user_id::text, 1) || ':' || (daily_at = now() - interval '2 days') || coalesce(' ' || (current_date - weekly_on), ''), ', ' order by user_id) from jc_digest_prefs where community_id = b), '5:true, 6:true, 7:true 8, 8:true');
  perform pg_temp.s98_t('N18 the others moved on', (select string_agg(right(user_id::text, 1) || ':' || case how when 'daily' then daily_at > now() - interval '1 hour' else weekly_on >= current_date - 1 end, ' ' order by user_id) from jc_digest_prefs where community_id = a), '1:true 2:true 3:true 4:true');
  perform pg_temp.s98_t('N19 their text is still to be cleared, all eight', (select count(*)::text from jsonb_array_elements(pg_temp.s98_srv(format('jc_digest_run_emptied(%s, ''[]'')', run)) -> 'left')), '8');

  -- one language has nobody left: the other goes on. Nobody left at all: the sending is over
  run := pg_temp.s98_sending(); update jc_digest_run_readers set lang = case community_id when a then 'en' else 'ar' end where run_id = run; update jc_communities set digest_on = false where id = b;
  perform pg_temp.s98_t('N20 nobody left in Arabic', pg_temp.s98_last(run, 'ar') || ' ' || pg_temp.s98_open(run, 'stage'), 'go [] sending');
  delete from jc_digest_prefs where community_id = a;
  perform pg_temp.s98_t('N21 nobody left at all: on to emptying, or the run would never end', pg_temp.s98_last(run, 'en') || ' ' || pg_temp.s98_open(run, 'stage') || ' ' || pg_temp.s98_counts(run), 'go [] emptying 0 0 0 0');
  perform pg_temp.s98_t('N22 not sending any more', pg_temp.s98_last(run, 'en'), 'stage []');

  -- ================= stops that were there already =================
  run := pg_temp.s98_sending(); perform jc_private.digest_hold('by_hand');
  perform pg_temp.s98_t('N30 held: nobody, and nobody is left out', pg_temp.s98_last(run, 'en') || ' ' || (select count(*) from jc_digest_run_readers where run_id = run and state = 'ready'), 'held [] 8');
  delete from jc_digest_alarms where true; update jc_communities set digest_on = false where id in (a, b);
  perform pg_temp.s98_t('N31 all off: the same', pg_temp.s98_last(run, 'en') || ' ' || (select count(*) from jc_digest_run_readers where run_id = run and state = 'ready'), 'off [] 8');
  update jc_communities set digest_on = true where id in (a, b);
  for e in select unnest(array['de', '', 'EN']) loop perform pg_temp.s98_t('N32 no such language: ' || e, pg_temp.s98_last(run, e), 'BAD_LANG'); end loop;
  perform pg_temp.s98_t('N33 none said', pg_temp.s98_srv(format('jc_digest_run_last(%s, null)', run)) ->> 'raised', 'BAD_LANG');
  perform pg_temp.s98_t('N34 no such run', pg_temp.s98_last(-1, 'en'), 'stage []');
  foreach e in array array['handing', 'emptying'] loop update jc_digest_runs set stage = e where id = run; perform pg_temp.s98_t('N35 while ' || e, pg_temp.s98_last(run, 'en') || ' ' || (select count(*) from jc_digest_run_readers where run_id = run and state = 'ready'), 'stage [] 8'); end loop;

  -- ================= row 3: one person =================
  run := pg_temp.s98_sending(); delete from auth.users where id = pg_temp.s98_u(1);
  perform pg_temp.s98_t('N40 an account deleted for good', pg_temp.s98_last(run, 'en') || ' ' || pg_temp.s98_counts(run), 'go ["r3", "r5", "r7"] 0 0 0 0');
  perform pg_temp.s98_run('authenticated', pg_temp.s98_u(3), 'jc_digest_off()'); perform pg_temp.s98_t('N41 turned off', pg_temp.s98_last(run, 'en'), 'go ["r5", "r7"]');
  update jc_digest_prefs set paused = 'reported' where user_id = pg_temp.s98_u(5); perform pg_temp.s98_t('N42 paused', pg_temp.s98_last(run, 'en'), 'go ["r7"]');
  update jc_digest_prefs set how = 'daily' where user_id = pg_temp.s98_u(7); perform pg_temp.s98_t('N43 Weekly to Daily', pg_temp.s98_last(run, 'en'), 'go []');
  perform jc_private.digest_contact_save(pg_temp.s98_u(2), 'other', now()); perform pg_temp.s98_t('N44 another contact is theirs now', pg_temp.s98_last(run, 'ar'), 'go ["r4", "r6", "r8"]');
  update auth.users set email = 'new' || chr(64) || 's98.test' where id = pg_temp.s98_u(4); perform pg_temp.s98_t('N45 another address: not to the old one', pg_temp.s98_last(run, 'ar'), 'go ["r6", "r8"]');
  delete from jc_accounts where community_id = b; perform pg_temp.s98_t('N46 no longer members: nobody left at all', pg_temp.s98_last(run, 'ar') || ' ' || pg_temp.s98_open(run, 'stage'), 'go [] emptying');

  -- ================= row 2: while Resend is sending =================
  run := pg_temp.s98_sending(); perform pg_temp.s98_t('N50 all on', pg_temp.s98_open(run, 'off'), '[]');
  perform pg_temp.s98_run('authenticated', pg_temp.s98_u(1), 'jc_digest_off()'); delete from auth.users where id = pg_temp.s98_u(6); perform pg_temp.s98_t('N51 one Off and one deleted account stop nobody else''s', pg_temp.s98_open(run, 'off'), '[]');
  update jc_communities set digest_on = false where id = b; perform pg_temp.s98_t('N52 a community off: both its languages, who was sent to stays', pg_temp.s98_open(run, 'off') || ' ' || pg_temp.s98_open(run, 'ready'), '["ar", "en"] {"ar": ["r2", "r4", "r6", "r8"], "en": ["r1", "r3", "r5", "r7"]}');
  update jc_digest_run_readers set state = 'over' where run_id = run and community_id = b and lang = 'en'; perform pg_temp.s98_t('N53 only where it still has readers', pg_temp.s98_open(run, 'off'), '["ar"]');
  perform pg_temp.s98_t('N54 no such run', pg_temp.s98_srv('jc_digest_run_open(-1)')::text, null);

  -- ================= the switch is where it was =================
  delete from jc_digest_run_readers where true; delete from jc_digest_runs where true; delete from jc_digest_alarms where true; delete from jc_digest_contacts where true; delete from jc_digest_counts where true;
  delete from auth.users where id::text like '00000000-0000-4000-8000-00000098%'; delete from jc_communities where id in (a, b);
  update jc_communities set digest_on = id = any (string_to_array(coalesce(on0, ''), ' ')) where digest_on is distinct from (id = any (string_to_array(coalesce(on0, ''), ' ')));
  perform pg_temp.s98_t('N60 on in no other community than before', (select string_agg(id, ' ' order by id) from jc_communities where digest_on), on0); perform jc_private.digest_hold('by_hand');

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s98.k')::int)::text, true);
  raise notice 's98_digb5_gaps: % checks passed', current_setting('s98.k');
end
$t$;
