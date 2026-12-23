# RCN-a — database + security review (2026-12-23)

Change: `supabase/commons/migrations/20261224100000_rcn_a_consent_state.sql` (new private helper
`jc_private.consent_state(uuid)`; `jc_me_get()` body gains one `consent` key, same signature and grants),
`tests/sql/s73_rcn_consent_state.test.sql`, `tests/sql/00_grants.test.sql` (RCN block, G22),
`tests/sql/build_dryrun.sh` (captures `jc_me_get`'s pre-migration definition for s73 RC10/RC11).
Contract: `docs/plans/RCN-contract.md` rows 1–6. Tier: data / auth / PII (consent): full rigor.
Reviewers: `database-reviewer`, `security-reviewer` (fresh context, read-only, both on the first draft).
Base: live `jc_me_get` read 2026-12-23 12:26 UTC, md5(`pg_get_functiondef`) `626b6af655366ff94b59bd848942de58`;
the database reviewer also compared it line by line with the last repo definition
(`20261214100000_re2_retire_events_code.sql`), identical except the added line.

**Result: 0 Critical, 0 High** (both reviewers).

## Database review

| # | Sev | Finding | Disposition |
|---|---|---|---|
| D1 | Medium | RC10 compares output values for one member only; keys that are empty for it (`admin_events`, `is_owner`) would not catch a silent edit of their filters | **Fixed**: RC10c also compares the definition text (whitespace collapsed, the one RCN line taken out) with the captured pre-migration definition; value comparison kept |
| D2 | Low | No `join` rows at all → `{"needed": true, "version": null}` | **Accepted**: rows are seeded and cannot be deleted while consents reference them (FK); the app treats a null version as a stale page (banner, no loop). Recorded here |
| D3 | Low | No test for several future rows or a tie on `published` | **Fixed**: RC06b (two more future rows, one tying on the date with a larger version) inside the existing phase-2 block |
| D4 | Low | Fixtures used session `current_date`, the code under test uses UTC | **Fixed**: fixtures use `(now() at time zone 'UTC')::date` |
| D5 | Low | RC07b matched `TimeZone=UTC` case-sensitively | **Fixed**: `lower(c) = 'timezone=utc'` |
| D6 | Low | RC13d is a text tripwire, not proof of "no copy" | **Accepted**: behavioural proof is RC01–RC09 + RC07; RC13d kept as a tripwire |
| D7 | Low | G22 counted even when the helper is absent | **Fixed**: counted only inside the `if` |
| D8 | Low | `create function` (not `or replace`) is not re-runnable | **Accepted**: one-shot migration in one transaction |
| — | Note | A member holding nothing, with a newer version listed, records the newer (not-yet-in-force) version | **Accepted** as designed (contract row 2 / B5 "newer listed counts"); see S1 |

## Security review

| # | Sev | Finding | Disposition |
|---|---|---|---|
| S1 | Medium | `version` = newest listed row, so members can agree to a document before its date; if its text changed after listing, the record would not match what was shown | **Fixed (process)**: migration header checklist adds "the text behind a version is FROZEN once its row is listed; any change is a new version". A cap on `version` (published ≤ today + 14) was not taken: it contradicts contract row 2 (`version: "2099-01-01"`) |
| S2 | Medium | B5's rollback parks 2026-12-23 at `9999-12-31`; after RCN-a a parked row becomes `version` + an `upcoming` notice | **Fixed (process)**: header checklist: never park a row to withdraw it; delete it when unreferenced, else list a newer superseding version. B5's own rollback text is in an applied migration (not edited); this note supersedes it |
| S3 | Low | Every member can now read the newest listed version + its date via `jc_me_get` | **Accepted**: intended (the upcoming notice); not about other users |
| S4 | Low | Rollback text was a prose sketch | **Fixed**: exact steps, order and one transaction stated in the header |
| S5 | Low | s73 pasted alone would commit fixtures | **Fixed**: header line "run only inside a paste built by build_dryrun.sh" (same as every slice) |

Checked and clean (security): no caller can read another user's state (helper revoked from every client role,
RC13a/RC13c/G22; `jc_me_get` passes only the caller's own `auth.uid()`); `search_path` pinned; session TimeZone has no
effect (pinned UTC, RC07); `jc_me_get` grants/definer/search_path unchanged (RC11); no secrets or real PII in the files.

## Rehearsal

Linked CLI against JubailCommons (`qrpxfssdeeuzmsmlbtbu`), every run its own rolled-back transaction (`build_dryrun.sh --part 1|2`):

| Run | Result |
|---|---|
| Baseline, no migration, part 1 / part 2 without s73 | `ALL_TESTS_PASSED` 1868 / 1957 = **3825** |
| No migration, part 2 with s73 | `FAIL RC01 no record: <NULL>` (s73 fails without the migration) |
| With the migration, part 1 / part 2 (after the review fixes) | `ALL_TESTS_PASSED` 1869 / 1981 = **3850** (s73 = 24 checks, G22 = 1) |
| Persistence check (read-only, after the runs) | no `jc_private.consent_state`; no history row `20261224100000` (latest still `20261223100000`); live `jc_me_get` md5 still `626b6af6…de58`, no `consent_state` in it; no `testville73`, no `@s73.test` users or consents; `jc_legal_versions` unchanged (4 rows) |

Not done in the lane (at integration, one lane at a time): re-read the live `jc_me_get` just before apply and compare
with md5 `626b6af655366ff94b59bd848942de58`; apply in one transaction with the history row; live re-run; advisors.
