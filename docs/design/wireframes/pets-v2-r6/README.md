# Wireframes: Pets profile v2 + R6 The Community

Made 2026-11-30 for planning; nothing here is built. Source canvas (private to Zeeshan):
https://claude.ai/artifact/WqLR4fgVoHrcBf6mv2hovU. Copied here 2026-12-08 so any Claude session can read them.

Each `.dc.html` file is one phone screen (390 px wide) in the Commons dark theme, drawn from `docs/design.md` and the
reference screenshots in `docs/design/`. They are mockups, not app code: hard-coded sample data, no RPCs. The markup
uses the canvas editor's format (`<x-dc>` wrapper, `support.js`), so the files open properly in the canvas, not in a
plain browser. Read them as HTML for layout, copy and component choices.

`canvas.json` holds the canvas layout and the sticky notes with the open questions (also listed in
`docs/plans/ROADMAP.md` under each section).

| File | Screen |
|---|---|
| `Main.dc.html` | Pet page, About tab (neighbour's dog): Good to know chips in the hero, new facts, Personality, two fill-ins |
| `PetMissing.dc.html` | Pet page while missing: Good to know chips inside the red box, Wanderer hidden |
| `PetEdit.dc.html` | Edit pet with every v2 field: breed, sex, neutered, age, size, fill-ins, badge toggles (Personality max 4) |
| `PetsList.dc.html` | Pets list: breed on the card, max 2 Good to know chips, never Personality |
| `CommunityMap.dc.html` | The Community → Map (homes that joined, Directions in the popup) |
| `CommunityHomes.dc.html` | The Community → Homes: find a home by number, village dropdown, nearest-first sort |
| `CommunityInfo.dc.html` | The Community → Info: curator-edited pages as settings rows |
| `InfoContacts.dc.html` | Info → Emergency & Helpful Contacts (placeholders in [brackets]) |
| `InfoBuses.dc.html` | Info → Buses (placeholders in [brackets]) |
| `ParcelNotice.dc.html` | Parcel notice for another home (blocked: no notification channel yet) |
| `InfoEditor.dc.html` | Organizer Tools → Community → Info: edit a page (EN + AR, rows, file) |

Meetups were removed from R6 on 2026-11-30 (Zeeshan), so there's no Meetups screen.
