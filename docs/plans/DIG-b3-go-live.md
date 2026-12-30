# DIG-b3: going live, in this order

Contract: `docs/plans/DIG-b3-contract.md`, rows 19 and 20.
**Nothing here sends an email, or a notification to anyone. The digest stays off in every community and on hold for everyone.** No key goes into Vault in this slice. Zeeshan has nothing to do, except in one case in step 1.

| # | Step | Closes |
|---|---|---|
| 1 | Check that live is as expected; stop if an untold alarm is waiting | rows 19, 20, before |
| 2 | `jc-push-send`, then `jc-email-send`, both `verify_jwt` off | |
| 3 | Migration | |
| 4 | `jc-email-hook`, `verify_jwt` off | |
| 5 | Refusals, live compared again, one canary run | row 19 |
| 6 | The three functions read back; no notification of the new kind | row 20 |
| 7 | The next ordinary notification reads "sent" | the push sender itself changed |
| 8 | Pictures of the code email sent to Zeeshan, then the merge | row 11 |

All commands run from the checkout of this branch, rebased on `main`. No other live apply at the same time. The coordinator does every step.

```bash
M=$PWD/supabase/commons/migrations/20261231100000_digb3_codes_alarms.sql
F=https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1
live() { (cd /Users/zeegauba/code/commons && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
  && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked "$1"); }
counts() { live "select jc_private.digest_held() held, (select count(*) from jc_communities where digest_on) communities_on,
  (select count(*) from jc_digest_prefs) readers, (select count(*) from jc_digest_contacts) contacts, (select count(*) from jc_digest_mail_events) events,
  (select count(*) from jc_digest_runs) runs, (select count(*) from jc_digest_alarms) alarms, (select count(*) from jc_digest_alarms where told_at is null) untold,
  (select count(*) from cron.job where active) jobs, (select count(*) from vault.secrets where name = 'jc_resend_digest_key') b4_key"; }
```

## 1. Before
```bash
tests/sql/compare_live.sh --without $M     # must end in COMPARISON PASS
counts                                     # held true, 0 communities on, 0 readers, 18 jobs, b4_key 0; keep the line
live "select what, at, holds from jc_digest_alarms where told_at is null order by id"
# does an owner have a phone? Counts only
live "select count(*) owners, count(*) filter (where exists (select 1 from jc_push_subs s where s.user_id = o.user_id)) with_a_phone,
  count(*) filter (where exists (select 1 from jc_accounts a where a.user_id = o.user_id)) members from jc_platform_owners o"
```

**`untold` is 0:** go on.

**`untold` is more than 0: stop here, before anything is deployed.** Once the migration is in, the watch tells the owner within 10 minutes (at night: at 07:00). First tell Zeeshan what the alarm says, then ask which he wants:
- **Marked as read (recommended,** he has just been told): `live "update jc_digest_alarms set told_at = now() where told_at is null"`, then `counts` again: `untold` 0.
- Let it come, as the first real one. Then step 6 expects that one notification.

**`with_a_phone` is 0:** go on, but tell Zeeshan. Until he turns notifications on, an alarm reaches him only through the canary's email after 24 hours.

## 2. The two functions that come first
With the Supabase connector, `deploy_edge_function`, project `qrpxfssdeeuzmsmlbtbu`, `entrypoint_path: index.ts`, **`verify_jwt: false`**. Note the time and the old version number of `jc-push-send`.

| Name | Files, from `supabase/commons/functions/<name>/` |
|---|---|
| `jc-push-send` | `index.ts`, `push.ts` |
| `jc-email-send` | `index.ts`, `codes.ts`, `code-email.ts`, `digest.ts` |

```bash
# both start, and refuse a call without the single-use number. Expected twice: {"error":"forbidden"} 403
curl -sS -w ' %{http_code}\n' -X POST $F/jc-push-send
curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-send
```
A 401 means `verify_jwt` is on. A 500 or 503 from `jc-push-send` means it doesn't start: put the old one back at once (see "Going back"), because missing-pet alerts depend on it.

## 3. Migration
`docs/rehearsals.md`, step 3.
```bash
F2=$(mktemp) && tests/sql/build_apply.sh "$M" > "$F2" && (cd /Users/zeegauba/code/commons \
  && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
  && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$F2")
live "select version, name from supabase_migrations.schema_migrations where version = '20261231100000'"
```

## 4. The webhook's function, straight after
Only now: the old database doesn't know a code email that came back. The old function works with the new database, so nothing is lost in between.

| Name | Files |
|---|---|
| `jc-email-hook` | `index.ts`, `hook.ts` |

## 5. After
```bash
tests/sql/compare_live.sh                  # COMPARISON PASS
counts                                     # as in step 1, but 20 jobs
# a made-up message, a good shape with a wrong signature. Expected: refused 401
curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-hook -H 'svix-id: msg_made_up' -H "svix-timestamp: $(date +%s)" \
  -H 'svix-signature: v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' -d '{"type":"contact.updated"}'
# after the next full 10 minutes: the watch has run by itself, the minute job too, nothing asked for or sent
live "select (select ran_at from jc_digest_watch) watch_ran, (select ours from jc_digest_watch) codes_today,
  (select count(*) from jc_digest_prefs where code_ask_id is not null) wishes, jc_health('jubail') health,
  (select count(*) from cron.job_run_details d join cron.job j using (jobid) where j.jobname in ('jc-email-send', 'jc-digest-watch') and d.status = 'failed') failed_runs"
gh workflow run commons-canary.yml && gh run list --workflow commons-canary.yml -L 1     # green
```
Expected: `watch_ran` later than the migration, 0 codes, 0 wishes, `ok` and `digest_ok` true, 0 failed runs. Then Supabase's advisors: no new kind of warning; two more tables with "RLS on, no policy", which is meant.

