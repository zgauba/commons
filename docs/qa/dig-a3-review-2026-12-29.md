# DIG-a3 review: taking readers off Resend's list, and stopping (2026-12-29)
Contract: `docs/plans/DIG-a3-contract.md`. Tier 3 (data, personal data, a migration): database, security and code review. Zeeshan approved the plan, including its live database update once the rehearsal and reviews pass, on 2026-12-29.

## What it adds
- A list of the contacts Commons has at Resend, and which must be deleted there. Off, a deleted account, a pause or a community switched off: the contact goes on the list at once, with no link to the person.
- A hold on everyone's digest after 2 spam reports or 3 bounces in 30 days, or when Resend refuses us. Only a person can lift it. Everyone is held from the start.
- Notes of what the owner must be told. Telling comes with DIG-b.
- It sends nothing, calls nothing outside, and adds no job.

## Rehearsals on the copy
| Version | Result |
|---|---|
| `62f5e213` | 8,005 checks passed, `REHEARSAL PASS` |
| `bcdd0366`, after the reviews | 8,021 checks passed, `REHEARSAL PASS`; undo run with rows and holds in place: structure identical, 2,630 lines |

51 faults planted one at a time: all caught, on both versions. 13 more for the review fixes: all caught. One of them, the right to lift a hold granted to the server key, is caught by the check of rights (F11); the call itself is refused either way, because that key can't reach the private schema.

Older test files changed, only in the three places the contract names: `s85` D03 (number of digest functions) and D28 (who may call the new four), `s86` E40/E41 (the 13th reader). `run.sh` also prints a probe's times and has a higher minimum.

