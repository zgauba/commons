# PV2 — Pets profile v2 — plan
Status: final (Zeeshan 2026-12-14: "defaults are good"). Per-PR contracts: `PV2a-contract.md`, `PV2b-contract.md`,
`PV2c-contract.md`.
Plan: `/plan-change` in session, 2026-12-14 (PV2 lane of the parallel build, `docs/plans/PARALLEL-lanes.md`)
Spec: `docs/plans/ROADMAP.md` → "### Pets profile v2"; wireframes `docs/design/wireframes/pets-v2-r6/`
(`Main`, `PetEdit`, `PetMissing`, `PetsList`).

## 0. Scope

**Tier: Cross-layer** (new columns + a changed RPC body + the pet page, editor, list and missing box).
Split into three PRs (§9). All new fields are optional; a pet with none of them looks exactly as it does today.

In:
- New pet fields: **breed** (free text, per-species suggestions), **sex** (female / male / unknown), **neutered /
  spayed** (yes / no / unknown: the Cats register's choices), **age** (exact birthday, or "about N years old" stored as a
  birth year), **size** (small / medium / large; dog and cat only, per-species guidance).
- **Fill-ins** ("prompts"): up to 2 of "Known for…", "Favourite spot in Jubail…", "Will do anything for…", 80 characters each.
- **Badges** as emoji chips with fixed keys: **Good to know** (amber, shown first; 🧭 Wanderer is the existing `wanderer`
  flag) and **Personality** (neutral, up to 4, some hidden per species).
- **Missing**: Good to know chips inside the red box, **Wanderer hidden** while missing (box, hero and list card).
- List cards: breed on the meta line, Good to know only (max 2, then "+N"), never Personality.

Out (later, per ROADMAP): automatic badges (🎂 birthday this week, Golden Oldie, New to Jubail), the birthday
shout-out on the Commons home (HV2), any Cats-module lookup of owned cats' neutered status, Organizer Tools edits of
these fields.

## 1. Manifest + inventory (read-only)

`docs/architecture.md` LAST VERIFIED 2026-12-14 (RE-2 apply): fresh. Re-check at build start; > 14 days → `/manifest` refresh before PV2a.
Live checks run 2026-12-14 (read-only, Supabase MCP on `qrpxfssdeeuzmsmlbtbu`):
- `jc_pets`: 9 active owned pets (7 with a description), 2 wanderers, 1 missing; 9 archived strays — **all in the
  `e2e` test community** (Jubail has no pets: module off, 0 accounts). No real resident data is at stake; the
  description question (Q6) is a product choice, not a data-loss one.
- Live pet RPC signatures (pg_proc): `jc_pet_save(p_pet uuid, p_fields jsonb)`, `jc_pet_card(p_pet uuid,
  p_viewer_home uuid)`, `jc_pet_get(p_pet uuid)`, `jc_pets_list(p_filter text)` — match the repo migrations.

