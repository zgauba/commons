# SMF database part: requests to join a full home, and one exact package version (2026-12-31)
Contract: `docs/plans/SMF-contract.md`, rows 1 to 9. Branch `fix/smf-join-db`, from `main`; built and reviewed on `fix/smf-join-requests`. Tier: data and sign-in, full rigor.
**Live since 2026-12-31, 02:52 UTC** (table near the end). Database and security review of `23c2cb94`, and both re-checks of `8fff687f`: 0 critical, 0 high; findings and what was done about each are at the end. The numbers below are from after those changes.

## What was wrong, and what changed
| Row | Before | Now |
|---|---|---|
| 1 | Someone who asked for a full home and then got a home another way stayed on Waiting for You | Getting a home, in any way, ends the person's other requests, their notices and the queued notification. Leaving a home does too, for one that slipped through |
| 2 | Deleting an account while waiting made its link work again for anyone holding it | The link ends with the request |
| 3 | A notice marked resolved left the request waiting, and asking again told nobody | Asking again writes a new notice, within the limit of one notification every 6 hours |
| 4 | A request made to a family that left still waited for the next family, and Approve would have let the person in | The last person leaving ends the home's requests |
| 5 | Accept and Approve locked the link, then the home; leaving a home locks them the other way round | The home first, everywhere |
| 9 | `jc-photo-purge` loaded "version 2" of its package, whichever that was | 2.121.0, as the other functions |

Two triggers (`jc_home_invites`, `jc_home_members`) and new bodies for `jc_private.jc_invite_accept_core`, `jc_admin_invite_decide` and `jc_home_vacated`. Same names, parameters, answers and permissions. None of DIG-b4's functions is touched, and nothing under `commons/` or `tests/e2e`.

## Rehearsal
`REHEARSAL PASS`: 9,048 checks in 93 files, 53 seconds, on `fix/smf-join-db` (8,987 before, plus the 61 of `s94`). `MIN_CHECKS` is raised to 9,048. **DIG-b4 raises the same number: whoever is integrated second counts again.**

`s94` on today's functions fails, as it should: `N03 claims a home: still on Waiting for you: {P1@1,P1@2}`.

**Expectations changed in older tests**
- `s90` J14 and J19: approving one of two requests now ends the other. The contract names both.
- `s60` E81, the list of triggers on public tables: leaves out the two new ones, as it does DIG-b3's, because they aren't notifications and aren't there after an undo. **A departure: row 6 foresaw changes in `s90` only.**
- `s1`, `s68`, `s84` and `00_grants`: unchanged.

## Broken on purpose, undo, and real sessions
One run on a throwaway copy on the Mac mini, with a script outside the repo that adds these steps to `copy/run.sh`. Each line of the first list is this migration with one thing taken out or turned round, and `s94` run on it alone.
```
as_built:               ALL_TESTS_PASSED (59 checks)
no_joined_trigger:      FAIL N03 claims a home: still on Waiting for you: {P1@1,P1@2}
no_let_go_trigger:      FAIL N04 claims a home: notices open/all: 1/1 1/1
notice_left_open:       FAIL N04 claims a home: notices open/all: 1/1 1/1
date_left_alone:        FAIL N05 claims a home: another person tries the links: pending_approval pending_approval
everyones_requests_end: FAIL N07 claims a home: another person's request: {} 0/1
resolved_notice_counts: FAIL N14 asked again: pending_approval {P1@1,P1@2}, notices 0/1 0/0
vacated_as_today:       FAIL N18 the home is empty: {P1@1,P1@2}
accept_link_first:      FAIL N16 jc_private.jc_invite_accept_core(text): the link is locked before the home
approve_link_first:     FAIL N16 public.jc_admin_invite_decide(uuid,boolean): the link is locked before the home
anyone_may_call:        FAIL N24 who may call the trigger functions
approve_used_last:      FAIL N25 the approved request lost its person or who decided it
ended_now_not_before:   FAIL N26 claims a home: a transaction that began earlier can still use the link
own_link_notice_open:   FAIL N27 there is room again, they use their link: joined {} 1/1 0/1
leaving_ends_nothing:   FAIL N29 left the home, an older request can still be approved: ok {P2@1}
declined_loses_person:  FAIL N30 the declined request lost its person
approved_loses_person:  FAIL N32 the approved request lost its person when the home became empty
waits_for_a_lock:       FAIL N31 the trigger waits for a locked link
```
**Undo, with one person waiting for two homes.** Fingerprints (first 8 characters) of accept, approve and vacated:
```
before:   b42d47f9 2e6ed183 97a509d1   2 waiting, 2 notices open
applied:  4597a780 94deade7 8fdaa9fb   2 waiting, 2 notices open
undone:   b42d47f9 2e6ed183 97a509d1   2 waiting, 2 notices open
structure: 2,449 lines; 12 differ with the migration; 0 differ after the undo
stored data: 0 lines changed by the migration, 0 by the undo
used, then undone: the approval ended both requests; after the undo they stay ended, and the other home's link answers BAD_INVITE
```
**Sessions at the same moment.** "today" is the functions as in the repo without this migration. In "the leaving first", a third session holds the sender's membership row for 3 seconds, so the leaving has locked the home but not yet the link when the other one arrives. Otherwise the functions run as they are.
```
today | accept, the leaving first       | leaving: left | accept: ERROR deadlock detected
today | accept first, then the leaving  | leaving: left | accept: joined
today | approve, the leaving first      | leaving: left | approve: ERROR deadlock detected, the request still waits
today | approve first, then the leaving | leaving: left | approve: approved
fixed | accept, the leaving first       | leaving: left | accept: BAD_INVITE
fixed | accept first, then the leaving  | leaving: left | accept: joined
fixed | approve, the leaving first      | leaving: left | approve: approved
fixed | approve first, then the leaving | leaving: left | approve: approved
```
So the deadlock the contract called "not reproduced" is real, and gone. Each time the second session was seen waiting for a lock.

