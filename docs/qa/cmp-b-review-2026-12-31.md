# CMP-b code review: places on The Community map (2026-12-31)
Contract: `docs/plans/CMP-b-contract.md`. Reviewed at `e6bc3bba` on `feat/cmp-b-map`. Tier: screen logic, so a code review; no database or security review.
**Verdict: APPROVE.** Critical 0, high 0, medium 1, low 4. All five are fixed below, and were re-read in the second review.
The findings are written here by the builder from the coordinator's summary of the review. The reviewer read the code and did not run Playwright.

**Still open:** the check on commons.ae (row 18).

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

## Evaluator — CMP-b, round 1 (final), 2026-12-31, HEAD 8b332b07, contract 92114e2f
Repo: the worktree of `feat/cmp-b-map`

**No defect found in the app: every proof I ran passed.** All nine FAILs come from the contract's history, the missing intent-check records, and Zeeshan's acceptance of the pictures, which isn't on record.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Pins: group colour, kind icon | FAIL | `contract rewritten without agreement`. The Check and Proof differ from the adding commit 023b2025 (own group colour, painted-colour test), with no `Re-agreed` line. The new row's proof PASSES: "places on the map: a pin per place…" and "each group's own colour is painted…" (dark and light) are green. The test types its own colour table and reads computed styles |
| 2 | Status never by colour alone | PASS | "places on the map: status by shape and in words, the popup, Map Labels" is green. It covers the four statuses plus the unknown `burnt_down`, which shows as Not confirmed |
| 3 | Popup | PASS | Same test: name, group and kind, distance, status, note, and only "Directions". "escaping: a hostile home number…" is green with a hostile place and a hostile court |
| 4 | Courts from Bookings | FAIL | `contract rewritten without agreement`. The original said a failing list is silent; now it gets an error line. Unpinned courts and three sports were added. The new proof PASSES: both "courts: …" tests are green |
| 5 | Chips and Filters | PASS | "filters: chips, groups, Open Only, Reset; kept after a reload, a damaged value starts again" is green. Pins are counted after each choice; 5 damaged values tried |
| 6 | Map Labels | PASS | The row 2 test opens it: Homes, 4 statuses, 8 groups with colours, no visible legend under the map. Sheet 3 looked at |
| 7 | Homes and places load apart | PASS | The "load error + retry" tests (homes fail, places fail) and the "empty directory" tests are green; `frm-empty` #15 community-places is green in EN and AR |
| 8 | Places tab | FAIL | `contract rewritten without agreement` (courts under Sport & Fitness, unpinned ones last). The new proof PASSES: "places tab: groups nearest first…" and "places tab: no home pin…" are green |
| 9 | One search | FAIL | `contract rewritten without agreement` (courts and pitches included). The new proof PASSES: "homes: search goes on in Places…" is green, with three sports each found by English and Arabic name |
| 10 | Show homes off | PASS | "homes switched off…" is green and asserts zero `jc_directory_list` calls |
| 11 | Safe with CMP-c's rows | PASS | In the "courts" test, a row with a `court` id is not drawn, `court: null` is drawn, `again_on` is ignored; 7 pins, no duplicate |
| 12 | Zeeshan accepted the pictures | FAIL | `contract rewritten without agreement` (the colour/icon sentence he must be told was added). **It also needs Zeeshan himself:** the review quotes neither the message sent with the sheets nor his word, and still lists this as open. I looked at all nine sheets in `docs/qa/cmp/`; they show the listed screens in light, dark, EN, AR and 320 px, with 80 places and long names. A bare "Merge" would not show that he was told the three points in the row |
| 13 | Small phones, Arabic, contrast | FAIL | `contract rewritten without agreement` (reserved colours named, 0.09 distance added). The new proof PASSES: `a11y` and `button-case` community rows are green (390, 360, 345, 320 px, EN and AR), and so is `theme-colours` "places: every group's colour reads with its icon…". The saved tests don't cover 393 px, so I ran a copy of `button-case` at 393/360/320 outside the repo: green, two of its pictures looked at |
| 14 | OpenStreetMap credit | PASS | Both new `map-tiles` tests are green: credit shown once on both layers, covers no button at 320 px in EN and AR, linked on the Places tab. Sheets 1, 6 and 8 agree |
| 15 | The rest is as before | PASS | Local: community 58, courts 64, modules 17, strings-parity 8, all green. The only old assertion changed is the tab list. CI: `e2e` and `e2e-webkit` succeeded, run 52919247010 on 5d0b794c. That commit is an ancestor of HEAD, and only `docs/plans/CMP-b-contract.md` changed since. Chromium 1396 + 1396 passed; WebKit 675 + 675 + 675 + 674 passed; no failed or flaky counts in the log |
| 16 | Help, Privacy, Terms | PASS | The diff lists nothing under `commons/help/` or `commons/legal/`. H2 and N7 are in `LAUNCH-legal-help.md`. `hlp-links.spec.js` is green, but it doesn't open the Places tab, so I probed that separately: its `?` goes to `/help/community/`, which opens in EN and AR |
| 17 | No real place | PASS | I compared the added lines with 217 names and 101 coordinate values in the private CSV files. Only the generic words "playground" and "skate park" matched, and no coordinate pair matched. Fixture names say "(sample)", apart from hostile-text test rows and generated kind names. `secret-scan` succeeded on 5d0b794c (run 52919244482) |
| 18 | Post-merge: commons.ae serves the files | DEFERRED | Can only be checked after the merge |
| — | intent check docs/plans/CMP-b-contract.md | FAIL | `no intent check`. Hash as added: a96e4dc4; its only record is **FIX**. The next version, b438ae26 (commit 952017b4), has a PASS and was committed at 09:17, before the first code commit at 09:54. My rules accept only a PASS for the as-added hash |
| — | intent check docs/plans/CMP-c-contract.md | FAIL | `no intent check`. Hash as added: 787530e2, no record. Its later version 61e98424 has none either. The file itself says "waiting for the intent check" |
| — | intent check docs/plans/CMP-d-contract.md | FAIL | `no intent check`. Hash as added: 2bab9e03, no record. Its later version 4ff8ae05 has none either. The file itself says "waiting for the intent check" |

