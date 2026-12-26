-- NTF-a row 8, part 1: people who chose BEFORE 20261226130000. Run once, in a rehearsal that rolls back:
--   begin; + this file + the migration + ntfa_prefs_after.sql + zz_finish.sql  (01_fixtures.sql before this file)
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000810' || i)::uuid, 'u' || i || '@s81.test' from generate_series(1, 4) i;
insert into public.jc_communities (id, name_en, map_lat, map_lng) values ('testville81', 'Testville 81', 24.53, 54.43);
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000000810' || i)::uuid, 'testville81' from generate_series(1, 4) i;
insert into public.jc_push_prefs (user_id, kinds) values
  ('00000000-0000-4000-8000-000000008101', '{event_starting}'),                                          -- some off
  ('00000000-0000-4000-8000-000000008102', '{event_open,event_changed,event_starting,event_todo}'),      -- all on
  ('00000000-0000-4000-8000-000000008103', '{}'),                                                        -- all off
  ('00000000-0000-4000-8000-000000008104', '{event_open}');                                              -- no device
insert into public.jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
select ('00000000-0000-4000-8000-00000000810' || i)::uuid, 'testville81', 'https://fcm.googleapis.com/fcm/send/s81-' || i,
       repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from generate_series(1, 3) i;
