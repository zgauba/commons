# AAC — security review — 2026-12-11

**Scope:** `supabase/commons/migrations/20261211140000_aac_assert_admin_community.sql` (JubailCommons
`qrpxfssdeeuzmsmlbtbu`), `tests/sql/s47_assert_admin_community.test.sql`, `tests/sql/s11_feedback.test.sql`,
`tests/sql/probes/foreign_feedback*.sql`. Fixes RM-a security review L1. Contract: `docs/plans/AAC-contract.md`.
**Reviewer:** `security-reviewer` agent (read-only, foreground, gate before apply), on commit `cd53c8e`.
**Verdict:** 0 Critical / 0 High. Migration correct: `v_comm` comes from `jc_me()` (the caller's account, never
client input) and fails closed; the predicate only narrows which grants count; `CREATE OR REPLACE` keeps owner + ACL.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | s47 A01's DROP CONSTRAINT takes a blocking lock on the live DB; without a timeout it could stall `jc_me()` for every resident behind a waiting ALTER | **Fixed**: `set local lock_timeout = '2s'` inside the sub-block (same fix as database review #1) |
| 2 | Low | A01 is a genuine before/after test (fails on today's function); `when others` can't hide an unrelated error (it surfaces through the `v_res` comparison) | **Noted** — no change |
| 3 | Low | s11 deletes the live Resend secrets + feedback job history; only the always-rolled-back paste protects them; a hand-pasted slice skips the build script | **Accepted** (pre-existing, not introduced here): every documented path (`build_dryrun.sh`, `/db-rehearse`) wraps the slice in `begin;` … `zz_finish` (always raises). A dry-run guard flag across all slices is a suite-wide change, out of scope |
| 4 | Low | The probes insert `probefb` rows and would persist if run without the wrapping transaction | **Accepted**: header documents the wrapped usage; the rows hold no personal data |
| 5 | Low | Probe 2 tolerates the purge removing the 400-day row | **Noted** — deliberate, documented |
| — | Info | Siblings `jc_admin_has`, `jc_events_organizer`, `jc_me_get` keep the user + scope code-grant lookup (and the first two's `jc_module_admins` branch has no community filter): **latent, not exploitable today** (one community per account: `jc_accounts` PK `user_id` + composite FKs, no account-move path). All become exploitable together if an account-move, multi-community or super-admin feature relaxes that | **Deferred** to the grant-model structural audit (R7), recorded in ROADMAP as "fix before any multi-community feature" |

**Public-repo hygiene:** nothing that must not be public. Codes `S47-*`, key `re_test_key_s11`, `@s47.test` /
`@s11.test` emails are fake values in rolled-back test communities; no real community names (the build script's
guard greps test + probe files), no service-role keys or JWTs.

Rehearsal after the fixes: see `docs/qa/AAC-database-review-2026-12-11.md`.
