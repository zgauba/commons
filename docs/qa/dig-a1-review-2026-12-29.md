# DIG-a1: digest settings and confirming the address. Review, 2026-12-29

Tier 3 (database). Contract `docs/plans/DIG-a1-contract.md`. Nothing in this part can send an email.

| Reviewer | Verdict | Read at |
|---|---|---|
| `database-reviewer` | 0 critical, 0 high; round 1: 3 low; round 2: 1 medium (tests), 2 low; round 3: all closed, 2 low (tests) | df0ea8e0, af267006, da5d7bbf |
| `security-reviewer` | 0 critical, 0 high; round 1: 1 medium, 3 low; round 2: all four closed, 1 low; last read before the apply: nothing | df0ea8e0, af267006, 0d07364e |
| `code-reviewer` | APPROVE: 0 critical, 0 high, 0 medium, 4 low; round 2: APPROVE, 1 low; round 3: APPROVE, 2 low; round 4: APPROVE, nothing | df0ea8e0, af267006, da5d7bbf, 0d07364e |

## Findings
| # | From | Finding | Disposition |
|---|---|---|---|
| 1 | Build | The shared limit counts from the first code, so 5 codes could go out around the 24th hour; row 7 says 3 in 24 hours | **Fixed**: own small table `jc_digest_asks`, any 24 hours. D84, D85 |
| 2 | Security, medium | Deleting the account and signing up again reset the code limit | **Fixed**: the limit also counts per address, with no key to the account. D87, D88 |
| 3 | Security | Links in emails to an old address kept working after a new one was confirmed | **Fixed**: they stop when the address changes. D93, D94 |
| 4 | Security | The code maker didn't say which address its code was for | **Fixed**: it returns both, from one locked read. D89 |
| 5 | Security, code | An address changed away and back was on again without a code | **Fixed**: a trigger on the accounts table ends the confirmation. D92, D97 |
| 6 | Database | A section unticked, then switched off for a while, came back ticked after a save | **Fixed**: D86 |
| 7 | Database | Two code requests at once, or one during Off, could return a dead code | **Fixed**: the settings row is locked first. A second code within a minute: DIG-b's list |
| 8 | Database, code | Losing a row lock would not fail a test | **Fixed as far as one session can**: D91 reads the function bodies. The reviewer ran the real two-session cases by hand, 512 mixed calls without a deadlock |
| 9 | Database, medium | Several "the code is accepted" checks compared with `<>`, which is never true for a missing answer, so they could not fail | **Fixed**: every `<>` in `s85` is now `is distinct from`, and the other comparisons treat a missing value as a failure. Six versions broken on purpose then failed at D39, D41, D90, D93, D96 and D97 |
| 10 | Database | Two parts of the new trigger were untested (a waiting code, the same address written again) | **Fixed**: D96, D97 |
| 11 | Database | The apply could hold the communities table while waiting for the accounts table | **Fixed**: the trigger is made first |
| 12 | Code | A code typed in Arabic digits was refused | **Fixed**: D90 |
| 13 | Code | The contract and the legal list described the old limit | **Fixed** |
| 14 | Own check | The undo could not drop a trigger on `auth.users`, which `postgres` doesn't own | **Fixed**: it goes with its function (cascade) |
| 15 | Security | `name+1@` and `name+2@` count as two addresses but are one mailbox | **Accepted for this part**, which can't send; on DIG-b's list, bounded by the daily stop |
| 16 | Security | A restore from backup doesn't bring back triggers on `auth.users` (true of `jc_users_offboard` today) | **Recorded** in `docs/plans/DIG-plan.md` |
| 17 | Code, database (round 3) | No test showed that old links stop at the moment of the change, or for a reader who never confirmed | **Fixed**: D98, D99. Both versions broken on purpose failed |

The database reviewer also ran the apply itself on the copy: 27 ms; against a long lock on the accounts or communities table it gave up after about 5 seconds and left nothing behind.

## Tests
- Rehearsal on the copy: `REHEARSAL PASS`, 4,797 checks, 85 test files.
- Structure before and after: 1 function changed (`records_retention`), 0 missing, 13 new.
- Undo with a confirmed digest, a waiting code, a used-up limit and a count in place: identical structure (2,165 lines).
- No screens changed, so no browser tests, here or on GitHub.

## Plan conformance
The code reviewer answered FOLLOWED for every row, except one in the prior art table: the limit is not `jc_rate_take`. The reason is in the contract's decisions, and the reviewer agreed with it. Rows 16 and 18 were left for later. No screens.

## Live, 2026-12-29 (contract row 18)
- Just before the apply: `compare_live.sh --without` `COMPARISON PASS`: 2161 items the same, 26 known differences, 0 unexplained.
- Applied in one transaction with its history row (99 migrations). Just after: `COMPARISON PASS`: 2216 the same, 26 known, 0 unexplained.
- Read back: the switch is on in 0 communities; `jc_digest_prefs`, `jc_digest_counts` and `jc_digest_asks` have 0 rows; 18 scheduled jobs, all active; the new trigger is enabled.
- Supabase's security advisor: for the digest only the three closed tables (no policies, on purpose) and the four member functions, the same notes every such table and function in Commons gets.
- Not tried on live: a real address change. The database reviewer and the evaluator ran one on the copy as `supabase_auth_admin`, the role the sign-in service uses.

## Evaluator
Round 1 (interim) at da5d7bbf: 17 PASS, 1 DEFERRED (row 18), 0 FAIL. Round 2 (final), 2026-12-29, head 0d07364e, contract 3ecd417d:
Repo: (repo)

