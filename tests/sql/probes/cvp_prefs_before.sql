-- CVP row 6, part 1: people who chose BEFORE 20270107100000. Run
-- around its migration, on the copy: docs/rehearsals.md.
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000010490' || i)::uuid, 'u' || i || '@s1049.test' from generate_series(1, 8) i;
insert into public.jc_communities (id, name_en, map_lat, map_lng) values ('testville1049', 'Testville 1049', 24.53, 54.43);
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000010490' || i)::uuid, 'testville1049' from generate_series(1, 8) i;
insert into public.jc_module_admins (user_id, community_id, scope)
select ('00000000-0000-4000-8000-00000010490' || i)::uuid, 'testville1049', case i when 5 then 'events' when 6 then 'cats' when 8 then 'cats_vol' else 'community' end from generate_series(2, 8) i;
insert into public.jc_push_prefs (user_id, kinds) values
  ('00000000-0000-4000-8000-000000104901', '{event_open}'),                       -- a resident
  ('00000000-0000-4000-8000-000000104902', '{event_open,admin_pin}'),             -- community admin, the other Organizer Tools kinds switched off
  ('00000000-0000-4000-8000-000000104903', '{}'),                                 -- community admin, all off
  ('00000000-0000-4000-8000-000000104904', '{event_open}'),                       -- community admin, no device
  ('00000000-0000-4000-8000-000000104905', '{event_todo}'),                       -- Events organizer
  ('00000000-0000-4000-8000-000000104906', '{cat_report}'),                       -- Cats coordinator
  ('00000000-0000-4000-8000-000000104907', '{event_open,home_member,cat_report,cat_vet_due,cat_incident,admin_pin,admin_left,admin_reports,admin_moderation}'),
  ('00000000-0000-4000-8000-000000104908', '{event_open,cat_report}');            -- Cats volunteer
insert into public.jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
select ('00000000-0000-4000-8000-00000010490' || i)::uuid, 'testville1049', 'https://fcm.googleapis.com/fcm/send/s1049-' || i,
       repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from unnest(array[1, 2, 3, 5, 6, 7, 8]) i;
