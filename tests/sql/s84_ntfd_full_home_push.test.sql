-- s84 — NTF-d: community admins are told when someone asks to join a full home (contract docs/plans/NTF-d-contract.md rows 1–4, 7, 8).
-- Migration: 20261229120000_ntfd_full_home_push.sql. Own communities (testville86*), never a real community.
-- Row 8 for people who chose BEFORE the migration: probes/ntfd_prefs_before.sql + _after.sql.
-- now() never moves inside the transaction: testville86 sits at 09:xx local, testville86q at 23:xx (quiet hours).
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000008601';  -- community admin
  a2 uuid := '00000000-0000-4000-8000-000000008602';  -- community admin
  ao uuid := '00000000-0000-4000-8000-000000008603';  -- community admin, this kind off
  nd uuid := '00000000-0000-4000-8000-000000008604';  -- community admin, no device
  ev uuid := '00000000-0000-4000-8000-000000008605';  -- Events organizer
  pe uuid := '00000000-0000-4000-8000-000000008606';  -- Pets organizer
  co uuid := '00000000-0000-4000-8000-000000008607';  -- Cats coordinator
  r1 uuid := '00000000-0000-4000-8000-000000008608';  -- lives in the home, sends the invites
  r2 uuid := '00000000-0000-4000-8000-000000008609';  -- lives there
  j3 uuid := '00000000-0000-4000-8000-00000000860a';  -- becomes the third
  j4 uuid := '00000000-0000-4000-8000-00000000860b';  -- the fourth
  j5 uuid := '00000000-0000-4000-8000-00000000860c';  -- the fifth: asks
  j6 uuid := '00000000-0000-4000-8000-00000000860d';  -- the sixth: asks, and is a community admin
  xb uuid := '00000000-0000-4000-8000-00000000860e';  -- another community's admin
  qa uuid := '00000000-0000-4000-8000-00000000860f';  -- testville86q: community admin
  everyone uuid[];
  h int; off int; tz9 text; tzq text; seven timestamptz; h1 uuid; hq uuid; i1 uuid; msg text; s text; k int := 0;
