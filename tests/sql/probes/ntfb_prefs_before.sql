-- NTF-b row 8, part 1: people who chose BEFORE 20261227120000. It ran
-- around its migration (live since 2026-12-26); how such probes run now: docs/rehearsals.md.
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000830' || i)::uuid, 'u' || i || '@s83.test' from generate_series(1, 4) i;
insert into public.jc_communities (id, name_en, map_lat, map_lng) values ('testville83', 'Testville 83', 24.53, 54.43);
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000000830' || i)::uuid, 'testville83' from generate_series(1, 4) i;
insert into public.jc_push_prefs (user_id, kinds) values
  ('00000000-0000-4000-8000-000000008301', '{event_starting}'),                                          -- some off
  ('00000000-0000-4000-8000-000000008302', '{event_open,event_changed,event_starting,event_todo}'),      -- all on
  ('00000000-0000-4000-8000-000000008303', '{}'),                                                        -- all off
  ('00000000-0000-4000-8000-000000008304', '{event_open}');                                              -- no device
insert into public.jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
select ('00000000-0000-4000-8000-00000000830' || i)::uuid, 'testville83', 'https://fcm.googleapis.com/fcm/send/s83-' || i,
       repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from generate_series(1, 3) i;
