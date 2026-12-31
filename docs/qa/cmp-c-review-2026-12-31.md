# CMP-c review: Report Status and Drop a Pin (2026-12-31)
Contract: `docs/plans/CMP-c-contract.md`, blob `77b078b4ce479cb18a0d7fe26c61f4e267153da0`. Intent check: FIX on the first version (`0aa73d79`), corrected before any code, then PASS on this one.
Part c1 (database) is **live since 2026-12-31** ("The live step", below). Part c2 (screens) is built and tested on stubbed data; see "Part c2" at the end.

## The live step (c1), 2026-12-31
After `main` with DIG-b5's gaps (#290) was merged into this branch; the two migrations replace no function in common.
- Rehearsal with both: **REHEARSAL PASS, 9860 checks, 98 test files** (9819 + the 41 of DIG-b5), on the empty copy and with `--residents`. `MIN_CHECKS` is 9860.
- `compare_live.sh --without` this migration: COMPARISON PASS, 2474 the same, 0 unexplained. Applied with `build_apply.sh`. After: **COMPARISON PASS, 2487 the same, 26 known differences, 0 unexplained**.
- Read back at 10:37 UTC: 112 migrations, the last `20270102100000`; 20 cron jobs. `jc_place_reports` and `jc_places` had 0 rows, so no older answer was changed. Security advice: the same 5 kinds as before.

## Zeeshan's answers, after the contract was written
Question box, 2026-12-31 08:21 UTC. The contract says no answer is on record; its text stays as it passed.
- 20 reports a day per home, all places and courts together: "Keep 20 a day, go ahead (Recommended)".
- Who handles reports about courts: "Community admins, go ahead (Recommended)".

## Rehearsal
- `tests/sql/rehearse.sh` with migration `20270102100000_cmp_c1_reports.sql`: **REHEARSAL PASS, 9819 checks, 97 test files** (9669 before CMP-c; 9781 before the first review's fixes, 9817 before the second's). Run once on the empty copy and once with `--residents`, between 13:14 and 13:19 Dubai time, under both of the mini's locks. (The digest lane's run without the locks was at 12:50 to 12:52; no run counted here overlaps it.)
- Rows from before the migration (`cmpc1_undo_before.sql`, `cmpc1_undo_rows.sql`): of what one home had said about one place, only the latest answer and the latest note still count. A "Temporarily closed" that had changed the status stays in Places to Check.
- Two real sessions at once (`tests/sql/probes/cmpc1_two_sessions.sh`), the second seen waiting each time: two homes closing one place → closed once, both in Places to Check; one home sending its 20th report twice → one taken, one refused.
- How long the residents' list takes (`tests/sql/probes/cmpc1_speed_after.sql`): 500 places, 20 courts and 2,000 answers from 40 homes, five times: 44, 43, 43, 43, 43 ms on the Mac mini.
- The undo file ran after the migration, on rows only the migration allows. Functions with their rights, columns, rules and indexes were then the same as before, and the older places were still there, with each home's latest answer (`tests/sql/probes/cmpc1_undo_*.sql`). The undo deletes replaced reports, the older ones included.
- The tests were tried against a blank migration and six with one rule broken. Each run failed at the check meant for it:

| Migration tried | Failed at |
|---|---|
| None of it | `s71` CP02; `s97` RC01, refused by the old 30-day limit |
| A replaced answer still counts | RC03 |
| No daily stop | `s71` CP26, RC20 |
| A court's hidden row can be reported as a place | RC38 |
| An item that changed the status goes when its home changes its answer | RC07 |
| Unpublished courts listed | RC30 |
| A court nobody has checked is in the 6-month list | RC55 |

After the review fixes, one new rule broken at a time:

| Migration tried | Failed at |
|---|---|
| A home nobody lives in counts | RC16b |
| An answer from in between still counts | `s71` CP13c |
| A replaced note is kept | RC05c |
| The log leaves out the action | RC58 |
| A "Not open yet" that changed the status goes when its home changes its answer | RC07j |
| An answer taken back is still in the item | RC09b |
| Older answers are not marked | the probe on older rows |
| No lock on the place | two sessions: both homes only counted, still Open |
| No lock on the home | two sessions: 21 reports taken |
| A new family brings back what the one before said | RC16e |
| A new family's report replaces the one before's note, pin and "Closed for good" | RC17e |

