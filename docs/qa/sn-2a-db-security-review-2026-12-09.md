# SN-2a name required (database) — database + security review (2026-12-09)

Migration `supabase/commons/migrations/20261209120000_sn2a_name_required.sql`, slice `tests/sql/s43_name_required.test.sql`,
down `tests/sql/rollback/20261209120000_sn2a_name_required.down.sql`. Contract `docs/plans/SN-2a-contract.md`.
Tier 3 (data / auth / PII): database-reviewer + security-reviewer, both read-only, both before apply.

## Rehearsal (always rolled back)
- `build_dryrun.sh --part 1` + migration: `ERROR: P0001: ALL_TESTS_PASSED (1023 checks)` (≈ 85 s, no HTTP 524).
- `build_dryrun.sh --part 2` + migration: `ERROR: P0001: ALL_TESTS_PASSED (1118 checks)` (after the review fixes).
  Total 2,141 checks. The whole suite in one paste is the run that hit HTTP 524 on 2026-12-08 (IM-1).
- Down file rehearsed inside a rolled-back transaction (migration → down → shape checks): `DOWN_OK`.
- Nothing persisted (live query after every run): `name_needed` column 0, new functions 0, `testville43*` communities 0,
  `@s43.test` users 0, `member_name_clear` log rows 0.

## /db-rehearse skill (contract row 6b)
`~/.claude/skills/db-rehearse/SKILL.md`, step 2:
> **Too big for one request (HTTP 524), any repo.** The linked CLI goes through an API gateway that gives up after
> about 100 s and answers HTTP 524; the transaction is cut off and rolls back, so nothing persists, but there is no
> verdict. When a dry run hits that, split the paste into parts and run each part on its own:
> - Every part starts with `begin;` + the migration(s) under test and ends with the always-raising finish file, so each
>   part is its own rolled-back transaction and must end in `ALL_TESTS_PASSED`.
> - Keep the test files in their usual order: the grants/permission test and the first half of the slices in part 1,
>   the rest in part 2 (more parts if one still times out).
> - Use the repo's own split option if its builder has one (e.g. Commons: `tests/sql/build_dryrun.sh --part 1|2`);
>   otherwise build the parts by hand in that order and add a split option to the builder in the same change.
> - The pass bar is the sum of the parts' check counts ≥ the previous full count. Step 7's live re-run is split the
>   same way.

`~/.claude/CHEATSHEET.md`, `/db-rehearse` row:
> A dry run that hits HTTP 524 (gateway timeout, any repo) is split into parts, each its own rolled-back transaction
> ending in `ALL_TESTS_PASSED` (2026-12-09)

