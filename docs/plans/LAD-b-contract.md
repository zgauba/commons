# LAD-b — contract
Status: agreed 2026-12-25 (Claude; intent check)
Plan: `docs/plans/LAD-plan.md` (`/plan-change` in session, 2026-12-25). The database half; LAD-a (the app half) is its own contract.

Zeeshan, 2026-12-25: "Yes move the \"last admin can delete their account\" fix move before launch", and, to "When the
last community admin tries to delete their own account … what should Commons do?": "Warn, then allow (Recommended)":
the first tap is stopped, a second clearly labelled "Delete Anyway" still deletes, and the organizer log records that
the community has no admin.

Data tier: one migration replacing the body of `public.jc_account_delete(text)` on JubailCommons
(`qrpxfssdeeuzmsmlbtbu`), through `/db-rehearse`. Same name, same single text argument, same grants.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The last community admin of a community calls `jc_account_delete('DELETE')` and gets the error `LAST_ADMIN`. Nothing changed: their account, their home membership, their admin role, the invite links they made and the organizer log are all as before | `tests/sql/s44_admin_roles_by_email.test.sql`, new checks LAD01 to LAD03, in the rolled-back dry run | |
| 2 | The same person calls `jc_account_delete('DELETE_LAST_ADMIN')`: the account is deleted, the community has 0 community admins, every open invite link they made is cancelled, and the organizer log has exactly one new row, action `admin_account_delete`, whose details are exactly `last_admin` true and `links_cancelled` equal to the number of links cancelled | same file, LAD04 to LAD07 | |
| 3 | A community admin who is not the last one calls `jc_account_delete('DELETE')`: deleted at the first call, with no `LAST_ADMIN`; every open invite link they made is cancelled; the organizer log has exactly one new row whose details are exactly `last_admin` false and `links_cancelled` equal to the number of links cancelled (the test makes two, so 2); the other admin is still an admin | same file, LAD08 to LAD10, plus LAD10b (links cancelled and the count in the log) | |
| 4 | An admin who holds the role only by the community code, and is the last admin, is treated the same: `LAST_ADMIN` on `'DELETE'`, deleted on `'DELETE_LAST_ADMIN'` | same file, LAD11 and LAD12 | |
| 4b | Two community admins deleting at the same moment cannot both pass as "not the last": the function takes the lock shared with Remove and Step Down (`pg_advisory_xact_lock(hashtext('jc_community_admins'), hashtext(<community>))`) and takes it before it counts the admins | same file, LAD18: the function's body, read with `pg_get_functiondef` in the dry run, holds that lock call and it comes before the first `jc_community_admin_count`; the same read on the live function after the apply. (Two sessions cannot run inside one rolled-back paste, so the proof is the lock's presence and order.) | |
| 5 | Nothing changes for a person who is not a community admin (a resident, and an admin of one section such as Events): `'DELETE'` deletes at once as today and writes no `admin_account_delete` row. `'DELETE_LAST_ADMIN'` from such a person also deletes. Any other word, an empty word and no word are refused with `CONFIRM_REQUIRED` and delete nothing | same file, LAD13 to LAD17 | |
| 6 | The organizer-log row names no person: its details hold only `last_admin` and `links_cancelled`, and after the deletion its actor is empty | same file, LAD06 (keys of the details) and LAD07 (actor is null) | |
| 7 | The function keeps its shape: exactly one `jc_account_delete`, taking one text argument, runnable by a signed-in person and not by a signed-out one | `tests/sql/00_grants.test.sql` passes unchanged in the dry run; after the apply, a read of the live function's arguments and grants | |
| 8 | The app and the database use the same second word | `grep -c "DELETE_LAST_ADMIN"` finds it in `commons/home/home.js` and in the migration file, on this branch once it holds LAD-a | |
| 9 | Nothing persisted from the rehearsal: after the dry run the live function body is still the old one and no test community or test account exists | live queries after the dry run (`pg_get_functiondef`, counts of `testville%` communities and `@s44.test` accounts) | |
| 10 | Every other test still passes, including the files that delete admin accounts in their own fixtures: the whole SQL suite ends `ALL_TESTS_PASSED`, with at least 4046 checks, in the dry run and again on the live schema after the apply | `tests/sql/build_dryrun.sh` parts 1 and 2 through `supabase db query --linked -f`: the two final lines before, and the two after | |
| 11 | Applied live with its history row: the live function body holds the `LAST_ADMIN` guard, and `supabase_migrations.schema_migrations` has the migration's version | live read-back after the apply | |
| 12 | Help pages: no change in this half. The lines LAD-a added (Getting Started → Your account; Organizers → How someone gets access) are true once this is live | read of those four passages (English and Arabic) against the applied function | |
| 13 | The pull request's checks are green | `gh pr checks <n>` | |

Decided (Claude): `'DELETE_LAST_ADMIN'` is accepted from anyone, not only a last admin: it is a stronger confirmation of the same deletion, and refusing it would add a new way for a deletion to fail.
Decided (Claude): every community admin's account deletion writes the organizer-log row, last admin or not (`last_admin` false then): LAD-a's log screen already has both wordings, and an admin leaving is worth a line either way.
Decided (Claude): the function takes the same lock as Remove and Step Down (`jc_community_admins` for that community) before it counts admins, so two admins deleting at the same moment cannot both pass as "not the last". Row 4b checks it.
Decided (Claude): only a person's own account deletion changes. Remove an admin, Step Down and Remove a member already refuse to leave zero admins; the code unlock's 60-day lapse is by design and has its own warning on the Admins screen.
Decided (Claude): no personal data is added: the log row holds two facts about the community and no name, email or id.
