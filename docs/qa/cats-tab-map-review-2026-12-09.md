# Cats tab "Stations" → "Map": review note (2026-12-09)

**Tier:** cosmetic (labels and one heading; no logic, no data). No reviewer agent, per tiered verification.

## What changed
- `strings.js`: `ca_tab_stations` EN "Stations" → "Map", AR «النقاط» → «الخريطة» (the label Events, Courts and Pets
  already use). New `ca_st_list_h` "Stations" / «نقاط الإطعام» (same AR as the Stations layer pill).
  `ca_map_label` (the map's screen-reader name) "Map of the feeding stations" → "Cats map" / «خريطة القطط», because
  the map now shows four layers.
- `cats.js` `stationListHtml`: an `h2.group` "Stations" heading above the sort choice and the list (same pattern as
  the existing "Archived stations" heading).
- The tab id stays `stations`, so `?tab=` links and test selectors are unchanged.

## Screenshots looked at (stubbed backend, iPhone 13)
- EN resident: tabs Cats · Map; the "STATIONS" heading above Nearest Home / Nearest Me and the cards.
- AR volunteer: tabs القطط · النشاط · الخريطة; the «نقاط الإطعام» heading above the list, right to left.

## Tests
- `cats.spec.js` "IM-1 residents" asserts the tab says "Map" and that the "Stations" heading comes before the list;
  "IM-1 Arabic" asserts «الخريطة» and «نقاط الإطعام». Both fail on main (no `#caStListH`, tab says Stations).
- DS-4c resident test: aria-label expectation updated to "Cats map".
- Local (mobile): cats, cats-reports, strings-parity, a11y and button-case specs, 166 passed after the fix.
