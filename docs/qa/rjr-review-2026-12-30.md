# RJR review: asking twice to join the same full home (2026-12-30)
Contract: `docs/plans/RJR-contract.md`. Tier 3 (data, a migration): database, security and code review. Live since 2026-12-30.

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
| `b818bd56`, after the reviews (J17 tightened, J20 added; migration and rollback unchanged) | 8,371 checks in 89 files, `REHEARSAL PASS` |

Last lines at `b818bd56`:
```
part1: 3785 checks passed, 48 s
part2: 1921 checks passed, 40 s
part3: 1217 checks passed, 41 s
part4: 1448 checks passed, 42 s
8371 checks passed: 89 test files, each in exactly one of 4 parts; tests 50 s, everything 53 s
REHEARSAL PASS
```

## Broken on purpose, undo, and two real sessions
One run at `b818bd56` on a throwaway copy on the Mac mini, with a script outside the repo that adds these steps to `copy/run.sh`. "today" is the function as it is on live, "fixed" is this change. The first session holds its transaction open for 3 seconds; the second starts 1 second in and was seen waiting for the lock each time.
```
copy built in 3 s: 102 migrations applied, 1 under test
--- broken on purpose: s90 alone, each on its own copy
20261230140000_rjr_repeat_join_requests: ERROR:  ALL_TESTS_PASSED (21 checks)
any_home: ERROR:  FAIL J11 the same person, another full home: pending_approval {P1@1,P2@1}
any_person: ERROR:  FAIL J09 another person asks with it: pending_approval {P1@1}
approved_counts: ERROR:  FAIL J19 approved, left, asks again: pending_approval {P1@2,P2@1}
declined_counts: ERROR:  FAIL J20 an earlier link after a decline asks once more: pending_approval {P1@2,P2@1} 3
j17_and_false: ERROR:  FAIL J17 a check is gone, changed, or runs before the home is locked
j17_commented_out: ERROR:  FAIL J17 a check is gone, changed, or runs before the home is locked
j17_then_null: ERROR:  FAIL J17 a check is gone, changed, or runs before the home is locked
no_member_recheck: ERROR:  FAIL J17 a check is gone, changed, or runs before the home is locked
recheck_before_lock: ERROR:  FAIL J17 a check is gone, changed, or runs before the home is locked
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

## Findings
Three reviews of `8f1e2d42`: database, security and code. Each found 0 critical, 0 high and 0 medium. What they raised below that:

| Finding | What was done |
|---|---|
| J17 (database and code review) looked only for a piece of the "already has a home" check, so the check could be commented out or made harmless unnoticed | **Fixed:** J17 matches the whole statement on its own line, after the home's lock. Commented out, `then null` and `and false` each fail it (`j17_…` above) |
| No test for a link opened while waiting, made before the decline, and used after it | **Fixed:** J20. It asks again, with one request and one notice |
| The contract said the household has to make a new link after a decline; an earlier one works too | **Corrected** in a dated line under the contract's table. Bounded by 72 hours and 10 open links, and no worse than before |
| A held-back link stays usable by whoever has it, for up to 72 hours | **Accepted:** that is what "adds nothing" means, and the same as any unused link. While the home is full an admin still decides |
| Deleting an account while waiting reopens that person's link | Older than this change: roadmap line in `RJR-shared-changes.md` |
| If an admin resolves the notice without deciding, a repeat gives no new alert; an old request can absorb one made after the home changed hands | Left out on purpose: roadmap line. The request stays on the list |
| Accepting an invite at the instant its sender leaves can deadlock once, and works on retry | Older than this change; from reading the code, not reproduced: roadmap line |
| After an approval at the same moment the app says to leave "your home" first, which could make someone leave the home they just got | App change, not in this one: roadmap line |

The migration and its rollback are byte for byte those the reviews read; the function's fingerprint after the migration is `6db7f57b83477281a62dd7dbadab4404`.

### Code review of the final branch
Head `77ff96f1`, read only: 0 critical, 0 high, 0 medium, 3 low. Approved.

| Finding (all low) | What was done |
|---|---|
| J17 reads the function's text, so a check disabled in some other way (a block comment, `if false`) would still pass | Accepted: one test transaction can't show two sessions; the behaviour is proved by the two real sessions above |
| J20 doesn't check the answer when the earlier link is first opened | Accepted: J03 checks the answer to a repeat |
| The roadmap line on the wrong advice was called older than this change; in the simultaneous case this change is what makes the message appear | Reworded in `RJR-shared-changes.md` |

## Live apply, 2026-12-30 (rows 12 and 13)
Before, 07:03 UTC, read only: function `9b7f5a41f4db17e635d62de5a3aab0c8`; 0 waiting requests, 0 doubled, 0 full homes; no history row; `compare_live.sh --without` this migration: `COMPARISON PASS: 2338 items the same, 26 known differences, 0 unexplained`.

Applied once with `build_apply.sh`, one transaction with its history row, no error.

After, 07:03 UTC: function `6db7f57b83477281a62dd7dbadab4404`; history row for `20261230140000` there and the newest; still 0 waiting, 0 doubled, 0 full homes; 103 migration files.
```
COMPARISON PASS: 2338 items the same, 26 known differences, 0 unexplained
```

Supabase's advisors after the apply: nothing about this function. Security: the same five kinds as in the manifest, with its counts of callable functions (5 signed out, 205 signed in). Performance: information only (foreign keys without an index, unused indexes).

## Shared changes
Zeeshan, 2026-12-30, by question box, for this change and Community Cats together: "Yes to both (Recommended)". Applied on this branch.

## Browser tests
A database-only PR doesn't start them, so they were started by hand on `e309f351`: run 52696858172, success, Chromium and WebKit. Later commits on the branch change only `docs/`.

## Evaluator
Round 1 (interim) on `e309f351`: 10 pass, 0 fail; row 1 waited for the final round, rows 12 and 13 for the apply. It ran its own rehearsal (8,371 checks) and repeated the two-session cases with its own script, with the same results.

Round 2 (final) on `90ee0946`: nothing failed. Evidence shortened by the builder; verdicts unchanged.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 to 6 | One request, one notice; the second link unused; only the same person and home; after a decline; a place comes free | PASS | `s90`, 21 checks; today's function fails J04; browser run 52696858172 |
| 7 | Two accepts at once; an approval at once | PASS | Its own two real sessions, both cases, both functions |
| 8 to 10 | Admin notifications; Approve and Decline; everything else as before | PASS | `s90`; `s1`, `s68`, `s84`, `00_grants` unchanged; whole suite |
| 11 | Rehearsal and undo | PASS | Its own rehearsal, 8,371 checks; the undo restores the earlier function |
| 12, 13 | Live just before and straight after the apply | HUMAN | The builder's record above; its rules bar it from signing in to live |

PASS 11 · FAIL 0 · DEFERRED 0 · HUMAN 2 · CI-LATER 0 → NOT READY (Zeeshan's word closes the two)

Its two notes are closed: the manifest's Database line now names RJR, and the advisors have run.

## Merge evidence
Merges on Zeeshan's word only. After the evaluator's round only this review and one manifest line changed.

TIER: 3
EVALUATOR: NOT READY head=90ee09468327ad4778ffbcb68a3af238b8894a97 contract=3063fbd8
CODE-REVIEW: critical=0 high=0 head=77ff96f1e74bca8496342988aff13aec330c1d96