## Reviews of c1 (`e22d301b`), 2026-12-31
Database: APPROVE, 0 critical, 0 high, 0 medium, 8 low. Security: CHANGES NEEDED, 1 high. What was done:

| # | Finding | Disposition |
|---|---|---|
| 1 | **High.** One person could count as two homes: report, leave the home, claim another number, report again | **Fixed.** Only homes somebody lives in count, for the two-home rule and in the counts neighbours see (`jc_place_votes`, the one place with the rule). What already changed a status, notes and pins stay in Places to Check when the home empties. RC16 to RC18 |
| 2 | An opposite answer given between the two that changed a status still counted after the change | **Fixed.** It stops counting when the status changes. `status_at` stays the time of the first of the agreeing answers, so those are still shown. RC19, five combinations; `s71` CP13c |
| 3 | A home's older answers from before this migration still counted | **Fixed** in the migration, by the rule for new reports |
| 4 | `jc_admin_court_status_set` changed the row without locking it first | **Fixed**, as `jc_admin_place_check` does |
| 5 | A replaced note was kept | **Fixed.** The note is cleared; the row stays for the daily stop. RC05c |
| 6 | The import's limit of 1000 counts courts' rows | **For part d.** One line in `jc_admin_places_import`, but contract row 7 leaves that function unchanged |
| 7 | The log didn't say that a court's pin was taken from a report | **Fixed.** The line names the court and the action. RC58. The log can be read by Community admins only, so a Bookings-only admin still can't see it |
| 8 | Tests: a twin of RC07 for "Not open yet"; a home that took its answer back; a date that could be wrong at midnight; two sessions | **Added**: RC07g to RC07k, RC09, RC10d and RC20 read the date from the rows, the two-session probe |
| 9 | Courts' rows were built once per column | **Fixed**, lateral form |

### Second reads, at `29be52af`
Database: APPROVE, 0 critical, 0 high, 0 medium. Security: APPROVE, 0 critical, 0 high, 1 medium, 2 low. What was done:

| Finding | Disposition |
|---|---|
| **Medium.** An emptied home's old answer counted again once a new family claimed it | **Fixed.** An answer counts only while someone who already lived there when it was given still does (`jc_place_votes`). RC16e: an answer planted in an unclaimed home, then the real family moves in: still 1 home. RC18: a new family doesn't bring back the old answer. The fixtures of `s71` and `s97` now say their homes have been lived in for two years, so a test that makes a report older keeps its meaning |
| Low. A newcomer's report replaced the previous family's note, pin or "Closed for good" | **Fixed.** A home replaces only what it said since its longest-standing member moved in. The daily stop still counts every report of the home. RC17e |
| Low. The number of homes in Places to Check could be raised by one person moving | **Fixed here**, by the same test, never below 1. RC17b |
| Low. The two-session probe printed whether the second session waited, but didn't fail on it | **Fixed** |
| Speed of the residents' list | Measured: 43 to 44 ms, see Rehearsal |

The marking of older answers in the migration goes by home number alone, and doesn't retire opposite answers from before an earlier change. Live's rows are counted before the apply.

Known, not fixed:
- Someone in a home where others stay can still leave it and claim another number: both homes count, because both are lived in.
- When the only member who lived in a home at the time of an answer leaves, the answer stops counting, also if someone who joined later still lives there. They can answer again.
- A new home starts a new count of 20 reports a day.
- A family's note can stay for up to 180 days after they moved out. Follow-up: clear it in `jc_home_vacated`.
- Database L7: a Bookings form opened before an admin took a new pin can put the old one back. Check in part d.
- Database L8: a replaced "Temporarily closed" on a Coming soon place stays in Places to Check. Kept on purpose.

## Existing tests changed (`s71_cmp_places.test.sql`)
| Check | Was | Now |
|---|---|---|
| CP02 | The residents' keys | The same and `court`, `notopen_count`, `notopen_last` |
| CP11 | The same home again within 30 days is refused | Taken, still one home; `again_on` is empty |
| CP13c | An "It's open" given between the two "Temporarily closed" is still shown after the change | No longer shown: it is from before the change (finding 2) |
| CP23, CP23b | Refused within 30 days, allowed after 31 | Taken twice at once, and again after a month |
| CP27 | The report's columns | The same and `superseded`; still none for a person |

