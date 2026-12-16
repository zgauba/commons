# CM-PARCEL — review note (tier 1, copy)

Date: 2026-12-16 · Branch `copy/community-parcel-hint` · Contract `docs/plans/CM-PARCEL-contract.md`

## What changed
Copy only, in `commons/assets/strings/r6.js` (EN + AR), on The Community:
- **Map note** (`cm_map_note`, the tab the page opens on): starts "Got a parcel for another home? Find it here and get directions."
- **Homes foot** (`cm_homes_foot`): starts "Got a parcel for another home? Search its number, then tap Directions."
- **Help, Homes paragraph** (`help_community_2`): adds "Got a parcel meant for another home? Search its number here to find it and take it over."

No logic, data, layout or markup change. The privacy lines ("Homes only: no names", "never who lives there") are kept.
`docs/plans/ROADMAP.md`: the mis-delivered-parcel recommendation recorded under Parcel notice (after launch).

## Tests
- `community.spec.js`: 38 passed (mobile Chromium + WebKit), run twice (before and after the row 2 re-agreement).
- New test "parcel hint: Map note + Homes foot, EN / AR" fails on origin/main's copy (`Expected pattern: /^Got a parcel for another home\? …/`, both projects) and passes on this branch.
- Existing test "map: pins, popup, directions, no names": expected Map note text updated.

## Screenshots looked at (/shot, iPhone 13, member)
- Map tab EN + AR: note under the map wraps to 3 lines EN / 2 lines AR; RTL alignment correct; nothing overlaps.
- Homes tab EN + AR (full page, foot cropped): foot sits under the last card, whose own **Directions** link it now points at.

## Reviewer
None (tier 1 copy, per `/ship-pr` step 1b). Contract row 2 re-agreed (self): "tap Show on Map for directions" → "tap Directions" after the screenshot showed every pinned card carries its own Directions link.
