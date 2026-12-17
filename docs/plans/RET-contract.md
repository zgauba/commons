# RET — contract
Status: agreed 2026-12-17 (Claude; intent check)
Plan: /plan-change in session, 2026-12-17 (lane RET, batch 2, `docs/plans/PARALLEL-lanes.md`; source: the five
build rows of the Privacy Policy draft's retention table, section 8 (draft held outside the repo until integration).
the policy session's reply, relayed by Zeeshan 2026-12-17 as his answer: "The scope is the five [[BUILD]] rows: event
answers at 30 days, out-of-treats reports at close, archived pets at 30 days, organizer log 24 months with notices
and status changes at 12, and the Cats name swap … I would commit the drafts in the same pull request as the
retention lane, when the markers disappear";
folds in the ROADMAP item "Account deletion leaves names on Cats entries" (2026-12-08)).
Migration version: `20261217150000` (reserved). Tier: data / PII (full rigor: rehearse, suite twice, database +
security + code review).

## The five rules and what is live today (read-only queries on JubailCommons, 2026-12-17)

| # | Rule (policy draft, section 8) | Live today | Gap |
|---|---|---|---|
| 1 | Event sign-ups: the home's taking part is kept; answers and notes cleared 30 days after the event closes, or sooner when the last household member leaves | `jc_home_vacated` already clears `payload`, `note`, `org_note`, `event_lat/lng` when the last member leaves. Closing (`jc_private.event_close_core`) freezes the totals into `jc_event_stats` first, then archives. Nothing clears answers after close: 4 archived entries still hold answers (closed 2026-11-07 and 2026-12-05) | the 30-day clear |
| 2 | "Out of treats" reports: deleted when the event closes, or sooner with the sender's account | `jc_entry_reports.reporter` → `auth.users` **ON DELETE CASCADE**: the "sooner" half is already live. At close, reports are kept (only `cleared_at` is ever set). 1 report row exists | delete at close |
| 3 | Archived pets: a removed pet's record deleted 30 days after removal, with its photo | `jc_pets_retention` (nightly, job `pets_purge`) retires the kept photo at 30 days; the purge pipeline (`jc-photo-purge`) deletes the file and marks the row purged. **The pet row is never deleted**: 9 archived (`e2e` strays, archived 2026-11-20) | delete the row once its photos are purged |
| 4 | Organizer log 24 months; notices once resolved 12 months; status changes 12 months; booking status changes 90 days; the log's link to the acting organizer removed when their account is deleted | booking rows of `jc_state_log` at 90 days: **live** (`jc_courts_retention`). `jc_admin_log.actor`, `jc_admin_notices.resolved_by`, `jc_state_log.actor` → `auth.users` **ON DELETE SET NULL**: the link removal is **already live**. No 24- or 12-month deletion exists (oldest rows today: 2026-11-03) | the 24- and 12-month deletes |
| 5 | Cats programme record kept; a volunteer who deletes their account shows as "Former volunteer" | `jc_account_delete` deletes the auth user: `logged_by` goes null but `logged_name` stays on visits, sightings and vet visits. Incidents store no name (joined at read) and show no name after deletion | blank the stored name on account deletion; show "Former volunteer" |

Not touched, by check: `jc_event_snapshot` does not read `jc_entry_reports` (prosrc match false), so deleting reports
at close cannot change the frozen totals; `jc_event_stats_get` returns the stored snapshot for archived events and
recomputes only for live ones; no function reads `jc_admin_log`, `jc_admin_notices` or `jc_state_log` over a window
longer than 24 hours (rate limits, moderation alert, App Health's 24 h state count; regex over every `jc_` function
body); no user trigger on any table this lane deletes from except `jc_admin_notices_push` (AFTER INSERT only).

