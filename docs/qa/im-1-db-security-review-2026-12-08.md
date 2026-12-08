# IM-1 — database + security review (2026-12-08)

Scope: `supabase/commons/migrations/20261208100000_im1_cat_map_points.sql` (new programme-only read
`jc_cat_map_points(p_days)`), `tests/sql/s40_cat_map.test.sql`, `tests/sql/00_grants.test.sql` (allowlist).
Reviewers: `database-reviewer`, `security-reviewer` (both foreground, before apply). Contract: `docs/plans/IM-1-contract.md`.

**Verdict (both): no Critical, High or Medium findings; safe to apply.**

Verified by the reviewers: access only through `jc_cat_reader()` (residents NOT_ADMIN, module off MODULE_OFF), checked
before input validation; STABLE and nothing it calls writes (PostgREST read-only); `revoke … from public, anon` +
`grant … to authenticated`; station join guarded by community; cap logic exact (`limit 2001`, `rn <= 2000`,
`truncated = n > 2000`); merged-cat join can't fan out (merges are flattened, cc3); no user ids, names, notes, access
notes or station people in the output.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| D1 | Low | The unplaced count used its own filter (`station_id is null`): a sighting whose station isn't usable would be in neither points nor the count | **Fixed**: the count uses the same station join as the points (`lat is null and st.id is null`) |
| D2 / S1 | Low | Cat joins had no community guard (safe today by the writers' checks; inconsistent with the station join) | **Fixed**: `k0.community_id = v_comm`, `k.community_id = v_comm`; test MP06c (another community's cat → `cat: null`, name never sent) |
| S2 | Low | A sighting placed by station is drawn at the station's current pin, so older sightings move with a moved station | **Accepted**, stated in the migration header; the popup names the station (IM-1 app) |
| S3 / D3 | Low | Unplaced count and the period "all" scan one community's whole sighting range | **Accepted**: bounded by one community, programme callers only, covered by `(community_id, seen_at desc)`; revisit past tens of thousands of sightings |
| D4 | Low | `row_number` recomputed over the already-limited rows | **Accepted**: harmless, ≤ 2,001 rows |
| D5 / S4 | Low / Info | `description` and cat `name` are free text returned to the programme | **Accepted** (contract: programme popups need them); the app escapes them (`esc()`), checked in the app review |
| D6 | Low | 2,000 points ≈ 0.5 MB | **Accepted**: fetched on a pill tap only, never polled |
| T1 | Test gap | own pin vs station pin; hidden area-only not counted; exactly 2,000 → not truncated; archived station | **Fixed**: MP06a, MP06b, MP04c added; archived station placement is intended (header) |

Dry run after the fixes (rolled back; run in two halves in the builder's file order because the full paste now
exceeds the Supabase API's ~100 s gateway limit): half A **887**, half B **1,016** checks = **1,882** (00_grants' 21
counted once). Nothing persisted: no `jc_cat_map_points`, no test communities / users / rows, `jc-hourly-snapshot`
intact, last migration still `20261120140000`.
