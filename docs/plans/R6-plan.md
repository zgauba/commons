# R6 — The Community (Map · Homes · Info) — plan
Status: **final 2026-12-14** (Zeeshan: "defaults are good"; every open question decided, §10). Contracts, one per PR
(merge-check takes exactly one contract per PR): `docs/plans/R6a-contract.md` (DB), `R6b-contract.md` (resident page),
`R6c-contract.md` (Info editor).
Made by `/plan-change` in the R6 lane, 2026-12-14. Lane rules: `docs/plans/PARALLEL-lanes.md`. Shared-file changes:
`docs/plans/R6-shared-changes.md`. Roadmap entry: `docs/plans/ROADMAP.md` "### R6 — The Community".

## 1. Scope

**In**
- A new resident page `commons/community/` with three sub-tabs (Zeeshan 2026-11-30): **Map · Homes · Info**.
  - **Map**: every home in the directory that has a pin, on the shared big map. Pin popup = home label, village,
    distance from your home, **Directions**.
  - **Homes**: the same homes as a list: village dropdown, number search, sort **By Number · Nearest Home · Nearest
    Me**, each card with **Directions** (pinned homes only) and **Show on Map**.
  - **Info**: curator-written pages (Emergency & Helpful Contacts, Buses, Waste & Recycling, more as needed), each
    opening its own screen: text (EN + AR) plus optional rows (name, line, up to two buttons: Call · Email ·
    Directions · Link).
  - **Borrow from Neighbours card** (Zeeshan 2026-12-14) at the top of the Info list: links to the Borrow page (MK
    lane's module `borrow`; path assumed `marketplace/?tab=borrow` until MK confirms, Q9). Shown **only** when
    `cfg.modules.borrow.enabled === true` (`jcModuleOn(cfg, "borrow")`); hidden when off or when the key doesn't exist
    yet, so R6 can integrate before MK. Client only: no R6 database change for it.
- Organizer Tools → Community → **Info**: list of pages, add / edit / hide / reorder a page.
- The Community becomes a **switchable module** (key `community`), off for Jubail until a community admin turns it on
  (ROADMAP launch rule: "every other module … stays off at launch and is switched on later by Jubail's community admins").

**Out**
- **Parcel notice** (no notification channel; moved to after launch, ROADMAP). The wireframes' "Parcel for This Home"
  buttons are not built.
- Meetups (removed 2026-11-30). Home hiding (removed by HH 2026-11-12: every home in `jc_homes` is listed).
- Optional per-home extras (ROADMAP "stay opt-in"): nothing in v1. No names, no members, no contact details on any
  home, ever.
- A full island home list (see Open question Q1: recommended out of v1).
- File upload for timetables (Open question Q3: recommended out of v1; a **Link** row points to the operator's page).
- Any Info content in this repo (pages are typed by admins in the editor; see §5).

## 2. Inventory (what exists today; verified 2026-12-14)

| Layer | Fact | Source |
|---|---|---|
| DB | `jc_directory_list()` returns `[{village, type, building, number, lat, lng}]` for **every** home of the caller's community (members only via `jc_me()`); **no module check**; no client calls it today | `20261111160000_hh_remove_home_hiding.sql:63`; `grep -rn jc_directory_list commons/` = none |
| DB | Live: **jubail has 0 homes**, e2e has 12 (10 pinned). Jubail villages: ain-al-maha, marfaa, marsa (parent marfaa), nad-al-dhabi, seef, souk (delivered); bada, rimas (upcoming). Jubail `modules` has no `community` key (= off) | read-only query, Supabase MCP, 2026-12-14 |
| DB | `jc_admin_module_set` accepts only `events, bookings, pets, cats`; its header says R6 adds `community` | `20261211120000_am1a_module_switch.sql:9,30` |
| DB | RM section names already accept `community` | `20261110120000_rm_module_labels.sql:87` |
| DB | `jc_assert_admin(scope)` passes for the scope **or** `community`; `jc_admin_log_add` + `jc_admin_log` exist | `20261211140000_aac_…sql`, `s1_identity_homes.sql:213` |
| App | `nav.js` has `{ key: "community", …, page: false }` with **no `module:`**; `landing.js` hub always lists `community` (Coming Soon); comment "has no module flag" | `nav.js:18`, `landing.js:179-181` |
| App | Strings (split 2026-12-14, #51): `module_community`, `module_community_desc` ("Find any home and get directions — no addresses needed.") live in the **core** `commons/assets/strings.js` (EN :29, AR :402); **no** `cta_community`. R6 owns `commons/assets/strings/r6.js` (empty, loaded by every page): every new R6 key goes there, EN object first, AR twin second | `strings.js`, `strings/r6.js` |
| App | `borrow` module (MK lane) doesn't exist yet; `jcModuleOn(cfg, key)` returns false for a missing key | `api.js` `jcModuleOn` |
| App | Organizer Tools → Community is a settings-row list (`admCommunityHtml`), wired in `VIEWS.home` with `on("…Open")` | `admin.js:563-576, 744-752` |
| Docs | Wireframes `docs/design/wireframes/pets-v2-r6/Community{Map,Homes,Info}.dc.html`, `Info{Buses,Contacts,Editor}.dc.html` | read 2026-12-14 |

## 3. Prior art (design.md read first; inventoried Events, Courts, Pets, Cats)

| Building block | Existing version | Decision |
|---|---|---|
| Page shell, top bar, help "?", language | every module `index.html` (e.g. `pets/index.html`), `jcHelpOpen` (`nav.js:315`) | REUSE (copy the shell markup as every module does; CSP line kept in sync, no storage path needed) |
| Sub-tabs Map · Homes · Info | `jcTabsHtml` / `jcTabsWire` / `jcTabPanel` | REUSE |
| Full map, popups, labels, Find Me, Street/Satellite, fit to screen | `jcBigMap`, `jcMapPopups`, `jcPopHtml`, `jcKeySheet`, `jcFindMe`, `jcMapFit` (`map.js`) as used by Events / Courts / Pets / Cats | REUSE |
| Home pin glyph | `jcGlyphPin` + Events' house pins | REUSE (`jcGlyphPin({ inner: house icon })`; no new pin CSS) |
| Directions | `jcDirLink` / `jcDirectionsUrl` (Google Maps, walking) | REUSE (never built inline, design.md §6) |
| Distance + nearest-first | `jcHomePin`, `jcOrigin`, `jcNear`, `jcFmtDist` | REUSE |
| Sort choice By Number · Nearest Home · Nearest Me | `jcSortChoiceHtml` / `jcSortChoiceWire` (Events `events.js:946` has all three) | REUSE (same three as Events) |
| Number search | `jcSearchHtml` (accent / Arabic-digit tolerant) | REUSE |
| Village filter | dropdown (`select`, design.md §1: list that grows); `jcVillageName`, `jcVillageCmp` | REUSE (dropdown; Marsa listed under Marfaa via `parent_key`; upcoming villages left out) |
| Home label + number order | `jcHomeLabel`, `jcHomeNumCmp` (`api.js:287,355`) | REUSE |
| List card (Homes) | List cards + Card actions (design.md §3) | REUSE |
| Info page list | Settings rows `ul.setrows > li > button.setrow` (+ `.hot` for "updated") | REUSE (wireframe CommunityInfo draws exactly this) |
| Info page body | `jcRich` (escape-first markers) | REUSE |
| Info rows (contacts, stops) | Record rows `ul.care` is for histories; no "row with Call / Email buttons" exists | NEW: `.inforows` in `community.css` (uses `.btn ghost small` buttons, no bare-element rules). Searched: `grep -rn "tel:\|mailto:" commons/` = only the hub's WhatsApp/links; nothing reusable |
| Borrow card on Info | Pets → "Report to Cats" link shown only while `cats` is on (`pets.js:315`, `jcModuleOn(cfg, "cats")`) | REUSE the pattern: a `.setrow` styled like the other Info rows, an `<a>` not a button |
| Call / Email / Link buttons | none shared (`tel:` / `mailto:` not used) | NEW, kept in `community.js` (one use; promote on a 2nd) |
| Info editor form | Edit pet form, `.panel` + Save + danger zone; `jcRichToolbar` (Events description) | REUSE |
| Row pin for a Directions button | `jcPinPickerHtml` + `jcPinPicker` | REUSE |
| Admin log | `jc_admin_log_add` + Organizer Tools log view (`LOG_KEYS`) | REUSE (new actions added to `LOG_KEYS` inside the R6 block) |
| Module on/off | AM-1 `jc_admin_module_set` + Modules screen `MD_KEYS` | REUSE (add key `community`) |
| "Something out of date? Tell us" | T5.3 feedback on My Home (`home/#feedback`, `jc_feedback_send`) | REUSE (link). Note: it reaches the platform owner, not the community admins (Q6) |
| Organizer Tools page | `admin.js` views + `setRow` | REUSE |

### Screens to match

| New / changed screen | Must look like | Decision |
|---|---|---|
| Community → Map | Cats → Stations map / Pets Map tab (`qa/ds-4c/c-stations.jpg`) | MATCH |
| Community → Homes | Events list with sort choice (By Number · Nearest Home · Nearest Me), cards like Organizer Tools list cards (`design/admin.jpg`) | MATCH |
| Community → Info | Organizer Tools → Community settings rows | MATCH |
| Info page (Contacts, Buses) | Pet page facts layout spacing (`design/pet-stray.jpg`): title, "Updated …" sub line, `h2.group` labels, rows | MATCH (rows are NEW markup on that frame) |
| Organizer Tools → Info list | Organizer Tools → Community / Households | MATCH |
| Organizer Tools → Edit Info page | Edit pet (`design/pet-edit.jpg`) + Events editor rich-text toolbar | MATCH |
| Hub card + bar button | existing module cards / bar buttons | MATCH |

## 4. Database design (R6a)

All in one migration `supabase/commons/migrations/2026121X…_r6a_community.sql` (header names `qrpxfssdeeuzmsmlbtbu`).
Rehearsed with `/db-rehearse` (dry run only in the lane; live apply at integration).

**Table `jc_info_pages`**
| Column | Type / rule |
|---|---|
| `id` | uuid pk default `gen_random_uuid()` |
| `community_id` | text not null → `jc_communities` |
| `sort` | int not null default 0 |
| `title_en` | text not null, 1–60 chars |
| `title_ar` | text null, ≤ 60 (falls back to EN) |
| `line_en`, `line_ar` | text null, ≤ 100 (the one line under the name) |
| `body_en`, `body_ar` | text null, ≤ 4000 (rich-text markers, stored plain) |
| `rows` | jsonb not null default `[]`, `jsonb_typeof = 'array'`, validated by `jc_private.info_rows_ok(jsonb)` (≤ 40 rows; each `{name_en ≤60, name_ar?, line_en? ≤100, line_ar?, btns: ≤2 of {k: call\|email\|dir\|link, v}}`; call = `^\+?[0-9 ]{3,20}$`; email = one `@`, ≤ 120, no spaces; link = `https://` ≤ 300; dir = `{lat, lng}` in range) |
| `hidden` | boolean not null default false |
| `marked_at` | timestamptz null ("Mark as updated": shows "updated" on the Info tab for 7 days) |
| `updated_at` | timestamptz not null default now() (also the edit-clash check) |
| `updated_by` | uuid null → `auth.users` on delete set null (never returned to residents) |

RLS on, no policies (functions only, like every `jc_` table). Cap: ≤ 30 pages per community (checked in save, `TOO_MANY`). `created_at` (tie-break for order).

**Functions**
| Function | Who | Does |
|---|---|---|
| `jc_info_pages()` | authenticated member (`jc_me`), module `community` on | Visible pages in `sort` order, full content, `updated_at`, `recent` (= `marked_at` within 7 days). No `updated_by` |
| `jc_admin_info_list()` | `jc_assert_admin('community')` (Q2) | All pages incl. hidden, with `updated_at` |
| `jc_admin_info_save(p_id uuid, p_page jsonb, p_seen timestamptz, p_mark boolean)` | community admin | `p_id` null = create (cap 30, appended last); else update only if `updated_at = p_seen`, else `STALE` (two admins editing). Validates every field; `BAD_FIELDS` with the field name. Logs `info_save {page}`. Returns the page |
| `jc_admin_info_hide(p_id, p_hidden)` | community admin | Hide / show; no-op if unchanged; logs `info_hide {page, hidden}` |
| `jc_admin_info_move(p_id, p_up boolean)` | community admin | Swap with the neighbour above / below; logs nothing (order only) |
| `jc_directory_list()` | unchanged signature | **Body change**: + `perform jc_module_on(v_comm, 'community')`. Safe: no client calls it; it is not a sign-up-class RPC |
| `jc_admin_module_set` | unchanged signature | Body: allowed keys + `community` (see cross-lane note below) |

**Cross-lane note (module switch).** `jc_admin_module_set`'s allowed-key list is changed by two lanes: R6 adds
`community`, MK adds `marketplace` and `borrow`. Whichever lane integrates second must not overwrite the other's key.
Rule at integration: **every rewritten function body (`jc_admin_module_set`, `jc_directory_list`) starts from the live
definition pulled at that moment** (`pg_get_functiondef`), never from the lane's copy of an older migration; the R6
migration file is regenerated from it before apply. The module-switch SQL tests of both lanes run in the same
rolled-back dry run (Done-when 12). Same for `MD_KEYS` in `admin.js` (shared change S6): integration merges both
lanes' keys.

No delete in v1 (hide is reversible; follows soft-archive thinking). Data change: `e2e` community gets
`modules.community = {enabled: true}` only; its Info pages are typed in the editor like any community's (no content in
migrations). Jubail: **no data change**. Admin functions don't check the module flag: admins prepare Info before
switch-on. Errors follow the house codes: `NOT_ADMIN`, `NOT_FOUND`, `BAD_FIELDS`, `STALE`, `TOO_MANY`, `MODULE_OFF`.

Grants: `revoke … from public, anon; grant … to authenticated` on all five new/changed public functions;
`tests/sql/00_grants.test.sql` list updated.

**Rollback** (pre-launch, one transaction): drop the five new functions, drop `jc_info_pages`, re-create
`jc_directory_list` and `jc_admin_module_set` from their previous migrations, remove `community` from e2e modules,
delete the history row.

## 5. PII and privacy

- **Homes**: village, type, building, number, pin. **No names, no members, no counts per home.** Same data members
  already receive from `jc_directory_list` today (just unused). Residual exposure: the list reveals *which* homes have
  joined Commons, to other signed-in members of the same community only. Disclosed on screen: "Shows homes that have
  joined Commons. Homes only: no names." (wireframe copy).
- **Info**: organisations only. The editor says "No personal phone numbers or names of residents. Organisations
  only." The server can't tell a personal number from an office one; the line plus the admin log is the control.
- `updated_by` is stored for the admin log only; residents see "Updated 12 Nov by the community team".
- **Nothing real in this public repo**: the community security number, management contacts etc. live in the private
  Ops Reference and get typed into the editor by an admin. Migrations and fixtures carry `[placeholder]` text only.
- Emergency numbers 999 / 998 / 997 are **not verified by this plan**: "verify before launch" (ROADMAP). They are
  typed by an admin, not hard-coded.
- No new personal data is collected. No storage bucket (no uploads in v1).

## 6. Done when → per-PR contracts

The observable checks live in the three contract files, one per PR. Mapping from the planning rows:

| Planning row (2026-12-14 draft) | Contract |
|---|---|
| 6 server rules, 7 module switch (server half), 10 post-merge live, 12 cross-lane dry run, + directory shape kept for the villa-number follow-on | `R6a-contract.md` |
| 1 map, 2 homes list, 3 show on map, 4 Info + page, 7 hub card / bar / module-off page, 11 Borrow card, 8 regression, 9 visual | `R6b-contract.md` |
| 5 Info editor + admin log + edit clash, 7 Modules screen (five sections), 8 regression, 9 visual (editor) | `R6c-contract.md` |

## 7. Premortem (shared catalog §0.5)

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| — | **Biggest risk: the section opens empty.** Jubail has **0 homes** today; with "joined homes only", Map and Homes show nothing at switch-on, and only a fraction of the island later. Residents read "find any villa" and find nothing | Yes | Empty state written for it ("No homes have joined yet…"); copy changed from "any home" (shared change S5); Info works on its own; module stays off until admins choose (AM-1). Real fix is Q1 option B, parked |
| 1 | Silent data corruption | Info `rows` jsonb could hold a shape the page can't draw | Server validates every row (`info_rows_ok`); client draws only known keys/kinds (`jcOwn`), skips anything else; SQL slice row 6 |
| 2 | Silent zero-output | Module on but RPC fails → blank tab | Every tab has loading / error / empty lines; `MODULE_OFF` drawn as a message; e2e rows 1, 7 |
| 2b | Config drift | Jubail `modules` has no `community` key; AM-1 treats missing as off ✓. Hub/bar read config each load ✓. Stale cached page after deploy calls new RPCs only on the new page | Nothing extra; `jc_directory_list` signature unchanged so old pages (none use it) can't break |
| 3 | Cost | None (no paid APIs). Directory returns all homes in one call: at ~1,000 homes ≈ 80 KB | Fine for v1; note for Q1-B |
| 4 | Contract drift | `jc_directory_list` shape used by a new caller | Shape unchanged; stub in `backends.js` mirrors it |
| 5 | Race | Two admins edit one page | `p_seen` check → `STALE` (row 5, 6) |
| 6 | Auth / RLS | New admin RPCs; module check added to the directory | `jc_assert_admin('community')`; grants test; SQL row 6 covers non-admin, anon, other community, module off |
| 2b′ | Config drift: Borrow card | MK's final Borrow path differs from the assumed `marketplace/?tab=borrow` → dead link | Path is one constant in `community.js`; Q9 asks MK; Done-when 11 asserts the href, so a change is one line + one test |
| 7 | Rollback | Migration | Down script in the header; app: revert PR + nav `page: false` |
| 8 | Visual drift | New page + new rows piece | Screens-to-match table, visual row 9, design-guard |
| — | Name clash: module key `community` = admin scope `community` | `jcRuns(me, "community")` is true for every community admin, so The Community sorts first in their default bar | Acceptable (they run it); noted in shared change S1; test the default bar for a Pets-only admin is unchanged |
| — | Placeholder or wrong emergency numbers shipped | Info typed by admins | Nothing seeded for Jubail; launch-gate line "verify 999 / 998 / 997" stays in ROADMAP |
| — | Users notice Info behaves differently from Events descriptions | Same `jcRich` renderer | REUSE |

## 8. Test plan

- **SQL slice** `tests/sql/s50_community.test.sql`: rows of Done-when 6 + module-set accepts `community` + e2e data
  present; `00_grants.test.sql` list +5. Run in `build_dryrun.sh` (rolls back; proves nothing persisted).
- **e2e** `tests/e2e/specs/community.spec.js` (rows 1–4, 7 module-off, 11 Borrow card on / off / key missing, AR RTL smoke), `admin-info.spec.js` (row 5),
  `modules.spec.js` updated (four → five sections). Fixtures `communityBackend()` + `INFO_PAGES` inside the R6
  block of `backends.js`, exported with their own `Object.assign(module.exports, …)` line. No sleeps, no retries.
- `strings-parity.spec.js` covers the new EN/AR keys automatically.
- Screens: `/shot` Map, Homes, Info, Contacts, Info editor, EN + AR.

## 9. PR split

| PR | Contents | Depends on |
|---|---|---|
| **R6a — DB** | migration (table, 5 functions, 2 body changes, e2e data), SQL slice, grants test | — |
| **R6b — resident page** | `commons/community/{index.html, community.js, community.css}` (incl. the Borrow card), strings in `strings/r6.js`, nav + landing shared changes, `community.spec.js`, `communityBackend` fixtures | R6a (stubbed tests can run before apply) |
| **R6c — Info editor** | Organizer Tools Info list + editor (R6 blocks of `admin.js` / `admin.css`), Modules key, admin shared changes, `admin-info.spec.js`, `modules.spec.js` | R6a |

Build size estimate: ~13 files touched/added, ~2,400 lines (migration ~350, SQL test ~250, `community.js` ~550,
CSS ~70, `index.html` ~70, admin additions ~380, strings ~175 EN+AR in `strings/r6.js`, e2e ~480, fixtures ~130). Over the 200-LOC
budget by design: split as above, each PR reviewable alone.

## 10. Decisions (were the open questions)

Zeeshan 2026-12-14: "defaults are good". Each row: **Decided by Zeeshan 2026-12-14: <the proposed default>**.

| # | Question | Decision | Why |
|---|---|---|---|
| Q1 | "Find any villa": which homes does The Community show? **A** only homes that joined Commons · **B** a full Jubail home list an admin loads (needs a source such as the developer's or community manager's plot list, permission to use it, and fields village + number + pin only, never owners) · **C** A plus a "Search in Google Maps" link for a number not found | Decided by Zeeshan 2026-12-14: **A for v1**, with an honest empty state; B parked as a follow-up once a list with permission to use it exists. Skip C | A needs no new data and no new privacy question. B is the only way to cover the island, but the source and the right to use it are unknown. C: Google Maps probably doesn't know Jubail villa numbers (I cannot confirm), so the link would mostly fail |
| Q2 | Who edits Info: community admins, or a new "Info editors" role? | Decided by Zeeshan 2026-12-14: **Community admins** | No new role, grant screen or check-constraint change; a role can be added later without a schema rewrite |
| Q3 | Bus timetable: upload an image/PDF, or link to the operator's page? | Decided by Zeeshan 2026-12-14: **Link row only** in v1 | Upload adds a storage bucket, file rules and a PDF viewer; a link stays current when the operator changes times |
| Q4 | Where does the Info content (buses, waste days, contacts) come from, and who types it in before switch-on? | Decided by Zeeshan 2026-12-14: **You or a community admin type it in the editor** from the private Ops Reference; nothing in the repo | The repo is public; contacts must stay out |
| Q5 | Directions: open Google Maps (as Events, Courts and Cats do today), or offer Apple Maps on iPhones? | Decided by Zeeshan 2026-12-14: **Google Maps, walking**, same as everywhere else | One behaviour across the app; Google's link also opens on iPhones |
| Q6 | "Something out of date? Tell us" goes to the existing feedback form, which reaches the person who runs Commons, not the community admins. OK? | Decided by Zeeshan 2026-12-14: **Yes, reuse it** | No new inbox; you can pass it on |
| Q7 | Wording: the hub card says "Find any home and get directions". With A, change it to "Find a neighbour's home and get directions"? | Decided by Zeeshan 2026-12-14: **Yes** | Avoids promising homes that aren't listed |
| Q9 | Borrow card: what path does the Borrow page live at, and should the card use Borrow's own section name if a community renames it? | Decided by Zeeshan 2026-12-14: **Assume `marketplace/?tab=borrow` and a fixed title "Borrow from Neighbours"** until MK confirms; switch to `jcModName("borrow")` if MK registers `borrow` in the section-name list | Keeps R6 independent of MK; one-line change later |
| Q8 | Emergency numbers 999 / 998 / 997: confirm before switch-on (not verified by this plan) | Decided by Zeeshan 2026-12-14: Keep the ROADMAP "verify before launch" line | Life-safety info; must be checked against an official UAE source |

## 11. After launch: estimate an unjoined villa's place from its neighbours (follow-on, not this build)

Zeeshan 2026-12-14: "eventually, I want to build a process where we can derive villa numbers based on what the
numbers are next it". Idea: when villas 12 and 16 have joined and are pinned on the same street, villa 14 probably sits
between them. Show it as an **approximate area labelled as an estimate**, never a confident pin, and only when two
joined neighbours on the same street bracket the number.

Risks to settle at its own `/plan-change`: numbering that isn't sequential along a street (odd / even sides,
cul-de-sacs, corner plots), plot numbers vs villa numbers, and a wrong estimate sending someone to the wrong door.

**What R6 keeps ready for it (checked 2026-12-14):** `jc_homes` stores `village_key`, `home_type`, `building` and
`number_raw` (+ normalised `number_norm`) in their own columns, separate from the pin (`lat`, `lng`, `pin_set_at`).
**There is no street column** anywhere in the schema (`grep -n street supabase/commons/migrations/*.sql` = nothing).
R6a does **not** add one: no source fills it today (residents don't enter a street; the Households editor has no
field), so an empty column would only add a check and a form field to maintain. The follow-on adds `street` with its
own data source. `jc_directory_list` keeps returning village / type / building / number apart from lat / lng
(R6a-contract row 3). ROADMAP line: R6-shared-changes S11.
