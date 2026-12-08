# IM-1 — contract
Status: agreed 2026-12-08 (Zee: "approved, decisions as recommended, start IM-1")
Plan: `docs/plans/IM-incident-map.md` (/plan-change in session, 2026-12-08)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A coordinator or volunteer on the Stations tab sees pills **Stations · Sightings** (multi-select; Stations on at start) and **30 days · 90 days · 12 months · All** (90 days at start); turning Sightings on draws every non-hidden pinned sighting in the period, and turning Stations off removes the station dots | e2e `cats.spec.js` "IM-1 map layers" (stubbed RPC with 3 sightings: pinned, station-placed, area-only) | |
| 2 | A sighting placed by station is drawn at that station's pin and its popup says which station; an area-only sighting isn't drawn and the line under the pills counts it ("3 sightings · 1 without a pin") | same e2e test, asserts marker count 2 and the count line | |
| 3 | The new read returns nothing to a resident (`NOT_ADMIN`), never returns a hidden sighting to a volunteer unless they logged it, never returns a sighting older than the period, and caps at 2,000 points with `truncated: true` | SQL test slice `s40_cat_map.test.sql` in the rolled-back `/db-rehearse` run | |
| 4 | Residents' Stations tab is unchanged: no pills, the same public station dots, Nearest Home / Nearest Me sort still works | e2e existing resident stations tests green + side-by-side screenshot before / after (EN) | |
| 5 | The programme Stations tab with Sightings on matches the reference screens: filters row as the Pets list, map and list as today's Stations tab, in EN and AR (RTL) | side-by-side screenshots `docs/qa/im-1/` (new vs `qa/ds-4c/c-stations.jpg` and `design/pets-list.jpg`), EN + AR | |
| 6 | A failed load shows the existing error line and no stale pins; an empty period shows "No sightings in this period" | e2e "IM-1 map errors" (stub returns 500, then `[]`) | |
| 7 | The existing pick-one filter rows (Activity kinds, Pets list) behave exactly as before after the shared helper gains `multi` | e2e `pets.spec.js` + `cats.spec.js` filter tests green; `admin-events-chips.spec.js` green | |
