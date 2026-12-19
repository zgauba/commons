# CNS — database + security review, 2026-12-18

Scope: `supabase/commons/migrations/20261219100000_cns_consent.sql`, `tests/sql/s67_cns_consent.test.sql`, the CNS lines of
`tests/sql/00_grants.test.sql`, and the app diff (`api.js` CNS block, `account.js`, `home.js`, `strings/cns.js`, legal text).
Reviewers: `database-reviewer`, `security-reviewer` (read-only; neither touched the database). Contract: `docs/plans/CNS-contract.md`.

## Rehearsal (`/db-rehearse`, dry run only: no live apply in a lane)
- Live already had INB-a (applied 2026-12-18 by the main session), so the paste used INB's test files from
  `origin/feat/inb-inbox` (`00_grants`, `s55`, `s60`, `s65`) plus this branch's; without them main's suite fails G02 / HF01
  on INB, not on CNS.
- `build_dryrun.sh --part 1` → `ALL_TESTS_PASSED (1584 checks)`; `--part 2` → `ALL_TESTS_PASSED (2027 checks)` (s67 in part 2).
- Part 2 **without** the migration fails at s67 (`relation "jc_legal_versions" does not exist`): the slice fails on the code live before CNS.
- Persistence check afterwards (read-only query): `jc_consents` / `jc_legal_versions` tables 0, `jc_consent_record` 0,
  history row `20261219100000` 0, `@s67.test` users 0. Nothing persisted.

## Findings and disposition
Critical 0 · High 0.

| # | Reviewer | Severity | Finding | Disposition |
|---|---|---|---|---|
| D1 | database | Medium | CN05a–c passed on any error (would pass on "relation does not exist") | **Fixed**: assert SQLSTATE `42501` (new `pg_temp.s67_state`) |
| D2 | database | Medium | No test that anon / authenticated have no table privileges | **Fixed**: CN09b `has_table_privilege` on both tables, both roles |
| D3 | database | Low | CN12 passed on any error | **Fixed**: asserts `23503` |
| D4 | database | Low | null kind untested | **Fixed**: CN04d → `BAD_KIND` |
| D5 | database | Low | check count didn't match the assertions | **Fixed**: `k` now 17, comments name what each step counts |
| D6 | database | Low | kind list hard-coded in the CHECK and the function | Accepted: a new kind is a reviewed migration anyway |
| D7 | database | Low | account deleted mid-call → raw 23503 | Accepted: the page stops on any failure |
| D8 | database | Low | `version` and `published` could disagree | Accepted: both seeded by migration only |
| D9 | database | Low | anonymous sign-ins would count as authenticated | Accepted: anonymous sign-ins are off (manifest, Auth layer); rows are bounded by listed versions anyway |
| S1 | security | Medium | The gate is in the page: `jc_join` / `jc_home_claim` / `jc_invite_accept` are unchanged, so a direct PostgREST call (or a stale cached page) can join or claim without a record | **Accepted** (contract `Decided (Claude)`: never change a live signup-class RPC). Follow-up, if Zeeshan wants a server-side gate: new follow-up RPCs that check `jc_consents`, with the pages switched to them |
| S2 | security | Low | grants on the new tables not verified live | Covered by CN09b + 00_grants G03 in the rehearsal; re-run in the live suite at apply |
| S3 | security | Low | a record is written before a claim / join that may then fail | Accepted: the record is "ticked at this version", which stays true |
| S4 | security | Low | existing members have no `home_location` / `join` record | Accepted (contract Decided: pre-launch, testers only; catch-up screen is a follow-up) |
| S5 | security | note | `JC_CNS_VERSION` must have its `jc_legal_versions` row live before the page deploys, or every join fails `BAD_VERSION` | Integration order: apply the migration, then merge (written in `CNS-shared-changes.md`) |

Clean: XSS (all text through `esc(jcT())`, `root` is a literal `"../"`), user id only from `auth.uid()`, execute revoked
from public/anon, RLS on with no policies or grants, pinned `search_path`, cascade on `auth.users`, no PII beyond account
id + kind + version + time, no secrets in the diff.
