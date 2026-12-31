# CMP: The Community map shows places, not just homes (plan)

Status: planned 2026-12-20; **refreshed 2026-12-31** for parts b, c and d. Part a (the database, migration
`20261221130000`) has been live since 2026-12-21. Nothing in b, c or d is built.
Contracts: `CMP-b-contract.md`, `CMP-c-contract.md`, `CMP-d-contract.md` (one per part). `CMP-contract.md` keeps part a's record.
Zeeshan's words: `ROADMAP.md`, entries **CIN** and **CMP**, 2026-12-20 to 2026-12-29.
Mockup: claude.ai artifact `5kNmoCoTP79WTnqH69fqC2`. It predates the rebrand and light mode: its layout and wording guide the
build, its colours don't, and its "You can report this place again in 30 days" line is withdrawn.
Real place data stays outside this repository. Every fixture, test and picture uses made-up places marked "(sample)".

## 0. What changed since 2026-12-20

| Then | Now | Whose decision |
|---|---|---|
| A court or pitch had no Report Status (old call C9) | Every place can be reported, courts included | Zeeshan 2026-12-29: "All places should be reportable by residents... if it's marked open on the app but isn't in reality, the residents should be able to report it... and vice versa for places not open yet" |
| One report per home per place every 30 days | **No such limit.** A home's latest answer counts; a change still needs two homes | Zeeshan 2026-12-29: "I do not agree with one report per place every 30 days ... we should not have that type of limit" |
| Six choices | Seventh choice "Not open yet", only on a place marked Open. Two homes → Not confirmed, and into Places to Check | Claude (the need is Zeeshan's, above; ROADMAP marks the choice as proposed) |
| Part c listed app work only | c needs its own small migration (section 4) | Follows from the three rows above |
| Courts come from Bookings | Confirmed: added once, in Bookings, shown in both | Zeeshan 2026-12-29: "we should not exclude them... yes they will show in Bookings but they should also show in the community" |
| "Book This Court" on every court | Only on a bookable one. A walk-on court says so and has no button: its Bookings link ends in an error message today. Jubail's own three courts will all be bookable (Zeeshan 2026-12-31: "Make all three bookable"); the app still handles walk-on courts for other communities | Claude (checked in `bookings.js`) |
| Unconfirmed places were an admin's judgement | Anything not confirmable is Not confirmed and waits for residents | Zeeshan 2026-12-29: "anything that isnt confirmable via Google Maps should be marked as unconfirmed and should wait for resident feedback via the app" |
| Nothing said about where pins come from | Never from Google. OpenStreetMap, a resident's Drop a Pin, or Zeeshan; OpenStreetMap is credited where used | ROADMAP, 2026-12-29 |
| Help and Privacy pages changed with each part | Not edited. Lines go into `LAUNCH-legal-help.md` | Zeeshan 2026-12-29: "Let's wait on privacy policy, terms, and help updates until the last thing before launch" |
| Dark mode only | Light and dark; pins keep their dark-mode colours on the map in both (LGT-b) | Existing rule |
| Kind icons in the app's dots style | Solid shapes from Mapbox's Maki set: dots can't be told apart at 18 px | Claude; Zeeshan accepts or refuses in b's pictures |
| New strings pack `cmp.js` | `strings/r6.js`, which is The Community's pack and is already on every page. A new pack would mean editing 29 pages, Help and legal among them | Claude |
| Views registered in `admin.js`; tile rules in the page | Views are in `admin/views.js`; the security headers are in `commons/_headers` and already allow both tile sources | Checked in the code |
| "Coming Soon (n)" fold is new | `jcFoldHtml` (`blocks.js`) exists: reuse | Checked in the code |

Still as decided on 2026-12-20: one map with tabs Map · Homes · Places · Info; chips and Filters; the key in Map Labels, never
under the map; four statuses; Coming soon hidden unless switched on; two homes; never changed by age alone; a resident's pin is
only a suggestion; counts and dates, never who; "Show homes" switch; one admin role.

## 1. Decisions

**Zeeshan's** (besides section 0):
- 2026-12-20: "we need to show the courts, pitches, playgrounds, bus stops, community centers, etc.... and each should have its own colored pin..."
- 2026-12-20: "we only need 1 map... not two... The Community should be the map with more robust filtering mechanisms...."
- 2026-12-20: "I think we need a Report Status or something like that where residents can report a place closed, temporarily closed, never opened, wrong place, or wrong pin...."
- 2026-12-20, question box: "2 homes (Recommended)", "Never from age (Recommended)". Two "Temporarily closed" act at once: "Yes". Coming soon hidden by default: "Yes".
- 2026-12-21: two homes' "It's open" on a Coming soon place make it Open: "Yes for CMP".

**Claude's:**

| # | Call | Why |
|---|---|---|
| D1 | A home's five status answers (open, temporarily closed, closed for good, never opened, not open yet) replace one another. "Wrong details" and "wrong pin" are separate: a new one replaces only that home's earlier one of the same sort | "Latest report counts" is about the place's status. A wrong pin doesn't take back "it's open" |
| D2 | Replaced reports are kept and marked, not deleted; the nightly job clears them after 180 days as now | The daily stop counts rows. Deleting would let one home send without end |
| D3 | The stop of 20 reports a day per home, across all places, stays until Zeeshan answers question 1 | ROADMAP lists it as "to confirm in CMP-c's plan" |
| D4 | A court shown as Closed for now can still be booked. Its card says so in words and Places to Check shows it; an admin closes times in Bookings | Two homes must not cancel neighbours' bookings |
| D5 | A court's name, kind and pin are always read from Bookings. The places table holds only its status and reports, in a hidden row made at the first report | "Nothing typed twice" |
| D6 | Eight group colours, one value each in light and dark, with a dark icon. Status is always also a shape and a word | Colour is never the only signal |
| D7 | OpenStreetMap credit in the map's corner whenever places are drawn, on both map layers, and a linked line at the foot of the Places tab | Its attribution guidelines, read 2026-12-31. Shown always, as the app doesn't record which pins came from there |
| D8 | Part b skips any row carrying a `court` key and ignores `again_on` | c's database change can then go live while phones still hold b's page |
| D9 | Re-importing a `ref` updates names and notes only; status and pin stay unless the admin ticks "Replace status and pin too" | Otherwise a second import wipes what residents reported |
| D10 | One search text shared by Homes and Places; each says how many matches the other has. No push to admins. Import ≤ 500 rows, pins within 15 km | Unchanged from 2026-12-20 (C6, C7, C8) |

Colours for b (starting values, final in the pictures): shops `#b794f4`, food `#c17f3a`, sport `#e3f04a`, parks `#9be22d`,
faith `#f3dfc4`, schools `#f07fd0`, marina `#a9cdf5`, transport `#a3a7b8`. Icon `#141210`. Computed 2026-12-31: contrast with
the icon ≥ 5.7:1; OKLab distance ≥ 0.09 from each other and from good, warn, danger, info, accent and "you are here".

Icons: Maki, licence CC0-1.0 (free to use, no credit needed). Paths are copied into our file; no dependency.

## 2. Reuse

| Piece | Existing | Decision |
|---|---|---|
| Map, layers, Find Me, full screen, fit | `jcMapHtml`, `jcBigMap`, `jcFindMe`, `jcMapFull`, `jcFitPins` (`map.js`) | Reuse |
| Pin, popup, Directions | `jcGlyphPin`, `jcPopHtml`, `jcDirLink` | Reuse; status styles are new classes |
| Map Labels and Filters windows | `jcKeySheetHtml`, `jcKeySheet(id, html, titleKey)` | Reuse |
| Chips above the map, search, sort | `jcChipsHtml({multi})`, `jcSearchHtml`, `jcSortChoiceHtml`, `jcNear` | Reuse. Chip text is escaped, so the pin copies in Filters need their own small markup |
| Fold, empty states, "add your home first" | `jcFoldHtml`, `jcEmptyHtml`, `jcNoHomeHtml` | Reuse |
| Report window | `ntbSheet`, as the parcel window uses; `label.check` radio list | Reuse. Seven choices are too many for pills (`design.md`) |
| Pin picker | `jcPinPickerHtml`, `jcPinPicker` | Reuse in c and d |
| Organizer row, list, edit, "someone else saved" | `setRow`, Info Pages (`admin/info.js`) | Reuse |
| Groups, kinds, icons, place pin | none | New `commons/assets/places.js`, used by b, c and d |
| Reading a file on the device | none | New, in `admin/places.js` |

**Screens to match**

| New or changed | Must look like |
|---|---|
| Map with places and chips | The Community → Map today; Cats → Map for the chips |
| Places tab | The Community → Homes |
| Map Labels, Filters | The Community's Map Labels window |
| A place's popup | The Community's home popup; a court's popup in Bookings |
| Report Status, Drop a Pin | The "I Have Their Parcel" window; My Home's pin picker |
| Organizer Tools: Places, Add, Import, To Check | Organizer Tools → Info Pages and its editor; Events for cards with actions |

## 3. The parts

**CMP-b: map, filters, Places tab.** App only. Tier: screen logic. About 600 to 800 lines, plus tests.
- Tabs Map · Homes · Places · Info. Chips Homes · Places · Coming Soon. Filters opens eight groups with counts, Open Only, Reset
  and Show; its button counts what is off. Choices are remembered on the phone (`jc_cm_show`, checked when read).
- Homes, places and courts load and fail on their own. Today `mapHtml` returns an error or empty state before drawing a map when homes
  fail or there are none: places must still show. A home list that fails gets its own line with Try Again, and so do places.
- Courts from `jc_facilities_list`, only while Bookings is on: tennis, basketball and football, bookable or walk-on, on the map, in
  the Places tab under Sport & Fitness and in the search. One without a pin is listed with "No pin yet". Bookings off means no
  courts and no message; a list that fails gets its own line with Try Again.
- Show homes off: no Homes tab, chip or pins, and `jc_directory_list` is never asked. The parcel button goes with it.
- A place with no pin is listed with "No pin yet". Its Drop a Pin button comes with c, so b never shows a button that does nothing.

**CMP-c: Report Status, Drop a Pin.** Two pull requests.
- **c1, the database** (section 4). Tier: full rigor. About 400 to 500 lines of SQL, plus its test slice.
- **c2, the app.** Tier: screen logic. About 300 lines, plus tests. Needs b merged and c1 live.
  - Report Status on every place: courts, Coming soon and places without a pin.
  - The window lists the choices with one line each on what happens next, as in the mockup. Send Report, then the outcome.
  - An Open place not checked for 6 months shows "Last checked" and "Still open?". Nothing changes by age.

**CMP-d: Organizer Tools.** Tier: screen logic, plus a security review of the import. About 600 to 700 lines, plus tests.
Needs b merged and c1 live.
- Community → Places, with the number to check: To Check · All · No Pin, Add Place, Edit, Remove, Import a File, Show Homes.
- Published courts are listed too, read-only for name and pin, with a link to Organizer Tools → Courts, and their status can be set here.
- Import reads `.csv` (with or without a byte-order mark, quoted commas, Arabic) and `.geojson` (longitude first). Columns:
  `name_en, name_ar, group, kind, note_en, note_ar, lat, lng, status, source, evidence, ref, checked_on`. These are exactly the
  keys `jc_place_fields` accepts and the headers of the private file. A blank cell is left out of the row. No status means Not confirmed.
- The import screen says that pins must not come from Google.

## 4. The database change for c (c1)

Proposed version `20270102100000`, slice `s97`; reserve both when the lane starts (`CMP-shared-changes.md`). Target JubailCommons
`qrpxfssdeeuzmsmlbtbu`. An undo file goes in `tests/sql/rollback/`.

1. `jc_place_reports`: the `kind` check also allows `not_open`; new column `superseded boolean not null default false`.
2. `jc_places`: new column `facility_id uuid` (null for ordinary places), unique, with a foreign key on (`facility_id`,
   `community_id`) to `jc_facilities` (`id`, `community_id`), on delete cascade.
3. New bodies, **same signatures**, each starting from the live definition read just before writing:

| Function | Change |
|---|---|
| `jc_place_report` | The 30-day block goes. A status answer marks that home's earlier ones for the place as superseded (D1); so does a repeat of the same details or pin report. Superseded "closed for good", "never", details and pin reports leave Places to Check; one that already changed the status stays there until an admin acts. Only current answers count. `not_open`: two homes on an Open place → Not confirmed and Places to Check; on any other place it is only counted. The 20-a-day stop stays (D3) |
| `jc_place_json` | Counts current answers only; adds `notopen_count`, `notopen_last` and `court` (the Bookings id, null for a place). `again_on` stays as a key and is always null, for phones holding an older page |
| `jc_places_list` | Adds a court's row (status and counts, name and pin from Bookings) while Bookings is on and the court is published |
| `jc_admin_places_list` | The same rows for admins; a court is never in the 6-month list |
| `jc_admin_place_check` | `not_open` takes `keep` (still Not confirmed), `reopen` or `dismiss`. `use_pin` on a court writes the pin to `jc_facilities` |
| `jc_admin_place_save`, `jc_admin_place_remove` | Refuse a court's row: courts are edited in Bookings |

4. Two new functions, because a court has no place id until its first report: `jc_court_report(p_facility, p_kind, p_note, p_lat,
   p_lng)`, with the same rules and answers as `jc_place_report`, and `jc_admin_court_status_set(p_facility, p_status)` for
   Community admins (Open, Not confirmed, Closed for now). Both are added to `00_grants`.

**No live signature changes** (the rule in `CLAUDE.md`). Not touched: `jc_private.records_retention` (its 180-day step already
covers the new rows, and the digest lane works there), every Bookings function, cron, triggers, email and push.

## 5. Files, and what can run side by side

| File | b | c1 | c2 | d |
|---|---|---|---|---|
| `community/community.js`, `community.css` | ✎ | | ✎ | |
| `community/index.html` (script tag) | ✎ | | | |
| `assets/places.js` (new) | creates | | reads | reads |
| `assets/strings/r6.js` | own block | | own block | own block |
| `assets/tokens.css` (protected) | 8 tokens | | | |
| `assets/mapui.css` | pin status styles | | | |
| `assets/map.js` | credit line | | | |
| `admin/places.js` (new), `admin/index.html`, `admin/core.js`, `admin/views.js`, `admin/events.js` | | | | ✎ |
| `admin/admin.js`, `admin/admin.css` (protected) | | | | few lines, if needed |
| Migration, undo file, `tests/sql/s97_…`, `00_grants.test.sql`, `MIN_CHECKS` in `copy/run.sh` | | ✎ | | |
| `tests/e2e/specs/backends.js` (protected), `theme-screens.js` | ✎ | | ✎ | ✎ |
| `community.spec.js` | ✎ | | ✎ | |
| `theme-fixtures.js`, `theme-colours.spec.js`, `a11y.spec.js`, `frm-empty.spec.js` | ✎ | | | a11y, frm-empty |
| `organizer-screens.js`, `admin-places.spec.js` (new), `tests/ci/affected-specs.mjs` | | | | ✎ |

- **d can't run beside b.** It needs b's `places.js`, colours and pack, and c1's answers for courts.
- **c1 can be written and rehearsed beside b**: no shared file. D8 makes either order of going live safe.
- **c2 and d can run side by side** once b is merged and c1 is live. Shared: `r6.js` (own marked blocks), `backends.js` and
  `theme-screens.js` (added lines). c2 leaves `places.js` and `mapui.css` alone; if it must change one, d waits for it.
- **Order: b → c1 → c2 and d together.** One laptop browser run, one rehearsal and one live apply at a time, across all lanes.
- **The digest lane** shares only `architecture.md`, `ROADMAP.md` and the turn for rehearsing and applying. Those edits wait in
  `CMP-shared-changes.md`.

## 6. Help and Privacy

No page under `commons/help/` or `commons/legal/` is edited. Lines for `LAUNCH-legal-help.md` (rows P4, H2 and N7 hold them):
- **The Community:** Places, Map Labels, Filters, Coming Soon, Report Status with its seven choices, Drop a Pin, courts, homes switched off.
- **Organizers → Community:** Places, Import a File, Places to Check, Show Homes, setting a court's status.
- **Privacy Policy, "what we keep":** "Place reports, courts included: the home that sent it, the choice, the date, any note and any
  suggested pin; deleted when an organizer acts on it, and after 180 days at the latest."
- Until then the `?` on every new screen opens a section that exists today (keys `community` and `admin`).

## 7. What must keep working

- Map: home pins, numbers from zoom 18, popup, Find Me, full screen, "see Homes" line, parcel button.
- Homes: search with Arabic digits, village filter, three sorts, Show on Map, clear ×, parcel button and its window.
- Info: pages, buttons, Suggest Info, Borrow card. Module off: the message, and nothing asked.
- Bookings and Organizer Tools → Courts, Info Pages, Households, Modules. The digest and For You.

## 8. Premortem

| # | What goes wrong | Guard |
|---|---|---|
| 1 | A second import wipes residents' reports, or swapped coordinates put places in the sea | D9; the 15 km check; all-or-nothing batches; a preview on a map before Import |
| 2 | A home, a person or an admin-only field reaches residents | One function builds the residents' answer; the slice checks its exact keys, courts included |
| 3 | With no 30-day limit, one home flips a place alone by sending again and again | Two different homes, each home's latest answer only; the slice tries one home sending ten times |
| 4 | c1 goes live and phones holding b's page draw each court twice | D8, tested in b |
| 5 | c1 starts from an old copy of a function and undoes a later fix | Read the live definitions just before writing and again before applying; `compare_live.sh` before and after |
| 6 | Homes fail and the whole map disappears, or places fail in silence | Separate loading, separate error lines, a test for each; courts the same |
| 7 | The map is crowded, colours clash, or the credit covers a button at 320 px | Pictures with about 80 made-up places, light and dark, English and Arabic, before going live |
| 8 | Pins copied from Google get published | The import screen says so; Zeeshan loads the private list only after its Google-sourced pins are replaced or removed |
| 9 | "Show homes" is off but homes still appear | The server already returns none (part a); the page doesn't ask |
| 10 | Rollback | b, c2, d: revert. c1: the undo file, rehearsed; while c2 is unshipped nothing calls the new functions |

**Top three:** 1, 2, 3.

## 9. Open questions for Zeeshan

Neither holds up b. Both are needed before c1 is built.

1. **Keep a stop at 20 reports a day per home, across all places?**
   - Today: the database refuses a home's 21st report in 24 hours. Your "we should not have that type of limit" was about the
     30-day rule per place, which goes.
   - Example: you walk the island and report 25 places in one afternoon; the last five are refused until the next day.
   - **Recommendation: keep it.** It stops one account flooding Places to Check, and normal use never reaches it.
2. **Who handles a report about a court: Community admins only, or people who are only Bookings admins too?**
   - The screen: Organizer Tools → Community → Places → To Check, which only Community admins can open. They can manage courts as well.
   - Example: two homes say a tennis court is closed. A Bookings-only admin wouldn't see that in Organizer Tools, only on the map.
   - On 2026-12-20 you said, about feedback, "admins of those areas need to be able to see it as well".
   - **Recommendation: Community admins only to start.** Adding Bookings admins later is a small, separate change.

## 10. Not checked

- The live database was not queried for this refresh; section 4 rests on the migration files and `architecture.md`. c1 starts by reading live.
- Colours and icons are computed or chosen, not yet seen on a map.
- Whether every row of the private file passes the import; only its headers were compared.
