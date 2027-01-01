-- LGH — consent version 2027-01-01 (Privacy Policy 1.2, Terms of Use 1.1). Contract docs/plans/LGH-contract.md.
-- LG01–LG05 (7 checks). Fails before the migration: no 2027-01-01 rows (LG01, and LG02 BAD_VERSION).
-- The rule itself is covered by s72. Dates are moved inside this (rolled-back) slice, so it passes whatever today is; every
-- other version row is parked in the past meanwhile and put back.
do $t$
declare
  ua uuid := '00000000-0000-4000-8000-000000010601';  -- old page: holds 2026-12-23 only
  ub uuid := '00000000-0000-4000-8000-000000010602';  -- new page: holds 2027-01-01 only
  kd text; k int := 0;
begin
  if (select count(*) from jc_legal_versions
       where version = '2027-01-01' and published = '2027-01-04' and kind in ('join', 'home_location')) <> 2 then
    raise exception 'FAIL LG01 2027-01-01 rows'; end if;
  k := k + 1;

  create temp table s106_saved on commit drop as select kind, version, published from jc_legal_versions;
  update jc_legal_versions set published = '2000-01-01' where version not in ('2026-12-23', '2027-01-01');
  update jc_legal_versions set published = '2000-01-02' where version = '2026-12-23';
  update jc_legal_versions set published = (now() at time zone 'UTC')::date + 1 where version = '2027-01-01';
  insert into auth.users (id, email) values (ua, 'a@s106.test'), (ub, 'b@s106.test');

  -- LG02 an account can record both versions, for both kinds
  foreach kd in array array['join', 'home_location'] loop
    perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated'; perform public.jc_consent_record(kd, '2026-12-23'); execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated'; perform public.jc_consent_record(kd, '2027-01-01'); execute 'reset role';
  end loop;
  perform set_config('request.jwt.claims', '', true);
  if (select count(*) from jc_consents where user_id in (ua, ub)) <> 4 then raise exception 'FAIL LG02 records'; end if;
  k := k + 1;

  foreach kd in array array['join', 'home_location'] loop
    -- LG03 before the date: the old and the new page both pass
    if not jc_private.consent_current(ua, kd) or not jc_private.consent_current(ub, kd) then
      raise exception 'FAIL LG03 % before the date', kd; end if;
  end loop;
  k := k + 1;
  update jc_legal_versions set published = (now() at time zone 'UTC')::date where version = '2027-01-01';
  foreach kd in array array['join', 'home_location'] loop
    -- LG04 from the date: only the new one
    if jc_private.consent_current(ua, kd) then raise exception 'FAIL LG04 % old version still passes', kd; end if;
    if not jc_private.consent_current(ub, kd) then raise exception 'FAIL LG04 % new version refused', kd; end if;
  end loop;
  k := k + 1;
  -- LG05 the rollback (as its .down.sql dates a row with records): 2026-12-23 is in force, the page is told that version and
  -- no change to come; the records stay; whoever holds only the withdrawn version is asked again
  update jc_legal_versions set published = '2026-12-26' where version = '2026-12-23';
  update jc_legal_versions set published = '2026-12-25' where version = '2027-01-01';
  if jc_private.consent_state(ua) is distinct from '{"needed": false, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL LG05a %', jc_private.consent_state(ua); end if;
  if jc_private.consent_state(ub) is distinct from '{"needed": true, "version": "2026-12-23", "upcoming": null}'::jsonb then
    raise exception 'FAIL LG05b %', jc_private.consent_state(ub); end if;
  if (select count(*) from jc_consents where user_id in (ua, ub)) <> 4 then raise exception 'FAIL LG05c records'; end if;
  k := k + 3;

  update jc_legal_versions lv set published = s.published from s106_saved s where s.kind = lv.kind and s.version = lv.version;
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's106_lgh_consent_1_2: % checks passed', k;
end
$t$;
