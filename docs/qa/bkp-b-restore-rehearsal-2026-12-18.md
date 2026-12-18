# BKP-b restore rehearsal — 2026-12-18

Contract row 4 (docs/plans/BKP-b-contract.md). Backup `20261218T105044Z` (taken by the real job as `commonsbackup`)
restored on the Mac mini into a throwaway Postgres 17.12, socket-only, deleted afterwards, by
`ops/backup/restore-rehearsal.sh`. Live counts read with the same query through the Supabase connector at about
11:00 UTC, 9 minutes after the dump; no table changed in between (every row equal).

Stand-ins created first (a bare Postgres lacks Supabase's own schemas; a new Supabase project has the real ones):
roles anon, authenticated, service_role, supabase_storage_admin, jc_backup_reader; `auth.uid/role/jwt()`;
`auth.users` / `auth.identities` as id + exported record, loaded from accounts.csv BEFORE the dump;
pgcrypto in `extensions`; `storage.buckettype` and two storage trigger functions.

## Row counts: 67 tables, all equal

| Table | Live | Restored | |
|---|---|---|---|
| auth.identities | 10 | 10 | = |
| auth.users | 11 | 11 | = |
| public.jc_accounts | 11 | 11 | = |
| public.jc_activity_days | 0 | 0 | = |
| public.jc_admin_grants | 1 | 1 | = |
| public.jc_admin_log | 85 | 85 | = |
| public.jc_admin_notices | 5 | 5 | = |
| public.jc_booking_blocks | 1 | 1 | = |
| public.jc_bookings | 4 | 4 | = |
| public.jc_cat_areas | 4 | 4 | = |
| public.jc_cat_incidents | 4 | 4 | = |
| public.jc_cat_merges | 0 | 0 | = |
| public.jc_cat_sightings | 8 | 8 | = |
| public.jc_cat_station_moves | 0 | 0 | = |
| public.jc_cat_station_people | 0 | 0 | = |
| public.jc_cat_stations | 19 | 19 | = |
| public.jc_cat_status_log | 42 | 42 | = |
| public.jc_cat_vet_cats | 6 | 6 | = |
| public.jc_cat_vet_visits | 6 | 6 | = |
| public.jc_cat_visit_cats | 1 | 1 | = |
| public.jc_cat_visits | 1 | 1 | = |
| public.jc_cats | 42 | 42 | = |
| public.jc_codes | 3 | 3 | = |
| public.jc_communities | 2 | 2 | = |
| public.jc_counter_baseline | 2 | 2 | = |
| public.jc_court_hours | 4 | 4 | = |
| public.jc_cron_nonces | 2 | 2 | = |
| public.jc_entry_reports | 0 | 0 | = |
| public.jc_event_admin_links | 3 | 3 | = |
| public.jc_event_admins | 0 | 0 | = |
| public.jc_event_entries | 6 | 6 | = |
| public.jc_event_stats | 4 | 4 | = |
| public.jc_events | 9 | 9 | = |
| public.jc_facilities | 3 | 3 | = |
| public.jc_feedback | 0 | 0 | = |
| public.jc_hits | 826 | 826 | = |
| public.jc_home_invites | 1 | 1 | = |
| public.jc_home_members | 11 | 11 | = |
| public.jc_homes | 12 | 12 | = |
| public.jc_info_pages | 3 | 3 | = |
| public.jc_join_sources | 0 | 0 | = |
| public.jc_maintenance_log | 225 | 225 | = |
| public.jc_market_listings | 16 | 16 | = |
| public.jc_market_loans | 4 | 4 | = |
| public.jc_market_reports | 1 | 1 | = |
| public.jc_metrics_cohorts | 0 | 0 | = |
| public.jc_metrics_daily | 0 | 0 | = |
| public.jc_metrics_funnel | 0 | 0 | = |
| public.jc_module_admin_links | 8 | 8 | = |
| public.jc_module_admins | 5 | 5 | = |
| public.jc_pet_care_log | 4 | 4 | = |
| public.jc_pet_photos | 58 | 58 | = |
| public.jc_pet_sightings | 0 | 0 | = |
| public.jc_pets | 18 | 18 | = |
| public.jc_platform_owners | 1 | 1 | = |
| public.jc_push_gone | 0 | 0 | = |
| public.jc_push_prefs | 1 | 1 | = |
| public.jc_push_queue | 2 | 2 | = |
| public.jc_push_subs | 1 | 1 | = |
| public.jc_rate | 6 | 6 | = |
| public.jc_snapshots | 14620 | 14620 | = |
| public.jc_state_log | 25 | 25 | = |
| public.jc_stray_reports | 1 | 1 | = |
| public.jc_villages | 9 | 9 | = |
| storage.buckets | 1 | 1 | = |
| storage.objects | 58 | 58 | = |
| supabase_migrations.schema_migrations | 77 | 77 | = |

Also equal: functions in public + jc_private 290 live / 290 restored; RLS policies in public 0 live / 0 restored
(Commons uses RLS-on with no policies and SECURITY DEFINER RPCs).

## Restore errors, each explained

```
== restore errors (public.dump)
   1 could not execute query: ERROR:  schema "public" already exists
== restore errors (extra.dump)
   1 could not execute query: ERROR:  function storage.enforce_bucket_lifecycle_service_role() does not exist
   1 could not execute query: ERROR:  function storage.enforce_bucket_name_length() does not exist
   1 could not execute query: ERROR:  function storage.enforce_versioning_status_transition() does not exist
   1 could not execute query: ERROR:  function storage.protect_active_lifecycle_states() does not exist
   2 could not execute query: ERROR:  function storage.protect_bucket_control_columns() does not exist
   2 could not execute query: ERROR:  function storage.wake_lifecycle_state() does not exist
```

- `schema "public" already exists`: every new database has it. Nothing lost.
- 8 × `function storage.<…>() does not exist`: Supabase-internal triggers on `storage.buckets` (lifecycle,
  versioning, name length). They hold no data and exist in any Supabase project. Nothing lost.

First attempt (before the storage stand-ins): `storage.buckets` failed to create (type `storage.buckettype`
missing), so its 1 row did not restore. Fixed in the script; this run restores it.

Not in the backup, by decision: photo files (row 9), vault secrets (row 8), sign-in session/reset tokens (BKP-a).
