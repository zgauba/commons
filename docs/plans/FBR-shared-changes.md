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
| S2 | `docs/architecture.md` (Supabase layer) | 81 migrations, 4 user triggers in `public`, authenticated 185 | at integration, after apply: +1 migration (`20261221100000`), +1 trigger (`jc_feedback.jc_feedback_contact_gone`), authenticated +3, `jc_private` +4 functions, suite count | `/manifest` closeout after the live apply; only true once applied. |

## FBR-b (app)
See `docs/plans/FBR-plan.md` §7 (ROADMAP lines for FBR / EVL / APP; `fb_disclosure` string removal). FBR-b adds its own rows here.
