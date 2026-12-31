# DIG-b4: going live, in this order

Contract: `docs/plans/DIG-b4-contract.md`. First **b4a**, rows 25 and 26 (done 2026-12-31). **b4b**, the morning's run, row 27, is the part "b4b" below.
**Nothing here sends an email, or a notification to anyone. The digest stays off in every community, the hold set by hand stays, nobody is a reader, and no key goes into Vault.** So the new program isn't even called. Zeeshan has nothing to do, except in one case each in steps 1 and 7.

| # | Step | Closes |
|---|---|---|
| 1 | Check that live is as expected; stop if an untold alarm is waiting | rows 25, 26, before |
| 2 | `jc-push-send` version 9, `verify_jwt` off | it must know `check`, `twice` and `strangers` before the database can write them |
| 3 | Migration | |
| 4 | `jc-email-send` version 2, `verify_jwt` off | the old one works with the new database: it only sends codes |
| 5 | Refusals, live compared again, one canary run | row 25 |
| 6 | Both functions read back; ten quiet minutes | row 26 |
| 7 | The next ordinary notification reads "sent" | row 26 |
| 8 | The lines of `DIG-b4-shared-changes.md`, then the merge. Row 26 still open: Zeeshan decides | |

All commands run from the checkout of this branch, which holds everything that is live. No other live apply at the same time. SMF (`20261231120000`) is live already; that its number is higher makes no difference to our scripts. The coordinator does every step.

```bash
M=$PWD/supabase/commons/migrations/20261231110000_digb4_sender.sql
F=https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1
live() { (cd /Users/zeegauba/code/commons && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
  && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked "$1"); }
counts() { live "select (select count(*) from jc_communities where digest_on) communities_on, (select string_agg(what, ' ') from jc_digest_alarms where holds and lifted_at is null) held_by,
  (select count(*) from jc_digest_prefs) readers, (select count(*) from jc_digest_contacts) contacts, (select count(*) from vault.secrets where name = 'jc_resend_digest_key') b5_key,
  (select count(*) from jc_digest_runs) runs, (select count(*) from jc_digest_alarms where told_at is null) untold, (select count(*) from cron.job where active) jobs,
  (select count(*) from supabase_migrations.schema_migrations) migrations, (select woke_at from jc_digest_watch) called_last"; }
```

## 1. Before
```bash
tests/sql/compare_live.sh --without $M     # must end in COMPARISON PASS
counts                                     # keep the line
```
**The five that matter:** 0 communities on, held by `by_hand`, 0 readers, 0 contacts, key 0. Also 0 runs, 20 jobs, 107 migrations, `called_last` empty. **Any of the five is different: stop.**

**`untold` is more than 0: stop here.** The first look after step 2 would tell the owner with the new words, which is fine, but Zeeshan should hear it from us first. Tell them what the alarm says, then ask: mark it as read (**recommended**: `live "select jc_private.digest_alarms_read()"`), or let it come.

## 2. `jc-push-send`
With the Supabase connector, `deploy_edge_function`, project `qrpxfssdeeuzmsmlbtbu`, `entrypoint_path: index.ts`, **`verify_jwt: false`**. Note the time.

| Name | Files, from `supabase/commons/functions/<name>/` |
|---|---|
| `jc-push-send` | `index.ts` (unchanged), `push.ts` |

```bash
curl -sS -w ' %{http_code}\n' -X POST $F/jc-push-send      # {"error":"forbidden"} 403
```
A 401 means `verify_jwt` is on. A 500 or 503 means it doesn't start: put the old one back at once ("Going back"), because missing-pet alerts depend on it.

## 3. Migration
`docs/rehearsals.md`, step 3.
```bash
F2=$(mktemp) && tests/sql/build_apply.sh "$M" > "$F2" && (cd /Users/zeegauba/code/commons \
  && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
  && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$F2")
live "select version, name from supabase_migrations.schema_migrations where version = '20261231110000'"
```

