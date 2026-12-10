# AG-1a — database + security review (2026-12-10)

Migration `supabase/commons/migrations/20261210120000_ag1a_admin_roles_by_email.sql`, slice `tests/sql/s44_admin_roles_by_email.test.sql`
(+ key-list edits in `s18`, `s19`, `00_grants`). Contract `docs/plans/AG-1a-contract.md`. Reviewers: `database-reviewer`,
`security-reviewer` (read-only). **No Critical or High findings.**

## Dry run (rolled back, JubailCommons `qrpxfssdeeuzmsmlbtbu`)
- Before the review: part 1 `ALL_TESTS_PASSED (1023 checks)`, part 2 `ALL_TESTS_PASSED (1189 checks)`.
- After the fixes: part 1 **1023**, part 2 **1194** → **2,217** (was 2,141 before AG-1a). No HTTP 524.
- Nothing persisted (live query after the run): 0 new functions, no `seen_at` column, 0 test communities, 0 `.test` users,
  0 `admin_find` / `admin_give` rate rows.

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
