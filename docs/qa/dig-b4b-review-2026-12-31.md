# DIG-b4b review: the morning's run

Contract: `docs/plans/DIG-b4-contract.md`, rows 14 to 24, 27 and 29 (row 10 again, for the run). Its text is the one the intent check passed (blob `9bf5b6bc`), unchanged by the build. Tier: data. Built 2026-12-31. **Not live, nothing sent, no key, no email to anyone. No migration.** Two independent reviews: 0 critical, 1 high, corrected the same day; see "The two reviews"; then a second and a third round, see "Round 2" and "Round 3". The later section counts where an older one differs.

## Builder's own checks
| What | Result |
|---|---|
| `tests/email/` | 92 of 92 (70 before b4b); **102 of 102 after the reviews, 103 of 103 after round 2, 106 of 106 after round 3** |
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
- **A start that breaks off after the last check's yes and before Send:** that morning is recorded as failed for everyone, nobody gets an email, and no alarm says so. Only the counts show it. Safe, but quiet. *Since the reviews the alarm `count` says so (M-b).*
- **A list that can't be deleted when nobody was handed over:** the run finishes, and step 3 of the next run deletes the list. It holds no text.
- **An old contact found at a reader's address that can't be deleted:** that reader fails that morning, and the contact stays for the daily check.
- **Readers not reached for lack of time** in a slow start are reported as failed, not tried again that day. *Since the reviews ten of them at most.*

## The two reviews
2026-12-31, two independent reviews of `5b0ec9ce`: **0 critical, 1 high, 4 medium, 2 low, and two points to write down.** Each was checked against the code first. No migration, no database function changed, no cell of the contract touched. New tests: `tests/email/failures.test.mjs` (10), and row 20 in `morning.test.mjs`.

| # | Finding | Right? | Now | Proof (fails on the old code) |
|---|---|---|---|---|
| **H1** High | Reports that keep failing: contacts pile up that Commons doesn't know, more than 20 trip the strangers limit, and the run stays in emptying for good | Yes. Played on the old code: 60 readers, 200 starts, still `emptying`, 60 contacts with text left, alarm `strangers` | Ten at a time, ten times a start, the time looked at before each. A failed report ends the hand-over of that start. **Over several starts:** a start that goes on with a run first counts the contacts at Resend that Commons doesn't know, if any was made in the last four hours. Those and answers lost in this start together: with fewer than ten to spare below 20, nobody else is handed over, those who are ready get theirs, and `count` is raised. So the run always finds and deletes its own | `H1`: one report fails, all fail, several bad starts, starts that die there, every answer of `POST /contacts` lost: 20 unknown at most, always `done`. On the real database too, below |
| **M-a** Medium | `jc_digest_run_give` is asked again after a lost answer, and drops a batch silently | Yes | Asked once. The loss can't be undone without a migration, because the database gives nobody twice; it is **ten readers instead of fifty**. The start ends and the next one goes on. They hear the day after, Weekly readers on their second try | `M-a`: 50 readers, 40 emails; every answer lost for a whole start: 40. `H1, M-a`: one fault at each of the calls of a morning with 25 readers, three ways: at least 15 emails, or the alarm |
| **M-b** Medium | A whole morning can fail without an alarm | Yes, all four ways | `count` when a language with ready readers ends "failed" without a hold or switch-off, and when the last check says no by `late` or `nobody` although somebody was handed over or still waiting | `M-b`, nine ways to lose a morning, with 8 and with 130 readers: one alarm each. `M-b: no alarm`: quiet mornings, holds, switch-offs, readers who turned it off or unsubscribed. That one passes on the old code, which never raised it; planted faults show that it bites |
| **M-c** Medium | Any other status is cancelled and called unknown, and the text is wiped, perhaps while still sending | Yes. A refused cancel counted as done, after an hour also for `queued` | The result is "unknown" only if Resend confirms the cancel. Refused or unanswered: asked again each minute, the text stays. **After five hours,** counted from the making of the run's lists (at least two hours after Send), given up: "unknown", alarm, cleared. `scheduled` is deleted like a draft, which Resend allows, and is "failed": it never went | `M-c`: a state nobody documents that can't be cancelled; a cancel answered 422, 500 or not at all, under a hold and after an hour; two with one name; the limit, a minute before and after. Row 20 |
| **M-d** Medium | A run that can't advance leaves text at Resend without limit and blocks deletions | Yes | A list of Broadcasts that can't be read: the same five hours. Can't the run's lists be read either, there is no date to count from: then 36 hours after midnight UTC of the run's day, which is 16:00 the next day in Abu Dhabi. Lists that can't be read no longer stop contacts being cleared; the run stays open for the lists. Deletions run although emptying broke off, except after a refusal. The key taken out in the middle: `DIG-b4-go-live.md` | `M-d`, two tests |
| **L1** Low | Lists compared with duplicates: one named twice hides one missing | Yes | Compared as sets | `Low: a list on which one is named twice` |
| **L2** Low | An old, unsubscribed contact found by address is made anew as subscribed | **Partly.** For a reader for whom Commons knows no contact this is what row 16's Check demands ("there and unsubscribed: the old one is deleted and a new one made"), and rightly: they confirmed with a code since, and Commons has made none since, so the mark is older than their yes. Skipping them would need a change to that cell | **Changed where row 16 says nothing:** Commons knew one, it is gone, and another is there unsubscribed. The mark may be newer than their yes: passed on, no email that morning. **Not changed for "none known".** *This correction didn't work: see round 2, 1* | `Low: Commons knew a contact`; row 16 unchanged |

