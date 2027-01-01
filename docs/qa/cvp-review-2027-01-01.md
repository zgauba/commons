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

## Evaluator — CVP, round 1 (final), 2027-01-01, HEAD ec3f637c, contract 089d9aa9
Repo: /Users/zeegauba/code/commons/.claude/worktrees/cvp

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Flagged problem queues one notification, to the right people only | PASS | My rehearsal: `REHEARSAL PASS`, 10289 checks, 104 test files each run once. I read `s104`: C02 compares the exact recipient set (admin + 2 coordinators) after a save through `jc_cat_visit_add`. C03 is 5 minutes, C04 the person who logged it, C05 no or blank problem, C06 another community |
| 2 | One an hour, merging, quiet hours | PASS | Same run. C07: two become one (n=2). C08: +50 min for the person already sent one, +5 min for the other. C09: the later one is not lost. C10: queued at 23:xx, waits for 07:00 |
| 3 | Dropped if hidden, role lost or Cats off; a failure never blocks the visit | PASS | Same run. C13 gives `over`, `not_admin` (role removed, and made volunteer) and `module_off`. C15/C16 force `push_enqueue` to fail: the visit is saved and a `push_failed` notice is left |
| 4 | Exact phone text and address, names nothing | PASS | `node --test push.test.mjs` → tests 31, pass 31, fail 0. The `cat_problem` line equals the contract text EN and AR, address `/cats/?tab=log&kind=problem`. deepEqual on the whole payload, with a name, home, place and note planted in the input |
| 5 | A tap opens Activity with Problems chosen, also after sign-in | PASS | Local `push.spec.js` + `home.spec.js`, part of 383 passed. Both "the tap opens its screen…: a problem flagged on a visit (CVP)" tests, signed in and "after signing in first", also appear green in the CI logs (mobile and webkit). They assert `#caLk_problem` is pressed and the server was asked for `["problem"]`. `jcSafeNext` accepts the new address |
| 6 | Switch shown by role; existing choices kept | PASS | `push-groups.spec.js` role tests EN and AR green (volunteer 3 kinds, coordinator and admin 4). Exact name and line are asserted in `push.spec.js`. C17–C19 passed. The `cvp_prefs_before/after` probe run around the migration: 1 check passed. It covers all-off stays off, no device unchanged, volunteer and resident unchanged |
| 7 | Vet visit changes each cat as the table says | PASS | Same rehearsal, C20–C27: one and several cats, no clinic = no source, every other tick changes nothing, existing Yes/Chipped keeps source and number |
| 8 | Line before saving; new values without a reload; message | PASS | Local `cats.spec.js`; "CVP: a vet visit says what it changes…" green in EN and AR, mobile and webkit. Exact text ticked and unticked, the cat page shows the new values with no reload, the message names ear tip, TNVR stage and status |
| 9 | Hiding puts it back, showing applies it again | PASS | Same rehearsal, C30–C43: hide/show/hide, changed since (each field alone), another visible visit takes over, a merged record. See note 1 |
| 10 | Vet form and Notifications look like themselves | PASS | My own pictures of origin/main and HEAD, same stubs, 375 px, EN and AR: `/private/tmp/claude-501/s/557545672419/scratchpad/side-vet-en.png`, `side-vet-ar.png`, `side-notif-en.png`, `side-notif-ar.png` (same folder). Vet form: one help line more when ticked; byte-identical when nothing is ticked. Notifications: one Cats row more, and the Email Digest card gone (row 15). The bottom bar covers the new row's title in mine; the builder's `/Users/zeegauba/code/commons/.claude/worktrees/cvp/docs/qa/cvp/notif-en.png` and `notif-ar.png` show it whole |
| 11 | How-to pages corrected, edited pages left alone | HUMAN | The only proof is a query on the live database, which I may not run, and the texts are deliberately not in the repo. Zeeshan must check, in Jubail and e2e, EN and AR: no how-to page still says a flagged problem notifies nobody or that the vet log leaves the record unchanged; only those sentences changed; no coordinator-edited page was overwritten. The builder's recorded counts are not evidence |
| 12 | Earlier notifications, vet log, visits, old pages still work | PASS | SQL suite 10289 passed, including the older "an old page dropped the new kinds" checks (`s80` N60, `s82` M74). CI on `dffa4a05`: `e2e` success, 773+773+773+772 = 3091 passed; `e2e-webkit` success, 500×4+499×2 = 2998 passed (run 53156072096); `push-tests` success, 31 of 31 (run 53156072134). No failed or flaky line in any shard; `retries: 0` |
| 13 | Rehearsal passes; rollback restores | PASS | `rehearse.sh` → `REHEARSAL PASS`, 10289 = 10247 + 42. Rollback, my own probe on the copy: snapshot with `catalog.sql`, migrate, queue a row, run the down file, compare. Structure, functions, grants, triggers, kinds and choices equal the snapshot; no queued row left. The probe also confirmed it can see the migration's changes. See note 2 |
| 14 | Post-merge: live matches, sender, files served | DEFERRED | commons.ae serves this branch's files only after merge |
| 15 | Email Digest has its own row in App | PASS | `digest-settings.spec.js` green locally and in CI: row directly after Notifications, not inside it, Back returns to the App list, no digest = no row and `#digest` opens the App list, sign-up text EN and AR. My pictures `side-app-en.png` and `side-app-ar.png` (same folder) show exactly one row more |

