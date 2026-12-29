# DIG-a4 review: the morning run (2026-12-29)
Contract: `docs/plans/DIG-a4-contract.md`. Tier 3 (data, personal data, a migration): database, security and code review. Zeeshan's go on 2026-12-29, 22:27, covers the plan, the build, the live database update after a clean rehearsal and reviews, and the merge.

## What it adds
- Each weekly reader gets their own weekday, spread evenly.
- A slow start: 20 emails a morning at first, then 40, 80, and no limit.
- One morning's run, in six steps that the sender (DIG-b, not built yet) will call: start, hand over, answers, last check, result, emptied.
- It sends nothing, calls nothing outside and adds no job. The digest stays off in every community and held for everyone.

## Runs on the copy
| Version | Result |
|---|---|
| `bdc4528d`, first build | `REHEARSAL PASS` |
| `7e82d381`, after round 1 | 8,341 checks, `REHEARSAL PASS` |
| `a098dac1`, after round 2 | 8,347 checks, `REHEARSAL PASS`. The 6 new checks: 1 is a control; on the SQL before the fix the other 5 fail, and so does the corrected G181 |
| `b7cc681e`, after round 3 | 8,350 checks in 88 files, `REHEARSAL PASS`. On the SQL before it, G188 (off, deleted) and the second G189 fail |

At `b7cc681e` as well:
- **Undo**, run with readers, days and runs in place: 2,275 lines of structure before and after, no difference; 3 readers kept.
- **Fingerprint:** 390 functions before, 403 after; changed only `jc_digest_get`, `jc_digest_mail`, `records_retention`; 0 missing; 18 scheduled jobs.
- **Speed:** 1,000 readers in 4.8 s together, the slowest single call 0.2 s (limits 90 s and 7 s).

## Findings
| Round | Review | Finding | Severity | Disposition |
|---|---|---|---|---|
| 1, `a787b907` | Database | 2 high, 1 medium, 7 low: among them the 3% rule's window, an old address's contact handed out, two calls that could break each other off, one failure counted twice, Daily then Weekly on the own day, time zones | High to low | All fixed with tests, except an index on `community_id`: the table holds one run at most |
| 1 | Security | 3 medium, 3 low: among them mixed-up ids, and hand-overs never answered | Medium, low | Fixed; the check now names who was never answered (`unanswered`), and emptying says it per contact (`answered`) |
| 2, `7e82d381` | Database, security | After a mixed-up answer the reader's own contact dropped off the list to empty | Medium, low | Fixed: it keeps a row of its own (G181, G187) |
| 2 | Database | The date of the own day could move back after a late report | Low | Fixed (G190) |
| 2 | Database | The number of "ready" could be too high | Low | Fixed (G189) |
| 2 | Code | Some proofs claimed more than was tested | Medium | Fixed: every table is searched, the answers are timed, the cells name the right tests |
| 2 | Code | An unreachable condition; three unclear comments; two older checks loosened too far; plan lines out of date | Low | Fixed |
| 2 | Code | "Waiting" can show while there is room | Low | A note for DIG-c in `DIG-plan.md` |
| 2 and 3 | All three | A contact of someone who turned the digest off or deleted their account could be taken over for another reader | Medium | Fixed: any stored contact that isn't this reader's is refused (G188: off, deleted, new address) |
| 3, `a098dac1` | Database | An address that moves between members costs one email | Low | A rule for DIG-b: delete before a run starts |
| 4, `b7cc681e` | Database, code | Wording of the rules for DIG-b; which tests the contract cites | Low | Fixed in the plan and contract; no code |

Open at `b7cc681e`: database 0 critical, 0 high, 0 medium; security 0 in all; code 0 critical, 0 high, 0 medium.

**Accepted limit:** Commons stores no address with a contact's id. If the sender reports a reader's own old contact as the new one, Commons can't see it. The rule for DIG-b covers it, and DIG-b must test it.

## Live
Applied 2026-12-29 in one transaction with its history row (`20261229230000_diga4_digest_run`), the SQL exactly as reviewed at `b7cc681e`. `compare_live.sh`: PASS before, 2,272 items, and after, 2,338 items, 0 unexplained. Read back: digest off in `jubail` and `e2e`, 1 open hold, 0 settings, contacts, runs and readers, 18 scheduled jobs; the six new functions can be called by the server key only.

## Plan conformance (code review)
| Plan rows | Built as agreed? |
|---|---|
| 1 to 21, 23 | FOLLOWED |
| 22, reviews saved | FOLLOWED: this file |
| 24, live | FOLLOWED: see below |
| Prior art, 7 rows | FOLLOWED; `digest_run_count` repeats the few lines of `digest_count`, because row 20 leaves that one unchanged |
