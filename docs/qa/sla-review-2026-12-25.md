# SLA: what was run, 2026-12-25
Lane `feat/sla-log-answers`; contract `docs/plans/SLA-contract.md`. The builder's record, then the reviews.

## Change
`supabase/commons/migrations/20261225120000_sla_no_answers_in_log.sql`:
- `jc_event_signup(uuid, jsonb)` logs `"in"` instead of the answer set. The body in
  `20261107090000_r2b_1_organizer_acts.sql` is the newest and equals the live one; the diff is the log line plus one comment.
- Old `signup` rows in `jc_state_log` get the same `"in"`. The column has no check constraint and may be empty; `"in"` is
  the pair of the `"withdrawn"` already logged and what the retention tests use for a `signup` row.
- The optional note was never in this log (`jc_payload_check` leaves it out); only the answers were.

## Rehearsal (JubailCommons, each run one transaction that always rolls back)
| Run | Result |
|---|---|
| Part 2, no migration (live body) | `FAIL SL01 answers or note in the log after signing up`: the new test catches the old behaviour |
| Part 1, with the migration | `ALL_TESTS_PASSED (1869 checks)` |
| Part 2, with the migration | `ALL_TESTS_PASSED (1995 checks)` |
| Total | **3864**: 3850 on `main` + 14 from `s77` |
| Parts 1 + 2 with the migration and TAP's `s76` added (in a scratch copy) | `ALL_TESTS_PASSED` 1951 + 1931 = **3882** (TAP's 3868 + 14) |

The old-body run stops at its first failure, SL01, so the later checks were not each seen to fail on the old body.

The migration file itself over the live rows, then the header's rollback (counts and md5s only, no value read):
| | Before | After the migration |
|---|---|---|
| `signup` rows still holding answers | 6 | 0 |
| Log rows, md5 of everything except `signup` values | 25, `1003fd19…` | 25, `1003fd19…` |
| Sign-ups (`jc_event_entries`), md5 of whole rows | 6, `c35d820f…` | 6, `c35d820f…` |
| md5 of `jc_event_signup` | `cb80ac503d05ac767dd5452125373f2a` | `f8b622696ecacfc6f518a0bbf76f7427` |

After the rollback: `cb80ac503d05ac767dd5452125373f2a` again, same grants. The blanked answers can't be restored.

After all runs, read from live: `jc_event_signup` md5 `cb80ac503d05ac767dd5452125373f2a` and grants unchanged, 6 rows still to
blank, 25 log rows with the same md5, history rows for `20261225120000`: 0, test communities: 0, `@s77.test` / `@s76.test`
users: 0, test schema: absent.

## Every live reader of `jc_state_log` (all 326 functions in `public` and `jc_private`; no view, trigger or policy reads it)
| Reader | Uses | Effect |
|---|---|---|
| `jc_admin_report_core` (App Health) | rows per `field`, last 24 hours | none (SL10) |
| `jc_private.records_retention` | `at`, 12 months | none (SL12) |
| `jc_courts_retention` | `field` + `at`, bookings only | none |
| Account deletion | the foreign key empties `actor` | none (SL13) |

`jc_health` does not read this table (SL11 checks it still answers). The nightly backup copies the table as it is.

## Every other log
Read: every function that writes to `jc_state_log`, `jc_admin_log`, `jc_maintenance_log` or `jc_cat_status_log`.
**No other place logs sign-up answers or notes.** Hiding a sign-up logs only whether an organizer note was set. Other `jc_state_log`
rows hold ids, states and numbers.

Typed text that is logged, a different matter, not changed. In `jc_admin_log`, typed by organizers, kept 24 months:
| Action | Text |
|---|---|
| `booking_cancel` | the reason for cancelling a booking (3 to 200 characters) |
| `pet_archive` | the reason for removing a pet (3 to 200 characters) |
| `broadcast_set` | the announcement, which the community saw |
| `event_save` | the event's previous venue name and spot names |
| `entry_spot_set`, `entry_withdraw` | the spot label |
| `home_edit` | the corrected house number |

In `jc_cat_status_log`: `source`, the coordinator's short note on where a cat's status came from (1 to 120 characters). It is the
cat's own history and no clean-up covers it. `jc_pet_care_log.note` is the care feature's own data, not a copy, so it isn't a log in this sense.
`jc_maintenance_log.error` holds database error text, not answers.

## Help and Privacy Policy
No change. Help never mentions this log. The Policy says answers "are cleared 30 days after the event closes, or sooner if
the last member of your household leaves" (true once this is live) and describes the log as "a record of status changes (a
sign-up, …) and which account made them" (still right). It also says a deleted record can stay in a backup for up to 14
days: that covers the old values in backups made before the apply.

## Local checks
`.claude/verify.sh`: green (repo-rules, design-guard, port test). No browser spec was run: no app file changed.

## Answers aren't lost early (contract rows 13, 14)
- `s64_ret_retention` RT01, RT03, RT04 run in part 2 of the suite: an event closed 31 days ago has its answers cleared, one closed 29 days
  ago and a live one keep every answer. This branch changes no clean-up function.
- Download: `downloadCsv` (`commons/admin/events.js`) builds the file from the list SL09 checks. `git diff origin/main -- commons/` is empty.
  Its browser test is `admin-signups.spec.js` "CSV: every row incl. withdrawn …". GitHub doesn't start browser tests for a database-only pull
  request, so they were started by hand on `dd6d059`: run 51772319951. Green: Chromium 926 + 926, WebKit 604 + 604 + 604; the
  CSV test passed in both.

