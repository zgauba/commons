# HDR — header lockup, module icons, hub tiles and the Organizer button (plan)

Status: planned 2026-12-21 (`/plan-change`, planning only: no app code, no migration applied)
Contract: `docs/plans/HDR-contract.md`
Zeeshan's words: `docs/plans/ROADMAP.md` entries **HDR** (2026-12-21) and **NTB3** (2026-12-21); confirmations of
2026-12-21 ("1. yes... 2. yes": NTB3 short card, and Organizer in an organizer's default bar until they customise).
Mockup: claude.ai artifact `QNVkqMPc9vvV291tbgs3Mu` (boards "Final: 36 px, home line under the icons",
"Commons on top, in green", "Stacked name, sized to fit", "The Community: new icon options" (A · Neighbours),
"Borrow: pointed heads, tightened", "All module icons").

## Scope tier

**Cross-layer.** A per-community setting in the database (`jc_communities.brand`, read by every page through
`jc_config_get`), a shared utility (the top bar on all 28 pages, `nav.js` bottom bar, `icons.js`), stored
preferences (`account.prefs.shell`), and Help. Full protocol.

## Manifest freshness

`docs/architecture.md` LAST VERIFIED 2026-12-20 (1 day: fresh). The change touches a `[live]` layer, so it was
re-queried read-only on 2026-12-21:

- `jc_communities`: 2 rows, `e2e` ("E2E Test Commons", no AR name) and `jubail` ("Jubail Commons" / «كومنز الجبيل»);
  `brand` is `{}` on both (the column exists since the foundation migration, is returned whole by `jc_config_get`
  and no screen reads it yet).
- `jc_config_get(text)` live body includes `module_labels` (the RM version, `20261110120000`), md5
  `1c550863fb11bb1f03c6d3cb40ca8fb7`.
- Migrations: **83 live vs 82 files on main.** `20261221130000 cmp_a_places` (CMP-a, PR #155) and
  `20261221100000 fbr_feedback_requests` (FBR-a, PR #154) are applied live, their PRs still open. Drift to note in
  the manifest at their merge, not here. HDR-a's migration must take a version after `20261221130000`.

## Split

`Decided (Claude)`: three PRs, in this order. Each has its own rows in the one contract (each row names its part).

| Part | What | Layers | Tier | Depends on |
|---|---|---|---|---|
| **HDR-a** | The place name as a per-community setting: `brand.place = {en, ar}` on `jc_communities`, set for `jubail` ("Jubail Island" / «جزيرة الجبيل») and `e2e` ("E2E Test"), with a check constraint. Via `/db-rehearse` | DB | data | nothing |
| **HDR-b** | The header lockup on every page (Commons green on top, place below, 36 px cropped ring, fit rules), the home line under the icons on the Commons home, module icons in module page headings, the new Neighbours and Borrow icons. Help | app + Help | screen logic | HDR-a applied live |
| **HDR-c** | Hub tile order + the Organizer tile (odd count centred), and Organizer becoming a choosable bottom-bar button (in the default bar until customised; older saved bars keep it). Help | app + Help | screen logic | nothing (may ship before or after HDR-b) |

Why split: the change touches the database plus two independent groups of screens; HDR-c changes how saved
preferences are read and written, which deserves its own review, and keeps HDR-b's diff to the header.

---

## Step 1 — Inventory (all layers)

| Layer (manifest) | Touched? | Check that ran |
|---|---|---|
| Supabase tables | **HDR-a**: `jc_communities.brand` gains `place`; one check constraint | live `select id, name_en, name_ar, brand from jc_communities` (2026-12-21); foundation migration `create table public.jc_communities` |
| Supabase RPCs | **Not changed.** `jc_config_get` already returns `brand` whole; no RPC body or signature changes | `grep -n "'brand'" supabase/commons/migrations/*.sql` (3 hits: foundation, s1, rm: all return `c.brand`); live md5 above |
| RLS / grants | Not touched: no new table, function or grant; `jc_communities` stays RLS-on, zero policies, no grants | foundation migration lines 30–31; no `grant` in the plan |
| Cron / Edge Functions / Storage | Not touched | none of `jc-photo-purge`, `jc-push-send`, the 14 cron jobs read `brand` (`grep -rn brand supabase/` = the 3 RPC lines + the column) |
| App: top bar | **HDR-b**: the mark + name markup is copied inline in **28 HTML files** (13 app pages, 15 Help pages); names filled by `jcCommunityName` (`assets/api.js:50`) into `#homeLink` / `#brand` | `grep -rl 'viewBox="0 0 96 96"' commons` → 28 files |
| App: Commons home header | **HDR-b**: `#brand` (h1), `#tagline` home line (`landing.js:362–364`), `.hdr-actions` bell · ? · language (NTB #152); `home.css` sizes (ring 30 px, h1 22 px) | `landing.js renderHub`, `assets/home.css` |
| App: module headings | **HDR-b**: the `h1` of Events, Bookings, Pets, Community Cats, The Community, Marketplace (Borrow is a Marketplace tab) | `grep -rn "<h1" commons/*/*.js` + module `index.html` |
| App: icons | **HDR-b**: `JC_ICONS.community` (almost the mark) and `JC_ICONS.borrow` in `assets/icons.js`; `tools` kept | `assets/icons.js` |
| App: hub tiles | **HDR-c**: `renderHub` keys `events, bookings, pets, cats, marketplace, borrow, community` (`landing.js:367`); `tileHtml`, `explainHtml`; `ul.tiles` grid in `home.css` | `landing.js:174–190, 362–372` |
| App: bottom bar | **HDR-c**: `nav.js` forces Organizer Tools before My Home (`jcTabBar`), `jcBarMax` = 3 chosen for organizers; `home/home.js` Settings shows Organizer as a fixed row (`set_admin_fixed`) and strips `admin` from saved tabs | `nav.js:1–160`, `home.js:380–500` |
| Stored prefs | **HDR-c**: `account.prefs.shell = {v:1, tabs, start, known}` read by `jcShellSaved`, written whole by `saveShell` via `jc_prefs_set` (no RPC change) | `nav.js:70–90`, `home.js:475–495` |
| Strings | **HDR-b/c**: new/changed EN + AR keys (`set_admin_fixed` goes, Organizer tile line, Settings help) | `commons/assets/strings/` |
| Help | **HDR-b**: none of the Help text describes the header lockup; the Help top bar itself changes (shared). **HDR-c**: "The Commons home" (tiles), "Your bottom bar", Organizers intro ("Organizer Tools is the … button in the bottom bar") EN + AR | `grep -rn -i "bottom bar\|tile" commons/help/content*.js` |
| Service worker / caching | Old cached pages keep the old header until the update banner; no `sw.js` change needed (pages are network-first per manifest) | `commons/sw.js` not in the diff (auto-merge deny list) |
| Cloudflare / DNS / GitHub | Not touched | no `_headers`, workflow or DNS change in any part |
| Paid APIs | None | Commons uses no paid API in these paths |

## Step 1b — Prior art

`docs/design.md` read first (Top bar, Page title, Bottom tab bar, Commons home tiles, icons rule in `icons.js`).

| Building block | Existing version | Decision |
|---|---|---|
| Header lockup (mark + name) | 28 inline copies of the mark SVG + `span#homeLink` / `h1#brand` | **EXTRACT**: one shared `jcLockupHtml(...)` / fill in `assets/nav.js` (top bar) used by every page and the Commons home; the 28 inline SVGs go. design.md "Top bar" entry updated |
| Community name text | `jcCommunityName(cfg, id)` + `localStorage jc_name` cache (`api.js`) | **REUSE + extend**: the cache also keeps the place, so pages don't flash "Commons" alone before config loads |
| Place-name setting | `jc_communities.brand` jsonb (public by definition, returned by `jc_config_get`, empty today) | **REUSE** the column; no new column or RPC |
| Fit-to-width text | HLF "…" rule on `#brand` (`app.css:22`), the tab bar's measured `.tight` (`nav.js` `fit`) | **REUSE** the measure-then-class pattern from the tab bar for the place's shrink-to-floor |
| Home line | `#tagline` under the name (`landing.js:364`) | **REUSE** the same text and element, moved under `.hdr-actions` |
| Module heading icon | Hub tiles `jcIcon(key, 24)`; For You `.fybadge` | **NEW** shared `jcModHeadHtml(key)` (h1 with `jcIcon(key, 20)`): no heading-with-icon exists (`grep -rn "<h1" commons`) |
| Module icons | `JC_ICONS` (`icons.js`), dots-only, 8 % dot rule, paw exception | **REUSE** the set; replace two glyphs; Borrow gets a stated exception like the paw |
| Hub tiles | `ul.tiles > li > a.tile` (`home.css`, design.md "Explore tile") | **REUSE**; Organizer tile is the same `a.tile`; odd-count centring is one grid rule |
| Organizer in the bar | `JC_DEST` entry `admin` (icon `tools`), forced in by `jcTabBar` | **REUSE** the registry entry; it becomes a normal choosable row in the existing Settings list |

**Screens to match**

| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| Top bar on every page (lockup) | Mockup board "Final: 36 px, home line under the icons" (event page EN) and today's event page top bar for spacing (`events/`) | MATCH the mockup; DEPART from today's lockup by decision (Zeeshan 2026-12-21) |
| Commons home header + home line | Mockup "Final" boards "Commons home header · English / Arabic" | MATCH |
| Module page heading with icon | Today's module headings (`design/pets-list.jpg`) + mockup "Event page · English" | MATCH (same h1 size and weight, icon added) |
| Neighbours and Borrow icons | Mockup "The Community: new icon options" option A, "Borrow: pointed heads, tightened" | MATCH |
| Hub tiles with Organizer tile | Today's Explore tiles on the Commons home (`/shot` hub member) | MATCH (same tile; order changes) |
| Settings → bottom bar with Organizer choosable | Today's Settings bottom-bar list (`home/?tab=account#bar`) | MATCH (Organizer becomes an ordinary row) |

## Step 2 — Impact map

| Change | Behaviour that changes | Who else consumes it | What could break | Assumption → how verified |
|---|---|---|---|---|
| a. `brand.place` set by migration + check | `jc_config_get` answer gains `brand.place` | every page's config read; `jc_config_get` is anon-readable | a malformed `brand` breaks nothing today (no reader), but an overwrite of `brand` would drop future keys | update merges (`brand \|\| …`), never replaces; SQL slice asserts other keys kept |
| a. check constraint | inserts/updates of `jc_communities` with a bad `place` refused | test slices insert communities without `brand` (CMP-a s71, FBR s69 create `testville…`) | a constraint that requires `place` would fail every slice that inserts a community | constraint allows `brand` without `place`; the whole suite runs in the dry run |
| b. shared lockup | 28 pages' top bar markup | Help pages (no config read: they show "Commons" + cached place), legal pages, admin, account | a page missing the shared script shows an empty bar; RTL order; back button + lockup + 3 icons at 320 px | e2e measures every page at 320 / 375 / 393 EN + AR |
| b. name block fit | the place shrinks to 11 px then "…" | long names in other communities (none live) | a second line or overlap with the icons | e2e with a 40-character stubbed place |
| b. home line under icons | moves from under the name | NTB header tests (`ntb-header.spec.js`: bell · ? · language order and size) | icon order / sizes shift | NTB tests run unchanged |
| b. heading icons | module `h1` gains an icon | `jcFocusKeep` lands on `h1`; section names (RM) in titles; `section-names.spec.js` reads h1 text | h1 text changes if the icon adds text | icon is `aria-hidden` SVG: h1 text unchanged; RM test runs unchanged |
| b. icons | Community and Borrow glyphs everywhere (tiles, bar, explainer, For You badges, Settings rows, Help) | `landing.spec.js "icons"` checks the dot rule | the 8 % rule test fails on Borrow's tightened heads | Borrow gets a named exception like the paw, test updated to the rule + exception |
| c. tile order + Organizer tile | hub tiles and explainer order | `home-v2.spec.js` asserts today's order | order assertions | test updated to the new order (the change itself) |
| c. Organizer choosable | `jcShell`, `jcTabBar`, `jcBarMax`, Settings, `saveShell` | every page's bar; old cached pages read the same `prefs.shell` | an organizer who saved a bar before HDR loses Organizer (their `known` already lists `admin`, so the "newly available" rule would not add it back) | a saved bar without the new marker is treated as "Organizer not yet chosen": Organizer shown; e2e case with a pre-HDR saved bar |
| c. old cached pages | an old page reading a new save that holds `admin` | old `jcShell` filters `admin` out of tabs, old `jcTabBar` adds it for organizers | an organizer who hid Organizer sees it again on an old cached page until it updates | accepted (cosmetic, self-heals on update) |

## Step 3 — Regression surface

- Every page: back button (left of the logo, mirrored in Arabic), `?` opens Help at the right section, language
  switch, bell (NTB) order bell · ? · language, 44 px tap height.
- Commons home: For You cards (NTB card, News Seen ✕), Explore tiles open their modules, "Coming Soon" tiles for
  switched-off core modules, What You Can Do Here, signed-out picker, role notes (AG-1).
- Section names (RM): a renamed module shows its own name in the bar, tiles and headings.
- Bottom bar for a resident: default bar unchanged (Commons + live modules, max 4 + My Home); a saved bar unchanged;
  a module switched on later still appears (the `known` rule); start page choice.
- Organizer Tools page itself still gated by the server for non-admins.
- Help: every `?` target exists; the Help top bar and breadcrumb (HLP sticky crumbs #158).
- Arabic: RTL mirroring, Arabic name «كومنز», strings parity EN ↔ AR.

## Step 4 — Proposal

Plain English: the top of every screen says **Commons** in green with the place underneath, beside a bigger dot
ring, so the name is never cut off; your home moves under the icons on the Commons home; each module's heading
shows its icon; The Community gets its own "neighbours" icon and Borrow's arrows are tightened; the hub tiles take a
new order with an Organizer tile for organizers; and Organizer becomes an ordinary bottom-bar button that organizers
can hide, still on by default.

- **Cost impact:** none (no paid API; one more small key in an existing config read).
- **Diff size:** HDR-a ≈ 60 lines (migration + SQL slice). HDR-b ≈ 250–300 lines, mostly deletions of the 28 inline
  SVGs (net smaller code); over the 200 soft cap because the lockup is extracted once instead of edited 28 times.
  HDR-c ≈ 150 lines + tests.
- **Migration:** yes, HDR-a, data + one check constraint, via `/db-rehearse` (dry run, both reviews, apply with its
  history row). No re-seed, no cache invalidation (pages read config each load; the `jc_name` cache updates on the
  next read).
- **Auto-merge:** HDR-a touches `supabase/**` and `tests/sql/**`; HDR-b and HDR-c touch `commons/assets/nav.js`
  and `landing.js` (deny list): all three need Zeeshan's "merge". This planning PR is `docs/plans/**` only.

`Decided (Claude)` lines: see the contract.

## Step 5 — Premortem

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Silent data corruption | **Yes (a, c).** a: the migration could overwrite `brand`. c: `saveShell` writes the whole prefs object | a: `brand = brand \|\| jsonb_build_object('place', …)`, slice asserts an existing key survives. c: keeps today's read-fresh-and-copy-every-key pattern; e2e asserts another prefs key survives a save (contract rows 1, 8) |
| 2 | Silent zero-output | **Yes (b).** Config read fails or `place` missing → the header quietly shows "Commons" alone | the place is cached with the name (`jc_name`) so a failed read still shows the last place; live query after apply proves `jubail` returns the place; e2e proves the stubbed place shows (rows 1, 3) |
| 2b | Out-of-band config drift | **Yes.** The place lives in the DB, edited only by migration; old cached pages show the old header | no admin editor (by decision); a new community's migration must set `place` (written into the migration header and design.md); old pages self-heal via the update banner |
| 3 | Cost blowout | No | — |
| 4 | Contract drift | Low: `jc_config_get` shape gains one nested key; old pages ignore it | — |
| 5 | Race / ordering | **Yes (c).** HDR-c save vs an old cached page's save | old saves lack the marker → treated as "Organizer not chosen yet" → Organizer shown; at worst an organizer sees Organizer again after an old page saved (gap accepted, cosmetic) |
| 6 | Auth / RLS regression | **Checked: not exposed.** No grant/RLS change; the Organizer tile and bar button are display only (`jcIsAdmin`), the admin page and every admin RPC stay server-gated | row 7/8 assert a non-organizer never sees the tile or the Settings row; no SQL grant changes (row 2 grants check) |
| 7 | Rollback | a: `update … set brand = brand - 'place'` + drop the constraint (a down script in the migration header). b/c: git revert; prefs saved by HDR-c with `admin` in tabs still read correctly by the reverted code (it filters `admin` out and forces it in) |
| 8 | Visual drift | **Yes (b, c).** 28 pages change at once | one shared lockup (EXTRACT), side-by-side screenshots against the mockup EN + AR at 320 / 375 (row 10); design-guard baseline must not grow |
| + | "Users notice this behaves differently" | Organizers who hid Organizer find Organizer Tools from the new hub tile | Help "Your bottom bar" + Organizers intro say where it is (row 11) |

## Open questions

None. The organizer default-bar rule was Claude's recommendation and is now **confirmed by Zeeshan 2026-12-21**
("2. yes"). The ROADMAP entry is updated in this PR.

## Decision log

- 2026-12-21: plan + contract written; split a / b / c. Intent check: FIX (0eea6521; row 2 live proofs were labelled post-merge, now before merge) → **PASS (2df6fb5f)**, the contract as first committed.
