# Database rehearsals: on a separate copy, never on the live database

A rehearsal tries a database change (a migration) and runs every SQL test on it before residents get it. Until
2026-12-27 it ran on the live database and undid itself at the end, but while it ran it could make a sign-in wait. Now it runs on
a **copy** that is built for each run and deleted afterwards. The copy has the same tables, rules and functions as live, and nobody in it.

| Command | What it does | Touches live? |
|---|---|---|
| `tests/sql/rehearse.sh [migration.sql ...]` | Builds the copy, applies the migration, runs all tests, says `REHEARSAL PASS` or `REHEARSAL FAIL`. Under a minute | No |
| `tests/sql/compare_live.sh [--without migration.sql ...]` | Checks that live and the copy are the same, says `COMPARISON PASS` or `COMPARISON FAIL`. About 8 seconds | Reads its structure only: no resident rows, no lock that can hold up a sign-in |
| `tests/sql/build_apply.sh migration.sql` | Prints what is sent to live to apply a migration (step 3). Prints nothing if anything is wrong with the file | No |
| `tests/sql/rehearse_selftest.sh` | Plants faults and checks they are caught. Run it after changing any of these scripts. About 3 minutes | No |

The copy runs on the Mac mini, so it must be on and reachable (`ssh macmini`). On any Mac with Postgres 17, add `--here`.

## Changing the live database, step by step

Run these from the checkout that has the migration (a worktree is fine). `M` is the migration's **full** path, because step 3 sends it from another folder:

