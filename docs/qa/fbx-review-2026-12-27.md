# FBX — review, 2026-12-27

What changed: on My Home → App → Ideas & Feedback, the box's id is `fbSec` instead of `feedback`, in `commons/home/home.js`. Tests that looked the box up by its old id follow it, the two "not on this tab" checks included (they would otherwise pass on anything). Tier 2.

Why: `app-tab.spec.js` "MHA row 4: home/?tab=app#feedback" failed once on GitHub (zgauba/commons#237, Chromium): the message box had lost the cursor. The browser jumps by itself to an element whose id matches the address's #word, and that can land just after the app has put the cursor in the box.

## Checks run (Chromium, local)
| Check | Result |
|---|---|
| Timing sweep that recorded every focus change, old code, 132 openings | Caught once: focus in at 109 ms, focus out at 117 ms with the box still on the page, then a scroll of 84 px |
| The same sweep, longer and without the recording, old code, 528 openings | 0 lost. The fault is too rare for this sweep to prove a fix |
| The same, new code, 528 openings | 0 lost |
| New check in the "MHA row 4" loop, old code | 3 of 3 Feedback addresses fail, as they should |
| `app-tab`, `feedback` and `fbr` specs, new code | 79 passed |

So the proof is the direct one: with no matching id on the page, the browser has nothing to jump to.

## Help pages
None: nothing a resident does changes.

## Code review (`code-reviewer`, head 3463948e)
0 critical, 0 high, 0 medium, 1 low.
| Finding | Disposition |
|---|---|
| LOW: contract rows 1 and 2 were missing the `\|` before "Pass:", so the result sat in the proof column | Fixed in the contract |

## Evaluator
### Round 1 (final), HEAD 09ef3452, contract 75ff38aa
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | No element's id equals the address's #word | PASS | "MHA row 4" loop, 24 passed (Chromium + WebKit). On `origin/main`'s app the 3 Feedback addresses fail, the 6 others pass |
| 2 | Opens from the top with the cursor in the message box, tight timing included | PASS | Same loop; its own sweep lost 0 on new code. It lost 0 on old code too, so row 1 is the proof |
| 3 | Old addresses and links still work, nothing else changes | PASS | CI run 52149395583: Chromium 2,082 and WebKit 2,014 passed, 0 failed |

## Merge evidence
TIER: 2
EVALUATOR: READY head=09ef34523ea55d2a7afb0cec0ed00aa474281c39 contract=75ff38aa
CODE-REVIEW: critical=0 high=0 head=3463948e3f72709f6041b4c603c956c932d3ff3b