**The two moments the security review named.** "first" is the version it read, "now" is this one.
```
first | P15's request ends; a transaction that began before that uses the link: pending_approval (it still worked)
now   | the same: BAD_INVITE
first | P15 claims a home and asks for home 2 at the same moment: 1 waiting. They leave the home: 1 waiting. An admin approves: approved
now   | the same: 1 waiting. They leave the home: 0 waiting, 0 notices open. An admin approves: NOT_FOUND
now   | claiming, then leaving, while another session holds home 2's request: no wait, no error; the request stays (skipped twice)
```

## Row 9
`tests/push/push.test.mjs`, "functions: every package an Edge Function loads names its exact version": fails before the change (`jc-photo-purge`), all 25 push tests pass after it.

## Known and accepted
- **Ways a request can still be left over**, each needing the same instant:
  - it is locked by another session (being approved, declined or used) when the person gets a home: skipped;
  - it is made while the person's claim of another home isn't finished: neither sees the other;
  - it is locked again when they leave that home: skipped a second time.

  Until then Approve says they have a home. Decline ends it, and so does leaving the home, or the home it was made for becoming empty. Waiting for the lock instead could cause many more deadlocks.
- **Two crossed leftovers can deadlock once.** Two people leave two homes in the same instant, and each has a leftover request on a link of the other's home, one that the other sent or that ends because the home becomes empty. Each one's leaving ends their own leftover request, then wants the links of their own home, one of which the other holds. One of the two gets an error and leaves on the next try; nothing is half done. It needs two leftovers of the kind above first. From reading the code, not tried.
- **The sender goes, others stay.** When the person who sent the link leaves, or an admin removes them, a request already made keeps waiting for the admin, as today; an unused link of theirs ends. The admin decides, and the people still living there haven't changed.
- **Applying it has a tiny deadlock chance:** creating the two triggers locks `jc_home_invites`, then `jc_home_members`, and someone accepting an invite in that second holds the first and wants the second. The apply is all or nothing with a 5-second limit: if it fails, nothing changed; run it again.
- Approving someone and that person deleting their account in the same instant can still collide once, as today.
- After an undo, `s94` and `s90` J14 and J19 fail until the test files go back too.

## Row 8: the read-only counts before the apply
All four must be 0. Tried on the copy: 0 0 0 0 with two ordinary requests waiting, and each count went to 1 when its case was made.
```sql
select
  (select count(*) from jc_home_invites i where i.requested_by is not null and i.used_at is null and i.declined_at is null
     and exists (select 1 from jc_home_members m where m.user_id = i.requested_by)) as has_a_home,
  (select count(*) from jc_home_invites i where i.requested_by is not null and i.used_at is null and i.declined_at is null
     and not exists (select 1 from jc_home_members m where m.home_id = i.home_id)) as empty_home,
  (select count(*) from jc_home_invites i where i.requested_by is not null and i.used_at is null and i.declined_at is null
     and not exists (select 1 from jc_home_members m where m.home_id = i.home_id and m.joined_at <= i.created_at)) as a_home_changed_hands,
  (select count(*) from jc_home_invites i where i.requested_by is null and i.used_at is null and i.declined_at is null and i.expires_at > now()
     and exists (select 1 from jc_admin_notices n where n.kind = 'over_cap' and n.detail ->> 'invite_id' = i.id::text)) as b_link_reopened;
```

## The two reviews of `23c2cb94`
Started by the coordinator, who passed on the points below. The security medium (M1) is the two extra counts for row 8; the fifth database low is the count of links that work again.

| Review | Critical | High | Medium | Low |
|---|---|---|---|---|
| Database | 0 | 0 | 0 | 5 |
| Security | 0 | 0 | 1 | 2 |

