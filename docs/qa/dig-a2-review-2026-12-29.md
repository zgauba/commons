# DIG-a2 review: what the digest says for each reader (2026-12-29)

Tier 3 (database). Contract: `docs/plans/DIG-a2-contract.md`. Read only, nothing calls it, it can't send. No screen changes.

**Rehearsal on the copy:** `REHEARSAL PASS`, 7,690 checks in 86 files, with the data probe. **Undo**, with a filled column and rows in place: structure identical.

## Reviewers
All three read `8a53d12b`.

| Reviewer | Critical | High | Medium | Low |
|---|---|---|---|---|
| `database-reviewer` | 0 | 0 | 0 | 3 |
| `security-reviewer` | 0 | 0 | 0 | 2 |
| `code-reviewer` | 0 | 0 | 1 | 3 |

The security review found no way for a reader to receive something they should not see.

## Findings
| # | From | Finding | Disposition |
|---|---|---|---|
| 1 | Code, medium | Line order untested in Bookings, Marketplace and Borrow: a cancelled booking could fall off the five lines unnoticed | Fixed: E57, E58. Reversing each order fails |
| 2 | Code, low | Which five are kept was proved for pets only | Fixed: E26 covers all five title sections, with ties. Removing each tie-break fails |
| 3 | Code, low | The phone's own rule for "sign-ups open" isn't named | Fixed: a line under "Where it differs from the app" |
| 4 | Code, low | E05 looks for digest jobs, not the total | Accepted: an earlier test file removes a job on the copy, so the total depends on the order. Counted directly instead: 18 without the migration, with it, and after the undo |
| 5 | Security, low | The note for whoever builds the email says only "escape" | Fixed in the migration's header: strip, cut, escape, no links |
| 6 | Security, low | The marker test doesn't seed every private column | Fixed: E56, every title equals exactly one seeded title; pet prompts, personality and good-to-know covered by E12 |
| 7 | Database, low | A cat can be in both the "due" and the "overdue" number | Accepted, and the Decided line now says so |
| 8 | Database, low | A thing to borrow can have two lines | Accepted as in For You: they ask for two different things. Decided line added |
| 9 | Database, low | The Cats role is looked up for every vet row | Fixed: once |
| 10 | Database, for DIG-a3 | An item saved while a build runs could miss the daily; `digest_admins` has no index on `jc_admin_notices` | Written under "Left for later". The margin can repeat an item in two dailies, which is better than losing it |

## Tests that prove themselves
About 150 deliberately broken versions were run on the copy. Those that got through led to new checks, except a few that a second guard or a table constraint already covers.

## Contract
Row 13 re-agreed (self): two earlier test files hold exact lists that the new trigger and functions had to join. Both stay exact.

The code reviewer read the fixes again at `407bd31d`: 0 at every level.

Known gap, not a fault: the check against For You (E41) covers 12 of the 13 readers. The evaluator compared the 13th, the other community's admin, itself: equal. DIG-a3 adds it to the test.

## Evaluator

