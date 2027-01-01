-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20270106100000_digb5_owner.sql (DIG-b5, part 2). Run in one transaction. Nothing deployed calls the function.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20270106100000';
set local lock_timeout = '5s';

drop function jc_private.digest_owner(uuid);
