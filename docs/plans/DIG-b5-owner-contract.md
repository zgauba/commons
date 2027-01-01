# DIG-b5, part 2: one real digest, to Zeeshan alone: contract
Status: written 2027-01-01, before any code. Plan: `DIG-b-plan.md`, b5 and section 8. Tier: data. **The digest stays off in every community and on hold the whole time. Nothing here can reach anybody but the platform owner.** The key is in Vault since today; K0 to K5 and the list test have passed (`docs/qa/dig-b5-key-review-2027-01-01.md`).

Zeeshan's words:
- `DIG-b-plan.md`, section 12, agreed 2026-12-30 ("Yes"): no digest goes to anyone until they have seen one. Section 8: the real one is "built by the live functions from live tables, for his own account", "the hold: in place. A separate function sends to a platform owner and refuses everybody else. It starts no run and counts for nobody", "settings set by hand for his account only".
- 2027-01-01: "Get as much of the pre launch items done without needing me" and "Go ahead and do and fix what you need to, and see if anything else can be done in parallel."
- 2027-01-01, told "I'll build it, test it and have it reviewed. I'll ask for your yes before the real digest is sent." **That yes is asked for on the day; this contract doesn't give it.**

## What is built
1. **A database function, `jc_private.digest_owner(account)`.** It gives the address, the settings and the content of one digest, for a platform owner whose digest is confirmed and on, and only while the digest is on hold. Everybody else gets a refusal. The content comes from the live `digest_content`, unchanged. That one answers only where the community's switch is on, so the switch is put on inside a step that is always undone before the function answers, as `digest_someone_due` does on live. No API role can call it, the server key neither.
2. **A script run by hand on the Mac, `tests/email/owner.mjs`.** It runs the sender's own `run.ts` and `digest.ts` against the real Resend for that one reader: lists, values, reading back, draft, Send, waiting, emptying. Three steps: `look` (sends nothing), `send`, `clean`.

## What it proves, and what not
It proves the live content, the look of the real email, and every step at Resend of an ordinary morning. **It doesn't prove** the database's `jc_digest_run_*` functions on live, the 09:00 start, or a morning run by the deployed sender: the script stands in for those. They are proved on the rehearsal copy (`digb4_morning.mjs`), and on live by the trial, DIG-d.