## 4. `jc-email-send`
| Name | Files |
|---|---|
| `jc-email-send` | `index.ts`, `codes.ts`, `code-email.ts`, `digest.ts`, **`resend.ts`, `contacts.ts`** (the last two are new) |

```bash
curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-send     # {"error":"forbidden"} 403. 500 or 503: a file is missing
```

## 5. After
```bash
tests/sql/compare_live.sh                  # COMPARISON PASS
counts                                     # as in step 1, but 108 migrations. Read it twice, a few minutes apart
gh workflow run commons-canary.yml && gh run list --workflow commons-canary.yml -L 1     # green
```
Then Supabase's advisors: no new kind of warning.

## 6. Read back, and ten quiet minutes
`list_edge_functions`: both ACTIVE, `verify_jwt` false. `get_edge_function`: each file the same text as on the branch. Ten minutes after step 4:
```bash
live "select (select count(*) from cron.job_run_details d join cron.job j using (jobid) where j.jobname = 'jc-email-send' and d.start_time > now() - interval '10 minutes') runs,
  (select count(*) from cron.job_run_details d join cron.job j using (jobid) where j.jobname = 'jc-email-send' and d.start_time > now() - interval '10 minutes' and d.status <> 'succeeded') failed,
  (select woke_at from jc_digest_watch) called_last, (select lease from jc_digest_watch) lease, (select check_since from jc_digest_watch) check_since,
  (select count(*) from jc_digest_alarms where what in ('check', 'twice', 'strangers')) new_alarms, (select count(*) from jc_push_queue where kind = 'digest_alarm') told"
```
Expected: 9 to 11 runs, 0 failed, `called_last`, `lease` and `check_since` empty, 0 new alarms, 0 told. **`called_last` empty is the proof of 0 web calls:** the only function that calls writes that time first.

## 7. The next ordinary notification
Nothing extra is sent for this, and nobody is asked for anything.
```bash
live "select kind, sent_at, error from jc_push_queue where sent_at > '⟨time of step 2⟩' order by sent_at desc limit 5"     # error is empty = sent
```
**Without such a notification, sent after the deploy and with an empty `error`, row 26 is open.** If none has come by the time everything else is done, Zeeshan decides at the merge: wait for one (**recommended**), or merge with row 26 open. Nothing here decides that for them, and the review says which it was.

## b4b: the morning's run (row 27)
One function, no migration, no key, no email. **The digest stays off and on hold, so this program isn't called.** The coordinator does every step, with nothing else going live at the same time. `live` and `counts` are those above.

1. **Before.** `tests/sql/compare_live.sh` ends in `COMPARISON PASS`; `counts`, keep the line. The five that matter: 0 communities on, held by `by_hand`, 0 readers, 0 contacts, key 0. Any of them different: stop. The number of migrations is whatever `main` has; it must be the same afterwards.
2. **Deploy** `jc-email-send`, version 3, `entrypoint_path: index.ts`, **`verify_jwt: false`**. Seven files: `index.ts`, `codes.ts`, `code-email.ts`, `digest.ts`, `resend.ts`, `contacts.ts` and the new **`run.ts`**. Note the time.
   ```bash
   curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-send     # {"error":"forbidden"} 403. 401: verify_jwt is on. 500 or 503: a file is missing, go back
   ```
3. **Read back.** `list_edge_functions`: ACTIVE, version 3, `verify_jwt` false. `get_edge_function`: seven files, each the same text as on the branch.
4. **Ten quiet minutes** after the deploy: the query of step 6 above. 9 to 11 runs, 0 failed, `called_last`, `lease` and `check_since` empty, 0 new alarms, 0 told.
5. **After.** `COMPARISON PASS` again; `counts` as in 1, read twice.
6. The b4b lines of `DIG-b4-shared-changes.md`, then the merge.

