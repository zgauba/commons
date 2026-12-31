# DIG-b3 review: the code email, telling the owner, the health check

Contract: `docs/plans/DIG-b3-contract.md`. Tier: data. Three rounds on 2026-12-30, each with a database, a security and a code review; nothing was live. Round 1 read `7b688223`, round 2 `3a61c991`, round 3 `f79eace9`. **0 critical and 0 high in all three.** The round 1 tables were compared by all three reviewers with their own reports.

None of the rules changed here was decided by Zeeshan in their own words; all were "Decided (Claude)". What each change does to the agreed rows: "Re-agreed" in the contract. Zeeshan was told on 2026-12-30 about the 24-hour rule for reported codes (row 9) and its downside, and has not answered yet.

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
Open in this round: security 0 critical, 0 high, 2 medium, 4 low; database 0, 0, 1 medium, 1 low; code 0, 0, 0 medium, 3 low (1 new, 2 accepted in round 1). The table names the ones with an outcome of their own; the other lows were about the documents (last row).

| # | Review | Finding | Severity | Outcome |
|---|---|---|---|---|
| N1 | Database | Counting an account once let it send about 90 codes a month to dead addresses, with no stop and no alarm, against Resend's 4% | Medium | **Fixed.** Every returned code is kept. Codes stop on 3 different accounts in 24 hours or 6 in 30 days; an account with 2 gets no more, and the owner is told once (`code_account`). `s92` J126, J127, J135 to J139, J230 to J235. **Left over:** up to 5 accounts with 2 each don't stop codes; those nobody can be matched to never do alone |
| O1 | Security | One report stopped sign-ups for a month | Medium | **Fixed.** One report stops codes for 24 hours, two accounts' until lifted or for 30 days; whoever reported gets no more for 30 days. `s92` J225 to J229, J236 to J240. **Left over:** codes go again while Resend still counts the report. One person with two accounts can still cause the long stop; it raises an alarm and can be lifted |
| O2 | Security | Daily limits: Gmail's dots and second domain; accounts without a home had no shared limit | Medium | **Fixed.** `s92` J64, J86. **Left over:** somebody can use up the 10 codes for everyone else without a home, for a day |
| O4 | Security | `jc_digest_code_done` took the day's row before the `code_lost` lock, the job the other way round | Low | **Fixed.** The alarm comes first; `codes_full` stays where it was. `s92` J87, by source text: two sessions at once are not tested |
| | Code | An alarm whose row runs out while it is being sent could go out twice | Low | **Fixed.** A row claimed in the last 10 minutes is still on its way. `s92` J177 corrected, J178 |
| | All | Privacy lines and "no person", the "Re-agreed" table, row 2's and J187's proof, the tag's shape for b4, what isn't cleared while the watch is off, this file | | **Fixed** |

# Round 3
The database, security and code reviews of `f79eace9` approve it: 0 critical, 0 high, 0 medium. Database: no open findings.

| # | Review | Finding | Severity | Outcome |
|---|---|---|---|---|
| F1 | Security | Help doesn't say that an account gets no codes for 30 days after two that came back or one reported; "Check your address" is wrong for someone whose address is fine | Low | **Fixed** in the contract and the H1 line. Separate words are noted for DIG-c in `DIG-b-plan.md` |
| F2 | Security | "People" where accounts are counted: one person can have two | Low | **Fixed** in the alarm, English and Arabic, and in the contract. The left-over is added to O1 above |
| | Code | Two waiting `code_report` alarms read "2 … And 1 more to look at", though the 1 is already in the 2 | Low | **Fixed.** Alarms that the number in the words already covers aren't counted again. Two of a kind without a number still are, because the second is another account's. `push.test.mjs`, one new test, which fails on `f79eace9` |

The migration, the undo and the SQL tests are unchanged since `f79eace9`, so its rehearsal stands.

**Code review of `6d3b395d`,** which holds these fixes: 0 critical, 0 high.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| | `report` followed by `reports`, both untold, reads "2 spam reports. And 1 more to look at.", although the 1 is in the 2 | Low | **Accepted until b4.** It can't happen before the digest sends. In `DIG-b-plan.md` as a duty of b4, with that pair in the push test |

## Evaluator
**Round 1, interim,** 2026-12-30, head `6d3b395d`, contract blob `ba627d30`: PASS 12, FAIL 1, HUMAN 8.
- FAIL, row 15, paperwork: its Proof cell had gained a sentence (one part is read from the source, not tried) without a "Re-agreed" line. **Fixed:** the line is there, as weaker proof for the same check.
- HUMAN: among them the rules that are weaker than agreed and need Zeeshan's answer. They now stand in one list in the contract, "Weaker than agreed", with the answers still empty (answered since, below).
- Also corrected: row 2's change of proof is called weaker, not equivalent; "And 2 more to look at." reads the same in the contract as on the phone.

Documents only were changed after this round: no code, SQL or test.

