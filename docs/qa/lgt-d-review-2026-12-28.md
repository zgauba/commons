# LGT-d — review, 2026-12-28

The Light / Dark / Match Phone setting, in My Home → App and on the last sign-up step. Tier 2: screens and one script, no data or sign-in change. Built switched off (`JC_THEME_ON = false` in `commons/assets/theme.js`): residents see nothing until slice e.

## Checks
| Check | Result |
|---|---|
| The setting's own tests | 29 passed, Chromium and WebKit |
| GitHub's full run, 52260136369 on 7ae9f4f0 | Chromium 2,191 and WebKit 2,112 passed, 0 failed |
| Accessibility scan of both screens, English and Arabic, dark and light | No findings |
| Pictures (`docs/qa/lgt-d/setting-and-sign-up.jpg`) | Looked at: same header, Back, panel and pills as the other App screens; the sign-up step is unchanged above the new panel; Arabic mirrors correctly |

## Found and fixed on the way
| What | Fix |
|---|---|
| Title Case rule failed on GitHub: help lines shared the choices' string prefix | The choices have their own prefix |
| Night event page: dark, but the browser's bar went light (code review, medium) | The bar follows the page; the night test now reads it, and the list after Back |

## Help pages
None yet, on purpose: residents can't see the setting. The line is written in slice e.

## Code review, round 1 (code-reviewer, on d12e5e8b): 0 critical, 0 high, 1 medium, 5 low
| # | Finding | Disposition |
|---|---|---|
| MEDIUM | Light picked: a night event's page gets a light browser bar | Fixed |
| LOW | If `theme.js` alone fails to load, My Home's App tab doesn't draw | Noted: the same is true of every shared script |
| LOW | No test for the choice changing in another open tab, or after Back | Noted |
| LOW | With two tabs open, the marked choice can lag behind the colours | Noted |
| LOW | Safari before 14: Match Phone follows a switch on the next page, not at once | Noted |
| LOW | Pictures not saved yet | Saved |

## Code review, round 2 (code-reviewer, on 7ae9f4f0): 0 critical, 0 high, 0 medium, 1 low
The medium is fixed.
| # | Finding | Disposition |
|---|---|---|
| LOW | If `theme.js` alone fails to load, the Events page doesn't draw either | Noted, as in round 1 |

## Evaluator
### Round 1 (final), HEAD 4eab1eca, contract f3a90fa9: READY, 9 pass, 0 fail

## Merge evidence
TIER: 2
EVALUATOR: READY head=4eab1ecaad6cc25b36a5047a9915b6264b97344f contract=f3a90fa9
CODE-REVIEW: critical=0 high=0 head=7ae9f4f056a42913652c4d328aaa9b15fac2ac16