**Going back from b4b:** version 2 again, six files, from `main` as it was before b4b's merge. No migration to undo.
```bash
OLD=$(mktemp -d) && for f in index codes code-email digest resend contacts; do git show ea650859:supabase/commons/functions/jc-email-send/$f.ts > "$OLD/$f.ts"; done; ls -l "$OLD"
```
Has `main` moved? `git diff --stat ea650859 <last commit before the merge> -- supabase/commons/functions/jc-email-send` must be empty. **From b5 on, never go back while a run is open:** version 2 doesn't know runs, so text would stay at Resend. Hold first (`digest_hold`, `DIG-b3-go-live.md`), wait until `select stage from jc_digest_runs order by id desc limit 1` says `done`, then deploy. In a hurry: take the key out of Vault; from the next minute nothing is called. **While a run is open that leaves text at Resend:** see "The key is taken out while a run is open".

## Later, by hand
| When | One line |
|---|---|
| The server key was changed, a backup was restored, or somebody worked at Resend by hand: compare the lists now, not tomorrow | `select jc_private.digest_check_now();` `true` = it runs within a minute, if the key is in Vault; `false` = the daily check is off by design (no community on, no contacts) |
| Did it work? | `select checked_at, check_tried_at, lease_until from jc_digest_watch;` `checked_at` is a moment ago. `check_tried_at` later than it = it broke off, and is tried again after an hour |

| **Resend refused us** (alarm `refused`). As long as the last start was refused and the hold isn't lifted, deletions and the check are tried once an hour, not every minute. The first start that isn't refused brings back the usual pace. "Too many contacts" is the exception: deleting is the cure. The alarm shows the first reason under that hold; the last one is in `select refused_why from jc_digest_watch;` | Once the cause is gone: `select jc_private.digest_resume();`, with Zeeshan's yes, or only `select jc_private.digest_check_now();`, which tries at once and leaves the hold |
| **The alarm `strangers`,** "Resend has many contacts we don't know, none was deleted": more than 20, and more than those Commons knows. **They are still at Resend, with their addresses and any text on them.** The check stays on and says so about once a day until they are gone, also with every community off. `select strangers_left from jc_digest_watch;` says how many | Look at Resend's contact list with Zeeshan. Another account's key, or contacts of something else: take the key out. Really left over from the digest: delete them there by hand, then `select jc_private.digest_check_now();`. Do it before the key goes out for good: without a key nothing looks any more, and after 3 days `check` says so once |

## The alarm `strangers` during a morning's run: digests have stopped
**Its words don't say this.** They say that Resend has many contacts we don't know and that none was deleted. If a run is open at that moment, it means more: a hand-over was never answered, so Resend may hold a contact with text that we can't name, and more than 20 unknown contacts are in the way. The run deletes none of them and stays open. **As long as it is open, no new run starts: nobody gets a digest, today or on the days after.** Codes still go out.

- See it: `live "select id, day, stage, sent, failed from jc_digest_runs where stage <> 'done'"`. A row there together with this alarm = digests have stopped.
- Cure it: look at Resend's contact list with Zeeshan and clear up there what isn't the digest's. Once 20 or fewer unknown ones are left, the run finds its own, deletes it and finishes by itself, within minutes.
- On a morning where every hand-over was answered, unknown contacts don't stop anything; the daily check reports them.

The words of the alarm are in `jc-push-send`. They change when that function changes for another reason, not for this alone (coordinator, 2026-12-31).

## The alarm `count`
**Its words are "some of a morning's emails may not have gone out"** (since DIG-b5, `jc-push-send` version 10; before: "the lists didn't match, nothing was sent"). The run raises it, at most once in 24 hours, when the lists didn't match, and also when:
- the last check said no because it was 12:00, or because nobody was ready although readers had been handed over or were still waiting;
- a language with ready readers ended as "failed", and nothing had been held or switched off. The other language may have gone out;
- a community was switched off while Resend was sending: that language was cancelled for everybody in it, also for the other communities' readers (DIG-b5);
- a run gave up on Resend after five hours: its readers are recorded as "unknown" and may have got their email;
- 11 or more contacts may be at Resend without Commons knowing them, or a start that went on with the run couldn't find out how many, so the rest of that morning's readers weren't handed over. **Those who were ready still get theirs.**