| Point | What was done |
|---|---|
| Security L2: a link is ended with the time of the transaction that ends it, so one that began earlier can still use it | **Fixed.** It is ended with the time the link was made. There is no check constraint on the column. Everything that reads it was looked at: accepting, making a link (its limit of 10), leaving, the home becoming empty, the hourly count of open links; for each the link is simply over. Test N26 and two real sessions |
| Security L1, database L4: a waiting request can outlive its person getting a home, and be approved after they leave it | **Fixed.** The same trigger also runs when someone leaves a home. **New deadlock risk: none except two crossed leftovers** (under "Known and accepted"). The trigger never waits for a link. Leaving holds the home, then takes only links nobody holds; whoever uses one of those links holds that other home, which leaving never asks for. The exception is someone leaving that other home in the same instant, with a leftover of their own the other way. Deleting an account goes through leaving first, then clears the same links, which it now already holds. Tests N28, N29 and real sessions |
| Database L1: nothing tested that the approved request keeps its person and who decided it | Test N25 |
| Database L2: nothing tested that a locked link is skipped | Test N31 |
| Database L3: nothing tested that a declined request keeps its person when the home becomes empty | Test N30 |
| Security M1, database L5: counts on live before the apply: a home that changed hands, and links that work again | Added to row 8, query above |
| Notes: the ways a request can be left over, the sender removed while others stay, the deadlock chance while creating the triggers | Under "Known and accepted" |

**Found while adding these tests (N27), fixed:** someone who uses their own waiting link after a place came free joined at once, but the notice stayed open in App Health. Today's function does the same; row 1 says the notices are closed. One statement in the accept. Both re-checks covered it.

## The two re-checks of `8fff687f`
| Re-check | Answer | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Security | PASS; M1, L1 and L2 closed | 0 | 0 | 0 | 0 |
| Database | READY | 0 | 0 | 0 | 1 |

- **The low:** nothing tested that an approved request keeps its person when the home becomes empty. **Fixed:** test N32, and it fails when that condition is taken out (`approved_loses_person` above).
- Also corrected: the deadlock note above, which had said "none".
- Changed after the re-checks: that test, `MIN_CHECKS`, and one comment at the top of the migration (it had said "can't add a deadlock"). No statement of the migration.

## The independent check, first round (`c76efe43`)
Rows 1 to 7 pass, repeated by the evaluator itself (its own two-session races: today's functions deadlock in 6 of 6, the new ones in 0 of 6). Rows 8 and 9 wait for the live step. It asked for an intent check of the contract's present text, and planted ten faults, of which three weren't caught. The shipped code is right in all three:

| Fault not caught | What was done |
|---|---|
| Approve no longer checks that the request is in the admin's own community | Test N33. On a copy with that check taken out: `FAIL N33` |
| A declined request loses its person when they get a home | Test N34. On a copy with that condition taken out: `FAIL N34` |
| Accept no longer checks that the sender still lives there | Left as it is: a second safeguard, since leaving a home already ends the sender's unused links |

No statement of the migration changed. Rehearsed again: 9,048 checks, PASS.

## The independent check, last two rounds (`71d46d5a`, `cc8aa712`)
Rows 1 to 7 and the test of row 9 pass, repeated by the evaluator itself: rehearsal 9,048 checks, undo, twelve two-session races, N33 and N34 fail without their condition. The migration is the same file as in the first round.

- It found rows 20 to 24 missing from the contract. They are back, word for word, marked open and not part of this pull request.
- **Rows 8 and 9, the live results, are Zeeshan's to accept:** the evaluator doesn't touch the live database. That is the only reason it says NOT READY.

## Live, 2026-12-31 (by the coordinator)
Applied with contract blob `6b248c30`, intent check PASS; the present text, `020f3b10`, has PASS too. The results of rows 8 and 9 are kept here, so the checked contract stays as it is.

| Step | Result |
|---|---|
| Before | `COMPARISON PASS: 2438 items the same, 26 known differences, 0 unexplained`, without this migration |
| The four counts | `has_a_home` 0, `empty_home` 0, `a_home_changed_hands` 0, `b_link_reopened` 0 |
| Apply | 02:52:08 UTC, first try, from `717a286f` |
| After | `COMPARISON PASS: 2442 items the same, 26 known differences, 0 unexplained` |
| History | `20261231120000 smf_join_requests`; 107 migrations = 107 files |
| Health | `jc_health` ok, 0 failed jobs in the hour, 211 `jc_` functions callable signed in and 5 without, as before |
| Supabase's security advice | The same five kinds as before; neither new trigger function is named |
| `jc-photo-purge` | Version 2, 02:55:17 UTC; read back identical to the branch; answers a stranger 403 |
| Its next run | 03:35:04 UTC: answered 200, `photo_purge` in `jc_maintenance_log` without an error, 0 photos were due; `jc_health` ok |

## Still open
Nothing for rows 1 to 9. No photo was due at 03:35 UTC, so that run proves the new version starts, signs in and records its run; the first real deletion comes with the first photo that is due.

## Code review of `cc8aa712`
APPROVE: 0 critical, 0 high, 0 medium, 0 low. It read the migration, the undo (the same three bodies as the repo's earlier definitions), the tests, `jc-photo-purge` and the push test, and ran nothing. No follow-up migration is needed.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=cc8aa71282fd3c632fb300f72da62c12c7921556 contract=020f3b10
CODE-REVIEW: critical=0 high=0 head=cc8aa71282fd3c632fb300f72da62c12c7921556
