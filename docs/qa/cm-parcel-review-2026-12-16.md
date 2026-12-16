# CM-PARCEL — review note (tier 2: screen copy + tests)

Date: 2026-12-16 · Branch `copy/cm-parcel-v2` · Contract `docs/plans/CM-PARCEL-contract.md` (intent check PASS, round 3)
Replaces zgauba/commons#75 (same copy; rebuilt because its first-committed contract missed the parcel alert and could not be re-checked).

## What changed
Copy only, in `commons/assets/strings/r6.js` (EN + AR), on The Community:
- **Map note** (`cm_map_note`): starts "Got a parcel for another home? Find it here and get directions."
- **Homes foot** (`cm_homes_foot`): starts "Got a parcel for another home? Search its number, then tap Directions."
- **Help, Homes paragraph** (`help_community_2`): adds "Got a parcel meant for another home? Search its number here to find it and take it over."

The privacy lines ("Homes only: no names", "never who lives there") are kept. No logic, data or markup change.

`docs/plans/ROADMAP.md`: the parcel alert (PN) recorded as the only parcel feature (Zeeshan 2026-12-16), shown as a push
notification, a Commons home card and in the digest email; built after WP-c; slotted in the ordered after-Events-launch
list before The Community's switch-on.

## Tests
- `community.spec.js`: 40 passed (mobile Chromium + WebKit).
- New tests "parcel hint: Map note + Homes foot, EN / AR" and "help: parcel sentence in the Homes paragraph, EN / AR" each fail on origin/main's copy (both projects) and pass here.
- Existing test "map: pins, popup, directions, no names": expected Map note text updated (still exact `toHaveText`).

## Screenshots looked at (/shot, iPhone 13, member)
- Map EN + AR: note under the map, 3 lines EN / 2 AR, RTL correct.
- Homes EN + AR (full page): line under the last card, next to that card's Directions link.
- Help sheet EN + AR: the sentence closes the Homes paragraph; bold labels intact.

## Reviewer
No code-reviewer: the product diff is six string values; the rest is tests and docs. Contract Decided line 3.
