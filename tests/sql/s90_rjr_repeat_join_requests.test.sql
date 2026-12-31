-- s90 — RJR: asking twice to join the same full home adds one request (contract docs/plans/RJR-contract.md rows 1–9).
-- Migration: 20261230140000_rjr_repeat_join_requests.sql. Own community (testville90), never a real one.
-- One transaction can't show two sessions at once: J17 reads the function; the two real sessions are in docs/qa/rjr-review-2026-12-30.md.
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000009001';  -- community admin, with a device
  r1 uuid := '00000000-0000-4000-8000-000000009011';  -- home 1: four people, r1 sends the links
  r2 uuid := '00000000-0000-4000-8000-000000009012';
  r3 uuid := '00000000-0000-4000-8000-000000009013';
  r4 uuid := '00000000-0000-4000-8000-000000009014';
  q1 uuid := '00000000-0000-4000-8000-000000009021';  -- home 2: four people, q1 sends the links
  q2 uuid := '00000000-0000-4000-8000-000000009022';
  q3 uuid := '00000000-0000-4000-8000-000000009023';
  q4 uuid := '00000000-0000-4000-8000-000000009024';
  p1 uuid := '00000000-0000-4000-8000-000000009031';  -- asks
  p2 uuid := '00000000-0000-4000-8000-000000009032';  -- asks too
  h1 uuid; h2 uuid; t1 text; t2 text; t3 text; v text; w jsonb; b text; i1 uuid; i int; k int := 0; yes boolean;
