# MET-a (platform metrics, database) — reviews, 2026-12-17

Change: migration `supabase/commons/migrations/20261217140000_met_a_metrics.sql` + slices
`tests/sql/s62_met_activity.test.sql`, `tests/sql/s63_met_platform.test.sql`, the MET block in
`tests/sql/00_grants.test.sql`, and `tests/sql/s6_snapshots.test.sql` (7 → 12 snapshot rows). Contract
`docs/plans/MET-contract.md` (rows 1–8, 13–15). Tier: data / PII / migration (full rigour). **Not applied live**: the
live apply happens at integration, one lane at a time.

Both reviewers read the code only (no database access). Verdict: **0 Critical, 0 High** from each. Every Medium is
fixed. The Lows are fixed or accepted with a reason below.

## database-reviewer

Verified correct: Asia/Dubai day and month math (one expression everywhere), the cohort freeze and the size freezing
with month 0, purge vs cohort window (the purge never removes a row that a non-frozen cohort row still needs), funnel
(no double count; empty months get a row; the 8-day freeze is safe), `jc_hits` upserts (only `jc_hit` used the old
3-column conflict target, and it is replaced in the same migration), all four constraint lists = live + the intended
additions, grants, `jc_config_get` doesn't expose the new columns, `jc_health` treats never-run as ok (no canary
alarm before the first run).

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | The 13-month purge shared a subtransaction with the aggregation, so an aggregation error rolled back the purge (raw rows kept past 13 months) | **Fixed**: purge runs first, in its own block per community |
| M2 | Medium | One failing community aborted the run for every community | **Fixed**: each community's aggregation runs in its own block; the first error is logged, the others are kept. Test MA16d |
| M3 | Medium | No test on the early side of the freeze boundaries (`>` → `>=` would pass) | **Fixed**: MA10b (December not frozen on 1 Jan) and MA49 (funnel not final on 8 Apr, final on 9 Apr). Mutation run: freezing one day early fails MA10b |
| L1 | Low | `jc_platform_metrics` cohort, active and total sections only shape-tested | **Fixed**: MA48 checks values in the community output and the platform total |
| L2 | Low | Month scans of `jc_hits` not sargable | **Fixed**: one-pass range scan on `hour` + new index `jc_hits_comm_hour (community_id, hour)` |
| L3 | Low | Hourly traffic snapshot scans the community's whole `jc_hits` history (pre-existing; now twice) | **Fixed** by the same index |
| L4 | Low | Rollback header restored `jc_hit` before the 3-column key; apply must be one transaction | **Fixed**: order swapped; "one transaction" stated for apply and rollback |
| L5 | Low | `exception when others` doesn't catch a statement timeout (no log row) | Accepted: the 36 h stale check in `jc_maintenance_status` / App Health catches it |
| L6 | Low | `jc_snapshots` grows 12 rows per community per hour, never purged (pre-existing) | Accepted for this PR; added to MET-shared-changes as a ROADMAP parked item |
| L7 | Low | Installed vs browser is client-asserted | Accepted (same as every hit count); the MET-b screen labels it as visit counts |
| Tests | — | MA38 `< 4` → equality; 24 h edge for the source note | **Fixed** (MA38 `<> 4`; u4 joined exactly 24 h ago → TOO_LATE) |
| Tests | — | Idempotency only on the daily table; source-note month edge; purge scoped to other communities | Accepted: frozen rows are covered by MA12 / MA47 / MA49; the month expression is shared with `metrics_day` (MA01); the purge is per community by construction (`where community_id = c.id`) |

## security-reviewer

