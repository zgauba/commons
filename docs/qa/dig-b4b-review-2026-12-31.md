# DIG-b4b review: the morning's run

Contract: `docs/plans/DIG-b4-contract.md`, rows 14 to 24, 27 and 29 (row 10 again, for the run). Its text is the one the intent check passed (blob `9bf5b6bc`), unchanged by the build. Tier: data. Built 2026-12-31. **Not live, nothing sent, no key, no email to anyone. No migration.** Code and security reviews: not done yet.

## Builder's own checks
| What | Result |
|---|---|
| `tests/email/` | 92 of 92 (70 before b4b) |
| `tests/push/` | 26 of 26, unchanged |
| Type check, strict (`run.ts`, `contacts.ts`, `codes.ts`) | No errors |
| `.claude/verify.sh` | Green |
| Rehearsal on the copy, `20261231110000` under test | `REHEARSAL PASS`, 9,303 checks in 94 files, as before: b4b changes nothing in the database |
| Row 23, the real `run.ts` with the real database functions | `MORNING PASS`, below |
| Planted faults | 59 of 59 caught, below |

Row 18 plays a small morning again and again: stopped just before or just after each call, each answer lost, and 600 mornings with two faults drawn from a fixed seed.

## Row 23: a morning on the real database
`node tests/sql/probes/digb4_morning.mjs`, on a throwaway copy, under the lock. Only Resend is pretended. The function is called the real way: `digest_watch()` and `digest_minute()` decide, and the single-use number is taken from their call. Known, gone, unknown, already there, and unsubscribed readers are all in it, one hand-over whose answer never came, and one reader off and on again whose contact gets its old id back.
```
held: 0 calls of the function
the morning: 2 starts, 45 readers, 43 emails, one unsubscribed (no reader any more, so not counted), one hand-over never answered and its contact deleted; run {"id":29,"day":"2026-12-31","sent":43,"stage":"done","failed":1,"nothing":0}
the day after: 2 starts, 1 emails (n8), nobody twice; errors 0
stopped at 47 different calls of a morning: at most one email each, recorded as sent = emails out, always emptied
MORNING PASS
```
n8 is the reader whose hand-over was lost on the first day: they get their news a day later, everybody else has nothing new. **It corrected the pretend database once:** whoever unsubscribed is no reader any more and isn't counted as failed; the pretend one counted them.

## Row 22: does it fit
The contract's cell is filled in when the rows are closed; the numbers stand here until then. `node tests/email/measure.mjs`, every call taking 10 ms:

| Readers | Emails | Starts | Calls of Resend | Done after | Most calls in a second | Most computing time in one start |
|---|---|---|---|---|---|---|
| 20 | 20 | 2 | 97 | 2 minutes | 8 | 6 ms (43 ms the first time) |
| 100 | 100 | 3 | 419 | 3 minutes | 8 | 28 ms |
| 1,000 | 1,000 | 13 | 4,056 | 14 minutes | 8 | 49 ms |

Target: under 1 second for 100 readers. The computing time includes the pretend Resend and database, so the run itself takes less. The real number shows only live.

**The cost of a minute with nothing to do,** 12 times each on the copy (`node tests/sql/probes/digb4_morning.mjs idle`), target under 200 ms:

| Contacts | `digest_work()`, average | slowest | `jc_digest_contacts_due(100)`, average |
|---|---|---|---|
| 1,000 wanted, nothing to delete | 58 ms | 62 ms | 115 ms |
| 1,000 wanted, 1,000 to delete, all in their ten minutes' pause | 58 ms | 62 ms | 118 ms |
| 1,000 wanted, 1,000 to delete, due | 58 ms | 58 ms | 121 ms |
| Community switched off: 2,000 to delete, due | 0.1 ms | 0.2 ms | 15 ms |
| The same, all in their pause | 0.2 ms | 0.4 ms | 8 ms |

Many contacts waiting to be deleted add nothing. What costs is looking whether each of the 1,000 wanted ones is still wanted. The last column runs only in a start that deletes.

## Planted faults
Each alone, in a copy of the code; all of `tests/email/` run each time; the untouched copy passes. 59 of 59 caught in the end. **In the first good round 8 got through, and each has a test now** (marked *). An earlier round didn't count: the copy lacked files, so the untouched one failed too.

