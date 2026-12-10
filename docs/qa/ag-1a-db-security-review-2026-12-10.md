# AG-1a — database + security review (2026-12-10)

Migration `supabase/commons/migrations/20261210120000_ag1a_admin_roles_by_email.sql`, slice `tests/sql/s44_admin_roles_by_email.test.sql`
(+ key-list edits in `s18`, `s19`, `00_grants`). Contract `docs/plans/AG-1a-contract.md`. Reviewers: `database-reviewer`,
`security-reviewer` (read-only). **No Critical or High findings.**

## Dry run (rolled back, JubailCommons `qrpxfssdeeuzmsmlbtbu`)
- Before the review: part 1 `ALL_TESTS_PASSED (1023 checks)`, part 2 `ALL_TESTS_PASSED (1189 checks)`.
- After the fixes: part 1 **1023**, part 2 **1194** → **2,217** (was 2,141 before AG-1a). No HTTP 524.
- Nothing persisted (live query after the run): 0 new functions, no `seen_at` column, 0 test communities, 0 `.test` users,
  0 `admin_find` / `admin_give` rate rows.
- After apply (live schema, rolled back), at 2b44883 after the evaluator's round 1 added AG07/AG08: part 1 **1023**,
  part 2 **1200** → **2,223**. Afterwards: 0 test communities, 0 `@s44.test` users, 0 unacknowledged roles.

## Findings and disposition

| # | Finding | Disposition |
|---|---|---|
| Sec M1 | A shared-code community admin can give durable community roles by email, with no acceptance step and no limit | **Fixed in part:** `jc_admin_roles_give` now takes a rate bucket `admin_give` (20 / hour per admin; test AG18). **Accepted:** code-unlock admins may still give the community role — the invite-link flow already lets them (any second account accepts), and blocking it would stop Jubail's first admin bootstrapping. Real fix = retiring the shared code (R7, on the launch path). |
| Sec M2 | 30 lookups / hour is per admin; many code-unlock accounts each get 30 | **Accepted:** community admins already see every member's name, home and masked email on Households; find only links a typed address to a member of their own community. Code retirement (R7) closes the multi-account case. |
| Sec L1 | Last-admin guard counts code-unlock holders | **Accepted:** same as Remove today (not a regression). |
| Sec L2 / DB L4 | Find may match two auth rows; `lower(email)` scan | **Fixed:** filters this community's accounts first, joins `auth.users` by key, `order by joined_at, user_id limit 1`. |
| Sec L3 | Timing | No cross-community difference found. |
| DB M1 | Constraint swaps without `lock_timeout` | **Fixed:** `set local lock_timeout = '5s'` at the top. |
| DB M2 | A duplicated request gets `RATE_LIMITED` (try-lock) | **AG-1b:** the Find button is disabled while a lookup is in flight (known double-tap source: a mobile-view extension). |
| DB M3 | Acknowledging marks every unseen role, incl. one given while the notice was open | **Fixed:** `jc_admin_roles_seen(p_scopes text[])` marks only the roles shown (AG21 / AG21b). Not yet live, so no frozen signature. |
| DB L5 | `cardinality > 7` rejects a valid list with a duplicate | **Fixed:** cap raised to 20 (the allow-list bounds the input); duplicates collapse. |
| DB L6 | `seen_at` nullable with a default | **Accepted + commented** in the migration: only `jc_admin_roles_give` writes null. |
| DB tests | AG06 proved nothing; AG05a hard-coded 12; only community code unlocks tested; values vs keys; concurrency | **Fixed:** AG06 (c1 stays limited, ca finds), AG05a counts one miss, AG36 events code unlock. **Accepted:** AG40/41 + s18/s19 check keys (the old values are proven by the existing s18/s19 checks); step-down vs Remove concurrency can't run in one DO block — rests on the shared advisory lock (both reviewers traced it). Row 3's live 0-unseen count is a mandatory post-apply query. |

## Contract
Row 3 names `jc_admin_roles_seen()`; it now takes the roles shown (`Re-agreed` line in the contract, tighter).

## Evaluator

### Round 1 (final), HEAD f555a4b: NOT READY (FAIL 2, HUMAN 5)
| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | FAIL | Agreed Proof names `s44` AG01–AG08; AG07 missing, AG08 only in the header comment; Proof narrowed to AG01–AG06 with no Re-agreed line |
| 2 | HUMAN | AG10–AG18 need the live DB |
| 3 | FAIL | Check cell still said `jc_admin_roles_seen()` empties `new_roles`; the function takes `p_scopes` (Re-agreed #3 existed, cell not rewritten) |
| 4 | HUMAN | AG30–AG36 need the live DB |
| 5 | HUMAN | AG40–AG41 need the live DB; s18/s19 changes stricter |
| 5b | HUMAN | AG45–AG48 need the live DB |
| 6 | HUMAN | signatures + grants read OK; dry run needs the live DB |
| 7 | HUMAN | live `prosrc` + history row need the live DB |

Side note: the "no extra rate limit" Decided line contradicted Re-agreed #2.

**Fixes (2b44883):** added AG07 (spaces inside, two addresses, over-long input → one NOT_FOUND) and AG08 (a second community's admin finds its own member, not another community's) with a testville44b admin fixture; row 1 Proof back to AG01–AG08; row 3 Check cell rewritten to the built behaviour (covered by Re-agreed #3); Decided line corrected. Part 2 re-run: 1,200.

### Round 2 (final), HEAD 2b44883: NOT READY (FAIL 0, HUMAN 8)
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | find: matching, payload, one NOT_FOUND, NOT_ADMIN, 31st RATE_LIMITED | HUMAN | `s44` AG01–AG08 need the live DB; AG01–AG08 present (AG07/AG08 added after the apply) |
| 2 | give | HUMAN | AG10–AG18 need the live DB |
| 3 | new_roles / roles_seen(p_scopes); live unseen = 0 | HUMAN | AG20–AG23 + count need the live DB |
| 4 | step down | HUMAN | AG30–AG36 need the live DB |
| 5 | `email_masked` on the Admins list | HUMAN | AG40–AG41, s18 MA07c, s19 UA07c need the live DB; diffs stricter |
| 5b | marketplace role | HUMAN | AG45–AG48 need the live DB |
| 6 | signatures/grants unchanged; all slices pass; nothing left | HUMAN | dry run parts 1+2 need the live DB; 00_grants diff only adds the 4 names |
| 7 | live bodies match; history row | HUMAN | needs live `prosrc` + history table |

Re-agreed: #2 tighter, #3 tighter. Disputes: none. Intent check: PASS b015d35a on record.

**What the HUMAN rows need, and what this session ran (for Zeeshan to accept):** at HEAD 2b44883 against JubailCommons,
part 1 `ALL_TESTS_PASSED (1023 checks)`, part 2 `ALL_TESTS_PASSED (1200 checks)`; leftover test rows 0; unacknowledged
roles 0. Live bodies of all 9 functions matched the file and the history row `20261210120000 ag1a_admin_roles_by_email`
exists (checked at apply, f555a4b; the migration file has not changed since).

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=2b448834abaf8a5a381ca473f7f4e41cda04a6f8 contract=995edc1c
