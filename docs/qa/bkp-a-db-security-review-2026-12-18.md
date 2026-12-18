# BKP-a — database + security review (2026-12-18)

Change: migration `20261218100000_bkp_a_backup_reader` (role `jc_backup_reader`, export function
`jc_private.backup_auth_export()`), slice `s66_backup_reader` (31 checks), rollback file. Contract
`docs/plans/BKP-contract.md`. Reviewers: `database-reviewer` and `security-reviewer` (read-only, 2026-12-18), on
the version before the fixes below; findings found by the widened tests are listed after theirs.

Result: **0 Critical, 1 High (fixed by design), all Mediums fixed or carried into BKP-b**, one residual risk
accepted by Zeeshan (R1).

## Database review

| # | Sev | Finding | Disposition |
|---|---|---|---|
| H1 | High | `pg_dump --schema=storage` aborts: the role can read only `storage.buckets` / `storage.objects`; the schema has 8 more tables `postgres` cannot share. | **Fixed by design**: BKP-b dumps `--schema=public` plus `-t storage.buckets -t storage.objects -t supabase_migrations.schema_migrations` by name, never `--schema=storage`. Recorded in BKP-b. The 8 tables are Supabase internals (upload staging, vectors, analytics, storage migrations). |
| M1 | Medium | `jc_private` might hold tables the dump misses. | **Checked live**: `jc_private` holds no tables, views or sequences (functions only); every `public` table is owned by `postgres`. |
| M2 | Medium | The dump carries `GRANT … TO jc_backup_reader`; a restore into a fresh project errors on the missing role. | **Carried into BKP-b** row 4 runbook: create the role first (or restore with the errors listed and explained). |
| M3 | Medium | `\copy` text format doubles backslashes in jsonb; `to_jsonb(auth.users)` includes generated columns (`confirmed_at`). | **Carried into BKP-b**: export with `format csv`; the restore script drops generated columns before insert. |
| M4 | Medium | Accounts export and `pg_dump` are separate snapshots. | **Carried into BKP-b**: export accounts first, restore auth before `public`; a sign-up in between appears in the export only. |
| M5 | Medium | Tests read the catalog only; B10–B12 use a named schema list; B12 skips non-`jc_` functions. | **Fixed**: B27 runs as the role (reads public, storage, migrations, the export; a delete, `auth.users` and `vault.secrets` all refused); B10–B12 now cover every schema the role can enter and every function in `public` / `jc_private` plus any SECURITY DEFINER function it can reach. |
| L1 | Low | No role-level limits. | **Fixed**: `connection limit 2`, `default_transaction_read_only = on`, `statement_timeout = 15min` (B25). |
| L2 | Low | Default privileges cover `postgres` only. | **Accepted**: every `public` table is owned by `postgres` (checked live); BKP-b's failure email reports a "permission denied" from any other owner. |
| L3 | Low | Catalog updates can collide with concurrent DDL. | **Accepted**: apply is one short transaction in a quiet window. See also D1. |
| L4 | Low | Rollback should `drop owned`. | **Fixed**: `grant jc_backup_reader to postgres` (needed on PG16+) then `drop owned by`, then `drop role`; rehearsed. |
| L5 | Low | Function design sound. | No action. |

## Security review

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | A JWT secret in database settings would turn a leaked read-only password into a forged service_role token. | **Checked live**: no `jwt_secret` setting (only `app.settings.jwt_exp`), no foreign servers. Pinned by B26. |
| M2 | Medium | `to_jsonb(auth.users)` includes six one-time token columns (recovery, confirmation, email / phone change, reauthentication). | **Fixed**: the export removes all six (B24, probe user with a recovery token). Live: all six empty today. |
| M3 | Medium | A plaintext `alter role … password` can land in editor history or logs; no limits on the role. | **Fixed (limits)** in this migration; **carried into BKP-b** (password): the Mac generates the password into its 600 file and prints only a SCRAM-SHA-256 verifier for Zeeshan to paste, so the password never appears in the SQL editor, this chat or the repo. |
| M4 | Medium | Password hashes in the backup are crackable offline for reused passwords (no leaked-password protection on Free). | **Accepted** (Zeeshan accepted the leaked-password risk 2026-12-18); BKP-c states it in the Privacy Policy draft's backup paragraph. |
| L1 | Low | A later `grant jc_backup_reader to authenticator` would put the role on the API path unnoticed. | **Fixed**: B22 (no role but `postgres` holds it). |
| L2 | Low | Gaps: export `search_path`, CREATE rights, `jc_private` tables, role settings. | **Fixed**: B21, B23, B25; `jc_private` has no tables (see DB M1). |
| L3–L5 | Low | B04 minimum only; fixtures rely on rollback; `jc_private` USAGE is the widest grant; rollback order. | No action (B12 / B21 pin the `jc_private` reach). |

## Found by the widened tests

| # | Finding | Disposition |
|---|---|---|
| T1 | `has_sequence_privilege` was evaluated on non-sequences (planner order). | Fixed (CASE guard). |
| T2 | Supabase grants PUBLIC CREATE on session temp schemas (TEMP tables, gone at session end). | Excluded from B21 by name pattern; harmless. |
| **R1** | **Supabase grants PUBLIC (every role) USAGE on schema `net` and all rights on `net.http_request_queue` / `net._http_response`; `postgres` has no grant option, so it cannot be revoked for this role.** With a leaked backup password an attacker could also queue outbound HTTP requests from the database and, for the seconds a feedback email is queued, read the Resend key's Authorization header (Known Gap 14 for the API roles). `pg_settings` UPDATE (own session only) is standard Postgres. | **Accepted by Zeeshan** 2026-12-18 ("Accept and apply"; contract #4 re-agreed). B10 / B11 pin exactly these three tables and one sequence; anything new fails. Follow-up suggested: replace the Vault Resend key with a send-only key limited to commons.ae. |
| D1 | The dry run's part 2 deadlocked 4 times in s64 (RET's test, `create trigger` on `jc_event_entries`) when autovacuum cleaned that table mid-run: each rolled-back rehearsal leaves dead rows, and this migration's GRANTs hold `pg_class` rows for the whole run. Rehearsal-only (the apply takes seconds and takes no table lock). | Run started right after the table's autovacuum: passed. |

## Proofs

- Dry run (rolled back): part 1 `ALL_TESTS_PASSED (1520 checks)`, part 2 `ALL_TESTS_PASSED (1996 checks)`; total
  3,516 (3,485 before, RET live run 1,520 + 1,965; +31 = slice s66) — 2026-12-18 09:40 UTC.
- Rollback rehearsal: `role=0 default_acl=0 export_fn=0 orphan_settings=0`.
- Persistence check after all runs: role 0, function 0, default ACL 0, probe user 0, probe table 0, test communities
  0, migrations 76.
