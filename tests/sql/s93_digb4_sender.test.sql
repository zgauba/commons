-- s93 — DIG-b4a: one start at a time, when the sender is called, deletions, the daily check, places up to 950 (contract docs/plans/DIG-b4-contract.md rows 1–3, 5–9, 12, 13, 21).
-- Migration: 20261231110000_digb4_sender.sql. Own communities (testville93*), never a real one. Nothing is sent: web calls are only queued on the copy.
-- now() never moves inside the transaction: stored times are moved instead, and the communities' time zone (s93_clock).
do $t$
declare
  a constant text := 'testville93'; b constant text := 'testville93b';
  inner5 constant text[] := array['digest_places', 'digest_check_on', 'digest_work', 'digest_check_now', 'digest_unsubscribe'];
  srv7 constant text[] := array['jc_digest_work_take', 'jc_digest_work_done', 'jc_digest_run_open', 'jc_digest_alarm', 'jc_digest_checked', 'jc_digest_unsubscribed', 'jc_digest_strangers'];
  r record; v jsonb; w jsonb; e text; n int; k0 bigint; run bigint; on0 text; i int; day0 constant date := (now() at time zone 'UTC')::date;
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
         perform set_config('s93.k', (coalesce(nullif(current_setting('s93.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-00000093' || lpad(i::text, 4, '0'))::uuid $b$ $f$,
    $f$create function @mail(i int) returns text language sql immutable as $b$ select 'u' || i || chr(64) || 's93.test' $b$ $f$,
    -- the local time in both communities, on today's UTC date; runs and notes move along
    $f$create function @clock(t time) returns void language plpgsql as $b$ declare o interval := date_trunc('second', now() at time zone 'UTC')::time - t; z text; old text := (select tz from jc_communities where id = 'testville93'); begin
         z := '<s93>' || case when o < interval '0' then '-' else '+' end || to_char(case when o < interval '0' then -o else o end, 'HH24:MI:SS');
         update jc_communities set tz = z where id like 'testville93%'; update jc_digest_runs set tz = z where tz = old; update jc_digest_mornings set tz = z where tz = old; end $b$ $f$,
    $f$create function @member(i int, p_c text) returns void language plpgsql as $b$ begin
         insert into auth.users (id, email, created_at) values (@u(i), @mail(i), now()); insert into jc_accounts (user_id, community_id, display_name) values (@u(i), p_c, 'S93name' || i); end $b$ $f$,
    -- a daily reader, confirmed 5 days ago; the lower i the earlier
    $f$create function @reader(i int) returns void language sql as $b$
         insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
         select @u(i), community_id, 'daily', case when i % 2 = 0 then 'ar' else 'en' end, md5('s93' || i), now() - interval '6 days', now() - interval '5 days' + i * interval '1 minute', jc_private.digest_fp(@u(i), @mail(i)) from jc_accounts where user_id = @u(i) $b$ $f$,
    -- off a moment ago and confirmed again since: later than any contact made with @contact
    $f$create function @again(i int) returns void language plpgsql as $b$ begin perform @reader(i); update jc_digest_prefs set confirmed_at = now() - interval '1 minute' where user_id = @u(i); end $b$ $f$,
    -- their contact at Resend 'c<i>', made that long ago
    $f$create function @contact(i int, p_ago interval default '1 day', p_id text default null) returns void language sql as $b$ select jc_private.digest_contact_save(@u(i), coalesce(p_id, 'c' || i), now() - p_ago) $b$ $f$,
    $f$create function @off(i int) returns void language sql as $b$ select @run('authenticated', @u(i), 'jc_digest_off()') $b$ $f$,
    -- everything quiet: both communities on, no hold, the daily check just done, 09:30
    $f$create function @clean() returns void language plpgsql as $b$ begin
         delete from jc_digest_alarms where true; delete from jc_digest_mail_events where true; delete from jc_digest_asks where true; delete from jc_digest_run_readers where true; delete from jc_digest_runs where true;
         delete from jc_digest_prefs where true; delete from jc_digest_contacts where true; delete from jc_digest_mornings where true; delete from jc_digest_counts where true; delete from jc_push_queue where kind = 'digest_alarm';
         update jc_communities set digest_on = id like 'testville93%' where digest_on is distinct from (id like 'testville93%');
         update jc_digest_watch set day = null, ours = 0, theirs = 0, ran_at = now(), woke_at = null, codes_from = null, lease = null, lease_until = null, check_since = now(), check_tried_at = null, checked_at = now(), check_done_at = now(), strangers_left = 0, refused_why = null;
         perform @clock('09:30'); end $b$ $f$,
    $f$create function @web() returns bigint language sql as $b$ select count(*) from net.http_request_queue where url like '%/jc-email-send' $b$ $f$,
    -- how many calls the minute job makes now
    $f$create function @calls() returns bigint language plpgsql as $b$ declare n bigint := @web(); begin update jc_digest_watch set woke_at = null; perform jc_private.digest_minute(); return @web() - n; end $b$ $f$,
    $f$create function @alarms() returns text language sql as $b$ select coalesce(string_agg(what || case when holds then '*' else '' end, ' ' order by id), '') from jc_digest_alarms $b$ $f$,
    $f$create function @ids() returns text language sql as $b$ select coalesce(string_agg(contact_id, ' ' order by contact_id), '') from jc_digest_contacts $b$ $f$,
    $f$create function @due() returns text language sql as $b$ select coalesce(string_agg(x, ' ' order by x), '') from jsonb_array_elements_text(@srv('jc_digest_contacts_due(100)')) x $b$ $f$,
    $f$create function @done(p_id text, p_result text) returns text language sql as $b$ select @srv(format('jc_digest_contacts_done(%L)', jsonb_build_array(jsonb_build_object('id', p_id, 'result', p_result)))) #>> '{}' $b$ $f$,
    -- which duties a start is given, or 'nothing'; the lease is handed back
    $f$create function @duties() returns text language plpgsql as $b$ declare v jsonb := @srv('jc_digest_work_take()'); begin
         perform @srv(format('jc_digest_work_done(%L)', v ->> 'lease')); update jc_digest_watch set check_tried_at = null where v is not null;
         return coalesce((select string_agg(x || case when x = 'run' then ':' || (v -> 'run' ->> 'stage') else '' end, ' ' order by x) from jsonb_object_keys(v) x where x not in ('lease', 'at', 'since')), 'nothing'); end $b$ $f$,
    $f$create function @checked(p_ids text[], p_at timestamptz default now(), p_left int default 0) returns text language sql as $b$ select coalesce(v ->> 'raised', v #>> '{}') from (select @srv(format('jc_digest_checked(%L, %L, %L)', p_at, p_ids, p_left)) as v) x $b$ $f$,
    -- functions, not subqueries: a subquery is read before the calls beside it have done anything
    $f$create function @readers() returns text language sql as $b$ select string_agg(right(user_id::text, 1), ' ' order by user_id) from jc_digest_prefs $b$ $f$,
    $f$create function @checked_ago() returns text language sql as $b$ select (now() - checked_at)::text from jc_digest_watch $b$ $f$,
    $f$create function @open(p_run bigint) returns jsonb language sql as $b$ select @srv(format('jc_digest_run_open(%s)', p_run)) $b$ $f$,
    $f$create function @alarm(p_what text) returns text language sql as $b$ select @srv(format('jc_digest_alarm(%L)', p_what)) ->> 'raised' $b$ $f$,
    $f$create function @queued(i int) returns text language sql as $b$ select coalesce(@run('authenticated', @u(i), 'jc_digest_get()') ->> 'queued', 'no') $b$ $f$,
    -- the watch has noted that readers are due this morning
    $f$create function @morning() returns void language sql as $b$ insert into jc_digest_mornings (tz, day) select tz, (now() at time zone tz)::date from jc_communities where id = 'testville93' $b$ $f$,
    $f$create function @lease(p interval) returns void language sql as $b$ update jc_digest_watch set lease = gen_random_uuid(), lease_until = now() + p $b$ $f$,
    $f$create function @arun(p_stage text) returns void language sql as $b$ insert into jc_digest_runs (day, tz, stage) values (current_date, 'x', p_stage) $b$ $f$,
    $f$create function @lost(p_tried interval default null) returns void language sql as $b$ insert into jc_digest_contacts (contact_id, waiting_since, tried_at) values ('lost', now(), now() - p_tried) $b$ $f$,
    $f$create function @wish() returns void language plpgsql as $b$ begin perform @reader(1);
         update jc_digest_prefs set confirmed_at = null, confirmed_fp = null where true;      -- on its own: a new confirmation clears the wish
         update jc_digest_prefs set code_ask_id = gen_random_uuid(), code_ask_state = 'waiting', code_ask_at = now(), code_ask_moved = now() where true; end $b$ $f$,
    -- a reader with a contact, who has just turned off: nobody has noticed yet
    $f$create function @gone() returns void language plpgsql as $b$ begin perform @reader(1); perform @contact(1); perform @off(1); end $b$ $f$
  ] loop
    execute replace(e, '@', 'pg_temp.s93_');
  end loop;
  select string_agg(id, ' ' order by id) into on0 from jc_communities where digest_on;

  -- ================= row 13: who may call what =================
  -- how many functions there are and who may call each: s85 D03, D28
  perform pg_temp.s93_t('K03 run by their owner, with a fixed search path', (select count(*)::text from pg_proc where proname = any (inner5 || srv7) and prosecdef and exists (select 1 from unnest(proconfig) x where x like 'search\_path=%')), '12');
  for r in select c, ro from unnest(array['lease', 'lease_until', 'check_since', 'check_tried_at', 'checked_at', 'check_done_at', 'strangers_left', 'refused_why']) c cross join unnest(array['anon', 'authenticated', 'service_role']) ro loop
    perform pg_temp.s93_t('K04 ' || r.ro || ' and ' || r.c, has_column_privilege(r.ro, 'public.jc_digest_watch', r.c, 'select,insert,update')::text, 'false');
  end loop;
  perform pg_temp.s93_t('K05 none lifts a hold, turns a switch, calls out or reads an address', (select string_agg(proname, ' ') from pg_proc where proname = any (inner5 || srv7) and prosrc ~* 'digest_resume|set digest_on|lifted_at|\mnet\.|\mvault\.|\mcron\.|\memail\M|auth\.users|\mexecute\M'), null);

  -- ================= people =================
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'UTC', '{"events":{"enabled":true},"pets":{"enabled":true},"community":{"enabled":true}}' from unnest(array[a, b]) x;
  insert into jc_villages (community_id, key, name_en) values (a, 'north', 'North');
  for i in 1..5 loop perform pg_temp.s93_member(i, a); end loop;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values (a, 'north', 'villa', 'S93-1');      -- without a home there is nothing to read
  insert into jc_home_members (user_id, community_id, home_id, via, joined_at) select pg_temp.s93_u(x), a, (select id from jc_homes where community_id = a and number_raw = 'S93-1'), 'claim', now() - interval '20 days' from generate_series(1, 5) x;
  delete from vault.secrets where name = 'jc_resend_digest_key';               -- rolled back with the run

  -- ================= rows 1 and 2: each reason alone, and just before its time, without the key and with it. row 5: what a start may delete =================
  for n in 1..2 loop                                                           -- 1: without the key, one of each kind: never a call
    if n = 2 then perform vault.create_secret('S93-placeholder', 'jc_resend_digest_key'); end if;
    for r in select * from (values
      (1, 'nothing to do', 'select 1', 0, 'nothing'),
      (2, 'all off, no contacts, never checked', 'update jc_communities set digest_on = false where true; update jc_digest_watch set checked_at = null', 0, 'nothing'),
      (3, 'a code', 'select @wish()', 1, 'nothing'),
      (4, 'a code, somebody at work', 'select @wish(), @lease(''1 minute'')', 1, 'nothing'),
      (10, 'a run hands over', 'select @arun(''handing'')', 1, 'run:handing'),
      (11, 'a run sends', 'select @arun(''sending'')', 1, 'run:sending'),
      (12, 'a run empties', 'select @arun(''emptying'')', 1, 'run:emptying'),
      (13, 'a run is done', 'select @arun(''done'')', 0, 'nothing'),
      (14, 'a run, somebody at work', 'select @arun(''handing''), @lease(''1 second'')', 0, 'nothing'),
      (15, 'a run, held', 'select @arun(''emptying''); select jc_private.digest_hold(''by_hand'')', 1, 'run:emptying'),
      (20, 'a contact that is wanted', 'select @reader(1), @contact(1)', 0, 'nothing'),
      (21, 'its reader has just turned off, nobody has noticed', 'select @gone()', 1, 'delete'),
      (22, 'the same, held', 'select @gone(); select jc_private.digest_hold(''by_hand'')', 1, 'delete'),
      (23, 'the same, somebody at work', 'select @gone(), @lease(''1 second'')', 0, 'nothing'),
      (24, 'the same, that lease is over', 'select @gone(), @lease(''0'')', 1, 'delete'),
      (25, 'a deletion failed 9:59 ago', 'select @lost(''9 minutes 59 seconds'')', 0, 'nothing'),
      (26, 'a deletion failed 10:00 ago', 'select @lost(''10 minutes'')', 1, 'delete'),
      (27, 'to delete, a run hands over', 'select @lost(), @arun(''handing'')', 1, 'run:handing'),
      (28, 'to delete, a run sends', 'select @lost(), @arun(''sending'')', 1, 'run:sending'),
      (29, 'to delete, a run empties', 'select @lost(), @arun(''emptying'')', 1, 'delete run:emptying'),
      (30, 'checked 23:59 ago', 'update jc_digest_watch set checked_at = now() - interval ''23 hours 59 minutes''', 0, 'nothing'),
      (31, 'checked 24 hours ago', 'update jc_digest_watch set checked_at = now() - interval ''24 hours''', 1, 'check'),
      (32, 'never checked', 'update jc_digest_watch set checked_at = null', 1, 'check'),
      (33, 'the check broke off 59 minutes ago', 'update jc_digest_watch set checked_at = null, check_tried_at = now() - interval ''59 minutes''', 0, 'nothing'),
      (34, 'the check broke off an hour ago', 'update jc_digest_watch set checked_at = null, check_tried_at = now() - interval ''1 hour''', 1, 'check'),
      (35, 'the check is due, and a run is open', 'update jc_digest_watch set checked_at = null; select @arun(''emptying'')', 1, 'run:emptying'),
      (36, 'the check is due, somebody at work', 'update jc_digest_watch set checked_at = null; select @lease(''1 second'')', 0, 'nothing'),
      (37, 'the check is due, all off, one contact left', 'select @lost(''1 minute''); update jc_communities set digest_on = false where true; update jc_digest_watch set checked_at = null', 1, 'check'),
      (40, 'a morning, 08:59:59', 'select @morning(), @clock(''08:59:59'')', 0, 'nothing'),
      (41, 'a morning, 09:00', 'select @morning(), @clock(''09:00:00'')', 1, 'morning'),
      (42, 'a morning, just before 12:00', 'select @morning(), @clock(''11:59:58'')', 1, 'morning'),
      (43, 'a morning, 12:00', 'select @morning(), @clock(''12:00:00'')', 0, 'nothing'),
      (44, 'a morning, held', 'select @morning(); select jc_private.digest_hold(''by_hand'')', 0, 'nothing'),
      (45, 'a morning that had its run', 'select @morning(); insert into jc_digest_runs (day, tz, stage) select day, tz, ''done'' from jc_digest_mornings', 0, 'nothing'),
      (46, 'a morning, switched off since', 'select @morning(); update jc_communities set digest_on = false where true', 0, 'nothing'),
      (47, 'yesterday''s morning', 'select @morning(); update jc_digest_mornings set day = day - 1 where true', 0, 'nothing'),
      (48, 'a morning, somebody at work', 'select @morning(), @lease(''1 second'')', 0, 'nothing')
    ) x(o, label, what, calls, duties) where n = 2 or o in (3, 10, 21, 31, 41) order by o loop
      perform pg_temp.s93_clean(); execute replace(r.what, '@', 'pg_temp.s93_');
      perform pg_temp.s93_t(case n when 1 then 'K10 without the key: ' else 'K11 with it: ' end || r.label, pg_temp.s93_calls()::text, case when n = 1 then '0' else r.calls::text end);
      if n = 2 then perform pg_temp.s93_t('K12 what a start is told: ' || r.label, pg_temp.s93_duties(), r.duties); end if;
    end loop;
  end loop;
  perform pg_temp.s93_clean(); perform pg_temp.s93_lost(); k0 := pg_temp.s93_web();
  for i in 1..3 loop perform jc_private.digest_minute(); end loop; perform pg_temp.s93_t('K13 the job three times in one moment: one call', (pg_temp.s93_web() - k0)::text, '1');
  -- an error in the part about the check doesn't stop the call
  perform pg_temp.s93_clean(); perform pg_temp.s93_lost(); update jc_digest_watch set check_since = now() - interval '9 days', checked_at = now() - interval '4 days';
  alter table jc_digest_alarms add constraint s93_no check (what <> 'check') not valid; perform pg_temp.s93_t('K14 the alarm can''t be written: the call is made all the same', pg_temp.s93_calls() || pg_temp.s93_alarms(), '1'); alter table jc_digest_alarms drop constraint s93_no;

  -- an error in finding out what there is to do: the two parts before it stand, and a code is called for all the same
  perform pg_temp.s93_clean(); perform pg_temp.s93_wish(); update jc_digest_prefs set code_ask_at = now() - interval '11 minutes' where true; update jc_digest_watch set check_since = now() - interval '9 days', checked_at = now() - interval '4 days';
  alter table jc_digest_mornings rename to jc_digest_mornings_s93; n := pg_temp.s93_calls(); perform pg_temp.s93_t('K15 no call, and the missed code and the check are told', n || ' ' || pg_temp.s93_alarms(), '0 code_lost check');
  update jc_digest_prefs set code_ask_state = 'waiting', code_ask_at = now() where true; perform pg_temp.s93_t('K16 a new wish: called', pg_temp.s93_calls()::text, '1'); alter table jc_digest_mornings_s93 rename to jc_digest_mornings;
  -- both errors above are said in the log, with the kind of error only. The words are read from the source: a test can't hear a warning
  perform pg_temp.s93_t('K19 what the minute job says when a part breaks', (select string_agg(m[1], ' / ') from pg_proc p, regexp_matches(p.prosrc, 'exception when others then raise warning ([^;]*);', 'g') m where p.oid = 'jc_private.digest_minute()'::regprocedure),
    '''digest_minute: the daily check, error %'', sqlstate / ''digest_minute: calling the sender, error %'', sqlstate');
  -- refused: once an hour, until it is lifted. s93_calls would clear the time of the last call
  for r in select * from (values ('59 minutes ago', 'key', '59 minutes', '', 0), ('an hour ago', 'key', '1 hour', '', 1), ('too many contacts: deleting is the cure', 'limit', '1 minute', '', 1), ('asked for by hand', 'key', '1 minute', 'select jc_private.digest_check_now()', 1),
      ('lifted', 'key', '1 minute', 'select jc_private.digest_resume()', 1), ('too many contacts first, then the key', 'limit', '1 minute', 'select public.jc_digest_refused(''key'')', 0), ('the key first, then too many contacts', 'key', '1 minute', 'select public.jc_digest_refused(''limit'')', 1),
      ('a start since that wasn''t refused', 'key', '1 minute', 'select pg_temp.s93_duties()', 1), ('a start since, refused too', 'key', '1 minute', 'select pg_temp.s93_duties(); select public.jc_digest_refused(''what'')', 0), ('held by hand before', 'key', '1 minute', 'select jc_private.digest_resume(); delete from jc_digest_alarms; select jc_private.digest_hold(''by_hand''); select public.jc_digest_refused(''key'')', 0)) x(label, why, ago, then_do, calls) loop
    perform pg_temp.s93_clean(); perform pg_temp.s93_lost(); perform pg_temp.s93_srv(format('jc_digest_refused(%L)', r.why)); update jc_digest_watch set woke_at = now() - r.ago::interval;
    if r.then_do <> '' then execute r.then_do; end if;
    k0 := pg_temp.s93_web(); perform jc_private.digest_minute(); perform pg_temp.s93_t('K17 refused, called ' || r.label, (pg_temp.s93_web() - k0)::text, r.calls::text);
    perform pg_temp.s93_t('K18 one alarm: ' || r.label, (select count(*)::text from jc_digest_alarms where what = 'refused'), '1');
  end loop;

  -- ================= row 3: one at a time =================
  perform pg_temp.s93_clean(); perform pg_temp.s93_lost(); update jc_digest_watch set checked_at = now() - interval '25 hours';
  v := pg_temp.s93_srv('jc_digest_work_take()');
  perform pg_temp.s93_t('K20 the first gets it', (select string_agg(k, ' ' order by k) from jsonb_object_keys(v) k) || ' ' || ((v ->> 'at')::timestamptz = now()) || ' ' || ((v ->> 'since')::timestamptz = now() - interval '25 hours'), 'at check delete lease since true true');
  perform pg_temp.s93_t('K21 the second doesn''t', pg_temp.s93_srv('jc_digest_work_take()')::text, null);
  update jc_digest_watch set lease_until = lease_until - interval '2 minutes 59 seconds', check_tried_at = null;
  perform pg_temp.s93_t('K22 nor after 2:59', pg_temp.s93_srv('jc_digest_work_take()')::text, null);
  update jc_digest_watch set lease_until = lease_until - interval '2 seconds';
  w := pg_temp.s93_srv('jc_digest_work_take()');
  perform pg_temp.s93_t('K23 after 3:01, with a number of its own', (w ->> 'lease' <> v ->> 'lease')::text, 'true');
  perform pg_temp.s93_t('K24 the late one can''t hand it back', (pg_temp.s93_srv(format('jc_digest_work_done(%L)', v ->> 'lease')) #>> '{}') || ' ' || coalesce(pg_temp.s93_srv('jc_digest_work_take()')::text, 'nothing'), 'false nothing');
  perform pg_temp.s93_t('K25 nor can one without a number', pg_temp.s93_srv('jc_digest_work_done(null)') #>> '{}', 'false');
  perform pg_temp.s93_t('K26 its holder can, once', (pg_temp.s93_srv(format('jc_digest_work_done(%L)', w ->> 'lease')) #>> '{}') || ' ' || (pg_temp.s93_srv(format('jc_digest_work_done(%L)', w ->> 'lease')) #>> '{}'), 'true false');
  perform pg_temp.s93_t('K27 then the next one; the check was tried a moment ago', pg_temp.s93_duties(), 'delete');
  -- two real sessions aren't tried: read from the source, as J52 does
  perform pg_temp.s93_t('K28 locked before the look', (select (position('for update' in prosrc) between 1 and position('lease_until > now()' in prosrc))::text from pg_proc where proname = 'jc_digest_work_take'), 'true');
  perform pg_temp.s93_clean(); perform pg_temp.s93_reader(1); update jc_digest_prefs set confirmed_at = null, confirmed_fp = null where true; perform pg_temp.s93_lost();
  perform pg_temp.s93_srv('jc_digest_work_take()'); perform pg_temp.s93_run('authenticated', pg_temp.s93_u(1), 'jc_digest_code_ask()');
  perform pg_temp.s93_t('K29 a code goes out while another start holds it', pg_temp.s93_srv('jc_digest_code_take()') ->> 'address', pg_temp.s93_mail(1));

  -- ================= row 6: off and on again; each time Resend gives the new contact the old id =================
  insert into jc_events (community_id, slug, title_en, starts_at, status, signups_open, kind, venue_name_en, venue_lat, venue_lng, signups_opened_at) values (a, 's93', 'S93 event', now() + interval '20 days', 'live', true, 'venue', 'Lawn', 24.5, 54.4, now() - interval '1 day');
  for n in 1..3 loop
    perform pg_temp.s93_clean(); perform pg_temp.s93_reader(1); perform pg_temp.s93_contact(1, '1 day', 'same');
    if n = 1 then                                                              -- before the old one is deleted
      perform pg_temp.s93_off(1); perform pg_temp.s93_again(1);
      perform pg_temp.s93_t('K30 confirmed again: the old one still goes', pg_temp.s93_duties() || ' ' || pg_temp.s93_due(), 'delete same');
      perform pg_temp.s93_t('K31 deleted', pg_temp.s93_done('same', 'deleted') || pg_temp.s93_ids(), '1');
    elsif n = 2 then                                                           -- its deletion had failed
      perform pg_temp.s93_off(1); perform pg_temp.s93_due(); perform pg_temp.s93_done('same', 'failed'); perform pg_temp.s93_again(1);
      perform pg_temp.s93_t('K32 failed: not for 10 minutes, and it stays on the list', pg_temp.s93_duties() || ' ' || pg_temp.s93_ids(), 'nothing same');
      update jc_digest_contacts set tried_at = tried_at - interval '10 minutes' where true;
      perform pg_temp.s93_t('K33 then again', pg_temp.s93_due() || ' ' || pg_temp.s93_done('same', 'not_found') || pg_temp.s93_ids(), 'same 1');
    else                                                                       -- the community off and on in that minute
      update jc_communities set digest_on = false where id = a; perform pg_temp.s93_t('K34 switched off: to delete', pg_temp.s93_due(), 'same'); update jc_communities set digest_on = true where id = a;
      perform pg_temp.s93_t('K35 on again before the answer came: Commons keeps the id, nothing waits', pg_temp.s93_done('same', 'deleted') || ' ' || pg_temp.s93_ids() || ' ' || pg_temp.s93_duties(), '0 same nothing');
    end if;
    run := (pg_temp.s93_srv('jc_digest_run_start()') ->> 'run')::bigint; v := pg_temp.s93_srv(format('jc_digest_run_give(%s, 50)', run)) -> 'readers' -> 0;
    perform pg_temp.s93_t('K36 handed over, ' || n, v ->> 'address', pg_temp.s93_mail(1));
    perform pg_temp.s93_srv(format('jc_digest_run_answers(%s, %L)', run, jsonb_build_array(jsonb_build_object('id', v ->> 'id', 'result', 'ready', 'contact', 'same'))));
    perform pg_temp.s93_t('K37 the old id again: theirs, ready, not to be deleted, ' || n, (select string_agg(concat_ws(' ', user_id = pg_temp.s93_u(1), waiting_since is null, made_at > now() - interval '1 minute'), ', ') from jc_digest_contacts) || ' ' || (select string_agg(state, ' ') from jc_digest_run_readers) || pg_temp.s93_due(), 't t t ready');
  end loop;
  -- a hand-over in the middle of it: the old id while the old contact still waits
  perform pg_temp.s93_clean(); perform pg_temp.s93_reader(1); perform pg_temp.s93_contact(1, '1 day', 'same'); perform pg_temp.s93_off(1); perform pg_temp.s93_again(1);
  run := (pg_temp.s93_srv('jc_digest_run_start()') ->> 'run')::bigint; perform pg_temp.s93_t('K38 once a run is open the old one isn''t deleted any more', pg_temp.s93_duties(), 'run:handing');

  -- ================= what the run (b4b) will ask: row 17 who is ready, row 21 what still waits =================
  perform pg_temp.s93_clean(); for i in 1..5 loop perform pg_temp.s93_reader(i); end loop;
  run := (pg_temp.s93_srv('jc_digest_run_start()') ->> 'run')::bigint; v := pg_temp.s93_srv(format('jc_digest_run_give(%s, 50)', run)) -> 'readers';
  perform pg_temp.s93_srv(format('jc_digest_run_answers(%s, %L)', run, (select jsonb_agg(jsonb_build_object('id', x ->> 'id', 'result', case when x ->> 'address' = pg_temp.s93_mail(5) then 'failed' else 'ready' end, 'contact', 'r' || substr(x ->> 'address', 2, 1))) from jsonb_array_elements(v) x)));
  w := pg_temp.s93_open(run);
  perform pg_temp.s93_t('K40 who is ready, per language; not the one that failed', (w -> 'ready')::text, '{"ar": ["r2", "r4"], "en": ["r1", "r3"]}');
  perform pg_temp.s93_t('K41 stage, day, nothing against it, nothing to delete', concat_ws(' ', w ->> 'stage', (w ->> 'day')::date = (select (now() at time zone tz)::date from jc_communities where id = a), w -> 'why', w ->> 'to_delete'), 'handing t null 0');
  perform pg_temp.s93_srv('jc_digest_contacts_seen(''{r1,r2,lost}'')');
  perform pg_temp.s93_t('K42 a contact nobody knew: one waits', pg_temp.s93_open(run) ->> 'to_delete', '1');
  update jc_digest_runs set stage = 'emptying' where id = run; perform pg_temp.s93_t('K43 it is deleted while the run empties', pg_temp.s93_duties() || ' ' || pg_temp.s93_due(), 'delete run:emptying lost');
  perform pg_temp.s93_done('lost', 'failed'); perform pg_temp.s93_t('K44 failed: not offered for 10 minutes, but it still counts', pg_temp.s93_due() || '|' || (pg_temp.s93_open(run) ->> 'to_delete'), '|1');
  update jc_digest_contacts set tried_at = now() - interval '10 minutes' where contact_id = 'lost'; perform pg_temp.s93_due(); perform pg_temp.s93_done('lost', 'deleted'); perform pg_temp.s93_t('K45 gone', pg_temp.s93_open(run) ->> 'to_delete', '0');
  insert into jc_digest_contacts (contact_id, waiting_since) values ('older', now() - interval '1 hour'); perform pg_temp.s93_t('K46 one from before the run doesn''t hold it up', pg_temp.s93_open(run) ->> 'to_delete', '0');
  perform pg_temp.s93_done('older', 'failed'); perform pg_temp.s93_srv('jc_digest_contacts_seen(''{r1,older}'')');
  perform pg_temp.s93_t('K52 but the full list shows it again: the run may have written to it, its answer lost. It counts, also just after a failure', pg_temp.s93_open(run) ->> 'to_delete', '1');
  perform pg_temp.s93_t('K53 the 3 days of "stuck" go on counting', (select (waiting_since = now() - interval '1 hour')::text from jc_digest_contacts where contact_id = 'older'), 'true');
  perform pg_temp.s93_t('K54 a contact that is wanted isn''t marked', (select coalesce(seen_at::text, 'no') from jc_digest_contacts where contact_id = 'r1'), 'no');
  perform jc_private.digest_hold('by_hand'); perform pg_temp.s93_t('K47 held', pg_temp.s93_open(run) ->> 'why', 'held');
  delete from jc_digest_alarms where true; update jc_communities set digest_on = false where true; perform pg_temp.s93_t('K48 switched off', pg_temp.s93_open(run) ->> 'why', 'off');
  update jc_communities set digest_on = true where id in (a, b); perform pg_temp.s93_clock('12:00:00'); perform pg_temp.s93_t('K49 too late', pg_temp.s93_open(run) ->> 'why', 'late');
  perform pg_temp.s93_t('K50 no such run', pg_temp.s93_open(-1)::text, null);

  -- ================= row 7: the daily check =================
  perform pg_temp.s93_clean(); for i in 1..4 loop perform pg_temp.s93_reader(i); perform pg_temp.s93_contact(i); end loop;
  perform pg_temp.s93_off(3); update jc_digest_watch set checked_at = now() - interval '2 days';
  perform pg_temp.s93_t('K60 known ones stay, unknown ones go on the list, given twice or not', (pg_temp.s93_srv('jc_digest_contacts_seen(''{c1,c2,c4,x1,x2,x1}'')') #>> '{}') || ' ' || pg_temp.s93_due(), '2 c3 x1 x2');
  perform pg_temp.s93_t('K61 unsubscribed at Resend: turned off here. Given twice: once. A stranger, somebody already off, an id nobody knows: nothing', pg_temp.s93_checked('{c1,c1,c3,x1,never}') || ' ' || pg_temp.s93_readers(), '1 2 4');
  perform pg_temp.s93_t('K62 their contact is to be deleted now', pg_temp.s93_due(), 'c1 c3 x1 x2');
  perform pg_temp.s93_t('K63 the check has worked', pg_temp.s93_checked_ago(), '00:00:00');
  perform pg_temp.s93_off(2); perform pg_temp.s93_again(2);
  perform pg_temp.s93_t('K64 back since: the mark is on the contact from before', pg_temp.s93_checked('{c2}') || ' ' || pg_temp.s93_readers(), '0 2 4');
  perform pg_temp.s93_due(); perform pg_temp.s93_done('c2', 'deleted'); perform pg_temp.s93_contact(2, '0');
  perform pg_temp.s93_t('K65 the same id, made after the list was asked for', pg_temp.s93_checked('{c2}', now() - interval '1 second') || pg_temp.s93_checked('{c2}') || ' ' || pg_temp.s93_readers(), '00 2 4');
  update jc_digest_contacts set made_at = now() - interval '2 seconds' where contact_id = 'c2';
  perform pg_temp.s93_t('K66 made before it: their own wish', pg_temp.s93_checked('{c2}', now() - interval '1 second') || ' ' || pg_temp.s93_readers() || ' ' || pg_temp.s93_checked_ago(), '1 4 00:00:01');
  update jc_digest_prefs set confirmed_at = now() - interval '1 minute' where user_id = pg_temp.s93_u(4);
  perform pg_temp.s93_t('K74 confirmed anew, with another address say, without having turned off: the mark is older', pg_temp.s93_checked('{c4}') || ' ' || pg_temp.s93_readers(), '0 4');
  update jc_digest_prefs set confirmed_at = now() - interval '5 days' where user_id = pg_temp.s93_u(4); update jc_communities set digest_on = false where true;
  perform pg_temp.s93_t('K75 their community is off, the contact about to be deleted: still their wish. Twice: once', pg_temp.s93_due() || ' | ' || (pg_temp.s93_srv('jc_digest_unsubscribed(''{c4}'')') #>> '{}') || (pg_temp.s93_srv('jc_digest_unsubscribed(''{c4,x1,never}'')') #>> '{}') || coalesce(pg_temp.s93_readers(), ' nobody'), 'c1 c2 c3 c4 x1 x2 | 10 nobody');
  perform pg_temp.s93_t('K76 not a list of ids', pg_temp.s93_srv('jc_digest_unsubscribed(''{"a b"}'')') ->> 'raised', 'BAD_RESULTS');
  perform pg_temp.s93_t('K77 how many are strangers; asking puts none on the list', (pg_temp.s93_srv('jc_digest_strangers(''{c1,x1,y1,y2,y1}'')') #>> '{}') || ' ' || (pg_temp.s93_srv('jc_digest_strangers(''{y1}'')') #>> '{}'), '2 1');
  perform pg_temp.s93_t('K67 counted as people who stopped: two by themselves, three through Resend', (select string_agg(c.what || ' ' || c.n, ', ') from jc_digest_counts c), 'stopped 5');
  update jc_digest_watch set checked_at = now() - interval '2 days';
  for r in select * from (values ('no time', null::timestamptz, '{}'::text[]), ('in the future', now() + interval '1 second', '{}'), ('over 10 minutes old', now() - interval '10 minutes 1 second', '{}'), ('no list', now(), null), ('nothing in the list', now(), array[null]::text[]), ('not an id', now(), '{"a b"}'), ('empty', now(), '{""}'), ('too long', now(), array[repeat('x', 101)])) x(label, at, ids) loop
    perform pg_temp.s93_t('K68 ' || r.label, pg_temp.s93_checked(r.ids, r.at) || ' ' || pg_temp.s93_checked_ago(), 'BAD_RESULTS 2 days');
  end loop;
  perform pg_temp.s93_t('K69 10 minutes old', pg_temp.s93_checked('{}', now() - interval '10 minutes'), '0');
  -- several at once, one of them paused: each is their own wish
  foreach e in array array['jc_digest_checked(now(), ''{c1,c2,c3}'', 0)', 'jc_digest_unsubscribed(''{c1,c2,c3}'')'] loop
    perform pg_temp.s93_clean(); for i in 1..4 loop perform pg_temp.s93_reader(i); perform pg_temp.s93_contact(i); end loop; update jc_digest_prefs set paused = 'reported' where user_id = pg_temp.s93_u(2);
    perform pg_temp.s93_t('K59 three at once, the second paused: ' || e, (pg_temp.s93_srv(e) #>> '{}') || ' off, left: ' || pg_temp.s93_readers(), '3 off, left: 4');
  end loop;
  -- row 12: one line by hand
  perform pg_temp.s93_clean(); update jc_digest_watch set checked_at = now() - interval '1 hour', check_tried_at = now() - interval '1 minute';
  perform pg_temp.s93_t('K70 not due', pg_temp.s93_calls()::text, '0'); perform pg_temp.s93_t('K71 by hand: due, and no alarm', jc_private.digest_check_now() || ' ' || pg_temp.s93_calls() || ' ' || pg_temp.s93_duties() || pg_temp.s93_alarms(), 'true 1 check');
  update jc_digest_watch set checked_at = now() - interval '5 days'; perform jc_private.digest_check_now(); perform pg_temp.s93_t('K72 it doesn''t make the last one look newer', (select (checked_at = now() - interval '5 days')::text from jc_digest_watch), 'true');
  update jc_communities set digest_on = false where true; perform pg_temp.s93_checked('{}', now(), 21); update jc_digest_watch set checked_at = now() - interval '24 hours';
  perform pg_temp.s93_t('K79 all off and no contacts, but strangers were left at Resend: still due, until none is', pg_temp.s93_calls() || ' ' || pg_temp.s93_checked('{}') || ' ' || jc_private.digest_check_now() || ' ' || pg_temp.s93_calls(), '1 0 false 0');
  perform pg_temp.s93_t('K69b how many were left: not said, or nonsense', pg_temp.s93_checked('{}', now(), null) || ' ' || pg_temp.s93_checked('{}', now(), -1), 'BAD_RESULTS BAD_RESULTS'); update jc_communities set digest_on = true where id = a;
  update jc_digest_watch set checked_at = null; perform jc_private.digest_check_now(); perform pg_temp.s93_t('K78 nor one that never worked', coalesce(pg_temp.s93_checked_ago(), 'never') || ' ' || pg_temp.s93_duties(), 'never check');
  update jc_communities set digest_on = false where true; perform pg_temp.s93_t('K73 off by design: it says so', jc_private.digest_check_now() || ' ' || pg_temp.s93_calls(), 'false 0');

  -- ================= row 8: the owner is told =================
  foreach e in array array['webhook', 'ids', 'count', 'strangers', 'readers', 'twice'] loop
    perform pg_temp.s93_clean(); update jc_digest_watch set checked_at = now() - interval '24 hours', check_done_at = now() - interval '24 hours';
    perform pg_temp.s93_alarm(e), pg_temp.s93_alarm(e);
    perform pg_temp.s93_t('K80 twice in a day: one, and nobody is held, ' || e, pg_temp.s93_alarms() || ' ' || jc_private.digest_held(), e || ' false');
    update jc_digest_alarms set at = now() - interval '24 hours 1 second' where true; perform pg_temp.s93_alarm(e);
    perform pg_temp.s93_t('K81 the day after, ' || e, pg_temp.s93_alarms(), case when e = 'readers' then e else e || ' ' || e end);
  end loop;
  delete from jc_digest_alarms where true; insert into jc_digest_alarms (what, at) values ('readers', now() - interval '29 days 23 hours'); perform pg_temp.s93_alarm('readers'); perform pg_temp.s93_t('K82 800 readers, before 30 days', pg_temp.s93_alarms(), 'readers');
  update jc_digest_alarms set at = now() - interval '30 days 1 second' where true; perform pg_temp.s93_alarm('readers'); perform pg_temp.s93_t('K83 and after', pg_temp.s93_alarms(), 'readers readers');
  -- one check finds a pair, says so and ends; the next day's finds another; it breaks off, and is repeated two days later
  perform pg_temp.s93_clean(); update jc_digest_watch set checked_at = null, check_done_at = null; perform pg_temp.s93_alarm('twice'); update jc_digest_alarms set at = now() - interval '1 second' where true;
  perform pg_temp.s93_checked('{}', now() - interval '2 seconds'); perform pg_temp.s93_alarm('twice'); perform pg_temp.s93_t('K84 the next check finds a new pair: told', pg_temp.s93_alarms(), 'twice twice');
  update jc_digest_alarms set at = at - interval '2 days' where true; update jc_digest_watch set checked_at = checked_at - interval '3 days', check_done_at = check_done_at - interval '3 days'; perform pg_temp.s93_alarm('twice');
  perform pg_temp.s93_t('K86 no check ended between: not again', pg_temp.s93_alarms(), 'twice twice');
  foreach e in array array['check', 'by_hand', 'reports', 'refused', 'code_lost', 'WEBHOOK', '', null] loop perform pg_temp.s93_t('K85 not a word for the program: ' || coalesce(e, 'none'), pg_temp.s93_alarm(e) || ' ' || pg_temp.s93_alarms(), 'BAD_ALARM twice twice'); end loop;
  -- the check hasn't worked for 3 days: the minute job says so; the key is out, it never gets that far
  delete from vault.secrets where name = 'jc_resend_digest_key';
  perform pg_temp.s93_clean(); update jc_digest_watch set check_since = now() - interval '20 days', checked_at = now() - interval '2 days 23 hours'; perform jc_private.digest_minute(); perform pg_temp.s93_t('K90 2 days 23 hours', pg_temp.s93_alarms(), '');
  update jc_digest_watch set checked_at = now() - interval '3 days 1 hour'; perform jc_private.digest_minute(); perform jc_private.digest_minute(); perform pg_temp.s93_t('K91 3 days 1 hour: one, nobody held', pg_temp.s93_alarms() || ' ' || jc_private.digest_held(), 'check false');
  update jc_digest_alarms set at = now() - interval '2 days' where true; update jc_digest_watch set checked_at = now() - interval '5 days'; perform jc_private.digest_minute(); perform pg_temp.s93_t('K92 still not, two days on: no second', pg_temp.s93_alarms(), 'check');
  update jc_digest_alarms set at = now() - interval '9 days' where true; perform jc_private.digest_minute(); perform pg_temp.s93_t('K93 it had worked between: another', pg_temp.s93_alarms(), 'check check');
  -- off by design for 10 days, then a community on
  perform pg_temp.s93_clean(); update jc_communities set digest_on = false where true; update jc_digest_watch set check_since = now() - interval '10 days', checked_at = now() - interval '10 days'; perform jc_private.digest_minute();
  perform pg_temp.s93_t('K94 off by design: silent, and no time runs', pg_temp.s93_alarms() || coalesce((select check_since::text from jc_digest_watch), 'none'), 'none');
  update jc_communities set digest_on = true where id = a; perform jc_private.digest_minute(); perform pg_temp.s93_t('K95 on after weeks: the 3 days start now', pg_temp.s93_alarms() || (select (check_since = now())::text from jc_digest_watch), 'true');
  update jc_digest_watch set check_since = now() - interval '2 days 23 hours'; perform jc_private.digest_minute(); perform pg_temp.s93_t('K96 2 days 23 hours after that, the start is where it was', pg_temp.s93_alarms() || (select (check_since = now() - interval '2 days 23 hours')::text from jc_digest_watch), 'true');
  update jc_communities set digest_on = false where true; perform jc_private.digest_minute(); update jc_communities set digest_on = true where id = a; perform jc_private.digest_minute(); perform pg_temp.s93_t('K97 off and on: they start again', pg_temp.s93_alarms() || (select (check_since = now())::text from jc_digest_watch), 'true');
  update jc_digest_watch set check_since = now() - interval '3 days'; perform jc_private.digest_minute(); perform pg_temp.s93_t('K98 3 days', pg_temp.s93_alarms(), 'check');
  perform pg_temp.s93_clean(); insert into jc_digest_alarms (what) values ('check'), ('twice'); perform pg_temp.s93_t('K99 what the owner''s notification is made of: the word, no person', (select string_agg((x - 'id')::text, ' ') from jsonb_array_elements(jc_private.digest_alarms_untold()) x), '{"what": "check"} {"what": "twice"}');

  -- ================= row 12: after a restore. The two pieces of SQL are those of docs/rehearsals.md, word for word =================
  perform pg_temp.s93_clean(); for i in 1..4 loop perform pg_temp.s93_reader(i); perform pg_temp.s93_contact(i); end loop; update jc_digest_prefs set paused = 'bounced' where user_id = pg_temp.s93_u(2);
  update jc_digest_prefs set turned_on_at = now() - interval '30 days', confirmed_at = confirmed_at - interval '24 days' where true;
  run := (pg_temp.s93_srv('jc_digest_run_start()') ->> 'run')::bigint; perform pg_temp.s93_srv(format('jc_digest_run_give(%s, 50)', run)); insert into jc_digest_alarms (what) values ('run'); perform pg_temp.s93_lease('1 minute');
  perform pg_temp.s93_t('K120 one address off', (select public.jc_digest_event(pg_temp.s93_mail(3), 'unsubscribed', now()))::text || ' ' || pg_temp.s93_readers(), 'true 1 2 4');
  -- RESTORE-A
  delete from public.jc_digest_run_readers where true;
  update public.jc_digest_runs set stage = 'done', finished_at = now() where stage <> 'done';
  update public.jc_digest_alarms set lifted_at = now() where what = 'run' and lifted_at is null;
  update public.jc_digest_watch set lease = null, lease_until = null where true;
  -- RESTORE-B
  update public.jc_digest_prefs set turned_on_at = now(), confirmed_at = null, confirmed_fp = null, let_in_at = null, let_in_how = null,
    code_hash = null, code_fp = null, code_at = null, code_tries = 0,
    code_ask_id = null, code_ask_state = null, code_ask_at = null, code_ask_due = null, code_ask_moved = null where true;
  -- RESTORE-END
  perform jc_private.records_retention();                                        -- the next night
  perform pg_temp.s93_t('K121 nobody is on, nobody is lost in the night, a pause stays', (select string_agg(jc_private.digest_state(user_id), ' ' order by user_id) from jc_digest_prefs), 'waiting bounced waiting');
  perform pg_temp.s93_t('K122 no run is open and none starts; every contact is to be deleted', (pg_temp.s93_srv('jc_digest_run_start()') ->> 'run') is null || ' ' || pg_temp.s93_duties() || ' ' || pg_temp.s93_due(), 'true delete c1 c2 c3 c4');
  perform pg_temp.s93_t('K123 too late for one address', public.jc_digest_event(pg_temp.s93_mail(4), 'unsubscribed', now())::text, 'false');
  perform jc_private.digest_hold('by_hand'); perform pg_temp.s93_run('authenticated', pg_temp.s93_u(1), 'jc_digest_code_ask()'); v := pg_temp.s93_srv('jc_digest_code_take()');
  perform pg_temp.s93_t('K124 held, and they can confirm again', pg_temp.s93_run('authenticated', pg_temp.s93_u(1), format('jc_digest_confirm(%L)', v ->> 'code')) ->> 'state', 'on');

  -- ================= row 9: 950 places =================
  perform pg_temp.s93_clean(); insert into jc_digest_runs (day, tz, stage, sent, started_at) select date '2020-01-01' + g, 'past', 'done', 1, now() - interval '100 days' from generate_series(1, 28) g;      -- the slow start is over
  for i in 101..1052 loop perform pg_temp.s93_member(i, a); perform pg_temp.s93_reader(i); end loop;       -- 952, the lower the earlier
  update jc_digest_prefs set let_in_at = now(), let_in_how = how where user_id < pg_temp.s93_u(1049); perform jc_private.digest_let_in(day0);         -- 948 have one already
  perform pg_temp.s93_t('K100 948 have a place, four wait: two get one', (select count(let_in_at) || ' ' || string_agg(right(user_id::text, 4), ' ' order by user_id) filter (where let_in_at is null) from jc_digest_prefs), '950 1051 1052');
  perform pg_temp.s93_t('K101 no morning since they confirmed: nothing is said yet', pg_temp.s93_queued(1051), 'no');
  insert into jc_digest_runs (day, tz, stage) values (day0, 'here', 'done');
  perform pg_temp.s93_t('K102 after the next morning: the two that wait, not the last that got in', concat_ws(' ', pg_temp.s93_queued(1050), pg_temp.s93_queued(1051), pg_temp.s93_queued(1052)), 'no true true');
  update jc_digest_prefs set let_in_at = now() - interval '1 day' where let_in_at is not null; perform jc_private.digest_let_in(day0); perform pg_temp.s93_t('K103 full: nobody gets in, nobody loses a place', (select count(*) filter (where let_in_at = now() - interval '1 day') || ' ' || count(let_in_at) from jc_digest_prefs), '950 950');
  perform pg_temp.s93_off(500); perform pg_temp.s93_t('K104 one leaves, 949: nobody is told to wait', pg_temp.s93_queued(1051), 'no');
  perform jc_private.digest_let_in(day0); perform pg_temp.s93_t('K105 the first in the queue gets it', (select count(let_in_at) || ' ' || string_agg(right(user_id::text, 4), ' ') filter (where let_in_at is null) from jc_digest_prefs), '950 1052');

  -- ================= the switch is where it was =================
  perform pg_temp.s93_clean(); update jc_communities set digest_on = id = any (string_to_array(coalesce(on0, ''), ' ')) where digest_on is distinct from (id = any (string_to_array(coalesce(on0, ''), ' ')));
  perform pg_temp.s93_t('K110 on in no other community than before', (select string_agg(id, ' ' order by id) from jc_communities where digest_on), on0);
  delete from auth.users where id::text like '00000000-0000-4000-8000-00000093%'; perform jc_private.digest_hold('by_hand');

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s93.k')::int)::text, true);
  raise notice 's93_digb4_sender: % checks passed', current_setting('s93.k');
end
$t$;
