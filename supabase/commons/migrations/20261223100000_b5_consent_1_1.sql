-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- B5 — Privacy Policy 1.1 (23 December 2026): the consent version moves to 2026-12-23 (Zeeshan 2026-12-23,
-- "go with 1.1 and move the consent version"). Contract docs/plans/B5-consent-contract.md rows 1-3, 7.
--
--  1. jc_legal_versions: 2026-12-23 for both kinds (the page has one constant, JC_CNS_VERSION, for both boxes).
--     published = 2026-12-26: the date the database starts enforcing it (00:00 UTC = 04:00 Abu Dhabi); the function
--     reads "today" in UTC (item 2).
--  2. jc_private.consent_current(user, kind): same signature, body only. "Current" was "holds exactly the newest
--     published version"; it becomes "holds the newest published version, or a newer listed one" (newer = later
--     published, then later version). Holding newer documents than the ones in force is at least as good, and it
--     adds no way in: jc_consent_record already lets an account record any listed version.
--     A listed row counts for its holders at once, whatever its date: never list a version you do not mean to bring
--     into force (security review 2026-12-23). The function now pins TimeZone = UTC, so "today" is the UTC date
--     whatever a session sets (before: the session default, UTC on Supabase).
--
-- Why both (no broken window, contract "What the SQL allows today"): with the old rule no published date works for
-- both pages; the old page (records 2026-12-18) is refused once the row is in force, the new page (records 2026-12-23)
-- is refused until then. With this migration:
--   apply → (any time) app deploy with JC_CNS_VERSION = "2026-12-23" → 2026-12-26 04:00 Abu Dhabi
--   * before 2026-12-26: the old page passes (18 is in force) and the new page passes (23 is listed and newer);
--   * from 2026-12-26: only 23 or newer passes; an old page still open gets CONSENT_REQUIRED → the update banner.
-- ORDER: apply THIS FIRST, then the app. The app before this row → jc_consent_record answers BAD_VERSION (generic
-- error). The app must be live before 2026-12-26 04:00 Abu Dhabi, else old pages see the banner until it is.
--
-- Rollback, as ONE transaction. Keeps every consent record (they are the evidence of what people agreed to; reviews
-- 2026-12-23): the old body back, and 2026-12-23 never comes into force. Accounts holding only 2026-12-23 then
-- re-record 2026-12-18 at their next gated step.
--   create or replace function jc_private.consent_current(p_user uuid, p_kind text) returns boolean
--   language sql stable security definer set search_path = public, pg_temp
--   as $$ select exists (select 1 from jc_consents c where c.user_id = p_user and c.kind = p_kind
--          and c.version = (select v.version from jc_legal_versions v where v.kind = p_kind and v.published <= current_date
--                            order by v.published desc, v.version desc limit 1)); $$;
--   update public.jc_legal_versions set published = '9999-12-31' where version = '2026-12-23';
-- (Roll the app back first: after the rollback a page sending 2026-12-23 records it but is refused CONSENT_REQUIRED → the banner.)

insert into public.jc_legal_versions (kind, version, published) values
  ('join', '2026-12-23', '2026-12-26'),            -- Privacy Policy 1.1 (23 Dec) + Terms of Use 1.0 (18 Dec, unchanged)
  ('home_location', '2026-12-23', '2026-12-26');   -- same constant on the page; the acknowledgement's wording is unchanged

create or replace function jc_private.consent_current(p_user uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC'
as $$
  select exists (
    select 1 from jc_consents c
      join jc_legal_versions h on h.kind = c.kind and h.version = c.version
     where c.user_id = p_user and c.kind = p_kind
       and (h.published, h.version) >= (select v.published, v.version from jc_legal_versions v
                                         where v.kind = p_kind and v.published <= current_date
                                         order by v.published desc, v.version desc limit 1));
$$;
revoke all on function jc_private.consent_current(uuid, text) from public, anon, authenticated, service_role;
