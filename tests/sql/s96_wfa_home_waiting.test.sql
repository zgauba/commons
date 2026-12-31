-- s96 — WFA: someone who asked to join a full home can see that they are waiting (contract docs/plans/WFA-contract.md rows 1 and 2).
-- Migration: 20261231140000_wfa_home_waiting.sql. Own communities (testville96, testville96b), never a real one.
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000009601';  -- community admin, no home
  p1 uuid := '00000000-0000-4000-8000-000000009602';  -- asks for homes 1 and 2
  p2 uuid := '00000000-0000-4000-8000-000000009603';  -- asks for home 1
  p3 uuid := '00000000-0000-4000-8000-000000009604';  -- never asks
  no uuid := '00000000-0000-4000-8000-000000009605';  -- signed in, not a member
  xx uuid := '00000000-0000-4000-8000-000000009606';  -- a member of testville96b
  a uuid[] := array(select ('00000000-0000-4000-8000-00000000961' || g)::uuid from generate_series(1, 4) g);   -- home 1, full
  b uuid[] := array(select ('00000000-0000-4000-8000-00000000962' || g)::uuid from generate_series(1, 4) g);   -- home 2, full
  one jsonb := '{"village": "north", "type": "villa", "building": null, "number": "1"}';
  two jsonb := '{"village": "north", "type": "apartment", "building": "Tower B", "number": "12A"}';
  h1 uuid; h2 uuid; t1 text; t2 text; i1 uuid; i2 uuid; u uuid; way text; v text; k int := 0;
