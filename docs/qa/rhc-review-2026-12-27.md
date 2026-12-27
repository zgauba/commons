# RHC review, 2026-12-27

Tier 3 (it decides what may reach the live database). No screen, no migration. Contract: `docs/plans/RHC-contract.md`.
Saved outputs: `docs/qa/rhc/`. SQL suite on the copy: 4,289 checks passed in every run. Self-test: pass.
No browser test: nothing under `commons/` or `tests/e2e/` changed.

## Round 1, on the first version (code, database and security review)
| Severity | Finding | Found by | What was done |
|---|---|---|---|
| High | The copy ran in the Mac's time zone (Dubai); live runs on UTC | Code, database | Fixed: UTC, compared with live, planted in the self-test |
| High | The pasted apply steps could record a migration that never ran | Code, database, security | Fixed: `tests/sql/build_apply.sh` prints everything or nothing |
| Medium | The 5 s lock limit counts per table, so waits could add up | Database | Fixed: 7 s for the whole apply; tried with two busy tables |
| Medium | A migration that says `commit;` steps out of the transaction | Database, security | Fixed, see round 2 |
| Medium | The comparison missed role memberships, photo folder settings, column order, objects put by hand in Supabase's schemas | All three | Fixed: added, each planted in the self-test |
| Medium | A failing comparison could print a key | Security | Fixed: hidden, planted in the self-test |
| Medium | The copy can't show that Supabase refuses an app call that updates or deletes without a `where` | Database | Written in `docs/rehearsals.md`, "What the copy cannot prove" |
| Low | `run.sh` deleted any folder it was given | Security | Fixed |
| Low | Resident counts in a saved output | Security | Fixed before the first push |
| Low | A migration that hangs while the copy is built could not be stopped | Code | Fixed |
| Low | A known difference that disappears still passed | Database | Fixed |
| Low | No guard in `stand_ins.sql`; project override variables | Security | Fixed |
| Low | The `cron.schedule` stand-in accepts any schedule text | Database | Accepted: live refuses a wrong one and the apply undoes itself |
| Low | Some type details and column sorting rules are not compared | Database | Accepted: Commons has no such objects |
| Low | Several rehearsals can run at once on the mini | Security | Accepted: two at once were run and both passed; each uses its own folder |

## Round 2, on the fixes (code and database review)
| Severity | Finding | What was done |
|---|---|---|
| Medium | `build_apply.sh` refused 17 of the 94 migrations, which set their own safe lock limit | Fixed: 5 s or less is allowed; the self-test runs it on every migration |
| Medium | Unusual spellings still ended the transaction or lifted a limit | Fixed: `copy/still_inside.sql` asks the server after each migration, at the rehearsal and again before the history row |
| Medium | A trigger's fingerprint could hide which function it runs | Fixed, with that case in the self-test |
| Medium | After step 3 the shell stood in the main checkout, so step 4 could pass wrongly | Fixed: step 3 runs in brackets |
| Low | Step 3 did not clear the project override variables | Fixed |
| Low | The self-test for a hanging migration could pass without a hang | Fixed: it first sees the migration hanging |
| Low | A role named like one of Supabase's was skipped; settings for one role in one database | Fixed: exact names; both compared |
| Low | "Keys are hidden" said too much | Fixed: wording, and emails and passwords in web addresses are hidden too |

## Round 3, on the round 2 fixes (code review)
| Severity | Finding | What was done |
|---|---|---|
| Medium | The new 5 s limit on the copy failed good migrations that create or change a role, because the parts share one server and wait for each other | Fixed: the wait is long on the copy, 5 s stays on live; planted in the self-test; a full run with a role change passed (`rehearse-role-change.txt`) |
| Low | A limit that is lifted and put back is not seen | Accepted: the steps say so and forbid it. It takes a deliberate, odd migration |
| Low | The self-test printed "every migration is accepted" even after a refusal (it still failed) | Fixed |

