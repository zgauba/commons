# ISI review: icons and current wording in the install steps (2026-12-28)
Contract: `docs/plans/ISI-contract.md`. Shared changes: `docs/plans/ISI-shared-changes.md`. Code review: see below.

## What changed
- Small icons beside the words in every install step (Share, the browser menu, Add to Home Screen, Install), and the real Commons app icon where a step says to open it. One copy of the drawings, in `assets/nav.js`.
- Current wording for iPhone, iPad, Chrome and Samsung, in the shared steps, the bell's window and My Home's "Save Commons as an app".

## Tests run here (local, 2 workers)
| Run | Result |
|---|---|
| Chromium, 14 affected spec files | 472 passed, 1 failed: My Home's first line said "Tap Share", not the shared steps' "In Safari, tap Share". Wording fixed |
| Chromium after that fix and a small spacing change: `ahs-install`, `ahs-signup`, `hlf-help`, `ntb-bell`, `hlp-help`, `strings-parity` | 197 passed |
| WebKit: the install, sign-up, Notifications, bell and My Home tests | 40 passed |
| The new tests on the old app | 17 failed, 23 passed |
| The new tests without the shared changes | 3 failed: bell window EN and AR, and My Home |
| Chromium, with the one-line buttons included: `button-case`, `section-names`, `ahs-install`, `ahs-signup`, `hlf-help`, `ntb-bell`, `strings-parity` | 352 passed |
| `ahs-install` with the keep-together rule removed | 6 failed, 10 passed |

The full suite runs on GitHub.

## Assertions about the steps that changed (contract row 9)
- `ahs-install.spec.js`, `ahs-signup.spec.js`: checks for the ⋮ and ☰ characters now check the icon and the words. "No Android steps on iPhone" is checked by "Install and create shortcut" and "Add page to".
- `ahs-install.spec.js`: "no image" is now "the only image is the Commons app icon, and it loads".
- `hlf-help.spec.js`: 5, 5 and 3 lines per group in My Home, was 3 each.

## Help pages (contract row 8)
Searched `commons/help/content*.js`, EN and AR, for Share, ⋮, ☰, Install app and Add to Home Screen. No line describes the steps; the one hit is the index row "Add to Home Screen, turn on notifications." Nothing to change.

## Pictures looked at
56 pictures, in three sheets in `docs/qa/isi/`, English and Arabic, each in light and dark: the install page, Notifications and the sign-up step for iPhone, Android, Samsung and a computer; the bell's window and My Home. Sheets 2 and 3 were retaken on the code with the one-line buttons. In full-page pictures the bottom bar sits across the middle; that is how the picture is taken.

## Known
- The bell's window is longer. In English on an iPhone 13 in Safari it now scrolls a little to show all of "See the Steps"; Arabic fits.
- Samsung's "Add page to → Home screen" is not confirmed by Samsung. Nothing was tried on a real phone.

## Code review
| Round | Finding | Done |
|---|---|---|
| After the rebase onto the one-line buttons: 0 critical, 0 high, 0 medium, 2 low | The bell window's group headings don't go through the icon function. No heading has an icon, so nothing shows wrong today | Left as is: another change to a shared file with no visible effect. Do it when a heading first needs an icon |
| | The test for "an icon never drops to a new line without its word" passed or failed by how the text happened to wrap | Fixed: it now also checks that each word and its icon are set never to part |

## Evaluator, round 1 (final, on 5407e6cb): NOT READY, 7 of 9 rows pass
- Row 5: the sheets had Notifications only in light and the sign-up step only in dark. Both now have both; no fault seen in the app.
- Row 9: GitHub was still running the full tests again, because `main` had just gained the one-line buttons.

## Evaluator, round 2 (final, on 0da1af93): READY, 9 of 9 rows pass

The branch was then brought up to date with `main` (notes only, no app or test change), so both checks run once more.

## Evaluator, round 3 (final, on 69c7b06f): READY, 9 of 9 rows pass

## Merge evidence
TIER: 2
EVALUATOR: READY head=69c7b06fd8b85fe9d4310bac97efe249eb948ddb contract=4b392112
CODE-REVIEW: critical=0 high=0 head=69c7b06fd8b85fe9d4310bac97efe249eb948ddb
