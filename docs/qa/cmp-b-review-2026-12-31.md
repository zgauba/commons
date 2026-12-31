# CMP-b code review: places on The Community map (2026-12-31)
Contract: `docs/plans/CMP-b-contract.md`. Reviewed at `e6bc3bba` on `feat/cmp-b-map`. Tier: screen logic, so a code review; no database or security review.
**Verdict: APPROVE.** Critical 0, high 0, medium 1, low 4. All five are fixed below, and were re-read in the second review.
The findings are written here by the builder from the coordinator's summary of the review. The reviewer read the code and did not run Playwright.

**Still open:** GitHub's full run; Zeeshan's word on the pictures (row 12); the check on commons.ae (row 18).

## Findings and what was done
| # | Severity | Finding | Done |
|---|---|---|---|
| 1 | Medium | No test for a list that arrives late. The test named "same map" only counted pins | Two new tests hold the courts until released. On the map: the open popup, the centre, the zoom and the map itself stay. On Places: the box being typed in, its text and its focus stay. "Same map" now checks that the map element is the same one. All three fail when `arrived()` only redraws |
| 2 | Low | Homes switched off and no pins yet: the map said places "show up here once the community team adds them" while the Places tab listed some | Now "No place has a pin yet — See Places", in English and Arabic. The old line shows only when nothing is listed |
| 3 | Low | Places said "No place matches" before every list had answered | "One moment…" shows until places and courts have both answered, and "No place matches" only after that. Tested |
| 4 | Low | The Find Me dot was hidden under a place pin | On this map the dot has its own layer: over the pins, under the house numbers and popups. A tap on it reaches the pin below. `map.js` takes the layer as an option that no other module passes. Home dots under a pin are left as they were, as agreed. Tested |
| 5 | Low | The escaping test had no hostile court | One added: id, both names and the location note, on the map, in the popup and in the list |

## Second review, at `df33bde4`
The reviewer read `e6bc3bba..df33bde4` and the whole diff, and did not run Playwright. **Verdict: APPROVE.** Critical 0, high 0, medium 0, low 2. Both are fixed, and were re-read in the third review. As above, the findings are written from the coordinator's summary.

| # | Severity | Finding | Done |
|---|---|---|---|
| 6 | Low | The escaping test looked for injected markup only after switching to Homes, when the popups and the Places list were gone, so an unescaped id there would have passed. It also picked the pins by order, which depends on the list that answers first | It now looks while each popup is open and on the Places tab, and picks each pin by its own title. It fails with the id left unescaped in the popup's button, in Show on Map and in Book This Court, each tried alone |
| 7 | Low | Courts that arrived while Filters was open left the Sport & Fitness count low until Open Only, Reset or reopening | `arrived()` refreshes the counts alone (`drawCounts()`). A new test beside the other late-list ones: the count goes from 1 to 3 while the window, the focus and a group just switched off stay. Without the fix it stays at 1 and the test fails |

`community.spec.js` after both fixes: 58 passed (Chromium, 2 workers).

## Found while fixing
- `frm-empty.spec.js` #15 (the empty Places tab, English and Arabic) had been failing since `ef6d37eb`: that commit changed the test stub, and the spec was last run before it. The app was right; the stub gave no courts, so the page said they couldn't be loaded. The test now gives an empty list.
- The new map test was unsteady at first: Leaflet's own pan, which fits a popup into view, was still running when the "before" position was read. The view drifted the same way in 12 of 12 runs where no list had arrived. The test now waits for the pan to end.
- Not changed, already so on Homes today: in Arabic, a number typed in the shared search box sits under its ×. Worth one fix for every search box.

## Third review: the two fixes re-read
The reviewer read `df33bde4..8e7bea83` and did not run Playwright. **Verdict: APPROVE.** Critical 0, high 0, medium 1, low 0; both earlier lows are closed.

| Severity | Finding | Done |
|---|---|---|
| Medium | The new Filters test expects a click to put the focus on a checkbox. WebKit on a Mac doesn't, so the test could fail there | The test presses Space on the box instead, which focuses and unticks it in every browser. Only that line of the test changed |

## Row 17: no real place in the repository
The reviewer compared the added text with 598 values and 193 coordinates from the private folder. Only generic sport and kind words matched; no coordinate matched. All nine pictures show made-up names and a drawn background. The fixes add no place other than one hostile test court on the made-up centre.

## Tests on this Mac (Chromium, 2 workers, one run at a time)
| Specs | Result |
|---|---|
| community, map-tiles, strings-parity, hlf-help, courts, events, cats, home, looks-pins, frm-empty, theme-colours | 612 passed, 2 failed (the stub above) |
| frm-empty after its fix | 93 passed |
| a11y, button-case, theme-looks, filtered to this screen | 44 passed |
| modules, fbr, ntb-bell, rcn, home-v2, blk-wait, hdr-lockup, hlp-links, hlp-help, section-names | 362 passed |
| The three new tests, 12 times each | 36 passed |

Faults planted to prove the new tests, each put back: `arrived()` only redraws, 3 tests fail; no working line, the Places test fails; the dot in the usual layer, and the dot taking the tap, the Find Me test fails each time.

## Pictures
The nine sheets in `docs/qa/cmp/` still hold: none shows a state that changed. The new line, the working line (320 px, English and Arabic) and the dot over a pin (320 px, English) were looked at separately.
