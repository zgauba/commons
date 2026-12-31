# CMP — shared changes (for Zeeshan's review, applied at integration)

Lane CMP (places on the Community map). This file covers **CMP-a** (database). Everything else CMP-a needs is in a
file it owns: the migration `supabase/commons/migrations/20261221130000_cmp_a_places.sql`, the SQL slice
`tests/sql/s71_cmp_places.test.sql` and the review note `docs/qa/cmp-a-db-security-review-2026-12-20.md`. The later
parts (CMP-b map / Places, CMP-c Report Status, CMP-d Organizer Tools) add their own entries below.

## 1. `tests/sql/00_grants.test.sql`: the CMP marker block (added by this lane)
- **Location:** after the `/* === end CGT === */` line, inside `begin … end` of the one `do` block.
- **Added (only added lines, in a new block):** `/* === CMP (places on the Community map) additions === */` … `/* === end CMP === */`,
  appending the nine new callable names to `v_auth_expected` when `public.jc_places_list()` exists.
- **Why here:** no markers PR had made a CMP block in this file, so the lane made its own (additions only, no existing
  line touched). The `to_regprocedure` guard keeps the suite green on live before the integration apply, as the CGT block does.
- **Later clean-up (after the live apply, any lane):** fold the nine names into the main list and delete the block.
- **Proof:** `00_grants` G01 / G02 pass in both rolled-back dry-run parts with the migration, and in the live run without it.

## 2. `docs/plans/PARALLEL-lanes.md`: lanes table, CMP row (version reservation)
- **Location:** the current batch's lanes table, after the last row.
- **Add:** `| CMP | The Community map shows places (a DB · b map + Places · c Report Status · d Organizer Tools) | `feat/cmp-*` | `20261221130000` (CMP-a) |`
- **Why:** the plan (§4) proposed `20261221130000`; FBR uses `20261221100000`. The table is the record of reservations.

## 3. `jc_private.records_retention()` and `jc_directory_list()`: replaced live bodies (integration order)
- The migration rebuilds both from the **live** bodies read 2026-12-20 (`pg_get_functiondef`) with the lines marked `CMP`:
  - `jc_directory_list`: three lines after the module check return `'[]'` when `modules.community.homes` is `false`.
  - `records_retention`: new step **e** (place reports older than 180 days) in its own `begin … exception … end` block, before the log insert.
- **At integration:** FBR (or any lane applied first) may change `records_retention` (e.g. a WhatsApp-number purge).
  Re-read both live bodies just before the CMP-a apply and, if they differ from the migration's copies, re-apply only
  the `CMP`-marked lines onto the new live bodies. Proof: the dry run's `s64`, `s65` and `s71` CP70 pass, and
  `s52` CI54–CI56 / `s1` directory checks pass.

## 4. `docs/architecture.md` (protected; at the live apply)
- **LAST VERIFIED:** prepend the CMP-a apply: migration `20261221130000`; `jc_` tables 65 → 67 (`jc_places`,
  `jc_place_reports`, RLS on, 0 policies); authenticated-callable functions +9 (`jc_places_list`, `jc_place_report`,
  `jc_admin_places_list`, `jc_admin_place_save`, `jc_admin_places_import`, `jc_admin_place_remove`,
  `jc_admin_place_check`, `jc_admin_places_still_open`, `jc_admin_community_homes_set`); internal helpers +6
  (`jc_place_kinds`, `jc_place_kind_ok`, `jc_place_km`, `jc_place_fields`, `jc_place_write`, `jc_place_json`); bodies
  replaced: `jc_directory_list`, `jc_private.records_retention` (signatures unchanged); no new trigger, cron job or
  edge function; the new suite check count.
- **Supabase layer:** `modules.community.homes` (missing = on) read by `jc_directory_list`; returned to every page by
  `jc_config_get` (no change to that function).

## 5. `docs/plans/ROADMAP.md` (protected)
- Nothing from CMP-a. The plan's §11 edits stay with the coordinator.

