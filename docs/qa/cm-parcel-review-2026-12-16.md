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

## Code review (code-reviewer, head 9c994f5)
0 critical · 0 high · 0 medium · 2 low. APPROVE. `node --check r6.js` passes; strings render escaped (`esc()` in
community.js and nav.js); tests use auto-waiting, no sleeps; privacy lines kept; Arabic reads naturally.
| Finding | Disposition |
|---|---|
| LOW 1: Map note says "Find it here"; the number search is on Homes | accepted: the map shows the homes and their Directions; the Homes line names the search |
| LOW 2: help says "take it over", others "get directions" | accepted: same intent, help sentence explains the whole errand |

## Evaluator
### Round 1 (final), 2026-12-16, HEAD 9c994f5
| # | Verdict |
|---|---|
| 1 Map note EN + AR | PASS |
| 2 Homes foot EN + AR | PASS |
| 3 Help sentence EN + AR | PASS |
| 4 Nothing else changes; CI green | PASS |
| 5 ROADMAP records PN (a)–(d) and its build-order slot | PASS |

PASS 5 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY. Re-agreed rows: none. Disputes: none.

## Merge evidence
TIER: 2
EVALUATOR: READY head=9c994f556b686853c0cc9c75c665fb98fa55a296 contract=54698767
CODE-REVIEW: critical=0 high=0 head=9c994f556b686853c0cc9c75c665fb98fa55a296
