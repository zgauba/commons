-- CMP-c1's undo, step 1 of 3: how the database looks before the migration, and rows as they are today.
--   tests/sql/rehearse.sh --before tests/sql/probes/cmpc1_undo_before.sql --after tests/sql/probes/cmpc1_undo_rows.sql \
--     --after tests/sql/rollback/20270102100000_cmp_c1_reports.down.sql --after tests/sql/probes/cmpc1_undo_after.sql <the migration>
create function pg_temp.cmpc1_shape() returns table (what text) language sql set search_path = pg_catalog as $$
  select p.oid::regprocedure::text || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce(p.proacl::text, '')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'jc_private') and p.prokind = 'f'
  union all select c.conrelid::regclass || ' ' || c.conname || ' ' || pg_get_constraintdef(c.oid) from pg_constraint c where c.connamespace = 'public'::regnamespace
  union all select a.attrelid::regclass || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull
    from pg_attribute a join pg_class t on t.oid = a.attrelid where t.relnamespace = 'public'::regnamespace and t.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  union all select indexdef from pg_indexes where schemaname = 'public'
$$;
create temp table cmpc1_shape_before as select what from pg_temp.cmpc1_shape();
insert into public.jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
  ('testvilleu', 'Testville U', 24.53, 54.43, 'Asia/Dubai', '{"bookings": {"enabled": true}, "community": {"enabled": true}}');
insert into public.jc_villages (community_id, key, name_en) values ('testvilleu', 'north', 'North');
insert into public.jc_homes (community_id, village_key, home_type, number_raw) values ('testvilleu', 'north', 'villa', '1');
insert into public.jc_places (community_id, grp, kind, name_en, status) values ('testvilleu', 'parks', 'park', 'Park (sample)', 'open');
insert into public.jc_place_reports (place_id, community_id, home_id, kind)
  select p.id, 'testvilleu', h.id, 'open' from public.jc_places p, public.jc_homes h where p.community_id = 'testvilleu' and h.community_id = 'testvilleu';
-- a home that had answered more than once about a second place (the 30-day limit was per place): day = how long ago
insert into public.jc_places (community_id, grp, kind, name_en, status, status_at) values ('testvilleu', 'parks', 'park', 'Twice (sample)', 'closed_now', now() - interval '170 days');
insert into public.jc_place_reports (place_id, community_id, home_id, kind, note, to_check, created_at)
  select p.id, 'testvilleu', h.id, x.kind, x.note, x.to_check, now() - x.day * interval '1 day' from public.jc_places p, public.jc_homes h,
    (values ('never', null, true, 160), ('temp_closed', null, true, 120), ('open', null, false, 80), ('open', null, false, 40),
            ('details', 'old (sample)', true, 100), ('details', 'new (sample)', true, 60)) x(kind, note, to_check, day)
   where p.community_id = 'testvilleu' and p.name_en = 'Twice (sample)' and h.community_id = 'testvilleu';
