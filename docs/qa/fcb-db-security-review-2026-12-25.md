# FCB: database and security reviews, rehearsal and apply

Change: `supabase/commons/migrations/20261226100000_fcb_contact_both.sql`, `tests/sql/s78_fcb_contact_both.test.sql`.
Contract: `docs/plans/FCB-contract.md`. Both reviewers read `d3f86727037dce99d138a125eb2ad38665e034da`; the fixes are in `51652dd`.

## Database review (`database-reviewer`): critical 0, high 0, medium 0, low 2
| # | Finding | Disposition |
|---|---|---|
| L1 | The contact CHECK accepts an account link or number when `contact_via` is NULL (a CHECK passes on NULL), and the purge would miss such a row. Older than FCB; no code writes it | **Fixed**: `contact_via is not null and` in both branches; `s78` FC21. 0 live rows were in that state |
| L2 | The written rollback, run as literal SQL, would restore the CHECKs but not the two bodies; it also had no `lock_timeout` | **Fixed**: the header has the lock line and says the paste is required before commit |

Checked and fine: the bodies differ from the base only in the intended lines; signatures, grants and `search_path` are the same; the
purge, the account trigger, both list functions, the notify email and the backup all cope with `both`. On a local Postgres `s78` fails
without the migration (FC01), passes with it, and fails on each of four deliberately broken variants.

## Security review (`security-reviewer`): critical 0, high 0, medium 0, low 2
| # | Finding | Disposition |
|---|---|---|
| 1 | The same NULL gap as L1 | **Fixed**, as above |
| 2 | The `mailto:` check accepts `%` in an address, so an encoded comma could add a second recipient. Older than FCB; not known whether sign-up accepts such an address | **Deferred**: unchanged by FCB, listed in `docs/plans/FCB-shared-changes.md` for the roadmap |

Checked and holding: who can read the two details is the same as before; a number typed and then deselected is never sent, and the server
refuses one sent without WhatsApp; links are escaped; the purge and account deletion clear both; the Policy and Help match the code; the
pictures hold sample data only.

Noted, not counted: the Policy's retention line does not mention the extra 180-day limit for messages nobody handled. The app deletes
sooner than the text suggests, never later.
