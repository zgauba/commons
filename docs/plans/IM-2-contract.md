# IM-2 — contract
Status: agreed 2026-12-08 (Zee: "approved"; D1–D3 as recommended)
Plan: `docs/plans/IM-incident-map.md` (IM-2 row) · /plan-change in session, 2026-12-08

Scope: a sighting can carry an optional headcount and a "new colony" flag; colonies get their own pill on the
programme's Stations map, drawn as a numbered pin. Decisions D1–D3 below agreed as recommended.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Log activity → Sighting has an optional **How many cats** (whole number 1–200) and a **New colony** tick. Ticking it hides the Station choice and needs a pin on the map and a headcount of 2 or more; the form says which is missing in words. A saved colony shows in Activity as a chip "New colony" plus "6 cats"; a plain sighting with a headcount shows "6 cats" | e2e `cats.spec.js` "IM-2 colony form: How many cats + New colony …" and "IM-2 colony form: a plain sighting with a count …" (mobile, 2026-12-08): Activity chip "New colony" + "6 cats seen", station hidden when ticked, COLONY_PIN / COLONY_COUNT / BAD_COUNT messages, nothing sent before they pass, exact payload `{…, lat, lng, headcount: 6, new_colony: true}` (no station); plain: `{…, station_id, headcount: 2}` | Pass |
| 2 | The server stores `headcount` (null or 1–200) and `new_colony` (default false) and refuses: a headcount of 0, 201, 2.5 or text; a colony with a station, without a pin, or with a headcount under 2; a `new_colony` that isn't true/false. A call with no new keys (today's app, cached pages, a stray report closed as a sighting) saves exactly as before with headcount null and new_colony false | `s41_cat_colonies.test.sql` CO01–CO03, CO05 (42 checks) in the rolled-back dry run (887 + 1,058 = 1,945 checks) and again on live after apply (same 887 + 1,058); review `docs/qa/im-2-db-security-review-2026-12-08.md` (M1: a null headcount on a colony now refused by the table too, CO05d) | Pass |
| 3 | On the programme Stations tab the pills read **Stations · Sightings · Colonies** (Stations on at start). Colonies on → every non-hidden colony in the period is drawn as a round pin with its headcount inside (bigger than a sighting dot, different shape, never colour alone); its popup says "New colony · 6 cats", the day, and Open in Google Maps. Sightings on → only sightings that aren't colonies. The line under the pills counts both: "5 sightings · 2 colonies · 1 without a pin" | e2e "IM-2 map: a Colonies pill …" + "IM-2 map: no colonies in the period says so in words": pills Stations · Sightings · Colonies, Colonies off at start, 1 `.pin.caColony` reading "6", popup "New colony · 6 cats" + description + Seen + Open in Google Maps, count lines "1 colony" / "3 sightings · 1 colony · 1 without a pin" / "3 sightings · 1 without a pin"; s41 CO04a/b (points carry headcount + new_colony) | Pass |
| 4 | Residents see nothing new: no pills, no colony pins, `jc_cat_map_points` still answers `NOT_ADMIN` to a resident, and no resident read returns `headcount` or `new_colony` | e2e "IM-1 residents: no layer pills, no sightings call …" green (verify run, 835 passed); s41 CO02r (resident logs a colony → NOT_ADMIN), CO04c/d (map + activity → NOT_ADMIN), CO04e (no other callable function reads the columns), CO04f (`jc_cat_log_json` not callable), on live after apply | Pass |
| 5 | Events map pins look and behave exactly as before after the shared numbered-pin helper is moved into `map.js` | Events map (live test event, organizer) screenshotted on `main` (worktree) and this branch via `/shot`: `cmp` byte-identical (193,961 bytes each); `docs/qa/im-2/events-before-after.jpg`; `events*.spec.js` + `admin-events*.spec.js` green in the verify run (835 passed) | Pass |
| 6 | The sighting form with the new field and tick, and the map with colonies on, match their reference screens in EN and AR (RTL): the field as **How many cats seen** on the visit form, the pills row and pins as the IM-1 programme map | `docs/qa/im-2/form-en-vs-visit.jpg` (same field + checkbox styles as the visit form), `docs/qa/im-2/form-ar-vs-en.jpg` (e2e "IM-2 Arabic: the sighting form …": RTL, AR labels), `docs/qa/im-2/map-en-vs-im1.jpg` (pills row as IM-1; reference is the live IM-1 test's screenshot, `docs/qa/im-1/programme-en-vs-references.jpg` shows the same screen), `docs/qa/im-2/map-ar.jpg` (e2e "IM-2 Arabic: the Colonies pill …") | Pass |
| 7 | What works today still works: logging a visit, a sighting with a station / pin / area only, Link a sighting to a cat, Hide / Show, closing a stray report as "sighting", the Activity list and its kind pills, the IM-1 Sightings layer and its period pills | `.claude/verify.sh` green 2026-12-08: 835 browser tests incl. `cats.spec.js`, `cats-reports.spec.js`, `pets.spec.js`, `strings-parity`, `a11y`, `button-case` (the two IM-1 pill-list assertions now expect the third pill, per row 3); repo-rules R1–R9 + design-guard OK; SQL s35, s38, s40 green in the dry run and on live | Pass |

## Decisions (agreed as recommended, Zee 2026-12-08)

- **D1 Colonies get their own pill.** Stations · Sightings · Colonies, so the coordinator can see colonies alone or
  overlaid (her ask 3). Sightings then means "sightings that aren't colonies". Alternative: colonies inside the
  Sightings layer, only drawn differently (one pill fewer, but no way to see colonies alone).
- **D2 A new colony needs a pin and 2+ cats, and never a station.** Stations are the managed colonies (Q4), so a
  colony "at a station" contradicts the model; an area-only colony would never reach the map, which is the point.
- **D3 Headcount is allowed on any sighting** (optional, 1–200, same bar as a visit's headcount), so "a cat plus
  four others" can be recorded without calling it a colony.

## Out of scope

- "Make a station from this colony" (Q4: later, after ~3 months of data); any colony lifecycle.
- A Colony kind pill on the Activity list; a colonies count in the hourly snapshot; a map key (Map Labels) for Cats.

Re-agreed 2026-12-08 (self): #6: proof file names changed — `form-ar.jpg` → `form-ar-vs-en.jpg` (the AR form beside the EN one) and `map-ar.jpg` added; the map reference is the IM-1 test's own screenshot (same screen as `docs/qa/im-1/programme-en-vs-references.jpg`, re-taken today so both sides use today's stub data). Bar unchanged — equivalent.
Re-agreed 2026-12-08 (self): #3: the period pills also show when only Colonies is on (the period filters colonies as well as sightings). Same reasoning as IM-1's #1 re-agreement, bar otherwise unchanged — equivalent.
Re-agreed 2026-12-08 (self): #1: the field's label is the visit form's own "How many cats did you see?" (prior art REUSE: `numHtml` + `ca_v_headcount`), not a new "How many cats" string. Same field, same bar — equivalent.
