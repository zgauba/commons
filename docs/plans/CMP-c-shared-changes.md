# CMP-c: shared changes (for review, applied at integration)
Part c1, the database (`feat/cmp-c-reports`). The screens (c2) add their own entries below. No existing line of a protected file was changed.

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
