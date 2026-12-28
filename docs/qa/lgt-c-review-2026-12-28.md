# LGT-c — review, 2026-12-28

What changed: every accessibility scan now runs in dark and then in light, every section is scanned in both languages, and the front door has a light picture. Light mode is still switched off, so residents see nothing. Tier 2. No data, sign-in or permission is touched. The only app files are `commons/assets/landing.js` and the new `jubail-light.webp`.

## Row 2: which scan covers which section, in dark and in light
All in `a11y.spec.js` unless named; its both-mode loop draws the screens in `theme-screens.js`.

| Section | English | Arabic |
|---|---|---|
| Front door | "hub (signed out)" | loop: front-door |
| Signed-in home | "hub"; For You full | "hub"; For You full; loop: home |
| Events | list; event map, list, sign-up; event day, empty, error | loop: events; "event · list" |
| Event looks | `theme-looks.spec.js` | `theme-looks.spec.js` |
| Bookings | loop: bookings, court, booking window, My Bookings; `courts.spec.js` | loop: bookings; `courts.spec.js` |
| Pets | loop: pets, missing pet, form; `pets.spec.js`, `pets-v2.spec.js` | loop: pets |
| Cats | loop: cats, report, add | loop: cats |
| Marketplace and Borrow | loop: marketplace, listing, post, empty, borrow; `marketplace*.spec.js` | loop: marketplace |
| The Community | loop: map, homes, info, empty, error; `community.spec.js` | loop: community |
| My Home | My Home, Household, App and its three pages; loop: account tab | App and its three pages; loop: my-home |
| Account | "account (signed out)"; loop: join, sign-in error, Your Home, set pin | loop: account |
| Organizer Tools | events, banner, community; loop: event, info, metrics; `admin*.spec.js` | "community"; loop: organizer |
| Help | loop: help, article; `hlp-help.spec.js` | loop: help |
| Legal | loop: privacy, terms | loop: privacy |

## Findings
| Found | What was done |
|---|---|
| **App Health's "Couldn't check" icon:** a white "❔", nearly invisible on a white card. Missed in the first look at the light pictures; the evaluator found it in round 1 | Fixed in #241 (DNB), with a test of its contrast in both modes. Because the first look missed it, every emoji in the app was then measured on every card colour (`docs/qa/dnb-review-2026-12-28.md`): one more, "🎶", was weak on dark and is replaced |
| **Court day buttons, in dark too:** a button showed "Mon 28" but was announced "Monday 28 December", so someone using voice control couldn't say what they see | Fixed in #241. No scan has an exception any more |
| Other icons, outlines, pictures, pressed and disabled buttons in light | Nothing else unreadable, missing or wrongly dark |
| Map pins and labels were seen on the tests' plain grey map only | Not checked on real satellite pictures |

## Row 3: pictures, all looked at
`docs/qa/lgt/`: 76 screens, English and Arabic, each dark beside light, in ten sheets. Same layout in both. Night events stay dark on purpose.
Take them again: `cd tests/e2e && THEME_LIGHT=1 THEME_OUT=<folder> npx playwright test --config=playwright.theme.config.js`.

## Row 4: the end of every browser test, in light
`SWEEP_LIGHT=1`: 2,172 tests, 2,094 with a picture, 1,533 different screens, looked over in 16 sheets. 33 tests don't pass in light, all because they expect a dark colour or picture. Dark pictures in the light sweep: night events, the photo viewer, and tests that load Install help, Privacy or Terms without the shared stub (each seen in light elsewhere).

