# R8F — shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-17, for Zeeshan to review; applied at integration. Line numbers are from
`chore/lane-markers-batch2` at `3f6218e`; re-find by text at build time.

R8F's app changes need no protected file. Its tests need one change to the shared e2e stub.

## S1 — `tests/e2e/specs/stub.js`: answer map tiles with a real image — approved 2026-12-17
Approved by Zeeshan 2026-12-17 ("Yes to approve changing the test setup so map tiles return an invisible 1×1 image"); applied with the lane in its own commit.


| Where (by text) | Before | After | Why | Proof |
|---|---|---|---|---|
| Line 98–100, the `// map tiles (Esri / OSM)` branch in the route handler | `// map tiles (Esri / OSM): answered empty, never fetched, not counted as escapes` and `return route.fulfill({ status: 204, body: "" });` | `// map tiles (Esri / OSM): a 1×1 transparent PNG, never fetched, not counted as escapes (R8F: an empty answer is a failed image, which now makes the map switch layers)` and `return route.fulfill({ status: 200, contentType: "image/png", body: TILE_PNG });`, with `const TILE_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=", "base64");` declared once at the top of the file | R8F adds a tile fallback: when a whole batch of tiles fails, the map switches to the other layer. A 204 with no body is a failed `<img>`, so every map in every spec would switch to Street and the Events / Courts layer-button cases (`events.spec.js` "Street" → "Satellite", `courts.spec.js` same) would fail. A transparent PNG loads, draws nothing (the same pixels as today's hidden failed tiles) and keeps today's behaviour | R8F contract rows 4 and 11: `events.spec.js` and `courts.spec.js` layer-toggle cases pass; `map-tiles.spec.js` overrides the route per test to make one host fail |

`map-tiles.spec.js` (new, owned by R8F) makes a host fail with its own `page.route(...)` registered after
`stubBackend`, which Playwright checks first; it needs nothing else from the shared stub.