"Rehearsal" below is my one run of `tests/sql/rehearse.sh <migration>` on the throwaway copy: 4,797 checks passed, 85 test files each run once, `REHEARSAL PASS`. `s85` is a new test. I read all of it, and the assertions I name are in the file that ran. "Before/after copy" is my own throwaway copy of the database, listed before the migration, after it, and after the undo.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Nothing can send | PASS | Rehearsal, `s85` D01-D07 and D71 (switch off everywhere and in new communities, no outside calls in the function bodies, nobody can call the code maker, nothing queued). Before/after copy: 18 scheduled jobs before, 18 after; `digest_on` false for `jubail` and `e2e`; 0 web calls after confirming. `git diff origin/main HEAD` shows no file under `supabase/commons/functions` |
| 2 | Switch off refuses and stores nothing | PASS | Rehearsal, `s85` D08-D13: two communities, off, on, then off again; turning off still works |
| 3 | Off by default, choices stored, Off deletes | PASS | Rehearsal, `s85` D14-D17: four combinations saved and read back, still confirmed; row gone after Off; a new code is needed afterwards |
| 4 | Sections offered per person | PASS | Rehearsal, `s85` D18-D24 and D86: nine people, six switches, a role given and taken, an older page. Expected lists match the contract's table |
| 5 | Refusals change nothing | PASS | Rehearsal, `s85` D25-D27: 15 bad saves, row identical after each; `NOT_MEMBER` on all four calls |
| 6 | Who may call what | PASS | Rehearsal, `s85` D28-D32 and `00_grants`. Before/after copy: exactly 4 functions for signed-in members, 2 for the server key, none for signed-out visitors; the three new tables give no API role any right; no existing function's callers or signature changed |
| 7 | Codes | PASS | Rehearsal, `s85` D33-D48, D84, D85, D87-D91, D97. I also saw `RATE_LIMITED` on a 4th request on the before/after copy. Limit: D91 only checks that the row lock is in the function text; simultaneous guesses were not run |
| 8 | Confirmation belongs to one address | PASS | Rehearsal, `s85` D49-D53, D92, D96. On the before/after copy an address change made as `supabase_auth_admin` gave state `address` at once |
| 9 | Stopping by link | PASS | Rehearsal, `s85` D54-D58, D93, D94, D98, D99: exact answers compared, `daily` and `on` refused, old, wrong and empty codes answered alike, works while paused and switched off |
| 10 | Mail events | PASS | Rehearsal, `s85` D59-D65, D68, D69: three events, ten "nothing changes" cases with rows and counts compared, `BAD_EVENT` |
| 11 | Counts without people | PASS | Rehearsal, `s85` D66 (exactly 5 confirmed, 1 stopped, 1 bounced, 1 reported), D67 (columns are only community, day, what, n), D70 |
| 12 | Deletion | PASS | Rehearsal, `s85` D72-D77: the three ways to delete leave 0 rows; leaving and being removed keep the setting |
| 13 | Daily clean-up | PASS | Rehearsal, `s85` D78-D83 and D95. `s64`, `s65`, `s71`, `s77`, `s81` unchanged and passed. A diff against the earlier function body shows only step g added |
| 14 | Existing functions unchanged | PASS | Before/after copy: 1 existing function changed (`jc_private.records_retention`), 0 missing, 13 new. Of the 84 earlier test files only `00_grants` changed (the four names added); all passed |
| 15 | Rehearsal and undo | PASS | Rehearsal 4,797 checks (4,640 + 157), `MIN_CHECKS=4797`. Undo run with 1 confirmed digest, 2 waiting codes, a used-up limit and a count in place: 2,165 lines before and after, `cmp` identical |
| 16 | Reviews saved, 0 critical / 0 high open | PASS | `docs/qa/dig-a1-review-2026-12-29.md` lists the database and security reviews, each 0 critical and 0 high; no critical or high finding in its table. See the note below |
| 17 | `LAUNCH-legal-help.md` | PASS | Rows P3 and H1 in the diff name every stored item, how long each is kept, and Daily or Weekly with no weekday. `git diff` shows no file under `commons/` |
| 18 | Post-merge: live matches the repo | DEFERRED | Starts with `Post-merge:` and needs the live database after the apply. Still open |

PASS 17 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → READY

Contract: no Check cell changed since the adding commit d9b70319 and no row was removed. Only `**Ran:**` text, Pass marks and two decision lines were added. The intent check is on record: PASS for contract 9f168872, the hash as added, in zgauba/commons.

Note on row 16, not blocking: the file says the security reviewer last read af267006. After that commit the migration changed: links now stop when the account's address changes, not at the next confirmation, and the trigger moved to the top. The file says the database and code reviewers read da5d7bbf, which has the same migration as HEAD. The Check does not ask for a re-read.

Proofs run (each once): `tests/sql/rehearse.sh supabase/commons/migrations/20261229130000_diga1_digest_settings.sql`; a before/after/undo comparison on a second throwaway copy on the Mac mini (my harness: `(scratch)/ev/go.sh`, using a copy of the repo's files outside the repo); git diffs of the contract, tests, functions, `commons/` and the clean-up function. No workflow on the base runs the SQL suite, so it ran here. The worktree is unchanged.
CI checks read: none used as proof for a row. All six on PR #255 at this HEAD read pass (Cloudflare Pages, design-guard, plan-followed, repo-rules, review-saved, secret-scan)
Possible flakes: none
Re-agreed rows: none
Disputes: none

## Merge evidence
TIER: 3
EVALUATOR: READY head=0d07364e154c925f3b22733cefc7fc14be5c8ef7 contract=3ecd417d
CODE-REVIEW: critical=0 high=0 head=0d07364e154c925f3b22733cefc7fc14be5c8ef7
