# RET — database review, 2026-12-17

Reviewer: `database-reviewer` agent (read-only; live SELECTs only). Scope: `supabase/commons/migrations/20261217150000_ret_retention.sql`,
`tests/sql/s64_ret_retention.test.sql`, contract `docs/plans/RET-contract.md`. Round 1 verdict: do not apply as is (F1 High).

| ID | Severity | Finding | Disposition |
|---|---|---|---|
| F1 | High | `jc_admin_member_remove(p_user, true)` deletes the auth user itself and then logs `user_id`: a third deletion path that skipped the forgetting (Cats names stay, the id enters the organizer log after the account is gone) | **Fixed.** Replaced from its live body: calls `jc_private.account_forget(array[p_user])` before the delete, and its `member_remove` row leaves `user_id` out when the account is deleted. Tests s64 RT51–RT53 (contract row 10, Re-agreed). |
| F2 | Medium | The new pet deletes in `jc_pets_retention` were unguarded: an error would roll back the job's other purges and write no `pets_purge` row | **Fixed.** Own `begin … exception` block; error written on the `pets_purge` row (`pet_delete: …`); the moderation-alert error now appends instead of overwriting. Test s64 RT54. |
| F3 | Medium | RT39 put the failing trigger on the LAST step, so "later steps still run" was not proved | **Fixed.** The failing step is now the first (answers, trigger on `jc_event_entries`); RT39 asserts the organizer-log, notices and status-change deletes all still happened; RT41 expects `answers: …`. |
| F4 | Medium | No negative control for the orphan purge's filter before an irreversible forget | **Fixed.** RT50: a 10-day-old user with no account keeps the auth row, the Cats name and the log target id. |
| F5 | Low | `FOR UPDATE OF u` makes the delete's recency re-check redundant | Accepted (correct as written). |
| F6 | Low | Pet delete vs restore: no overlap (restore `> now() - 30 d`, delete `<= now() - 30 d`); the race window is milliseconds and the restore's row lock makes the delete skip | Accepted. |
| F7 | Low | Only the first step error was kept | **Fixed.** Errors are joined (`concat_ws('; ', …)`), cut at 500 characters. |
| F8 | Low | Step a keeps `spot` (an organizer-assigned spot code) | Accepted: a spot is the organizer's layout, not the household's answer or note; `jc_home_vacated` clears it only for live events. Noted here. |
| F9 | Low | RT06 not scoped to the latest log row | **Fixed** (latest row only). |
| F10 | Low | Contract named the slice s62; no check that `metrics` survives in `jc_maintenance_status` | **Fixed.** Contract Re-agreed line (s64); RT42 asserts the `metrics` key. |
| F11 | Info | `account_forget` scans `jc_admin_log` sequentially (under 150 rows live) | Accepted. |

Checked and fine (reviewer): FK / cascade order, no over-deleting (every step filters on `status = 'archived'` and the event's own
`archived_at`), exception sub-block semantics, UTC month arithmetic, the rebuilt job CHECK, ACLs preserved by `CREATE OR REPLACE`, new
functions revoked from every API role, `jc_health` treats never-run as healthy.

## After the fixes
Dry run (live schema + this migration, always rolled back), run twice: plain and `--residents` (every real community given a resident), part 1 **1,520** checks and part 2 **1,965** checks both times (s64: 54 checks).
Persistence check after the runs: no `records_retention` / `account_forget`, cron jobs 13, no `jc-records-purge`, job CHECK and
`jc_maintenance_status` without `records_purge`, no `testville64*` community, no `@s64.test` user, no `records_purge` log row, no
`s64_boom` function. Probe on today's code: `jc_account_delete` leaves `{"user_id": …}` in an organizer-log target (row 10 fails before RET).