## Intent check
First version (`aabf656c`): FIX. It asked for proof that real sign-ups are untouched, that answers stay 30 days and that the download still
has them. Row 4 was extended, rows 13 and 14 added, and the branch's two local commits rebuilt, so the contract on the branch is that version
(`e4d9c582`): **PASS**. Its status line still says no check has run; the file is left as judged.

## Reviews (at 7fad668)
Database: safe to apply, 0 critical, 0 high. Security: 0 critical, 0 high, 0 medium. Code: 0 critical, 1 high, 2 medium.

| From | Severity | Finding | Disposition |
|---|---|---|---|
| Code | High | `s77` updated and hashed the whole `jc_state_log`, real communities included | **Fixed**: SL05 to SL07 are kept to `testville77` |
| Code | Medium | The list of typed text in logs missed `jc_cat_status_log.source` | **Fixed**, above |
| Code, database, security | Medium / low | SL05 to SL07 test a copy of the update, not the migration's own | **Accepted**: a whole-table check would read real communities. The migration itself was run over the live rows and rolled back (above) and is counted after the apply (row 12) |
| Database | Low | A sign-up in flight at the apply can still log its answers | Recount a few minutes after the apply is a required step (row 12) |
| Database | Low | Live already has TAP, so this branch's totals leave out `s76` | Noted: 3882 with it |
| Database | Low | The base md5 is checked by hand | Re-read just before the apply |
| Security | Low | The header didn't say a rollback brings the leak back | **Fixed** |
| Security | Low, older than this change | The totals kept after an event include counts of pick-one and yes/no answers; with very few homes a count can point to one | Zeeshan's call, not part of SLA |

**Second code review, at dd6d059: 0 critical, 0 high, 1 medium.** The high and the list are confirmed fixed. Medium: the download test named
in row 14 would not start by itself on this pull request. **Fixed**: started by hand, see above. All contract rows FOLLOWED, apart from 4, 12 and
14, whose live and browser proofs came after it.

## Rehearsal of the final version
Parts 1 + 2 with the migration at `dd6d059`: `ALL_TESTS_PASSED` 1869 + 1995 = 3864.

## Applied live, 2026-12-25 14:41 (Abu Dhabi)
One transaction with its history row, with stops that would have cancelled it if the base function, any sign-up or any other log data had differed.

| | Just before | Just after | 14:45 |
|---|---|---|---|
| md5 of `jc_event_signup` | `cb80ac50…` | `f8b62269…` (as rehearsed) | same |
| `signup` rows with a value other than `"in"` | 6 | 0 | 0 |
| Log rows | 25 | 25 | 25 |
| Real sign-ups (`jc_event_entries`), count and md5 of whole rows | 6, `d052191d…` | 6, `d052191d…` | 6, `d052191d…` |

(The md5 differs from the rehearsal table's because the rows are joined differently before hashing; compare it within this table only.)
- Signed-in members can still run the function, signed-out visitors can't. History row `20261225120000` is there.
- Suite on the live schema, no migration argument, with TAP's `s76`: `ALL_TESTS_PASSED` 1951 + 1931 = **3882**. No test community left.
- Security advisors: identical to the scan after TAP, apart from the time of the scan.

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| 1, 2 | No answers in the log; each sign-up still logged | FOLLOWED | `s77` SL01 to SL04 |
| 3, 4 | Old copies blanked; real sign-ups untouched | FOLLOWED | The table above; SL05 to SL09 |
| 5, 6, 7 | Readers work; function otherwise the same; every log read | FOLLOWED | SL10 to SL14; the lists above |
| 8, 9, 10 | Test fails on the old body; rehearsed; rollback works | FOLLOWED | Rehearsal tables |
| 11 | No Help or Policy change | FOLLOWED | Texts quoted above |
| 12 | Live | FOLLOWED | The table above |
| 13, 14 | 30 days kept; download complete | FOLLOWED | `s64` RT01, RT03, RT04; SL09; run 51772319951 |

## Evaluator
**Round 1 (final), 2026-12-25, HEAD b3dc43d, contract 843f8116: PASS 1 · FAIL 0 · DEFERRED 0 · HUMAN 13 · CI-LATER 0 → NOT READY**

It may not reach the live database, where the SQL suite runs, so every row that rests on it is HUMAN: Zeeshan accepts the recorded results or
has them repeated. What it could check in the repo supports each row:

| # | Verdict | Seen in the repo or on GitHub |
|---|---|---|
| 1, 2 | HUMAN | The new body logs the constant `"in"`; SL01 to SL04 test for question names, answers and the note |
| 3, 4 | HUMAN | The one data statement touches only `signup` values; nothing else writes to `jc_event_entries` differently |
| 5, 7 | HUMAN | Same readers as listed here; of 330 function bodies, none logs sign-up answers or notes |
| 6, 10 | HUMAN | Both bodies hashed from the repo: `cb80ac50…` and `f8b62269…`; the rollback command prints the base one |
| 8, 9, 12 | HUMAN | Need live runs; recorded above |
| 11 | PASS | Help never mentions this log; Privacy Policy lines read |
| 13 | HUMAN | No clean-up function in the change; `s64` asserts kept at 29 days, cleared at 31 |
| 14 | HUMAN | No `commons/` change; the CSV test passed in Chromium and WebKit, run 51772319951. Only SL09 needs live |

Contract: only Pass/Fail cells changed since it was added; intent check PASS on record. No flakes, no disputes.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=b3dc43def42eeb1a9c023c24ecc8954463bff35e contract=843f8116
CODE-REVIEW: critical=0 high=0 head=dd6d059d2820ff8592634803324729dbee0eb52b
