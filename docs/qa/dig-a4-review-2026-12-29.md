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
| 22, reviews saved | Not judged by the code review: this file |
| 24, live | Not judged by the code review: see "Live" above |
| Prior art, 7 rows | FOLLOWED; `digest_run_count` repeats the few lines of `digest_count`, because row 20 leaves that one unchanged |

## Evaluator
### Evaluator — DIG-a4, round 1 (final), 2026-12-29, HEAD 643a8154, contract 38460132
Repo: /Users/zeegauba/code/commons/.claude/worktrees/diga4

How I tested:
- **Rehearsal A** (`tests/sql/rehearse.sh` with the days probe): `REHEARSAL PASS`, 8,350 checks, 88 files, each in exactly one part. `s88` raises on any mismatch, so a pass means every G-check below held. I read all of `s88`.
- **Rehearsal B** (the same command with the speed probe). The script always runs the suite beside a probe, so the suite ran a second time. It was already green in A, so B was not a retry.
- **Catalog and undo run**: my own script on the Mac mini's throwaway copy. It took the repo's `catalog.sql` before the migration, after it, and after the undo.

No GitHub workflow runs the SQL suite, so it is a local proof.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Sends nothing, no outside call | PASS | G01 (function bodies), G03 and G170 (both queues +0) green. Catalog run: 18 jobs before, 18 after. `git diff origin/main` on `supabase/commons/functions` is empty |
| 2 | Both locks hold | PASS | G04, G05, G31, G32, G43, G106–G109, G184 green. Catalog run, straight after the migration: 1 open hold, 0 communities on |
| 3 | Own weekday, spread evenly | PASS | G10–G21 green: 70 readers give 10 on each day, tie, three ways, unconfirmed, lock before the count. The lock is shown by `pg_locks` and position in the code, as the Proof names, not by two live sessions |
| 4 | The day stays | PASS | G22–G27 green |
| 5 | Existing weekly readers get a day | PASS | Days probe passed in rehearsal A: 9 weekly readers in confirm order, the daily and unconfirmed ones without a day. "0 readers on live" is a live fact I did not check |
| 6 | Who is due | PASS | G40–G47, G185, G186 green. They walk 8 mornings after sent, unknown, failed and no run |
| 7 | Slow start | PASS | G50–G63 green, including mornings 14/15/21/22/28/29, mornings without an email, and second tries (18 + 2 = 20) |
| 8 | When a run starts | PASS | G30–G39 green: 08:59, 09:00, 11:59, 12:00, every reason, lock before the look |
| 9 | Handing over | PASS | G70–G82, G180 green. The marker is in the hand-over (G76) and in no other public table (G80). The only log line holds an error code (G82) |
| 10 | The sender's answers | PASS | G83–G93, G181, G183, G188, G189 green |
| 11 | The last check | PASS | G100–G110, G181, G184 green. A second ask gives `go: false` |
| 12 | What happened is recorded | PASS | G111–G122, G185, G190 green, including the parcel cases after sent, failed and unknown |
| 13 | Emptied before anything else | PASS | G130–G143, G181, G182, G187 green |
| 14 | No trace of the person | PASS | G150 (off and deleted at 5 stages), G151 (all public tables), G152–G154 green |
| 15 | Three bounces and 3% | PASS | G160 and G161 green: 3 of 100 holds, 3 of 101 does not, 2 reports of 1,000 hold. `s87` has no diff and passes |
| 16 | A stuck run makes one alarm | PASS | G135–G138, G141 green |
| 17 | The settings answer | PASS | G17, G18, G20, G22, G52, G53, G62 green. Against the undo script's old body, `jc_digest_get` only gains `day` and `queued`. The `s85` edits are D03, D28 and D55, none of them a check of this answer |
| 18 | Rights | PASS | G02, G05–G09 and `00_grants` green. Catalog: only the six new functions are open to `service_role`; `digest_resume` can be called by `postgres` only; no existing signature or caller changed |
| 19 | 1,000 readers fit | PASS | Rehearsal B: `start 0.1 s, give and answers 4.4 s, check 0.1 s, result 0.0 s, emptied 0.1 s, together 4.8 s, the slowest call 0.2 s, 1000 with something to say` |
| 20 | Only three functions differ | PASS | Catalog: 393 functions before, 406 after (+13, 0 missing). The builder's 390 and 403 count differently; the difference is the same. Changed: only `jc_digest_get`, `jc_digest_mail`, `records_retention`. Existing tables change only as "Shape" says. The only edits to earlier tests are D03, D28, D55, E04 and E81, each as agreed |
| 21 | Rehearsal and undo | PASS | `REHEARSAL PASS`, 8,350 checks (8,021 before), `MIN_CHECKS` 8,350. Undo with 11 readers, 9 days, one open and one finished run in place: catalog identical line for line, 11 readers kept |
| 22 | Reviews saved | PASS | `docs/qa/dig-a4-review-2026-12-29.md` covers database, security and code, with 0 critical and 0 high open at `b7cc681e`. Only `docs/` changed since. The harness record confirms the code review (0/0 at `b7cc681e`); for database and security the saved file is the only source |
| 23 | Launch list | PASS | P3 has the own weekday, when the last daily email was built, and the place. H1 says a new reader may wait. `git diff origin/main` on `commons/` is empty |
| 24 | Post-merge: live matches | DEFERRED | Needs the live database, which I must not read. The builder says the migration is already on live; I did not verify that. After merge: `compare_live.sh` PASS and the read-only count |

PASS 23 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → READY

**Contract history:** added in `65834e9a` with hash `ebf5e692`. All 24 Check and Proof cells are unchanged since; only Pass/Fail cells were filled in.
**Intent check:** PASS on record for `ebf5e692`, zgauba/commons.

Proofs run (each once): rehearsal A with the days probe; rehearsal B with the speed probe; catalog and undo run; `git diff` on functions, `commons/`, `s60`, `s85`, `s86`, `s87`, `.github` · CI checks read: no row needs one. For information, all 6 PR checks pass on this HEAD (design-guard, plan-followed, repo-rules, review-saved, secret-scan, Cloudflare Pages)
Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: READY head=643a8154c432938e103f6ab8f21823e182332901 contract=38460132

## Merge evidence
TIER: 3
EVALUATOR: READY head=643a8154c432938e103f6ab8f21823e182332901 contract=38460132
CODE-REVIEW: critical=0 high=0 head=0970115a4925861bd9cd97fceef6e7af5cc43eb9
