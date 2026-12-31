# RMV database part: Remove takes someone out of Commons (2026-12-31)
Contract: `docs/plans/RMV-contract.md`, rows 1 to 8b. Branch `feat/rmv-db`, on top of `fix/smf-join-db`. Tier: data and sign-in, full rigor.
**Rehearsed only. Nothing is live, pushed or merged.**

## What changes
| Part | What |
|---|---|
| `jc_admin_member_remove` | Also deletes the membership. Before that: requests to join a home end, open and expired listings close, unanswered requests to borrow are withdrawn, a begun photo upload for a stray report ends |
| `jc_account_delete` | Also works for someone signed in who isn't a member |
| `jc_private.runs_commons_guard`, one trigger on six tables | Nobody else can take the person who runs Commons out of anything: `RUNS_COMMONS` |
| `jc_cat_station_save` | Runs that check itself, for whoever is left out and still has a Cats role |
| `jc_admin_code_rotate` | The unlock of the person who runs Commons stays valid, if it was valid before |

Names, parameters, answers and permissions stay as they are. None of DIG-b4's functions is touched, and nothing under `commons/` or `tests/e2e`.

## Rehearsal
`REHEARSAL PASS`: 9,384 checks in 94 files (9,048 with the final SMF, plus 335 in `s95` and 1 in `s87`). `MIN_CHECKS` is raised to 9,384. **DIG-b4 raises the same number: whoever is integrated second counts again.** Two earlier runs failed: `s13` (below), and `s95` counting an error another test file had written on purpose; that check now looks only at rows written after it starts.

`s95` on today's functions fails, as it should: `R05 still there: account digest activity listing request to borrow`.

**Expectations changed in older tests**
- `s18` MA13a, MA13b; `s19` UA10b: a removed person gets `NOT_MEMBER`, where it was `NOT_ADMIN` or no roles.
- `s83`: after P27 and P28 the removed person is made a member again, because later checks need them.
- `s85` D73: the digest is gone, where it was still on.
- `s87`: one more case, "removed by an admin": the contact at Resend has to be deleted, and nothing says whose it was.
- `s60` E81, the list of triggers on public tables: leaves out the six new ones, as for SMF. **A departure: the contract hadn't named `s60`.**
- `s1`, `s13`, `s44` and `00_grants`: unchanged. `s13` H07 lists which functions may name who reported something. The first version of Remove did; it was rewritten so that the list stays as it is.

**Two things were added that the contract didn't have**, both needed for its own rows: requests to borrow (row 2) and the begun photo upload (row 1). They are in the contract's table now.