The variable `today_plus30` went with them. `00_grants` gained two names in a block of its own.

## What the migration changes (row 7)
- **Tables:** `jc_place_reports` (kind `not_open`, column `superseded`); `jc_places` (column `facility_id` with its three rules).
- **New, for signed-in members:** `jc_court_report`, `jc_admin_court_status_set`. **New, callable by nobody:** `jc_place_courts`, `jc_places_shown`, `jc_court_row`, `jc_place_votes`, `jc_place_report_any`.
- **New bodies, same signatures:** `jc_place_json`, `jc_places_list`, `jc_place_report`, `jc_admin_places_list`, `jc_admin_place_save`, `jc_admin_place_remove`, `jc_admin_place_check`.
- Not touched: `records_retention`, every Bookings function, cron jobs and triggers. The only other functions that read these two tables are the 180-day clean-up, the import and "Still Open" for admins. The digest shows no places.

## To know
- The migration changes existing rows: a home's older answers about the same place are marked as replaced and lose their note. No place's status changes.
- The import's limit of 1000 places counts courts that have a status row; adding a place by hand doesn't. The import function is unchanged; part d changes it (finding 6).

## Row 19: no real place
Every place, court and person in the new files is made up; places and courts are marked "(sample)" and pins sit around the test community's centre. The filler name `court` in a court's row is never shown.

# Part c2: the screens
**Still open for c2:** Zeeshan's acceptance of the pictures (row 17); GitHub's `e2e` and `e2e-webkit`. WebKit was not run locally. **c1 goes live before c2 is merged:** on the old database every court would show as Not confirmed.

## What was built
- **Report Status** on every place and court, in the popup and on the card. The window has the choices of row 9, a note for Wrong Details, a pin step, and the outcome in words.
- **"Know where it is? Drop a Pin"** on the card of a place or court without a pin.
- **Counts and dates** on cards and popups; "Last checked" with "Still Open?" after more than 6 months. Only the month is stored, so exactly 6 months back doesn't count yet.
- **Courts take their status from the places list.** If it can't be loaded they show as Not confirmed.
- **Organizer log:** words in English and Arabic for `place_check` and `court_status`, which would have shown as code names. A court's pin moved from a report has its own line.

## Screens matched
| New | Matches | Differs |
|---|---|---|
| Report Status window | "I Have Their Parcel" window, with the shared `label.check` list | Taller, so it scrolls |
| Pin step, Drop a Pin | My Home's pin screen, the shared picker | Inside the window, with a lower map |
| No home yet | The parcel window's "Add your home first" | Words only |
| Card, popup | Part b's own | Lines and buttons added; the popup's status moved up under the name; one taller than the map scrolls, with its buttons always in sight |

## Tests
- Mobile Chromium, 2 workers, 14 specs (community, a11y, button-case, admin-info, admin, strings-parity, courts, map-tiles, cats, home, looks-pins, theme-looks, page-rules, events): 1095 tests, **1093 passed, 2 failed**. Both were in `button-case`: its source check couldn't read the labels of the window's two buttons. Three lines added to `button-labels.js`; `button-case` alone then: **313 passed**. The other 13 were not run again, as no app file changed after that run.
- After the popup and code review fixes: community, a11y, button-case, looks-pins, theme-looks and strings-parity, **617 passed**, 0 failed.
- After the second look's fixes: community, a11y, button-case and strings-parity, **560 passed**, 0 failed.
- New in `community.spec.js`: report status, counts and still open, a court's status, small phones in English and Arabic. Extended: "escaping", part b's button lists, the organizer log test in `admin-info.spec.js`, four rows in `theme-screens.js`.

