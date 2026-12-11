# SQLFIX review — SQL suite fixtures off the real Jubail community (2026-12-11)

Scope: `tests/sql/**` and docs only (no migration, no `supabase/`, no app code). Contract: `docs/plans/SQLFIX-contract.md`.
Tier: 3 by area (database test harness), run against live inside rolled-back transactions; no schema change.
Reviewer: `database-reviewer` (read-only, head 4c95e72). Intent check: `intent-check` (session 7949d9e7).

## What changed

- New `tests/sql/01_fixtures.sql`: the documented fixture pattern + `pg_temp.jc_test_island(id)` (island-shaped test
  community: 8 villages incl. 2 upcoming and a sub-village, modules off with the bookings quota keys, Dubai time).
  `build_dryrun.sh` puts it in every part, after `00_grants`.
- s1–s5 use `testisle1`–`testisle5` (were `jubail`); village keys renamed (`seef-al-jubail` → `shore`, …); s2 makes its
  own archived Halloween 2026 event + manual stats snapshot (same shape and numbers as the real one).
- `00_grants`: the `ABORT: jubail has real residents` guard is removed.
- `build_dryrun.sh`: refuses to build (exit 3, lists file:line) if any `tests/sql/*.sql` or `tests/sql/probes/*.sql`
  names lowercase `jubail` or a quoted `'e2e'`; exit 2 if it can't read the files. New `--residents` option puts
  `probes/real_residents.sql` first: one resident + home in every community that existed before the run.
- Comment-only edits in 29 other slices ("never jubail" → "never a real community").

## Test runs (linked CLI, each part its own transaction ending in zz_finish's raise)

| Run | Part 1 | Part 2 | Total |
|---|---|---|---|
| Baseline, origin/main suite, before any change | 1,023 | 1,200 | 2,223 |
| After the fixture move (4c95e72) | 1,023 | 1,200 | 2,223 |
| Final head, plain | 1,023 | 1,200 | 2,223 |
| Final head, `--residents` (Jubail + e2e each get a resident and a home) | 1,023 | 1,200 | 2,223 |
| Control: residents probe + origin/main `00_grants` | `ABORT: jubail has real residents` (probe reaches Jubail) | | |
| Mutation: fixture's upcoming village made delivered (scratch copy) | `FAIL T04b villages` | | |

No assertion was removed or reduced; the count is unchanged (2,223). Assertions whose subject moved from real seeded
data to the fixture (same code path, different data): s1 T04a/T04b (config keys, 8-village shape, sub-village parent,
upcoming status), s2 E02a–c (archived Halloween baseline listing/stats/get), s2 by-village counts, s3 C01c (quota keys
in config). They no longer check the real Jubail seed; that seed was verified when its migrations were applied and is
not test-suite material once residents exist.

Guard probes (scratch copy): `jc_join('jubail', …)` line → exit 3 naming it; `jc_join('e2e', …)` → exit 3; unreadable
test file → exit 2; unchanged suite → exit 0.

## Persistence (live, before the first run vs after the last)

| | Before | After |
|---|---|---|
| Communities | e2e, jubail | e2e, jubail |
| auth.users / `.test` users | 10 / 0 | 10 / 0 |
| jc_accounts / jc_homes | 10 / 12 | 10 / 12 |
| Jubail accounts / homes | 0 / 0 | 0 / 0 |
| jc_codes | 4 | 4 (timestamps 2026-11-04, unchanged; no Jubail join code) |
| jc_events / jc_admin_log | 8 / 82 | 8 / 82 |
| test villages / `jc_test_island` function | — | 0 / none |

## Database review findings

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | `build_dryrun.sh` guard: grep exit 2 (unreadable file / no match for the glob) read as "no hits" → passes silently | **Fixed**: `set +e` around grep, exit 3 on hits, exit 2 on any other non-1 code; probed |
| M2 | Medium | `s39` ST01a counts active strays globally (`created_at < now()`); a real active stray would fail it | **Accepted**: CC-7d dropped every stray-creating RPC (ST01b asserts it), so no real active stray can appear; the `--residents` run passes |
| M3 | Medium | `s11_feedback` deletes `jc_feedback`, the feedback maintenance log and the Resend vault secrets globally (rolled back), and its counts are exact | **Deferred** (pre-existing, not a Jubail reference): ROADMAP R7 follow-up line under the SQLFIX entry |
| M4 | Medium | `s34` CR09p passes real cat photos through global `jc_pets_retention()` | **Accepted**: before/after comparison with a tolerant bound; rolled back |
| L1 | Low | Global jobs (`jc_snapshot_run`, `jc_pets_retention`, `jc_purge_orphan_users`) and `s13`'s scan of every event's schema read real rows | **Accepted** (read-only in effect, rolled back, assertions self-adjusting); documented in the `01_fixtures.sql` header as a rule for new slices; `--residents` run passes |
| L2 | Low | `e2e` not guarded | **Fixed**: guard also matches a quoted `'e2e'` literal (comments still allowed) |
| L3 | Low | Fixture helper fails if called after `set local role authenticated` | **Fixed** (doc): header says "call as postgres only" |
| L4 | Low | Guard only runs when the paste is built by the script | **Accepted** + documented in the script header (everything still rolls back) |
| L5 | Low | `create or replace` could shadow a same-named helper | **Accepted**: unique `jc_test_` prefix |
| L6 | Low | Fixture omits module keys / links / brand the real community may carry | **Fixed** (doc): header notes omitted keys fall back to defaults; every slice passes |
| S | Info | Real-seed coverage lost (T04b, E02, C01c) | **Accepted**: listed above; required by the change (tests must not read the real community) |

## Intent check

Round 1 (first-committed contract, e92ddafd): **FIX**: the contract proved a pass only while Jubail is empty. Fixed by
contract row 7 (`--residents` run + control). Round 2 (contract 99da9bde, head 00615ff): **PASS**, always-stop none.

## Evaluator

Round 1 (final), head dfc3bb6, contract 99da9bde: **NOT READY**. PASS 3 (rows 1, 2, 6) · HUMAN 4 (rows 3 mutation, 4, 5, 7: each needs a run on the live JubailCommons DB, which the evaluator may not touch; the builder's runs and live counts are recorded above) · FAIL 1 (no intent PASS recorded for the contract as first committed, e92ddafd: that version got FIX, and the fixed version 99da9bde got PASS). Evaluator verified locally: no `jubail` in tests/sql, no ABORT in 00_grants, guard exits 3 on a scratch `jc_join('jubail', …)` line and 0 on the clean suite, `--residents` builds for both parts, CI green on dfc3bb6, no assertion removed or loosened (diff swaps ids/keys only). Re-agreed #7 judged tighter.

For Zeeshan (HUMAN rows): rows 3, 4, 5 and 7 rest on the dry runs in "Test runs" and "Persistence" above (2026-12-11, linked CLI). Intent row: decide whether the round-2 PASS on the fixed contract covers it.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=dfc3bb6a120d5f5e4986938301f42c54bafd5332 contract=99da9bde
