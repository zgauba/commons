# SLA: what was run, 2026-12-25
Lane `feat/sla-log-answers`; contract `docs/plans/SLA-contract.md`. Written by the builder. No reviewer agent has run yet.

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

Typed text that is logged, a different matter, not changed (all in `jc_admin_log`, typed by organizers, kept 24 months):
| Action | Text |
|---|---|
| `booking_cancel` | the reason for cancelling a booking (3 to 200 characters) |
| `pet_archive` | the reason for removing a pet (3 to 200 characters) |
| `broadcast_set` | the announcement, which the community saw |
| `event_save` | the event's previous venue name and spot names |
| `entry_spot_set`, `entry_withdraw` | the spot label |
| `home_edit` | the corrected house number |

`jc_maintenance_log.error` holds database error text, not answers.

## Help and Privacy Policy
No change. Help never mentions this log. The Policy says answers "are cleared 30 days after the event closes, or sooner if
the last member of your household leaves" (true once this is live) and describes the log as "a record of status changes (a
sign-up, …) and which account made them" (still right). It also says a deleted record can stay in a backup for up to 14
days: that covers the old values in backups made before the apply.

## Local checks
`.claude/verify.sh`: green (repo-rules, design-guard, port test). No browser spec was run: no app file changed.

## Not done
- Database, security and code reviews, and the intent check.
- The live apply and contract row 12.
