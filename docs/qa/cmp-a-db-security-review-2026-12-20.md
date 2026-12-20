# CMP-a — database + security review (2026-12-20)

Scope: `supabase/commons/migrations/20261221130000_cmp_a_places.sql`, `tests/sql/s71_cmp_places.test.sql`, the CMP
block of `tests/sql/00_grants.test.sql`. Contract `docs/plans/CMP-contract.md` rows 1–4 and 12. Reviewers:
`database-reviewer` and `security-reviewer` (read-only, fresh context). **Not applied live**: the migration replaces two
live bodies (`jc_directory_list`, `jc_private.records_retention`) and is applied only at integration.

## Rehearsal (`/db-rehearse` steps 2–3, JubailCommons `qrpxfssdeeuzmsmlbtbu`)

| Run | Part 1 | Part 2 | Total |
|---|---|---|---|
| Baseline: live schema, `main` test files, no migration | 1 609 | 2 031 | **3 640** |
| Round 1: with the migration (before review fixes) | 1 609 | 2 109 | 3 718 (+78) |
| Round 2: with the migration, after review fixes | 1 609 | 2 113 | **3 722 (+82)** |

Each part ended in `ERROR: ALL_TESTS_PASSED (n checks)` (rolled back). Round 2 took three runs of part 2: the first
failed on CP41b (an import row without `group` was validated before being merged with the stored place; fixed in the
import loop), the second on CP44 (the test still expected 6 import log rows; CP41b adds a 7th; test count fixed).
Part 1 (migration + 00_grants + first half) passed on the final migration. s71 alone: 82 checks.
The slice was then renamed s69 → s71 with its fixtures (`testville71`, `@s71.test`, user ids `…71NN`) to avoid FBR-a's s69; part 2 re-run: 2 113 again, nothing persisted.

Persistence check after the runs (live, read-only): `jc_places` / `jc_place_reports` 0 tables, 0 new `jc_place*` /
`jc_admin_place*` / `jc_admin_community_homes_set` functions, 0 `testville71*` communities, 0 `@s71.test` users,
`jc_directory_list` and `records_retention` bodies without the CMP lines, 0 communities with `modules.community.homes`,
no history row `20261221130000`, no `jc_test_cgt` schema. Nothing persisted.

## Findings and disposition

No Critical, no High from either reviewer.

