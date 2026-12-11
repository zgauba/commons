# AAC — database review — 2026-12-11

**Scope:** `supabase/commons/migrations/20261211140000_aac_assert_admin_community.sql` (JubailCommons
`qrpxfssdeeuzmsmlbtbu`), new slice `tests/sql/s47_assert_admin_community.test.sql`, edited
`tests/sql/s11_feedback.test.sql`, probes `tests/sql/probes/foreign_feedback.sql` + `foreign_feedback_after.sql`.
Contract: `docs/plans/AAC-contract.md`.
**Reviewer:** `database-reviewer` agent (read-only, foreground, gate before apply), on commit `cd53c8e`.
**Verdict:** 0 Critical / 0 High. Migration correct (one predicate added; signature, ACL, owner, SECURITY DEFINER,
`search_path` unchanged; `v_comm` never null because `jc_me()` raises first; takes no table lock).

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | s47 A01 `alter table jc_admin_grants drop constraint …` takes ACCESS EXCLUSIVE on `jc_admin_grants` (and the referenced `jc_accounts`); with no lock timeout it could queue live traffic behind it or deadlock. Lock-release-on-sub-block-abort reasoning confirmed correct | **Fixed**: `set local lock_timeout = '2s'` first inside the sub-block (reverted with it); a timeout lands in A01 as a visible failure. `session_replication_role = replica` (the reviewer's alternative) is not settable: live `pg_settings` context = superuser, `postgres` is not superuser (queried 2026-12-11) |
| 2 | Medium | s11 F07f matched `Villa 7 · North` inside the email's homes list, which is sorted and cut at 400 characters: ~20+ other unsent home labels would push it out | **Fixed, then tightened** (evaluator round 1 called the first fix a weakened test): F07f now compares the email's whole first line with one rebuilt from this run's batch (`N new (M unread) from <sorted homes list cut at 400>`), so it holds whatever other communities have unsent, **and** still asserts `Villa 7 · North` on every run. **Accepted** residual: the label check would fail loudly (never silently pass) behind ~20 other unsent home labels; live has 0 feedback pre-launch |
| 3 | Low | s11 F07e compared an exact global count of `net.http_request_queue`, which the live pg_net worker drains concurrently | **Fixed**: counts only this run's request (Resend URL + the test address `owner@s11.test`) = 1 |
| 4 | Low | s11 baselines vs live commits (READ COMMITTED): feedback committed mid-run makes `b_*` stale → spurious failure, never damage | **Accepted** + noted in the s11 header |
| 5 | Low | A01 doesn't assert the refused foreign grant is left unstamped; probe 2 checks body + unread only | **Fixed**: A01 inserts the foreign grants with `last_used_at` a day old and asserts `stamped=0`; probe 2 now also matches kind, home label and creation date |
| — | Info | s11 still neutralises the Resend vault secrets and `feedback%` maintenance-log lines (global email set-up, no community) | **Accepted** in the contract (Decided line 3); rolled back |

**Rehearsal after the fixes** (linked CLI, every run one transaction ending in the always-raising `zz_finish`):
- s47 alone on today's function → `FAIL A01 … events=ok:testville47b pets=ok:testville47b community=ok:testville47b stamped=2`
- s47 with the migration → `ALL_TESTS_PASSED (12 checks)`
- probe + today's s11 + after-probe → `PROBE FAIL: s11 removed or changed another community's feedback (0 left)`
- probe + new s11 + after-probe → `ALL_TESTS_PASSED (45 checks)`
- whole suite with the migration, two parts → 1,120 + 1,168 = **2,288 checks** (was 2,275: +12 s47, +1 s11 F06h); also with `--residents`
- persistence check afterwards: 58 migrations, live `jc_assert_admin` body unchanged, FK present, 0 test communities / users, `jc_feedback` 0, vault secrets 2, feedback log lines 37 — nothing persisted
