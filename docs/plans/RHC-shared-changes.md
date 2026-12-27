# RHC — shared changes (protected files, applied at integration)

Lane RHC edits none of these. Each entry: file, place, exact before → after, why, and what proves it.
Entries 1 to 4 are facts of this repo once RHC merges; nothing here changes the live database.

## 1. `docs/architecture.md`, LAYER — TESTS: how the suite runs

In the entry that starts "- [repo] `tests/sql/build_dryrun.sh [pending migrations]`", replace its end.

Before:
```
Run from the CLI (repo linked to JubailCommons since 2026-11-04; `supabase/.temp/` is gitignored): `{ echo "begin;"; tests/sql/build_dryrun.sh [migration]; } > /tmp/x.sql && supabase db query --linked -f /tmp/x.sql` — or paste in the SQL editor. Success = `ERROR: ALL_TESTS_PASSED (n checks)`; verify afterwards that nothing persisted. **Since 2026-12-08 the full paste exceeds the Supabase API gateway's ~100 s limit via the CLI (HTTP 524)**: run it in two halves split in the builder's own file order (`ls tests/sql/s[0-9]*_*.test.sql`, never `sort -V`: `s6_snapshots` unschedules `jc-hourly-snapshot`, which `s13_hardening` expects to exist), each with the migration + `00_grants` + `zz_finish`. IM-1: 887 + 1,016 = 1,882 checks (00_grants' 21 counted once), same on live after apply.
```
After:
```
**Run it with `tests/sql/rehearse.sh [migration.sql ...]`, never on live** (RHC, 2026-12-27; steps in `docs/rehearsals.md`): it builds a throwaway Postgres 17 on the Mac mini (or any Mac that has it, `--here`) from this repo's migrations plus stand-ins for Supabase's own parts (`tests/sql/copy/stand_ins.sql`), runs the suite in 4 parts side by side, each in its own database (`slice_times.txt` shares the files out), and deletes everything. 81 test files, **4289 checks**, about 45 s. Anything `build_dryrun.sh` makes stops at its first statement unless the server carries the copy's mark (`cluster_name`), so a rehearsal can't run on live. `tests/sql/compare_live.sh` compares live's structure with the copy (read-only, about 8 s; 2026-12-27: 2131 items the same, 26 known differences with reasons in `tests/sql/copy/known_differences.json`, 0 unexplained): run it before and after each apply, instead of the suite on live. `tests/sql/build_apply.sh` prints what is sent to live: the migration and its history row in one transaction that gives up after 5 s waiting for a lock and 7 s in all. `tests/sql/rehearse_selftest.sh` plants faults and checks they are caught.
```
Why: the old recipe is now refused. Proof: contract rows 1, 5, 6 and 8 (`docs/qa/rhc/`).

## 2. `docs/architecture.md`: the fail-counter warning

Before:
```
- ⚠ Dry runs still advance the fail counters after the baseline — run them sparingly post-launch.
```
After:
```
- Rehearsals no longer touch live, so they no longer advance the live fail counters (RHC, 2026-12-27). Only real wrong codes do.
```
Why: the counters moved because the suite ran on live. Proof: contract row 2.

## 3. `docs/architecture.md`: the fixtures line (already out of date since SQLFIX)

Before:
```
- [repo] Fixtures are written into `jubail` and rolled back; `00_grants` **aborts once jubail has real residents** — post-launch, tests must move to test communities before they can run again.
```
After:
```
- [repo] Tests use their own test communities, never a real one: `build_dryrun.sh` refuses to build if a test file names one (SQLFIX). `rehearse.sh --residents` also gives the real communities a made-up resident each, on the copy.
```
Why: `00_grants` has no such stop any more. Proof: `docs/qa/rhc/rehearse-residents.txt`.

## 4. `docs/plans/ROADMAP.md`

**4a.** "Must be done before launch, found on Zeeshan's phone 2026-12-26". Apply after the live run of contract row 6.

Before:
```
- **RHC: database rehearsals run on a separate copy, never on the live database once residents have joined.** A rehearsal holds
  a lock on `auth.users` for a minute or two when the migration under test references it. At 11:45 his phone's sign-in renewal waited 35 s,
  failed (504) and signed him out. Until RHC is built: no rehearsal while anyone is testing.
```
After:
```
- ~~**RHC: database rehearsals run on a separate copy, never on the live database.**~~ ✓ done 2026-12-27 (`docs/plans/RHC-contract.md`).
  A rehearsal held a lock on `auth.users` for a minute or two; at 11:45 on 2026-12-26 Zeeshan's sign-in renewal waited 35 s, failed (504)
  and signed him out. Now `tests/sql/rehearse.sh` runs on a throwaway copy on the Mac mini, a rehearsal sent to live is refused, and
  live is checked with `tests/sql/compare_live.sh`. Steps: `docs/rehearsals.md`.
```
**4b.** Heading of "SQL dry run outgrew the API gateway".

Before:
```
### SQL dry run outgrew the API gateway  ·  harness  ·  found 2026-12-08 (IM-1)  ·  **fixed in SN-2a** (`build_dryrun.sh --part 1|2`; `/db-rehearse` says how to split in any repo)
```
After:
```
### SQL dry run outgrew the API gateway  ·  harness  ·  found 2026-12-08 (IM-1)  ·  **closed by RHC 2026-12-27** (rehearsals no longer go through the gateway: `tests/sql/rehearse.sh`; before that, fixed in SN-2a with `build_dryrun.sh --part 1|2`)
```
Why: both describe the old way. Proof: contract rows 1 and 8.

## 5. `CLAUDE.md`, Conventions (a gate file: needs Zeeshan's word)

Recommended, so a new session finds the command before it tries the old one.

Before:
```
- Supabase changes via migrations; mirror each into `supabase/commons/migrations/` (every migration's header comment names its target project ref).
```
After:
```
- Supabase changes via migrations; mirror each into `supabase/commons/migrations/` (every migration's header comment names its target project ref).
- **Rehearse migrations on the copy, never on live** (RHC): `tests/sql/rehearse.sh <migration.sql>`, then `tests/sql/compare_live.sh` before and after the apply. Steps: `docs/rehearsals.md`.
```

## 6. Older notes that can go in at the same time
- `docs/architecture.md` and `docs/plans/ROADMAP.md`: entries S7 and S8 of `docs/plans/BLK-shared-changes.md`, once #229 has merged.
- `docs/plans/ROADMAP.md`: entries S6 and S7 of `docs/plans/LGL-shared-changes.md` (the backup failure email). Their condition is met:
  see "Backup email" in `docs/qa/rhc-review-2026-12-27.md`.
- `docs/architecture.md`: entry S1 of `docs/plans/SMK-shared-changes.md` (the backup fixes are merged and installed).

## Outside this repo (not edited)

`~/.claude/skills/db-rehearse/SKILL.md` still says to send the dry run to live (steps 2, 3 and 7, and the "too big for one request"
part), and names `--part 1|2`, which is now `--part K/N`. For Commons those steps are replaced by `docs/rehearsals.md`. Recommended:
steps 2, 3 and 7 say "use the repo's own rehearsal command if it has one", and `~/.claude/CHEATSHEET.md` follows.
