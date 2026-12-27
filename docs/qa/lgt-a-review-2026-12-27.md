# LGT-a — review, 2026-12-27

What changed: the light colours are finished and light mode is still switched off. In dark, one thing moves: the label on the pressed "done"
button (event day) is dark on grey, so it can be read. Tier 2. No data, sign-in or permission is touched.

## Checks run
| Check | Result |
|---|---|
| `theme-colours.spec.js`, Chromium, new code | 7 passed |
| The same tests on the old code | 3 failed, as they should: light text colours, and the filled colours in both modes |
| `shots/theme-pics.spec.js`, before against before | 32 of 32 identical, so the comparison itself is stable |
| `shots/theme-pics.spec.js`, before against after | 32 of 32 identical; the "done" button differs in its label colour, as intended |

## Pictures
`docs/qa/lgt-a/dark-after.jpg`: 16 screens, English and Arabic. `docs/qa/lgt-a/done-button.jpg`: before and after. Both looked at.
Take them again: `cd tests/e2e && THEME_OUT=<folder> THEME_BASE=<earlier folder> npx playwright test --config=playwright.theme.config.js`.

## Known and left alone (dark, there before)
- The action green on the inner surface: 4.41:1. Faint text on a "yours" court slot: 4.44:1. Both just under 4.5; the tests stop them getting worse.

## Help pages
None: nothing residents use changes.
