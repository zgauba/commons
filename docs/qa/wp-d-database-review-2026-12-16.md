# WP-d database review — 2026-12-16

Reviewer: `database-reviewer` agent (static read of `supabase/commons/migrations/20261216150000_wpd_event_pushes.sql` and
`tests/sql/s60_event_pushes.test.sql` against WP-c, the organizer RPCs and the notices table). Verdict: **0 Critical, 0 High,
4 Medium, 8 Low.** Every Medium fixed; dry run re-run after the fixes: part 1 `ALL_TESTS_PASSED (1427)`, part 2 `(1936)`.

## Verified sound (reviewer)
Recipient joins (community pinned on account and membership, `status = 'in'`, PK on `jc_home_members.user_id` → no
duplicate fan-out rows); trigger column list matches every RPC's SET; exception safety (outer + inner handlers,
`push_fail` swallows its own errors, recursion via `push_failed` exits at once; immediate FK / CHECK violations caught in
the sub-block); notices check list = soft_archive list + `push_failed`; quiet-hours math and edges; index use and fan-out
cost; WP-c interaction (pre-update + `greatest(expires_at)` = last edit wins, proved by E22); event-night locking (nothing
on `jc_event_entries`).

## Findings and disposition

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Starting-scan window `[90, 150)` exactly as wide as the hourly run: a late or skipped run leaves a gap | **Fixed**: window `[90, 160)`; the 3-hour guard makes overlap a no-op. Test: 90-minute edge included (E30), 170 minutes excluded (E31) |
| M2a | Medium | No archived-entry fixture | **Fixed**: home H4 with archived `in` entries on the changed event and the starting event; E20 / E30 expect nothing for it |
| M2b | Medium | Quiet hours proved at trigger level for `event_open` only | **Fixed**: E57 (`event_changed` and `event_todo` at 23:xx local → 07:00 next morning) |
| M2c | Medium | "Expiry not after due → not queued" proved for `event_open` only | **Fixed**: E58 (a night change to an event starting in 50 minutes; a night scan of an event starting in 2 hours) |
| M2d | Medium | Second containment layer (notice can't be written either) untested | **Fixed**: E68b (notices refuse `push_failed` too → publish + time change still succeed, nothing written) |
| M3 | Medium | Unsent `event_open` / `event_starting` rows keep an old, later expiry when the start moves earlier | **Fixed**: a time change lowers (never raises) their `expires_at` to the new start. Test E27 |
| M4 | Medium | A failure of the scan outside its per-event loop is visible only in `cron.job_run_details` | **Fixed**: the scan's outer handler writes a `push_failed` notice (kind `event_starting`) to every Events-on community |
| L1 | Low | Pre-update of `event_changed` rows scans the queue without a `(kind, ref)` index | Accepted: queue holds ≤ 7 days of rows for ~124 homes; revisit if App Health shows slow saves |
| L2 | Low | Fan-out lock order could deadlock with `jc_push_done` / another fan-out | **Fixed**: every fan-out `order by user_id` |
| L3 | Low | `push_failed` one-per-community is check-then-insert (concurrent failures → 2 notices) | Accepted: cosmetic duplicate on a rare failure path |
| L4 | Low | Re-enqueue of a claimed row can send twice | Accepted: WP-c's documented at-least-once; the phone replaces by tag |
| L5 | Low | 7-day queue retention resets "once per event" for `event_open` | Accepted: re-opening a long-lived event after a week re-notifies; noted in the hand-back |
| L6 | Low | The organizer gets pushes for their own edit | Accepted: product call, contract silent; raised to Zeeshan in the hand-back |
| L7 | Low | An `ends_at` extension during a running event is not pushed | Accepted: by contract ("dropped if the event has started"); raised to Zeeshan |
| L8 | Low | Header housekeeping (redundant resolve line; `set local lock_timeout` needs a transaction) | **Fixed** the redundant line; the apply runs as one transaction (begin … commit) |
