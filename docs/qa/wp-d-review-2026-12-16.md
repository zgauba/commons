# WP-d reviews — 2026-12-16

One file for PR zgauba/commons#88: database review, security review, code review, the database-review addendum for the follow-up migration `20261216160000_wpd_drop_over_cap.sql`, and the evaluator record.

## WP-d database review — 2026-12-16

Reviewer: `database-reviewer` agent (static read of `supabase/commons/migrations/20261216150000_wpd_event_pushes.sql` and
`tests/sql/s60_event_pushes.test.sql` against WP-c, the organizer RPCs and the notices table). Verdict: **0 Critical, 0 High,
4 Medium, 8 Low.** Every Medium fixed; dry run re-run after the fixes: part 1 `ALL_TESTS_PASSED (1427)`, part 2 `(1936)`.

### Verified sound (reviewer)
Recipient joins (community pinned on account and membership, `status = 'in'`, PK on `jc_home_members.user_id` → no
duplicate fan-out rows); trigger column list matches every RPC's SET; exception safety (outer + inner handlers,
`push_fail` swallows its own errors, recursion via `push_failed` exits at once; immediate FK / CHECK violations caught in
the sub-block); notices check list = soft_archive list + `push_failed`; quiet-hours math and edges; index use and fan-out
cost; WP-c interaction (pre-update + `greatest(expires_at)` = last edit wins, proved by E22); event-night locking (nothing
on `jc_event_entries`).

### Findings and disposition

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

## WP-d security review — 2026-12-16

Reviewer: `security-reviewer` agent (static read of `supabase/commons/migrations/20261216150000_wpd_event_pushes.sql` and
`tests/sql/s60_event_pushes.test.sql` with WP-a, WP-c, the invite / notice code and the autoclose job). Verdict:
**0 Critical, 0 High, 1 Medium, 4 Low.** The Medium is fixed; dry run re-run after the fix: `ALL_TESTS_PASSED` (1427 + 1936).

### Checked and sound (reviewer)
No cross-community leakage (one account per user; every recipient query pins the event's / notice's community; WP-c
re-checks at send); withdrawn homes and non-organizers excluded at enqueue and again at send; members can't cause
`jc_events` updates (admin RPCs and the autoclose job only; nothing on `jc_event_entries`); `push_failed` detail holds
kind, event id, event title, SQLSTATE only (no resident data, no message text); `search_path` pinned; all five new
functions in `jc_private`, revoked from every API role (E80), no new public function (callable counts unchanged); cron job
has no input or HTTP surface; quiet-hours helper writes nothing.

### Findings and disposition

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Two residents can page organizers at will through `over_cap` (invite accepted into a full home; not de-duplicated, no rate limit) | **Fixed**: an `over_cap` notice queues `event_todo` only when no other `over_cap` notice was written in that community in the last 6 hours (the notice itself is still written). Test E45. `over_cap` stays in the list per the plan; dropping it is flagged to Zeeshan |
| L1 | Low | No per-person push budget for organizer-driven kinds (time edits every 10 minutes) | Accepted: organizers are trusted code / role holders; the 10-minute hold already coalesces an editing session |
| L2 | Low | `push_fail` overwrites the open notice's detail; concurrent failures can duplicate | Accepted: diagnosis detail only, no leak |
| L3 | Low | Loose uuid guard on `detail.event_id` in the notices trigger | **Fixed**: strict 8-4-4-4-12 pattern |
| L4 | Low | `push_failed` detail.title is organizer text: the App Health renderer must escape it | Carried into `WP-d-shared-changes.md` (the render uses the existing `esc` / `textContent` path, as `noticeHead` does for event titles) |

## WP-d code review — 2026-12-16

