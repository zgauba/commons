-- RCN-a — re-consent state in jc_me_get (contract docs/plans/RCN-contract.md rows 1-5). RC01–RC13.
-- Fails on the schema before RCN-a: jc_me_get has no 'consent' key (RC01) and jc_private.consent_state is missing (RC13).
-- Time-proof: the published dates are moved inside this (rolled-back) slice, never read from the real clock, so the
-- slice passes before and after 2026-12-26; every version row other than 18 / 23 is parked in the past meanwhile (so
-- it is neither in force nor upcoming) and everything is put back at the end.
-- Own community testville73: never a real one. Run only inside a paste built by tests/sql/build_dryrun.sh (it always
-- rolls back); pasted alone it would commit its fixtures.

do $t$
declare
  u1 uuid := '00000000-0000-4000-8000-000000007301';  -- member, no join record
  u2 uuid := '00000000-0000-4000-8000-000000007302';  -- member, holds only join 2026-12-18
  u3 uuid := '00000000-0000-4000-8000-000000007303';  -- member, holds join 2026-12-23, no home_location record
  u4 uuid := '00000000-0000-4000-8000-000000007304';  -- member, holds home_location 2026-12-23 and only join 2026-12-18
  u5 uuid := '00000000-0000-4000-8000-000000007305';  -- member with a home and a role (row 4 comparison)
  u6 uuid := '00000000-0000-4000-8000-000000007306';  -- signed in, no account
  k int := 0; v jsonb; w jsonb; msg text; d text; z text; d_tz date; e jsonb; h int; ztz text[];
  b record;
