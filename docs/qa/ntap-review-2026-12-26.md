# NTAP review, 2026-12-26
Change: a tapped notification opens its page when Commons is already open (`docs/plans/NTAP-contract.md`, zgauba/commons#226).

## Code review, round 1 (uncommitted diff): 0 critical, 0 high, 4 medium, 4 low
| # | Finding | Disposition |
|---|---|---|
| 1 | A waiting automatic update could cancel the tap | Fixed: `leaving`; tested |
| 2 | A late message could move someone minutes later | Fixed: ignored after 30 seconds; both sides of the limit tested |
| 3 | A page slow to answer can still lose a half-typed form to `navigate()` | Accepted, in the contract: as before this change |
| 4 | `openWindow()` after a one-second wait may be refused | Changed to half a second. The browsers' real limits were not verified |
| 5 | Focus refused, page answered: nothing comes forward | Fixed: a new window; tested |
| 6 | Ticked boxes and picked photos aren't noticed | Accepted, in the contract: automatic updates have the same limit |
| 7 | Banner wording untrue when nothing was typed; no close button | Wording fixed; no close button accepted, in the contract |
| 8 | Tests didn't prove "once", a waiting update or a late message | Fixed |

## Code review, round 2 (2279a39): 0 critical, 0 high, 1 medium (3 above), 4 low
| # | Finding | Disposition |
|---|---|---|
| A | The used banner is still there after Back and holds updates back | Fixed, tested |
| B | The "under the banner" test could pass without its guard | Fixed: fails 5 of 5 with the guard removed |
| C | Updates stay off if the page was never left (offline) | Fixed: they resume after 30 seconds. No test |

## Tests on this Mac
Chromium: sw + update 41 passed. WebKit: update 15 passed. Full suite: GitHub, on the PR.

## iPhone check (contract row 7)
Zeeshan, 2026-12-26, on the branch's preview: "it works". The preview was built from `2279a39`. The commit after it (`8609907`: findings A, B, C) came later and is not in what was tapped. It changes `update.js` in two places: the used banner is cleared, and updates resume after 30 seconds. The worker (`sw.js`) is the same. Row 8 repeats the check on commons.ae with everything in.
