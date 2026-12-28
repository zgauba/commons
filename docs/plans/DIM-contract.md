# DIM — contract
Status: agreed 2026-12-28 (go-means-done; intent check)
Plan: none, one small fix that light mode's step 3 (`docs/plans/LGT-light-mode-plan.md`, slice c) found and can't pass without. Styles and tests, no database change.

Zeeshan's words, 2026-12-28: "Go" and "keep going with step 3". Step 3 requires no serious accessibility finding on any scanned screen in light, but may not change today's dark screens itself. A contrast scan at the end of every distinct browser test, in dark and in light, found one mistake in four styles, used by seven lists: a whole row is dimmed to show it's finished, which makes its text too faint (2.8 to 3.9; the minimum is 4.5) in both modes. So it's fixed here first.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | All text on every row that is dimmed today is at least 4.5:1, in dark and in light. In Organizer Tools: read feedback, answered Requests, App Health notices, the admin activity log (these four share one style), retired courts and hidden sign-ups. In Cats: hidden entries in the activity log | A test for each of the seven that scans it for contrast in both modes, added to the existing specs that draw them; each fails on today's code | Pass: seven tests, Chromium and WebKit; all seven fail on the old styles |
| 2 | A finished row can still be told from an active one at a glance: it sinks into the page background and keeps the words it already has ("Retired", "Hidden from the map", "Mark Unread"…). Where every row is of this kind (App Health notices, the activity log), the rows stay clearly separate | Pictures of all seven lists, before and after, dark and light, with an active row beside a finished one where the list can show both. Looked at | Pass: `docs/qa/dim/finished-rows.jpg`, looked at |
| 3 | No other text in the app is dimmed below the bar | The scan at the end of every distinct browser test, dark and light, run again, with the 24 tests it couldn't read the first time covered too: no finding left except a colour one test sets on purpose. Everything the scan answers "can't tell" on is listed by kind and looked at or measured; a "can't tell" is never counted as a pass. Disabled buttons and fields don't count (the accessibility rules leave them out) | Pass: 1,586 tests' screens read, the 24 included; one finding, the test's own colour. 640 "can't tell" places measured, lowest 4.66. 27 tests not read (see Re-agreed) |
| 4 | Nothing else changes, in dark or in light | GitHub's full `e2e` and `e2e-webkit` runs on the PR. And dark pictures before and after: every main screen (`shots/theme-pics.spec.js`), and the end of every test in the specs that open Organizer Tools or Cats, the only pages that load the two changed style files. Every picture that differs shows one of the seven lists, or also differs between two runs of the same code | Pass: run 52227373783 on 574d74cc, 0 failed; 84 main screens identical; every other picture that differs is one of the lists or varies on the same code |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| The four styles | `.fblist li.read`, `.ctlist li.retired`, `.sulist li.hidden` in `admin.css`; `.caLog[data-hidden]` in `cats.css` | REUSE; the dimming goes, the page background comes |
| Contrast scan | `@axe-core/playwright` in the specs | REUSE |

Screens to match: the same lists, only these rows look different.
Cost: none. Help pages: none describes a faded row (searched).
Decided (Claude): the page's own background, not a new grey, so every text colour on it is one the colour tests already cover.

Re-agreed 2026-12-28 (self): #3: 27 tests that close their own browser window before the scan looks are left out, because Zeeshan said the testing is excessive. 20 are light mode's own event and map colour tests, which check their colours themselves; 7 are Help, Inbox and Home screens other tests cover.