## Found and fixed while testing and looking at the pictures
| Found | By | Fix |
|---|---|---|
| A pin's name kept the old status after a report: Leaflet reuses the element | Test | The name is set again |
| In a tall popup, Report Status was below the fold with nothing to show it | Pictures | The buttons stay at the bottom of a popup that scrolls. Test at four widths |
| After a refusal, the message sat on the window's edge and Send Report was out of sight | Pictures | Both come into view. Test |
| At 320 px, Find Me almost touched the ring | Pictures | A higher map. Test: at least 12 px |
| "18 Dec" broke over two lines | Pictures | Day and month stay together |
| At 320 px a popup's status was cut in half | The coordinating session, on sheet 12 | Status right under the name; kind and distance on one line below; the group's name only where the kind is "Other". The popup sits closer to the map's top. While there is more to read, the text fades out and an arrow shows beside the buttons. Homes' popups are unchanged. The small-phone test checks it for a place and a court with a long name, at four widths in both languages; on `e88f0814` it failed with the court's status 54 px too low |

With the first three layout fixes taken out, the two small-phone tests failed at the popup check and the refusal test failed at Send Report. The 12 px check was not reached in that run, so it has not been seen failing.

## Pictures (row 17, accepted by Zeeshan 2026-12-31)
15 sheets, all looked at: 390 and 320 px, English and Arabic, light and dark, beside a reference where there is one. "Every answer" and the organizer log are in fewer combinations. They are in `docs/qa/cmp/`, `c-01` to `c-15`. Zeeshan was sent 01, 05, 08, 12 and 15.

## Known, not fixed
- `place_save`, `place_import`, `place_remove`, `place_still_open` and `homes_set` still show as code names in the organizer log: part d.
- Until part d there is no screen for Places to Check: reports wait in the database.

## Rows 18 and 19
Nothing under `commons/help/` or `commons/legal/` changed; P4 and H2 in `LAUNCH-legal-help.md` cover this part. Every place, court and pin in the c2 tests is made up and marked "(sample)" where it has a name that shows.

## Code review of c2 (`e88f0814`), 2026-12-31
0 critical, 0 high, 1 medium, 8 low; approved. What was done, in the change after that commit:

| # | Finding | Disposition |
|---|---|---|
| M1 | The focus was lost when the answer came after the window was closed | **Fixed** (`focusKeep`, also when a list loads again). Test: "closed while sending" checks the focus |
| L1 | After Try Again an open popup contradicted its pin | **Fixed.** The popup follows whenever the status, the counts or the last check change. Test: "a court's status" |
| L2 | The pin step could send a spot nobody chose | **Fixed.** Until the map is moved, by hand or with Find Me, nothing is sent and the window says "Move the map to the right spot first, then send." Zooming on the spot doesn't count as moving. My Home's screen is unchanged. Tests for a place, a court, zoom and Find Me |
| L3 | After Drop a Pin or Still Open?, the focus went to another button | **Fixed.** The button of the same sort, else the place's Report Status. Test with Drop a Pin |
| L4 | A popup's height limit was fixed when its pin was made | **Fixed.** Set when the popup opens. Test: the screen gets lower after the pins are made |
| L5 | A check in `community.spec.js` couldn't fail | **Fixed.** It now looks for doubled ids while the pin step is open over the map |
| L6 | Two outcomes weren't in the cases | **Added**: already Not confirmed; counted |
| L7 | Signed out had only general words | **Fixed.** The app has no route for a write refused this way, so it has its own words in both languages |
| L8 | `community.js` is past 800 lines | **For part d:** move the Report Status block to its own file |

Also noted: `jcNoHomeHtml` isn't used, because the window matches the parcel window, as the contract asks.

Seen failing: M1, L1 and L2 on the reviewed code; L3 and L4 with only that fix taken out. L6 tests words that were already right.

## Second look at c2 (`867c997e`), 2026-12-31
0 critical, 0 high, 0 medium, 3 low; approved. M1 and L1 to L7 confirmed fixed. What was done, in the change after that commit:

