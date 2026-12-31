-- CMP-c1: how long the places list takes with 500 places, 20 courts and 2,000 answers from 40 homes. Prints a TIME line.
--   tests/sql/rehearse.sh --before tests/sql/probes/cmpc1_undo_before.sql --after tests/sql/probes/cmpc1_speed_after.sql <the migration>
insert into public.jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
  ('testvilles', 'Testville S', 24.53, 54.43, 'Asia/Dubai', '{"bookings": {"enabled": true}, "community": {"enabled": true}}');
insert into public.jc_villages (community_id, key, name_en) values ('testvilles', 'north', 'North');
insert into auth.users (id, email) select ('00000000-0000-4000-8000-0000000261' || lpad(x::text, 2, '0'))::uuid, x || '@speed.test' from generate_series(1, 40) x;
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-0000000261' || lpad(x::text, 2, '0'))::uuid, 'testvilles' from generate_series(1, 40) x;
insert into public.jc_homes (community_id, village_key, home_type, number_raw) select 'testvilles', 'north', 'villa', x::text from generate_series(1, 40) x;
insert into public.jc_home_members (user_id, community_id, home_id, via, joined_at)
  select ('00000000-0000-4000-8000-0000000261' || lpad(number_raw, 2, '0'))::uuid, 'testvilles', id, 'claim', now() - interval '1 year' from public.jc_homes where community_id = 'testvilles';
insert into public.jc_places (community_id, grp, kind, name_en, status, status_at) select 'testvilles', 'parks', 'park', 'Park ' || x || ' (sample)', 'open', now() - interval '90 days' from generate_series(1, 500) x;
insert into public.jc_facilities (community_id, kind, name_en, status) select 'testvilles', 'tennis', 'Court ' || x || ' (sample)', 'published' from generate_series(1, 20) x;
insert into public.jc_place_reports (place_id, community_id, home_id, kind, created_at)
  select p.id, 'testvilles', h.id, (array['open', 'temp_closed', 'not_open'])[1 + h.n % 3], now() - h.n * interval '1 day'
    from (select id, row_number() over (order by id) n from public.jc_places where community_id = 'testvilles') p
    join (select id, number_raw::int n from public.jc_homes where community_id = 'testvilles') h on (h.n + p.n) % 10 = 0;
do $$
declare t timestamptz; ms numeric[] := '{}'; v jsonb; i int;
begin
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-000000026101", "role": "authenticated"}', true);
  for i in 1..5 loop
    t := clock_timestamp(); v := public.jc_places_list(); ms := ms || round(extract(epoch from clock_timestamp() - t) * 1000);
  end loop;
  if jsonb_array_length(v) <> 520 or (select count(*) from public.jc_place_reports where community_id = 'testvilles') <> 2000
     or (select sum((x ->> 'open_count')::int + (x ->> 'closed_count')::int + (x ->> 'notopen_count')::int) from jsonb_array_elements(v) x) <> 2000 then
    raise exception 'FAIL CMP-c1 speed: not the rows expected'; end if;
  raise notice 'TIME jc_places_list, 520 rows and 2,000 answers, five times: % ms', ms;
end $$;
