# WFA database part: the homes someone is waiting for (2026-12-31)
Contract: `docs/plans/WFA-contract.md`, rows 1 to 4. Branch `feat/wfa-db`, on top of `feat/rmv-db`. Tier: data and sign-in, full rigor.
**Rehearsed only. Nothing is live, pushed or merged. Database and security reviews: at the end.**

## What changes
One new function, `jc_home_waiting()`, for signed-in people only. It gives the caller the homes they asked to join and an admin hasn't decided about: village, type, building, number. No id, name, link or date. It gives an empty list to someone who has a home or never asked, and `NOT_MEMBER` to someone who isn't a member. No existing function, table or row changes.

"Waiting" means the same as on an admin's Waiting for You: the date of the link doesn't matter.

## Rehearsal
`REHEARSAL PASS`: 9,412 checks in 95 files, 54 seconds, on `bf68071e` (9,383 before, plus 28 in `s96`, and 1 in `s95`, whose list of signed-in functions now has one more). `MIN_CHECKS` is raised to 9,412. **It is counted again once RMV's review fixes are merged in, and again with DIG-b4.**

Changed older test: `00_grants`, the new function on the signed-in list. `s95` needed no change: it found the new function by itself.

## Broken on purpose
Each line is this migration with one thing changed, on a throwaway copy, and the named test run on it alone.
```
as_built                   s96, 00_grants: pass
approved_still_waits       FAIL W15 approved, then left: home 1 is back
declined_still_waits       FAIL W12 declined: home 1 still there
everyones_requests         FAIL W05 the other one sees their own only
sender_sees_it             FAIL W14 the sender, without a home
gives_an_id                FAIL W02 waits for a villa: an id in it
has_a_home_and_waits       FAIL W10 has a home and "waits"
no_membership_check        FAIL W07 not a member: [], signed out: []
only_until_the_links_date  FAIL W08 a link whose date is over
null_not_empty             FAIL W01 before asking: null
nobody_may_call            FAIL W01, and 00_grants G02
signed_out_may_call        00_grants: FAIL G01
```
The first run let `approved_still_waits` and `sender_sees_it` through; W14 and W15 were added for them.

**Undo**, with homes, listings and someone waiting from before the apply (they saw their home at once):
```
structure: 2,457 lines; the function is the only one added; 0 differ after the undo
stored data: 1,198 lines; 0 changed by the migration, 0 by the undo
```

## Known and accepted
- The two leftovers named in SMF's and RMV's reviews: someone with a home gets an empty list, and someone removed gets `NOT_MEMBER`, even if a request was left over.
- After an undo, `s96` fails until the test files go back too. My Home then shows today's form (row 9).

## Still open
- Row 4, live, before the app pull request is merged: `compare_live.sh` before and after, and the history row.

## Reviews of `1ed79cc0` (2026-12-31)
Rehearsed again together with the final RMV: `REHEARSAL PASS`, 9,413 checks in 95 files.

| Review | Answer | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Database | READY | 0 | 0 | 0 | 1 |
| Security | PASS | 0 | 0 | 0 | 0 |

- **Database low, left for later:** no index on `jc_home_invites.requested_by`, so each look by someone without a home reads the whole table. Well under a millisecond for one community. When the table has grown: `create index on public.jc_home_invites (requested_by) where used_at is null and declined_at is null`; it also helps SMF's trigger.
- **Security note, accepted:** the waiting person now reads the address of the home they asked to join. The invite screen doesn't show it, the share title usually does, and members already see claimed homes in the directory.

## Database code review at `270edcdb` (2026-12-31)
RMV and WFA together: 0 critical, 0 high, 1 medium, 1 low, both in the tests. The medium one (R15) is in `rmv-db-review-2026-12-31.md`.

**Low: W04 compared a call with itself**, so it couldn't fail. **Fixed:** the person now asks for the apartment first and the villa second, and the list has to be exactly villa, then apartment (by home, not by when they asked). With the function's order turned round on a throwaway copy, the new test says `FAIL W04 the order` and the old one passes. With no order at all in the function the new test still passes, because Postgres happens to read the homes in that order.

Rehearsed again, both migrations together: `REHEARSAL PASS`, 9,414 checks in 95 files. `s96` still has 28.
