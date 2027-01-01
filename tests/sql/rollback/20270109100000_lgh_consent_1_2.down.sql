-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20270109100000_lgh_consent_1_2.sql: 2026-12-23 is the version in force again. Roll the app back first.
-- Never a far-future date (20261224100000_rcn_a_consent_state.sql, checklist): the row would stay the newest listed one, so the
-- old page would be told a version it doesn't know. A version nobody agreed to is deleted; one with records stays, as evidence,
-- dated just before 2026-12-23's date. Whoever holds only 2027-01-01 is then asked once more, for 2026-12-23.
begin;
set local lock_timeout = '5s';
delete from public.jc_legal_versions v where v.version = '2027-01-01'
   and not exists (select 1 from public.jc_consents c where c.kind = v.kind and c.version = v.version);
update public.jc_legal_versions set published = '2026-12-25' where version = '2027-01-01';
commit;
