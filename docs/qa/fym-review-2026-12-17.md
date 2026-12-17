# FYM review — 2026-12-17

Tier: screen logic (suite for the affected screens + CI + code-reviewer). Contract: docs/plans/FYM-contract.md
(intent check PASS round 2, 683520b7).

## code-reviewer (head 61dce92): APPROVE, critical 0 / high 0 / medium 0 / low 3
| # | Finding | Disposition |
|---|---|---|
| L1 | `fy.more` never reset: expand, a read with ≤4 cards, then a longer read → comes back expanded | Fixed: `forYouHtml` resets `fy.more` when there are 4 or fewer cards |
| L2 | A background redraw (AHS read settling) while the button has focus loses focus | Fixed: `renderForYou` restores focus to `#fyMore` whenever it had focus before the redraw |
| L3 | `shot()` writes PNGs to docs/qa/fym/ on every run | Kept: deliberate, committed proof pictures (same pattern as docs/qa/wpg/); a run leaves them modified only if the screen changed |

## Tests
- New `fym.spec.js` (5 tests) written first: on the code before the change 4 failed, 1 passed (row 2, ≤4 cards, unchanged behaviour).
- After the change and after the L1/L2 fixes: fym + home-v2 + home + ahs-foryou + landing on mobile: 107 passed.

## Screenshots looked at
- docs/qa/fym/en-folded.png: 4 cards, "Show 6 More" outline button 8px below, Explore under it.
- docs/qa/fym/ar-folded.png: RTL, "عرض 6 أخرى" on the right edge, same order.
- docs/qa/fym/en-open.png: all 10 cards, "Show Less".

## CI round 1 (61dce92…8cb4954): 2 specs failed outside the affected set, both fixed
- `strings-parity.spec.js` "every page that loads the strings loads every pack, in the same order": fym.js was loaded by
  the home only. Fixed: one tag after `strings/ahs.js` on all 11 pages (the lane convention); contract updated.
- `a11y.spec.js` HV2c axe EN/AR: asserted exactly 4 `a.fy` in the DOM. Fixed: counts visible cards (4), and now also
  checks the Show N More button is a ≥44px touch target. Axe itself found nothing.
- Local after the fix: a11y + strings-parity + fym on mobile: 42 passed.

## Integration
- Zeeshan approved L1–L4 and R1 ("approve both", 2026-12-17). L1–L4 were already on the branch; R1 applied (ROADMAP entry marked DONE).
- CI on f45335e: 13/13 green (Chromium + WebKit shards).
