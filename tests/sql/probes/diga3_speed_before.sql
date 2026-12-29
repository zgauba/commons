-- DIG-a3 row 15, part 1: how long does it take to build the digests of 1,000 readers? Not part of the suite: a busy computer must not fail
-- other work. On its own, on the copy (it runs next to the suite, so nothing else should be running there); the lines with TIME are the result:
--   tests/sql/rehearse.sh --before tests/sql/probes/diga3_speed_before.sql --after tests/sql/probes/diga3_speed_after.sql supabase/commons/migrations/20261229200000_diga3_digest_stops.sql
-- One community, testville90: 1,000 readers in 600 homes, 60 live events, 2,000 bookings, 600 pets, 2,000 listings, 600 loans, 300 cats, 5,000 notices.
create function pg_temp.d3_u(i int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-00009000' || lpad(i::text, 4, '0'))::uuid $$;
create function pg_temp.d3_h(i int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-9000-00009000' || lpad(i::text, 4, '0'))::uuid $$;
insert into public.jc_communities (id, name_en, map_lat, map_lng, tz, digest_on, modules) values ('testville90', 'Testville 90', 24.53, 54.43, 'Asia/Dubai', true,
  '{"events":{"enabled":true},"bookings":{"enabled":true},"pets":{"enabled":true},"marketplace":{"enabled":true},"borrow":{"enabled":true},"cats":{"enabled":true},"community":{"enabled":true}}');
insert into public.jc_villages (community_id, key, name_en) values ('testville90', 'north', 'North');
insert into auth.users (id, email, created_at) select pg_temp.d3_u(i), 'u' || i || '@s90.test', now() from generate_series(1, 1000) i;
insert into public.jc_accounts (user_id, community_id, display_name) select pg_temp.d3_u(i), 'testville90', 'Person ' || i from generate_series(1, 1000) i;
insert into public.jc_homes (id, community_id, village_key, home_type, number_raw, lat, lng, flags) select pg_temp.d3_h(i), 'testville90', 'north', 'villa', 'S90-' || i, 24.518, 54.418, '{"pin_far": true}' from generate_series(1, 600) i;
insert into public.jc_home_members (user_id, community_id, home_id, via, joined_at)
select pg_temp.d3_u(i), 'testville90', pg_temp.d3_h((i - 1) % 600 + 1), case when i > 600 then 'invite' else 'claim' end, now() - case when i > 600 then interval '3 days' else interval '60 days' end from generate_series(1, 1000) i;
-- 5 community admins, 5 of each other role, 30 Cats volunteers on a station
insert into public.jc_module_admins (user_id, community_id, scope) select pg_temp.d3_u(i), 'testville90', (array['community', 'cats', 'events', 'bookings', 'marketplace', 'pets'])[(i - 1) / 5 + 1] from generate_series(1, 30) i;
insert into public.jc_module_admins (user_id, community_id, scope) select pg_temp.d3_u(i), 'testville90', 'cats_vol' from generate_series(31, 60) i;
insert into public.jc_events (community_id, slug, title_en, starts_at, status, signups_open, kind, venue_name_en, venue_lat, venue_lng, signups_opened_at, time_changed_at)
select 'testville90', 'e' || i, 'Event ' || i, now() + i * interval '6 hours', 'live', true, 'venue', 'Lawn', 24.5, 54.4, now() - i * interval '5 hours', case when i % 5 = 0 then now() - interval '1 day' end from generate_series(1, 60) i;
insert into public.jc_event_entries (event_id, community_id, home_id, status, created_at)
select e.id, 'testville90', pg_temp.d3_h(i), 'in', now() - interval '9 days' from public.jc_events e, generate_series(1, 600) i where e.community_id = 'testville90' and (i + substr(e.slug, 2)::int) % 6 = 0;
insert into public.jc_facilities (community_id, kind, name_en, lat, lng, status) select 'testville90', 'tennis', 'Court ' || i, 24.5, 54.4, 'published' from generate_series(1, 10) i;
insert into public.jc_bookings (community_id, facility_id, home_id, booked_by, starts_at, ends_at, status, cancelled_at, cancel_reason, created_at)
select 'testville90', f.id, pg_temp.d3_h(h), pg_temp.d3_u(h), t, t + interval '1 hour', case when i % 10 = 0 then 'cancelled' else 'booked' end, case when i % 10 = 0 then now() - interval '1 day' end, case when i % 10 = 0 then 'Rain' end, now() - interval '9 days'
  from (select id, row_number() over (order by name_en)::int as n from public.jc_facilities where community_id = 'testville90') f, generate_series(1, 200) i,
       lateral (select (f.n * 200 + i) % 600 + 1 as h, date_trunc('hour', now()) + (i - 20) * interval '1 hour' as t) x;
insert into public.jc_pets (community_id, kind, home_id, species, name, status, missing, missing_since, found_at, created_by)
select 'testville90', 'owned', pg_temp.d3_h(i), 'cat', 'Pet ' || i, 'active', i % 60 = 0, case when i % 60 = 0 then now() - interval '2 days' end, case when i % 60 = 1 then now() - interval '2 days' end, pg_temp.d3_u(i) from generate_series(1, 600) i;
insert into public.jc_pet_sightings (community_id, pet_id, reporter, lat, lng, seen_at) select 'testville90', p.id, pg_temp.d3_u(g), 24.5, 54.4, now() - g * interval '3 hours' from public.jc_pets p, generate_series(1, 10) g where p.community_id = 'testville90' and p.missing;
-- 1,300 to sell or give away, 700 to borrow with 600 loans
insert into public.jc_market_listings (id, community_id, poster, home_id, kind, category, title, contact, state, expires_at, lending_until, created_at)
select ('00000000-0000-4000-a000-00009000' || lpad(i::text, 4, '0'))::uuid, 'testville90', pg_temp.d3_u((i * 7) % 1000 + 1), pg_temp.d3_h((i * 7) % 600 + 1), case when i > 1300 then 'borrow' else 'free' end, 'other', 'Thing ' || i, '+971500000090', 'open',
       case when i <= 1300 then now() + interval '30 days' end, case when i > 1300 then now() + (i % 40 - 5) * interval '1 day' end, now() - (i % 25) * interval '1 day' from generate_series(1, 2000) i;
insert into public.jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, requested_at, decided_at)
select gen_random_uuid(), ('00000000-0000-4000-a000-00009000' || (1300 + i))::uuid, 'testville90', pg_temp.d3_u((i * 11) % 1000 + 1), pg_temp.d3_h((i * 11) % 600 + 1), (array['requested', 'active', 'declined'])[i % 3 + 1],
       case when i % 3 = 1 then current_date + i % 12 - 4 end, now() - interval '5 days', case when i % 3 > 0 then now() - interval '2 days' end from generate_series(1, 600) i;
insert into public.jc_parcel_alerts (community_id, from_home_id, to_home_id, sender, created_at, whatsapp) select 'testville90', pg_temp.d3_h(i), pg_temp.d3_h(601 - i), pg_temp.d3_u(i), now() - interval '1 day', '+971500000090' from generate_series(1, 200) i;
insert into public.jc_cat_areas (community_id, name) values ('testville90', 'Area');
insert into public.jc_cat_stations (community_id, num, area_id, lat, lng) select 'testville90', i, a.id, 24.5, 54.4 from public.jc_cat_areas a, generate_series(1, 30) i where a.community_id = 'testville90';
insert into public.jc_cat_station_people (station_id, user_id, role) select s.id, pg_temp.d3_u(30 + s.num), 'feeder' from public.jc_cat_stations s where s.community_id = 'testville90';
insert into public.jc_cats (community_id, num, name, station_id) select 'testville90', i, 'Cat ' || i, s.id from generate_series(1, 300) i join public.jc_cat_stations s on s.community_id = 'testville90' and s.num = i % 30 + 1;
do $$
declare c record; v uuid;
begin
  for c in select id, num from public.jc_cats where community_id = 'testville90' loop
    insert into public.jc_cat_vet_visits (community_id, visited_on, clinic, done, vaccine, vaccine_name, next_due) values ('testville90', current_date - 100, 'Clinic', '{vaccination}', 'rabies', 'Rabies', current_date + c.num % 40 - 10) returning id into v;
    insert into public.jc_cat_vet_cats (visit_id, cat_id) values (v, c.id);
  end loop;
end $$;
insert into public.jc_stray_reports (id, community_id, reporter, species, note, lat, lng, contact, state, created_at) select gen_random_uuid(), 'testville90', pg_temp.d3_u(i), 'cat', 'Seen', 24.5, 54.4, '+971500000090', 'open', now() - i * interval '1 hour' from generate_series(1, 40) i;
insert into public.jc_market_reports (listing_id, community_id, reporter, reporter_home, reason, created_at) select ('00000000-0000-4000-a000-00009000' || lpad(i::text, 4, '0'))::uuid, 'testville90', pg_temp.d3_u(i), pg_temp.d3_h(i), 'other', now() - interval '1 day' from generate_series(1, 50) i;
alter table public.jc_admin_notices disable trigger user;       -- 5,000 notices at once would each queue phone notifications for minutes; put back below
-- the 5,000 notices: 1,500 people waiting for a full home, 600 pins, 600 who left, 800 events to close, 500 bursts, 1,000 settled
with i as (insert into public.jc_home_invites (community_id, home_id, token_hash, requested_by, created_at) select 'testville90', pg_temp.d3_h(g % 600 + 1), md5('s90' || g), pg_temp.d3_u(g % 1000 + 1), now() - (g % 200) * interval '1 day' from generate_series(1, 1500) g returning id, home_id, created_at)
insert into public.jc_admin_notices (community_id, kind, home_id, detail, created_at) select 'testville90', 'over_cap', home_id, jsonb_build_object('invite_id', id), created_at from i;
insert into public.jc_admin_notices (community_id, kind, home_id, created_at) select 'testville90', k, pg_temp.d3_h(g), now() - (g % 200) * interval '1 day' from unnest(array['pin_flag', 'departure']) k, generate_series(1, 600) g;
insert into public.jc_admin_notices (community_id, kind, detail, created_at, resolved_at)
select 'testville90', case when g <= 800 or g > 1300 then 'event_ended' else 'moderation_spike' end, jsonb_build_object('event_id', g), now() - (g % 200) * interval '1 day', case when g > 1300 then now() end from generate_series(1, 2300) g;
alter table public.jc_admin_notices enable trigger user;
insert into public.jc_digest_prefs (user_id, community_id, how, lang, link_code, confirmed_at, confirmed_fp)
select u.id, 'testville90', 'weekly', 'en', md5(u.id::text), now(), jc_private.digest_fp(u.id, u.email) from auth.users u where u.email like '%@s90.test';
analyze;       -- as autovacuum does on live; the copy has it off

create function pg_temp.d3_time(p_when text) returns void language plpgsql as $$
declare u uuid; t timestamptz; t0 timestamptz; one numeric; worst numeric; total numeric; admin numeric := 0; n int; e text; m text;
begin
  select string_agg(x.k || ' ' || x.c, ', ' order by x.o) into e from (values
    (1, 'readers', (select count(*) from jc_digest_prefs where community_id = 'testville90')), (2, 'homes', (select count(*) from jc_homes where community_id = 'testville90')),
    (3, 'live events', (select count(*) from jc_events where community_id = 'testville90' and status = 'live')), (4, 'bookings', (select count(*) from jc_bookings where community_id = 'testville90')),
    (5, 'pets', (select count(*) from jc_pets where community_id = 'testville90')), (6, 'listings', (select count(*) from jc_market_listings where community_id = 'testville90')),
    (7, 'loans', (select count(*) from jc_market_loans where community_id = 'testville90')), (8, 'cats', (select count(*) from jc_cats where community_id = 'testville90')),
    (9, 'notices', (select count(*) from jc_admin_notices where community_id = 'testville90'))) x(o, k, c);
  if e is distinct from 'readers 1000, homes 600, live events 60, bookings 2000, pets 600, listings 2000, loans 600, cats 300, notices 5000' then raise exception 'FAIL MS1 the made-up community: %', e; end if;
  foreach m in array array['weekly', 'daily'] loop
    update jc_digest_prefs set how = m where community_id = 'testville90';
    worst := 0; n := 0; t0 := clock_timestamp();
    for u in select user_id from jc_digest_prefs where community_id = 'testville90' order by user_id loop
      t := clock_timestamp();
      if jc_private.digest_content(u, null) is not null then n := n + 1; end if;
      one := extract(epoch from clock_timestamp() - t) * 1000; worst := greatest(worst, one);
    end loop;
    total := extract(epoch from clock_timestamp() - t0);
    raise notice 'TIME % the migration, % %: % s for 1,000 (% with something to say), the slowest % ms', p_when, case m when 'daily' then 'first' else 'all' end, m, round(total, 1), n, round(worst);
    if n < 900 or total > 60 or worst > 500 then raise exception 'FAIL MS2 %: % s, the slowest % ms, % with something to say', m, round(total, 1), round(worst), n; end if;
  end loop;
  for i in 1..5 loop
    t := clock_timestamp(); perform jc_private.digest_admins(pg_temp.d3_u(i), 'testville90', '-infinity'); admin := greatest(admin, extract(epoch from clock_timestamp() - t) * 1000);
  end loop;
  raise notice 'TIME % the migration, digest_admins for a community admin: % ms at most', p_when, round(admin, 1);
  if admin > 50 then raise exception 'FAIL MS3 digest_admins takes % ms', round(admin, 1); end if;
end $$;
select pg_temp.d3_time('before');
