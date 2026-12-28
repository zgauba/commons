# DIM — review, 2026-12-28

Finished rows in seven lists were faded, which made their text too faint (2.8 to 3.9; the minimum is 4.5) in dark and in light. They now take the page's background colour. Tier 2: styles and tests only.

## Checks
| Check | Result |
|---|---|
| Seven contrast tests, dark and light | Pass on Chromium and WebKit; all seven fail on the old styles |
| Pictures of the seven lists, before and after (`docs/qa/dim/finished-rows.jpg`) | Looked at: finished rows sink into the page, every word reads. The Cats pictures leave out the entry's small map, which the test removes |
| Contrast scan at the end of each distinct test, dark and light | 1,586 tests' screens read, including the 24 missed the first time. One finding: a colour `theme-colours.spec.js` sets on purpose |
| Places the scan can't judge (symbols, dropdowns, text near maps) | 640 measured from their own colours, lowest 4.66. Nine kinds that appeared only while a map was loading weren't measured: plain page text and buttons, whose colours `theme-colours.spec.js` covers |
| The faded ✕ on a "done" map pin | A symbol, so the bar is 3:1; at worst 4.23, over any map |
| 84 main-screen pictures, dark | Identical |
| End-of-test pictures, 1,455 tests, dark | 290 differ: the changed lists, or tests whose picture also varies on the same code (rerun to confirm) |
| GitHub `e2e` and `e2e-webkit`, run 52227373783 on 574d74cc | 2,119 and 2,042 passed, 0 failed |

Not read by the scan: 27 tests that close their own browser window first.

## Help pages
None describes a faded row.

## Code review (code-reviewer, on 574d74cc): 0 critical, 0 high, 0 medium, 2 low
| # | Finding | Disposition |
|---|---|---|
| LOW | `contrast.js` doesn't confirm that light came on, and leaves the page dark | Light mode's step 3 (#240) moves it to the shared scanner, which does both |
| LOW | The Cats test relies on the map being built already | Same change: scroll to the row first |
