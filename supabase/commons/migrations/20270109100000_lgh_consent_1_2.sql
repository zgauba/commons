-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- LGH — Privacy Policy 1.2 and Terms of Use 1.1 (1 January 2027): the consent version moves to 2027-01-01.
-- Contract docs/plans/LGH-contract.md. Same way as B5 (20261223100000): one row per kind, nothing else. The rule that
-- reads them, jc_private.consent_current, is unchanged: "holds the newest published version, or a newer listed one".
--
--   published = 2027-01-04: the date the database starts enforcing it (00:00 UTC = 04:00 Abu Dhabi).
--   * apply → app deploy with JC_CNS_VERSION = "2027-01-01" (any time before that date): the old page (2026-12-23 is in
--     force) and the new page (2027-01-01 is listed and newer) both pass;
--   * from 2027-01-04: only 2027-01-01 passes; an old page still open gets CONSENT_REQUIRED → the update banner.
-- ORDER: apply THIS FIRST, then the app (the app first → jc_consent_record answers BAD_VERSION).
--
-- Rollback: roll the app back first, then tests/sql/rollback/20270109100000_lgh_consent_1_2.down.sql. Every consent
-- record stays: they are the evidence of what people agreed to.

insert into public.jc_legal_versions (kind, version, published) values
  ('join', '2027-01-01', '2027-01-04'),            -- Privacy Policy 1.2 + Terms of Use 1.1
  ('home_location', '2027-01-01', '2027-01-04');   -- same constant on the page; the acknowledgement's wording is unchanged
