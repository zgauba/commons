# FBRS review — 2026-12-23

Scope: zgauba/commons#191 — `tests/e2e/specs/fbr.spec.js` saves its screenshots only when `SHOT_DIR` is set (same pattern as the other specs), so a plain run no longer rewrites the tracked FBR-b proof images in `docs/qa/fbr-screens/`. Contract: `docs/plans/FBRS-contract.md` (intent check PASS, contract 15a242c1). Tier 2 (test-only, one spec file).

## Tests
- Local, one spec at a time, 2 workers: plain run 25 passed, `git status` clean; `SHOT_DIR` run 25 passed, exactly the 11 named PNGs written, `git status` clean.
- `--list`: 25 tests (mobile) on the branch and on origin/main's copy.
- CI run 51315860406 on 2a89227: e2e 879 + 878 = 1757 passed; e2e-webkit 573 × 3 = 1719 passed; every check green.

## Code review (code-reviewer, head 2a89227)
No findings: all 6 screenshot call sites guarded; no `expect` or test-body line changed; no screenshot served as a wait before a later assertion; `path` still used.

| Severity | Count | Disposition |
|---|---|---|
| Critical / High / Medium / Low | 0 / 0 / 0 / 0 | — |

## Plan conformance
No plan: test-harness fix inside one spec; contract `docs/plans/FBRS-contract.md`.

## Evaluator
Round 1 (final), HEAD 45ac443, contract 402b6749: PASS 5 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY.

| # | Check (short) | Verdict |
|---|---|---|
| 1 | Plain run passes, repo untouched | PASS |
| 2 | `SHOT_DIR` run writes exactly the 11 PNGs, nothing tracked | PASS |
| 3 | CI Chromium + WebKit green; test count equals main's | PASS |
| 4 | Diff touches only the 6 screenshot lines and `SHOTS` | PASS |
| 5 | The 39 committed images unchanged | PASS |

Re-agreed rows: none · Disputes: none · Possible flakes: none

## Open items
None.

## Merge evidence
TIER: 2
EVALUATOR: READY head=45ac443654540520f5263785782e6d7a1e0af3b0 contract=402b6749
CODE-REVIEW: critical=0 high=0 head=2a892275567ef0c7a581f1621881089514b27904
