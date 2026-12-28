# LGT-e review: light mode goes on (2026-12-28)
Contract: `docs/plans/LGT-e-contract.md`. PR zgauba/commons#245. Not merged before Zeeshan's "accept" (row 1).

## What changed
- `assets/theme.js`: the switch is on. It also sets the page's `color-scheme` tag and tells the page when the mode changes.
- All 29 pages say they handle light and dark. The 404 page follows the phone by its own few lines, because it allows no scripts.
- The front door's picture and the setting's marked choice follow a mode change while the page is open.
- Help ("The app", English and Arabic), `brand.md`, `design.md`, `architecture.md`, ROADMAP.

## Tests run here (once, affected files only)
Chromium, 2 workers, the 12 affected files: 452 passed, 1 failed. The failure was the new Help test using the wrong name for the search box; fixed, and that test passes. The full suite runs on GitHub.

## Pictures looked at
`docs/qa/lgt-e/404-and-help.jpg`: the 404 page and the new Help lines, dark and light, English and Arabic. The Arabic names had quote marks no other Help line has; removed after the picture. Every other screen is in `docs/qa/lgt/` and `docs/qa/lgt-d/`.

## Community colours (row 8a)
Read-only look at the live settings of `jubail` and `e2e`, 2026-12-28: neither sets its own colours.

## Outdated wording (row 8b)
A search of the docs and the app for "dark only", "light mode is off" and similar finds no line that says light mode is off.

## Code review, round 1 (code-reviewer, on ea042908): 0 critical, 0 high, 3 medium, 1 low
| # | Finding | Disposition |
|---|---|---|
| MEDIUM | On a light phone, a night event opened from a link shows the light loading page until the event arrives, then turns dark | Left as is: which look an event has is only known once it has loaded, and guessing would make daytime events flash dark instead. Zeeshan told |
| MEDIUM | The switch alone doesn't undo everything: the 404 page, Help and the tests stay on light | Going back is now "revert #245", which undoes all of it; `theme.js`, `design.md`, `architecture.md` and ROADMAP say so. The contract's "Going back" line is out of date on this |
| MEDIUM | The Privacy Policy doesn't name the light or dark pick, and says signing out removes what is kept on the device | Corrected, English and Arabic: the pick is named; signing out ends the sign-in, clearing the site's data removes everything (the language already stayed after signing out). Wording correction: date moved, nobody asked to agree again. For Zeeshan to OK before the merge |
| LOW | No test would notice a wrong light value in the `color-scheme` tag | `looks()` reads the tag, so every light and dark check covers it |

## Code review, round 2 (code-reviewer, on 26927e08): 0 critical, 0 high, 1 medium, 1 low
| # | Finding | Disposition |
|---|---|---|
| MEDIUM | The new policy sentence said signing out ends the sign-in "on that device"; it ends it on all of the person's devices | Now "Signing out ends your sign-in; clearing your browser's site data removes everything kept on the device", Arabic too |
| LOW | The night test read only the bar, not the tag | Reads both |

If #245 is ever reverted, put this policy sentence back by hand: the old one was wrong before light mode too.

## Code review, round 3 (code-reviewer, on 96cb6ab5): no findings

## GitHub's first full run (52264799377, on 96cb6ab5): failed
18 failures on each browser, all in `app-tab.spec.js`: its list of the App tab's rows didn't have the new "Light or Dark" row. The app was right. The new screen is now in that list, so those tests cover it too; the file passes here (44). It was left out of the first local run by mistake.

## Code review, round 4 (code-reviewer, on edffc030): no findings

## GitHub's second full run (52267818413, on edffc030): passed
Chromium 2,198 and WebKit 2,117 passed, 0 failed.

## Evaluator
### Round 1 (final), HEAD 385af2cf, contract e7c7422c: NOT READY, 7 pass, 3 fail, 2 for Zeeshan (1, 8a), 2 deferred (10, 11)
| Row | Why | Fix |
|---|---|---|
| 2a | `tokens.css` repeated five light colours for event cards, and the test couldn't see a copy inside that file | The light block now covers the cards itself; the copy is gone, and the test fails if one comes back (tried: it does) |
| 7 | The Help test is in `hlp-help.spec.js`, not in the file the contract named | Re-agreed: same check, right file |
| 8b | Three comments still said dark only or "about to"; `brand.md` didn't say how to turn light mode off | Corrected |
| none | No row covered the Privacy Policy wording | Row 12 added |

`tests/e2e/playwright.config.js` changes in one comment only. It is a protected file, so the merge needs Zeeshan's word, which row 1 needs anyway.
Tests run here after the fixes: `theme-colours`, `theme-looks`, `events`: 120 passed.

## Code review, round 5 (code-reviewer, on d690b597): no findings
One computed difference with nothing to see: an event card's wordmark token is now the platform green; no card shows the wordmark.

## GitHub's third full run (52271465501, on d690b597): passed
Chromium 2,198 and WebKit 2,117 passed, 0 failed.

### Round 2 (final), HEAD 20e7f911, contract 8b6190e1: 10 pass, 0 fail, 2 deferred (10, 11), 3 for Zeeshan (1, 8a, 12)
- Row 1: accepted by Zeeshan 2026-12-28: "i'm approve the light and dark colors knowing that layout changes will happen in step 3".
- Rows 8a and 12, and the comment in `playwright.config.js`: explained to him the same day; they wait for his "merge".

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=20e7f911a1dd9c4ef46032bc798cecfeaa028f2e contract=8b6190e1
CODE-REVIEW: critical=0 high=0 head=d690b597e7354927b64439436ef97332aba26883
