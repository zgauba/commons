-- MET-a — the activity record (Option A), active users, retention cohorts, the funnel, the 13-month purge.
-- Contract docs/plans/MET-contract.md: row 1 MA01–MA05 · row 2 MA06–MA08 · row 3 MA09–MA14 · row 4 MA15–MA20 ·
-- row 14 MA41–MA47. Each fails on the code live before MET-a (no jc_active_mark / jc_activity_days / jc_metrics_*).
-- Own communities testville62 (cohorts), testville62f (funnel), testville62x (failure probe): never a real one.
-- now() never moves inside the dry-run transaction, so days are arranged with fixture rows and jc_metrics_run(p_at).

do $t$
declare
  ua uuid := '00000000-0000-4000-8000-000000006201';  -- Dec cohort (joined 23:30 Dubai on 31 Dec)
  ub uuid := '00000000-0000-4000-8000-000000006202';  -- Jan cohort (joined 00:30 Dubai on 1 Jan)
  uc uuid := '00000000-0000-4000-8000-000000006203';  -- Dec cohort, deleted in February
  ud uuid := '00000000-0000-4000-8000-000000006204';  -- Dec cohort, active in its join month only
  um uuid := '00000000-0000-4000-8000-000000006205';  -- member who marks today (jc_active_mark)
  ux uuid := '00000000-0000-4000-8000-000000006206';  -- deletes their account
  ul uuid := '00000000-0000-4000-8000-000000006207';  -- leaves (jc_accounts row deleted)
  nm uuid := '00000000-0000-4000-8000-000000006208';  -- signed in, no community account
  f1 uuid := '00000000-0000-4000-8000-000000006211';  -- funnel: pet at +6 d 23 h, push on
  f2 uuid := '00000000-0000-4000-8000-000000006212';  -- funnel: pet at +7 d 1 h (too late)
  f3 uuid := '00000000-0000-4000-8000-000000006213';  -- funnel: home's event sign-up at +2 d
  f4 uuid := '00000000-0000-4000-8000-000000006214';  -- funnel: no home, nothing
  f5 uuid := '00000000-0000-4000-8000-000000006215';  -- February joiner holding the 4th occupied home
  ow uuid := '00000000-0000-4000-8000-000000006216';  -- platform owner (rolled back)
  h uuid[] := '{}'; v_h uuid; v_ev uuid;
  v jsonb; c jsonb; k int := 0; n int; s1 text; s2 text; msg text;
