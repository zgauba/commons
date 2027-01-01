# CTG: solved problems, TNVR history, team note, the vet date's name. Review, 2027-01-01

Contract: `docs/plans/CTG-contract.md`. Tier 3 (database, who may read what). Reviewers: database, security, code.

## Findings

| # | From | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | Database | Low | The first TNVR lines of merged records had no order between them | **Fixed:** by their own day; `s105` T17 |
| 2 | Database | Low | Only `jc_cat_save` writes the history; a later import by direct SQL would add none | **Accepted:** the import into `jubail` is done; noted in the roadmap |
| 3 | Database | Low | No index on `solved_by` and `logged_by` | **Accepted:** small tables, same as every other such column |
| 4 | Database, security | Low | A merged record's note can only be changed after Undo Merge | **Accepted:** as every field of a merged record; noted in the roadmap |
| 5 | Security | Low | No line for the Privacy Policy | **Fixed:** H22 in `LAUNCH-legal-help.md` |
| 6 | Code | High | Every loaded problem marked as solved with older ones left: the page said "No problems to solve." | **Fixed:** it reads the next ones; its own test |
| 7 | Code | Low | Two test names claimed more than they test | **Fixed:** renamed; residents are row 7's SQL check |
| 8 | Code | Low | A merged record's code looked like the note under it | **Fixed** |

Also fixed: Arabic dates in the history lists read in the wrong order (an older fault, in the list this change shares).

## Tests

| What | Result |
|---|---|
| Rehearsal on the copy | PASS, 10,324 checks (35 new), 105 test files; data probe passed |
| Undo on the same copy | Functions, grants, triggers, columns and constraints as in a snapshot from before |
| Browser, one local run of `cats.spec.js` (`mobile`) | 167 passed |
| Live before the apply | `compare_live.sh --without`: 2557 the same, 0 unexplained |
| Live after the apply | 2578 the same, 0 unexplained; history row 1; 35 cats with a stage, 35 lines |
| Security advisors | One per kind of notice, no new kind |
| Pictures, today and new, 375 px, EN and AR | `docs/qa/ctg/`: looked at |
| GitHub, the full suites | `e2e` and `e2e-webkit` green on `b465a37d` |
| How-to pages | 3 changed in `jubail` and `e2e`, EN and AR; 12 of 12 equal the new default; none edited by a coordinator |

## CVP row 14 (Post-merge), recorded here