Departs from section 8: the refusal is in a separate database function; the sending is done from the Mac, not by a deployed function. Why: a path in the deployed sender that goes past the hold would stay there for good.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Only an owner.** A resident, a community admin, an unknown account and none at all are refused. No API role can call the function, the server key neither | `tests/sql` slice `s103`; `00_grants` | PASS: s103 O10 to O16 |
| 2 | **Only when it is safe.** Refused when the digest isn't on hold, when a run is open, and when the owner's digest is off, not confirmed, paused or confirmed for another address | `s103` | PASS: s103 O20 to O26 |
| 3 | **The same content as an ordinary digest, and nothing moves.** Equal to `digest_content` with the switch on, for made-up items. Afterwards the switch, the hold, runs, counts, contacts and alarms are as before. Nothing to say: no content, and no email | `s103`; `owner.test.mjs` | PASS: s103 O01, O27, O30 to O39 |
| 4 | **One address only, and once.** The script writes to the address the function gave and to no other. No email goes if Resend holds any other contact, at a second `send`, or if the function refuses when asked again just before Send. It can't delete a contact it didn't make | `owner.test.mjs`, with the pretend Resend of `morning.mjs` | PASS: `owner.test.mjs` |
| 5 | **One email, as the sender would write it:** equal to `build()` for the same content. Afterwards no text, no list and no draft is left at Resend. **The program is the live one:** right before `send`, all seven files of the deployed `jc-email-send` are read back and equal the ones the script runs; one difference and nothing is sent | `owner.test.mjs`; the comparison's output, in the review | PASS: `owner.test.mjs`; 7 files equal right before `send`, 09:52 UTC |
| 6 | **Nothing readable in any output,** errors included: no address (only masked), account id, key, title or text | `owner.test.mjs`, searched as in `send.test.mjs` | PASS: `owner.test.mjs` |
| 7 | Nothing else changes: no deployed function, nothing under `commons/`. The undo puts back what was there. All earlier SQL and email checks pass. Database, security and code reviews: 0 critical, 0 high | Rehearsal with its undo; GitHub's `email-tests`; `docs/qa/dig-b5-owner-review-<date>.md` | PASS: 10247 checks with the undo, 141 email tests, three reviews 0 critical / 0 high |
| 8 | **Live, and nothing moved.** The migration applied; live equals the repo; the digest off everywhere and on hold, 0 readers, 0 contacts, 0 runs, no new alarm | `compare_live.sh` before and after; the counts of `DIG-b4-go-live.md` | PASS: 2547 the same, 0 unexplained; counts unchanged |
| 9 | **The real digest arrives, and Zeeshan judges it, before the merge:** it is in his inbox; every line true; nothing there that shouldn't be; each link opens the right page; Stop stops it. Sent only after his yes on the day | His words on each of the four, in the review | PASS: Zeeshan's words, in the review |
| 10 | **Resend's own unsubscribe page,** opened from this digest without pressing its button (`DIG-b4-go-live.md`, "For b5", 3): does it show a contact's name, so the run's mark? If it does, he gets a picture and decides, with the recommendation there (`MARKS` to `false`), before any resident gets a digest | A picture of the page; his decision if one is needed; both in the review, no address in them | PASS: no name, mark or address on the page, so no decision needed; picture in the review |
| 11 | **K6: does Resend's daily count include Broadcasts?** Read just before this Broadcast and again after it reads "sent", both between the same two midnights UTC. Other emails of those minutes, looked up in Resend's list, are taken off. First with calls that only read. If those don't carry the count, a second code email to his own address, only with a yes of its own | Both numbers and the answer, in the review | PASS: not counted. 2, with 2 code emails and 2 Broadcasts before it that day |
| 12 | **Afterwards nothing is left, before the merge:** 0 settings rows, 0 contacts on both sides, 0 runs, still off everywhere and on hold, no new alarm that isn't explained | The counts and Resend's lists, in the review | PASS: 0 everywhere, no new alarm |

## Asked of Zeeshan on the day, each with a yes of its own
1. Digest settings for his account in the test community `e2e`: Weekly, English. Weekly, because it shows the most.
2. Right before `send`: this one email, to the masked address `look` shows.
3. Only if K6 needs it: a second code email to his own address.
4. Before `clean`: that the deployed sender may delete his contact at Resend and make its first daily check, the first proof of timer, server and key together. Without this yes the script deletes the contact.

## Out of scope
Lifting the hold, switching a community on, the trial (DIG-d), any resident. Screens: none change. Help, Privacy Policy, Terms: nothing.

## Prior art
| Piece | Existing | Decision |
|---|---|---|
| A change tried and undone in a function | `digest_someone_due` (b3) | REUSE the pattern |
| Content, sections, state | `digest_content`, `digest_state` (a1, a2) | REUSE, unchanged |
| The morning at Resend | `run.ts`, `digest.ts` | REUSE, unchanged |
| A by-hand script with a limit, a lock and nothing readable | `tests/email/send.mjs` (b1) | EXTEND the way of working |

## Files
New: `supabase/commons/migrations/20270106100000_digb5_owner.sql` · `tests/sql/rollback/20270106100000_digb5_owner.down.sql` · `tests/sql/s103_digb5_owner.test.sql` · `tests/email/owner.mjs` · `tests/email/owner.test.mjs` · the review. Changed: the list of digest functions in `s85`, `MIN_CHECKS`; at close-out `ROADMAP.md`, `architecture.md`, `DIG-b-plan.md`.

## Premortem
| It went wrong because | Prevented by |
|---|---|
| A resident got the email | Row 1, row 4; the hold stays; no switch is ever on outside the undone step |
| The timer deleted the contact while he was still reading, so Stop and the links looked broken | The contact isn't told to Commons before `clean`; the go-live says so |
| Send's answer got lost and he got it twice | `run.ts` presses Send once; a later start only looks (row 4) |
| A settings row stayed behind and made him a reader once `e2e` goes on | `clean`, row 12 |
| It was taken as proof of the whole morning | "What it proves, and what not"; DIG-d is still a trial |
