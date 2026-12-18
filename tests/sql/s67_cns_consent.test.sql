-- CNS — consent records (join tick box, home-location acknowledgement). Contract docs/plans/CNS-contract.md row 4.
-- CN01–CN12 (16 checks). Each fails on the code live before CNS (no jc_consent_record / jc_consents / jc_legal_versions).
-- No community needed: consent is per account (a sign-up records `join` before it is a member).

do $t$
declare
  ua uuid := '00000000-0000-4000-8000-000000006701';  -- signs up, ticks both boxes
  ub uuid := '00000000-0000-4000-8000-000000006702';  -- deletes their account
  v_at timestamptz; n int; k int := 0; msg text;
begin
  execute $f$create function pg_temp.s67_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else
        json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s67_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s67_state(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlstate; end $b$$f$;
  execute 'grant execute on function pg_temp.s67_as(uuid), pg_temp.s67_err(text), pg_temp.s67_state(text) to authenticated, anon';

  insert into auth.users (id, email) values (ua, 'a@s67.test'), (ub, 'b@s67.test');

  -- CN01 the two kinds are listed at version 2026-12-18
  if (select count(*) from jc_legal_versions where version = '2026-12-18' and kind in ('join', 'home_location')) <> 2 then
    raise exception 'FAIL CN01 versions'; end if;
  k := k + 1;

  execute 'set local role authenticated';
  perform pg_temp.s67_as(ua);
  -- CN02 a signed-in account (not a member of any community) records join; CN03 and home_location
  perform jc_consent_record('join', '2026-12-18');
  perform jc_consent_record('home_location', '2026-12-18');
  -- CN04 unknown kind / unknown version / null version are refused
  msg := pg_temp.s67_err($q$select jc_consent_record('marketing', '2026-12-18')$q$);
  if msg is distinct from 'BAD_KIND' then raise exception 'FAIL CN04a kind: %', msg; end if;
  msg := pg_temp.s67_err($q$select jc_consent_record('join', '2020-01-01')$q$);
  if msg is distinct from 'BAD_VERSION' then raise exception 'FAIL CN04b version: %', msg; end if;
  msg := pg_temp.s67_err($q$select jc_consent_record('join', null)$q$);
  if msg is distinct from 'BAD_VERSION' then raise exception 'FAIL CN04c null version: %', msg; end if;
  msg := pg_temp.s67_err($q$select jc_consent_record(null, '2026-12-18')$q$);
  if msg is distinct from 'BAD_KIND' then raise exception 'FAIL CN04d null kind: %', msg; end if;
  -- CN05 the tables cannot be read or written directly: permission denied (42501), not any other error
  msg := pg_temp.s67_state($q$select count(*) from jc_consents$q$);
  if msg is distinct from '42501' then raise exception 'FAIL CN05a authenticated read jc_consents: %', msg; end if;
  msg := pg_temp.s67_state(format($q$insert into jc_consents (user_id, kind, version) values (%L, 'join', '2026-12-18')$q$, ub));
  if msg is distinct from '42501' then raise exception 'FAIL CN05b authenticated insert jc_consents: %', msg; end if;
  msg := pg_temp.s67_state($q$insert into jc_legal_versions (kind, version, published) values ('join', '2099-01-01', '2099-01-01')$q$);
  if msg is distinct from '42501' then raise exception 'FAIL CN05c authenticated insert jc_legal_versions: %', msg; end if;
  -- CN06 signed out (no jwt sub) → NOT_SIGNED_IN
  perform pg_temp.s67_as(null);
  msg := pg_temp.s67_err($q$select jc_consent_record('join', '2026-12-18')$q$);
  if msg is distinct from 'NOT_SIGNED_IN' then raise exception 'FAIL CN06 signed out: %', msg; end if;
  perform pg_temp.s67_as(ub);
  perform jc_consent_record('join', '2026-12-18');
  execute 'reset role';
  k := k + 9;   -- CN02, CN03, CN04a-d, CN05a-c

  -- CN07 one row per kind with its time and version
  select count(*) into n from jc_consents where user_id = ua;
  if n <> 2 then raise exception 'FAIL CN07 rows for A: %', n; end if;
  select agreed_at into v_at from jc_consents where user_id = ua and kind = 'join' and version = '2026-12-18';
  if v_at is null then raise exception 'FAIL CN07b no time'; end if;
  -- CN08 a repeat keeps one row and the first time
  update jc_consents set agreed_at = agreed_at - interval '1 day' where user_id = ua and kind = 'join';
  execute 'set local role authenticated';
  perform pg_temp.s67_as(ua);
  perform jc_consent_record('join', '2026-12-18');
  execute 'reset role';
  if (select count(*) from jc_consents where user_id = ua and kind = 'join') <> 1
     or (select agreed_at from jc_consents where user_id = ua and kind = 'join') <> v_at - interval '1 day' then
    raise exception 'FAIL CN08 repeat changed the record'; end if;
  k := k + 2;   -- CN07, CN08

  -- CN09 anon cannot execute it
  if has_function_privilege('anon', 'public.jc_consent_record(text, text)', 'execute') then
    raise exception 'FAIL CN09 anon can execute'; end if;
  -- CN09b no table privilege for anon or authenticated on either table
  if has_table_privilege('anon', 'public.jc_consents', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_consents', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.jc_legal_versions', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_legal_versions', 'select,insert,update,delete') then
    raise exception 'FAIL CN09b table privileges granted'; end if;
  -- CN10 RLS on both tables
  if exists (select 1 from pg_class where oid in ('public.jc_consents'::regclass, 'public.jc_legal_versions'::regclass)
              and not relrowsecurity) then raise exception 'FAIL CN10 RLS off'; end if;
  -- CN11 deleting the account removes its records (jc_account_delete / the orphan purge both delete auth.users)
  delete from auth.users where id = ub;
  if exists (select 1 from jc_consents where user_id = ub) then raise exception 'FAIL CN11 records outlive the account'; end if;
  -- CN12 a record can't name an unlisted version even as postgres (FK)
  msg := pg_temp.s67_state(format($q$insert into jc_consents (user_id, kind, version) values (%L, 'join', '1999-01-01')$q$, ua));
  if msg is distinct from '23503' then raise exception 'FAIL CN12 unlisted version stored: %', msg; end if;
  k := k + 5;   -- CN09, CN09b, CN10, CN11, CN12

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's67_cns_consent: % checks passed', k;
end
$t$;
