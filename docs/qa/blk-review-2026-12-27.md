# BLK — review, 2026-12-27

Build notes first (rows 7 and 8, by the build lane), then the independent reviews.

## Pictures (row 7)
`docs/qa/blk/blk-{en,ar}-{320,375}.png`: the two existing For You states beside the new ones. Looked at all four sizes on
the first pass. Found: on the Commons home the message sat about 6 px under the logo. Fixed (12 px more, `wait.css`),
pictures retaken, and the test now measures at least 12 px under the logo on every page.
- Same grey help line, same amber box and button. `.fyfail` moved from `home.css` to `wait.css`: one copy, unchanged.
- The longer sentences put Try Again on a second line, as "Couldn't load your updates." already does at 320 px.

## Help pages (row 8)
Searched `commons/help/content*.js`, EN and AR, for signing in or out, loading, connection, reload and try again.
| Line | About | Change |
|---|---|---|
| `content-start.js` "Signing in" (EN, AR) | The email and password; the Home Screen app has its own sign-in | None |
| `content-start.js` "If you forget your password" (EN, AR) | Reset links | None |
| `content-start.js` notifications, "Sign in again." (EN, AR) | The Home Screen app after installing | None |
| `content-organizers.js` admins | The email a new admin signs in with | None |

No line is about a page not opening or being signed out, so nothing disagrees with the new behaviour.

## Reviews
Tier 3 (it changes who counts as signed in). `code-reviewer` and `security-reviewer`, both on `f60daa9`, diff against `origin/main`.
Code review: 0 critical, 0 high, 1 medium, 4 low. Security review: 0 critical, 0 high, 0 medium, 2 low, 2 notes.

| # | From | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | Code | Medium | Row 3 promises server errors 500 to 504; only 504 and offline were tested | Fixed: renewal 500, 504, offline; account read 500, 503, 504, offline, on all 11 pages |
| 2 | Code | Low | On Account the message stayed above Join and Forgot Password | Fixed: it belongs above Sign In only; tested |
| 3 | Code | Low | The Commons home can stay blank while the community settings load, after an error that isn't a server failure (400, 429) | Accepted: no worse than before, and rare |
| 4 | Code | Low | Signing in while the message shows had no test; the page-list check could miss a page that calls `jcState()` directly | Fixed: both tested. The check fails when Pets is put back to `jcState()` |
| 5 | Code | Low | The password-reset route has no shared wait, and a server failure there reads as an expired link | Deferred: unchanged code, outside the contract; proposed to Zeeshan as its own small fix before launch |
| 6 | Code | Duplicate | The failure box was written in `wait.js` and `landing.js` | Fixed: `jcFailHtml` (shared change S9) |
| 7 | Code | Duplicate | The spec had its own copy of the stub's CORS headers | Fixed: exported from `stub.js` (shared change S10) |
| 8 | Security | Low | "You're still signed in." stayed on screen after signing out in another tab | Fixed: the page reloads and goes to Sign In; tested |
| 9 | Security | Low | No way to sign out while Commons can't be reached | Accepted: the sign-in was kept on the phone before too; removing it needs a decision of its own |
| 10 | Security | Note | A renewal refused for too many requests (429) signs out; a very narrow window remains where a token expires between two calls | Accepted: library behaviour, unchanged |

The two new tests fail with their fixes taken out. Local run on the fixed code, Chromium: `blk-wait`, `home-v2`, `fym`, `inb`,
`landing`, `account*`: 247 passed, 1 failed. The failure was the new page-list check counting comments as calls; corrected, and
it passes. The new tests also pass in WebKit. The full suite runs on GitHub.