## Findings
Round 1 at `62f5e213`: 0 critical, 0 high in all three.
| Review | Finding | Severity | Disposition |
|---|---|---|---|
| Database, code | An address changed while the contact was being saved could leave the old one at Resend, counted as wanted | Medium, low | Fixed: the save takes the time the address was read; four tests |
| Code | Test F15 could never fail (an empty answer isn't false) | Medium | Fixed, and the same trap closed in F24, F56, F85 and the list of row 17; five more made strict |
| Code | What to do when a report wasn't counted was written only in the migration | Medium | Fixed: under "Left for DIG-b" |
| Code | The measured times weren't in the contract | Medium | Fixed |
| Code | Row 6's wording, one column and the start of the 3 days weren't in the contract | Low | Fixed; row 6 re-agreed |
| Code | The plan's bounce rule was the old one | Low | Fixed |
| Database | The 3-day test could wait a day longer over a few milliseconds | Low | Fixed: 30 seconds' margin |
| Database, security, code | A comment promised too much: a timeout undoes the pause too | Low | Fixed; Resend sends the message again |
| Security | The server key can turn a community's digest switch on | Low | Confirmed on live by a read-only query, and older than this part. Accepted here: the key can't lift the hold. DIG-a4 checks the hold at every step |
| Security | A stolen key can empty the list to delete | Low | Handed to DIG-b: the full comparison weekly, and after any change of key |
| Security | No limit on how much the key can store | Low | Accepted: whoever has that key can already write to other tables. DIG-b tells the owner about many alarms in one message |
| Security, database | A contact deleted at Resend while its reader comes back | Low | Handed to DIG-a4: "not found" means make a new one; deletions and hand-overs never together |
| Security, database | A message with a bad id can never be counted | Low | Handed to DIG-b: check the id before calling; one still not counted reaches the owner |
| Security | A wrong id could put an address in the database's log | Low | Fixed: refused as `BAD_ID` before anything is written |

Round 2 at `bcdd0366`: database READY, 0 open. Code: approved, 0 critical, 0 high; 1 low: the sentence under row 6's re-agreement said a little too much about the order. Fixed, together with both reviewers' notes for DIG-a4 and DIG-b.

The security review read `62f5e213`. The later changes to the migration are its own suggestion (`BAD_ID`), the time argument, the margin and a comment; no right or grant changed except the new signature in the same revoke, which the database review checked.

## Plan conformance (code review)
| Plan rows | Built as agreed? |
|---|---|
| 1 to 14, 16, 17 | FOLLOWED |
| 15, the times written down | FOLLOWED (after round 2) |
| 18, 19, the fingerprint, rehearsal and undo | FOLLOWED in the diff; the runs are in the table above |
| 20, reviews saved | FOLLOWED: this file |
| 21, the legal and Help list | FOLLOWED |
| 22, live | After the merge |
| Prior art, 10 rows; Decided lines, 10 | FOLLOWED; no duplicates found |

## Evaluator
### Evaluator — DIG-a3, round 1 (final), 2026-12-29, HEAD f9311d18, contract 300718f5
Repo: /Users/zeegauba/code/commons/.claude/worktrees/diga2

"Rehearsal" below is my own run at this HEAD, on the throwaway copy on the Mac mini: `tests/sql/rehearse.sh <migration>` → 8,021 checks, 87 test files, `REHEARSAL PASS`. I read `s87` in full, so each F-number is an assertion I read and that ran green. "Undo harness" is my own script. It worked on an exported copy of HEAD in the scratchpad, never in the repo.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Sends nothing, no outside call | PASS | `s87` F01–F03 (function bodies) and F91 (both queues) green. Undo harness: 18 jobs before, 18 after. `git diff origin/main HEAD -- supabase/commons/functions commons` is empty |
| 2 | Two locks | PASS | F04–F07, F11, F15, F55, F56 green. Undo harness: the only alarm right after the migration is an open `by_hand` hold, and `digest_on` is false in both communities on the copy |
| 3 | When a contact must be deleted | PASS | F16–F29: 15 named cases, plus the community switch, plus hold and lift. Each is read before and after |
| 4 | No trace of the person | PASS | F20–F22 (every column, and all three tables searched for id, address and fingerprints); F30 (row gone once deletion is confirmed) |
| 5 | A contact is never forgotten | PASS | F31–F36, F38, F92–F95 green, covering all three named cases |
| 6 | Handing out deletions | HUMAN | `weaker re-agreement:` the agreed Check said "longest waiting first" with no exception. The new one lets a contact that failed go behind others, even if it has waited longer. new proof: PASS (F42–F54: 101 waiting, 9:59 and 10 minutes, 50th failure, malformed answers). It also adds a gain: failing contacts can't block the rest. But that makes it a changed outcome, not a rewording, so only Zeeshan can accept it |
| 7 | Strangers on Resend's list | PASS | F39–F41 green (known, unknown, already waiting, empty list) |
| 8 | Stopping one person | PASS | F57–F63: compared with `jc_digest_event`, each message sent once and twice |
| 9 | Stopping everyone | PASS | F64–F68: 36 step sequences with alarms before and after and the hold read, plus two reports from two different communities. I matched the sentences of the Check to named cases |
| 10 | One lock before counting | PASS | F08 (no lock before), F09 (`pg_locks` after a call), F10 (order in the function body) |
| 11 | What the owner must be told | PASS | F64–F76 green: just under and over 3 days, clean-up on successive days, the table's columns |
| 12 | Pausing never fails | PASS | F77–F79 green. Undo harness: with the alarm insert made to fail, the log read `WARNING: jc_digest_mail: reported not counted, error P0001`, with no address in it |
| 13 | Daily clean-up | PASS | F80–F86, and case `r31 c r2` (29 days apart, handled 31 days after). `s64`, `s65`, `s71`, `s77`, `s81` are not in the branch diff and ran green |
| 14 | Rights | PASS | F11–F15, F56 and `00_grants.test.sql` (unchanged) green. My fingerprint, which includes grants: no other existing function changed |
| 15 | Time for 1,000 readers | PASS | Probe run by me, after the migration: weekly 2.3 s, first daily 2.4 s, slowest single 12 ms, `digest_admins` 5.2 ms. Before: 2.3 s, 2.4 s, 18 ms, 5.3 ms. The probe checks the sizes of the made-up community (MS1). Times are written in the contract |
| 16 | The 13th reader | PASS | `s86` E41 now fails unless 13 distinct readers were compared; green. Its diff strengthens the test |
| 17 | Every notification kind decided | PASS | F87 (28 kinds, both ways), F88 (made-up kind), F89 (removed kind), F90 (renamed line) green |
| 18 | Only the clean-up differs | PASS | My fingerprint: 380 functions before, 390 after, only `records_retention` changed, 0 missing. The structure diff removes or changes no other existing line. Of the 86 earlier test files only `s85` (D03, D28) and `s86` (13th reader) differ; neither is weakened |
| 19 | Rehearsal and undo | PASS | `REHEARSAL PASS`, 8,021 checks; `MIN_CHECKS` raised from 7,690 to 8,021. Undo run by me with 3 contacts, 3 message ids, one lifted and one open hold in place: catalog identical (2,232 lines), 380 functions identical, full `pg_dump` schema identical |
| 20 | Reviews saved | PASS | `docs/qa/dig-a3-review-2026-12-29.md` covers database, security and code, with 0 critical and 0 high open. It says itself that the security review read `62f5e213`, not the later fixes |
| 21 | Legal and Help list | PASS | The diff of `LAUNCH-legal-help.md` adds the contact id, the 32-day message ids "with no person in them" (P3), and the Help text (H1). Nothing changed under `commons/` |
| 22 | Post-merge: live matches | DEFERRED | Needs the migration on live. The `compare_live.sh --without` run before the apply is also still to do; I did not touch live |

Intent check: found. PASS recorded for `3f97ac94`, the contract as added in `bd19455c`, repo `zgauba/commons`. It is the only contract the branch adds.

What would clear the open row:
- **Row 6:** Zeeshan accepts the re-agreed order (a failed contact goes behind those already waiting when it was last tried).

PASS 20 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY
Proofs run:
- `tests/sql/rehearse.sh supabase/commons/migrations/20261229200000_diga3_digest_stops.sql`, once.
- The speed probe with its documented command, once. That command also runs the suite next to it, so the suite ran a second time: also 8,021 and PASS. It was not a retry.
- The undo harness, three times. In the first two, my own function list was unsorted and reported a false difference; the catalog matched each time. The third, sorted, was identical throughout.
- Git diffs as cited.

CI checks read: none. No row needs one, and no workflow on the base runs the SQL suite. The branch is not pushed and has no PR yet.
Possible flakes: none
Re-agreed rows: #6 weaker (HUMAN), (self)
Disputes: none
EVALUATOR: NOT READY head=f9311d189aac76950b706c5800bcc266f9e79851 contract=300718f5

## Zeeshan's answer, and live
Row 6: accepted by Zeeshan on 2026-12-29, with his word to merge. The verdict line below stays as the evaluator gave it.

Applied to live before the merge, 2026-12-29: compared before with `--without` (2,228 items the same, 0 unexplained) and after (2,272 the same, 0 unexplained).

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=f9311d189aac76950b706c5800bcc266f9e79851 contract=300718f5
CODE-REVIEW: critical=0 high=0 head=bcdd0366fd587a4f76da79b2e80cb7532d2daf55
