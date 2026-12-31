# DIG-b5, part 1 review: closing the two gaps before Send

Contract: `docs/plans/DIG-b5-gaps-contract.md`, blob `8189a335`, unchanged since its first commit. Tier: data. Built 2026-12-31. **Not live, nothing sent, no key, Resend's service never called.** The reviews by others are still to come.

## Agreement
- **Intent check:** first ASK, on one question: a community is switched off while its emails are already going out, and another one shares that send. Then PASS for the same blob (2026-12-31 08:22 UTC).
- **Zeeshan's answer,** in the question box, 2026-12-31 08:21 UTC, to stopping the send when a community is switched off partway and building it that way: **"Stop it, go ahead (Recommended)"**. It replaces the earlier recommendation in `DIG-b4-contract.md`, "Questions for Zeeshan", 2 (let it finish), which had not been answered.
- Resend's pages on sending, cancelling and managing Broadcasts, and on listing segments, read 2026-12-31: only `queued` or `scheduled` can be cancelled; what has gone stays gone; **none of the four says when the recipients of a Broadcast are fixed,** or what becomes of a contact removed after Send.

## The rows (the contract's cells stay as they passed the check; the results stand here)
| # | Result | Proof |
|---|---|---|
| 1 | Pass | `morning.test.mjs` "b5 row 1": three ways to share out 12 readers, switched off before every call from the last check to the second Send. `s98` N10 to N22 |
| 2 | Pass | `morning.test.mjs` "b5 row 2"; `s98` N50 to N54 |
| 3 | Pass | `morning.test.mjs` "b5 row 3": deleted, Off, paused, Daily to Weekly, before every call. `s98` N40 to N46. The waiting: row 6 |
| 4 | Pass | `stops.test.mjs` "b5 row 4", three ways at every call, two mornings; `failures.test.mjs` "b5 row 4", four tests |
| 5 | Pass | `failures.test.mjs` "b5 row 5" |
| 6 | Pass | `MORNING PASS`, below |
| 7 | Pass | `push.test.mjs`, 26 of 26 |
| 8 | Pass for what can be shown without a key | `DIG-b5-gaps-go-live.md`, "The day of the key"; `failures.test.mjs` "b5 row 8". The look itself is on the day of the key |
| 9 | Pass but for the three reviews | `REHEARSAL PASS`; undo identical; old program with the new database: it ignores the new answer (nothing else in the answer changed); new program without the function: "no answer, or a database without the function", nothing sent |
| 10 | Open | Live, by the coordinator |

## Builder's own checks
| What | Result |
|---|---|
| Rehearsal on the copy, `20261231150000` under test | `REHEARSAL PASS`, **9,710 checks** in 97 files (9,669 before) |
| Undo | The copy's whole structure before the migration and after the undo: identical |
| `tests/email/` | **118 of 118** (106 before) |
| `tests/push/` | 26 of 26 |
| Type check, strict (TypeScript 7.1.2; `run.ts`, `contacts.ts`, `codes.ts`) | No errors |
| `.claude/verify.sh` | Green |
| `measure.mjs` | The same number of Resend calls and starts as before: 97, 420, 4,111 |

**Fail on today's code** (`run.ts` and `push.ts` of `main`), 13 tests: b5 row 1 · row 2 · row 3 · row 4, seven (three in `stops`, four in `failures`) · row 5 · b4's row 19, whose last part now expects no email after Off · in `push.test.mjs`, the words of every alarm. `s98` needs the new function, so it can't run without it. Row 8's test passes on both: the date was read rightly already.

**Planted faults:** 15, each alone in a copy; the untouched copy passes. 13 caught. The two that got through change nothing a reader or the record could notice: after a hold the other language is asked about too, and gets the same no; and an answer without a list is taken as "nobody", which doesn't send either.

## Row 6: the real program with the real database
`node tests/sql/probes/digb4_morning.mjs`, on a throwaway copy; only Resend is pretended. Its older parts print what they did for b4b. New:
```
a community switched off after the last check, before Send: 29 emails to the other one, 0 of 13 to it, neither sent nor failed; its next digest covers this morning
a community switched off while Resend is sending: both languages cancelled, 2 had gone, all 42 recorded as "unknown", the owner told
an account whose deletion had begun, in another session, but wasn't finished: waited for, 41 emails, none to it
a deletion that takes 9 seconds: 15 emails, none to it, the owner told
MORNING PASS
```
**It led to one improvement:** at first the long deletion cost both languages their email. Now a language that breaks off doesn't take the other one with it.

## Where it differs from the contract
- **`DIG-b5-gaps-shared-changes.md`,** not `DIG-b5-shared-changes.md` (coordinator).
- **At most 3 seconds' wait for a deletion,** asked twice. Longer: nothing is sent in that language, `count`. The contract says "waited for" without a limit.
- **`s85` and `MIN_CHECKS` are changed directly:** not on the list of protected files, and named under the contract's "Files".

## For the reviewers to look at
- **`jc_digest_run_last` locks rows of `auth.users`** (`for key share`), so that a deletion that has only just begun is waited for. An ordinary sign-in isn't held up by it; deleting an account waits for it, for milliseconds.
- **The moment that stays:** from the answer to Send there is one call, at most an eighth of a second of our own spacing before it. The tests show it: switched off just before the call of Send itself, the email goes.
- **A switch-off isn't waited for** as a deletion is: one that isn't finished when the question is asked counts as not yet made.
- **More than fit:** 200 readers switched off fit into one start, 700 don't, at a quarter of a second a call. Then the other community's readers in that language get nothing that morning either, and are recorded as failed: Weekly readers have their second try the next day.
- **A draft can be left at Resend** if everybody in the run has left and the start dies before deleting it. It holds no reader's text and no later start sends it.

**The 58 lines of b4b that no security review has read** (`8bffe453` to `fb782711`), by their lines in `main` at `347f3149`; `git diff 8bffe453 fb782711 -- supabase/commons/functions/jc-email-send` shows them:
| File | Lines |
|---|---|
| `resend.ts` | 70, 105 to 116: `all()`, no further page if it would come too late |
| `run.ts` | 14, 23 to 24, 70, 76, 93 to 96 (`only`, `values`), 131 to 140 (the unsubscribe passed on in `one()`), 170 to 188 (`strays`, `old`, `soon`), 195 to 199 (`handing`) |

One of them, the first line of `soon()`, is changed here (row 5).
