# FBR — shared changes (for Zeeshan's review; applied at integration)

Lane rule (parallel build lanes, 2026-12-14): in protected files FBR only **adds** lines inside its own marked block. Any change to an existing line is listed here instead.

## FBR-a (database)

Added in marked blocks (no existing line changed):
- `tests/sql/00_grants.test.sql`: `/* === FBR (feedback requests) additions === */` block adds `jc_feedback_send_v2`, `jc_feedback_area_list`, `jc_feedback_area_done` to the authenticated list.
- `tests/sql/s60_event_pushes.test.sql`: one `/* === FBR === */` line in the E81 trigger array adds `'jc_feedback.jc_feedback_contact_gone'` (alphabetical position, between `jc_events.*` and `jc_pets.*`).

Proposed changes to existing lines (not made):

| # | File | Line today | Proposed | Why |
|---|---|---|---|---|
| S1 | `tests/sql/s60_event_pushes.test.sql` (E81 failure message, ~line 109) | `raise exception 'FAIL E81 user triggers in public (only the two WP-d ones, none on jc_event_entries): %',` | `raise exception 'FAIL E81 user triggers in public (the listed ones only, none on jc_event_entries): %',` | The list now has 5 entries (WP-d, INB, FBR); "only the two WP-d ones" is stale (database review #8). Cosmetic. |
| S2 | `docs/architecture.md` (Supabase layer) | 81 migrations, 4 user triggers in `public`, authenticated 185 | at integration, after apply: +1 migration (`20261221100000`), +1 trigger (`jc_feedback.jc_feedback_contact_gone`), authenticated +3, `jc_private` +5 functions (incl. `admin_named_community`), suite count | `/manifest` closeout after the live apply; only true once applied. |

Not protected files, listed for visibility (M2 / S2-H1 fix, 2026-12-21): in 16 slices (s18, s19, s32–s35, s37–s45, s48) the actor that makes admin links or gives roles gets a named community role, by an added `pg_temp.jc_test_role(..., 'community')` line. Existing lines changed: s19 UA02c excludes that setup role from its expected list; s19's code-holder invites go through `pg_temp.s19_invite_by_code_holder` (named only until the invitee accepts, so UA09 still tests code-only admins) and UA13e through `pg_temp.s19_link_by_code_holder`; s19 UA06d drops `c1`'s setup role and takes its link from the named admin `ca`; s44 AG31 drops the setup role first (both test a code-ONLY admin).

## FBR-b (app)
See `docs/plans/FBR-plan.md` §7 (ROADMAP lines for FBR / EVL / APP; `fb_disclosure` string removal). FBR-b adds its own rows here.