**Resend's states of a Broadcast,** read 2026-12-31: `draft`, `scheduled`, `queued`, `sent`, `canceled` ([manage Broadcasts](https://resend.com/docs/dashboard/broadcasts/manage-broadcasts)). **There is no "sending":** being sent is `queued`. Only `queued` and `scheduled` can be cancelled; a cancelled `scheduled` one becomes a draft again, a `queued` one stops for those not yet sent to ([cancel](https://resend.com/docs/api-reference/broadcasts/cancel-broadcast)). Only drafts and scheduled ones can be deleted. Lists and contacts carry `created_at` ([segments](https://resend.com/docs/api-reference/segments/list-segments), [contacts](https://resend.com/docs/api-reference/contacts/list-contacts)). That a list or a contact has it at the real Resend is seen in b5.

### Checks after the corrections
| What | Result |
|---|---|
| `tests/email/` | 102 of 102 |
| The new tests against the old `run.ts` and `resend.ts` | 9 of the 10 in `failures.test.mjs` fail, and row 20. The tenth is "no alarm", see M-b |
| Planted faults, only for these corrections | 36 of 36 caught in the end. Two got through at first, asking for `give` twice and a refused cancel with two of one name; both tests were sharpened. A first round didn't count, its copy lacked files |
| `tests/push/` | 26 of 26 |
| Type check, strict (TypeScript 7.1.2; `run.ts`, `contacts.ts`, `codes.ts`) | No errors |
| `.claude/verify.sh` | Green |
| Row 23 on the real database, with two mornings more | `MORNING PASS`, below |
| Rehearsal with the SQL suite | Not run again: nothing under `supabase/commons/migrations/` or `tests/sql/*.sql` changed |

```
the morning: 2 starts, 45 readers, 43 emails, one unsubscribed (no reader any more, so not counted), one hand-over never answered and its contact deleted; run {"id":29,"day":"2026-12-31","sent":43,"stage":"done","failed":1,"nothing":0}
the day after: 2 starts, 1 emails (n8), nobody twice; errors 0
no report ever arrives: 3 starts, 0 emails, finished; alarms: count
one answer of jc_digest_run_give is lost: 3 starts, 34 emails, finished; alarms: none
stopped at 47 different calls of a morning: at most one email each, recorded as sent = emails out, always emptied
MORNING PASS
```
**Row 22 again:** 20 readers 97 calls, 2 starts; 100 readers 420 calls, 3 starts, 28 ms at most; 1,000 readers 4,111 calls, 13 starts, done after 14 minutes, 50 ms at most; 8 calls a second. The 55 calls more for 1,000 readers are the full list read by each start that goes on with the hand-over.

