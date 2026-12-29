-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261229170000_diga2_digest_content.sql (DIG-a2). Run in one transaction. When sign-ups opened is lost, nothing else; the digest
-- settings (DIG-a1) stay. Anything later that builds digests (DIG-a3, DIG-b) goes back first.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261229170000';
set local lock_timeout = '5s';

drop trigger jc_events_digest_opened on public.jc_events;
drop function jc_private.digest_event_opened(), jc_private.digest_content(uuid, timestamptz), jc_private.digest_home(uuid, text, uuid, timestamptz, timestamptz),
  jc_private.digest_events(text, uuid, text, date, timestamptz, timestamptz), jc_private.digest_bookings(uuid, text, text, date, timestamptz),
  jc_private.digest_pets(uuid, text, uuid, timestamptz, timestamptz), jc_private.digest_market(uuid, text, timestamptz),
  jc_private.digest_borrow(uuid, text, text, date, date, timestamptz, timestamptz),
  jc_private.digest_cats(uuid, text, boolean, date, date, timestamptz, timestamptz), jc_private.digest_admins(uuid, text, timestamptz);
alter table public.jc_events drop column signups_opened_at;
