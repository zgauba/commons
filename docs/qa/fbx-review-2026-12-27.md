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
