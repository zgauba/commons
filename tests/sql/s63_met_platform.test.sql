-- MET-a — module snapshots, installed vs browser visits, growth sources, the owner-only platform metrics.
-- Contract docs/plans/MET-contract.md: row 5 MA21–MA25 · row 6 MA26–MA30 · row 7 MA31–MA35 · row 8 MA36–MA40.
-- Each fails on the code live before MET-a (7 snapshot modules, no jc_hit_v2 / jc_join_source_note /
-- jc_platform_metrics, 'bookings' refused by jc_hits).
-- Own communities testville63 and testville63b (marked metrics_exclude here): never a real one.

do $t$
declare
  u1 uuid := '00000000-0000-4000-8000-000000006301';  -- member, home 1, push on (2 devices)
  u2 uuid := '00000000-0000-4000-8000-000000006302';  -- member, home 2 via invite
  u3 uuid := '00000000-0000-4000-8000-000000006303';  -- new member: notes a source
  u4 uuid := '00000000-0000-4000-8000-000000006304';  -- joined exactly 24 h ago: too late to note
  ad uuid := '00000000-0000-4000-8000-000000006305';  -- community admin (not the owner)
  ow uuid := '00000000-0000-4000-8000-000000006306';  -- platform owner (rolled back)
  nm uuid := '00000000-0000-4000-8000-000000006307';  -- signed in, no account
  ub uuid := '00000000-0000-4000-8000-000000006308';  -- member of testville63b
  v_at timestamptz := date_trunc('hour', now()) + interval '10 minutes';
  v_bucket timestamptz := date_trunc('hour', now());
  h1 uuid; h2 uuid; h3 uuid; l1 uuid := gen_random_uuid(); l2 uuid := gen_random_uuid(); l3 uuid := gen_random_uuid();
  lb uuid := gen_random_uuid(); lb2 uuid := gen_random_uuid();
  v jsonb; c jsonb; k int := 0; n int; msg text; m date; s1 text; s2 text;
