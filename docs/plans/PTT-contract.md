# PTT — contract
Status: agreed 2026-12-23 (Claude; tier: test-only)
Plan: s64 retention checks RT06, RT41, RT54 read "the latest `jc_maintenance_log` row for the job". The suite runs in one transaction, so its rows carry `at = now()` = the transaction's start, while a purge cron run (`jc-records-purge` 03:20 UTC, `jc-pets-purge` 03:50 UTC) that starts later and commits meanwhile has a later `at` and wins "latest". The checks should read only rows written by the test's own transaction. No migration or live object changes.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | RT06, RT41 and RT54 read only log rows written by the suite's own transaction, not "latest by `at`" | Diff of `tests/sql/s64_ret_retention.test.sql` read line by line: only those three lookups change (plus a comment) | `git diff` shows RT06, RT41, RT54 lookups gain `and at = now()` and drop `order by at desc`; nothing else | Pass |
| 2 | The old lookup would have matched a cron-written row and the new one does not | Rolled-back transaction on JubailCommons: insert a `records_purge` row from a second connection-equivalent (a row with a later `at`), show old query returns it and the new one does not | Rolled-back DO block on JubailCommons: own row (error null) + a `records_purge` row at `now() + 1 s` with error 'cron row'; old lookup returned `cron row`, new lookup returned `<null>` (own row) | Pass |
| 3 | The whole SQL suite still passes | `tests/sql/build_dryrun.sh` (both parts), each ends `ALL_TESTS_PASSED`, transaction rolled back | `build_dryrun.sh --part 1`: `ALL_TESTS_PASSED (1785 checks)`; `--part 2` (holds s64): `ALL_TESTS_PASSED (2040 checks)`; both via `supabase db query --linked`, ended in the raise, nothing persisted | Pass |
