# LAD-b review, 2026-12-25

Scope: the database half of "the last community admin deletes their account" (Zeeshan, 2026-12-25: fix before launch;
"Warn, then allow"). Data tier, through `/db-rehearse`. Migration
`supabase/commons/migrations/20261226110000_lad_last_admin_delete.sql`; tests in
`tests/sql/s44_admin_roles_by_email.test.sql` (second block, LAD01 to LAD18). Contract `docs/plans/LAD-b-contract.md`.
Reviewers: database-reviewer and security-reviewer, both at 1b8e701 (before the rebase onto the main that has LAD-a; the
migration file is identical since). Code review: code-reviewer at 8fdf966.

## What the migration does

Replaces the body of `public.jc_account_delete(text)`; same name, one text argument, same grants. For a community
admin it takes the lock shared with Remove and Step Down, refuses `'DELETE'` with `LAST_ADMIN` when they are the last
one, deletes on `'DELETE_LAST_ADMIN'`, cancels the open invite links they made and writes one organizer-log line
(`admin_account_delete`: `last_admin`, `links_cancelled`; no person in it). Everyone else deletes as before.

## Rehearsal (always rolled back)

- With the migration: part 1 `ALL_TESTS_PASSED (2034 checks)`, part 2 `ALL_TESTS_PASSED (2043 checks)`: 4077 in all
  (4046 before; 31 new).
- Without the migration, part 1 stops at the new checks (`CONFIRM_REQUIRED` from `jc_account_delete('DELETE_LAST_ADMIN')`):
  they fail on the function that is live today.
- Nothing persisted, read from live after each run: the live body has no `LAST_ADMIN`; 0 `testville%` communities,
  0 `@s44.test` accounts, 0 `admin_account_delete` log rows, no history row for `20261226110000`.

## Order of going live (both reviews, Medium)