## 6. Read back
`list_edge_functions`: all three ACTIVE, `verify_jwt` false. `get_edge_function`: each file the same text as on the branch.
```bash
live "select count(*) from jc_push_queue where kind = 'digest_alarm'"                    # 0
```

## 7. The next ordinary notification
Nothing extra is sent for this, and nobody is asked for anything. It only reads what the queue says after the new sender's first real work.
```bash
live "select kind, sent_at, error from jc_push_queue where sent_at > '⟨time of step 2⟩' order by sent_at desc limit 5"     # error is empty = sent
live "select at, job, error from jc_maintenance_log where job = 'push_send' and at > '⟨time of step 2⟩' order by at desc limit 5"
```
If none has come by the time everything else is done, the merge doesn't wait: step 2 has shown that the function starts, and `tests/push/` runs the same file. The check then stays open in the review until the first one is seen. An error there that wasn't there before: put the old sender back.

## 8. Pictures and merge
Zeeshan was sent `docs/qa/dig-b3/1-english.jpg` and `2-arabic.jpg` on 2026-12-30. The merge doesn't wait for their answer; if one has come, it is dealt with first. Then the lines of `DIG-b3-shared-changes.md`, and the merge.

## Later, by hand
| When | One line |
|---|---|
| The alarms have been read, the canary should be green again | `select jc_private.digest_alarms_read();` |
| Lift a hold after spam reports, bounces or a refusal, once the cause is gone | `select jc_private.digest_resume();` |
| The same, but the hold set by hand must stay, as it does until b5 and DIG-d | `begin; select jc_private.digest_resume(); select jc_private.digest_hold('by_hand'); commit;` |
| Codes are stopped because too many came back or were reported as spam, and the cause has been looked at | `select jc_private.digest_codes_resume();` `true` = they were stopped and go again; `false` = this wasn't what stopped them (then it is a hold, the lines above). It lifts no hold. What comes back or is reported after it counts again, also from the same account. Without it, codes start again by themselves: 3 accounts in 24 hours and one report after a day, 6 accounts or two accounts' reports after 30 days. Resend goes on counting reports for the whole account, so look at its own number first |
| One person gets no more codes (two came back, or they reported one) and should | The same command. There is none for one person: it lets everyone through who was refused for that reason, and all counts start again. It answers `false` if codes weren't stopped for everyone, which is fine here. First make sure the address is right. If Resend blocks it, unblock it there by hand, or the answer stays `blocked` |

## Going back
**The old code** is that of `main` before this slice was merged: commit `2ac8f902`. Not "main": after the merge that is the new code. If `main` has moved before the merge, check that `git diff --stat 2ac8f902 <last commit before the merge> -- supabase/commons/functions` is empty.
```bash
OLD=$(mktemp -d) && for f in jc-email-hook/index.ts jc-email-hook/hook.ts jc-push-send/index.ts jc-push-send/push.ts; do
  mkdir -p "$OLD/${f%/*}" && git show 2ac8f902:supabase/commons/functions/$f > "$OLD/$f"; done; ls -l "$OLD"/*
```

### Only the push sender is at fault
Nothing else goes back. The old sender knows no alarm: the phone would only say "There's an update on Commons.", and the watch would then mark the alarm as told. So the watch stops first.
```bash
live "select cron.unschedule('jc-digest-watch')"
live "update jc_push_queue set sent_at = now(), error = 'expired' where kind = 'digest_alarm' and sent_at is null"     # what is waiting isn't sent
```
Then deploy `jc-push-send` from `$OLD` (two files, `verify_jwt: false`). While the watch is off:
- **Read the alarms by hand,** once a day: `live "select what, why, holds, at from jc_digest_alarms where told_at is null order by id"`. When read: `live "select jc_private.digest_alarms_read()"`.
- `digest_ok` and the canary are red after an hour, and GitHub emails Zeeshan. That is meant: tell him first.
- Not noticed by anything: a morning with readers due and no run. Not done: finished wishes (sent, blocked or failed) aren't cleared after 24 hours, and the counted requests go only at the nightly clean-up. Both are caught up when the watch is on again.

On again, once the new sender is back: `live "select cron.schedule('jc-digest-watch', '*/10 * * * *', 'select jc_private.digest_watch()')"`. Alarms not marked as read are then sent.

### Everything
1. Deploy `jc-email-hook` from `$OLD` (two files, `verify_jwt: false`).
2. Run the undo, in one transaction with its history row:
   ```bash
   U=$(mktemp) && { echo "begin;" && cat tests/sql/rollback/20261231100000_digb3_codes_alarms.down.sql \
     && echo "delete from supabase_migrations.schema_migrations where version = '20261231100000';" && echo "commit;"; } > "$U" &&
   (cd /Users/zeegauba/code/commons && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
     && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$U")
   ```
3. Deploy `jc-push-send` from `$OLD` (two files, `verify_jwt: false`). The undo has already removed the watch and its queued notifications.
4. `supabase functions delete jc-email-send --project-ref qrpxfssdeeuzmsmlbtbu`
5. If merged: revert the pull request.
