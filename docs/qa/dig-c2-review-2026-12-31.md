# DIG-c2 review: the digest's box in Stay in the loop (2026-12-31)

Contract: `docs/plans/DIG-c2-contract.md`. App only: no database change, nothing sent, the digest off in every community, so nobody signing up sees the box.

## Intent check
First answer FIX: the draft let nobody switch a section off during sign-up, though Zeeshan had agreed to exactly that example, and its proof named fewer answers than its check. Both changed before any code; then PASS.

## Pictures
`docs/qa/dig-c2/`: not ticked, ticked, waiting for the code, on; dark in English and Arabic at 390 and 320 px, light at 390, Arabic at 375. Nothing cut off. Worth knowing: ticked, the step is long on an iPhone, because the Add to Home Screen steps stand above the box and the section switches are in it.
**Zeeshan, 2027-01-01: "Yes to all six" and "Merge", in answer to the list of the six pull requests that asked for it. The pictures were offered there, not sent along (row 9).**

## Code review
First pass, on `a8aebf75`: 0 critical, 1 high, 1 medium, 5 low. Second, on `ac370c73`: 0 critical, 0 high, 0 medium, 1 low. It ran no browser suite.

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | High | After the screen was drawn again, the cursor stood before a half-typed code: typing on gave 345612 for 123456 | Fixed. Tested: typed on after a redraw |
| 2 | Medium | Digest switched off for the community while the box was ticked: an error nobody saw, and the box vanished without a word | Fixed: the step says "The digest is off." Tested |
| 3 | Low | A half-typed or wrong code came back after a new one was asked for, or after leaving the screen | Fixed. Tested |
| 4 | Low | The browser's install offer took the cursor out of the code box | Fixed. Tested |
| 5 | Low | Turning on notifications wiped "That's all the codes for today" | Fixed. Tested |
| 6 | Low | Leaving right after unticking could cut Turn Off short, and the email would stay on | Fixed: Later waits for it, 4 seconds at most. Tested. Accepted: for someone who joined by invite, a call that never answers leaves the settings screen's buttons waiting until the page is opened again |
| 7 | Low | Three gaps in the tests | Closed |
| 8 | Low | If Turn Off failed while Later was waiting, the person left without seeing it | Fixed: the step stays and says so, the next press leaves. Tested |

The tests for 1, 2, 5 and 6 were run against the code before the fix: all four failed, each for its own reason.

## Checks run on this Mac
- `digest-settings.spec.js`: 74 of 74 (37 tests, Chromium and WebKit). The sign-up specs (`ahs-signup`, `sgn-*`) in both browsers: green.
- Contrast and one-line buttons on the digest and Stay in the loop rows: 62 of 62.
- The full suite ran on GitHub: green on `bedca7ef`.
- After the second pass, two more commits were reviewed, both clean: the last fix (`00275a54`) and the merged house-rule fix (`bedca7ef`: `dig.js` on every page, the helper-drawn buttons named for the button-label check).

## Plan conformance
| Contract line | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| 1. Digest off or unreadable: the step as today | FOLLOWED | "c2 row 1", three tests |
| 2. Not ticked, nothing asked or saved before Email Me a Code | FOLLOWED | "c2 rows 2 and 3" |
| 3. Weekly, the app's language, every section, each can be switched off; when it comes | FOLLOWED | Same tests, English and Arabic |
| 4. Every answer has the settings screen's sentence; what was switched off reaches the server | FOLLOWED | "c2 rows 4 and 6", "c2 rows 4 and 5" |
| 5. Later works at every moment; the code can be typed later | FOLLOWED | "c2 rows 4 and 5", "c2 row 5" twice |
| 6. On: day, hours, address, Continue; unticking turns it off | FOLLOWED | "c2 rows 4 and 6", "c2 row 6" twice |
| 7. Notifications and the box don't disturb each other | FOLLOWED | "c2 row 7", three tests |
| 8. Small phones, Arabic, light and dark | FOLLOWED | Four rows in `theme-screens.js`; the sheets |
| 9. Zeeshan's yes to the pictures | FOLLOWED | Zeeshan's word above |
| 10. The rest of sign-up and the app as before | FOLLOWED | GitHub run 53008603081 on `bedca7ef`: `e2e` 4 of 4, `e2e-webkit` 6 of 6 |
| Decided: the language is asked here too | FOLLOWED | "c2 rows 2 and 3" |

