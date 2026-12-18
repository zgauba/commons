# MET — shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-17 (planning half). For Zeeshan to review at integration; applied one lane at a time.
**A1–A5 applied in the MET-b integration PR (`feat/met-b-integrate`, 2026-12-18), in the real lines; the MET marker-block replacements are deleted.** **Approved by Zeeshan 2026-12-18:** A1–A5. At integration, put them into the real lines as written below (edit `jcHit`,
`jcState`, the Organizer Tools row list and the `stub.js` defaults in place), then delete the end-of-file replacements in the
MET marker blocks (`jcHit = …`, `jcStateBeforeMet`, `admCommunityHtmlBeforeMet` + its markup-string `replace`, the
document click handler). Why: the A4 search for the Access button's markup fails silently if that markup changes.
A6–A8 are already on `main` (no action).
Line numbers are from `main` at `cf52bdd`; re-find each by its text at integration. MET has **no marker block in any
protected file** (the batch-2 markers PR #94 predates MET), so every protected-file change is listed here.

**Done without a shared change** (MET's own files, not protected):
- MET-a: `supabase/commons/migrations/20261217140000_met_a_metrics.sql`, `tests/sql/s6x_met_*.test.sql`, the
  `tests/sql/00_grants` allowlist lines for the new functions (`jc_active_mark`, `jc_hit_v2` anon,
  `jc_join_source_note`, `jc_platform_metrics`; `jc_metrics_run` callable by no API role), and the N01 count change in
  `tests/sql/s6_snapshots.test.sql` (7 → 12 rows; the slice is not protected).
- MET-b: new `commons/admin/metrics/index.html` + `metrics.js`; new pack `commons/assets/strings/met.js` (EN + AR);
  `commons/account/account.js` (after a successful `jc_join`, call `jc_join_source_note` once with the source);
  `<script src="…/assets/strings/met.js">` added after `h26.js` in every page's `index.html` (packs load on every page);
  new `tests/e2e/specs/metrics.spec.js` + `metrics-backend.js` (own fixtures file, like `market-backend.js`).

---

## A. Changes to protected files

### A1 — `commons/assets/api.js` ~line 400, `jcHit`: send the installed flag (MET-b)
**Status 2026-12-18 (MET-b): A1: done in the MET block of `api.js`, no shared change needed. `jcHit` is reassigned there (a later assignment of the same name, nothing above it edited) to call `jc_hit_v2` with `p_installed: jcStandalone()`. The before → after text below is kept for the record; if Zeeshan prefers the edit in place, apply it and delete the reassignment.**
Before:
```js
function jcHit(page){
  try { jcAnon("jc_hit", { p_community: jcCommunity(), p_page: page }, true).catch(function(){}); } catch(e){}
}
```
After:
```js
function jcHit(page){
  try { jcAnon("jc_hit_v2", { p_community: jcCommunity(), p_page: page, p_installed: jcStandalone() }, true).catch(function(){}); } catch(e){}
}
```
Why: installed vs browser for the funnel, anonymous (row 9). `jc_hit` stays live for cached pages.
Proof: `metrics.spec.js` (standalone emulation → `p_installed: true`); every module spec that checks its hit.

### A2 — `commons/assets/api.js`, `jcState` member branch (~line 250): mark the day (MET-b)
**Status 2026-12-18 (MET-b): A2: done in the MET block of `api.js`, no shared change needed. `jcState` is wrapped there (the original is kept and called; a member result triggers `jcActiveMark()`); the one-call-a-day guard is `localStorage` `jc_active_day` plus a per-page flag. The in-place edit below is the alternative.**
Before:
```js
    return rpc("jc_me_get").then(function(me){
      JC_ME = me;
```
After:
```js
    return rpc("jc_me_get").then(function(me){
      JC_ME = me;
      jcActiveMark();                                   /* MET: once per device per Dubai day, fire-and-forget */
```
Plus a new function added next to `jcHit`:
```js
/* MET (Option A, Zeeshan 2026-12-17): "this account was active today" — date only, once per device per
   Asia/Dubai day. Never awaited; a failure never touches the page. */
function jcActiveMark(){
  try {
    var day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
    if (localStorage.getItem("jc_active_day") === day) return;
    rpc("jc_active_mark").then(function(){ try { localStorage.setItem("jc_active_day", day); } catch(e){} }, function(){});
  } catch(e){}
}
```
Why: row 9 (one call a day, a 500 never breaks the page). Proof: `metrics.spec.js`.

### A3 — `commons/assets/api.js`, top level after `JC_FIRST_PAGE` (~line 129): remember a WhatsApp link (MET-b)
**Status 2026-12-18 (MET-b): A3: done in the MET block of `api.js`, no shared change needed (the `?s=wa` line is an addition; it runs when `api.js` loads, which is as early as the original position for every page).**
Added lines (outside any block, so listed here):
```js
/* MET growth source: a link shared on WhatsApp carries ?s=wa; first touch only, read once at join (account.js). */
(function(){ try { if (/[?&]s=wa(&|$)/.test(location.search) && !localStorage.getItem("jc_src")) localStorage.setItem("jc_src", "whatsapp"); } catch(e){} })();
```
Why: row 10. Proof: `metrics.spec.js` (`/?s=wa` → join → `whatsapp`).

### A4 — `commons/admin/admin.js` ~line 582, Organizer Tools home rows: owner-only entry (MET-b)
**Status 2026-12-18 (MET-b): A4: done in the MET block of `admin.js`, no shared change needed. `admCommunityHtml` is wrapped there (the owner gets one extra `setRow("metOpen", …)` before Your Access), the Organizer Tools tab table entry is pointed at the wrapper, and one delegated click handler on `#metOpen` opens `metrics/`. The in-place edit below is the alternative.**
Before:
```js
  if (owner) rows.push(setRow("fbOpen", jcT("adm_fb_title"),
    fb && fb.unread ? jcFmt("adm_fb_unread", { n: fb.unread }) : jcT("adm_row_fb_d"), !!(fb && fb.unread)));
```
After (one row added after it, and its tap handler beside the `fbOpen` handler):
```js
  if (owner) rows.push(setRow("fbOpen", jcT("adm_fb_title"),
    fb && fb.unread ? jcFmt("adm_fb_unread", { n: fb.unread }) : jcT("adm_row_fb_d"), !!(fb && fb.unread)));
  if (owner) rows.push(setRow("metOpen", jcT("met_open"), jcT("met_row_d")));              /* MET */
```
```js
  on("metOpen", function(){ location.href = "metrics/"; });                                 /* MET */
```
Why: row 11 (owner sees the row, a community admin doesn't). Proof: `metrics.spec.js`, `admin.spec.js` unchanged.

### A5 — `tests/e2e/specs/stub.js` ~line 76, default anon/authenticated handlers (MET-b)
**Status 2026-12-18 (MET-b): A5: done in the MET block of `stub.js`, no shared change needed. `stubBackend` is wrapped there so every spec gets quiet defaults for `jc_hit_v2`, `jc_active_mark` and `jc_join_source_note` (a spec's own handler still wins). Existing specs that named `jc_hit` now name `jc_hit_v2` (not protected files).**
Add beside `jc_hit`:
```js
    jc_hit_v2: () => ({ status: 204, body: null }),
    jc_active_mark: () => ({ status: 204, body: null }),
    jc_join_source_note: () => ({ status: 204, body: null }),
```
Why: every existing spec now sends these; without defaults they hit the unstubbed path. Proof: full e2e suite.

### A6 — `docs/plans/PARALLEL-lanes.md`, "Lanes (batch 2)" table: add the MET row
```md
| MET | Platform metrics (investor-grade, first-party): daily activity record (Option A), cohorts, funnel, sources, module snapshots, owner Platform metrics page (ROADMAP "Platform metrics") | `feat/met-*` | `20261217140000` |
```
And under the table: "MET has no marker blocks: its protected-file changes are all in `MET-shared-changes.md`.
Browser-test lane: runs its specs only when fewer than two other browser lanes are running."

### A7 — `docs/plans/ROADMAP.md`, "Platform metrics" entry + R8 legal pack
- The entry gets: "Option A chosen by Zeeshan 2026-12-17; plan `docs/plans/MET-contract.md` (MET-a database, MET-b
  app)". The "**Zeeshan to decide**" text is replaced by that decision.
- The R8 Privacy Policy item gets: "add the three MET paragraphs (activity record, visit counts, how you found
  Commons) from `docs/plans/MET-contract.md`".
- Launch checklist: "launch messages link to `commons.ae/?s=wa`".
- Parked (MET-a database review L6): `jc_snapshots` grows 12 rows per community per hour and is never purged; add a
  retention rule (for example, keep hourly rows 90 days, then one row per day) before it matters.

### A8 — `docs/architecture.md` (at integration, after the live apply)
Jobs 12 → 13 (`jc-metrics-nightly` `20 20 * * *`), tables + `jc_activity_days`, `jc_metrics_daily`,
`jc_metrics_cohorts`, `jc_metrics_funnel`, `jc_join_sources`; `jc_hits.mode`; anon callable 4 → 5 (`jc_hit_v2`);
authenticated + `jc_active_mark`, `jc_join_source_note`, `jc_platform_metrics`; snapshot modules 7 → 12;
`jc_maintenance_status` + `metrics`; `jc_communities.metrics_exclude`.
