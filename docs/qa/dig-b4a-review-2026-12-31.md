# DIG-b4a review: deletions, the daily check, one start at a time

Contract: `docs/plans/DIG-b4-contract.md`, rows 1 to 13 and 28. Tier: data. Built 2026-12-31, reviewed the same day at `79081779`, then corrected. **Nothing is live, no key exists, no email or notification was sent.** Three reviews and what became of each finding: below. **Open: the database reviewer's second look at the corrections.**

## Builder's own checks, after the corrections
| What | Result |
|---|---|
| Rehearsal on the copy, `20261231110000` under test | `REHEARSAL PASS`, **9,215 checks** in 93 files: 8,987 before and 228 more. (9,257 before the reviews: 42 fewer in all, because repeated ones were taken out and new ones added) |
| `tests/email/` | 70 of 70 (57 before b4a) |
| `tests/push/` | 25 of 25 (24 before) |
| Type check, strict | No errors |
| Undo, with a lease, the check's times, a contact, an open run and four alarms in place | Same structure as before, 2,442 lines, no difference. `check` and `twice` alarms gone, the others, the contact and the run kept. Afterwards `main`'s own suite passes: 8,987 checks |
| What the migration changes | Structure compared before and after: 12 functions, 7 columns and 1 rule new; 5 functions and 1 rule changed; nothing else. No grant changed on anything that existed, no job |

## Planted faults
Each was put into a copy of the code, one at a time, and the tests had to fail. All but those for `push.ts` were run again after the corrections.

| Where | Planted | Found |
|---|---|---|
| Migration, against `s93` (and `00_grants`) | 61, 18 of them for the corrections | All in the end. **Two weren't at first:** a reader confirmed anew without having turned off, whose old contact carries the mark (K74 added), and "last shown" noted on contacts that are wanted (K54 added) |
| `resend.ts`, `contacts.ts`, `codes.ts`, against `tests/email/` | 47, 13 of them for the corrections | All in the end. **One wasn't at first:** asking for the lease again after a lost answer (a case added to row 3) |
| `push.ts`, against `tests/push/`, before the reviews; unchanged since | 4 | 4 |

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

### After the corrections
The database reviewer's second look: open.
