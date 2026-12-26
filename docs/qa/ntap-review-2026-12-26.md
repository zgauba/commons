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

## Code review, round 3 (89c70c8): 0 critical, 0 high, 1 medium (3 above), 2 low
A, B and C confirmed fixed, nothing new. Low: ticked boxes and picked photos (6 above, accepted); the 30-second reset has no test (accepted: it only matters offline).

## Independent check, round 1 (89c70c8): row 4 failed
With a page open, a refused link took that page to the homepage; the plan says it moves nothing. Fixed in `sw.js`: a refused or missing link now only brings the open page forward. With no page open, the app root opens as before. Two older test lines expected the app root to be stored with the notification; they now expect no link. Seven tests added.

## Tests on this Mac
Chromium: sw + update 48 passed. WebKit: update 15 passed. Full suite: GitHub, on the PR.

## iPhone check (contract row 7)
Zeeshan, 2026-12-26, on the branch's preview: "it works". The preview was built from `2279a39`. The commit after it (`8609907`: findings A, B, C) came later and is not in what was tapped. It changes `update.js` in two places: the used banner is cleared, and updates resume after 30 seconds. The worker (`sw.js`) changed after that only for a refused or missing link; the path of a real link, which is what was tapped, is the same. Row 8 repeats the check on commons.ae with everything in.

## Code review, round 4 (2c09a6e): 0 critical, 0 high, 1 medium (3 above), 2 low, all accepted
The refused-link fix is right; a real link's path is unchanged.

## Independent check, round 2 (2c09a6e): 7 pass, 1 after the merge (row 8)

## Merge evidence
TIER: 2
EVALUATOR: READY head=2c09a6eb02f8028282518c80c2ffca38ad68e69c contract=fbdb5380
CODE-REVIEW: critical=0 high=0 medium=1 low=2 head=2c09a6eb02f8028282518c80c2ffca38ad68e69c