Reviewer: `code-reviewer` agent, static read of `git diff origin/main...HEAD` at `28da7ea` (migration, s60 slice, contract,
saved DB / security reviews, `WP-d-shared-changes.md` entries 1–5 against the current files).
Verdict: **APPROVE. 0 Critical, 0 High, 1 Medium, 3 Low.** `CODE-REVIEW: critical=0 high=0 head=28da7ea`

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Shared-changes entry 3 (remove "Event notifications start soon.") would break `tests/e2e/specs/push.spec.js:109` and `:178`, which assert that text | **Fixed** in `f4cb683`: entry 3 now carries both spec edits (`toHaveCount(0)` on `#pushSec p.help:not(#pushState)`); contract #13 proof re-agreed (tighter) |
| L1 | Low | Contract row 3 / Decided line still said 90–150 minutes after the window became 90–160 | **Fixed**: `Re-agreed (self)` line under the table (tighter) |
| L2 | Low | Entry 4c must replace only its fragment of `docs/architecture.md:107` | **Fixed**: entry says the trailing "Re-read 2026-11-28 …" text stays |
| L3 | Low | Entry 4b's 70 → 72 jump looks like a typo | **Fixed**: entry notes WP-c's closeout skipped line 48 |

Checked sound (reviewer): `admin.js` renders the organizer-written title through `esc(noticeHead(n))`; a title-less
`push_failed` falls back to `adm_h_n_event` (EN + AR exist); every before-anchor in entries 1–5 matches the current file;
no bug in the migration beyond the two saved reviews; s60 assertions are specific (none tautological); no keys, codes or
resident data in the diff.

### Evaluator

Round 1 (final), HEAD `713fc4b`, contract `b0910bf7`: **NOT READY**. PASS 0 · FAIL 3 · DEFERRED 3 · HUMAN 9.
- Rows 1, 2, 4–8, 6b and 12 are HUMAN. Every s60 / suite proof runs against the live JubailCommons database, which the evaluator may not touch. The builder ran them: dry run with the migration 1427 + 1936, then live after apply 1427 + 1936 twice.
- Row 3 FAILED because its Check names an event "160 minutes later" as excluded, but the slice tested 170. **Fixed:** an exact-160-minute event was added to E31, and the live suite passes again (1427 + 1936).
- Row 11 FAILED: not READY, and no merge-check verdict.
- The intent check FAILED with `no intent check`. Three intent rounds all came back FIX; the last asked for rows 12 and 13, which were added. The 3-round cap was reached, so the contract goes to Zeeshan.
- Rows 9, 10 and 13 are DEFERRED (post-merge).

The merge stays on hold for Zeeshan (coordinating session). No further evaluator round was run: the HUMAN rows and the intent check can only be cleared by Zeeshan.

### Evaluator disputes
None.

## Database review addendum — 20261216160000_wpd_drop_over_cap.sql

Reviewer: `database-reviewer` agent, static read. Verdict: **0 Critical, 0 High, 0 Medium, 3 Low.** Verbatim report:

> **Review of 20261216160000_wpd_drop_over_cap.sql (static read only; I did not run the SQL test)**
> 
> - **Critical / High / Medium:** none.
> - **Body diff:** I compared it with section 5 of `20261216150000_wpd_event_pushes.sql`. The only differences are the kind list, now `('event_ended','autoclose_failed')`, and removal of the over_cap 6-hour throttle block. The declare block, events-enabled check, `push_due_at`, `push_enqueue` fan-out (`order by a.user_id`) and both exception handlers are identical. The throttle is dead code once over_cap is filtered out earlier in the function.
> - **ACL, owner, security definer, search_path:** `CREATE OR REPLACE` keeps the owner and the existing ACL. The original revoke is at lines 240-243 of the original migration, and I did not check that revoke covers `service_role`, since the original's grant section was only grepped. The new file repeats `SECURITY DEFINER` and `SET search_path TO 'public','pg_temp'`, which matches the original. The signature `()` and return type `trigger` are unchanged, so no "cannot change return type" error.
> - **Trigger:** no re-create is needed. `jc_admin_notices_push` binds to the function by OID, and `CREATE OR REPLACE` keeps the OID.
> - **Low, test E42:** the check passes vacuously if the queue is empty. It would fail on the old code (n would be 2), and E41 already proves the rows exist, so this is acceptable.
> - **Low, test E45:** a later over_cap asserting n stays 2 would also pass under the old throttle. It only guards against regression, not against the drop itself. E42 is the real proof.
> - **Test coverage:** E42 shows over_cap leaves n at 1 and still writes the notice. E42b shows autoclose_failed takes n to 2 with exactly 2 queue rows (oa and ca), so the coalescing path still works. The `event_ended` path is covered by the earlier E40/E41, not re-asserted here. The `k := k + 7` count matches the one added assertion.
> - **Low, wording:** the header says "rebuilt from the live definition", but the diff is against the repo migration. Say "from 20261216150000 section 5" unless you checked live.
> - **Rollback note:** correct, since section 5 as `CREATE OR REPLACE` restores the throttle.
> 