| # | From | Sev | Finding | Disposition |
|---|---|---|---|---|
| S-M1 | security | Medium | A lat-only / lng-only pin: `jsonb_typeof` of an absent key is NULL, so the "both or neither" test could be NULL instead of true | **Fixed**: `coalesce(…, 'null')` on both sides; CP31 gains a lng-only case (the lat-only case was already there) |
| S-L1 / D-8 | both | Low | `1e400` as lat / lng raised a raw cast error; in an import it escaped the row-numbered handler | **Fixed**: range checked as numeric before the cast → `BAD_FIELDS/pin` (`<row>:pin` in imports); CP31 and CP43 cases |
| S-L2 / D-12 | both | Low / Info | One home's "open" on an Open place refreshes `checked_at`, so one home can keep a place off the 6-month list | **Accepted**: the plan defines `checked_at` as the last "it's open" from a home or an admin check; a status flip still needs two homes |
| S-L3 | security | Low | `jc_info_text` (shared, not new) lets look-alike blanks (U+00A0, U+3164 …) through | **Deferred**: shared helper used by Info pages too; a separate change. Only admins write place text; resident notes are seen by admins only |
| S-I1 | security | Info | Two colluding homes can flip a status; a resident's details note is free text | **Accepted**: the contract's threshold; flips go to Places to Check; notes carry no home or person and are deleted on action or at 180 days |
| S-I2 | security | Info | The form save clears `ref` when the form omits it | **Accepted, documented** in the header: the form sends the whole place every save (as Info pages); CMP-d's form carries `ref` |
| D-1 | database | Medium | A flip by residents didn't move `updated_at`, so an admin's open edit form could save the old status back | **Fixed**: both flips set `updated_at`; new test CP29 (stale form after a flip → `STALE`) |
| D-2 | database | Medium | An import update replaced every column: a file without a status column demoted Open places, nulled pins / notes | **Fixed**: an import update merges the row over the stored place (only the row's keys change); new test CP41b |
| D-3 | database | Medium (test) | CP22's "179 days counts" half passed whatever the window did | **Fixed**: the other home's report is aged to 181 days first, so `opened` needs the 179-day one |
| D-4 | database | Medium (test) | With `now()` frozen, "status_at = the earliest counted report" was untested | **Fixed**: CP12 ages the first report by an hour and asserts `status_at` = that time with `open_count` 2; CP13 ages the first closed report and asserts the older "open" no longer counts (`open_count` 1) |
| D-5 | database | Low | Report `created_at` = transaction start could predate an admin's status change it waited behind | **Fixed**: reports use `clock_timestamp()`; admin status writes too, for one clock |
| D-6 | database | Low | `checked_on` cast used the session time zone | **Fixed**: read as a UTC date |
| D-7 | database | Low | Keep / Dismiss deleted reports that arrived after the admin loaded the list | **Fixed**: only reports up to the item's `report`; new test CP56 |
| D-9 | database | Low | A Wrong details report with no note is accepted | **Accepted**: contract row 7 says the note is optional |
| D-10 | database | Low | The 24-hour cap's `RATE_LIMITED` detail is a date, not a time | **Accepted**: the contract asks for "the date it may report again" |
| D-11 | database | Info | No index on `updated_by` / report `created_at` alone | **Accepted**: ≤ 1 000 places, ≤ 20 reports per home per day |
| D-12b | database | Info | Two homes' "open" open a Coming soon place | **Accepted**: plan §4 "Coming soon places accept every choice; two open → Open" |
| D-13 | database | Info | Retention also deletes unactioned items older than 180 days | **Documented** in the header (contract: "after 180 days at the latest") |
| D-14 | database | Info | The CHECK calls an immutable kind list; narrowing it would break a restore | **Documented**: comment "only ever widen" on the constraint |
| D-15 | database | Info (test) | CP26's count included earlier reports; `i < 10` loose | **Fixed**: asserts exactly `20 − earlier reports` new ones |

Not changed by any finding: signatures of the two replaced live functions (same as live), grants, the frozen
signup-class RPCs (none touched).

## Contract row 12: every place name / note / pin the diff adds (all placeholders)

Names (EN): Small Play Area (sample), Small Play Area 2 (sample), Sample <kind> (sample) for the nine named kinds,
X (sample), Corner Cafe (sample), New Diner (sample), Future Grocer (sample), Stop A (sample) / Stop A 2 (sample) /
Stop A 3 (sample), Beach B (sample) / Beach B 2 (sample), Nursery C (sample) / Nursery C 2 (sample), Ok (sample),
Bad (sample), Far (sample), Twin (sample), Huge (sample), Park <n> (sample), Bench <n> (sample), Old Gym (sample),
Side Court (sample), Pocket Park (sample), Kiosk (sample), Pharmacy (sample), Loop Track (sample), Car Park (sample),
Boat Dock (sample), Prayer Room (sample), School (sample). Name (AR): منطقة لعب (عينة) ("play area (sample)").
Notes / evidence: Shaded (sample), Visited (sample), Opening hours changed (sample). Refs: S71-1, S71-DEV, S71-I1–I3,
S71-Z, S71-D1–D21. Pins: 24.531–24.536 / 54.431–54.436 around the suite's made-up test centre 24.53 / 54.43, and
deliberately bad ones (54.43 / 24.53 swapped, 1e400, 1e999). The migration itself holds no place data. Grep:
`grep -n -E 'name_(en|ar)|note_|evidence' tests/sql/s71_cmp_places.test.sql`. No place from the private research brief.