## The change
1. **Migration `20261217150000_ret_retention.sql`** (JubailCommons `qrpxfssdeeuzmsmlbtbu`):
   - New `jc_private.records_retention()` (callable by no API role, `SET TimeZone = 'UTC'`), each step in its own
     sub-block so one failing step neither undoes nor stops the others; the first error is written on the run's
     `jc_maintenance_log` row (job `records_purge`, `affected` = rows changed):
     a. entries of events with `status = 'archived'` and `archived_at <= now() - 30 days`: `payload = '{}'`,
        `note`, `org_note`, `event_lat`, `event_lng` = null (the same fields `jc_home_vacated` clears). Row, `status`,
        `home_id`, `event_id` and dates stay.
     b. `jc_entry_reports` whose entry belongs to an archived event: deleted (catch-up for anything closed before
        this lane and any close path that misses step 2).
     c. `jc_admin_log` with `at < now() - 24 months`; `jc_admin_notices` with `resolved_at < now() - 12 months`
        (unresolved notices kept); `jc_state_log` with `at < now() - 12 months` (booking rows keep their 90 days in
        `jc_courts_retention`).
   - New cron `jc-records-purge` `20 3 * * *` → `select jc_private.records_retention()`.
   - `jc_private.event_close_core`: after the snapshot is stored, delete the event's `jc_entry_reports` (covers the
     organizer's close and the hourly autoclose, its only two callers).
   - `jc_pets_retention`: after the existing steps, delete archived pets with `archived_at <= now() - 30 days`
     whose every photo row is purged: their purged photo rows, `jc_pet_sightings` and `jc_pet_care_log` rows first,
     then the pet (`jc_stray_reports.pet_id` is ON DELETE SET NULL: the report stays). A pet with an unpurged photo
     waits for the next night. Counted in `pets_purge`'s `affected`.
   - New `jc_private.cats_forget_names(uuid[])` (built as `jc_private.account_forget(uuid[])`: it also removes the id from organizer-log targets, row 10; and `jc_admin_member_remove(…, true)` calls it too): sets `logged_name = null` on `jc_cat_visits`, `jc_cat_sightings`,
     `jc_cat_vet_visits` where `logged_by` is one of the given users. Called by `jc_account_delete` (before the auth
     user is deleted) and by `jc_purge_orphan_users` (for the users it is about to delete). Signatures unchanged.
   - `jc_cat_log_json`: every kind gains `former` = true when `logged_by` is null and there is no name (stored or,
     for incidents, joined). Nothing else in its output changes.
   - `jc_maintenance_status`: its job list gains `records_purge`, rebuilt from the **live** body at build time
     (which already lists MET's `metrics`; see the shared-changes file).
2. **App** `commons/cats/log.js` (not protected): when `it.former` is true and there is no name, the "by" line reads
   "by Former volunteer" / "بواسطة متطوع سابق" through the existing `ca_l_by` pattern. New key
   `ret_former_volunteer` in the lane's own pack `commons/assets/strings/ret.js` (EN "Former volunteer", AR
   "متطوع سابق": **Arabic draft, flagged** for Zeeshan's review).
3. SQL slice `tests/sql/s64_ret_retention.test.sql` (was s62; see Re-agreed); existing slices updated only where they asserted the old
   behaviour (listed in the PR).

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | After `jc_private.records_retention()` runs: entries of an event closed 31 days ago have `payload = {}` and null `note`, `org_note`, `event_lat`, `event_lng`, while the same rows still exist with their `status`, `home_id`, `event_id` and `created_at` unchanged; entries of an event closed 29 days ago keep every answer; entries of a **live** event whose sign-ups are 40 days old keep every answer (negative control); the 31-day event's `jc_event_stats` snapshot is byte-identical (md5) before and after | SQL slice s62, block "answers 29 / 31 days" (fixtures: three events in a test community, `archived_at` set to now − 29 d / now − 31 d / live), run in the rolled-back dry run against the live schema || PASS: s64 RT01–RT07 (dry run 2026-12-17, part 2 1965 checks) |
| 2 | Closing an event deletes all its "out of treats" reports, by both close paths: the organizer's close (`jc_event_close`) and the hourly autoclose (`jc_private.events_autoclose`, event ended 25 h ago); a report on a second, still-live event is kept (negative control); a report already sitting on an archived event (inserted directly) is deleted by `records_retention()`; deleting the sender's account deletes their report on a live event (already live, regression) | SQL slice s62, block "reports at close" || PASS: s64 RT08–RT13 |
| 3 | After `jc_pets_retention()`: a pet archived 31 days ago whose photo rows are all purged is gone, together with those photo rows, its sightings and its care-log rows; a stray report that pointed at it still exists with `pet_id` null; a pet archived 29 days ago is kept; a pet archived 31 days ago with one photo row not yet purged is kept (and goes on the run after that row is marked purged); an active pet created 400 days ago is kept (negative control); `pets_purge`'s `affected` counts the deleted pets | SQL slice s62, block "archived pets" || PASS: s64 RT14–RT20 |
| 4 | After `records_retention()`: an organizer-log row 25 months old is deleted and one 23 months old kept; a notice resolved 13 months ago is deleted, one resolved 11 months ago kept, and an **unresolved** notice created 13 months ago kept; a non-booking status change 13 months old is deleted and one 11 months old kept; a booking status change 91 days old is still deleted by `jc_courts_retention()` (regression); deleting an organizer's account leaves their log rows with `actor` null (already live, regression) | SQL slice s62, block "logs 23 / 25 and 11 / 13 months" || PASS: s64 RT21–RT29 |
| 5 | A Cats volunteer who logs a visit, a sighting, a vet visit and an incident, then deletes their account (`jc_account_delete('DELETE')`): all four rows still exist, `logged_name` is null on the three that store it, and `jc_cat_log_json` returns `by` null and `former` true for all four; a second volunteer removed from the programme who keeps their account still shows their name and `former` false; a user deleted by `jc_purge_orphan_users()` gets the same blanking; the 8 existing `e2e` sample sightings (`logged_by` null, name "Sample data") are unchanged by the migration | SQL slice s62, block "former volunteer"; plus a live read-only count before / after apply of `e2e` sightings with name "Sample data" (8 = 8) || PASS (slice): s64 RT30–RT38, RT51; the live "Sample data" count (8) is taken before / after the live apply at integration |
| 6 | On the Cats Activity list, an entry from a deleted account reads "by Former volunteer" in English and "بواسطة متطوع سابق" in Arabic, in the same place and style as an entry that reads "by <name>" | Side-by-side screenshot (EN + AR, `/shot` with the stubbed backend): a "Former volunteer" row next to a named row on the existing Cats Activity screen (`commons/cats/`) || PASS: `cats.spec.js` "RET: a deleted account's entry…" (en, ar), mobile Chromium; `docs/qa/ret/ret-former-volunteer-en.png` / `-ar.png` (named row and Former volunteer row in one picture) |
| 7 | A failing step is visible, never silent: when one step of `records_retention()` raises, the other steps still complete in that run, the run's `records_purge` log row carries the error, `jc_maintenance_status()` returns `records_purge` with that error, and `jc_health(...)` returns `maintenance_ok` false; after a clean run both are clean again | SQL slice s62, block "failure visible" (forces one step to raise inside the rolled-back test) || PASS: s64 RT39–RT44 (+ RT54 for the pets job) |
| 8 | Live after apply: cron jobs go from 12 to 13 (only `jc-records-purge` `20 3 * * *` added, active); its first scheduled run writes a `records_purge` row with `error` null; every archived event's `jc_event_stats` snapshot md5, including Jubail's `halloween-2026` (source `manual`), is identical before the apply and after that first run; the full SQL suite passes on the live schema (dry run, rolled back) | Live read-only queries recorded in the PR (cron.job count + row; `jc_maintenance_log` row; md5 list before / after); suite run output || open: live apply is at integration |
| 9 | RET's PR adds both drafts, the Privacy Policy draft and the Terms of Use draft, under `docs/legal/`, and the committed copies contain zero `[[BUILD` and zero `[[DECIDE` markers. If the policy session has not removed every marker by integration, the PR commits neither draft and this row records "not committed: markers present (count)"; a draft is never committed with a marker in it | `git show --stat` of the PR listing both files, and `grep -c '\[\[BUILD\|\[\[DECIDE'` on each committed file = 0, recorded in the PR; or the recorded marker count and the absence of both files from the PR || open: at integration |
| 10 | When an account is deleted (the app's Delete Account, an admin's "remove and delete account", or the nightly abandoned-account cleanup), its id is removed from the organizer log wherever it is the **target** of an action (`target.user_id`), while the row's action, time, community, actor and other keys stay; an admin's removal that deletes the account writes its own log row without the id; a kept account's id stays (negative control); a user the cleanup does not delete (no account, 10 days old) keeps their name and target id (negative control) | SQL slice s64 RT46–RT53 and RT50; fails on the code live before RET (probe: today's `jc_account_delete` leaves `{"user_id": …}` in the target) | PASS: s64 RT46–RT53 |

Re-agreed 2026-12-17 (self): #1–#5, #7, #10: the SQL slice is `tests/sql/s64_ret_retention.test.sql`, not s62 (MET-a took s62 / s63; coordinator correction). Equivalent.
Re-agreed 2026-12-17 (self): #8: live cron jobs go from 13 to 14, not 12 to 13 (MET-a added `jc-metrics-nightly` live before RET). Equivalent: the bar is still "only `jc-records-purge` added".
Re-agreed 2026-12-17: #10 added (Zeeshan 2026-12-17, relayed by the coordinator: "yes remove the ID"): a deleted account's id also leaves the organizer log where it is the target of an action. Tighter.
Re-agreed 2026-12-17 (self): #3, #7: the pets job's new delete runs in its own block (database review F2), so a failure there is written on the `pets_purge` row and never undoes the job's other purges (s64 RT54). Tighter.
Re-agreed 2026-12-17 (self): #5, #10: the admin path `jc_admin_member_remove(…, true)` also deletes accounts (database review F1, High) and gets the same forgetting (s64 RT51–RT53). Tighter.

Policy-wording point 2 (account ids as the target of an organizer-log action): settled by Zeeshan 2026-12-17 ("yes remove the ID"), built as row 10. The policy's organizer-log sentence can say the link is removed whether the account acted or was acted on.

Decided (Claude): **One new cron job (12 → 13; 13 → 14 after MET-a, see Re-agreed), not zero.** Pets is extended in place (`jc_pets_retention`, already
nightly and watched as `pets_purge`). The events and organizer-record deletes get their own nightly job because no
existing nightly owns them: the hourly autoclose writes no maintenance row (its failures would be silent), and
folding them into `jc_courts_retention` would put them under a job (`courts_purge`) that `jc_maintenance_status`
does not watch and would let a Courts failure roll back event retention.
Decided (Claude): **Reports go at close inside `event_close_core`** (immediate, as the rule says) plus a nightly
catch-up in `records_retention()`; the totals are frozen before the delete and the snapshot never reads reports.
Decided (Claude): **"Former volunteer" is worded by the app, not stored.** The server blanks the name and returns
`former`; storing English text would show English in Arabic. Covers incidents too (their name is joined at read).
Decided (Claude): **No backfill of Cats names.** The only rows with a name and no author today are 8 `e2e` sample
sightings ("Sample data", imported without an author); a nightly "author gone, blank the name" sweep would also blank
imported attributions, so names are blanked on the two deletion paths only. A user deleted by hand in the Supabase
dashboard is not covered (out of band; noted in the manifest).
Decided (Claude): **Event-only pins (`event_lat/lng`) count as answers** and are cleared at 30 days, matching what
`jc_home_vacated` already clears when a household leaves.
Decided (Claude): **App Health screen unchanged.** It shows only `orphan_users` and `photo_purge` rows today
(`pets_purge`, `market_purge`, `push_purge` are watched through `jc_maintenance_status` → `jc_health` → the 6-hourly
canary); `records_purge` joins them the same way. Showing more jobs on the screen is a protected-file change for later.
Decided (Claude): **Not folded in:** the ROADMAP item "Hide check on entries whose author deleted their account"
(`jc_cat_log_hide` / `can_hide` null comparison). It touches the same function but is a separate fix with its own
tests.
Decided (Claude): **Split not needed.** Two layers (database + one app line and its strings); the diff exceeds the
200-line budget because of the SQL slice (most of it fixtures for the 29 / 31-day and 23 / 25-month boundaries).

## Premortem (main risks)

| Risk | Mitigation |
|---|---|
| Deleting history the numbers still need (Past event numbers, Halloween 2026's totals) | Totals are frozen in `jc_event_stats` at close, before anything is cleared; archived events read only that snapshot; no step touches `jc_event_stats`. Row 1 (md5 of the 31-day event's snapshot) and row 8 (md5 of every archived event's snapshot, Halloween 2026 included, live before / after). |
| An FK cascade or a missed child row deletes more than intended, or blocks the pet delete | Live FK list read: pet children are `jc_pet_photos`, `jc_pet_sightings`, `jc_pet_care_log` (NO ACTION: deleted explicitly, first) and `jc_stray_reports` (SET NULL: kept). Reports have no children. Entries are only updated, never deleted. Row 3 checks the stray report survives. |
| A job fails silently | Each step in its own sub-block; the error goes on the `records_purge` row, which `jc_maintenance_status` → `jc_health` → canary already turn into a failure; row 7. |
| Live events treated as closed (answers wiped mid-event) | Every step filters on `jc_events.status = 'archived'` and the event's own `archived_at`; row 1's negative control is a live event with 40-day-old sign-ups. |
| Timezone / month arithmetic drift at the 24- and 12-month edges | Function runs with `TimeZone = UTC`; boundaries tested 23 / 25 and 11 / 13 months, not exact-day edges. |
| The first live run deletes `e2e` test data a browser spec relies on | The 9 archived `e2e` strays (archived 2026-11-20) will be deleted once their photos are purged; the 4 archived `e2e` entries lose their answers. Strays moved to Cats (CC-7d); browser specs run on stubbed RPCs (`tests/e2e/specs/backends.js`), not live `e2e` rows; noted in the PR. |
| Overlap with MET (applied live, PR not merged) on `jc_maintenance_status` | RET rebuilds that function from the live body, keeping `metrics`; written in the shared-changes file so integration order is checked. |