What would have to be true for each FAIL to pass:
- **1, 4, 8, 9, 13:** the contract carries a `Re-agreed <date>: #<n>` line for each row. I would then label each change. Row 4 reverses an agreed behaviour (silent on failure → an error line), so it needs the closest look.
- **12:** a `Re-agreed` line for #12, and the review quotes the message sent with the sheets and Zeeshan's own acceptance of the pictures.
- **Intent, CMP-b:** a PASS is on record for the contract's hash as added on this branch.
- **Intent, CMP-c and CMP-d:** the same, or those two contracts are not added by this branch.

Also worth knowing:
- HEAD 8b332b07 was **not pushed** when I checked: GitHub's branch was at 5d0b794c. The unpushed commit changes only the contract file.
- `origin/main` was still at the judged base, cbe0bd3d.

PASS 11 · FAIL 9 · DEFERRED 1 · HUMAN 0 (row 12 also needs Zeeshan) · CI-LATER 0 → NOT READY

Proofs run (each once, Chromium, 2 workers, one run at a time):
- `playwright test --project=mobile` on community, map-tiles, frm-empty, theme-colours, hlp-links, courts, modules and strings-parity: 278 passed.
- a11y, button-case, theme-looks and hlf-help with `-g "[Cc]ommunity"`: 47 passed.
- My own check outside the repo (393 px and the Places `?`): 24 passed.
- Two earlier attempts to start the first run executed no tests: one waited on itself, the other had a shell error.

CI checks read:
- `e2e` and `e2e-webkit`: run 52919247010, counts in row 15.
- `secret-scan`: run 52919244482, success.

Possible flakes: none
Re-agreed rows: none (six rows changed with no `Re-agreed` line)
Disputes: none

(Word for word, except the local path. Its verdict line is under "Merge evidence".)

### What was done with it
| Row | Done |
|---|---|
| 1, 4, 8, 9, 12, 13 | The missing lines are in the contract now, under "Re-agreed", with row 4's change of behaviour spelled out. The proofs themselves passed |
| 12 | Zeeshan's word: see "Row 12" below |
| Intent check, CMP-b | The first version got FIX, the corrected one a PASS, both before any code. A first version can't get a PASS afterwards, so this stays open for Zeeshan's word at the merge |
| Intent check, CMP-c and CMP-d | Both contracts are taken out of this pull request. They stay on `docs/cmp-refresh`, and each comes with its own part, after its own intent check |

### Row 12: Zeeshan's word
All nine sheets were sent on 2026-12-31, and sheets 1, 4 and 6 again with this text: "**Colour and icon:** the colour shows the group (eight colours), and the icon inside shows the kind. So a playground and a park have the same colour and different icons. **Solid icons:** they're solid shapes, not the app's usual dots. **Colours:** they differ from the mockup's." He was also told about the six reworded rules, row 4's change, and the first draft's failed check. The question named "the look" and both pull requests. His answer: **"Merge both"**.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=8b332b07234c21bedde7928b4d8f102625599185 contract=92114e2f
CODE-REVIEW: critical=0 high=0 head=8e7bea8371b15d71349a75e52ada0b9e8874a86d
