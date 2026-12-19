# CGT — database + security review (2026-12-19)

Reviewers: `database-reviewer` and `security-reviewer` agents, on head `85c6853`, migrations
`20261219200000_cgt_a_gated_rpcs.sql` + `20261219210000_cgt_b_old_rpcs_refuse.sql`, `s68_cgt_gate.test.sql`,
`00_cgt_shim.sql`, `00_grants.test.sql`, and the app call sites. Both: Critical 0 · High 0.

Both confirmed: after CGT-b nothing joins a community, claims a home or accepts an invite without a current consent
row (the only inserts into `jc_accounts` / `jc_home_members` are the three moved bodies plus `jc_admin_invite_decide`,
which acts on a request that already went through the gated accept); the `*_core` bodies and `consent_current` are
executable by no API role (rename/set schema keeps the ACL, the same migration revokes it; CG13 asserts it); consents
can't be forged for another account or an unlisted version; the app mapping only shows the existing banner (no
auto-reload, idempotent); nothing secret in the diff.

## Findings and disposition
| # | Source | Finding | Disposition |
|---|---|---|---|
| D-M1 | db | A later `create or replace public.jc_join(…)` (the repo habit of copying the live body) would reopen the bypass; the SN-2a rollback file does exactly that | **Fixed (guard + note)**: CGT-b header says never `create or replace` the three public names, edit `jc_private.*_core`; names the SN-2a rollback file as not to be run. s68 CG10 fails any such change in every later dry run |
| D-M2 / S-M1 | db + security | "Current" version: a row listed early (or future-dated) locks everyone out until the page constant ships | **Fixed**: `consent_current` ignores rows with `published > current_date`; CGT-a header gives the bump order (page constant first or together). New s68 CG12e–h: future-dated join row ignored; older join and older home_location versions refused once a newer one is published; the newer ones pass |
| D-M3 | db | s68 hard-coded `2026-12-18`; no home_location version-bump case | **Fixed**: s68 reads the current versions from `jc_legal_versions`; CG12g/h added. The shim uses the same "published" rule |
| D-L1 | db | No `notify pgrst` in CGT-a | **Fixed**: added |
| D-L2 / S-L3 | db + security | Rollback regrants `service_role` on the old RPCs | **Accepted**: the live ACL (queried 2026-12-19) is `postgres, service_role, authenticated` on all three, so the recreated functions and the rollback match live |
| D-L3 | db | Consent check runs before the rate limit and the "already a member" return | **Accepted**: no writes on refusal; pre-launch |
| D-L4 | db | `tests/sql/probes/h26_after.sql` calls `jc_join` directly | **Accepted**: a one-off H26 probe already used; inside a `build_dryrun.sh` paste the shim routes it |
| D-L5 | db | Comments on moved functions would move with them | **Checked**: none exist on the three |
| D-L6 | db | CG09 depends on argument names | **Accepted**: intended (signature freeze) |
| S-L1 | security | CGT-b only safe as one transaction | **Fixed (note)**: header says run as ONE transaction; the db-rehearse apply file wraps it in `begin; … commit;` |
| S-L2 | security | A real `CONSENT_REQUIRED` shows the banner, not an error | **Accepted**: contract decision (the page always records first, so it means the page's version is stale) |
| S-L4 | security | The shim's schema would persist if a paste were run without its final raise | **Accepted**: `zz_finish.sql` always raises and every part ends with it; the shim is created only inside `build_dryrun.sh` output |

## Rehearsal (dry run on live, always rolled back)
After the fixes above (`build_dryrun.sh --part 1|2`, each part its own rolled-back transaction):

| Run | Part 1 | Part 2 |
|---|---|---|
| CGT-a + CGT-b | `ALL_TESTS_PASSED (1609 checks)` | `ALL_TESTS_PASSED (2031 checks)` |
| CGT-a only (staged window) | `ALL_TESTS_PASSED (1609 checks)` | `ALL_TESTS_PASSED (2031 checks)` |
| no migrations (live schema) | — | `FAIL CG00 the gated RPCs do not exist` (s68 fails without CGT, as it must) |

Before the fixes (head `85c6853`): 1609 / 2029 with both migrations and with CGT-a only. Previous live baseline (CNS
apply): 1584 + 2027.

Read-only check afterwards (live): `_v2` functions 0, `*_core` / `consent_current` 0, schema `jc_test_cgt` 0, history
rows for 20261219200000 / 20261219210000 0, s68 users / community 0, `2099-*` versions 0, the three public originals
unchanged (no `APP_OUTDATED` body).
