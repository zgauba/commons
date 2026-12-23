# VGL review — 2026-12-23

Scope: `.claude/verify.sh` (no browser on a branch stop; `main` and `VERIFY_E2E=1` still run the affected specs; remembered-pass cache removed), `tests/e2e/playwright.config.js` (2 workers locally, CI default), new `tests/ci/verify-sh.test.mjs`, comment/doc updates (`tests/ci/affected-specs.mjs`, `CLAUDE.md`, `docs/architecture.md`). Contract `docs/plans/VGL-contract.md`. Tier 2. PR zgauba/commons#190.

## Pre-build coverage check
- commons-e2e.yml runs on `pull_request` for `commons/**`, `tests/e2e/**` and the workflow itself; affected-specs selects browser specs for exactly `commons/` and `tests/e2e/`. No PR change kind is uncovered.
- Gap: a direct push to `main` (event-day hotfix route) gets no GitHub browser run. Zeeshan chose "keep on main" (2026-12-23): row 4.
- Nothing else reads the remembered-pass file (`verify-e2e-pass`): repo and `~/.claude` scripts, agents, commands, skills grepped.

## Tests
- Full Chromium suite once locally, `VERIFY_E2E=1 bash .claude/verify.sh` at 7af88c5's code: "Running 1757 tests using 2 workers" → 1757 passed (7.5m). Side effect: fbr.spec.js rewrote 6 tracked `docs/qa/fbr-screens/*.png` (known bug, open item); restored, not committed.
- `node --test tests/ci/*.test.mjs`: 89/89 (origin/main: 81; + 8 new).
- `tests/ci/verify-sh.test.mjs` against origin/main's verify.sh: "branch + app change" fails (1 fail, 7 pass), as required.
- CI on 602e73e: `e2e` 1757 passed (2 shards), `e2e-webkit` 1719 passed (3 shards), all other checks green.

## Code review (code-reviewer, tier 2)
| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | `git push origin <other>:main` or a detached HEAD at main gets neither a local nor a GitHub browser run | Accepted: the documented hotfix route is the branch `main` itself (row 4) |
| 2 | Low | The ALL message ("all of them …") has no test case | Accepted: print-only |

Round 1 at 7af88c5: critical=0 high=0. Re-review at 602e73e (delta: one comment line + contract line): critical=0 high=0.

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| 1 | Branch stop starts no browser, names specs, GitHub, opt-in | FOLLOWED | `.claude/verify.sh:38-45`; test "branch + app change" |
| 2 | `VERIFY_E2E=1` runs the affected mobile specs | FOLLOWED | `verify.sh:50-70`; opt-in cases |
| 3 | Each fast check gates before any browser | FOLLOWED | `verify.sh:26-32`; three planted-failure cases |
| 4 | On `main` the specs still run | FOLLOWED | `verify.sh:38,46`; "on main" case |
| 5 | 2 workers locally, CI default | FOLLOWED | `playwright.config.js:12`; no `.github/` diff |
| 6 | Docs describe the new gate; pass file named nowhere | FOLLOWED | four passages in the diff |
| 7 | Spec selection unchanged; tests/ci green | FOLLOWED | affected-specs.mjs comment-only diff; 89/89 |

Contract changes after 7440b89: Pass/Fail cells filled; `Re-agreed 2026-12-23 (self): #2`; `Re-agreed 2026-12-23: #2` (Zeeshan accepted). No Check or Proof cell changed.

## Evaluator
Round 1 (interim, 7af88c5): PASS 5 · FAIL 1 (row 6: affected-specs header didn't name the 2-worker cap → fixed in 602e73e) · CI-LATER 2 (rows 2, 5). Note on row 2: CI sets CI=true, so "using 2 workers" from the config can't show in CI → row 2 re-agreed (self).

Round 2 (final, 602e73e): PASS 6 (1, 3, 4, 5, 6, 7) · HUMAN 1 (row 2: weaker re-agreement; new proof PASS — opt-in cases green, CI `e2e` 1757/1757 on HEAD, filtered `specs/events.spec.js` run "Running 76 tests using 2 workers" → 76 passed). Zeeshan asked for a recommendation, then answered "Approve".

Round 3 (final, 3264b49; contract aad03f1f):

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | PASS | verify-sh 8/8; against origin/main's verify.sh "branch + app change" fails (7/1) |
| 2 | HUMAN | weaker re-agreement, accepted by Zeeshan (recorded line; the evaluator can't verify who agreed). New proof PASS: opt-in cases; `specs/events.spec.js` "Running 76 tests using 2 workers" → 76 passed; CI `e2e` 1757 passed |
| 3 | PASS | three planted failures red with 0 npx calls; docs-only green |
| 4 | PASS | "on main" case |
| 5 | PASS | workers 2 / undefined with CI=true; no `.github/` diff; CI e2e 1757, e2e-webkit 1719 on 602e73e (only the contract changed since) |
| 6 | PASS | grep no hits; four passages cover all five points |
| 7 | PASS | comment-only diff; 89/89 = 81 + 8 |

PASS 6 · FAIL 0 · HUMAN 1 → NOT READY (round cap reached: 3). `EVALUATOR: NOT READY head=3264b4994908bc2c3429e0ef84109909ac609bd5 contract=aad03f1f`

## Evaluator disputes
None.

## Open items
- fbr.spec.js still rewrites tracked `docs/qa/fbr-screens/*.png` on every full run (already a carryover).
- Harness (not this repo): evaluator rule 9 still lists `.claude/verify.sh` as a whole-suite proof; on a branch it no longer runs browsers. The app-check SKILL describes verify.sh as "rules + tests". For the harness session.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=3264b4994908bc2c3429e0ef84109909ac609bd5 contract=aad03f1f
CODE-REVIEW: critical=0 high=0 head=602e73e9ddddcdcea0a6706842c41f6851094529
