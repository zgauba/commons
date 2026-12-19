# CGT — code review (2026-12-19)

Reviewer: `code-reviewer` agent, on head `85c6853` (feat/cgt-consent-gate vs origin/main). Contract: `docs/plans/CGT-contract.md`.
Verdict: APPROVE. Critical 0 · High 0 · Medium 3 · Low 3.

| # | Finding | Disposition |
|---|---|---|
| M1 | After an out-of-date answer on "Join this home?", tapping the banner reloads a URL with no `?invite=` (the page drops it as single use), so the invite is lost | **Fixed**: `doAccept`'s out-of-date branch puts `invite=<token>` back on the URL; `cgt-gate.spec.js` row 7 invite tests now assert the URL and tap the banner → the invite question is back |
| M2 | Join: after the banner reload the signed-in non-member lands on the code step with the code field empty (the code is memory only) | **Accepted**: the same as today's "come back later" path (CNS row 2); the person re-enters the code. Only reachable in the staged window or after a version bump |
| M3 | Row 8 writes four PNGs into `docs/qa/cgt/` on every run | **Accepted**: repo convention (other specs write their evidence the same way); they are the PR's committed proof |
| L1 | Row 6 "claim" test had a dead `goto` + tautological assertion at the end | **Fixed**: removed |
| L2 | `#msg not.toHaveText(GENERIC)` can pass vacuously | **Fixed**: every row 7 test asserts `body` does not contain the generic text |
| L3 | Redundant `window.jcAppOutdated &&` guard | **Accepted**: a harmless fallback to the normal error path if update.js ever fails to load |

Tests after fixes: `cgt-gate.spec.js` 12/12, with `cns-consent.spec.js` + `home.spec.js` 56 passed (Chromium mobile).

## Re-review (head c822c9d)
`code-reviewer` re-read `85c6853..c822c9d`: M1, L1, L2 verified fixed; the published-date rule, header notes and s68
CG12e–h checked. Critical 0 · High 0 · Medium 0 · Low 1 (`published <= current_date` is UTC, so a version dated for
the UAE day activates up to 4 h late: **accepted**, harmless with the page-first bump order in the CGT-a header).

## Test counts
- Full Chromium mobile e2e suite, locally: 1374 passed (run 1). Run 2 = CI on the PR.
- Affected specs after the review fixes: 56 passed (cgt-gate, cns-consent, home); evaluator's own run: 173 passed.
- SQL: see `docs/qa/cgt-db-security-review-2026-12-19.md` (1609 + 2031, both stages).

## Evaluator
### Round 1 (interim), head c822c9d, contract 99fe93eb
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | `jc_join_v2` refuses without a current join consent (CG01–CG04) | HUMAN | Proof is the live `/db-rehearse` dry run; no DB access for the evaluator. Zeeshan confirms from the builder's quoted output or a re-run on c822c9d |
| 2 | claim / invite accept need a current `home_location` row (CG05–CG08) | HUMAN | Same live dry run |
| 3 | Old RPCs `APP_OUTDATED` after migration 2; still work after migration 1 alone | HUMAN | Same live dry run, both configurations |
| 4 | Nothing else gated (CG12) | HUMAN | Same live dry run |
| 5 | Grants; suite passes both parts; s68 fails without migrations; nothing persists | HUMAN | Live dry run + read-only query. Rule 8: `00_grants` diff only adds the three `_v2` names when `jc_join_v2` exists |
| 6 | Page calls `_v2` after the record; never the old names; CNS behaviours hold | PASS | 8 named specs → 173 passed; row 6 tests assert order + empty old-name list; spec diffs are renames only |
| 7 | Out-of-date codes → `#jcUpdate` EN/AR, no generic error, tap reloads | PASS | 6 + 1 AR tests passed |
| 8 | Same banner as a deploy | PASS | Row 8 tests (EN, AR) assert equal text/style/tag/parent; 4 screenshots opened |
| 9 | Staged rollout written in both headers + shared-changes | PASS | Headers and "Apply order at integration" read |
| 10 | Named specs pass; no protected file changed | PASS | 173 passed; protected-file diff empty |
| 11 | Post-merge: live probe | DEFERRED | Needs the live applies |

PASS 5 · FAIL 0 · DEFERRED 1 · HUMAN 5 · CI-LATER 0 → NOT READY. Intent PASS found (b2a29fd2). No final round: rows
1–5 need the live dry run, which only the main session / Zeeshan can confirm (lane rule: no live access needed beyond
the rolled-back rehearsal already quoted), and this lane does not merge.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=c822c9d2d441f8b74f50f6c78e7a785de8878e84 contract=99fe93eb
CODE-REVIEW: critical=0 high=0 head=c822c9d2d441f8b74f50f6c78e7a785de8878e84