PASS 13 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY

Proofs run (each once):
- `tests/sql/rehearse.sh --before …cvp_prefs_before.sql --after …cvp_prefs_after.sql <migration>`
- `node --test push.test.mjs`
- `npx playwright test --project=mobile cats digest-settings home push-groups push` → 383 passed
- Rollback probe on the copy (note 2)
- Picture runs of origin/main and HEAD from scratch copies, 4 tests each

CI checks read: `e2e`, `e2e-webkit`, `push-tests` (counts in row 12). All were built from `dffa4a05`, an ancestor of HEAD; the diff to HEAD is only `docs/plans/CVP-contract.md` and `docs/qa/cvp-review-2027-01-01.md`. The branch changes nothing under `.github/`.
Intent check: PASS on record for the contract as added (974e3d1b, zgauba/commons).
Tests changed by the branch: read. Older expectations moved only for the new kind, the two new chip functions (`s99`) and the digest row's new place. None weakened.
Possible flakes: none
Re-agreed rows: #15 tighter (self; new row, the line says Zeeshan asked for it, which I can't verify) · #9 equivalent (self; the Check cell is unchanged, the proof also covers merged records)
Disputes: none

Notes, none changes a verdict:
1. Row 9: the saved review accepts two rare leftovers, its findings 8 and 9: two mistaken visits with a merge between them, and a "no" typed between two visits that are then hidden in reverse order. I read them as outside the Check's wording. Zeeshan may see it differently.
2. My first rollback probe stopped on my own comparison: it counted the rehearsal's test-only schema `jc_test_cgt` as a difference. I excluded that schema and ran it again. The suite itself passed every time.
3. HEAD `ec3f637c` is not pushed: PR #308 is still at `dffa4a05`. Pushing it starts new checks.

To clear row 11: Zeeshan confirms the live how-to pages, or accepts the row.

Row 11, for Zeeshan: read again from the live database on 2027-01-01 after this round. All 12 pages (6 in `jubail`, 6 in `e2e`) equal the corrected text, EN and AR. Waiting for the answer.

## Plan conformance
| Plan row | Plan said | Result | Evidence |
|---|---|---|---|
| Queue, gap, quiet hours, failure notice | EXTEND | FOLLOWED | migration `20270107100000`, `push_cats_trg` |
| Opening a list from a link | EXTEND | FOLLOWED | `commons/assets/api.js`, `commons/cats/cats.js`, `push.ts` |
| Switch, name, line | EXTEND | FOLLOWED | `commons/assets/push.js`, `strings/wp.js` |
| A log entry changing the cat | Same idea | FOLLOWED | `cat_vet_apply`, `cat_vet_undo` |
| Screens to match | MATCH | FOLLOWED | pictures above |

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=ec3f637c6a427bde1670ad1a3cb7a8f3b4a95f4d contract=089d9aa9
CODE-REVIEW: critical=0 high=0 head=dffa4a05db6e49c14b69aa84a05eb8ff53ac7d6b
