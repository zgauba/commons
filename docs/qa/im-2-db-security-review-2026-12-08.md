# IM-2 colonies — database + security review (2026-12-08)

Scope: `supabase/commons/migrations/20261208150000_im2_cat_colonies.sql`, `tests/sql/s41_cat_colonies.test.sql`, and a
one-line fix to `tests/sql/s38_cat_reports.test.sql` (RP02e). Contract: `docs/plans/IM-2-contract.md` rows 2–4.
Reviewers: `database-reviewer` and `security-reviewer` agents (static read; neither applied anything).

## Verdicts
- **Security:** safe to apply. No Critical, High or Medium findings. Grants are kept by CREATE OR REPLACE (same
  signatures). `jc_cat_log_json` stays not callable (CO04f). Residents get NOT_ADMIN first (`jc_cat_reader()`), the
  rate limit is unchanged, there is no dynamic SQL and no new personal data (a small integer and a boolean).
- **Database:** the function bodies were diffed against cc4 / cc5 / im1. Only the lines marked `-- IM-2` differ, and
  the volatility, SECURITY DEFINER and search_path are unchanged. The lock is one brief ACCESS EXCLUSIVE with one
  validation scan of a small table and no rewrite. The `%rowtype` / `select *` readers are safe.

## Findings and disposition

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 (db) / L (sec) | Medium | The colony CHECK let a colony with a NULL headcount through (`headcount >= 2` is NULL, and a CHECK passes NULL) | **Fixed**: `coalesce(headcount, 0) >= 2`. New test CO05d (direct insert, no headcount → `jc_cat_sightings_colony_check`) and a CO02 row (RPC with a null headcount on a colony → COLONY_COUNT) |
| L1 | Low | Headcount edge cases were untested | **Fixed**: CO02 rows for -0, 99999999999999999999, 2.01 and a null pin on a colony. CO01h/i/j cover 2.0 → 2, 1e2 → 100, and new_colony false with a station |
| L2 | Low | The whole-number rule differed from a visit's count (the visit casts numeric, so it takes 5.0) | **Fixed**: the pattern is now `^[0-9]{1,3}(\.0+)?$` and the value is cast via numeric, so 2.0 and 1e2 are accepted like a visit's count |
| I1 | Info | The BAD_COUNT guard relied on OR order to test the pattern before the cast | **Fixed**: a CASE, so the cast only runs after the pattern passes |
| I5 | Info | The down section didn't say to roll the app back first | **Fixed**: header note added |
| — | Info | CO04e (scan of callable functions for the new columns) is a tripwire, not a proof: it misses `to_jsonb(row)`-style readers | **Accepted**: none exist today; the reader gate is proved by CO02r / CO04c / CO04d |
| — | Info | No test that another community's programme can't see these points | **Accepted**: the scoping is unchanged and is proved by s40 MP03g/h |
| — | Info | A number too big for jsonb (e.g. 1e1000000) fails at input, before the function | **Accepted**: this happens before the function runs and already applies to every key; not a regression |
| s38 | — | Pre-existing flaky check: RP02e searched the admin-log entry, uuids included, for "971", and a random uuid can contain it (~2% of runs; failed once in this dry run) | **Fixed**: the ids are left out of the match; it still checks the rest of the entry for resident text |

## Proof
- Dry run, rolled back, two halves in builder file order: **887 + 1,058 = 1,945 checks** (IM-1: 1,903; +42 = s41).
- Nothing persisted (live query after each run: no new columns, no colony check, no changed function, no test
  communities or users, no history row).
