# Photo count badge — review note (2026-12-10)

**Tier:** cosmetic (one shared helper + CSS; no data, no RPC). No reviewer agent, per tiered verification.

**What changed**
- `commons/assets/pet-photo.js` `jcPetPhotoHtml`: a `.tile` photo whose viewer list has 2+ paths gets a
  `<span class="ptcount" aria-hidden="true">1 of N</span>`; the button's aria-label becomes "View photo, 1 of N".
  Text reuses `pv_count` (EN "{n} of {t}", AR "{n} من {t}"), so no new strings. Thumbnails (`.thumb`) unchanged.
- `commons/assets/app.css`: `.ptview.tile` relative; `.ptcount` pill at the bottom inline-end corner (logical
  property, so it moves to the left in Arabic).
- `docs/design.md` Photo + viewer row; ROADMAP entries for this and "Looking for a home" (after launch).

**Why:** tester feedback 2026-12-10 — added three photos of a cat, couldn't find them outside the editor.

**Proof**
- `cats.spec.js` (resident reads a cat): badge text "1 of 2" + aria-label. Fails without the change (no `.ptcount`).
- `photo-viewer.spec.js` (single pet photo): no badge.
- `npx playwright test specs/cats.spec.js specs/photo-viewer.spec.js --project=mobile` → 109 passed.
- Screenshot looked at: resident cat page (EN), badge on the hero photo's corner, not covering the name.
  Arabic not screenshotted; position comes from `inset-inline-end`.
