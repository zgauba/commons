# Start page shows every module — review note 2026-12-19 (cosmetic tier)

Zeeshan 2026-12-19 (screenshot of commons.ae signed out): "not all modules show on this page". The signed-out "What You
Can Do Here" grid was a fixed list of four (events, bookings, pets, community) written before Cats, Marketplace and Borrow
existed; it reads no community's settings. Now: all seven built modules, same tile markup, same order as the hub
(events, bookings, pets, cats, community, marketplace, borrow). Standing rule (2026-12-19): pre-launch, show everything
that is built.

- Screenshots looked at: `docs/qa/landmods/land-en.png`, `land-ar.png` (390 px phone): 7 tiles, icons from JC_ICONS,
  AR right-to-left; the 7th tile (Borrow) sits alone in the last row — acceptable.
- Tests: `landing.spec.js` updated (count 4 → 7, names of tiles 4–7); `landing a11y home-v2`: 85 passed (Chromium mobile).
