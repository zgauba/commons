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
