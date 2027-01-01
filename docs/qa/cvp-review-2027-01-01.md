# CVP: a flagged problem reaches the coordinators, a vet visit updates the cat; Email Digest's own row. Review, 2027-01-01

Contract: `docs/plans/CVP-contract.md`. Tier 3 (database, notifications). Reviewers: database, security, code. First read on the
working tree; the database and code reviewers read the committed fixes again.

## Findings

| # | From | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | Code | High | A coordinator made a volunteer still had the new kind stored; the server refuses a whole save that holds it, so no notification choice could be saved | **Fixed:** one rule, `jcPushMay`, for what is shown and what is saved; test in `push-groups.spec.js` |
| 2 | Database, security | Medium (security: Low) | Two visits on one cat hidden at the same moment: the cat could stay "Sterilised" with no visible visit; a related deadlock | **Fixed:** `cat_vet_undo` locks all of the visit's cats first. By reading, not reproduced: one rehearsal is one transaction |
| 3 | Database | Medium | Undoing ignored visits on records merged into the cat | **Fixed:** `cat_vet_family`; `s104` C43 |
| 4 | Database | Low | The other visit's own "before" was overwritten | **Fixed:** `s104` C41, C42 |
| 5 | Database | Low | `FOR UPDATE` held up feeding visits naming the same cats | **Fixed:** `FOR NO KEY UPDATE` |
| 6 | Database | Low | C06 could never fail | **Fixed** |
| 7 | Database | Low | Showing a visit again after a merge changes the merged record; showing one again overrides a later "no" | **Accepted:** contract row 9, showing it again applies it again |
| 8 | Database, re-check | Low | Two mistaken visits with a merge between them, the cat's own hidden first: the cat stays "Sterilised" when the other is hidden too | **Accepted:** three rare steps together; a coordinator corrects the cat on its page |
| 9 | Database, re-check | Low | Later visit hidden before the earlier one, with a "no" typed between them: ends "Not Confirmed", not "no" | **Accepted:** neither says sterilised |
| 10 | Code | Low | Empty line left a 12 px gap in the vet form | **Fixed** |
| 11 | Code | Low | The line promised a source without a clinic, or for a cat already marked; Arabic terms not the app's own | **Fixed,** EN and AR |
| 12 | Code | Low | Unticking wasn't tested | **Fixed** |
| 13 | Code, re-read | High | `theme-screens.js` still looked for Email Digest's row on Notifications: three checks failed | **Fixed:** the App list |
| 14 | Code, re-read | Medium | Contract row 12 said Pass before GitHub's run | **Fixed:** blank until the run is green |
| 15 | Code, re-read | Low | Email Digest's row came after the list was drawn and moved the rows under it | **Fixed:** read when My Home opens; test "CVP row 15". Opening the App tab directly by its address can still show it a moment late |
| 16 | Code, re-read | Low | "Screens to match" didn't name the App list | **Fixed** |
| 17 | GitHub's `e2e` | Test | `push.spec.js` listed the kinds without the new one: five checks failed | **Fixed:** the list, its count and the number of switches |
| 18 | Code, last read | Low | The "row 15" test clicked when the request had ended, not when the page had taken the answer | **Fixed** |

Security: no Critical, High or Medium. Nobody outside the cat team can start the notification, it names nothing, no new function
can be called from the app, residents see neither source nor chip.

## Tests

| What | Result |
|---|---|
| Rehearsal on the copy | PASS, 10,289 checks (42 new), 104 test files; data probe passed |
| Undo on the same copy | Functions, grants, triggers, columns, constraints, kinds and choices as in a snapshot from before |
| `s99` H12a | The list of functions that may name the chip has two more; both change it and show it to nobody |
| `tests/push` | 31 of 31 |
| Browser, one local run of the affected tests (`mobile`) | 109 (digest settings, push groups, App list) + 9 (vet visits), all passed |
| Browser, the full suites on GitHub | `e2e` and `e2e-webkit` green on `dffa4a05` |
| Live before the apply | `compare_live.sh --without`: 2547 the same, 0 unexplained |
| Live after the apply | 2557 the same, 0 unexplained; history row 1; 30 kinds; the new kind on for 1 of 1 entitled people; no old values stored. Sender version 12 read back, equal to the branch. Security advisors name none of the new functions |
| Pictures, today and new, 375 px, EN and AR | `docs/qa/cvp/`: looked at; one line, one switch and one row more, nothing else moved |
