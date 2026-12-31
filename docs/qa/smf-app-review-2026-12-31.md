# SMF app part: small fixes (2026-12-31)
Contract: `docs/plans/SMF-contract.md`, rows 10 to 19. Branch `fix/smf-small-fixes`; it shares one pull request with RB3-j (`rb3-j-review-2026-12-31.md`), on `feat/rb3-j-off-and-404`. Tier: screen logic, plus a security look at rows 12 and 17.
Code review: approved, see the end. **Not pushed, not merged.** Security look at rows 12 and 17: PASS, see the end.

## What was wrong, and what changed
| Row | Cause | Now |
|---|---|---|
| 10 | After an admin's approval a moment earlier, "You already belong to a home. Leave it first" was shown for the home they had just got | If they had no home when the page opened, the app reads the account again and opens Household with "You've joined …" |
| 11 | The full-screen photo draws the page's icon, and Marketplace had never set one, so it drew the paw | Marketplace sets its icon once for the whole page, as Cats does. **A Borrow photo opened full screen shows the Marketplace icon, because Borrow's cards do too.** The icon option on single calls had no user left and is gone |
| 12 | The Cats page loaded once and never looked again at who is signed in | It notices a sign-out in any tab, and checks when it comes to the front or back: another person, or nobody, empties it at once and starts it again |
| 13 | A number inside an Arabic line had no direction of its own | The value under a row is marked left to right |
| 14 | Safari's engine on a Mac writes a comma after the month | The test accepts that one comma. The app was right |
| 15 to 17 | Opened from the iPhone app, Help runs in Safari, which has its own storage: it knew neither look, language nor community | The app puts them in Help's address (`?app=light.ar.jubail`). Help reads them before the first paint, takes them out of the address and keeps them for that tab |

Protected files: `api.js` and `strings.js`, alone in commit `717f7f0e`. No shared CSS changed.

## Departures from the contract
- **Narrower, row 16:** the handed-over community counts on Help pages only (`SMF-shared-changes.md` says why). Row 16 asks for "the community whose sections Help lists", so the Check is met.
- **One more app file:** `commons/assets/pet-photo.js`, a comment and the unused option. In the tests, a small helper, `reads-ltr.js`.
- **Row 12, no network:** the test gives the page the sign-in library's own "couldn't reach" answer instead of waiting 30 seconds for it, as `account.spec.js` does.

## The new checks on the old code
Run before any app file changed: Chromium, and WebKit on a Mac for row 14.

| Row | Failed with |
|---|---|
| 10 (English, Arabic) | "You already belong to a home. Leave it first in My Home." instead of "You've joined Villa 12." |
| 11 (Buy & Sell, Borrow, Reports) | the paw (`pets`) instead of `marketplace` |
| 12 | the page still held the first person's data |
| 13 (Info Pages, Protocols) | the "+" stood right of the last digit |
| 14 (old test, WebKit) | "1 يناير، 2099" instead of "1 يناير 2099" |
| 15 to 17 | no `?app=` in the address; a wrong value stayed in it |

A test stops at its first failure, so the later steps of a row weren't seen failing one by one. In row 12 the first part, "the same person keeps their form", passed on the old code as it should: it guards against doing too much. One step there changed after that run: "empties at once" is now read as the page is left, because the browser tool can't look at a page that is reloading.

## Tests on the new code
| Run | Result |
|---|---|
| The new and changed tests, Chromium, first run | 31 passed, 1 failed: my own step in the Cats test (see above). Corrected, then passed |
| The new and changed tests, WebKit on this Mac | 27 passed, 0 failed; "row 10 (ar)" among them |
| Affected specs once, Chromium: `home`, `hlf-help`, `help`, `hlp-*`, `rcn`, `theme-looks`; `marketplace*`, `cats`, `admin-info`, `photo-*` | 529 passed, 0 failed (243 + 286) |
| Affected specs once, WebKit on the Mac mini: `home`, `marketplace`, `marketplace-borrow`, `marketplace-moderation`, `cats`, `admin-info`, `rcn`, `hlf-help`, `help`, `theme-looks` | 386 passed, **1 failed, not caused by this change** |
| `.claude/verify.sh` | Green; no new line in the design-guard baseline |

The one failure is `marketplace.spec.js`, "a listing's page: who to message …". Run alone on untouched `main` (e5a1bc34) on the same machine it fails too: after Tab, WebKit on macOS doesn't move to the Report button. The output kept from my branch's run names the test but not the line, so "the same step" is inferred. Not fixed here; the same kind of Mac-only failure as row 14.

## Pictures looked at
In `docs/qa/smf/`, made-up data only.

| Picture | Seen |
|---|---|
| `photo-buy-sell.jpg`, `photo-borrow.jpg` | The Marketplace icon in the middle, no paw. (The strip under the Borrow one is the full-page picture going past the screen) |
| `info-row-ar.jpg` | Under "Civil Defence (fire)" the number reads +971 2 000 0000, the Arabic words to its right |
| `help-light-en.jpg`, `help-light-ar.jpg`, `help-dark-en.jpg`, `help-dark-ar.jpg` | Help opened with the handed-over address on a phone set to the opposite look: right look, right language, at the Map section |
| `help-list-light-ar.jpg`, `help-list-dark-en.jpg` | The Help list the same way |

Noticed, not part of this work: in Help in Arabic, WebKit draws the search box's grey hint at the left. Not looked into.

## Not proved here
- On a real iPhone: that Safari opens in the app's look (row 19, Zeeshan's next ordinary use of Help), and Back out of the browser's memory on the Cats page (tested by sending the page the event).
- Row 18: the full run on GitHub.

## Code review
CODE-REVIEW: critical=0 high=0 head=5d0ca28b53063def087c7511af0c4ecb2a66701b

Approved, started by the coordinator: 0 critical, 0 high, 0 medium, 4 low.

| # | Low finding | Outcome |
|---|---|---|
| 1 | `cats.js`: between emptying the page and starting again, a tap on the language button or a load still running could draw the previous person's stations and notes once more | **Fixed.** Nothing on the page draws after it is emptied. A little more than suggested (`current = null`), because a save still running sets `current` itself. The existing Cats test now taps the language button and draws again at that moment |
| 2 | `theme.js`: no test for picking another look in the tab that Help was handed to | **Tested**, in the existing hand-over test: the pick holds after a reload |
| 3 | `marketplace-moderation.spec.js`: the Reports icon check rests on the same line as the others | **Dropped.** Row 11's Check does name Reports: it failed on the old code and passed at `5d0ca28b`, and has no test of its own from here on |
| 4 | `home.js`, the claim form: still says "Leave it first" when a request is approved while the form is open | **No code change**, a line in `ROADMAP.md` |

After these, the hand-over test (two versions) and the Cats account test once each in Chromium: 3 passed. With the two lines they check taken out: 3 failed, at the new steps. The rest runs on the combined branch.

## Security look, 2026-12-31 (rows 12 and 17, and `404.html`)

Security reviewer, reading only, on `b21e64e8` (combined branch). **PASS: 0 critical, 0 high, 0 medium, 1 low.**

- **Row 12:** the page empties at once, no late answer can draw the old data again, and the check can't loop.
- **Row 17:** the address holds nothing about the person; the whole value must match one strict pattern before it is kept, for that tab only; it can't run a script, lead to another site or show another community's private information.
- **`404.html`:** no finding; the page still can't make requests.
- **Low, accepted:** `cats/cats.js:834`. If a frozen Cats page missed the account change, the new person's sign-in has expired and the check fails (no network), the previous person's page stays until the next check that works. It needs all of these at once. A plain sign-out isn't affected.
