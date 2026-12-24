# PTT review — 2026-12-23 (test-only; no reviewer agent)

Change: `tests/sql/s64_ret_retention.test.sql` RT06, RT41, RT54 now read `jc_maintenance_log` rows with `at = now()` (the suite transaction's start time) instead of "latest by `at`".

Root cause: `at` defaults to `now()`, which is a transaction's start time. The suite's own rows therefore carry its start time; a purge cron run (`jc-records-purge` 03:20 UTC, `jc-pets-purge` 03:50 UTC) that starts after the dry run began and commits meanwhile has a later `at`, is visible under read committed, and wins "latest". RT06 then fails on `affected = n` / error, RT41 and RT54 on the error text.

Findings / disposition:
- Residual: a cron run starting in the exact same microsecond as the dry run would still match; not realistic. Accepted.
- Not fixed (outside the three named checks, needs a function change): RT42/RT44 read `jc_maintenance_status()` / `jc_health()`, which are global "latest per job" by design; a cron run in the window could still affect them. Flagged for Zeeshan.
- No migration or live object changed; dry run both parts `ALL_TESTS_PASSED`, rolled back. Counts: 1785 + 2040 checks.