## database-reviewer — apply is safe on locking, grants, bodies (confidence 0.8)
| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | MED | Cleaning misses NBSP, soft hyphen, U+2060–2064, U+3000, U+3164, Braille blank…: blank-looking names pass "required"; "Ad·min" passes the reserved list | **Fixed**: NFKC, full invisible class stripped, every Unicode space → ' ', must contain a letter or digit; tests NR06b (9 cases), NR08 (+15), NR09b |
| 2 | LOW | Reserved list exact-match: Arabic alef variants, missing Owner/Staff/Team/Admins/JICM, homoglyphs | **Fixed** (fold: alef/ta marbuta/ya unified, harakat + tatweel dropped; words added); homoglyphs **accepted** (no confusables table in Postgres; admins can clear a name) |
| 3 | LOW | Admin clear can remove a good name the member saved a moment earlier | **Accepted**: the member is simply asked again; both writes are row-locked, no torn state |
| 4 | LOW | `service_role` keeps EXECUTE on the internal function by default | **Fixed**: revoked from `service_role` too |
| 5 | LOW | ALTER TABLE takes a brief ACCESS EXCLUSIVE lock on `jc_accounts` | **Fixed**: `set local lock_timeout = '5s'` (fails fast instead of queueing); metadata-only add |
| 6 | INFO | `jc_join` double-submit keeps the mark | No change |
| 7 | INFO | An empty name now errors for everyone (cached old My Home) | Intended (contract); SN-2b's My Home requires a name |
| 8 | INFO | `email_masked` only partly tells lookalikes apart | Accepted (admin-only) |
| 9 | LOW | Test counter padded by 2 | **Fixed** |
| 10 | LOW | Test gaps (NBSP, soft hyphen, "Ad min") | **Fixed** (see #1) |
| 11 | LOW | Down file not idempotent; note that marks are lost | **Fixed** (`if exists`; comment) |
| 12 | INFO | Repo holds only the S1 `jc_admin_homes_list`; live drifted | Bodies were taken from live `pg_get_functiondef` this session; contract row 7 compares after apply |

## security-reviewer — no access-control blocker (confidence 0.85 authz / 0.75 character sets)
| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | PASS | Clear RPC: community admins only, community-scoped, no cross-community oracle | — |
| 2 | MED | Blank or invisible names pass BAD_NAME | **Fixed** (as db #1) |
| 3 | MED | Reserved bypass with invisibles ("Ad­min") | **Fixed** (fold + strip) |
| 4 | MED | Reserved bypass with punctuation / affixes ("Admin.", "Admin 1", "Commons Admin") | **Fixed**: letters/digits-only fold + any single word that is a staff word is reserved; "Padmini", "Adminah" still allowed (NR09) |
| 5 | MED | Arabic bypasses (harakat, tatweel, alef forms) | **Fixed** (fold); tests "المـدير", "الادارة", "مُدير", "المشرف ١" |
| 6 | LOW | Latin/Cyrillic homoglyphs | Fullwidth caught by NFKC (tested); mixed-script homoglyphs **accepted** |
| 7 | LOW | Duplicate names allowed | **Accepted**: masked email on Households + admin clear are the remedy |
| 8 | LOW | No cooldown after a clear | **Accepted**: logged each time; revisit if abused |
| 9 | LOW/INFO | `email_masked` now shown for named members too; full domain | **Accepted**, approved by Zee 2026-12-09 ("Approve" with the full-domain note); Households only |
| 10 | INFO | `name_needed` is enforced by the app, not by every RPC | By design (additive; cached pages keep working); SN-2b gates every page |
| 11 | PASS | search_path, grants, signatures | — |
| 12 | INFO | Space collapse ASCII-only | **Fixed** (all Unicode spaces become ' ' first) |

No Critical or High findings. Fixes re-rehearsed (both parts + down) before apply.

## Evaluator
Round 1 (final), 2026-12-09, HEAD c4249e1, contract 07649383:

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | New joiners marked until a valid name; pre-existing not marked | HUMAN | needs the live project (linked CLI); s43 NR01–NR03 read, not run |
| 2 | Server cleaning, 200 bound, BAD_NAME / RESERVED_NAME | HUMAN | same; NR04–NR09b read |
| 3 | Admin clear: mark, log, refusals | HUMAN | same; NR10–NR13, NR12b–e read |
| 4 | Households `named` + `email_masked` | HUMAN | same; NR14 / NR14p / NR14b read |
| 5 | Signatures + grants kept; every slice passes | HUMAN | suite runs only on the live project; 00_grants only adds the new function |
| 6 | `--part 1/2` halves, no 524 | HUMAN | local half PASS (parts 1 + 2 = exactly the full build's 44 test files; `--part 3` → exit 2); linked-CLI runs need the live project |
| 6b | `/db-rehearse` repo-neutral 524 split + cheatsheet line | PASS | SKILL.md:54-63, CHEATSHEET.md:51 read directly |
| 7 | Live bodies = file; history row | HUMAN | needs the live project |

PASS 1 · FAIL 0 · DEFERRED 0 · HUMAN 7 · CI-LATER 0 → NOT READY (HUMAN rows only; the CLI-run proofs are above under "Rehearsal" and in the contract).
`EVALUATOR: NOT READY head=c4249e10ca343c6716bb73da22dbc27ae64fe572 contract=07649383`

## Evaluator disputes
None.

## HUMAN rows
Zee 2026-12-09 (question in session): **"Accept + merge"**: rows 1–5, 6 (linked-CLI half) and 7 accepted on the CLI-run
proofs recorded in the contract and under "Rehearsal" above (as IM-1, 2026-12-08).

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=c4249e10ca343c6716bb73da22dbc27ae64fe572 contract=07649383
