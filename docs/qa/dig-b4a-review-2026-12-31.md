# DIG-b4a review: deletions, the daily check, one start at a time

Contract: `docs/plans/DIG-b4-contract.md`, rows 1 to 13 and 28. Tier: data. Built 2026-12-31, reviewed the same day at `79081779`, then corrected; looked at again at `8c0cb213`, then a last small round, read once more at `2cd7974f`. **Live since 2026-12-31, off and on hold:** no key exists, and no digest or code was sent ("Live step" below). Three reviews and what became of each finding: below. **All reviews: 0 critical, 0 high.**

## Builder's own checks, after the last round
| What | Result |
|---|---|
| Rehearsal on the copy, `20261231110000` under test | `REHEARSAL PASS`, **9,303 checks** in 94 files, on top of SMF: 9,048 with SMF alone and 255 more |
| Again after merging main `9ba7f057` (#281, #282), 2026-12-31 | `REHEARSAL PASS`, the same **9,303 checks** in 94 files, so `MIN_CHECKS` stays; `tests/email/` 70 of 70, `tests/push/` 26 of 26, `.claude/verify.sh` green. The migration, its undo and both functions are byte for byte what was deployed (`git diff 34b275c9`: empty). The undo check was not repeated: neither file changed |
| `tests/email/` | 70 of 70 (57 before b4a) |
| `tests/push/` | 26 of 26 (24 before, one is SMF's) |
| Type check, strict | No errors |
| Undo, with a lease, the check's times, a contact, strangers left, a refusal, an open run and five alarms in place | Same structure as before, 2,446 lines with SMF, no difference. `check`, `twice` and `strangers` alarms gone, the others, the contact and the run kept. Afterwards SMF's own suite passes: 9,048 checks |
| What the migration changes | Structure compared before and after: 12 functions, 9 columns and 1 rule new; 6 functions and 1 rule changed; nothing else. No grant changed on anything that existed, no job |

## Planted faults
Each was put into a copy of the code, one at a time, and the tests had to fail. All but those for `push.ts` were run again after the first corrections; for the last round only the new ones in the last line.

| Where | Planted | Found |
|---|---|---|
| Migration, against `s93` (and `00_grants`) | 61, 18 of them for the corrections | All in the end. **Two weren't at first:** a reader confirmed anew without having turned off, whose old contact carries the mark (K74 added), and "last shown" noted on contacts that are wanted (K54 added) |
| `resend.ts`, `contacts.ts`, `codes.ts`, against `tests/email/` | 47, 13 of them for the corrections | All in the end. **One wasn't at first:** asking for the lease again after a lost answer (a case added to row 3) |
| `push.ts`, against `tests/push/`, before the reviews | 4 | 4 |
| Last round: the migration (13), the restore SQL (1), `contacts.ts` (3) | 17 | 17. One, the alarm losing its reason, is found by `s92` J140, not by `s93` |
| After the evaluator: the migration (3), `contacts.ts` (4) | 7 | 7, see "Evaluator, round 1" |

A fault caught only by reading the source: the lock in `jc_digest_work_take` (K28). Two real sessions at once weren't tried, as the contract says.

## Re-agreed
Four points were put to the coordinator, who agreed on 2026-12-31 (not Zeeshan). They stand in the contract under "Re-agreed", with what the reviews added.

## Smaller departures
- `jc_digest_checked` takes the time and the unsubscribed ids, not "how many": the count of 800 is made in the program, on contacts at Resend, not on readers.
- If one of the three lists (contacts, webhooks, Broadcasts) can't be read to its end, nothing is compared that time. It is tried again after an hour, and `check` tells the owner after 3 days.
- A 404 takes a contact off the list only with Resend's own error name `not_found`. Any other 404 is a failure and is tried again.
- `jc_digest_run_open` was built here for b4b and has no caller yet.

## What was looked up
| Fact | How sure |
|---|---|
| Lists answer `has_more` and `data`; a deleted contact answers `deleted: true`; a webhook has `status`, `endpoint`, `events`; from 2027-03-09 lists hold 100 by default | Read in Resend's docs, 2026-12-31 |
| 404 carries the name `not_found`; 409 `resource_locked` may be repeated; the texts about contacts above the plan | Read in Resend's docs, 2026-12-31 |
| One contact looked at by its id answers with `unsubscribed`, true or false | Read in Resend's docs, 2026-12-31. What comes with an id that was deleted: as in the next line |
| A contact that is gone answers exactly so | **Not known until tried** with the real Resend (b5). If it doesn't, it counts as failed and `stuck` tells the owner after 3 days |
| A function lives 150 seconds and may compute for 2 | Read in Supabase's docs, 2026-12-31 |
| A call begun at the last moment (100 s) with all its tries ends within 150 seconds | Worked out: 100 + 3 × 8 + 2 × 10 = 144 s |

## Reviews of `79081779`
The reviewers changed nothing and ran no SQL; the code and security reviewers ran `tests/email/` and `tests/push/`. Each finding was checked in the source before it was corrected. None was wrong.

### Database: NOT READY. 0 critical, 1 high, 2 medium, 6 low
| # | Finding | What became of it |
|---|---|---|
| H1 | After one `twice` alarm the next day's double send is never told: it was compared with when the last check **began**, and the alarm is always later than that | **Fixed.** `check_done_at` holds when a check ended; `twice` is compared with that. K84 (pair, end, new pair: told again), K86 (broken off and repeated: silent) |
| M1 | `to_delete` can be 0 while a contact with a reader's text still waits: a lost "create" gives an older, still waiting id back | **Fixed.** `seen_at` notes when the full list last showed a contact that is to be deleted, and `to_delete` counts it. `waiting_since` isn't touched, so the 3 days of `stuck` can't be pushed off. K52, K53, K54 |
| M2 | The restore steps don't hold: the check can run before the comparison by hand, an open run blocks it, `false` isn't explained, nobody lists the readers to ask | **Rewritten** (`docs/rehearsals.md`). Key out first; open run closed; unsubscribed ones off, with the command; **every other reader confirms again** (coordinator's decision). SQL tried on the copy: K120 to K124 |
| L1 | A refused key: one call a minute without end | **Fixed.** Once an hour while the refusal isn't lifted. Not for "too many contacts", where deleting is the cure. K17 |
| L2 | An error in `digest_work()` undoes the whole minute | **Fixed.** Caught on its own, and codes are looked at first, so they don't depend on it. K15, K16 |
| L3 | An open run or a due morning causes a call that b4a ignores, against the contract | **Contract corrected.** The database does it for b4b (row 2); it can't come up while everyone is held |
| L4 | `digest_check_now()` invents a success if there never was one | **Fixed.** Stays empty. K78 |
| L5 | A check can be spent on a start with no time left | **Fixed.** Such a start doesn't take the lease. `run.test.mjs` row 4 |
| L6 | With a key, every contact is looked at each minute | **Noted.** Up to 1,000 rows; to be measured with b4b's row 22 |
| Tests | K10, K90 to K98, K01 to K03 repeat what others show | **Taken out:** K10 has five cases, K90 to K98 run once, K01 and K02 are gone (`s85` D03, D28). K03 stays: nothing else checks the search path of the new ones |

Found sound: the lease, the order of locks, who counts as unwanted, 950 places, the replaced functions against their last versions, the undo, the grants, what the migration locks.

### Security: PASS. 0 critical, 0 high, 2 medium, 3 low, 5 for information
| # | Finding | What became of it |
|---|---|---|
| M1 | Following the restore steps could email someone who opted out | **Rewritten,** as database M2 |
| M2 | The daily check deletes every contact in the Resend account that Commons doesn't know | **Two things.** A step for b5 in `DIG-b4-go-live.md`: Zeeshan looks at the contact list before the key goes in. And a brake (row 28): more than 20 strangers and more than the known ones, none is deleted, the owner is told `count` |
| L1 | An unsubscribe is lost when the contact is deleted before the check reads it | **Fixed, in another way than proposed.** The check runs once a day and a deletion comes within a minute, so "check first" wouldn't help. Each contact is looked at just before its deletion and the mark passed on, also when the community is off. Price: a second call for each contact. K75, K76, `run.test.mjs` row 5 |
| L2 | As database L4 | **Fixed** |
| L3 | As database L1 | **Fixed** |
| Info | The size of a reply isn't limited | **Noted.** It comes from Resend over an encrypted line, 8 seconds and 60 pages at most; a limit would mean reading piece by piece |
| Info | The key of another Resend account: every deletion says "not found" and the addresses stay in the old account | **Noted.** The step for b5 shows which account it is |
| Info | The undo leaves contacts at Resend | **Added** to "Going back" |
| Info | After a restore, jobs run until the hold is set | **Shorter now:** the key goes first, one line. It can't be made none |
| Info | The path of a home folder in the go-live file | **Left:** `main` has it in several files |

Found nothing: who can start the functions, where the key goes, sending by accident, personal data in logs, replies that can't be trusted, grants, secrets in the diff.

### Code: APPROVE. 0 critical, 0 high, 1 medium, 2 low
| # | Finding | What became of it |
|---|---|---|
| M1 | No test has the database **give back** an error, which is how the library fails | **Added** to row 4's loop: every function thrown and given back, and "fails once, then works" |
| L1 | A refusal can be dropped if the report of the deletions fails too | **Fixed.** `run.test.mjs` row 10 |
| L2 | Padding in `run.test.mjs` | **Taken out:** constants against numbers, the second "contacts" text in six places; the import check is one test in `codes.test.mjs` |

`CODE-REVIEW: critical=0 high=0 head=79081779c9ffd7aba681481804fa82f0285b1721`

## Second look, at `8c0cb213`
**Database: READY. 0 critical, 0 high, 1 medium, 2 low.** One rehearsal of its own on the copy. All earlier findings fixed; L6 stays noted.
**Security: PASS. 0 critical, 0 high, 1 medium, 2 low, 2 for information.** M1, M2 and L1 closed.

| # | Finding | What became of it |
|---|---|---|
| Medium, both (database N1, tried on the copy) | Restore step 5 clears the confirmation but not `turned_on_at`, so the next nightly clean-up drops every reader who turned on over 7 days ago | **Fixed.** `turned_on_at = now()` in step 5, and the text says they have 7 days. `s93` K121 to K124 take readers of 30 days and run the clean-up in between; it fails without the line |
| Database N2, low (tried on the copy) | The hourly pace went by the first reason under a hold: after "too many contacts" a revoked key was tried every minute, and the other way round deletions were slowed. After a repaired key it stayed slow until the hold was lifted | **Fixed.** `jc_digest_watch.refused_why` holds why the **last** start was refused. The next start that takes work clears it, and a refusal sets it again. The alarm keeps the first reason, and there is still only one. K17 with both orders, K18 |
| Security L-a, low | Brake on, every community off, known contacts deleted: the check switches itself off, the alarm stops, strangers stay at Resend | **Fixed.** The check notes how many it left (`strangers_left`) and stays on until that is 0. K79. A word of its own, `strangers`, instead of `count`, which only said "nothing was sent" |
| Security L-b, low | For b4b: a run that leaves over 20 strangers would read `to_delete` 0 and finish | **Written into row 21, with a test;** row 28 and the go-live file point to it |
| Database N3, low | For b4b: `to_delete` counts any unwanted contact the full list shows, so one that can never be deleted could keep a run open for good | **Written into row 21 and step 9, with a named test:** passed over only when it is shown not to be the run's own; any doubt keeps the run open and the owner is told |
| Database L6, low | Idle cost with a key | **Written into row 22** |
| Security, information | Contract row 7 still said "only if the contact is the wanted one" | **Row 7 corrected,** Re-agreed 8 |
| Security, information | An unsubscribed mark now also removes the settings of a **paused** reader, with the record that they reported spam | **Meant so.** It is their own wish. To get the digest again they need a new code. What Commons counts as spam reports (32 days) isn't touched |

## Last look, database, at `2cd7974f`
**READY. 0 critical, 0 high, 0 medium, 1 low.** Read in the source, nothing run. Restore step 5, the pace in both orders, `strangers_left`, the word `strangers` and the undo: all fine.

| # | Finding | What became of it |
|---|---|---|
| L1, low | `digest_resume()` doesn't clear `refused_why`. If the hold is lifted and set again by hand before any start has taken work, the next work can wait up to an hour, once. The earlier K17 case for this was taken out | **Left, as the reviewer says.** `select jc_private.digest_check_now();` calls at once |

## Second look, code, `79081779..2c3e6b17`
**APPROVE. 0 critical, 0 high, 0 medium, 1 low.** `tests/email/` 70 of 70, `tests/push/` 26 of 26. The three faults the reviewer planted the first time are now all caught.

| # | Finding | What became of it |
|---|---|---|
| Low | If an unsubscribe can't be passed on for one contact (`jc_digest_unsubscribed` fails for just that one, `contacts.ts` lines 78 and 82), the deletions stop there. That contact stays first in the queue and blocks those behind it. Proposed: count it as failed, don't delete it, go on with the next | **Left for b4b** (coordinator's decision), written into the go-live file's list. Until then there are no readers, and the alarms after 3 days would report it |

`CODE-REVIEW: critical=0 high=0 head=2c3e6b17bd24d5d3f020731960c4b3e304ca68d7`

## Evaluator, round 1, at `5ad583fc`
**No fault in the code; every local proof repeats.** NOT READY, for what stands under "Still open". It planted 34 faults of its own and 28 were caught. The code was right in the other six; the tests were blind to them. No code was changed.

| Missed fault | Now |
|---|---|
| An email sent from the daily check, once when it finds a double send and once when the brake is on (2) | **Caught.** In every test of `run.test.mjs` a call to `/emails` or `/suppressions` is allowed only before the other work begins, and an email only with the number of a code that this start was given |
| Only the first of several unsubscribes counts | **Caught.** `s93` K59: three at once, through the check and through the look before a deletion |
| A paused reader's unsubscribe is ignored | **Caught.** K59: the second of the three is paused |
| A double send in Arabic isn't noticed | **Caught.** A case in `run.test.mjs`, rows 7 and 8 |
| An error in the check's part of the minute job leaves no warning | **Caught.** K19, read from the source, as `s87` F79 does: a test can't hear a warning |

Each was planted again and failed the test named, and so did an email sent in every daily check.

Also: Re-agreed 15 names row 25 (108 migrations), Re-agreed 16 names `jc_digest_refused` for row 13. The go-live file no longer lets the merge go ahead by itself without the notification of row 26: Zeeshan decides.

**Still open at that point:** Zeeshan's word on rows 2, 6, 7, 8, 12 and 13, which are weaker than first agreed (given since, next section); the live rows 25 and 26 ("Live step"); the record of the intent check for the contract as first committed, which was corrected and passed before any code.

## Zeeshan accepted six changed rows, 2026-12-31
The coordinator asked: "Do you accept the six changed digest rules, so I can run b4's live step on the live database and its two server functions once the added tests pass?", with a table of rows 2, 6, 7, 8, 12 and 13. Zeeshan answered: **"Accept"**. (Written down here as the coordinator passed it on.)

It covers exactly rows **2, 6, 7, 8, 12 and 13**, and the live step. **It is not the word to merge.** Every other line under "Re-agreed" in the contract stays the coordinator's.

## Live step, 2026-12-31
Done by the coordinator, after `docs/plans/DIG-b4-go-live.md`; the results are theirs.

| Step | Result |
|---|---|
| Before | `COMPARISON PASS` without this migration: 2,442 the same, 26 known, 0 unexplained. 0 communities on, held by `by_hand`, 0 readers, 0 contacts, key 0, 0 runs, 0 untold, 20 jobs, 107 migrations, `called_last` empty |
| `jc-push-send` | Version 9, 03:27:02 UTC. 403 to a stranger. Read back identical, 2 files |
| Migration | 03:27:22 UTC, at the first try, from `c7bcc53c`. Its history row is there |
| `jc-email-send` | Version 2, 03:27:36 UTC. 403 to a stranger. Read back identical, 6 files |
| After | `COMPARISON PASS`: 2,464 the same, 26 known, 0 unexplained. The same counts, with 108 migrations; `called_last` empty. Security advice: the same size as before the apply, not compared line by line |
| Canary (row 25) | Run 52894019055: success |
| Ten quiet minutes (row 26), read at 03:39:08 UTC | `jc-email-send` job: 10 runs in the last 10 minutes, 0 failed; no failed run of any other job. `called_last`, `lease` and `check_since` empty, so 0 web calls. 0 new alarms, 0 told, 0 untold |
| The counts again, same time (row 25) | 0 communities on, held by `by_hand`, 0 readers, 0 contacts, no key, 0 runs, 20 jobs, 108 migrations. `jc_health`: `ok`, `digest_ok`, `push_ok`, `maintenance_ok` and `cron_active` all true |
| First ordinary notification after the deploy (row 26) | **Open:** none has gone out since 03:27:02 UTC |

**Row 25: Pass. Row 26: open,** only for that notification.

## On top of SMF
SMF (`20261231120000`) went live on 2026-12-31 before this migration, whose number is lower. Checked, so the number stays:
- **Applying:** `build_apply.sh` sends one named file and adds its own row to the history; it asks for no order. A rehearsal applies the file under test last, which is the order live will have. `compare_live.sh --without` leaves out one file by name.
- **Later copies** replay by number, so this one before SMF. Both orders were built and compared: the same structure, line for line (2,468 lines). The two have no table or function in common.
- What would mind is Supabase's own `db push`. It isn't used here.

## Evaluator, final round, at `95bd847a`
Contract `8f15a411`. The result, as the coordinator passed it on: **no fault in the code, NOT READY** for the two reasons below.

| Rows | Verdict |
|---|---|
| 1, 3, 4, 5, 9, 10, 11, 28 | PASS |
| 2, 6, 7, 8, 12, 13 | Weaker re-agreements, which Zeeshan accepted ("Accept", 2026-12-31, 03:24 UTC) |
| 25, 26 | Live results, for Zeeshan to accept |

The six planted faults missed in round 1 are caught now, and so were five new ones. Rehearsal: 9,303 checks. Undo: identical, 2,446 lines.

**What keeps it NOT READY:**
1. Row 26 still waits for the first ordinary notification after 03:27:02 UTC.
2. The contract as first added (`841813f2`) has only a FIX on record from the intent check. It was corrected and passed (`2ea41ccc`) before any code.

**A limit of one test:** K19 reads the hourly warning from the source. It proves the words are there, not that they are logged.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=95bd847af6d931631126cc5a593fa4c050701856 contract=8f15a411
CODE-REVIEW: critical=0 high=0 head=2c3e6b17bd24d5d3f020731960c4b3e304ca68d7

After the code review's head came only tests, documents and the merge of main (#281, #282); the migration, its undo and both functions are unchanged since.
