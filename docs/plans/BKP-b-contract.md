# BKP-b — contract (nightly backup job on the Mac mini)
Status: proposed 2026-12-18 (committed with BKP-a; its own intent check runs before BKP-b is built)
Plan: /plan-change in session, 2026-12-18. Needs BKP-a (docs/plans/BKP-contract.md) live and the role's password set.

Zeeshan's asks (2026-12-18): back up the database to his Mac; on the Mac mini; nightly; the same job makes one
ordinary app request through the public API (keep-alive against Supabase Free's 7-day inactivity pause); photos
skipped; email on failure; the job runs in its own account, separate from the planned CI runner's.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The Mac mini has a standard (not admin) account `commonsbackup`, separate from Zeeshan's account and from any CI runner account; the backup folder, the database password file and the Resend key file belong to it and nobody else can read them (folder mode 700, files 600). | Over SSH: `dscl . -read /Groups/admin GroupMembership` without `commonsbackup`; `ls -ld` / `ls -l` on the folder and both files. | |
| 2 | A system job (LaunchDaemon) runs the backup as `commonsbackup` every night at 04:00 UTC (08:00 Dubai, after every Supabase nightly job), with nobody logged into that account, and is still loaded after the mini restarts. | `launchctl print system/<label>` showing user `commonsbackup` and the schedule, before and after a restart of the mini (Zeeshan unlocks FileVault after the restart). | |
| 3 | Each run writes one dated dump file holding the schema and data of every table in `public`, `storage.objects` and the migration history, plus the sign-in accounts (`auth.users`, `auth.identities`) from `jc_private.backup_auth_export()`, signed in as `jc_backup_reader` (never `postgres`); the 14 newest are kept and older ones deleted. | `pg_restore --list` on a real night's dump shows TABLE DATA for each of those tables, and the night's accounts file has one row per live account; a rotation test with 16 dated dummy files leaves the 14 newest. | |
| 4 | A backup can be restored: the newest dump restored into an empty local Postgres 17 on the mini gives the same row count, table by table, as live for every table in `public` plus `auth.users`, read at the time of the dump. | Restore rehearsal output: a table of name, live count and restored count, every row equal; restore errors listed and each explained (none may lose data). | |
| 5 | Each run makes one ordinary request to the public API (`jc_health` with the anon key, the same call commons.ae makes) and logs the HTTP status. | The run log shows `keepalive 200` on a real night. | |
| 6 | When a run fails (dump, rotation or keep-alive), an email reaches Zeeshan through hello@commons.ae within minutes, sent with a Resend key that can only send (no read or delete), naming what failed and never containing data or a password. | A forced failure (wrong password on a test run) → the Resend API's message id in the log, and Zeeshan confirms the email arrived. | |
| 7 | A run that succeeds sends no email, and two runs can't overlap (a second one waits or skips). | Log of a successful real night with no email sent; a test starting two runs at once. | |
| 8 | What the backup leaves out can still be recovered: each of the four vault secrets (`jc_feedback_to`, `jc_resend_api_key`, `jc_push_vapid_public`, `jc_push_vapid_private`) is either regenerable without loss or stored in Zeeshan's password manager; the push key pair must be stored, since new keys break every phone's notifications. | A checklist of the four names with Zeeshan's confirmation per name (he looks; Claude never sees the values). | |
| 9 | Photos are not backed up in this phase, and the Privacy Policy draft says so accurately in BKP-c. | `pg_restore --list` shows no storage file contents (only the `storage.objects` index); BKP-c contract row. | |

Decided (Claude): 04:00 UTC so the copy is taken after the nightly purges (the last one, `jc-feedback-purge`, runs
03:55 UTC): a backup then never holds data the purges just removed.
Decided (Claude): plain `pg_dump` (Homebrew libpq, version 19) instead of `supabase db dump`, which needs Docker; the
restore rehearsal (row 4) is what proves the output is usable with Postgres 17.

From the BKP-a reviews (docs/qa/bkp-a-db-security-review-2026-12-18.md), binding on how BKP-b is built:
- Dump `--schema=public` plus `-t storage.buckets -t storage.objects -t supabase_migrations.schema_migrations` by name;
  never `--schema=storage` (8 Supabase-internal storage tables are unreadable to the role; DB H1).
- Accounts: `\copy (select * from jc_private.backup_auth_export()) to … with (format csv)`, taken BEFORE the dump;
  restore auth first, dropping generated columns (`confirmed_at`) before insert (DB M3, M4).
- Restore runbook (row 4): create role `jc_backup_reader` first, or list and explain the "role does not exist"
  errors (DB M2).
- Password: generated on the mini straight into the 600 password file; only a SCRAM-SHA-256 verifier is shown, for
  Zeeshan to paste as `alter role jc_backup_reader with login password 'SCRAM-SHA-256$…'`; never on a command line,
  in a URL, in this chat or in the repo (security M3).