begin
  execute $f$create function pg_temp.s96_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s96_do(u uuid, q text) returns text language plpgsql as
    $b$ declare r text; begin
      perform pg_temp.s96_as(u); execute 'set local role authenticated';
      begin execute q into r; exception when others then r := sqlerrm; end;
      execute 'reset role'; perform pg_temp.s96_as(null); return r; end $b$$f$;
  execute $f$create function pg_temp.s96_waits(u uuid) returns text language sql as
    $b$ select pg_temp.s96_do(u, 'select public.jc_home_waiting()::text') $b$$f$;

  insert into auth.users (id, email) select e, 'u' || right(e::text, 4) || '@s96.test' from unnest(array[ca, p1, p2, p3, no, xx] || a || b) e;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz) select c, c, 24.53, 54.43, 'UTC' from unnest(array['testville96', 'testville96b']) c;
  insert into jc_villages (community_id, key, name_en) select c, 'north', 'North' from unnest(array['testville96', 'testville96b']) c;
  insert into jc_accounts (user_id, community_id, display_name)
  select e, case when e = xx then 'testville96b' else 'testville96' end, 'P' || right(e::text, 2) from unnest(array[ca, p1, p2, p3, xx] || a || b) e;
  insert into jc_consents (user_id, kind, version)
  select e, 'home_location', (select version from jc_legal_versions where kind = 'home_location' and published <= current_date order by published desc, version desc limit 1) from unnest(array[p1, p2]) e;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville96', 'north', 'villa', '1') returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, building, number_raw) values ('testville96', 'north', 'apartment', 'Tower B', '12A') returning id into h2;
  insert into jc_home_members (user_id, community_id, home_id, via) select e, 'testville96', h1, 'claim' from unnest(a) e union all select e, 'testville96', h2, 'claim' from unnest(b) e;
  insert into jc_module_admins (user_id, community_id, scope) values (ca, 'testville96', 'community');

  -- ---------- row 1: who sees what ----------
  if pg_temp.s96_waits(p1) is distinct from '[]' then raise exception 'FAIL W01 before asking: %', pg_temp.s96_waits(p1); end if;
  t1 := pg_temp.s96_do(a[1], 'select public.jc_invite_create() ->> ''token'''); t2 := pg_temp.s96_do(b[1], 'select public.jc_invite_create() ->> ''token''');
  v := pg_temp.s96_do(p1, format('select public.jc_invite_accept_v2(%L) ->> ''status''', t2));
  if v is distinct from 'pending_approval' or pg_temp.s96_waits(p1)::jsonb is distinct from jsonb_build_array(two) then raise exception 'FAIL W02 waits for an apartment: % %', v, pg_temp.s96_waits(p1); end if;
  v := pg_temp.s96_do(p1, format('select public.jc_invite_accept_v2(%L) ->> ''status''', t1));
  -- the exact list: these four things and no more, so no id, name, link or date
  if v is distinct from 'pending_approval' or not (pg_temp.s96_waits(p1)::jsonb in (jsonb_build_array(one, two), jsonb_build_array(two, one))) then raise exception 'FAIL W03 waits for two: % %', v, pg_temp.s96_waits(p1); end if;
  -- by home, not by when they asked: the villa comes first, although the apartment was asked for first
  if pg_temp.s96_waits(p1)::jsonb is distinct from jsonb_build_array(one, two) then raise exception 'FAIL W04 the order: %', pg_temp.s96_waits(p1); end if;
  t1 := pg_temp.s96_do(a[2], 'select public.jc_invite_create() ->> ''token''');
  v := pg_temp.s96_do(p2, format('select public.jc_invite_accept_v2(%L) ->> ''status''', t1));
  if v is distinct from 'pending_approval' or pg_temp.s96_waits(p2)::jsonb is distinct from jsonb_build_array(one) then raise exception 'FAIL W05 the other one sees their own only: % %', v, pg_temp.s96_waits(p2); end if;
  foreach u in array array[p3, ca, a[1], b[1], xx] loop   -- never asked, the admin who decides, those who sent the links, another community
    if pg_temp.s96_waits(u) is distinct from '[]' then raise exception 'FAIL W06 % sees somebody''s request: %', u, pg_temp.s96_waits(u); end if;
    k := k + 1;
  end loop;
  if pg_temp.s96_waits(no) is distinct from 'NOT_MEMBER' or pg_temp.s96_waits(null) is distinct from 'NOT_SIGNED_IN' then raise exception 'FAIL W07 not a member: %, signed out: %', pg_temp.s96_waits(no), pg_temp.s96_waits(null); end if;
  select id into i1 from jc_home_invites where requested_by = p1 and home_id = h1;
  select id into i2 from jc_home_invites where requested_by = p1 and home_id = h2;
  -- who sent a link and has no home any more doesn't see who used it
  begin
    v := pg_temp.s96_do(a[2], 'select ''ok'' from public.jc_home_leave()');
    if v is distinct from 'ok' or not exists (select 1 from jc_home_invites where requested_by = p2 and created_by = a[2]) or pg_temp.s96_waits(a[2]) is distinct from '[]' then
      raise exception 'FAIL W14 the sender, without a home: % %', v, pg_temp.s96_waits(a[2]); end if;
    raise exception 's96_undo';
  exception when raise_exception then if sqlerrm <> 's96_undo' then raise; end if; end;
  -- the link's date is over: an admin still has it on the list, so the person still waits
  update jc_home_invites set expires_at = now() - interval '1 day' where id = i1;
  if pg_temp.s96_do(ca, 'select public.jc_admin_homes_list() -> ''pending''') !~ i1::text or not (pg_temp.s96_waits(p1)::jsonb @> jsonb_build_array(one)) then raise exception 'FAIL W08 a link whose date is over'; end if;
  -- a request left over for a moment after they got a home: nothing
  begin
    alter table jc_home_members disable trigger jc_home_members_joined;
    insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville96', 'north', 'villa', '8');
    insert into jc_home_members (user_id, community_id, home_id, via) select p1, 'testville96', id, 'claim' from jc_homes where community_id = 'testville96' and number_raw = '8';
    if not exists (select 1 from jc_home_invites where requested_by = p1 and used_at is null) then raise exception 'FAIL W09 nothing left over: this would prove nothing'; end if;
    if pg_temp.s96_waits(p1) is distinct from '[]' then raise exception 'FAIL W10 has a home and "waits": %', pg_temp.s96_waits(p1); end if;
    raise exception 's96_undo';
  exception when raise_exception then if sqlerrm <> 's96_undo' then raise; end if; end;
  k := k + 10;

  -- ---------- row 2: gone as soon as the request ends ----------
  foreach way in array array['approved', 'declined', 'claims another home', 'the home is emptied'] loop
    begin
      if way = 'approved' then
        v := pg_temp.s96_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, true)', i1));
      elsif way = 'declined' then
        v := pg_temp.s96_do(ca, format('select ''ok'' from public.jc_admin_invite_decide(%L, false)', i1));
      elsif way = 'claims another home' then
        v := pg_temp.s96_do(p1, $q$select 'ok' from public.jc_home_claim_v2('north', 'villa', null, '9')$q$);
      else
        foreach u in array a loop v := pg_temp.s96_do(u, 'select ''ok'' from public.jc_home_leave()'); end loop;
      end if;
      if v is distinct from 'ok' then raise exception 'FAIL W11 %: %', way, v; end if;
      -- declined or emptied: home 2 is still waited for; approved or claimed: they have a home
      if pg_temp.s96_waits(p1)::jsonb is distinct from (case when way in ('declined', 'the home is emptied') then jsonb_build_array(two) else '[]'::jsonb end) then raise exception 'FAIL W12 %: %', way, pg_temp.s96_waits(p1); end if;
      -- the other person's request for home 1 ends only with the home
      if pg_temp.s96_waits(p2)::jsonb is distinct from (case when way = 'the home is emptied' then '[]'::jsonb else jsonb_build_array(one) end) then raise exception 'FAIL W13 %, the other person: %', way, pg_temp.s96_waits(p2); end if;
      -- approved, then they move out: that request was answered and doesn't come back
      if way = 'approved' then
        v := pg_temp.s96_do(p1, 'select ''ok'' from public.jc_home_leave()');
        if v is distinct from 'ok' or pg_temp.s96_waits(p1) is distinct from '[]' then raise exception 'FAIL W15 approved, then left: % %', v, pg_temp.s96_waits(p1); end if;
        k := k + 1;
      end if;
      raise exception 's96_undo';
    exception when raise_exception then if sqlerrm <> 's96_undo' then raise; end if; end;
    k := k + 3;
  end loop;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id like 'testville96%';
  delete from jc_admin_notices where community_id like 'testville96%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's96_wfa_home_waiting: % checks passed', k;
end
$t$;
