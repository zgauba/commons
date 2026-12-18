-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- BKP-a — a read-only database login for the nightly backup on the operator's Mac (Supabase Free keeps no backups).
-- Contract docs/plans/BKP-contract.md. Apply as ONE transaction.
--
-- The role is created WITHOUT the right to sign in. The operator then runs, by hand, in the SQL editor (never in the
-- repo):   alter role jc_backup_reader with login password '<long random password>';
--
-- It reads: every table and sequence in public (and, through default privileges, every one postgres creates there
-- later), storage.buckets + storage.objects (the photo index, not the files) and
-- supabase_migrations.schema_migrations.
-- Sign-in accounts: Supabase lets postgres use schema auth but not share it (USAGE without grant option, checked live
-- 2026-12-18), so a table grant there does nothing. Instead jc_private.backup_auth_export() (SECURITY DEFINER, read
-- only, callable by this role alone) returns auth.users and auth.identities as one jsonb row each, password hashes
-- included so accounts restore with their passwords. Live session and refresh tokens and the six one-time token
-- columns are not exported: after a restore everyone signs in again. (Zeeshan picked "Export function", 2026-12-18.)
-- It never reads vault (keys stay out of backups), never writes, owns nothing, and executes nothing else.
-- BYPASSRLS: pg_dump turns row security off and stops on any table with RLS on unless the role bypasses it; every jc_
-- table has RLS on with no policies.
--
-- Rollback: tests/sql/rollback/20261218100000_bkp_a_backup_reader.down.sql

create role jc_backup_reader nologin bypassrls nosuperuser nocreatedb nocreaterole noreplication connection limit 2;
-- Guards against mistakes, not against an attacker (who can override them): a session starts read-only, and no
-- statement runs longer than 15 minutes (the dump takes seconds at 35 MB).
alter role jc_backup_reader set default_transaction_read_only = on;
alter role jc_backup_reader set statement_timeout = '15min';

grant usage on schema public, storage, supabase_migrations, jc_private to jc_backup_reader;

grant select on all tables in schema public to jc_backup_reader;
grant select on all sequences in schema public to jc_backup_reader;
alter default privileges for role postgres in schema public grant select on tables to jc_backup_reader;
alter default privileges for role postgres in schema public grant select on sequences to jc_backup_reader;

grant select on storage.buckets, storage.objects to jc_backup_reader;
grant select on supabase_migrations.schema_migrations to jc_backup_reader;

create function jc_private.backup_auth_export()
returns table (tbl text, rec jsonb)
language sql stable security definer set search_path = ''
as $$
  -- One-time tokens (email confirmation, password recovery, email / phone change, reauthentication) are left out:
  -- a pending reset link must never sit in a backup file. The columns restore as their defaults (security review M2).
  select 'users'::text,
         to_jsonb(u) - array['confirmation_token', 'recovery_token', 'email_change_token_new',
                             'email_change_token_current', 'phone_change_token', 'reauthentication_token']
  from auth.users u
  union all
  select 'identities'::text, to_jsonb(i) from auth.identities i
$$;
revoke all on function jc_private.backup_auth_export() from public, anon, authenticated, service_role;
grant execute on function jc_private.backup_auth_export() to jc_backup_reader;
