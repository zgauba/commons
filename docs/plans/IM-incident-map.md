# IM — Cats map: sightings, colonies, road incidents (M1–M3)

Status: approved 2026-12-08 (Zee: "approved, decisions as recommended, start IM-1"); decisions 1–6 below agreed as recommended. Source: ROADMAP "Cats: road incidents, new colonies, one map with
layers" (programme coordinator 2026-11-20; decisions Q1–Q4, Zee 2026-11-30).

## Split: four PRs, each shippable alone

The whole change touches the DB, the app and residents' screens, adds a table and changes shared pieces, so it ships
in four PRs. Each leaves the app working; residents see nothing new until IM-4.

| PR | What | Layers | Tier | Contract |
|---|---|---|---|---|
| **IM-1** | Programme map gets layer pills (Stations · Sightings) + period pills; sightings drawn as pins | 1 read RPC (new function, no table change) + app | data (new RPC) | `IM-1-contract.md` |
| **IM-2** | Colonies: a sighting can carry a headcount + "new colony" flag; colony pins look different | 2 columns + `jc_cat_sighting_add` body (same signature) + form + map | data | written at IM-2 start |
| **IM-3** | Road incidents, DB only: table, add / edit / hide, programme read, resident read, Activity feed | migration + RPCs | **data / PII, full rigor** | written at IM-3 start |
| **IM-4** | Road incidents, app: "Incident" in Log activity, Incidents layer for the programme, residents' map + list | app | screen logic + resident-facing | written at IM-4 start |

## What exists (inventory 2026-12-08)

- Sightings store `lat/lng`, or a station, or an area (`jc_cat_sightings`, CC-4). The only reader is
  `jc_cat_activity`, 50 a page, as a list. Area-only sightings have no position.
- One Cats map: Stations tab, `drawStations()` in `cats.js`: `circleMarker` dots, popup, red = a cat missing.
  Programme sees every station; residents see public stations only (`jc_cat_places`).
- Programme = coordinators (`cats`), volunteers (`cats_vol`), community admins (`jc_cat_reader()`). Coordinator-only:
  cat status changes (`jc_cat_save`) and vet visits (`jc_cat_vet_add`).
- Log activity is one screen with kind pills Visit · Sighting · Vet (`kindHtml`, D10). Sightings may be back-dated
  14 days.
- `jc_cat_sighting_add(p_fields jsonb)` takes named keys, so new optional keys are a body-only change (frozen-signature
  rule respected).
- Pre-existing gap (not fixed here): `jc_account_delete` (unchanged since S1) leaves `logged_name` on visits,
  sightings and vet visits after an account is deleted. IM-3's table must not repeat it.

## Prior art

| Building block | Existing version | Decision |
|---|---|---|
| Programme map | `drawStations()` (`cats.js`), `jcBigMap` | **REUSE**: grow the Stations map; no second map |
| Layer toggles (multi-select) | `jcChipsHtml` / `jcChipsWire` (`api.js`): pick-one only | **EXTRACT/extend**: `multi: true` option on the shared helper (each pill toggles its own `aria-pressed`); new row in `docs/design.md` §3 Filters |
| Period choice (30 days · 90 days · 12 months · All) | `jcChipsHtml` pick-one | **REUSE** (4 fixed options → pills, §1 table) |
| Pin with a glyph (incidents, colonies) | Events `pinIcon()` (`events.js:130`, `L.divIcon` + `.pin`): Events-only | **EXTRACT** into `map.js` (`jcGlyphPin`) at its 2nd use (§10), Events switched to it |
| Map key | `jcKeySheet` / `jcKeySheetHtml` ("Map Labels", Events) | **REUSE** |
| Pin popup | `jcPopHtml` | **REUSE** |
| "Map is never the only way" list | Activity tab list (`logBox`) for the programme | **REUSE**: incidents appear in Activity (new kind pill) |
| Residents' incidents list | none (residents have no Cats activity list; search: `grep -n "prog ?" cats.js` home view) | **NEW**: a short dated list under the residents' map, `ul.care` record rows (§3) |
| Incident form | Sighting form (`sightingView`) + `jcWhereHtml` | **REUSE** layout; new kind pill "Incident" in Log activity |
| Outcome choice (injured · killed · near miss) | Choice pills `jcPillsHtml` | **REUSE** (3 fixed → pills) |
| Hide / moderation | `jc_cat_log_hide` + `[data-lhide]` | **REUSE**: `p_kind` gains `incident` (body only) |
| Rate limit | `jc_rate_take(…, 'cat_log', 60, 1 h)` | **REUSE** |

