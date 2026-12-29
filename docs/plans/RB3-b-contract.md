# RB3-b — contract: the redesigned Commons home
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice b (§3 "Commons home", §4, §5, §6, §7). App only: no database, sign-in or permission change. Built on main after slice a (labels, green logo).

Zeeshan's words:
- 2026-12-29: "Start lanes 1 and 2". Lane 2 is building the Commons home.
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this slice: the Commons home comes first (Q1), and Q2: a missing pet keeps its thick, full-red outline; amber cards keep a thin, full-amber one. The plan promises him real pictures of this screen before it goes live.
- 2026-12-28, on testing: "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus two rows in the shared screen list.
- 2026-12-25: What You Can Do Here stays, with its Coming Soon labels. 2026-12-19: the arrow sits at the bottom end of a For You card, and Seen ✕ is a quiet text button in the top corner.

"The card tests" below are `home-v2`, `inb`, `ntb-card`, `fym`, `ahs-foryou`, `role-notice`, `rcn` and `landing` in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the words or the look, and every one changed is listed in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every For You card has one shape: a 54 px tile, a small line in its own colour (green when nothing is wrong), a bold title, a muted line, the arrow at the bottom end | "one card per tier" in `home-v2.spec.js`, extended: tile size and line colour of all four kinds. The arrow test in `inb.spec.js`, unchanged | Pass: `home-v2.spec.js`, `inb.spec.js` |
| 2 | A card about one event shows a date tile (month over day) and its title is the event's name alone. The full date is also in the muted line, for sign-ups open, new time and starting soon alike: "Wed 2 Dec · Villa 12 hasn't signed up yet." No date set, or several events in one card: the Events icon. The tile is not read out twice by a screen reader | `home-v2.spec.js` (one event, several, no date) and the news test in `inb.spec.js`, English and Arabic | Pass: `home-v2.spec.js`, `inb.spec.js`, English and Arabic |
| 3 | The date tile is one shared piece, ready for the Events slice, in the community's own date (Asia/Dubai) and in both languages. In dark the month is in the muted colour; its words are at least 4.5 to 1 on the tile in both modes | `jcDateTileHtml` in `blocks.js`, style in `app.css`. "every text colour…" in `theme-colours.spec.js`, unchanged, covers muted and green on that surface; the accessibility scan (row 11) reads the drawn tile | Pass: `theme-colours.spec.js`; an event after midnight in Dubai shows Dubai's day (`home-v2.spec.js`); the scan in `a11y.spec.js` |
| 4 | A booking card shows the Bookings icon, a green line, the place's name, then "Today, 18:00–19:00", or the date in place of Today | `home-v2.spec.js`: a booking today and one tomorrow, English and Arabic, times in the same order in both | Pass: `home-v2.spec.js` |
| 5 | A missing pet: the thick 2 px outline in full red stays, the tile is tinted red with a red paw, the line says "Missing nearby" in red, and the separate Missing label is gone from this card only. A card waiting for you or overdue: the same in amber, with a 1 px full-amber outline | `home-v2.spec.js` "one card per tier": outline, tile, line, no label; Pets' own label test in `pets.spec.js`, unchanged | Pass: `home-v2.spec.js`, `pets.spec.js` |
| 6 | Seen ✕ and Dismiss look and work as today: quiet text, top corner, 44 px to tap, clear of the line and the title, never inside the link | The corner check in `inb.spec.js` and the Dismiss checks in `ntb-card.spec.js` and `fym.spec.js`, unchanged; the corner check also at 320 px | Pass: `inb.spec.js` at 390 and 320 px, `ntb-card.spec.js`, `fym.spec.js` |
| 7 | A parcel card is amber, its buttons on their own line under the text; at 320 px the ones that don't fit go one under the other, inside the card. Directions, WhatsApp and Got It work as today | The parcel tests in `home-v2.spec.js`, extended: every button starts below the text | Pass: `home-v2.spec.js`; sheets 4 and 6 for 320 px |
| 8 | Show N More is an outlined button across the full width, still folds and unfolds, keeps focus | `fym.spec.js`, with one more line for its width | Pass: `fym.spec.js` |
| 9 | Nothing needs you: the same words, in a solid outline | `home-v2.spec.js`, the empty-card tests, with one more line for the outline | Pass: `home-v2.spec.js` |
| 10 | Nothing is lost: the same cards in the same order with the same links, focus and buttons; What You Can Do Here with its Coming Soon labels; role and consent notes; the announcement; the Organizer tile; the failure box | The card tests, checks not weakened | Pass: the card tests; changed expectations listed in the review |
| 11 | Every state can be read in dark and light, in English and Arabic: event news with Seen, red, amber, Dismiss, parcel, Show N More open, nothing needs you, Coming Soon tiles | Two rows added to the shared list in `theme-screens.js` (every card; the quiet home), which the accessibility scan in `a11y.spec.js` opens in both modes; both rows also in Arabic | Pass: `a11y.spec.js`, both rows, both languages, dark and light |
| 12 | Explore: from 390 px the icon is beside the name with one short line under it, and a tile is about half as tall as today: at most 70 px against 131 px today (measured at 390 px, English, in this Mac's font). Up to 389 px the icon sits above the name. Names never break, renamed sections included: a name stays on one line as long as one line of the tile can hold it, going below its icon if it has to; a title longer than a whole line (a community may use 40 letters) continues on a second line, between words, never inside one. Checked at 320, 360, 375, 389 and 390 px, in both languages | The Explore test in `home-v2.spec.js`, extended with those widths, both languages and the height; the renamed test in `section-names.spec.js`, extended with a title that only fits below its icon and one of 40 letters | Pass: `home-v2.spec.js`, `section-names.spec.js` |
| 13 | Community Cats reads "Cats" on its tile, the name the bottom bar uses, and follows the bar when a community renames it. A section that is off shows Coming Soon on its own line under the text. Same order, the odd last tile centred | The Explore, Coming Soon and tile order tests in `home-v2.spec.js` | Pass: `home-v2.spec.js`, and a renamed Cats in `section-names.spec.js` |
| 14 | At 320, 360 and 390 px, in English and Arabic, no button breaks or is cut off, no label is cut off and the page never scrolls sideways | The one-line walk in `button-case.spec.js`, which opens the two new rows | Pass: `button-case.spec.js` |
| 15 | It looks right: before beside after, 320 and 390 px, English and Arabic, dark and light: red missing pet, amber, Seen, Dismiss, an event with its date tile, a booking, parcel, Show N More, nothing needs you, Coming Soon | Pictures from the existing script, looked at one by one, sheets in `docs/qa/rb3-b/`; the private mockup looked at outside the repo | Pass: seven sheets in `docs/qa/rb3-b/` |
| 16 | The rules are written down: the For You entry, the Explore tile and a Date tile entry, each pointing to new reference pictures of the redesigned home instead of the old ones | `docs/design.md`; the pictures in `docs/qa/rb3-b/` | Pass: `docs/design.md` |
| 17 | Help pages: Help still agrees with the app, English and Arabic | Search of `commons/help/content*.js`, recorded in the review with any line changed | Pass: searched, nothing to change |
| 18 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Pass: affected specs here; GitHub's full run 52459380128 on `c65033b2` green (2496 Chromium, 2411 Safari's engine); `design-guard` green |
| 19 | Zeeshan has seen the pictures and said "accept". Until then the PR is not merged, whatever the checks say | HUMAN: his reply | HUMAN: waiting for Zeeshan |
| 20 | Post-merge: commons.ae shows the new home | Live screenshots, looked at and sent to Zeeshan | After the merge |