## Row 6: dark before and after
**Main screens** (`shots/theme-pics.spec.js`, `main`'s app against this one): 152 of 152 identical. A first run of `main` differed in one picture (20 colour values, by at most 5 of 255); `main`'s second run differed from its first in the same place and matched this branch. The script now writes a fixed address and event-day time, the two texts that change on every run.

**The end of every browser test:** 2,119 tests, 2,107 pictures.

| Step | Result |
|---|---|
| Earlier `main` (63e0b2b7) against this branch | 1,678 identical; 429, from 419 tests, differ |
| Those 419 tests, twice on today's `main` (20cdd8ea), same port | 87 tests differ from both runs while the two runs agree |
| Those 87, ten more times on `main` | 76 vary on `main` itself |
| The other 11, ten times on this branch | 9 give exactly `main`'s picture in most runs |
| The last 2 (Organizer Tools' day view, English and Arabic) | The text cursor, caught in the "off" half of its blink because the test now scans twice first. `main`'s app with the new tests gives exactly this branch's picture |

What the differences are: clock times; the test server's port in shared links; a map popup part-way through fading; a test ending while its page loads; faint edges of header icons (up to 14 of 255, under 120 pixels); and blank pages, which are dark since #236 set the test phones to dark. None comes from this change.

## Row 8: colours named in words
| Words (English and Arabic) | In light |
|---|---|
| Teal allergy icon, teal pumpkin | Still teal |
| Orange emoji icons | Emoji, the same in both |
| Red bell | Still red |
| Faded dots | Still faded |

No wording changes needed.

## Row 9: GitHub's run times
Before is run 52155798398 (step 2, 05a26d22); after is run 52212925408 (baeef3ec).

| | Before | After | Added |
|---|---|---|---|
| `e2e` (Chromium), its two jobs | 9.4 and 9.2 min | 14.8 and 8.4 min | 4.6 min in all; the wait goes from 9.4 to 14.8 min |
| `e2e-webkit`, its three jobs | 15.7, 9.7 and 11.9 min | 16.4, 14.7 and 11.7 min | 5.5 min in all; the wait goes from 15.7 to 16.4 min |

The jobs run side by side, so a PR waits for the slowest one: about 0.7 min longer here. GitHub's own speed varies by more than this change adds: the 53 new scans take about 2.6 s each on Chromium, so about 1.2 min of a job with two workers, and without them the second Chromium job took 12.2 min in run 52217920048 against 9.2 above.

A Chromium job used to be stopped at 15 minutes, and one took 14.8. The limit is now 20, the same as WebKit (#242).

The final run (52251867367 on 40a34ca1): Chromium 13.5 and 12.6 min, WebKit 15.9, 10.5 and 14.6 min.

## Help pages
None: nothing residents use changes. Searched for colour names (row 8).

## Code review (code-reviewer, on 3dd5dfb8): 0 critical, 0 high, 1 medium, 3 low
| # | Finding | Disposition |
|---|---|---|
| MEDIUM | The court exception dropped the whole rule on those two screens, so a badly named Book button would pass | Fixed: first narrowed to the day buttons (a wrong name planted on a Book button was caught in both modes), then removed once #241 fixed the buttons |
| LOW | The front-door picture doesn't follow if the phone changes mode while the page is open | Can't happen while light mode is off; required of slice e (plan §7 row 8b) |
| LOW | A scan would skip light if a page ever carried `data-theme="dark"` | Fixed: only `light` skips the second scan, and the page's own value is put back |
| LOW | Row 9 not filled in yet | Filled in from the PR's own run |

## Code review, round 2 (code-reviewer, on baeef3ec): 0 critical, 0 high, 0 medium, 1 low
The fixes are confirmed and nothing new was found. The low was row 9, now filled in.

## Code review, round 3 (code-reviewer, on 40a34ca1): 0 critical, 0 high, 0 medium, 3 low
Covers what came after round 2: the court exceptions removed, App Health added to the scans, and #243's seven contrast tests moved to the shared scanner. The lows are about how strict the tests are; noted, not changed.
| # | Finding | Disposition |
|---|---|---|
| LOW | No test would notice if places the scan can't judge in light stopped being reported | Noted |
| LOW | #243's seven tests also fail in a light sweep (`SWEEP_LIGHT=1`), because only one mode is scanned there | Noted: normal and GitHub runs aren't affected |
| LOW | The App Health screen waits for the "?" row only, not for the bad and warning rows | Noted: today's test data draws all of them |

## Evaluator
### Round 1, HEAD 12c66d5d, contract 9a8b7118: NOT READY, 8 pass, 2 fail
| # | Finding | What was done |
|---|---|---|
| 1 | The scan skipped a serious finding on the court day buttons; the contract allows no exception | Buttons fixed in #241, exception removed |
| 4 | An unlisted fault: App Health's white "❔" in light | Fixed in #241, listed above, every emoji measured |
| Risk | `e2e shard 1` took 14.8 of its 15 allowed minutes | Mostly GitHub's own speed, see row 9. The limit is now 20 minutes (#242) |

After round 1 the scans, with App Health added, found read notices too faint in dark and light. Fixed in #243 for all seven lists that shared the fault.

### Round 2 (final), HEAD ae774ff3, contract 9eee6cb8: READY, 10 pass, 0 fail
All ten rows checked again independently. Row 4: a light sweep of 24 spec files (827 pictures), nothing unlisted; the full count of 1,533 wasn't repeated. Row 6: 152 of 152 main screens identical.

## Merge evidence
TIER: 2
EVALUATOR: READY head=ae774ff3f3d9fde9ba63e82e1b61d223a56b74a8 contract=9eee6cb8
CODE-REVIEW: critical=0 high=0 head=40a34ca1829357093cc1b11e60c9e6321a67c79c
