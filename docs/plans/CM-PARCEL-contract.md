# CM-PARCEL — contract
Status: agreed 2026-12-16 (Claude; tier 1, no intent check)
Plan: /plan-change in session, 2026-12-16. Zeeshan: "add copy to The Community so people know they can use it to find someones house to deliver a package they received by mistake... keep it simple"

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The Community's Map tab (the tab it opens on) shows, in English, the note "Got a parcel for another home? Find it here and get directions. Shows homes that have joined Commons. Homes only: no names." and, in Arabic, the same note starting "وصلك طرد لمنزل آخر؟" | `community.spec.js` test "map: pins, popup, directions, no names" (exact English text) + a new Arabic test on `#cmMapNote`; /shot of the Map tab EN and AR | |
| 2 | The Homes tab's foot line tells someone holding another home's parcel to search its number and tap Show on Map for directions, in English and Arabic, and still says only homes are listed, never who lives there | New `community.spec.js` test on `#cmHomesFoot` (EN + AR); /shot of the Homes tab EN and AR | |
| 3 | The Community help text (Homes paragraph) adds one sentence on finding the home for a parcel left with you, in English and Arabic | `grep` of `help_community_2` in both language objects of `commons/assets/strings/r6.js` | |
| 4 | Nothing else on The Community changes: map pins, popup, Directions, search, village filter and Show on Map behave as before | Full `community.spec.js` passes in Chromium and WebKit; CI green | |

Decided (Claude): copy only, on The Community itself (Map note, Homes foot, help). Commons home tiles and the "What You Can Do Here" line Zeeshan dictated on 2026-12-15 stay as they are: "keep it simple".
Decided (Claude): tier 1 (copy). No logic, no data, no layout change beyond longer text in two existing help lines.
