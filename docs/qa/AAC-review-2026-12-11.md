# AAC — PR review — 2026-12-11

Tier 3 (auth function + SQL suite; migration applied live after a clean rehearsal and both reviews). Contract
`docs/plans/AAC-contract.md` (intent PASS fcabf40e, no stop). PR zgauba/commons#41.

Reviews (all in this file; merge-check reads exactly one review file per PR):
- Database review (below) — 0 Critical / 0 High; 2 Medium fixed; Lows fixed or accepted.
- Security review (below) — 0 Critical / 0 High; 1 Medium fixed; Lows accepted; sibling
  functions deferred to the grant-model structural audit (ROADMAP).
- `code-reviewer` on 3d2f4b0 and again on d6ad428: 0 findings at any severity (rebuilt F07f line checked against
  `jc_private.feedback_notify`'s construction: same expression, rows, delimiter, timing).

## Live evidence (I ran it; the evaluator may not reach live)
- Before the apply: s47 alone on the live function → `FAIL A01 another community's grant: S47_UNDO events=ok:testville47b pets=ok:testville47b community=ok:testville47b stamped=2`.
- Dry run with the migration: s47 `ALL_TESTS_PASSED (12 checks)`; whole suite 1,120 + 1,168 = 2,288 (also with `--residents`).
- s11 probe: today's s11 → `PROBE FAIL: s11 removed or changed another community's feedback (0 left)`; new s11 → `ALL_TESTS_PASSED (45 checks)` (re-run after the F07f tightening, same results).
- Persistence after every dry run: 58 migrations, 0 test communities / `.test` users, FK present, live body unchanged.
- Apply (one transaction, history row): `20261211140000 aac_assert_admin_community`, 59 migrations = 59 files; function
  shape before = after (`p_scope text / text / SECURITY DEFINER / search_path=public, pg_temp / postgres + service_role`);
  0 grants whose community differs from the holder's; function counts 137 / 3 / 206 unchanged; advisors same 5 categories.
- Live suite after the apply (no migration arg), and again after the F07f tightening: 1,120 + 1,168 = **2,288 checks**.

## Evaluator
- Round 1 (final), HEAD 3d2f4b0, contract c2cede22: PASS 1 · FAIL 1 · HUMAN 4 → NOT READY. FAIL row 4: "test
  weakened": F07f checked the home label only when no other community had unsent feedback. **Fixed** (d6ad428): F07f
  compares the email's whole first line with one rebuilt from the batch and asserts `Villa 7 · North` on every run.
- Round 2 (final), HEAD d6ad428, contract c2cede22: **PASS 1 · FAIL 0 · HUMAN 5** → NOT READY.

| # | Verdict | Why HUMAN / evidence |
|---|---|---|
| 1 | HUMAN | s47 before/after needs the live project (no local Postgres); evidence above |
| 2 | HUMAN | whole-suite dry run is on live; evidence above |
| 3 | HUMAN | live catalog query + mismatch count; evidence above |
| 4 | HUMAN | grep half PASS; probe paste is on live; evidence above |
| 5 | HUMAN | history row / counts / live suite are live; evidence above |
| 6 | PASS | manifest, ROADMAP (#41), both review files |

- Round 3 (final, the 3-round cap), HEAD c908861, contract ca90f9c0: **PASS 1 · FAIL 0 · HUMAN 5** → NOT READY.
  Same HUMAN rows 1–5 (live-database proofs; no local Postgres, no CI SQL job). Re-agreed #4 labelled **tighter**,
  #6 **equivalent** (the two reviews folded into this file because merge-check reads exactly one review file).
  Rows 1–5 clear only when Zeeshan accepts the live evidence above.

Evaluator disputes: none.

## Database review (database-reviewer)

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

## Security review (security-reviewer)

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

Rehearsal after the fixes: see the database review above.

## Code review after merging main (2026-12-11)

origin/main (#39 EAL, #40 WSH) merged in cleanly at 960b34d; the branch diff against main is AAC files only.
code-reviewer at 960b34d: 0 findings (function change one predicate, signature / SECURITY DEFINER / search_path /
ACL unchanged; s47 A01 fails on the old function; no secrets or resident data). e2e run by hand on this head
(the workflow doesn't start for database-only PRs).

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=c908861de6194d1f4df78413f1ccafeb20e5e54e contract=ca90f9c0
CODE-REVIEW: critical=0 high=0 head=960b34d1d342c9099cfbbddf6f8199d1e7655d8b