### Where the code now differs from the contract's text
*All three are in the contract since round 2 (Re-agreed 21 to 25), with rows 16 and 20.*
- Step 4: ten at a time, not 50; still 100 a start.
- Step 9 and the coordinator's narrow reading of rows 21 and 29: the full list is now also read by a start that goes on with a hand-over, to count only. Somebody else's contacts change nothing there unless at least one was made in the last four hours.
- Failure table, step 8, "more than 60 minutes … cancelled where possible, unknown": if the cancel is refused, up to five hours.

## Round 2
2026-12-31, of `8bffe453`. **Security: nothing open at medium or higher. Code: APPROVE, 0 critical, 0 high, 0 medium, 4 low.** The first two below were corrected; the other two are wording.

| # | Finding | From | Right? | Now | Proof (fails on `8bffe453`) |
|---|---|---|---|---|---|
| 1 | The "newer unsubscribe" of L2 is passed on by the id found at Resend. Commons doesn't know it, so nothing happens, and after the next daily check the reader is written to again | Both, each reproduced it | Yes. Played on the old code: the day after, n2 gets an email. **The pretend database had hidden it:** it did nothing for an unknown id either, but no test played a second morning, and it answered as if it had | Passed on by **the id Commons knows** (`r.contact`). `jc_private.digest_unsubscribe` finds the reader through it, and since that contact was made after they confirmed, `digest_stop` deletes their settings at once. **The marked contact** is then deleted at Resend, with address and text. Can't it be deleted, it is reported to Commons: its text is cleared the same morning and it goes on the list to delete. **Can't the wish be passed on,** the marked contact becomes that reader's, unsent: text cleared the same morning, and the daily check finds the mark on a contact it now knows, and turns them off. That is the other reviewer's proposal, kept as the second net | `Low: Commons knew a contact`, three ways, each with the daily check and a second morning. The same on the real database, below. The pretend database now follows the SQL: only a contact it has for somebody, made since they confirmed and before the list was read; anything else does nothing and answers 0 |
| 2 | On a start that goes on with a run, `strays()` can't read the list of contacts: the start ends, again each minute until 12:00, and readers who were ready lose their email | Code review | Yes: 230 readers, 100 ready, 0 emails | Somebody ready: nobody else is handed over, alarm `count`, on to the last check, and those who are ready get theirs. Tried three times, but only as long as the last check still fits into the same start; otherwise three answers of 8 seconds each would have used it up every time. The same for the list of values, which had the same fault. **Nobody ready:** there is nothing to save, so the next start tries again | `round 2: a start that goes on`: 500 and no answer in 8 seconds, both lists: 100 emails each; second try works: 230; nobody ready: tried until it works |
| 3 | The words of the alarm `count` ("the lists didn't match, nothing was sent") are often wrong now: it also comes when some emails did go out | Code review | Yes | **Open:** its own words, below | None yet |
| 4 | The Check cells of rows 16 and 20 no longer read literally | Code review | Yes | Corrected in the contract, Re-agreed 21 to 25 | The contract; a new intent check |

**For `jc-push-send`:** the alarm `count` needs words of its own the next time that function changes, and before the digest is switched on for residents. Also in `DIG-b-plan.md`, b5.

**The contract:** the Check cells of rows 16 and 20 corrected, five lines under "Re-agreed" (21 to 25), all **the coordinator's decision, not Zeeshan's**; the three differences above are in its text; the Pass/Fail cells of b4b are filled in. Open there: row 19 for two communities in one time zone, row 24 for GitHub's run, row 27.