## 6. `docs/plans/CMP-contract.md`: slice name in the proof column (rename only)
- **Location:** rows 1, 2, 3 and 7, Proof column: `s69_cmp_places` / `s69`.
- **Change:** read as `s71_cmp_places` / `s71`. The slice was renamed (and its fixtures moved to `testville71`, `@s71.test`,
  user ids `…71NN`) because FBR-a (#154) also uses `s69` and EVL reserves `s70`. The contract is left as it was at the
  intent PASS; fix the four names at integration.

---

# Parts b, c and d (added 2026-12-31)

Items 1 to 6 above are done: CMP-a went live on 2026-12-21. The digest lane is editing `ROADMAP.md` and `architecture.md`, so
nothing below has been applied there.

## 7. `docs/plans/ROADMAP.md`, the CMP entry (now)
- Plan line: add "refreshed 2026-12-31; contracts `CMP-b-contract.md`, `CMP-c-contract.md`, `CMP-d-contract.md`; order b → c1
  (database) → c2 (app) and d side by side".
- "Report Status" bullet: strike "one report per home per place every 30 days" (withdrawn 2026-12-29), and "six choices" becomes
  "six choices, and Not open yet on a place marked Open".
- "Colours by group" bullet: its last sentence stays; add "and can be reported like any place (2026-12-29)".
- "Jubail has no courts in Bookings yet: add them, bookable or walk-on": becomes "add all three (tennis, basketball, football), bookable
  (Zeeshan 2026-12-31: 'Make all three bookable')". The digest branch edits this line too.
- "Help → The Community gets the places and the legend": becomes "listed in `LAUNCH-legal-help.md`".
- The digest branch changes the "Courts and pitches show in both" bullet: apply these after it merges.

## 8. `docs/plans/PARALLEL-lanes.md`, next batch's table (when a lane starts)
| ID | Feature | Worktree branch | Migration version |
|---|---|---|---|
| CMP-b | The Community map shows places | `feat/cmp-b-map` | none (app only) |
| CMP-c1 | Report rules, courts | `feat/cmp-c1-db` | `20270102100000` (SQL slice `s97`) |
| CMP-c2 | Report Status, Drop a Pin | `feat/cmp-c2-report` | none |
| CMP-d | Places in Organizer Tools | `feat/cmp-d-organizers` | none |

Check that no other lane has taken the version or the slice number first.

## 9. Protected app files (additions only, each in the part that needs it)
- b: `tokens.css`, eight `--jc-place-<group>` tokens; `backends.js`, places and courts for `communityBackend`.
- c2, d: `backends.js`, the report and admin answers. d: `admin.js` and `admin.css`, a few lines if needed.

## 10. `docs/design.md`, Maps (with b)
- Place pins: colour by group, icon by kind, status by shape and word; icons are solid, an exception to the dots style (once Zeeshan has accepted them).
- OpenStreetMap credit while places are drawn.

## 11. `tests/sql/00_grants.test.sql` (with c1)
- Fold the CMP block (item 1) into the main list and add `jc_court_report` and `jc_admin_court_status_set`.

## 12. `docs/architecture.md` (at c1's live apply)
- One migration more; two functions more for signed-in people; `jc_places.facility_id`, `jc_place_reports.superseded`; seven bodies
  replaced with unchanged signatures; no new table, trigger, cron job or edge function; the suite's new check count.

---

# Part b as built (2026-12-31, `feat/cmp-b-map`)

## 13. Protected files: only added lines
- `commons/assets/tokens.css`: one block, `/* === CMP-b (places on The Community map) additions === */`, the eight `--jc-place-<group>` colours.
- `tests/e2e/specs/backends.js`: two marked blocks. One inside `communityBackend` (answers for `jc_places_list` and `jc_facilities_list`),
  one at the end of the file (made-up places and courts, `placesBackend`).
- No markers PR had made these blocks, so the lane made its own, as item 9 listed (CMP-a did the same, item 1).
- **No existing line of a protected file was changed or removed**, so there is nothing here for Zeeshan to approve line by line.

## 14. Shared files that aren't on the protected list, also changed
- `commons/assets/map.js`: one new function at the end, `jcMapOsmCredit`; `jcFindMe` and `jcMeDot` take an optional `pane` (the Find Me dot over
  the place pins), which only The Community passes. `commons/assets/mapui.css`: place pins, their small copies, and the
  map's two lower buttons 46px up while the credit takes two lines. Other maps don't use either.
- `strings/r6.js`: a marked CMP-b block in English and one in Arabic.

## 15. `docs/design.md`, section 6: rows to add once Zeeshan has accepted the icons (item 10, the exact text)
| Piece | Status | Markup / function | Use |
|---|---|---|---|
| Place pin | Shared | `jcPlacePin(group, kind, status)`, `jcPlacePinCopy(group, icon, status)` (`places.js`); `.pin.place`, `.plpin` | A place or court. Colour = group, icon = kind, shape and words = status. Icons are solid Maki shapes, an exception to the dots style |
| Map credit | Shared | `jcMapOsmCredit(map, on)` (`map.js`) | On while pins that may come from OpenStreetMap are drawn |

## 16. `docs/plans/PARALLEL-lanes.md` and `docs/architecture.md`
- Item 8's CMP-b row still has to be added to the lanes table. Nothing for `architecture.md` from b: no database change, no new service.
