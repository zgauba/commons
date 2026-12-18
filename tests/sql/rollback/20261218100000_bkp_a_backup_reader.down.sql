-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu). Undo 20261218100000_bkp_a_backup_reader: removes the backup
-- login, its export function and every right it was given. Stop the Mac backup job first (it fails and emails otherwise).
-- Then delete the history row: delete from supabase_migrations.schema_migrations where version = '20261218100000';
drop function jc_private.backup_auth_export();
alter default privileges for role postgres in schema public revoke select on tables from jc_backup_reader;
alter default privileges for role postgres in schema public revoke select on sequences from jc_backup_reader;
revoke all on all tables in schema public from jc_backup_reader;
revoke all on all sequences in schema public from jc_backup_reader;
revoke all on storage.buckets, storage.objects from jc_backup_reader;
revoke all on supabase_migrations.schema_migrations from jc_backup_reader;
revoke usage on schema public, storage, supabase_migrations, jc_private from jc_backup_reader;
grant jc_backup_reader to postgres;   -- drop owned needs the role's privileges (PG16+); dropping the role ends it
drop owned by jc_backup_reader;       -- anything a later migration granted it (db review L4)
drop role jc_backup_reader;
