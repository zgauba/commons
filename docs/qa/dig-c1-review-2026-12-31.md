# DIG-c1 review: the digest's settings screen (2026-12-31)

Contract: `docs/plans/DIG-c1-contract.md`. App only: no database change, nothing sent, the digest off in every community, so residents see nothing new.

## Pictures
`docs/qa/dig-c1/`: the row, off, waiting for the code, on, paused; dark in English and Arabic at 390 and 320 px, light at 390, Arabic at 375. Two things found by looking and fixed: a gap around the first line, and an explanation that pushed the code box down the screen.
**Zeeshan's word on the pictures: not yet asked (row 11).**

## Code review
A reviewer agent read the change three times. First pass, on `fad9c2b1`: 0 critical, 0 high, 3 medium, 7 low. Second, on `ffccf8de`: 0 critical, 0 high, 0 medium, 4 low. Third, on `342328aa`: nothing left. It ran no browser tests.

| # | Severity | Finding | What was done |
|---|---|---|---|
| M1 | Medium | The preselected language stayed what it was when the screen was first drawn, after the app's language was switched | Fixed: it follows the app until one is chosen here. Tested |
| M2 | Medium | Asking again while a code was on its way showed "Wait a minute" for good, and the screen stopped looking | Fixed: "wait" and "limit" are shown only until the next news. Tested |
| M3 | Medium | A slow read that began before a change could put the old state back on the screen | Fixed: such a read is dropped. Tested with Turn Off |
| L1 | Low | After 3 minutes of looking, coming back didn't start looking again | Fixed |
| L2 | Low | "The digest is off" vanished at once when it had been turned off elsewhere | Fixed. Tested |
| L3 | Low | A section no longer offered stayed in the choice, and the server refused it | Fixed. Tested |
| L4 | Low | Going Back during Turn On caused an error nobody saw | Fixed |
| L5 | Low | The wrong words while loading | Fixed: "Loading…" |
| L6 | Low | The row stayed after the digest was gone | Fixed |
| L7 | Low | The test that every answer has a sentence read one migration only | Fixed: the newest definition in any migration |
| R1 | Low | Any choice fixed the language too | Fixed. Tested |
| R2 | Low | A read that will be dropped could block the next one | Fixed |
| R3 | Low | Switched off for the community before anything was saved: back to Notifications without a sentence | Accepted: the same as an unknown link, on purpose |
| R4 | Low | That same test could miss a migration written in another style | Fixed |

The tests for M1, M2, M3 and L2 were run against the code before the fix: all four failed, each for its own reason.

**Found by GitHub's first full run** (2 parts red, 5 tests, two house rules): the new words file was loaded on My Home only, and every page must load every words file; and the two helpers that draw this screen's buttons were not named in the list of button labels. Both fixed. These tests need no browser and take 4 seconds; they now run here before every push: 93 of 93.

## Checks run on this Mac
- `digest-settings.spec.js`: 44 of 44 (22 tests, Chromium and WebKit).
- Contrast and one-line buttons on the digest rows and Notifications: 34 of 34, before the review's fixes (they change no layout).
- The full suite runs on GitHub.

## Plan conformance
| Contract line | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| 1. Nothing shows while the digest is off; whoever still has one can turn it off | FOLLOWED | Three "row 1" tests |
| 2. What comes, when, and what doesn't, before anything is asked | FOLLOWED | "rows 2 and 3", English and Arabic, exact sentences |
| 3. Weekly, the app's language, every section ticked, named as in the email | FOLLOWED | Same tests; the names read from `digest.ts` |
| 4. Every answer about the code has its sentence | FOLLOWED | "row 4" |
| 5. Right, wrong, used up; Arabic and Persian digits | FOLLOWED | "row 5" |
| 6. On: when and where; changes save at once; the last section stays | FOLLOWED | "row 6" |
| 7. Waiting for a place, and paused with the one thing to do | FOLLOWED | "rows 7 and 8" |
| 8. Turn Off works in every state, without a question | FOLLOWED | Same tests |
| 9. Coming back, double taps, lost connection | FOLLOWED | "row 9", three tests |
| 10. Small phones, Arabic, light and dark | FOLLOWED | Five rows in `theme-screens.js`; the sheets |
| 11. Zeeshan's yes to the pictures | WAITS | |
| 12. The rest of the app as before | FOLLOWED | GitHub run 53023097462 on `7802811e`: `e2e` 4 of 4, `e2e-webkit` 6 of 6 |
| Decided: "Email Digest", a general sentence for a missed morning, Turn Off asks nothing | FOLLOWED | The screen's words; the tests |
| Not here: the email's own link | FOLLOWED | Noted in the ROADMAP for the sender's next change |