Re-agreed 2026-12-29 (self): #4: the booking written with a date is two days ahead, not tomorrow, so the test can't fail in a run that crosses midnight; it proves the same thing.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| For You card, its layers (news, parcels, first steps, notifications) | `fyCardHtml` and its wrappers in `landing.js`, `.fy` in `home.css` | EXTEND: markup changes inside the card only; how cards are chosen and ordered is not touched |
| Date tile | None (searched `commons/` for a month-and-day piece) | NEW, shared: `jcDateTileHtml` in `blocks.js`, `.datetile` in `app.css` |
| Soft tint | `.chip` in `app.css`: 12% of the signal mixed with the card | REUSE the mix for the red and amber tiles |
| Full-width outlined button | Request an Event, `.row` with `.btn.ghost` | REUSE the look |
| Time range that keeps its order in Arabic | `when()` in `bookings.js` (isolated range) | REUSE the method |
| Name in the bottom bar | `jcModName` in `api.js` | REUSE for the Cats tile |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js` | EXTEND: two rows, and a width setting for the script |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Commons home, For You and Explore | The private mockup's Home (light and dark), looked at outside this repo | MATCH, except the later decisions below |
| Commons home, the cards the mockup never drew | §5 of the plan, and today's Commons home for Seen, Dismiss and What You Can Do Here | MATCH §5 |
| Show N More | Request an Event on Events | MATCH |

Help pages: a search on 2026-12-29 found the lines about the Commons home in `content-start.js` (what For You shows, which tiles Explore has, Coming Soon). They describe what is there, not how it looks, so no change is expected; row 17 repeats the search on the finished screen.
Cost: none.

Decisions this slice must not undo (plan §4): the header keeps its language button, and the bell shows only while notifications are off; the arrow stays at the bottom end; What You Can Do Here stays; the card says "Villa 12 hasn't signed up yet.", not a count of homes; colour is never the only sign; buttons are one line.

Decided (Claude): Explore's lines are shortened so each is one line at 390 px: "What's on, mapped", "Courts and pitches", "Buy, sell, give away", "Lend and borrow", "The pet directory", "Feeding and care", "Homes and directions", and for organizers "Tools for your role", with Arabic twins. The seven for residents are the mockup's own words; the plan asks for "one short line" without listing them, so they are his to accept with the pictures. The Community's line today, "Find a home in the community, get directions", is wording he approved on 2026-12-20; it can't fit on one line, and it stays in full in What You Can Do Here just below. He sees this in the pictures.
Decided (Claude): only Cats changes its name on its tile, as the plan says. The others keep the title they show today, so a community's own title still shows.
Decided (Claude): the month is green in light, as in the mockup, and muted in dark, as the plan says.
Decided (Claude): a booking says Today for today only; any other day is written as a date.

Not touched (another lane is shipping them): `commons/home/home.js`, `commons/assets/push.js`, `commons/assets/strings/wp.js`, `commons/assets/api.js`, `commons/admin/`, `commons/cats/`.
Tier: screen logic (`/ship-pr` 1b): code review, no database or security review.
Going back: revert the one PR, about a minute; after the Events slice is live, that one first.
Main risk: a card loses its button, order or link in the restyle and a missing pet or a parcel goes unseen. Rows 6, 7 and 10 look for it. Second: it looks right in English at 390 px and breaks in Arabic or at 320 px. Rows 12, 14 and 15.
