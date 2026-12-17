# R8F — contract
Status: proposed 2026-12-17 (Claude; intent check pending)
Plan: /plan-change in session, 2026-12-17 (lane R8F, `docs/plans/PARALLEL-lanes.md` "Lanes (batch 2)"; scope = the three
ROADMAP R8 items: map tile fallback + Vantor credit, shared text toolbar name + U+061C, Pets chip wrap)

Scope tier: **screen logic** (shared map kit + shared text toolbar; no schema, no RPC, no migration, no cost).
Reserved migration version `20261217130000` stays unused.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Satellite tiles refused (every request to `server.arcgisonline.com` fails): on the Events map, on the organizer venue pin picker and on a Pets sighting's small still map, the map switches by itself to Street tiles (Street tiles visibly loaded), and on the two maps with a layer button the button then reads "Satellite" ("قمر صناعي" in Arabic), so it still names the other layer | new e2e `tests/e2e/specs/map-tiles.spec.js` (routes the Esri host to fail, asserts a loaded `tile.openstreetmap.org` tile and the button text), EN and AR || Pass (map-tiles.spec.js: Events EN + AR, venue pin EN + AR, Pets still map) |
| 2 | Street tiles refused while the person has picked Street (Events map, Street chosen): the map switches by itself to Satellite tiles and the button reads "Street" | `map-tiles.spec.js` || Pass (map-tiles.spec.js "Street picked and refused") |
| 3 | Both tile hosts refused (offline): the map switches at most once and then stops; after the switch no further request goes to the first host while the map is not moved, nothing loops, the page shows no error, and the layer button still works (one tap shows the other layer, the text flips) | `map-tiles.spec.js` (request counter per host, taken after the fallback layer's batch finishes, no sleeps) || Pass (map-tiles.spec.js "both hosts refused"; no page error) |
| 4 | When tiles load normally nothing switches: the Events and Courts maps open on Satellite with the button reading "Street", and tapping it shows Street with the button reading "Satellite" (today's behaviour) | existing `events.spec.js` and `courts.spec.js` layer-toggle cases pass unchanged || Pass (events.spec.js "event map: satellite / streets toggle", courts.spec.js toggle; map-tiles "nothing switches") |
| 5 | The satellite credit on every map reads "Imagery © Esri, Vantor, Earthstar Geographics"; the word "Maxar" appears nowhere under `commons/` | `map-tiles.spec.js` asserts `.leaflet-control-attribution` text; `grep -ri maxar commons/` returns nothing || Pass (map-tiles.spec.js credit text; `grep -ri maxar commons/` empty) |
| 6 | The text toolbar's numbered-list button (shows "1.") has a spoken name that contains what it shows: "1. Numbered list" in English, "1. قائمة مرقّمة" in Arabic; the other four buttons keep today's names (Heading, Bold, Underline, Bulleted list) | e2e `getByRole("button", { name })` in `admin-info.spec.js` (Info editor) and `admin.spec.js` (Events editor) || Pass (admin-info.spec.js "R8F toolbar names" en + ar; admin.spec.js "R8F Events editor") |
| 7 | The R6c accessibility check on the Info editor runs with no rule turned off (the `label-content-name-mismatch` exemption deleted) and finds no serious or critical issue in English or Arabic; the same full check passes on the Events editor's description toolbar | `admin-info.spec.js` "axe en/ar: Info list, editor, pin" with the `["label-content-name-mismatch"]` argument removed; one new axe case in `admin.spec.js` on the Events editor || Pass (admin-info.spec.js axe en + ar, no rule off; admin.spec.js "R8F Events editor" axe) |
| 8 | Pasting or typing Arabic text that holds U+061C (Arabic letter mark) into an Info page body (EN or AR box) or an event description leaves no U+061C in the box, keeps every other character and puts the cursor right after the pasted text; saving that Info page then succeeds (the save request carries no U+061C) instead of being refused | e2e in `admin-info.spec.js` (box value, caret position, captured save payload) and `admin.spec.js` (event description box value) || Pass (admin-info.spec.js "R8F Info body"; admin.spec.js "R8F Events editor", re-agreed: Info bodies only) |
| 9 | On the Pets list at 360px and 390px wide, EN and AR, a card with "🚫 Please don't feed me" shows every word of the label (no word cut, no "…", nothing past the card's edge), and no letter sits on or outside the chip's curved border; a chip that fits on one line looks exactly as today (same height, fully rounded ends) | e2e DOM check in `pets-v2.spec.js` (chip `scrollWidth <= clientWidth`, chip box inside the card box, text equals the full label) + screenshots `docs/qa/r8f/pets-list-{en,ar}-{360,390}.png` || Pass (pets-v2.spec.js "R8F list card chip" 360/390 × en/ar; docs/qa/r8f/pets-list-*.png) |
| 10 | Side by side with their references: the Pets list after the fix next to `docs/qa/pv2/pv2c-list.png` (EN and AR); the Events map after a forced satellite failure next to the same map loading normally | `docs/qa/r8f/` side-by-side screenshots (`/shot`) || Pass (docs/qa/r8f/pets-list-side-by-side.png, events-map-side-by-side.png) |
| 11 | No regressions: `events.spec.js`, `courts.spec.js`, `cats.spec.js`, `pets.spec.js`, `pets-v2.spec.js`, `looks-pins.spec.js`, `admin.spec.js`, `admin-info.spec.js`, `a11y.spec.js`, `desktop.spec.js`, `strings-parity.spec.js` pass locally (Chromium mobile, with the `R8F-shared-changes.md` stub change applied); `design-guard` passes with no new baseline line; CI is green on the PR head | local run counts + CI || Pass locally (12 specs: 567 passed; design-guard OK; tests/ci 4 of 5 files green, affected-specs has 1 failure that also fails on main); CI on the PR head pending |

Agreed 2026-12-17 (Claude; intent check PASS, contract 85633c17, session cdbb2242-f3a2-4a46-ae48-8e42684ed294). The
Status line above is left as first committed: the PASS is tied to that exact version.

| # | Amendment (Zeeshan 2026-12-17: "Yes to approve changing the test setup so map tiles return an invisible 1×1 image, and should R8F also strip those other rejected characters") | Proof | Pass/Fail |
|---|---|---|---|
| 12 | In an Info page body box (EN and AR), pasting text that holds any character the server refuses in Info text leaves none of them in the box, keeps every other character, puts the cursor right after the pasted text, and the page then saves. The refused set is exactly the live `jc_info_text` class (read live 2026-12-17, same as migration `20261215130000`): U+0001–0008, U+000B, U+000C, U+000E–001F, U+007F–009F, U+061C, U+200B–200F, U+2028–202E, U+2060–2069, U+FEFF. Tab and line breaks stay. Event descriptions keep every character their server allows (`jc_clean_text` removes only control characters and direction overrides itself), so an event description keeps U+200D (zero-width joiner, inside a joined emoji) and U+061C | e2e in `admin-info.spec.js` (one paste per refused range, box value, cursor position, captured save payload) and `admin.spec.js` (event description keeps U+200D and U+061C) || Pass (admin-info.spec.js "R8F Info body", 23 samples across every refused range; admin.spec.js keeps U+200D / U+061C) |

Re-agreed 2026-12-17 (self): #8: U+061C is stripped in the Info body boxes only, not in event descriptions: the
event server (`jc_clean_text`) allows it, and Zeeshan's amendment (row 12) is to strip what the server refuses, no
more. Row 12 widens the stripped set for Info bodies to the server's full class. Tighter for Info, narrower for
events only where the server allows the character.
Re-agreed 2026-12-17: #8 — Zeeshan accepted the narrower row 8 (his choice, verbatim: "Accept narrower
(Recommended)"): event text keeps the characters the events server allows (U+061C, U+200D); Info page bodies strip
exactly what their server refuses (row 12).
Re-agreed 2026-12-17: S1 (stub tiles as a 1×1 PNG) approved by Zeeshan, his words quoted in row 12's header.

Decided (Claude): **fallback trigger = a finished batch with zero tiles loaded**, not the first `tileerror`. Leaflet
1.9.4 (vendored, `commons/assets/vendor/leaflet-1.9.4/leaflet.js`, `_tileReady`) fires the layer's `load` event when every
visible tile has finished, errors included. The swap runs only when that batch had ≥1 error and 0 loads, so one bad
tile among good ones never swaps, and a per-tile trigger can't fire dozens of times.
Decided (Claude): **one automatic swap per map, never back.** A `fellBack` flag on the map stops a second automatic
swap (both hosts down = offline: one swap, then the map stays as it is). The person's own taps on the layer button
still switch freely. The automatic swap calls the page's `onLayer` like a tap does, so Events / Courts / Pets / Cats
remember the working layer for their redraws.
Decided (Claude): **one helper for both tile paths.** `jcMapLayers` (big maps, pin picker) and `jcMiniMap` (Pets
sightings still map, satellite only today, no button) both use the same fallback helper in `map.js` (EXTRACT-in-place,
no copy).
Decided (Claude): **the toolbar name is built in `rich.js`** (`"1. " + jcT("rich_ol")`, numbered-list button only),
not by changing `rich_ol` in `strings.js`: the core strings file is protected, and the composed name carries the
visible "1." in both languages. axe 4.14 (`tests/e2e/node_modules/axe-core/axe.js`, `isHumanInterpretable`) skips
single-letter and symbol-only text, so "H", "B", "U" and "•" don't trip the rule; only "1." does.
Decided (Claude): **U+061C is stripped in the editor box (`jcRichToolbar`, on input), not only when drawing.** The
server refuses it on save (`jc_info_text`, migration `20261215130000_r6c_info_text_alm.sql`); dropping it at render
would leave the refusal in place. The box is only rewritten when the character is present, with the selection
restored. It also applies to event descriptions (same toolbar): an invisible mark, harmless to drop there.
Decided (Claude): **Pets chip: every word stays, the chip may wrap but becomes a tidy rounded box.** Seen in
`docs/qa/pv2/pv2c-list.png` (only "me" wraps) and estimated from `app.css` (card text width ≈ 148px at 390px wide,
≈ 133px at 360px; the chip needs ≈ 160px; estimate, to be measured at build time): a two-column card is narrower than
"🚫 Please don't feed me", so "one line" is only possible by cutting the label ("…") or a shorter label. Both are ruled out by
the agreed PV2c contract, row 4 ("each with the same full label as on the pet page ('Ask before petting', not a short
form)"), and it is a safety message. Fix in `commons/pets/pets.css` (not protected): card chips get a 10px corner
radius (a one-line chip is ~19px tall, so it still renders as a full pill) and the emoji + text stay together, so a
wrapped chip reads as a rounded label instead of text squeezed into a pill. If Zeeshan wants one line instead, the
choice is ellipsis vs a shorter card label, and either needs PV2c row 4 re-agreed.
Decided (Claude): **the e2e stub must serve tiles as a real 1×1 PNG** (today a 204 with an empty body, which the
browser treats as a failed image, so with the fallback every map in every spec would swap). `tests/e2e/specs/stub.js`
is protected and has no R8F block: the change is in `docs/plans/R8F-shared-changes.md`, applied at integration; the
lane applies it locally (uncommitted) to run its specs.

Measured 2026-12-17 (Chromium, iPhone 13 profile): "🚫 Please don't feed me" needs 156.8px on one line; a list card's
text is 146px wide at 390px and 131px at 360px (it fits at 430px: 166px). Arabic "من فضلك لا تطعمني" needs 128.5px and
fits at both widths. So one line in English needs 11–26px more than the card has: the 10px-radius call holds.
Found while building: removing a layer inside Leaflet's own "load" event throws ("Cannot read properties of null
(reading '_fadeAnimated')"); the switch now runs right after that step (`setTimeout 0`), and row 1's Events test fails
on any page error (checked: it fails without the fix).
