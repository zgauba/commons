# Marketplace icon: storefront (cosmetic) — review note, 2026-12-15

**Ask (Zeeshan, 2026-12-15):** "Can we make the marketplace icon more like this?" with a storefront line icon: a
scalloped awning wider than the shop, walls under it, a door in the middle.

**Change:** `commons/assets/icons.js` `marketplace` only. The shopping bag becomes a shop front in the dot language:
a full-width roof row (5 dots), the awning's 4 scallops hanging between them, two walls set in under the awning
(3 dots each), and the accented dot (r 12, as before) as the door. Still a 0–100 box, small dots 8% of the side.

**Tier:** cosmetic (one icon's geometry, no logic). No reviewer agent, per the tiered-verification rule.

**Looked at:** `docs/qa/mk-icon/storefront-before-after.png`, rendered from the real `icons.js` (main vs this branch):
before / after at card size, both at tab-bar size (28 px), and the new icon next to Events, Pets, Cats, Borrow and
My Home. It reads as a shop with an awning at both sizes and keeps the family's dot size. Options A, B, D and E
(flat walls, zigzag awning, barred door, high door) were drawn and dropped: C was the only one that read as an awning
over a shop at 28 px.

**Tests:** `landing.spec.js` (includes the two icon geometry tests: every glyph fills its box; every small dot is 8%)
and `marketplace.spec.js`, `--project=mobile`: 36 passed.