begin
  execute $f$create function pg_temp.s90_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  -- a query as this person, through the app's own role: its first value, or the error
  execute $f$create function pg_temp.s90_do(u uuid, q text) returns text language plpgsql as
    $b$ declare r text; begin
      perform pg_temp.s90_as(u); execute 'set local role authenticated';
      begin execute q into r; exception when others then r := sqlerrm; end;
      execute 'reset role'; perform pg_temp.s90_as(null); return r; end $b$$f$;
  execute $f$create function pg_temp.s90_link(u uuid) returns text language sql as
    $b$ select pg_temp.s90_do(u, 'select public.jc_invite_create() ->> ''token''') $b$$f$;
  execute $f$create function pg_temp.s90_accept(u uuid, t text) returns text language sql as
    $b$ select pg_temp.s90_do(u, format('select public.jc_invite_accept_v2(%L) ->> ''status''', t)) $b$$f$;
  execute $f$create function pg_temp.s90_row(t text) returns jc_home_invites language sql as
    $b$ select i from jc_home_invites i where token_hash = encode(extensions.digest(t, 'sha256'), 'hex') $b$$f$;
  -- what an admin sees on Waiting for you: one line per request, person first
  execute $f$create function pg_temp.s90_list(u uuid) returns text[] language sql as
    $b$ select coalesce(array_agg((x ->> 'requester') || '@' || (select number_raw from jc_homes where id = (x ->> 'home_id')::uuid) order by (x ->> 'requester') collate "C", (select number_raw from jc_homes where id = (x ->> 'home_id')::uuid) collate "C"), '{}')
          from jsonb_array_elements(pg_temp.s90_do(u, 'select public.jc_admin_homes_list() -> ''pending''')::jsonb) x $b$$f$;
  execute $f$create function pg_temp.s90_notices() returns bigint language sql as
    $b$ select count(*) from jc_admin_notices where community_id = 'testville90' and kind = 'over_cap' $b$$f$;

  insert into auth.users (id, email) select x, 'u' || right(x::text, 4) || '@s90.test' from unnest(array[ca, r1, r2, r3, r4, q1, q2, q3, q4, p1, p2]) x;
  -- midday there, so quiet hours never move a notification
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select 'testville90', 'testville90', 24.53, 54.43, case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end, '{"events":{"enabled":true}}'
    from (select 12 - extract(hour from now() at time zone 'UTC')::int as o) z;
  insert into jc_villages (community_id, key, name_en) values ('testville90', 'north', 'North');
  insert into jc_accounts (user_id, community_id, display_name)
  select x, 'testville90', case x when p1 then 'P1' when p2 then 'P2' else 'Person' end from unnest(array[ca, r1, r2, r3, r4, q1, q2, q3, q4, p1, p2]) x;
  insert into jc_consents (user_id, kind, version)
  select x, 'home_location', (select version from jc_legal_versions where kind = 'home_location' and published <= current_date order by published desc, version desc limit 1)
    from unnest(array[p1, p2]) x;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville90', 'north', 'villa', '1') returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville90', 'north', 'villa', '2') returning id into h2;
  insert into jc_home_members (user_id, community_id, home_id, via) select x, 'testville90', h1, 'claim' from unnest(array[r1, r2, r3, r4]) x;
  insert into jc_home_members (user_id, community_id, home_id, via) select x, 'testville90', h2, 'claim' from unnest(array[q1, q2, q3, q4]) x;
  insert into jc_module_admins (user_id, community_id, scope) values (ca, 'testville90', 'community');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  values (ca, 'testville90', 'https://fcm.googleapis.com/fcm/send/s90-01', repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en');
  insert into jc_push_prefs (user_id, kinds) values (ca, array['admin_full']) on conflict (user_id) do update set kinds = excluded.kinds;

  -- ---------- rows 1 and 8: the first request, then two more links ----------
  t1 := pg_temp.s90_link(r1); t2 := pg_temp.s90_link(r1); t3 := pg_temp.s90_link(r2);
  v := pg_temp.s90_accept(p1, t1);
  if v is distinct from 'pending_approval' or pg_temp.s90_list(ca) <> array['P1@1'] or pg_temp.s90_notices() <> 1 then
    raise exception 'FAIL J01 the first request: % % %', v, pg_temp.s90_list(ca), pg_temp.s90_notices(); end if;
  if (select jsonb_agg(jsonb_build_array(user_id, n, not_before = now() + interval '5 minutes')) from jc_push_queue where community_id = 'testville90' and kind = 'admin_full')
     is distinct from jsonb_build_array(jsonb_build_array(ca, 1, true)) then raise exception 'FAIL J02 the first request queues one notification, due in 5 minutes'; end if;
  v := pg_temp.s90_accept(p1, t2) || ' ' || pg_temp.s90_accept(p1, t3);
  if v is distinct from 'pending_approval pending_approval' then raise exception 'FAIL J03 the answer to a repeat: %', v; end if;
  if pg_temp.s90_list(ca) <> array['P1@1'] then raise exception 'FAIL J04 a repeat added to Waiting for you: %', pg_temp.s90_list(ca); end if;
  if pg_temp.s90_notices() <> 1 then raise exception 'FAIL J05 a repeat wrote a notice: %', pg_temp.s90_notices(); end if;
  if (select jsonb_agg(n) from jc_push_queue where community_id = 'testville90' and kind = 'admin_full') is distinct from '[1]' then
    raise exception 'FAIL J06 a repeat changed the notification'; end if;
  k := k + 6;

  -- ---------- row 3: the first link again ----------
  v := pg_temp.s90_accept(p1, t1);
  if v is distinct from 'pending_approval' or pg_temp.s90_list(ca) <> array['P1@1'] or pg_temp.s90_notices() <> 1 then
    raise exception 'FAIL J07 the first link again: % %', v, pg_temp.s90_list(ca); end if;
  k := k + 1;

  -- ---------- rows 2, 4 and 8: the second link is unused; another person asks with it; another home ----------
  if (select (requested_by is null, used_by is null, used_at is null, declined_at is null, expires_at = created_at + interval '72 hours') from pg_temp.s90_row(t2))
     is distinct from (true, true, true, true, true) then raise exception 'FAIL J08 the second link was used up'; end if;
  v := pg_temp.s90_accept(p2, t2);
  if v is distinct from 'pending_approval' or pg_temp.s90_list(ca) <> array['P1@1', 'P2@1'] or pg_temp.s90_notices() <> 2 then
    raise exception 'FAIL J09 another person asks with it: % %', v, pg_temp.s90_list(ca); end if;
  if (select jsonb_agg(n) from jc_push_queue where community_id = 'testville90' and kind = 'admin_full') is distinct from '[2]' then
    raise exception 'FAIL J10 another person''s request counts in the notification'; end if;
  v := pg_temp.s90_accept(p1, pg_temp.s90_link(q1));
  if v is distinct from 'pending_approval' or pg_temp.s90_list(ca) <> array['P1@1', 'P1@2', 'P2@1'] or pg_temp.s90_notices() <> 3 then
    raise exception 'FAIL J11 the same person, another full home: % %', v, pg_temp.s90_list(ca); end if;
  k := k + 4;

  -- a second link that is no longer good is still refused while they wait
  update jc_home_invites set expires_at = now() where id = (select id from pg_temp.s90_row(t3));
  v := pg_temp.s90_accept(p1, t3);
  if v is distinct from 'BAD_INVITE' then raise exception 'FAIL J12 an expired second link: %', v; end if;
  k := k + 1;

  -- ---------- row 8: the notification still goes out after a repeat ----------
  begin
    update jc_push_queue set not_before = now() - interval '1 minute' where community_id = 'testville90' and kind = 'admin_full';
    w := jc_push_claim(100);
    if not exists (select 1 from jc_push_queue where user_id = ca and kind = 'admin_full' and claimed_at = now() and sent_at is null and error is null)
      then raise exception 'FAIL J13 the notification was closed: %', w; end if;
    raise exception 's90_undo';
  exception when others then if sqlerrm <> 's90_undo' then raise; end if;
  end;
  k := k + 1;

  -- ---------- row 9: approve and decline, after a repeat; row 5: after a decline ----------
  t3 := pg_temp.s90_link(r1);                      -- opened while they wait, made before the decline (J20)
  v := pg_temp.s90_accept(p1, t3);
  select id into i1 from jc_home_invites where requested_by = p1 and home_id = h1 and used_at is null;
  foreach yes in array array[true, false] loop
    begin
      v := pg_temp.s90_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, %L)', i1, yes));
      -- SMF (s94): approved, their request for home 2 ends too; declined, it stays
      if v is distinct from 'ok' or pg_temp.s90_list(ca) <> (case when yes then array['P2@1'] else array['P1@2', 'P2@1'] end)
         or exists (select 1 from jc_home_members where user_id = p1 and home_id = h1) is distinct from yes
         or exists (select 1 from jc_admin_notices where kind = 'over_cap' and resolved_at is null and detail ->> 'invite_id' = i1::text) then
        raise exception 'FAIL J14 decided %: % %', yes, v, pg_temp.s90_list(ca); end if;
      k := k + 1;
      if not yes then
        v := pg_temp.s90_accept(p1, t1);
        if v is distinct from 'INVITE_DECLINED' then raise exception 'FAIL J15 the declined link: %', v; end if;
        begin
          v := pg_temp.s90_accept(p1, t3);
          if v is distinct from 'pending_approval' or pg_temp.s90_list(ca) <> array['P1@1', 'P1@2', 'P2@1'] or pg_temp.s90_notices() <> 4
             or (select requested_by from pg_temp.s90_row(t3)) is distinct from p1 then
            raise exception 'FAIL J20 an earlier link after a decline asks once more: % % %', v, pg_temp.s90_list(ca), pg_temp.s90_notices(); end if;
          raise exception 's90_undo2';
        exception when others then if sqlerrm <> 's90_undo2' then raise; end if;
        end;
        k := k + 1;
        v := pg_temp.s90_accept(p1, pg_temp.s90_link(r1)) || ' ' || pg_temp.s90_accept(p1, pg_temp.s90_link(r1));
        if v is distinct from 'pending_approval pending_approval' or pg_temp.s90_list(ca) <> array['P1@1', 'P1@2', 'P2@1'] or pg_temp.s90_notices() <> 4 then
          raise exception 'FAIL J16 a new link after a decline asks once more: % % %', v, pg_temp.s90_list(ca), pg_temp.s90_notices(); end if;
        k := k + 2;
      end if;
      if yes then   -- approved, moved out, asks again
        delete from jc_home_members where user_id = p1;
        v := pg_temp.s90_accept(p1, pg_temp.s90_link(r1));
        if v is distinct from 'pending_approval' or pg_temp.s90_list(ca) <> array['P1@1', 'P2@1'] then
          raise exception 'FAIL J19 approved, left, asks again: % %', v, pg_temp.s90_list(ca); end if;
        k := k + 1;
      end if;
      raise exception 's90_undo';
    exception when others then if sqlerrm <> 's90_undo' then raise; end if;
    end;
  end loop;

  -- ---------- row 7: both checks come after the home's lock ----------
  select prosrc into b from pg_proc where oid = to_regprocedure('jc_private.jc_invite_accept_core(text)');
  -- the whole statement, on a line of its own: commented out or made harmless, it no longer matches
  i := position(E'\n  perform 1 from jc_homes where id = inv.home_id for update;\n' in b);
  if coalesce(i, 0) = 0 or position('w.requested_by = v_user' in b) < i
     or position(E'\n  if exists (select 1 from jc_home_members where user_id = v_user) then raise exception ''ALREADY_HAS_HOME''; end if;\n' in b) < i then
    raise exception 'FAIL J17 a check is gone, changed, or runs before the home is locked'; end if;
  k := k + 1;

  -- ---------- row 6: a place comes free while they wait ----------
  delete from jc_home_members where user_id = r4;
  t2 := pg_temp.s90_link(r1);
  v := pg_temp.s90_accept(p1, t2);
  if v is distinct from 'joined' or not exists (select 1 from jc_home_members where user_id = p1 and home_id = h1)
     or (select used_by from pg_temp.s90_row(t2)) is distinct from p1 then raise exception 'FAIL J18 a free place: %', v; end if;
  k := k + 1;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id = 'testville90';
  delete from jc_admin_notices where community_id = 'testville90';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's90_rjr_repeat_join_requests: % checks passed', k;
end
$t$;