- **Send:** repeated after a lost answer · a found draft sent by a later start · without the last check's yes · the hold not looked at before Send · the draft left there after a hold* · 12:00 stopping a run after its check · the last check too late in a start*
- **Lists:** compared by number only* · not compared · a stranger not taken off · two of one name used · old runs' lists left · Resend's own list deleted · languages mixed
- **Hand-over:** text not read back · mark not read back · "" instead of null · an address written · another address on the contact not noticed before writing* · an unsubscribed contact written to · their unsubscribe not passed on · "unsubscribed: false" written · an old contact not deleted first · its deletion not reported before the new one · a failed report ignored · a lost answer reported as "failed" · values not made · handed over although held · no time limit · answers reported 50 at a time*
- **Waiting:** a hold not cancelling · never given up · cancelled counted as failed · two of one name counted as sent · Weekly's result not recorded
- **Emptying:** a failed one reported as done · a list left behind · reported before the full list was read · the full list not read · the count of what is left ignored · passed over with text, without a mark, with this run's mark, without trying to delete* · the switch without effect · the switch off and still passed over · strangers: no limit, the limit on every morning, no alarm, finished all the same
- **The rest:** the time looked at before the wait · no pause between calls · calls after a refusal · row 29, two ways · the daily check beside an open run · the lease not handed back · `index.ts` without the run* · an address in a log line*

**One real fault found while measuring, corrected:** the 100 seconds were looked at before the pause between two calls, so a call could begin up to 0.125 seconds late. Now after the pause; the test has 1,000 readers.

## How rows 21 and 29 were read
**The narrow reading, and only that one** (coordinator, 2026-12-31): the full list is read, and the limit of 20 strangers applies, only on a morning with at least one hand-over that was never answered. A morning on which every hand-over was answered finishes, also with 21 or more strangers at Resend; the daily check reports those. Tests: 1, 21 and 300 strangers, with and without a hand-over that failed but was answered. The wider reading would need Zeeshan's answer.

## Re-agreed 17 to 20
**Decided by the coordinator, not by Zeeshan:** 17 and 18 (row 21), 19 (rows 15 and 22) and 20 (row 29, new), as they stand in the contract. Zeeshan's "Accept" of 2026-12-31 covers rows 2, 6, 7, 8, 12, 13 and b4a's live step, and none of these.

## Departures from the contract's list of files
- **Tests in three files, not one.** The contract names `run.test.mjs` for every row. Rows 14 to 17, 19 to 22 and 24 are in `morning.test.mjs`, row 18 in `stops.test.mjs`, row 29 in `run.test.mjs`, so that they run side by side; `morning.mjs` holds the pretend Resend and database for both. `node --test` runs all of them, in CI too.
- **`tests/email/measure.mjs`** (row 22) and **`tests/sql/probes/digb4_morning.mjs`** (rows 22 and 23), both by hand, never in CI.
- **`resend.ts` took over the pacing** and what the daily check and the run share. The daily check does what it did, apart from row 29.
- **A log line of row 5's test changed** with row 29: `an unsubscribe could not be passed on`. What is and isn't deleted is asserted as before.
- **The switch `MARKS` in `run.ts`** (coordinator): `false` = the run mark is neither written nor read back, and nothing is passed over. When to use it: `DIG-b4-go-live.md`, "For b5: with K4".

## For the reviewers to look at
- **A start that breaks off after the last check's yes and before Send:** that morning is recorded as failed for everyone, nobody gets an email, and no alarm says so. Only the counts show it. Safe, but quiet.
- **A list that can't be deleted when nobody was handed over:** the run finishes, and step 3 of the next run deletes the list. It holds no text.
- **An old contact found at a reader's address that can't be deleted:** that reader fails that morning, and the contact stays for the daily check.
- **Readers not reached for lack of time** in a slow start are reported as failed, not tried again that day.

## What was looked up
Resend's docs, 2026-12-31, generic questions only: the states of a Broadcast, cancelling (only queued or scheduled), deleting (only draft or scheduled), Send without protection against being pressed twice, creating a contact with text, name and list in one call, the full list (has the last name, not the values), clearing with `null`, 100 a page. **Not known until b5:** what the real Resend does with the last-name field when an address already has a contact (K4), and whether its unsubscribe page shows a name.
