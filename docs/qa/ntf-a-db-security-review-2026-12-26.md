# NTF-a database and security review, 2026-12-26

Migration `20261226130000_ntfa_courts_pets_push.sql`, the sender's texts (`jc-push-send/push.ts`) and their tests. Contract: `docs/plans/NTF-a-contract.md`. Reviewers: `database-reviewer` and `security-reviewer`, four rounds each, reading only (the fourth covers the changes made after the code review, `5b37ac5..3a88ea2`).

**Open at the end: 0 critical, 0 high.** Every critical or high finding was fixed, none accepted.

## Findings and what was done
| # | Severity | Finding | Done |
|---|---|---|---|
| 1 | HIGH (security) | Switching a pet to found and back while its alert was being sent queued it again, so it could repeat | Fixed: an unsent row is never queued again (s80 N31b, N31c) |
| 2 | HIGH (both) | No limit on how many pets one household could announce | Fixed: two different pets a day per home and per person, counted one save at a time (N39c, N39d, N39h, N39i) |
| 3 | MEDIUM (database) | The reminder would have gone out 75 minutes before, not 60: the job runs just after the quarter hour | Fixed: window 44 to 74 minutes; tested 2 seconds after each quarter hour over a whole day (N10, N70 to N72) |
| 4 | MEDIUM (database) | A community-wide missing alert could hold up court reminders | Fixed: people who only wait for a missing alert go last (N27g) |
| 5 | MEDIUM (database) | Some tests would pass with a rule broken | Fixed: N27b to N27f, N39b, N39f; row 8 now tested around the real migration (`tests/sql/probes/ntfa_prefs_before.sql`, `_after.sql`) |
| 6 | MEDIUM (database) | Saves at the same moment could each pass the limit | Fixed: a lock per community before counting. One session can't test two at once; N39g only checks the lock is there |
| 7 | MEDIUM (security) | A deleted and re-created account starts with a fresh limit | **Accepted before launch:** every round needs a full sign-up and home claim, and organizers get a notice each time. Revisit with NTF-c (admin notifications) |
| 8 | LOW | Expiring rows could wait on another transaction | Fixed: skipped when locked |
| 9 | LOW | App Health called a failed court or pet notification "An event" | Fixed: names the section (`events-audit.spec.js`) |
| 10 | LOW | Someone with everything switched off would have gained the five | Fixed: stays off |
| 11 | LOW | Rollback had no lock timeout and left the history row | Fixed |
| 12 | LOW | Invisible characters in names | Fixed in the sender, tested |
| 13 | LOW | A row left over from an outage blocked a new alert | Fixed: closed first (N39e) |
| 14 | LOW | Up to 5 "was seen" notifications per pet a day from one neighbour | Accepted: the existing sighting limits hold |
| 15 | LOW | No index for the reminder scan; no "found" when the alert is mid-send; missing alerts wait behind a large event round | Accepted at this size |
| 16 | LOW (database, round 4) | If the sender breaks in the evening, its waiting rows move to 07:00, so App Health can look fine overnight until about 07:30 | Accepted: nothing is wrongly sent, and it shows again in the morning |
| 17 | LOW (database, round 4) | The comment above the night rule says out-of-date rows are closed at 07:00; they may stay unsent in the queue until the next claim or the 7-day clean-up | Accepted: wording only, never sent; the applied file stays as rehearsed |

Also found while building, not by a reviewer: an organizer cancelling **one** booking wasn't covered. Fixed (N01).

## Rehearsal (rolled back; nothing left on live)
Migration checksum `73f63972…` (sha256). Full suite with the migration: 2,035 + 2,157 = **4,192 checks**, all passed (4,107 before NTF-a). People who chose before the migration: passed. Undo, then `main`'s own push tests: 223 passed. Afterwards live had none of the new objects, no test communities or users, and both replaced functions unchanged.

## Live, 2026-12-26
Sender deployed first (`jc-push-send` version 2, downloaded again and identical to this branch; a call without the nonce gets 403). Then the migration in one transaction with its history row. The full suite again, without the migration file: 2,035 + 2,157 = 4,192 checks, all passed. Three triggers and `jc-push-bookings` on; the one account with notifications kept its four choices and gained the five; nobody signed out can call the new function. Security advisors: the same five categories.

Later the same day s80 gained N79 (an event reminder queued before 07:00 waits until 07:00) and the suite ran on live again: 2,035 + 2,158 = 4,193 checks, all passed. Raw output: `docs/qa/ntf-a/sql-live-output.txt`.
