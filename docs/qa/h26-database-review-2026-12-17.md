# H26 — database review (2026-12-17)

Reviewer: `database-reviewer` agent, read-only, on `supabase/commons/migrations/20261217120000_h26_halloween_past.sql`,
`tests/sql/s61_h26_halloween_past.test.sql`, `tests/sql/probes/h26_before.sql` + `h26_after.sql`.
Contract: `docs/plans/H26-contract.md` rows 1, 2, 8, 9. Verdict: **0 Critical · 0 High · 2 Medium · 4 Low**; "the migration
is correct and safe to apply".

Verified by the reviewer: both UPDATEs raise unless exactly one row changes (one DO block, so the second guard rolls back
the first); the event update is keyed on community + slug + archived; `look = 'halloween'` is allowed by
`jc_events_look_check`; `jsonb_set` adds only leaf keys under existing parents, `coalesce(existing, default)` keeps any
existing value, so a re-run is byte-identical; no function, grant, table or resident row is touched.

| # | Finding | Disposition |
|---|---|---|
| M1 | Probes not safe if pasted outside the harness: `h26_after.sql` sets a join code, adds an account and switches Events on in the real community, undone only by the rollback | **Fixed**: both probes now refuse to run unless `pg_temp.jc_test_modules_before` (and for the after-probe `pg_temp.h26_before`) exists: `PROBE REFUSED` proved by running `h26_before.sql` alone. The join code is now random per run (no fixed string in the repo) |
| M2 | s61 tests read paths on its own community only, not the migration; row 8's "SQL slice s61 (key allow-list + row counts)" lives only in the probe | **Fixed**: s61 gains H05 (aggregate-key allow-list on what a member gets back; no entry / home rows). Contract rows 1, 2, 8 re-agreed to name the probes as the proof of the real row (see the contract's Re-agreed lines) |
| L3 | H26P02 looser than "values unchanged" | **Fixed**: checks exactly three fields, `type = enum`, `required`, one EN and one AR label per answer |
| L4 | H26P06 hashed only `jc_events` + `modules` | **Fixed**: other `jc_event_stats` rows hashed too |
| L5 | H26P04 village values compared sorted | Accepted: H26P03 already compares the snapshot key by key against the one before |
| L6 | `taken_at` stays 2026-11-03 though three keys are added; a one-shot overwrite of `title_ar` / `payload_schema` | Accepted: manual snapshot, three totals from the same record. The pre-apply SELECT (row 9: still `plain`, `title_ar` null) is re-run just before the live apply |

## Rehearsal after the fixes (rolled back, never applied)
`{ echo "begin;"; tests/sql/build_dryrun.sh --part N tests/sql/probes/h26_before.sql supabase/commons/migrations/20261217120000_h26_halloween_past.sql tests/sql/probes/h26_after.sql; }`
- Part 1: `ALL_TESTS_PASSED (1436 checks)` (1,427 before + 9 probe checks)
- Part 2: `ALL_TESTS_PASSED (1955 checks)` (1,937 before + 9 probe + 9 s61)
- Negative control, probes without the migration: `PROBE FAIL H26P01 event row: {… "look": "plain" …}`
- Guard: `h26_before.sql` alone → `PROBE REFUSED: run only inside a build_dryrun.sh paste (rolled back)`
- Nothing persisted (live SELECT right after): `look = plain`, `title_ar` null, snapshot md5 `ec44b7b1b78c9ea24e71c86da4b2eda2`
  (unchanged), no history row `20261217120000`, 73 migrations, 0 test communities, 0 `.test` users, 0 Jubail accounts,
  Jubail Events `{"enabled": false}`.
