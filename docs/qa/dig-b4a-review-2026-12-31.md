# DIG-b4a review: deletions, the daily check, one start at a time

Contract: `docs/plans/DIG-b4-contract.md`, rows 1 to 13. Tier: data. Built 2026-12-31. **Nothing is live, no key exists, no email or notification was sent.** The database, security and code reviews haven't run yet; their findings go below.

## Builder's own checks
| What | Result |
|---|---|
| Rehearsal on the copy, `20261231110000` under test | `REHEARSAL PASS`, **9,257 checks** in 93 files: 8,987 before and 270 more, nearly all in `s93` |
| `tests/email/` | 69 of 69 (57 before, 12 new in `run.test.mjs`) |
| `tests/push/` | 25 of 25 (24 before) |
| Type check, strict | No errors |
| Undo, with a lease, the check's times, a contact, an open run and four alarms in place | Same structure as before, 2,442 lines, no difference. `check` and `twice` alarms gone, the others, the contact and the run kept. Afterwards `main`'s own suite passes: 8,987 checks |
| What the migration changes | Structure compared before and after: 9 functions, 5 columns and 1 rule new; 4 functions and 1 rule changed; nothing else. No grant changed on anything that existed, no job |

## Planted faults
Each was put into a copy of the code, one at a time, and the tests had to fail.

| Where | Planted | Found |
|---|---|---|
| Migration, against `s93` (and `00_grants`) | 43 | 42 at once. **One wasn't:** a reader confirmed anew without having turned off, whose old contact carries the "unsubscribed" mark. K74 was added and finds it |
| `resend.ts`, `contacts.ts`, `codes.ts`, against `tests/email/` | 34 | 33 at once. **One wasn't:** asking for the lease again after a lost answer. A case was added to row 3 and finds it |
| `push.ts`, against `tests/push/` | 4 | 4 |

A fault caught only by reading the source: the lock in `jc_digest_work_take` (K28). Two real sessions at once weren't tried, as the contract says.

## Awaiting "Re-agreed" by the coordinator
| # | Agreed | Built | Proposal |
|---|---|---|---|
| 1 | Row 8: `twice` is told "once for each pair" | Once for each daily check that finds new pairs, however many | **Keep.** The alarm names no run, so a second one would say the same sentence again. Whoever looks at Resend's list sees them all |
| 2 | Row 6: in all three cases "the old contact goes first, the new one is made afterwards", and `run.test.mjs` shows the order | Turned off and on, and a failed deletion: so. **A community switched off and on in the same minute: the old contact is wanted again.** If it wasn't deleted yet, it stays; it is the same person's, with the address they have confirmed. If it was, Commons still has its id, and the run finds it gone and makes a new one (row 16). Nothing is made at Resend in b4a, so the order "deleted, then made" can only be shown in b4b | **Keep, and move the order of the calls to b4b,** rows 16 and 23. `s93` K30 to K38 shows the database's side, with the same id coming back each time |
| 3 | Row 13 and "Files": three older functions get a new body | Four: also `jc_digest_get`, two lines, same signature and grants | **Accept.** Row 9 needs it: "queued" was only shown during the slow start |
| 4 | Row 4: `codes.test.mjs` unchanged | Two of its tests changed: the list of files each file imports, because the calls to Resend moved to `resend.ts`, and the two new texts in the refusal table (row 10 asks for them) | **Accept.** Every test about codes themselves is unchanged |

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
| A contact that is gone answers exactly so | **Not known until tried** with the real Resend (b5). If it doesn't, it counts as failed and `stuck` tells the owner after 3 days |
| A function lives 150 seconds and may compute for 2 | Read in Supabase's docs, 2026-12-31 |
| A call begun at the last moment (100 s) with all its tries ends within 150 seconds | Worked out: 100 + 3 × 8 + 2 × 10 = 144 s |

## Reviews
Not run yet.
