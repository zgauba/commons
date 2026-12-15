# PV2 (Pets profile v2) — changes to existing lines of protected files

Lane rule: `docs/plans/PARALLEL-lanes.md`. Everything PV2 **adds** goes inside its own marked blocks
(`backends.js`); new strings go in the lane-owned pack `commons/assets/strings/pv2.js`. This file lists only the edits to **existing** lines (or additions in a
protected file that has no PV2 block). Zeeshan reviews them; they are applied at integration, one lane at a time.

Expected planning state (2026-12-14). Each row is confirmed or dropped at build time; line numbers are from `main`
ea6b7a7 (after the strings split #51) and will be re-found by the quoted text, not the number.

## Not touched at all
`commons/admin/admin.js`, `commons/admin/admin.css`, `commons/assets/nav.js`, `commons/assets/landing.js`,
`commons/assets/api.js`, `commons/assets/app.css`, `commons/assets/tokens.css`, `tests/e2e/specs/stub.js`, the core
`commons/assets/strings.js` and the other module packs (`strings/{events,bookings,cats,admin}.js`).
(Good to know reuses `.chip.warn` from `app.css` as is — if Zeeshan picks the filled amber tint (Q7), the rule goes in
`pets/pets.css`, which isn't protected, and no `app.css` line changes.)

## 1. `commons/assets/strings/pets.js` — the generic save error names only name and description
**Applied at integration, #INTEG** (EN + AR exactly as below; proof test added to `pets-v2.spec.js`: "a refused save says check the other answers", EN + AR).

| | |
|---|---|
| Location | `commons/assets/strings/pets.js`: EN `pt_err_BAD_FIELDS` (line ~196); AR `pt_err_BAD_FIELDS` (line ~393) |
| Before (EN) | `pt_err_BAD_FIELDS: "Something in the form isn't valid. Check the name (up to 40 characters) and description (up to 280).",` |
| After (EN) | `pt_err_BAD_FIELDS: "Something in the form isn't valid. Check the name (up to 40 characters), the description (up to 280) and the other answers.",` |
| Before (AR) | `pt_err_BAD_FIELDS: "هناك خطأ في النموذج. تحقّق من الاسم (حتى 40 حرفاً) والوصف (حتى 280).",` |
| After (AR) | `pt_err_BAD_FIELDS: "هناك خطأ في النموذج. تحقّق من الاسم (حتى 40 حرفاً) والوصف (حتى 280) وباقي الإجابات.",` |
| Why | The form gains 10 fields the server can refuse; the message would point at the wrong two. The editor validates client-side first, so this shows only on a stale or tampered form |
| Proof | `pets-v2.spec.js` "a refused save says check the other answers" (stub raises `BAD_FIELDS`) + `strings-parity` |

## 2. `commons/assets/strings/pets.js` — optional cleanup after PV2b (Q6 decided: keep + relabel)
**Applied at integration, #INTEG**: the second option, the two unused keys `pt_desc` / `pt_desc_help` deleted (EN + AR); `grep` of `commons/` and `tests/` found no caller. PV2b's `pt2_desc` / `pt2_desc_help` stay.

| | |
|---|---|
| Location | `commons/assets/strings/pets.js`: EN `pt_desc`, `pt_desc_help` (lines ~142–143); AR same keys (lines ~340–341) |
| Before (EN) | `pt_desc: "Description (optional)",` / `pt_desc_help: "Breed, color, collar: anything that helps a neighbor recognize them. Up to 280 characters.",` |
| After (EN) | `pt_desc: "How to recognise them (optional)",` / `pt_desc_help: "Color, markings, collar: anything that helps a neighbor recognize them. Up to 280 characters.",` |
| Before (AR) | `pt_desc: "الوصف (اختياري)",` / `pt_desc_help: "السلالة واللون والطوق: أي شيء يساعد جارك على التعرّف عليه. حتى 280 حرفاً.",` |
| After (AR) | `pt_desc: "كيف تتعرّف عليه (اختياري)",` / `pt_desc_help: "اللون والعلامات والطوق: أي شيء يساعد جارك على التعرّف عليه. حتى 280 حرفاً.",` |
| Why | Breed gets its own field, so the description's help must stop asking for it; the label says what the text is for (recognising a missing pet) |
| How PV2b does it without this change | Decided (Claude): PV2b uses new keys `pt2_desc` / `pt2_desc_help` in `strings/pv2.js`, so the old two become unused. At integration either apply the before → after above and switch pets.js back to `pt_desc*`, or simply delete the two unused keys (EN + AR). Not needed for any test |
| Proof | `pets-v2.spec.js` edit form label text (EN + AR) + `strings-parity` |
| Spelling note | "recognise" (UK) in the label vs "recognize" in today's help line: pick one at review — the app mixes both today |

## 3. `tests/e2e/specs/backends.js` — NOT NEEDED (kept for the record): the pets stub's `card()` drops the new fields

| | |
|---|---|
| Location | `petsBackend()` → `const card = (p) => { … return { id: p.id, kind: p.kind, … last_seen_at: p.last_seen_at \|\| null }; };` (lines ~519–529) |
| Before | `      last_seen: p.last_seen \|\| null, last_seen_at: p.last_seen_at \|\| null };` |
| After | `      last_seen: p.last_seen \|\| null, last_seen_at: p.last_seen_at \|\| null,`<br>`      ...(opts.v2 ? { breed: p.breed ?? null, sex: p.sex ?? "unknown", sterilised: p.sterilised ?? "unknown", birth_year: p.birth_year ?? null, birth_month: p.birth_month ?? null, birth_day: p.birth_day ?? null, size: p.size ?? null, prompts: p.prompts ?? [], good_to_know: p.good_to_know ?? [], personality: p.personality ?? [] } : {}) };` |
| Why | Without it, a v2 save in the stub is stored but never read back, so "reopen Edit shows the saved values" can't be tested. Behind `opts.v2`, every existing spec sees exactly today's card (also the "old server" case) |
| What PV2b does instead | Decided (Claude): a `pv2PetsBackend(opts)` wrapper inside the PV2 block that wraps `jc_pet_get` / `jc_pets_list` / `jc_pet_save` and merges the v2 keys from `st.pets` (more code, same effect) |
| Proof | `pets-v2.spec.js` rows 6–12 + every existing `pets.spec.js` test unchanged and green |

## 4. `docs/architecture.md` — Stack Manifest (no PV2 block)
**Applied at integration, #INTEG**: (b) was already on main (the `[live, PV2a 2026-12-14]` bullet); (a) folded into the 2026-12-15 LAST VERIFIED re-query entry.

| | |
|---|---|
| Location | (a) LAST VERIFIED line: new lead entry; (b) the Pets `[live]` bullets (R5a / R5b paragraph ~line 74): one new `[live]` sentence |
| Add (b) | `[live, PV2a <date>] **Pets profile v2** (`<timestamp>_pv2_pets_profile`): jc_pets + breed, sex, sterilised (Cats register values), birth_year / birth_month / birth_day (day null = "about"), size (dog / cat only), prompts (≤ 2 fill-ins), good_to_know[] (6 keys; Wanderer stays the boolean), personality[] (≤ 4 of 16); jc_pet_save accepts them (same signature; old 5-key saves unchanged); jc_pet_card returns them. Pet data only.` |
| Add (a) | `**PV2a apply**: <migration> applied + history row (<n> migrations = <n> files); jc_pet_save / jc_pet_card bodies replaced, signatures unchanged; function counts unchanged; live suite <n> checks.` |
| Why | Manifest-first rule: live schema changes are recorded the same session |
| Proof | Live `pg_get_function_identity_arguments` + column query after apply, pasted into the entry |

## 5. `docs/plans/ROADMAP.md` — status of the Pets profile v2 section (no PV2 block)
**Applied at integration, #INTEG** (heading ✅ DONE 2026-12-15 with #53 / #56 / #58; the open questions replaced by the answers from PV2-plan §10).

| | |
|---|---|
| Location | `### Pets profile v2  ·  DB + app  ·  after CC-7  (Zee 2026-11-18 — needs \`/plan-change\`)` (line ~311) and its "open questions" sentence |
| After | Heading: `### Pets profile v2  ·  DB + app  ·  ✅ DONE <date> (PV2a #…, PV2b #…, PV2c #…)`; the open-questions sentence replaced by Zeeshan's answers in one line each. Anything deferred (automatic badges, birthday shout-out) stays under "Later, not v1" |
| Why | ROADMAP is the plan of record |
| Proof | Doc diff in the last PV2 PR |

## Not needed (checked)
- `strings/pets.js` `pt_wanderer_chip` ("Wanderer"): unchanged — the 🧭 is a separate `aria-hidden` span in pets.js.
- help lines (`help_pets_*`, `help_pet_*`): no change in v1 (nothing about badges is a "how do I" question). Revisit if Zeeshan wants a line.
- `admin.js` pet rows (`pt_sp_… · pt_kind_owned`): unchanged; Organizer Tools doesn't show v2 fields in v1.