### Checks after round 2
| What | Result |
|---|---|
| `tests/email/` | 103 of 103 |
| The two tests above against `run.ts` and `resend.ts` of `8bffe453` | Both fail, everything else passes |
| Planted faults, both rounds of corrections | 46 of 46 caught in the end. Three got through at first (the reader's own wish counted as a failure, two about the time left for the last check); the tests were sharpened, and the time limit was made tighter |
| `tests/push/` | 26 of 26 |
| Type check, strict | No errors |
| `.claude/verify.sh` | Green |
| `measure.mjs` | The same calls and starts as after round 1 |
| Row 23 on the real database, with the marked contact both ways | `MORNING PASS`, below. A first run failed on the probe's own side: it handed `jc_digest_checked` its list in the wrong type, so the daily check had never worked in it. Corrected, and it now checks that it did |

```
the morning: 2 starts, 45 readers, 43 emails, one unsubscribed (no reader any more, so not counted), one hand-over never answered and its contact deleted; run {"id":29,"day":"2026-12-31","sent":43,"stage":"done","failed":1,"nothing":0}
the day after: 2 starts, 1 emails (n8), nobody twice; errors 0
no report ever arrives: 3 starts, 0 emails, finished; alarms: count
one answer of jc_digest_run_give is lost: 3 starts, 34 emails, finished; alarms: none
n1, unsubscribed on a contact Commons doesn't know: 43 emails; off at once; contact and text gone
n3, unsubscribed on a contact Commons doesn't know: 42 emails; not passed on that morning, off after the daily check; contact and text gone
stopped at 47 different calls of a morning: at most one email each, recorded as sent = emails out, always emptied
MORNING PASS
```

## Round 3
2026-12-31, of `b48c5007`. **APPROVE: 0 critical, 0 high, 1 medium, 2 low.** The correction of the unsubscribe (round 2, 1) is confirmed. The first two are in `soon()`, the count of unknown contacts when somebody is ready already; the reviewer reproduced both.

| # | Finding | Right? | Now | Proof (fails on `b48c5007`) |
|---|---|---|---|---|
| 1 Medium | The time kept free for a second try also stops the first one. A start that gets to the count after 14 seconds never tries, and gives up everybody not handed over, with an alarm, although nothing failed | Yes: 230 readers, second start 15 seconds late, 100 emails | The first try is always made; the margin holds for the next ones. **If the first try fails and has used up the time of the last check,** nobody is given up and no alarm raised: the next start tries again. A start that arrives after 28 seconds takes its time and goes on handing over | `round 3: a start that gets to the count late`: 13 to 40 seconds late, 230 emails each; fails late and the check doesn't fit: nobody given up, 230; fails late and it fits: 100 in the same start |
| 2 Low | A list of contacts of many slow pages (ten of 3.2 seconds) uses up every start; the last check is never reached, and nobody gets an email | Yes | No further page is asked for if, at the pace of the slowest so far, it would come after 28 seconds. **Not a fixed 20 seconds:** a late start with quick pages would then give people up for nothing. So the check still fits, and those who are ready get theirs | `round 3: a list of contacts of many slow pages`: 1 second a page 230 emails, also when it is too late for the check anyway; 3.2 and 7 seconds, also after a late beginning: 100, in the same start |
| 3 Low | The words of the alarm `count` | Known, round 2, 3 | **Open,** due before residents get the digest (contract; `DIG-b-plan.md`, b5) | None yet |

**Both together, no start lost every minute until 12:00:** with every start late *and* every count failing, 1 alone would try again each minute until 12:00. So once the lists are an hour old, a start in which the check wouldn't fit after a failed try gives up the count, and those who are ready get theirs (`round 3: every start is late`, 22.5, 27 and 29 seconds). An ordinary run of 1,000 readers takes 14 minutes, and a hold ends a hand-over, so an hour means that something is broken. **What stays:** if every start takes 30 seconds or more before it even gets to the count, the last check never fits. Then nobody gets an email that morning and the owner is told at 12:00. That is the limit of 30 seconds for the last check, not the count.

**Rule 7 in the contract** has one sentence more, for the start in which the check no longer fits.

**Seen by reading, not built (reviewer):** a wish can still be missed if two rare things come together: Resend gives the same address a contact with a new id, **and** the start dies between reading the mark on it and recording it with Commons. The marked contact may then be gone without Commons having heard of it, and that reader could be written to again.

**The intent check of the contract** (blob `b5aa9cf6`) answered FIX, on wording. Corrected: row 19 says in its cell that two gaps are not met, with a fixed point for each; rows 16 and 20, Re-agreed 22 and 25 and "What is kept" name every limit; the questions for Zeeshan no longer say "none". No Check got weaker.

### Checks after round 3
| What | Result |
|---|---|
| `tests/email/` | 106 of 106 |
| The three new tests against `run.ts` and `resend.ts` of `b48c5007` | All three fail, the other 11 in the file pass |
| The reviewer's own probes | 15 seconds late: 230 emails (before: 100). Pages of 3.2 seconds: 100 (before: none) |
| Planted faults, all rounds of corrections | 55 of 55 caught in the end. Five got through at first, all in the new code: one hid behind a test that finished the run with quick starts; the three tests were sharpened. One round didn't count: another lane had overwritten the copy |
| `tests/push/` | 26 of 26 |
| Type check, strict | No errors |
| `.claude/verify.sh` | Green |
| `measure.mjs` | The same calls and starts as before |
| Row 23 on the real database | `MORNING PASS`, the same lines as after round 2. **A first run failed on the probe's own side:** readers are handed over in a random order, and whoever is in the ten whose answer is lost has no contact afterwards; the next part needs n1 and n3 to have one. So it failed by chance, about four times in ten. A good morning in between now gives everybody one |

### Round 4: code review of `fb782711` (difference from `b48c5007`)
**APPROVE: 0 critical, 0 high, 0 medium, 2 low.** The email tests, 106 of 106, were run again by the reviewer and by the coordinator. All three new tests fail on the old code; the reviewer's ten planted faults were caught.

| Finding | What was done |
|---|---|
| 1 Low, reproduced: **a run more than an hour old** (an outage, say) **and one start that is 14 to 22 seconds late: the count isn't tried, and everybody not yet handed over gets nothing that morning.** 230 readers, 100 handed over, 70 minutes of outage, 15 seconds late: 100 emails instead of 230, and the alarm `count`. So "the first try is always made" holds for the first hour only | **Deferred to b5** (`DIG-b-plan.md`), before residents get the digest. The reviewer's fix, one line: skip only if a single unanswered call would already cost the check |
| 2 Low: the words of the alarm `count` | As above: due before residents get the digest |

Seen by the reviewer, very narrow: Resend's list of lists without a readable date, every start late and every count failing: nobody gets an email. So b5 checks that the real list has `created_at`. And a run that begins after 11:00 whose last start before 12:00 is late and fails its count: nobody gets one.

**The intent check of the contract** (blob `f713801f`) answered PASS. Not blocking, for the contract's next edit: Re-agreed 24 doesn't name its price (when the count is in doubt, readers not yet handed over get nothing that morning), nor the sentence rule 7 gained.

**Closeout for RMV + WFA:** the results of the older contracts' open rows are in `rmv-wfa-app-review-2026-12-31.md`, "Live", and not in those contracts: a merged contract isn't edited in a later pull request.

### Live step (row 27), 2026-12-31
| Step | Result |
|---|---|
| Before | `COMPARISON PASS`: 2473 the same, 26 known, 0 unexplained. 0 communities on, held `by_hand`, 0 readers, 0 contacts, no key; 0 runs, 0 untold alarms, 20 jobs, 110 migrations, never called |
| GitHub | All checks of #285 green on `68b539dd`, `email-tests` among them |
| Deployed | `jc-email-send` version 3, 06:15 UTC, `verify_jwt` off, seven files, with the Supabase command line instead of the connector |
| A call without the number | `{"error":"forbidden"}` 403 |
| Read back | Downloaded again: all seven files the same as on the branch |
| Ten minutes | 10 runs of the minute job, 0 failed; `called_last`, `lease` and `check_since` empty: 0 web calls. 0 new alarms, 0 told |
| After | `COMPARISON PASS`, the same numbers; the five counts as before; 110 migrations, 20 jobs |
| Row 26 of b4a | The first ordinary notification after 03:27:02 UTC: `event_todo`, sent 05:36:04 UTC, no error |

### Open, on purpose not built
**Both are "not met" in the contract's row 19 since round 3. Each is closed with a test, or accepted by Zeeshan in their own words: 1 before the digest is switched on in a second community in the same time zone, 2 before it is switched on for residents.**

1. **Two communities in one time zone, one of them switched off after the last check: its emails still go out.** One run serves every community of a time zone. After the check the run looks only at `why` from `jc_digest_run_open`, which is `off` only when **no** community of that time zone is on (`jc_private.digest_run_why`). The other one's readers were marked ready by the check and stay on the list. Just before Send, and while Resend is sending, nothing notices. **Row 19 reads as if it did** ("A hold or switch between step 5 and Send: nothing is sent. While Resend is sending: cancelled"), and its test has one community. How long: the seconds between check and Send, and then as long as Resend sends. With one community on, or all switched off, row 19 holds. **To close it:** `jc_digest_run_open` would have to leave out of `ready` whoever isn't wanted any more, a migration, or the row would have to say "the last community". It matters once a second community in the same time zone is on.
2. **Deleting an account has the same few seconds.** Between the last check and Send the contact is still on the list, with its text, and the email can go to somebody whose account has just been deleted. It is the window accepted for Off by one reader in row 19, but nobody has been asked about it for a deleted account. The contact itself is deleted afterwards, as always.

### What stays quiet, or can't be told apart without a migration
- A start that dies between the last check's **no** and the alarm: the next one can't see why the run is emptying.
- Every digest fails to be **built in the database**: `jc_digest_run_give` counts them as failed and hands over nobody, which looks like a quiet morning. Only `failed` in `jc_digest_runs` shows it.
- A possible false alarm: a run over several starts, nobody ready at the end, and all who had been handed over had turned it off themselves.
- More than ten contacts of somebody else at Resend, unknown to Commons, plus the first bad start of a run can still pass 20. Then a person has to look, as rule 6 has it. The daily check normally leaves none.
- After five hours without an answer the text is cleared although Resend might still send: such an email would be empty. The alarm says so.
- Resend refuses us while a run is sending: everyone is held and the owner told, but the text stays until the refusal is over.

## What was looked up
Resend's docs, 2026-12-31, generic questions only: the states of a Broadcast, cancelling (only queued or scheduled), deleting (only draft or scheduled), Send without protection against being pressed twice, creating a contact with text, name and list in one call, the full list (has the last name, not the values), clearing with `null`, 100 a page. **Not known until b5:** what the real Resend does with the last-name field when an address already has a contact (K4), and whether its unsubscribe page shows a name.

## Evaluator — DIG-b4, round 1 (final), 2026-12-31, HEAD 67a3e008, contract 1abbc56d
Repo: the worktree of `feat/dig-b4b-run`

The agreed version I compared against is the one in the commit that added the contract (`249ad6e6`). Rows 1 to 13, 25, 26 and 28 are b4a; it is already merged, and their Check and Proof cells are unchanged from `origin/main`. The contract's Proof cells name `run.test.mjs` for the b4b rows, but the tests are in `morning`, `stops`, `failures` and `run.test.mjs`. I judged the cases described, not the file name.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | No key: nothing is called | PASS | Rehearsal on the throwaway copy: `REHEARSAL PASS`, 9,669 checks in 96 files. `s93` K10 and K11 are in it. |
| 2 | With the key, called only when there is work | HUMAN | weaker re-agreement: after a refusal it now calls once an hour, not each minute; new proof: PASS (`s93`, `s92` in the rehearsal). |
| 3 | One at a time (lease) | PASS | `run.test.mjs` 14/14, including "row 3: two starts at once"; `s93` K20 to K29. Two real sessions are untested, as the Proof itself says. |
| 4 | Codes work as before | PASS | `codes.test.mjs` 11/11. The branch changed only the import list and added one assertion there (Re-agreed 4). `run.test.mjs` row 4 is green. |
| 5 | Deletions | HUMAN | weaker re-agreement: "never during a run" became "yes while it empties"; other parts are tighter. New proof: PASS (`run.test.mjs` row 5; `s93` K12, K43, K75, K76). |
| 6 | Off and on again | HUMAN | weaker re-agreement: after a community is switched off and on, the old contact now stays instead of going first; new proof: PASS (`s93` K30 to K38; `morning` row 16; probe). |
| 7 | Daily check | HUMAN | weaker re-agreement: an unsubscribe mark no longer has to be on the wanted contact, so more people can be turned off; other parts are tighter. New proof: PASS (`run.test.mjs` rows 7; `s93`). |
| 8 | The owner is told | HUMAN | weaker re-agreement: `check` is silent while the daily check is off by design, and `twice` comes once per check; other parts are tighter. New proof: PASS (`run.test.mjs` row 8; `s93` K80 to K98). |
| 9 | 950 places | PASS | `s93` K100 to K105 in the rehearsal. |
| 10 | A refusal in any call holds everyone | PASS | `codes` row 10, `run` row 10, and `morning` "row 10, the run": a 401 and a 403 at every Resend call. |
| 11 | What the owner reads | PASS | `push.test.mjs` 26/26, including "DIG-b4 row 11". Tighter re-agreement. |
| 12 | Restore steps | HUMAN | weaker re-agreement: "hold first" became key out first, then hold; the rest demands more. New proof: PASS (steps read in `docs/rehearsals.md`; `s93` K70 to K73, K78, K120 to K124). |
| 13 | Nothing else changes | HUMAN | weaker re-agreement: six older functions change instead of the three first named. New proof: rehearsal PASS (9,669 checks). I did not repeat the undo comparison or the before/after fingerprint. The branch touches no migration. |
| 14 | Everyone gets their own text | PASS | `morning.test.mjs` 14/14. 50 readers in three shuffled orders, all 31 values compared. A planted wrong-text fault was caught. |
| 15 | Read back before it counts | PASS | `morning` row 15, six kinds of alteration. A planted fault was caught. Tighter re-agreement. |
| 16 | Every kind of contact | HUMAN | weaker re-agreement: in one case (known contact gone, another there unsubscribed) the reader is now turned off and gets no email, where the agreed row made a new contact. New proof: PASS (`morning` row 16; `failures` "Commons knew a contact"; probe n1 and n3). |
| 17 | Only those Commons names | PASS | `morning` row 17 (too many, missing, swapped, wrong language); `failures`, one named twice. A planted fault was caught. |
| 18 | At most one email, wherever it stops | PASS | `stops.test.mjs` 7/7: three ways at each of 89 calls, plus 600 mornings with two faults. A planted "later start sends a draft" was caught. |
| 19 | A stop is a stop | FAIL | The Check says a switch between step 5 and Send means nothing is sent, and while sending it is cancelled. **Not true with two communities in one time zone.** `jc_private.digest_run_why` says `off` only when no community in that time zone is on, and `run.ts` checks nothing else before Send. The contract admits this ("Not met in full"). The test passes but covers one community only. The Check cell was also changed with no Re-agreed line for #19. |
| 20 | Waiting | HUMAN | weaker re-agreement: at 60 minutes the agreed row recorded "unknown"; now it waits for a confirmed cancel. Readers' text can stay at Resend 5 hours, or until 36 hours after midnight UTC of the run's day. New proof: PASS (`morning` row 20; `failures` M-c, M-d). |
| 21 | Emptied afterwards, always | PASS | The four row 21 tests in `morning`; `failures` H1 and M-d. Two planted faults were caught (stranger limit, own run mark). Tighter re-agreement. The 20-stranger rule applies only on mornings with an unanswered hand-over, as the contract's step 9 says. |
| 22 | It fits | PASS | `measure.mjs`: 100 readers 34 ms at most in one start, 420 calls; 1,000 readers 4,111 calls, 13 starts, 14 minutes, 56 ms; 8 calls a second at most. Idle probe: `digest_work()` averages 57.8 ms, limit 200 ms. Tighter re-agreement. |
| 23 | One morning on the real database | PASS | `digb4_morning.mjs`: "45 readers, 43 emails", "the day after … nobody twice", `MORNING PASS`. The Check grew. Re-agreed 2 names row 23 for the off-and-on case, but no line mentions the added unanswered hand-over. |
| 24 | Nothing readable stays behind | PASS | Every start in the tests searches what is said. CI `email-tests`, run 52914182847: success, 106 pass, 0 fail, 0 skipped, on `68b539dd`, an ancestor of HEAD with only `docs/` changed since. Reviews in `docs/qa/dig-b4b-review-2026-12-31.md`: 0 critical, 0 high open; code review recorded on `fb782711`. Limit: the last security review was on `8bffe453`; 58 changed lines in `run.ts` and `resend.ts` came later and had only code review. |
| 25 | b4a live, nothing moved | HUMAN | Needs the live database: the counts, 20 jobs, hold on, no key. The Re-agreed line for 108 migrations is equivalent. |
| 26 | b4a's functions answer | HUMAN | Needs live: the 403s, the read-back, the job log, and the ordinary notification reported at 05:36:04 UTC. |
| 27 | b4b live, still can't send | FAIL | contract rewritten without agreement: "No migration: their number is the same before and after" was added with no Re-agreed line for #27. It makes the row stricter, but the rule has no exception. The rest needs live access, so it would then be HUMAN. |
| 28 | Brake on deleting strangers | PASS | `run.test.mjs` "far more strangers"; `s93` K69b, K77, K79; the run's side is in row 21. |
| 29 | One failure doesn't block the others | PASS | `run.test.mjs` row 29: first, middle, last and all of 5 fail. One older expected log line changed to match this row; what is and isn't deleted is still asserted. |

PASS 16 · FAIL 2 · DEFERRED 0 · HUMAN 11 · CI-LATER 0 → NOT READY

**What would have to be true for the FAILs to pass**
- **Row 19:** a switched-off community's readers get nothing after the last check even while another community in the same time zone is on, shown by a test. Otherwise the row is re-agreed; that would be weaker, so only Zeeshan can accept it. The contract lists a deleted account in those seconds as a second gap.
- **Row 27:** a Re-agreed line names #27. Its live results then still need Zeeshan's acceptance.

**What Zeeshan must decide**
- **New in this PR:** the weaker rows 16 and 20, and row 19's gap.
- **Already merged with b4a:** rows 2, 5, 6, 7, 8, 12 and 13. The b4a review file records his "Accept" for all of these except row 5. I can't verify that, so they stay HUMAN.
- **Live results:** rows 25 and 26, and row 27 once its line exists.

**Other facts**
- HEAD `67a3e008` is not pushed. PR #285 is still at `68b539dd`; the difference is `docs/` only.
- Intent check: the branch adds no contract, so none is required. The latest PASS on record is for blob `f713801f`, not the current `1abbc56d`.

Proofs run (each once, one at a time):
- `node --test` on `run`, `morning`, `stops`, `failures` and `codes.test.mjs` in `tests/email`, then `push.test.mjs` in `tests/push`
- `node tests/email/measure.mjs`
- `tests/sql/rehearse.sh supabase/commons/migrations/20261231110000_digb4_sender.sql`, on the Mac mini's throwaway copy
- `node tests/sql/probes/digb4_morning.mjs`, then the same with `idle`
- Nine planted faults in a scratch copy outside the repo, all caught; the untouched copy passed

CI checks read: `email-tests`, run 52914182847, 106 pass, 0 fail. The other PR checks showed success on `68b539dd`.
The repo was not changed.
Possible flakes: none
Re-agreed rows (the contract attributes all to the coordinator): #2, #5, #6, #7, #8, #12, #13, #16, #20 weaker (HUMAN) · #11, #15, #21, #22, #28, #29 tighter · #23 tighter, named only in the text of line 2 · #25 equivalent · #19 and #27 changed with no line
Disputes: none

(Word for word, except the local path. Its verdict line is under "Merge evidence".)

### What was done with it
| Row | Done |
|---|---|
| 19 | Correct, and known: the two gaps under "Open, on purpose not built". Nothing was changed to make it pass. **For Zeeshan: accept merging with the gaps open, or not.** While the digest is off everywhere, nobody can be affected |
| 27 | The missing line is in the contract now, Re-agreed 26. Only the record was missing: the live results are above |
| 2, 5 to 8, 12, 13, 16, 20 | Less strict than first agreed, each with its reason under "Re-agreed". For Zeeshan |
| 25, 26 | Live results, read by the coordinator |
| 24 | The last security review read `8bffe453`; the 58 lines after it had the code review only. To be read again with b5, before the first real email |

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=67a3e0081552c74be05a845dafcb43d84b789bec contract=1abbc56d
CODE-REVIEW: critical=0 high=0 head=fb7827119aede9e0d09dc86d8bf9a76432ea6485
