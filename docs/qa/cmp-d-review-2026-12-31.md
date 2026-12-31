# CMP-d review: places in Organizer Tools (2026-12-31)
Contract: `docs/plans/CMP-d-contract.md`. Written by the builder. **Still to come:** the independent code review, the security review of the import (row 13), GitHub's full run, Zeeshan's acceptance (row 12).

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
| 12 | **Open, Zeeshan** | `docs/qa/cmp/d-01` to `d-14`; the builder looked at each |
| 13 | **Open, security review** | A row with hostile text and a formula is in the row 6 files and shows as plain text |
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
