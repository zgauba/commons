-- s88 — DIG-a4: the own day, the slow start, and one morning's run (contract docs/plans/DIG-a4-contract.md rows 1–4, 6–18).
-- Migration: 20261229230000_diga4_digest_run.sql. Own communities (testville98*), never a real community. Nothing is sent.
-- now() never moves inside the transaction: the community's time zone is moved instead (s88_clock), and a night passes by moving the stored times (s88_night).
do $t$
declare
  a constant text := 'testville98'; b constant text := 'testville98b';
  fns constant text[] := array['digest_day_give', 'digest_limit', 'digest_let_in', 'digest_due', 'digest_run_why', 'digest_run_still', 'digest_run_count',
                               'jc_digest_run_start', 'jc_digest_run_give', 'jc_digest_run_answers', 'jc_digest_run_check', 'jc_digest_run_result', 'jc_digest_run_emptied'];
  tabs constant text[] := array['jc_digest_runs', 'jc_digest_run_readers'];
  r record; v jsonb; w jsonb; e text; f text; u uuid; i int; n int; web0 bigint; push0 bigint; run bigint; t0 timestamptz; dow int := extract(dow from (now() at time zone 'UTC'))::int;
begin
  foreach e in array array[
    $f$create function @run(p_role text, p_user uuid, p_call text) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
         execute format('set local role %I', p_role);
         begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return v; end $b$ $f$,
    $f$create function @q(u uuid, c text) returns jsonb language sql as $b$ select @run('authenticated', u, c) $b$ $f$,
    $f$create function @srv(c text) returns jsonb language sql as $b$ select @run('service_role', null, c) $b$ $f$,
    -- one check: what came out, and what should have
    $f$create function @t(p_label text, p_got text, p_want text) returns void language plpgsql as $b$ begin
         if p_got is distinct from p_want then raise exception 'FAIL % got: % | want: %', p_label, p_got, p_want; end if;
         perform set_config('s88.k', (coalesce(nullif(current_setting('s88.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-000000098' || lpad(i::text, 3, '0'))::uuid $b$ $f$,
    $f$create function @mail(i int) returns text language sql immutable as $b$ select 'u' || i || chr(64) || 's88.test' $b$ $f$,
    -- the local time in both test communities, on today's UTC date or p_plus days later; an open run moves along.
    -- a time zone holds whole seconds: without date_trunc 12:00 came out as 11:59:59 before 12:00 UTC
    $f$create function @clock(t time, p_plus int default 0) returns void language plpgsql as $b$ declare o interval := date_trunc('second', now() at time zone 'UTC')::time - t - p_plus * interval '24 hours'; z text; old text := (select tz from jc_communities where id = 'testville98'); begin
         z := '<s88>' || case when o < interval '0' then '-' else '+' end || to_char(case when o < interval '0' then -o else o end, 'HH24:MI:SS');
         update jc_communities set tz = z where id like 'testville98%';
         update jc_digest_runs set tz = z where tz = old; end $b$ $f$,
    -- everything one day older
    $f$create function @night() returns void language plpgsql as $b$ declare d record; begin
         for d in select id from jc_digest_runs order by day loop update jc_digest_runs set day = day - 1, started_at = started_at - interval '1 day', finished_at = finished_at - interval '1 day' where id = d.id; end loop;
         update jc_digest_run_readers set own_day = own_day - 1 where true;
         update jc_digest_contacts set made_at = made_at - interval '1 day' where true;
         update jc_digest_prefs set weekly_day = (weekly_day + 6) % 7, weekly_on = weekly_on - 1, daily_at = daily_at - interval '1 day', confirmed_at = confirmed_at - interval '1 day', let_in_at = let_in_at - interval '1 day' where true; end $b$ $f$,
    -- a member, with a home unless p_home is false, whose digest is confirmed: 5 days ago, the lower i the earlier. An own day is given by the trigger
    $f$create function @reader(i int, p_c text, p_how text, p_home boolean default true) returns uuid language plpgsql as $b$ declare h uuid; begin
         insert into auth.users (id, email, created_at) values (@u(i), @mail(i), now()) on conflict do nothing;
         delete from jc_accounts where user_id = @u(i) and community_id <> p_c;
         insert into jc_accounts (user_id, community_id, display_name) values (@u(i), p_c, 'S88name' || i) on conflict do nothing;
         if p_home and not exists (select 1 from jc_home_members where user_id = @u(i)) then
           select id into h from jc_homes where community_id = p_c and number_raw = 'S88-' || i;
           if h is null then insert into jc_homes (community_id, village_key, home_type, number_raw) values (p_c, 'north', 'villa', 'S88-' || i) returning id into h; end if;
           insert into jc_home_members (user_id, community_id, home_id, via, joined_at) values (@u(i), p_c, h, 'claim', now() - interval '20 days');
         end if;
         insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
         values (@u(i), p_c, p_how, 'en', md5('s88' || i), now() - interval '6 days', now() - interval '5 days' + i * interval '1 minute', jc_private.digest_fp(@u(i), @mail(i)));
         return @u(i); end $b$ $f$,
    -- the own day as "in n days" (0 = today, -1 = yesterday), and none dealt with for a week
    $f$create function @own(i int, n int) returns void language sql as $b$
         update jc_digest_prefs set weekly_day = extract(dow from (now() at time zone 'UTC')::date + n), weekly_on = (now() at time zone 'UTC')::date - 8 where user_id = @u(i) $b$ $f$,
    $f$create function @clear() returns void language plpgsql as $b$ begin
         delete from jc_digest_run_readers where true; delete from jc_digest_runs where true; delete from jc_digest_prefs where true; delete from jc_digest_contacts where true;
         delete from jc_digest_alarms where true; delete from jc_digest_counts where true; delete from jc_digest_mail_events where true;
         update jc_communities set digest_on = id like 'testville98%' where digest_on is distinct from (id like 'testville98%');
         perform @clock('09:30'); end $b$ $f$,
    $f$create function @start() returns jsonb language sql as $b$ select @srv('jc_digest_run_start()') $b$ $f$,
    $f$create function @open() returns bigint language sql as $b$ select id from jc_digest_runs where stage <> 'done' $b$ $f$,
    $f$create function @give(n int default 50) returns jsonb language sql as $b$ select @srv(format('jc_digest_run_give(%s, %s)', @open(), n)) $b$ $f$,
    $f$create function @item(i int) returns jsonb language sql as $b$ select to_jsonb(x) from jc_digest_run_readers x where user_id = @u(i) $b$ $f$,
    $f$create function @answer(i int, p_result text, p_contact text) returns jsonb language sql as $b$
         select @srv(format('jc_digest_run_answers(%s, %L)', @open(), jsonb_build_array(jsonb_build_object('id', @item(i) ->> 'id', 'result', p_result, 'contact', p_contact)))) $b$ $f$,
    $f$create function @check() returns jsonb language sql as $b$ select @srv(format('jc_digest_run_check(%s)', @open())) $b$ $f$,
    $f$create function @result(p_how text, p_result text, p_lang text default null) returns jsonb language sql as $b$ select @srv(format('jc_digest_run_result(%s, %L, %L, %L)', @open(), p_how, p_lang, p_result)) $b$ $f$,
    $f$create function @emptied(p text default 'emptied') returns jsonb language sql as $b$
         select @srv(format('jc_digest_run_emptied(%s, %L)', @open(), (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'result', p)), '[]') from jc_digest_run_readers where holds))) $b$ $f$,
    -- every waiting reader handed over and ready, contact 'c<i>'; returns who
    $f$create function @hand() returns text language plpgsql as $b$ declare v jsonb; begin
         v := @give();
         perform @srv(format('jc_digest_run_answers(%s, %L)', @open(), (select coalesce(jsonb_agg(jsonb_build_object('id', x ->> 'id', 'result', 'ready', 'contact', 'c' || split_part(substr(x ->> 'address', 2), chr(64), 1))), '[]') from jsonb_array_elements(v -> 'readers') x)));
         return (select coalesce(string_agg(split_part(x ->> 'address', chr(64), 1), ' ' order by x ->> 'address'), '') from jsonb_array_elements(v -> 'readers') x); end $b$ $f$,
    -- a whole morning. Returns who was handed over, or why nothing started
    $f$create function @morning(p_result text default 'sent') returns text language plpgsql as $b$ declare v jsonb := @start(); s text; begin
         if v ->> 'run' is null then return coalesce(v ->> 'why', v::text); end if;
         s := @hand();
         if (@check() ->> 'go')::boolean then perform @result('daily', p_result); if @open() is not null and (select stage from jc_digest_runs where id = @open()) = 'sending' then perform @result('weekly', p_result); end if; end if;
         perform @emptied(); return s; end $b$ $f$,
    $f$create function @pref(i int) returns jsonb language sql as $b$ select to_jsonb(p) from jc_digest_prefs p where user_id = @u(i) $b$ $f$,
    -- in which tables a member's id, address or address fingerprint stands, and in how many rows
    $f$create function @traces(i int) returns jsonb language plpgsql as $b$ declare c record; n int; o jsonb := '{}'; begin
         for c in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') loop
           execute format('select count(*) from public.%I y where y::text like any ($1)', c.relname) into n using array['%' || @u(i) || '%', '%' || @mail(i) || '%', '%' || jc_private.digest_fp(@u(i), @mail(i)) || '%'];
           if n > 0 then o := o || jsonb_build_object(c.relname, n); end if;
         end loop; return o; end $b$ $f$,
    $f$create function @past(n int) returns void language sql as $b$ insert into jc_digest_runs (day, tz, stage, sent, started_at) select date '2020-01-01' + g, 'past', 'done', 1, now() - interval '100 days' from generate_series(1, n) g $b$ $f$,
    $f$create function @in() returns int language sql as $b$ select count(*)::int from jc_digest_prefs where let_in_at is not null $b$ $f$,
    $f$create function @parcel(i int, p_from int, p_at timestamptz) returns void language sql as $b$
         insert into jc_parcel_alerts (community_id, from_home_id, to_home_id, sender, created_at, whatsapp)
         select 'testville98', (select home_id from jc_home_members where user_id = @u(p_from)), home_id, @u(p_from), p_at, '+971500000098' from jc_home_members where user_id = @u(i) $b$ $f$,
    $f$create function @alarms() returns text language sql as $b$ select coalesce(string_agg(what || case when lifted_at is null then '' else '-' end, ' ' order by id), '') from jc_digest_alarms $b$ $f$,
    $f$create function @nums() returns text language sql as $b$ select sent || ' sent ' || failed || ' failed ' || nothing || ' nothing ' || stage from jc_digest_runs order by id desc limit 1 $b$ $f$
  ] loop
    execute replace(e, '@', 'pg_temp.s88_');
  end loop;

  -- ================= rows 1 and 18: nothing can send; who may call what =================
  select count(*) into web0 from net.http_request_queue; select count(*) into push0 from jc_push_queue;
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname in ('public', 'jc_private') and (p.proname = any (fns) or p.proname in ('records_retention', 'jc_digest_get', 'jc_digest_mail')) and p.prosrc ~* '\mnet\.|http|\mvault\.|\mcron\.|\mdblink|\mcopy\M|\mpg_notify\M|\mexecute\M';
  perform pg_temp.s88_t('G01 can reach the outside', e, null);
  perform pg_temp.s88_t('G02 thirteen functions', (select count(*)::text from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'jc_private') and p.proname = any (fns)), '13');
  perform pg_temp.s88_t('G03 scheduled jobs', (select count(*)::text from cron.job where (command ~* 'digest' or jobname ~* 'digest') and jobname not in ('jc-email-send', 'jc-digest-watch')), '0');
  perform pg_temp.s88_t('G04 on in a real community', (select string_agg(id, ' ') from jc_communities where digest_on and id not like 'testville%'), null);
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname in ('public', 'jc_private') and p.proname = any (fns) and (p.prosrc ~* 'digest_resume|digest_on\s*=|lifted_at = now\(\) where holds' or not p.prosecdef or p.proconfig::text !~ 'search_path');
  perform pg_temp.s88_t('G05 lifts a hold, turns a switch, or is open to another search path', e, null);
  for r in select p.oid, p.oid::regprocedure::text as fn, p.proname, x.ro from pg_proc p join pg_namespace s on s.oid = p.pronamespace cross join unnest(array['anon', 'authenticated', 'service_role']) x(ro)
            where s.nspname in ('public', 'jc_private') and p.proname = any (fns) loop
    perform pg_temp.s88_t('G06 ' || r.ro || ' and ' || r.fn, has_function_privilege(r.ro, r.oid, 'execute')::text, (r.ro = 'service_role' and r.proname like 'jc\_%')::text);
  end loop;
  for r in select t, ro, pr from unnest(tabs) t, unnest(array['anon', 'authenticated', 'service_role']) ro, unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) pr loop
    perform pg_temp.s88_t('G07 ' || r.ro || ' ' || r.pr || ' ' || r.t, has_table_privilege(r.ro, 'public.' || r.t, r.pr)::text, 'false');
  end loop;
  perform pg_temp.s88_t('G08 tables closed', (select string_agg(relname, ' ') from pg_class where relname = any (tabs) and not relrowsecurity), null);
  perform pg_temp.s88_t('G09 the runs'' numbers', has_sequence_privilege('service_role', 'public.jc_digest_runs_id_seq', 'usage,select,update')::text, 'false');

  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'UTC', '{"events":{"enabled":true},"pets":{"enabled":true},"community":{"enabled":true}}' from unnest(array[a, b]) x;
  insert into jc_villages (community_id, key, name_en) select x, 'north', 'North' from unnest(array[a, b]) x;
  -- three neighbours who send parcels, no digest
  perform pg_temp.s88_clear(); for i in 97..99 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop; delete from jc_digest_prefs where true;
  -- something for everyone with a home; its title is the marker word
  insert into jc_events (community_id, slug, title_en, starts_at, status, signups_open, kind, venue_name_en, venue_lat, venue_lng, signups_opened_at)
  select x, 's88', 'MARKERS88', now() + interval '20 days', 'live', true, 'venue', 'Lawn', 24.5, 54.4, now() - interval '1 day' from unnest(array[a, b]) x;

  -- ================= row 3: the own day =================
  for i in 1..70 loop perform pg_temp.s88_reader(i, case when i % 3 = 0 then b else a end, 'weekly', false); end loop;
  perform pg_temp.s88_t('G10 the first seven: tomorrow and on', (select string_agg(weekly_day::text, ' ' order by confirmed_at) from (select * from jc_digest_prefs order by confirmed_at limit 7) x),
    (select string_agg(((dow + g) % 7)::text, ' ' order by g) from generate_series(1, 7) g));
  perform pg_temp.s88_t('G11 70 readers', (select string_agg(x.c::text, ' ') from (select count(*) as c from jc_digest_prefs group by weekly_day) x), '10 10 10 10 10 10 10');
  delete from jc_digest_prefs where user_id in (select user_id from jc_digest_prefs where weekly_day = (dow + 4) % 7 order by user_id limit 1);
  perform pg_temp.s88_reader(71, a, 'weekly', false);
  perform pg_temp.s88_t('G12 the emptiest day, not the soonest', pg_temp.s88_pref(71) ->> 'weekly_day', ((dow + 4) % 7)::text);
  perform pg_temp.s88_t('G13 nothing is dealt with yet', pg_temp.s88_pref(71) ->> 'weekly_on', (now() at time zone 'UTC')::date::text);
  select count(*) into n from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2 and mode = 'ExclusiveLock'
     and classid::bigint = hashtext('jc_digest')::bigint & 4294967295 and objid::bigint = hashtext('day')::bigint & 4294967295;
  perform pg_temp.s88_t('G14 locked', n::text, '1');
  select prosrc into e from pg_proc where oid = 'jc_private.digest_day_give()'::regprocedure;
  perform pg_temp.s88_t('G15 before it counts', (position('pg_advisory_xact_lock' in e) between 1 and position('from jc_digest_prefs' in e))::text, 'true');
  -- the three ways: confirming, the app, the link in the email
  perform pg_temp.s88_clear();
  perform pg_temp.s88_reader(1, a, 'weekly'); update jc_digest_prefs set confirmed_at = null, confirmed_fp = null, weekly_day = null, weekly_on = null where true;
  update jc_digest_prefs set lang = 'ar' where true;
  perform pg_temp.s88_t('G16 never confirmed takes no day', pg_temp.s88_pref(1) ->> 'weekly_day', null);
  perform pg_temp.s88_t('G17 nor does the answer name one', (pg_temp.s88_q(pg_temp.s88_u(1), 'jc_digest_get()') ? 'day')::text, 'false');
  select o_code into e from jc_private.digest_code_new(pg_temp.s88_u(1));
  v := pg_temp.s88_q(pg_temp.s88_u(1), format('jc_digest_confirm(%L)', e));
  perform pg_temp.s88_t('G18 confirmed', concat_ws(' ', v ->> 'state', v ->> 'day'), 'on ' || (dow + 1) % 7);
  perform pg_temp.s88_reader(2, a, 'daily');
  perform pg_temp.s88_t('G19 Daily has none', pg_temp.s88_pref(2) ->> 'weekly_day', null);
  v := pg_temp.s88_q(pg_temp.s88_u(2), $q$jc_digest_save('weekly', 'en', '{}', '{events}')$q$);
  perform pg_temp.s88_t('G20 changed in the app', concat_ws(' ', v ->> 'how', v ->> 'day'), 'weekly ' || (dow + 2) % 7);
  perform pg_temp.s88_reader(3, a, 'daily');
  perform pg_temp.s88_srv(format('jc_digest_link(%L, ''weekly'')', md5('s883')));
  perform pg_temp.s88_t('G21 changed by the link', pg_temp.s88_pref(3) ->> 'weekly_day', ((dow + 3) % 7)::text);

  -- ================= row 4: the day stays =================
  e := pg_temp.s88_pref(2) ->> 'weekly_day';
  v := pg_temp.s88_q(pg_temp.s88_u(2), $q$jc_digest_save('daily', 'en', '{}', '{events}')$q$);
  perform pg_temp.s88_t('G22 Daily names no day', concat_ws(' ', v ->> 'how', v ->> 'day'), 'daily');
  perform pg_temp.s88_reader(4, a, 'weekly');
  perform pg_temp.s88_t('G23 while on Daily their day is free', pg_temp.s88_pref(4) ->> 'weekly_day', e);
  perform pg_temp.s88_q(pg_temp.s88_u(2), $q$jc_digest_save('weekly', 'en', '{}', '{events}')$q$);
  perform pg_temp.s88_t('G24 Weekly again', pg_temp.s88_pref(2) ->> 'weekly_day', e);
  perform pg_temp.s88_q(pg_temp.s88_u(2), $q$jc_digest_save('weekly', 'ar', '{pets}', '{events,pets}')$q$);
  perform pg_temp.s88_srv(format('jc_digest_event(%L, ''bounced'', now())', pg_temp.s88_mail(2)));
  perform pg_temp.s88_t('G25 language, sections and a pause', concat_ws(' ', pg_temp.s88_pref(2) ->> 'paused', pg_temp.s88_pref(2) ->> 'weekly_day'), 'bounced ' || e);
  update auth.users set email = 'new2' || chr(64) || 's88.test' where id = pg_temp.s88_u(2);
  select o_code into f from jc_private.digest_code_new(pg_temp.s88_u(2)); perform pg_temp.s88_q(pg_temp.s88_u(2), format('jc_digest_confirm(%L)', f));
  perform pg_temp.s88_t('G26 a new address', concat_ws(' ', jc_private.digest_state(pg_temp.s88_u(2)), pg_temp.s88_pref(2) ->> 'weekly_day'), 'on ' || e);
  perform pg_temp.s88_q(pg_temp.s88_u(1), 'jc_digest_off()'); perform pg_temp.s88_reader(1, a, 'weekly');
  perform pg_temp.s88_t('G27 off, then on: given anew', (pg_temp.s88_pref(1) ->> 'weekly_on') || ' ' || (pg_temp.s88_pref(1) ->> 'weekly_day'), (now() at time zone 'UTC')::date || ' ' || (dow + 1) % 7);
  update auth.users set email = pg_temp.s88_mail(2) where id = pg_temp.s88_u(2);

  -- ================= row 8: when a run starts; row 2: held or off =================
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily');
  for r in select * from (values ('08:59', 'early'), ('00:00', 'early'), ('12:00', 'late'), ('23:59', 'late')) x(t, want) loop
    perform pg_temp.s88_clock(r.t::time);
    perform pg_temp.s88_t('G30 at ' || r.t, pg_temp.s88_start() ->> 'why', r.want);
  end loop;
  perform pg_temp.s88_clock('09:30');
  perform jc_private.digest_hold('by_hand'); perform pg_temp.s88_t('G31 held', pg_temp.s88_start() ->> 'why', 'held'); perform jc_private.digest_resume();
  update jc_communities set digest_on = false where id like 'testville98%'; perform pg_temp.s88_t('G32 switched off', pg_temp.s88_start() ->> 'why', 'off'); update jc_communities set digest_on = true where id like 'testville98%';
  update jc_digest_prefs set paused = 'bounced' where true; perform pg_temp.s88_t('G33 nobody', pg_temp.s88_start() ->> 'why', 'nobody'); update jc_digest_prefs set paused = null where true;
  perform pg_temp.s88_t('G34 nothing was changed by any of these', (select count(*) from jc_digest_runs) || ' ' || pg_temp.s88_in() || ' ' || pg_temp.s88_alarms(), '0 0 by_hand-');
  foreach e in array array['09:00', '11:59'] loop
    perform pg_temp.s88_clock(e::time);
    perform pg_temp.s88_t('G35 starts at ' || e, pg_temp.s88_start() ->> 'readers', '1');
    if e = '09:00' then delete from jc_digest_runs where true; end if;
  end loop;
  perform pg_temp.s88_clock('10:00'); run := pg_temp.s88_open();
  perform pg_temp.s88_t('G36 one is open', pg_temp.s88_start()::text, jsonb_build_object('run', null, 'why', 'not_finished', 'open', run, 'stage', 'handing')::text);
  perform pg_temp.s88_hand(); perform pg_temp.s88_check(); perform pg_temp.s88_result('daily', 'sent'); perform pg_temp.s88_emptied();
  perform pg_temp.s88_t('G37 once a day', pg_temp.s88_start() ->> 'why', 'already');
  select count(*) into n from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2 and mode = 'ExclusiveLock'
     and classid::bigint = hashtext('jc_digest')::bigint & 4294967295 and objid::bigint = hashtext('run')::bigint & 4294967295;
  perform pg_temp.s88_t('G38 locked', n::text, '1');
  select prosrc into e from pg_proc where oid = 'public.jc_digest_run_start()'::regprocedure;
  perform pg_temp.s88_t('G39 before it looks', (position('pg_advisory_xact_lock' in e) between 1 and position('from jc_digest_runs' in e))::text, 'true');

  -- ================= row 6: who is due =================
  for r in select row_number() over () as i, * from (values
      ('daily', 'true', 1), ('daily', $q$paused = 'bounced'$q$, 0), ('daily', $q$paused = 'reported'$q$, 0), ('daily', 'confirmed_at = null, confirmed_fp = null', 0), ('daily', $q$confirmed_fp = 'x'$q$, 0),
      ('weekly', 'true', 1)) x(how, change, want) loop
    perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, r.how); if r.how = 'weekly' then perform pg_temp.s88_own(1, 0); end if;
    if r.change <> 'true' then execute 'update jc_digest_prefs set ' || r.change || ' where true'; end if;
    perform pg_temp.s88_t('G40 ' || r.how || ', ' || r.change, coalesce(pg_temp.s88_start() ->> 'readers', '0'), r.want::text);
  end loop;
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_reader(2, b, 'daily'); update jc_communities set digest_on = false where id = b;
  perform pg_temp.s88_t('G41 the other community is off', pg_temp.s88_morning(), 'u1');
  -- a weekly reader's week. The own day is today; then what each later morning brings
  for r in select * from (values ('sent', 'u1 nobody nobody nobody nobody nobody nobody u1'), ('unknown', 'u1 nobody nobody nobody nobody nobody nobody u1'),
                                 ('failed', 'u1 u1 nobody nobody nobody nobody nobody u1'), ('none', '- u1 nobody nobody nobody nobody nobody u1')) x(first, want) loop
    perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'weekly'); perform pg_temp.s88_own(1, 0); f := '';
    for i in 0..7 loop
      f := f || ' ' || case when i = 0 and r.first = 'none' then '-' else pg_temp.s88_morning(case when i <= 1 and r.first = 'failed' then 'failed' when i = 0 and r.first = 'unknown' then 'unknown' else 'sent' end) end;
      perform pg_temp.s88_night();
    end loop;
    perform pg_temp.s88_t('G42 own day: ' || r.first, btrim(f), r.want);
  end loop;
  -- held on the own day and the day after
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'weekly'); perform pg_temp.s88_own(1, 0); perform jc_private.digest_hold('by_hand'); f := '';
  for i in 0..7 loop if i = 2 then perform jc_private.digest_resume(); end if; f := f || ' ' || pg_temp.s88_morning(); perform pg_temp.s88_night(); end loop;
  perform pg_temp.s88_t('G43 held for two mornings', btrim(f), 'held held nobody nobody nobody nobody nobody u1');
  -- just given a day: not the same morning, and no second try for a day that never was
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'weekly'); f := '';
  for i in 0..8 loop f := f || ' ' || pg_temp.s88_morning(); perform pg_temp.s88_night(); end loop;
  perform pg_temp.s88_t('G44 the first week', btrim(f), 'nobody u1 nobody nobody nobody nobody nobody nobody u1');
  perform pg_temp.s88_clear(); for i in 1..6 loop perform pg_temp.s88_reader(i, a, 'weekly'); end loop; perform pg_temp.s88_reader(7, a, 'weekly'); delete from jc_digest_prefs where user_id <> pg_temp.s88_u(7); f := '';
  for i in 0..7 loop f := f || ' ' || pg_temp.s88_morning(); perform pg_temp.s88_night(); end loop;
  perform pg_temp.s88_t('G45 given today''s weekday: next week', btrim(f), 'nobody nobody nobody nobody nobody nobody nobody u7');
  -- changed on the day itself, both ways
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_reader(2, a, 'weekly'); perform pg_temp.s88_own(2, 0);
  perform pg_temp.s88_t('G46 both this morning', pg_temp.s88_morning(), 'u1 u2');
  perform pg_temp.s88_q(pg_temp.s88_u(1), $q$jc_digest_save('weekly', 'en', '{}', '{events}')$q$); perform pg_temp.s88_own(1, 0);
  perform pg_temp.s88_q(pg_temp.s88_u(2), $q$jc_digest_save('daily', 'en', '{}', '{events}')$q$);
  perform pg_temp.s88_t('G47 no second one today', pg_temp.s88_morning(), 'already');

  -- ================= row 7: the slow start =================
  perform pg_temp.s88_clear(); for i in 1..25 loop perform pg_temp.s88_reader(i, a, 'daily', false); end loop;
  perform pg_temp.s88_t('G50 25 daily', pg_temp.s88_start() ->> 'readers', '20');
  perform pg_temp.s88_t('G51 in the order they confirmed', (select string_agg(right(user_id::text, 2), ' ' order by user_id) from jc_digest_prefs where let_in_at is null), '21 22 23 24 25');
  perform pg_temp.s88_t('G52 who waits is told, who is in is not', concat_ws(' ', pg_temp.s88_q(pg_temp.s88_u(21), 'jc_digest_get()') ->> 'queued', pg_temp.s88_q(pg_temp.s88_u(20), 'jc_digest_get()') ->> 'queued'), 'true');
  update jc_digest_prefs set confirmed_at = now() + interval '1 second' where user_id = pg_temp.s88_u(22);
  perform pg_temp.s88_t('G53 confirmed since: not yet known', (pg_temp.s88_q(pg_temp.s88_u(22), 'jc_digest_get()') ? 'queued')::text, 'false');
  -- a place comes free: off, a pause
  perform pg_temp.s88_q(pg_temp.s88_u(3), 'jc_digest_off()'); update jc_digest_prefs set paused = 'reported' where user_id = pg_temp.s88_u(4); perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G54 the next two', (select string_agg(right(user_id::text, 2), ' ' order by user_id) from jc_digest_prefs where let_in_at is null), '04 22 24 25');
  update jc_digest_prefs set paused = null where true; perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G55 back from a pause, but it is full; the others stay', (select string_agg(right(user_id::text, 2), ' ' order by user_id) from jc_digest_prefs where let_in_at is null), '04 22 24 25');
  -- 20 daily and a weekly one: full on every day
  perform pg_temp.s88_clear(); for i in 1..20 loop perform pg_temp.s88_reader(i, a, 'daily', false); end loop; perform pg_temp.s88_reader(21, a, 'weekly', false); perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G56 no room for a weekly one', pg_temp.s88_in() || ' ' || coalesce(pg_temp.s88_pref(21) ->> 'let_in_at', 'waits'), '20 waits');
  -- 140 weekly: 20 a day, all in; a daily one doesn't fit, and doesn't stop the weekly one after them
  perform pg_temp.s88_clear(); for i in 1..90 loop perform pg_temp.s88_reader(i, a, 'weekly', false); end loop; for i in 101..150 loop perform pg_temp.s88_reader(i, b, 'weekly', false); end loop; perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G57 140 weekly', pg_temp.s88_in()::text, '140');
  delete from jc_digest_prefs where user_id = pg_temp.s88_u(1); perform pg_temp.s88_reader(151, a, 'daily', false); perform pg_temp.s88_reader(152, a, 'weekly', false); perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G58 the one after fits', concat_ws(' ', coalesce(pg_temp.s88_pref(151) ->> 'let_in_how', 'waits'), pg_temp.s88_pref(152) ->> 'let_in_how'), 'waits weekly');
  -- Weekly to Daily gives the place up; Daily to Weekly keeps it
  update jc_digest_prefs set how = 'daily' where user_id = pg_temp.s88_u(2); perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G59 Weekly to Daily', coalesce(pg_temp.s88_pref(2) ->> 'let_in_how', 'waits'), 'waits');
  e := pg_temp.s88_pref(2) ->> 'weekly_day'; for i in 153..159 loop perform pg_temp.s88_reader(i, a, 'weekly', false); update jc_digest_prefs set weekly_day = e::int where user_id = pg_temp.s88_u(i); end loop; perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G59 the next one took it', (select count(*)::text from jc_digest_prefs where user_id between pg_temp.s88_u(153) and pg_temp.s88_u(159) and let_in_at is not null), '1');
  update jc_communities set digest_on = false where id = b; perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G59 a community switched off frees its places', (select count(*)::text from jc_digest_prefs where community_id = b and let_in_at is not null), '0');
  -- given up at once, also when it is over before the next morning
  perform pg_temp.s88_clear(); for i in 1..2 loop perform pg_temp.s88_reader(i, a, 'weekly', false); end loop; perform jc_private.digest_let_in(current_date);
  update jc_digest_prefs set paused = 'bounced' where user_id = pg_temp.s88_u(1); update jc_digest_prefs set paused = null where true;
  update jc_digest_prefs set how = 'daily' where user_id = pg_temp.s88_u(2); update jc_digest_prefs set how = 'weekly' where true;
  perform pg_temp.s88_t('G59 a short pause, or Daily for an hour', pg_temp.s88_in()::text, '0');
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform jc_private.digest_let_in(current_date); update jc_digest_prefs set how = 'weekly' where true; perform jc_private.digest_let_in(current_date);
  perform pg_temp.s88_t('G60 Daily to Weekly', pg_temp.s88_pref(1) ->> 'let_in_how', 'weekly');
  -- the steps: the limit on a morning, by how many came before it. Those without an email don't count
  for r in select * from (values (1, 20), (14, 20), (15, 40), (21, 40), (22, 80), (28, 80), (29, null)) x(morning, want) loop
    delete from jc_digest_runs where true; perform pg_temp.s88_past(r.morning - 1);
    insert into jc_digest_runs (day, tz, stage, failed, nothing) select date '2021-01-01' + g, 'past', 'done', 3, 3 from generate_series(1, 30) g;
    perform pg_temp.s88_t('G61 morning ' || r.morning, jc_private.digest_limit(current_date)::text, r.want::text);
  end loop;
  -- the first run of a morning doesn't lift the limit for the second time zone's
  delete from jc_digest_runs where true; perform pg_temp.s88_past(13); insert into jc_digest_runs (day, tz, stage, sent) values (current_date, 'here', 'done', 5);
  perform pg_temp.s88_t('G61 the same morning', jc_private.digest_limit(current_date)::text || ' ' || jc_private.digest_limit(current_date + 1), '20 40');
  perform pg_temp.s88_clear(); for i in 1..25 loop perform pg_temp.s88_reader(i, a, 'daily', false); end loop; insert into jc_digest_runs (day, tz, stage, sent) values ((now() at time zone 'UTC')::date, 'here', 'done', 5);
  perform pg_temp.s88_t('G61 two time zones share a morning''s room', pg_temp.s88_start() ->> 'readers', '15');
  perform pg_temp.s88_clear(); perform pg_temp.s88_past(28); for i in 1..90 loop perform pg_temp.s88_reader(i, a, 'daily', false); end loop;
  perform pg_temp.s88_t('G62 no limit any more', pg_temp.s88_start() ->> 'readers', '90');
  update jc_digest_prefs set let_in_at = null, let_in_how = null where user_id = pg_temp.s88_u(1); update jc_digest_runs set started_at = now() where stage <> 'done';
  perform pg_temp.s88_t('G62 and nobody is told to wait', (pg_temp.s88_q(pg_temp.s88_u(1), 'jc_digest_get()') ? 'queued')::text, 'false');
  -- 18 whose morning it is, 5 second tries: two of them fit
  perform pg_temp.s88_clear(); for i in 1..23 loop perform pg_temp.s88_reader(i, a, 'weekly', false); perform pg_temp.s88_own(i, case when i <= 5 then -1 else 0 end); end loop;
  e := pg_temp.s88_start() ->> 'readers';
  perform pg_temp.s88_t('G63 second tries last, never over the limit', concat_ws(' ', e, (select string_agg(turn || ':' || c, ' ' order by turn) from (select turn, count(*) as c from jc_digest_run_readers group by turn) x)), '20 1:18 2:2');

  -- ================= row 9: handing over =================
  perform pg_temp.s88_clear(); perform pg_temp.s88_past(28); for i in 1..51 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop; perform pg_temp.s88_start();
  v := pg_temp.s88_give(500);
  perform pg_temp.s88_t('G70 51 due', jsonb_array_length(v -> 'readers') || ' and ' || (v ->> 'left'), '50 and 1');
  v := pg_temp.s88_give(); perform pg_temp.s88_t('G71 the last one', jsonb_array_length(v -> 'readers') || ' and ' || (v ->> 'left'), '1 and 0');
  perform pg_temp.s88_t('G72 nobody twice', jsonb_array_length(pg_temp.s88_give() -> 'readers')::text, '0');
  -- MCO-c (G74b): each reader comes with their own community, two of them in one morning
  perform pg_temp.s88_clear(); perform pg_temp.s88_past(28); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_reader(2, b, 'daily'); perform pg_temp.s88_start(); v := pg_temp.s88_give();
  perform pg_temp.s88_t('G74b each with their own community', (select string_agg(x ->> 'community', ' ' order by x ->> 'address') from jsonb_array_elements(v -> 'readers') x), a || ' ' || b);
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'weekly'); perform pg_temp.s88_own(1, 0); perform pg_temp.s88_reader(2, a, 'daily', false); perform pg_temp.s88_reader(3, a, 'daily'); perform pg_temp.s88_reader(4, a, 'daily');
  perform pg_temp.s88_reader(6, a, 'weekly', false);  delete from jc_home_members where user_id in (pg_temp.s88_u(2), pg_temp.s88_u(6)); perform pg_temp.s88_own(6, 0);
  perform jc_private.digest_contact_save(pg_temp.s88_u(1), 'old1', now());
  perform pg_temp.s88_start(); perform pg_temp.s88_q(pg_temp.s88_u(4), 'jc_digest_off()');
  -- the builder fails for reader 3 only
  select pg_get_functiondef('jc_private.digest_content(uuid,timestamptz)'::regprocedure) into f;
  execute regexp_replace(f, '\nbegin\n', E'\nbegin\n  if p_user = ''' || pg_temp.s88_u(3) || E'''::uuid then raise exception ''MARKERS88 for %'', p_user; end if;\n');
  v := pg_temp.s88_give(); execute f;
  perform pg_temp.s88_t('G73 one is handed over', jsonb_array_length(v -> 'readers')::text, '1');
  w := v -> 'readers' -> 0;
  perform pg_temp.s88_t('G74 what comes with it', (w - 'id' - 'sections')::text, jsonb_build_object('address', pg_temp.s88_mail(1), 'contact', 'old1', 'how', 'weekly', 'lang', 'en', 'day', dow, 'code', md5('s881'), 'community', a /* MCO-c */)::text);
  perform pg_temp.s88_t('G75 the sections, as the builder makes them', (w -> 'sections')::text, (jc_private.digest_content(pg_temp.s88_u(1), null) -> 'sections')::text);
  perform pg_temp.s88_t('G76 the marker is in them: the search below means something', (w::text like '%MARKERS88%')::text, 'true');
  perform pg_temp.s88_t('G77 a failure and two with nothing to say; the one turned off is neither', pg_temp.s88_nums(), '0 sent 1 failed 2 nothing handing');
  perform pg_temp.s88_t('G78 nothing to say on the own day: dealt with', pg_temp.s88_pref(6) ->> 'weekly_on', (now() at time zone 'UTC')::date::text);
  perform pg_temp.s88_t('G79 the failed one keeps the moment', pg_temp.s88_pref(3) ->> 'daily_at', null);
  select string_agg(t.x, ', ') into e from (select c.relname as x, (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I y where y::text like ''%%MARKERS88%%''', c.relname), false, true, '')))[1]::text::int as n
     from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r') t where t.n > 0 and t.x <> 'jc_events';
  perform pg_temp.s88_t('G80 the sections are stored nowhere', e, null);
  perform pg_temp.s88_t('G81 no address on the list', (select count(*)::text from jc_digest_run_readers x where x::text like '%s88.test%'), '0');
  select string_agg(m[1], ' / ') into e from pg_proc p join pg_namespace s on s.oid = p.pronamespace, regexp_matches(p.prosrc, 'raise (?:warning|notice|log) ([^;]*);', 'g') m where p.proname = any (fns);
  perform pg_temp.s88_t('G82 what is logged', e, '''jc_digest_run_give: a digest was not built, error %'', sqlstate');

  -- ================= row 10: the answers =================
  perform pg_temp.s88_clear(); for i in 1..8 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop;
  perform jc_private.digest_contact_save(pg_temp.s88_u(2), 'old2', now()); perform pg_temp.s88_start(); t0 := clock_timestamp(); perform pg_temp.s88_give(7);
  perform pg_temp.s88_t('G83 read a few seconds early', (select bool_and(read_at between t0 - interval '5 seconds' and clock_timestamp() - interval '4 seconds')::text from jc_digest_run_readers where state = 'given'), 'true');
  -- the one still waiting is handed over too, so that all eight are known
  perform pg_temp.s88_give();
  perform pg_temp.s88_t('G84 ready', pg_temp.s88_answer(1, 'ready', 'c1')::text, '1');
  perform pg_temp.s88_t('G85 the same one again', pg_temp.s88_answer(1, 'failed', 'c1')::text || ' ' || (pg_temp.s88_item(1) ->> 'state'), '0 ready');
  perform pg_temp.s88_t('G86 another id than before', pg_temp.s88_answer(2, 'ready', 'c2')::text || ' ' || (pg_temp.s88_srv('jc_digest_contacts_due(100)') ->> 0), '1 old2');
  foreach e in array array['u3' || chr(64) || 's88.test', '', 'a b'] loop
    i := case e when '' then 4 when 'a b' then 5 else 3 end;
    perform pg_temp.s88_t('G87 an id in an unexpected form: ' || i, pg_temp.s88_answer(i, 'ready', e)::text || ' ' || (pg_temp.s88_item(i) ->> 'state'), '0 over');
  end loop;
  perform pg_temp.s88_t('G88 failed', pg_temp.s88_answer(6, 'failed', null)::text || ' ' || pg_temp.s88_nums(), '0 0 sent 4 failed 0 nothing handing');
  update jc_digest_run_readers set read_at = now() - interval '1 minute' where user_id = pg_temp.s88_u(7); update jc_digest_prefs set confirmed_at = now() - interval '30 seconds' where user_id = pg_temp.s88_u(7);
  perform pg_temp.s88_answer(7, 'ready', 'c7');
  perform pg_temp.s88_t('G89 an address confirmed after it was read', (pg_temp.s88_srv('jc_digest_contacts_due(100)') ? 'c7')::text, 'true');
  v := pg_temp.s88_item(8);
  foreach e in array array['{}', '[1]', '[{"id": 5, "result": "ready"}]', '[{"id": "x"}]', '[{"id": "x", "result": "sent"}]'] loop
    perform pg_temp.s88_t('G90 malformed: ' || e, pg_temp.s88_srv(format('jc_digest_run_answers(%s, %L)', pg_temp.s88_open(), case when e like '[{%' then jsonb_build_array(jsonb_build_object('id', v ->> 'id', 'result', 'ready', 'contact', 'c8')) || e::jsonb else e::jsonb end)) ->> 'raised', 'BAD_RESULTS');
  end loop;
  perform pg_temp.s88_t('G91 and nothing changed', pg_temp.s88_item(8)::text, v::text);
  perform pg_temp.s88_t('G92 nobody of this run', pg_temp.s88_srv(format('jc_digest_run_answers(%s, %L)', pg_temp.s88_open(), jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'result', 'ready', 'contact', 'cx'))))::text || ' ' || (select count(*) from jc_digest_contacts where contact_id = 'cx'), '0 0');
  perform pg_temp.s88_t('G93 no such run', pg_temp.s88_srv(format('jc_digest_run_answers(0, %L)', jsonb_build_array(jsonb_build_object('id', v ->> 'id', 'result', 'ready', 'contact', 'c8'))))::text || ' ' || (pg_temp.s88_item(8) ->> 'state'), '0 given');

  -- ================= row 11: the last check =================
  -- 1 stays; 2 off; 3 account deleted; 4 paused; 5 another address; 6 Weekly now; 7 never answered, contact known; 8 failed, contact known; 9 fine
  perform pg_temp.s88_clear(); for i in 1..9 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop;
  perform jc_private.digest_contact_save(pg_temp.s88_u(7), 'c7', now()); perform jc_private.digest_contact_save(pg_temp.s88_u(8), 'c8', now());
  perform pg_temp.s88_start(); perform pg_temp.s88_give();
  foreach i in array array[1, 2, 3, 4, 5, 6, 9] loop perform pg_temp.s88_answer(i, 'ready', 'c' || i); end loop; perform pg_temp.s88_answer(8, 'failed', null);
  perform pg_temp.s88_q(pg_temp.s88_u(2), 'jc_digest_off()'); delete from jc_accounts where user_id = pg_temp.s88_u(3); update jc_digest_prefs set paused = 'reported' where user_id = pg_temp.s88_u(4);
  update auth.users set email = 'new5' || chr(64) || 's88.test' where id = pg_temp.s88_u(5); update jc_digest_prefs set how = 'weekly' where user_id = pg_temp.s88_u(6);
  v := pg_temp.s88_check();
  perform pg_temp.s88_t('G100 yes, and who is out', v::text, jsonb_build_object('go', true, 'out', '["c2", "c3", "c4", "c5", "c6", "c7", "c8"]'::jsonb, 'readers', 2, 'unanswered', jsonb_build_array(pg_temp.s88_item(7) ->> 'id'))::text);
  perform pg_temp.s88_t('G101 asked again', pg_temp.s88_check()::text, '{"go": false, "out": [], "why": "stage", "readers": 0, "unanswered": []}'::jsonb::text);
  perform pg_temp.s88_t('G102 nobody more is handed over', pg_temp.s88_give() ->> 'why', 'stage');
  perform pg_temp.s88_t('G103 two failures: never answered, failed. Leaving is none', pg_temp.s88_nums(), '0 sent 2 failed 0 nothing sending');
  perform pg_temp.s88_t('G104 off or deleted: to delete at Resend', (select string_agg(x, ' ' order by x) from jsonb_array_elements_text(pg_temp.s88_srv('jc_digest_contacts_due(100)')) x), 'c2 c3 c4 c5');
  perform pg_temp.s88_result('daily', 'sent');
  perform pg_temp.s88_t('G105 only those two', concat_ws(' ', pg_temp.s88_nums(), pg_temp.s88_pref(6) ->> 'daily_at'), '2 sent 2 failed 0 nothing emptying');
  update auth.users set email = pg_temp.s88_mail(5) where id = pg_temp.s88_u(5);
  -- a no, at each stage and for each reason
  for r in select * from (values ('held', 0), ('held', 1), ('off', 0), ('off', 1), ('late', 0), ('late', 1), ('yesterday', 1), ('nobody', 1)) x(why, handed) loop
    perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_start(); if r.handed = 1 then perform pg_temp.s88_hand(); end if;
    case r.why when 'held' then perform jc_private.digest_hold('by_hand'); when 'off' then update jc_communities set digest_on = false where id like 'testville98%';
               when 'late' then perform pg_temp.s88_clock('12:00'); when 'yesterday' then perform pg_temp.s88_night(); else perform pg_temp.s88_q(pg_temp.s88_u(1), 'jc_digest_off()'); end case;
    if r.why <> 'nobody' then perform pg_temp.s88_t('G106 no one more: ' || r.why || r.handed, jsonb_array_length(pg_temp.s88_give() -> 'readers')::text, '0'); end if;
    v := pg_temp.s88_check();
    perform pg_temp.s88_t('G107 no: ' || r.why || r.handed, concat_ws(' ', v ->> 'go', v ->> 'why', (select stage from jc_digest_runs)), 'false ' || case r.why when 'yesterday' then 'late' else r.why end || ' emptying');
    perform pg_temp.s88_t('G108 nothing to report: ' || r.why || r.handed, pg_temp.s88_result('daily', 'sent')::text || ' ' || coalesce(pg_temp.s88_pref(1) ->> 'daily_at', '-'), '0 -');
    perform pg_temp.s88_t('G109 emptied and finished: ' || r.why || r.handed, pg_temp.s88_emptied() ->> 'finished', 'true');
  end loop;
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_start(); perform pg_temp.s88_hand(); perform pg_temp.s88_clock('11:59');
  perform pg_temp.s88_t('G110 11:59 is in time', pg_temp.s88_check() ->> 'go', 'true');

  -- a new address, confirmed before the contact with the old one was deleted: that contact is never used again
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(1), 'oldmail', now() - interval '2 days');
  perform pg_temp.s88_reader(2, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(2), 'fine2', now()); perform pg_temp.s88_start();
  update jc_digest_prefs set confirmed_at = now() - interval '1 minute' where user_id = pg_temp.s88_u(1); v := pg_temp.s88_give();
  perform pg_temp.s88_t('G180 not handed over', (select string_agg(coalesce(x ->> 'contact', 'none'), ' ' order by x ->> 'address') from jsonb_array_elements(v -> 'readers') x), 'none fine2');
  perform pg_temp.s88_answer(1, 'ready', 'new1'); perform pg_temp.s88_answer(2, 'ready', 'fine2');
  perform pg_temp.s88_t('G180 and still to be deleted', (pg_temp.s88_check() - 'unanswered')::text || ' ' || pg_temp.s88_srv('jc_digest_contacts_due(100)')::text, '{"go": true, "out": [], "readers": 2} ["oldmail"]');
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(1), 'oldmail', now() - interval '2 days'); update jc_digest_prefs set confirmed_at = now() - interval '1 minute' where true;
  perform pg_temp.s88_start(); perform pg_temp.s88_t('G180 nor listed at the start', pg_temp.s88_item(1) ->> 'contact_id', null);
  -- ids of two readers mixed up: neither gets an email, and both contacts are taken out and emptied. 3 is fine; 4's contact belongs to 6, whose morning it isn't
  perform pg_temp.s88_clear(); for i in 1..4 loop perform pg_temp.s88_reader(i, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(i), 'm' || i, now()); end loop;
  perform pg_temp.s88_reader(6, a, 'weekly'); perform jc_private.digest_contact_save(pg_temp.s88_u(6), 'm6', now()); perform pg_temp.s88_own(6, 3); perform pg_temp.s88_start(); perform pg_temp.s88_give();
  perform pg_temp.s88_answer(1, 'ready', 'm2'); perform pg_temp.s88_answer(2, 'ready', 'm1'); perform pg_temp.s88_answer(3, 'ready', 'm3'); perform pg_temp.s88_answer(4, 'ready', 'm6');
  perform pg_temp.s88_t('G181 mixed up', (pg_temp.s88_check() - 'unanswered')::text || ' ' || pg_temp.s88_nums(), '{"go": true, "out": ["m1", "m2", "m4", "m6"], "readers": 1} 0 sent 3 failed 0 nothing sending');
  perform pg_temp.s88_t('G181 every contact is still its own reader''s', (select string_agg(contact_id || right(user_id::text, 1), ' ' order by contact_id) from jc_digest_contacts), 'm11 m22 m33 m44 m66');
  perform pg_temp.s88_result('daily', 'sent'); v := pg_temp.s88_srv(format('jc_digest_run_emptied(%s, null)', pg_temp.s88_open()));
  perform pg_temp.s88_t('G181 emptied: every one that may hold any', (select string_agg(distinct x ->> 'contact', ' ' order by x ->> 'contact') from jsonb_array_elements(v -> 'left') x), 'm1 m2 m3 m4 m6');
  -- the same after the last check, and with a contact that simply replaces the one Commons knew
  for r in select * from (values ('replaced', 'q9', 'q1 q2 q9'), ('mixed up', 'q2', 'q1 q2')) x(what, says, want) loop
    perform pg_temp.s88_clear(); for i in 1..2 loop perform pg_temp.s88_reader(i, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(i), 'q' || i, now()); end loop; perform pg_temp.s88_start(); perform pg_temp.s88_give();
    if r.what = 'replaced' then perform pg_temp.s88_answer(1, 'ready', r.says); perform pg_temp.s88_answer(2, 'ready', 'q2'); perform pg_temp.s88_check();
    else perform pg_temp.s88_answer(1, 'ready', 'q1'); perform pg_temp.s88_answer(2, 'ready', 'q2'); perform pg_temp.s88_check(); perform pg_temp.s88_answer(1, 'ready', r.says); perform pg_temp.s88_answer(1, 'ready', r.says); end if;
    f := pg_temp.s88_result('daily', 'sent')::text; v := pg_temp.s88_srv(format('jc_digest_run_emptied(%s, null)', pg_temp.s88_open()));
    perform pg_temp.s88_t('G187 the contact handed over is emptied too, ' || r.what, f || ' ' || (select string_agg(distinct x ->> 'contact', ' ' order by x ->> 'contact') from jsonb_array_elements(v -> 'left') x) || ' ' || (pg_temp.s88_emptied() ->> 'finished'), '2 ' || r.want || ' true');
  end loop;
  -- a contact still to be deleted is never taken over, it has someone's address: they turned the digest off, deleted their account, or have a new address
  foreach e in array array['off', 'deleted', 'new address'] loop
    perform pg_temp.s88_clear(); for i in 1..2 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop; perform jc_private.digest_contact_save(pg_temp.s88_u(1), 'own1', now()); perform jc_private.digest_contact_save(pg_temp.s88_u(2), 'left2', now());
    case e when 'off' then perform pg_temp.s88_q(pg_temp.s88_u(2), 'jc_digest_off()'); when 'deleted' then delete from jc_accounts where user_id = pg_temp.s88_u(2);
           else update jc_digest_prefs set confirmed_at = now() + interval '1 minute' where user_id = pg_temp.s88_u(2); end case;
    perform pg_temp.s88_start(); perform pg_temp.s88_give();
    perform pg_temp.s88_t('G188 a contact to be deleted, ' || e, concat_ws(' ', pg_temp.s88_answer(1, 'ready', 'left2')::text, pg_temp.s88_item(1) ->> 'state', (select (user_id = pg_temp.s88_u(1))::text from jc_digest_contacts where contact_id = 'left2'), pg_temp.s88_srv('jc_digest_contacts_due(100)')::text,
      coalesce(pg_temp.s88_item(2) ->> 'state', '-'), pg_temp.s88_check() ->> 'out'), '0 over ' || case e when 'new address' then 'false ' else '' end || '["left2"] ' || case e when 'new address' then 'given' else '-' end || ' ["left2", "own1"]');
    if e = 'deleted' then insert into jc_accounts (user_id, community_id, display_name) values (pg_temp.s88_u(2), a, 'S88name2'); end if;
  end loop;
  -- mixed up within one call: the number leaves out the one that was ready first
  perform pg_temp.s88_clear(); for i in 1..2 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop; perform pg_temp.s88_start(); perform pg_temp.s88_give();
  perform pg_temp.s88_t('G189 the number of ready', pg_temp.s88_srv(format('jc_digest_run_answers(%s, %L)', pg_temp.s88_open(), jsonb_build_array(jsonb_build_object('id', pg_temp.s88_item(2) ->> 'id', 'result', 'ready', 'contact', 'w2'), jsonb_build_object('id', pg_temp.s88_item(1) ->> 'id', 'result', 'ready', 'contact', 'w2'))))::text || ' ' || pg_temp.s88_nums(), '0 0 sent 2 failed 0 nothing handing');
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_start(); perform pg_temp.s88_give();
  perform pg_temp.s88_t('G189 one reader twice, with two contacts', pg_temp.s88_srv(format('jc_digest_run_answers(%s, %L)', pg_temp.s88_open(), jsonb_build_array(jsonb_build_object('id', pg_temp.s88_item(1) ->> 'id', 'result', 'ready', 'contact', 'w1'), jsonb_build_object('id', pg_temp.s88_item(1) ->> 'id', 'result', 'ready', 'contact', 'w3'))))::text || ' ' || pg_temp.s88_nums(), '0 0 sent 1 failed 0 nothing handing');
  -- told days late what happened, with a day given in between: that date doesn't go back
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_start(); perform pg_temp.s88_hand(); perform pg_temp.s88_check();
  update jc_digest_prefs set weekly_day = 3, weekly_on = (now() at time zone 'UTC')::date + 2 where true; perform pg_temp.s88_result('daily', 'sent');
  perform pg_temp.s88_t('G190 a late report', ((pg_temp.s88_pref(1) ->> 'weekly_on')::date - (now() at time zone 'UTC')::date)::text, '2');
  -- an answer that comes after the last check, with another contact than Commons knew: it is emptied too
  perform pg_temp.s88_clear(); for i in 1..2 loop perform pg_temp.s88_reader(i, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(i), 'n' || i, now()); end loop;
  perform pg_temp.s88_start(); perform pg_temp.s88_give(); perform pg_temp.s88_answer(2, 'ready', 'n2');
  perform pg_temp.s88_t('G182 the check names who was never answered', pg_temp.s88_check() ->> 'unanswered', jsonb_build_array(pg_temp.s88_item(1) ->> 'id')::text); perform pg_temp.s88_result('daily', 'sent');
  delete from jc_digest_contacts where contact_id = 'n1';                       -- gone at Resend: the sender made another, and died before it could say so
  v := pg_temp.s88_srv(format('jc_digest_run_emptied(%s, null)', pg_temp.s88_open()));
  perform pg_temp.s88_t('G182 not taken for emptied', (select x ->> 'answered' from jsonb_array_elements(v -> 'left') x where x ->> 'contact' = 'n1'), 'false');
  perform pg_temp.s88_srv(format('jc_digest_run_emptied(%s, %L)', pg_temp.s88_open(), jsonb_build_array(jsonb_build_object('id', pg_temp.s88_item(1) ->> 'id', 'result', 'gone')))); perform pg_temp.s88_answer(1, 'ready', 'n9');
  perform pg_temp.s88_t('G182 a late answer after all', concat_ws(' ', pg_temp.s88_item(1) ->> 'contact_id', pg_temp.s88_item(1) ->> 'holds', pg_temp.s88_item(1) ->> 'state', pg_temp.s88_nums()), 'n9 true over 1 sent 1 failed 0 nothing emptying');
  -- one failure counts once, whatever is said about it afterwards
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_start(); perform pg_temp.s88_give(); perform pg_temp.s88_answer(1, 'failed', null); perform pg_temp.s88_answer(1, 'failed', 'x1'); perform pg_temp.s88_answer(1, 'ready', 'x1');
  perform pg_temp.s88_t('G183 failed, three times over', concat_ws(' ', pg_temp.s88_nums(), pg_temp.s88_item(1) ->> 'contact_id', pg_temp.s88_item(1) ->> 'state'), '0 sent 1 failed 0 nothing handing x1 over');
  -- held while it is being sent: no second yes, what happened is still recorded, and it is still emptied
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_start(); perform pg_temp.s88_hand(); perform pg_temp.s88_check(); perform jc_private.digest_hold('by_hand'); update jc_communities set digest_on = false where id like 'testville98%';
  perform pg_temp.s88_t('G184 held while sending', concat_ws(' ', pg_temp.s88_check() ->> 'go', pg_temp.s88_result('daily', 'sent')::text, pg_temp.s88_emptied() ->> 'finished', pg_temp.s88_start() ->> 'why'), 'false 1 true off');
  -- Weekly, a Daily morning on the own day, Weekly again: no weekly one the next morning
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'weekly'); perform pg_temp.s88_own(1, 0); update jc_digest_prefs set how = 'daily' where true; f := pg_temp.s88_morning();
  update jc_digest_prefs set how = 'weekly' where true; perform pg_temp.s88_night();
  perform pg_temp.s88_t('G185 Daily on the own day', f || ' ' || pg_temp.s88_morning(), 'u1 nobody');
  -- the community's time zone is changed after today's run
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_morning(); update jc_communities set tz = replace(tz, 's88', 't88') where id like 'testville98%';
  perform pg_temp.s88_t('G186 another time zone, the same day', pg_temp.s88_start() ->> 'why', 'nobody');
  -- the local date counts, not UTC's: there it is tomorrow, or still yesterday
  for r in select * from (values (1, 'u1 u3'), (-1, 'u2 u3')) x(plus, want) loop
    perform pg_temp.s88_clear(); for i in 1..3 loop perform pg_temp.s88_reader(i, a, case i when 3 then 'daily' else 'weekly' end); end loop; perform pg_temp.s88_own(1, 1); perform pg_temp.s88_own(2, -1); perform pg_temp.s88_clock('09:30', r.plus);
    f := pg_temp.s88_morning();
    perform pg_temp.s88_t('G186 the local date ' || r.plus, f || ' ' || (coalesce((select day from jc_digest_runs) - (now() at time zone 'UTC')::date, 0)), r.want || ' ' || r.plus);
  end loop;
  -- two at once can't break each other off: the settings row is locked before the list's, as Off does
  select prosrc into e from pg_proc where oid = 'public.jc_digest_run_answers(bigint,jsonb)'::regprocedure; select prosrc into f from pg_proc where oid = 'public.jc_digest_run_give(bigint,int)'::regprocedure;
  perform pg_temp.s88_t('G186 the order of the locks', (position('for no key update' in e) between 1 and position('read_at is not null for update' in e))::text || ' ' || (position('for no key update' in f) between 1 and position('update jc_digest_run_readers' in f)), 'true true');

  -- ================= row 12: what happened =================
  perform pg_temp.s88_clear(); for i in 1..4 loop perform pg_temp.s88_reader(i, a, case when i <= 2 then 'daily' else 'weekly' end); end loop; perform pg_temp.s88_own(3, 0); perform pg_temp.s88_own(4, 0);
  update jc_digest_prefs set lang = 'ar' where user_id in (pg_temp.s88_u(2), pg_temp.s88_u(4)); perform pg_temp.s88_start(); perform pg_temp.s88_hand();
  perform pg_temp.s88_t('G111 before the last check there is no result', pg_temp.s88_result('daily', 'sent')::text, '0');
  perform pg_temp.s88_check();
  foreach e in array array['jc_digest_run_result(%s, null, null, ''sent'')', 'jc_digest_run_result(%s, ''monthly'', null, ''sent'')', 'jc_digest_run_result(%s, ''daily'', ''fr'', ''sent'')', 'jc_digest_run_result(%s, ''daily'', null, null)', 'jc_digest_run_result(%s, ''daily'', null, ''ok'')'] loop
    perform pg_temp.s88_t('G112 ' || e, pg_temp.s88_srv(format(e, pg_temp.s88_open())) ->> 'raised', 'BAD_RESULTS');
  end loop;
  perform pg_temp.s88_t('G113 one language', pg_temp.s88_result('daily', 'sent', 'en')::text, '1');
  perform pg_temp.s88_t('G114 the moment: 5 minutes before', (pg_temp.s88_pref(1) ->> 'daily_at')::timestamptz::text || ' ' || coalesce(pg_temp.s88_pref(2) ->> 'daily_at', '-'), (now() - interval '5 minutes')::text || ' -');
  perform pg_temp.s88_t('G115 failed: the other language', pg_temp.s88_result('daily', 'failed')::text || ' ' || coalesce(pg_temp.s88_pref(2) ->> 'daily_at', '-'), '1 -');
  perform pg_temp.s88_t('G116 weekly is still to come', pg_temp.s88_nums(), '1 sent 1 failed 0 nothing sending');
  perform pg_temp.s88_t('G117 weekly', pg_temp.s88_result('weekly', 'unknown')::text || ' ' || pg_temp.s88_nums(), '2 3 sent 1 failed 0 nothing emptying');
  perform pg_temp.s88_t('G118 dealt with', (pg_temp.s88_pref(3) ->> 'weekly_on') || ' ' || coalesce(pg_temp.s88_pref(3) ->> 'daily_at', '-'), (now() at time zone 'UTC')::date || ' -');
  perform pg_temp.s88_t('G119 per community and day', (select string_agg(community_id || ' ' || what || ' ' || c.n, ', ' order by what) from jc_digest_counts c where what in ('sent', 'failed')), a || ' failed 1, ' || a || ' sent 3');
  -- parcels around a morning: 10 minutes before the build (old), in the 5 minutes, during the run; and after a failure or an unknown
  for r in select * from (values ('sent', 'new'), ('failed', 'all'), ('unknown', 'all')) x(result, want) loop
    delete from jc_parcel_alerts where community_id = a; perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily');
    perform pg_temp.s88_parcel(1, 97, now() - interval '10 minutes'); perform pg_temp.s88_parcel(1, 98, now() - interval '4 minutes');
    perform pg_temp.s88_start(); v := pg_temp.s88_give();
    perform pg_temp.s88_t('G120 both are in it', jsonb_path_query_first(v, '$.readers[0].sections[*].lines[*] ? (@.kind == "parcel").n')::text, '2');
    perform pg_temp.s88_parcel(1, 99, now());                                      -- saved while the run is under way
    perform pg_temp.s88_answer(1, 'ready', 'c1'); perform pg_temp.s88_check(); perform pg_temp.s88_result('daily', r.result); perform pg_temp.s88_emptied();
    perform pg_temp.s88_t('G121 the next one, after ' || r.result, jsonb_path_query_first(jc_private.digest_content(pg_temp.s88_u(1), (pg_temp.s88_pref(1) ->> 'daily_at')::timestamptz), '$.sections[*].lines[*] ? (@.kind == "parcel").n')::text, case r.want when 'new' then '2' else '3' end);
    perform pg_temp.s88_night(); update jc_parcel_alerts set created_at = created_at - interval '1 day' where community_id = a;
    perform pg_temp.s88_start(); v := pg_temp.s88_give();
    perform pg_temp.s88_t('G122 as the next run hands it over', jsonb_path_query_first(v, '$.readers[0].sections[*].lines[*] ? (@.kind == "parcel").n')::text, case r.want when 'new' then '2' else '3' end);
  end loop;
  delete from jc_parcel_alerts where community_id = a;

  -- ================= rows 13 and 16: emptying, and a run that is stuck =================
  perform pg_temp.s88_clear(); for i in 1..4 loop perform pg_temp.s88_reader(i, a, 'daily'); end loop; perform pg_temp.s88_start(); perform pg_temp.s88_give(); run := pg_temp.s88_open();
  perform pg_temp.s88_t('G130 not before the last check', pg_temp.s88_emptied()::text || ' ' || (select stage from jc_digest_runs), '{"left": [], "finished": false} handing');
  for i in 1..3 loop perform pg_temp.s88_answer(i, 'ready', 'c' || i); end loop; perform pg_temp.s88_check(); perform pg_temp.s88_result('daily', 'sent');      -- 4 was never answered
  perform pg_temp.s88_t('G131 the list, the unanswered one too', (select string_agg(coalesce(x ->> 'contact', '?'), ' ' order by x ->> 'contact') from jsonb_array_elements(pg_temp.s88_srv(format('jc_digest_run_emptied(%s, null)', run)) -> 'left') x), 'c1 c2 c3 ?');
  perform pg_temp.s88_t('G132 malformed', concat_ws(' ', pg_temp.s88_srv(format('jc_digest_run_emptied(%s, ''{}'')', run)) ->> 'raised', pg_temp.s88_emptied('ready') ->> 'raised'), 'BAD_RESULTS BAD_RESULTS');
  v := pg_temp.s88_srv(format('jc_digest_run_emptied(%s, %L)', run, jsonb_build_array(jsonb_build_object('id', pg_temp.s88_item(1) ->> 'id', 'result', 'emptied'), jsonb_build_object('id', pg_temp.s88_item(2) ->> 'id', 'result', 'gone'), jsonb_build_object('id', pg_temp.s88_item(3) ->> 'id', 'result', 'failed'))));
  perform pg_temp.s88_t('G133 the failed one after the untried one', concat_ws(' ', v ->> 'finished', (select string_agg(coalesce(x ->> 'contact', '?'), ' ' order by o) from jsonb_array_elements(v -> 'left') with ordinality t(x, o))), 'false ? c3');
  -- a late answer says which contact it was
  perform pg_temp.s88_answer(4, 'ready', 'c4');
  perform pg_temp.s88_t('G134 now it is known, and still no email', concat_ws(' ', pg_temp.s88_item(4) ->> 'contact_id', pg_temp.s88_item(4) ->> 'state', pg_temp.s88_nums()), 'c4 over 3 sent 1 failed 0 nothing emptying');
  perform pg_temp.s88_t('G135 today', pg_temp.s88_start() ->> 'why' || ' ' || pg_temp.s88_alarms(), 'not_finished ');
  perform pg_temp.s88_night(); perform pg_temp.s88_t('G136 the next morning', (pg_temp.s88_start() ->> 'why') || ' ' || pg_temp.s88_alarms(), 'not_finished run');
  perform pg_temp.s88_night(); perform pg_temp.s88_t('G137 and the next: one alarm', (pg_temp.s88_start() ->> 'why') || ' ' || pg_temp.s88_alarms(), 'not_finished run');
  perform pg_temp.s88_t('G138 it holds nobody, and is not told yet', (select concat_ws(' ', holds, told_at) from jc_digest_alarms) || ' ' || jc_private.digest_held(), 'f false');
  for i in 1..30 loop perform pg_temp.s88_emptied('failed'); end loop;
  perform pg_temp.s88_t('G139 offered again without end', jsonb_array_length(pg_temp.s88_emptied('failed') -> 'left')::text, '2');
  -- 3 turned the digest off and their contact was deleted: nothing left to empty there
  perform pg_temp.s88_q(pg_temp.s88_u(3), 'jc_digest_off()'); perform pg_temp.s88_srv($q$jc_digest_contacts_done('[{"id": "c3", "result": "deleted"}]')$q$);
  v := pg_temp.s88_srv(format('jc_digest_run_emptied(%s, null)', run)); perform pg_temp.s88_t('G140 deleted is emptied', (select string_agg(x ->> 'contact', ' ') from jsonb_array_elements(v -> 'left') x), 'c4');
  perform pg_temp.s88_t('G141 finished', pg_temp.s88_emptied()::text || ' ' || pg_temp.s88_alarms(), '{"left": [], "finished": true} run-');
  perform pg_temp.s88_t('G142 asked again', pg_temp.s88_srv(format('jc_digest_run_emptied(%s, null)', run)) ->> 'finished', 'true');
  perform pg_temp.s88_t('G143 and the next one starts', pg_temp.s88_start() ->> 'readers', '3');

  -- ================= row 14: no trace, and what stays =================
  for r in select * from (values ('waiting', 'off'), ('waiting', 'deleted'), ('given', 'off'), ('given', 'deleted'), ('ready', 'off'), ('ready', 'deleted'), ('sending', 'off'), ('sending', 'deleted'), ('emptying', 'off'), ('emptying', 'deleted')) x(stage, how) loop
    perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_reader(5, a, 'daily'); perform jc_private.digest_contact_save(pg_temp.s88_u(5), 'k5', now()); perform pg_temp.s88_start();
    if r.stage <> 'waiting' then perform pg_temp.s88_give(); end if;
    if r.stage in ('ready', 'sending', 'emptying') then perform pg_temp.s88_answer(5, 'ready', 'k5'); perform pg_temp.s88_answer(1, 'ready', 'k1'); end if;
    if r.stage in ('sending', 'emptying') then perform pg_temp.s88_check(); end if;
    if r.stage = 'emptying' then perform pg_temp.s88_result('daily', 'sent'); end if;
    u := pg_temp.s88_u(5);
    if r.how = 'off' then perform pg_temp.s88_q(u, 'jc_digest_off()'); else delete from jc_accounts where user_id = u; end if;
    perform pg_temp.s88_t('G150 ' || r.stage || ', ' || r.how, (select count(*) from jc_digest_run_readers x where x::text like '%' || u || '%' or x::text like '%' || pg_temp.s88_mail(5) || '%' or x::text like '%' || jc_private.digest_fp(u, pg_temp.s88_mail(5)) || '%')
      || ' ' || (select count(*) from jc_digest_run_readers) || ' ' || (pg_temp.s88_srv('jc_digest_contacts_due(100)') ->> 0), '0 2 k5');
    if r.stage = 'given' then                                                    -- the answer comes for someone who is gone
      perform pg_temp.s88_srv(format('jc_digest_run_answers(%s, %L)', pg_temp.s88_open(), (select jsonb_agg(jsonb_build_object('id', id, 'result', 'ready', 'contact', 'late5')) from jc_digest_run_readers where user_id is null)));
      perform pg_temp.s88_t('G151 a contact made too late is one to delete, ' || r.how, (pg_temp.s88_srv('jc_digest_contacts_due(100)') ? 'late5') || ' ' || pg_temp.s88_nums(), 'true 0 sent 0 failed 0 nothing handing');
    end if;
    if r.how = 'deleted' then insert into jc_accounts (user_id, community_id, display_name) values (u, a, 'S88name5'); end if;
  end loop;
  -- gone during a run, and the run finished: every table searched, none holds more of them than before the run and the digest's hold nothing
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_reader(5, a, 'daily'); u := pg_temp.s88_u(5); w := pg_temp.s88_traces(5); perform pg_temp.s88_start(); perform pg_temp.s88_hand(); perform pg_temp.s88_check(); delete from jc_accounts where user_id = u;
  perform pg_temp.s88_result('daily', 'sent'); perform pg_temp.s88_emptied();
  v := pg_temp.s88_traces(5);
  select string_agg(key, ', ') into e from jsonb_each_text(v) where key like 'jc\_digest%' or value::int > coalesce((w ->> key)::int, 0);
  perform pg_temp.s88_t('G151 the search finds what is there', (w ? 'jc_digest_prefs')::text, 'true');
  perform pg_temp.s88_t('G151 every table searched', concat_ws(' ', e, pg_temp.s88_nums()), '2 sent 0 failed 0 nothing done');
  perform pg_temp.s88_clear(); perform pg_temp.s88_reader(1, a, 'daily'); perform pg_temp.s88_reader(2, a, 'weekly'); perform pg_temp.s88_own(2, 0); perform pg_temp.s88_morning();
  perform pg_temp.s88_t('G152 after a run: numbers only', (select count(*) from jc_digest_run_readers) || ' ' || pg_temp.s88_nums(), '0 2 sent 0 failed 0 nothing done');
  perform pg_temp.s88_t('G153 nobody in them', (select count(*)::text from (select x::text as s from jc_digest_runs x union all select y::text from jc_digest_counts y) z where s ~ '00000000-0000-4000-8000|s88\.test'), '0');
  delete from jc_digest_runs where true;
  insert into jc_digest_runs (day, tz, stage, started_at) values (current_date - 330, 'm11', 'done', now() - interval '11 months'), (current_date - 395, 'm13', 'done', now() - interval '13 months'), (current_date - 396, 'open13', 'emptying', now() - interval '13 months');
  insert into jc_digest_counts (community_id, day, what, n) values (a, current_date - 89, 'sent', 5), (a, current_date - 91, 'failed', 5);
  perform jc_private.records_retention();
  perform pg_temp.s88_t('G154 the clean-up', (select string_agg(tz, ' ' order by tz) from jc_digest_runs) || ', ' || (select count(*) from jc_digest_counts where day in (current_date - 89, current_date - 91)) || ', ' || coalesce((select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1), 'no error'), 'm11 open13, 1, no error');

  -- ================= row 15: bounces against what was sent =================
  for r in select * from (values ('bounced', 3, 0, 'bounces'), ('bounced', 3, 100, 'bounces'), ('bounced', 3, 101, ''), ('bounced', 4, 101, 'bounces'), ('reported', 2, 1000, 'report reports')) x(what, times, sent, want) loop
    perform pg_temp.s88_clear(); insert into jc_digest_runs (day, tz, stage, sent, started_at) values (current_date - 7, 'x', 'done', r.sent, now() - interval '7 days'), (current_date - 45, 'x', 'done', 5000, now() - interval '45 days');
    for i in 1..r.times loop perform pg_temp.s88_srv(format('jc_digest_mail(%L, %L, %L, now() - interval ''%s days'')', 'm' || i, 'nobody' || chr(64) || 's88.test', r.what, 6 - i)); end loop;
    perform pg_temp.s88_t(format('G160 %s %s of %s', r.times, r.what, r.sent), pg_temp.s88_alarms() || ' ' || jc_private.digest_held(), r.want || ' ' || (r.want <> '')::text);
  end loop;

  -- as it really goes: this morning's emails, and three bounces minutes later; also before the sender has said that they went out
  perform pg_temp.s88_clear(); insert into jc_digest_runs (day, tz, stage, sent, started_at) values (current_date, 'x', 'done', 1000, now() - interval '10 minutes');
  for i in 1..3 loop perform pg_temp.s88_srv(format('jc_digest_mail(%L, %L, ''bounced'', now())', 'm' || i, 'nobody' || chr(64) || 's88.test')); end loop;
  perform pg_temp.s88_t('G161 3 of this morning''s 1,000', pg_temp.s88_alarms(), '');
  for r in select * from (values (101, ''), (100, 'bounces')) x(readers, want) loop
    perform pg_temp.s88_clear(); perform pg_temp.s88_past(28); update jc_digest_runs set started_at = now() - interval '40 days' where true;
    for i in 1..r.readers loop perform pg_temp.s88_reader(200 + i, a, 'daily'); end loop; perform pg_temp.s88_start();
    update jc_digest_run_readers set state = 'ready' where true; update jc_digest_runs set stage = 'sending' where stage = 'handing';
    for i in 1..3 loop perform pg_temp.s88_srv(format('jc_digest_mail(%L, %L, ''bounced'', now())', 'm' || i, 'nobody' || chr(64) || 's88.test')); end loop;
    perform pg_temp.s88_t('G161 while sending to ' || r.readers, pg_temp.s88_alarms(), r.want);
  end loop;

  -- ================= row 1 again: after all of that, nothing is waiting to go out =================
  perform pg_temp.s88_t('G170 nothing was queued', (select count(*) from net.http_request_queue) - web0 || ' ' || (select count(*) from jc_push_queue) - push0, '0 0');

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s88.k')::int)::text, true);
  raise notice 's88_diga4_digest_run: % checks passed', current_setting('s88.k');
end
$t$;