### Evaluator — DIG-a2, round 1 (interim), 2026-12-29, HEAD 407bd31d, contract a17389b2

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Can't send, can't write, nobody can call it; 18 jobs | PASS | Rehearsal ran `s86` green (E01–E06, E53; I read the asserts; every digest is built with `transaction_read_only` on). My own count on the copy: jobs 18 before, 18 with the migration, 18 after undo. Diff lists nothing under `supabase/commons/functions/` |
| 2 | Marker test, 13 readers, 39 results | PASS | `s86` E06–E11 and E56 green. Lists are written out by hand, not derived from the code. The role list is read from the DB constraint. Both broken copies must fail with a named leaked marker (E08, E09) |
| 3 | No names, homes, phones, notes, ids | PASS | `s86` E12–E16 green: exact set of 8 keys; every id is the link of its own line; 0 private markers |
| 4 | Each line, inside and outside its limit | PASS | `s86` E19–E22 green: 185 cases x 3 zones x 5 digests, count asserted at 2,775; E20 weekly ignores the last daily; order E30, E57 |
| 5 | "New since last daily", first daily, 60 days | PASS | `s86` E19–E24 green; modes D/F/W/X per case, 1-second limits, later moment, three days without email |
| 6 | Nothing to say gives null | PASS | `s86` E31, E32 green: every state named, daily and weekly, each checked to have content before |
| 7 | Switched off, role ended, home left | PASS | `s86` E33–E39 green. "By an old code" is tested for the community role only; that is complete, because `20261214100000_re2_retire_events_code.sql` allows no other role by code (my attempt to insert an events code was refused by the constraint) |
| 8 | 5 lines, then how many more | PASS | `s86` E25–E29, E58 green: 5, 6 and 12 items in five sections, tie order, six numbers give 5 and 1 |
| 9 | Community's days | PASS | `s86` E18 and the row 4 cases green in Dubai, UTC+14 and UTC-11, at 23:59 and 00:00 |
| 10 | Agrees with the app | PASS | `s86` E40–E45 green, using the real `jc_home_for_me()` and `jc_push_claim`. `s86` compares only 12 of the 13 readers with For You; the other community's admin is missing. I ran that one in a scratch copy: equal, all 13 match |
| 11 | Sign-ups opened is remembered | PASS | `s86` E46–E52 green, through the organizer's real functions |
| 12 | Existing events | PASS | Probe: 4 checks passed (ME1–ME4; I read them) |
| 13 | Existing functions unchanged; earlier files pass unchanged | HUMAN | `weaker re-agreement: "all 85 earlier test files pass unchanged" lowered to 83, with s60 and s85 edited; new proof: PASS`. My fingerprint: 370 before, 0 changed, 0 missing, 10 added; catalog diff is one column, one trigger and the ten functions; full suite green. The two edits (read in the diff) add one trigger name and change a count from 14 to 24; both checks stay exact |
| 14 | Rehearsal passes; undo restores | PASS | `rehearse.sh` with the probe: "7690 checks passed: 86 test files", `REHEARSAL PASS`; `MIN_CHECKS=7690`. My undo run with the column filled in 6 rows: catalog identical (2,220 lines), `pg_dump` schema identical, event rows identical |
| 15 | Reviews saved, 0 critical / 0 high | PASS | `docs/qa/dig-a2-review-2026-12-29.md` lists database, security and code reviews, each 0 critical and 0 high. It says all three read `8a53d12b`, one commit before HEAD |
| 16 | LAUNCH-legal-help lists contents | PASS | Rows P3 and H1 name every item in the Check and what is never contained; the diff lists nothing under `commons/` |
| 17 | Post-merge: live matches the repo | DEFERRED | Starts with `Post-merge:`; its proof reads live after the apply |

PASS 15 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY

Interim round, so never READY. No row fails. One HUMAN row (13) is open and will also block READY in the final round until Zeeshan accepts it.

**For Zeeshan, row 13:** the agreed row said all 85 earlier test files pass unchanged. Two had to be edited, because they hold exact lists of what exists and this change adds a trigger and ten functions. The builder agreed that with itself. I found nothing loosened in either file. Recommended action: accept.

**Notes that change no verdict**
- Intent check: PASS on record for the contract as added (`8ddc6e49`, this worktree, zgauba/commons).
- The contract also changed outside the Done-when table, with no `Re-agreed` line: one extra row under "Where it differs from the app on purpose" (follows from row 11 as agreed), two Decided lines (a cat can be in both vet numbers; a borrow item can have two lines), and the DIG-a3 "left for later" text. No Check cell changed, and I found no bar lowered by these.
- The suite ran here, not in CI: no workflow on the base runs the SQL tests.
- My first scratch run stopped at the refused events code described in row 7. I removed that addition and ran the scratch copy again; that was my own probe, not a contract proof. The contract's rehearsal ran once.

