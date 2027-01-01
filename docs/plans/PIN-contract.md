# PIN — contract: Back and the tabs stay at the top

Status: agreed 2027-01-01 (Claude; intent check)
Plan: /plan-change in session, 2027-01-01, after trial pictures of the real app. Tier 2 (screen logic), look-and-feel rule of 2026-12-30.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On a page with tabs (Events, Bookings, Marketplace, Borrow, Pets, Community Cats, The Community, My Home, Organizer Tools), scrolling past the tabs leaves that row, and nothing else, at the top edge, at most 54 px tall; a tab tapped there switches as it does today. The logo row and the heading scroll away as today | `tests/e2e/specs/pin-row.spec.js`, a loop over the nine screens, EN and AR | Pass: `pin-row.spec.js` row 1: nine screens, EN and AR, Chromium and WebKit, 86 of 86 in the file |
| 2 | On an inner page with tabs (a cat, a pet, an event), the stuck row starts with Back, fixed at the left (the right in Arabic): it stays put when the tabs are scrolled sideways, and it does what the Back in the logo row does | Same file: position before and after a sideways scroll; the page it leads to | Pass: Same file, row 2: a cat, a pet, an event at 320 px, EN and AR; the page before opens at its top; the chosen tab stays in sight |
| 3 | On an inner page without tabs, once the heading has scrolled away a row of 44 to 54 px shows Back and the page's title on one line, cut with "…" when too long; it goes when the heading is back in view | Same file, a settings screen and a form, EN and AR | Pass: Same file, row 3: a settings screen and a form, EN and AR |
| 4 | When the tabs don't all fit, a thin scroll bar under them shows how much there is and where you are; it moves as the tabs are scrolled sideways, mirrored in Arabic; tabs that fit have none | Same file: Organizer Tools and Community Cats at 375 px, My Home without | Pass: Same file, row 4: Organizer Tools and Community Cats, EN and AR; My Home has none |
| 5 | The row covers nothing you have just been taken to: a field with a missing answer, a message, a heading reached by link or keyboard ends up below it. Map buttons and pop-ups on the page pass under it; a full-screen map, windows and the photo viewer cover it | Same file: an event form with a missing field, keyboard focus moving up, a full-screen map, a window | Pass: Same file, row 5: an event form, keyboard focus moving up, map buttons, a full-screen map, a window |
| 6 | While someone types in a field on a touch screen, no row is stuck; it returns afterwards, and nothing on the page moves | Same file | Pass: Same file, row 6: nothing moves; a tap that ends the typing reaches its button; a removed field lets the row return |
| 7 | Screen readers and the keyboard meet Back and each tab once, and the top of every page looks as it does today (except the scroll bar of row 4) | axe on a stuck row of each kind; the existing suites; pictures | Pass: Same file, row 7: axe on the three kinds of row, one Back; `docs/qa/pin/` |
| 8 | Pictures: a page with tabs, an inner page, an inner page with tabs, Organizer Tools: top and scrolled, 320, 375 and 390 px wide, EN and AR, light and dark, a long name | `docs/qa/pin/`, looked at | Pass: `docs/qa/pin/`, 10 pictures, looked at |
| 9 | Everything else works as it did | `e2e` and `e2e-webkit` green on the PR: 4 of 4 Chromium and 6 of 6 Safari groups green at `e1664936` (GitHub run 53170718406) | Pass |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Tab row | `jcTabsHtml`, `jcTabsWire`, `jcTabsOverflow` (`assets/nav.js`), `.subtabs` | EXTEND: a wrapper round it, every caller unchanged |
| Back | `jcBack` (`assets/nav.js`) | REUSE: the row's Back presses it |
| Row that stays at the top | Help's `.topbar` and `.hlpcrumbs` (`help/help.css`) | Same idea (page-coloured, room kept for jumps); Help itself is unchanged |
| More tabs past the edge | the fade `.more-start` / `.more-end` | KEEP, with the scroll bar Zeeshan asked for |

Screens to match: every screen → itself today, at the top of the page.
Help pages: none, no step or name changes.
Cost: none. No database change.

Decided (Zeeshan, 2027-01-01): Back anchored to the left; a scroll bar to show there are more menu values.
Decided (Claude): one row at most, never two: a small phone keeps its room.
Decided (Claude): the small logo bar isn't built: same room, less use.
Decided (Claude): Help is left alone: its bar already stays.

## Main risks
| Risk | Answer |
|---|---|
| The row hides a map button or the field you were taken to | Row 5 |
| The page jumps when the row sticks or lets go | It keeps its own place in the page; rows 1 and 6 measure it |
| Back read out twice | Row 7: the second one is for touch only |
