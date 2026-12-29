-- DIG-a4 row 5, part 1: readers who confirmed Weekly before the migration get a day, in the order they confirmed. Not part of the suite:
--   tests/sql/rehearse.sh --before tests/sql/probes/diga4_days_before.sql --after tests/sql/probes/diga4_days_after.sql supabase/commons/migrations/20261229230000_diga4_digest_run.sql
-- Nine weekly readers (the higher the number, the earlier they confirmed), one daily, one who never confirmed.
insert into public.jc_communities (id, name_en, map_lat, map_lng, tz) values ('testville96', 'Testville 96', 24.53, 54.43, 'Asia/Dubai');
insert into auth.users (id, email, created_at) select ('00000000-0000-4000-8000-0000000960' || lpad(i::text, 2, '0'))::uuid, 'u' || i || '@s96.test', now() from generate_series(1, 11) i;
insert into public.jc_accounts (user_id, community_id, display_name) select id, 'testville96', 'Person' from auth.users where email like '%@s96.test';
insert into public.jc_digest_prefs (user_id, community_id, how, lang, link_code, confirmed_at, confirmed_fp)
select u.id, 'testville96', case when i = 10 then 'daily' else 'weekly' end, 'en', md5(u.id::text), case when i < 11 then now() - i * interval '1 day' end, case when i < 11 then jc_private.digest_fp(u.id, u.email) end
  from generate_series(1, 11) i join auth.users u on u.email = 'u' || i || '@s96.test';
