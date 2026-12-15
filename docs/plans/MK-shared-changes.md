# MK — shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: final 2026-12-14 (all decisions by Zeeshan, see MK-plan.md §0). For Zeeshan to review at integration; applied one lane at a time.
Line numbers are from `main` at
`ea6b7a7`; re-find each by its text at integration.

**Done without a shared change** (MK's own blocks / files):
- `commons/assets/strings/mk.js` (owned by the lane): **every** new MK key, EN in the first object, AR twin in the
  second — module names, card text, tabs, forms, disclosures, contact lines, errors, loan states, log labels.
- `commons/assets/nav.js` MK block in `JC_DEST`: two destinations, each gated by its own flag (decided by Zeeshan 2026-12-14: two bar destinations):
  `{ key: "marketplace", path: "marketplace/", icon: "marketplace", label: "module_marketplace", auto: true, module: "marketplace", page: true }`
  and `{ key: "borrow", path: "marketplace/?tab=borrow", icon: "borrow", label: "module_borrow", auto: true, module: "borrow", page: true }`.
  `jcDestOk` / `jcShell` already handle one module per destination, so no existing line changes.
- `commons/admin/admin.js` MK functions block: `Object.assign(LOG_KEYS, { market_hide: "y", market_unhide: "y",
  market_remove: "y", market_dismiss: "y" })` (runs after `LOG_KEYS` is defined). No `ADM_TABS` / `VIEWS` entry under
  the decision (moderation on the Marketplace page).
- `tests/e2e/specs/backends.js` MK block: `marketBackend` + its own `Object.assign(module.exports, { … })` line.
- Not protected, edited directly in MK PRs: new `commons/marketplace/*`; `commons/assets/icons.js` (+ `marketplace`,
  `borrow` icons); `commons/assets/blocks.js` (+ `jcWaPhone`, `jcWaChatHref`); `commons/cats/report.js` +
  `commons/cats/reports.js` (call the extracted helpers — design §10 "2nd use"); new specs.

---

## A. Changes to existing lines of protected files

### A1 — `commons/assets/api.js` lines 48–49: section name / title maps (no MK block in api.js) · MK-b (+ `borrow` in MK-d, A8)
**Approved by Zeeshan 2026-12-15** (question tool, "Accept + merge" on #59 / #60).
Before:
```js
var JC_MOD_NAME  = { events: "module_events", bookings: "module_bookings", pets: "feat_pets",   cats: "feat_cats",   community: "module_community" };
var JC_MOD_TITLE = { events: "ev_title",      bookings: "module_bookings", pets: "module_pets", cats: "module_cats", community: "module_community" };
```
After (MK-b):
```js
var JC_MOD_NAME  = { events: "module_events", bookings: "module_bookings", pets: "feat_pets",   cats: "feat_cats",   community: "module_community", marketplace: "module_marketplace" };
var JC_MOD_TITLE = { events: "ev_title",      bookings: "module_bookings", pets: "module_pets", cats: "module_cats", community: "module_community", marketplace: "module_marketplace" };
```
Why: bar label (`jcDestLabel`), page / tab titles, Modules and Section names screens and the log go through `jcModName`
/ `jcModTitle`; without the entry RM renames are ignored. The keys themselves live in `strings/mk.js`.
Conflict note: R6 may touch these lines — merge, don't replace.
Proof: `marketplace.spec.js` "a renamed Marketplace uses its own name"; `section-names.spec.js`.

### A2 — `commons/assets/landing.js`: Commons home cards + the Marketplace notice (no marker block in landing.js) · MK-b (+ Borrow in MK-d)
**Approved by Zeeshan 2026-12-15** (question tool, "Accept + merge" on #59 / #60).
Three edits in one place, because they touch the same lines. Pattern copied from the Pets card's alert lines
(`petAlertsHtml` / `loadPetAlerts`, R5b-2b-2a): one read per hub visit, only while a flag is on, unreadable → no line,
never an error on the hub; the amber `b.hubout` look inside `.hubalerts` (already styled in the hub CSS, no new CSS).

**(a) `moduleCard`, lines 47–48.** Before:
```js
    (key === "pets" && enabled ? petAlertsHtml() : '') +
    (enabled ? '<a class="go" href="' + esc(key) + '/">' + esc(jcT("cta_" + key)) + '</a>'
```
After:
```js
    (key === "pets" && enabled ? petAlertsHtml() : '') +
    ((key === "marketplace" || key === "borrow") && enabled ? mkNoteHtml(key) : '') +                /* MK (D9, A6) */
    (enabled ? '<a class="go" href="' + esc(key === "borrow" ? "marketplace/?tab=borrow" : key + "/") + '">' + esc(jcT("cta_" + key)) + '</a>'
```

**(b) New lines after `loadPetAlerts` (after line 176)** — additions, but outside any marker block, so listed here:
```js
/* MK (D9, A6): one line inside the Marketplace card for Buy & Sell cards ("2 Marketplace listings need a look") and one
   inside the Borrow card for Borrow cards ("1 Borrow item needs a look"), when jc_market_for_me returns any card for
   this resident in that area. Each links to Marketplace → Mine, where the cards are. One read per hub visit, only while
   either flag is on. Commons home v2 replaces this with its "For you" card (same RPC). Unreadable → no line. */
var mkNote = null, mkNoteAsked = false;
function mkNoteCount(area){
  var a = mkNote && mkNote[area];
  return a && typeof a === "object" ? Object.keys(a).reduce(function(n, k){ return n + (Array.isArray(a[k]) ? a[k].length : 0); }, 0) : 0;
}
function mkNoteHtml(key){
  var area = key === "borrow" ? "borrow" : "sell", n = mkNoteCount(area);
  if (!n) return '';
  return '<div class="hubalerts" id="hubMk-' + area + '"><a class="hubout" href="marketplace/?tab=mine">' +
    esc(jcFmt(n === 1 ? "hub_mk_note_" + area + "_1" : "hub_mk_note_" + area + "_n", { n: n })) + '</a></div>';
}
function loadMkNote(){
  if (mkNoteAsked) return;
  mkNoteAsked = true;
  rpc("jc_market_for_me").then(function(d){
    if (!d || typeof d !== "object") return;
    mkNote = d;
    if (mode === "hub") renderHub();
  }, function(){ mkNoteAsked = false; });
}
```
(Strings `hub_mk_note_sell_1` / `_sell_n` / `_borrow_1` / `_borrow_n` go in `strings/mk.js`.)

**(c) `renderHub`, lines 180–185.** Before:
```js
  /* CC-1: Cats is a programme, not every community's: its card shows only while it is switched on (no "coming soon") */
  var keys = ["events", "bookings", "pets"].concat(mods.cats && mods.cats.enabled === true ? ["cats"] : []).concat(["community"]);
  el("cards").innerHTML = keys.map(function(k){
    return moduleCard(k, !!(mods[k] && mods[k].enabled));
  }).join("");
  if (mods.pets && mods.pets.enabled === true) loadPetAlerts();
```
After:
```js
  /* CC-1: Cats is a programme, not every community's: its card shows only while it is switched on (no "coming soon").
     MK: Marketplace (Buy & Sell) and Borrow likewise show only while each is on */
  var on = function(k){ return !!(mods[k] && mods[k].enabled === true); };
  var keys = ["events", "bookings", "pets"].concat(on("cats") ? ["cats"] : [])
    .concat(on("marketplace") ? ["marketplace"] : []).concat(on("borrow") ? ["borrow"] : []).concat(["community"]);
  el("cards").innerHTML = keys.map(function(k){
    return moduleCard(k, !!(mods[k] && mods[k].enabled));
  }).join("");
  if (mods.pets && mods.pets.enabled === true) loadPetAlerts();
  if (on("marketplace") || on("borrow")) loadMkNote();
```
Why: the home card is how residents find a module; Borrow lives on the Marketplace page (`?tab=borrow`), so its card
needs that href; and D9 asks for the check-in / ended message "on the homepage" — until HV2 (built last) this one line
is the homepage part, the cards themselves are in Mine. MK-b ships the `borrow` parts inert (the flag can't be on until
MK-d's switch exists). HV2 later rebuilds this file (and gives Borrow its own tile, D2). Keys
`module_marketplace_desc`, `cta_marketplace`, `module_borrow_desc`, `cta_borrow` go in `strings/mk.js`.
Proof: `marketplace.spec.js` "the section shows only while it is on"; `landing.spec.js` + "Marketplace notice on the
home" (a Buy & Sell line shown with 2 sell cards and no Borrow line, absent with none, absent and no `jc_market_for_me` call while both flags are off,
links to `marketplace/?tab=mine`); `marketplace-borrow.spec.js` "Borrow alone"; existing `landing.spec.js` cases pass.

### A3 — `commons/assets/nav.js` lines 42–44 and 50: comment + role name uses the section name · MK-b
**Approved by Zeeshan 2026-12-15** (question tool, "Accept + merge" on #59 / #60).
Before (comment):
```js
/* Cats roles (CC-1: coordinators 'cats', volunteers 'cats_vol') work on the Cats page only: they never show
   Organizer Tools (plan CC Step 2 item 2). Marketplace (AG-1) has nothing to run until MK. Display only — the
   server gates every call. */
```
After:
```js
/* Cats roles (CC-1: coordinators 'cats', volunteers 'cats_vol') work on the Cats page only: they never show
   Organizer Tools (plan CC Step 2 item 2). Marketplace admins (AG-1) likewise moderate Buy & Sell and Borrow on the
   Marketplace page's Reports tab (MK). Display only — the server gates every call. */
```
Before (line 50):
```js
  return s === "bookings" || s === "pets" ? jcFmt("adm_ad_scope_mod", { m: jcModName(s) }) : jcT("adm_ad_scope_" + s);   /* RM-ok */
```
After:
```js
  return s === "bookings" || s === "pets" || s === "marketplace" ? jcFmt("adm_ad_scope_mod", { m: jcModName(s) }) : jcT("adm_ad_scope_" + s);   /* RM-ok */
```
Why: a renamed Marketplace shows "⟨name⟩ admins" on the Admins screen and the Commons-home role notice, like Pets /
Bookings; unrenamed it still reads "Marketplace admins". `JC_NOT_ORGANIZER` unchanged (decided by Zeeshan 2026-12-14: moderation on the Marketplace page).
Proof: `admin-admins.spec.js` (text unchanged); `marketplace.spec.js` renamed case.

### A4 — `commons/admin/admin.js` lines 83–91: Marketplace admins listed while either module is on · MK-c
**Approved by Zeeshan 2026-12-15** (question tool, "Accept + merge" on #59 / #60).
Before:
```js
/* AG-1: Marketplace admins exist before the Marketplace does (MK): listed only once someone holds it or a link is open */
var AD_LATER = ["marketplace"];
function adScopes(){ return AD_SCOPES.concat(AD_LATER, AD_CATS); }
function adShown(s){
  if (!ad[s]) return false;
  var held = ad[s].admins.length > 0 || ad[s].links.length > 0;
  if (AD_LATER.indexOf(s) >= 0) return held;
  if (AD_CATS.indexOf(s) < 0) return true;
  return jcModuleOn(cfg, "cats") || held;
}
```
After:
```js
/* AG-1 + MK: Marketplace admins (Buy & Sell and Borrow) are listed while either is on — or while anyone holds the role /
   a link is open, so switching both off never leaves a role that can't be removed (the Cats rule, CC-1 review M2) */
var AD_LATER = ["marketplace"];
function adScopes(){ return AD_SCOPES.concat(AD_LATER, AD_CATS); }
function adShown(s){
  if (!ad[s]) return false;
  var held = ad[s].admins.length > 0 || ad[s].links.length > 0;
  if (AD_LATER.indexOf(s) >= 0) return jcModuleOn(cfg, "marketplace") || jcModuleOn(cfg, "borrow") || held;
  if (AD_CATS.indexOf(s) < 0) return true;
  return jcModuleOn(cfg, "cats") || held;
}
```
Why: once the module exists an admin must see the level to appoint the first Marketplace admin.
Proof: `admin-admins.spec.js` + "Marketplace admins show while Marketplace or Borrow is on"; the comment "the
Marketplace doesn't exist yet" at `admin-admins.spec.js:524` is reworded in the same PR (test file, not protected).

### A5 — `commons/assets/strings/admin.js` line 38 (EN) and line 440 (AR): what the role can do · MK-c
**Approved by Zeeshan 2026-12-15** (question tool, "Accept + merge" on #59 / #60).
Before (EN): `    adm_ad_can_marketplace: "Marketplace: nothing to run yet. The role starts working when the Marketplace opens. No Organizer Tools.",`
After (EN): `    adm_ad_can_marketplace: "Marketplace and Borrow: hide, show again or remove reported listings, on the Marketplace page. No Organizer Tools.",`
Before (AR): `    adm_ad_can_marketplace: "السوق: لا شيء لإدارته بعد. يبدأ هذا الدور عمله عند إطلاق السوق. بلا أدوات المنظمين.",`
After (AR, draft): `    adm_ad_can_marketplace: "السوق والاستعارة: إخفاء الإعلانات المُبلّغ عنها أو إظهارها مجدداً أو حذفها، من صفحة السوق. بلا أدوات المنظمين.",`
Why: the old line says the role does nothing. `strings/admin.js` is protected, so this can't go in `mk.js`
(redefining the key in `mk.js` would silently win by load order — not done).
Proof: `admin-admins.spec.js` Add an Admin text; `strings-parity.spec.js`.

### A6 — NOT NEEDED (Zeeshan chose moderation on the Marketplace page); kept for the record: `commons/assets/nav.js` line 45
Before: `var JC_NOT_ORGANIZER = ["cats", "cats_vol", "marketplace"];` → After: `var JC_NOT_ORGANIZER = ["cats", "cats_vol"];`
Side effect: `ADM_TABS` shows the Community tab to every admin (`show: function(){ return true; }`), which would need a
role check too — a second shared change. **Not applied under the default.**
Proof (if applied): `shell.spec.js` organizer bar + a Marketplace-admin case.

### A7 — `commons/admin/admin.js` lines 1347, 1350–1352, 1401: scope names, Section names, Modules · MK-c (+ `borrow` in MK-d, A8)
**Approved by Zeeshan 2026-12-15** (question tool, "Accept + merge" on #59 / #60).
Before:
```js
function scopeName(s){ return s === "events" || s === "bookings" || s === "pets" ? jcModName(s) : jcT("scope_" + s); }   /* RM-ok */
```
After:
```js
function scopeName(s){ return s === "events" || s === "bookings" || s === "pets" || s === "marketplace" ? jcModName(s) : jcT("scope_" + s); }   /* RM-ok */
```
Before:
```js
var MN_KEYS = ["events", "bookings", "pets", "community"];
/* CC-1: Cats can be renamed while it is switched on */
function mnKeys(){ return jcModuleOn(cfg, "cats") ? ["events", "bookings", "pets", "cats", "community"] : MN_KEYS; }
```
After:
```js
var MN_KEYS = ["events", "bookings", "pets", "community"];
/* CC-1: Cats can be renamed while it is switched on; MK: so can Marketplace and Borrow */
function mnKeys(){
  var k = ["events", "bookings", "pets"].concat(["cats", "marketplace", "borrow"].filter(function(m){ return jcModuleOn(cfg, m); }));
  return k.length === 3 ? MN_KEYS : k.concat(["community"]);
}
```
Before:
```js
var MD_KEYS = ["events", "bookings", "pets", "cats"];   /* the switchable sections (AM-1a jc_admin_module_set) */
```
After (MK-c; `"borrow"` added by MK-d, A8):
```js
var MD_KEYS = ["events", "bookings", "pets", "cats", "marketplace"];   /* the switchable sections (AM-1a jc_admin_module_set; MK) */
```
Why: community admins switch (kill switch) and rename the modules. `MD_KEYS` also decides when a `module_set` log row
is shown in words: `modules.spec.js` "an odd module_set log entry falls back to words" uses `module: "marketplace"` with
`on: "yes"`; it still falls back (`typeof t.on === "boolean"` fails), but its module is changed to `"directory"` in the
same PR so the test keeps meaning "unknown module".
Conflict note: R6 may add `community` to `MD_KEYS` — merge both.
Proof: `modules.spec.js` + "Marketplace on / off"; `section-names.spec.js` + a Marketplace case.

### A8 — Borrow's own platform lines · MK-d
- `api.js` 48–49 (after A1): append `, borrow: "module_borrow"` to `JC_MOD_NAME` and `JC_MOD_TITLE`.
- `admin.js` `MD_KEYS` (after A7): `["events", "bookings", "pets", "cats", "marketplace", "borrow"]`.
- `mnKeys` already includes `borrow` from A7 (filtered by its flag), so no further change.
Why: the `borrow` switch and section name (D2). Proof: `modules.spec.js` "Borrow on / off", `section-names.spec.js`
Borrow case, `marketplace-borrow.spec.js` "Borrow alone".
**Approved by Zeeshan 2026-12-15** ("Accept all" on #61, relayed by the coordinator). Applied on `feat/mk-d-borrow`
exactly as written above (api.js lines 48–49 gain `, borrow: "module_borrow"`; admin.js `MD_KEYS` gains `"borrow"`).
Not a shared change (MK block addition): the `borrow` destination in `nav.js` `JC_DEST`, as listed at the top.
Not needed after all: a `landing.js` change. My Borrowed's lists come back under a separate `jc_market_for_me` key
(`borrowing`), so A2's `mkNoteCount("borrow")` still counts only the "needs a look" cards.
Proof (as run): `modules.spec.js` "Borrow on / off …", `section-names.spec.js` "Section Names lists Borrow only while it
is on …", `marketplace-borrow.spec.js` "only Borrow on …" and "the Borrow home card carries its own line …".

### A9 — `docs/plans/ROADMAP.md` (MK section) and `docs/architecture.md` (closeout)
**Applied at integration, #INTEG**: ROADMAP heading ✅ DONE with #55 / #59 / #60 / #61 / #62 and D1–D8 one line each ("Wanted" and the D6 copy were already in); architecture.md: Marketplace / Borrow `[live]` + `[repo]` bullets, modules line, callable count, LAST VERIFIED re-query. A1–A5, A7, A8 were applied on their MK PRs; A6 stays not applied (moderation on the Marketplace page).
- ROADMAP: MK heading status "MK-a / b / c / d ✓ (#…)"; the 2026-12-14 decisions D1–D8 and the Q answers as one line
  each; "Wanted posts" moved to after launch; the "Commons isn't part of the deal" line replaced by the D6 copy.
- architecture.md: LAST VERIFIED entries for the MK-a and MK-d applies (tables, function counts, cron
  `jc-market-purge`, `jc_pet_photos.listing_id`, `marketplace` and `borrow` off for `jubail`), plus module / table / cron
  rows. Written by `/manifest` at integration.

### Not needed (checked)
- `commons/assets/strings.js` (core) and other module packs: no new key there; only A5 changes an existing key.
- `app.css`, `tokens.css`, `admin.css`: none expected (amber lines use the shared `.notice.warn`).
- `tests/e2e/specs/stub.js`: `CONFIG.modules` has no `marketplace` / `borrow`; `marketBackend` passes its own config,
  as `petsBackend` does. If that proves impossible, a one-line `CONFIG` addition comes here first.
- `nav.js` `jcDestOk` / `jcDestLabel` / `jcShell`: unchanged — two single-module destinations (decided by Zeeshan 2026-12-14: two bar destinations). If it
  prefers one bar button for both, `jcDestOk` needs an "any of these modules" rule: a shared change written up then.
- R6 links Borrow from its Info tab: that's R6's file; MK only guarantees the URL `marketplace/?tab=borrow`.

---

## B. Shared database objects (not protected files, but replaced by more than one lane or PR)

The integrator starts every replaced body from **live** `pg_get_functiondef` / the live constraint at apply time, never
from a branch copy, so an earlier apply is never silently undone (premortem #1).

| Object | Last replaced by | MK adds | Also touched by |
|---|---|---|---|
| `jc_admin_module_set` allow-list | `20261211120000_am1a_module_switch` | `marketplace` (MK-a), `borrow` (MK-d) | **R6** (`community`) — certain per the AM-1a header |
| `jc_admin_module_label_set` allow-list + built-ins | `20261118100000_cc1_cats_foundation` | `marketplace` + `Marketplace` / `Market` / `السوق` (MK-a); `borrow` + `Borrow` / `Lending` / `استعارة` (MK-d) | R6 unlikely (`community` already there) |
| `jc_hits_page_check` | `20261118100000_cc1_cats_foundation` | `marketplace` (one page for both) | R6 unlikely |
| `jc_pet_photos_owner` CHECK (+ `listing_id`, FK, index) | `20261118180000_cc3_cat_register` | 4th owner (MK-a) | PV2 only if it adds photo owners (not in its spec) |
| `jc_private.pet_photo_can_read` / `_can_write` | `20261120140000_cc7d_strays_off` | listing branch (MK-a), kind-aware flag (MK-d) | PV2 if it changes pet photo rules |
| `jc_maintenance_log_job_check` + `jc_maintenance_status` | `20261110090000_r5a_pets` | `market_purge` (MK-a) | any lane adding a nightly job |
| `s45_module_switch.test.sql` MS11 (`marketplace` refused today, line 140) | AM-1a | `marketplace` (MK-a) and `borrow` (MK-d) become accepted; new MS rows | **R6** flips `community` on the same line |

Order rule: whichever of MK-a / MK-d / R6 integrates later rebases its `jc_admin_module_set` and `s45` change on the
live body and keeps every key (`community`, `marketplace`, `borrow`); all three keys' `s45` rows run in that dry run.
