# LGT-b — review, 2026-12-27

What changed: events and map pins have their light colours; light mode is still switched off, so residents see nothing. Tier 2. No data, sign-in or permission is touched.
- Night events (Halloween, Haq al Laila, Holiday Lights) keep their dark page in light mode; their card on the Events list is light.
- Gathering, Market, Yard Sale and plain events go light, in a deeper shade of their colour.
- Pins keep their dark-mode colours on every map (`--jc-pin-*`), and every sample in the map key gets a thin outline in light.

## Checks run (Chromium, local)
| Check | Result |
|---|---|
| `theme-looks.spec.js` and `theme-colours.spec.js` | 37 passed; repeated 4 times before the shades moved, 140 passed |
| `theme-looks.spec.js` on LGT-a's code | 22 of 24 fail, as they should; the other two are the plain event's page, which LGT-a already made light |
| `shots/theme-pics.spec.js`, dark, before against after | 84 of 84 identical |

## Found on the way
- **Three looks turned into the warning amber.** The first light shades of Market, Haq al Laila and Holiday Lights were 2 to 8 from it (Lab distance; under about 5 looks the same). Any gold dark enough to read on sand does this. Now Market is an olive gold (18 away), Haq al Laila the indigo of its own night page (97), Holiday Lights the moss of its evergreen page (35). A test holds every look at 15 or more.
- **The "same picture" test was too strict.** Two dark pictures of one page differ from each other by up to 14 of 255 in about 70 pixels of 2.3 million (measured dark against dark), so a byte comparison failed now and then. It now compares every element's own colours exactly, and the picture with a limit of 30.

## Pictures (all looked at)
In `docs/qa/lgt-b/`: `looks.jpg` (each event page, dark beside light), `cards-and-warning.jpg` (each card beside a "Coming soon" label), `pins-and-keys.jpg` (every map and both keys, dark beside light, English and Arabic).
Take them again: `cd tests/e2e && THEME_LIGHT=1 THEME_OUT=<folder> npx playwright test --config=playwright.theme.config.js`.

## Help pages
None: nothing residents use changes.

## Code review (code-reviewer, on 66c007c): 0 critical, 0 high, 1 medium, 1 low
| # | Finding | Disposition |
|---|---|---|
| MEDIUM | The crosshair for setting a pin (`app.css`, `.pinmap .ring`) sits on the satellite picture and would turn deep green in light | Fixed: it takes the pin colours, with its own test, which fails on the reviewed code |
| LOW | The plan still listed the first light shades of the three looks that moved | Fixed: the plan names the new ones and points to `tokens.css` |

## Code review, round 2 (code-reviewer, on 7392a8e5): 0 critical, 0 high, 0 medium, 0 low
Both round 1 findings confirmed fixed; the merge of step 1 and #238 lost nothing.
GitHub on 7392a8e5, run 52150591152: Chromium 2,119 passed, WebKit 2,042 passed, 0 failed.
