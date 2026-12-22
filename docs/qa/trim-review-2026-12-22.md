# TRIM — review, 2026-12-22

Scope: test-only change on `test/trim-help-ntb` — 64 browser tests removed and 2 merged in six of the nine in-scope specs
(`help`, `hlf-help`, `hlp-help`, `ntb-bell`, `ntb2`, `cgt-gate`); `hlp-links`, `ntb-card`, `ntb-header` unchanged. No app
file. Contract `docs/plans/TRIM-contract.md` (intent check PASS, first commit 1c336cc). Tier 2 (removes protection).

## Tests

| Run | Where | Result |
|---|---|---|
| The nine specs, after the first trim (70 removed) | local, Chromium | 179 passed (30.4s) |
| The nine specs, after the W2 put-back (64 removed) | local, Chromium | 185 passed (30.8s) |
| `--list` totals | local | mobile 1,714 → 1,650; webkit 1,714 → 1,650; nine files 249 → 185 |
| Full suite, Chromium + WebKit | CI on the PR | see the PR's checks |
| Mutation proofs | local, Chromium, `--retries=0` | 10 hold (survivor red), W1 red, W2 green → width copies put back (`docs/qa/trim/mutations.md`) |

## Code review (code-reviewer, head 1a12025)

Verdict APPROVE: 0 critical, 0 high, 0 medium, 4 low.

| Finding | Severity | Disposition |
|---|---|---|
| ntb-bell row 7 now runs the Close / Esc / outside-tap cycle for ios only | info | accepted: it is merge M2 in the contract |
| ntb2 row 3: "no device, bell window, step 3" no longer asserted as one combination | LOW | accepted: the contract's survivors cover the note text (ntb-bell row 7 ios) and step 3 (ntb2 row 1, EN + AR) |
| Merged hlf-help test has two near-duplicate comments | LOW | accepted: harmless; changing the spec would need a re-review for a comment |
| `mutate.py` restores without try/finally | LOW | fixed: try/finally around the run |
| `check-removals.js` matched `"help.spec.js:"` inside `hlf-help` / `hlp-help` names; a no-op marketplace entry | LOW | fixed: matches `"› <file>"`; the entry now names marketplace.spec.js "off: the switched-off screen …" |
| cgt-gate's "no old RPC names" assertion gone | LOW | accepted: no old RPC name exists in `commons/` (grep); calling an old name instead of the new one still fails cns-consent's exact call lists |

## Evaluator

### Round 1 (interim), head 1a12025, contract 1336b30c

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | re-agreement tighter; base vs HEAD `--list` title diff = R1–R83 as listed + M1 rename; `check-removals.js` PASS |
| 2 | HUMAN | weaker re-agreement: the "collapsed widths" kind has no holding proof (W2 put the width removals back); all 12 mutations re-run by the evaluator: 10 red as recorded, W1 red, W2 green |
| 3 | CI-LATER | local half passes (1,714 → 1,650 each browser; 249 → 185) |
| 4 | PASS | only six specs + `docs/` changed |
| 5 | FAIL | zgauba/commons#171 has the one-line rule but is not merged yet |

`EVALUATOR: NOT READY head=1a12025b6973ffdc68d5067d37b1d9d986197145 contract=1336b30c`

### Round 2 (final), head 6073e0e, contract 259d3235

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | re-agreement tighter; `check-removals.js` PASS; base vs HEAD title diff = 64 removed + M1 rename, every one an R-row; 393 px and 390 px copies present |
| 2 | HUMAN | weaker re-agreement ("collapsed widths" kind dropped); Zeeshan's "yes merge" was bound to #171 by the hook, so it can't count for this row; new proof PASS: all 10 holding proofs re-run red, W2 green |
| 3 | PASS | tighter; `--list` 1,714 → 1,650 both browsers, 249 → 185; CI 51042562782 on f214b99 (only the contract changed after it): Chromium 1,650 passed, WebKit 1,645 + 5 skipped; base run 1,714 / 1,709 + 5 |
| 4 | PASS | six specs + `docs/` only; spec diffs match the R / M rows |
| 5 | PASS | #171 merged as 0762d04 on Zeeshan's typed "merge" |

`EVALUATOR: NOT READY head=6073e0e5ba0524c7ad0280bc6fd4ca548ed42aea contract=259d3235`

HUMAN row for Zeeshan: row 2, accept dropping the "collapsed widths" proof kind (every width removal went back after W2).

## Code review, round 2 (code-reviewer, head 6073e0e)

No spec change since 1a12025; the main merge brought only the #171 CLAUDE.md line; the script fixes are correct. APPROVE, 0 critical / 0 high.

## Evaluator disputes

None.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=6073e0e5ba0524c7ad0280bc6fd4ca548ed42aea contract=259d3235
CODE-REVIEW: critical=0 high=0 head=6073e0e5ba0524c7ad0280bc6fd4ca548ed42aea