# Proof
- Each fix taken out again, one at a time. Round 1: 16 in the database, 4 in the functions. Round 2: 38 in the database (28 against round 2's rules, 10 of round 1's again), and the new words in the push sender. The new checks failed every time.
- Rehearsal on the copy, on `main` at `2ac8f902`: 8,987 checks, REHEARSAL PASS.
- The undo, with wishes, alarms, requests, returned and reported emails and queued notifications in place: the same structure as before, 2,379 lines, no difference. `main`'s own suite passes after it, 8,614 checks.
- `tests/email` 57 and `tests/push` 24 tests pass.

# Pictures
`docs/qa/dig-b3/`: English and Arabic, light and dark, 320 and 390 px, looked at on 2026-12-30. The email didn't change after that. Both were sent to Zeeshan on 2026-12-30; their answer is still open, and the merge doesn't wait for it.

# Zeeshan's answer to the weaker rules
Asked on 2026-12-30 with the list in the contract. Zeeshan: "Accept both" (Cats Protocols and digest b3). It covers rows 2, 5, 8, 9, 10, 15 and 21, and the go-live steps on the live database and the three functions. It is not the word to merge.

# Live step, 2026-12-30 (rows 19 and 20)
Branch rebased on `main` at `ce70d8e1`; no function, SQL file, SQL test or Node test had changed on `main` since `2ac8f902`.

| Step | Result |
|---|---|
| 1. Before | `COMPARISON PASS`: 2375 the same, 26 known, 0 unexplained. Held, 0 communities on, 0 readers, 0 contacts, 0 runs, 18 jobs, no b4 key. 1 alarm on record, **0 untold**. 1 owner, who has a phone registered |
| 2. `jc-push-send` (version 8), `jc-email-send` (version 1), 19:06 UTC | Both start and refuse a call without the number: `forbidden`, 403 |
| 3. Migration, 19:06 UTC | Applied with its history row |
| 4. `jc-email-hook` (version 2), straight after | Refuses a made-up message: 401. The other two still answer 403 |
| 5. After | `COMPARISON PASS`: 2438 the same, 26 known, 0 unexplained. Counts as before, 20 jobs, 106 migrations, 211 `jc_` functions callable signed in. The watch ran by itself at 19:10:00; 0 codes, 0 wishes, 0 failed runs of the two new jobs, 6 good ones. `jc_health`: `ok` and `digest_ok` true. Canary run 52820638435 by hand: green. Security advisors: the same five kinds as before |
| 6. Read back | All three ACTIVE, `verify_jwt` false. All 8 files downloaded from live are identical to the branch. No queued notification of the new kind |
| 7. The next ordinary notification | **Open:** none had come by 19:11 UTC. The merge doesn't wait for it |

A departure from the go-live file: the functions were deployed with the Supabase command line (`functions deploy --no-verify-jwt --use-api`), not the connector, so that the files went up exactly as they are on the branch.

No email and no notification was sent. The hold and the switches weren't touched, and nothing was put into Vault.

# Still open
- Step 7 above.
- Zeeshan's answer to the pictures of the code email; the merge doesn't wait for it.
- ~~Zeeshan's review of the lines in shared files (`docs/plans/DIG-b3-shared-changes.md`), with the merge.~~ Merged with #280, see "Merged".
- ~~The contract's Status line still says "Nothing is live" and calls the live step open.~~ Corrected 2026-12-31, after the merge: the contract isn't edited between the evaluator's last round and the merge.

# Code review of the rebased branch, `571e197c`
0 critical, 0 high, 0 medium. The slice is the same patch as `6d3b395d`. Two Low points in documents: one corrected above, the other in `DIG-b-plan.md` (and the contract's Status line, just above).

# Evaluator, round 2, final
Head `571e197c`, contract blob `83ad6b46`: PASS 13, FAIL 0, HUMAN 8. NOT READY, only because of the HUMAN rows:
- Rows 2, 5, 8, 9, 10 and 21, weaker than agreed. Its rules leave these to Zeeshan's merge word even after "Accept both". It ran the new proofs itself: all pass, 8,987 checks on the copy, and the undo again on the new `main`.
- Rows 19 and 20, the live results, which it isn't allowed to read itself. They are recorded under "Live step".
- **The summary Zeeshan was sent was imprecise on row 10:** it said that a refusal without a reason fails one code only. A refusal from Resend with an unknown reason still holds everyone; only a 403 that isn't in Resend's own form is one failed code. So the real change is smaller than the one accepted.
- **Left out of that summary, only in the contract:** Resend's limit of 4% returned mail and returned codes that match no account, which raise no alarm (row 8); Resend still counts a report after codes start again (row 9); the sixth person of a home may see "sending", then "failed" (row 2). They are put to Zeeshan with the merge question.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=571e197cf7ff1ece3cfd82cc2702f2c3d772e1b6 contract=83ad6b46
CODE-REVIEW: critical=0 high=0 head=571e197cf7ff1ece3cfd82cc2702f2c3d772e1b6

# Merged
#280, on Zeeshan's pick "Merge", 2026-12-31, as `e5a1bc34`. The three live functions are the same as `main`.
**Still open:** go-live step 7, the next ordinary notification: none had been sent up to 2026-12-31 01:22 UTC.
