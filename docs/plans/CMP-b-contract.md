# CMP-b: contract: places on The Community map, Filters, the Places tab
Status: draft 2026-12-31, waiting for the intent check. Building starts once it passes.
Plan: `docs/plans/CMP-plan.md`. App only: the database (CMP-a) is live and **no database change is needed**. Tier: screen logic.
Goes live only after Zeeshan has accepted the pictures (row 12).

Zeeshan's words (`ROADMAP.md`, CMP and CIN):
- 2026-12-20: "The Community needs to show more than just homes... we need to show the courts, pitches, playgrounds, bus stops, community centers, etc.... and each should have its own colored pin..."
- 2026-12-20: "I still think we only need 1 map... not two... The Community should be the map with more robust filtering mechanisms...."
- 2026-12-29: "we should not exclude them... yes they will show in Bookings but they should also show in the community"
- 2026-12-20: Coming soon places hidden unless switched on: "Yes"

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Pins.** On The Community → Map, homes stay as today's green dots. Every place with a pin is a round pin in its group's colour with its kind's icon; two kinds in one group (playground and park, bus stop and parking) have different icons. Every kind the database accepts has an icon and a name in English and Arabic | `community.spec.js`, new test "places on the map": one made-up place per kind, each icon different within its group; the app's group and kind table compared with `jc_place_kinds()` in the migration file | |
| 2 | **Status is never colour alone.** Open is solid, Not confirmed outlined with "?", Closed for now has a slash, Coming soon is grey and dashed, and the popup and the list say the status in words. A place whose status the app doesn't know shows as Not confirmed | Same test: one place per status, plus an unknown one | |
| 3 | **The popup** has the name, group and kind, distance when known, status in words, the note, and Directions. It has no Report Status button yet (that is CMP-c). Names and notes are escaped | Same test; the existing test "escaping: a hostile home number or village…" gains a place | |
| 4 | **Courts and pitches come from Bookings**, never typed twice: each published one with a pin is drawn in Sport & Fitness. A bookable one has "Book This Court", which opens its page in Bookings; a walk-on one says no booking is needed and has no button. With Bookings off, or its list failing, no courts show and nothing on this page says error | `community.spec.js`, new test "courts on the map": tennis, football, walk-on, Bookings off, list failing | |
| 5 | **Chips and Filters.** Homes · Places · Coming Soon above the map; to begin with Homes and Places are on, Coming Soon off, all eight groups on. Filters opens the eight groups, each with its count, colour and icon, then Open Only and Reset; its button shows how many are off. Each choice changes which pins are drawn. Choices are still there after a reload; a damaged saved value gives the starting set | New test "filters": pins counted after each choice, reload, damaged value | |
| 6 | **Map Labels** (the existing window, nothing under the map) shows Homes, the four statuses and the eight groups | The test of row 1 opens it | |
| 7 | **Homes and places load apart.** If places can't be loaded, homes show with "Couldn't load places" and Try Again; if homes can't, places show with the same for homes. With no homes joined, places still show. With no places, the map is as today and the Places tab has its empty line | The existing tests "load error + retry" and "empty directory" extended both ways; `frm-empty.spec.js`: one entry for the empty Places tab | |
| 8 | **Places tab.** Tabs read Map · Homes · Places · Info. Places are grouped, nearest first (Nearest Home or Nearest Me, as on Homes), each with its status in words. One without a pin says "No pin yet" and is not on the map. Coming soon ones sit in "Coming Soon (n)", closed at first | New test "places tab" | |
| 9 | **One search.** Text typed on Homes or Places stays when switching between them. It finds places by English or Arabic name and homes by number, Arabic digits too; each tab says how many matches the other has | The existing Homes search test extended to Places | |
| 10 | **"Show homes" off:** no Homes tab, chip or pins, no parcel button, and the page never asks for the homes | New test "homes switched off", asserting that no `jc_directory_list` request is made | |
| 11 | **Safe with CMP-c's database change:** a row in the places list carrying a `court` key is not drawn, and `again_on` is ignored, so no court appears twice | One line in the test of row 4 | |
| 12 | **Zeeshan has seen the pictures and accepted them before it goes live:** Map, Filters, Map Labels, a popup, the Places tab and its empty state; light and dark, English and Arabic, 390 and 320 px; long names; a map with about 80 made-up places; each beside the screen it must match. He is told that the icons are solid shapes, not the app's dots, and that the colours differ from the mockup's | Sheets in `docs/qa/cmp/`; his typed word or pick, quoted in the review (HUMAN) | |
| 13 | **Small phones, Arabic, contrast.** At 320, 360 and 393 px nothing is cut off, no button breaks onto two lines and the page never scrolls sideways; in Arabic the lists and buttons mirror and the map doesn't. Each group colour has 4.5:1 with its icon and is distinct from the other seven and from the reserved colours; on white cards the pin copies have an outline | Rows added to `theme-screens.js` (which `a11y` and `button-case` read) and `theme-fixtures.js`; the eight colours added to `theme-colours.spec.js` | |
| 14 | **Credit.** While places are drawn, the map's corner says "© OpenStreetMap contributors" once, on both layers; at 320 px it covers no map button. The Places tab ends with the same words, linked to openstreetmap.org/copyright | `map-tiles.spec.js` extended; row 12's pictures | |
| 15 | **The rest is as before:** home pins, numbers when zoomed in, Find Me, full screen, village filter, sorts, the parcel button and window, Info, module off, redirects, Bookings | The existing tests in `community.spec.js`, `courts.spec.js`, `modules.spec.js` and `strings-parity.spec.js` pass; only lists of tabs change. GitHub's `e2e` and `e2e-webkit` green | |
| 16 | **Help, Privacy and Terms:** no page edited. Lines are in `LAUNCH-legal-help.md` (H2, N7), and the `?` on the Places tab opens a section that exists | The diff has nothing under `commons/help/` or `commons/legal/`; `hlp-links.spec.js` | |
| 17 | **No real place** in the repository: every name is made up and marked "(sample)", pins are around the test community's made-up centre | Read through the diff, recorded in the review; `secret-scan` green | |
| 18 | Post-merge: commons.ae serves the new files | The changed files on commons.ae match the merge | |

## Decided (Claude)
- Decided (Claude): eight colours by group and an icon by kind: about 30 colours could not be told apart. ROADMAP describes it, and the mockup showed it.
- Decided (Claude): Drop a Pin waits for CMP-c, so no button does nothing.
- Decided (Claude): Bookings failing is silent here: the courts' own page says so, and this map is still right about everything else.
- Decided (Claude): the credit shows whenever places do, as the app doesn't record which pins came from OpenStreetMap.
- Decided (Claude): solid Maki icons (CC0-1.0), an exception to the dots style, for him to accept in row 12.
