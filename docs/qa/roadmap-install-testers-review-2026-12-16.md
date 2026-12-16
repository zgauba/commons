# ROADMAP: install help page + e2e tester accounts — review note (2026-12-16)

Tier: docs only (`docs/plans/ROADMAP.md`). No app, test or database change, so no reviewer agent.

- What changed: two ROADMAP entries recording Zeeshan's 2026-12-16 asks: R7 Help site first page (save as an app +
  turn on notifications, plus a Commons-home card) and R8 e2e teardown (tester accounts: one account = one community).
- Facts in the entries checked against the code: `jc_accounts.user_id` primary key
  (`supabase/commons/migrations/20261103120000_s1_identity_homes.sql:116`), `ALREADY_MEMBER_ELSEWHERE` in `jc_join`
  (`20261215210000_jwc_join_wrong_community.sql:24`), `name_needed = true` on join (`20261209120000_sn2a_name_required.sql`),
  installed-iPhone-app separate sign-in (`docs/plans/R3-app-shell.md:34`).
- Screenshots: none (no screen change). Tests: none affected.