| Layer | Touched? | Check |
|---|---|---|
| `jc_pets` table | **Yes**: new columns (§3) | `20261104000000_s4_pets.sql` + later `alter table` grep |
| `jc_pet_save` | **Yes**: body only (accepts more `p_fields` keys); signature unchanged | s4_pets.sql (only definition; grep finds no later replace) |
| `jc_pet_card` (internal) | **Yes**: returns the new fields; feeds `jc_pet_get`, `jc_pets_list` | latest body: `20261119140000_pets_admin_missing.sql` |
| `jc_pet_get`, `jc_pets_list`, `jc_admin_pets_list`, `jc_pets_alerts` | Not touched (they pass `jc_pet_card` through / don't need the fields) | read their latest bodies (`pets_care_v2`, `cc7d_strays_off`, `r5b2b0`) |
| `jc_pet_retire`, `jc_pets_retention`, restore | Not touched: archive keeps descriptive fields today (description is kept for the 30-day restore); new fields follow the same rule | `pets_admin_missing.sql` `jc_pet_retire` body |
| Snapshots (`t4a`) | Not touched: counts pets only | `20261105020000_t4a_snapshots.sql:89` |
| `commons/pets/pets.js`, `pets.css` | **Yes** (lane-owned, not protected) | read in full |
| `commons/assets/strings/pv2.js` (lane-owned pack) | **Yes**: every new PV2 key, EN object first, AR twin second | strings split #51 (ea6b7a7); `PARALLEL-lanes.md` |
| `commons/assets/strings.js` + `strings/pets.js` (protected) | Only via `PV2-shared-changes.md` (`pt_err_BAD_FIELDS`, `pt_desc`, `pt_desc_help` live in `strings/pets.js`) | grep in `strings/pets.js` |
| `tests/e2e/specs/backends.js` | **Yes**: v2 fixtures inside the PV2 block, own `Object.assign(module.exports, …)` | marker commit 8f17fbb |
| `commons/admin/admin.js` / `admin.css` | Not touched: Organizer Tools → Pets shows species · Pet and moderation only | grep `wanderer|description|jc_pet` in admin.js |
| `commons/assets/landing.js` | Not touched (home v2 is HV2's) | grep pets in landing.js: alerts only |
| `blocks.js`, `api.js`, `app.css`, `tokens.css` | Not touched: reuse only (see §2) | — |
| `docs/design.md` | **Yes** (not protected): a "Badges" and "Multi-pick toggles" entry | §2 |
| `docs/architecture.md`, `ROADMAP.md` | Protected, no PV2 block → `PV2-shared-changes.md` | lane rule |

## 2. Prior art (reuse, decided)

| Building block | Existing piece | Decision |
|---|---|---|
| Hero (photo + name + meta + chips) | `jcHeroHtml({ chipsHtml })` (`blocks.js`) | Reuse; Good to know chips go in `chipsHtml` |
| Status chips | `.chip`, `.chip.warn`, `.chip.miss` (`app.css`) | Good to know = **`.chip.warn`** (amber, design.md "heads-up" signal) — no new colour. Wanderer moves from plain `.chip` to `.chip.warn` ("clearly visible"). Personality = plain `.chip`. Tint: Q7 |
| Pick-one choices (sex, neutered, size, age mode) | `.opts button[aria-pressed]`; `jcPillsHtml` (`blocks.js`, Cats editor) | Reuse `jcPillsHtml` (≤ 5 options each, design.md §1) |
| Multi-pick badge toggles (7 and 16 items) | none for a form (`jcChipsHtml({multi})` is a *filter* row) | Same `.opts button[aria-pressed]` look (wireframe), built by a pets.js helper (emoji in `aria-hidden` span). design.md gets a "Multi-pick toggles" row: allowed past 5 when each item is an independent on/off tag. Never `.chip` (chips are never tappable) |
| Sex / neutered values | `jc_cats.sex` (`female/male/unknown`), `jc_cats.sterilised` (`yes/no/unknown`) | **Same values and column names** (`sex`, `sterilised`) so a later Cats lookup needs no mapping |
| Facts on About | `jcFactsHtml(pairs, "ptFacts")` | Reuse; empty rows dropped |
| Fill-ins on About | `.desc` text / panel | Plain `<ul class="ptprompts">` of panels in pets.css (wireframe), matching `.panel` tokens |
| Breed suggestions | none | Native `<input list>` + `<datalist>` (no new component; any text accepted) |
| Missing box | `jcAlarmHtml(id, text, bodyHtml)` | Reuse; chips go in `bodyHtml` |
| List card | `jcCardHtml({ linesHtml })`, `.head` chip row | Reuse |
| WhatsApp share | `waText(p)` + `jcWaShareHtml` | Reuse; Good to know line appended for a missing pet (Q3) |
| Photo viewer, pet tabs, sightings, map | as today | Unchanged |

**Screens to match**

| New / changed screen | Must match |
|---|---|
| Edit pet (v2 fields) | Today's Pets edit form (`docs/design/pet-edit.jpg`: Kind of animal pills, checkboxes) + Cats cat editor's Sex / Sterilisation pills; layout from `wireframes/pets-v2-r6/PetEdit.dc.html` |
| Pet page, About | Today's pet page About tab (hero, `#ptFacts`); layout from `Main.dc.html` |
| Pet page, missing | Today's missing alarm (`docs/design/pet-sightings.jpg`); layout from `PetMissing.dc.html` |
| Pets list cards | `docs/design/pets-list.jpg`; layout from `PetsList.dc.html` |

## 3. Database (PV2a)

One migration `supabase/commons/migrations/2026121xxxxxxx_pv2_pets_profile.sql` (header names `qrpxfssdeeuzmsmlbtbu`).
Rehearsed with `/db-rehearse` (dry run only); **live apply at integration** (lane rule).

`alter table public.jc_pets add column` (all nullable or defaulted, so existing rows are valid at once):

| Column | Type / check | Notes |
|---|---|---|
| `breed` | `text`, 1–40 chars | `jc_clean_line` on save |
| `sex` | `text not null default 'unknown'`, `in ('female','male','unknown')` | = `jc_cats.sex` |
| `sterilised` | `text not null default 'unknown'`, `in ('yes','no','unknown')` | = `jc_cats.sterilised`; shown as Neutered (male) / Spayed (female) / Neutered or spayed |
| `birth_year` | `smallint`, 1990–2100 | "about N" stores `this year − N` |
| `birth_month` | `smallint`, 1–12 | needs `birth_year` |
| `birth_day` | `smallint`, 1–31 | needs `birth_month`; valid date (`make_date` in a check) |
| `size` | `text`, `in ('small','medium','large')` | check: `size is null or species in ('dog','cat')` |
| `prompts` | `jsonb not null default '[]'` | array ≤ 2 of `{k, t}`; `k` in `known_for / fav_spot / anything_for`, distinct; `t` 1–80 chars — checked by an immutable helper `jc_pet_prompts_ok(jsonb)` |
| `good_to_know` | `text[] not null default '{}'` | `<@ {no_feed, ask_first, escape, good_dogs, good_cats, good_kids}` (Wanderer stays the `wanderer` boolean) |
| `personality` | `text[] not null default '{}'` | `<@` the 16 keys, `cardinality ≤ 4` |

Exact birthday vs "about": **`birth_day is not null` = exact; `birth_day is null` = about** (no extra flag).
"Not in the future" is checked in the RPC (a table check can't use `now()`).

**RPCs** — no signature changes (CLAUDE.md rule for live RPCs; cached pages keep calling the same names):
- `jc_pet_save(p_pet, p_fields)`: `create or replace`, **same signature**. Allowed keys grow from 5 to 15
  (`breed, sex, sterilised, birth_year, birth_month, birth_day, size, prompts, good_to_know, personality`).
  Each key is applied only when present (`p_fields ? 'k'`), so a cached old app that sends the 5 old keys changes
  nothing else. Arrays are de-duplicated server-side; a species change to bird / rabbit / other clears `size`; any
  bad value → `BAD_FIELDS` (existing code, existing handler).
- `jc_pet_card(p_pet, p_viewer_home)`: `create or replace`, same signature, returns the 10 new keys. Every member who
  can read a card today reads them (pet data only; no new audience).
- Nothing else changes. No new RPC is needed.

**Order dependency:** the PV2b/PV2c app sends the new keys, which today's server rejects (`BAD_FIELDS` on unknown
keys). PV2a must be **live before** PV2b deploys (premortem P1).

## 4. Privacy / PII

Pet data only — no new personal data, no new audience: the new fields reach exactly the members who already read a
pet's card (`jc_pet_card`). Two free-text fields (breed, fill-ins) can carry anything an owner types, like today's
description; the editor's help line says "Keep names and phone numbers out" (new string). Archive / restore treat the
new fields like `description` today (kept with the archived row for the 30-day restore). Nothing to third parties.

## 5. App design (PV2b + PV2c)

- **Edit form** order (wireframe): Name · Photos · Kind of animal · *About {name}* (Breed with datalist · Sex ·
  Neutered/spayed + Cats-programme help line · Age: pills "I Know the Birthday · Roughly", then a date input or
  "About [N] years old" · Size, hidden for bird/rabbit/other, help line changes with species) · *In your words*
  (2 rows: a prompt `select` + text input with `n / 80` counter) · *Good to know* toggles (Wanderer first, its help
  line) · *Personality* toggles (max 4; at 4 the rest are `disabled` and a line says "4 picked: untick one…") ·
  Microchipped · Save · Remove.
  Species switch updates only the dependent parts (size block, personality list, datalist) — never a full redraw that
  re-opens a picker (design.md D9). Form state survives the language switch (as today).
- **About tab:** facts rows Breed · Sex (· Neutered/Spayed) · Age · Size · Lives at · Microchipped (a row with nothing
  isn't shown); Personality chips; "In their family's words" fill-ins.
- **Saving the age:** the edit form always sends all three `birth_year / birth_month / birth_day` keys together
  (nulls included), never one alone: the server merges a lone key with the stored ones (PV2a db review L2).
- **Age text:** exact → "4 years old" / "7 months old" / "Under a month old"; about → "About 4 years old" (this year −
  birth year; "Under a year old" for 0). Year taken in the community's timezone (`jcDateOf(…, cfg)`).
- **Hero:** Good to know chips (amber) + "Yours"; while missing, the Good to know chips move into the red box and
  Wanderer is dropped everywhere.
- **List card:** "Dog · Golden Retriever"; up to 2 Good to know chips then "+N"; missing card shows Missing + Good to
  know without Wanderer.
- **Emoji:** `<span aria-hidden="true">🧭</span>` + label from the dictionary; keys → emoji table lives in pets.js.
- **Per-species personality** (client-side only; the server accepts any of the 16 keys): hidden for a species ⇒ not
  offered in Edit, not sent on Save, not shown on the page. Proposed table in Q4.

## 6. Done when

The rows below are the plan's full list. Each PR's own contract carries its rows (`PV2a-contract.md` rows 1–5,
`PV2b-contract.md` rows 6–8 + 15–16, `PV2c-contract.md` rows 9–16): merge-check refuses a PR with more or fewer than
one `docs/plans/*-contract.md` file, so this plan is `PV2-plan.md` and each PR adds only its own contract.

| # | PR | Check | Proof | Pass/Fail |
|---|---|---|---|---|
| 1 | PV2a | The household saves every new field and reads it back through `jc_pet_get` and `jc_pets_list`: breed "Saluki", sex male, sterilised yes, birth 2022-03-14, size large, 2 fill-ins, 3 Good to know keys, 4 Personality keys | SQL slice `s51_pv2_pets_profile.test.sql` (rolled-back dry run, `build_dryrun.sh`) | |
| 2 | PV2a | Each bad value is refused with `BAD_FIELDS` and changes nothing: sex "x", sterilised "maybe", size on a bird, size "huge", 3 fill-ins, a fill-in of 81 chars, two fill-ins with the same prompt, an unknown prompt key, 5 Personality keys, an unknown badge key, birth year next year, 31 February, a day without a month, breed of 41 chars | same SQL slice | |
| 3 | PV2a | An old-app save (only `species, name, description, wanderer, microchipped`) still succeeds and leaves all 10 new fields as they were; `jc_pet_save` and `jc_pet_card` identity arguments are identical before and after the migration | SQL slice + `pg_get_function_identity_arguments` query in the dry run | |
| 4 | PV2a | Changing a dog with size large to a bird clears its size; a neighbour's save on someone else's pet still gets `NOT_FOUND`; a Pets admin's card read shows the same new fields as a resident's | SQL slice | |
| 5 | PV2a | Post-merge: after the live apply, the 9 active (`e2e`) pets keep their name, description, wanderer and microchipped values (counts before = after) and every new field is at its default | live read-only count query before/after apply, recorded in the PR | |
| 6 | PV2b | A household member edits a pet: types a breed (the datalist offers that species' suggestions), picks sex, neutered, "Roughly · about 4 years", size; Size disappears when the kind is changed to Bird; fills 2 prompts (counter shows n / 80, a third isn't offered); Save sends exactly those values in `p_fields`; reopening Edit shows them. A save that leaves every v2 field untouched sends only today's 5 keys (existing "add then edit" test unchanged) | e2e `pets-v2.spec.js` (stubbed `jc_pet_save` args asserted with `toEqual`) | |
| 7 | PV2b | The About tab shows Breed, "Male · Neutered", "About 4 years old" (birth year 2022, clock frozen at 2026-12-14), Size Large and both fill-ins; a pet with no v2 data shows exactly today's About tab (Lives at, Microchipped, description) | e2e `pets-v2.spec.js` with `page.clock` + existing `pets.spec.js` green | |
| 8 | PV2b | Switching to Arabic mid-edit keeps every typed v2 value; the form and About read right-to-left with Arabic labels | e2e (AR) | |
| 9 | PV2c | Edit: 7 Good to know toggles (Wanderer first) and Personality toggles; after 4 Personality picks the others are disabled and a line says so; a dog isn't offered the cat-only badges, and switching a cat with "Bird Watcher" to a dog drops it from the save | e2e `pets-v2.spec.js` | |
| 10 | PV2c | Pet page: Good to know chips (amber) in the hero before any tab, Personality chips on About; each emoji is `aria-hidden` and the chip's accessible text is its label | e2e (DOM: `[aria-hidden=true]` span, `toHaveText`) + `a11y.spec.js` green | |
| 11 | PV2c | A missing pet with Wanderer + Escape artist + Ask before petting: the red box shows Escape artist and Ask before petting, Wanderer appears nowhere on the page or its list card; after "is back home" Wanderer returns | e2e | |
| 12 | PV2c | List cards: "Dog · Saluki" meta line, at most 2 Good to know chips then "+N", never a Personality chip | e2e | |
| 13 | PV2c | The amber chip text has a contrast ratio ≥ 4.5:1 on its background in the light and the dark theme | e2e computed-style contrast check (both themes) | |
| 14 | PV2c | The WhatsApp message for a missing pet ends with its Good to know labels (Wanderer excluded) | e2e asserts `#ptWaText` | |
| 15 | all | No regressions: `pets.spec.js`, `admin-pets.spec.js`, `admin-pet-reports.spec.js`, `desktop.spec.js`, `strings-parity`, `a11y`, `button-case`, `design-guard` green; the full SQL suite green in the dry run | CI + local affected specs | |
| 16 | PV2b/c | Edit form, About, missing box and list card side by side with their reference screens (§2 table), EN and AR | `docs/qa/pv2/*.jpg` from `/shot` | |

## 7. Premortem

Shared catalog (BUILDING_APPS §0.5) first, then PV2-specific.

| # | Mode | Exposed? | Mitigation | Row |
|---|---|---|---|---|
| P1 | **Order / contract drift**: PV2b app reaches commons.ae before PV2a is live → every Save fails with `BAD_FIELDS` (unknown keys) | **Yes — biggest risk** (integration applies migrations "one at a time", app deploys on merge) | PV2a merges and is applied live first (integration step 3), and row 5 is proved before PV2b merges; PV2b's PR body names the dependency. Belt and braces: Save sends a v2 key only when its value differs from the loaded card (on Add: only when set), so a save that doesn't use the new fields still works against an old server | 3, 5 |
| P2 | Silent data corruption: an old cached app's save wipes new fields | Low: server applies only keys present | SQL row 3 | 3 |
| P3 | Lost information: description dropped in favour of fill-ins, so a missing poster loses "red collar, white paw" | Yes if Q6 = drop (live rows are only `e2e` test data) | Default keeps it (Q6); if dropped, the column stays (hidden), never deleted, in v1 | 7 |
| P4 | Species change leaves a size on a bird → check violation → generic error | Yes | Server clears size on species change; client hides it | 4, 6 |
| P5 | Year boundary / timezone: "about 4 years" flips at UTC midnight, not Abu Dhabi | Yes | Year from the community tz; tests freeze the clock (`page.clock`), no sleeps | 7 |
| P6 | Visual drift: 16 toggles + 7 toggles make the edit form very long on a phone | Yes | Personality toggles inside the same panel; design.md row; screenshot row 16. Option: collapse Personality behind a `details` (ask only if the screenshot looks bad) | 16 |
| P7 | Emoji not rendering (🛟, older Android) / read aloud twice | Yes | Label always present; emoji `aria-hidden` | 10 |
| P8 | Amber chips fail contrast in the light theme | Possible | Reuse `.chip.warn` tokens (already used), measured | 13 |
| P9 | Parallel lanes: strings/backends conflicts | Low | New keys only in the lane-owned `strings/pv2.js`; `backends.js` only inside the PV2 block; `git diff main` check at integration | 15 |
| P10 | The existing `pets.spec.js` "add then edit" test asserts the exact old `p_fields` | Not with the P1 rule (untouched v2 fields aren't sent), so it stays as is and doubles as the old-server proof | If it ever needs changing, say why in the PR — never loosen it to go green | 15 |
| P11 | Cost blowout / scheduled jobs / third parties | No: no paid layer, no job | — | — |
| P12 | Free text carries personal data (a child's name in "Will do anything for…") | Low, same as description today | Help line; Pets admins can archive as today (Q8) | — |

## 8. Test plan

- **SQL** (PV2a): new slice `tests/sql/s51_pv2_pets_profile.test.sql` (s51 reserved for PV2; MK / R6 take others), own community `testvillepv2`, style of `s43_name_required.test.sql` (pg_temp `as()` / `err()`
  helpers). Covers rows 1–4. Full suite in a rolled-back dry run (`/db-rehearse`).
- **e2e** (PV2b, PV2c): new `tests/e2e/specs/pets-v2.spec.js` using `petsBackend()` plus v2 fixtures in the PV2
  block of `backends.js` (exported with `Object.assign(module.exports, { PV2_PETS })`). The existing stub's `card()`
  omits the new keys — the app must treat absent keys as "not set" (that's also the old-server case); a PV2 backend
  wrapper adds them. Clock frozen with `page.clock.setFixedTime`. EN + AR, Chromium mobile; WebKit in CI.
- **Visual:** `/shot` EN + AR of edit, About, missing, list → `docs/qa/pv2/`, side by side with the references.
- **Reviews** (data tier for PV2a: database + security; screen-logic tier for PV2b/c: code-reviewer), saved under
  `docs/qa/` on each PR branch before merge.

## 9. PR split

| PR | Contents | Depends on | Size (est.) |
|---|---|---|---|
| **PV2a — DB** | migration (columns, `jc_pet_prompts_ok`, `jc_pet_save` + `jc_pet_card` replaced), SQL slice, db/security reviews | — | ~200 SQL + ~180 test |
| **PV2b — fields + fill-ins** | pets.js edit form + About facts + fill-ins + age text; pets.css; `strings/pv2.js` (EN+AR); backends PV2 fixtures; `pets-v2.spec.js` part 1; design.md note | PV2a live | pets.js +~230, css +~25, strings +~120, backends +~40, spec +~280 |
| **PV2c — badges + missing + list + share** | badge tables, toggles, hero / About / missing / card chips, Wanderer rule, WhatsApp line; `strings/pv2.js` (badges EN+AR); spec part 2; design.md "Multi-pick toggles" row | PV2b | pets.js +~150, css +~15, strings +~70, spec +~250 |

Total ≈ 9 files, ~1,550 lines (about 40% tests). Each app PR is over the 200-line soft budget because strings EN+AR
and tests dominate; logic per PR stays ~150–230 lines.

## 10. Questions (answered: Zeeshan 2026-12-14, "defaults are good")

| # | Question | Recommended default | Why | Status |
|---|---|---|---|---|
| Q1 | Good to know chips: in the hero (under the name) or on the About tab? | **Hero** | A neighbour sees "Ask before petting" before tapping any tab (wireframe). | Decided by Zeeshan 2026-12-14: Hero |
| Q2 | List cards: Good to know only, at most 2 (then "+N")? | **Yes** | Cards stay short; Personality is for the pet page. | Decided by Zeeshan 2026-12-14: Yes |
| Q3 | Should the WhatsApp missing-pet message carry the Good to know labels (not Wanderer)? | **Yes, missing messages only** | A finder reading only WhatsApp needs "Please don't feed me" / "Escape artist". | Decided by Zeeshan 2026-12-14: Yes, missing messages only |
| Q4 | Hide some Personality badges per species? Proposed: 🐦 Bird Watcher = cats only; 🥏 Fetch Pro, 🌊 Water Lover, 🧸 Gentle Giant = dogs only; 🏖️ Beach Bum, 💨 Zoomies = dogs and cats (+ rabbits for Zoomies); the rest for all. | **Yes, this table** | Stops odd pairs like a fetching budgie; easy to change later (client-only). | Decided by Zeeshan 2026-12-14: Yes, this table |
| Q5 | "About 4 years old" is stored as a birth year, so it reads 5 next year on its own. Wanted? | **Yes** | Ages never go stale, same reason size replaced weight. | Decided by Zeeshan 2026-12-14: Yes |
| Q6 | The wireframe has no free description box (today's form has one). Keep it? | **Keep it**, relabelled "How to recognise them (optional)" and shown in the missing box | It's the "red collar, white paw" text a finder needs; the fun fill-ins don't do that job. | Decided by Zeeshan 2026-12-14: Keep it, relabelled "How to recognise them (optional)" and shown in the missing box |
| Q7 | Good to know chips: today's amber outline (`.chip.warn`, used for "Private location") or the wireframe's filled amber tint? | **Today's amber outline** | No new look to add or contrast-check; the tint can follow in Home v2 if wanted. | Decided by Zeeshan 2026-12-14: Today's amber outline |
| Q8 | Can the Pets team clear an owner's fill-in or breed text, or is archive enough? | **Archive is enough for v1** | Same as description today; no moderation tool to build. | Decided by Zeeshan 2026-12-14: Archive is enough for v1 |
| Q9 | List card short labels (wireframe shows "Ask first" for "Ask before petting")? | **No: same label everywhere** | One string per badge in EN and AR; "+N" keeps cards short. | Decided by Zeeshan 2026-12-14: No: same label everywhere |
| Q10 | Missing box heading: wireframe says "If you find her" — we don't store pronouns. OK as "If you find Luna"? | **Yes, the name, no pronoun** | Sex is optional and may be unknown. | Decided by Zeeshan 2026-12-14: Yes, the name, no pronoun |


Decided (Claude) 2026-12-14: the description relabel (Q6) uses new keys `pt2_desc` / `pt2_desc_help` in the lane's own
`strings/pv2.js` instead of editing `pt_desc` / `pt_desc_help` in the protected `strings/pets.js`, and the v2 test
fixtures use a wrapper inside the PV2 block of `backends.js` instead of changing `card()`: both keep each PR testable
without a shared change (`PV2-shared-changes.md` §2 and §3).