Confirmed by the reviewer on `0d9aa52` (0 critical, 0 high), with two more low findings, both fixed: the steps now say to leave
`lock_timeout` out of a migration that changes a role, and the self-test's "the parts did wait" line needs 20 s, not 10.

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| Prior art: temporary Postgres | Reuse the approach, fuller stand-ins | FOLLOWED | `copy/run.sh`, `copy/stand_ins.sql` |
| Prior art: building the suite | Reuse `build_dryrun.sh`, more parts | FOLLOWED | `--part K/N` |
| Prior art: probes and `--residents` | Reuse on the copy | FOLLOWED | `rehearse.sh`, `rehearse-migration-with-probe.txt` |
| Decided: Mac mini, any Mac with Postgres 17 | Same command | FOLLOWED | `--here` (not run: the laptop has no Postgres 17) |
| Decided: built from migrations | Never a backup | FOLLOWED | `copy/run.sh` |
| Decided: shared docs | Written up, not edited | FOLLOWED | `docs/plans/RHC-shared-changes.md` |
| 1 to 9 | As the contract | FOLLOWED | `docs/qa/rhc/` |

## Backup email (open rows 6 and 7 of `docs/plans/LGL-contract.md`)
- Row 6: a real failure email from `backup@commons.ae` was sent from the Mac mini on 2026-12-26 (`FAIL accounts export`, then
  `alert sent (HTTP 200)` in the backup's log), and Zeeshan received it. Pass.
- Row 7: the installed script's checksum equals the repo's (`c02a6fcc8b93e15d…`), and the scheduled run of 2026-12-27 08:00 ended
  `OK 20261227T040002Z`. Pass.

## Evaluator
### Round 1 (final), HEAD aea5c05, contract c7ff1351
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | One command: copy, migrations, suite, pass or fail | PASS | Its own run: 94 migrations, 81 test files, 4,289 checks |
| 2 | Never touches live | PASS | Its own run with internet blocked passed; no live address in the scripts |
| 3 | No resident data | PASS | 0 accounts, 0 homes, 0 pets before the tests, in both runs |
| 4 | Fails when it should | PASS | Its own self-test run |
| 5 | The copy behaves like live | HUMAN | Needs the live database, which the evaluator must not use. Planted differences all caught |
| 6 | A rehearsal sent to live is refused | HUMAN | Same reason. On a throwaway server: refused at the first statement, nothing changed |
| 7 | Compare after an apply, 5 s lock limit, written steps | HUMAN | Same reason. The steps and the apply file passed on the copy |
| 8 | About a minute, each file in exactly one part | PASS | 46 s; 81 files, no duplicates |
| 9 | Leaves nothing behind | PASS | Its own before and after snapshots of the Mac mini |

PASS 6 · FAIL 0 · DEFERRED 0 · HUMAN 3 · CI-LATER 0 → NOT READY (rows 5 to 7 are Zeeshan's to accept)

For rows 5 and 7: `compare_live.sh` was run again on this exact code, `COMPARISON PASS`, 0 unexplained (`rhc/compare-live.txt`).
For row 6: `rhc/refused-on-live.txt`.

## After the evaluator (Zeeshan said "merge both", 2026-12-27)
- `tests/sql/rehearse_selftest.sh`: the made-up key is put together at run time, because GitHub's secret scan stopped the PR on it.
  Nothing else in it changed. Self-test run again: 68 checks, pass. Not reviewed again by an agent: three lines of test set-up.
- `docs/plans/RHC-shared-changes.md` entries 1 to 4 and 6 applied. Entry 5 (`CLAUDE.md`): he said "Update Rehearsal instructions" the same day; added.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=aea5c05434d175ad21ebd9c966d072563d28246d contract=c7ff1351
CODE-REVIEW: critical=0 high=0 head=aea5c05434d175ad21ebd9c966d072563d28246d
