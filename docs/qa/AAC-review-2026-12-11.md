# AAC — PR review — 2026-12-11

Tier 3 (auth function + SQL suite; migration applied live after a clean rehearsal and both reviews). Contract
`docs/plans/AAC-contract.md` (intent PASS fcabf40e, no stop). PR zgauba/commons#41.

Reviews:
- `docs/qa/AAC-database-review-2026-12-11.md` — 0 Critical / 0 High; 2 Medium fixed; Lows fixed or accepted.
- `docs/qa/AAC-security-review-2026-12-11.md` — 0 Critical / 0 High; 1 Medium fixed; Lows accepted; sibling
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

Evaluator disputes: none.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=d6ad4287acb23a677d88c7419e66e0788c2c0d8d contract=c2cede22
CODE-REVIEW: critical=0 high=0 head=d6ad4287acb23a677d88c7419e66e0788c2c0d8d