begin
  execute $f$create function pg_temp.s63_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s63_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s63_as(uuid), pg_temp.s63_err(text) to authenticated, anon';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (u1, 'u1@s63.test'), (u2, 'u2@s63.test'), (u3, 'u3@s63.test'),
    (u4, 'u4@s63.test'), (ad, 'ad@s63.test'), (ow, 'ow@s63.test'), (nm, 'nm@s63.test'), (ub, 'ub@s63.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
    ('testville63', 'Testville 63', 24.53, 54.43, 'Asia/Dubai',
     '{"marketplace": {"enabled": true}, "borrow": {"enabled": true}, "community": {"enabled": false}}'),
    ('testville63b', 'Testville 63b', 24.53, 54.43, 'Asia/Dubai', '{}');
  update jc_communities set metrics_exclude = true where id = 'testville63b';
  insert into jc_villages (community_id, key, name_en) values ('testville63', 'north', 'North'), ('testville63b', 'north', 'North');
  insert into jc_accounts (user_id, community_id, joined_at) values
    (u1, 'testville63', now() - interval '40 days'), (u2, 'testville63', now() - interval '40 days'),
    (u3, 'testville63', now() - interval '1 hour'), (u4, 'testville63', now() - interval '24 hours'),
    (ad, 'testville63', now() - interval '40 days'), (ub, 'testville63b', now() - interval '40 days');
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville63', 'north', 'villa', '1') returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville63', 'north', 'villa', '2') returning id into h2;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville63', 'north', 'villa', '3') returning id into h3;
  insert into jc_homes (community_id, village_key, home_type, number_raw)
  select 'testville63b', 'north', 'villa', g::text from generate_series(1, 5) g;
  insert into jc_home_members (user_id, community_id, home_id, via) values
    (u1, 'testville63', h1, 'claim'), (u2, 'testville63', h2, 'invite');
  insert into jc_module_admins (user_id, community_id, scope) values (ad, 'testville63', 'community');
  insert into jc_platform_owners (user_id) values (ow);

  -- module fixtures
  insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, price_aed, contact, state,
                                  expires_at, closed_at, created_at) values
    (l1, 'testville63', u1, h1, 'sale', 'other', 'Lamp', 10, '+971500000001', 'open', v_at + interval '20 days', null, v_at - interval '2 hours'),
    (l2, 'testville63', u1, h1, 'free', 'other', 'Books', null, '+971500000001', 'open', v_at + interval '20 days', null, v_at - interval '3 days'),
    (l3, 'testville63', u1, h1, 'free', 'other', 'Chair', null, null, 'given', v_at + interval '20 days', v_at - interval '1 day', v_at - interval '5 days');
  insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, contact, state,
                                  expires_at, lending_until, created_at) values
    (lb, 'testville63', u2, h2, 'borrow', 'tools_garden', 'Drill', '+971500000002', 'open', null, v_at + interval '60 days', v_at - interval '3 days'),
    (lb2, 'testville63', u2, h2, 'borrow', 'tools_garden', 'Ladder', '+971500000002', 'open', null, v_at + interval '60 days', v_at - interval '3 days');
  insert into jc_market_loans (id, listing_id, community_id, borrower, state, requested_at, decided_at, returned_at) values
    (gen_random_uuid(), lb, 'testville63', u1, 'requested', v_at - interval '1 hour', null, null),
    (gen_random_uuid(), lb2, 'testville63', u1, 'active', v_at - interval '2 days', v_at - interval '2 days', null),
    (gen_random_uuid(), lb, 'testville63', u1, 'returned', v_at - interval '9 days', v_at - interval '9 days', v_at - interval '3 days'),
    (gen_random_uuid(), lb, 'testville63', u1, 'returned', v_at - interval '30 days', v_at - interval '30 days', v_at - interval '20 days');
  insert into jc_info_pages (community_id, title_en, hidden, updated_at) values
    ('testville63', 'Gym hours', false, v_at - interval '2 days'),
    ('testville63', 'Pool', false, v_at - interval '20 days'),
    ('testville63', 'Draft', true, v_at - interval '1 day');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values
    (u1, 'testville63', 'https://fcm.googleapis.com/fcm/send/s63-device-1', repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en'),
    (u1, 'testville63', 'https://fcm.googleapis.com/fcm/send/s63-device-2', repeat('Qz9_', 21) || 'Qz9', repeat('Yy0-', 5) || 'Yy', 'en'),
    (u2, 'testville63', 'https://fcm.googleapis.com/fcm/send/s63-device-3', repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'ar');
  insert into jc_home_invites (community_id, home_id, token_hash, created_by, created_at, expires_at, used_by, used_at) values
    ('testville63', h1, 's63-token-1', u1, v_at - interval '2 hours', v_at + interval '70 hours', null, null),
    ('testville63', h1, 's63-token-2', u1, v_at - interval '3 hours', v_at + interval '69 hours', u2, v_at - interval '1 hour'),
    ('testville63', h1, 's63-token-3', u1, v_at - interval '5 days', v_at - interval '2 days', null, null);

  -- ---------- MA21–MA25 row 5: 12 rows per community per hour, each module counted ----------
  -- (the traffic row reads the hour before the bucket)
  insert into jc_hits (community_id, page, hour, mode, count) values
    ('testville63', 'events', v_bucket - interval '1 hour', 'browser', 3),
    ('testville63', 'events', v_bucket - interval '1 hour', 'installed', 2),
    ('testville63', 'events', v_bucket - interval '1 hour', 'unknown', 1),
    ('testville63', 'landing', v_bucket - interval '1 hour', 'browser', 4);
  n := jc_snapshot_run(v_at);
  if n <> 12 * (select count(*) from jc_communities) then raise exception 'FAIL MA21a returned %', n; end if;
  if (select array_agg(module order by module) from jc_snapshots where community_id = 'testville63' and bucket = v_bucket)
     <> array['accounts', 'bookings', 'borrow', 'cats', 'community', 'events', 'homes', 'invites', 'market', 'pets', 'push', 'traffic'] then
    raise exception 'FAIL MA21b modules: %', (select array_agg(module) from jc_snapshots where community_id = 'testville63' and bucket = v_bucket); end if;
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'market' and bucket = v_bucket);
  if v <> '{"enabled": true, "open_sale": 1, "open_free": 1, "open_borrow": 2, "created_24h": 1}'::jsonb then
    raise exception 'FAIL MA22 market: %', v; end if;
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'borrow' and bucket = v_bucket);
  if v <> '{"enabled": true, "requested": 1, "active": 1, "returned_7d": 1}'::jsonb then raise exception 'FAIL MA23 borrow: %', v; end if;
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'community' and bucket = v_bucket);
  if v <> '{"enabled": false, "pages": 2, "updated_7d": 1}'::jsonb then raise exception 'FAIL MA24a community: %', v; end if;
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'push' and bucket = v_bucket);
  if v <> '{"devices": 3, "accounts_on": 2}'::jsonb then raise exception 'FAIL MA24b push: %', v; end if;
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'invites' and bucket = v_bucket);
  if v <> '{"created_24h": 2, "used_24h": 1, "open": 1, "homes_via_invite": 1}'::jsonb then raise exception 'FAIL MA24c invites: %', v; end if;
  -- MA25 the existing rows keep their keys; traffic sums every mode per page and adds the mode totals
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'homes' and bucket = v_bucket);
  if (select array_agg(x order by x) from jsonb_object_keys(v) x) <> array['by_village', 'occupied', 'pinned', 'total']
     or (v ->> 'total')::int <> 3 or (v ->> 'occupied')::int <> 2 then raise exception 'FAIL MA25a homes: %', v; end if;
  v := (select metrics from jc_snapshots where community_id = 'testville63' and module = 'traffic' and bucket = v_bucket);
  if v -> 'pages' <> '{"events": 6, "landing": 4}'::jsonb or v -> 'modes' <> '{"browser": 7, "installed": 2, "unknown": 1}'::jsonb then
    raise exception 'FAIL MA25b traffic: %', v; end if;
  k := k + 7;

  -- ---------- MA26–MA30 row 6: visits by mode; jc_hit unchanged; bookings counted ----------
  execute 'set local role anon';
  perform jc_hit_v2('testville63', 'pets', true);
  perform jc_hit_v2('testville63', 'pets', true);
  perform jc_hit_v2('testville63', 'pets', false);
  perform jc_hit('testville63', 'pets');
  perform jc_hit('testville63', 'bookings');
  perform jc_hit_v2('testville63', 'bookings', false);
  msg := pg_temp.s63_err($q$select jc_hit_v2('testville63', 'nowhere', true)$q$);
  execute 'reset role';
  -- MA26 installed and browser land in separate rows of the same page × hour
  if (select string_agg(mode || '=' || count, ',' order by mode) from jc_hits
       where community_id = 'testville63' and page = 'pets' and hour = date_trunc('hour', now())) <> 'browser=1,installed=2,unknown=1' then
    raise exception 'FAIL MA26 pets modes: %', (select string_agg(mode || '=' || count, ',') from jc_hits
       where community_id = 'testville63' and page = 'pets'); end if;
  -- MA27 jc_hit keeps its signature (one, no overload) and counts as 'unknown'
  if (select array_agg(pg_get_function_identity_arguments(oid)) from pg_proc
       where proname = 'jc_hit' and pronamespace = 'public'::regnamespace) <> array['p_community text, p_page text'] then
    raise exception 'FAIL MA27 jc_hit signature changed'; end if;
  -- MA28 'bookings' is accepted (it was refused before MET), by both
  if (select sum(count) from jc_hits where community_id = 'testville63' and page = 'bookings') <> 2 then
    raise exception 'FAIL MA28 bookings hits'; end if;
  -- MA29 an unknown page is still refused
  if msg is distinct from 'BAD_PAGE' then raise exception 'FAIL MA29 bad page: %', msg; end if;
  -- MA30 anon may call jc_hit_v2 but not read jc_hits
  execute 'set local role anon';
  msg := pg_temp.s63_err('select count(*) from public.jc_hits');
  execute 'reset role';
  if msg not like 'permission denied%' then raise exception 'FAIL MA30 anon read jc_hits: %', msg; end if;
  k := k + 5;

  -- ---------- MA31–MA35 row 7: how new members arrived, totals only ----------
  m := date_trunc('month', jc_private.metrics_day('testville63', now() - interval '1 hour'))::date;
  execute 'set local role authenticated';
  perform pg_temp.s63_as(u3);
  perform jc_join_source_note('whatsapp');
  s1 := pg_temp.s63_err($q$select jc_join_source_note('whatsapp')$q$);                  -- 2nd call
  s2 := pg_temp.s63_err($q$select jc_join_source_note('facebook')$q$);
  perform pg_temp.s63_as(u4);
  msg := pg_temp.s63_err($q$select jc_join_source_note('direct')$q$);
  execute 'reset role';
  -- MA31 one count for the join month
  if (select count from jc_join_sources where community_id = 'testville63' and month = m and source = 'whatsapp') <> 1 then
    raise exception 'FAIL MA31 count: %', (select jsonb_agg(row_to_json(s)) from jc_join_sources s where community_id = 'testville63'); end if;
  -- MA32 a second call by the same account adds nothing
  if s1 is distinct from 'RATE_LIMITED' then raise exception 'FAIL MA32 second call: %', s1; end if;
  -- MA33 a bad value and a member who joined over 24 h ago are refused
  if s2 is distinct from 'BAD_SOURCE' or msg is distinct from 'TOO_LATE' then raise exception 'FAIL MA33: % / %', s2, msg; end if;
  -- MA34 non-member and anon refused
  execute 'set local role authenticated';
  perform pg_temp.s63_as(nm);
  msg := pg_temp.s63_err($q$select jc_join_source_note('direct')$q$);
  execute 'reset role';
  if msg is distinct from 'NOT_MEMBER' then raise exception 'FAIL MA34a non-member: %', msg; end if;
  execute 'set local role anon';
  msg := pg_temp.s63_err($q$select jc_join_source_note('direct')$q$);
  execute 'reset role';
  if msg not like 'permission denied%' then raise exception 'FAIL MA34b anon: %', msg; end if;
  if (select sum(count) from jc_join_sources where community_id = 'testville63') <> 1 then raise exception 'FAIL MA34c totals moved'; end if;
  -- MA35 no account column
  if (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
       where table_schema = 'public' and table_name = 'jc_join_sources') <> array['community_id', 'month', 'source', 'count'] then
    raise exception 'FAIL MA35 columns'; end if;
  k := k + 5;

  -- ---------- MA36–MA40 row 8: owner only; counts only ----------
  execute 'set local role authenticated';
  perform pg_temp.s63_as(ad);
  msg := pg_temp.s63_err('select jc_platform_metrics()');
  execute 'reset role';
  -- MA36 a community admin is refused
  if msg is distinct from 'NOT_OWNER' then raise exception 'FAIL MA36 admin: %', msg; end if;
  execute 'set local role anon';
  msg := pg_temp.s63_err('select jc_platform_metrics()');
  execute 'reset role';
  -- MA37 anon is refused
  if msg not like 'permission denied%' then raise exception 'FAIL MA37 anon: %', msg; end if;
  execute 'set local role authenticated';
  perform pg_temp.s63_as(ow);
  v := jc_platform_metrics();
  execute 'reset role';
  -- MA38 the owner gets every section for a community
  select x into c from jsonb_array_elements(v -> 'communities') x where x ->> 'id' = 'testville63';
  if c is null or not (c ?& array['homes', 'accounts', 'active', 'cohorts', 'funnel', 'sources', 'modules', 'traffic_30d'])
     or (c ->> 'accounts')::int <> 5 or (c -> 'homes' ->> 'penetration_pct')::numeric <> 66.7
     or (c -> 'modules' -> 'market' ->> 'open_sale')::int <> 1 or (c ->> 'homes_via_invite')::int <> 1
     or (c -> 'traffic_30d' -> 'modes' ->> 'installed')::int <> 4 then
    raise exception 'FAIL MA38 community: %', c; end if;
  -- MA39 no key anywhere names a person or a home ('home' alone is the Home page's visit count, so not listed)
  with recursive walk(j) as (select v union all
    select ch.value from walk w, lateral (
      select e.value from jsonb_each(case when jsonb_typeof(w.j) = 'object' then w.j else '{}' end) e
      union all
      select a.value from jsonb_array_elements(case when jsonb_typeof(w.j) = 'array' then w.j else '[]' end) a) ch)
  select count(*), string_agg(key, ',') into n, msg from walk w, jsonb_object_keys(case when jsonb_typeof(w.j) = 'object' then w.j else '{}' end) key
   where key in ('user_id', 'email', 'name', 'display_name', 'home_id', 'home_label', 'poster', 'borrower', 'created_by', 'endpoint');
  if n <> 0 then raise exception 'FAIL MA39 % person keys in the output: %', n, msg; end if;
  if v::text ~ '00000000-0000-4000-8000-0000000063' then raise exception 'FAIL MA39b an account id in the output'; end if;
  -- MA40 the platform total leaves out communities marked metrics_exclude (testville63b's 5 homes)
  if (v -> 'total' ->> 'homes')::int <> (select count(*) from jc_homes h join jc_communities cc on cc.id = h.community_id
                                          where not cc.metrics_exclude)
     or (v -> 'total' ->> 'homes')::int = (select count(*) from jc_homes)
     or (v -> 'total' ->> 'accounts')::int <> (select count(*) from jc_accounts a join jc_communities cc on cc.id = a.community_id
                                              where not cc.metrics_exclude)
     or not ((select x from jsonb_array_elements(v -> 'communities') x where x ->> 'id' = 'testville63b') ->> 'excluded')::boolean then
    raise exception 'FAIL MA40 total: %', v -> 'total'; end if;
  k := k + 5;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's63_met_platform: % checks passed', k;
end
$t$;