## Second code review, on `f7d64fe`
0 critical, 0 high, 0 medium, 2 low. Both dispositions: accepted (rare timing, nothing lost but typed text, no resident data involved).

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 11 | Low | On Account, if the server comes back and refuses the old sign-in while someone is typing, the reload empties the form once | Accepted |
| 12 | Low | If another tab opens a password reset while Account is still waiting and the check then fails, Sign In with a general error replaces the new-password form | Accepted |

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| Prior art: loading, failure, Try Again | Reuse the look, new shared wording | FOLLOWED | `.fyfail` moved to `assets/wait.css`, `jcFailHtml` shared, `hv2_fy_retry` reused, new `strings/blk.js` |
| Prior art: who is signed in | Fix once in `jcState()` | FOLLOWED | `assets/api.js` `jcState()` and `rpc()` |
| Prior art: drawing the wait | One shared piece, no copies in pages | FOLLOWED | `assets/wait.js`; pages only call `jcPageState()` |
| Screens to match | Match For You's loading and failure states | FOLLOWED | Same classes; `docs/qa/blk/` |
| 1 to 8 | As the contract | FOLLOWED | `blk-wait.spec.js`, `docs/qa/blk/`, the Help search above |
| 9 | All existing browser tests pass | FOLLOWED | GitHub run 52037178355 at `2db0c61`: Chromium 2,055 and WebKit 1,988 passed |

## Evaluator
### Round 1 (interim), HEAD f7d64fe, contract 8ba7a872
| # | Verdict | Evidence |
|---|---|---|
| 1 | PASS | `blk-wait.spec.js`, Chromium and WebKit: 125 passed. 11 pages, EN and AR |
| 2 | PASS | Same run |
| 3 | PASS | Same run; its own probe of `origin/main` shows today's app sending signed-in residents to Sign In |
| 4 | PASS | Same run |
| 5 | PASS | `account`, `landing`, `hds2-flash`: 168 passed; refused renewals in `blk-wait` |
| 6 | PASS | Same run; no real screen reader was used |
| 7 | PASS | Its own pictures of all 11 pages beside For You, and 88 measured states |
| 8 | PASS | Its own search, EN and AR |
| 9 | CI-LATER | Waits for the PR |

PASS 8 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 1 → NOT READY (interim; ready for the final round)

### Round 2 (final), HEAD a2d600d, contract 4f2fe9e6
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | "Loading…" after half a second on all 11 pages, never when quick | PASS | `blk-wait.spec.js` (Chromium + WebKit): 125 passed. Empty at 450 ms, "Loading…" at 550 ms, never on a quick load |
| 2 | After 10 s: "taking longer" + Try Again; opens by itself if the answer comes | PASS | Same run, clock moved by hand: 9.85 s and 10.05 s |
| 3 | Server failure or offline: "still signed in" message, not sent to Sign In | PASS | Same run; fails on `origin/main`'s files in the evaluator's own probe, the branch shows the message in all 15 cases |
| 4 | Try Again opens what was asked for, address unchanged | PASS | Same run |
| 5 | Really signed out → Sign In and back; not joined → join code; visitor sees home at once | PASS | `account`, `landing`, `hds2-flash`: 168 passed; refused renewal on 11 pages |
| 6 | Keyboard, screen reader, language switch while waiting | PASS | Same run. No real screen reader was used; the agreed proof doesn't ask for one |
| 7 | Same look as For You's loading and failure states, nothing touching | PASS | Its own pictures, EN/AR × 320/375, measured styles identical |
| 8 | Help lines agree, or the review says none exist | PASS | Its own search, EN and AR |
| 9 | Every existing browser test passes | PASS | GitHub run 52037178355, head `2db0c61`: 2,055 + 1,988 passed, none failed, flaky or skipped |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

Shared-changes S7 and S8 (text in `docs/architecture.md` and `docs/plans/ROADMAP.md`) go in with the next PR, so that nothing outside `docs/qa/` and `docs/plans/` changes after this round.

## Merge evidence
TIER: 3
EVALUATOR: READY head=a2d600df8655920e2789adf9921f67608353adaa contract=4f2fe9e6
CODE-REVIEW: critical=0 high=0 head=f7d64fe0c13825a23d6bdbf2715e8d4aa8548b99
