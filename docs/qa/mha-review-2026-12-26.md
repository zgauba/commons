# MHA review, 2026-12-26

My Home → App becomes a list of rows, each opening its own screen. Contract: `docs/plans/MHA-contract.md`. Protected-file changes, not applied: `docs/plans/MHA-shared-changes.md`.

## Pictures looked at
`docs/qa/mha/`: the list beside Organizer Tools → Community (375 px EN, 320 px AR) and the three screens (EN). Same card, rows and chevron, mirrored in Arabic.

Seen, not from this change: on Bottom Bar & Start Page at 375 px, "Marketplace" and "The Community" run into their "Hidden" button. The row styles are unchanged here. Follow-up.

## Code review (code-reviewer, at 1ab922e)
0 critical, 0 high, 0 medium, 4 low. No test found weakened.

| Severity | Finding | Disposition |
|---|---|---|
| Low | Send feedback, then Back before the reply: the update hold stays on with nothing unsaved | Fixed: the form says when a send settles, My Home checks the hold again. Test failed on 1ab922e |
| Low | The footer's Ideas & Feedback or the bell's link, tapped from Household or Account, reloads the page and loses unsaved choices (same before MHA) | Fixed: opens in place, typed name kept. Tests failed on 1ab922e |
| Low | Removing the #fragment by hand leaves the screen open under the list's address | Fixed: goes back to the list. Test failed on 1ab922e |
| Low | Someone who owes the updated terms returns to My Home, not to the named screen | Accepted: how the terms screen already works, nothing is lost |
| Test | `app-tab` row 9 could pass while notifications were still loading | Fixed: waits for the loaded state |

## Evaluator, round 1 (interim, at 1ab922e)
9 of 9 rows PASS; 18 spec files, 515 passed (Chromium). Final round after GitHub's checks.

## Tests after the fixes
`app-tab`, `home`, `feedback`, `fbr`, `shell`, `rcn`: 170 passed (Chromium). `.claude/verify.sh` green.
