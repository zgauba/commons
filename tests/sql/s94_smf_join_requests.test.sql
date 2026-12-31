-- s94 — SMF: a request to join a full home ends when it should (contract docs/plans/SMF-contract.md rows 1 to 6).
-- Migration: 20261231120000_smf_join_requests.sql. Own community (testville94), never a real one.
-- One transaction can't show two sessions at once: N16 reads the functions; the two real sessions are in the review (docs/qa/smf-db-review-*.md).
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000009401';  -- community admin, with a device
  r uuid[] := array(select ('00000000-0000-4000-8000-00000000941' || g)::uuid from generate_series(1, 4) g);   -- home 1, full; r[1] sends the links
  q uuid[] := array(select ('00000000-0000-4000-8000-00000000942' || g)::uuid from generate_series(1, 4) g);   -- home 2, full; q[1] sends the links
  s1 uuid := '00000000-0000-4000-8000-000000009431';  -- home 3, alone
  f uuid[] := array(select ('00000000-0000-4000-8000-00000000944' || g)::uuid from generate_series(1, 4) g);   -- the next family of home 1
  p1 uuid := '00000000-0000-4000-8000-000000009451';  -- asks
  p2 uuid := '00000000-0000-4000-8000-000000009452';  -- asks too
  p3 uuid := '00000000-0000-4000-8000-000000009453';  -- tries links afterwards
  cb uuid := '00000000-0000-4000-8000-000000009461';  -- admin of another community
  h1 uuid; h2 uuid; h3 uuid; t1 text; t2 text; t3 text; u1 text; v text; b text; way text; i1 uuid; n1 bigint; i int; k int := 0; x uuid; everyone uuid[];
