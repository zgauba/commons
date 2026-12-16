# WP-d — shared changes (protected / other-lane files, applied by the parent after review)

Lane WP-d edits no protected file. Each entry: file, location, exact before → after, why, proving check.
Apply after `20261216150000_wpd_event_pushes` is live (applied 2026-12-16).

**Status: all 5 approved by Zeeshan 2026-12-16 ("Apply all 5") and applied on the #88 branch** (`feat/wp-d-event-pushes`). Entry 4 was applied with the counts after the follow-up `20261216160000_wpd_drop_over_cap` (73 = 73 files, event_todo for `event_ended` / `autoclose_failed` only).

## 1. App Health: render the `push_failed` notice — `commons/admin/admin.js` (protected) — **Applied**

Location: the two lookup tables above `noticeHead` (lines 325 and 327 on main at `8eff21b`).

Before:
```js
var NOTICE_KINDS = { departure: "y", pin_flag: "y", over_cap: "y", event_ended: "y", autoclose_failed: "y", moderation_spike: "y" };
```
After:
```js
var NOTICE_KINDS = { departure: "y", pin_flag: "y", over_cap: "y", event_ended: "y", autoclose_failed: "y", moderation_spike: "y", push_failed: "y" };
```
Before:
```js
var EVENT_NOTICES = { event_ended: "y", autoclose_failed: "y" };
```
After:
```js
var EVENT_NOTICES = { event_ended: "y", autoclose_failed: "y", push_failed: "y" };
```
Why: WP-d writes a `push_failed` notice (detail `{kind, event_id?, title?, error}`) when a trigger could not queue a push.
Without this, the notice shows the household fallback heading "Home no longer listed" with "Needs a look.". With it, the
heading is the event's title (or "An event", `adm_h_n_event`) through the existing `noticeHead` path, which returns the
title as text for the caller to escape like the other event notices (security review L4), and the body is the sentence
below. Proving check: contract row 10 (App Health screenshots EN + AR with a stubbed `push_failed` notice).

## 2. Strings for item 1 — `commons/assets/strings/admin.js` (protected) — **Applied**

EN, after `    adm_h_n_autoclose_failed: "It couldn't close automatically. Close it from Organizer Tools → Events.",` add:
```js
    adm_h_n_push_failed: "A notification couldn't be queued. Nothing is broken for neighbours; tell the platform owner.",
```
AR, after `    adm_h_n_autoclose_failed: "تعذّر إغلاقها تلقائيًا. أغلقها من أدوات المنظّم ← الفعاليات.",` add:
```js
    adm_h_n_push_failed: "تعذّر إرسال إشعار إلى قائمة الانتظار. لم يتعطل شيء لدى الجيران؛ أبلغ مالك المنصة.",
```

## 3. Remove "Event notifications start soon." — `commons/home/home.js` + `commons/assets/strings/wp.js` (WPG lane's files) — **Applied**

WP-c contract Re-agreed #12 kept this line "until WP-d ships". WP-d is live, so Events pushes now queue for real.
`commons/home/home.js` line 494 (main at `8eff21b`):

Before:
```js
  if (groups.length) body += '<p class="help">' + esc(jcT("wp_starts_soon")) + '</p><div id="pushKinds">' + groups.map(function(g){
```
After:
```js
  if (groups.length) body += '<div id="pushKinds">' + groups.map(function(g){
```
`commons/assets/strings/wp.js`: delete `    wp_starts_soon: "Event notifications start soon.",` (EN, line 16) and
`    wp_starts_soon: "تبدأ إشعارات الفعاليات قريباً.",` (AR, line 52).
`tests/e2e/specs/push.spec.js` (same PR, or CI goes red; code review M1):
- line 109, before `  await expect(page.locator("#pushSec .help")).toHaveText("Event notifications start soon.");`
  → after `  await expect(page.locator("#pushSec p.help:not(#pushState)")).toHaveCount(0);`
- line 178, before `  await expect(page.locator("#pushSec .help")).toHaveText("تبدأ إشعارات الفعاليات قريباً.");`
  → after `  await expect(page.locator("#pushSec p.help:not(#pushState)")).toHaveCount(0);`
  (the selector lines 70 and 73 already use for the states without the line).
