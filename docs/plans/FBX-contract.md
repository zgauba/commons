# FBX — contract
Status: agreed 2026-12-27 (Claude; intent check)
App only: one element's id on My Home → App → Ideas & Feedback. No database change.

Zeeshan's words, 2026-12-27: "please keep working and get as much done without me being available"; "keep going with the light mode steps". This fixes a test that failed on GitHub for light mode's first step (zgauba/commons#237, `app-tab.spec.js` "MHA row 4", `#fbBody` not focused). His standing rule: a flaky test gets its cause fixed, never rerun until green.

Cause: the address ends in `#feedback` and the screen's box has `id="feedback"`, so the browser also jumps to that box by itself when the page has loaded. If that lands just after the app has put the cursor in the message box, the cursor is lost and the page scrolls. Caught once in 132 timed openings: focus in, focus out 8 ms later, then a scroll of 84 px. Older than light mode.
Change: the box is called `fbSec`, like its neighbours `pushSec` and `shellSec`. The address stays `#feedback`.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On each of the App tab's three screens (Notifications, Bottom Bar & Start Page, Ideas & Feedback), nothing on the page has the address's #word as its id, so the browser has nothing to jump to | Added to the "MHA row 4" loop in `app-tab.spec.js`, on opening and after a reload. Fails on today's code for Feedback | Pass: 3 of 3 Feedback addresses fail on the old code; all 9 addresses pass on the new |
| 2 | The feedback link still opens the screen from the top with the cursor in the message box, also when page and loading finish within milliseconds of each other | The same loop as today; and the timing sweep that caught it (132 openings, slowed processor), run before and after, result in the saved review | Pass: the loop passes; sweep of 528 openings after, 0 lost (before: 1 of 132, then 0 of 528, so the sweep alone proves little; row 1 does) |
| 3 | Every old address and link to Feedback still works, and nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: run 52149395583 on 3463948e, Chromium 2,082 passed, WebKit 2,014 passed, 0 failed |

## Prior art
Fragment handling: `appHash` / `appGo` in `commons/home/home.js`: REUSE, unchanged. Section ids `pushSec`, `shellSec`: MATCH.
No screen changes. Cost: none. Help pages: none, nothing a resident does changes.
