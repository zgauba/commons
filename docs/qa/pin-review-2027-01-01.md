# PIN — review, 2027-01-01

Change: one slim row stays at the top of a scrolled page (`docs/plans/PIN-contract.md`). Tier 2, look-and-feel rule of 2026-12-30: pictures, one GitHub run, a code review
because button code changes, no evaluator or security review, Zeeshan's word for the merge.

## Code review
`code-reviewer`, three rounds: `dad1e233`, the fixes at `133f7228`, the last small change at `e1664936` (APPROVE, nothing open).

| Finding | Severity | Disposition |
|---|---|---|
| The row's Back, pressed from far down, opened the page before partway down | High | Fixed: to the top first, when the page before is drawn in the same page. Rows 2 and 3 failed on the old code (6 tests), pass now |
| `typing` could stay on when a focused field is removed (Safari says nothing), so no row stuck | Medium | Fixed: the field is remembered and let go once it is gone. Not cleared on every update, as first suggested: that would bring the row back in the middle of a tap. Own test, failed on the old code |
| Back's room could push the chosen last tab under the edge fade | Low | Fixed: it is brought back into sight. Own test, failed on the old code |
| A test line that could never fail | Low | Removed |
| The Back icon drawn twice in `nav.js` | Duplicate | One constant |
| The comment about `jcTabsOverflow` now sits above the icon's constant | Low | Fixed: both moved above it |

While a screen is busy saving, its Back can refuse: the page then goes to its top and stays. Accepted: the same as scrolling up and pressing the Back there.

## Found while building
- The Sign Up tab on an event had a stray margin that made its row 18 px too tall: fixed.
- Three Safari-on-a-Mac failures from the Mac mini's full run: one real (the Filters button didn't take the focus back), fixed; two tests pressed Tab where Safari on a Mac needs Alt+Tab.
- A row that came back in the middle of the tap that ended the typing swallowed that tap (`marketplace.spec.js`): it now comes back just after.

## Pictures looked at
`docs/qa/pin/`, all ten: a page with tabs, an inner page, an inner page with tabs, Community Cats, Organizer Tools, an event; top and scrolled; 320, 375 and 390 px; EN and AR; light and dark; a long name.
Taken before the review's fixes, which change nothing in them. The pet's page is empty below its row when scrolled because the sample page is short and was stretched. The event page and the 390 px settings page are too short for the row to stick.

## Tests
| Run | Result |
|---|---|
| `pin-row.spec.js`, Chromium and WebKit, after the fixes | 86 of 86 |
| The Mac mini: the three failures, with the fixes | 30 of 30; both spec files 87 passed |
| `.claude/verify.sh` | green |
| GitHub at `133f7228` | 3 failures, all source rules: `button-case` (2: the row's Back wasn't on the list of buttons without words) and `photo-rule` (the typing check read as a photo picker). Both fixed |
| `pin-row`, `button-case`, `photo-rule`, `page-rules`, Chromium, after that | 424 passed |
| GitHub `e2e` and `e2e-webkit` at `e1664936` | 4 of 4 Chromium and 6 of 6 Safari groups green at `e1664936` (GitHub run 53170718406) |

## Plan conformance
| Plan row | Plan said | Result | Evidence |
|---|---|---|---|
| Tab row | EXTEND, callers unchanged | FOLLOWED | `assets/nav.js` `jcTabsHtml`, `jcTabsWire`; no caller edited |
| Back | REUSE `jcBack`, the row presses it | FOLLOWED | `assets/nav.js`, the click handler of `.pinback` |
| Row at the top | Help's idea, Help unchanged | FOLLOWED | `assets/app.css` `.pinrow`; `help/help.css`; early return in `jcPinUpdate` |
| More tabs past the edge | KEEP the fade, add the scroll bar | FOLLOWED | `assets/app.css` `.tabscroll`, `jcTabsOverflow` |
| Screens to match | every screen → itself today | FOLLOWED | `docs/qa/pin/`, top of each page |

## CTG, row 15 (post-merge proof of #309)
Merge `eb794d63`: five changed files identical on commons.ae; `tests/sql/compare_live.sh` PASS, 2578 the same, 0 unexplained. Zeeshan looked at App Health, station editing and the six pins on a phone: good.

## Merge evidence
TIER: 2
CODE-REVIEW: critical=0 high=0 head=e166493620e4f7374c64bc85b0d0b80429eead24
