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
