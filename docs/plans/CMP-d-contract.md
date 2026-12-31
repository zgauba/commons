# CMP-d: contract: places in Organizer Tools
Status: draft 2026-12-31, waiting for the intent check.
Plan: `docs/plans/CMP-plan.md`. App only; needs CMP-b merged and CMP-c1 (the database) live. Can be built beside CMP-c2.
Tier: screen logic, plus a security review of the import. Goes live only after row 12.

Zeeshan's words (`ROADMAP.md`, CMP):
- 2026-12-20: "need to figure out a plan of how to show confirmed open and un-confirmed or planned where residents can confirm it"
- 2026-12-29: "anything that isnt confirmable via Google Maps should be marked as unconfirmed and should wait for resident feedback via the app"
- 2026-12-29: "we should not exclude them... yes they will show in Bookings but they should also show in the community"

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Who sees it.** Organizer Tools → Community has a Places row for Community admins, highlighted with the number to check. Events-, Bookings- and Pets-only admins don't see it | New `admin-places.spec.js` (no spec covers this screen), "who sees it" | |
| 2 | **The lists.** To Check · All · No Pin, each with its count. Search by English or Arabic name. Status in words. Loading, failing with Try Again, and empty each have their state | Same spec; one entry in `frm-empty.spec.js` | |
| 3 | **Add and edit.** Names, group and kind, notes, the shared pin picker, status, source, evidence and date checked. **Source has the five types in ROADMAP:** Operator, Developer Listing, Press, Resident, Site Visit. They, the evidence and the date are for admins only. A new place starts as Not confirmed; one from a developer's listing stays so even if Open is chosen, and the screen says why. If someone else saved first, or saving fails, what was typed stays. Remove asks first, naming the place | Same spec: what is sent, a loop over the five sources, the refusals, the question | |
| 4 | **Courts.** While Bookings is on, every published court and pitch (tennis, basketball, football; bookable or walk-on) is under All in Sport & Fitness, found by the search, with its status, which can be set here. One without a pin is under No Pin too. Name and pin are read-only, with a link to Organizer Tools → Courts, where the pin is added | Same spec: the three sports, one walk-on and one without a pin; the status sent for a court nobody has reported yet | |
| 5 | **Places to Check.** Each item shows the place, what was reported, how many homes and when, never which. Temporarily closed: Keep Closed, Reopen. Not open yet: Keep as Not Confirmed, Mark Open. Closed for good or never opened: Remove Place, Keep It. Pin: Use New Pin, Keep Pin, See Both on Map. Details: Edit, Dismiss. For a court, Remove Place is replaced by the link to Courts. Open places not checked for 6 months are one item: Mark All Still Open, Review Each | Same spec: a loop over the kinds, checking each button's call | |
| 6 | **Import a File** reads `.csv` and `.geojson` on the device. A preview shows how many rows are ready, the pins on a map, and each refused row with its number and reason. Import sends only the ready rows; the file itself is sent nowhere. A failed import changes nothing and says so | Same spec, with made-up files: byte-order mark, quoted comma, Arabic, blank cells, a bad kind, swapped coordinates, a `ref` twice, 501 rows, GeoJSON | |
| 7 | **Importing again is safe.** For a `ref` already there, only names and notes change. Status and pin change only if the admin ticks "Replace status and pin too", which says that residents' reports can be overridden. A row without a status becomes Not confirmed | Same spec: what is sent with and without the tick | |
| 8 | **Pins never come from Google:** the import screen and the pin picker's help line say so, and name what may be used: OpenStreetMap, or being there | Same spec, English and Arabic | |
| 9 | **Show Homes** turns the homes list off and on for residents, asks before turning it off, and says what they will see | Same spec | |
| 10 | **The organizer log** names each kind of write in English and Arabic | One line in the existing log test in `admin-info.spec.js` | |
| 11 | **Small phones, Arabic, light and dark:** at 320, 360 and 393 px nothing is cut off and no button breaks; changing language keeps what was typed | Rows added to `organizer-screens.js`, `theme-screens.js` and `a11y.spec.js` | |
| 12 | **Zeeshan has seen the pictures and accepted them before it goes live:** the lists, To Check, Add Place, the import preview with refused rows, Show Homes; beside Info Pages and Events; light and dark, English and Arabic, 390 and 320 px, long names | Sheets in `docs/qa/cmp/`; his typed word or pick, quoted in the review (HUMAN) | |
| 13 | **Security review of the import** has no open Critical or High: hostile text in a file shows as plain text, and a formula-like cell is only text | `docs/qa/cmp-d-review-<date>.md`; one hostile row in the row 6 files | |
| 14 | **The rest of Organizer Tools is as before** | `admin*.spec.js` pass; GitHub's `e2e` and `e2e-webkit` green | |
| 15 | **Help, Privacy and Terms:** no page edited; lines are in `LAUNCH-legal-help.md` (H2). The `?` opens a section that exists | The diff has nothing under `commons/help/` or `commons/legal/`; `hlp-links.spec.js` | |
| 16 | **No real place** in the repository, in sample files either | Read through the diff, recorded in the review; `secret-scan` green | |
| 17 | Post-merge: commons.ae serves the new files, and a made-up file imports into the `e2e` test community, then again without doubling | The changed files match the merge; the import screen's count after each run | |

After row 17 Zeeshan loads the private list himself, once its Google-sourced pins have been replaced or removed. Jubail's three
courts are added in Bookings, all bookable (Zeeshan 2026-12-31: "Make all three bookable"). Neither is part of this contract.

## Decided (Claude)
- Decided (Claude): a second import leaves status and pin alone unless ticked, or it would wipe what residents reported.
- Decided (Claude): no push to admins; the highlighted row with its count is the signal, as for feedback.
- Decided (Claude): Community admins only; the plan's question 2 may add Bookings admins for courts.
