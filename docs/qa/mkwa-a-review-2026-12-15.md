# MK-WA-a review — Marketplace classifieds group link (database) — 2026-12-15

Branch `feat/mk-wa-a-db` · contract `docs/plans/MK-WA-a-contract.md` (intent check PASS, contract dc9db3f6) · plan
`docs/plans/MK-WA-plan.md` · **Tier 3 (data)** · target JubailCommons `qrpxfssdeeuzmsmlbtbu`.

## Scope

- `supabase/commons/migrations/20261215200000_mkwa_a_market_group.sql`: `jc_communities.market_group_link` (format
  check), `jc_market_group_get()` (members, Marketplace on), `jc_admin_market_group_set(p_link)` (Marketplace or
  community admins; trims; blank clears; `BAD_LINK`; admin log `market_group_set` with a fingerprint). A mirror of the
  live Pets group link (r5a §5).
- `tests/sql/s56_market_group.test.sql` (new, 30 checks: WA01–WA52), `tests/sql/00_grants.test.sql` (+2 callable).

## Rehearsal (always rolled back)

| Run | Result |
|---|---|
| Part 1 with the migration | `ALL_TESTS_PASSED (1324 checks)` |
| Part 2 with the migration, first run | permission denied for `pg_temp.s56_as` (test helper not granted to authenticated): fixed, as s21 / s53 do |
| Part 2 with the migration | `ALL_TESTS_PASSED (1793 checks)` |
| Part 2 **without** the migration (live schema) | fails: `function jc_market_group_get() does not exist` (the slice fails on the code live before MK-WA-a) |
| After the database review's boundary tests: part 1 / part 2 | `ALL_TESTS_PASSED (1324 checks)` / `ALL_TESTS_PASSED (1797 checks)`: 3121 in all (manifest's last recorded suite: 2,751 at MK-a) |
| Persistence check (live, after every run) | column 0, functions 0, `testville56*` communities 0, `@s56.test` users 0, `market_group_set` log rows 0 |

## Database review (database-reviewer)

| Severity | Finding | Disposition |
|---|---|---|
| Low | `v_user` / `v_home` unused in `jc_market_group_get` | **Accepted:** identical to the live `jc_pets_group_get` |
| Low | 8-character md5 fingerprint is guessable in theory | **Accepted:** admin-only log; Pets accepted the same (security L3) |
| Low | Rollback note deletes audit rows without saying when | **Fixed:** the note now says only when the whole feature is backed out |
| Low | Code length bounds 16 / 40 never tested | **Fixed:** WA15 (15 → BAD_LINK), WA16 (41 → BAD_LINK), WA17 (16 accepted), WA18 (40 accepted) |
| Low | `s56_as` sets claims with `is_local` | **No action:** the suite's pattern |

DB-REVIEW: critical=0 high=0

## Security review (security-reviewer)

| Severity | Finding | Disposition |
|---|---|---|
| Low | `btrim` strips spaces, not newlines or tabs: a pasted trailing newline gets `BAD_LINK` | **Accepted:** fails safe, matches Pets; MK-WA-b trims whitespace in the client before saving |
| Low | Any signed-in account in the community can read the link, not only members with a home | **Accepted:** the Pets rule; the read needs an account in this community, and MK-WA-b's share is offered to posters (who have a home) |
| Info | The client must set the link as an attribute, with `rel="noopener noreferrer"` | **Carried to MK-WA-b:** the shared `jcWaShareWire` already does both; `jcWaGroupOk` re-checks the link |
| Info | The rollback's log delete removes audit rows | Same as the database review's L3: fixed in the note |

SECURITY-REVIEW: critical=0 high=0

## Gate (db-rehearse step 5)

Rehearsal passed · nothing persisted · both reviews 0 critical / 0 high → apply.

## Code review (code-reviewer, head a141985)

| Severity | Finding | Disposition |
|---|---|---|
| Medium | `docs/architecture.md:50` still says authenticated 168 (line 7 says 170); line 48's migration count was already stale | **Fixed** (after main was merged in, which needed a new evaluator round anyway): line 48 → 68 migrations, line 50 → authenticated 170 |
| Low | WA13 (200 characters) also fails the regex, so it doesn't isolate the length guard | **Accepted:** the guard is redundant with the regex and the column check; same as Pets R08 |
| Low | Suite totals in the manifest can't be checked from the diff | **No change:** taken from the live re-run after apply (part 1 1,324, part 2 1,797) |

CODE-REVIEW: critical=0 high=0 head=a141985ef5533a466e2dbb0e270eae15d465cbd9

## Evaluator

### Round 1 (final), HEAD a141985, contract 3b7e5cca — NOT READY (HUMAN 7)

| # | Check (short) | Verdict | Evidence (short) |
|---|---|---|---|
| 1 | Admin sets (trimmed); blank clears | HUMAN | The suite runs only on the live project (rule 6: the evaluator never touches live). Read WA01–WA05: covers every clause |
| 2 | Anything else → BAD_LINK, nothing stored | HUMAN | Same; read WA10–WA18 + WA14 |
| 3 | Non-admin → NOT_ADMIN, unchanged | HUMAN | Same; read WA20, WA21, WA21b |
| 4 | Member read / other community none / MODULE_OFF / anon neither; 168 → 170 | HUMAN | Same; read WA30–WA35; 00_grants only adds the two names, exact-set comparison intact |
| 5 | One log row per save / clear, fingerprint, never the link | HUMAN | Same; read WA40–WA43, recounted 7 rows |
| 6 | Pets link independent; whole suite green | HUMAN | Same; read WA50–WA52 |
| 7 | Applied live, history row, 170 / 3 | HUMAN | A live query: Zeeshan's to check |

Intent check: PASS record found for dc9db3f6. Static reading: no gaps. Builder's evidence for Zeeshan: dry runs with the migration 1324 + 1797 `ALL_TESTS_PASSED`; the slice fails on the pre-migration schema; nothing persisted; after apply, live query (column, check, 2 functions, authenticated 170, anon 3, history row `20261215200000 mkwa_a_market_group`) and live suite 1324 + 1797 `ALL_TESTS_PASSED`.

### Round 2 (final), HEAD 8a00bb2 (main merged in, manifest fix), contract 3b7e5cca — NOT READY (HUMAN 7)

Same verdicts and reason as round 1: every row needs the live database (rule 6). Rule 8: 00_grants only adds the two
names. Contract cells unchanged since the agreed commit apart from Pass/Fail.

**Zeeshan accepted HUMAN rows 1–7 and asked to merge (session, 2026-12-15: "accept and merge"),** on the builder's
recorded evidence: dry runs with the migration 1324 + 1797 `ALL_TESTS_PASSED`; the slice failing on the pre-migration
schema; nothing persisted; after apply, the live query (column, check, 2 functions, authenticated 170, anon 3, history
row) and the live suite 1324 + 1797 `ALL_TESTS_PASSED`.

## Code review refresh (head 8a00bb2)

Merge with main clean (no conflict markers, nothing of this branch's files changed); migration and tests unchanged since
a141985; manifest medium fixed. 0 findings.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=8a00bb22c67024cb548d32a7cd2939517b6e2bc5 contract=3b7e5cca
CODE-REVIEW: critical=0 high=0 head=8a00bb22c67024cb548d32a7cd2939517b6e2bc5
