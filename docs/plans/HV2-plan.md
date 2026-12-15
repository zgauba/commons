# HV2 — Commons home v2 (plan)

Status: **plan only** (2026-12-14). No app code, no migration written yet. Per-PR contracts (`HV2a-contract.md` …) are
written at build time, one per PR. Lane rules: `docs/plans/PARALLEL-lanes.md`. Changes to existing lines of protected
files: `docs/plans/HV2-shared-changes.md`.

Approved screen: the clickable mockup on branch `feat/hv2-mockup`, `docs/design/mockups/home-v2/index.html` (Zeeshan
"loves" it, 2026-12-14), plus the Commons-home "For you" preview in the Marketplace mockup (`feat/mk-mockup`,
`docs/design/mockups/marketplace/index.html`).

---

## 0. Decisions of record

| # | Decision | By |
|---|---|---|
| H1 | **Bottom bar A** (today's): no fixed Commons icon; Commons stays one of the chosen buttons. `nav.js` is not touched. | Zeeshan, 2026-12-14 |
| H2 | **Tiles show a fixed description**, not live counts (the mockup's "Description" setting, not "Live Line"). | Zeeshan, 2026-12-14 |
| H3 | **The stray-reports to-do is also shown to Cats coordinators and volunteers** (`cats`, `cats_vol`), not only organizers; it opens Cats → Reports. | Zeeshan, 2026-12-14 |
| H4 | **"What You Can Do Here" is always shown**, below the tiles. | Zeeshan, 2026-12-14 |
| H5 | **"For you": at most 4 cards, ordered missing → to-do → deadline → booking**, with a friendly card when empty. | Zeeshan, 2026-12-14 |
| A6 | **Separate Marketplace and Borrow tiles**, each shown only while its own switch (`marketplace`, `borrow`) is on. | Zeeshan, 2026-12-14 |
| H6 | "For you" also carries the **Marketplace cards** from MK's `jc_market_for_me`: seller 15-day check-ins, ended listings, borrow return reminders (1 day before + overdue), lender's pending requests. It **replaces MK's interim one-line notice** on the hub (MK shared change A2). | Zeeshan, 2026-12-14 |
| H7 | Contact copy is **positive** (never "Commons isn't part of the deal"). The mockup's Marketplace explainer line is replaced (§3.4). | Zeeshan, 2026-12-14 |
| H8 | Load cost: **one new read `jc_home_for_me()`** instead of five reads in parallel (§4). | Claude (recommendation; numbers in §4) |

---

## 1. Scope

**In**
- The signed-in hub of `commons/index.html` (`landing.js` hub mode), rebuilt to the mockup:
  header (mark, community name, language button) → home line ("Villa 12 · Ain Al Maha") → broadcast + new-role notices
  (kept as today) → **For You** → **Explore** (2-column tiles) → **What You Can Do Here** → footer.
- **For You**: up to 4 cards from one read (§4), each a link into the module screen that resolves it; a friendly empty
  card; a distinct failure state (never the empty card on failure).
- **Tiles**: icon, section name (renamed sections show their own name, RM), one fixed line. Marketplace and Borrow are
  separate tiles (A6). Cats, Marketplace, Borrow only while switched on.
- **What You Can Do Here**: one row per tile shown, plus "Make the bottom bar yours in My Home → Account".
- A **read-only Reports view for Cats volunteers** (H3 needs it: today the Reports tab and `jc_cat_reports_list` are
  coordinators + community admins only) — see Q1.
- Retire the hub's Pets card lines (`jc_pets_alerts`) and MK's interim Marketplace notice; both move into For You.

**Out**
- Bottom bar changes (H1). Signed-out picker (unchanged, apart from loading the same CSS).
- **News** (organizer posts) — its own ROADMAP track. Daily digest email (after launch).
- Other organizer queues as to-dos (Marketplace reports for Marketplace admins, reported event entries): later, same
  read, one key each.
- A sign-up **closing date** for events (the mockup's "Closes Fri 15 Jan" chip): `jc_events` has no such column
  (live check 2026-12-14). The event card shows the event's date instead; a close date is its own change.
- Birthday shout-out (PV2 "Out" list): later, one more key in the same read.

---

## 2. Manifest + inventory (read-only)

`docs/architecture.md` LAST VERIFIED 2026-12-14 (RE-2 apply): fresh. Re-check at build start; > 14 days → `/manifest`.

Live checks (Supabase MCP, read-only, `qrpxfssdeeuzmsmlbtbu`, 2026-12-14):

| Fact | Value |
|---|---|
| Hub reads today | `jc_config_get` (anon), `jc_me_get`, `jc_pets_alerts` (only while Pets is on), + `jc_hit` (fire-and-forget write) |
| `jc_pets_alerts` | STABLE; `{ missing: [{id, name}], seen_out: [{id, name, at}] }` — no species, no last-seen note or time (the mockup's missing card needs them) |
| `jc_events_list` | STABLE; every live + archived event, both languages' descriptions, `my_status` per event; ~500 bytes / event (e2e 6 events = 3.2 KB) |
| `jc_my_bookings` | STABLE; the home's future bookings + recent cancellations |
| `jc_cat_reports_list(p_show)` | VOLATILE (`jc_assert_admin('cats')`: coordinators + community admins, **never volunteers**); full report rows **incl. the reporter's WhatsApp number and home** |
| `jc_module_on` | raises `MODULE_OFF` when a flag is off — every module read errors when its module is off |
| `jc_events` columns | no sign-up close date |
| Volumes | 8 events (3 live), 0 open stray reports, 1 missing pet, 0 future bookings; Jubail: every module off; e2e: events, bookings, pets, cats on |

Code facts: hub CSS lives inline in `commons/index.html` (it doesn't load `app.css`, so no `.chip` / `h2.group` there);
the Pets card lines are `petAlertsHtml` / `loadPetAlerts` (R5b-2b-2a), tested by `pets.spec.js` "the hub card says it
too"; strings packs must be loaded by **every** page in the same order (`strings-parity.spec.js`).

---

## 3. Prior art and screens to match

### 3.1 Prior-art table

| Need | Existing piece | Verdict |
|---|---|---|
| Hub frame, header, language button, broadcast, error bar, start-page redirect, picker | `landing.js` + `index.html` | **REUSE** unchanged |
| New-role notices | `roleNotesHtml` / `renderRoleNotes` (AG-1) | **REUSE** unchanged, above For You |
| One read per hub visit, only while a flag is on, unreadable → no error on the hub | `loadPetAlerts` (R5b-2b-2a), MK's `loadMkNote` | **COPY THE SHAPE** for `loadForYou` (one call, one retry on the next draw, no loop) |
| Status chips (Missing, date) | `.chip`, `.chip.miss`, `.chip.warn` in `app.css` | **REUSE**: load `app.css` on `index.html` (§3.3) |
| Section headings | `h2.group` in `app.css` | **REUSE** |
| For-you card | none in the app; the mockup's `.fy` (badge, kicker, title, meta, chips, chevron) | **NEW** in `assets/home.css`, from the mockup. Candidate for promotion on its 2nd use (MK's Mine check-in cards look alike: compare at HV2c review) |
| Module tile | today's `.card` module cards (inline CSS) | **REPLACE** with the mockup's `.tile` (2 columns); same icons (`jcIcon`), same names (`jcModTitle`) |
| Explainer rows | signed-out `.feats` list (picker) | **NEW** `.explain` from the mockup; looks like `.feats` rows in one panel |
| Empty state | none on the hub | **NEW** `.fyempty` from the mockup |
| Marketplace + Borrow icons, names, paths | MK lane: `icons.js` `marketplace` / `borrow`, `strings/mk.js` `module_marketplace` / `module_borrow`, Borrow at `marketplace/?tab=borrow` | **REUSE** (MK) |
| The Community tile | R6: `community` flag + `community/` page | **REUSE** (R6) |
| Deep links | `pets/?pet=<id>`, `events/?id=<id>&tab=mine`, `bookings/?tab=mine`, `cats/?tab=reports`, `marketplace/?tab=mine` | **REUSE** (all exist or come with MK) |

### 3.2 Screens to match
| Screen | Match |
|---|---|
| Commons home, signed in (EN, AR; resident and organizer; For You full and empty) | the HV2 mockup, settings: Bar **A**, Tiles **Description** |
| For You Marketplace cards | the Marketplace mockup's Commons-home "For you" preview |
| Cats → Reports for a volunteer (Q1) | today's Cats Reports tab (coordinator view) minus the contact block and the Close actions |

### 3.3 CSS placement
- Load `assets/app.css` on `index.html` (before the page's own rules, so the page's `main` width and `h1` keep winning;
  the picker is screenshot before/after).
- Move the hub rules out of the inline `<style>` into a new **`commons/assets/home.css`** (HV2-owned, not protected), so
  `design-guard` sees them: tokens only, logical properties, no bare-element rules (the mockup's `.fy` / `.tile` are
  classes on `<a>`; no `button` selectors).
- Cards and tiles are **links (`<a>`)**, not buttons: they navigate. 44 px minimum.

### 3.4 Copy (EN; AR twins in `strings/hv2.js`)
- Group labels: For You · Explore · What You Can Do Here.
- Tiles (fixed lines): Events "Community events, mapped" · Bookings "Book courts and pitches" · Pets "The neighborhood
  pet directory" · Cats "Feeding, care and the cat register" · The Community "Find a neighbour's home, get directions"
  (R6 Q7 wording) · Marketplace "Buy, sell and give away" · Borrow "Borrow and lend among neighbours".
- Explainer, positive contact copy (H7): Marketplace **"Sell or give away things to neighbours, and agree the price and
  pickup directly with each other."** · Borrow **"Lend things you don't use every day, or borrow a neighbour's: ask,
  collect, and return by the date you agree."** The other rows as in the mockup.
- Empty: "Nothing needs you right now." + "Event sign-ups, your next booking and missing pets nearby show up here."
  (organizer / Cats-team variant adds "and your to-dos"; Marketplace users' variant adds "and your listings").
- Failure: "Couldn't load your updates." + **Try Again** (Title Case, `.btn ghost`).

---

## 4. Data sources and the load-cost decision

### 4.1 What For You needs
| Card (H5 tier) | Source today | Gap |
|---|---|---|
| Missing pet in the community (missing) | `jc_pets_alerts.missing` | needs species, missing since, last-seen note |
| Your own pet seen out in 24 h (missing tier, Q2) | `jc_pets_alerts.seen_out` | none |
| Stray reports waiting (to-do) | `jc_cat_reports_list('open')` | refuses volunteers; returns every row incl. numbers just to count |
| Marketplace: lender's requests to answer, seller check-ins, ended listings, "still lending?" (to-do) | `jc_market_for_me` (MK-a, MK-d) | none |
| Borrow: return due tomorrow / overdue (deadline) | `jc_market_for_me.borrowed` (MK-d) | filter client- or server-side |
| Event open for sign-up your home hasn't joined (deadline) | `jc_events_list` | returns every event ever, both languages, to find 0–1 |
| Your next booking (booking) | `jc_my_bookings` | none |

### 4.2 Options, with numbers
Requests per signed-in hub visit (excluding the `jc_hit` write and token refreshes):

| | Today | Today + MK-b notice | v2, existing reads in parallel | **v2, one `jc_home_for_me`** |
|---|---|---|---|---|
| Reads | 3 (`config`, `me`, `pets_alerts`) | 4 | **7** (`config`, `me`, `pets_alerts`, `events_list`, `my_bookings`, cat count, `market_for_me`) | **3** (`config`, `me`, `home_for_me`) |
| Server work per visit | 2 × `jc_me()` + 1 module check | 3 × | 6 × `jc_me()` + JWT check + 5 module checks (each raises `MODULE_OFF` when off, so the client must gate 5 flags) | 2 × `jc_me()`; flags checked inside, no raise |
| For You payload | — | — | grows with event history (~0.5 KB per event, both languages) | bounded: ≤ ~3 KB (capped lists) |
| New DB work anyway | — | — | yes: volunteer-safe cat count + missing-pet fields (a body change to `jc_pets_alerts`, or a new read) | yes (this is it) |

At today's scale (124 homes; a few hundred hub visits a day at most — an estimate, no traffic data checked) **neither
option stresses Supabase**: 7 vs 3 small reads is ~2,100 vs ~900 requests a day at 300 visits. Load is not the decider.
What decides it:
1. **DB work is needed either way** (volunteers can't call `jc_cat_reports_list`; the missing card's fields aren't in
   `jc_pets_alerts`), so "reuse existing reads, no migration" isn't on offer.
2. **One answer, one failure state**: five reads fail independently; a missed failure shows a false "Nothing needs you"
   (premortem #2). One read either answers or shows Try Again.
3. **First paint on a phone**: For You waits for the slowest of five requests vs one. Parallel HTTP/2 hides most of it,
   but every extra RPC repeats auth + `jc_me()` server-side. Mumbai round-trip time from Abu Dhabi: not measured (I
   cannot confirm a number) — one request is never worse.
4. **No PII travels to count**: the count is computed server-side; no reporter numbers reach a hub that only shows "3".

**Recommendation: one new `jc_home_for_me()`**, STABLE, SECURITY DEFINER, `search_path = public, pg_temp`, granted to
`authenticated` only, no `jc_assert_admin` (it writes; G20) — role checks via `jc_admin_has` + `jc_module_admins` reads.
It **calls MK's `jc_market_for_me()` inside** (only while `marketplace` or `borrow` is on), so MK keeps owning that shape.

### 4.3 `jc_home_for_me()` shape (v1, keys only ever added)
```
{ v: 1,
  missing:  { n, first: { id, name, species, since, note } } | null      -- pets on; community's active missing pets, newest first
  seen_out: [ { id, name, at } ] (≤ 2)                                    -- pets on; own home, last 24 h (as jc_pets_alerts)
  cat_reports: { n, oldest_at } | null                                    -- cats on; caller is cats / cats_vol / community admin; open cat reports only
  event:    { n, first: { id, title_en, title_ar, starts_at } } | null    -- events on; home set; live, signups_open, not coming_soon,
                                                                          --   not ended, not full, no entry for this home; soonest first
  booking:  { id, facility, facility_ar, starts_at, ends_at } | null      -- bookings on; home's next 'booked' slot starting within 7 days
  market:   <jc_market_for_me() result> | null,                           -- marketplace or borrow on
  failed:   [ section keys that raised ]                                  -- each section in its own BEGIN … EXCEPTION block
}
```
- Every section is **community-scoped through `jc_me()`**; no other person's name or home (missing pet: name, species,
  owner-typed note — the same as the Pets list shows every member; verified at build against `jc_pet_card`).
- `failed` makes partial failure visible (premortem #2): the client shows the cards it has plus "Some updates couldn't
  load · Try Again", and never the empty card while `failed` is non-empty.

### 4.4 Client rules (`landing.js`)
- One `jc_home_for_me` per hub draw from the network (page load and `pageshow` with `persisted`, so Back after
  answering a card re-reads); a language switch redraws without a read.
- Cards built client-side from the answer, in tier order, **coalescing** within a kind ("2 missing pets" → `pets/`;
  "3 listings need a look" → `marketplace/?tab=mine`), then cut to 4.
- Borrow: a card only when `return_by` is tomorrow or earlier, or `overdue` (H6: 1 day before + overdue).
- No call at all when every relevant flag is off and the person has no Cats role (Jubail today): straight to the empty card.

---

## 5. DB changes

| Migration (HV2a) | Contents |
|---|---|
| `2026MMDDhhmmss_hv2a_home_for_me.sql` (target `qrpxfssdeeuzmsmlbtbu` in the header) | **NEW** `jc_home_for_me()` (§4.3) + grants (revoke public/anon, grant authenticated). **Body change** (Q1 default) of `jc_cat_reports_list(p_show)`: a caller whose only Cats role is `cats_vol` gets `'open'` with the public JSON (`jc_stray_report_json(r, false)`: no `contact`, no `reporter_home`); `'closed'` → `FORBIDDEN`; signature, VOLATILE and ACL unchanged. `jc_cat_report_close` unchanged (coordinators only). |
| Not changed | `jc_pets_alerts` and `jc_market_for_me` stay as they are (cached old hub pages still call them); `jc_pets_alerts` gets a "no caller since HV2c" note in the manifest, dropped in a later cleanup. |

SQL slice `s6x` (number at build): sections on/off per flag, other community never visible, anon refused, roles
(resident, Pets admin, cats, cats_vol, community admin), coalesced counts, caps, the `failed` path (a section forced to
raise), and that a volunteer's `jc_cat_reports_list('open')` rows carry no `contact` / `reporter_home`. Rehearse with
`/db-rehearse`; database + security reviews (data / auth tier).

---

## 6. Done when (Check | Proof | Pass/Fail)

| # | PR | Check | Proof | Pass/Fail |
|---|---|---|---|---|
| 1 | HV2a | `jc_home_for_me` returns each section only while its module is on (null otherwise, never `MODULE_OFF`), only the caller's community, refuses anon | SQL slice `s6x` | |
| 2 | HV2a | `cat_reports` is present for `cats`, `cats_vol` and community admins with Cats on, null for a resident and for a Pets-only admin; counts open cat reports of the own community only | SQL slice | |
| 3 | HV2a | A volunteer's `jc_cat_reports_list('open')` rows have no `contact` / `reporter_home`; `'closed'` and `jc_cat_report_close` are refused for a volunteer; coordinators unchanged | SQL slice + existing Cats report checks pass | |
| 4 | HV2a | A section that raises lands in `failed` and the others still answer | SQL slice (forced failure) | |
| 5 | HV2a | Post-merge live: function bodies md5 = migration file, history row, ACL authenticated only, function count +1, advisors no new kinds | live queries | |
| 6 | HV2b | A volunteer sees Cats → Reports (open only, no contact block, no Close / Mark actions); `?tab=reports` opens it; a resident still doesn't see the tab | `cats-reports.spec.js` | |
| 7 | HV2c | A signed-in hub visit makes exactly 3 reads (`jc_config_get`, `jc_me_get`, `jc_home_for_me`) + `jc_hit`; no `jc_pets_alerts`, `jc_market_for_me`, `jc_events_list` call; none at all for `jc_home_for_me` when every relevant flag is off and no Cats role | e2e call log | |
| 8 | HV2c | With every kind present: exactly 4 cards in the order missing → to-do → deadline → booking, each linking to its screen (hrefs asserted) | `home-v2.spec.js` | |
| 9 | HV2c | Empty answer → the friendly card (resident vs organizer / Cats-team wording); a failed read or non-empty `failed` → "Couldn't load your updates" + Try Again, **never** the empty card; Try Again re-reads once | e2e | |
| 10 | HV2c | Marketplace: check-ins + ended coalesce into one card → `marketplace/?tab=mine`; lender's requests → a to-do card; a loan due tomorrow and an overdue loan → deadline cards; due in 3 days → none; both flags off → no market card; MK's interim notice is gone | e2e | |
| 11 | HV2c | Stray-reports to-do shows for `cats`, `cats_vol`, community admin (Cats on), not for a resident; opens `cats/?tab=reports` | e2e | |
| 12 | HV2c | Tiles: 2 columns, fixed lines (no counts), Marketplace and Borrow separate and each only while on, Cats only while on, renamed sections show their names; off core modules as decided in Q3 | e2e + `section-names.spec.js` | |
| 13 | HV2c | What You Can Do Here is always below the tiles, one row per tile shown; the Marketplace / Borrow rows read the positive copy (no "isn't part of the deal") | e2e text asserts | |
| 14 | HV2c | Bar unchanged (A): `shell.spec.js` passes untouched; no fixed Commons icon | CI | |
| 15 | HV2c | Kept behaviour: role notices, broadcast, start page, config-failure bar, picker | `landing.spec.js`, `role-notice.spec.js` pass (updated selectors only) | |
| 16 | HV2c | EN + AR: every new key has its AR twin; RTL layout mirrors (chevrons flipped) | `strings-parity.spec.js`; AR screenshot | |
| 17 | HV2c | Accessibility: cards and tiles are links with names; `h2.group` headings; 44 px targets; axe clean | `a11y.spec.js` | |
| 18 | HV2c | Visual: side-by-side with the mockup (EN / AR, resident / organizer, full / empty) and the picker before / after loading `app.css` | `/shot` screenshots + UI review saved in `docs/qa/` | |

---

## 7. Premortem (shared catalog §0.5 + this change)

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Silent data corruption | Low: read-only, except Q1's body change to `jc_cat_reports_list` | Body copied from the live `pg_get_functiondef` at build; SQL slice re-runs the existing Cats report checks |
| **2** | **Silent zero-output** | **Yes — the biggest risk.** A read that fails, a section that raises, or a key MK renames would show "Nothing needs you right now" while a neighbour's pet is missing or a loan is overdue | Distinct failure state; `failed` per section; empty card only on a clean, empty answer (row 9); SQL slice pins MK's keys it reads (`sell_checkin`, `sell_ended`, `borrowed`, `to_answer`, `still_lending`); a missing key renders no card but is logged in `failed` client-side as `market_shape` |
| 2b | Config drift | Tiles / explainer rows are a hard-coded key list: a future module has no tile until added | Listed in design.md "Commons home" entry: a new module adds its tile + explainer row + For-you key in its own plan |
| 3 | Cost blowout | No: 3 reads per visit (fewer than after MK-b), capped lists | — |
| 4 | Contract drift | Yes: `jc_market_for_me` belongs to MK and MK-d replaces its body | Additive-keys rule (MK row 15); HV2 SQL slice checks the keys it reads; HV2 reads defensively (`Array.isArray`) |
| 5 | Race / ordering | Stale cards after acting elsewhere (Back to the hub from bfcache) | Re-read on `pageshow` persisted; cards are links, so a stale card only opens a screen that shows the truth |
| **6** | **Auth / RLS regression** | **Yes:** volunteers gain a Reports view (Q1); the home read touches pets / cats / market data | Volunteer view uses the non-admin JSON (no number, no reporter home — the report form promised the number goes only to coordinators); row 3; security review on HV2a |
| 7 | Rollback | App: revert HV2c (old hub returns; `jc_pets_alerts` / `jc_market_for_me` still live). DB: `drop function jc_home_for_me()`; `jc_cat_reports_list` body back from `cc7a` | Stated in the migration header |
| 8 | Visual drift | Yes: a new card look on the most-seen screen | Built from the mockup's rules with shared tokens/chips; side-by-side + UI review (row 18); design.md gets a "Commons home" entry |
| — | Mode-specific: `app.css` on `index.html` changes the picker | Possible (`main`, `h1`, `body` rules) | Page rules after `app.css`; picker screenshots before/after (row 18) |
| — | Mode-specific: Cats volunteers expecting to act | A volunteer opens Reports and can't close one | Read-only view says who closes reports ("A coordinator closes reports") — wording at build |

---

## 8. Test plan
- **SQL**: new slice `s6x` (rows 1–4), run inside the full suite at `/db-rehearse` (rolled back) and after apply (two parts, as today).
- **e2e (stubbed)**: new `tests/e2e/specs/home-v2.spec.js` (rows 7–13, 16–17) with a `homeBackend` in `backends.js`
  (a `jc_home_for_me` fixture builder: every kind, empty, failed, partial). Update `landing.spec.js` (module cards →
  tiles), `pets.spec.js` ("the hub card says it too" → For You missing / seen-out cards), `section-names.spec.js`
  (`#cards h2` → tile names), `role-notice.spec.js` (selector), MK's `landing.spec.js` notice case (removed),
  `cats-reports.spec.js` (row 6).
- **Tier**: HV2a data/auth (full rigor: rehearse, suite twice, database + security + code review). HV2b auth-adjacent
  screen logic (code + security review). HV2c screen logic (affected specs locally, full suite in CI, code review, UI
  review with screenshots).

## 9. PR split and size

| PR | Contents | Depends on | Size (est.) |
|---|---|---|---|
| **HV2a** DB | migration (`jc_home_for_me` + `jc_cat_reports_list` volunteer branch), SQL slice, reviews | MK-a applied (the function calls `jc_market_for_me`) | ~250 SQL + ~250 test, 3 files |
| **HV2b** Cats volunteer Reports view (Q1) | `commons/cats/cats.js` + `reports.js` (tab for volunteers, read-only), `strings/hv2.js` (few keys), `cats-reports.spec.js` | HV2a applied | ~200 lines, 4 files |
| **HV2c** Commons home v2 | `landing.js` hub rewrite (−~120 / +~350), `index.html` markup + `app.css` / `home.css` links, new `assets/home.css` (~130), `strings/hv2.js` (~140 EN+AR) + its `<script>` line on every page (~10 one-liners), `backends.js` `homeBackend` (~120), `home-v2.spec.js` (~400), spec updates (~60), `docs/design.md` "Commons home" entry, ROADMAP closeout | HV2a applied, HV2b merged, MK-b + R6b merged | ~1,350 lines, ~22 files (10 are one-line script tags) |

**Total ~2,050 lines, 3 PRs.** If Q1 goes the other way (volunteers' card opens the Cats tab instead), HV2b drops and
HV2a loses the `jc_cat_reports_list` change.

## 10. Dependency order (what must be merged / live first)

| Lane | HV2 needs | Hard / soft |
|---|---|---|
| **MK-a** (DB) | `jc_market_for_me` live — `jc_home_for_me` calls it | **Hard** for the HV2a apply |
| **MK-b** (screens) | `marketplace/` page, `icons.js` `marketplace` icon, `module_marketplace` strings, the MK landing changes (A2) that HV2c replaces | **Hard** for HV2c |
| **MK-d** (Borrow) | `borrow` flag, Borrow icon/strings, `borrowed` / `to_answer` / `still_lending` keys | **Soft**: HV2 reads the keys when present; the Borrow tile appears when the flag exists. Preferred: after MK-d, so the Borrow cards are tested against real fixtures |
| **R6b** (resident page) | `community` module flag in `nav.js` + landing (S1, S2), `community/` page, `cta_community` | **Hard** for HV2c (the tile must link to a real page and follow the flag) |
| R6a / R6c | — | none |
| **PV2** | nothing: PV2 doesn't touch `landing.js`, `jc_pets_alerts` or the missing fields | **None technically**; HV2 waits only by the lane rule |

Order: MK-a apply → HV2a can be rehearsed any time, applied after MK-a → MK-b, R6b (and preferably MK-d) merged →
HV2b → HV2c. HV2 rebases on `main` after the last of them, then owns `landing.js` (see shared-changes §0).

## 11. Open questions (each with a recommended default)

| # | Question | Recommended default | Why |
|---|---|---|---|
| Q1 | H3 sends Cats **volunteers** to Cats → Reports, but today volunteers can't open that tab, and its rows carry the reporter's WhatsApp number, which the report form promises only to coordinators. What do volunteers see? | **A read-only Reports view for volunteers: open reports with place, note, photo and map, without the reporter's number or home; closing stays with coordinators** (HV2a + HV2b). | Delivers H3 as decided without breaking the promise on the report form (PII only when necessary). Alternative: volunteers' card opens the Cats tab (no HV2b, but the card leads nowhere useful). |
| Q2 | Where do the cards H5 doesn't name sit? | **Missing tier:** missing pets, then "your pet was seen out" (today's Pets-card line, which fixed tiles would otherwise drop). **To-do:** stray reports, lender's requests to answer, listings that need a look (check-ins + ended), "Still lending this?". **Deadline:** overdue return, return due tomorrow, event sign-up open. **Booking:** next booking. | Keeps H5's order; overdue items ahead of open invitations; no signal from today's hub is lost. |
| Q3 | Tiles for core modules that are switched **off** (Events, Bookings, Pets, The Community): hide, or show "Coming Soon" as today? | **Keep today's rule**: core tiles show a "Coming Soon" chip and aren't links; Cats, Marketplace, Borrow are hidden while off. | Matches today's hub and tests; at launch the core modules are on, so the chip disappears on its own. |
