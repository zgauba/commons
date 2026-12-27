# LGT-a — contract
Status: agreed 2026-12-27 (Claude; intent check)
Plan: `docs/plans/LGT-light-mode-plan.md`, slice a. App only, no database change.

Zeeshan's words, 2026-12-27: his four answers in the plan's §9; then, told that light mode "still waits for your go", "I'm going to bed so please keep working and get as much done without me being available", and "keep going with the light mode steps". That is his go for the build steps, ahead of the R8 work in the ROADMAP's order. Switching light mode on (slice e) still waits for his "accept" of the pictures.

This slice finishes the light colours while light mode stays off: no page turns it on.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | In both the dark and the light colours, every text colour (ink, muted, faint, accent, good, warn, danger, and the drawn name) is at least 4.5:1 on the page, card and inner surfaces. One exception, there today: the dark accent on the inner surface is 4.41:1, and the test holds it at no lower than that | New test in `theme-colours.spec.js` that reads `tokens.css`. Fails on today's light good, danger and faint. Ran 2026-12-27: `theme-colours.spec.js` "every text colour…", dark and light. Light fails on the old colours | Pass |
| 2 | In both, text on the accent, on red, on the "yours" chip, faint text on a "yours" court slot, and on the pressed "done" button is at least 4.5:1. One exception, there today: faint text on a dark "yours" slot is 4.44:1, and the test holds it at no lower than that; marks that carry meaning (info, mine, the blue "you are here" dot, the ring's dots) are at least 3:1 on the page, card and inner surfaces, except the ring's outer dots, which are measured on the page and card only | Same test. Fails on today's light info and mine, and on today's "done" button in dark. Ran: "text on filled colours…", dark and light. Both fail on the old code | Pass |
| 3 | On today's dark Commons nothing changes, except that the pressed "done" button on an event is easier to read | Test: every dark value in `tokens.css` that existed before is the same; the ring and the four red pieces compute to today's colours. Before and after pictures in dark, in the saved review: the main screen of the Commons home (signed in and out), Events, an event, Bookings, a court, Pets, Cats, Marketplace, The Community, My Home, Account, Organizer Tools, Help and Privacy, English and Arabic, compared pixel by pixel with no difference; and the "done" button, which differs only in its label colour. Ran: "dark did not move…" and "the ring and the four red pieces…". `shots/theme-pics.spec.js` before and after: 32 of 32 pictures identical, byte for byte; sheet `docs/qa/lgt-a/dark-after.jpg`; button `docs/qa/lgt-a/done-button.jpg` | Pass |
| 4 | No resident sees light mode: no page, script or style turns it on, whatever the phone is set to | Test over all 29 pages on a light phone: each still has today's dark background and no light theme set. Ran: "all 29 pages still open in dark…" | Pass |
| 5 | Light mode can't be switched on before the test phones are pinned to dark | The plan's slice e starts with a row requiring that PR to be merged first, and says why; the ROADMAP's stage 2 line says the same. `docs/plans/LGT-light-mode-plan.md` §7 row 0; `docs/plans/ROADMAP.md`, stage 2. The PR is zgauba/commons#236 | Pass |
| 6 | Nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: run 52150587177 on 71c7f2b3, Chromium 2,091 and WebKit 2,017 passed, 0 failed |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Light colours | `[data-theme="light"]` in `commons/assets/tokens.css` | REUSE, completed |
| Text on red | four copies of `#2d0808` in `app.css` and `home.css` | EXTRACT to one token |
| The ring's colours | fixed in `JC_RING`, `nav.js`; the light pair is in `docs/brand.md` | EXTRACT to two tokens |

Screens to match: an event's "done" button → the same button today: DEPART in one colour, so its label can be read (2.73:1 today).
Cost: none. Help pages: none, nothing residents use changes.

Decided (Claude): the plan had this slice also pin the test phones to dark. That file needs Zeeshan's word to merge and the pin only matters before light mode is switched on, so it moves to its own small PR, opened with this one. Row 5 keeps it from being forgotten.
Decided (Claude): final light shades are the plan's starting values; slice c looks at them on real screens and may adjust them, never below these bars.
Decided (Claude): the first version of this contract (58c84e09, never pushed) said faint text on a "yours" slot passes 4.5:1 in both colour sets. The first test run showed dark is 4.44 today, so rows 2 and 3 couldn't both hold. Dark stays as it is; the exception is stated in row 2 and the intent check was run again on this version. Reported to Zeeshan.
Decided (Claude): the dark accent (4.41:1 on the inner surface) stays: it is the brand's action green and changing it would touch every dark screen. Reported to Zeeshan.
Main risk: a dark colour changes by accident. Row 3 compares every one.
