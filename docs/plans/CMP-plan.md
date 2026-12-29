# CMP — The Community map shows places, not just homes (plan)

**Help and Privacy Policy lines below wait for launch** (Zeeshan 2026-12-29): `LAUNCH-legal-help.md`.

Status: planned 2026-12-20 (`/plan-change`, lane CMP). Contract: `docs/plans/CMP-contract.md`.
Source of Zeeshan's words: `docs/plans/ROADMAP.md` R7, entries **CIN** ("Community Info" module dropped, one map) and
**CMP** (as of `main` ea84a89). Mockup: claude.ai artifact `5kNmoCoTP79WTnqH69fqC2` ("The Community: one map, homes and
places", Arabic, Map Labels, Places to Check). The research brief and the real list of places live in Claude.ai and
are **never** committed here: every fixture, test and screenshot uses placeholder names.

## 0. Scope, tier, manifest

- **Tier: Cross-layer** (new tables + RPCs, a replaced live body, the resident map, Organizer Tools, Help, the Privacy
  Policy). Full protocol.
- **Manifest:** `LAST VERIFIED: 2026-12-20` (fresh). The `[live]` database layer is touched, so it was re-queried
  2026-12-20: 65 `jc_` tables, RLS on all, 0 policies, 81 migration rows (last `20261219210000`), no `place` table and
  no `place` function except `jc_cat_places` (Cats, unrelated). `jc_facilities` has `kind, name_en, name_ar, lat, lng,
  status, village_key`; `jc_facilities_list()` returns published courts with their pins (needs `bookings` on);
  `jc_config_get` returns `modules` whole (so a `modules.community.homes` flag reaches every page without a new read);
  `jc_assert_admin(p_scope text)`. Matches the manifest; no manifest edit needed.

## 1. What Zeeshan decided (2026-12-20) and the calls made here

Decided by Zeeshan (ROADMAP CMP / CIN): one map in The Community, tabs **Map · Homes · Places · Info**; courts and
pitches come from Bookings (nothing typed twice, tapping opens booking); everything else is a new places list typed or
imported by The Community's admins (name EN + AR, kind, short note, same pin picker as homes); an own coloured pin per
kind **group** (8 groups) with an icon per kind, colour never the only signal; the key in the existing **Map Labels**
window, never under the map; quick chips Homes · Places · Coming Soon + a **Filters** button with a count of what's off
(8 groups + Open only), defaults homes on / all groups on / Coming Soon off, remembered on the phone; one search for
house numbers and place names; Directions like homes; four statuses Open · Not confirmed · Coming soon (hidden unless
switched on) · Closed for now; **Report Status** with six choices and the stated rules; one report per home per place
every 30 days; counts and dates on the card, never who; places with no pin listed with "Know where it is? Drop a Pin";
a resident's pin is only ever a suggestion; admin-only source / evidence / checked-on; developer "Now Open" listings
start Not confirmed; CSV / GeoJSON import that goes straight from the admin's device to the database; "Show homes"
switch in Organizer Tools; one admin role (The Community); Help → The Community updated; Privacy Policy line.

"Recommended, awaiting his OK" in the ROADMAP (two homes' "open" → Open; no automatic downgrade; 6-month "Still open?")
is built as recommended; the mockup he reviewed shows exactly that ("Two homes confirm it as open", "Not checked in 6
months · Mark All Still Open"). The intent check decides whether that needs his word.

Calls made here (each also a `Decided (Claude)` line in the contract):

| # | Call | Why |
|---|---|---|
| C1 | **Kind list** (the one item the ROADMAP left open): Shops & Services: supermarket, pharmacy, shop, clinic, salon, laundry, ATM · Food & Drink: restaurant, café · Sport & Fitness: gym, court, pitch, pool, running / cycling track · Parks & Play: park, playground, dog park, skate park · Faith & Community: mosque, community centre · Schools & Nurseries: school, nursery · Marina & Water: marina, beach · Getting Around: bus stop, parking, EV charging; plus **Other** in every group (the group's own icon) | Covers every kind in his list (court, pitch, playground, bus stop, community centre, mosque, pool, park, beach, shop, clinic) inside his 8 groups. The list lives in one database helper and one app table, so adding a kind later is a one-line change, not a redesign |
| C2 | Two homes count toward a status change only if both reported **after the place's last status change and within 180 days** | Without a window a year-old report plus one today flips a place. 180 days = the 6-month "Still open?" period (Zeeshan 2026-12-20: 2 homes; never from age) |
| C3 | Report rows store the **home**, the choice, the date, the optional note (Wrong details only, ≤ 200 characters) and the pin (pin suggestions only); never the person. Deleted when an admin acts on them, and any left after 180 days by the nightly retention job | "PII only when necessary": one-per-home needs the home, nothing needs the person. 180 days = C2's window |
| C4 | A home can send at most **20 reports a day** across all places (on top of one per place per 30 days) | Stops one account bulk-flipping the map; far above real use |
| C5 | **Show homes off** = the server's directory answers an empty list (`jc_directory_list` body change, same signature) and the page hides the Homes chip, tab and the home pins | The privacy benefit has to hold on cached pages and for anyone calling the API, not only in the page |
| C6 | Imports: at most 500 rows a file; a row may carry a `ref` (its id in the admin's file) and re-importing the same `ref` updates that place instead of adding a copy; a pin more than 15 km from the community's map centre is refused (catches swapped lat / lng); the server takes a batch all-or-nothing, the screen shows a preview (count, refused rows with their row number and reason) and sends only the valid rows when the admin taps Import | Silent-corruption guard on the riskiest write path (a researched list of ~75 places) |
| C7 | "One search": the Homes and Places tabs share one search text (typed once, kept when switching tab); each tab also says how many matches the other tab has ("2 places match pool — see Places") | Meets "one search for house numbers and place names" without a third list mixing homes and places |
| C8 | Admins learn about new items through the **Places row in Organizer Tools → Community** (highlighted, with the count to check, like Feedback's unread count). No push to admins in CMP | The mockup's "An organizer is told" without a new push kind; a push can be its own follow-up |
| C9 | A bookable court / pitch shows as an Open place in Sport & Fitness with its Bookings name, and its card's main action is **Book This Court** (→ `../bookings/?court=<id>`); it has no Report Status (Bookings owns it). Shown only while Bookings is on | "Tapping one opens its booking page. Nothing typed twice." |
| C10 | Colours: 8 new group tokens in `tokens.css` (`--jc-place-<group>`; every place pin takes its colour from its token), none equal to `--jc-good`, `--jc-warn`, `--jc-danger`, `--jc-info`, `--jc-accent` (homes) or `--jc-me` (you-are-here) | design.md: four reserved signals; homes stay the green dots |

## 2. Inventory (every layer of the Stack Manifest)

| Layer | Touched? | Check that ran |
|---|---|---|
| Static app on Cloudflare Pages (`commons/`) | **Yes**: `community/` (Map, Homes, Places, Info), `admin/` (Community → Places, Show homes), `help/`, `legal/content-privacy.js`, `assets/` (map pin helper, tokens, icons, strings pack) | read `community/community.js`, `admin/core.js` `admCommunityHtml`, `assets/map.js`, `help/content-sections.js` §community |
| Supabase DB (JubailCommons) | **Yes**: 2 new tables, ~10 new RPCs, 2 replaced bodies (`jc_directory_list`, `jc_private.records_retention`) | live query 2026-12-20 above; `20261214170000_r6a_community.sql`; `20261217150000_ret_retention.sql` |
| Supabase Auth | Not touched: no new sign-in path; every new RPC uses `jc_me()` | grep of the plan's RPC list for `auth.` other than `auth.uid()` |
| Storage (photos) | Not touched: places have no photo in CMP | ROADMAP CMP lists no photo; mockup has none |
| Edge Functions / push | Not touched: C8 (no admin push) | `supabase/commons/functions/` unchanged by the plan |
| pg_cron jobs | **Yes, body only**: the nightly `jc_private.records_retention()` gains one step (place reports > 180 days); no new schedule | `20261217150000_ret_retention.sql` header |
| Map tiles (Esri / OSM) | Not touched: same tile layers and CSP | community `index.html` CSP `img-src` unchanged |
| CI gates (`design-guard`, `review-saved`, `plan-followed`, `secret-scan`) | Not changed; the build must pass them | `.github/workflows/` untouched by the plan |
| Help site | **Yes**: The Community and Organizers → Community pages (standing rule) | `help/content.js` pages list |
| Privacy Policy | **Yes**: one "what we keep" line | `legal/content-privacy.js` |

## 3. Prior art

| Building block | Existing version | Decision |
|---|---|---|
| Full map, layers button, Find Me, full screen | `jcMapHtml` / `jcBigMap` / `jcFindMe` / `jcMapFull` (`assets/map.js`), used by The Community today | REUSE |
| A round pin with an icon inside | `jcGlyphPin` (`map.js:290`, Events home pins, Cats colonies) + `.pin` (`mapui.css`) | REUSE (a place pin = `jcGlyphPin` with a group-colour class, the kind icon and a status class) |
| Pin popup with Directions | `jcPopHtml` + `jcDirLink` (`map.js:302`) | REUSE |
| Map key window | `jcKeySheet` / `jcKeySheetHtml` (`map.js:339`), "Map Labels" button as on The Community today | REUSE |
| Key layout (heading per layer, chips with a copy of the mark) | Cats `mapKeyHtml` (`cats/maplayers.js:212`), Events `legendHtml` | REUSE the `.legend` markup; no new CSS |
| Several-at-once chips above a map | `jcChipsHtml({multi: true})` (Cats map layers, IM-1) | REUSE for Homes · Places · Coming Soon |
| Filters window (group toggles, Open only) | `dialog.sheet` via `jcKeySheet(id, html, titleKey)` (title "Show on Map") + multi `jcChipsHtml` + checkbox | REUSE (no custom overlay; design.md §7) |
| Search box | `jcSearchHtml` (with the HLF clear ×) | REUSE |
| Sort Nearest Home / Nearest Me | `jcSortChoiceHtml` / `jcSortChoiceWire` / `jcNear` | REUSE on Places |
| Grouped list with `h2.group` + `ul.bklist` cards + `.acts` | The Community Homes tab (`community.js` `drawList`) | REUSE |
| Status label on a card | `.chip` (label, never tappable) | REUSE |
| Folded "Coming Soon (n)" section | `details`/accordion: EVL plans "Past events (n)" folded the same day; nothing shared on `main` yet (grep `details` in `commons/**/*.js`: Help only) | NEW here, one shared helper if EVL lands first → EXTRACT at the 2nd use (design.md §10) |
| Report form with choices | Choice pills / radio list (design.md §5 "Choice pills"); Cats "Report" forms | REUSE choice pills inside a `dialog.sheet` |
| Pin picker (admin Add Place, resident Drop a Pin) | `jcPinPickerHtml` + `jcPinPicker` (`map.js:407`), used by admin events and `where.js` | REUSE |
| Organizer list with card actions | Organizer Tools → Events (`design/admin.jpg`), Info Pages (`admin/info.js`) | REUSE |
| Organizer Tools row with a count | `setRow(id, title, desc, hot)` (`admin/core.js`, Feedback unread) | REUSE |
| Save with "someone else saved" guard | `jc_admin_info_save` STALE pattern (R6a) | REUSE (same pattern for `jc_admin_place_save`) |
| Text field checks | `jc_info_text(p, key, max, required)` (R6a) | REUSE |
| File import on the admin's device | none (grep `FileReader\|\.csv\|geojson` in `commons/`: no hits) | NEW (`admin/places.js`; parse in the browser, no upload) |
| Group colours | `tokens.css` has no categorical palette | NEW: 8 tokens (C10) |
| Kind icons | `assets/icons.js` (`JC_ICONS` dot style) | REUSE the set + NEW glyphs for kinds without one, drawn in the same style |
| "Book This Court" | Bookings `?court=<id>` deep link (`bookings.js:11`) | REUSE |

**Screens to match**

| New / changed screen | Must look like | Match? |
|---|---|---|
| The Community → Map with places + chips + Filters button | The Community → Map today (`community/`), Cats map with layer chips (`cats/`, IM-1) | MATCH |
| The Community → Places tab | The Community → Homes tab (grouped list, sort row) | MATCH |
| Map Labels window | The Community / Events Map Labels window | MATCH |
| Filters window | Map Labels window (same `dialog.sheet`) | MATCH |
| A place's popup / card | The Community home popup; Courts popup (`bookings/`) | MATCH |
| Report Status window | A `dialog.sheet` with choice pills (Events Share window for the frame; choice pills per design.md §5) | MATCH |
| Organizer Tools → Community → Places (To Check · All · No Pin), Add / Edit Place, Import a File | Organizer Tools → Events (`docs/design/admin.jpg`) and → Info Pages (`admin/info.js`) | MATCH |

Note: design.md §9 names `qa/ds-4c/c-stations.jpg` as the "list of places with a map" reference, but that file is not
in `docs/qa/` on `main` (checked 2026-12-20); the reference is the live Homes tab screenshot taken at build time.

## 4. The database (CMP-a)

Migration `supabase/commons/migrations/<reserved version>_cmp_a_places.sql`, header naming **JubailCommons
(`qrpxfssdeeuzmsmlbtbu`) — never SignalPost**. Proposed version `20261221130000`, to be reserved in the next lanes table
(`docs/plans/PARALLEL-lanes.md`, a shared file this lane does not edit). Rehearsed with `/db-rehearse` (rolled-back dry
run of the whole SQL suite); **never applied by the lane**: the live apply runs at integration, one lane at a time.

**Tables** (RLS on, zero policies, `revoke all … from public, anon, authenticated`: RPC-only)
- `jc_places`: `id uuid pk`, `community_id text → jc_communities`, `grp text` (8 keys), `kind text` (C1; pair checked by
  `jc_place_kind_ok(grp, kind)`), `name_en` 1–60, `name_ar` ≤ 60, `note_en` / `note_ar` ≤ 200, `lat` / `lng` (both or
  neither; within 15 km of the community's map centre when it has one), `status` (`open`, `unconfirmed`, `coming`,
  `closed_now`), `status_at` (last status change), `checked_at` (last "it's open" from a home or an admin check; drives
  "Last checked" and the 6-month "Still open?"), admin-only `source` (`operator`, `developer`, `press`, `resident`,
  `site_visit`), `evidence` ≤ 300, `ref` ≤ 60 (unique per community when set), `created_at`, `updated_at`,
  `updated_by → auth.users on delete set null`. At most 1,000 places per community.
- `jc_place_reports`: `id`, `place_id → jc_places on delete cascade`, `community_id`, `home_id → jc_homes on delete
  cascade`, `kind` (`open`, `temp_closed`, `closed_good`, `never`, `details`, `pin`), `note` ≤ 200 (details only),
  `lat` / `lng` (pin only, both required), `created_at`, `to_check boolean` (in Places to Check until an admin acts).
  **No user id column.** Index `(place_id, created_at)`, `(home_id, created_at)`.

**Residents** (authenticated; `community` module on, else `MODULE_OFF`)
- `jc_places_list()` → every place of the caller's community: id, group, kind, names, notes, pin, status, `checked_at`
  (month precision), report counts since the last status change and within 180 days (`open`, `temp_closed`, with the
  latest date of each), and `again_on` (when the caller's home may report this place again, null when it may now).
  Never `source`, `evidence`, `ref`, `updated_by`, a home or a person.
- `jc_place_report(p_place, p_kind, p_note, p_lat, p_lng)` → `{place, outcome}`. Errors: `NO_HOME` (no claimed home),
  `NOT_FOUND`, `RATE_LIMITED` (detail = the date it may report again; also C4), `BAD_FIELDS` (detail = field).
  Rules, in one transaction holding the place row lock:
  - `open`: when this makes two different homes since the last status change (C2) and the place isn't Open → **Open**,
    `status_at = checked_at = now()`; on an Open place it only refreshes `checked_at`.
  - `temp_closed`: when this makes two homes (C2) on an Open or Not confirmed place → **Closed for now** at once and the
    two reports go to Places to Check (an admin can undo). On a Coming soon place: Places to Check only, status
    unchanged. On a Closed for now place: counted, nothing changes.
  - `closed_good`, `never`, `details` (optional note), `pin` (a suggested pin; also "Drop a Pin" on a place with none)
    → Places to Check only. Status and pin never change on their own.
  - Coming soon places accept every choice; two "open" → Open.

**Community admins** (`jc_assert_admin('community')`; work while the module is off, as Info pages do; every write logs
to the admin log with the place id only)
- `jc_admin_places_list()` → every place with the admin fields + the To Check items (each: kind, how many homes, the
  latest date, the note, the suggested pin; never which homes) + the places whose `checked_at` is over 6 months old.
- `jc_admin_place_save(p_id, p_place jsonb, p_seen)` → create (`p_id` null) / update; `STALE` when another admin saved
  since; admin may set any status (sets `status_at`). A **new** place with source `developer` is stored Not confirmed
  even if Open was sent (Zeeshan: developer "Now Open" listings start as Not confirmed); Coming soon stays; the import
  applies the same rule.
- `jc_admin_places_import(p_rows jsonb)` → `{added, updated}`; ≤ 500 rows; all-or-nothing; `ref` upsert (C6).
- `jc_admin_place_remove(p_id)`; `jc_admin_place_check(p_place, p_action, p_report)` with actions `keep_closed`,
  `reopen`, `keep`, `use_pin`, `keep_pin`, `dismiss`; `jc_admin_places_still_open(p_ids uuid[])` (Mark All Still Open).
  Acting on an item deletes its report rows (C3).
- `jc_admin_community_homes_set(p_on boolean)` → sets `modules.community.homes` (missing = on).

**Replaced bodies** (regenerated from the LIVE definition at integration, lines marked `CMP`; signatures, volatility,
SECURITY DEFINER, `search_path` and grants unchanged): `jc_directory_list()` (C5: `[]` when homes are off) and
`jc_private.records_retention()` (+ a step deleting place reports older than 180 days, in its own block).

**Rollback** (pre-launch, one transaction): drop the new functions, the two tables, restore the two bodies from
`pg_get_functiondef` taken just before apply (recorded in the PR), `modules - 'homes'` inside `community`, delete the
history row.

SQL slice `tests/sql/s69_cmp_places.test.sql` (own test communities, never a real one) + `00_grants` lines.

## 5. The app

**CMP-b — the resident map and Places tab** (`community/community.js`, `community.css`, `community/index.html` script
tag, `assets/strings/cmp.js` (new pack, loaded by every page), `assets/map.js` (one place-pin helper), `assets/icons.js`
(kind glyphs), `assets/tokens.css` (C10), `docs/design.md` Maps entry, `tests/e2e/specs/community-places.spec.js`, stub
+ backends blocks).
- Tabs Map · Homes · Places · Info (Homes hidden when the switch is off). Chips Homes · Places · Coming Soon; Filters
  button with the count of what's off; the window lists the 8 groups (each with its count), Open only, Reset, and a
  "Show N Places (and Homes)" button. State saved in `localStorage` (`jc_cm_show`) and restored on load.
- Pins: homes keep today's small green dots; a place = round pin in its group colour with its kind icon; status by
  style: Open solid, Not confirmed outlined with "?", Closed for now with a slash, Coming soon grey dashed. Names show
  from the same zoom as house numbers. Popup: name, group · kind, distance, status in words, the counts line,
  Directions, Book This Court (courts) or Report Status (others).
- Places tab: one search (C7), Nearest Home / Nearest Me, grouped by group, status chip on each card, "No pin yet"
  cards with "Know where it is? Drop a Pin", "Coming Soon (n)" folded and closed by default.
- Map Labels: the four statuses (a small copy of each pin style), the 8 groups (colour + icon) and Homes.
- Places fail to load → their own error line and Try Again; homes still draw (and the reverse).

**CMP-c — Report Status and Drop a Pin** (`community.js`, `strings/cmp.js`, spec).
- One "Report Status" button on every non-court place card. The window: "What's it like now?" + six choices; Wrong
  details opens an optional note (≤ 200); Pin in the wrong spot / Drop a Pin → the shared pin picker, then send. After
  sending: "Thanks, report sent" + what happens next (the mockup's outcome lines) + "You can report this place again in
  30 days." `RATE_LIMITED` shows the date. No home → "Claim your home first" with the claim link.
- Card counts: "1 home said it's open · Nov 2026 · One more home confirms it", "Reported closed by 1 neighbour ·
  12 Mar"; never a name or number.
- `checked_at` over 6 months on an Open place: "Last checked: <month>" and a "Still open?" button that opens Report
  Status.

**CMP-d — Organizer Tools** (`admin/places.js` (new), `admin/core.js` (one row), `admin/admin.js` (view registration,
protected), `admin/index.html` (script tag), `strings/cmp.js`, `tests/e2e/specs/admin-places.spec.js`).
- Community → **Places** row (hot with the To Check count, C8) → tabs To Check · All · No Pin; Add Place (names EN /
  AR, group, kind, note EN / AR, pin picker, status, source, evidence, checked on); Edit; Remove.
- Import a File: pick a `.csv` or `.geojson` on the device; parsed in the browser; preview (N ready, M refused with row
  number + reason, pins on a small map); Import sends the ready rows (C6). The file never leaves the device except as
  the rows sent to the database.
- Places to Check: one card per item with its actions (mockup): Keep Closed / Reopen / Edit (temporarily closed);
  Remove Place / Keep It / Edit (closed for good, never opened); Use New Pin / Keep Pin / See Both on Map (pin);
  Edit / Dismiss (wrong details); Mark All Still Open / Review Each (6 months).
- Community → Modules (or the Places screen head): **Show homes** switch.

**Help and Privacy** (in the part that ships each behaviour): Help → The Community gets Places, Filters & Coming Soon,
the pin key (Map Labels), Report Status, Drop a Pin, Show homes off; Help → Organizers → Community gets Places, Import a
File, Places to Check, Show homes; EN + AR. New `JC_HELP_PAGE` keys (`cmplaces`, `cmreport`, `adplaces`) point at those
sections. Privacy Policy "what we keep" line: "Place reports: the home that sent it, the choice, the date and any note;
deleted when an organizer acts on it, and after 180 days at the latest."

## 6. Split and order

Data migration + 4 layers → split (Split Protocol), carried on without a stop:

| Part | What | Merges after |
|---|---|---|
| **CMP-a** | Migration + SQL slice + `00_grants` + DB / security reviews | its live apply at integration (one lane at a time) |
| **CMP-b** | Map, chips, Filters, Map Labels, Places tab, courts, Show homes respected, Help (The Community) | CMP-a live |
| **CMP-c** | Report Status, Drop a Pin, counts, Still open?, Help (Report Status), Privacy line | CMP-b |
| **CMP-d** | Organizer Tools Places, Import, Places to Check, Show homes switch, Help (Organizers) | CMP-a live (parallel with b / c only if no browser-lane limit is hit) |

Diff size: well over 200 lines in all (≈ 700 SQL + tests in CMP-a, ≈ 500 each in b–d). Justified by the split: each
part ships and is reviewed on its own.

## 7. Impact map

| Change | Behaviour | Who else uses it | What could break | Assumption → how verified |
|---|---|---|---|---|
| `jc_directory_list` body (C5) | `[]` when homes are off | The Community map / Homes (only caller: grep `jc_directory_list` in `commons/`) | an old cached page shows "No homes yet" instead of an error when off: acceptable (it is true for residents) | only one caller → grep at build |
| `records_retention` body | + one purge step | nightly cron | a failing step must not stop the others → own exception block (RET pattern) | RET's per-step blocks → read the live body at integration |
| `modules.community.homes` | new key under an existing module object | `jc_admin_module_set` writes `modules.community.enabled` with `||`, keeping other keys | a module switch wiping `homes` → no: it merges (`… || jsonb_build_object('enabled', p_on)`) | R6a body above; s69 asserts it survives a module toggle |
| `jc_facilities_list` read from The Community | courts as places | Bookings | `MODULE_OFF` when Bookings is off → The Community must treat that as "no courts", not an error | stubbed e2e case |
| `community.js` restructure | Map draws two layers | Homes, Info, HLF search ×, Borrow card | the existing `community.spec.js` (20 tests) must pass unchanged | CI |
| New strings pack | loaded by every page | `strings-parity.spec.js`, `strings-load.js` | missing AR twin → parity spec fails | CI |
| `tokens.css` group colours | new tokens only | all pages (protected file) | none if additive; a look (Halloween) must not override them | marker block / shared change |

## 8. Regression surface (must keep working)

- The Community → Map: home pins, number labels from zoom 18, popup with village and Directions, Find Me, full screen,
  layers, "N homes have no pin — see Homes".
- The Community → Homes: search (incl. Arabic digits), village filter with sub-villages, By Number / Nearest Home /
  Nearest Me, Show on Map, HLF clear ×.
- The Community → Info: pages, recent chip, rows' buttons, Borrow card, "Tell us" link, empty / error states.
- `community` module off: the off message and **no** RPC call. Signed out / not a member: redirects.
- Bookings: courts list, court day, booking; Organizer Tools → Courts, Info Pages, Households, Modules.
- Help `?` on The Community opens its section; `JC_HELP_PAGE` targets exist.

## 9. Premortem (catalog §0.5)

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Silent data corruption | **Yes**: an import with lat / lng swapped or a mistyped group puts ~75 places in the sea or the wrong colour; a re-import doubles them | C6: server range check (15 km of map centre), kind / group pair check, `ref` upsert, all-or-nothing batches; preview on a map before Import; s69 cases |
| 2 | Silent zero-output | **Yes**: places fail to load and the map just shows homes; a report "sends" but changes nothing | Places have their own error line + Try Again; `jc_place_report` returns the outcome and the screen says it; s69 asserts each rule's effect |
| 2b | Out-of-band drift | **Yes**: the Show homes flag rides in `jc_config_get`, read once per page load; old cached pages ignore it | C5: the server returns no homes when off, whatever the page does; kinds live in one DB helper + one app table, both checked by a test that compares the two lists |
| 3 | Cost blowout | No paid layer. Tiles: same requests. `jc_places_list` ≤ 1,000 rows | none needed |
| 4 | Contract drift | `jc_facilities_list` shape (owned here) | The Community validates each court row as Bookings does |
| 5 | Race | Two homes reporting at once could both miss the "second home" | the report takes the place row lock (`for update`) before counting |
| 6 | Auth / RLS | **Yes**: new tables; admin-only fields; reporter homes | RLS on, zero policies, no table grants; residents' JSON built by one function that never includes `source`, `evidence`, `ref`, `updated_by` or a home id; s69 asserts the exact key set; anon cannot execute any new function; another community's member gets nothing |
| 7 | Rollback | Pre-launch, additive | §4 rollback; app parts revert by `git revert` |
| 8 | Visual drift | **Yes**: a busy map (≈ 75 places + homes) with 8 colours | shared pins / key / sheet only; colours checked against the reserved four; side-by-side screenshots EN + AR against the reference screens; UI review |
| — | Abuse | Two colluding homes close a place | it goes to Places to Check at once; an admin undoes it in one tap; counts show on the card |
| — | Cross-lane | NTB, FBR, EVL, APP touch the same files (§10) | marker blocks + `CMP-shared-changes.md`; integration one lane at a time |
| — | Users notice it behaves differently | Homes tab and search must feel unchanged | regression rows + the existing spec |

**Top 3:** (1) a bad import silently misplaces or duplicates the researched list (#1); (2) admin-only fields or a
reporter's home leak to residents (#6); (3) the map gets cluttered or colours clash with the reserved signals (#8).

## 10. Files other lanes may also touch

| File | CMP part | Other lane |
|---|---|---|
| `commons/community/community.js` | b, c | **FBR** ("Suggest Info" on the Info tab and its empty state) |
| `commons/community/index.html` | b (script tag for `strings/cmp.js`) | **NTB** (bell in the top bar of every signed-in page; its own pack tag) |
| every page's `index.html` (pack tag) | b | **NTB**, FBR / EVL / APP if they add packs |
| `commons/admin/core.js` (`admCommunityHtml` rows) | d | **FBR** (feedback rows / area admins' requests in Organizer Tools), **APP** (moves Organizer Tools entry in My Home, not core.js; low risk) |
| `commons/admin/admin.js`, `admin/index.html` | d | **FBR** (Organizer Tools requests view), **NTB** (top bar) |
| `commons/assets/icons.js` | b | **NTB** (crossed-out bell glyph) |
| `commons/assets/map.js` | b | none known |
| `commons/assets/tokens.css` (protected) | b | NTB uses `--jc-danger` (no edit expected) |
| `commons/assets/api.js` (`JC_HELP_PAGE`, protected) | b–d | **FBR** (Help "Ask Us"), **APP** (My Home help targets), **NTB** |
| `commons/help/content-sections.js`, `content-organizers.js` | b–d | **EVL** (Help → Events), **FBR** (feedback / Ask Us), **APP** (My Home), **NTB** (Notifications) |
| `commons/legal/content-privacy.js` | c | **FBR** (WhatsApp number line) |
| `tests/e2e/specs/stub.js`, `backends.js` (protected) | b–d | all lanes |
| `tests/sql/00_grants.test.sql` | a | **FBR** (feedback RPCs) |
| `jc_private.records_retention` (live body) | a | **FBR** if it adds a WhatsApp-number purge |
| `docs/design.md` | b | EVL (folded past events), NTB (bell) |

## 11. Proposed ROADMAP edits (for the coordinator; this lane does not edit ROADMAP.md)

Under CMP: replace "needs `/plan-change` + `/db-rehearse`" with "planned 2026-12-20 (`docs/plans/CMP-plan.md`,
contract `docs/plans/CMP-contract.md`): CMP-a DB → CMP-b map + Places → CMP-c Report Status → CMP-d Organizer Tools";
and replace "Open for Zeeshan: the kind list … and whether places also get a list tab" with the C1 kind list (Places
tab already decided).