| # | Finding | Disposition |
|---|---|---|
| N1 | The "more below" arrow stayed hidden when a popup was closed at its end and opened again | **Fixed.** Checked again each time a popup opens. The small-phone test closes and reopens |
| N2 | An open popup kept its height when the map got smaller | **Fixed.** When the map changes size, an open place or court popup is laid out again from its top. The small-phone test: out of Full Screen with Escape, then a higher and a lower screen, at 320 px |
| N3 | A pinch or wheel zoom away from the middle counted as choosing a spot | **Fixed**, in this window only: wheel, double tap and pinch zoom around the centre. Leaflet 1.9.4 reads these options at each zoom, so they can be set on the finished map. My Home's picker is unchanged. The "each choice" test does all three, for a place and a court |
| L7, again | A session that has really ended is refused by the database itself ("permission denied", 42501) and showed the general words | **Fixed**, one line: the same signed-out words. Both RPCs are granted to signed-in people only, so that code means signed out here. Test: the refusal test |

Seen failing: N1, N2 (popup outside the map after Full Screen), N3 for each of the three ways to zoom, and L7.

CODE-REVIEW: critical=0 high=0 head=867c997ebd09bcd80b359dd3cd5902625e33a851

## Third look (`65a3294c`), 2026-12-31
Only the fixes made after the second look, and the merge of `main` (it changed nothing under `commons/` or `tests/e2e`). Read only, no tests run. 0 critical, 0 high, 0 medium, 1 low; approved. N1 to N3 and L7 confirmed fixed, their tests not empty.

| # | Finding | Disposition |
|---|---|---|
| P1 | With the keyboard focus on a court popup's Book button, a change of the map's size moves the focus to the selected tab (`focusKeep` restores Report Status only) | **For part d**, with the split of `community.js`. Needs a keyboard and a resize with that one button focused |

CODE-REVIEW: critical=0 high=0 head=65a3294c6576eb1ad7f484dde1b49cccf752a940

