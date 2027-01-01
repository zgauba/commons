-- s87 — DIG-a3: contacts to delete at Resend, stopping everyone, what the owner must be told (contract docs/plans/DIG-a3-contract.md rows 1–14, 17).
-- Migration: 20261229200000_diga3_digest_stops.sql. Own communities (testville87*), never a real community. Nothing is sent.
-- now() never moves inside the transaction, so the stored times are moved instead. A check after a change stands in its own statement.
do $t$
declare
  a constant text := 'testville87'; b constant text := 'testville87b';
  fns constant text[] := array['digest_contact_wanted', 'digest_contacts_stamp', 'digest_contact_save', 'digest_held', 'digest_hold', 'digest_resume',
                               'jc_digest_contacts_due', 'jc_digest_contacts_done', 'jc_digest_contacts_seen', 'jc_digest_mail'];
  tabs constant text[] := array['jc_digest_contacts', 'jc_digest_mail_events', 'jc_digest_alarms'];
  r record; v jsonb; w jsonb; e text; f text; s text; u uuid; u2 uuid; i int; n int; k int := 0; web0 bigint; push0 bigint; sl bigint;
begin
  foreach e in array array[
    $f$create function @run(p_role text, p_user uuid, p_call text) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
         execute format('set local role %I', p_role);
         begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return v; end $b$ $f$,
    $f$create function @q(u uuid, c text) returns jsonb language sql as $b$ select @run('authenticated', u, c) $b$ $f$,
    $f$create function @srv(c text) returns jsonb language sql as $b$ select @run('service_role', null, c) $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-0000000870' || lpad(i::text, 2, '0'))::uuid $b$ $f$,
    $f$create function @mail(i int) returns text language sql immutable as $b$ select 'u' || i || chr(64) || 's87.test' $b$ $f$,
    -- a member with a home, a digest confirmed an hour ago, and a contact 'c<i>'
    $f$create function @reader(i int, p_c text) returns uuid language plpgsql as $b$ declare h uuid; begin
         insert into auth.users (id, email, created_at) values (@u(i), @mail(i), now());
         insert into jc_accounts (user_id, community_id, display_name) values (@u(i), p_c, 'S87name' || i);
         insert into jc_homes (community_id, village_key, home_type, number_raw) values (p_c, 'north', 'villa', 'S87-' || i) returning id into h;
         insert into jc_home_members (user_id, community_id, home_id, via) values (@u(i), p_c, h, 'claim');
         insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
         values (@u(i), p_c, 'daily', 'en', md5('s87' || i), now() - interval '2 hours', now() - interval '1 hour', jc_private.digest_fp(@u(i), @mail(i)));
         perform jc_private.digest_contact_save(@u(i), 'c' || i, now());
         return @u(i); end $b$ $f$,
    $f$create function @again(i int) returns void language sql as $b$        -- the address confirmed again, now
         update jc_digest_prefs set confirmed_at = now(), paused = null, confirmed_fp = (select jc_private.digest_fp(id, email) from auth.users where id = @u(i)) where user_id = @u(i) $b$ $f$,
    $f$create function @due() returns text language sql as $b$
         select coalesce(string_agg(x, ' ' order by x), '') from jsonb_array_elements_text(@srv('jc_digest_contacts_due(100)')) x $b$ $f$,
    $f$create function @con(p text) returns jsonb language sql as $b$ select to_jsonb(c) from jc_digest_contacts c where contact_id = p $b$ $f$,
    $f$create function @all() returns jsonb language sql as $b$ select jsonb_agg(to_jsonb(c) order by contact_id) from jc_digest_contacts c $b$ $f$,
    $f$create function @done(p jsonb) returns jsonb language sql as $b$ select @srv(format('jc_digest_contacts_done(%L)', p)) $b$ $f$,
    $f$create function @say(p_id text, p_mail text, p_what text, p_at timestamptz) returns jsonb language sql as $b$
         select @srv(format('jc_digest_mail(%L, %L, %L, %L)', p_id, p_mail, p_what, p_at)) $b$ $f$,
    -- the alarms, oldest first: * = holds everyone, - = over, ? = not told
    $f$create function @state() returns text language sql as $b$
         select coalesce(string_agg(what || case when holds then '*' else '' end || case when lifted_at is null then '' else '-' end || case when told_at is null then '?' else '' end, ' ' order by id), '')
           from jc_digest_alarms $b$ $f$,
    -- one step: r5 / b5 = a report / bounce dated 5 days ago about an address nobody has, = the last one again, x refused, h held by hand, l lifted, c the clean-up
    $f$create function @step(p text) returns void language plpgsql as $b$ declare v jsonb; m int := coalesce(nullif(current_setting('s87.m', true), ''), '0')::int; s text := p; begin
         if s = '=' then s := current_setting('s87.last'); else m := m + 1; perform set_config('s87.m', m::text, true); perform set_config('s87.last', s, true); end if;
         case left(s, 1)
           when 'r' then v := @say('m' || m, 'nobody' || chr(64) || 's87.test', 'reported', now() - substr(s, 2)::int * interval '1 day');
           when 'b' then v := @say('m' || m, 'nobody' || chr(64) || 's87.test', 'bounced', now() - substr(s, 2)::int * interval '1 day');
           when 'x' then v := @say(null, null, 'refused', now());
           when 'h' then perform jc_private.digest_hold('by_hand');
           when 'l' then if jc_private.digest_resume() is distinct from true then raise exception 'FAIL F00 nothing to lift'; end if;
           when 'c' then perform jc_private.records_retention();
         end case;
         if v is not null and v is distinct from '{"changed": false, "counted": true}' then raise exception 'FAIL F00 % answered %', p, v; end if; end $b$ $f$,
    -- row 17. (kind, the lines that say it; null = phone only)
    $f$create function @kinds() returns text language sql as $b$
         with want(kind, lines, why) as (values
           ('event_open', '{event_open}'::text[], null), ('event_changed', '{event_changed}', null), ('booking_cancelled', '{booking_cancelled}', null), ('pet_missing', '{pet_missing}', null),
           ('pet_seen', '{pet_seen}', null), ('pet_found', '{pet_found}', null), ('parcel', '{parcel}', null), ('market_check', '{market_check}', null), ('market_ended', '{market_ended}', null),
           ('borrow_request', '{borrow_request}', null), ('borrow_accepted', '{borrow_accepted}', null), ('borrow_declined', '{borrow_declined}', null), ('borrow_due', '{borrow_due}', null),
           ('borrow_overdue', '{borrow_overdue}', null), ('borrow_check', '{borrow_check}', null), ('home_member', '{home_member}', null), ('cat_report', '{cat_report}', null),
           ('cat_incident', '{cat_incident}', null), ('event_todo', '{event_todo}', null), ('admin_pin', '{admin_pin}', null), ('admin_left', '{admin_left}', null),
           ('admin_reports', '{admin_reports}', null), ('admin_moderation', '{admin_moderation}', null), ('admin_full', '{admin_full}', null), ('cat_vet_due', '{cat_vet,cat_vet_overdue}', null),
           ('event_starting', null, 'in 2 hours is too late for an email; the event is in event_mine'), ('booking_soon', null, 'the same; the booking is in booking_mine'), ('test', null, 'it tests the phone'),
           ('cat_problem', null, 'phone only (CVP): the problems are in Activity, and a digest line is its own change'),
           ('digest_alarm', null, 'the platform owner''s, about the digest itself: phone only')),
         -- the names of the digest's own lines: without the calls that ask the phone's rules by a kind's name
         src as (select coalesce(string_agg(regexp_replace(prosrc, 'push_(section_on|market_ok|has_role)\([^)]*\)', '', 'g'), ' '), '') as s from pg_proc
                  where pronamespace = 'jc_private'::regnamespace and proname in ('digest_home', 'digest_events', 'digest_bookings', 'digest_pets', 'digest_market', 'digest_borrow', 'digest_cats', 'digest_admins'))
         select string_agg(p, ', ' order by p) from (
           select 'not decided: ' || k.kind as p from jc_push_kinds k where not exists (select 1 from want w where w.kind = k.kind)
           union all select 'no such notification: ' || w.kind from want w where (w.kind <> 'digest_alarm' or to_regprocedure('jc_private.digest_watch()') is not null /* DIG-b3: absent after its undo */) and not exists (select 1 from jc_push_kinds k where k.kind = w.kind)
           union all select 'neither a line nor a reason: ' || w.kind from want w where (w.lines is null) = (w.why is null)
           union all select 'no such line: ' || l from want w cross join unnest(w.lines) l cross join src where position('''' || l || '''' in src.s) = 0
           union all select 'kinds: ' || count(*) from want having count(*) <> 30) z $b$ $f$
  ] loop
    execute replace(e, '@', 'pg_temp.s87_');
  end loop;

  -- ================= row 1: nothing can send; row 2: off, and held from the start =================
  select count(*) into web0 from net.http_request_queue; select count(*) into push0 from jc_push_queue;
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname in ('public', 'jc_private') and (p.proname = any (fns) or p.proname = 'records_retention') and p.prosrc ~* '\mnet\.|http|\mvault\.|\mcron\.|\mdblink|\mcopy\M|\mpg_notify\M|\mexecute\M';
  if e is not null then raise exception 'FAIL F01 can reach the outside: %', e; end if;
  if (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'jc_private') and p.proname = any (fns)) is distinct from 10 then raise exception 'FAIL F02 ten functions'; end if;
  if exists (select 1 from cron.job where (command ~* 'digest' or jobname ~* 'digest') and jobname not in ('jc-email-send', 'jc-digest-watch')) then raise exception 'FAIL F03 a scheduled job mentions the digest'; end if;
  if exists (select 1 from jc_communities where digest_on and id not like 'testville%') then raise exception 'FAIL F04 the digest is on in a community'; end if;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'Asia/Dubai', '{"events":{"enabled":true},"pets":{"enabled":true},"community":{"enabled":true}}' from unnest(array[a, b]) x;
  if (select count(*) from jc_communities where id in (a, b) and digest_on is false) is distinct from 2 then raise exception 'FAIL F05 on in a new community'; end if;
  if pg_temp.s87_state() is distinct from 'by_hand*' or jc_private.digest_held() is distinct from true then raise exception 'FAIL F06 not held from the start, by hand: %', pg_temp.s87_state(); end if;
  if exists (select 1 from jc_digest_contacts) or exists (select 1 from jc_digest_mail_events) then raise exception 'FAIL F07 something is stored from the start'; end if;
  k := k + 7;
  insert into jc_villages (community_id, key, name_en) select x, 'north', 'North' from unnest(array[a, b]) x;
  update jc_communities set digest_on = true where id in (a, b);

  -- ================= row 10: one lock, before counting. First of all: a lock stays until the transaction ends =================
  select count(*) into n from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
     and classid::bigint = hashtext('jc_digest')::bigint & 4294967295 and objid::bigint = hashtext('hold')::bigint & 4294967295;
  if n is distinct from 0 then raise exception 'FAIL F08 locked before anything was counted: this check would prove nothing'; end if;
  perform pg_temp.s87_step('b3');
  select count(*) into n from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2 and mode = 'ExclusiveLock'
     and classid::bigint = hashtext('jc_digest')::bigint & 4294967295 and objid::bigint = hashtext('hold')::bigint & 4294967295;
  if n is distinct from 1 then raise exception 'FAIL F09 no lock while counting'; end if;
  select prosrc into e from pg_proc where oid = 'public.jc_digest_mail(text,text,text,timestamptz)'::regprocedure;
  select prosrc into f from pg_proc where oid = 'jc_private.digest_hold(text)'::regprocedure;
  if not (position('pg_advisory_xact_lock' in e) between 1 and position('into jc_digest_mail_events' in e)) or not (position('pg_advisory_xact_lock' in f) between 1 and position('from jc_digest_alarms' in f)) then
    raise exception 'FAIL F10 it counts before it locks'; end if;
  k := k + 3;

  -- ================= row 14: who may call and read what =================
  for r in select p.oid, p.oid::regprocedure::text as fn, p.proname, x.ro from pg_proc p join pg_namespace s on s.oid = p.pronamespace cross join unnest(array['anon', 'authenticated', 'service_role']) x(ro)
            where s.nspname in ('public', 'jc_private') and p.proname = any (fns) loop
    if has_function_privilege(r.ro, r.oid, 'execute') is distinct from (r.ro = 'service_role' and r.proname like 'jc\_%') then raise exception 'FAIL F11 % and %', r.ro, r.fn; end if;
    k := k + 1;
  end loop;
  for r in select t, ro, pr from unnest(tabs) t, unnest(array['anon', 'authenticated', 'service_role']) ro, unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) pr loop
    if has_table_privilege(r.ro, 'public.' || r.t, r.pr) then raise exception 'FAIL F12 % may % %', r.ro, r.pr, r.t; end if;
    if (select relrowsecurity from pg_class where oid = ('public.' || r.t)::regclass) is distinct from true then raise exception 'FAIL F13 % is open', r.t; end if;
    k := k + 1;
  end loop;
  if has_sequence_privilege('service_role', 'public.jc_digest_alarms_id_seq', 'usage,select,update') then raise exception 'FAIL F14 the alarms'' numbers are open'; end if;
  foreach e in array array['jc_private.digest_resume()', 'jc_private.digest_hold(''by_hand'')', 'jc_private.digest_contact_save(null, ''c0'', now())'] loop
    -- a call that works answers without 'raised'
    foreach f in array array['anon', 'authenticated', 'service_role'] loop
      if coalesce(pg_temp.s87_run(f, null, e) ->> 'raised', '') !~ '^permission denied' then raise exception 'FAIL F15 % can be called by %', e, f; end if;
      k := k + 1;
    end loop;
  end loop;

  -- ================= rows 3 and 4: when a contact must be deleted =================
  perform pg_temp.s87_reader(20, a);
  insert into jc_module_admins (user_id, community_id, scope) values (pg_temp.s87_u(20), a, 'community');
  -- what: gone = to delete, and nothing says whose it was; due = to delete; kept. {u} = the person, {m} = their address, {l} = the link in their email
  for r in select case when row_number() over () < 16 then row_number() over () else 21 end as i, * from (values   -- 16 and 17 are b's readers
    ('off, in the app',            'gone', 'select pg_temp.s87_q({u}, ''jc_digest_off()'')'),
    ('off, by the link',           'gone', 'select pg_temp.s87_srv(format(''jc_digest_link(%L, %L)'', {l}, ''stop''))'),
    ('off, at Resend',             'gone', 'select pg_temp.s87_say(null, {m}, ''unsubscribed'', now())'),
    ('account deleted by them',    'gone', 'select pg_temp.s87_q({u}, ''jc_account_delete(''''DELETE'''')'')'),
    ('account deleted by an admin', 'gone', 'select pg_temp.s87_q(pg_temp.s87_u(20), format(''jc_admin_member_remove(%L, true)'', {u}))'),
    ('unused account cleaned up',  'gone', 'with x as (update auth.users set created_at = now() - interval ''40 days'', last_sign_in_at = now() - interval ''40 days'' where id = {u} returning 1), y as (delete from jc_accounts where user_id = {u} returning 1) select count(*) from x, y; select jc_purge_orphan_users(30)'),
    ('another address',            'due',  'update auth.users set email = ''new'' || {m} where id = {u}'),
    ('another address and back',   'due',  'update auth.users set email = ''new'' || {m} where id = {u}; update auth.users set email = {m} where id = {u}'),
    ('a bounce',                   'due',  'select pg_temp.s87_say(''s87b'', {m}, ''bounced'', now())'),
    ('a spam report',              'due',  'select pg_temp.s87_say(''s87r'', {m}, ''reported'', now())'),
    ('confirmed again',            'due',  'update jc_digest_contacts set made_at = now() - interval ''30 minutes'' where user_id = {u}; select pg_temp.s87_again({i})'),
    ('left home',                  'kept', 'select pg_temp.s87_q({u}, ''jc_home_leave()'')'),
    ('Daily to Weekly, sections',  'kept', 'select pg_temp.s87_q({u}, ''jc_digest_save(''''weekly'''', ''''en'''', array[''''pets''''], array[''''home'''',''''events'''',''''pets''''])'')'),
    ('language',                   'kept', 'select pg_temp.s87_srv(format(''jc_digest_link(%L, %L)'', {l}, ''ar''))'),
    ('held, lifted, held again',   'kept', 'select jc_private.digest_resume(); select jc_private.digest_hold(''by_hand'')'),
    ('removed by an admin',        'gone', 'select pg_temp.s87_q(pg_temp.s87_u(20), format(''jc_admin_member_remove(%L, false)'', {u}))')) x(who, want, act) loop   -- RMV
    u := pg_temp.s87_reader(r.i::int, a); f := 'c' || r.i;
    if pg_temp.s87_due() ~ ('\m' || f || '\M') or pg_temp.s87_con(f) ->> 'user_id' is distinct from u::text then raise exception 'FAIL F16 %: to delete from the start', r.who; end if;
    select to_jsonb(p) into v from jc_digest_prefs p where user_id = u;
    execute replace(replace(replace(replace(r.act, '{u}', quote_literal(u) || '::uuid'), '{m}', quote_literal(pg_temp.s87_mail(r.i::int))), '{l}', quote_literal(md5('s87' || r.i))), '{i}', r.i::text);
    -- the case did happen
    if r.want = 'gone' and exists (select 1 from jc_digest_prefs where user_id = u) or r.who like '%account%' and exists (select 1 from auth.users where id = u)
       or r.who = 'left home' and exists (select 1 from jc_home_members where user_id = u) or r.who like 'Daily%' and (select how || unticked::text from jc_digest_prefs where user_id = u) is distinct from 'weekly{pets}'
       or r.who = 'language' and (select lang from jc_digest_prefs where user_id = u) is distinct from 'ar' then raise exception 'FAIL F17 %: it did not happen', r.who; end if;
    w := pg_temp.s87_con(f); e := pg_temp.s87_due();
    if w is null then raise exception 'FAIL F18 %: forgotten', r.who; end if;
    if (e ~ ('\m' || f || '\M')) is distinct from (r.want <> 'kept') then raise exception 'FAIL F19 %: should be %, to delete: %', r.who, r.want, e; end if;
    if (w ->> 'user_id' is null) is distinct from (r.want = 'gone') then raise exception 'FAIL F20 %: whose it is: %', r.who, w; end if;
    if r.want = 'gone' then
      select to_jsonb(c) into w from jc_digest_contacts c where contact_id = f;
      if (select string_agg(x.key || case when x.value = 'null' then '' else '+' end, ' ' order by x.key) from jsonb_each(w) x) is distinct from 'contact_id+ made_at+ seen_at tried_at tries+ user_id waiting_since+' then
        raise exception 'FAIL F21 %: what is left: %', r.who, w; end if;
      foreach e in array tabs loop
        execute format('select count(*) from public.%I t where to_jsonb(t)::text ~* any ($1)', e) into n
          using array[u::text, 's87\.test', 'S87name', 'S87-', a, md5('s87' || r.i), encode(sha256(convert_to(u::text, 'UTF8')), 'hex'), encode(sha256(convert_to(pg_temp.s87_mail(r.i::int), 'UTF8')), 'hex'),
                      jc_private.digest_fp(u, pg_temp.s87_mail(r.i::int))];
        if n <> 0 then raise exception 'FAIL F22 %: % still says who it was', r.who, e; end if;
      end loop;
    end if;
    k := k + 1;
  end loop;
  delete from jc_digest_contacts where contact_id = 'c21';   -- the lists below are about the first fifteen
  -- the community's switch: all its readers, no one else's; and on again before anything was deleted
  perform pg_temp.s87_reader(16, b), pg_temp.s87_reader(17, b);
  update jc_communities set digest_on = false where id = b; e := pg_temp.s87_due();
  if e !~ '\mc16 c17\M' or e ~ '\mc12\M' then raise exception 'FAIL F23 the switch went off: %', e; end if;
  update jc_communities set digest_on = true where id = b; f := pg_temp.s87_due();
  if f ~ '\mc16|\mc17' or pg_temp.s87_con('c16') -> 'waiting_since' is distinct from 'null' then raise exception 'FAIL F24 on again: %', f; end if;
  -- what must go stays on the list: held or not, switched off or not
  if f is distinct from 'c1 c10 c11 c2 c3 c4 c5 c6 c7 c8 c9' then raise exception 'FAIL F25 the list: %', f; end if;
  if jc_private.digest_held() is distinct from true then raise exception 'FAIL F26 not held'; end if;
  perform jc_private.digest_resume(); if pg_temp.s87_due() is distinct from f then raise exception 'FAIL F27 lifting changed the list'; end if;
  perform jc_private.digest_hold('by_hand'); if pg_temp.s87_due() is distinct from f then raise exception 'FAIL F28 holding changed the list'; end if;
  update jc_communities set digest_on = false where id = a; e := pg_temp.s87_due(); update jc_communities set digest_on = true where id = a;
  if e is distinct from 'c1 c10 c11 c12 c13 c14 c15 c2 c20 c3 c4 c5 c6 c7 c8 c9' then raise exception 'FAIL F29 the switch off: %', e; end if;
  -- the row itself goes when Resend confirms
  v := pg_temp.s87_done('[{"id": "c1", "result": "deleted"}, {"id": "c7", "result": "deleted"}]');
  if v is distinct from '2' or pg_temp.s87_con('c1') is not null or pg_temp.s87_con('c7') is not null or not exists (select 1 from jc_digest_prefs where user_id = pg_temp.s87_u(7)) then raise exception 'FAIL F30 confirmed deleted: %', v; end if;
  k := k + 7;

  -- ================= row 5: never forgotten =================
  -- c2: turned off while the contact was being made; the id comes afterwards
  perform jc_private.digest_contact_save(pg_temp.s87_u(2), 'late2', now());
  if pg_temp.s87_con('late2') ->> 'user_id' is not null or pg_temp.s87_due() !~ '\mlate2\M' then raise exception 'FAIL F31 an id after turning off'; end if;
  perform jc_private.digest_contact_save(pg_temp.s87_u(12), 'second12', now()); e := pg_temp.s87_due();
  if e !~ '\mc12\M' or e ~ 'second12' or pg_temp.s87_con('c12') ->> 'user_id' is not null or pg_temp.s87_con('second12') ->> 'user_id' is distinct from pg_temp.s87_u(12)::text then raise exception 'FAIL F32 a second contact: %', e; end if;
  update jc_digest_contacts set tries = 4, tried_at = now() where contact_id = 'late2';
  perform jc_private.digest_contact_save(pg_temp.s87_u(13), 'late2', now()); e := pg_temp.s87_due();
  if e ~ 'late2' or e !~ '\mc13\M' or (pg_temp.s87_con('late2') - 'made_at') is distinct from jsonb_build_object('contact_id', 'late2', 'user_id', pg_temp.s87_u(13), 'waiting_since', null, 'seen_at', null, 'tries', 0, 'tried_at', null) then
    raise exception 'FAIL F33 an id that came back: %', pg_temp.s87_con('late2'); end if;
  -- the same id again for its own reader; and a late id for somebody gone, which is another reader's contact by now
  v := pg_temp.s87_con('late2'); perform jc_private.digest_contact_save(pg_temp.s87_u(13), 'late2', now()); perform jc_private.digest_contact_save(pg_temp.s87_u(2), 'late2', now());
  if pg_temp.s87_con('late2') is distinct from v then raise exception 'FAIL F34 the same id again: %', pg_temp.s87_con('late2'); end if;
  -- a paused reader: kept, and to delete; after confirming again a new one is wanted
  perform jc_private.digest_contact_save(pg_temp.s87_u(9), 'nine', now()); if pg_temp.s87_due() !~ '\mnine\M' then raise exception 'FAIL F35 a contact for a paused reader'; end if;
  perform pg_temp.s87_again(9); perform jc_private.digest_contact_save(pg_temp.s87_u(9), 'nine2', now()); e := pg_temp.s87_due();
  if e !~ '\mnine\M' or e ~ '\mnine2\M' then raise exception 'FAIL F36 after confirming again: %', e; end if;
  -- the address was read, then another one was confirmed, then the id is saved: a new contact, and one that was known already
  update jc_digest_prefs set confirmed_at = now() - interval '1 minute' where user_id = pg_temp.s87_u(14);
  foreach e in array array['read14', 'c14'] loop
    perform jc_private.digest_contact_save(pg_temp.s87_u(14), e, now() - interval '2 minutes');
    if pg_temp.s87_due() !~ ('\m' || e || '\M') or pg_temp.s87_con(e) ->> 'user_id' is distinct from pg_temp.s87_u(14)::text then raise exception 'FAIL F92 % holds the address from before: %', e, pg_temp.s87_con(e); end if;
    perform jc_private.digest_contact_save(pg_temp.s87_u(14), e, now() - interval '1 minute');
    if pg_temp.s87_due() ~ ('\m' || e || '\M') then raise exception 'FAIL F93 % read after confirming', e; end if;
    k := k + 2;
  end loop;
  -- a time in the future counts as now: a confirmation later on must still outdate it
  perform jc_private.digest_contact_save(pg_temp.s87_u(14), 'c14', now() + interval '1 day');
  if (select made_at from jc_digest_contacts where contact_id = 'c14') is distinct from now() then raise exception 'FAIL F94 read in the future'; end if;
  -- refused: nothing stored, and nothing of what came in is in the error
  w := pg_temp.s87_all();
  for r in select * from (values ('c14', null::timestamptz, 'BAD_READ_AT'), ('new14', null, 'BAD_READ_AT'), (pg_temp.s87_mail(14), now(), 'BAD_ID'), (pg_temp.s87_mail(14), null, 'BAD_ID'), ('', now(), 'BAD_ID'), (null, now(), 'BAD_ID')) x(id, at, want) loop
    e := null;
    begin perform jc_private.digest_contact_save(pg_temp.s87_u(14), r.id, r.at);
    exception when others then get stacked diagnostics e = message_text, f = pg_exception_detail, s = pg_exception_context; end;
    if e is distinct from r.want or f is distinct from '' or coalesce(s, '@') ~ '@' or pg_temp.s87_all() is distinct from w then raise exception 'FAIL F95 % at %: % / % / %', r.id, r.at, e, f, s; end if;
    k := k + 1;
  end loop;
  k := k + 1;
  if (select max(c) from (select count(*) c from jc_digest_contacts where user_id is not null group by user_id) x) is distinct from 1 then raise exception 'FAIL F38 two contacts for one reader'; end if;
  k := k + 7;

  -- ================= rows 6 and 7: handing out deletions, and strangers =================
  delete from jc_digest_contacts where contact_id not in ('late2', 'c14');               -- two wanted ones stay
  v := pg_temp.s87_srv($q$jc_digest_contacts_seen((select array_agg('s' || lpad(g::text, 3, '0')) from generate_series(1, 101) g) || array['late2', 'c14', 's001'])$q$);
  if v is distinct from '101' or (select count(*) from jc_digest_contacts where user_id is null and waiting_since = now()) is distinct from 101 then raise exception 'FAIL F39 strangers: %', v; end if;
  w := pg_temp.s87_all();
  if pg_temp.s87_srv($q$jc_digest_contacts_seen((select array_agg('s' || lpad(g::text, 3, '0')) from generate_series(1, 101) g) || array['late2', 'c14'])$q$) is distinct from '0'
     or pg_temp.s87_srv($q$jc_digest_contacts_seen('{}')$q$) is distinct from '0' or pg_temp.s87_all() is distinct from w then raise exception 'FAIL F40 the same list again, or an empty one'; end if;
  foreach e in array array['null', 'array[''new1'', null]', 'array[''new1'', '''']', 'array[''new1'', ''a b'']'] loop
    if pg_temp.s87_srv('jc_digest_contacts_seen(' || e || ')') is distinct from '{"raised": "BAD_RESULTS"}' or pg_temp.s87_all() is distinct from w then raise exception 'FAIL F41 a bad list: %', e; end if;
  end loop;
  for r in select * from (values ('100', 100), ('1000', 100), ('null', 100), ('7', 7), ('0', 1), ('-5', 1)) x(lim, n) loop
    if jsonb_array_length(pg_temp.s87_srv('jc_digest_contacts_due(' || r.lim || ')')) is distinct from r.n then raise exception 'FAIL F42 asked for %', r.lim; end if;
  end loop;
  if jsonb_typeof(pg_temp.s87_srv('jc_digest_contacts_due(2)') -> 0) is distinct from 'string' then raise exception 'FAIL F43 more than ids'; end if;
  update jc_digest_contacts set waiting_since = now() - interval '2 hours' where contact_id = 's077'; update jc_digest_contacts set waiting_since = now() - interval '1 hour' where contact_id = 's101';
  if pg_temp.s87_srv('jc_digest_contacts_due(3)') is distinct from '["s077", "s101", "s001"]' then raise exception 'FAIL F44 the longest waiting first: %', pg_temp.s87_srv('jc_digest_contacts_due(3)'); end if;
  -- the answers; late2 is wanted, zz isn't known
  v := pg_temp.s87_done('[{"id": "s001", "result": "deleted"}, {"id": "s002", "result": "not_found"}, {"id": "s077", "result": "failed"}, {"id": "late2", "result": "deleted"}, {"id": "c14", "result": "failed"}, {"id": "zz", "result": "deleted"}]');
  if v is distinct from '2' or pg_temp.s87_con('s001') is not null or pg_temp.s87_con('s002') is not null then raise exception 'FAIL F45 deleted and not found: %', v; end if;
  if pg_temp.s87_con('late2') ->> 'user_id' is null or pg_temp.s87_con('c14') ->> 'tries' is distinct from '0' then raise exception 'FAIL F46 a wanted contact was touched'; end if;
  if pg_temp.s87_con('s077') ->> 'tries' is distinct from '1' or pg_temp.s87_due() ~ 's077' then raise exception 'FAIL F47 a failure: %', pg_temp.s87_con('s077'); end if;
  update jc_digest_contacts set tried_at = now() - interval '9 minutes 59 seconds' where contact_id = 's077'; if pg_temp.s87_due() ~ 's077' then raise exception 'FAIL F48 offered again too soon'; end if;
  update jc_digest_contacts set tried_at = now() - interval '10 minutes' where contact_id = 's077'; if pg_temp.s87_due() !~ 's077' then raise exception 'FAIL F49 not offered again after 10 minutes'; end if;
  -- a hundred that keep failing don't hold up one that was never tried
  update jc_digest_contacts set tries = 49, tried_at = now() - interval '10 minutes', waiting_since = now() - interval '2 days' where contact_id like 's%';
  insert into jc_digest_contacts (contact_id, waiting_since) values ('fresh', now() - interval '11 minutes');
  if pg_temp.s87_srv('jc_digest_contacts_due(1)') is distinct from '["fresh"]' then raise exception 'FAIL F50 held up by failures'; end if;
  perform pg_temp.s87_done('[{"id": "s077", "result": "failed"}]');
  if pg_temp.s87_con('s077') ->> 'tries' is distinct from '50' then raise exception 'FAIL F51 the 50th failure'; end if;
  update jc_digest_contacts set tried_at = now() - interval '10 minutes' where contact_id = 's077';
  if pg_temp.s87_due() !~ 's077' then raise exception 'FAIL F52 given up after 50 failures'; end if;
  w := pg_temp.s87_all();
  foreach v in array array['null', '{}', '"s003"', '["s003"]', '[{"id": "s003"}]', '[{"id": 3, "result": "deleted"}]', '[{"result": "deleted"}]', '[{"id": "s003", "result": "deleted"}, {"id": "s004", "result": "gone"}]', '[null]', '[[]]']::jsonb[] loop
    if pg_temp.s87_done(v) is distinct from '{"raised": "BAD_RESULTS"}' or pg_temp.s87_all() is distinct from w then raise exception 'FAIL F53 a malformed answer: %', v; end if;
  end loop;
  if pg_temp.s87_srv('jc_digest_contacts_done(null)') is distinct from '{"raised": "BAD_RESULTS"}' or pg_temp.s87_done('[]') is distinct from '0' or pg_temp.s87_all() is distinct from w then raise exception 'FAIL F54 nothing, and an empty answer'; end if;
  k := k + 34;

  -- ================= rows 2 and 14: after every new function and the clean-up, still held =================
  update jc_digest_contacts set waiting_since = now();
  perform jc_private.digest_contacts_stamp(), jc_private.digest_contact_wanted(null, now()), jc_private.records_retention();
  if jc_private.digest_held() is distinct from true or (select count(*) from jc_digest_alarms where holds and lifted_at is null) is distinct from 1 then raise exception 'FAIL F55 no longer held'; end if;
  foreach e in array array['jc_digest_contacts_due(1)', 'jc_digest_contacts_done(''[]'')', 'jc_digest_contacts_seen(''{}'')', 'jc_digest_mail(null, null, ''refused'', now())', 'jc_digest_mail(''m0'', ''x'', ''bounced'', now())',
                           'jc_digest_mail(null, ''x'', ''unsubscribed'', now())'] loop
    if coalesce(pg_temp.s87_srv(e) ? 'raised', true) or jc_private.digest_held() is distinct from true then raise exception 'FAIL F56 no longer held after %', e; end if;
  end loop;
  k := k + 7;

  -- ================= row 8: one person, as today. An odd reader through today's function, the next one through the new entry =================
  delete from jc_digest_contacts;
  for r in select row_number() over () as i, * from (values ('reported', now()), ('bounced', now()), ('unsubscribed', now()), ('reported', now() - interval '61 minutes'), ('unsubscribed', now() - interval '3 hours')) x(what, at) loop
    n := 30 + 2 * r.i::int; u := pg_temp.s87_reader(n, a); u2 := pg_temp.s87_reader(n + 1, a);
    delete from jc_digest_counts;
    v := pg_temp.s87_srv(format('jc_digest_event(%L, %L, %L)', pg_temp.s87_mail(n), r.what, r.at));
    select jsonb_agg(to_jsonb(c)) into w from jc_digest_counts c; delete from jc_digest_counts;
    if pg_temp.s87_say('p' || r.i, pg_temp.s87_mail(n + 1), r.what, r.at) is distinct from jsonb_build_object('changed', v, 'counted', true) then raise exception 'FAIL F57 % at %: another answer than %', r.what, r.at, v; end if;
    for i in 1..2 loop                                                                   -- and the same message again
      if (select to_jsonb(p) - array['user_id', 'link_code', 'confirmed_fp'] from jc_digest_prefs p where user_id = u) is distinct from (select to_jsonb(p) - array['user_id', 'link_code', 'confirmed_fp'] from jc_digest_prefs p where user_id = u2)
         or (select jsonb_agg(to_jsonb(c)) from jc_digest_counts c) is distinct from w then raise exception 'FAIL F58 % at %: another result than today', r.what, r.at; end if;
      if (select count(*) from jc_digest_mail_events where id = 'p' || r.i) is distinct from (r.what <> 'unsubscribed')::int then raise exception 'FAIL F59 % counted wrongly', r.what; end if;
      if i = 1 and pg_temp.s87_say('p' || r.i, pg_temp.s87_mail(n + 1), r.what, r.at) is distinct from '{"changed": false, "counted": true}' then raise exception 'FAIL F60 % the same message again', r.what; end if;
    end loop;
    k := k + 4;
  end loop;
  if (select paused from jc_digest_prefs where user_id = pg_temp.s87_u(33)) is distinct from 'reported' or (select paused from jc_digest_prefs where user_id = pg_temp.s87_u(35)) is distinct from 'bounced'
     or exists (select 1 from jc_digest_prefs where user_id = pg_temp.s87_u(37)) then raise exception 'FAIL F61 paused, paused, off'; end if;
  foreach e in array array['''z'', ''x'', ''opened'', now()', '''z'', ''x'', null, now()', '''z'', ''x'', ''reported'', null'] loop
    if pg_temp.s87_srv('jc_digest_mail(' || e || ')') is distinct from '{"raised": "BAD_EVENT"}' or exists (select 1 from jc_digest_mail_events where id = 'z') then raise exception 'FAIL F62 %', e; end if;
  end loop;
  if (select string_agg(attname, ' ' order by attnum) from pg_attribute where attrelid = 'public.jc_digest_mail_events'::regclass and attnum > 0 and not attisdropped) is distinct from ('id what at' || case when to_regprocedure('jc_private.digest_watch()') is not null then ' acct' else '' end) then   -- DIG-b3: code emails only, a fingerprint of the account (s92 J136)
    raise exception 'FAIL F63 more than ids'; end if;
  k := k + 5;

  -- ================= rows 9, 11, 13: stopping everyone. Steps, the alarms before the last step, and after it =================
  for r in select * from (values
    ('one report',                                      'r0',             '',                                  'report?'),
    ('two reports 29 days apart',                       'r29 r0',         'report?',                           'report? reports*?'),
    ('two reports 31 days apart',                       'r31 r0',         'report?',                           'report? report?'),
    ('two reports, the later one handled first',        'r1 r2',          'report?',                           'report? reports*?'),
    ('two bounces',                                     'b1 b0',          '',                                  ''),
    ('three bounces',                                   'b29 b10 b0',     '',                                  'bounces*?'),
    ('the third bounce 31 days after the first',        'b31 b10 b0',     '',                                  ''),
    ('three bounces, last date first',                  'b0 b10 b29',     '',                                  'bounces*?'),
    ('three bounces, the middle date last',             'b29 b0 b10',     '',                                  'bounces*?'),
    ('three bounces, middle last, 31 days in all',      'b31 b0 b10',     '',                                  ''),
    ('a report and two bounces are not three',          'b2 b1 r0',       '',                                  'report?'),
    ('Resend refuses',                                  'x',              '',                                  'refused*?'),
    ('by hand',                                         'h',              '',                                  'by_hand*'),
    ('lifting alone, reports',                          'r1 r0 l',        'report? reports*?',                 'report? reports*-?'),
    ('lifting alone, bounces',                          'b2 b1 b0 l',     'bounces*?',                         'bounces*-?'),
    ('two reports, lifted, a third within 30 days',     'r5 r3 l r0',     'report? reports*-?',                'report? reports*-? reports*?'),
    ('two reports, lifted, one 31 days after both',     'r31 r31 l r0',   'report? reports*-?',                'report? reports*-? report?'),
    ('three bounces, lifted, a fourth makes three',     'b5 b4 b3 l b0',  'bounces*-?',                        'bounces*-? bounces*?'),
    ('three bounces, lifted, a fourth with one other',  'b31 b31 b2 l b0', 'bounces*-?',                       'bounces*-?'),
    ('refused, lifted, refused',                        'x l x',          'refused*-?',                        'refused*-? refused*?'),
    ('held by hand, a report',                          'h r1',           'by_hand*',                          'by_hand* report?'),
    ('held by hand, a second report',                   'h r1 r0',        'by_hand* report?',                  'by_hand* report? reports?'),
    ('held by reports, a third',                        'r2 r1 r0',       'report? reports*?',                 'report? reports*? reports?'),
    ('held by hand, three bounces',                     'h b2 b1 b0',     'by_hand*',                          'by_hand* bounces?'),
    ('held by hand, a fourth bounce',                   'h b2 b1 b0 b0',  'by_hand* bounces?',                 'by_hand* bounces?'),
    ('held by bounces, a fourth',                       'b3 b2 b1 b0',    'bounces*?',                         'bounces*?'),
    ('held by hand, refused twice',                     'h x x',          'by_hand* refused?',                 'by_hand* refused?'),
    ('held by a refusal, refused again',                'x x',            'refused*?',                         'refused*?'),
    ('told once per hold, not once for ever',           'h x l h x',      'by_hand*- refused? by_hand*',       'by_hand*- refused? by_hand* refused?'),
    ('held by a refusal, then by hand',                 'x h',            'refused*?',                         'refused*?'),
    ('the same report twice',                           'r1 =',           'report?',                           'report?'),
    ('the same bounce twice',                           'b1 b0 =',        '',                                  ''),
    ('a date in the future counts as now',              'r-5 r29',        'report?',                           'report? reports*?'),
    ('29 days apart, handled 31 days after it, cleaned in between', 'r31 c r2', 'report?',                   'report? reports*?'),
    ('older than 32 days',                              'r33',            '',                                  ''),
    ('older than 32 days, near another',                'r31 r33',        'report?',                           'report?')) x(who, steps, was, want) loop
    delete from jc_digest_alarms; delete from jc_digest_mail_events;
    n := cardinality(string_to_array(r.steps, ' ')); i := 0;
    foreach e in array string_to_array(r.steps, ' ') loop
      i := i + 1;
      if i = n and pg_temp.s87_state() is distinct from r.was then raise exception 'FAIL F64 % (%): before the last step "%", should be "%"', r.who, r.steps, pg_temp.s87_state(), r.was; end if;
      perform pg_temp.s87_step(e);
    end loop;
    if pg_temp.s87_state() is distinct from r.want then raise exception 'FAIL F65 % (%): "%", should be "%"', r.who, r.steps, pg_temp.s87_state(), r.want; end if;
    if jc_private.digest_held() is distinct from (r.want ~ '\*(\?|$| )') then raise exception 'FAIL F66 %: held is %', r.who, jc_private.digest_held(); end if;
    k := k + 2;
  end loop;
  -- readers Commons knows, in different communities; each is paused as well
  delete from jc_digest_alarms; delete from jc_digest_mail_events; perform pg_temp.s87_reader(51, a), pg_temp.s87_reader(52, b);
  update jc_digest_prefs set confirmed_at = now() - interval '40 days', turned_on_at = now() - interval '40 days' where user_id = pg_temp.s87_u(51);
  perform pg_temp.s87_say('ra', pg_temp.s87_mail(51), 'reported', now() - interval '29 days'), pg_temp.s87_say('rb', pg_temp.s87_mail(52), 'reported', now());
  if pg_temp.s87_state() is distinct from 'report? reports*?' or (select string_agg(community_id || paused, ' ' order by community_id) from jc_digest_prefs where user_id in (pg_temp.s87_u(51), pg_temp.s87_u(52))) is distinct from a || 'reported ' || b || 'reported' then
    raise exception 'FAIL F67 two communities: %', pg_temp.s87_state(); end if;
  -- one email can bounce and be reported: both carry its id, and both count
  delete from jc_digest_alarms; delete from jc_digest_mail_events;
  perform pg_temp.s87_say('same', 'x', 'bounced', now()), pg_temp.s87_say('same', 'x', 'reported', now());
  if pg_temp.s87_state() is distinct from 'report?' or (select count(*) from jc_digest_mail_events) is distinct from 2 then raise exception 'FAIL F68 a bounce and a report of one email'; end if;
  if (select string_agg(attname, ' ' order by attnum) from pg_attribute where attrelid = 'public.jc_digest_alarms'::regclass and attnum > 0 and not attisdropped) is distinct from ('id what at holds lifted_at told_at' || case when to_regprocedure('jc_private.digest_watch()') is not null then ' why told_in' else '' end || case when to_regprocedure('public.jc_digest_health()') is not null then ' read_at' else '' end) then   -- DIG-b3, DIG-c3
    raise exception 'FAIL F69 the alarms hold more than what and when'; end if;
  if jc_private.digest_held() is distinct from false or jc_private.digest_resume() is distinct from false then raise exception 'FAIL F70 lifting without a hold'; end if;
  k := k + 4;

  -- ================= row 11: a contact that couldn't be deleted for 3 days =================
  delete from jc_digest_alarms; delete from jc_digest_mail_events; delete from jc_digest_contacts;
  insert into jc_digest_contacts (contact_id, waiting_since, tries) values ('t1', now() - interval '3 days' + interval '40 seconds', 400), ('t2', now(), 0);
  perform jc_private.records_retention(); if pg_temp.s87_state() is distinct from '' then raise exception 'FAIL F71 just under 3 days: %', pg_temp.s87_state(); end if;
  -- the daily run three days on may come a moment early
  update jc_digest_contacts set waiting_since = now() - interval '3 days' + interval '20 seconds' where contact_id = 't1';
  perform jc_private.records_retention(); if pg_temp.s87_state() is distinct from 'stuck?' or jc_private.digest_held() is distinct from false then raise exception 'FAIL F72 3 days: %', pg_temp.s87_state(); end if;
  update jc_digest_alarms set at = at - interval '1 day', told_at = now(); update jc_digest_contacts set waiting_since = waiting_since - interval '4 days';        -- the next day, and a second one
  perform jc_private.records_retention(); if pg_temp.s87_state() is distinct from 'stuck' then raise exception 'FAIL F73 a second alarm: %', pg_temp.s87_state(); end if;
  perform pg_temp.s87_done('[{"id": "t1", "result": "deleted"}, {"id": "t2", "result": "deleted"}]');
  perform jc_private.records_retention(); if pg_temp.s87_state() is distinct from 'stuck-' then raise exception 'FAIL F74 it is over: %', pg_temp.s87_state(); end if;
  -- the clean-up itself sees that a contact has to go, also when nobody ever asks for the list
  perform pg_temp.s87_reader(53, a), pg_temp.s87_q(pg_temp.s87_u(53), 'jc_digest_off()'), jc_private.records_retention();
  if pg_temp.s87_con('c53') ->> 'waiting_since' is null then raise exception 'FAIL F75 nobody counts the days'; end if;
  update jc_digest_contacts set waiting_since = now() - interval '4 days' where contact_id = 'c53';
  perform jc_private.records_retention(); if pg_temp.s87_state() is distinct from 'stuck- stuck?' then raise exception 'FAIL F76 stuck again later: %', pg_temp.s87_state(); end if;
  k := k + 6;

  -- ================= row 12: pausing never fails =================
  execute $f$create function public.s87_boom() returns trigger language plpgsql as $b$ begin raise exception 'S87 BOOM'; end $b$ $f$;
  i := 54;
  foreach e in array array['jc_digest_alarms', 'jc_digest_mail_events'] loop
    execute format('create trigger s87_boom before insert on public.%I for each row execute function public.s87_boom()', e);
    delete from jc_digest_mail_events;
    foreach f in array array['reported', 'bounced', 'unsubscribed'] loop
      u := pg_temp.s87_reader(i, a);
      v := pg_temp.s87_say('q' || i, pg_temp.s87_mail(i), f, now());
      -- a bounce alone makes no alarm, so only the list can fail there
      if v is distinct from jsonb_build_object('changed', true, 'counted', f = 'unsubscribed' or (f = 'bounced' and e = 'jc_digest_alarms'))
         or (select paused from jc_digest_prefs where user_id = u) is distinct from nullif(f, 'unsubscribed') or exists (select 1 from jc_digest_prefs where user_id = u) is distinct from (f <> 'unsubscribed') then
        raise exception 'FAIL F77 % when % fails: %', f, e, v; end if;
      i := i + 1; k := k + 1;
    end loop;
    execute format('drop trigger s87_boom on public.%I', e);
  end loop;
  -- sent again by Resend: counted now, though the reader was paused already
  delete from jc_digest_alarms;
  if pg_temp.s87_say('q54', pg_temp.s87_mail(54), 'reported', now()) is distinct from '{"changed": false, "counted": true}' or pg_temp.s87_state() is distinct from 'report?' then raise exception 'FAIL F78 not counted the second time'; end if;
  -- the log line holds the kind and the error's code, nothing that came in
  select string_agg(m[1], ' / ') into e from pg_proc p, regexp_matches(p.prosrc, 'raise warning ([^;]*);', 'g') m where p.oid = 'public.jc_digest_mail(text,text,text,timestamptz)'::regprocedure;
  if e is distinct from '''jc_digest_mail: % not counted, error %'', p_what, sqlstate' then raise exception 'FAIL F79 what is logged: %', e; end if;
  k := k + 2;

  -- ================= row 13: the daily clean-up =================
  delete from jc_digest_alarms; delete from jc_digest_mail_events; delete from jc_digest_contacts;
  insert into jc_digest_mail_events (id, what, at) values ('d31', 'reported', now() - interval '31 days'), ('d33', 'reported', now() - interval '33 days'), ('d33', 'bounced', now() - interval '33 days');
  insert into jc_digest_contacts (contact_id, waiting_since, made_at) values ('old', now() - interval '400 days', now() - interval '400 days');
  insert into jc_digest_alarms (what, holds, at, lifted_at, told_at) select x.what, x.holds, now() - interval '20 months', x.l, x.t from (values
    ('report', false, null, now() - interval '11 months'), ('report', false, null, now() - interval '13 months'), ('refused', false, null, null),
    ('reports', true, now() - interval '11 months', now() - interval '19 months'), ('bounces', true, now() - interval '13 months', now() - interval '19 months'), ('bounces', true, now() - interval '13 months', null),
    ('by_hand', true, now() - interval '13 months', now() - interval '20 months'), ('by_hand', true, null, now() - interval '20 months')) x(what, holds, l, t);
  insert into jc_state_log (community_id, field, value, at) values (a, 'signup', '"in"', now() - interval '13 months') returning id into sl;
  -- the step made to fail: the others still run
  execute 'create trigger s87_boom before delete on public.jc_digest_mail_events for each statement execute function public.s87_boom()';
  perform jc_private.records_retention();
  e := (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1);
  if e is distinct from 'digest_stops: S87 BOOM' or exists (select 1 from jc_state_log where id = sl) or (select count(*) from jc_digest_mail_events) is distinct from 3 then raise exception 'FAIL F80 the step failed: %', e; end if;
  execute 'drop trigger s87_boom on public.jc_digest_mail_events'; execute 'drop function public.s87_boom()';
  n := jc_private.records_retention();
  if (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1) is not null then raise exception 'FAIL F81 a clean run'; end if;
  if (select string_agg(id || what, ' ') from jc_digest_mail_events) is distinct from 'd31reported' then raise exception 'FAIL F82 ids: gone at 33 days, kept at 31'; end if;
  if pg_temp.s87_state() is distinct from 'report refused? reports*- bounces*-? by_hand* stuck?' then raise exception 'FAIL F83 alarms: %', pg_temp.s87_state(); end if;
  if pg_temp.s87_con('old') is null then raise exception 'FAIL F84 a contact still to be deleted is gone'; end if;
  if coalesce(n, 0) < 5 then raise exception 'FAIL F85 the run counts what it deleted: %', n; end if;
  -- the message whose id is gone, sent again; the one it could have made two with is still there
  delete from jc_digest_alarms;
  v := pg_temp.s87_say('d33', 'x', 'reported', now() - interval '33 days');
  if v is distinct from '{"changed": false, "counted": true}' or pg_temp.s87_state() is distinct from '' or (select count(*) from jc_digest_mail_events) is distinct from 1 then raise exception 'FAIL F86 an old message again: % %', v, pg_temp.s87_state(); end if;
  k := k + 7;

  -- ================= row 17: every notification kind has a digest decision =================
  e := pg_temp.s87_kinds(); if e is not null then raise exception 'FAIL F87 %', e; end if;
  begin
    insert into jc_push_kinds (kind, module, scope, sort, has_ref) values ('made_up', 'events', null, 9999, false); e := pg_temp.s87_kinds(); raise exception 'S87 BACK';
  exception when others then if sqlerrm is distinct from 'S87 BACK' then raise; end if; end;
  if e is distinct from 'not decided: made_up' then raise exception 'FAIL F88 a new kind went unnoticed: %', e; end if;
  begin
    delete from jc_push_kinds where kind = 'parcel'; e := pg_temp.s87_kinds(); raise exception 'S87 BACK';
  exception when others then if sqlerrm is distinct from 'S87 BACK' then raise; end if; end;
  if e is distinct from 'no such notification: parcel' then raise exception 'FAIL F89 a kind that went away: %', e; end if;
  begin
    execute replace(pg_get_functiondef('jc_private.digest_home(uuid,text,uuid,timestamptz,timestamptz)'::regprocedure), '''parcel'' as kind', '''parcels'' as kind'); e := pg_temp.s87_kinds(); raise exception 'S87 BACK';
  exception when others then if sqlerrm is distinct from 'S87 BACK' then raise; end if; end;
  if e is distinct from 'no such line: parcel' then raise exception 'FAIL F90 a renamed line went unnoticed: %', e; end if;
  k := k + 4;

  -- ================= row 1 again: after all of that, nothing is waiting to go out =================
  if (select count(*) from net.http_request_queue) is distinct from web0 or (select count(*) from jc_push_queue) is distinct from push0 then raise exception 'FAIL F91 something was queued'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's87_diga3_digest_stops: % checks passed', k;
end
$t$;
