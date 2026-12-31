# DIG-b5, part 1 review: closing the two gaps before Send

Contract: `docs/plans/DIG-b5-gaps-contract.md`, blob `8189a335`, unchanged since its first commit. Tier: data. Built 2026-12-31. **Live since 2026-12-31 and off: nothing sent, no key, Resend's service never called.** Three reviews of `2117a533` approve it; what they found is dealt with below, "The three reviews".

## Agreement
- **Intent check:** first ASK, on one question: a community is switched off while its emails are already going out, and another one shares that send. Then PASS for the same blob (2026-12-31 08:22 UTC).
- **Zeeshan's answer,** in the question box, 2026-12-31 08:21 UTC, to stopping the send when a community is switched off partway and building it that way: **"Stop it, go ahead (Recommended)"**. It replaces the earlier recommendation in `DIG-b4-contract.md`, "Questions for Zeeshan", 2 (let it finish), which had not been answered.
- Resend's pages on sending, cancelling and managing Broadcasts, and on listing segments, read 2026-12-31: only `queued` or `scheduled` can be cancelled; what has gone stays gone; **none of the four says when the recipients of a Broadcast are fixed,** or what becomes of a contact removed after Send.

## The rows (the contract's cells stay as they passed the check; the results stand here)
| # | Result | Proof |
|---|---|---|
| 1 | Pass | `morning.test.mjs` "b5 row 1": three ways to share out 12 readers, both ways Resend may fix who gets it, switched off before every call from the last check to the second Send. `s98` N10 to N22 |
| 2 | Pass | `morning.test.mjs` "b5 row 2"; `s98` N50 to N54 |
| 3 | Pass | `morning.test.mjs` "b5 row 3", two tests: deleted, Off, paused, Daily to Weekly, before every call, both ways Resend may fix who gets it; the old draft deleted before a new one is made. `s98` N40 to N46. The waiting: row 6 |
| 4 | Pass | `stops.test.mjs` "b5 row 4", three ways at every call, two mornings, both ways Resend may fix who gets it; `failures.test.mjs` "b5 row 4", four tests, and "everybody leaves" |
| 5 | Pass | `failures.test.mjs` "b5 row 5", two tests |
| 6 | Pass | `MORNING PASS`, below |
| 7 | Pass | `push.test.mjs`, 26 of 26 |
| 8 | Pass for what can be shown without a key | `DIG-b5-gaps-go-live.md`, "The day of the key"; `failures.test.mjs` "b5 row 8". The look itself is on the day of the key |
| 9 | Pass. Reviews: 0 critical, 0 high; the 58 lines read, 0 findings | `REHEARSAL PASS`; undo identical; old program with the new database: it ignores the new answer (nothing else in the answer changed); new program without the function: "no answer, or a database without the function", nothing sent |
| 10 | Pass | "Live", below |

## Builder's own checks
| What | Result |
|---|---|
| Rehearsal on the copy, `20261231150000` under test | `REHEARSAL PASS`, **9,710 checks** in 97 files (9,669 before) |
| Undo | The copy's whole structure before the migration and after the undo: identical |
| `tests/email/` | **121 of 121** (106 before) |
| `tests/push/` | 26 of 26 |
| Type check, strict (TypeScript 7.1.2; `run.ts`, `contacts.ts`, `codes.ts`) | No errors |
| `.claude/verify.sh` | Green |
| `measure.mjs` | Resend calls: 98, 420, 4,103 (97, 420, 4,111 before): one look for leftover drafts while emptying, and the values no longer read again by each later start. The same number of starts |

**Fail on the code of `main`** (`run.ts` and `push.ts`), 15 tests: b5 row 1 · row 2 · row 3, two · row 4, seven (three in `stops`, four in `failures`) · row 5, the first · "everybody leaves" · b4's row 19, whose last part now expects no email after Off · b4's "round 2", which now expects 230 emails, not 100, when only the values can't be read · in `push.test.mjs`, the words of every alarm. `s98` needs the new function, so it can't run without it. Row 8's test passes on both: the date was read rightly already.

Row 5's second test passes on `main`: it guards against what this change had broken itself (finding 1).

