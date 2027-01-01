-- s85 — DIG-a1: digest settings, confirming the address, stopping by link, mail events (contract docs/plans/DIG-a1-contract.md rows 1–13).
-- Migration: 20261229130000_diga1_digest_settings.sql. Own communities (testville85*), never a real community. Nothing is sent.
-- now() never moves inside the transaction, so the stored times are moved instead. One IF reads tables as they were when it started, so a
-- check after a change goes through s85_row / s85_q, or stands on its own.
do $t$
declare
  h  uuid := '00000000-0000-4000-8000-000000008501';  -- resident with a home
  n  uuid := '00000000-0000-4000-8000-000000008502';  -- no home
  cv uuid := '00000000-0000-4000-8000-000000008503';  -- Cats volunteer
  cc uuid := '00000000-0000-4000-8000-000000008504';  -- Cats coordinator
  eo uuid := '00000000-0000-4000-8000-000000008505';  -- Events organizer
  mo uuid := '00000000-0000-4000-8000-000000008506';  -- Marketplace organizer
  po uuid := '00000000-0000-4000-8000-000000008507';  -- Pets organizer
  ca uuid := '00000000-0000-4000-8000-000000008508';  -- community admin
  xb uuid := '00000000-0000-4000-8000-000000008509';  -- testville85b's admin
  nm uuid := '00000000-0000-4000-8000-00000000850a';  -- signed in, no community
  everyone uuid[] := array[h, n, cv, cc, eo, mo, po, ca, xb, nm];
  mods jsonb := '{"events":{"enabled":true},"bookings":{"enabled":true},"pets":{"enabled":true},"marketplace":{"enabled":true},"borrow":{"enabled":true},"cats":{"enabled":true}}';
  base text := 'home events bookings pets marketplace borrow';
  allk constant text := $q$array['home','events','bookings','pets','marketplace','borrow','cats','admins']$q$;
  weekly text := $q$jc_digest_save('weekly', 'en', '{}', $q$ || allk || ')';
  r record; a jsonb; b jsonb; code text; code2 text; link text; link2 text; hm uuid; web0 bigint; push0 bigint; i int; k int := 0;
  before jsonb; e text; sl bigint; fns text[]; u uuid;
begin
  -- q(person, call): the answer, or {"raised": message}; srv(call): the same as the server key
  execute $f$create function pg_temp.s85_run(p_role text, p_user uuid, p_call text) returns jsonb language plpgsql as
    $b$ declare v jsonb; begin
      perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
      execute format('set local role %I', p_role);
      begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
      execute 'reset role'; perform set_config('request.jwt.claims', '', true);
      return v; end $b$$f$;
  execute $f$create function pg_temp.s85_q(u uuid, c text) returns jsonb language sql as $b$ select pg_temp.s85_run('authenticated', u, c) $b$$f$;
  execute $f$create function pg_temp.s85_srv(c text) returns jsonb language sql as $b$ select pg_temp.s85_run('service_role', null, c) $b$$f$;
  -- a fresh code, whatever was asked for before
  execute $f$create function pg_temp.s85_code(u uuid) returns text language plpgsql as
    $b$ begin delete from jc_digest_asks; return (select o_code from jc_private.digest_code_new(u)); end $b$$f$;
  execute $f$create function pg_temp.s85_new(u uuid) returns text language plpgsql as
    $b$ begin return (select o_code from jc_private.digest_code_new(u)); exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s85_confirm(u uuid, c text) returns jsonb language sql as
    $b$ select pg_temp.s85_q(u, format('jc_digest_confirm(%L)', c)) $b$$f$;
  -- on and confirmed, in one go
  execute $f$create function pg_temp.s85_on(u uuid, c text) returns void language plpgsql as
    $b$ declare v jsonb; begin
      perform pg_temp.s85_q(u, c); v := pg_temp.s85_confirm(u, pg_temp.s85_code(u));
      if v ->> 'state' is distinct from 'on' then raise exception 'FAIL D00 could not turn on: %', v; end if; end $b$$f$;
  execute $f$create function pg_temp.s85_wrong(c text) returns text language sql as $b$ select case when c = '000000' then '000001' else '000000' end $b$$f$;
  execute $f$create function pg_temp.s85_row(u uuid) returns jsonb language sql as $b$ select to_jsonb(p) from jc_digest_prefs p where user_id = u $b$$f$;
  execute $f$create function pg_temp.s85_keys(u uuid) returns text language sql as
    $b$ select string_agg(x ->> 'key', ' ' order by o) from jsonb_array_elements(pg_temp.s85_q(u, 'jc_digest_get()') -> 'sections') with ordinality t(x, o) $b$$f$;
  execute $f$create function pg_temp.s85_off(u uuid) returns text language sql as   -- the keys shown without a tick
    $b$ select coalesce(string_agg(x ->> 'key', ' ' order by o), '') from jsonb_array_elements(pg_temp.s85_q(u, 'jc_digest_get()') -> 'sections') with ordinality t(x, o)
         where not (x ->> 'on')::boolean $b$$f$;
  execute $f$create function pg_temp.s85_ev(p_mail text, p_what text, p_at timestamptz) returns jsonb language sql as
    $b$ select pg_temp.s85_srv(format('jc_digest_event(%L, %L, %L)', p_mail, p_what, p_at)) $b$$f$;

  -- ---------- row 1: nothing can send ----------
  if exists (select 1 from jc_communities where digest_on) then raise exception 'FAIL D01 the digest is on in a community'; end if;
  insert into auth.users (id, email, created_at) select x, 'u' || right(x::text, 2) || '@s85.test', now() from unnest(everyone) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'Asia/Dubai', mods from unnest(array['testville85', 'testville85b']) x;
  if (select count(*) from jc_communities where id like 'testville85%' and digest_on is false) is distinct from 2 then raise exception 'FAIL D02 on in a new community'; end if;
  select array_agg(p.oid::regprocedure::text) into fns from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname in ('public', 'jc_private') and (p.proname like '%digest%' or p.proname = 'records_retention');
  if cardinality(fns) is distinct from (47 + case when to_regprocedure('public.jc_digest_hook_secret()') is not null then 3 else 0 end
                                       + case when to_regprocedure('public.jc_digest_code_ask()') is not null then 26 else 0 end
                                       + case when to_regprocedure('public.jc_digest_work_take()') is not null then 12 else 0 end
                                       + case when to_regprocedure('public.jc_digest_run_last(bigint,text)') is not null then 1 else 0 end
                                       + case when to_regprocedure('public.jc_digest_health()') is not null then 9 else 0 end
                                       + case when to_regprocedure('jc_private.digest_owner(uuid)') is not null then 1 else 0 end) then   -- DIG-b2, DIG-b3, DIG-b4, DIG-b5, DIG-c3: absent after their undo
    raise exception 'FAIL D03 expected 13 digest functions, DIG-a2''s ten, DIG-a3''s ten, DIG-a4''s thirteen, DIG-b2''s three, DIG-b3''s 26, DIG-b4''s twelve, DIG-b5''s two, DIG-c3''s nine and the clean-up: %', fns; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p
   where p.oid::regprocedure::text = any (fns) and p.oid is distinct from to_regprocedure('jc_private.digest_hook_secret()')   -- DIG-b2: reads its one secret (s89 H02 to H06)
     and p.oid is distinct from to_regprocedure('jc_private.digest_key()') and p.oid is distinct from to_regprocedure('jc_private.digest_wake()')   -- DIG-b3: the key, and the call that wakes the sender (s92)
     and p.oid is distinct from to_regprocedure('jc_private.digest_red()')   -- DIG-c3: reads whether the watch's job is active, nothing else (s100 N07)
     and p.prosrc ~* '\mnet\.|http|\mvault\.|\mcron\.|\mdblink|\mcopy\M|\mpg_notify\M';
  if e is not null then raise exception 'FAIL D04 can reach the outside: %', e; end if;
  if exists (select 1 from cron.job where (command ~* 'digest' or jobname ~* 'digest') and jobname not in ('jc-email-send', 'jc-digest-watch')) then raise exception 'FAIL D05 a scheduled job mentions the digest'; end if;
  if has_function_privilege('anon', 'jc_private.digest_code_new(uuid)', 'execute') or has_function_privilege('authenticated', 'jc_private.digest_code_new(uuid)', 'execute')
     or has_function_privilege('service_role', 'jc_private.digest_code_new(uuid)', 'execute') then raise exception 'FAIL D06 somebody can ask for a code'; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname in ('public', 'jc_private') and p.proname not in ('digest_code_new', 'jc_digest_code_take' /* DIG-b3 */) and p.prosrc like '%digest_code_new%';
  if e is not null then raise exception 'FAIL D07 the code is made by: %', e; end if;
  select count(*) into web0 from net.http_request_queue; select count(*) into push0 from jc_push_queue;
  k := k + 7;

  insert into jc_villages (community_id, key, name_en) values ('testville85', 'north', 'North');
  insert into jc_accounts (user_id, community_id, display_name) select x, case x when xb then 'testville85b' else 'testville85' end, 'Person' from unnest(everyone) x where x is distinct from nm;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville85', 'north', 'villa', 'S85-1') returning id into hm;
  insert into jc_home_members (user_id, community_id, home_id, via) values (h, 'testville85', hm, 'claim');
  insert into jc_module_admins (user_id, community_id, scope) values (cv, 'testville85', 'cats_vol'), (cc, 'testville85', 'cats'), (eo, 'testville85', 'events'),
    (mo, 'testville85', 'marketplace'), (po, 'testville85', 'pets'), (ca, 'testville85', 'community'), (xb, 'testville85b', 'community');

  -- ---------- row 2: the switch ----------
  foreach u in array array[h, xb] loop
    if pg_temp.s85_q(u, weekly) is distinct from '{"raised": "DIGEST_OFF"}' or pg_temp.s85_confirm(u, '123456') is distinct from '{"raised": "DIGEST_OFF"}'
       or pg_temp.s85_new(u) is distinct from 'DIGEST_OFF' or pg_temp.s85_q(u, 'jc_digest_get()') is distinct from '{"available": false, "state": "off"}' then raise exception 'FAIL D08 switched off, but it answers'; end if;
  end loop;
  if exists (select 1 from jc_digest_prefs) or exists (select 1 from jc_digest_asks) then raise exception 'FAIL D09 a refusal stored something'; end if;
  update jc_communities set digest_on = true where id = 'testville85';
  a := pg_temp.s85_q(h, weekly); code := pg_temp.s85_code(h);
  if a ->> 'state' is distinct from 'waiting' or a ->> 'available' is distinct from 'true' or pg_temp.s85_confirm(h, code) ->> 'state' is distinct from 'on' then raise exception 'FAIL D10 switched on, but it does not work: %', a; end if;
  if pg_temp.s85_q(xb, weekly) is distinct from '{"raised": "DIGEST_OFF"}' or pg_temp.s85_new(xb) is distinct from 'DIGEST_OFF' then raise exception 'FAIL D11 the other community works too'; end if;
  perform pg_temp.s85_q(n, weekly); code := pg_temp.s85_code(n);
  update jc_communities set digest_on = false where id = 'testville85';
  before := pg_temp.s85_row(n);
  if pg_temp.s85_new(n) is distinct from 'DIGEST_OFF' or pg_temp.s85_confirm(n, code) is distinct from '{"raised": "DIGEST_OFF"}' or pg_temp.s85_q(n, weekly) is distinct from '{"raised": "DIGEST_OFF"}'
     or pg_temp.s85_row(n) is distinct from before then raise exception 'FAIL D12 switched off again'; end if;
  if pg_temp.s85_q(h, 'jc_digest_get()') is distinct from '{"available": false, "state": "on"}' or pg_temp.s85_q(h, 'jc_digest_off()') is distinct from '{"available": false, "state": "off"}'
     or pg_temp.s85_row(h) is not null then raise exception 'FAIL D13 turning off must work while switched off'; end if;
  perform pg_temp.s85_q(n, 'jc_digest_off()');
  update jc_communities set digest_on = true where id = 'testville85';
  k := k + 6;

  -- ---------- row 3: what is chosen is what is read back ----------
  a := pg_temp.s85_q(h, 'jc_digest_get()');
  if a ->> 'state' is distinct from 'off' or a ->> 'how' is not null or a ->> 'lang' is not null or pg_temp.s85_off(h) is distinct from '' then raise exception 'FAIL D14 off is the default: %', a; end if;
  perform pg_temp.s85_on(h, weekly); link := pg_temp.s85_row(h) ->> 'link_code'; before := pg_temp.s85_row(h);
  for r in select * from (values ('daily', 'en', array['cats', 'home'], 'home'), ('daily', 'ar', array['pets', 'pets', 'home'], 'home pets'),
                                 ('weekly', 'ar', array['events', 'bookings', 'pets', 'marketplace', 'borrow'], 'events bookings pets marketplace borrow'),
                                 ('weekly', 'en', '{}'::text[], '')) x(how, lang, off, shown) loop
    a := pg_temp.s85_q(h, format('jc_digest_save(%L, %L, %L, %s)', r.how, r.lang, r.off, allk));
    b := pg_temp.s85_q(h, 'jc_digest_get()');
    if a is distinct from b or b ->> 'how' is distinct from r.how or b ->> 'lang' is distinct from r.lang or b ->> 'state' is distinct from 'on' or pg_temp.s85_off(h) is distinct from r.shown
       or (pg_temp.s85_row(h) - array['how', 'lang', 'unticked']) is distinct from (before - array['how', 'lang', 'unticked'])
       or (select count(*) from jc_digest_prefs where user_id = h) is distinct from 1 then raise exception 'FAIL D15 % % %: % %', r.how, r.lang, r.off, a, b; end if;
    k := k + 1;
  end loop;
  perform pg_temp.s85_q(h, format('jc_digest_save(%L, %L, %L, %s)', 'daily', 'ar', array['pets'], allk)); perform pg_temp.s85_code(h);
  if pg_temp.s85_q(h, 'jc_digest_off()') ->> 'state' is distinct from 'off' or pg_temp.s85_row(h) is not null then raise exception 'FAIL D16 Off keeps the row'; end if;
  a := pg_temp.s85_q(h, weekly);
  if a ->> 'state' is distinct from 'waiting' or a ->> 'lang' is distinct from 'en' or pg_temp.s85_off(h) is distinct from '' or pg_temp.s85_row(h) ->> 'link_code' is not distinct from link
     or pg_temp.s85_confirm(h, '123456') is distinct from '{"error": "CODE_OVER"}' then raise exception 'FAIL D17 on again starts afresh and needs a new code: %', a; end if;
  k := k + 3;

  -- ---------- row 4: who is offered what ----------
  for r in select * from (values (h, base), (n, base), (cv, base || ' cats'), (cc, base || ' cats'), (eo, base || ' admins'), (mo, base || ' admins'),
                                 (po, base), (ca, base || ' cats admins')) x(who, want) loop
    a := pg_temp.s85_q(r.who, 'jc_digest_get()');
    if pg_temp.s85_keys(r.who) is distinct from r.want or pg_temp.s85_off(r.who) is distinct from '' then raise exception 'FAIL D18 % is offered %', r.who, a; end if;
    k := k + 1;
  end loop;
  -- another community's admin: everything at home, nothing extra here
  update jc_communities set digest_on = true where id = 'testville85b';
  if pg_temp.s85_keys(xb) is distinct from base || ' cats admins'
     or (select string_agg(key, ' ' order by sort) from jc_private.digest_sections(xb, 'testville85') where offered) is distinct from base then raise exception 'FAIL D19 another community''s admin'; end if;
  k := k + 1;
  foreach e in array array['events', 'bookings', 'pets', 'marketplace', 'borrow', 'cats'] loop
    update jc_communities set modules = jsonb_set(mods, array[e, 'enabled'], 'false') where id = 'testville85';
    if pg_temp.s85_keys(ca) is distinct from replace(base || ' cats admins', ' ' || e, '')
       or pg_temp.s85_keys(h) is distinct from replace(base, ' ' || e, '')
       or pg_temp.s85_keys(eo) is distinct from replace(base, ' ' || e, '') || (case e when 'events' then '' else ' admins' end)
       or pg_temp.s85_keys(mo) is distinct from replace(base, ' ' || e, '') || ' admins' then raise exception 'FAIL D20 % switched off: % / %', e, pg_temp.s85_keys(ca), pg_temp.s85_keys(eo); end if;
    k := k + 1;
  end loop;
  update jc_communities set modules = mods || '{"marketplace":{"enabled":false},"borrow":{"enabled":false}}' where id = 'testville85';
  if pg_temp.s85_keys(mo) is distinct from 'home events bookings pets' then raise exception 'FAIL D21 Marketplace and Borrow both off: %', pg_temp.s85_keys(mo); end if;
  -- a role and a section that come later appear ticked; a role that ends takes its section away at once
  update jc_communities set modules = mods || '{"borrow":{"enabled":false}}' where id = 'testville85';
  perform pg_temp.s85_q(h, $q$jc_digest_save('weekly', 'en', array['pets'], array['home','events','bookings','pets','marketplace'])$q$);
  update jc_communities set modules = mods where id = 'testville85';
  insert into jc_module_admins (user_id, community_id, scope) values (h, 'testville85', 'cats_vol');
  if pg_temp.s85_keys(h) is distinct from base || ' cats' or pg_temp.s85_off(h) is distinct from 'pets' then raise exception 'FAIL D22 what comes later is ticked: % off %', pg_temp.s85_keys(h), pg_temp.s85_off(h); end if;
  perform pg_temp.s85_q(h, format('jc_digest_save(%L, %L, %L, %s)', 'weekly', 'en', array['cats', 'borrow'], allk));
  -- the old page knows neither Borrow nor Cats
  perform pg_temp.s85_q(h, $q$jc_digest_save('daily', 'en', array['home'], array['home','events','bookings','pets','marketplace'])$q$);
  if pg_temp.s85_off(h) is distinct from 'home borrow cats' then raise exception 'FAIL D23 an older page changed a tick it does not know: %', pg_temp.s85_off(h); end if;
  -- a section that isn't offered at the moment of a save keeps its tick
  perform pg_temp.s85_q(h, format('jc_digest_save(%L, %L, %L, %s)', 'weekly', 'en', array['pets'], allk));
  update jc_communities set modules = jsonb_set(mods, '{pets,enabled}', 'false') where id = 'testville85';
  perform pg_temp.s85_q(h, format('jc_digest_save(%L, %L, %L, %s)', 'daily', 'en', array[]::text[], allk));
  update jc_communities set modules = mods where id = 'testville85';
  if pg_temp.s85_off(h) is distinct from 'pets' then raise exception 'FAIL D86 switched off for a while, and ticked again: %', pg_temp.s85_off(h); end if;
  delete from jc_module_admins where user_id = h;
  if pg_temp.s85_keys(h) is distinct from base then raise exception 'FAIL D24 the role ended, the section stayed'; end if;
  k := k + 5;

  -- ---------- row 5: refusals change nothing ----------
  before := pg_temp.s85_row(h);
  for r in select * from (values
      ('null', $q$'en'$q$, $q$'{}'$q$, allk, 'BAD_CHOICE'), ($q$''$q$, $q$'en'$q$, $q$'{}'$q$, allk, 'BAD_CHOICE'), ($q$'monthly'$q$, $q$'en'$q$, $q$'{}'$q$, allk, 'BAD_CHOICE'),
      ($q$'off'$q$, $q$'en'$q$, $q$'{}'$q$, allk, 'BAD_CHOICE'),
      ($q$'daily'$q$, 'null', $q$'{}'$q$, allk, 'BAD_LANG'), ($q$'daily'$q$, $q$'fr'$q$, $q$'{}'$q$, allk, 'BAD_LANG'),
      ($q$'daily'$q$, $q$'en'$q$, 'null', allk, 'BAD_SECTION'), ($q$'daily'$q$, $q$'en'$q$, $q$'{}'$q$, 'null', 'BAD_SECTION'), ($q$'daily'$q$, $q$'en'$q$, $q$'{}'$q$, $q$'{}'$q$, 'BAD_SECTION'),
      ($q$'daily'$q$, $q$'en'$q$, $q$array['football']$q$, $q$array['home','football']$q$, 'BAD_SECTION'), ($q$'daily'$q$, $q$'en'$q$, $q$array['']$q$, $q$array['home','']$q$, 'BAD_SECTION'),
      ($q$'daily'$q$, $q$'en'$q$, $q$array[null]::text[]$q$, allk, 'BAD_SECTION'), ($q$'daily'$q$, $q$'en'$q$, $q$'{}'$q$, $q$array['home',null]$q$, 'BAD_SECTION'),
      ($q$'daily'$q$, $q$'en'$q$, $q$array['pets']$q$, $q$array['home','events']$q$, 'BAD_SECTION'),
      -- every section offered to h unticked, though Cats and Organizer Tools stay ticked underneath
      ($q$'daily'$q$, $q$'en'$q$, $q$array['home','events','bookings','pets','marketplace','borrow']$q$, allk, 'NO_SECTIONS')) x(how, lang, off, known, want) loop
    a := pg_temp.s85_q(h, format('jc_digest_save(%s, %s, %s, %s)', r.how, r.lang, r.off, r.known));
    if a is distinct from jsonb_build_object('raised', r.want) or pg_temp.s85_row(h) is distinct from before then raise exception 'FAIL D25 % % % %: %', r.how, r.lang, r.off, r.known, a; end if;
    k := k + 1;
  end loop;
  foreach e in array array['jc_digest_get()', weekly, $q$jc_digest_confirm('123456')$q$, 'jc_digest_off()'] loop
    if pg_temp.s85_q(nm, e) is distinct from '{"raised": "NOT_MEMBER"}' then raise exception 'FAIL D26 not a member: %', e; end if;
    if pg_temp.s85_q(null, e) is distinct from '{"raised": "NOT_SIGNED_IN"}' then raise exception 'FAIL D27 not signed in: %', e; end if;
    k := k + 2;
  end loop;

  -- ---------- row 6: who may call what ----------
  for r in select p.oid, p.proname, s.nspname from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'jc_private') and p.proname like '%digest%' loop
    e := concat_ws(' ', case when has_function_privilege('anon', r.oid, 'execute') then 'anon' end, case when has_function_privilege('authenticated', r.oid, 'execute') then 'member' end,
                        case when has_function_privilege('service_role', r.oid, 'execute') then 'server' end);
    if e is distinct from (case when r.proname in ('jc_digest_get', 'jc_digest_save', 'jc_digest_confirm', 'jc_digest_off', 'jc_digest_code_ask',
                                                    'jc_digest_health', 'jc_digest_pause', 'jc_digest_resume', 'jc_digest_alarms_seen', 'jc_digest_codes_resume' /* DIG-c3: they ask for the platform owner themselves, s100 */) then 'member'
                               when r.proname in ('jc_digest_link', 'jc_digest_event', 'jc_digest_contacts_due', 'jc_digest_contacts_done', 'jc_digest_contacts_seen', 'jc_digest_mail',
                                                    'jc_digest_run_start', 'jc_digest_run_give', 'jc_digest_run_answers', 'jc_digest_run_check', 'jc_digest_run_result', 'jc_digest_run_emptied',
                                                    'jc_digest_hook_secret', 'jc_digest_hook_failed',
                                                    'jc_digest_key', 'jc_digest_refused', 'jc_digest_code_take', 'jc_digest_code_done',
                                                    'jc_digest_work_take', 'jc_digest_work_done', 'jc_digest_run_open', 'jc_digest_alarm', 'jc_digest_checked', 'jc_digest_unsubscribed', 'jc_digest_strangers', 'jc_digest_run_last') then 'server' else '' end) then raise exception 'FAIL D28 % can be called by: %', r.proname, e; end if;
    k := k + 1;
  end loop;
  for r in select t, ro, pr from unnest(array['jc_digest_prefs', 'jc_digest_counts', 'jc_digest_asks']) t, unnest(array['anon', 'authenticated', 'service_role']) ro,
                  unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) pr loop
    if has_table_privilege(r.ro, 'public.' || r.t, r.pr) then raise exception 'FAIL D29 % may % %', r.ro, r.pr, r.t; end if;
  end loop;
  if (select count(*) from pg_class where oid in ('public.jc_digest_prefs'::regclass, 'public.jc_digest_counts'::regclass, 'public.jc_digest_asks'::regclass) and relrowsecurity) is distinct from 3 then raise exception 'FAIL D30 row security is off'; end if;
  -- only their own: n has nothing, whatever h has; and the address is masked
  a := pg_temp.s85_q(h, 'jc_digest_get()');
  if pg_temp.s85_q(n, 'jc_digest_get()') ->> 'state' is distinct from 'off' or a ->> 'email' is distinct from jc_mask_email('u01@s85.test') or a::text like '%u01@s85.test%' then raise exception 'FAIL D31 own settings, masked address: %', a; end if;
  before := pg_temp.s85_row(h);
  perform pg_temp.s85_q(n, weekly); perform pg_temp.s85_q(n, 'jc_digest_off()');
  if pg_temp.s85_row(h) is distinct from before then raise exception 'FAIL D32 somebody else''s settings changed'; end if;
  k := k + 4;

  -- ---------- row 7: codes ----------
  perform pg_temp.s85_q(h, 'jc_digest_off()'); perform pg_temp.s85_q(h, weekly);
  code := pg_temp.s85_code(h); a := pg_temp.s85_row(h);
  if coalesce(code, '') !~ '^[0-9]{6}$' or a::text like '%' || code || '%' or coalesce(a ->> 'code_hash', '') !~ '^\$2' then raise exception 'FAIL D33 6 digits, scrambled'; end if;
  foreach e in array array[null, '', '      ', pg_temp.s85_wrong(code)] loop
    if pg_temp.s85_confirm(h, e) ->> 'error' is distinct from 'BAD_CODE' then raise exception 'FAIL D34 accepted or not counted: %', coalesce(e, 'null'); end if;
  end loop;
  if (pg_temp.s85_row(h) ->> 'code_tries')::int is distinct from 4 or pg_temp.s85_confirm(h, pg_temp.s85_wrong(code)) is distinct from '{"error": "BAD_CODE", "left": 0}'
     or pg_temp.s85_confirm(h, code) is distinct from '{"error": "CODE_OVER"}' then raise exception 'FAIL D35 the 5th wrong try ends the code: %', pg_temp.s85_row(h); end if;
  code := pg_temp.s85_code(h);
  for i in 1..4 loop perform pg_temp.s85_confirm(h, pg_temp.s85_wrong(code)); end loop;
  if pg_temp.s85_confirm(h, code) ->> 'state' is distinct from 'on' then raise exception 'FAIL D36 four wrong tries, then the right one'; end if;
  if pg_temp.s85_confirm(h, code) is distinct from '{"error": "CODE_OVER"}' then raise exception 'FAIL D37 works twice'; end if;
  code := pg_temp.s85_code(h); update jc_digest_prefs set code_at = now() - interval '24 hours' where user_id = h;
  if pg_temp.s85_confirm(h, code) is distinct from '{"error": "CODE_OVER"}' then raise exception 'FAIL D38 accepted at 24 hours'; end if;
  code := pg_temp.s85_code(h); update jc_digest_prefs set code_at = now() - interval '23 hours 59 minutes' where user_id = h;
  if pg_temp.s85_confirm(h, code) ->> 'state' is distinct from 'on' then raise exception 'FAIL D39 refused at 23 h 59 min'; end if;
  -- a new code replaces the old one
  code := pg_temp.s85_code(h); loop code2 := pg_temp.s85_code(h); exit when code2 is distinct from code; end loop;
  if pg_temp.s85_confirm(h, code) ->> 'error' is distinct from 'BAD_CODE' or pg_temp.s85_confirm(h, code2) ->> 'state' is distinct from 'on' then raise exception 'FAIL D40 the old code still works'; end if;
  -- for its own person only
  perform pg_temp.s85_q(n, weekly); loop code := pg_temp.s85_code(h); code2 := pg_temp.s85_code(n); exit when code2 is distinct from code; end loop;
  if pg_temp.s85_confirm(n, code) ->> 'error' is distinct from 'BAD_CODE' or pg_temp.s85_confirm(n, code2) ->> 'state' is distinct from 'on' then raise exception 'FAIL D41 somebody else''s code'; end if;
  -- 3 in 24 hours, and off and on again doesn't reset that
  delete from jc_digest_asks;
  for i in 1..3 loop if coalesce(pg_temp.s85_new(h), '') !~ '^[0-9]{6}$' then raise exception 'FAIL D42 code % refused', i; end if; end loop;
  if pg_temp.s85_new(h) is distinct from 'RATE_LIMITED' then raise exception 'FAIL D43 a 4th code'; end if;
  perform pg_temp.s85_q(h, 'jc_digest_off()'); perform pg_temp.s85_q(h, weekly);
  if pg_temp.s85_new(h) is distinct from 'RATE_LIMITED' then raise exception 'FAIL D44 off and on resets the limit'; end if;
  update jc_digest_asks set asked_at = array_fill(now() - interval '23 hours 59 minutes', array[3]);
  if pg_temp.s85_new(h) is distinct from 'RATE_LIMITED' then raise exception 'FAIL D45 a 4th code within 24 hours'; end if;
  update jc_digest_asks set asked_at = array_fill(now() - interval '24 hours', array[3]);
  if coalesce(pg_temp.s85_new(h), '') !~ '^[0-9]{6}$' then raise exception 'FAIL D46 refused after 24 hours'; end if;
  -- any 24 hours, not 24 hours from the first code: when only the oldest is a day old, one more code and no second
  update jc_digest_asks set asked_at = array[now() - interval '24 hours', now() - interval '1 hour', now() - interval '1 hour'];
  if coalesce(pg_temp.s85_new(h), '') !~ '^[0-9]{6}$' then raise exception 'FAIL D84 the oldest is a day old: refused'; end if;
  if pg_temp.s85_new(h) is distinct from 'RATE_LIMITED' then raise exception 'FAIL D85 5 codes in 24 hours'; end if;
  -- another address is the same person; and the same address on another account is the same mailbox (delete, sign up again)
  update auth.users set email = 'other01@s85.test' where id = h; update auth.users set email = 'U01@s85.test' where id = n;
  if pg_temp.s85_new(h) is distinct from 'RATE_LIMITED' then raise exception 'FAIL D87 a new address resets the limit'; end if;
  if pg_temp.s85_new(n) is distinct from 'RATE_LIMITED' then raise exception 'FAIL D88 a new account resets the limit of an address'; end if;
  update auth.users set email = 'u02@s85.test' where id = n; update auth.users set email = 'u01@s85.test' where id = h;
  delete from jc_digest_asks;
  if (select o_email from jc_private.digest_code_new(h)) is distinct from 'u01@s85.test' then raise exception 'FAIL D89 the address the code is for'; end if;
  -- typed on an Arabic keyboard, with a space
  code := pg_temp.s85_code(h);
  if pg_temp.s85_confirm(h, translate(left(code, 3) || ' ' || right(code, 3), '0123456789', '٠١٢٣٤٥٦٧٨٩')) ->> 'state' is distinct from 'on' then raise exception 'FAIL D90 Arabic digits refused'; end if;
  -- one transaction can't show two sessions at once: the row locks are checked by reading
  if (select count(*) from pg_proc where oid in ('public.jc_digest_confirm(text)'::regprocedure, 'jc_private.digest_code_new(uuid)'::regprocedure) and prosrc ~ 'for update') is distinct from 2 then
    raise exception 'FAIL D91 a row lock is gone: guesses at the same moment would not all count'; end if;
  -- the account's address changed after the code was made
  code := pg_temp.s85_code(h); update auth.users set email = 'moved01@s85.test' where id = h;
  if pg_temp.s85_confirm(h, code) is distinct from '{"error": "CODE_OVER"}' then raise exception 'FAIL D47 a code made for another address'; end if;
  update auth.users set email = '' where id = n;
  if pg_temp.s85_new(n) is distinct from 'DIGEST_OFF' then raise exception 'FAIL D48 a code for no address'; end if;
  update auth.users set email = 'u02@s85.test' where id = n;
  k := k + 23;

  -- ---------- row 8: one address ----------
  if pg_temp.s85_confirm(h, pg_temp.s85_code(h)) ->> 'state' is distinct from 'on' then raise exception 'FAIL D49 confirm the new address'; end if;
  link := pg_temp.s85_row(h) ->> 'link_code';
  update auth.users set email = upper(email) where id = h; update auth.users set email = email where id = h;
  if pg_temp.s85_q(h, 'jc_digest_get()') ->> 'state' is distinct from 'on' or pg_temp.s85_row(h) ->> 'link_code' is distinct from link then raise exception 'FAIL D96 the same address written again ended it'; end if;
  update auth.users set email = 'Again01@s85.test' where id = h;
  if pg_temp.s85_q(h, 'jc_digest_get()') ->> 'state' is distinct from 'address' then raise exception 'FAIL D50 the address changed and it is still on'; end if;
  if pg_temp.s85_srv(format('jc_digest_link(%L, %L)', link, 'stop')) is distinct from '{"ok": false}' or pg_temp.s85_row(h) is null then raise exception 'FAIL D98 a link sent to the old address still works'; end if;
  update auth.users set email = 'moved01@s85.test' where id = h;
  if pg_temp.s85_q(h, 'jc_digest_get()') ->> 'state' is distinct from 'address' then raise exception 'FAIL D92 the old address came back and it is on without a code'; end if;
  update auth.users set email = 'Again01@s85.test' where id = h;
  perform pg_temp.s85_q(h, weekly);
  if pg_temp.s85_q(h, 'jc_digest_get()') ->> 'state' is distinct from 'address' then raise exception 'FAIL D51 a save ended the pause'; end if;
  if pg_temp.s85_confirm(h, pg_temp.s85_code(h)) ->> 'state' is distinct from 'on' then raise exception 'FAIL D52 a new code ends the pause'; end if;
  if pg_temp.s85_row(h) ->> 'link_code' is not distinct from link then raise exception 'FAIL D93 the links sent to the old address still work'; end if;
  link := pg_temp.s85_row(h) ->> 'link_code'; perform pg_temp.s85_confirm(h, pg_temp.s85_code(h));
  if pg_temp.s85_row(h) ->> 'link_code' is distinct from link then raise exception 'FAIL D94 the same address, and its links stopped'; end if;
  perform pg_temp.s85_code(h);
  if exists (select 1 from jc_digest_prefs p where p::text ilike '%s85.test%' or p::text ilike '%again01%') or exists (select 1 from jc_digest_counts c where c::text ilike '%s85.test%')
     or exists (select 1 from jc_digest_asks q where q::text ilike '%s85.test%' or q::text like '%' || h || '%')
     or coalesce(pg_temp.s85_row(h) ->> 'confirmed_fp', '') !~ '^[0-9a-f]{64}$' then raise exception 'FAIL D53 the address itself is stored'; end if;
  -- a waiting code doesn't come back with the old address
  code := pg_temp.s85_code(h); update auth.users set email = 'moved01@s85.test' where id = h; update auth.users set email = 'Again01@s85.test' where id = h;
  if pg_temp.s85_confirm(h, code) is distinct from '{"error": "CODE_OVER"}' then raise exception 'FAIL D97 the address came back and its old code works'; end if;
  -- the same for a reader who never confirmed
  perform pg_temp.s85_q(n, 'jc_digest_off()'); perform pg_temp.s85_q(n, weekly); link2 := pg_temp.s85_row(n) ->> 'link_code';
  update auth.users set email = 'moved02@s85.test' where id = n;
  if link2 is null or pg_temp.s85_row(n) ->> 'link_code' is not distinct from link2 then raise exception 'FAIL D99 waiting, and the old address keeps a working link'; end if;
  update auth.users set email = 'u02@s85.test' where id = n; perform pg_temp.s85_q(n, 'jc_digest_off()');
  k := k + 12;

  -- ---------- row 9: the link ----------
  perform pg_temp.s85_q(h, 'jc_digest_off()');
  perform pg_temp.s85_on(h, $q$jc_digest_save('daily', 'en', array['pets'], $q$ || allk || ')');
  link2 := link; link := pg_temp.s85_row(h) ->> 'link_code'; before := pg_temp.s85_row(h);
  if coalesce(link, '') !~ '^[0-9a-f]{32}$' or link is not distinct from link2 then raise exception 'FAIL D54 the link code'; end if;
  for r in select * from (values ('ar', '{"ok": true, "how": "daily", "lang": "ar"}'::jsonb), ('weekly', '{"ok": true, "how": "weekly", "lang": "ar"}'), ('en', '{"ok": true, "how": "weekly", "lang": "en"}')) x(act, want) loop
    a := pg_temp.s85_srv(format('jc_digest_link(%L, %L)', link, r.act));
    if a is distinct from r.want or (pg_temp.s85_row(h) - array['how', 'lang'] - case r.act when 'ar' then '{}' else array['weekly_day', 'weekly_on'] end) is distinct from
          (before - array['how', 'lang'] - case r.act when 'ar' then '{}' else array['weekly_day', 'weekly_on'] end)   -- the own day: s88 (DIG-a4)
       or pg_temp.s85_row(h) ->> 'how' is distinct from r.want ->> 'how' or pg_temp.s85_row(h) ->> 'lang' is distinct from r.want ->> 'lang' then raise exception 'FAIL D55 %: %', r.act, a; end if;
    k := k + 1;
  end loop;
  before := pg_temp.s85_row(h);
  foreach e in array array['daily', 'on', 'confirm', '', null] loop
    if pg_temp.s85_srv(format('jc_digest_link(%L, %L)', link, e)) is distinct from '{"raised": "BAD_ACTION"}' or pg_temp.s85_row(h) is distinct from before then raise exception 'FAIL D56 the link can: %', e; end if;
  end loop;
  foreach e in array array[link2, repeat('0', 32), '', null] loop   -- old, never existed, empty, none
    if pg_temp.s85_srv(format('jc_digest_link(%L, %L)', e, 'stop')) is distinct from '{"ok": false}' then raise exception 'FAIL D57 a wrong link code answers differently: %', e; end if;
  end loop;
  -- while paused, and with the switch off
  update jc_digest_prefs set paused = 'reported' where user_id = h; update jc_communities set digest_on = false where id = 'testville85';
  if pg_temp.s85_srv(format('jc_digest_link(%L, %L)', link, 'stop')) is distinct from '{"ok": true, "how": "off", "lang": "en"}' or pg_temp.s85_row(h) is not null
     or pg_temp.s85_srv(format('jc_digest_link(%L, %L)', link, 'stop')) is distinct from '{"ok": false}' then raise exception 'FAIL D58 stop while paused and switched off'; end if;
  update jc_communities set digest_on = true where id = 'testville85';
  k := k + 4;

  -- ---------- rows 10 and 11: mail events, and the counts ----------
  delete from jc_digest_prefs; delete from jc_digest_counts;
  foreach u in array array[h, n, cv, cc, eo] loop perform pg_temp.s85_on(u, weekly); end loop;
  before := pg_temp.s85_row(cv);
  if pg_temp.s85_ev('U02@S85.test ', 'unsubscribed', now()) is distinct from 'true' or pg_temp.s85_row(n) is not null then raise exception 'FAIL D59 unsubscribed'; end if;
  if pg_temp.s85_ev('u03@s85.test', 'bounced', now()) is distinct from 'true' or pg_temp.s85_q(cv, 'jc_digest_get()') ->> 'state' is distinct from 'bounced' or (pg_temp.s85_row(cv) - 'paused') is distinct from (before - 'paused') then raise exception 'FAIL D60 bounced'; end if;
  if pg_temp.s85_ev('u04@s85.test', 'reported', now()) is distinct from 'true' or pg_temp.s85_q(cc, 'jc_digest_get()') ->> 'state' is distinct from 'reported' then raise exception 'FAIL D61 reported'; end if;
  select jsonb_agg(to_jsonb(p) order by user_id) into before from jc_digest_prefs p;
  a := (select jsonb_agg(to_jsonb(c) order by what) from jc_digest_counts c);
  -- the same again; a bounce after a report; an unknown address; before the last confirmation; before the last turn-on
  update jc_digest_prefs set confirmed_at = now() - interval '1 hour', turned_on_at = now() - interval '2 hours' where user_id = eo;
  select jsonb_agg(to_jsonb(p) order by user_id) into before from jc_digest_prefs p;
  for r in select * from (values ('u02@s85.test', 'unsubscribed', now()), ('u03@s85.test', 'bounced', now()), ('u04@s85.test', 'reported', now()), ('u04@s85.test', 'bounced', now()),
      ('nobody@s85.test', 'unsubscribed', now()), ('', 'unsubscribed', now()), (null, 'unsubscribed', now()),
      ('u05@s85.test', 'unsubscribed', now() - interval '61 minutes'), ('u05@s85.test', 'bounced', now() - interval '61 minutes'), ('u05@s85.test', 'reported', now() - interval '3 hours')) x(mail, what, at) loop
    b := pg_temp.s85_ev(r.mail, r.what, r.at);
    if b is distinct from 'false' or (select jsonb_agg(to_jsonb(p) order by user_id) from jc_digest_prefs p) is distinct from before
       or (select jsonb_agg(to_jsonb(c) order by what) from jc_digest_counts c) is distinct from a then raise exception 'FAIL D62 % % changed something', r.mail, r.what; end if;
    k := k + 1;
  end loop;
  update jc_digest_prefs set turned_on_at = now() - interval '10 minutes', confirmed_at = null, confirmed_fp = null where user_id = eo; code := pg_temp.s85_code(eo);
  if pg_temp.s85_ev('u05@s85.test', 'bounced', now() - interval '11 minutes') is distinct from 'false' then raise exception 'FAIL D63 older than the last turn-on'; end if;
  -- an address the reader has left: neither the old one, nor the new one that was never confirmed, nor through its next owner
  update auth.users set email = 'left01@s85.test' where id = h; update auth.users set email = 'u01@s85.test' where id = po;
  perform pg_temp.s85_q(po, weekly);
  if pg_temp.s85_ev('u01@s85.test', 'unsubscribed', now()) is distinct from 'false' or pg_temp.s85_ev('left01@s85.test', 'unsubscribed', now()) is distinct from 'false'
     or pg_temp.s85_row(h) is null or pg_temp.s85_row(po) is null then raise exception 'FAIL D64 an address the reader has left'; end if;
  foreach e in array array['jc_digest_event(''u05@s85.test'', ''opened'', now())', 'jc_digest_event(''u05@s85.test'', null, now())', 'jc_digest_event(''u05@s85.test'', '''', now())',
                           'jc_digest_event(''u05@s85.test'', ''bounced'', null)'] loop
    if pg_temp.s85_srv(e) is distinct from '{"raised": "BAD_EVENT"}' then raise exception 'FAIL D65 %', e; end if;
  end loop;
  if (select jsonb_object_agg(what, c.n) from jc_digest_counts c where community_id = 'testville85' and day = (now() at time zone 'Asia/Dubai')::date)
       is distinct from '{"confirmed": 5, "stopped": 1, "bounced": 1, "reported": 1}'
     or (select count(*) from jc_digest_counts) is distinct from 4 then raise exception 'FAIL D66 counts: %', (select jsonb_agg(to_jsonb(c)) from jc_digest_counts c); end if;
  if (select string_agg(attname, ' ' order by attnum) from pg_attribute where attrelid = 'public.jc_digest_counts'::regclass and attnum > 0 and not attisdropped)
       is distinct from 'community_id day what n' then raise exception 'FAIL D67 the counts hold more than counts'; end if;
  -- a bounce of the code itself pauses it; a new code ends a pause; a report on top of a bounce shows as a report
  if pg_temp.s85_ev('u05@s85.test', 'bounced', now()) is distinct from 'true' or pg_temp.s85_q(eo, 'jc_digest_get()') ->> 'state' is distinct from 'bounced'
     or pg_temp.s85_confirm(eo, code) ->> 'state' is distinct from 'on' then raise exception 'FAIL D68 the code bounced'; end if;
  if pg_temp.s85_ev('u03@s85.test', 'reported', now()) is distinct from 'true' or pg_temp.s85_q(cv, 'jc_digest_get()') ->> 'state' is distinct from 'reported' then raise exception 'FAIL D69 a report after a bounce'; end if;
  -- a digest never confirmed isn't counted as stopped
  perform pg_temp.s85_q(po, 'jc_digest_off()');
  if (select c.n from jc_digest_counts c where what = 'stopped') is distinct from 1 then raise exception 'FAIL D70 never confirmed, counted as stopped'; end if;
  k := k + 11;

  -- row 1 again: after all of that, nothing is waiting to go out
  if (select count(*) from net.http_request_queue) is distinct from web0 or (select count(*) from jc_push_queue) is distinct from push0 then raise exception 'FAIL D71 something was queued'; end if;
  k := k + 1;

  -- ---------- row 12: deletion ----------
  delete from jc_digest_prefs;
  foreach u in array array[h, n, cv, cc] loop perform pg_temp.s85_on(u, weekly); perform pg_temp.s85_code(u); end loop;
  a := pg_temp.s85_q(h, 'jc_home_leave()');
  if a ? 'raised' or exists (select 1 from jc_home_members where user_id = h) or pg_temp.s85_q(h, 'jc_digest_get()') ->> 'state' is distinct from 'on' then raise exception 'FAIL D72 leaving a home: %', a; end if;
  insert into jc_home_members (user_id, community_id, home_id, via) values (h, 'testville85', hm, 'claim');
  a := pg_temp.s85_q(ca, format('jc_admin_member_remove(%L, false)', h));
  if a ? 'raised' or exists (select 1 from jc_home_members where user_id = h) or exists (select 1 from jc_digest_prefs where user_id = h) then raise exception 'FAIL D73 removed by an admin: %', a; end if;   -- RMV: was still on
  insert into jc_accounts (user_id, community_id) values (h, 'testville85');
  a := pg_temp.s85_run('authenticated', n, $q$jc_account_delete('DELETE')$q$);
  if exists (select 1 from auth.users where id = n) or exists (select 1 from jc_digest_prefs where user_id = n) then raise exception 'FAIL D74 deleted by the person: %', a; end if;
  a := pg_temp.s85_q(ca, format('jc_admin_member_remove(%L, true)', cv));
  if exists (select 1 from auth.users where id = cv) or exists (select 1 from jc_digest_prefs where user_id = cv) then raise exception 'FAIL D75 deleted by an admin: %', a; end if;
  -- the clean-up takes accounts without a community: the settings go with the community row, and nothing blocks the rest
  update auth.users set created_at = now() - interval '40 days', last_sign_in_at = now() - interval '40 days' where id = cc;
  perform jc_purge_orphan_users(30);
  if pg_temp.s85_row(cc) is null then raise exception 'FAIL D76 the clean-up took a member'; end if;
  delete from jc_accounts where user_id = cc; perform jc_purge_orphan_users(30);
  if exists (select 1 from auth.users where id = cc) or exists (select 1 from jc_digest_prefs where user_id = cc) then raise exception 'FAIL D77 deleted by the clean-up'; end if;
  k := k + 6;

  -- ---------- row 13: the daily clean-up ----------
  delete from jc_digest_prefs; delete from jc_digest_counts;
  perform pg_temp.s85_on(h, weekly); perform pg_temp.s85_code(h); foreach u in array array[eo, mo, po, ca] loop perform pg_temp.s85_q(u, weekly); end loop;
  perform pg_temp.s85_code(mo); perform pg_temp.s85_code(po);
  update jc_digest_prefs set turned_on_at = now() - interval '400 days', confirmed_at = now() - interval '399 days', code_at = now() - interval '25 hours' where user_id = h;
  update jc_digest_prefs set turned_on_at = now() - interval '6 days' where user_id = eo;
  update jc_digest_prefs set turned_on_at = now() - interval '8 days' where user_id = ca;
  update jc_digest_prefs set code_at = now() - interval '23 hours' where user_id = mo;
  update jc_digest_prefs set code_at = now() - interval '25 hours', code_tries = 3 where user_id = po;
  insert into jc_digest_counts (community_id, day, what) values ('testville85', current_date - 89, 'stopped'), ('testville85', current_date - 91, 'stopped');
  delete from jc_digest_asks; insert into jc_digest_asks (who, asked_at) values ('s85 old', array[now() - interval '30 hours', now() - interval '25 hours']), ('s85 new', array[now() - interval '25 hours', now() - interval '23 hours']);
  before := pg_temp.s85_row(h);
  -- the step made to fail: the others still run, and the failure is on the run's row
  insert into jc_state_log (community_id, field, value, at) values ('testville85', 'signup', '"in"', now() - interval '13 months') returning id into sl;
  execute $f$create function public.s85_boom() returns trigger language plpgsql as $b$ begin raise exception 'S85 BOOM'; end $b$$f$;
  execute 'create trigger s85_boom before delete on public.jc_digest_counts for each statement execute function public.s85_boom()';
  perform jc_private.records_retention();
  e := (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1);
  if e is distinct from 'digest: S85 BOOM' or exists (select 1 from jc_state_log where id = sl) or pg_temp.s85_row(ca) is null then raise exception 'FAIL D78 the step failed: %', e; end if;
  execute 'drop trigger s85_boom on public.jc_digest_counts'; execute 'drop function public.s85_boom()';
  perform jc_private.records_retention();
  if (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1) is not null then raise exception 'FAIL D79 a clean run'; end if;
  if pg_temp.s85_row(ca) is not null or pg_temp.s85_row(eo) is null then raise exception 'FAIL D80 never confirmed: gone at 8 days, kept at 6'; end if;
  if pg_temp.s85_row(po) ->> 'code_hash' is not null or pg_temp.s85_row(po) ->> 'code_fp' is not null or pg_temp.s85_row(po) ->> 'how' is distinct from 'weekly'
     or pg_temp.s85_row(mo) ->> 'code_hash' is null then raise exception 'FAIL D81 a code: gone at 25 hours, kept at 23'; end if;
  if (select array_agg(who) from jc_digest_asks) is distinct from array['s85 new'] then raise exception 'FAIL D95 code requests: gone at 25 hours, kept at 23'; end if;
  if (select array_agg(current_date - day) from jc_digest_counts where what = 'stopped') is distinct from array[89] then raise exception 'FAIL D82 counts: gone at 91 days, kept at 89'; end if;
  if (pg_temp.s85_row(h) - array['code_hash', 'code_fp', 'code_at']) is distinct from (before - array['code_hash', 'code_fp', 'code_at'])
     or pg_temp.s85_q(h, 'jc_digest_get()') ->> 'state' is distinct from 'on' then raise exception 'FAIL D83 a confirmed digest was touched'; end if;
  k := k + 7;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's85_diga1_digest_settings: % checks passed', k;
end
$t$;
