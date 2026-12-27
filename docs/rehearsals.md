# Database rehearsals: on a separate copy, never on the live database

A rehearsal tries a database change (a migration) and runs every SQL test on it before residents get it. Until
2026-12-27 it ran on the live database and undid itself at the end, but while it ran it could make a sign-in wait. Now it runs on
a **copy** that is built for each run and deleted afterwards. The copy has the same tables, rules and functions as live, and nobody in it.

| Command | What it does | Touches live? |
|---|---|---|
| `tests/sql/rehearse.sh [migration.sql ...]` | Builds the copy, applies the migration, runs all tests, says `REHEARSAL PASS` or `REHEARSAL FAIL`. Under a minute | No |
| `tests/sql/compare_live.sh [--without migration.sql ...]` | Checks that live and the copy are the same, says `COMPARISON PASS` or `COMPARISON FAIL`. About 8 seconds | Reads its structure only: no resident rows, no lock that can hold up a sign-in |
| `tests/sql/rehearse_selftest.sh` | Plants faults and checks they are caught. Run it after changing any of these scripts. About 2 minutes | No |

The copy runs on the Mac mini, so it must be on and reachable (`ssh macmini`). On any Mac with Postgres 17, add `--here`.

## Changing the live database, step by step

Run these from your checkout. `V` is the migration's file name without `.sql`:

```bash
V=20270101120000_example
M=supabase/commons/migrations/$V.sql
```

1. **Rehearse.** Must end in `REHEARSAL PASS`.
   ```bash
   tests/sql/rehearse.sh $M
   ```
   - The check count must be at least the last one. When tests are added, raise `MIN_CHECKS` in `tests/sql/copy/run.sh`.
   - Does the migration change rows that already exist? Then it also needs a **data probe** (below).
   - Then the reviews, as `/db-rehearse` says.
2. **Compare before.** Live must be exactly what the repo says, apart from this migration. Must end in `COMPARISON PASS`.
   ```bash
   tests/sql/compare_live.sh --without $M
   ```
   - A fail here means someone changed live by hand, or this checkout is behind `main`. Sort that out first: the rehearsal
     tested something other than live.
3. **Apply**, from the main checkout (the only one linked to live). One transaction, with its history row. It gives up after **5 seconds** of waiting for a lock.
   ```bash
   cat supabase/.temp/project-ref     # main checkout; must say qrpxfssdeeuzmsmlbtbu
   { echo "begin;"; echo "set local lock_timeout = '5s';"; cat $M
     echo "insert into supabase_migrations.schema_migrations (version, name, statements)"
     echo "values ('${V%%_*}', '${V#*_}', array[]::text[]);"; echo "commit;"; } > /tmp/apply-$V.sql
   supabase db query --linked -f /tmp/apply-$V.sql
   ```
   - Why 5 seconds: while a change waits for a busy table, everyone after it waits too, sign-ins included.
   - `canceling statement due to lock timeout` means nothing was applied. Wait a minute and run it again. Never raise the limit;
     after three tries, pick a quieter moment. The migration itself must not set a longer one.
   - The limit covers waiting only. A migration that rewrites a big table holds its lock until it is done, so split that work up.
4. **Compare after.** This replaces running the tests on live again. Must end in `COMPARISON PASS`.
   ```bash
   tests/sql/compare_live.sh
   ```
   - A pass means live now has the same structure the tests passed on, scheduled jobs included.
   - Then confirm the history row, run Supabase's advisors, and check any rows the migration changed with a read-only query.

**Never send a rehearsal file to live.** It stops at its first statement with `REHEARSAL REFUSED` and names the command to use. There
is no way to switch that off.

## When a data probe is needed

The copy starts empty, so a migration that updates, moves or deletes **existing rows**, or adds a rule that existing rows
might break, can pass there and still fail or do the wrong thing on live. For those, write two small files in `tests/sql/probes/`:

- `<name>_before.sql` adds made-up rows as they look today.
- `<name>_after.sql` checks them after the migration and raises an error if one is wrong.

```bash
tests/sql/rehearse.sh --before tests/sql/probes/<name>_before.sql --after tests/sql/probes/<name>_after.sql $M
```

`pn_prefs_before.sql` and `pn_prefs_after.sql` are a good example. Other options:

- `--around <test file>` runs one test file between the two (see `foreign_feedback.sql`).
- `--residents` gives the real communities a made-up resident each before the tests. Use it when the shared fixtures change.

## When something fails

- **Rehearsal:** the message names the part, the file and the check. Fix the cause and run it again.
- **Comparison:** each difference shows live's version and the copy's. Function bodies and job commands show only as a
  fingerprint; to see one, read it on live with `pg_get_functiondef`.
  - The repo is right → bring live back to it with a migration.
  - Supabase updated something of its own → update `tests/sql/copy/stand_ins.sql`, or add it to
    `tests/sql/copy/known_differences.json` with the reason. Never add a difference in Commons' own tables or functions.

## What the copy cannot prove

| Not proved | Why | What covers it |
|---|---|---|
| Scheduled jobs really run | Jobs are listed on the copy, never run | App Health and `jc_health` after the apply |
| Web calls really go out (emails, phone notifications) | They are queued, never sent | A real test message after the apply |
| Secrets are encrypted | The copy keeps its made-up ones as plain text | Supabase's own vault; don't change how it is used without checking live |
| Residents' real rows fit the change | The copy is empty | A data probe, plus a read-only count on live first |
| How long it takes on live's data | Same reason | The 5-second limit, and splitting up big changes |
| Supabase's API, sign-in and file services | Only the database is copied | The app's own tests and a look at commons.ae |
| What Supabase's hosting refuses | `postgres` can do slightly more with the file tables on the copy | The apply is one transaction: a refusal changes nothing |

Every known difference between live and the copy is in `tests/sql/copy/known_differences.json`, with its reason.