begin
  execute $f$create function pg_temp.s73_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else
        json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s73_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s73_c() returns jsonb language sql as
    $b$ select public.jc_me_get() -> 'consent' $b$$f$;
  execute 'grant execute on function pg_temp.s73_as(uuid), pg_temp.s73_err(text), pg_temp.s73_c() to authenticated, anon';

  -- the pre-migration jc_me_get, rebuilt under pg_temp from the definition build_dryrun.sh captured before the migrations
  if to_regclass('pg_temp.jc_test_fndefs_before') is null then
    raise exception 'FAIL RC10 setup: jc_test_fndefs_before missing (build the paste with tests/sql/build_dryrun.sh)'; end if;
  select * into b from pg_temp.jc_test_fndefs_before where sig = 'jc_me_get()';
  if b.def is null or position('FUNCTION public.jc_me_get()' in b.def) = 0 then
    raise exception 'FAIL RC10 setup: no captured jc_me_get definition'; end if;
  execute replace(b.def, 'FUNCTION public.jc_me_get()', 'FUNCTION pg_temp.s73_me_get_before()');
  execute 'grant execute on function pg_temp.s73_me_get_before() to authenticated';

  -- the clock for this slice: 18 in force, 23 not yet; every other row parked in the past
  create temp table s73_saved on commit drop as select kind, version, published from jc_legal_versions;
  update jc_legal_versions set published = '2000-01-01' where version not in ('2026-12-18', '2026-12-23');
  update jc_legal_versions set published = '2026-12-18' where version = '2026-12-18';
  update jc_legal_versions set published = (now() at time zone 'UTC')::date + 1 where version = '2026-12-23';

  insert into auth.users (id, email) values (u1, 'a@s73.test'), (u2, 'b@s73.test'), (u3, 'c@s73.test'),
    (u4, 'd@s73.test'), (u5, 'e@s73.test'), (u6, 'f@s73.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville73', 'Testville 73', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville73', 'north', 'North');
  insert into jc_accounts (user_id, community_id) values
    (u1, 'testville73'), (u2, 'testville73'), (u3, 'testville73'), (u4, 'testville73'), (u5, 'testville73');
  insert into jc_consents (user_id, kind, version) values
    (u2, 'join', '2026-12-18'), (u3, 'join', '2026-12-23'), (u4, 'join', '2026-12-18'),
    (u4, 'home_location', '2026-12-23'), (u5, 'join', '2026-12-18'), (u5, 'home_location', '2026-12-18');

  -- u5 gets a home (18 in force, so the CGT-gated claim passes) and an events role: a fuller jc_me_get result
  execute 'set local role authenticated';
  perform pg_temp.s73_as(u5);
  v := public.jc_home_claim_v2('north', 'villa', null, '73');
  if v -> 'home' ->> 'id' is null then raise exception 'FAIL RC10 setup: claim %', v; end if;
  perform pg_temp.jc_test_role(u5, 'events');
  execute 'reset role';

  -- phase 1: the join row 2026-12-23 re-dated to today (in force)
  update jc_legal_versions set published = (now() at time zone 'UTC')::date where version = '2026-12-23';
  execute 'set local role authenticated';

  -- RC01 no join record → needed, version in force, nothing upcoming
  perform pg_temp.s73_as(u1);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": true, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL RC01 no record: %', v; end if;
  -- RC02 holding only 2026-12-18 → the same
  perform pg_temp.s73_as(u2);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": true, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL RC02 18 only: %', v; end if;
  -- RC03 after recording 2026-12-23 → not needed
  perform public.jc_consent_record('join', '2026-12-23');
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": false, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL RC03 after agreeing: %', v; end if;
  k := k + 3;

  -- RC08 only `join` counts: current join, no home_location record → not needed
  perform pg_temp.s73_as(u3);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": false, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL RC08 join current, no home_location: %', v; end if;
  -- RC09 current home_location, old join → needed
  perform pg_temp.s73_as(u4);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": true, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL RC09 home_location current, join old: %', v; end if;
  k := k + 2;

  -- RC07 "today" is the UTC date whatever the session's TimeZone. Postgres' clock cannot be set, so the zone is picked
  -- so its local date differs from the UTC date right now: from 12:00 UTC a UTC+14 zone is already on tomorrow, before
  -- 12:00 UTC a UTC-12 zone is still on yesterday; Asia/Dubai (UTC+4) too from 20:00 UTC (the contract's 23:30 case).
  -- A row dated on the UTC date's neighbour then reads differently under the two clocks.
  execute 'reset role';
  h := extract(hour from now() at time zone 'UTC')::int;
  if h >= 12 then
    d_tz := (now() at time zone 'UTC')::date + 1;   -- not yet in force in UTC; in force on the local date
    ztz := case when h >= 20 then array['Etc/GMT-14', 'Asia/Dubai'] else array['Etc/GMT-14'] end;
    e := jsonb_build_object('needed', false, 'version', '2098-01-01',
           'upcoming', jsonb_build_object('version', '2098-01-01', 'published', d_tz));
  else
    d_tz := (now() at time zone 'UTC')::date;       -- in force in UTC; not yet on the local date
    ztz := array['Etc/GMT+12'];
    e := '{"needed": true, "version": "2098-01-01", "upcoming": null}'::jsonb;
  end if;
  insert into jc_legal_versions (kind, version, published) values ('join', '2098-01-01', d_tz);
  z := current_setting('timezone');
  execute 'set local role authenticated';
  perform pg_temp.s73_as(u3);   -- holds 2026-12-23 only
  foreach d in array ztz loop
    perform set_config('timezone', d, true);
    v := pg_temp.s73_c();
    if v is distinct from e then raise exception 'FAIL RC07 TimeZone % at % UTC: % (expected %)', d, h, v, e; end if;
  end loop;
  perform set_config('timezone', z, true);
  execute 'reset role';
  if not exists (select 1 from pg_proc where oid = to_regprocedure('jc_private.consent_state(uuid)')
                  and exists (select 1 from unnest(proconfig) c where lower(c) = 'timezone=utc')) then
    raise exception 'FAIL RC07b consent_state does not pin TimeZone=UTC'; end if;
  delete from jc_legal_versions where kind = 'join' and version = '2098-01-01';
  k := k + 2;

  -- phase 2: a listed version not yet in force
  insert into jc_legal_versions (kind, version, published) values ('join', '2099-01-01', '2099-01-01');
  execute 'set local role authenticated';
  -- RC04 holding the version in force → told, not required
  perform pg_temp.s73_as(u2);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": false, "version": "2099-01-01",
                          "upcoming": {"version": "2099-01-01", "published": "2099-01-01"}}'::jsonb then
    raise exception 'FAIL RC04 upcoming for a current member: %', v; end if;
  -- RC05 after recording 2099-01-01 → nothing upcoming, still not needed
  perform public.jc_consent_record('join', '2099-01-01');
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": false, "version": "2099-01-01", "upcoming": null}'::jsonb then
    raise exception 'FAIL RC05 after agreeing early: %', v; end if;
  -- RC06 holding nothing → needed, with the same upcoming
  perform pg_temp.s73_as(u1);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": true, "version": "2099-01-01",
                          "upcoming": {"version": "2099-01-01", "published": "2099-01-01"}}'::jsonb then
    raise exception 'FAIL RC06 upcoming for a member holding nothing: %', v; end if;
  -- RC06b several future rows, and a tie on the published date: only the newest (later date, then larger version) is
  -- announced, also to a member holding an older future row (u2 holds 2099-01-01)
  execute 'reset role';
  insert into jc_legal_versions (kind, version, published) values
    ('join', '2098-06-01', '2098-06-01'), ('join', '2099-01-02', '2099-01-01');
  execute 'set local role authenticated';
  perform pg_temp.s73_as(u2);
  v := pg_temp.s73_c();
  if v is distinct from '{"needed": false, "version": "2099-01-02",
                          "upcoming": {"version": "2099-01-02", "published": "2099-01-01"}}'::jsonb then
    raise exception 'FAIL RC06b newest of several / tie: %', v; end if;
  execute 'reset role';
  delete from jc_legal_versions where kind = 'join' and version in ('2098-06-01', '2099-01-02');
  execute 'set local role authenticated';
  k := k + 4;

  -- RC10 nothing else in jc_me_get changes: the result minus 'consent' equals the pre-migration body's result (minus
  -- 'consent', so the slice also passes on the live schema once applied), for a member with a home and a role
  perform pg_temp.s73_as(u5);
  v := public.jc_me_get();
  w := pg_temp.s73_me_get_before();
  if not v ? 'consent' or (v - 'consent') is distinct from (w - 'consent') then
    raise exception 'FAIL RC10 jc_me_get changed beyond consent: now % / before %', v, w; end if;
  if v -> 'home' ->> 'id' is null or not (v -> 'admin_scopes' ? 'events') then
    raise exception 'FAIL RC10b fixture not rich enough: %', v; end if;
  -- RC10c the definition text, too: today's body with the one RCN line taken out equals the pre-migration body
  -- (whitespace collapsed; the same transform on both sides, so it also holds on the live schema once applied)
  d := regexp_replace(pg_get_functiondef('public.jc_me_get()'::regprocedure), '\s+', ' ', 'g');
  msg := regexp_replace(b.def, '\s+', ' ', 'g');
  d := replace(d, 'jc_is_owner(), -- T5.3: the feedback inbox ''consent'', jc_private.consent_state(v_user)); -- RCN-a: re-consent state',
               'jc_is_owner()); -- T5.3: the feedback inbox');
  msg := replace(msg, 'jc_is_owner(), -- T5.3: the feedback inbox ''consent'', jc_private.consent_state(v_user)); -- RCN-a: re-consent state',
                 'jc_is_owner()); -- T5.3: the feedback inbox');
  if d is distinct from msg then raise exception 'FAIL RC10c jc_me_get text differs beyond the consent line'; end if;
  -- RC12 NOT_SIGNED_IN / NOT_MEMBER unchanged
  perform pg_temp.s73_as(null);
  msg := pg_temp.s73_err('select public.jc_me_get()');
  if msg is distinct from 'NOT_SIGNED_IN' then raise exception 'FAIL RC12a signed out: %', msg; end if;
  perform pg_temp.s73_as(u6);
  msg := pg_temp.s73_err('select public.jc_me_get()');
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL RC12b no account: %', msg; end if;
  -- RC13a members cannot call the helper
  perform pg_temp.s73_as(u1);
  msg := pg_temp.s73_err(format('select jc_private.consent_state(%L)', u2));
  if msg is null or msg not like 'permission denied%' then raise exception 'FAIL RC13a member called the helper: %', msg; end if;
  execute 'reset role';
  k := k + 6;

  -- RC11 same signature, definer, search_path, volatility, return type and grants as before the migration
  if (select pg_get_function_identity_arguments(oid) from pg_proc where oid = 'public.jc_me_get()'::regprocedure) <> ''
     or (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'jc_me_get') <> 1 then
    raise exception 'FAIL RC11a jc_me_get signature / overload'; end if;
  if exists (select 1 from pg_proc p where p.oid = 'public.jc_me_get()'::regprocedure
              and (p.prorettype::regtype::text, p.prosecdef, p.provolatile, p.proconfig, p.proacl::text)
                  is distinct from (b.rettype, b.prosecdef, b.provolatile, b.proconfig, b.acl)) then
    raise exception 'FAIL RC11b jc_me_get definition / grants changed: %',
      (select row(p.prorettype::regtype, p.prosecdef, p.provolatile, p.proconfig, p.proacl) from pg_proc p
        where p.oid = 'public.jc_me_get()'::regprocedure); end if;
  if b.rettype <> 'jsonb' or not b.prosecdef or not (b.proconfig @> array['search_path=public, pg_temp'])
     or not has_function_privilege('authenticated', 'public.jc_me_get()', 'execute')
     or has_function_privilege('anon', 'public.jc_me_get()', 'execute') then
    raise exception 'FAIL RC11c jc_me_get is not jsonb / definer / pinned / member-only'; end if;
  k := k + 3;

  -- RC13 the helper: definer, pinned search_path, callable by no client role, reads consent_current (no copy of the rule)
  if to_regprocedure('jc_private.consent_state(uuid)') is null then raise exception 'FAIL RC13 no consent_state'; end if;
  if not exists (select 1 from pg_proc where oid = 'jc_private.consent_state(uuid)'::regprocedure
                  and prosecdef and proconfig @> array['search_path=public, pg_temp']) then
    raise exception 'FAIL RC13b consent_state not definer / pinned'; end if;
  if has_function_privilege('anon', 'jc_private.consent_state(uuid)', 'execute')
     or has_function_privilege('authenticated', 'jc_private.consent_state(uuid)', 'execute')
     or has_function_privilege('service_role', 'jc_private.consent_state(uuid)', 'execute') then
    raise exception 'FAIL RC13c consent_state is callable'; end if;
  if (select prosrc from pg_proc where oid = 'jc_private.consent_state(uuid)'::regprocedure) !~ 'jc_private\.consent_current\(p_user, ''join''\)'
     or (select prosrc from pg_proc where oid = 'jc_private.consent_state(uuid)'::regprocedure) ~* 'published\s*<=' then
    raise exception 'FAIL RC13d consent_state must call consent_current, not copy its rule'; end if;
  k := k + 4;

  -- put the version list back as it was, so later slices see the real dates
  delete from jc_consents where user_id in (u1, u2, u3, u4, u5) and version = '2099-01-01';
  delete from jc_legal_versions where kind = 'join' and version = '2099-01-01';
  update jc_legal_versions lv set published = s.published from s73_saved s where s.kind = lv.kind and s.version = lv.version;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's73_rcn_consent_state: % checks passed', k;
end
$t$;
