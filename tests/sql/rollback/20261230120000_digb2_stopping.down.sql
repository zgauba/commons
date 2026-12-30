-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261230120000_digb2_stopping.sql (DIG-b2). Run in one transaction. The two functions and the 'messages' alarms go.
-- BEFORE running it: take the webhook away at Resend and delete the function jc-email-hook, which calls both.
-- The secret stays in Vault; to remove it too: delete from vault.secrets where name = 'jc_resend_hook_secret';
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261230120000';
set local lock_timeout = '5s';

drop function public.jc_digest_hook_failed(timestamptz), public.jc_digest_hook_secret(), jc_private.digest_hook_secret();
delete from public.jc_digest_alarms where what = 'messages';
alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check, drop constraint jc_digest_alarms_check;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run')),
                                    add constraint jc_digest_alarms_check check (not holds or what not in ('report', 'stuck', 'run'));