## Evaluator
### Evaluator — DIG-c2, round 1 (final), 2026-12-31, HEAD c532f5b6, contract cddc537b
Repo: the branch's worktree

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Digest off or unreadable: step exactly as today | PASS | My run of `digest-settings`, `ahs-signup`, `sgn-signup` and `sgn-screens`: "170 passed", exit 0, both browsers. It includes "c2 row 1: the digest is off in the community" and "…is unreadable". `git diff origin/main...HEAD` on the three sign-up specs and `sgn-flow.js` is empty. My own probe: with the digest off, the step's full-page screenshot is byte-identical with and without the new hidden element |
| 2 | Box not ticked; nothing saved or asked before Email Me a Code | PASS | "c2 rows 2 and 3 (en)" and "(ar)" green in both browsers. They assert `not.toBeChecked`, and that every server call is `get`, also after ticking, switching sections, unticking and Later |
| 3 | Ticked: Weekly, app's language, every section on and each can be switched off (not the last), when it comes, nothing to say = no email, where to change it | PASS | Same tests, EN and AR. They assert Weekly and the app's language pressed, all 6 sections lit, 5 switched off with the last one refused, the 5 "when" lines, and the My Home → App → Notifications sentence |
| 4 | Code works as on Email Digest; every answer has the same sentence; a section switched off reaches the server | PASS | "c2 rows 4 and 6" asserts the save payload `p_unticked: ["marketplace"]`, one ask, wrong code then right code. "c2 rows 4 and 5" loops over the 7 answers in the shared `ANSWERS` list. "row 4: every answer…" compares that list with the states read from the migrations' SQL. The spec covers "tomorrow morning" only on the settings screen, so I probed it in sign-up: "We'll email your code tomorrow morning." |
| 5 | Later works at every moment; a waiting code can be typed later, and the step says so | PASS | "c2 rows 4 and 5" and "c2 row 5: the call fails / never answers" green in both browsers. The spec presses Later only after the last answer and checks "enabled" for the others. My probe (Chromium) pressed it after each of sending, sent, wait, limit, this morning, tomorrow, blocked and failed, with the box only ticked, after a wrong code, and with a confirm or Turn Off that never answers. It reached Commons home every time (about 4 s wait for the hanging Turn Off). "No need to wait here: you can type the code later…" shows for every answer except blocked and failed |
| 6 | On: day, hours, masked address, Continue; unticking turns it off | PASS | "c2 rows 4 and 6": "On. It comes every Tuesday, between 09:00 and 12:00, to z•••@example.com…", button "Continue", unticking sends one `off`. "c2 row 6: unticking while a code is waiting…" and "Turn Off fails while Later waits" green in both browsers |
| 7 | Notifications and the box don't disturb each other | PASS | Three "c2 row 7" tests green in both browsers: choice kept, typed "123" kept, limit sentence kept, and asking for a code keeps "Notifications are on" |
| 8 | Small phones, Arabic, light and dark: nothing cut off, contrast, one-line buttons | PASS | `a11y` + `button-case`, filtered to `digest-loop\|stay-in-the-loop`: "32 passed" (contrast in both modes; buttons at 390, 360, 345 and 320 px, EN and AR). I took 48 pictures (4 states × EN/AR × 390/375/320 × dark/light) and looked at all of them, on contact sheets: nothing cut off or overlapping. Sheets: (a temporary folder),ticked,code,on}-{en,ar}.png`. The contrast scan covers the four digest rows in English only (the sweep's existing rule); Arabic was judged from the pictures |
| 9 | Zeeshan has seen the pictures and said yes | HUMAN | The four sheets are in `docs/qa/dig-c2/`, but the review says "not yet asked (row 9)" and quotes no word from him. Zeeshan must look at them and say yes |
| 10 | Rest of sign-up and the app as before | PASS | CI run 53008603081 on `bedca7ef`: `e2e` shards 749+749+749+748 passed, `e2e-webkit` shards 484+484+484+484+483+483 passed; no failed, flaky or skipped lines in the shard logs. `bedca7ef` is an ancestor of HEAD, and the diff to HEAD is two files under `docs/`. HEAD's own run 53011785324 is `success`, but it inherited that result and did not test again. No `.github/` changes on the branch |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY
Proofs run (each once): `npx playwright test digest-settings.spec.js ahs-signup.spec.js sgn-signup.spec.js sgn-screens.spec.js --workers=2` (170 passed) · `npx playwright test a11y.spec.js button-case.spec.js -g "digest-loop|stay-in-the-loop" --workers=2` (32 passed) · `playwright.theme.config.js -g "digest-loop"` at 390/375/320, dark and light (6 runs, 8 passed each) · my own probe outside the repo, (a temporary folder) (21 passed: 13 checks, 8 contact sheets) · CI checks read: `e2e` and `e2e-webkit`, runs 53008603081 (counts above) and 53011785324 (inherited)
Possible flakes: none
Re-agreed rows: none. Against the adding commit `fcdf7e97`, only the Pass/Fail cells changed.
Disputes: none

Notes:
- **Intent check:** PASS is on record for all four contracts the branch adds: DIG-c2 `97593763`, DIG-c1 `90102e48`, MCO-c `75f233b5`, CC-9a `c0835eda`.
- **Scope:** relative to `origin/main`, PR #299 also carries CC-9a, MCO-c and DIG-c1, including two migrations and changes to the email-sending function. I judged only the DIG-c2 contract. This verdict is not evidence for the other three.
- **Tests changed on the branch:** I found none weakened. `email-page.spec.js` changed its expected links for MCO-c and gained assertions. The other existing test files under `tests/e2e/specs` only gained rows, tests or a default stub.
- **For row 9 to pass:** Zeeshan's yes to the pictures, quoted in the review.
- The worktree is clean after my runs, and `tests/e2e/node_modules` was already there.

EVALUATOR: NOT READY head=c532f5b63f3285d164b2fffbe43bf3f78034879f contract=cddc537b

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=c532f5b63f3285d164b2fffbe43bf3f78034879f contract=cddc537b
CODE-REVIEW: critical=0 high=0 head=bedca7ef14e6093a578594d8340ca863ad5194ba