`zgauba/commons#308`, merged as `cf9bae4c`, 2027-01-01. `compare_live.sh`: PASS, 2578 the same, 0 unexplained (live also has this PR's migration). Sender `jc-push-send` is at version 12. commons.ae serves the 10 changed JS and CSS files equal to the merge. Pass.

## Evaluator — CTG, round 1 (final), 2027-01-01, HEAD a45961a2, contract 2577ab5f
Repo: /Users/zeegauba/code/commons/.claude/worktrees/ctg

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Solve / take back; who is refused; twice changes nothing | PASS | `tests/sql/rehearse.sh` on the copy → REHEARSAL PASS, all 105 test files ran exactly once, `s105` among them. I read T01–T06: 5 refused personas, with and without a problem; coordinator and community admin; first day and name kept |
| 2 | Problems / solved lists, hidden visits, paging | PASS | Same run, `s105` T07–T10: 230 problems, 3 pages each way, 115 distinct entries per list |
| 3 | Solved before its notification goes out isn't sent | PASS | Same run, `s105` T11: queue, solve, claim; the unsolved case is still claimed |
| 4 | Solve button, Solved line, list switch, EN and AR | PASS | `npx playwright test specs/cats.spec.js --project=mobile` → 167 passed, exit 0. "CTG row 4" en and ar, the volunteer test and the "older ones left" test are all in the output. The test checks that no re-read happens and both empty sentences |
| 5 | One TNVR line per change; today's stage is the first line | PASS | `s105` T12–T16 passed. Data probe (`ctg_tnvr_before.sql` / `_after.sql`) run around the migration on the copy → "probe: 2 checks passed". The live counts in the contract were not checked |
| 6 | TNVR history newest first, merged records too, no empty heading | PASS | `s105` T17–T18; "CTG rows 6 and 8" en and ar passed |
| 7 | Team note limits, who writes it, never reaches residents | PASS | `s105` T19–T24 passed. The marker search covers resident, Events organizer and signed out, with at least 60 answers required. It skips functions that return sets of rows; T24 covers those by checking that only 4 named functions mention the note, the TNVR table or the solver |
| 8 | Team note on the cat's page and form | PASS | "CTG rows 6 and 8" and "CTG row 8", en and ar, passed; exact help sentence asserted |
| 9 | Vet date label follows Vaccination | PASS | "CTG row 9", en and ar, passed; the typed date is kept; all three logged wordings asserted |
| 10 | Screens look like themselves plus the additions | PASS | I took my own pictures of `origin/main` and HEAD at 375 px, EN and AR, and looked at all five: `/private/tmp/claude-501/s/557545672419/scratchpad/pics/out/m-cat.png`, `/private/tmp/claude-501/s/557545672419/scratchpad/pics/out/m-form.png`, `/private/tmp/claude-501/s/557545672419/scratchpad/pics/out/m-log.png`, `/private/tmp/claude-501/s/557545672419/scratchpad/pics/out/m-problems.png`, `/private/tmp/claude-501/s/557545672419/scratchpad/pics/out/m-vet.png`. Differences seen: the agreed additions, the form's intro sentence now naming the team note, and Arabic history dates now reading in the right order. I opened 2 of the 10 pictures in `docs/qa/ctg/` (`cat-en`, `problems-ar`); they show the same |
| 11 | An old open page doesn't wipe the note | PASS | `s105` T25 (a full save without the new field keeps the note and adds no line); whole SQL suite passed |
| 12 | Earlier Cats functions, notifications, vet log | PASS | SQL suite: 10,324 checks passed. CI run 53157247273, built from `b465a37d`: `e2e` success, 4 shards, 776+775+775+775 = 3,101 passed; `e2e-webkit` success, 6 shards, 502+502+501+501+501+501 = 3,008 passed; no failed or flaky lines in the log. `b465a37d` is an ancestor of HEAD, and only 4 files under `docs/` changed since |
| 13 | Rehearsal and rollback | PASS | REHEARSAL PASS, 10,324 checks (10,289 + 35). I ran the rollback on a copy: catalog plus schema dump, 31,223 lines; 186 differing lines after the migration, 0 after the rollback |
| 14 | How-to pages, default, Jubail's and e2e's, EN and AR | HUMAN | The texts exist only in the live database, and the proof is a query on live, which I must not run. Zeeshan must check that `jc_cat_howto_defaults` and both communities' `jc_cat_protocols` say how to mark a problem as solved, that nothing in them is untrue now, and that no page edited by a coordinator was overwritten |
| 15 | Post-merge: live matches the repo, commons.ae serves the files | DEFERRED | Can't run before the merge |

PASS 13 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY

Proofs run (each once):
- `tests/sql/rehearse.sh --before tests/sql/probes/ctg_tnvr_before.sql --after tests/sql/probes/ctg_tnvr_after.sql <CTG migration>` (on the Mac mini's throwaway copy)
- The rollback comparison, with a scratch copy of the rehearsal scripts
- `npx --no-install playwright test specs/cats.spec.js --project=mobile`
- My own picture script, once on `origin/main` and once on HEAD, from scratch exports of both outside the repo

CI checks read: `e2e` and `e2e-webkit`, run 53157247273, counts in row 12.

Possible flakes: none
Re-agreed rows: none. Check cells are unchanged since `def22886`; only "Ran" notes and Pass marks were added. No row removed, no proof weakened.
Disputes: none

Other checks:
- Intent check: PASS on record for hash `89f52652`, this repo, which is the contract as added.
- Tests: no assertion was weakened. Two existing tests gained the new `team_note` field, and one error sentence changed with its copy.
- `.github/` is unchanged on the branch.
- HEAD `a45961a2` is not pushed: PR #309's head is still `b465a37d`. The working tree was clean when I finished.

To clear row 14: Zeeshan accepts it after the live how-to pages have been checked.

Row 14, for Zeeshan: the live pages were read on 2027-01-01 after the update. All 12 (6 in `jubail`, 6 in `e2e`) equal the reviewed text, EN and AR, and none had been edited by a coordinator. Waiting for the answer.

## Plan conformance
| Plan row | Plan said | Result | Evidence |
|---|---|---|---|
| Solved mark and its undo | Same pattern, own function | FOLLOWED | `log.js`, `jc_cat_problem_solve` |
| TNVR lines | EXTEND | FOLLOWED | `histHtml` in `cats.js` serves both lists; `jc_cat_tnvr_log` |
| Team note | Same form piece | FOLLOWED | `txtHtml("caCTeam", …)` |
| Switching the list | DEPART: a button, not a chip | FOLLOWED | `#caSolvedTog` in `log.js` |
| Screens to match | MATCH | FOLLOWED | pictures above |

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=a45961a2ae3deec7110761544590085633079882 contract=2577ab5f
CODE-REVIEW: critical=0 high=0 head=b465a37d4484e89213d7589c48d48506e50759f0
