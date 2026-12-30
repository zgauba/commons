# RJR review: asking twice to join the same full home (2026-12-30)
Contract: `docs/plans/RJR-contract.md`. Tier 3 (data, a migration): database, security and code review. Not live, not pushed.

## What it changes
One function body, `jc_private.jc_invite_accept_core`, in two places, both after the home is locked:
- If the person already has a request waiting for this home, the answer is the same as before and nothing is written.
- If they got a home while the function waited, the answer is `ALREADY_HAS_HOME`.

Started from the live body (md5 `9b7f5a41f4db17e635d62de5a3aab0c8`, read from live twice on 2026-12-30). Name, parameters and permissions are unchanged.

## Runs on the copy
| Version | Result |
|---|---|
| Today's function, with `s90` | FAIL, as it should: `FAIL J04 a repeat added to Waiting for you: {P1@1,P1@1,P1@1}`. `s88` failed too, see below |
| The fix, first run | FAIL: `J11`, a sort order in the new test, corrected; `s88` as above |
| The fix, both tests corrected | 8,369 checks, `REHEARSAL PASS` |
| `a657e465` (one check added: J19) | 8,370 checks in 89 files, `REHEARSAL PASS` |

Last lines at `a657e465`:
```
part1: 3785 checks passed, 48 s
part2: 1921 checks passed, 40 s
part3: 1217 checks passed, 41 s
part4: 1447 checks passed, 42 s
8370 checks passed: 89 test files, each in exactly one of 4 parts; tests 50 s, everything 53 s
REHEARSAL PASS
```

## Broken on purpose, undo, and two real sessions
One run on a throwaway copy on the Mac mini, with a script outside the repo that adds these steps to `copy/run.sh`. "today" is the function as it is on live, "fixed" is this change. The first session holds its transaction open for 3 seconds; the second starts 1 second in and was seen waiting for the lock each time.
```
copy built in 3 s: 102 migrations applied, 1 under test
--- broken on purpose: s90 alone, each on its own copy
20261230140000_rjr_repeat_join_requests: ERROR:  ALL_TESTS_PASSED (20 checks)
any_home: ERROR:  FAIL J11 the same person, another full home: pending_approval {P1@1,P2@1}
any_person: ERROR:  FAIL J09 another person asks with it: pending_approval {P1@1}
approved_counts: ERROR:  FAIL J19 approved, left, asks again: pending_approval {P1@2,P2@1}
declined_counts: ERROR:  FAIL J16 a new link after a decline asks once more: pending_approval pending_approval {P1@2,P2@1} 3
no_member_recheck: ERROR:  FAIL J17 a check runs before the home is locked
recheck_before_lock: ERROR:  FAIL J17 a check runs before the home is locked
--- undo
before:   9b7f5a41f4db17e635d62de5a3aab0c8 {postgres=X/postgres}
applied:  6db7f57b83477281a62dd7dbadab4404 {postgres=X/postgres}
undone:   9b7f5a41f4db17e635d62de5a3aab0c8 {postgres=X/postgres}
structure lines: 2342; changed by the migration: 1; different after the undo: 0
--- two sessions, function: today
case 1: one person, two links, same moment
  second session waiting for a lock: 1
  first: pending_approval | second: pending_approval | after: waiting 2, notices 2, member 0
case 2: approved while they accept a second link
  second session waiting for a lock: 1
  first: approved | second: pending_approval | after: waiting 1, notices 2, member 1
case 2 the other way round: the second accept first, then the approval
  second session waiting for a lock: 1
  first: pending_approval | second: approved | after: waiting 1, notices 2, member 1
--- two sessions, function: fixed
case 1: one person, two links, same moment
  second session waiting for a lock: 1
  first: pending_approval | second: pending_approval | after: waiting 1, notices 1, member 0
case 2: approved while they accept a second link
  second session waiting for a lock: 1
  first: approved | second: ERROR:  ALREADY_HAS_HOME CONTEXT:  PL/pgSQL function jc_private.jc_invite_accept_core(text) line 20 at RAISE PL/pgSQL function jc_invite_accept_v2(text) line 6 at RETURN | after: waiting 0, notices 1, member 1
case 2 the other way round: the second accept first, then the approval
  second session waiting for a lock: 1
  first: pending_approval | second: approved | after: waiting 0, notices 1, member 1
```
The one line of structure the migration changes is this function's fingerprint.

## Found on the way
- **`s88` (the digest's morning run) failed every rehearsal before 12:00 UTC, on `main` too.** The test sets a local time through a time zone, which holds whole seconds only, so "12:00" came out a fraction of a second early. Fixed in its own commit, `29a7cb34`: the test's clock only, no check changed.
- Not in this change: someone who asked for a full home and then joins it by another link, or gets another home, stays on Waiting for you until an admin declines. Older than this change, none on live; proposed for the roadmap in `RJR-shared-changes.md`.

## Not proved here
- The message on the screen (row 1): no app file changed; `home.spec.js` runs on GitHub.
- Rows 12 and 13: read on live just before and straight after the apply.

## Findings
Database, security and code review: to follow.
