# WP-a review — web push subscriptions + preferences (database) — 2026-12-15

Scope: `supabase/commons/migrations/20261216090000_wpa_push_subs.sql`, `tests/sql/s58_push_subs.test.sql`,
`tests/sql/00_grants.test.sql`. Contract `docs/plans/WP-a-contract.md`. Reviewers: database-reviewer, security-reviewer
(both read d08c845). Tier 3 (`/db-rehearse`).

## Rehearsal

| Run | Result |
|---|---|
| Dry run part 1 / part 2 with the migration (after review fixes) | `ALL_TESTS_PASSED` 1,355 + 1,870 = 3,225 checks (previous 3,141 + 84 new) |
| Same parts without the migration (fail-before) | part 1 `FAIL G02` (the 4 functions missing from the callable list); part 2 `relation "public.jc_push_subs" does not exist` |
| Persistence check (read-only, live) | tables 0 · functions 0 · Vault `jc_push_vapid_*` 0 · testville58 communities 0 · s58 users 0 · bucket rule unchanged · history row 0 |

## Database review — `DB-REVIEW: critical=0 high=0`

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | `community_id` had no `on delete cascade`: removing a community with a push row would fail | **Fixed**: `on delete cascade`; test P107 |
| 2 | Low | 5-device cap is race-safe only through `jc_rate_take`'s try-lock; a double tap gets `RATE_LIMITED` | **Accepted**; WP-b treats `RATE_LIMITED` on subscribe as retry-later |
| 3 | Low | An endpoint can move between accounts without proof of key ownership (DoS of that device only; endpoints are unguessable) | **Accepted** as designed (shared devices) |
| 4 | Low | `event_todo` checked only when saved | **Deferred to WP-c/WP-d**: the sender re-checks admin scope at send time (contract row there) |
| 5 | Low | `last_error` unbounded | **Fixed**: `check (char_length(last_error) <= 500)`; test P108. WP-c writes a status code / fixed text only |
| 6 | Low | Community index only serves the FK at this size | **Accepted**; revisit with WP-c's fan-out query |
| 7 | Low | Rollback didn't name the history row | **Fixed** in the header |

## Security review — `SEC-REVIEW: critical=0 high=0`

Parser probes (userinfo, ports, IDN, uppercase, trailing dot, backslash, percent-encoding, IP literals, whitespace,
lookalike suffixes) all refused; no cross-account read / write path; Vault helper not callable by anon / authenticated;
no secrets in the tree.