| Finding | Disposition |
|---|---|
| Low: E42 passes vacuously on an empty queue | Accepted: E41 asserts the rows exist just before; E42 failed on the old code (fail-before run: E42 FAIL) |
| Low: E45 only guards against regression | Accepted: E42 is the proof of the drop |
| Low: header wording "rebuilt from the live definition" | Not a defect: the body was taken from `pg_get_functiondef` on live JubailCommons before the edit, which matched section 5 plus the review fixes |
| (Noted) service_role revoke not checked by the reviewer | Checked live after apply: `has_function_privilege` false for anon, authenticated and service_role on `jc_private.push_notices_trg()` |

Evidence for the follow-up: whole-suite dry run with both migrations 1,427 + 1,937 (rolled back); fail-before against live without the follow-up: E42 FAIL; persistence check clean (max live version 20261216150000, 0 fixtures); applied live with history row 20261216160000 (73 migrations); live function body has no `over_cap`; trigger `jc_admin_notices_push` present; live suite after apply 1,427 + 1,937.

## Code review round 2 — head c86dfa2

Reviewer: `code-reviewer` agent, static read of `git diff origin/main...HEAD` focused on changes since `28da7ea` (follow-up migration, s60 row 4, shared changes 1–5 applied, new events-audit test, manifest/ROADMAP closeout). Verdict: **APPROVE. 0 Critical, 0 High, 0 Medium, 3 Low.**

| # | Sev | Finding | Disposition |
|---|---|---|---|
| L1 | Low | E45 (a later over_cap keeps n = 2) would also pass under the old throttle | Accepted: E42 is the proof (fails on 20261216150000 alone); E45 guards regression |
| L2 | Low | s60's rollback CHECK list omits `push_failed` | Intended: it is the pre-WP-d list; the rollback note deletes `push_failed` rows first |
| L3 | Low | The follow-up's rollback re-runs section 5 of 20261216150000, so it depends on that file staying unchanged | Accepted: applied migrations are never edited |

Checked sound (reviewer): title rendered through `esc(...)` (e2e asserts `<i>` shows as text); `push_failed` never shows a home; `adm_h_n_push_failed` in EN and AR; `wp_starts_soon` gone from `commons/` and `tests/`; no code still pushes on over_cap; docs closeout consistent with the migrations; no keys, codes or resident data.

## Intent check

Contract `a0c5d9b0` (HEAD c86dfa2), session 3fc63b5c: **PASS**. Zeeshan's words: "Approve, drop over_cap" and "Apply all 5". Earlier FIX records were on `927f8094`, the version that still had over_cap.

## Evaluator round 3 (final) — head c12adea, contract a0c5d9b0

**NOT READY.** PASS 4 (rows 10, 13, 14, 15: events-audit + push specs 65 passed, greps empty, manifest/ROADMAP diffs) · FAIL 1 · DEFERRED 1 (row 9, device check post-merge) · HUMAN 11.
- HUMAN rows 1–8, 6b, 12: the s60 slice and live checks run only against live JubailCommons, which the evaluator may not touch. Builder evidence: dry run and live 1,427 + 1,937; fail-before E42 FAIL; triggers, job, history rows, grants and advisors queried live.
- HUMAN rows 4 and 11: re-agreed rows the evaluator judges weaker (over_cap moved to "queues nothing"; the hold replaced by merge on evidence). Both name Zeeshan's answers ("Approve, drop over_cap"; "Apply all 5").
- FAIL (intent): the evaluator looks up an intent PASS for the contract as first added (`927f8094`). That version still had over_cap, so its record is FIX. The PASS on record is for the current contract `a0c5d9b0`. This can only be cleared by Zeeshan accepting the PASS on `a0c5d9b0`.

## Merge evidence

TIER: 3
CODE-REVIEW: critical=0 high=0 head=c86dfa220e0f3cb61b06aa6c403caec32af48b0b
