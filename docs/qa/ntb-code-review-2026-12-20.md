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