begin
  execute $f$create function pg_temp.s84_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s84_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s84_do(u uuid, q text) returns text language plpgsql as
    $b$ declare e text; begin
      perform pg_temp.s84_as(u); execute 'set local role authenticated'; e := pg_temp.s84_err(q);
      execute 'reset role'; perform pg_temp.s84_as(null); return e; end $b$$f$;
  -- p_who accepts a fresh invite from p_from, through the app's own functions
  execute $f$create function pg_temp.s84_ask(p_from uuid, p_who uuid) returns text language plpgsql as
    $b$ declare t text; begin
      perform pg_temp.s84_as(p_from); execute 'set local role authenticated'; t := jc_invite_create() ->> 'token'; execute 'reset role';
      return pg_temp.s84_do(p_who, format('select jc_invite_accept(%L)', t)); end $b$$f$;
  execute $f$create function pg_temp.s84_who() returns uuid[] language sql as
    $b$ select coalesce(array_agg(user_id order by user_id), '{}') from jc_push_queue where kind = 'admin_full' and sent_at is null $b$$f$;
  -- make the unsent rows due, claim, say why this person's newest one was closed (null = handed to the sender)
  execute $f$create function pg_temp.s84_claim(p_user uuid) returns text language plpgsql as
    $b$ declare e text; begin
      update jc_push_queue set not_before = now() - interval '1 minute', claimed_at = null where kind = 'admin_full' and sent_at is null;
      perform set_config('s84.claim', jc_push_claim(100)::text, true);
      select coalesce(q.error, case when q.claimed_at = now() and q.sent_at is null then null else 'not_claimed' end) into e
        from jc_push_queue q where q.user_id = p_user and q.kind = 'admin_full' order by q.id desc limit 1;
      if not found then return 'no_row'; end if;
      return e; end $b$$f$;
  -- forget every request and notice, the four stay
  execute $f$create function pg_temp.s84_clear() returns void language sql as
    $b$ delete from jc_push_queue where community_id like 'testville86%';
        delete from jc_admin_notices where community_id like 'testville86%';
        delete from jc_home_invites where community_id like 'testville86%' and used_at is null; $b$$f$;
  execute 'grant execute on function pg_temp.s84_as(uuid), pg_temp.s84_err(text) to authenticated';

  h := extract(hour from now() at time zone 'UTC')::int;
  off := 9 - h; if off < -12 then off := off + 24; end if;
  tz9 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  off := 23 - h; if off > 14 then off := off - 24; end if;
  tzq := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  seven := (((now() at time zone tzq)::date + 1) + time '07:00') at time zone tzq;

  everyone := array[ca, a2, ao, nd, ev, pe, co, r1, r2, j3, j4, j5, j6, xb, qa];
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s84.test' from unnest(everyone) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select c0, c0, 24.53, 54.43, z, '{"events":{"enabled":true},"pets":{"enabled":true},"cats":{"enabled":true}}'
    from (values ('testville86', tz9), ('testville86b', tz9), ('testville86q', tzq)) x(c0, z);
  insert into jc_villages (community_id, key, name_en) select id, 'north', 'North' from jc_communities where id like 'testville86%';
  insert into jc_accounts (user_id, community_id, display_name)
  select x, case x when xb then 'testville86b' when qa then 'testville86q' else 'testville86' end, 'Person' from unnest(everyone) x;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville86', 'north', 'villa', 'S84-1') returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville86q', 'north', 'villa', 'S84-1') returning id into hq;
  insert into jc_home_members (user_id, community_id, home_id, via) values (r1, 'testville86', h1, 'claim'), (r2, 'testville86', h1, 'claim');
  insert into jc_module_admins (user_id, community_id, scope) values (ca, 'testville86', 'community'), (a2, 'testville86', 'community'),
    (ao, 'testville86', 'community'), (nd, 'testville86', 'community'), (j6, 'testville86', 'community'), (ev, 'testville86', 'events'),
    (pe, 'testville86', 'pets'), (co, 'testville86', 'cats'), (xb, 'testville86b', 'community'), (qa, 'testville86q', 'community');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select user_id, community_id, 'https://fcm.googleapis.com/fcm/send/s84-' || right(user_id::text, 2), repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en'
    from jc_accounts where user_id = any (everyone) and user_id <> nd;
  -- everyone has the kind on in the table, whatever their role: only the role check keeps the others quiet
  insert into jc_push_prefs (user_id, kinds) select x, case when x = ao then array['event_open'] else array['event_open', 'event_todo', 'admin_full'] end from unnest(everyone) x;

  if (select (module, scope, has_ref) from jc_push_kinds where kind = 'admin_full') is distinct from ('admins'::text, 'community'::text, false)
     or (select max(sort) from jc_push_kinds) <> (select sort from jc_push_kinds where kind = 'admin_full') then raise exception 'FAIL F01 the kind, last in order'; end if;
  k := k + 1;

  -- ---------- row 1: who, when ----------
  msg := coalesce(pg_temp.s84_ask(r1, j3), pg_temp.s84_ask(r1, j4));
  if msg is not null or (select count(*) from jc_home_members where home_id = h1) <> 4 or pg_temp.s84_who() <> '{}' then
    raise exception 'FAIL F02 the third and fourth just join: % %', msg, pg_temp.s84_who(); end if;
  msg := pg_temp.s84_ask(r1, j5);
  if msg is not null or exists (select 1 from jc_home_members where user_id = j5) or pg_temp.s84_who() is distinct from array[ca, a2, j6] then
    raise exception 'FAIL F03 the fifth asks → community admins with it on and a device: % %', msg, pg_temp.s84_who(); end if;
  if exists (select 1 from jc_push_queue where kind = 'admin_full' and (ref <> '' or n <> 1 or not_before <> now() + interval '5 minutes' or expires_at <> now() + interval '24 hours 5 minutes')) then
    raise exception 'FAIL F04 in 5 minutes, no home named'; end if;
  if exists (select 1 from jc_push_queue where community_id = 'testville86' and kind = 'event_todo') then raise exception 'FAIL F05 not an Events to-do'; end if;
  perform pg_temp.s84_clear();
  msg := pg_temp.s84_ask(r1, j6);
  if msg is not null or pg_temp.s84_who() is distinct from array[ca, a2] then raise exception 'FAIL F06 not the person asking, though an admin: % %', msg, pg_temp.s84_who(); end if;
  k := k + 5;

  -- ---------- row 2: repeats, nights ----------
  msg := pg_temp.s84_ask(r1, j5);
  if msg is not null or (select n from jc_push_queue where user_id = ca and kind = 'admin_full') <> 2 or (select count(*) from jc_push_queue where user_id = ca and kind = 'admin_full') <> 1 then
    raise exception 'FAIL F07 two within 5 minutes are one: %', msg; end if;
  perform pg_temp.s84_clear();
  insert into jc_push_queue (user_id, community_id, kind, created_at, not_before, expires_at, claimed_at, sent_at)
  values (ca, 'testville86', 'admin_full', now() - interval '65 minutes', now() - interval '61 minutes', now() + interval '1 day', now() - interval '1 hour', now() - interval '1 hour');
  msg := pg_temp.s84_ask(r1, j5);
  if msg is not null or (select not_before from jc_push_queue where user_id = ca and kind = 'admin_full' and sent_at is null) is distinct from now() + interval '5 hours'
     or (select not_before from jc_push_queue where user_id = a2 and kind = 'admin_full' and sent_at is null) is distinct from now() + interval '5 minutes' then
    raise exception 'FAIL F08 one every 6 hours, for each admin: % %', msg, (select jsonb_agg(to_jsonb(q)) from jc_push_queue q where kind = 'admin_full'); end if;
  if pg_temp.s84_claim(ca) is not null then raise exception 'FAIL F09 the later one is lost'; end if;
  perform jc_notice('testville86q', 'over_cap', hq, '{"invite_id": "00000000-0000-4000-8000-000000008699"}');
  if (select not_before from jc_push_queue where user_id = qa and kind = 'admin_full') is distinct from seven then raise exception 'FAIL F10 at night it waits for 07:00'; end if;
  k := k + 4;

  -- ---------- row 3: nothing left to decide ----------
  foreach s in array array['waiting', 'resolved', 'approved', 'declined', 'account', 'role'] loop
    perform pg_temp.s84_clear();
    msg := pg_temp.s84_ask(r1, j5);
    select id into i1 from jc_home_invites where requested_by = j5 and used_at is null;
    if msg is not null or i1 is null or not (ca = any (pg_temp.s84_who())) then raise exception 'FAIL F11 fixture %: %', s, msg; end if;
    begin
      msg := case s
        when 'resolved' then pg_temp.s84_do(a2, format('select jc_admin_notice_resolve(%s)', (select max(id) from jc_admin_notices where community_id = 'testville86' and kind = 'over_cap')))
        when 'approved' then pg_temp.s84_do(a2, format('select jc_admin_invite_decide(%L, true)', i1))
        when 'declined' then pg_temp.s84_do(a2, format('select jc_admin_invite_decide(%L, false)', i1)) end;
      if msg is not null then raise exception 'FAIL F12 %: %', s, msg; end if;
      if s = 'account' then delete from auth.users where id = j5; end if;
      if s = 'role' then delete from jc_module_admins where user_id = ca; end if;
      msg := pg_temp.s84_claim(ca);
      if msg is distinct from (case s when 'role' then 'not_admin' when 'waiting' then null when 'resolved' then null else 'over' end) then
        raise exception 'FAIL F13 % → %', s, msg; end if;
      if s = 'waiting' and (select i - 'id' from jsonb_array_elements(current_setting('s84.claim')::jsonb) p, jsonb_array_elements(p -> 'items') i
            where (i ->> 'id')::bigint = (select max(id) from jc_push_queue where user_id = ca and kind = 'admin_full'))
          is distinct from '{"kind":"admin_full","ref":"","n":1,"title_en":null,"title_ar":null}'::jsonb then raise exception 'FAIL F14 what the sender gets names nobody'; end if;
      raise exception 's84_undo';
    exception when others then if sqlerrm <> 's84_undo' then raise; end if;
    end;
    k := k + 1;
  end loop;
  k := k + 1;
  -- j5's request was already told about 7 hours ago and still waits; j6's, the new one, is declined before it goes
  perform pg_temp.s84_clear();
  msg := pg_temp.s84_ask(r1, j5);
  update jc_admin_notices set created_at = now() - interval '7 hours' where community_id = 'testville86' and kind = 'over_cap';
  delete from jc_push_queue where community_id = 'testville86';
  msg := coalesce(msg, pg_temp.s84_ask(r1, j6));
  msg := coalesce(msg, pg_temp.s84_do(a2, format('select jc_admin_invite_decide(%L, false)', (select id from jc_home_invites where requested_by = j6 and used_at is null))));
  if msg is not null or not (ca = any (pg_temp.s84_who())) then raise exception 'FAIL F19 fixture: %', msg; end if;
  msg := pg_temp.s84_claim(ca);
  if msg is distinct from 'over' then raise exception 'FAIL F19 an old request is not announced again: %', msg; end if;
  -- an admin whose own request is the only one waiting
  perform pg_temp.s84_clear();
  msg := pg_temp.s84_ask(r1, j6);
  insert into jc_push_queue (user_id, community_id, kind, not_before, expires_at) values (j6, 'testville86', 'admin_full', now(), now() + interval '1 day');
  if msg is not null then raise exception 'FAIL F20 fixture: %', msg; end if;
  msg := pg_temp.s84_claim(j6);
  if msg is distinct from 'over' then raise exception 'FAIL F20 never about your own request: %', msg; end if;
  k := k + 2;

  -- ---------- row 8: an admin made later; saving the choice ----------
  update jc_push_prefs set kinds = array['event_open'] where user_id = r2;
  insert into jc_module_admins (user_id, community_id, scope) values (r2, 'testville86', 'community');
  if not ('admin_full' = any ((select kinds from jc_push_prefs where user_id = r2)::text[])) then raise exception 'FAIL F15 made an admin: switched on'; end if;
  delete from jc_module_admins where user_id = r2;
  if pg_temp.s84_do(ev, 'select jc_push_prefs_set_v2(array[''admin_full''], array[''admin_full''])') is distinct from 'NOT_ADMIN'
     or pg_temp.s84_do(ao, 'select jc_push_prefs_set_v2(array[''admin_full''], array[''admin_full''])') is not null then raise exception 'FAIL F16 only a community admin can switch it on'; end if;
  k := k + 2;

  -- ---------- row 4: a queue failure never stops someone asking ----------
  perform pg_temp.s84_clear();
  begin
    execute $f$create or replace function jc_private.push_enqueue(p_user uuid, p_comm text, p_kind text, p_ref text, p_not_before timestamptz, p_expires timestamptz)
      returns void language plpgsql as $b$ begin raise exception 'boom' using errcode = 'P0099'; end $b$$f$;
    msg := pg_temp.s84_ask(r1, j5);
    if msg is not null or not exists (select 1 from jc_home_invites where requested_by = j5 and used_at is null)
       or not exists (select 1 from jc_admin_notices where community_id = 'testville86' and kind = 'over_cap') then raise exception 'FAIL F17 the failure stopped the request: %', msg; end if;
    if (select detail - 'error' from jc_admin_notices where community_id = 'testville86' and kind = 'push_failed') is distinct from '{"kind":"admin_full"}'::jsonb then raise exception 'FAIL F18 not shown in App Health'; end if;
    raise exception 's84_undo';
  exception when others then if sqlerrm <> 's84_undo' then raise; end if;
  end;
  k := k + 2;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  perform pg_temp.s84_clear();
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's84_ntfd_full_home_push: % checks passed', k;
end
$t$;
