# BLK — contract
Status: agreed 2026-12-27 (Claude; intent check)
Plan: /plan-change in session, 2026-12-27. ROADMAP "Must be done before launch, found on Zeeshan's phone 2026-12-26". App only, no database change.

Zeeshan's words: 2026-12-26 "yes on both fixes"; "yes start round A in the new session"; 2026-12-27 "start round A".

Found while planning: when the sign-in renewal fails on the server's side (504, no connection), the sign-in library keeps the saved sign-in but answers "no session" with an error. `jcState()` ignores that error, so a signed-in resident is sent to Sign In. That fits what his phone did on 2026-12-26 at 11:45.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | While a page waits for the sign-in check, and then for its first content, it says "Loading…" under the header once half a second has passed. A page that is ready sooner never shows it. Covers the Commons home, My Home, Account, Events, Courts, Pets, Cats, Marketplace and Borrow, The Community, Organizer Tools and Platform Metrics | One test looped over all of these pages with the sign-in check held, then with the first content held, then fast; EN and AR. Ran 2026-12-27: `blk-wait.spec.js` "Loading, then Try Again…", 11 pages × EN, AR, Chromium and WebKit. "First content" = until the page draws anything of its own; Account draws as soon as the check answers, so it has no content step | Pass (local) |
| 2 | After 10 seconds without an answer the same place says that this is taking longer than usual, with a Try Again button. If the answer then arrives by itself, the page opens normally without a tap | Same loop, with the clock moved forward, not a real wait. Ran: same tests (9.85 s still Loading, 10.05 s the message; then released, opens without a tap) | Pass (local) |
| 3 | When the check fails (server error 500 to 504, or no connection), a signed-in resident sees a clear message that Commons couldn't be reached and that they are still signed in, with Try Again. They are not sent to Sign In, and the saved sign-in is still on the phone. The Commons home shows this too, not the signed-out page. Account keeps its Sign In form, with the message above it | Same loop: an expired sign-in whose renewal answers 504, one with no connection, and a valid sign-in whose account read fails. Fails on today's code. Ran: "can't reach Commons…", 11 pages × EN, AR, both engines: renewal 504, renewal offline, account read 504, account read offline. On today's `commons/` (HEAD 7c80138) the 6 tests tried failed: Events, a shared pet, an event and My Home ended on Sign In, the Commons home on the signed-out page | Pass (local) |
| 4 | Try Again checks again and, once the server answers, opens the page that was asked for, with its address unchanged (a shared pet, an event, a tab) | Same test, on a shared pet link, an event link and My Home's App tab. Ran: "Try Again opens what was asked for…" × 3, plus the member's own start page | Pass (local) |
| 5 | Someone really signed out (no saved sign-in, or one the server refuses) still goes to Sign In and comes back to the page they wanted. Someone who hasn't joined still goes to the join code. A signed-out visitor sees the Commons home at once, with no "Loading…" | Existing sign-in and landing specs, plus a refused renewal (400) in the loop. Ran: "a sign-in the server refuses…" × 11 (signs in again and lands back on the page), "a signed-out visitor…", `account.spec`, `landing.spec`, `hds2-flash.spec` | Pass (local) |
| 6 | The message and button work by keyboard and are read out by a screen reader. Switching language while waiting changes the words | Same test, EN and AR, with the existing accessibility check. Ran: the row 1 and 3 tests (`role=status`, Enter on Try Again, language switch in both states, axe). No real screen reader was used | Pass (local) |
| 7 | "Loading…" and the message use the existing help text and button styles, touch nothing around them, and match the Commons home's "Loading your updates…" and "Couldn't load your updates." with Try Again | Pictures side by side with those two, EN and AR, 320 and 375 px, in `docs/qa/blk/`. `docs/qa/blk/blk-{en,ar}-{320,375}.png`, looked at; see the review | Pass (local) |
| 8 | Help pages: any Help line on a page not opening or being signed out agrees with the new behaviour, EN and AR, or the review says none exists | A search of `commons/help/content*.js`, listed in the review. Searched: no such line exists; list in `docs/qa/blk-review-2026-12-27.md` | Pass |
| 9 | Nothing else changes: every existing browser test passes | GitHub's full `e2e` and `e2e-webkit` runs on the PR. Ran on zgauba/commons#229 at `2db0c61` (run 52037178355), 2026-12-27: `e2e` (2 shards) and `e2e-webkit` (3 shards) all passed. Local, Chromium: 810 tests in the 30 or so closest specs passed | Pass |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Loading line, failure line, Try Again | `hv2_fy_loading`, `hv2_fy_fail`, `hv2_fy_retry` on the Commons home; four other Try Again strings | REUSE the look; NEW shared wording, since those lines name "your updates" |
| Who is signed in | `jcState()` in `commons/assets/api.js`, called by every page | REUSE: fixed once there |
| Drawing the wait | None: each page writes its own `#view` | NEW: one shared piece, no copies in pages |

Screens to match: the waiting and failure states on every page → the Commons home's For You loading and failure states (`commons/assets/landing.js`): MATCH.
Cost: none.

Decided (Claude): half a second before "Loading…", so quick pages don't flicker; 10 seconds before Try Again, because the library itself keeps retrying for about 30.
Decided (Claude): Try Again reloads the page, because the library remembers a failed renewal for a short while and would answer with the same failure.
Decided (Claude): changes to existing lines in protected files are written up in `docs/plans/BLK-shared-changes.md`, as the lane rule asks.

## Main risks
| Risk | Answer |
|---|---|
| Someone whose sign-in is truly dead is stuck on Try Again | Only server-side and connection failures get the message; a refused sign-in goes to Sign In (row 5), and Account always keeps its form |
| The waiting text wipes out something a page has already drawn | It is drawn only while the page's own area is empty (rows 1, 2) |
| A page is missed | The test loops over every page that calls `jcState()` and fails if a new one isn't listed |