## Broken on purpose, undo, and real sessions
One run on a throwaway copy on the Mac mini, with a script outside the repo that adds these steps to `copy/run.sh`. Each line is this migration with one thing taken out, turned round or added, and `s95` run on it alone.
```
today:                          FAIL R05 20: still there: account digest activity listing request to borrow
anyone_may_call:                FAIL R84 who may call the check
as_built:                       ALL_TESTS_PASSED (334 checks; 335 since R85, whose three broken copies are under "Reviews")
begun_photo_stays:              FAIL R22 20 and photo new20.jpg: false true
borrow_request_stays:           FAIL R05 20: still there: request to borrow
borrowed_item_ends_too:         FAIL R07 20: gone: loan
delete_needs_membership:        FAIL R31 removed deletes the account: NOT_MEMBER
delete_signed_out:              FAIL R33 signed out: deleted
everyones_listings_close:       FAIL R04b 20 removed, and somebody else changed: listings
expired_dates_reset:            FAIL R06 20: the listings are records for 30 days
expired_listings_stay:          FAIL R05 20: still there: listing
guard_does_nothing:             FAIL R50 jc_admin_member_remove('…30', false): ok jc_accounts jc_admin_grants jc_admin_log jc_admin_notices jc_event_adm
guard_stops_jobs:               RUNS_COMMONS
guard_stops_the_person_too:     FAIL R71 off the station by themselves: RUNS_COMMONS
later_function:                 FAIL R82 takes people off a station without the check: jc_zz
later_read_open:                FAIL R20 someone removed gets another answer: jc_zz
later_table:                    FAIL R81 a list of people without the check (add the trigger, or say here why not): jc_cat_station_people jc_club_member
listings_stay:                  FAIL R05 20: still there: listing
membership_stays:               FAIL R05 20: still there: account digest activity
no_trigger_jc_accounts:         FAIL R80 the trigger is on: {jc_admin_grants,jc_event_admins,jc_home_members,jc_module_admins,jc_platform_owners}
no_trigger_jc_admin_grants:     FAIL R50 jc_module_admin_revoke('community', '…32', null): ok jc_admin_grants jc_admin_log
no_trigger_jc_event_admins:     FAIL R50 jc_event_admin_revoke('…', '…30', null): ok jc_admin_log jc_event_admins
no_trigger_jc_home_members:     FAIL R54 a row in jc_home_members: deleted
no_trigger_jc_module_admins:    FAIL R50 jc_module_admin_revoke('events', '…30', null): ok jc_admin_log jc_module_admins
no_trigger_jc_platform_owners:  FAIL R54 a row in jc_platform_owners: deleted
requests_to_join_stay:          FAIL R17 …28: ok waits notice
rotate_as_today:                FAIL R60 after a new code: ok 25:over old date, 30:over, 32:over old date, 33:valid
rotate_keeps_everyone:          FAIL R60 after a new code: ok 25:valid old date, 30:valid, 32:valid old date, 33:valid
rotate_revives_60_days:         FAIL R62 an unlock that had run out is back
rotate_revives_old_code:        FAIL R62 an unlock that had run out is back
rotate_touches_date:            FAIL R60 after a new code: ok 25:over old date, 30:valid, 32:valid, 33:valid
station_not_checked:            FAIL R50 jc_cat_station_save('…', '{"people":[]}'): ok jc_admin_log jc_cat_station_people jc_cat_stations
station_role_change_refused:    FAIL R51 on an ordinary admin, jc_cat_station_save('…', '{"people":[]}'): RUNS_COMMONS
station_role_not_asked:         FAIL R76 a station row without a Cats role: RUNS_COMMONS
trigger_switched_off:           FAIL R80 the trigger is on: {jc_admin_grants,jc_event_admins,jc_home_members,jc_module_admins,jc_platform_owners}
```
**Undo**, with homes, listings, digests, a waiting request and an owner in place:
```
structure: 2,449 lines; 18 differ with the migration; 0 differ after the undo
stored data: 1,197 lines; 0 changed by the migration, 0 by the undo
undone, then Remove: the person is still a member and the listing stays open, as today
someone removed while it was on, then undone: they stay out (NOT_MEMBER)
```
**Two sessions at the same moment.** Each time the second was seen waiting for a lock. In every case the person ends up out: no membership, home, waiting request or open listing.
```
Remove first, then an admin approves their request: NOT_FOUND
Approve first, then Remove:                         approved, then removed
Remove first, then they claim a home:               a foreign key error: the app shows its general message
They claim first, then Remove:                      claimed, then removed
Remove and leaving the home, both orders:           removed; the later leaving gets NOT_MEMBER
Remove and deleting their account:                  Remove first: deleted as well. Deleting first: Remove gets NOT_FOUND
Remove and saving their name, both orders:          removed; the later saving gets NOT_MEMBER
```

## Known and accepted
- **Made in the very instant of Remove:** a request to join a full home is ended by a second look at the end of Remove, so the window left is almost nothing (corrected after the database review: such a request would have been hidden from the admins, not shown on Waiting for You, and back after joining again). A listing posted then closes in the nightly clean-up; a request to borrow runs out.
- A removed person's row in `jc_cat_station_people` stays, as when only the role is taken away. It isn't shown and gives nothing: a role given later is newer than the row.
- Creating the six triggers locks six tables for a moment. The apply is all or nothing with a 5-second limit: if it fails, nothing changed; run it again.
- After an undo, `s95`, `s18`, `s19`, `s85` and the new case in `s87` fail until the test files go back too.

