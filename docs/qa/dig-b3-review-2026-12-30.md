# DIG-b3 review: the code email, telling the owner, the health check

Contract: `docs/plans/DIG-b3-contract.md`. Tier: data. Two rounds on 2026-12-30, each with a database, a security and a code review; nothing was live. Round 1 read `7b688223`, round 2 read `3a61c991`. **0 critical and 0 high in both.** The round 1 tables were compared by all three reviewers with their own reports.

None of the rules changed here was decided by Zeeshan in their own words; all were "Decided (Claude)". What each change does to the agreed rows: "Re-agreed" in the contract. The coordinator has told Zeeshan about the rule for reported codes and its downside.

# Round 1

## Security review
0 critical, 0 high, 3 medium, 4 low, and notes.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| S1 | One account with dead addresses could make the 3 returned emails in 24 hours, then 6 in 30 days, that stop codes for everyone | Medium | **Fixed,** then changed in round 2 (N1). `jc_private.digest_codes_resume()` lifts the stop by hand. **Accepted:** deleting the account and registering again counts anew |
| S2 | One person reporting two code emails as spam put the whole digest on hold | Medium | **Fixed,** then changed in round 2 (O1). A reported code holds nobody and doesn't count with a digest's reports |
| S3 | `name+1@` and `name+2@` each had their own 3 codes: a few accounts could use up the day's 70, or flood one mailbox | Medium | **Fixed,** and widened in round 2 (O2). The address counts without its +tag, and a home gets 5 codes in 24 hours. The email still goes to the address as typed |
| L1 | Save, ask, Off in a loop woke the sender every time (D3 in the first list) | Low | **Fixed.** No call within 5 seconds of the last. `s92` J27, J28 |
| S4 | A 403 that isn't in Resend's form counted as a refusal and held everyone | Low | **Fixed.** It is that one code's failure, with an alarm. `codes.test.mjs` row 10 |
| S5 | A missing-pet or parcel alert for the owner shrank to "Also: 1 update" beside an alarm | Low | **Fixed.** The alarm is a notification of its own: the sender splits that person's items in two. Each queued row keeps its own outcome. `push.test.mjs` |
| L4 | An account holder can see that the address on their account is blocked, even if it isn't theirs | Low | **Accepted.** The owner of a mistyped or blocked address has to be told something |
| Note | The repo is public: a local path in the go-live file, the thresholds spelled out | Not counted | **Accepted** |

## Database review
0 critical, 0 high, 1 medium, 4 low.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| G1, G2 | Going back: "the one on `main`" is the new code after the merge, and with only the old sender back alarms would be marked as told | Medium | **Fixed,** see the code review |
| D1 | An owner's notification that ran out unsent blocked new ones | Low | **Fixed.** `s92` J176, J177; see also round 2 |
| D2 | A count from before midnight UTC could stop codes for the whole new day | Low | **Fixed.** Used only if the code was handed out on the same UTC day; left out if the person is gone meanwhile. `s92` J84, J85 |
| L3 | Asking again while a wish waits woke the sender (D3 in the first list) | Low | **Fixed.** `s92` J29 |
| L4 | Shared changes: the row for `PARALLEL-lanes.md` was already on `main`; counts; Privacy lines (P1 in the first list) | Low | **Fixed** |

## Code review
0 critical, 0 high, 2 medium, 4 low.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| G1 | "Going back" said "the one on `main`". With the new webhook function on the old database, the hook answers 500 and Resend keeps retrying | Medium | **Fixed.** Commit `2ac8f902` and the `git show` commands |
| G2 | With only the old sender back, alarms would be marked as told although the phone said nothing useful | Medium | **Fixed.** That step first switches the watch off and closes waiting notifications; it says how to read alarms by hand and how to switch the watch on again |
| C1 | If a refusal couldn't be recorded, nobody heard of it | Low | **Fixed.** The code is reported as failed, which writes an alarm. `codes.test.mjs` row 10 |
| C2 | Row 2's proof: two hand-outs at once weren't covered; the Node test's pretend database hands each wish out once, so it can't prove "one send"; J62 and J187 read source text only | Low | **Fixed** as far as asked: the contract cites the source checks and says what isn't tested |
| | The canary says "snapshots are stale or cron is off" also when the digest is the cause | Low | **Accepted.** `digest_ok` in the answer beside it says which part it is |
| | Duplicated text: most inside the migration, two ways of recording a refusal, and the email's HTML frame, still copied (Prior Art, "Email look") | Low | **Accepted.** The reply and address lines now come from one place |

For later slices, written into `DIG-b-plan.md`: b4 proves the tag's shape and the look-up's 200 for a blocked address; DIG-c takes the word for the morning from the date.

# Round 2
0 critical, 0 high, 3 medium; the rest low or about documents.

| # | Review | Finding | Severity | Outcome |
|---|---|---|---|---|
| N1 | Database | Counting an account once let it send about 90 codes a month to dead addresses, with no stop and no alarm, against Resend's 4% | Medium | **Fixed.** Every returned code is kept. Codes stop on 3 different accounts in 24 hours or 6 in 30 days; an account with 2 gets no more, and the owner is told once (`code_account`). `s92` J126, J127, J135 to J139, J230 to J235. **Left over:** up to 5 accounts with 2 each don't stop codes; those nobody can be matched to never do alone |
| O1 | Security | One report stopped sign-ups for a month | Medium | **Fixed.** One report stops codes for 24 hours, two accounts' until lifted or for 30 days; whoever reported gets no more for 30 days. `s92` J225 to J229, J236 to J240. **Left over:** codes go again while Resend still counts the report |
| O2 | Security | Daily limits: Gmail's dots and second domain; accounts without a home had no shared limit | Medium | **Fixed.** `s92` J64, J86. **Left over:** somebody can use up the 10 codes for everyone else without a home, for a day |
| O4 | Security | `jc_digest_code_done` took the day's row before the `code_lost` lock, the job the other way round | Low | **Fixed.** The alarm comes first; `codes_full` stays where it was. `s92` J87, by source text: two sessions at once are not tested |
| | Code | An alarm whose row runs out while it is being sent could go out twice | Low | **Fixed.** A row claimed in the last 10 minutes is still on its way. `s92` J177 corrected, J178 |
| | All | Privacy lines and "no person", the "Re-agreed" table, row 2's and J187's proof, the tag's shape for b4, what isn't cleared while the watch is off, this file | | **Fixed** |

# Proof
- Each fix taken out again, one at a time. Round 1: 16 in the database, 4 in the functions. Round 2: 38 in the database (28 against round 2's rules, 10 of round 1's again), and the new words in the push sender. The new checks failed every time.
- Rehearsal on the copy, on `main` at `2ac8f902`: 8,987 checks, REHEARSAL PASS.
- The undo, with wishes, alarms, requests, returned and reported emails and queued notifications in place: the same structure as before, 2,379 lines, no difference. `main`'s own suite passes after it, 8,614 checks.
- `tests/email` 57 and `tests/push` 23 tests pass.

# Pictures
`docs/qa/dig-b3/`: English and Arabic, light and dark, 320 and 390 px, looked at on 2026-12-30. The email didn't change after that. Both were sent to Zeeshan on 2026-12-30; their answer is still open.

# Still open
Zeeshan's answer to the pictures, and rows 19 and 20 of the contract, the live step: `docs/plans/DIG-b3-go-live.md`.
