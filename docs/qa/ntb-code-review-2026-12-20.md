# NTB code review, 2026-12-20

Reviewer: `code-reviewer` (tier 2, screen logic), read HEAD ba6cb8f. Scope: card bullets + Dismiss + warning, bell + window, push.js event, strings pack, Help text, specs. Local runs: full mobile suite 1580/1580 (`.claude/verify.sh`, before the review fixes); `ntb-*`, `ahs-foryou` 57/57 after them; design-guard OK.

## Findings

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | MEDIUM | Focus lost after Dismiss Anyway on the hub (the Dismiss button is redrawn away) | Fixed (5cbbe94): focus moves to the bell (else the For You box); asserted in `ntb-card.spec.js` row 4 |
| 2 | MEDIUM | Bell doesn't check the server has a push key, which the card requires | Accepted: the flag is only set from the card, which needs the key; a community that later drops its key is a rare operator action, and Turn On then says its own error |
| 3 | LOW | Language-button click listener added each time the bell is redrawn | Fixed (5cbbe94): bound once |
| 4 | LOW | bfcache `pageshow` on the hub still reads push status after dismissal | Accepted: no UI effect; the dismissal itself makes no request (asserted) |

Override-and-wrap pattern (`ahsCard`, `fyCardHtml`, `jcTabBar`): reviewed correct and safe; cleanup edits are in `docs/plans/NTB-shared-changes.md` S1/S2.

## Plan conformance

| Plan row | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| Done when 1–13 | FOLLOWED | reviewer table; specs `ntb-card`, `ntb-bell`, `ntb-header` |
| Prior Art: reuse push state, INB placement, `dialog.sheet`, ahs/wp strings, `jcTabBar` hook | FOLLOWED | nav.js / landing.js NTB blocks |
| Prior Art: promote the info icon to one shared copy | NOT FOLLOWED, DEPART | Help pages don't load `nav.js`; open as S4 in `NTB-shared-changes.md` for Zeeshan |
| Screens to match (6 rows) | FOLLOWED | `docs/qa/ntb/*.png`, looked at |

## Evaluator

Three rounds (cap). Round 1 (5cbbe94): NOT READY (rows 3, 8, 11, 12 + intent). Round 2 (a8a33f3): NOT READY (rows 7, 8, 11 + intent; 3 HUMAN). Round 3 (0929aa0, contract e88d7439, CI green on that head): PASS 11 · FAIL 2 · HUMAN 2 → NOT READY.

| Row | Round 3 verdict | Why / next |
|---|---|---|
| 3 | HUMAN | re-agreed (self) wording: reason line in the info note instead of a body bullet; Zeeshan to accept |
| 8 | HUMAN | re-agreed (self) proof: `#jcHelpClose` no longer exists (HLF #143); ? stays 30 px, new window's Close stays a pill; Zeeshan to accept |
| 10 | FAIL | modules-off test checks bar height + overflow at 320 px but not every control inside the viewport / name cut only when long (row 9's full check) |
| intent check | FAIL | no recorded intent PASS for the contract as first committed (5dd5dd07; recorded FIX, then ASK on round 2). Not fixable by the builder: Zeeshan's call |

EVALUATOR: NOT READY head=0929aa0f6a3e279db36cc00950787b3b7f023a33 contract=e88d7439
