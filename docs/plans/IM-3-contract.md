# IM-3 — contract
Status: agreed 2026-12-08 (Zee: "approved, decisions as recommended")
Plan: `docs/plans/IM-incident-map.md` (IM-3 row; decisions 1–6 agreed 2026-12-08) · /plan-change in session, 2026-12-08

Scope: road incidents in the database only. A new incidents table; add, edit, hide and "mark deceased" for the
programme; incidents in the programme's Activity feed and a programme map read; a separate resident read with a fixed,
minimal field list. No screen changes (the app arrives in IM-4). Tier: data / PII, full rigor. Decisions D1–D3 below
agreed as recommended.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A coordinator or volunteer can log an incident: a pin (required), when it happened, the outcome (injured · killed · near miss), a cat from the register or a description (one of the two is required), and an optional note. The row stores who logged it as an account id only, with no name column. The server refuses: no pin or half a pin; an outcome outside the three; no cat and no description; a merged cat or a cat from another community; a time more than 5 minutes in the future; a volunteer's time more than 14 days back; a coordinator's time before 2024-01-01; a note over 500 or a description over 200 characters; an unknown key; a resident caller (NOT_ADMIN). Each add uses the shared Cats rate limit (60 an hour) | new slice `s42_cat_incidents.test.sql` (IN01, add + refusals) in the rolled-back dry run, then on live after apply | |
| 2 | Killed + register cat: when a coordinator logs it, the cat becomes Deceased in the same step, dated the incident's local day (Asia/Dubai), source "Road incident", with exactly one new status entry. When a volunteer logs it, the cat is unchanged, and the entry carries `can_mark_deceased` = true for coordinators and false for volunteers. A coordinator's "mark deceased" then sets the status once; calling it again, or on a cat that is already Deceased, adds no second status entry. Injured and near-miss entries never change a cat | `s42` IN02 (status, status_on, source, status-entry counts before/after, volunteer path, repeat call) in the dry run and on live | |
| 3 | Moderation: a coordinator can edit any incident's fields and hide or show any incident. A volunteer can hide their own incident within 24 hours, cannot edit any incident, and cannot undo a coordinator's hide. Each hide and edit adds an admin-log entry that holds ids and changed field names only, never note or description text | `s42` IN03 (edit as coordinator and volunteer, hide/show matrix, admin-log entry keys) in the dry run and on live | |
| 4 | Programme reads: the Activity feed shows incidents in the full list, in an "incident" kind filter and in a cat's list (merged cats included), and never in a station's list. Each entry carries outcome, pin, time, cat or description, note, and the reporter's current display name. A programme map read returns every non-hidden incident in the period (30 · 90 · 365 days · all), capped at 2,000 with a `truncated` flag. Hidden incidents show only to coordinators and the author in Activity and never on the map | `s42` IN04 (feed kinds, station list excludes, cat list incl. merged, map period + hidden + cap flag) in the dry run and on live | |
| 5 | Residents: the resident read returns, for each non-hidden incident in the period, exactly the keys `lat`, `lng`, `day`, `outcome` (no id, cat, description, note, reporter or time). `day` is the community's local date (an incident at 01:30 Dubai time, 21:30 UTC the day before, keeps the Dubai date). Pins are rounded to 4 decimal places (D1), and entries are ordered by day, never by time. Other communities' incidents are never returned. With the Cats module off it refuses. A resident is refused by every other incident function (add, edit, mark deceased, programme map, Activity, hide), and the anon role can call none of them | `s42` IN05 (exact key set per item, 01:30 local-day case, rounding, cross-community row absent, module-off refusal, resident refusal matrix); `00_grants` allowlist: anon still 3 functions, authenticated 126 → 131, exact names; dry run and live | |
| 6 | Deleting the reporter's account keeps the incident, and its reporter then reads as empty everywhere. No name survives in the incidents table, unlike sightings and visits today | `s42` IN06 (`jc_account_delete` on the reporter inside the test, then the feed entry's `by` is null and the table has no name column) in the dry run and on live | |
| 7 | What works today still works: the live app's Activity list (visits, sightings, vet), the IM-1/IM-2 map with Stations · Sightings · Colonies, Hide/Show on visits, sightings and vet visits, and the cat page's status history. The live app, which doesn't know the new kind, drops incident entries without breaking | every existing SQL slice green in the dry run and again on live (s35, s38, s40, s41 by name); new e2e test in `cats.spec.js` "IM-3: today's Activity list ignores an incident entry": a stubbed `jc_cat_activity` answer holding a visit, a sighting, a vet visit and an `incident` entry renders exactly the three known entries, no error message and no console error; `cats*.spec.js` green on the branch (no app files changed); Post-merge: after apply, the Activity tab and map on commons.ae load for a coordinator account (HUMAN: Zee) | |
| 8 | The migration can be undone: its down section, run straight after it, removes every new function and the incidents table, leaves the three replaced functions byte-identical to their live bodies before IM-3, and leaves the grants allowlist as it was (anon 3, authenticated 126) | rollback rehearsal in a transaction that always rolls back: migration, then the down section, then checks (`pg_proc` has no new function, no `jc_cat_incidents` table, `md5(pg_get_functiondef)` of `jc_cat_activity`, `jc_cat_log_hide`, `jc_cat_log_json` equals the pre-IM-3 values, `00_grants` green); output saved in the review file | |

## Decisions (agreed as recommended, Zee 2026-12-08)

- **D1 Residents' pins are rounded to 4 decimal places (~11 m).** That is enough to show a road hotspot, and it avoids
  pointing at a front door when the reporter logs from outside their own house. The programme keeps the exact pin.
  Alternative: exact pins for everyone, which is simpler but gives residents a more precise location than they need.
- **D2 Only coordinators edit incidents. Volunteers can hide their own within 24 hours.** These are the sighting rules,
  plus coordinator edit (Q3). Alternative: authors also edit within 24 hours, which adds a second edit path to test for
  a small gain.
- **D3 A cat or a description is required, as for sightings.** A near miss with an unknown cat still gets a line such
  as "grey tabby". Alternative: allow neither, but then a near miss could record nothing about the cat at all.

## Out of scope

- Every screen (IM-4). A count in the hourly snapshot, any deaths metric, and a CC-6 import of past road cases (the
  backfill question is still open with the programme coordinator; the 2024-01-01 limit keeps it cheap).
- Photos (decision 2) and a link to the vet visit (decision 5).
- The existing `logged_name` gap on visits, sightings and vet visits after an account is deleted (own backlog item).

Re-agreed 2026-12-08 (self): #7: the proof that today's app ignores incident entries becomes a stubbed e2e test that feeds it one (was a grep of `log.js`), from the intent check's FIX. Same check, stronger proof: tighter.
Re-agreed 2026-12-08 (self): #8 added: the migration's down section is rehearsed and proved to restore the pre-IM-3 schema (premortem #7 had no row), from the intent check's FIX. A new check: tighter.
Re-agreed 2026-12-08 (self): #5: the local-day example is 01:30 Dubai (21:30 UTC the day before), not 23:30 (19:30 UTC, the same date, so it could not tell Dubai from UTC). Same bar, sharper case: tighter.
