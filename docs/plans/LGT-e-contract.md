# LGT-e — contract: light mode goes on
Status: draft 2026-12-28 (go-means-done; intent check)
Plan: `docs/plans/LGT-light-mode-plan.md`, slice e (§7 rows 0, 8 to 11, 12a, 15). Screens, tests and docs, no database change. **Not merged before Zeeshan's "accept" of the light pictures (row 1).**

Zeeshan's words: "Yes" to seeing pictures before it goes live and "Yes" to a light front door for first-time visitors on a light phone (2026-12-27); "keep going with the light mode steps" (2026-12-27). On testing, 2026-12-28: "Just seems like there's excessive testing". So the proofs are sized to this change: no app-wide sweeps.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Zeeshan has seen the light pictures and accepts them | HUMAN: his "accept" of `docs/qa/lgt/` and `docs/qa/lgt-d/` | Waiting for Zeeshan |
| 2 | With nothing picked, all 29 pages follow the phone, light or dark, the 404 page included. On the 28 pages with a browser bar colour (all but the 404), the bar matches the mode shown, also with the opposite picked. Every page tells the browser it handles both and keeps `darkreader-lock`. No flash of the wrong colour first, also when the pick is the opposite of the phone | The all-pages loops in `theme-colours.spec.js`, on a light and a dark phone, with nothing picked and with the opposite picked, reading page and bar colour; one head check for all pages | Pass: 29 pages, light and dark phone, with nothing picked and with the opposite picked; page, bar and tag read |
| 2a | The light colours exist once, in the block whose contrast is already tested. The 404 page can't run the script, so it carries the few it needs, and each is the same as in that block | One test in `theme-colours.spec.js` compares the two and finds no other copy | Pass |
| 3 | On a light phone a first-time visitor gets the light front door with the light picture, on a dark phone the dark ones; only one picture is downloaded and nothing moves. A pick wins over the phone. If the mode changes while the front door is open, its picture changes too | "RBR row 5" in `landing.spec.js`, on both phones, no theme set by the test | Pass: both phones; a pick wins; the picture changes while open |
| 4 | On a light phone, a night event's page (Halloween, Haq al Laila, Holiday Lights) is dark with a dark browser bar, a daytime event's is light with a light one, and leaving the event puts the bar back | The night test in `theme-looks.spec.js`, on a light phone, with a daytime event added | Pass: three night looks dark, Market light, the list after each light |
| 5 | When the phone changes mode with a page open, the page follows without a reload and a half-typed form keeps its text | One case in `account.spec.js` | Pass |
| 6 | Residents now have the setting: the "Light or Dark" row in My Home → App and the choices on the last sign-up step | LGT-d's tests, now run on the app as it ships, not on a switched-on copy; its "off" tests are removed | Pass: on the app as it ships; the App tab's own tests cover the new screen too |
| 7 | Help says Commons follows the phone and where to change it, English and Arabic; searching Help for "dark" finds it | `hlp-help.spec.js` | Pass: English and Arabic |
| 8 | Dark stays tested: the suite's phones are set to dark | #236, merged as 20cdd8ea before this slice | Pass: #236, 20cdd8ea |
| 8a | No live community sets its own colours: they are written straight onto the page and would override light. `docs/brand.md` says a future community needs a light and a dark value for each | A read-only look at the live settings, before the merge, written in the review; the rule in `brand.md` | Pass: neither live community sets colours (review file); rule in `brand.md` |
| 8b | `docs/brand.md`, `docs/design.md`, `docs/architecture.md` and ROADMAP say light mode is on, how it is decided and how to turn it off | The four changes in the PR; a search finds no line left saying light mode is off or that Commons is dark only | Pass: turning it off is reverting #245, which also covers the 404 page, Help and the tests |
| 9 | Nothing else breaks | GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: run 52267818413 on edffc030, Chromium 2,198 and WebKit 2,117 passed, 0 failed |
| 10 | After the merge: commons.ae follows the phone, light and dark; the map pins can be read on real satellite pictures in light | DEFERRED: live screenshots, looked at | Deferred: after the merge |
| 11 | On Zeeshan's iPhone, one look: the installed app's status bar can be read in both modes, the setting works there, and a choice made in Safari during sign-up starts again at Match Phone in the installed app | DEFERRED: his look, after the merge | Deferred: after the merge |
| 12 | The Privacy Policy names the light or dark pick among what stays on the device, and says what signing out really does, English and Arabic. Nobody is asked to agree again | HUMAN: his OK of the wording; `leg-pages.spec.js` for the date and the sections | Waiting for Zeeshan; the tests pass |

Re-agreed 2026-12-28 (self): #7: the Help pages' tests live in `hlp-help.spec.js`; `help.spec.js` is only about the "?" button. Same check, same kind of test.
Re-agreed 2026-12-28 (self): #12: new row. The code review found the policy didn't match what the app keeps, so the wording changed in this PR.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| The switch, the script and the setting | `commons/assets/theme.js`, LGT-d | REUSE: turned on |
| Light colours, light front-door picture | LGT-a, b, c | REUSE |
| A Help point in "The app" | `content-start.js`, "Your bottom bar" | Same pattern |

Screens to match: the pictures in `docs/qa/lgt/`.

Decided (Claude):
- **The browser bar has one tag, set by the script**, not two with `media`: the script already knows the pick, two tags would only know the phone.
- **The iPhone status bar stays black with white text**, readable in both modes. Changing it can't be tried without a phone, so it is judged in row 11.
- **The installed app's opening screen stays dark** (plan §3.1: the manifest can't follow the phone).

Going back: set the switch to false and merge; everyone is on dark again in about a minute.
Main risk: a light-phone resident finds a screen no picture showed. Row 9, the pictures and the quick way back cover it.