begin
  execute $f$create function pg_temp.s62_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s62_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s62_as(uuid), pg_temp.s62_err(text) to authenticated, anon';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (ua, 'a@s62.test'), (ub, 'b@s62.test'), (uc, 'c@s62.test'),
    (ud, 'd@s62.test'), (um, 'm@s62.test'), (ux, 'x@s62.test'), (ul, 'l@s62.test'), (nm, 'nm@s62.test'),
    (f1, 'f1@s62.test'), (f2, 'f2@s62.test'), (f3, 'f3@s62.test'), (f4, 'f4@s62.test'), (f5, 'f5@s62.test'),
    (ow, 'ow@s62.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
    ('testville62', 'Testville 62', 24.53, 54.43, 'Asia/Dubai', '{}'),
    ('testville62f', 'Testville 62f', 24.53, 54.43, 'Asia/Dubai', '{}'),
    ('testville62x', 'Testville 62x', 24.53, 54.43, 'Asia/Dubai', '{}');
  insert into jc_villages (community_id, key, name_en) values
    ('testville62', 'north', 'North'), ('testville62f', 'north', 'North');
  insert into jc_accounts (user_id, community_id, joined_at) values
    (ua, 'testville62', '2026-12-31 19:30+00'), (ub, 'testville62', '2026-12-31 20:30+00'),
    (uc, 'testville62', '2026-12-10 08:00+00'), (ud, 'testville62', '2026-12-05 08:00+00'),
    (um, 'testville62', now()), (ux, 'testville62', now()), (ul, 'testville62', now()),
    (f1, 'testville62f', '2027-03-10 08:00+00'), (f2, 'testville62f', '2027-03-11 08:00+00'),
    (f3, 'testville62f', '2027-03-12 08:00+00'), (f4, 'testville62f', '2027-03-13 08:00+00'),
    (f5, 'testville62f', '2027-02-10 08:00+00');
  insert into jc_platform_owners (user_id) values (ow);

  -- ---------- MA01–MA05 row 1: one row per account per Dubai day ----------
  -- MA01 the Dubai date, not UTC: 20:30 UTC on 31 Jan 2027 is 00:30 on 1 Feb in Dubai
  if jc_private.metrics_day('testville62', '2027-01-31 20:30+00') <> date '2027-02-01'
     or jc_private.metrics_day('testville62', '2027-01-31 19:30+00') <> date '2027-01-31' then
    raise exception 'FAIL MA01 metrics_day: % / %', jc_private.metrics_day('testville62', '2027-01-31 20:30+00'),
      jc_private.metrics_day('testville62', '2027-01-31 19:30+00'); end if;
  insert into jc_activity_days (user_id, community_id, day)
  values (um, 'testville62', jc_private.metrics_day('testville62', now()) - 1);          -- yesterday's visit
  execute 'set local role authenticated';
  perform pg_temp.s62_as(um);
  for n in 1..5 loop perform jc_active_mark(); end loop;
  execute 'reset role';
  -- MA02 five calls on one day → one row for today; yesterday's row is a second row
  if (select count(*) from jc_activity_days where user_id = um) <> 2
     or (select count(*) from jc_activity_days where user_id = um
          and day = jc_private.metrics_day('testville62', now())) <> 1 then
    raise exception 'FAIL MA02 rows: %', (select array_agg(day) from jc_activity_days where user_id = um); end if;
  -- MA03 a signed-in non-member and anon write nothing
  execute 'set local role authenticated';
  perform pg_temp.s62_as(nm);
  msg := pg_temp.s62_err('select jc_active_mark()');
  execute 'reset role';
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL MA03a non-member: %', msg; end if;
  execute 'set local role anon';
  msg := pg_temp.s62_err('select jc_active_mark()');
  execute 'reset role';
  if msg not like 'permission denied%' then raise exception 'FAIL MA03b anon: %', msg; end if;
  if exists (select 1 from jc_activity_days where user_id = nm) then raise exception 'FAIL MA03c non-member row'; end if;
  -- MA04 the row holds only account, community, date
  if (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
       where table_schema = 'public' and table_name = 'jc_activity_days') <> array['user_id', 'community_id', 'day'] then
    raise exception 'FAIL MA04 columns: %', (select array_agg(column_name) from information_schema.columns
       where table_schema = 'public' and table_name = 'jc_activity_days'); end if;
  -- MA05 the table is closed to the API roles (RLS on, no policy, no grant)
  if has_table_privilege('anon', 'public.jc_activity_days', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_activity_days', 'select,insert,update,delete')
     or not (select relrowsecurity from pg_class where oid = 'public.jc_activity_days'::regclass)
     or exists (select 1 from pg_policies where tablename = 'jc_activity_days') then
    raise exception 'FAIL MA05 jc_activity_days reachable'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s62_as(um);
  msg := pg_temp.s62_err('select count(*) from public.jc_activity_days');
  execute 'reset role';
  if msg not like 'permission denied%' then raise exception 'FAIL MA05b member read the table: %', msg; end if;
  k := k + 5;

  -- ---------- MA06–MA08 row 2: deleting an account deletes its activity ----------
  insert into jc_activity_days (user_id, community_id, day) values
    (ux, 'testville62', '2027-01-01'), (ux, 'testville62', '2027-01-02'), (ul, 'testville62', '2027-01-01');
  execute 'set local role authenticated';
  perform pg_temp.s62_as(ux);
  perform jc_account_delete('DELETE');
  execute 'reset role';
  if exists (select 1 from jc_activity_days where user_id = ux) then raise exception 'FAIL MA06 deleted account rows remain'; end if;
  -- MA07 an account row removed (leaving; the orphan purge only ever removes users with no account row) → rows gone
  delete from jc_accounts where user_id = ul;
  if exists (select 1 from jc_activity_days where user_id = ul) then raise exception 'FAIL MA07 left account rows remain'; end if;
  -- MA08 another account in the same community keeps its rows
  if (select count(*) from jc_activity_days where user_id = um) <> 2 then raise exception 'FAIL MA08 other rows lost'; end if;
  delete from jc_activity_days where user_id = um;                                       -- keep the cohort fixtures clean
  update jc_accounts set joined_at = '2027-09-01 08:00+00' where user_id = um;            -- out of every cohort below
  k := k + 3;

  -- ---------- cohort fixtures ----------
  insert into jc_activity_days (user_id, community_id, day) values
    (ua, 'testville62', '2026-12-31'), (ua, 'testville62', '2027-01-01'), (ua, 'testville62', '2027-03-15'),
    (ua, 'testville62', '2027-06-02'),
    (ub, 'testville62', '2027-01-01'),
    (uc, 'testville62', '2026-12-10'), (uc, 'testville62', '2027-01-05'), (uc, 'testville62', '2027-02-03'),
    (ud, 'testville62', '2026-12-05');

  -- ---------- MA15 row 4: a stale or never-run job shows in App Health's status ----------
  delete from jc_maintenance_log where job = 'metrics';
  if not (jc_maintenance_status() ? 'metrics') or (jc_maintenance_status() -> 'metrics' ->> 'never_run')::boolean is not true then
    raise exception 'FAIL MA15a status: %', jc_maintenance_status() -> 'metrics'; end if;
  insert into jc_maintenance_log (job, at, affected) values ('metrics', now() - interval '40 hours', 0);
  if (jc_maintenance_status() -> 'metrics' ->> 'stale')::boolean is not true
     or (jc_health('testville62') ->> 'maintenance_ok')::boolean is not false then
    raise exception 'FAIL MA15b stale not shown: % / %', jc_maintenance_status() -> 'metrics', jc_health('testville62'); end if;
  delete from jc_maintenance_log where job = 'metrics';
  k := k + 1;

  -- ---------- run 0: 31 Dec 21:00 UTC = 1 Jan 01:00 Dubai: December has just ended, nothing frozen yet ----------
  perform jc_metrics_run('2026-12-31 21:00+00');
  -- MA10b not frozen on the first day after the month (it freezes 1 day after the month ends)
  if (select frozen from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 0)
     is distinct from false then raise exception 'FAIL MA10b December froze on 1 Jan'; end if;
  -- MA18 the last 7 days only: 25 – 31 Dec
  if (select array_agg(day order by day) from jc_metrics_daily where community_id = 'testville62')
     <> (select array_agg(g::date order by g) from generate_series(date '2026-12-25', date '2026-12-31', interval '1 day') g) then
    raise exception 'FAIL MA18 days: %', (select array_agg(day order by day) from jc_metrics_daily where community_id = 'testville62'); end if;
  k := k + 2;

  -- ---------- run 1: 2 Jan 2027 21:00 UTC = 3 Jan 01:00 Dubai ----------
  if jc_metrics_run('2027-01-02 21:00+00') < 0 then
    raise exception 'FAIL MA16 run 1 failed: %', (select error from jc_maintenance_log where job = 'metrics' order by id desc limit 1); end if;
  -- MA09 metrics_since = the first activity day
  if (select metrics_since from jc_communities where id = 'testville62') is distinct from date '2026-12-05' then
    raise exception 'FAIL MA09 metrics_since: %', (select metrics_since from jc_communities where id = 'testville62'); end if;
  -- MA10 23:30 Dubai on 31 Dec → December cohort (A, C, D); 00:30 on 1 Jan → January cohort (B)
  if (select cohort_size from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 0) <> 3
     or (select cohort_size from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2027-01-01' and month_n = 0) <> 1
     or (select active from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 0) <> 3
     or not (select frozen from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 0) then
    raise exception 'FAIL MA10 cohorts: %', (select jsonb_agg(row_to_json(x)) from jc_metrics_cohorts x where community_id = 'testville62'); end if;
  -- MA17 daily: 1 Jan → dau 2 (A, B), 7-day 2, 30-day 4 (A, B, C, D), accounts 4 (joined by the end of 1 Jan, Dubai)
  select to_jsonb(d) into v from jc_metrics_daily d where community_id = 'testville62' and day = '2027-01-01';
  if (v ->> 'dau')::int <> 2 or (v ->> 'wau')::int <> 2 or (v ->> 'mau')::int <> 4 or (v ->> 'accounts')::int <> 4 then
    raise exception 'FAIL MA17 daily 1 Jan: %', v; end if;
  -- 31 Dec: dau 1 (A), accounts 3 (B had not joined in Dubai time yet)
  select to_jsonb(d) into v from jc_metrics_daily d where community_id = 'testville62' and day = '2026-12-31';
  if (v ->> 'dau')::int <> 1 or (v ->> 'accounts')::int <> 3 then raise exception 'FAIL MA17b daily 31 Dec: %', v; end if;
  -- MA19 idempotent: a re-run changes nothing; a missing day is refilled
  select string_agg(row(community_id, day, accounts, dau, wau, mau)::text, '|' order by day) into s1
    from jc_metrics_daily where community_id = 'testville62';
  delete from jc_metrics_daily where community_id = 'testville62' and day = '2026-12-30';
  perform jc_metrics_run('2027-01-02 21:00+00');
  select string_agg(row(community_id, day, accounts, dau, wau, mau)::text, '|' order by day) into s2
    from jc_metrics_daily where community_id = 'testville62';
  if s1 is distinct from s2 then raise exception 'FAIL MA19 re-run changed: % → %', s1, s2; end if;
  k := k + 5;

  -- ---------- run 2: 2 Feb 21:00 UTC = 3 Feb Dubai: January (month 1) freezes ----------
  perform jc_metrics_run('2027-02-02 21:00+00');
  -- MA11 month 1 for December: A (1 Jan) and C (5 Jan); D (December only) is not retained
  if (select row(active, cohort_size, frozen)::text from jc_metrics_cohorts
       where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 1) <> '(2,3,t)' then
    raise exception 'FAIL MA11 Dec m1: %', (select row(active, cohort_size, frozen)::text from jc_metrics_cohorts
       where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 1); end if;
  -- C deletes their account in February (after the January row froze)
  delete from auth.users where id = uc;

  -- ---------- run 3: 5 Jul 00:00 UTC = 5 Jul Dubai ----------
  insert into jc_activity_days (user_id, community_id, day) values
    (ud, 'testville62', '2026-06-04'), (ud, 'testville62', '2026-06-05');                 -- purge edge (13 months)
  perform jc_metrics_run('2027-07-05 00:00+00');
  -- MA12 frozen rows don't change: December month 0 still 3 of 3, month 1 still 2 of 3 although C is gone
  if (select string_agg(month_n || ':' || active || '/' || cohort_size || ':' || frozen, ' ' order by month_n)
        from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n <= 1)
     <> '0:3/3:true 1:2/3:true' then
    raise exception 'FAIL MA12 frozen changed: %', (select string_agg(month_n || ':' || active || '/' || cohort_size, ' ' order by month_n)
        from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01'); end if;
  -- MA13 a deleted account counts as lost: month 2 (Feb) 0 of 3 (C's February visit went with the account),
  -- month 3 (Mar) 1 of 3 (A), month 6 (Jun) 1 of 3 (A)
  if (select string_agg(month_n || ':' || active || '/' || cohort_size, ' ' order by month_n)
        from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n in (2, 3, 6))
     <> '2:0/3 3:1/3 6:1/3' then
    raise exception 'FAIL MA13 Dec m2/m3/m6: %', (select string_agg(month_n || ':' || active || '/' || cohort_size, ' ' order by month_n)
        from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01'); end if;
  -- MA14 January cohort: month 0 = 1 of 1 (B), month 3 = 0 of 1; no row for a month after today (Dec m7 = July is
  -- the current month, so it exists; m8 doesn't)
  if (select row(active, cohort_size)::text from jc_metrics_cohorts
       where community_id = 'testville62' and cohort_month = '2027-01-01' and month_n = 0) <> '(1,1)'
     or (select active from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2027-01-01' and month_n = 3) <> 0
     or exists (select 1 from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 8)
     or not exists (select 1 from jc_metrics_cohorts where community_id = 'testville62' and cohort_month = '2026-12-01' and month_n = 7) then
    raise exception 'FAIL MA14 Jan cohort / horizon'; end if;
  -- MA20 the purge: 13 months before 5 Jul 2027 is 5 Jun 2026: the 4 Jun row goes, the 5 Jun row stays; logged
  if exists (select 1 from jc_activity_days where user_id = ud and day = '2026-06-04')
     or not exists (select 1 from jc_activity_days where user_id = ud and day = '2026-06-05') then
    raise exception 'FAIL MA20a purge edge: %', (select array_agg(day) from jc_activity_days where user_id = ud); end if;
  select to_jsonb(l) into v from jc_maintenance_log l where job = 'metrics' order by id desc limit 1;
  if v ->> 'error' is not null or (v ->> 'affected')::int < 1 then raise exception 'FAIL MA20b log: %', v; end if;
  k := k + 4;

  -- MA48 the owner's numbers carry these values (community and platform total)
  execute 'set local role authenticated';
  perform pg_temp.s62_as(ow);
  v := jc_platform_metrics();
  execute 'reset role';
  select x into c from jsonb_array_elements(v -> 'communities') x where x ->> 'id' = 'testville62';
  select x into v from jsonb_array_elements(c -> 'cohorts') x where x ->> 'month' = '2026-12-01';
  if (v ->> 'size')::int <> 3 or (v -> 'active' ->> '1')::int <> 2 or (v -> 'active' ->> '3')::int <> 1 then
    raise exception 'FAIL MA48a community cohort: %', v; end if;
  select x into v from jsonb_array_elements(c -> 'active') x where x ->> 'day' = '2027-01-01';
  if (v ->> 'dau')::int <> 2 or (v ->> 'mau')::int <> 4 then raise exception 'FAIL MA48b active row: %', v; end if;
  execute 'set local role authenticated';
  perform pg_temp.s62_as(ow);
  v := jc_platform_metrics();
  execute 'reset role';
  select x into c from jsonb_array_elements(v -> 'total' -> 'cohorts') x
   where x ->> 'month' = '2026-12-01' and (x ->> 'month_n')::int = 1;
  if (c ->> 'size')::int <> 3 or (c ->> 'active')::int <> 2 then raise exception 'FAIL MA48c total cohort: %', c; end if;
  k := k + 3;

  -- ---------- MA16 row 4: a failing community logs its error, keeps nothing of its own, leaves the activity rows and
  -- the other communities alone ----------
  select count(*) into n from jc_activity_days;
  delete from jc_metrics_daily where community_id = 'testville62' and day = '2027-07-04';
  update jc_communities set tz = 'Not/AZone' where id = 'testville62x';
  if jc_metrics_run('2027-07-05 00:00+00') <> -1 then raise exception 'FAIL MA16a bad run not reported'; end if;
  select to_jsonb(l) into v from jc_maintenance_log l where job = 'metrics' order by id desc limit 1;
  if v ->> 'error' not like 'testville62x%' then raise exception 'FAIL MA16b error not logged: %', v; end if;
  if (select count(*) from jc_activity_days) <> n then raise exception 'FAIL MA16c activity rows changed'; end if;
  if not exists (select 1 from jc_metrics_daily where community_id = 'testville62' and day = '2027-07-04') then
    raise exception 'FAIL MA16d another community lost its run'; end if;
  update jc_communities set tz = 'Asia/Dubai' where id = 'testville62x';
  k := k + 4;

  -- ---------- MA41–MA47 row 14: funnel and penetration values ----------
  for n in 1..10 loop
    insert into jc_homes (community_id, village_key, home_type, number_raw)
    values ('testville62f', 'north', 'villa', n::text) returning id into v_h;
    h := h || v_h;
  end loop;
  insert into jc_home_members (user_id, community_id, home_id, via) values
    (f1, 'testville62f', h[1], 'claim'), (f2, 'testville62f', h[2], 'claim'), (f3, 'testville62f', h[3], 'invite'),
    (f5, 'testville62f', h[4], 'claim');
  insert into jc_pets (community_id, kind, home_id, species, name, created_by, created_at) values
    ('testville62f', 'owned', h[1], 'cat', 'Early', f1, timestamptz '2027-03-10 08:00+00' + interval '6 days 23 hours'),
    ('testville62f', 'owned', h[2], 'cat', 'Late', f2, timestamptz '2027-03-11 08:00+00' + interval '7 days 1 hour');
  insert into jc_events (community_id, slug, title_en, status) values ('testville62f', 'fair', 'Fair', 'live') returning id into v_ev;
  insert into jc_event_entries (event_id, community_id, home_id, created_at)
  values (v_ev, 'testville62f', h[3], timestamptz '2027-03-12 08:00+00' + interval '2 days');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  values (f1, 'testville62f', 'https://fcm.googleapis.com/fcm/send/s62-device-1', repeat('Bx_-', 21) || 'Bx1',
          repeat('Ab-_', 5) || 'Zz', 'en');
  insert into jc_hits (community_id, page, hour, mode, count) values
    ('testville62f', 'landing', '2027-03-05 10:00+00', 'browser', 5),
    ('testville62f', 'landing', '2027-02-28 20:00+00', 'installed', 2),                   -- 1 Mar 00:00 Dubai: March
    ('testville62f', 'landing', '2027-03-31 20:00+00', 'browser', 3),                     -- 1 Apr 00:00 Dubai: April
    ('testville62f', 'events', '2027-03-06 10:00+00', 'installed', 4),
    ('testville62f', 'events', '2027-03-07 10:00+00', 'unknown', 7);
  insert into jc_activity_days (user_id, community_id, day) values (f1, 'testville62f', '2027-03-10');
  -- MA49 the funnel is not final until every March join has had its 7 days: 8 Apr (Dubai) no, 9 Apr yes
  perform jc_metrics_run('2027-04-07 21:00+00');
  if (select frozen from jc_metrics_funnel where community_id = 'testville62f' and month = '2027-03-01') is distinct from false then
    raise exception 'FAIL MA49a funnel final too early'; end if;
  perform jc_metrics_run('2027-04-08 21:00+00');
  if (select frozen from jc_metrics_funnel where community_id = 'testville62f' and month = '2027-03-01') is distinct from true then
    raise exception 'FAIL MA49b funnel not final on 9 Apr'; end if;
  k := k + 2;
  perform jc_metrics_run('2027-04-20 00:00+00');

  execute 'set local role authenticated';
  perform pg_temp.s62_as(ow);
  v := jc_platform_metrics();
  execute 'reset role';
  select x into c from jsonb_array_elements(v -> 'communities') x where x ->> 'id' = 'testville62f';
  -- MA41 penetration: 4 of 10 homes have a member = 40 %
  if (c -> 'homes' ->> 'total')::int <> 10 or (c -> 'homes' ->> 'occupied')::int <> 4
     or (c -> 'homes' ->> 'penetration_pct')::numeric <> 40.0 then raise exception 'FAIL MA41 penetration: %', c -> 'homes'; end if;
  select x into v from jsonb_array_elements(c -> 'funnel') x where x ->> 'month' = '2027-03-01';
  -- MA42 landing page views in March (Dubai): 5 + 2 (the 31 Mar 20:00 UTC hour is April in Dubai)
  if (v ->> 'landing_views')::int <> 7 then raise exception 'FAIL MA42 landing: %', v; end if;
  -- MA43 sign-ups 4 (F5 joined in February), homes claimed 3
  if (v ->> 'signups')::int <> 4 or (v ->> 'homes_claimed')::int <> 3 then raise exception 'FAIL MA43 signups/homes: %', v; end if;
  -- MA44 first action within 7 days: F1 (6 d 23 h) and F3 (home's event sign-up); not F2 (7 d 1 h) nor F4
  if (v ->> 'acted_7d')::int <> 2 then raise exception 'FAIL MA44 acted_7d: %', v; end if;
  -- MA45 notifications on: F1
  if (v ->> 'push_on')::int <> 1 then raise exception 'FAIL MA45 push_on: %', v; end if;
  -- MA46 installed share: installed 6 (2 + 4) of installed + browser 11 (unknown left out) = 54.5 %
  if (v ->> 'installed_views')::int <> 6 or (v ->> 'browser_views')::int <> 5
     or (v ->> 'installed_share_pct')::numeric <> 54.5 then raise exception 'FAIL MA46 installed: %', v; end if;
  -- MA47 stored by the nightly run and final (every March join has had its 7 days by 20 Apr)
  if not exists (select 1 from jc_metrics_funnel where community_id = 'testville62f' and month = '2027-03-01'
                  and signups = 4 and acted_7d = 2 and frozen) then raise exception 'FAIL MA47 stored funnel'; end if;
  k := k + 7;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's62_met_activity: % checks passed', k;
end
$t$;