See what happened: `live "select id, day, stage, sent, failed, nothing from jc_digest_runs order by id desc limit 3"`, and Broadcasts in Resend's dashboard. Nothing has to be done for that morning: nobody is written to again. Two mornings in a row: look for the cause.

## The key is taken out while a run is open
`live "select id, day, stage from jc_digest_runs where stage <> 'done'"`. No row: nothing is stranded but the contacts, with their addresses and without text. **A row: this stays at Resend, and nothing of ours clears it or counts the hours any more:**

| Stranded | Where in Resend's dashboard |
|---|---|
| Each reader's address **with that morning's email on it** | Audience, contacts |
| Two lists, `Commons run <id> en` and `ar` | Audience, segments |
| A Broadcast of the same name. **One already "queued" goes on sending without our key** | Broadcasts |
| At Commons: the run stays open, so no new one starts. The database says so by itself, but only the next day (alarm `run`) | |

**Is the key coming back within hours? Do nothing by hand (recommended).** Set the hold first, `live "select jc_private.digest_hold('by_hand')"`, then put the key in: from the next minute the run cancels what is still going out, clears the text and finishes. Check that `stage` says `done`, and only then think about the hold.

**It isn't coming back, or the text must go now.** Hold first, then at Resend, in this order:
1. **Broadcasts:** the ones named `Commons run <id> …`. Queued: cancel. Draft or scheduled: delete. Wait until none reads "queued": a contact deleted earlier could cost its reader the email, or send an empty one.
2. **Audience:** write down who is marked "Unsubscribed", because the mark goes with the contact. Then delete every contact. They are the digest's own and nothing else's (the look before the key went in). Deleting takes address and text together.
3. **Segments:** delete the two lists.
4. **Commons:** turn off those from 2 (`docs/rehearsals.md`, restore, step 4), then close the run with the four lines of step 3 there. That also counts nobody as sent: a Daily reader's next digest covers this morning again, and a Weekly reader may get theirs a second time.
5. With a new key later: `select jc_private.digest_check_now();` before the hold is lifted.

Removing the key at Resend itself does the same as taking it out of Vault, except that the function is still called, is refused, and sets the hold by itself.

## For b5: before the key goes in
**Zeeshan looks at the contact list at Resend** (dashboard, Audience), and Claude waits for their answer. **This account's contacts are the digest's own, and nothing else's:** from then on the daily check deletes every contact Commons doesn't know, 100 a start, and its "unsubscribed" mark with it.
- Empty, or only the test address left over from b2: go on.
- Anything else, a newsletter or another project: **stop, no key.** Those contacts need another Resend account, or the check needs a rule to tell them apart.

The brake (row 28 of the contract) is only a second net: up to 20 unknown contacts are deleted without a question.

## For b5: with K4, before the first real digest
1. **Does the last-name field work as the run needs it?** K4 makes a contact with one run mark, then with another, and reads it back, also in the full list. The run writes its number there (`run 12`) in the same call as the text.
2. **It doesn't** (the field stays empty, keeps the old mark, or is missing from the full list): set **`MARKS` in `run.ts` to `false`** and deploy `jc-email-send` again, **before the first real digest.** Then the mark is neither written nor read back, and no leftover contact is ever passed over: a run in doubt stays open, and its contact has to be cleared up. Left on `true` with a field that isn't kept, nobody would get a digest: every reader fails the read-back.
3. **Resend's own unsubscribe page:** open it from the first real digest, or from K1's test contact if that gets one. Does it show a contact's name? If so, a reader would read "run 12" there. Then `MARKS` goes to `false` as well, or the mark moves to another field; that is Zeeshan's to decide, with a picture. *Recommended if it shows: `false` at once, because a run that stays open is the smaller harm.* Look without pressing the button: pressing it unsubscribes.

