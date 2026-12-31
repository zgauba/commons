# CMP-c: shared changes (for review, applied at integration)
Parts c1, the database (items 1 to 4), and c2, the screens (items 5 to 8), on `feat/cmp-c-reports`. No existing line of a protected file was changed.

## 1. `tests/sql/00_grants.test.sql` (done here: only added lines)
- A block of its own after `/* === end CMP === */`: `jc_court_report` and `jc_admin_court_status_set`, once they exist.
- Later clean-up: fold this block and the CMP one into the main list (`CMP-shared-changes.md`, item 11).

## 2. `tests/sql/copy/run.sh`, line 23 (done here; not a protected file)
- `MIN_CHECKS` 9669 → 9819, with its comment. The digest lane may raise the same line: at integration take the count of a rehearsal that has both.

## 3. `docs/architecture.md` (protected; at c1's live apply)
- Migration `20270102100000`. `jc_places.facility_id` (one row per court, made at the first report or when an admin sets its status) and `jc_place_reports.superseded`; the report kind `not_open`.
- Two functions more for signed-in members: `jc_court_report`, `jc_admin_court_status_set`. Five helpers more, callable by nobody: `jc_place_courts`, `jc_places_shown`, `jc_court_row`, `jc_place_votes`, `jc_place_report_any`.
- Seven bodies replaced, signatures unchanged: `jc_place_json`, `jc_places_list`, `jc_place_report`, `jc_admin_places_list`, `jc_admin_place_save`, `jc_admin_place_remove`, `jc_admin_place_check`.
- Existing rows: where a home had answered twice about one place, the older answers are marked `superseded` and lose their note.
- No new table, trigger, cron job or edge function. The suite's new check count.

## 4. `docs/plans/PARALLEL-lanes.md` and `docs/plans/ROADMAP.md`
- As `CMP-shared-changes.md`, items 7 and 8. The branch is `feat/cmp-c-reports` for c1 and c2, not the two names listed there.

# Part c2, the screens
## 5. `tests/e2e/specs/backends.js` (protected; done here: only added lines)
- A CMP-c block at the end of `communityBackend`: the places list in c1's shape (a row for every court), `jc_place_report`, `jc_court_report` and `st.report`. It wraps part b's `jc_places_list` instead of changing it.
- A CMP-c block at the end of the file: `CM_REPORTED`, `CM_COURT_ROWS`.
- Later clean-up: fold the wrapper into part b's stub.

## 6. Shared files that are not protected, with existing lines changed
- `commons/assets/map.js`: `jcPinPickerHtml` and `jcPinPicker` take optional ids for their two buttons, because the window opens over a map that already uses `layerBtn` and `locateBtn`. Every other caller gets what it got before.
- `commons/admin/modules.js` and `commons/admin/views.js`: names in the organizer log for `place_check` and `court_status`. Added lines only.
- `commons/assets/strings/r6.js`: a CMP-c block in English and one in Arabic. Added lines only.
- `tests/e2e/specs/button-labels.js`: three lines, so that `button-case` can read the labels of the window's buttons.

## 7. `docs/architecture.md` and `docs/plans/ROADMAP.md` (protected; when c2 is merged)
- Architecture: The Community calls `jc_place_report` and `jc_court_report`; a court's status and counts come from its row in `jc_places_list`, the court itself from Bookings.
- ROADMAP: CMP-c done; next is CMP-d.

## 8. Order
- **c1 must be live before c2 is merged.** With c2 on the old database every court shows as Not confirmed, and a report about a court fails.
