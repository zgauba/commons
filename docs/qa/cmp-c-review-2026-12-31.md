# CMP-c review: Report Status and Drop a Pin (2026-12-31)
Contract: `docs/plans/CMP-c-contract.md`, blob `77b078b4ce479cb18a0d7fe26c61f4e267153da0`. Intent check: FIX on the first version (`0aa73d79`), corrected before any code, then PASS on this one.
Part c1 (database) is built and rehearsed on the copy. **Nothing is applied to live.** Part c2 (screens) has not started.

**Still open for c1:** the database and security reviews; `compare_live.sh` before and after the apply.

## Zeeshan's answers, after the contract was written
Question box, 2026-12-31 08:21 UTC. The contract says no answer is on record; its text stays as it passed.
- 20 reports a day per home, all places and courts together: "Keep 20 a day, go ahead (Recommended)".
- Who handles reports about courts: "Community admins, go ahead (Recommended)".

## Rehearsal
- `tests/sql/rehearse.sh` with migration `20270102100000_cmp_c1_reports.sql`: **REHEARSAL PASS, 9781 checks, 97 test files** (9669 before). Run once on the empty copy and once with `--residents`.
- The undo file ran after the migration, on rows only the migration allows. Functions with their rights, columns, rules and indexes were then the same as before, and the older place and report were still there (`tests/sql/probes/cmpc1_undo_*.sql`).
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

## Existing tests changed (`s71_cmp_places.test.sql`)
| Check | Was | Now |
|---|---|---|
| CP02 | The residents' keys | The same and `court`, `notopen_count`, `notopen_last` |
| CP11 | The same home again within 30 days is refused | Taken, still one home; `again_on` is empty |
| CP23, CP23b | Refused within 30 days, allowed after 31 | Taken twice at once, and again after a month |
| CP27 | The report's columns | The same and `superseded`; still none for a person |

The variable `today_plus30` went with them. `00_grants` gained two names in a block of its own.

## What the migration changes (row 7)
- **Tables:** `jc_place_reports` (kind `not_open`, column `superseded`); `jc_places` (column `facility_id` with its three rules).
- **New, for signed-in members:** `jc_court_report`, `jc_admin_court_status_set`. **New, callable by nobody:** `jc_place_courts`, `jc_places_shown`, `jc_court_row`, `jc_place_report_any`.
- **New bodies, same signatures:** `jc_place_json`, `jc_places_list`, `jc_place_report`, `jc_admin_places_list`, `jc_admin_place_save`, `jc_admin_place_remove`, `jc_admin_place_check`.
- Not touched: `records_retention`, every Bookings function, cron jobs and triggers. The only other functions that read these two tables are the 180-day clean-up, the import and "Still Open" for admins. The digest shows no places.

## To know
- Reports sent before this goes live are not marked as replaced. If a home had reported one place twice, its older answer counts until it answers again.
- The import's limit of 1000 places counts courts that have a status row; adding a place by hand doesn't. The import function is unchanged.

## Row 19: no real place
Every place, court and person in the new files is made up; places and courts are marked "(sample)" and pins sit around the test community's centre. The filler name `court` in a court's row is never shown.
