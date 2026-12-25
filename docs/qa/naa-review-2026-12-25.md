# NAA review, 2026-12-25

Scope: tell the operator when a community is left with no community admin (Zeeshan, 2026-12-25: "Yes"). Data tier,
through `/db-rehearse`. Migration `supabase/commons/migrations/20261226120000_naa_no_admin_alert.sql`; tests
`tests/sql/s79_naa_no_admin_alert.test.sql`; Help line in `commons/help/content-organizers.js`; pictures
`docs/qa/naa/`. Contract `docs/plans/NAA-contract.md`.
Reviewers: database-reviewer and security-reviewer, both at ff66f43, static (neither ran anything against a database).

## What the migration does

- Table `jc_no_admin_alerts`: one row per community (last seen with an admin, last told, the queued email's id). No person.
- `jc_private.no_admin_alert_send(community, test)`: queues one email to the operator address in Vault, through the
  feedback email's sender. Names the community, never a person.
- `jc_private.no_admin_scan()`: hourly (`jc-no-admin-alert`, minute 10). Reports a community with no admin that has a
  member, once had an admin, or has an organizer-log line; once, then weekly; again at once if an admin returns and leaves.
- `jc_maintenance_log` accepts the job `no_admin_alert`.

## Rehearsal (rolled back)

| Run | Result |
|---|---|
| Part 1 with the migration | `ALL_TESTS_PASSED (2034 checks)` |
| Part 2 with the migration (holds s79, 31 checks) | `ALL_TESTS_PASSED (2074 checks)` |
| Total | 4108 (was 4077) |
| Live after the rehearsals | no table, no functions, no cron job, no history row, 0 test communities, 0 test users, 0 queued requests, 0 `no_admin_alert` log rows, 91 migrations |
| Communities a first run would report | none (`jubail`: 0 accounts, 0 admins, 0 organizer-log rows; `e2e`: 1 admin) |

Not shown: the s79 checks failing against today's database one by one. The functions do not exist there, so that run
stops at the first scan.

## Database review: 0 critical, 0 high, 2 medium, 6 low

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | Only "once had an admin" was exercised; the "has a member" and "has an organizer-log line" conditions could be deleted with the tests still green | Fixed: NAA01b (79g, members, never an admin) and NAA01c (79h, a log line only) |
| 2 | Medium | The accepted-email (2xx) branch was never run | Fixed: NAA06b |
| 3 | Low | A request that never gets an answer stayed "told" for 7 days with no record | Fixed: no answer after 2 hours is logged and sent again (answers are kept 6 hours: `show pg_net.ttl` on live); NAA13c, NAA13d |
| 4 | Low | A permanent failure retries hourly; a timeout counts as failure even if the email went | Accepted: it is the contract's "tried again on the next run"; only the operator receives these |
| 5 | Low | An admin who returns and leaves between two hourly runs is not re-reported until the weekly repeat | Accepted: hourly scan by decision; noted under the contract |
| 6 | Low | One error aborted the whole run with nothing in the maintenance log | Fixed: each send is caught and its error logged. No test: no way found to make the send raise inside the suite |
| 7 | Low | Untested: missing key, timeout, HTML escaping, plural | Fixed: NAA12b, NAA13b, NAA11b |
| 8 | Low | Rollback recipe lacked the old CHECK's source and the history row | Fixed in the header |

## Security review: 0 critical, 0 high, 0 medium, 3 low

| # | Sev | Finding | Disposition |
|---|---|---|---|
| L1 | Low | A code holder who unlocks before the next hourly run means that loss is never emailed | Accepted: noted under the contract as a known window |
| L2 | Low | A code-holding admin can step down and unlock again to cause repeat emails (about 12 a day at most) | Accepted: only the operator receives them; only migrations create communities |
| L3 | Low | Lost or broken sends were quiet | Fixed with database findings 3 and 6. Not in App Health, by the contract's decision |
| note | | NAA14 checked only `select` on the table | Fixed: insert, update, delete, truncate added |

Checked with nothing found: grants and schema exposure, injection through the community name or id (no RPC writes
them), personal data in the email, log or table, secrets in the repo, who can trigger the test send.
