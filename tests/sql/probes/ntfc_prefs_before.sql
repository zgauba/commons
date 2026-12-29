-- NTF-c row 11, part 1: people who chose BEFORE 20261228150000. Run
-- around its migration, on the copy: docs/rehearsals.md.
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000850' || i)::uuid, 'u' || i || '@s85.test' from generate_series(1, 8) i;
insert into public.jc_communities (id, name_en, map_lat, map_lng) values ('testville85', 'Testville 85', 24.53, 54.43);
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000000850' || i)::uuid, 'testville85' from generate_series(1, 8) i;
insert into public.jc_module_admins (user_id, community_id, scope) values
  ('00000000-0000-4000-8000-000000008502', 'testville85', 'cats'),
  ('00000000-0000-4000-8000-000000008503', 'testville85', 'cats_vol'),
  ('00000000-0000-4000-8000-000000008504', 'testville85', 'community'),
  ('00000000-0000-4000-8000-000000008505', 'testville85', 'pets'),
  ('00000000-0000-4000-8000-000000008506', 'testville85', 'community'),
  ('00000000-0000-4000-8000-000000008507', 'testville85', 'community');
insert into public.jc_push_prefs (user_id, kinds) values
  ('00000000-0000-4000-8000-000000008501', '{event_starting}'),           -- a resident, some off
  ('00000000-0000-4000-8000-000000008502', '{event_open,borrow_due}'),    -- coordinator
  ('00000000-0000-4000-8000-000000008503', '{pet_missing}'),              -- volunteer
  ('00000000-0000-4000-8000-000000008504', '{event_open}'),               -- community admin, organizer to-dos off
  ('00000000-0000-4000-8000-000000008505', '{event_open}'),               -- another section's organizer
  ('00000000-0000-4000-8000-000000008506', '{}'),                         -- all off
  ('00000000-0000-4000-8000-000000008507', '{event_open}');               -- no device
insert into public.jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
select ('00000000-0000-4000-8000-00000000850' || i)::uuid, 'testville85', 'https://fcm.googleapis.com/fcm/send/s85-' || i,
       repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from unnest(array[1, 2, 3, 4, 5, 6, 8]) i;
