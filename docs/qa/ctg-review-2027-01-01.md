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
