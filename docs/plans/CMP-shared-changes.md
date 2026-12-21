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
