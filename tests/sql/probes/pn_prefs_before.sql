-- PN row 13, part 1: people who chose BEFORE 20261226140000. Run with
--   tests/sql/rehearse.sh --before <this file> --after tests/sql/probes/pn_prefs_after.sql supabase/commons/migrations/20261226140000_pn_parcel_alert.sql
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000819' || i)::uuid, 'u' || i || '@s81z.test' from generate_series(1, 4) i;
insert into public.jc_communities (id, name_en, map_lat, map_lng) values ('testville81z', 'Testville 81z', 24.53, 54.43);
insert into public.jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000000819' || i)::uuid, 'testville81z' from generate_series(1, 4) i;
insert into public.jc_push_prefs (user_id, kinds) values
  ('00000000-0000-4000-8000-000000008191', '{event_starting}'),                                          -- some off
  ('00000000-0000-4000-8000-000000008192', '{event_open,event_changed,event_starting,event_todo}'),      -- all on
  ('00000000-0000-4000-8000-000000008193', '{}'),                                                        -- all off
  ('00000000-0000-4000-8000-000000008194', '{event_open}');                                              -- no device
insert into public.jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
select ('00000000-0000-4000-8000-00000000819' || i)::uuid, 'testville81z', 'https://fcm.googleapis.com/fcm/send/s81z-' || i,
       repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from generate_series(1, 3) i;
