# BKP-b — contract (nightly backup job on the Mac mini)
Status: agreed 2026-12-18 (Claude; intent check PASS 0e826dd4)
Plan: /plan-change in session, 2026-12-18. Needs BKP-a (docs/plans/BKP-contract.md) live and the role's password set.

Zeeshan's asks (2026-12-18): back up the database to his Mac; on the Mac mini; nightly; the same job makes one
ordinary app request through the public API (keep-alive against Supabase Free's 7-day inactivity pause); photos
skipped; email on failure; the job runs in its own account, separate from the planned CI runner's.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The Mac mini has a standard (not admin) account `commonsbackup`, separate from Zeeshan's account and from any CI runner account; the backup folder, the database password file and the Resend key file belong to it and nobody else can read them (folder mode 700, files 600). | Over SSH and test-mini.sh §2 (Zeeshan's paste, 2026-12-18): `commonsbackup is not an admin`; `drwx------` home and backups, `-rw-------` .pgpass and .commons-backup.env, all owned by commonsbackup. | PASS |
| 2 | A system job (LaunchDaemon) runs the backup as `commonsbackup` every night at 04:00 UTC (08:00 Dubai, after every Supabase nightly job), with nobody logged into that account, and is still loaded after the mini restarts. | `launchctl print system/ae.commons.backup`: username commonsbackup, Hour 8 Minute 0, before (runs 1, exit 0) and after a restart (uptime 3 min, loaded, runs 0). | PASS |
| 3 | Each run writes one dated dump file holding the schema and data of every table in `public`, `storage.objects` and the migration history, plus the sign-in accounts (`auth.users`, `auth.identities`) from `jc_private.backup_auth_export()`, signed in as `jc_backup_reader` (never `postgres`); the 14 newest are kept and older ones deleted. | Real night `20261218T105044Z` (test-mini.sh §5): 62 `TABLE DATA public`; extra.dump TABLE DATA storage buckets, storage objects, supabase_migrations schema_migrations; accounts.csv users=11 identities=10 (live 11/10); signed in as jc_backup_reader. Rotation: 16 dummies + 2 real → `kept=14`, both real kept. | PASS |
| 4 | A backup can be restored: the newest dump restored into an empty local Postgres 17 on the mini gives the same row count, table by table, as live for every table in `public` plus `auth.users`, read at the time of the dump. | docs/qa/bkp-b-restore-rehearsal-2026-12-18.md: 67 tables (62 public + auth.users, auth.identities, storage.buckets, storage.objects, migration history), live = restored for every one, checked mechanically; 9 restore errors, each explained, none loses data. | PASS |
| 5 | Each run makes one ordinary request to the public API (`jc_health` with the anon key, the same call commons.ae makes) and logs the HTTP status. | status.log: `keepalive 200` on runs 20261218T103715Z and 20261218T105044Z. | PASS |
| 6 | When a run fails (dump, rotation or keep-alive), an email reaches Zeeshan through hello@commons.ae within minutes, sent with a Resend key that can only send (no read or delete), naming what failed and never containing data or a password. | Forced failure (empty password file, test-mini.sh §3): status.log `FAIL accounts export`, `alert sent: {"id":"01a288c6-8e44-7135-aa40-892b3ad731c8"}`; Zeeshan confirmed the Resend email and both healthchecks.io emails (down, then up) arrived. Key permission: "Sending access" (Zeeshan confirmed, 2026-12-18). After the review fixes, a second forced failure: `alert sent: {"id":"01a288dc-4fb1-736d-9868-dd8341c4b917"}` (now logged as sent only when Resend returns an id). | PASS |
| 7 | A run that succeeds sends no email, and two runs can't overlap (a second one waits or skips). | status.log of both successful runs has no `alert sent` line; two runs started at once (test-mini.sh §4): one ran, the other logged `SKIP another run holds /Users/commonsbackup/.backup.lock`; after the review fixes again `SKIP another run (pid 2170) holds …`, and a planted lock of a dead run (pid 99999) was taken over (`STALE lock taken over`, then a full `OK` run, 0 leftover temp folders). | PASS |
| 8 | What the backup leaves out can still be recovered: each of the four vault secrets (`jc_feedback_to`, `jc_resend_api_key`, `jc_push_vapid_public`, `jc_push_vapid_private`) is either regenerable without loss or stored in Zeeshan's password manager; the push key pair must be stored, since new keys break every phone's notifications. | Zeeshan, 2026-12-18: the push key pair (`jc_push_vapid_private`, `jc_push_vapid_public`) is saved in his 1Password; `jc_resend_api_key` (regenerable in Resend) and `jc_feedback_to` (his email address) are regenerable without loss. Claude never saw the values. | PASS |
| 9 | Photos are not backed up in this phase, and the Privacy Policy draft says so accurately in BKP-c. | test-mini.sh §5: 0 BLOB / LARGE OBJECT entries in either dump; storage holds only the `storage.objects` index (58 rows, no file contents). Privacy Policy wording is BKP-c. | PASS |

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

Re-agreed 2026-12-18: #3 — the sign-in accounts are not inside the dump file: they come from
`jc_private.backup_auth_export()` into `accounts.csv`, kept with `public.dump` and `extra.dump` in one dated folder per
night (Zeeshan picked "Export function" on 2026-12-18 when the backup login could not be given the auth tables).
Re-agreed 2026-12-18: #6 — the alert goes to the address of Zeeshan's Resend account, not hello@commons.ae: the
sender `onboarding@resend.dev` only delivers to the account owner (agreed by Zeeshan: he entered his Resend address at
the setup prompt, 2026-12-18). Also,
Zeeshan picked healthchecks.io (2026-12-18) for the promised "no backup in 2 days" warning: each success pings it,
each failure pings /fail, and it emails him when a day passes with no ping (period 1 day, grace 1 day); proved by
the forced failure (down email) and the next run (up email).
Re-agreed 2026-12-18 (self): #5 — `jc_health` is the call the canary makes (commons.ae's own pages call other RPCs);
same anon key, same public API, so Supabase sees the same kind of activity.
Re-agreed 2026-12-18 (self): #4 — the restore rehearsal also counts auth.identities, storage.buckets,
storage.objects and the migration history, and compares function and policy counts.
Re-agreed 2026-12-18 (self): #9 — this PR proves the first half only (no photo files in either dump); the Privacy
Policy wording that says so moves to BKP-c, whose contract is not written yet, so it is open, not proved here.