Holds up: no API role can read `jc_activity_days`, `jc_join_sources` or `jc_metrics_*` (RLS on, no policies, revoked;
proved by MA05 / MA30 / 00_grants G03 / G05); `jc_platform_metrics` is gated on `jc_is_owner()` (community admins and
anon refused, MA36 / MA37); counts only, no account id, email, name or home (MA39); the account-deletion cascade
reaches `jc_activity_days` (MA06 / MA07); every new callable function is SECURITY DEFINER with a pinned search path;
the cron command has no secret; no codes, keys or resident data in the repo.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Purge inside the aggregation's exception block (same as database M1) | **Fixed** (see above) |
| M2 | Medium | Privacy wording "totals that do not identify anyone": a cohort of 1 is one person's activity to the owner | **Fixed**: wording now "totals, which are not tied to any account or name". Hiding cells under 5 on the owner screen is left to MET-b (owner-only screen; the owner can already query the database) |
| L1 | Low | Deletion promises ignore backups | **Fixed**: "Deleted records leave our backups as those backups expire on their normal schedule." |
| L2 | Low | "no IP addresses": the hosting providers still see IPs | **Fixed**: "we do not store IP addresses with them" |
| L3 | Low | `jc_hits` abuse ceiling grows (pages × 3 modes); share is client-asserted | Accepted: still bounded per hour; same anonymous-counter design as `jc_hit` |
| L4 | Low | `jc_metrics_run` callable by service_role (a future `p_at` would purge early) | **Fixed**: revoked from service_role; pg_cron runs as postgres |
| L5 | Low | Join source is self-reported | Accepted: once per account, within 24 h; the server-side `homes_via_invite` count is returned alongside as a cross-check |
| Info | — | `jc_maintenance_status` returns the error text | Unchanged: not callable by any API role; App Health shows it to the owner only |

## Evidence

- Dry run (rolled back, `supabase db query --linked`, two parts) on `main` 2fd37f4 (H26 applied) + this migration:
  part 1 `ALL_TESTS_PASSED (1494 checks)`, part 2 `ALL_TESTS_PASSED (1937 checks)` = 3,431 (live suite before: 3,364 +
  H26's s61).
- Same suite WITHOUT the migration (the live schema): part 1 fails `FAIL G01 anon-executable functions` (no
  `jc_hit_v2`), part 2 fails in s62 (`jc_private.metrics_day … does not exist`): the new checks fail on today's code.
- Mutation: freezing a cohort month one day early (`>` → `>=`) fails MA10b.
- Nothing persisted: live SELECT after the runs found no MET function, table, column, index or cron job; 12 cron jobs; 2
  communities; no `s62` / `s63` test users; no `metrics` log rows.

## Evaluator

### Round 1 (interim), HEAD 9600d50, contract f427c145 — NOT READY

| # | Verdict | Why |
|---|---|---|
| 1–8, 14 | HUMAN | The proof is the SQL dry run on the linked live project (rolled back); the evaluator's rule 6 does not run anything against the live database, so Zeeshan accepts these from the counts above (or re-runs `build_dryrun.sh --part 1/2` with the migration) |
| 9–11 | not judged | MET-b PR |
| 12 | HUMAN (SQL part) / CI (e2e part) | as above; CI e2e on the PR |
| 15 | FAIL | ROADMAP A7 is applied at integration (lane rule), not yet on this branch |
| 16 | PASS | no `commons/` file changed; no Cloudflare Web Analytics anywhere |
| 13 | DEFERRED | Post-merge |

Also flagged for Zeeshan: the Privacy Policy wording edit after the intent check (note added in the contract), and
row 1's Proof cell still names `s6x_met_activity` (covered by a Re-agreed line: the file is `s62_met_activity`).

Merge evidence: not written yet. This PR is not merged before integration (live apply + shared change A7 + a final
evaluator round, one lane at a time).

## Integration (main session, 2026-12-17)
- Zeeshan: "I approve A6–A8 for MET-a, and want it applied live and merged". A6 (lanes table row), A7 (ROADMAP: Option A decided, R8 privacy item, `?s=wa` launch line, parked `jc_snapshots` purge), A8 (manifest) applied.
- Pre-apply: history 74, cron 12, no MET table / functions / `jc_hits.mode`.
- Live apply: migration + history row in one transaction.
- Post-apply: history 75 = 75 files (`20261217140000` present); cron 13 with `jc-metrics-nightly` `20 20 * * *` active; `jc_activity_days` exists, 0 rows, no SELECT for anon / authenticated; 4 MET functions; `jc_hits.mode` present; `metrics_exclude` e2e true, jubail false.
- Live suite (live schema, no migration argument): ALL_TESTS_PASSED 1494 + 1937 (= 3,431, the rehearsal count).
- Advisors: same 5 categories; anon callable 4 → 5 (`jc_hit_v2`), authenticated 176 → 180, RLS-no-policy 57 → 62 (the 5 new deny-all tables), as planned.
- Row 13 (first nightly run logged) is checked the next Dubai morning.
