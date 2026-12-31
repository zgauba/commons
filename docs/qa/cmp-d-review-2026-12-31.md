# CMP-d review: places in Organizer Tools (2026-12-31)
Contract: `docs/plans/CMP-d-contract.md`. Written by the builder. Both reviews, the fixes and Zeeshan's acceptance are further down.

## What was built
App only. No database change was needed.

| File | What |
|---|---|
| `commons/admin/places.js` (new) | The row in Community, the lists, Places to Check, both spots on one map, Show Homes |
| `commons/admin/place-form.js` (new) | Add and edit, the pin, a court's status |
| `commons/admin/place-import.js` (new) | Reads `.csv` and `.geojson`, the preview, the import |
| `commons/community/report.js` (new) | Report Status, moved out of `community.js` (row 17) |
| `strings/r6.js` | English and Arabic, in marked blocks |

Shared now: `jcPinStart` (where a pin map opens; replaces three copies), `.shut()` on the shared window, `.plhead` (a place's heading).

## Screens matched, and where they differ
- **The list → Events and Info Pages:** same buttons, chips with counts, search and cards. Differs: two buttons share the top line; each card has the place's pin; All is grouped by the residents' headings.
- **Add and edit → an Info page's form.** Differs: closed choices are lists, as groups and kinds are many.
- **Pin → the event's pin.** Same picker, plus the line about Google, and Remove the Pin.
- **Import:** no earlier screen does this. It is made of the shared bullets, cards and chips.

## Decisions Zeeshan would notice
1. The link on a court reads **Open in Bookings**: that tab is called Bookings; the contract says Courts.
2. The date checked: only admins see the date itself, but residents see its month. The form says so, because the contract's "for admins only" isn't fully true of the live app.
3. Show Homes asks before turning on as well as off.
4. A new pin for a place that has none offers Dismiss and See It on Map; there is no old pin to keep or compare.
5. A court can't be set to Coming soon: the database doesn't take it.
6. Emptying the date checked keeps the old date: the database does that.
7. Rows without a `ref` are taken, with a warning that importing them again doubles them.
8. The tick replaces status and pin only. Group, kind, source and evidence of a place already there never change by import.
9. Column names must be the ones listed on the screen; an unknown column is named and ignored.

## Faults found while building, and fixed
- No button in the list worked: a helper was given elements where it takes a selector. Found by the first test run.
- An unreadable answer from the server read as "Imported 0". It now says that it can't tell, with a test.
- In the pictures: missing space around the preview; English names in the Arabic preview; the group repeated under its own heading; "New" hidden under the Street button at 320 px; pins under the zoom buttons; Arabic plural wording; a jumbled `.csv` / `.geojson` line in Arabic.

## Tests run on this Mac
Chromium, 2 workers, unless said otherwise.

| Run | Result |
|---|---|
| `admin*.spec.js`, `button-case`, `community`, `home` | 796 passed, **2 failed**, both fixed: the Community tab's expected list of rows lacked Places (`admin.spec.js`, one name added), and three buttons changed to "One moment…" while saving (now they keep their label and grey out, as on an Info page) |
| After that fix: `admin-places` | 20 passed |
| After that fix: the two that failed, with `button-case` and `admin.spec.js` tests on labels and places | 31 passed |
| `a11y.spec.js`, Organizer Tools and Community, before that fix | 34 passed |
| WebKit: `admin-places`, small phones (320, 360, 393 px; both languages) | 2 passed |
| `strings-parity`, `frm-empty` | 103 passed |
| `theme-colours`, `theme-looks`, the places screens only | 2 passed |
| `hlp-links`, in a run made before the last picture fixes | passed |
| `affected-specs.test.mjs` | 8 passed |
| `.claude/verify.sh` | green |

The full suite was not run here; GitHub runs it.

## Rows
| # | State | Proof |
|---|---|---|
| 1 | Pass | `admin-places.spec.js`, "who sees it" |
| 2 | Pass | "the lists", "the list: loading, failing"; `frm-empty.spec.js` entry 18 |
| 3 | Pass | "a new place", "edit", "a new place from a developer's listing", "a refused save", "Remove asks first" |
| 4 | Pass | "a court: its status is set here" |
| 5 | Pass | The loop over the kinds for places and courts; "Remove Place asks"; "open places unchecked for 6 months" |
| 6 | Pass | "import: the preview", "a failed import", "files that can't be used" |
| 7 | Pass | "importing again" |
| 8 | Pass | The pin screen in both languages, the import screen in English; both show the same string |
| 9 | Pass | "Show Homes" |
| 10 | Pass | `admin-info.spec.js`, the log test |
| 11 | Pass | Small-phone tests in `admin-places.spec.js`; rows in `organizer-screens.js`, `theme-screens.js`, `a11y.spec.js` |
| 12 | Pass | "Pictures yes" (Zeeshan, 2026-12-31), below; `docs/qa/cmp/d-01` to `d-14` |
| 13 | Pass: no Critical or High, below | A row with hostile text and a formula is in the row 6 files and shows as plain text |
| 14 | Pass here; GitHub to come | `admin*.spec.js` in Chromium here; GitHub's runs to come |
| 15 | Pass | Nothing under `commons/help/` or `commons/legal/`; H2 in `LAUNCH-legal-help.md`; `hlp-links.spec.js` |
| 16 | Pass here; `secret-scan` to come | "No real place", below |
| 17 | Pass | `community.spec.js`, existing expectations unchanged, plus the two lines |
| 18 | Pass | `admin-courts.spec.js`: the form already sent only what changed, so the test alone |
| 19 | After the merge | |

## No real place
Read through the diff, 2026-12-31: every added place is a made-up name, nearly all marked "(sample)"; pins are made-up points near the test map's centre; "New name" and the like are test text. The private list was not opened.

## Accepted by Zeeshan (2026-12-31)

"Pictures yes", after seven of the sheets were sent (d-01, d-04, d-08, d-11, d-12, d-13, d-14). The same message named four details, accepted with them:

1. A court's status is changed here, its name and pin in Bookings; the button says "Open in Bookings" (the contract says Courts). A court can't be set to Coming soon.
2. Residents see the month of "date checked", as the live app already does (the contract says admins only).
3. Show Homes asks for confirmation when turned on as well as off.
4. Importing the same file again updates names and notes; status and pin only with the tick; group and kind never. A row without `ref` would be added twice, and the preview says so.

## Findings and what was done
Two reviews of `a1f6bd8d`, 2026-12-31. All fixes are in the app; no database change. "Test" names are in `admin-places.spec.js`. The six new tests were run once against the code before the fixes (an exported copy of `99d60783`): 6 failed, each at the line it is meant for.

| # | Finding | Done | Test |
|---|---|---|---|
| H1 | "Mark All Still Open" sent every old place, its card counted those the search lets through | Fixed: the button sends what the card counts | "Mark All Still Open marks only the places its card counts" |
| H2 | A developer's place with another source in the file showed Open; the database keeps the stored source, so its status wouldn't change | Fixed: the preview looks at the stored source too. The reverse (stored operator, file developer): the database would open it if asked, so the file's Open isn't sent, as row 6 of the contract says, and the preview says "keeps its present status". The test's stand-in server now has the database's rule | "importing again with another source" |
| M1 | "Keep Closed" on a place that isn't closed said it "stays Closed for now" | Fixed: "Keep It", "stays as it is". The same for "Keep as Not Confirmed" on a place that isn't Not confirmed | "a report that no longer fits the status" |
| M2 | A new place whose save got no answer could be added twice | Fixed: the line says it may be saved, and to look under All first | "a new place whose save has no answer" |
| L1 | Saving a removed place promised the list but stayed on the form | Fixed, for a place and a court: back to the list, asked for again, with the line. What was typed is gone, as is the place | "saving what another admin removed" |
| L2 | An action that fails after the organizer left Places says nothing | Left: Info Pages (`ciAct` in `info-editor.js`) does the same. Opening Places again asks the server afresh | None |
| S1 | 20,000 rows and columns froze the tab | Fixed: rows (500) and named columns (50) are counted before any row is read; GeoJSON too, counting its unused properties | "odd files" |
| S2 | An odd GeoJSON coordinate stopped everything without a word | Fixed: only numbers are coordinates; anything unexpected says the file couldn't be read | "odd files" |
| S3 | NUL and half characters reached the server | Fixed: taken out | "odd files" |
| S4 | The places stayed in memory after an admin removed themselves | Fixed: cleared with the other lists | None: nothing on screen shows it |
| Duplicates | The status chip, a place's name, its heading and the month of the last check existed twice | Now once, in `assets/places.js`: `jcPlaceChip`, `jcSpotName`, `jcPlaceHeadHtml`, `jcPlaceMonth` | `community.spec.js`, unchanged |

**Pictures:** none retaken. The new words appear only in cases that no sheet shows.

**Runs after the fixes** (Chromium):
- `admin-places`, `community`, `strings-parity`, `admin`, `admin-admins`: 185 passed, **27 failed**, all in `admin-places` and `community`. The new shared `jcPlaceName` had the name of an older function in `nav.js` (the community's own name) and lost to it, so places had no name. Renamed `jcSpotName`. One new test also set its data up too late.
- After that, `admin-places` and `community` again: **92 passed**. The other three had passed (120) and use nothing that changed but the name.
- `.claude/verify.sh`: green. WebKit and the full suite: not run again here, GitHub does.

## Re-check of the fixes (code-reviewer, 2026-12-31, head `28409ee1`)
APPROVE: 0 critical, 0 high, 0 medium, 3 low. Rows 5 and 6 FOLLOWED; the four shared pieces FOLLOWED.

| # | Finding | Done |
|---|---|---|
| L-a | Blank column names aren't counted by the limit, and every row was still mapped over all of them | Fixed: rows are read over the known columns only. Measured with 60,000 blank columns and 499 rows: 1,639 ms before, 24 ms after, same rows. No test: it would have to time something |
| L-b | The said-date format existed twice | Fixed: `jcPlaceDay` in `assets/places.js` |
| L-c | `plPinsMapHtml` repeats a few lines of the pin picker's map markup | Accepted: the picker's markup is tied to placing one pin; sharing it would change the picker for every screen that uses it |

## Security review of the import (row 13; security-reviewer, 2026-12-31, `a1f6bd8d`)
**0 critical, 0 high, 0 medium, 4 low** (S1 to S4 above, all fixed). Row 13 passes: hostile text shows as plain text, a formula-like cell is only text, only the ready rows are sent, every call checks the Community admin's own community on the server, and residents never see source, evidence, `ref` or who reported.
Known and accepted: a Community admin without Bookings rights can move a court's pin with "Use New Pin" (server behaviour since CMP-c); with the tick, a report that arrives between the preview and the import is overridden, as the screen warns.

## GitHub's first full run (`14257260`): 5 tests failed, three causes, fixed
| Test | Cause | Done |
|---|---|---|
| `button-case`, WebKit, `organizer-place-import` in English and Arabic | Two fold labels broke onto a second line at 345 and 320 px | Shorter: "See Ready Rows", "Columns and Words", and the second one in Arabic. The sheets d-07 and d-08 show the longer words |
| `button-case`, "every button in the source" and "a button whose label is taken out" | The Import button got its label from a helper the check can't read | The label is written in the button; same words |
| `photo-rule`, "every photo picker" | The import's file picker counted as a photo picker | That exact picker, which takes only `.csv`, `.geojson` and `.json`, is let off; any other still counts |

## GitHub's second full run (`bee39c56`)
- The five tests above pass. WebKit and Chromium's shard 2: green.
- **Chromium's shard 1, first try:** cut off by its 20-minute limit after a 7-minute browser download; 1,347 of 1,464 passed, none failed. Only that part was run again, on the same code.
- **Second try:** 1,463 passed, 1 failed: `email-page.spec.js`, "no connection, an error or no answer in 15 seconds" (en). Not touched by this change; it passed in the run before. **Cause:** the test's clock keeps running in real time, and it looked at the button 100 ms before the 15-second limit, so a slow machine got there late. **Fixed:** the clock is stopped before that press. **Proof:** with a 400 ms delay put in on purpose, the old test fails and the new one passes, English and Arabic, Chromium and WebKit.

## GitHub's third full run (`6a4950f4`)
All green: Chromium 1,464 + 1,463 passed; WebKit 709 + 709 + 708 + 708 passed; none failed.

## Evaluator
Round 1 (final), 2026-12-31, HEAD `6a4950f4`, contract `9d9a4d5f`. PASS 17 · FAIL 0 · DEFERRED 1 (row 19, after the merge) · HUMAN 1 (row 12) → NOT READY.

| # | Verdict | Evidence, shortened |
|---|---|---|
| 1, 2, 4, 5, 6, 7, 9, 10, 18 | PASS | The named tests in its own run: 514 passed, 0 failed |
| 3 | PASS | Residents see the month of the date checked, live before this branch; Zeeshan was told before "Pictures yes" |
| 8 | PASS | The Arabic import screen has no test of its own: read in the code (same string) and seen on d-07 |
| 11 | PASS | Its own second run, 18 passed; the same tests in CI, both engines |
| 12 | HUMAN | He was sent 7 of the 14 sheets. Not sent: d-02, d-03 (All, No Pin, beside Events) and d-10 (Show Homes off). Two import fold labels changed after his yes |
| 13 | PASS | 0 critical, 0 high; later fixes re-read by the code reviewer, not the security reviewer |
| 14 | PASS | `e2e` and `e2e-webkit` green, every shard |
| 15 | PASS | Nothing under help or legal; the `?` is covered by `hlf-help` in CI |
| 16 | PASS | The diff compared with all 84 names of the private list: no match; `secret-scan` green |
| 17 | PASS | `community.spec.js` 66 passed, its diff only adds lines |
| 19 | DEFERRED | Needs the merged, live site |

Contract: only Pass/Fail cells changed since `c1affb29`. No test weakened. No flakes, re-agreed rows or disputes.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=6a4950f46fa547daa6b3fee20915e51ebe0cfa7d contract=9d9a4d5f
CODE-REVIEW: critical=0 high=0 head=6a4950f46fa547daa6b3fee20915e51ebe0cfa7d
