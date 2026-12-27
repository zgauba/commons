# LGT-a — review, 2026-12-27

What changed: the light colours are finished and light mode is still switched off. In dark, one thing moves: the label on the pressed "done"
button (event day) is dark on grey, so it can be read. Tier 2. No data, sign-in or permission is touched.

## Checks run
| Check | Result |
|---|---|
| `theme-colours.spec.js`, Chromium, new code | 7 passed; 9 passed after the code review's fixes |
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

## Code review, round 1 (code-reviewer, on 6adfca2): 0 critical, 1 high, 1 medium, 3 low
| # | Finding | Disposition |
|---|---|---|
| HIGH | The all-pages test opened app pages signed out; they go to sign-in, so it could flake or check the wrong page | Fixed: it signs in, and each page's address is checked before its colours are read |
| MEDIUM | `docs/brand.md` said a theme may never set the four signals, under a table that gives them light values | Fixed: only the platform's own two palettes set them |
| LOW | A community's own colours could change the text on red | Fixed: `--jc-danger-ink` is on the locked list, with a test over all five |
| LOW | `docs/design.md` and the ROADMAP still described the old state | Fixed |
| LOW | The light half of the colour test would skip a colour written another way, or a renamed block | Fixed: a test that the block is found and every colour in it is readable by the checks. Slice e's copy inside a media query: noted for slice e in the plan |
| Note | Night looks don't restate `--jc-faint` and the ring colours, so in light they would inherit the light ones | Slice b: night pages don't take the light colours at all (its contract, row 1) |
| Duplication | The contrast maths is also in `pets-v2.spec.js`; the page loop is close to `landing.spec.js`'s | Left: the first reads painted elements in the page, this one the stylesheet; the second checks 5 pages' head tags |

## Code review, round 2 (code-reviewer, on 76e8fb3): 0 critical, 0 high, 0 medium, 0 low
All round 1 findings confirmed fixed; the all-pages test passed on GitHub in Chromium and WebKit.

GitHub's Chromium run on 76e8fb3 had 1 failure in 1,046: "MHA row 4: home/?tab=app#feedback" (`app-tab.spec.js`). Not from this change: a real, older fault in how the Feedback screen keeps its cursor, fixed in its own PR, zgauba/commons#238, which is merged into this branch.

## Code review, round 3 (code-reviewer, on 71c7f2b3): 0 critical, 0 high, 0 medium, 0 low
Covers the merge of #238: nothing else came in, nothing was lost, and the two changes don't affect each other.
GitHub on 71c7f2b3, run 52150587177: Chromium 2,091 passed, WebKit 2,017 passed, 0 failed.

## Evaluator
### Round 1, HEAD 00ebda43, contract 66f412ff: NOT READY
Rows 1 to 5 PASS. Row 6 FAIL only because GitHub's run on this commit had not finished; nothing found wrong in the change.

### Round 2, HEAD 00ebda43, contract 66f412ff
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Text colours at least 4.5:1 | PASS | 9 tests, and its own calculation: lowest light 4.93, lowest dark 4.41 (the named exception). The old light colours fail |
| 2 | Text on filled colours 4.5:1, marks 3:1 | PASS | Same run and calculation: lowest mark 3.01. The old code fails |
| 3 | Dark unchanged except the "done" label | PASS | Its own pictures before and after: 32 of 32 byte-identical; the button differs only in its label |
| 4 | No resident sees light mode | PASS | All 29 pages dark on a light phone; nothing in `commons/` switches it on |
| 5 | Can't go on before the test phones are pinned | PASS | Plan §7 row 0 and the ROADMAP's stage 2 line; #236 is open |
| 6 | Nothing else changes | PASS | CI run 52152667905 on this HEAD: Chromium 2,091 and WebKit 2,017 passed, 0 failed |

### Round 3 (final), HEAD fb9e8f09, contract 66f412ff: READY
Run again because `main` had moved on (two FBX documents, no app code). All 6 rows PASS on the updated branch, each proof run afresh: 12 colour tests, 32 of 32 dark pictures identical, all 29 pages dark on a light phone. Row 6 rests on the full runs 52150587177 and 52152667905; the run on this HEAD inherited their result.

## Merge evidence
TIER: 2
EVALUATOR: READY head=fb9e8f09ff8ee4b3762c1594a87fae3bc2ffe55f contract=66f412ff
CODE-REVIEW: critical=0 high=0 head=71c7f2b3a767487ee32502730be45caade6700de
