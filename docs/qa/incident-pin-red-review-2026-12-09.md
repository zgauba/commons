# Incident pin red: review note (2026-12-09)

**Tier:** cosmetic (one CSS rule; no logic, no data shape). No reviewer agent, per tiered verification.

## What changed
- `commons/cats/cats.css` `.pin.caInc`: the fill goes from ink to `--jc-danger` (red), with ink "!" text
  (`--jc-bg`) and an ink ring. Before this, colony and incident pins used the same two colours swapped and could
  only be told apart by their glyph. Zee asked for red (2026-12-09).
- The Map Labels key uses the same class, so it follows automatically.
- `tests/e2e/specs/cats.spec.js`: the IM-4 programme map test and the map key test now assert the pin's
  background is `rgb(239, 123, 123)`. Both fail on the old ink fill.
- ROADMAP: the real-iPhone first-tap check is done (Zee, no jump).
- Manifest: records the e2e sample sightings, colonies and incidents loaded 2026-12-09 (data only, no migration).

## Screenshots looked at (stubbed backend, iPhone 13, EN)
- Programme map with incidents on: a red "!" pin, popup unchanged.
- Map Labels: "Road incident" shows the red "!" pin. "Station with a missing cat" is the same red, but as a plain
  dot with no glyph and a different size, so shape and glyph still tell them apart (never colour alone).

## Tests
- `cats.spec.js` IM-4 programme map plus 3 map key tests: 4/4 passed (mobile, local). Full suite: CI.

## Disposition
- Red is shared with the missing-cat station dot. Accepted: both are alerts (`--jc-danger` = alert/missing), and the
  glyph and size differ. Revisit only if testers mix them up.