## Rows 8 and 8b: before the apply
Only after Zeeshan has accepted the pictures (done, 2026-12-31) and the app pull request is green and ready to merge. SMF's migration comes first. The first count must be 0 and the second at least 1, with the coordinator checking that it is Zeeshan's own account:
```sql
select (select count(*) from jc_accounts a where not exists (select 1 from jc_home_members m where m.user_id = a.user_id)) as members_without_a_home,
       (select count(*) from jc_platform_owners o join jc_accounts a on a.user_id = o.user_id) as runs_commons;
```
| Step | When | Result |
|---|---|---|
| App pull request green | | |
| `compare_live.sh` before, the two counts | | |
| Applied | | |
| `compare_live.sh` after, history row | | |
| App pull request merged | | |

## Reviews of `bf68071e` (2026-12-31)
| Review | Answer | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Database | READY | 0 | 0 | 0 | 2 |
| Security | PASS; no way found round the protection of the person who runs Commons; the twelve exceptions each justified | 0 | 0 | 0 | 1 |

| Point | What was done |
|---|---|
| Database L1: a request made in the same instant is hidden, can't be declined, and comes back after joining again; the note said otherwise | **Fixed:** the same update once more after the membership is deleted; the note is corrected |
| Database L2: nothing tested the account lock or its place | **Test R85.** Rehearsed on three broken copies, each fails with `FAIL R85`: the lock taken out, the lock before the requests, the second look taken out |
| Security L1: photo links already issued work until they run out | Accepted, in the contract's premortem |
| Security note: unused invite links others sent them survive | Accepted, in the contract's premortem |
| Security note: an admin who is removed shows in the organizer log by masked email, not by name | Accepted: the name goes with the membership |
| Security note, not verified: an upload link made just before Remove may still take a file for about 2 hours | Accepted: the photo can't be attached or read, only a stray file is left |
| Database note: a listing or a request to borrow made in the same instant | Accepted, above |

Changed after the reviews: the second look, R85, `MIN_CHECKS`, and these notes. **The database reviewer's look at `ba0e95bd`: READY,** 0 critical, 0 high, 0 medium, 1 low (three sentences in the contract's premortem said slightly too much; corrected). A deadlock through the second look needs three actions in one instant and ends one call, which can be tried again: accepted.

## Database code review at `270edcdb` (2026-12-31)
0 critical, 0 high, 1 medium, 1 low, both in the tests. The migration didn't change. The low one (W04) is in `wfa-db-review-2026-12-31.md`.

**Medium: R15 couldn't fail.** Reminders are only made at 9 in the morning, for something due back the next day or due the day before. The test ran at midday with a loan due in three days, so nobody would have been reminded, removed or not. **Fixed:** it is 9 in the morning there and the loan is due tomorrow. A current member with the same loan has to be reminded (new check R15a), and the two removed people must not be.

**Seen failing** on a throwaway copy where Remove leaves the membership in place. R05 to R13 were turned into notices there and R14 was taken out, because several of them stop such a copy earlier:
```
Remove as built,       new test:  pass
membership left there, new test:  FAIL R15 a new reminder for someone removed: 20 borrow_due, 21 borrow_due, 22 borrow_due
membership left there, old test:  gets past R15, stops at R17
```
**Rehearsed again, both migrations together:** `REHEARSAL PASS`, 9,414 checks in 95 files (one more: R15a). `MIN_CHECKS` is 9,414.

## Independent check, first round, at `86f93380` (2026-12-31)
**`s95` couldn't see Remove hitting a housemate's things:** the housemate in the test had no listings and no requests. **Fixed:** they now have an open listing, an expired one and an unanswered request to borrow, which R04b compares before and after. The migration didn't change.

On throwaway copies where Remove goes too far:
```
                                          new test                                      old test
Remove as built                           pass                                          pass
also closes the housemate's listings      FAIL R04b somebody else changed: listings     passes
also closes only their expired ones       FAIL R04b somebody else changed: listings     passes
also withdraws the housemate's requests   FAIL R04b somebody else changed: loans        passes
```
Rehearsed again, both migrations together: `REHEARSAL PASS`, 9,414 checks in 95 files. The count is the same: more is compared, in the same checks.
