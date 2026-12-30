-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-b2 — digest email: what the function that hears from Resend needs (jc-email-hook). Contract docs/plans/DIG-b2-contract.md rows 9, 10.
-- Needs DIG-a4 (20261229230000). NOTHING HERE CAN SEND: no web call, no cron job. The switch and the hold are untouched.
--
-- 1. jc_digest_alarms: one more kind, 'messages' = a message from Resend could not be recorded. It holds nobody.
-- 2. service_role only:
--    jc_digest_hook_secret() → the webhook's signing secret from Vault (jc_resend_hook_secret), null = not set.
--    jc_digest_hook_failed(when) → true = an alarm was written. when = the message's own date: an alarm only once it is an hour old, because
--    Resend sends it again until then; null = it can't be read, or has no usable id: at once. At most one a day.
-- Grants: service_role +2, anon and authenticated unchanged. Rollback: tests/sql/rollback/20261230120000_digb2_stopping.down.sql

set local lock_timeout = '5s';

alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check, drop constraint jc_digest_alarms_check;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run', 'messages')),
                                    add constraint jc_digest_alarms_check check (not holds or what not in ('report', 'stuck', 'run', 'messages'));

create function jc_private.digest_hook_secret() returns text
language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'jc_resend_hook_secret' limit 1 $$;

create function public.jc_digest_hook_secret() returns text
language sql stable security definer set search_path = public, pg_temp
as $$ select jc_private.digest_hook_secret() $$;

create function public.jc_digest_hook_failed(p_at timestamptz) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if p_at > now() - interval '1 hour' then return false; end if;
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('messages'));     -- two at once: one alarm
  insert into jc_digest_alarms (what) select 'messages'
   where not exists (select 1 from jc_digest_alarms where what = 'messages' and at > now() - interval '24 hours');
  return found;
end;
$$;

revoke execute on function jc_private.digest_hook_secret(), public.jc_digest_hook_secret(), public.jc_digest_hook_failed(timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_hook_secret(), public.jc_digest_hook_failed(timestamptz) to service_role;
