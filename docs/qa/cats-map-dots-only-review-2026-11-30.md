# Cats map: dots only, name on tap: review (2026-11-30)

**Change:** `commons/cats/cats.js` `drawStations()` drops the permanent station label (`bklabel` tooltip); the popup
heading carries the "· N cats" count. Red pin for a missing cat unchanged. Ask: programme coordinator, 2026-11-30.
**Tier:** screen logic (suite for the module + CI + `code-reviewer`). No DB, no CSS.

## Tests
- `tests/e2e/specs/cats.spec.js` (mobile project): 59 / 59 pass, 3 consecutive runs.
- Updated assertions: no `.leaflet-tooltip` on `#caMap` (residents + programme); pins still render (1 / 2);
  popup heading "S-001 · Behind the souk · 3 cats", and "S-002 · Next door" (no count when no cats).

## Screens looked at
- `stations-cats-map.png`: two dots, no writing; the station with a missing cat is red.
- `stations-cats-popup.png`: heading with the count, History · Directions, the cats list.

## code-reviewer (head 5ce39f5): APPROVE, critical 0, high 0, medium 0, low 2
| # | Finding | Disposition |
|---|---------|-------------|
| L1 | Second pin clicked with `dispatchEvent("click")` (skips actionability). Stable because the test waits for the first popup to close; no sleeps/retries. | Accepted as is; tighten only if it flakes. |
| L2 | Visible label gone. Pins were never keyboard-focusable; the station list under the map carries every name as text; map has an aria-label. | Accepted: not an accessibility regression. |

Clean: escaping (`esc(head)` once; `jcPopHtml` inserts head raw), RTL (`headAuto` → `dir="auto"`), no other Cats code
depends on `.bklabel`, ROADMAP entry matches the code.