begin
  everyone := array[ca, s1, p1, p2, p3] || r || q || f;
  execute $f$create function pg_temp.s94_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  -- a query as this person, through the app's own role: its first value, or the error
  execute $f$create function pg_temp.s94_do(u uuid, q text) returns text language plpgsql as
    $b$ declare r text; begin
      perform pg_temp.s94_as(u); execute 'set local role authenticated';
      begin execute q into r; exception when others then r := sqlerrm; end;
      execute 'reset role'; perform pg_temp.s94_as(null); return r; end $b$$f$;
  execute $f$create function pg_temp.s94_link(u uuid) returns text language sql as
    $b$ select pg_temp.s94_do(u, 'select public.jc_invite_create() ->> ''token''') $b$$f$;
  execute $f$create function pg_temp.s94_accept(u uuid, t text) returns text language sql as
    $b$ select pg_temp.s94_do(u, format('select public.jc_invite_accept_v2(%L) ->> ''status''', t)) $b$$f$;
  execute $f$create function pg_temp.s94_id(t text) returns uuid language sql as
    $b$ select id from jc_home_invites where token_hash = encode(extensions.digest(t, 'sha256'), 'hex') $b$$f$;
  -- what an admin sees on Waiting for you: person@home number
  execute $f$create function pg_temp.s94_list(u uuid) returns text[] language sql as
    $b$ select coalesce(array_agg(l order by l collate "C"), '{}') from (
          select (x ->> 'requester') || '@' || (select number_raw from jc_homes where id = (x ->> 'home_id')::uuid) as l
            from jsonb_array_elements(pg_temp.s94_do(u, 'select public.jc_admin_homes_list() -> ''pending''')::jsonb) x) z $b$$f$;
  -- a link's open and closed notices, as "open/all"
  execute $f$create function pg_temp.s94_notices(t text) returns text language sql as
    $b$ select count(*) filter (where resolved_at is null) || '/' || count(*) from jc_admin_notices
         where community_id = 'testville94' and kind = 'over_cap' and detail ->> 'invite_id' = pg_temp.s94_id(t)::text $b$$f$;

  insert into auth.users (id, email) select e, 'u' || right(e::text, 4) || '@s94.test' from unnest(everyone) e;
  -- midday there, so quiet hours never move a notification
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select 'testville94', 'testville94', 24.53, 54.43, case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end, '{"events":{"enabled":true}}'
    from (select 12 - extract(hour from now() at time zone 'UTC')::int as o) z;
  insert into jc_villages (community_id, key, name_en) values ('testville94', 'north', 'North');
  insert into jc_accounts (user_id, community_id, display_name)
  select e, 'testville94', case e when p1 then 'P1' when p2 then 'P2' when p3 then 'P3' else 'Person' end from unnest(everyone) e;
  insert into jc_consents (user_id, kind, version)
  select e, 'home_location', (select version from jc_legal_versions where kind = 'home_location' and published <= current_date order by published desc, version desc limit 1)
    from unnest(array[p1, p2, p3] || f) e;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville94', 'north', 'villa', '1') returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville94', 'north', 'villa', '2') returning id into h2;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville94', 'north', 'villa', '3') returning id into h3;
  insert into jc_home_members (user_id, community_id, home_id, via) select e, 'testville94', h1, 'claim' from unnest(r) e;
  insert into jc_home_members (user_id, community_id, home_id, via) select e, 'testville94', h2, 'claim' from unnest(q) e;
  insert into jc_home_members (user_id, community_id, home_id, via) values (s1, 'testville94', h3, 'claim');
  insert into jc_module_admins (user_id, community_id, scope) values (ca, 'testville94', 'community');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  values (ca, 'testville94', 'https://fcm.googleapis.com/fcm/send/s94-01', repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en');
  insert into jc_push_prefs (user_id, kinds) values (ca, array['admin_full']) on conflict (user_id) do update set kinds = excluded.kinds;

  -- P1 waits for homes 1 and 2
  t1 := pg_temp.s94_link(r[1]); t2 := pg_temp.s94_link(q[1]); u1 := pg_temp.s94_link(r[2]);
  v := pg_temp.s94_accept(p1, t1) || ' ' || pg_temp.s94_accept(p1, t2);
  if v is distinct from 'pending_approval pending_approval' or pg_temp.s94_list(ca) <> array['P1@1', 'P1@2']
     or pg_temp.s94_notices(t1) || ' ' || pg_temp.s94_notices(t2) <> '1/1 1/1' then raise exception 'FAIL N01 two requests: % %', v, pg_temp.s94_list(ca); end if;
  k := k + 1;

  update jc_home_invites set created_at = now() - interval '1 hour' where community_id = 'testville94';   -- N26

  -- ---------- row 1: a home in any way ends the person's other requests ----------
  foreach way in array array['claims a home', 'joins by another link', 'is approved for one of the two'] loop
    begin
      if way = 'claims a home' then
        v := pg_temp.s94_do(p1, $q$select public.jc_home_claim_v2('north', 'villa', null, '9') -> 'home' ->> 'number'$q$);
      elsif way = 'joins by another link' then
        v := pg_temp.s94_accept(p1, pg_temp.s94_link(s1));
      else
        v := pg_temp.s94_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, true)', pg_temp.s94_id(t1)));
      end if;
      if not exists (select 1 from jc_home_members where user_id = p1) then raise exception 'FAIL N02 %: no home: %', way, v; end if;
      if pg_temp.s94_list(ca) <> '{}' then raise exception 'FAIL N03 %: still on Waiting for you: %', way, pg_temp.s94_list(ca); end if;
      if pg_temp.s94_notices(t1) || ' ' || pg_temp.s94_notices(t2) <> '0/1 0/1' then
        raise exception 'FAIL N04 %: notices open/all: % %', way, pg_temp.s94_notices(t1), pg_temp.s94_notices(t2); end if;
      v := pg_temp.s94_accept(p3, t1) || ' ' || pg_temp.s94_accept(p3, t2);
      if v is distinct from 'BAD_INVITE BAD_INVITE' then raise exception 'FAIL N05 %: another person tries the links: %', way, v; end if;
      -- the approved request keeps its person and who decided it; the other one is over since before any transaction still running
      if way = 'is approved for one of the two' and not exists (
           select 1 from jc_home_invites i join jc_admin_notices n on n.kind = 'over_cap' and n.detail ->> 'invite_id' = i.id::text
            where i.id = pg_temp.s94_id(t1) and i.requested_by = p1 and i.used_by = p1 and i.approved_by = ca and n.resolved_by = ca) then
        raise exception 'FAIL N25 the approved request lost its person or who decided it'; end if;
      if (select expires_at from jc_home_invites where id = pg_temp.s94_id(t2)) is distinct from now() - interval '1 hour' then
        raise exception 'FAIL N26 %: a transaction that began earlier can still use the link', way; end if;
      k := k + 1 + (way = 'is approved for one of the two')::int;
      -- the notification still queued is closed at sending time
      update jc_push_queue set not_before = now() - interval '1 minute' where community_id = 'testville94' and kind = 'admin_full' and sent_at is null;
      perform jc_push_claim(100);
      if (select jsonb_agg(error) from jc_push_queue where community_id = 'testville94' and kind = 'admin_full') is distinct from '["over"]' then
        raise exception 'FAIL N06 %: the notification is still sent', way; end if;
      k := k + 5;
      raise exception 's94_undo';
    exception when others then if sqlerrm <> 's94_undo' then raise; end if;
    end;
    -- the same, while P2 waits for home 1 too: theirs stays, its notice and the notification too
    begin
      v := pg_temp.s94_accept(p2, u1);
      if way = 'claims a home' then perform pg_temp.s94_do(p1, $q$select public.jc_home_claim_v2('north', 'villa', null, '9')::text$q$);
      elsif way = 'joins by another link' then perform pg_temp.s94_accept(p1, pg_temp.s94_link(s1));
      else perform pg_temp.s94_do(ca, format('select public.jc_admin_invite_decide(%L, true)::text', pg_temp.s94_id(t2))); end if;
      if pg_temp.s94_list(ca) <> array['P2@1'] or pg_temp.s94_notices(u1) <> '1/1' then
        raise exception 'FAIL N07 %: another person''s request: % %', way, pg_temp.s94_list(ca), pg_temp.s94_notices(u1); end if;
      update jc_push_queue set not_before = now() - interval '1 minute' where community_id = 'testville94' and kind = 'admin_full' and sent_at is null;
      perform jc_push_claim(100);
      if not exists (select 1 from jc_push_queue where community_id = 'testville94' and kind = 'admin_full' and claimed_at = now() and error is null) then
        raise exception 'FAIL N08 %: P2''s notification was closed', way; end if;
      k := k + 2;
      raise exception 's94_undo';
    exception when others then if sqlerrm <> 's94_undo' then raise; end if;
    end;
  end loop;

  -- their own link, once there is room: the request is over too, with its notice
  begin
    perform pg_temp.s94_do(r[4], 'select public.jc_home_leave()::text');
    v := pg_temp.s94_accept(p1, t1);
    if v is distinct from 'joined' or pg_temp.s94_list(ca) <> '{}' or pg_temp.s94_notices(t1) || ' ' || pg_temp.s94_notices(t2) <> '0/1 0/1'
       or (select requested_by from jc_home_invites where id = pg_temp.s94_id(t1)) is distinct from p1 then
      raise exception 'FAIL N27 there is room again, they use their link: % % % %', v, pg_temp.s94_list(ca), pg_temp.s94_notices(t1), pg_temp.s94_notices(t2); end if;
    k := k + 1;
    raise exception 's94_undo';
  exception when others then if sqlerrm <> 's94_undo' then raise; end if;
  end;

  -- a request that outlived that moment (locked, or made in the same instant) ends when they leave the home; other people's stay
  begin
    perform pg_temp.s94_accept(p2, u1);
    perform pg_temp.s94_do(p1, $q$select public.jc_home_claim_v2('north', 'villa', null, '9')::text$q$);
    update jc_home_invites set requested_by = p1 where id = pg_temp.s94_id(t2);
    if pg_temp.s94_list(ca) <> array['P1@2', 'P2@1'] then raise exception 'FAIL N28 set-up: %', pg_temp.s94_list(ca); end if;
    perform pg_temp.s94_do(p1, 'select public.jc_home_leave()::text');
    v := pg_temp.s94_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, true)', pg_temp.s94_id(t2)));
    if pg_temp.s94_list(ca) <> array['P2@1'] or v is distinct from 'NOT_FOUND' or exists (select 1 from jc_home_members where user_id = p1) then
      raise exception 'FAIL N29 left the home, an older request can still be approved: % %', v, pg_temp.s94_list(ca); end if;
    k := k + 2;
    raise exception 's94_undo';
  exception when others then if sqlerrm <> 's94_undo' then raise; end if;
  end;

  -- only an admin of the request's own community decides it
  begin
    insert into auth.users (id, email) values (cb, 'u9461@s94.test');
    insert into jc_communities (id, name_en, map_lat, map_lng) values ('testville94b', 'testville94b', 24.53, 54.43);
    insert into jc_accounts (user_id, community_id, display_name) values (cb, 'testville94b', 'Other admin');
    insert into jc_module_admins (user_id, community_id, scope) values (cb, 'testville94b', 'community');
    if pg_temp.s94_list(cb) <> '{}' then raise exception 'FAIL N33 set-up: the other admin sees %', pg_temp.s94_list(cb); end if;
    v := pg_temp.s94_do(cb, format('select ''ok'' from public.jc_admin_invite_decide(%L, true)', pg_temp.s94_id(t1)))
         || ' ' || pg_temp.s94_do(cb, format('select ''ok'' from public.jc_admin_invite_decide(%L, false)', pg_temp.s94_id(t2)));
    if v is distinct from 'NOT_FOUND NOT_FOUND' or pg_temp.s94_list(ca) <> array['P1@1', 'P1@2'] or exists (select 1 from jc_home_members where user_id = p1) then
      raise exception 'FAIL N33 an admin of another community decided a request: % %', v, pg_temp.s94_list(ca); end if;
    k := k + 1;
    raise exception 's94_undo';
  exception when others then if sqlerrm <> 's94_undo' then raise; end if;
  end;

  -- a declined request keeps its person when they get a home
  begin
    perform pg_temp.s94_accept(p2, u1);
    perform pg_temp.s94_do(ca, format('select public.jc_admin_invite_decide(%L, false)::text', pg_temp.s94_id(u1)));
    perform pg_temp.s94_do(p2, $q$select public.jc_home_claim_v2('north', 'villa', null, '9')::text$q$);
    if not exists (select 1 from jc_home_members where user_id = p2)
       or not exists (select 1 from jc_home_invites where id = pg_temp.s94_id(u1) and requested_by = p2 and declined_at is not null) then
      raise exception 'FAIL N34 the declined request lost its person when they got a home'; end if;
    k := k + 1;
    raise exception 's94_undo';
  exception when others then if sqlerrm <> 's94_undo' then raise; end if;
  end;

  -- ---------- row 2: the account goes while they wait ----------
  foreach way in array array['deletes it', 'an admin deletes it', 'the nightly clean-up'] loop
    begin
      if way = 'deletes it' then v := pg_temp.s94_do(p1, $q$select public.jc_account_delete('DELETE')::text$q$);
      elsif way = 'an admin deletes it' then v := pg_temp.s94_do(ca, format('select ''ok'' from public.jc_admin_member_remove(%L, true)', p1));
      else
        delete from jc_accounts where user_id = p1;
        update auth.users set created_at = now() - interval '90 days', last_sign_in_at = null where id = p1;
        perform jc_purge_orphan_users(30);
      end if;
      if exists (select 1 from auth.users where id = p1) then raise exception 'FAIL N09 %: the account is still there: %', way, v; end if;
      v := pg_temp.s94_accept(p3, t1) || ' ' || pg_temp.s94_accept(p3, t2);
      if v is distinct from 'BAD_INVITE BAD_INVITE' then raise exception 'FAIL N10 %: another person tries the links: %', way, v; end if;
      if pg_temp.s94_notices(t1) || ' ' || pg_temp.s94_notices(t2) <> '0/1 0/1' then
        raise exception 'FAIL N11 %: notices open/all: % %', way, pg_temp.s94_notices(t1), pg_temp.s94_notices(t2); end if;
      if pg_temp.s94_accept(p3, u1) is distinct from 'pending_approval' then raise exception 'FAIL N12 %: a link nobody asked with', way; end if;
      k := k + 4;
      raise exception 's94_undo';
    exception when others then if sqlerrm <> 's94_undo' then raise; end if;
    end;
  end loop;

  -- ---------- row 3: the notice marked resolved, the request undecided ----------
  begin
    -- the notification went out a minute ago
    update jc_push_queue set sent_at = now() - interval '1 minute' where community_id = 'testville94' and kind = 'admin_full';
    select id into n1 from jc_admin_notices where kind = 'over_cap' and detail ->> 'invite_id' = pg_temp.s94_id(t1)::text;
    v := pg_temp.s94_do(ca, format('select ''ok'' from public.jc_admin_notice_resolve(%s)', n1));
    if v is distinct from 'ok' or pg_temp.s94_notices(t1) <> '0/1' or pg_temp.s94_list(ca) <> array['P1@1', 'P1@2'] then
      raise exception 'FAIL N13 the notice marked resolved: % %', v, pg_temp.s94_list(ca); end if;
    foreach b in array array[u1, t1, u1] loop         -- another link, their own, another again
      v := pg_temp.s94_accept(p1, b);
      if v is distinct from 'pending_approval' or pg_temp.s94_list(ca) <> array['P1@1', 'P1@2'] or pg_temp.s94_notices(t1) <> '1/2' or pg_temp.s94_notices(u1) <> '0/0' then
        raise exception 'FAIL N14 asked again: % %, notices % %', v, pg_temp.s94_list(ca), pg_temp.s94_notices(t1), pg_temp.s94_notices(u1); end if;
    end loop;
    if (select jsonb_agg(not_before >= now() + interval '5 hours 50 minutes') from jc_push_queue where community_id = 'testville94' and kind = 'admin_full' and sent_at is null)
       is distinct from '[true]' then raise exception 'FAIL N15 the next notification waits for the 6 hours'; end if;
    k := k + 5;
    raise exception 's94_undo';
  exception when others then if sqlerrm <> 's94_undo' then raise; end if;
  end;

  -- ---------- row 4: the home changes hands ----------
  begin
    i1 := pg_temp.s94_id(t1);
    perform pg_temp.s94_accept(p2, u1);               -- P2 asks too and is declined: that answer stays theirs
    perform pg_temp.s94_do(ca, format('select public.jc_admin_invite_decide(%L, false)::text', pg_temp.s94_id(u1)));
    t3 := pg_temp.s94_link(r[3]);                     -- P3 asks and is approved: that link stays theirs, also after they leave
    perform pg_temp.s94_accept(p3, t3);
    perform pg_temp.s94_do(ca, format('select public.jc_admin_invite_decide(%L, true)::text', pg_temp.s94_id(t3)));
    if not exists (select 1 from jc_home_members where user_id = p3 and home_id = h1) then raise exception 'FAIL N32 P3 is not approved for home 1'; end if;
    perform pg_temp.s94_do(r[1], 'select public.jc_home_leave()::text');           -- only the sender leaves
    if pg_temp.s94_list(ca) <> array['P1@1', 'P1@2'] or pg_temp.s94_notices(t1) <> '1/1' then
      raise exception 'FAIL N17 the sender left, the others stay: %', pg_temp.s94_list(ca); end if;
    foreach x in array r[2:4] || p3 loop perform pg_temp.s94_do(x, 'select public.jc_home_leave()::text'); end loop;
    if exists (select 1 from jc_home_members where home_id = h1) or pg_temp.s94_list(ca) <> array['P1@2'] or pg_temp.s94_notices(t1) <> '0/1' then
      raise exception 'FAIL N18 the home is empty: %', pg_temp.s94_list(ca); end if;
    if not exists (select 1 from jc_home_invites where id = pg_temp.s94_id(u1) and requested_by = p2 and declined_at is not null)
       or pg_temp.s94_accept(p2, u1) is distinct from 'INVITE_DECLINED' then raise exception 'FAIL N30 the declined request lost its person'; end if;
    if not exists (select 1 from jc_home_invites where id = pg_temp.s94_id(t3) and requested_by = p3 and used_at is not null) then
      raise exception 'FAIL N32 the approved request lost its person when the home became empty'; end if;
    v := pg_temp.s94_do(f[1], $q$select public.jc_home_claim_v2('north', 'villa', null, '1') -> 'home' ->> 'id'$q$);
    if v is distinct from h1::text then raise exception 'FAIL N19 the next family: %', v; end if;
    foreach x in array f[2:4] loop
      if pg_temp.s94_accept(x, pg_temp.s94_link(f[1])) is distinct from 'joined' then raise exception 'FAIL N20 the next family joins'; end if;
    end loop;
    v := pg_temp.s94_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, true)', i1));
    if v is distinct from 'NOT_FOUND' then raise exception 'FAIL N21 the request made to the family that left can be approved: %', v; end if;
    t3 := pg_temp.s94_link(f[1]);
    v := pg_temp.s94_accept(p1, t3);
    if v is distinct from 'pending_approval' or pg_temp.s94_list(ca) <> array['P1@1', 'P1@2'] or pg_temp.s94_notices(t3) <> '1/1'
       or (select requested_by from jc_home_invites where id = pg_temp.s94_id(t3)) is distinct from p1 then
      raise exception 'FAIL N22 asked the next family: % % %', v, pg_temp.s94_list(ca), pg_temp.s94_notices(t3); end if;
    v := pg_temp.s94_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, true)', pg_temp.s94_id(t3)));
    if v is distinct from 'ok' or not exists (select 1 from jc_home_members where user_id = p1 and home_id = h1) or pg_temp.s94_list(ca) <> '{}' then
      raise exception 'FAIL N23 approved for the next family: % %', v, pg_temp.s94_list(ca); end if;
    k := k + 9;
    raise exception 's94_undo';
  exception when others then if sqlerrm <> 's94_undo' then raise; end if;
  end;

  -- ---------- row 5: the home is locked before the link, in both ----------
  foreach b in array array['jc_private.jc_invite_accept_core(text)', 'public.jc_admin_invite_decide(uuid,boolean)'] loop
    select prosrc into v from pg_proc where oid = to_regprocedure(b);
    -- the whole statement, on a line of its own: commented out or made harmless, it no longer matches
    i := position(E'\n  perform 1 from jc_homes where id = inv.home_id for update;\n' in v);
    if i = 0 or i > position(E'\n  select * into inv from jc_home_invites\n' in v)
       or (select count(*) from regexp_matches(v, 'for update', 'g')) <> 2 then raise exception 'FAIL N16 %: the link is locked before the home', b; end if;
    k := k + 1;
  end loop;

  -- and the trigger never waits for a link while it holds a home
  if (select count(*) from regexp_matches((select prosrc from pg_proc where oid = to_regprocedure('jc_private.home_joined_trg()')),
                                          E'\n +for update skip locked\\);\n', 'g')) <> 1 then raise exception 'FAIL N31 the trigger waits for a locked link'; end if;
  k := k + 1;

  -- ---------- row 6: nobody can call the two new functions ----------
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role']) g
              where n.nspname = 'jc_private' and p.proname in ('invite_let_go_trg', 'home_joined_trg') and has_function_privilege(g, p.oid, 'execute'))
     or (select count(*) from pg_proc where proname in ('invite_let_go_trg', 'home_joined_trg')) <> 2 then raise exception 'FAIL N24 who may call the trigger functions'; end if;
  k := k + 1;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id = 'testville94';
  delete from jc_admin_notices where community_id = 'testville94';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's94_smf_join_requests: % checks passed', k;
end
$t$;
