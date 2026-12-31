# DIG-b5, part 1: contract: closing the two gaps before Send
Status: written 2026-12-31, before any code. Plan: `DIG-b-plan.md`, "What b4 takes over from b3", the last points. It closes row 19 of `DIG-b4-contract.md`, which is merged and isn't edited again. **The digest stays off everywhere and on hold, and there is no key: nothing here can send.**

Zeeshan's words, 2026-12-31:
- Asked "Do you accept the digest's two gaps for now and its nine less strict rules, and want me to merge its morning program?", they answered "Merge". They had been told: "I recommend closing both in the next digest step, before any resident gets it."
- After "Digest: close the two gaps, then your Resend key and a first real digest to you alone" was named as next, they asked "Is there anything that can be done in parallel?", and this lane was started.
- Standing: no digest goes to anyone until they have seen one.

## The two gaps, as the merged contract states them
1. A whole community is switched off after the run's last check, or while Resend is sending, while another one in the same time zone stays on: its readers' emails still go out.
2. Someone deletes their account in those same seconds: their email can still go.

## What changes
| Moment | Today | Then |
|---|---|---|
| **Just before Send,** for each language | The run asks only whether everything is on hold or off | It asks the database who may still get this email. Whoever may not is taken off the list at Resend, the list is read again and compared id by id, and the database is asked again. **Send is pressed only straight after an answer in which nobody new is missing** |
| Whoever is taken off there | - | Recorded as "not theirs any more", as at the last check: neither sent nor failed. When their community comes back on, their next digest covers this morning too |
| **While Resend is sending,** at each minute's look | Cancelled only for a hold, or when every community of the time zone is off | Also cancelled when a community with readers in that Broadcast has been switched off. The result is "unknown", as for every cancel |

"May still get it" is the last check's own rule: the account and its settings exist, the digest is on, Daily or Weekly is unchanged, the community is on, and the contact is still theirs. So a reader's own Off in those seconds, which Zeeshan had accepted as open, is closed by the same step.