## Plan conformance (code reviewer, at `d6878726`, by reading only)
| Plan row | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| 1 to 6 | FOLLOWED | migration:47-110, 147-211, 223, 265, 286-287, 338-410; `s97`:104-182, 195-224, 284-398, 410-526 |
| 7, 8 | FOLLOWED; the runs themselves are recorded above, not readable from code | migration:110, 241; `run.sh`:23; "The live step" |
| 9 to 13 | FOLLOWED | `community.js`:63-107, 312-318, 524, 706-868; `community.spec.js`:1200, 1240, 1333, 1387, 1464, 1494 |
| 14 | FOLLOWED, one deferred focus case (P1) | `community.css`:26; `theme-screens.js`:216-219; `community.spec.js`:1540 |
| 15, 18, 19 | FOLLOWED | `community.js`:755; `community.spec.js`:491; `s97`:529-532; nothing under help or legal |
| 16, 17, 20 | Can't be judged from code | GitHub's run; Zeeshan; after the merge |
| Screens to match, all five | FOLLOWED (the popup's status moved up, recorded in "Screens matched") | `community.js`:311-320, 524, 753-800, 811-835 |
| Decided, all lines | FOLLOWED | migration:157-195, 265, 286-287, 343, 389; `community.js`:706-728 |

Duplicated code the reviewer found:

| Duplicate | Places | Answer |
|---|---|---|
| `shut()` | `community.js`:765 and :602; near-copy `nav.js`:414 | NOT FOLLOWED |
| Invisible-character pattern | `community.js`:846, `rich.js`:41 | NOT FOLLOWED |
| Wrapping row | `community.css`:27 `.cmask`, `mapui.css`:52 `.sortedby` | NOT FOLLOWED (minor) |
| Pin map's starting centre and zoom | `community.js`:812-816, `home.js`:189-191 | NOT FOLLOWED (minor) |
| "Add your home first"; the answer said on the page when the window is closed | `community.js`, both windows | Allowed: the contract asks to match the parcel window |

Proposed: these four go into part d, which moves the Report Status code to its own file and touches all four places. None changes what anyone sees. **Zeeshan's to accept, with the merge.**

## GitHub's first run (`d6878726`), and the fix
All green but `e2e-webkit` shard 2: the small-phone test, in English and in Arabic, at 320 px. A real fault, not a flake: GitHub's Safari engine draws with a wider font, so a court popup's buttons took three rows and cut the status, and in Arabic Report Status touched the arrow. With an iPhone's own font it fitted with no room to spare.
- **Fix (`community.css`):** The Community's map is at least 310 px high (was 260; only screens lower than about 675 px notice), and Report Status keeps room for the arrow.
- **Test:** its height limits follow the new map. It leaves Full Screen with the button instead of Escape: with the focus on the map, Leaflet closes the popup on Escape as well, which made the test fail sometimes in WebKit.
- **Checked:** the two tests pass in WebKit, and in a temporary copy with wider letters that gave the same three rows of buttons; `community.spec.js` in Chromium passes.

**Read of the fix (`21882ef9`)**, code reviewer, reading only: 0 critical, 0 high, 0 medium, 2 low; approved. The test isn't materially weaker.

| # | Finding | Disposition |
|---|---|---|
| Q1 | On a low landscape phone the map (310 px) can be taller than what is in view | **For part d:** the higher floor in portrait only. Full Screen works there meanwhile |
| Q2 | "Still Open?" in a popup that scrolls gets the arrow's 20 px as well | **For part d:** cosmetic, one selector |

## Evaluator
### Round 1 (final), 2026-12-31, HEAD 25fe5d05, contract 77b078b4
CI: run 52952571228 on `21882ef9`. Chromium 2880 passed, WebKit 2787 passed, 0 failed, no retries (WebKit shard 1 ran twice: the first was cut off at its 20-minute limit after a slow download, 663 of 697 passed, none failed). It ran the rehearsal itself: 9860 checks, REHEARSAL PASS, with the undo probes.

| # | Verdict | Evidence, shortened |
|---|---|---|
| 1 | FAIL | `contract rewritten without agreement`: two sentences added to the Check since the first commit (`eea95148`), stricter, before any code, no `Re-agreed` line. The proof itself passes |
| 2, 3, 4, 6 | PASS | Rehearsal; `s97`, `s71`, `00_grants` |
| 5 | FAIL | `contract rewritten without agreement`: the 6-month rule for courts added, stricter, before any code. The proof itself passes |
| 7 | HUMAN | Local part passes. `compare_live.sh` reads live, which the evaluator may not do |
| 8 | HUMAN | Local part passes. `compare_live.sh` as in 7; the reviews are in this file, not `cmp-c1-review`; the migration changed once more after the database and security reads (`b37cf9a0`) |
| 9 to 12, 14, 15 | PASS | GitHub, both engines |
| 13 | FAIL | `test weakened`: part b's "courts" test now expects the kind without the group |
| 16 | FAIL | `test weakened`: the popup of a place or court no longer names its group ("Parks & Play · Park" is now "Park · ≈ 320 m from your home"); CMP-b's row 3 agreed "name, group and kind" |
| 17 | HUMAN | Zeeshan's acceptance; he should be told about the group |
| 18, 19 | PASS | The diff; `secret-scan` |
| 20 | DEFERRED | After the merge |
| intent | FAIL | `no intent check` for the contract as first committed (that one was FIX); the current text did PASS before any code |

PASS 11 · FAIL 5 · DEFERRED 1 · HUMAN 3 · CI-LATER 0 → NOT READY. Disputes: none.

### What was done with it
- **13, 16, the group's name:** a real difference from part b, made so that the status stays in sight on small phones. The group still shows in the Places tab's headings, the pin's colour and Map Labels. **Zeeshan's to accept.**
- **7, 8:** `compare_live.sh` ended in COMPARISON PASS before and after the apply ("The live step"). `b37cf9a0` is security's own wording for its last finding, read by the coordinating session and rehearsed since; the code reviewer read it, database and security did not read it again. Zeeshan's to accept.
- **1, 5, intent:** the record only. Can't be mended without changing the contract that was judged. Zeeshan's to accept.

### Zeeshan's answer, 2026-12-31
Asked with the pictures and the five points: the look; the popup without the group; no organizer screen yet; the four duplicates for part d; the record and the proof (rows 1, 5, 7, 8 and the intent check). Answer, typed: "1. The look -- all good 2. Got it and agree with the change 3. Ok 4. Got it 5. Ok. Yes to all 5".

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=25fe5d055d0eae368138060079b92c323bd5db4d contract=77b078b4
CODE-REVIEW: critical=0 high=0 head=21882ef9a33729aec0e15f9d0ea0ac532c220cfd
