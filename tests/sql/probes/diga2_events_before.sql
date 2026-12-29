-- DIG-a2 row 12, part 1: events from BEFORE 20261229170000. Run around its migration, on the copy: docs/rehearsals.md.
insert into auth.users (id, email, created_at) select ('00000000-0000-4000-8000-00000000890' || i)::uuid, 'u' || i || '@s89.test', now() from generate_series(1, 2) i;
insert into public.jc_communities (id, name_en, map_lat, map_lng, digest_on, modules) values ('testville89', 'Testville 89', 24.53, 54.43, true, '{"events": {"enabled": true}}');
insert into public.jc_villages (community_id, key, name_en) values ('testville89', 'north', 'North');
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000000890' || i)::uuid, 'testville89' from generate_series(1, 2) i;
insert into public.jc_homes (id, community_id, village_key, home_type, number_raw) values ('00000000-0000-4000-9000-000000008901', 'testville89', 'north', 'villa', 'S89-1');
insert into public.jc_home_members (user_id, community_id, home_id, via) values ('00000000-0000-4000-8000-000000008901', 'testville89', '00000000-0000-4000-9000-000000008901', 'claim');
insert into public.jc_module_admins (user_id, community_id, scope) values ('00000000-0000-4000-8000-000000008902', 'testville89', 'community');
insert into public.jc_digest_prefs (user_id, community_id, how, lang, link_code, confirmed_at, confirmed_fp)
select u.id, 'testville89', 'daily', 'en', md5('s89'), now(), jc_private.digest_fp(u.id, u.email) from auth.users u where u.id = '00000000-0000-4000-8000-000000008901';
insert into public.jc_events (community_id, slug, title_en, starts_at, kind, venue_name_en, venue_lat, venue_lng, status, archived_at, signups_open, coming_soon, created_at)
select 'testville89', x.slug, x.slug, now() + interval '9 days', 'venue', 'Lawn', 24.5, 54.4, x.status, x.closed, x.is_open, x.soon, now() - interval '20 days'
  from (values ('draft', 'draft', null::timestamptz, true, false), ('open', 'live', null, true, false), ('paused', 'live', null, false, false), ('soon', 'live', null, false, true), ('closed', 'archived', now(), false, false)) x(slug, status, closed, is_open, soon);
create temp table diga2_before as select e.id, to_jsonb(e) as was from public.jc_events e;
