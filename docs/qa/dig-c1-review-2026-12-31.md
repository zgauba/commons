# DIG-c1 review: the digest's settings screen (2026-12-31)

Contract: `docs/plans/DIG-c1-contract.md`. App only: no database change, nothing sent, the digest off in every community, so residents see nothing new.

## Pictures
`docs/qa/dig-c1/`: the row, off, waiting for the code, on, paused; dark in English and Arabic at 390 and 320 px, light at 390, Arabic at 375. Two things found by looking and fixed: a gap around the first line, and an explanation that pushed the code box down the screen.
**Zeeshan, 2027-01-01: "Yes to all six" and "Merge", in answer to the list of the six pull requests that asked for it. The pictures were offered there, not sent along (row 11).**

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
| 11. Zeeshan's yes to the pictures | FOLLOWED | Zeeshan's word above |
| 12. The rest of the app as before | FOLLOWED | GitHub run 53023097462 on `7802811e`: `e2e` 4 of 4, `e2e-webkit` 6 of 6 |
| Decided: "Email Digest", a general sentence for a missed morning, Turn Off asks nothing | FOLLOWED | The screen's words; the tests |
| Not here: the email's own link | FOLLOWED | Noted in the ROADMAP for the sender's next change |

## Evaluator
### Evaluator — DIG-c1, round 1 (final), 2026-12-31, HEAD 7dae449e, contract 6f7a00a3
Repo: (this branch's worktree)

"Spec run" below means my single run of `npx playwright test specs/digest-settings.spec.js`: 44 passed, 0 failed (22 tests, Chromium and WebKit). The spec is new on this branch; I read its assertions and found no skips or sleeps. It runs against stubs, so it proves the app, not the live database functions.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | No row while the digest is off; whoever still has one can turn it off; unreadable settings leave Notifications as today | PASS | Spec run, three "row 1" tests. Off: `#appDigest` count 0 and `#digest` lands on `#notifications`. Off with one still on: the only button is Turn Off, and the state becomes off. A 500 answer: Notifications shows, no row |
| 2 | Off: says what, when, nothing means no email, urgent things go to the phone | PASS | Spec run, "rows 2 and 3" in EN and AR: the five sentences matched exactly, and only `get` calls were made. The intro and sections also show in my pictures |
| 3 | Weekly, the app's language, all sections ticked, named as in the email | PASS | Spec run: resident (6 sections) and organizer (8), EN and AR. Names are compared with `TEXT.*.sections` imported from `digest.ts`. "row 3" also proves the language follows the app |
| 4 | Email Me a Code saves, then asks; each answer has its own sentence | PASS | Spec run: save arguments compared. The answer list is read from the newest SQL definitions and must equal the 7 tested; tomorrow morning is tested as well. Blocked reads "We can't email you a code at this address. Check that it's right, or write to hello@commons.ae.", which also holds for a good address whose codes came back |
| 5 | Right, wrong, used-up code; spaces, Arabic and Persian digits | PASS | Spec run, "row 5" (4, 3, 2, 1 tries, then "no longer works", with Email Me a New Code offered; both digit sets confirm as 123456) and "rows 4 and 5" ("123 456") |
| 6 | On: when and where; changes save at once; the last section stays | PASS | Spec run, "row 6": weekday, hours, masked address and next-morning sentence exact. Three save calls compared, 0 code requests, and the last section is refused with the Turn Off sentence |
| 7 | Waiting for a place; paused with the reason and one thing to do | PASS | Spec run: queued, bounced, reported and address each match their exact sentence. The three paused states lead to the code box. The queued sentence makes no claim about a first time, so it also fits someone who gave a place up |
| 8 | Turn Off works in every state, no question, back at Off | PASS | Spec run: queued, bounced, reported, address, waiting, on, and switched off for the community. A dialog would throw. One `off` call in each of the first six |
| 9 | Coming back shows the code box; a double tap asks once; a lost connection keeps the choice | PASS | Spec run: the code box shows and the start list doesn't. Three clicks give 1 ask. An aborted save keeps Daily and the unticked section, with the connection sentence |
| 10 | Small phones, Arabic, light and dark: nothing cut off, contrast, one-line buttons | PASS | `a11y.spec.js` and `button-case.spec.js`, filtered to the digest rows and the general button tests: 37 passed, 0 failed. I took 50 pictures of my own (dark 390/375/320, light 390/320, EN and AR) and looked at 40 of them in sheets, plus the branch's five sheets: nothing cut off, every button on one line. Limit: the axe contrast scan covers these rows in English only (both modes); Arabic was judged from the pictures |
| 11 | Zeeshan has seen the pictures and said yes | HUMAN | Zeeshan must look at the sheets in (this branch's worktree) and say yes. The review file says "not yet asked" |
| 12 | Notifications and the rest of the app as before | PASS | CI run 53023097462 on `7802811e`: `e2e` success, 4 × 743 = 2,972 passed; `e2e-webkit` success, 5 × 480 + 479 = 2,879 passed. No failed, flaky or retried test in the log. `7802811e` is an ancestor of HEAD, and only two `docs/` files changed since. HEAD's own run 53025102686 is green but inherited that result and ran no tests |

PASS 11 · FAIL 0 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY

The only thing blocking READY is row 11: Zeeshan's yes to the pictures.

Proofs run (each once):
- `npx playwright test specs/digest-settings.spec.js`
- `npx playwright test specs/a11y.spec.js specs/button-case.spec.js -g "digest|Title Case|every button in the source|fits one line|page-not-found|taken out"`
- `playwright.theme.config.js -g "^.*digest-"`, once per width and mode (5 runs, one after another, 10 passed each)

CI checks read: `e2e` and `e2e-webkit` (run 53023097462, counts above). Every check on HEAD is finished and green.
Contract history: added in `6a696fc1`; only Pass/Fail cells changed since. No `.github/` change on the branch.
Intent checks: a recorded PASS was found for all three contracts the branch adds: DIG-c1 (90102e48), CC-9a (c0835eda), MCO-c (75f233b5).
Scope: this branch also carries the CC-9a and MCO-c work, including two migrations and an email sender change. I judged only the DIG-c1 contract, so this verdict does not cover those two.
Pictures: (a temporary folder) (`sheet-row.png`, `sheet-off.png`, `sheet-code.png`, `sheet-on.png`, `sheet-paused.png`). The working tree is clean after my runs.
Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: NOT READY head=7dae449eb7984d5a257eb7fc98bd5f91d6327434 contract=6f7a00a3

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=7dae449eb7984d5a257eb7fc98bd5f91d6327434 contract=6f7a00a3
CODE-REVIEW: critical=0 high=0 head=1165d24288e47295af42e0863377c66b468f6a38
