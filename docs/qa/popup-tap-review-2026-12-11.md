# popup-tap review — 2026-12-11

**Scope:** PR #34, branch `fix/popup-tap`. `commons/assets/map.js` (`jcMapPopups`: one delegated click on the map box for `[data-popopen]`) and `commons/events/events.js` (They're Out `[data-report]`: delegated click, tracked `openPopup`), plus two e2e tests.
**Tier:** 2 (screen logic). Reviewer: `code-reviewer`. Contract: [docs/plans/POPUP-TAP-contract.md](../plans/POPUP-TAP-contract.md).

## Test evidence (fails before, passes after)

Before the fix (new tests against the unfixed code):

```
1) courts.spec.js:810  Map tab: the popup open button still works after Leaflet re-renders the popup without a new popupopen
   > 817 | await expect(page.locator("#bkSlots")).toBeVisible();
2) event-day.spec.js:296  report a neighbor: the button still works after Leaflet re-renders the popup without a new popupopen
   Expected substring: "You reported this home"
   Received string:    "🍬 Villa 1 ... They're Out of Treats×"   (unchanged popup)
   2 failed
```

After the fix: both pass. Local, `mobile` project: courts + event-day + events + pets + cats specs, 323 passed. CI run 48707592895 (head 5eb7f48): `e2e` and `e2e-webkit`, all shards success.

## Code review (head 5eb7f48)

| Finding | Severity | Disposition |
|---|---|---|
| Listener bound once per map in all four callers (bookings, events, pets, cats); Cats' own `[data-popcat]` listener has a disjoint selector, no double firing | none | verified |
| `onOpen` now fires for any `[data-popopen]` in a popup on that map (before: the opened popup's button); equivalent because Leaflet shows one popup at a time | none | accepted |
| Events `openPopup` cleared on popupclose and in the page reset | none | verified |
| Events repeats the `closest(".leaflet-popup [...]")` pattern instead of a shared helper | LOW | accepted: `onOpen` carries only an id, Events needs the popup; not worth a helper now |
| Tests rely on `window.map` (top-level `var` in a classic script) | LOW | accepted |

Plan conformance (No plan: ROADMAP "Moved from backlog.md (2026-12-09)", first bullet): contract rows 1, 2, 3 FOLLOWED.

## Evaluator

Round 1 (final), HEAD 4ae4007: rows 1, 2, 3 PASS (it re-ran both tests on a copy with the old map.js / events.js: both fail there). One extra row FAIL: `no intent check`. The `intent-check` agent was run on the contract as first committed and answered ASK (`INTENT: ASK contract=00000000 session=none`): the change was delegated to a builder subagent with no recorded session id, so there are no recorded words of Zeeshan to check against. Not disputable; stops for Zeeshan (ship-pr step 2b item 7).

## Merge evidence
TIER: 2
CODE-REVIEW: critical=0 high=0 head=5eb7f48ca229d6408eec24c1f90d3e436d36a055