| Sev | Finding | Disposition |
|---|---|---|
| Medium | `event_todo` survives a lost admin grant | **Deferred to WP-c/WP-d** (same as DB #4): re-check at enqueue / send, drop the kind for non-admins, SQL test |
| Low | Host case / `?` / `#` give distinct rows for one push target (duplicate sends, not an allow-list bypass) | **Deferred to WP-c**: the sender de-duplicates by canonical URL |
| Low | Any path accepted on allowed hosts | **Deferred to WP-b/WP-c**: path prefixes checked against real browsers at WP-b's device check (a `Re-agreed` line if tightened); WP-c fetches with `redirect: "manual"`, short timeout, size cap |
| Low | `*.notify.windows.com` label allows leading / trailing hyphen | **Accepted** (Microsoft-controlled zone) |
| Low | Endpoint move = silent DoS of the old device | **Accepted**; WP-b re-subscribes on `this_device = false` at app open |
| Low | Endpoint is a stable device id; `last_error` free text | **Deferred**: WP-b discloses what is stored on the Notifications screen; WP-c writes no response bodies |

## Gate (`/db-rehearse` step 5)

Rehearsal passed · persistence clean · both reviews 0 critical / 0 high, the one Medium fixed (the other Medium is a
WP-c/WP-d sender rule, not a WP-a defect) → apply.

## Code review (code-reviewer, head 02c3db2): APPROVE

| Sev | Finding | Disposition |
|---|---|---|
| Medium | ROADMAP step 7 still said "WP-a building" | **Fixed** (ea92a30): "WP-a applied live; WP-b next" |
| Low | WP-plan still said anon stays 3 / `s57_push_subs` | **Fixed** (ea92a30) |
| Low | P108 passes on any error from the update, not only the length check | **Accepted**: the row exists (reviewer traced it) and the statement is well-formed; pin to `check_violation` if the slice is touched again |
| Low | `v_comm` / `v_home` fetched but unused in three functions | **Accepted**: the `jc_me()` call is what raises NOT_MEMBER; same pattern as existing RPCs |

Plan conformance: every WP-a bullet and Decided line FOLLOWED (table in the reviewer report: subs/prefs tables, subscribe, unsubscribe, status, prefs_set, grants, cascade, tests in own communities, rollback). No duplication of shared helpers. Commits after 02c3db2 touch only `docs/plans/`.
`CODE-REVIEW: critical=0 high=0 head=02c3db2e93a3a4830155c427f78470ce0b21f7d5`

## Evaluator

### Evaluator — WP-a, round 1 (final), 2026-12-15, HEAD 02c3db2, contract 2f5e17bd

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Subscribe stores exactly one row; re-subscribing refreshes it; a 6th device drops the oldest | HUMAN | The proof is the `build_dryrun.sh` paste, which runs inside a transaction (later rolled back) on the **live** JubailCommons database through the SQL editor or the linked CLI. No local Postgres or Docker exists here (`postgres`/`docker` not found), and rule 6 says I must not reach the live DB. What I did locally: `sh tests/sql/build_dryrun.sh --part 2 <migration>` → rc 0, the real-community guard passed and the paste includes `s58_push_subs`. The slice is new (P01–P12 for this row; s58 instead of s57 is allowed by the Proof's "next free slice number"). Zeeshan must run parts 1 and 2 with the migration and see `ALL_TESTS_PASSED` in both. |
| 2 | Refusals give `BAD_SUBSCRIPTION` and leave the table unchanged; the 21st call in an hour gives `RATE_LIMITED` | HUMAN | Same live dry run (P20–P47). Not run by me. |
| 3 | No one can reach another person's devices; status leaks nothing; anon can call none of the 4; authenticated +4, **anon stays 3** | FAIL | The Check cell as written says "callable … by anon stays 3". The branch's own `tests/sql/00_grants.test.sql` G01 requires **exactly 4** anon-callable functions (`jc_config_get`, `jc_health`, `jc_hit` + `jc_join_open` from the JWC lane block, line 106), and so does origin/main's copy. With this suite the Check as written can never be met. The `Re-agreed 2026-12-15 (self): #3` line says the cell "now reads 'by anon stays unchanged (4)'", but `git diff 5f58111 HEAD -- docs/plans/WP-a-contract.md` shows the Check cell unchanged: only the Proof and Pass/Fail cells and the Re-agreed line were added. So there is no re-agreed row for me to label. The other parts of the row would be HUMAN anyway (live dry run, P50–P66 + G01/G02). The `00_grants` diff only adds the 4 `jc_push_*` names to the authenticated list, so that test was not weakened. |
| 4 | Kinds start OFF; prefs_set stores exactly the chosen kinds; `BAD_KIND`; `event_todo` is admin-only (`NOT_ADMIN`) | HUMAN | Same live dry run (P70–P82). Not run by me. |
| 5 | Unsubscribe removes the row; `jc_account_delete` removes device and kinds rows and still completes | HUMAN | Same live dry run (P90–P94). Not run by me. |
| 6 | `public_key` comes from Vault or is null; `this_device` is correct; the whole suite stays green | HUMAN | Same live dry run (P100–P106 plus both parts green). Not run by me. |
| 7 | Applied live with its history row; RLS on, no policies, no grants, 4 functions, callable counts | HUMAN | Live query on JubailCommons after the apply. I must not reach it. Zeeshan must confirm RLS 2 / policies 0 / table grants 0 / `jc_push%` functions 4 / history row `20261216090000`, plus the anon and authenticated counts. |

PASS 0 · FAIL 1 · DEFERRED 0 · HUMAN 6 · CI-LATER 0 → NOT READY

Row 3 FAIL, what would have to be true: the Check cell itself carries the agreed anon bar that matches the suite (e.g. "stays unchanged (4)"), with a `Re-agreed` line naming #3, so I can label it. Then the dry run, run by Zeeshan, must prove it.

Intent check: the branch adds one contract, `docs/plans/WP-a-contract.md`. Adding commit 5f58111, hash as added 216fe34d. `~/.claude/state/merge-verdicts.jsonl` (not a symlink) has `"kind":"intent","verdict":"PASS","contract":"216fe34d"`, cwd `/Users/zeegauba/code/commons` (the main checkout). This check is clear.

Contract history: added in 5f58111; the branch has 3 commits touching it (5f58111, 4544a92, 02c3db2). No Check cell changed and no row was removed. The Proof cells only gained the builder's "Ran:" notes, which I ignored (rule 2).

Proofs run (each once):
- `git diff 5f58111 HEAD -- docs/plans/WP-a-contract.md`
- `git diff origin/main...HEAD -- tests/sql/00_grants.test.sql`
- read of `00_grants` G01/G02 on the branch and on origin/main
- `sh tests/sql/build_dryrun.sh --part 2 supabase/commons/migrations/20261216090000_wpa_push_subs.sql`, built locally to `/private/tmp/claude-501/s/753442676889/scratchpad/p2.sql`. Not executed: it needs the live DB.
- intent-record lookup

No SQL was executed against any database.

Possible flakes: none
Re-agreed rows: none labelled. The line names #3 but the #3 Check cell is unchanged from the agreed version, so the line describes an edit that is not in the contract.
Disputes: none
EVALUATOR: NOT READY head=02c3db2e93a3a4830155c427f78470ce0b21f7d5 contract=2f5e17bd

### Evaluator — WP-a, round 2 (final), 2026-12-15, HEAD ea92a30, contract 5393db25

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Subscribe stores one row; re-subscribing refreshes that row; a 6th device evicts the oldest | HUMAN | The proof is the `s58_push_subs` slice in the dry-run suite. `tests/sql/build_dryrun.sh` builds a paste "for the Supabase SQL editor (JubailCommons)", run via `supabase db query --linked`. That is the live database, even though the run is rolled back. This machine has no local Postgres server (only `psql` from libpq and the `supabase` CLI; no docker). Not run. Zeeshan must check: dry-run parts 1 and 2 with the migration end in `ALL_TESTS_PASSED`, P01–P12 included. Test read (rule 8, new file): P01–P12 assert the status before any device, one stored row with the given values, refresh with no new row and updated keys/lang/last_seen, 5 devices across the four hosts, the 6th removing the oldest (e2) |
| 2 | Bad endpoint/keys/language refused with `BAD_SUBSCRIPTION`, nothing changes; 21st call in an hour → `RATE_LIMITED` | HUMAN | Same live-DB dry run; not run. Test read: P20–P44 cover each refusal case, P45 checks the stored rows are unchanged, P46–P47 check the 21st call and that nothing was stored |
| 3 | Cross-account isolation; status exposes no endpoint or key; a user with no account is refused; anon can call none; authenticated +4, anon unchanged (4) | HUMAN | Same live-DB dry run; not run. Re-agreed row, judged **equivalent** (see below). Rule 8: `git diff origin/main...HEAD -- tests/sql/00_grants.test.sql` only adds the four `jc_push_*` names to the authenticated expected list. The anon list is untouched, so nothing was weakened. Test read: P50–P66 |
| 4 | Kinds start OFF; set stores exactly the chosen kinds; `BAD_KIND`; `event_todo` gated by `NOT_ADMIN` | HUMAN | Same live-DB dry run; not run. Test read: P70–P82 (resident and Pets admin refused, community admin and Events admin accepted, P79 checks nothing changed) |
| 5 | Unsubscribe removes the row; account deletion removes the device and kinds rows and completes | HUMAN | Same live-DB dry run; not run. Test read: P90–P94 |
| 6 | `public_key` comes from the Vault secret, or null without it; `this_device` is correct; the full suite stays green | HUMAN | Same live-DB dry run plus the full suite counts; not run. Test read: P100–P106 (P104–P106 check that no private key, endpoint or subscription key is returned) |
| 7 | Applied live with its history row; RLS on, no policies, no grants; four functions; callable counts | HUMAN | The proof is a live query on JubailCommons (`/db-rehearse` step 5). Rule 6 forbids it. Zeeshan must check the live state: RLS on both push tables, 0 policies, 0 table grants, 4 `jc_push%` functions, anon 4, authenticated 175, history row `20261216090000` |

PASS 0 · FAIL 0 · DEFERRED 0 · HUMAN 7 · CI-LATER 0 → NOT READY
Proofs run (each once):
- `git diff 5f58111 HEAD -- docs/plans/WP-a-contract.md` (contract compared row by row with the agreed version)
- `git diff origin/main...HEAD -- tests/sql/00_grants.test.sql`
- `git show origin/main:tests/sql/00_grants.test.sql | grep anon` (the base already expects anon = 3 + `jc_join_open` = 4)
- Read the `FAIL P…` assertions in `tests/sql/s58_push_subs.test.sql`, and grepped it, the migration and the review note for injection text (none found)
- Intent check: added contracts = `docs/plans/WP-a-contract.md` only; adding commit 5f58111; hash as added 216fe34d; `~/.claude/state/merge-verdicts.jsonl` (not a symlink) line 429 has `"kind":"intent"`, `"verdict":"PASS"`, `"contract":"216fe34d"`, cwd `/Users/zeegauba/code/commons` (main checkout). Satisfied, no row added.
- Tools checked: `which psql postgres supabase docker`. No local Postgres server, so the SQL suite can only run against the live project.

Possible flakes: none
Re-agreed rows: #3 equivalent (self). The only change is "by anon stays 3" → "by anon stays unchanged (4)". The base's `00_grants` already expects anon = 4 after JWC added `jc_join_open`, and this branch adds nothing to the anon list. So the observable bar (WP-a adds no anon-callable function) is the same, proved by the same kind of proof. The s57 → s58 slice rename is allowed by the original Proof cell ("or the next free slice number at build"). No other Check or Proof cell changed: only the builder's `— ran:` text and the Pass/Fail cells were added, and I ignored both.
Disputes: none

Every row is HUMAN, not FAIL. The proofs only run against the live JubailCommons database (dry-run paste or a live query), which the evaluator must not touch. For READY, either Zeeshan accepts rows 1–7 after running the dry run (parts 1 and 2) and the step-5 live query himself, or the contract's Proof cells would have to name a proof that runs without the live project.

EVALUATOR: NOT READY head=ea92a30a1052bf4e39b0def52767531c9e342ff6 contract=5393db25

## Evaluator disputes

None. Round 1 row 3 FAIL was right: the re-agreement sat only in a note under the table; the Check cell was then changed with its Re-agreed line, judged **equivalent** in round 2.

## Evidence for the HUMAN rows (lead session, against live JubailCommons)

| Rows | What ran | Result |
|---|---|---|
| 1–6 | Dry run with the migration, `build_dryrun.sh --part 1` / `--part 2` (s58 P01–P108 inside), rolled back | `ALL_TESTS_PASSED` 1,355 + 1,870 = 3,225; fail-before without the migration: `FAIL G02` / `relation "public.jc_push_subs" does not exist` |
| 1–6 | Persistence check after the dry run | tables 0 · functions 0 · Vault secrets 0 · test communities 0 · test users 0 · bucket rule unchanged · history 0 |
| 7 | After apply, read-only query | RLS on both tables 2 · policies 0 · table grants 0 · `jc_push%` functions 4 · anon-callable `jc_` 4 · authenticated 175 · history row `20261216090000` 1 |
| 6 | Live suite re-run, no migration argument | 1,355 + 1,870 `ALL_TESTS_PASSED` |
| — | Security advisors after apply | same 5 categories as before (the new tables join `rls_enabled_no_policy`, the 4 functions join `authenticated_security_definer_function_executable`, by design) |

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=ea92a30a1052bf4e39b0def52767531c9e342ff6 contract=5393db25
CODE-REVIEW: critical=0 high=0 head=02c3db2e93a3a4830155c427f78470ce0b21f7d5