**Planted faults:** before the reviews 15, 13 caught; the two that got through change nothing a reader or the record could notice (after a hold the other language is asked about too, and gets the same no; an answer without a list is taken as "nobody", which doesn't send either). After the fixes 18 in the changed parts, all caught; two of them only after a test was added for each.

## Row 6: the real program with the real database
`node tests/sql/probes/digb4_morning.mjs`, on a throwaway copy; only Resend is pretended, for these new parts at its strictest: who gets a Broadcast is fixed when the draft is made, and a list in use can't be deleted. Run again after the fixes, with the rehearsal and the undo. Its older parts print what they did for b4b. New:
```
a community switched off after the last check, before Send: 29 emails to the other one, 0 of 13 to it, neither sent nor failed; its next digest covers this morning
a community switched off while Resend is sending: both languages cancelled, 2 had gone, all 42 recorded as "unknown", the owner told
an account whose deletion had begun, in another session, but wasn't finished: waited for, 41 emails, none to it
an account whose deletion had begun, in another session, by the person in the app (jc_account_delete), but wasn't finished: waited for, 40 emails, none to it
a deletion that takes 9 seconds: 15 emails, none to it, the owner told
MORNING PASS
```
**It led to one improvement:** at first the long deletion cost both languages their email. Now a language that breaks off doesn't take the other one with it, unless the time of the whole start is used up (below).

## Where it differs from the contract
- **`DIG-b5-gaps-shared-changes.md`,** not `DIG-b5-shared-changes.md` (coordinator).
- **Row 3's "a deletion that has begun but isn't finished is waited for" holds more narrowly than it reads:**
  - only a deletion that has **reached the sign-in row** is waited for. In the app that is the last step of `jc_account_delete`; one that is still giving up the home counts as not begun;
  - **a pause or a switch-off that isn't committed yet isn't waited for:** it counts as not yet made;
  - 3 seconds at most for each lock, asked twice. **A deletion stuck for longer loses that language for that morning:** nothing is sent in it, `count`.
- **Row 4's draft:** the contract has one draft and takes people off its list. Now a draft made before somebody was taken off is deleted and a new one made (finding 2). Stricter, same five rounds.
- **`s85` and `MIN_CHECKS` are changed directly:** not on the list of protected files, and named under the contract's "Files".

## The three reviews
Of `2117a533`, critical / high / medium / low. The findings are as the coordinator passed them on; which reviewer raised which wasn't passed on.

| Review | Count | Verdict |
|---|---|---|
| Database | 0 / 0 / 0 / 4 | Approved |
| Security | 0 / 0 / 1 / 1, and 0 on the 58 lines of b4b | Approved |
| Code | 0 / 0 / 2 / 5 | Approved |

| # | Finding | What was done |
|---|---|---|
| 1 | Row 5 broken in part: a late start made two calls, and with the second never answered no start got to the last check. 230 readers, 100 ready, every start late: 0 emails, 100 on `main` | **Fixed.** Seen again first: 0 emails, still handing over after 30 starts, for 15 s late with a 7.5 s call, 19 with 3.5, 21 with 1.5, and also at 21.9 s with no slow call at all. The values aren't read again there: somebody is ready only after a hand-over, and the run's first hand-over came after they had been read in full, or the start had ended. Half a second is kept free for the small calls. Now 100 in all of them, in the first start after the hour. Test: "b5 row 5: every start late", 16 cases |
| 2 | Sent only the right people if Resend fixes the recipients at Send | **Fixed.** Whenever somebody is taken off, the draft is deleted first, then the list changed and read again, a new draft made, Commons asked again. The old one can't be deleted: no new one, no Send. The pretend Resend can now fix them when the draft is made; that way the code before gave a leaver the email. It also refuses to let a second Broadcast with one name pass unnoticed |
| 3 | Everybody has left, and the draft stays: the run might never finish | **Fixed,** and one step further. Drafts go before their lists. The test showed that the database ends such a run by itself once the leavers' contacts are deleted, with the draft perhaps still there; if Resend keeps a list that a draft uses, the next morning would have stuck at "old lists". So the next run clears drafts before old lists too |
| 4 | The draft's deletion written twice | **Fixed:** one `undo()` |
| 5 | "May still get it" stands in SQL twice | **A comment,** not a helper: sharing it means replacing the body of `jc_digest_run_check`, which is live and right. The comment is in the new function only, for the same reason |
| 6 | `s98` N03 also matched comments | **Fixed:** comments are taken out first, for N04 too |
| 7 | "3 seconds at most" is for each lock | **Fixed** in the comment. No lock on `jc_accounts`, and the comment says why |
| 8 | The probe deleted only straight from `auth.users` | **Fixed:** also through `jc_account_delete`, signed in as that person |
| 9 | "Doesn't take the other one with it" isn't always so | **Words corrected,** in `run.ts` and below. No redesign |
| 10 | Go-live file | **Added:** the check of the right on `auth.users`; "does somebody taken off a list still get the email?", a stop condition; whether a list in use can be deleted |
| 11 to 13 | Three limits of the waiting | **Recorded** under "Where it differs from the contract" |

### Second look, at `3049bfa2`, after the fixes
| Review | Count | Verdict |
|---|---|---|
| Security | 0 / 0 / 0 / 0. Both earlier findings fixed | Approved |
| Code | 0 / 0 / 0 / 1. Both mediums and the lows it read again fixed | Approved |

The database's part changed only in comments, so it wasn't read again.

| Finding | Disposition |
|---|---|
| Low, code: emptying waits for the list of Broadcasts even when no list of ours is left (`run.ts:321`). If that one Resend call fails for a whole day, the next morning's digest is missed | **Deferred** to b5 part 2, before residents: read the segments first, and ask for the drafts to be gone only if there is a list to drop. Nobody wrong gets an email |

## Live, 2026-12-31 (row 10)
| Step | Result |
|---|---|
| Before | `compare_live.sh --without` this migration: `COMPARISON PASS`, 2473 items the same, 26 known differences, 0 unexplained. 0 communities on, held `by_hand`, 0 readers, 0 contacts, no key, 0 runs, 0 untold alarms, 20 jobs, 110 migrations. `postgres` may lock rows of `auth.users`: yes |
| Migration `20261231150000` | Applied in one transaction with its history row. `compare_live.sh`: `COMPARISON PASS`, 2474 the same, 26 known, 0 unexplained |
| `jc-push-send` version 10, `jc-email-send` version 4 | Deployed 09:12:23 and 09:12:27 UTC, `verify_jwt` off, downloaded again: the same as the repo, 2 and 7 files. Both answer 403 `forbidden` to a call without the number |
| Ten minutes, 09:12:28 to 09:23:22 UTC | 11 starts of the job `jc-email-send`, 0 not succeeded; 0 failed runs of any job; `called_last` empty, so 0 web calls |
| After | Every count as before, 111 migrations. Supabase's security advisors: the same 5 kinds of notice, none about the new function |

## What stays
- **`jc_digest_run_last` locks rows of `auth.users`** (`for key share`), so that a deletion that has only just begun is waited for. An ordinary sign-in isn't held up by it; deleting an account waits for it, for milliseconds.
- **The moment that stays:** from the answer to Send there is one call, at most an eighth of a second of our own spacing before it. The tests show it: switched off just before the call of Send itself, the email goes.
- **A switch-off isn't waited for** as a deletion is: one that isn't finished when the question is asked counts as not yet made.
- **A language that runs out of time can take the other one with it.** One that breaks off for any other reason doesn't. Seen by a reviewer with 900 readers, 525 of them leaving: the 100 seconds of the start are used up, and the other language gets nothing either. Recorded as failed, the owner told, nobody wrong gets an email.
- **More than fit:** 200 readers switched off fit into one start, 700 don't, at a quarter of a second a call. Then the other community's readers in that language get nothing that morning either, and are recorded as failed: Weekly readers have their second try the next day.
- **A draft left when everybody has left** is deleted by the next start, before its list. If Resend refuses for as long as the run is open, the run still ends (their contacts are deleted, so no text is left), and the next run deletes the draft before the old lists. It holds no reader's text and no start ever sends it.

**The 58 lines of b4b that no security review has read** (`8bffe453` to `fb782711`), by their lines in `main` at `347f3149`; `git diff 8bffe453 fb782711 -- supabase/commons/functions/jc-email-send` shows them:
| File | Lines |
|---|---|
| `resend.ts` | 70, 105 to 116: `all()`, no further page if it would come too late |
| `run.ts` | 14, 23 to 24, 70, 76, 93 to 96 (`only`, `values`), 131 to 140 (the unsubscribe passed on in `one()`), 170 to 188 (`strays`, `old`, `soon`), 195 to 199 (`handing`) |

One of them, the first line of `soon()`, is changed here (row 5).

## Evaluator, round 1 (final), HEAD b27e2e28
It ran the email and push tests, the rehearsal, the probe and the undo comparison itself, the new tests on the old code, and the old program on the new database. **PASS 8, FAIL 1, HUMAN 1: NOT READY.**

| Row | Verdict | Why |
|---|---|---|
| 1, 2, 4 to 9 | PASS | Re-run by the evaluator; CI on the same head: email 121 of 121, push 26 of 26 |
| 3 | FAIL | "Deleted: no email" is proved. The last sentence, "A deletion that has begun but isn't finished is waited for", is wider than what is built: `jc_account_delete` first gives up the home and clears the account's data, and only then deletes the sign-in row, which is what is waited for. A deletion still in its first steps isn't. By reading, that is normally very short. For Zeeshan: accept, or not |
| 10 | HUMAN | On the live database, which the evaluator doesn't reach; the record is under "Live" |

It counted the two changed earlier email tests ("row 19" and "round 2") as stricter, not weakened.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=b27e2e283ce38ad28c8d8de6d9d6d6c34c0a11da contract=8189a335
CODE-REVIEW: critical=0 high=0 head=3049bfa2c5c5efc51236ab00dc9665007ab84859