Proofs run (each once): `tests/sql/rehearse.sh --before tests/sql/probes/diga2_events_before.sql --after tests/sql/probes/diga2_events_after.sql <migration>`; own scratch run on the copy (fingerprints, job counts, catalog and schema diff, filled-column undo, 13-reader For You comparison); git diffs · CI checks read: none
Possible flakes: none
Re-agreed rows: #13 weaker (HUMAN), (self)
Disputes: none

### Evaluator — DIG-a2, round 2 (final), 2026-12-29, HEAD 400881ea, contract 0d850a47

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Can't send, can't write, nobody can call it; 18 jobs | PASS | My rehearsal ran `s86` green, including E01–E05 and E53. I read those asserts: function bodies, rights of the three API roles, outside callers. Every digest is built with `transaction_read_only` on. My structure listings show 18 scheduled jobs without the migration, 18 with it and 18 after the undo. All ten new functions show `may call: postgres` only, or no API role by E03. Nothing in the diff under `supabase/commons/functions/` |
| 2 | Marker test, 13 readers, 39 results | PASS | `s86` E06–E11 and E56 green. The lists of what each reader may see are written out by hand. Roles are read from the database constraint. Both broken copies must fail on a named leaked marker (E08, E09) |
| 3 | No names, homes, phones, notes or ids | PASS | `s86` E12–E16 green: exactly the 8 allowed keys, every id is the link of its own line, 0 private markers |
| 4 | Each line, inside and outside its limit | PASS | `s86` E19–E22 green: 185 cases x 3 time zones x 5 digests, with the count asserted at 2,775. E20: a weekly ignores the last daily email. Order: E30, E57 |
| 5 | "New since the last daily", first daily, 60 days | PASS | `s86` E19–E24 green: limits to 1 second, a later moment, three days without an email, last email 60 days ago |
| 6 | Nothing to say gives null | PASS | `s86` E31 and E32 green: each state in the Check, daily and weekly, each first confirmed to have something to say |
| 7 | Switched off, role ended, home left | PASS | `s86` E33–E39 green. "By an old code" is tested for the community role only. That is enough: `jc_codes_scope_check` allows only `join` and `community` |
| 8 | 5 lines, then how many more | PASS | `s86` E25–E29 and E58 green: 5, 6 and 12 items in five sections, which five are kept, six parcels in one line, six numbers give 5 and 1 |
| 9 | The community's days | PASS | `s86` E18 and the row 4 cases green in Dubai, UTC+14 and UTC-11, at 23:59 and 00:00 |
| 10 | Agrees with the app | PASS | `s86` E40–E45 green, using the real `jc_home_for_me()` and `jc_push_claim`. `s86` compares 12 of the 13 readers with For You. I ran the 13th (the other community's admin) in a scratch copy: digest `cat_report 6`, For You `cat_report 6`. All 13 match |
| 11 | Sign-ups opened is remembered | PASS | `s86` E46–E52 green, through the organizer's real functions |
| 12 | Existing events | PASS | Probe: "4 checks passed" (ME1–ME4; I read them) |
| 13 | Existing functions unchanged; earlier test files pass unchanged | HUMAN | `weaker re-agreement: "all 85 earlier test files pass unchanged" lowered to 83, with s60 and s85 edited; new proof: PASS`. Structure without and with the migration: 0 lines changed or missing; added are one column, one trigger and ten functions. Full suite green. The two edits add one trigger name (s60 E81) and change a count from 14 to 24 (s85 D03); both checks stay exact |
| 14 | Rehearsal passes; undo restores | PASS | `rehearse.sh` with the probe: "7690 checks passed: 86 test files", `REHEARSAL PASS`; `MIN_CHECKS=7690`. Undo with the column filled on 6 events: structure identical line for line (2,220 lines), event rows unchanged |
| 15 | Reviews saved, 0 critical / 0 high | PASS | `docs/qa/dig-a2-review-2026-12-29.md`: database, security and code reviews, each 0 critical and 0 high. They read `8a53d12b`. Since then the migration changed only in a header comment and one role lookup wrapped in a sub-select; the file says the code reviewer read the fixes again at `407bd31d` |
| 16 | LAUNCH-legal-help lists the contents | PASS | Rows P3 and H1 name every item in the Check and what is never contained. `git diff origin/main` lists nothing under `commons/` |
| 17 | Post-merge: live matches the repo | DEFERRED | Starts with `Post-merge:`; its proof reads live after the apply |

PASS 15 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY

**The only thing blocking READY is row 13, and another evaluator round won't change it.**
- The contract now says Zeeshan accepted it ("Merge both", in answer to "Do you accept … the two test-file edits"). My rules label a lowered row HUMAN whoever the line names, because I can't verify the acceptance.
- His words "Merge both" do appear in the session text I was given. The question he was answering does not.
- To clear it, Zeeshan's acceptance of the s60 and s85 edits has to be confirmed outside this evaluation. I found nothing loosened in either file. Recommendation: accept.

**Notes that change no verdict**
- Intent check: PASS on record for the contract as added (`8ddc6e49`, zgauba/commons).
- HEAD is not pushed. PR #257 on GitHub is still at `defb313d`; its checks were green there and have not run on `400881ea`. No contract row depends on them.
- Since round 1 (`407bd31d`) nothing under `supabase/` or `tests/sql/` changed; the merge brought in only main's light-mode work.
- The contract also changed outside the Done-when table without a `Re-agreed` line: one row under "Where it differs from the app on purpose", two Decided lines and the DIG-a3 "left for later" text. No Check cell changed, and I found no bar lowered by these.
- The SQL suite ran on the copy, not in CI: no workflow on the base runs it.
- My 13th-reader run used an edited scratch copy of `s86`, and `rehearse.sh` runs the whole suite around it. So the suite ran a second time there, also green. It is not the contract's proof, which ran once and passed first time.
- Scratch files, including the rehearsal log: `eval-diga2-r2/`. The repo was not changed.

Proofs run (each once): `tests/sql/rehearse.sh --before tests/sql/probes/diga2_events_before.sql --after tests/sql/probes/diga2_events_after.sql supabase/commons/migrations/20261229170000_diga2_digest_content.sql`; own scratch runs on the copy, one at a time (structure without the migration, with it, and after a filled-column undo; 13-reader For You comparison); git diffs · CI checks read: none needed for a row
Possible flakes: none
Re-agreed rows: #13 weaker (HUMAN), one line (self), one line naming Zeeshan
Disputes: none

Row 13: Zeeshan accepted it on 2026-12-29, "Merge both", in answer to a question that named the two test-file edits.

## Live, 2026-12-29 (row 17)
Applied after the final round and before the merge, as `/db-rehearse` asks.

- `compare_live.sh`: PASS before, with `--without` (2,216 same, 26 known, 0 unexplained), and after (2,228 same, 26 known, 0 unexplained).
- Read-only counts: digest on in 0 communities; 0 digest settings; 9 events, `signups_opened_at` empty in all; 18 scheduled jobs, all active; history row present; trigger on; 10 functions, callable by none of the three API roles.
- Security advisor: the new functions and column aren't mentioned.

## Recorded for zgauba/commons#256 (LNC), after its merge
Zeeshan accepted the pictures ("Merge both"). commons.ae serves both stylesheets of `586196eb`; live screenshots in light, English and Arabic, looked at and sent. While they were taken, within minutes of the deploy, the Commons home twice didn't open in the picture script. Then 25 of 25 page openings worked (17 of them the home) with no failed file or error. Cause not found.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=400881eac7033eefd6614c4906bdc401eeebdc5a contract=0d850a47
CODE-REVIEW: critical=0 high=0 head=407bd31d1055cba2d60407aeb9e68f4cb67ca3bc