**Screens to match**

| New / changed screen | Must look like | Match / Depart |
|---|---|---|
| Programme Stations tab with layer + period pills | Cats Stations tab today (`qa/ds-4c/c-stations.jpg`) + Pets list filters row (`design/pets-list.jpg`) | MATCH |
| Log activity → Incident | Log activity → Sighting (same screen, kind pills) | MATCH |
| Residents' Stations tab with Incidents layer + list | Cats Stations tab (residents) today; list rows as Pet page Sightings (`design/pet-sightings.jpg`) | MATCH |

## Decisions (agreed as recommended, Zee 2026-12-08)

1. **Killed register cat → Deceased.** Only coordinators can change a cat's status today. Recommended: a coordinator
   logging "killed" with a register cat sets Deceased in the same step (status source "Road incident"); a volunteer's
   "killed" entry does **not** change the cat and shows coordinators a "Mark ⟨cat⟩ deceased" button on that entry.
   Volunteers can't mark cats dead by mistake.
2. **No photos on incidents in v1.** Residents never see them (Q1), and none means no new storage rules. The note
   can describe injuries.
3. **What residents see:** pin, the day (no time), outcome (injured · killed · near miss). No cat name, no reporter,
   no note, no photo. A hidden entry is never shown.
4. **How far back an incident may be dated:** sightings allow 14 days. Recommended: 14 days for volunteers,
   back to 2024-01-01 for coordinators (makes the backfill question cheap whatever she answers).
5. **Link to the vet visit:** deferred. A vet visit can be written into the incident note for now; a real link joins
   Phase 2 vet follow-ups.
6. **Residents' default:** the Incidents layer starts **off** on the residents' map (their screen looks as today until
   they tap the pill); programme map: Stations on, others off.

## Premortem (summary; full table in the session, carried into each PR's contract)

- **#6 Auth / RLS:** IM-1's read RPC is programme-only via `jc_cat_reader()`; IM-3 adds the first resident read of
  programme-logged data: a separate RPC that builds its JSON from an explicit field list (never `jc_cat_log_json`),
  hidden rows excluded. SQL test slice asserts a resident sees no note, cat, reporter or time. **Mitigation required:
  in IM-3.**
- **#1 Silent corruption:** a sighting placed by station is drawn at the station's pin; archived / moved stations
  keep their old pin in `moves`. Draw at the station's current pin and say so in the popup ("at station S-03"). Test.
- **#2 Silent zero-output:** a map with no pins looks the same as a failed load. Mitigation: the period line always
  says "N sightings · M not on the map (no pin)"; errors use the existing message line. Test both.
- **#2b Config drift:** none (no outbound integration).
- **#3 Cost:** no paid layer. Unpaged read: capped at 2,000 points, `truncated: true` → a line says so.
- **#5 Race:** none new (append-only writes; hide is idempotent).
- **#7 Rollback:** each PR reverts alone; IM-3's migration has a down section (drop functions, drop table).
- **#8 Visual drift:** Screens-to-match above + side-by-side screenshots in each contract.
- **Users notice it behaves differently:** the layer pills are the app's first multi-select pills; the design doc
  row and a help line ("Tap to show or hide") cover it.
