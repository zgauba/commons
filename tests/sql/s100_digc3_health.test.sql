-- s100 — DIG-c3: the digest in App Health (contract docs/plans/DIG-c3-contract.md rows 1 to 8, 14 and 15). Migration: 20270104100000_digc3_health.sql.
-- Own communities (testville100*), never a real one. Nothing is sent. Afterwards the hold is by hand, as it was.
do $t$
declare
  a constant text := 'testville100'; b constant text := 'testville100b'; e text; v jsonb; w jsonb; h bigint; i int; on0 text; run bigint; n0 int; f text; src text;
begin
  foreach e in array array[
    $f$create function @run(p_role text, p_user uuid, p_call text) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
         execute format('set local role %I', p_role);
         begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return v; end $b$ $f$,
    $f$create function @t(p_label text, p_got text, p_want text) returns void language plpgsql as $b$ begin
         if p_got is distinct from p_want then raise exception 'FAIL % got: % | want: %', p_label, p_got, p_want; end if;
         perform set_config('s100.k', (coalesce(nullif(current_setting('s100.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-00000100' || lpad(i::text, 4, '0'))::uuid $b$ $f$,
    $f$create function @own(c text) returns jsonb language sql as $b$ select @run('authenticated', @u(1), c) $b$ $f$,
    $f$create function @red() returns text language sql as $b$ select coalesce(v ->> 'raised', v ->> 'red') from (select @own('jc_digest_health()') as v) x $b$ $f$,
    $f$create function @ids(v jsonb) returns text language sql as $b$ select coalesce('{' || string_agg(x ->> 'id', ',') || '}', '{}') from jsonb_array_elements(v -> 'alarms') x $b$ $f$,
    $f$create function @log() returns text language sql as $b$ select coalesce(string_agg(action || ' ' || target::text, ', ' order by id), '-') from jc_admin_log where actor = @u(1) $b$ $f$,
    -- a function's text without its comments, its texts and whatever is in brackets: a where in a subquery is not the update's own
    $f$create function @bare(p text) returns text language plpgsql immutable as $b$ declare v text := regexp_replace(regexp_replace(p, '--[^\n]*', '', 'g'), '''[^'']*''', '''''', 'g'); w text; begin
         loop w := regexp_replace(v, '\([^()]*\)', ' ', 'g'); exit when w = v; v := w; end loop; return v; end $b$ $f$,
    -- a quiet morning: no hold, nothing unread, the watch alive
    $f$create function @quiet() returns void language sql as $b$ delete from jc_digest_alarms where true; delete from jc_digest_runs where true; delete from jc_digest_mail_events where true; delete from jc_digest_counts where true;
         update jc_digest_watch set ran_at = now(), day = null, ours = 0, theirs = 0, codes_from = null, accepted_at = null $b$ $f$
  ] loop execute replace(e, '@', 'pg_temp.s100_'); end loop;
  select string_agg(id, ' ' order by id) into on0 from jc_communities where digest_on;
  update jc_communities set digest_on = false where digest_on;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'UTC', '{}' from unnest(array[a, b]) x;
  for i in 1..9 loop
    insert into auth.users (id, email, created_at) values (pg_temp.s100_u(i), 'marked' || i || chr(64) || 's100.test', now());
    insert into jc_accounts (user_id, community_id, display_name) values (pg_temp.s100_u(i), case when i < 6 then a else b end, 'Markedname' || i);
  end loop;
  insert into jc_platform_owners (user_id) values (pg_temp.s100_u(1));
  insert into jc_module_admins (user_id, community_id, scope) values (pg_temp.s100_u(2), a, 'community');
  perform pg_temp.s100_quiet();

  -- ================= row 1: only the owner =================
  foreach f in array array['jc_digest_health()', 'jc_digest_pause()', 'jc_digest_resume(1, ''{}'')', 'jc_digest_alarms_seen(''{}'')', 'jc_digest_codes_resume(''{}'')'] loop
    perform pg_temp.s100_t('N01 a community admin: ' || f, pg_temp.s100_run('authenticated', pg_temp.s100_u(2), f) ->> 'raised', 'NOT_OWNER');
    perform pg_temp.s100_t('N02 a member: ' || f, pg_temp.s100_run('authenticated', pg_temp.s100_u(3), f) ->> 'raised', 'NOT_OWNER');
    perform pg_temp.s100_t('N03 signed out: ' || f, pg_temp.s100_run('anon', null, f) ->> 'raised', 'permission denied for function ' || split_part(f, '(', 1));
    perform pg_temp.s100_t('N04 not for the jobs: ' || f, pg_temp.s100_run('service_role', null, f) ->> 'raised', 'permission denied for function ' || split_part(f, '(', 1));
  end loop;
  perform pg_temp.s100_t('N05 none of them did anything', (select count(*) from jc_digest_alarms)::text, '0');
  perform pg_temp.s100_t('N06 the inner ones are nobody''s', (select string_agg(distinct r || ' ' || has_function_privilege(r, p.oid, 'execute'), ', ') from pg_proc p, unnest(array['anon', 'authenticated', 'service_role']) r
    where p.pronamespace = 'jc_private'::regnamespace and p.proname in ('digest_alarms_open', 'digest_red', 'digest_owner_log', 'digest_seen_all')), 'anon false, authenticated false, service_role false');

  perform pg_temp.s100_t('N07 digest_red only reads: of the jobs just whether one is active', (select provolatile::text || ' ' || (replace(prosrc, 'from cron.job where jobname = ''jc-digest-watch'' and active', '') ~* '\mnet\.|http|\mvault\.|\mcron\.|\mdblink|\mcopy\M|\mpg_notify\M')
    from pg_proc where oid = 'jc_private.digest_red()'::regprocedure), 's false');

  -- Supabase refuses these when the app or a job calls through its API; the copy doesn't (docs/rehearsals.md)
  perform pg_temp.s100_t('N08 no update or delete without a where in anything the API can reach, nor in what those call', (select string_agg(p.proname || ': ' || left(m[1], 60), ', ')
    from pg_proc p cross join lateral regexp_matches(pg_temp.s100_bare(p.prosrc), '((?:\mupdate\s+(?:public\.)?jc_\w+(?:\s+(?:as\s+)?\w+)?\s+set\M|\mdelete\s+from\s+(?:public\.)?jc_\w+)[^;]*)', 'gi') m
   where p.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace) and m[1] !~* '\mwhere\M' and p.oid <> 'jc_private.digest_watch()'::regprocedure /* only its schedule calls it */), null);

  perform pg_temp.s100_t('N09 a where inside brackets doesn''t count', pg_temp.s100_bare('update jc_x set a = (select b from y where f(c) = 1); -- where'), 'update jc_x set a =  ; ');

  -- ================= row 15: quiet, and the digest on nowhere =================
  v := pg_temp.s100_own('jc_digest_health()');
  perform pg_temp.s100_t('N10 the fields, no others', (select string_agg(k, ' ' order by k) from jsonb_object_keys(v) k), 'accepted_at alarms blocked codes communities_on generated_at hold last_run readers red week');
  perform pg_temp.s100_t('N11 all quiet', (v - 'generated_at')::text, jsonb_build_object('red', '[]'::jsonb, 'hold', null, 'alarms', '[]'::jsonb, 'communities_on', 0, 'readers', '{"daily": 0, "weekly": 0}'::jsonb, 'last_run', null,
    'week', '{"sent": 0, "failed": 0, "bounced": 0, "reported": 0, "stopped": 0, "confirmed": 0}'::jsonb, 'codes', '{"today": 0, "resend_today": 0, "full": false, "over": null}'::jsonb, 'accepted_at', null, 'blocked', 0)::text);

  -- ================= row 2: the counts =================
  update jc_communities set digest_on = true where id in (a, b);
  for i in 3..9 loop
    insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, confirmed_at, confirmed_fp) select pg_temp.s100_u(i), community_id, case when i in (3, 4, 6) then 'daily' else 'weekly' end, 'en', md5('s100' || i), now(), jc_private.digest_fp(user_id, 'marked' || i || chr(64) || 's100.test') from jc_accounts where user_id = pg_temp.s100_u(i);
  end loop;
  update jc_digest_prefs set paused = 'bounced' where user_id = pg_temp.s100_u(4); update jc_digest_prefs set confirmed_at = null, confirmed_fp = null where user_id = pg_temp.s100_u(9);
  v := pg_temp.s100_own('jc_digest_health()');
  perform pg_temp.s100_t('N20 who gets it: not the paused one, nor who hasn''t confirmed', concat_ws(' ', v ->> 'communities_on', v ->> 'readers'), '2 {"daily": 2, "weekly": 3}');
  update jc_communities set digest_on = false where id = b;
  perform pg_temp.s100_t('N21 nor anyone where it is off', (pg_temp.s100_own('jc_digest_health()') ->> 'readers'), '{"daily": 1, "weekly": 1}');
  insert into jc_digest_counts (community_id, day, what, n) select x.c, (now() at time zone 'UTC')::date - x.d, x.w, x.n
    from (values (a, 0, 'sent', 5), (b, 6, 'sent', 7), (a, 7, 'sent', 100), (a, 1, 'failed', 2), (a, 2, 'bounced', 3), (a, 3, 'reported', 1), (b, 4, 'stopped', 4), (a, 5, 'confirmed', 6)) x(c, d, w, n);
  perform pg_temp.s100_t('N22 seven days, not the eighth', pg_temp.s100_own('jc_digest_health()') ->> 'week', '{"sent": 12, "failed": 2, "bounced": 3, "stopped": 4, "reported": 1, "confirmed": 6}');
  insert into jc_digest_runs (day, tz, stage, started_at, sent) values ((now() at time zone 'UTC')::date - 1, 'UTC', 'done', now() - interval '1 day', 9);
  insert into jc_digest_runs (day, tz, stage, started_at, sent, failed, nothing) values ((now() at time zone 'UTC')::date, 'UTC', 'done', now(), 4, 1, 2);
  perform pg_temp.s100_t('N23 the last morning', pg_temp.s100_own('jc_digest_health()') ->> 'last_run', jsonb_build_object('day', (now() at time zone 'UTC')::date, 'over', true, 'sent', 4, 'failed', 1, 'nothing', 2)::text);
  update jc_digest_watch set day = (now() at time zone 'UTC')::date, ours = 12, theirs = 30;
  perform pg_temp.s100_t('N24 codes today', pg_temp.s100_own('jc_digest_health()') ->> 'codes', '{"full": false, "over": null, "today": 12, "resend_today": 30}');
  update jc_digest_watch set theirs = 70; perform pg_temp.s100_t('N25 stopped for the day by Resend''s count', pg_temp.s100_own('jc_digest_health()') #>> '{codes,full}', 'true');
  update jc_digest_watch set ours = 70, theirs = 0; perform pg_temp.s100_t('N26 and by ours', pg_temp.s100_own('jc_digest_health()') #>> '{codes,full}', 'true');
  update jc_digest_watch set day = (now() at time zone 'UTC')::date - 1; perform pg_temp.s100_t('N27 yesterday''s don''t count', pg_temp.s100_own('jc_digest_health()') ->> 'codes', '{"full": false, "over": null, "today": 0, "resend_today": 0}');

  -- ================= rows 3 and 14: the last accepted, and the blocked ones =================
  perform pg_temp.s100_quiet();
  for i in 5..7 loop
    update jc_digest_prefs set code_hash = 'x', code_fp = jc_private.digest_fp(user_id, 'marked' || i || chr(64) || 's100.test'), code_at = now(), code_ask_id = pg_temp.s100_u(i), code_ask_state = 'taken', code_ask_at = now(), code_ask_moved = now() where user_id = pg_temp.s100_u(i);
  end loop;
  foreach f in array array['blocked', 'failed', 'refused', 'full'] loop
    update jc_digest_prefs set code_hash = 'x', code_fp = jc_private.digest_fp(user_id, 'marked5' || chr(64) || 's100.test'), code_at = now(), code_ask_id = pg_temp.s100_u(5), code_ask_state = 'taken', code_ask_due = null where user_id = pg_temp.s100_u(5);
    perform pg_temp.s100_run('service_role', null, format('jc_digest_code_done(%L, %L, 1)', pg_temp.s100_u(5), f));
    v := pg_temp.s100_own('jc_digest_health()');
    perform pg_temp.s100_t('N30 not accepted, and blocked stays blocked: ' || f, concat_ws(' ', coalesce(v ->> 'accepted_at', 'none'), v ->> 'blocked'), 'none 1');
  end loop;
  update jc_digest_prefs set code_ask_state = null, code_ask_id = null, code_ask_at = null, code_ask_due = null, code_ask_moved = null where user_id = pg_temp.s100_u(5);
  perform pg_temp.s100_t('N31 the wish is wiped after a day, the number stays', pg_temp.s100_own('jc_digest_health()') ->> 'blocked', '1');
  update auth.users set email = 'else5' || chr(64) || 's100.test' where id = pg_temp.s100_u(5); perform pg_temp.s100_t('N32 another address isn''t blocked', pg_temp.s100_own('jc_digest_health()') ->> 'blocked', '0');
  update auth.users set email = 'marked5' || chr(64) || 's100.test' where id = pg_temp.s100_u(5);
  perform pg_temp.s100_run('service_role', null, format('jc_digest_code_done(%L, ''blocked'', 1)', pg_temp.s100_u(6))); perform pg_temp.s100_t('N33 two', pg_temp.s100_own('jc_digest_health()') ->> 'blocked', '2');
  update jc_digest_prefs set code_hash = 'x', code_fp = jc_private.digest_fp(user_id, 'marked6' || chr(64) || 's100.test'), code_at = now(), code_ask_state = 'taken' where user_id = pg_temp.s100_u(6);
  perform pg_temp.s100_run('service_role', null, format('jc_digest_code_done(%L, ''sent'', 1)', pg_temp.s100_u(6))); v := pg_temp.s100_own('jc_digest_health()');
  perform pg_temp.s100_t('N34 accepted: unblocked, and the time', concat_ws(' ', v ->> 'blocked', (v ->> 'accepted_at')::timestamptz = now()), '1 t');
  perform pg_temp.s100_run('authenticated', pg_temp.s100_u(5), 'jc_digest_off()'); perform pg_temp.s100_t('N35 a person who left', pg_temp.s100_own('jc_digest_health()') ->> 'blocked', '0');
  update jc_digest_watch set accepted_at = null; perform pg_temp.s100_run('service_role', null, format('jc_digest_code_done(%L, ''sent'', 1)', gen_random_uuid()));
  perform pg_temp.s100_t('N36 accepted also when the person is gone', (pg_temp.s100_own('jc_digest_health()') ->> 'accepted_at' is not null)::text, 'true');
  foreach f in array array['failed', 'unknown', 'sent'] loop
    update jc_digest_watch set accepted_at = null; delete from jc_digest_run_readers where true; delete from jc_digest_runs where true;
    insert into jc_digest_runs (day, tz, stage) values ((now() at time zone 'UTC')::date, 'UTC', 'sending') returning id into run;
    if f = 'sent' then perform pg_temp.s100_run('service_role', null, format('jc_digest_run_result(%s, ''daily'', ''en'', ''sent'')', run)); perform pg_temp.s100_t('N37 a report about nobody', pg_temp.s100_own('jc_digest_health()') ->> 'accepted_at', null); update jc_digest_runs set stage = 'sending' where id = run; end if;
    insert into jc_digest_run_readers (run_id, community_id, user_id, contact_id, how, lang, turn, state, holds, read_at, built_at) values (run, a, pg_temp.s100_u(3), 's100', 'daily', 'en', 1, 'ready', true, now(), now());
    perform pg_temp.s100_run('service_role', null, format('jc_digest_run_result(%s, ''daily'', ''en'', %L)', run, f));
    perform pg_temp.s100_t('N38 a digest: ' || f, (pg_temp.s100_own('jc_digest_health()') ->> 'accepted_at' is not null)::text, (f = 'sent')::text);
  end loop;

  -- ================= row 15: each problem alone =================
  perform pg_temp.s100_quiet(); delete from jc_digest_run_readers where true; perform pg_temp.s100_t('N40 nothing', pg_temp.s100_red(), '[]');
  foreach f in array array['reports', 'bounces', 'refused'] loop
    perform pg_temp.s100_quiet(); perform jc_private.digest_hold(f); update jc_digest_alarms set told_at = now(), read_at = now();
    perform pg_temp.s100_t('N41 a hold of its own, also when it was read: ' || f, pg_temp.s100_red(), '["hold"]');
  end loop;
  perform pg_temp.s100_quiet(); perform jc_private.digest_hold('by_hand'); perform pg_temp.s100_t('N42 a hold by hand is no problem', pg_temp.s100_red() || (pg_temp.s100_own('jc_digest_health()') #>> '{hold,by_hand}'), '[]true');
  perform jc_private.digest_hold('refused'); update jc_digest_alarms set told_at = now(), read_at = now(); perform pg_temp.s100_t('N43 until a reason of its own comes', pg_temp.s100_red(), '["hold"]');
  perform pg_temp.s100_quiet(); insert into jc_digest_alarms (what, told_at, read_at) values ('no_run', now(), now()); perform pg_temp.s100_t('N44 a morning that never started', pg_temp.s100_red(), '["no_run"]');
  insert into jc_digest_runs (day, tz, stage, started_at) values ((now() at time zone 'UTC')::date, 'UTC', 'done', now() + interval '1 second'); perform pg_temp.s100_t('N45 over with the next run', pg_temp.s100_red(), '[]');
  perform pg_temp.s100_quiet(); insert into jc_digest_alarms (what, told_at, read_at, at) values ('no_run', now(), now(), now() - interval '25 hours'); perform pg_temp.s100_t('N46 or after a day', pg_temp.s100_red(), '[]');
  perform pg_temp.s100_quiet(); insert into jc_digest_runs (day, tz, stage) values ((now() at time zone 'UTC')::date - 1, 'UTC', 'sending'); perform pg_temp.s100_t('N47 a run that never finished', pg_temp.s100_red(), '["run_open"]');
  update jc_digest_runs set day = (now() at time zone 'UTC')::date; perform pg_temp.s100_t('N48 today''s is still at it', pg_temp.s100_red(), '[]');
  perform pg_temp.s100_quiet(); insert into jc_digest_alarms (what) values ('webhook'); perform pg_temp.s100_t('N49 any alarm not read', pg_temp.s100_red(), '["alarms"]');
  update jc_digest_alarms set told_at = now(); perform pg_temp.s100_t('N49b also when a phone was told', pg_temp.s100_red() || (pg_temp.s100_own('jc_digest_health()') #>> '{alarms,0,what}'), '["alarms"]webhook');
  perform jc_private.digest_alarms_read(); perform pg_temp.s100_t('N49c read by hand', pg_temp.s100_red(), '[]');
  perform pg_temp.s100_quiet(); insert into jc_digest_mail_events (id, what, at, acct) values ('s100r', 'code_report', now(), 'x'); perform pg_temp.s100_t('N50 codes stopped', pg_temp.s100_red() || (pg_temp.s100_own('jc_digest_health()') #>> '{codes,over}'), '["codes"]code_report');
  perform pg_temp.s100_quiet(); update jc_digest_watch set ran_at = now() - interval '61 minutes'; perform pg_temp.s100_t('N51 the watch is silent', pg_temp.s100_red(), '["watch"]');
  perform pg_temp.s100_quiet(); perform cron.unschedule('jc-digest-watch'); perform pg_temp.s100_t('N52 the watch''s job is gone', pg_temp.s100_red(), '["watch"]'); perform cron.schedule('jc-digest-watch', '*/10 * * * *', 'select jc_private.digest_watch()');

  -- ================= rows 4, 5, 6 and 8: stop and resume =================
  perform pg_temp.s100_quiet(); v := pg_temp.s100_own('jc_digest_pause()'); h := (v #>> '{hold,id}')::bigint;
  perform pg_temp.s100_t('N60 on hold, by hand, no problem', concat_ws(' ', jc_private.digest_held(), v #>> '{hold,by_hand}', v ->> 'red'), 't true []');
  perform pg_temp.s100_t('N61 no run and no digest while on hold', jc_private.digest_run_why('UTC', (now() at time zone 'UTC')::date), 'held');
  w := pg_temp.s100_own('jc_digest_pause()'); perform pg_temp.s100_t('N62 again: the same hold, one line in the log', (w #>> '{hold,id}') || ' ' || pg_temp.s100_log(), h || ' digest_pause {}');
  insert into jc_digest_alarms (what) values ('webhook');
  perform pg_temp.s100_t('N63 an alarm came in between', pg_temp.s100_own(format('jc_digest_resume(%s, %L)', h, pg_temp.s100_ids(v))) ->> 'raised', 'CHANGED');
  perform pg_temp.s100_t('N64 nothing was wiped or lifted', concat_ws(' ', jc_private.digest_held(), (select count(*) from jc_digest_alarms where read_at is null and what <> 'by_hand')), 't 1');
  v := pg_temp.s100_own('jc_digest_health()');
  perform pg_temp.s100_t('N65 another hold''s number', pg_temp.s100_own(format('jc_digest_resume(%s, %L)', h + 1000, pg_temp.s100_ids(v))) ->> 'raised', 'CHANGED');
  perform pg_temp.s100_t('N66 no numbers at all', pg_temp.s100_own('jc_digest_resume(null, null)') ->> 'raised', 'CHANGED');
  perform pg_temp.s100_t('N66b an empty place in the list', pg_temp.s100_own(format('jc_digest_resume(%s, ''{NULL}'')', h)) ->> 'raised', 'CHANGED');
  v := pg_temp.s100_own(format('jc_digest_resume(%s, %L)', h, pg_temp.s100_ids(v)));
  perform pg_temp.s100_t('N67 resumed, what was shown is read', concat_ws(' ', jc_private.digest_held(), v ->> 'hold', v ->> 'alarms', v ->> 'red'), 'f [] []');
  perform pg_temp.s100_t('N68 a second tap', pg_temp.s100_own(format('jc_digest_resume(%s, ''{}'')', h)) ->> 'raised', 'CHANGED');
  perform pg_temp.s100_t('N69 the log, without personal data', pg_temp.s100_log(), 'digest_pause {}, digest_resume {}');
  perform jc_private.digest_hold('bounces'); update jc_digest_alarms set told_at = now(); v := pg_temp.s100_own('jc_digest_health()');
  perform pg_temp.s100_t('N70 why it stopped is shown, also when the phone was told', v #>> '{alarms,0,what}', 'bounces');
  perform jc_private.digest_hold('reports'); perform pg_temp.s100_t('N71 a second reason in between', pg_temp.s100_own(format('jc_digest_resume(%s, %L)', v #>> '{hold,id}', pg_temp.s100_ids(v))) ->> 'raised', 'CHANGED');
  w := pg_temp.s100_own('jc_digest_pause()'); perform pg_temp.s100_t('N72 stop while Commons holds it: still its own hold', concat_ws(' ', w #>> '{hold,by_hand}', (w #>> '{hold,id}') = (v #>> '{hold,id}')), 'false t');
  perform pg_temp.s100_quiet(); insert into jc_digest_alarms (what) values ('webhook'), ('ids'); v := pg_temp.s100_own('jc_digest_health()'); insert into jc_digest_alarms (what) values ('twice');
  v := pg_temp.s100_own(format('jc_digest_alarms_seen(%L)', pg_temp.s100_ids(v))); perform pg_temp.s100_t('N73 read: only those shown', (v #>> '{alarms,0,what}') || jsonb_array_length(v -> 'alarms'), 'twice1');
  perform pg_temp.s100_quiet(); insert into jc_digest_alarms (what) select 'webhook' from generate_series(1, 60); v := pg_temp.s100_own('jc_digest_health()');
  v := pg_temp.s100_own(format('jc_digest_alarms_seen(%L)', pg_temp.s100_ids(v))); perform pg_temp.s100_t('N74 more than 50: the rest comes next', jsonb_array_length(v -> 'alarms')::text, '10');

  perform pg_temp.s100_quiet(); perform jc_private.digest_hold('bounces'); insert into jc_digest_alarms (what) select 'report' from generate_series(1, 60);
  perform pg_temp.s100_t('N75 why it stopped is always among them', (select count(*) || ' ' || count(*) filter (where x ->> 'what' = 'bounces') from jsonb_array_elements(pg_temp.s100_own('jc_digest_health()') -> 'alarms') x), '50 1');
  perform pg_temp.s100_quiet(); h := (pg_temp.s100_own('jc_digest_pause()') #>> '{hold,id}')::bigint; delete from jc_accounts where user_id = pg_temp.s100_u(1);
  perform pg_temp.s100_t('N76 an owner without an account can''t resume unrecorded', pg_temp.s100_own(format('jc_digest_resume(%s, ''{%s}'')', h, h)) ->> 'raised', 'NOT_MEMBER');
  insert into jc_accounts (user_id, community_id, display_name) values (pg_temp.s100_u(1), a, 'Markedname1');

  -- ================= row 7: codes again =================
  perform pg_temp.s100_quiet(); delete from jc_admin_log where actor = pg_temp.s100_u(1);
  perform pg_temp.s100_own('jc_digest_codes_resume(''{}'')'); perform pg_temp.s100_t('N80 they weren''t stopped: nothing in the log, nothing forgotten', pg_temp.s100_log() || (select codes_from is null from jc_digest_watch), '-true');
  insert into jc_digest_mail_events (id, what, at, acct) values ('s100r', 'code_report', now() - interval '1 minute', 'x'); insert into jc_digest_alarms (what) values ('code_report'), ('webhook'); v := pg_temp.s100_own('jc_digest_health()');
  perform pg_temp.s100_t('N81 not with an alarm unseen', pg_temp.s100_own('jc_digest_codes_resume(''{}'')') ->> 'raised', 'CHANGED');
  perform jc_private.digest_hold('by_hand'); v := pg_temp.s100_own('jc_digest_health()'); w := pg_temp.s100_own(format('jc_digest_codes_resume(%L)', pg_temp.s100_ids(v)));
  perform pg_temp.s100_t('N82 codes go, only their alarm is read, the hold stays', concat_ws(' ', coalesce(w #>> '{codes,over}', 'go'), w ->> 'red', jc_private.digest_held(), pg_temp.s100_log()), 'go ["alarms"] t digest_codes_resume {}');

  -- ================= row 2: nobody can be recognised =================
  insert into jc_digest_alarms (what) values ('code_account'); src := pg_temp.s100_own('jc_digest_health()')::text;
  perform pg_temp.s100_t('N90 no name, address, id or community', (src ~* 'marked|s100|testville|00000000-|@')::text, 'false');

  -- ================= as it was =================
  perform pg_temp.s100_quiet(); delete from jc_digest_run_readers where true; delete from jc_platform_owners where user_id = pg_temp.s100_u(1); delete from jc_admin_log where community_id in (a, b);
  delete from auth.users where id::text like '00000000-0000-4000-8000-00000100%'; delete from jc_communities where id in (a, b);
  update jc_communities set digest_on = true where id = any (string_to_array(coalesce(on0, ''), ' ')); perform jc_private.digest_hold('by_hand');
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s100.k')::int)::text, true);
  raise notice 's100_digc3_health: % checks passed', current_setting('s100.k');
end
$t$;
