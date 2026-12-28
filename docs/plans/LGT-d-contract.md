# LGT-d — contract: the Light / Dark / Match Phone setting
Status: agreed 2026-12-28 (go-means-done; intent check)
Plan: `docs/plans/LGT-light-mode-plan.md`, slice d (§7 rows 12, 13, 14). Screens and tests, no database change. Built switched off: slice e switches light mode on, after Zeeshan's "accept" of the pictures.

Zeeshan's words: "No -- need setting in App section" and "Can we have light / dark / phone as part of new user onboarding?" and "keep going with the light mode steps" (all 2026-12-27). On testing, 2026-12-28: "Just seems like there's excessive testing". So the proofs below are sized to this change: no app-wide sweeps.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | My Home → App has a row, "Light or Dark". It opens three choices, Light · Dark · Match Phone, on Match Phone until someone picks. A tap changes the page at once and the picked one is marked. English and Arabic | One new test in `home.spec.js`, both languages | Pass: English and Arabic |
| 2 | The choice holds on every page, after closing the app and after signing out on that device. Light or Dark wins over the phone; Match Phone follows the phone, also when it switches while the page is open | The existing all-pages loop in `theme-colours.spec.js`, also run with a stored choice opposite to the phone; one test that picks by a real tap, signs out, closes the page and opens it again, and one for the phone switching | Pass: 28 pages, both ways round; kept after a real tap, signing out and closing |
| 3 | No flash of the other colours: the choice is on the page before anything is drawn, and the browser bar's colour matches | The same loop: the script is in every page's head ahead of the page's content, and the bar colour is read. The 404 page allows no scripts; slice e handles it | Pass: all 28 heads; bar colour read on every page |
| 4 | If the device can't store the choice, or the stored value is nonsense, Commons follows the phone and nothing breaks | One test, both cases | Pass: both cases |
| 5 | The last sign-up step ("Stay in the loop") also shows the three choices, already on Match Phone. A tap changes the page at once and My Home → App shows the same choice; ignoring it changes nothing; the number of steps stays the same. English and Arabic, 3-step invitees included | `ahs-signup.spec.js`, extending its step tests | Pass: English, Arabic and an invitee |
| 6 | Night event pages (Halloween, Haq al Laila, Holiday Lights) stay dark whatever is picked | The existing night test in `theme-looks.spec.js`, run with Light picked | Pass: all three; the browser bar stays dark too |
| 7 | Residents see nothing yet: no row, no choices at sign-up, and the app stays dark on a light phone and with a choice already stored | One test with the switch off, as it goes live | Pass: on a light phone with Light already kept |
| 8 | The new screen and the sign-up step look right: dark and light, English and Arabic, matching the other App screens; no serious accessibility finding | Pictures looked at, saved in `docs/qa/lgt-d/`; both screens added to the scans in `a11y.spec.js` | Pass: pictures looked at; scans clean in both modes |
| 9 | Nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: run 52260136369 on 7ae9f4f0, Chromium 2,191 and WebKit 2,112 passed, 0 failed |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| A row that opens its own screen in My Home → App | `jcSetRowHtml`, `appGo`, the `#fragment` screens in `home.js` | REUSE |
| Pick one of three | `.opts button[aria-pressed]` (`docs/design.md`, "Pills": fixed list, 5 or fewer) | REUSE |
| A script before the first paint | `assets/so-early.js` | Same pattern, a new small file in every page's head |
| A choice kept on the device | `jc_lang` | Same pattern |

Screens to match: My Home → App → Bottom Bar & Start Page (header, Back, spacing); the sign-up step as it is, with the choices under its present content.

Decided (Claude):
- **One script does all three choices**, reading the phone's setting for Match Phone. The plan had styles follow the phone and the script only for Light or Dark; that would need every light colour written twice. Slice e then only turns the switch on, and adds a light 404 page.
- **One switch, off, in that script.** Tests turn it on for themselves. Going live is one line in slice e.
- **Help pages:** a line about the setting is written in slice e, when residents can see it.

Moved to slice e: the plan's look on Zeeshan's iPhone (a choice made in Safari during sign-up starts again at Match Phone in the installed app, plan §9). The setting is switched off for everyone until then, so there is nothing to see on a phone in this slice. Recorded in the plan as §7 row 12a, for slice e.
Main risk: residents seeing a half-finished light mode. Row 7 covers it.
