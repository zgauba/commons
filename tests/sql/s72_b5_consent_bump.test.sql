-- B5 — consent version 2026-12-23 (Privacy Policy 1.1). Contract docs/plans/B5-consent-contract.md rows 1-3.
-- B501–B509 (19 checks). Fails on the schema before B5: no 2026-12-23 rows (B501/B502 BAD_VERSION), and the old "exactly the
-- newest" rule refuses the new page before the published date (B503b/B504b).
-- Time-proof: the published dates are moved inside this (rolled-back) slice, never read from the real clock, so the
-- slice passes before and after 2026-12-26; every other version row is parked in the future meanwhile and put back.
-- Own community testville72: never a real one.

do $t$
declare
  ua uuid := '00000000-0000-4000-8000-000000007201';  -- old page: holds only 2026-12-18 (before the published date)
  ub uuid := '00000000-0000-4000-8000-000000007202';  -- new page: holds only 2026-12-23 (before the published date)
  uc uuid := '00000000-0000-4000-8000-000000007203';  -- holds only 2026-12-18 once 2026-12-23 is in force
  k int := 0; v jsonb; msg text;
begin
  execute $f$create function pg_temp.s72_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else
        json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s72_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s72_as(uuid), pg_temp.s72_err(text) to authenticated, anon';

  -- B501 both kinds listed at 2026-12-23, enforced from 2026-12-26 (the migration's rollout date)
  if (select count(*) from jc_legal_versions
       where version = '2026-12-23' and published = '2026-12-26' and kind in ('join', 'home_location')) <> 2 then
    raise exception 'FAIL B501 2026-12-23 rows'; end if;
  k := k + 1;

  -- the clock for this slice: keep the real rows' dates, park every row other than 18 / 23 far in the future
  create temp table s72_saved on commit drop as select kind, version, published from jc_legal_versions;
  update jc_legal_versions set published = '2999-01-01' where version not in ('2026-12-18', '2026-12-23');
  update jc_legal_versions set published = '2026-12-18' where version = '2026-12-18';
  -- phase A: before the published date
  update jc_legal_versions set published = current_date + 1 where version = '2026-12-23';

  insert into auth.users (id, email) values (ua, 'a@s72.test'), (ub, 'b@s72.test'), (uc, 'c@s72.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville72', 'Testville 72', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville72', 'north', 'North');
  perform jc_code_set('testville72', 'join', 'S72-JOIN-CODE-01');

  execute 'set local role authenticated';
  -- B502 the new version is accepted for both kinds (here before its published date; B506/B507 after it)
  perform pg_temp.s72_as(ub);
  perform public.jc_consent_record('join', '2026-12-23');
  perform public.jc_consent_record('home_location', '2026-12-23');
  k := k + 1;

  -- B503 old page (18 only) and new page (23 only) can both join before the published date
  perform pg_temp.s72_as(ua);
  perform public.jc_consent_record('join', '2026-12-18');
  v := public.jc_join_v2('testville72', 'S72-JOIN-CODE-01');
  if v ? 'error' then raise exception 'FAIL B503a old page join: %', v; end if;
  perform pg_temp.s72_as(ub);
  msg := pg_temp.s72_err($q$select public.jc_join_v2('testville72', 'S72-JOIN-CODE-01')$q$);
  if msg is not null then raise exception 'FAIL B503b new page join before the published date: %', msg; end if;
  -- B504 the same for the home claim
  perform pg_temp.s72_as(ua);
  perform public.jc_consent_record('home_location', '2026-12-18');
  v := public.jc_home_claim_v2('north', 'villa', null, '1');
  if v -> 'home' ->> 'id' is null then raise exception 'FAIL B504a old page claim: %', v; end if;
  perform pg_temp.s72_as(ub);
  msg := pg_temp.s72_err($q$select public.jc_home_claim_v2('north', 'villa', null, '2')$q$);
  if msg is not null then raise exception 'FAIL B504b new page claim before the published date: %', msg; end if;
  execute 'reset role';
  if (select count(*) from jc_accounts where user_id in (ua, ub) and community_id = 'testville72') <> 2
     or (select count(*) from jc_home_members where user_id in (ua, ub)) <> 2 then
    raise exception 'FAIL B503c/B504c both pages should have an account and a home'; end if;
  k := k + 5;

  -- phase B: 2026-12-23 is in force
  update jc_legal_versions set published = current_date where version = '2026-12-23';
  -- B505 holding only 2026-12-18: join refused, no account
  execute 'set local role authenticated';
  perform pg_temp.s72_as(uc);
  perform public.jc_consent_record('join', '2026-12-18');
  msg := pg_temp.s72_err($q$select public.jc_join_v2('testville72', 'S72-JOIN-CODE-01')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL B505 18-only join once 23 is in force: %', msg; end if;
  execute 'reset role';
  if exists (select 1 from jc_accounts where user_id = uc) then raise exception 'FAIL B505b an account was made'; end if;
  -- B506 recording 2026-12-23 makes them current: the join works
  execute 'set local role authenticated';
  perform pg_temp.s72_as(uc);
  perform public.jc_consent_record('join', '2026-12-23');
  v := public.jc_join_v2('testville72', 'S72-JOIN-CODE-01');
  if v ? 'error' then raise exception 'FAIL B506 join after recording 23: %', v; end if;
  -- B507 home claim: 18 only refused, then 23 recorded → the claim works
  perform public.jc_consent_record('home_location', '2026-12-18');
  msg := pg_temp.s72_err($q$select public.jc_home_claim_v2('north', 'villa', null, '3')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL B507a 18-only claim once 23 is in force: %', msg; end if;
  perform public.jc_consent_record('home_location', '2026-12-23');
  v := public.jc_home_claim_v2('north', 'villa', null, '3');
  if v -> 'home' ->> 'id' is null then raise exception 'FAIL B507b claim after recording 23: %', v; end if;
  execute 'reset role';
  k := k + 4;

  -- B508 the helper itself, once 23 is in force: 18-only (ua) not current, 23 (ub, uc) current; a row parked in the
  -- future is not "in force" (else ub would be refused below), and a user with no row of a kind is never current
  if jc_private.consent_current(ua, 'join') or jc_private.consent_current(ua, 'home_location') then
    raise exception 'FAIL B508a 18-only still current'; end if;
  if not jc_private.consent_current(ub, 'join') or not jc_private.consent_current(uc, 'home_location') then
    raise exception 'FAIL B508b 23 not current'; end if;
  insert into jc_legal_versions (kind, version, published) values ('join', '2998-01-01', '2998-01-01');
  if not jc_private.consent_current(ub, 'join') then raise exception 'FAIL B508c a future row counted as in force'; end if;
  delete from jc_legal_versions where version = '2998-01-01';
  if jc_private.consent_current('00000000-0000-4000-8000-000000007299', 'join') then
    raise exception 'FAIL B508d no record counted as current'; end if;
  -- B508e the "newer listed" clause on its own: 23 back in the future, an account holding only it is current, one
  -- holding both 18 and 23 is current, one holding only 18 is current again (18 back in force)
  update jc_legal_versions set published = current_date + 30 where version = '2026-12-23';
  insert into jc_consents (user_id, kind, version) values (ua, 'join', '2026-12-23');
  if not jc_private.consent_current(ub, 'join') or not jc_private.consent_current(ua, 'join')
     or not jc_private.consent_current(ua, 'home_location') then
    raise exception 'FAIL B508e newer listed / both / 18 in force'; end if;
  -- B508f the function reads "today" in UTC whatever the session says
  if not exists (select 1 from pg_proc where oid = 'jc_private.consent_current(uuid, text)'::regprocedure
                  and proconfig @> array['TimeZone=UTC']) then
    raise exception 'FAIL B508f TimeZone not pinned: %',
      (select proconfig from pg_proc where oid = 'jc_private.consent_current(uuid, text)'::regprocedure); end if;
  k := k + 6;

  -- B509 the helper keeps its signature and stays closed: security definer, pinned search_path, no client execute
  if to_regprocedure('jc_private.consent_current(uuid, text)') is null
     or not (select prosecdef from pg_proc where oid = 'jc_private.consent_current(uuid, text)'::regprocedure)
     or not exists (select 1 from pg_proc where oid = 'jc_private.consent_current(uuid, text)'::regprocedure
                     and proconfig @> array['search_path=public, pg_temp']) then
    raise exception 'FAIL B509a consent_current definition'; end if;
  if has_function_privilege('anon', 'jc_private.consent_current(uuid, text)', 'execute')
     or has_function_privilege('authenticated', 'jc_private.consent_current(uuid, text)', 'execute')
     or has_function_privilege('service_role', 'jc_private.consent_current(uuid, text)', 'execute') then
    raise exception 'FAIL B509b consent_current is callable'; end if;
  k := k + 2;

  -- put the version list back as it was, so later slices see the real dates
  update jc_legal_versions lv set published = s.published from s72_saved s where s.kind = lv.kind and s.version = lv.version;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's72_b5_consent_bump: % checks passed', k;
end
$t$;