Proving check: contract row 13: `grep -rn wp_starts_soon commons` and `grep -rn "start soon" tests/e2e` return nothing;
`push.spec.js` passes; a screenshot of My Home → Account → Notifications shows the kinds without the line.

## 4. Manifest closeout — `docs/architecture.md` (protected) — **Applied**

a. Line 7, `LAST VERIFIED`: before `LAST VERIFIED: 2026-12-16 (**WP-c apply** (2026-12-16, after WP-b #80 merged):` →
after `LAST VERIFIED: 2026-12-16 (**WP-d apply** (2026-12-16): `20261216150000 wpd_event_pushes` applied with its history row (72 = 72 files): triggers `jc_events_push` (AFTER UPDATE on `jc_events`: `event_open`, `event_changed`) and `jc_admin_notices_push` (AFTER INSERT on `jc_admin_notices`: `event_todo` for `over_cap` / `event_ended` / `autoclose_failed`, over_cap at most once per 6 h per community) — the first user triggers in `public`; cron jobs 11 → 12 (`jc-push-starting` `0 * * * *` → `jc_private.push_starting_scan()`, events starting in 90–160 min); quiet hours 22:00–07:00 in `jc_communities.tz` (`jc_private.push_due_at`); notices kind + `push_failed`; `jc_private` push functions 4 → 9 (`push_due_at`, `push_fail`, `push_events_trg`, `push_notices_trg`, `push_starting_scan`, callable by no API role); callable SECURITY DEFINER `jc_` functions unchanged (anon 4, authenticated 176); live suite 1,427 + 1,936; advisors same 5 security categories. **WP-c apply** (2026-12-16, after WP-b #80 merged):`
b. Line 48 (70 → 72 is intentional: WP-c's closeout updated line 7 but not this line): before `- [live] **70 migrations applied, 70 files** (2026-12-15:` → after
`- [live] **72 migrations applied, 72 files** (2026-12-16: + `20261216120000 wpc_push_send` (WP-c) and `20261216150000 wpd_event_pushes` (WP-d: Events push triggers, `jc-push-starting`, `push_failed` notice kind). 2026-12-15:`
c. Line 107, jobs list (replace only this fragment; the text after it, ` **Re-read 2026-11-28: …`, stays as it is): before `` `jc-push-purge` `30 3 * * *` → `jc_push_retention()` (logged `push_purge`).`` → after
`` `jc-push-purge` `30 3 * * *` → `jc_push_retention()` (logged `push_purge`); `jc-push-starting` `0 * * * *` → `jc_private.push_starting_scan()` (WP-d: `event_starting` for events starting in 90–160 min; a scan failure writes a `push_failed` notice to every Events-on community).``
d. After line 106 (the `pg_cron` line), add: `- [live] **Triggers (WP-d, 2026-12-16):** `jc_events_push` on `jc_events` (AFTER UPDATE OF status, signups_open, coming_soon, starts_at, ends_at, archived_at) and `jc_admin_notices_push` on `jc_admin_notices` (AFTER INSERT). Both exception-safe: a failure writes a `push_failed` notice, never blocks the save. Nothing on `jc_event_entries`. Rollback in the migration header.`

## 5. ROADMAP status tick — `docs/plans/ROADMAP.md` (protected), line 32 (build order step 7) — **Applied**

Before: `... **WP-a ✓ applied live 2026-12-15** (`20261216090000 wpa_push_subs`, `docs/plans/WP-a-contract.md`); WP-b next |`
After: `... **WP-a ✓ applied live 2026-12-15** (`20261216090000 wpa_push_subs`, `docs/plans/WP-a-contract.md`); WP-b ✓, WP-c ✓ applied live 2026-12-16; **WP-d ✓ applied live 2026-12-16** (`20261216150000 wpd_event_pushes`, `docs/plans/WP-d-contract.md`): Events kinds queue; device check by Zeeshan pending (contract row 9) |`
(If the parent's WP-c closeout already rewrote this cell, keep its WP-b / WP-c wording and append only the WP-d clause.)
