# WP-d security review — 2026-12-16

Reviewer: `security-reviewer` agent (static read of `supabase/commons/migrations/20261216150000_wpd_event_pushes.sql` and
`tests/sql/s60_event_pushes.test.sql` with WP-a, WP-c, the invite / notice code and the autoclose job). Verdict:
**0 Critical, 0 High, 1 Medium, 4 Low.** The Medium is fixed; dry run re-run after the fix: `ALL_TESTS_PASSED` (1427 + 1936).

## Checked and sound (reviewer)
No cross-community leakage (one account per user; every recipient query pins the event's / notice's community; WP-c
re-checks at send); withdrawn homes and non-organizers excluded at enqueue and again at send; members can't cause
`jc_events` updates (admin RPCs and the autoclose job only; nothing on `jc_event_entries`); `push_failed` detail holds
kind, event id, event title, SQLSTATE only (no resident data, no message text); `search_path` pinned; all five new
functions in `jc_private`, revoked from every API role (E80), no new public function (callable counts unchanged); cron job
has no input or HTTP surface; quiet-hours helper writes nothing.

## Findings and disposition

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Two residents can page organizers at will through `over_cap` (invite accepted into a full home; not de-duplicated, no rate limit) | **Fixed**: an `over_cap` notice queues `event_todo` only when no other `over_cap` notice was written in that community in the last 6 hours (the notice itself is still written). Test E45. `over_cap` stays in the list per the plan; dropping it is flagged to Zeeshan |
| L1 | Low | No per-person push budget for organizer-driven kinds (time edits every 10 minutes) | Accepted: organizers are trusted code / role holders; the 10-minute hold already coalesces an editing session |
| L2 | Low | `push_fail` overwrites the open notice's detail; concurrent failures can duplicate | Accepted: diagnosis detail only, no leak |
| L3 | Low | Loose uuid guard on `detail.event_id` in the notices trigger | **Fixed**: strict 8-4-4-4-12 pattern |
| L4 | Low | `push_failed` detail.title is organizer text: the App Health renderer must escape it | Carried into `WP-d-shared-changes.md` (the render uses the existing `esc` / `textContent` path, as `noticeHead` does for event titles) |
