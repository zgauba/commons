# Seen ✕ inside the card: review note, 2026-12-19

Tier: cosmetic (CSS + layout test). No reviewer agent. Asked by Zeeshan from a phone screenshot of the live home:
"The seen button looks horrible... it should be inside the box on the top right... and the arrow should be on the bottom right".

## What changed
- `commons/assets/home.css`: `li.fynews` is the positioning box; `button.fyseen` (still a sibling of the link, never
  nested in it) sits over the card's top end corner (`inset-inline-end`, so top left in Arabic), transparent with
  muted text and a 44 x 44 px minimum target; kicker and title reserve 84 px on the button's side by **page**
  direction (a Latin pet name in Arabic is `dir="ltr"` itself, so `padding-inline-end` put the space on the wrong
  side: caught in the Arabic screenshot); the arrow on News cards drops to the bottom end. To do cards unchanged.
- `tests/e2e/specs/inb.spec.js`: the two layout tests now assert the button is inside the card at the top end
  corner, covers neither kicker nor title text, the title starts where the kicker does, and the arrow is below the
  button at the bottom end (EN + AR). Both old assertions failed on the new CSS; the new alignment assertion fails on
  the first (inline-end) version of the CSS.
- `docs/design.md`: For You markup line updated.

## Checks
- `inb.spec.js` + `home-v2.spec.js` + `button-case.spec.js` (mobile): 50 passed.
- design-guard: OK.
- Screenshots looked at: `docs/qa/inb/en-folded.png`, `ar-folded.png` (button in the corner, nothing touches, arrow
  bottom end, Biscuit aligned right in Arabic).
