# DIG-c2 review: the digest's box in Stay in the loop (2026-12-31)

Contract: `docs/plans/DIG-c2-contract.md`. App only: no database change, nothing sent, the digest off in every community, so nobody signing up sees the box.

## Intent check
First answer FIX: the draft let nobody switch a section off during sign-up, though Zeeshan had agreed to exactly that example, and its proof named fewer answers than its check. Both changed before any code; then PASS.

## Pictures
`docs/qa/dig-c2/`: not ticked, ticked, waiting for the code, on; dark in English and Arabic at 390 and 320 px, light at 390, Arabic at 375. Nothing cut off. Worth knowing: ticked, the step is long on an iPhone, because the Add to Home Screen steps stand above the box and the section switches are in it.
**Zeeshan's word on the pictures: not yet asked (row 9).**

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
| 9. Zeeshan's yes to the pictures | WAITS | |
| 10. The rest of sign-up and the app as before | FOLLOWED | GitHub run 53008603081 on `bedca7ef`: `e2e` 4 of 4, `e2e-webkit` 6 of 6 |
| Decided: the language is asked here too | FOLLOWED | "c2 rows 2 and 3" |