```bash
M=$PWD/supabase/commons/migrations/20270101120000_example.sql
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
3. **Apply.** One transaction, with its history row. It gives up after **5 seconds** of waiting for a lock, and after **7 seconds** in all.
   ```bash
   F=$(mktemp) && tests/sql/build_apply.sh "$M" > "$F" && (cd /Users/zeegauba/code/commons \
     && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
     && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$F")
   ```
   - Each `&&` matters: if one step fails, nothing is sent. The brackets matter too: step 4 must run from this checkout, not the main one. The main checkout is the only one linked to live.
   - Why 5 seconds: while a change waits for a busy table, everyone after it waits too, sign-ins included.
   - Why 7 in all: the 5 seconds count again for each table, and the app's own requests give up after 8.
   - `canceling statement due to lock timeout`, `transaction timeout` or a dropped connection: most likely nothing was applied. Step 4 and
     the history row say for sure. Wait a minute and run it again. Never raise the limit;
     after three tries, pick a quieter moment. A migration may set a shorter `lock_timeout`. One that leaves a longer
     limit in place, or ends the transaction itself, is refused at the rehearsal. Never lift a limit and put it back: that is not seen.
   - A migration that creates or changes a role rehearses in about 3 minutes, because the parts then wait for each other.
     Leave `lock_timeout` out of it, and out of any migration rehearsed with it, or that wait fails; the live apply sets its 5 seconds anyway.
   - A migration that needs more than 7 seconds of work must be split up.
4. **Compare after.** This replaces running the tests on live again. Must end in `COMPARISON PASS`.
   ```bash
   tests/sql/compare_live.sh
   ```
   - A pass means live now has the same structure the tests passed on, scheduled jobs included.
   - Then confirm the history row, run Supabase's advisors, and check any rows the migration changed with a read-only query.

**Never send a rehearsal file to live.** It stops at its first statement with `REHEARSAL REFUSED` and names the command to use. There
is no way to switch that off.

## When a data probe is needed

The copy starts without residents, so a migration that updates, moves or deletes **existing rows**, or adds a rule that existing rows
might break, can pass there and still fail or do the wrong thing on live. For those, write two small files in `tests/sql/probes/`:

- `<name>_before.sql` adds made-up rows as they look today.
- `<name>_after.sql` checks them after the migration and raises an error if one is wrong.

```bash
tests/sql/rehearse.sh --before tests/sql/probes/<name>_before.sql --after tests/sql/probes/<name>_after.sql $M
```

`pn_prefs_before.sql` and `pn_prefs_after.sql` are a good example. Other options:

- `--around <test file>` runs one test file between the two (see `foreign_feedback.sql`).
- `--residents` gives the real communities a made-up resident each before the tests. Use it when the shared fixtures change.

## After live was restored from a backup: the digest first

A backup brings back readers who have turned the digest off since, and nobody can say for certain who they are. **So after a restore every reader confirms again before the hold is lifted.** In this order; every line is run on live, as `postgres`:

1. **Take Resend's key out, then hold everyone**, before anything else:
   ```sql
   delete from vault.secrets where name = 'jc_resend_digest_key';
   select jc_private.digest_hold('by_hand');
   ```
   The key first: without it nothing is called. The hold alone would stop neither codes nor the daily check, and that check would have contacts deleted at Resend, together with the only record of who unsubscribed there. Remove the key at Resend too (it shows a key only once, so step 7 needs a new one anyway).
2. **Make the two triggers on `auth.users` again.** They sit on Supabase's own table, so a restore of our tables alone leaves them out. Without them a deleted account or a changed address isn't noticed.
   ```sql
   select tgname from pg_trigger where tgrelid = 'auth.users'::regclass and tgname in ('jc_users_offboard', 'jc_users_digest_moved');   -- two rows, or:
   ```
   The missing one: its `create trigger` from `20261104000000_s4_pets.sql` or `20261229130000_diga1_digest_settings.sql`. Then `tests/sql/compare_live.sh` must end in `COMPARISON PASS`.
3. **Close a morning that was open when the backup was made.** `select id, day, stage from public.jc_digest_runs where stage <> 'done';` With DIG-b4a alone there is none. A row: look at Resend, Broadcasts, for the ones named `Commons run <id> en` and `ar`, and cancel or delete whatever hasn't gone yet. Then, also when there was no row:
   ```sql
   delete from public.jc_digest_run_readers where true;
   update public.jc_digest_runs set stage = 'done', finished_at = now() where stage <> 'done';
   update public.jc_digest_alarms set lifted_at = now() where what = 'run' and lifted_at is null;
   update public.jc_digest_watch set lease = null, lease_until = null where true;
   ```
   Any text still on a contact goes with the contact, in step 7. While a run is open there is no daily check.
4. **Turn off whoever unsubscribed.** In Resend's dashboard, Audience: everyone marked "Unsubscribed", and everyone who has told us so. One line for each address. **Before steps 5 and 7:** step 5 forgets which address belongs to whom, and step 7 deletes the marks.
   ```sql
   select public.jc_digest_event('<address>', 'unsubscribed', now());   -- true = turned off; false = nobody has the digest on at this address
   ```
5. **Every other reader confirms again.** They get nothing until they have typed in a new code. **Their choices stay for 7 days from this moment;** whoever hasn't confirmed by then is dropped by the nightly clean-up, as anyone who never confirmed, and has to choose again:
   ```sql
   update public.jc_digest_prefs set turned_on_at = now(), confirmed_at = null, confirmed_fp = null, let_in_at = null, let_in_how = null,
     code_hash = null, code_fp = null, code_at = null, code_tries = 0,
     code_ask_id = null, code_ask_state = null, code_ask_at = null, code_ask_due = null, code_ask_moved = null where true;
   ```
   Nothing tells them by itself, so tell them. A code can only be sent once step 7 is done. If that takes days, start the 7 days again: `update public.jc_digest_prefs set turned_on_at = now() where confirmed_at is null;`
6. **Read it back:** `select count(*) from public.jc_digest_prefs where confirmed_at is not null;` is 0. Every contact Commons has is now one to delete.
7. **A new key, and compare**, still held. First Zeeshan looks at Resend's contact list once more: only the digest's own contacts may be there, and step 4 is done for all of them. Zeeshan makes the key, it goes into Vault under the same name, then `select jc_private.digest_check_now();`
   - **`true`:** it runs within a minute. `select checked_at, check_done_at from public.jc_digest_watch;` are a moment ago when it has worked. Contacts are deleted 100 at a time, one start a minute.
   - **`false`:** the daily check is off by design, because no community is on, Commons has no contact, and the last check left no strangers. It does **not** mean that Resend is empty: contacts there stay until a community is on. Delete them by hand in Resend's dashboard.
   - **The alarm "Resend has many contacts we don't know, none was deleted":** more than 20, and more than those it knows. **They are still at Resend, with their addresses.** The check stays on until none is left over. After a restore of an old backup that is to be expected; look at them, and delete them by hand.
8. **Only then lift the hold**, with Zeeshan's yes: `select jc_private.digest_resume();` Whoever has confirmed again by then gets the next digest.

The SQL of steps 3 and 5 is run on the copy with every rehearsal (`s93`, K120 to K124), word for word.

**After a restore, notification totals are off** until their key is made again: a backup holds no Vault keys. Notifications go out as always, their links just carry no mark, and nothing counts as opened. As `postgres`; it answers with an id, never the key: `select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'jc_push_open_key');`

**After a change of the server key** (`service_role`), or of Resend's key: `select jc_private.digest_check_now();`. The full list is then compared within a minute, not the next day.

## When something fails

- **Rehearsal:** the message names the part, the file and the check. Fix the cause and run it again.
- **Before you save a failing comparison in this public repo, read it.** Keys of the usual shapes, emails and passwords in web addresses are hidden, but it shows what someone typed into live.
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
| A change that depends on a community's switches as they are now | Communities come from the migrations; switches changed in the app since are only on live | Read them on live first, or a data probe |
| How long it takes on live's data | The copy is empty | The 5- and 7-second limits, and splitting up big changes |
| That the app may run a function's `update` or `delete` | Supabase refuses one without a `where` when the app calls it; the tests are not refused | Always write a `where` (`where true` for every row). `s100` N08 looks for a missing one in every function (since DIG-c3; `jc_digest_code_take` had been live without) |
| Time limits on the app's calls (3 s signed out, 8 s signed in) | Tests don't sign in through the API | Supabase's query statistics after the apply |
| Supabase's API, sign-in and file services | Only the database is copied | The app's own tests and a look at commons.ae |
| What Supabase's hosting refuses | `postgres` can do slightly more with the file tables on the copy | The apply is one transaction: a refusal changes nothing |

Every known difference between live and the copy is in `tests/sql/copy/known_differences.json`, with its reason.
