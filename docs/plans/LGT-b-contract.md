# LGT-b — contract
Status: agreed 2026-12-27 (Claude; intent check)
Plan: `docs/plans/LGT-light-mode-plan.md`, slice b (§7 rows 2, 3, 5 and 8). App only, no database change. Built on LGT-a.

Zeeshan's words, 2026-12-27: "Sure", to night events keeping their dark page with a light card in the list; and "keep going with the light mode steps". Switching light mode on (slice e) still waits for his "accept" of the pictures.

Light mode stays switched off: "in light" below means with the light theme set by the test, as slice e will set it.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | In light, the pages of Halloween, Haq al Laila and Holiday Lights look exactly as they do in dark | Test in `theme-looks.spec.js`: for each, the event page's picture, on its list and its map tab, is the same in light as in dark. Fails on LGT-a's code | Pass: every element's colours identical, picture within the browser's own noise; the three tests fail on LGT-a's code |
| 2 | In light, the pages of Gathering, Market, Yard Sale and an event without a look are light, in the event's colour, and readable: no serious or critical accessibility finding (text contrast included), English and Arabic | Test over all four, on the event's list and map tabs. Fails on LGT-a's code | Pass: 8 tests. The three looks fail on LGT-a's code; the plain event already passed there |
| 3 | In light, every event's card on the Events list is light, with the event's colour on its edge, and readable, for all six looks and none, open and past | Test: each card's background is the light card colour, each look's edge is its own colour, no serious or critical accessibility finding. Fails on LGT-a's code | Pass, EN and AR; both fail on LGT-a's code |
| 4 | Each look's light colour is at least 4.5:1 as text on the page, card and inner surfaces, and so is the text on a button in that colour. No look changes green, amber, red or teal | Test in `theme-colours.spec.js` that reads `tokens.css` | Pass |
| 5 | Map pins look the same in light as in dark on Events (homes, "done", "they're out"), an event at one place, Bookings, Pets, Cats (cats, new colony, road incident, sightings) and The Community, so their light rings still stand out on satellite pictures | Test on each map: every pin's fill, ring and text colour in light equals its colour in dark. Fails on LGT-a's code. Pictures of every map's pins in light, saved with the review | Pass: 9 maps; all fail on LGT-a's code. `docs/qa/lgt-b/pins-and-keys.jpg` |
| 6 | In light, every sample in the map key (Events and Cats) is visible on its white card: an outline of at least 3:1 round each | Test on both keys. Fails on LGT-a's code. Pictures of both keys in light, saved with the review | Pass: both keys; both fail on LGT-a's code. Same picture |
| 7 | On today's dark Commons nothing changes, event looks included | `shots/theme-pics.spec.js` before and after, all pictures identical, with one event page per look, a card of each look, and both map keys added | Pass: 84 of 84 identical |
| 8 | Nothing else changes, and no resident sees light mode | GitHub's full `e2e` and `e2e-webkit` runs on the PR, which include LGT-a's test over all 29 pages | Pass: run 52150591152 on 7392a8e5, Chromium 2,119 and WebKit 2,042 passed, 0 failed |
| 9 | In light, the colours of Market, Haq al Laila and Holiday Lights can be told from the warning amber on screen; if one can't, the look's shade moves, never the warning's | Side-by-side picture, saved with the review: each look's card and button next to a warning label, all six looks | Pass: Market, Haq al Laila and Holiday Lights were moved. `docs/qa/lgt-b/cards-and-warning.jpg` |
| 10 | The dark browser bar on a night event can't be forgotten: the plan requires it of slice e, with its own test on a light phone | The plan's §7 row for it, added in this PR; checked by reading the plan | Pass: plan §7 row 8a |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Event looks | `[data-look]` in `commons/assets/tokens.css` | REUSE; light accents added |
| Pin colours | `.pin` in `mapui.css`, `jcMapColors()` in `map.js`, `events.css`, `cats.css` | EXTRACT to pin tokens |
| Event colour on a card's edge | `.evcard[data-look]` in `events.css` | REUSE |
| Accessibility check | the axe loop in `a11y.spec.js` | REUSE the same rules |

Screens to match: each light event page and card → its own dark version: MATCH in layout, only colours differ.
Cost: none. Help pages: none, nothing residents use changes.

Decided (Claude): the browser bar's colour on a night event is built in slice e with the other bar colours, because every page's bar is dark until then; row 10 records it as a requirement there.
Main risk: a dark event look changes by accident. Row 7 compares every one.
