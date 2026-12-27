# NTAP2 review, 2026-12-27
Change: every notification to an iPhone carries its own link in Apple's Declarative Web Push format (`docs/plans/NTAP2-contract.md`, zgauba/commons#228).

## Code review, round 1 (code-reviewer, at 8a9f049): 0 critical, 0 high, 1 medium, 1 low
| Severity | Finding | Done |
|---|---|---|
| Medium | The tests stayed green with the sender put back to the old format | Fixed: a test decrypts what is really sent to an iPhone and to Android. It fails when the change is removed |
| Low | `sw.spec.js` was named as proof but never saw the new format | Fixed: a case with the new message, shown the same as the plain one |

The reviewer also noted that Safari on Mac and iPad use the same Apple push service, so they get the new format too. Harmless.

## Code review, round 2 (code-reviewer, at 45ebe19): 0 critical, 0 high, 0 medium, 0 low
Both fixed, nothing new.

## Live
Sender version 4, 2026-12-27, together with the parcel text (PN): read back, the same as the tested files; 403 without the key.

## Tests on this Mac
`tests/push` 15 of 15. Chromium: `sw` 34 passed; at 8a9f049 `sw` and the three help specs, 168 passed. Full suite in both browsers: GitHub, on the PR.

## iPhone checks (Zeeshan)
Send Me a Test, Commons open in the background: sent 22:34:03 on 2026-12-26, My Home loaded 22:34:13. Second test, sent 04:05:05 on 2026-12-27, My Home loaded 04:05:12; feedback typed before it was lost, which he accepted. Third, fully closed: sent 04:17:03, My Home loaded 04:17:08, "Test successful".
Missing-pet notification (sample cat Mishmish in e2e), Commons open in the background: sent 11:52:04 on 2026-12-27, "it opened Mishmish's page".

## Code review, round 3 (code-reviewer, at 49147ca, `main` merged in): 0 critical, 0 high, 0 medium, 0 low
The parcel text and the iPhone format are both kept. `tests/push` 16 of 16.

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| 1 | Test notification first, on his iPhone | FOLLOWED | 71105fe; times in the contract |
| 2 | Every kind carries its own link to iPhones, EN and AR | FOLLOWED | `wirePayload` in `push.ts`; all-kinds test |
| 3 | Others get what they got | FOLLOWED | Plain fields unchanged; host check; `sw.spec.js` |
| 4 | Nothing new about residents | FOLLOWED | `declarative()` copies existing fields only |
| 5 | A missing-pet notification opens that pet | FOLLOWED | His check, above |
| 6 | Lost text only with his yes, Help changed | FOLLOWED | "accepting the catch"; Help EN and AR |
| 7 | A tap loads the page again | FOLLOWED | Times in the contract |
| Decided lines | Replaces NTAP's fallback; step 1 from the branch; Apple only | FOLLOWED | The diff |