The database change is applied only after LAD-a (zgauba/commons#213) is merged and commons.ae serves it. Applied first,
a last admin on the old app would get `LAST_ADMIN` with no "Delete Anyway" and could not delete.

## Database review: 0 critical, 0 high, 1 medium, 5 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Applying before LAD-a is live leaves the last admin stuck | **Fixed by order**: see above |
| L1 | Low | No test for one person holding the role both by name and by the code | **Fixed**: `a1` unlocks with the community code before LAD01; LAD02d checks both role rows survive the refusal |
| L2 | Low | Contract row 1's "home membership as before" was not proven (`a1` had no home) | **Fixed**: `a1` claims a home; LAD02c |
| L3 | Low | LAD18 matches the lock by text, so a commented-out line would pass | **Accepted**: two sessions cannot run in one rolled-back paste; the migration is read in both reviews |
| L4 | Low | `links_cancelled` counts expired, unused links too | **Accepted**: Remove and Step Down count the same way |
| L5 | Low | A link accepted between the count and the cancel could make `last_admin` true by a moment | **Accepted**: a log wording edge, no access effect |

Traced clean: the guard (`is` and `count` share their conditions, so `count = 1` is right; a person with both sources
counts once); the lock is taken before the check and the count, and every holder takes it before any row lock;
`LAST_ADMIN` is raised before any write; the log row survives the deletion with its actor empty; one signature, grants
kept.

## Security review: 0 critical, 0 high, 1 medium, 3 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Same order point as above | **Fixed by order** |
| L1 | Low | With no community admin, anyone in the community who has the community code can unlock the role; nobody can rotate the code until someone does | **Accepted, raised to Zeeshan**: this is the recovery path the code model gives; it exists today for any community whose last admin deletes |
| L2 | Low | With no community admin, codes, roles, member removal and the organizer log are unavailable; section admins keep working | **Accepted, raised to Zeeshan** |
| L3 | Low | Nobody is told: only a community admin can read the log row | **Deferred, raised to Zeeshan**: an App Health line or an email to the operator is a separate, small change |

Traced clean: every id and community comes from the signed-in person; `LAST_ADMIN` reaches only that community's own
admin; the second word from anyone else only deletes their own account; the lock is per community and held for one
short transaction; `search_path` pinned, no dynamic SQL; no key, code or real person in the diff.

## Other ways a community can end with no admin (not changed here)

- A deletion made from the Supabase dashboard or the Auth admin API, with no log line.
- The community code unlock lapsing after 60 days unused (by design; the Admins screen warns).

## Applied and verified live, 2026-12-25

- Applied in one transaction with its history row, after zgauba/commons#213 was merged and commons.ae served the app half.
- Live function: one `jc_account_delete(p_confirm text)`, execute for `authenticated`, security definer, `search_path`
  pinned; the guard is in the body and the lock comes before the admin count.
- The whole SQL suite on the live schema, no migration added: `ALL_TESTS_PASSED (2034 checks)` +
  `ALL_TESTS_PASSED (2043 checks)` = 4077.
- Supabase security advisors after the apply: the same five standing notices as before (tables with row security and
  no policy, `pg_net` in public, security-definer functions callable by signed-out and by signed-in people, leaked
  password protection off). Nothing new; `jc_account_delete` was already in the signed-in list.

## Raised to Zeeshan

"Do you want Commons to tell you when a community is left with no admin?": "Yes" (2026-12-25). Recorded in the roadmap
as the next change before launch (security review L3).

## Code review (code-reviewer, at 8fdf966): 0 critical, 0 high, 1 medium, 2 low

The migration matches what the app on main expects: the error code `LAST_ADMIN` (through `jcCode`), the second word,
and the log action and `last_admin` key the organizer log reads.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | The contract and the test header said every new check fails on the old function. Only the first dependent one was seen: the old-function run stops at LAD13, and LAD15 to LAD17 pass before and after | **Fixed**: the contract's Pass cells and the test header now say exactly that |
| L1 | Low | The "nothing changed" checks after a refused call cannot fail, because the helper rolls the call back first | **Accepted**, noted under the contract table and in the test header: a real refused call rolls back the same way; LAD01 proves the refusal |
| L2 | Low | The review note named a commit from before the rebase | **Fixed** above |

## Evaluator

### Round 1 (final), at c26b3f1, contract eb0cfa09

The evaluator does not touch the live database, and the SQL suite runs only there, so it marked every row whose proof
is a live run or a live read as HUMAN: Zeeshan's to accept. No row failed.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Last admin, `'DELETE'` → `LAST_ADMIN`, nothing changed | HUMAN | The proof runs only against the live JubailCommons database with a credential (`supabase db query --linked`). Not run. Read only: LAD01 to LAD03b exist and assert this. LAD02 to LAD03b run after the helper has rolled the call back, so LAD01 is the only check here that can catch a fault. Zeeshan must check: part 1 ends `ALL_TESTS_PASSED` |
| 2 | `'DELETE_LAST_ADMIN'` deletes, 0 admins, links cancelled, one exact log row | HUMAN | Same live dependency, not run. Read only: LAD04 to LAD06b assert exact details `{"last_admin": true, "links_cancelled": 1}`. Zeeshan must check: part 1 result |
| 3 | Not-last admin deletes at first call, 2 links cancelled, exact log row | HUMAN | Same, not run. Read only: LAD08 to LAD10b assert exact details with `links_cancelled` 2, and that the other admin remains. Zeeshan must check: part 1 result |
| 4 | Admin by code alone, last one, treated the same | HUMAN | Same, not run. Read only: LAD11, LAD12, LAD12b assert it. Zeeshan must check: part 1 result |
| 4b | Shared lock taken before the count | HUMAN | The dry run and the live function read both need the live database. Read only: in the migration file the lock call comes before `jc_community_admin_count`, and LAD18 asserts that order. Zeeshan must check: the same order in the live `pg_get_functiondef` |
| 5 | No change for non-community-admins; other words refused | HUMAN | Same live dependency, not run. Read only: LAD13 to LAD17 cover a resident, an Events admin, the second word, five bad words and null. Zeeshan must check: part 1 result |
| 6 | Log row names no person | HUMAN | Same, not run. Read only: LAD06 asserts exactly the two keys, LAD07 asserts a null actor. Zeeshan must check: part 1 result |
| 7 | One function, one text argument, signed-in only | HUMAN | `00_grants.test.sql` is unchanged on the branch (only s44 changed under `tests/`), but running it and reading live grants need the live database. Zeeshan must check: live arguments and grants |
| 8 | App and database use the same second word | PASS | `grep -c DELETE_LAST_ADMIN` → `commons/home/home.js:1`, migration file `:2`. home.js line 249 passes it to `deleteAccount`; the migration accepts it at the confirm check |
| 9 | Nothing persisted from the rehearsal | HUMAN | Live queries. Now that the migration is reported applied, "the live body is still the old one" can no longer be re-observed. Zeeshan must check: 0 `testville%` communities and 0 `@s44.test` accounts, and accept the recorded pre-apply read for the rest |
| 10 | Whole SQL suite passes, at least 4046 checks, before and after | HUMAN | Needs `supabase db query --linked`. Not run. Read only: the new block's counter adds up to 31, consistent with the recorded 4046 → 4077. Zeeshan must check: the final lines of parts 1 and 2 |
| 11 | Applied live with its history row | HUMAN | Live read-back. Zeeshan must check: `LAST_ADMIN` is in the live body and `schema_migrations` has `20261226110000` |
| 12 | Help lines true once live | HUMAN | I read all four passages. English and Arabic both match the migration body in the repo: asked to add another admin first, can still delete. The proof is against the *applied* function, which I can't read. Clears with row 11, if the live body matches the file |
| 13 | PR checks green | PASS | `gh pr checks 214`, all pass at 07e0417: design-guard, plan-followed, repo-rules, review-saved, secret-scan, Cloudflare Pages. No `e2e` run: that workflow is limited to `commons/**`, `tests/e2e/**` and its own file, none of which this branch touches |

PASS 2 · FAIL 0 · DEFERRED 0 · HUMAN 11 · CI-LATER 0 → NOT READY

Its notes: no workflow runs the SQL suite, so the green checks say nothing about rows 1 to 7 and 9 to 11; the builder's
recorded results are not counted as evidence by it.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=c26b3f1120b18c88038d8e20cf8679ba5150fb14 contract=eb0cfa09
CODE-REVIEW: critical=0 high=0 head=07e0417995068cbf2668e8110430dc6ab8fafd83
