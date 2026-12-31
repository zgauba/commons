# CMP-c review: Report Status and Drop a Pin (2026-12-31)
Contract: `docs/plans/CMP-c-contract.md`, blob `77b078b4ce479cb18a0d7fe26c61f4e267153da0`. Intent check: FIX on the first version (`0aa73d79`), corrected before any code, then PASS on this one.
Part c1 (database) is built and rehearsed on the copy. **Nothing is applied to live.** Part c2 (screens) has not started.

**Still open for c1:** security reads the fixes below again; `compare_live.sh` before and after the apply.

## Zeeshan's answers, after the contract was written
Question box, 2026-12-31 08:21 UTC. The contract says no answer is on record; its text stays as it passed.
- 20 reports a day per home, all places and courts together: "Keep 20 a day, go ahead (Recommended)".
- Who handles reports about courts: "Community admins, go ahead (Recommended)".

## Rehearsal
- `tests/sql/rehearse.sh` with migration `20270102100000_cmp_c1_reports.sql`: **REHEARSAL PASS, 9817 checks, 97 test files** (9669 before CMP-c; 9781 before the review fixes). Run once on the empty copy and once with `--residents`, 13:05 to 13:10 Dubai time, under both of the mini's locks. (The digest lane's run without the locks was at 12:50 to 12:52; no run counted here overlaps it.)
- Rows from before the migration (`cmpc1_undo_before.sql`, `cmpc1_undo_rows.sql`): of what one home had said about one place, only the latest answer and the latest note still count. A "Temporarily closed" that had changed the status stays in Places to Check.
- Two real sessions at once (`tests/sql/probes/cmpc1_two_sessions.sh`), the second seen waiting each time: two homes closing one place → closed once, both in Places to Check; one home sending its 20th report twice → one taken, one refused.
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

Known, not fixed:
- Someone in a home where others stay can still leave it and claim another number: both homes count, because both are lived in.
- A home that emptied counts again once a new family claims it, with the old family's answer until they give their own, or until the status changes or 180 days pass.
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