One small migration, `20261231150000`, slice `s98` (`s97` is the map lane's): one new function for the server key, `jc_digest_run_last(run, language)`, and one more answer from `jc_digest_run_open`. No signature changes, no table, no job.

## What is left, honestly
| Left | How long | Why it can't be closed |
|---|---|---|
| Between the database's answer and Send reaching Resend | One call: normally well under a second. 8 seconds at most, then the call is given up | Two systems; nothing can hold both still |
| **An account deleted once Send was pressed** | Until Resend has sent that email | It can't be called back. Stopping the Broadcast would take the email from everybody else, so it isn't stopped for one person. Resend's docs don't say what becomes of a contact removed after Send (read 2026-12-31) |
| A community switched off once Send was pressed | Up to about a minute until the next look, then the cancel | What Resend has already sent stays sent; with few readers that is probably everything. **The cancel also stops the other community's emails in that language that haven't gone yet.** Those readers count as "unknown", so nobody gets it twice, and the owner is told |
| A community switched off and on again between two looks | - | Nobody notices, and nothing is wrong with sending |

## Done when
"Fails today" = the test is run against today's code first, and its failure is noted in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **A community switched off between the last check and Send, another one in its time zone on: none of its readers gets an email, all of the other's do.** At every call between the last check and each Send, in both languages, also when it is the only one with readers in a language: then nothing is sent in that language and no draft is left. Once a language's Send is pressed, row 2 applies to it. The readers taken off are neither "sent" nor "failed", and there is no alarm. Their community on again: the next digest covers what this one would have, and a Weekly reader keeps the second try | `morning.test.mjs`, row 19 extended to two communities (fails today). `s98`: who is left out, what is recorded, what stays as it was | |
| 2 | **Switched off while Resend is sending: cancelled at the next look,** only in the languages in which that community has readers; "unknown" once Resend confirms, and until then it waits, by row 20 of b4. The owner is told (`count`), because the other community's readers may have missed theirs. Already sent: "sent", no alarm. One reader's Off or deleted account cancels nothing | `morning.test.mjs` row 19 (fails today). `s98`: `jc_digest_run_open` names the languages; nothing named for one reader's Off | |
| 3 | **An account deleted between the last check and Send: no email to them, everybody else gets theirs.** At every call between the last check and each Send. The same for a reader's Off, a paused reader, and one who changed between Daily and Weekly. **A deletion that has begun but isn't finished is waited for** | `morning.test.mjs` row 19 (fails today). `s98`, a really deleted account. The waiting with two real database sessions, in the probe of row 6 | |
| 4 | **Safe when it breaks.** Taking somebody off fails, the list can't be read, or the database gives no answer: no Send in that language. The draft is deleted then, or by the next start; "failed", alarm `count`. If people keep leaving, five rounds, then the same. Still at most one email per reader, and what is recorded is what happened. A switch-off of up to 200 readers in those seconds fits into one start; with more than fit, nobody gets that morning's email in that language, never the wrong people | `stops.test.mjs`: stopped, cut off and answer lost at every call of a morning on which a community is switched off and an account deleted before Send. `failures.test.mjs`: each failure; 200 readers | |
| 5 | **A late start no longer gives up readers without trying** (b4b, round 4, Low 1). A run over an hour old skips the count of unknown contacts only if one unanswered call would already cost the last check: 230 readers, 100 handed over, 70 minutes later, 15 seconds late: 230 emails, no alarm. "Every start late and every count failing" still ends with those who are ready getting theirs | `failures.test.mjs`, beside "round 3" (fails today: 100) | |
| 6 | **The same with the real database:** the real `run.ts` and the real functions on the rehearsal copy, only Resend pretended. A community switched off before Send, one switched off while sending, a deleted account; and two real sessions, one deleting an account while the other asks | `tests/sql/probes/digb4_morning.mjs`, extended; output in the review | |
| 7 | **The alarm `count` says what is true.** English: "some of a morning's emails may not have gone out". Arabic: "ربما لم تُرسل بعض رسائل أحد الصباحات". Every other notification reads as before | `push.test.mjs`, exact text in both languages (fails today) | |
| 8 | **Does Resend's real list of segments carry `created_at`?** A written step for the day of the key, before the first real digest: a call that only reads, what a pass looks like, and what to do if it is missing. Resend's page shows it, as `2026-10-06 22:59:55.977+00`, and a test reads exactly that shape | `docs/plans/DIG-b5-gaps-go-live.md`; the test in `failures.test.mjs` | |
| 9 | **Nothing else changes.** Only the server key can call the new function. All earlier SQL, email and push checks pass; only the list of digest functions and their number (`s85`) and `MIN_CHECKS` change. The undo puts back exactly what was there. The old program works with the new database; the new program with the old database sends nothing. Database, security and code reviews: 0 critical, 0 high. The security review also reads the 58 lines of b4b that came after its last one | `REHEARSAL PASS`, at least 9,669 checks plus the new ones; undo compared; `docs/qa/dig-b5-gaps-review-<date>.md` | |

### Live, before the merge (by the coordinator)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 10 | **Live, and nothing moved.** The migration, then `jc-email-send` version 4 and `jc-push-send` version 10, each read back and refusing a call without the single-use number. Before and after: digest off everywhere, one hold, 0 readers, 0 contacts, no key, 20 jobs; 0 web calls to `jc-email-send` in ten minutes | `compare_live.sh` before and after; the go-live file | |

## Out of scope
The Resend key, K0 to K6, the first real email and the first real digest. Lifting the hold, switching a community on. Screens: none change, nothing under `commons/`. Help, Privacy Policy, Terms.

## Decided (Claude), open to correction
- Decided (Claude): a new function instead of a shorter "ready" list in `jc_digest_run_open`, as the merged contract sketched it. "Ready" also decides whose result is recorded; shortened, a run whose last reader in a language has left would never finish.
- Decided (Claude): while sending, the switch cancels, although it costs the other community what hasn't gone yet. This is what row 19 already says ("While Resend is sending: cancelled").
- Decided (Claude): the words of `count` are deployed with this change, because they are due before residents and `jc-push-send` is small.

## Prior art
| Piece | Existing | Decision |
|---|---|---|
| Who may still get it | `digest_run_still`, `digest_contact_wanted` (a3, a4) | REUSE, unchanged |
| Lists compared id by id, cancelling, "unknown" | `send()`, `look()` in `run.ts` (b4b) | EXTEND |
| The morning tests, the pretend Resend and database, the probe | `tests/email/`, `digb4_morning.mjs` | EXTEND, no new test file but `s98` |

## Files
New: `supabase/commons/migrations/20261231150000_digb5_gaps.sql` · `tests/sql/rollback/20261231150000_digb5_gaps.down.sql` · `tests/sql/s98_digb5_gaps.test.sql` · `docs/plans/DIG-b5-gaps-go-live.md` · `docs/plans/DIG-b5-shared-changes.md` · `docs/qa/dig-b5-gaps-review-<date>.md`
Changed: `jc-email-send/run.ts` · `jc-push-send/push.ts` · `tests/email/{morning.mjs,morning,stops,failures}` · `tests/push/push.test.mjs` · `tests/sql/probes/digb4_morning.mjs` · `tests/sql/s85…`, `tests/sql/copy/run.sh` (row 9) · `DIG-b-plan.md`, `DIG-b4-go-live.md` (what `count` means)
Through `DIG-b5-shared-changes.md` only: `docs/architecture.md`, `docs/plans/ROADMAP.md`.
Tier: data. Cost: none.

## Premortem
| It went wrong because | Prevented by |
|---|---|
| Someone taken off in the database stayed on the list at Resend | Send only after the list was read again and fits (1, 4) |
| Someone who got the email was recorded as not having got it, and got it twice | Each language is asked for alone and never again after its Send (4) |
| A run stayed open for good because everybody had left | "Ready" keeps its meaning; nobody left ends the sending (1, `s98`) |
| New program, old database: sent without the question | No answer means no Send (9) |
| One person leaving stopped everybody's email | Only a community's switch cancels (2) |
