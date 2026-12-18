# BKP-a — contract (read-only backup login)
Status: agreed 2026-12-18 (Claude; intent check)
Plan: /plan-change in session, 2026-12-18. BKP = nightly database backup to the operator's own Mac, because Supabase
Free keeps no backups. BKP-a (this contract) = the database login the backup uses. BKP-b = the nightly job on the Mac
mini, its failure email, keep-alive request, account, restore rehearsal and the vault-secrets check:
`docs/plans/BKP-b-contract.md`, committed with this file. BKP-c = Privacy Policy draft, ROADMAP and manifest wording
(contract written when BKP-b is live). BKP is done only when a, b and c are all done.

## What BKP-a changes

One migration adds a database role `jc_backup_reader` that can read every table holding Commons data and can change
nothing. It is created without the right to sign in; the operator turns sign-in on and sets its password by hand in
the Supabase SQL editor, so the password is never in this repo.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Live, after apply: role `jc_backup_reader` exists, cannot sign in (until the operator sets a password), bypasses row security, and is not a superuser, cannot create roles or databases, and is not a member of any other role. | Live query on `pg_roles` + `pg_auth_members` after apply, output pasted in the PR. || PASS — live 2026-12-18 09:52 UTC: rolcanlogin f, rolbypassrls t, super/createrole/createdb/replication f, connlimit 2, settings default_transaction_read_only=on + statement_timeout=15min, member of 0 roles, held by {postgres} only |
| 2 | The role can SELECT every table in schema `public` (62 tables live on 2026-12-18), `storage.buckets`, `storage.objects`, `supabase_migrations.schema_migrations`, and every table in schema `auth` except these 11, which Commons does not use and `postgres` cannot share: custom_oauth_providers, mfa_recovery_code_sets, mfa_recovery_codes, oauth_authorizations, oauth_client_states, oauth_clients, oauth_consents, scim_tokens, scim_users, webauthn_challenges, webauthn_credentials. Includes `auth.users` and `auth.identities`. | SQL slice `s66_backup_reader`: a count of tables in those schemas without SELECT for the role, which must be 0 apart from the 11 named; run in the dry run and again on live after apply. || PASS — s66 B03–B07, B15–B20, B27a on live run (part 2 ALL_TESTS_PASSED 1996); accounts via export (Re-agreed) |
| 3 | A table created later in `public` by `postgres` (the migrations' owner) is readable by the role without a further grant. | Slice `s66`: creates a probe table inside the rolled-back run and checks the role can SELECT it. || PASS — s66 B08–B09 on live run |
| 4 | The role can change nothing: no INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES or TRIGGER on any table in public, auth, storage, supabase_migrations, cron or vault; no UPDATE or USAGE on any sequence (it may only SELECT a sequence's current value, which the dump needs); no EXECUTE on any `jc_` function in `public` or any function in `jc_private`; cannot read `vault.secrets` or `vault.decrypted_secrets`. | Slice `s66`: each a count that must be 0; dry run and live. || PASS — s66 B10–B14, B21–B27 on live run; net/pg_settings exception re-agreed (Zeeshan) |
| 5 | Nothing else changes: anon and authenticated keep exactly the functions and table rights they had (00_grants allowlists unchanged and green), the whole SQL suite passes, and the security advisors show the same 5 categories as before. | `build_dryrun.sh --part 1` and `--part 2` with the migration, both ending `ALL_TESTS_PASSED (n checks)`; the same two parts on live after apply; advisors re-run after apply. || PASS — dry run 1520 + 1996; live run 1520 + 1996 (was 1520 + 1965); advisors same 5 categories (anon 5, authenticated 180) |
| 6 | The migration is in the history with its row, and the repo and live counts match (77 migrations = 77 files, or 78 = 78 if INB-a applied first). | Live query on `supabase_migrations.schema_migrations` vs `ls supabase/commons/migrations \| wc -l`. || PASS — live: 77 migrations, history row bkp_a_backup_reader; repo 77 files |
| 7 | It can be undone: a rollback file removes the role and every right it was given, and leaves nothing behind. | `tests/sql/rollback/<version>_bkp_a_backup_reader.down.sql`, rehearsed inside a rolled-back transaction after the migration: afterwards `pg_roles` has no `jc_backup_reader` and `pg_default_acl` has no entry naming it. || PASS — rehearsal after migration: role=0 default_acl=0 export_fn=0 orphan_settings=0 |

Decided (Claude): split BKP into a (database login), b (the job on the Mac) and c (policy and docs wording): BKP needs
a migration plus a new machine plus legal wording, and the protocol splits any change with a migration that also
touches other layers. a ships first because b cannot be tested without it.

Decided (Claude): a read-only role instead of the `postgres` password on the Mac: a stolen backup password then reads
data that the backup file itself already holds, and can never change or delete anything. Claude proposed it on 2026-12-18; Zeeshan's
recorded words say nothing about it either way.

Decided (Claude): vault is not readable by the role, so a backup file never holds a live key. A dump of vault would
be ciphertext that only this Supabase project can decrypt, so it would not help if the project were lost anyway. The
four secrets (`jc_feedback_to`, `jc_resend_api_key`, `jc_push_vapid_public`, `jc_push_vapid_private`) are made
recoverable outside the backup by BKP-b row 8, which needs Zeeshan's per-name confirmation.

Decided (Claude): default privileges grant SELECT to the role on future `public` tables created by `postgres`. Without
it, the first migration that adds a table would make the nightly dump fail until someone adds a grant. Supabase-owned
schemas (auth, storage) can gain tables in a platform upgrade that this does not cover; BKP-b's failure email reports
that ("permission denied"), and a follow-up migration grants the new table.

Decided (Claude): photos are not in BKP (Zeeshan 2026-12-18: "Agree with skipping photos"); the role reads the photo
index (`storage.objects`) only, not the files.

Decided (Claude): this migration applies before INB-a, which is waiting on Zeeshan's shared-changes review; the two
touch no common object. The version is timestamped before INB-a's so the history stays in order.

Re-agreed 2026-12-18: #2 — sign-in accounts come through an export function, not table rights. The dry run found that
Supabase lets `postgres` use schema `auth` but not share it (USAGE without grant option), so SELECT on auth tables
gives the role nothing. Now: `jc_private.backup_auth_export()` (SECURITY DEFINER, STABLE) returns every row of
`auth.users` (password hashes included, so accounts restore with their passwords) and `auth.identities`; the role has
no direct access to schema `auth`. Live session and refresh tokens are no longer in scope (after a restore everyone
signs in again). Zeeshan picked "Export function" ("hands over a copy of the sign-in accounts and can change
nothing") in the question tool, 2026-12-18. Proof: slice `s66` B06 and B15–B20.
Re-agreed 2026-12-18: #4 — "no EXECUTE on any function in `jc_private`" now excepts exactly that one export function,
which reads and returns only; no other `jc_` or `jc_private` function is callable by the role, and anon,
authenticated and service_role cannot call the export. Same pick by Zeeshan. Proof: slice `s66` B12, B19, B20.
Re-agreed 2026-12-18 (self): #4 — "no write right" is judged on what the role can reach: a table or sequence right
counts only together with USAGE on its schema, and the role must have no USAGE on cron, vault or auth (slice B10a).
Why: Supabase grants PUBLIC (every role, anon included) DELETE on `cron.job_run_details`; no role without USAGE on
`cron` can use it, and this role has none. The bar on anything the role can actually touch is unchanged, and B10a
adds a check the first version did not have.
Re-agreed 2026-12-18 (self): #1 — the role also carries `connection limit 2`, `default_transaction_read_only = on`
and `statement_timeout = 15min` (db review L1, security M3). Tighter. Proof: slice B25.
Re-agreed 2026-12-18 (self): #2 — the accounts export also leaves out the six one-time token columns of auth.users
(recovery, confirmation, email change ×2, phone change, reauthentication): a pending reset link must never sit in a
backup (security M2). Tighter on exposure; the accounts still restore (the columns take their defaults). Proof: B24.
Re-agreed 2026-12-18: #4 — "changes nothing" excepts what Supabase grants every role (PUBLIC) and `postgres` cannot
revoke: USAGE on schema `net` with all rights on `net.http_request_queue` / `net._http_response` and their sequence
(a leaked backup password could also queue outbound HTTP requests and briefly read a queued Authorization header);
plus Postgres's standard UPDATE on `pg_settings` (own session only). B10 / B11 pin exactly these and fail on anything
new. Zeeshan picked "Accept and apply" in the question tool, 2026-12-18, after being told the risk.