## Going back
**The old code** is that of `main` before this slice was merged: commit `e5a1bc34`. Not "main": after the merge that is the new code. If `main` has moved before the merge, check that `git diff --stat e5a1bc34 <last commit before the merge> -- supabase/commons/functions/jc-email-send supabase/commons/functions/jc-push-send` is empty.
```bash
OLD=$(mktemp -d) && for f in jc-push-send/index.ts jc-push-send/push.ts jc-email-send/index.ts jc-email-send/codes.ts jc-email-send/code-email.ts jc-email-send/digest.ts; do
  mkdir -p "$OLD/${f%/*}" && git show e5a1bc34:supabase/commons/functions/$f > "$OLD/$f"; done; ls -l "$OLD"/*
```
**Fastest, from b5 on:** take the key out of Vault. While a run is open, hold first if there are minutes to spare; if not, read "The key is taken out while a run is open" afterwards. From the next minute nothing is called: `live "delete from vault.secrets where name = 'jc_resend_digest_key'"`.

**Only the push sender is at fault:** deploy it from `$OLD`. The old one would say "There's an update on Commons." for `check`, `twice` and `strangers`, and nothing else is lost. None can come up while the digest is off.

**Everything,** in this order:
1. Is a run open (`counts`: `runs`)? Hold first, let it empty. In b4a there can be none.
2. Deploy `jc-email-send` from `$OLD` (four files, `verify_jwt: false`).
3. The undo, in one transaction with its history row:
   ```bash
   U=$(mktemp) && { echo "begin;" && cat tests/sql/rollback/20261231110000_digb4_sender.down.sql \
     && echo "delete from supabase_migrations.schema_migrations where version = '20261231110000';" && echo "commit;"; } > "$U" &&
   (cd /Users/zeegauba/code/commons && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
     && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$U")
   ```
4. Deploy `jc-push-send` from `$OLD` (two files, `verify_jwt: false`).
5. If merged: revert the pull request.
6. **Contacts at Resend stay there.** The undo doesn't touch them, and the old code deletes none. Commons keeps its own list of them. Before b5 there are none; from b5 on delete them at Resend by hand if the digest isn't coming back.

## For b4b, found while building b4a
**All of these are now rows or lines of the contract,** see "For b4b: what b4a taught us" there. The contract counts; this list stays as the record.

- `jc_digest_run_open` gives `why` = `late` after 12:00. **During sending that isn't a reason to stop:** only `held` and `off` are.
- `to_delete` counts what turned up since the run began. A stranger only turns up when the full list is read (`jc_digest_contacts_seen`), so the run reads that list itself before it asks. The daily check never runs while a run is open.
- A contact's deletion must be reported (`jc_digest_contacts_done`) before a new contact for the same person is saved: Resend may give it the old id again.
- **K6 begins in b5, before the first real digest:** its first reading (Resend's daily count) is taken just before that email, the second just after. Without the first there is nothing to compare.
- **The order "deleted, then made"** (row 6) is shown there, in rows 16 and 23: nothing is made at Resend in b4a.
- **The brake isn't in `jc_digest_contacts_seen`,** but in the daily check, which asks `jc_digest_strangers` first. The run has to decide for itself: it must find its own lost contacts (a few at most), so more than 20 strangers there mean stop and tell, not delete. **They then aren't in `to_delete`, which reads 0: the run must not finish on that** (row 21).
- **`to_delete` counts every unwanted contact the full list shows,** also one that has nothing to do with this run. If such a one can never be deleted, no run would ever finish. **So a leftover contact is passed over only when it is shown not to be the run's own; any doubt keeps the run open and the owner is told** (row 21, step 9 rule 5, with a named test for both). Having been on the list before the run began isn't enough: Resend may have given that id again.
- **Idle cost:** with a key, `digest_work()` looks at every contact each minute, up to 1,000. Measured with row 22.
- **Each contact is looked at just before it is deleted,** so a deletion is two calls. 100 take at least 25 seconds.
- **One contact must not block the others** (code review, Low): if `jc_digest_unsubscribed` fails for one contact, `deletions()` in `contacts.ts` stops, and that contact stays first in the queue. When only that call fails: report it as `failed`, don't delete it, and go on with the next. With a test.
