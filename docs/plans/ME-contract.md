# ME — contract
Status: agreed 2026-12-12 (Claude; intent check)
Plan: /plan-change in session, 2026-12-12 (ROADMAP "Masked email beside names on the other admin lists": the event admins list and the Cats station people picker; the Cats coordinator / volunteer rows on Organizer Tools → Admins already carry it since AG-1)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A community admin opens an event's Admins panel: each event admin row shows the masked email (e.g. `o•••@example.com`) under the name; a row with no display name (its name is already the masked email) shows it once, not twice | e2e `admin.spec.js` "ME: event admins show masked email"; SQL s48 ME01 (`admins[].email_masked = jc_mask_email(email)`; fails on the live function before ME) | |
| 2 | A Cats coordinator edits a station: each person in "Who looks after this station" shows the masked email under their name; a person with no display name shows it once | e2e `cats.spec.js` "ME: station picker shows masked email"; SQL s48 ME02 (picker `people[].email_masked` for a coordinator; fails before ME) | |
| 3 | Volunteers and residents get no email in any form: a volunteer's `jc_cat_programme` contains no `@` and no `email_masked` key; a resident gets NOT_ADMIN from it; a Pets-only or Events-only admin gets NOT_ADMIN from `jc_event_admins_list` | SQL s48 ME03 + existing s33 CS06a / CS05d, in the full rolled-back suite | |
| 4 | Nothing else changes: both functions keep the same arguments, return type, SECURITY DEFINER, search_path and EXECUTE grants; every old key is still there; the existing event Admins panel test and Cats station-editor tests pass | SQL s48 ME04 (identity args + key sets); live `pg_proc` / ACL query after apply; e2e `admin.spec.js` + `cats.spec.js` on Chromium | |
| 5 | The new email lines look like the Organizer Tools → Admins list rows: muted, smaller, under the name, left-to-right inside Arabic | Side-by-side screenshots (EN + AR) of the event Admins panel and the Cats station picker next to Organizer Tools → Admins | |
| 6 | Live after apply: history row present (60 migrations = 60 files), the whole SQL suite passes on the live DB in two parts including s48, authenticated function count unchanged (137) | `/db-rehearse` live re-verify output, recorded in the review | |

Decided (Claude): station cards' people lines stay names only: picking happens in the editor, and volunteers read the cards (PII only when necessary).
Decided (Claude): no `email_masked` for volunteers in any field; it lives only in the coordinator-only picker list.
