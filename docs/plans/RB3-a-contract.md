# RB3-a — contract: labels in the new look, the whole logo green on every page
Status: agreed 2026-12-28 (intent check PASS)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice a (§2, §4, §6, §7). Styles, tests and docs only: no wording, no database change. Built on main after the one-line buttons (OLB) are merged, its fix for the "Updated" label in The Community included.

Zeeshan's words:
- 2026-12-28, on stage 3: "agree with rebrand stage 3 recommendations", answering "Shall I build stage 3 with these five recommendations once the one-line buttons are live?" For this slice that covers doing it first, and Q2: a soft Missing label, the thick full-red outline stays.
- 2026-12-28, on the logo: "yes whole logo always green please".
- 2026-11-09, on court slots: "more obvious visually what is booked vs free vs in the past". The same day he found Free and Yours too alike, both being green (`docs/qa/slot-colors-review-2026-11-09.md`); that is why Yours is blue and filled today.
- 2026-12-28, on testing: "Just seems like there's excessive testing". So the proofs are lines in tests that exist, and only this slice takes pictures of every section.

**What changes.** A label is the small pill that only tells you something: Missing, Free, Yours, Wanderer, Draft. All take the shape Coming Soon already has: 12 px, bold, a little more room. Those with a colour get a soft tint of it behind the word, instead of a thin outline or a solid block.

| Label | Today | New |
|---|---|---|
| Missing | Solid red | Red words on a soft red tint |
| Wanderer and other amber labels, Draft | Amber outline | Amber words on a soft amber tint |
| Court slots: Free / Yours / Booked / Blocked | Green outline / solid blue / amber outline / red outline | The same four colours, as soft tints, **each with a 1 px edge in its full colour**. The rows' own tints, side bars and Yours' blue outline stay |
| Everything else (Updated, Hidden, Opens Soon, a slot that is over…) | Grey outline | Grey outline, new shape |

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The whole logo, ring and name, is green on every event page: the three night looks, the three daytime looks and an event with no look, each with the phone on dark and on light | "RBR row 9" in `hdr-lockup.spec.js` turned round (a Halloween event's name is green, not orange). In `theme-looks.spec.js`, one more expectation (name, centre dot, outer dots) in the two loops that already open these pages in dark **and** light: "the event's page is the same picture in light as in dark" for the night looks, and "map pins … the same colours in light as in dark" for Gathering, Market, Yard Sale and no look. The daytime page loop opens light only, so it isn't used. All fail on today's code, except the event with no look, which is green already | Pass: both loops and the Halloween test, dark and light |
| 2 | The logo can be read on every look's background: name at least 4.5 to 1, dots at least 3 to 1 | `theme-colours.spec.js`, a line in the check that reads each look's colours | Pass: `theme-colours.spec.js`, every look |
| 3 | Every label has the one new shape, and Missing, amber, Draft, Free, Yours, Booked and Blocked each have a soft tint in their own colour. None is a solid block any more | "dark: the ring and the four red pieces…" in `theme-colours.spec.js`: the Missing label leaves that list (three solid reds stay) and the label kinds are read there instead, in dark and light. Fails on today's code | Pass: ten label kinds read in dark and light |
| 4 | Each label's words are at least 4.5 to 1 on its own tint, in dark, light and every look | `theme-colours.spec.js`: the four tints calculated from the colours in `tokens.css`. The accessibility loop in `a11y.spec.js` runs unchanged | Pass: calculated for every look; `a11y.spec.js` on the PR |
| 5 | On a court day, Free, Yours, Booked, Blocked and Over are five different looks, booked still amber, and each still says its word. Every coloured slot label stands out from its own tinted row: its edge is at least 1 px and at least 3 to 1 against both the row and the label's own fill, in dark and in light. Free and Yours differ in label colour, edge colour and row: Yours is outlined in blue all round, Free only has its green bar | The slot test in `courts.spec.js` that reads the "Free" label, extended: a day holding all five kinds, opened in dark and in light, reading word, fill, edge and row as drawn. **It fails when a label's fill matches its row and no edge of 3 to 1 is drawn**, tried once with the edge removed from Yours and noted in the review. Pictures of a court day on the residents' and the organizers' screens, with Free directly beside Yours | Pass: `courts.spec.js`, dark and light; with the edge taken off Yours, both fail. Sheet 3 |
| 6 | A missing pet's or cat's card keeps its thick outline: 2 px, all four sides, in the full red, not a tint of it | One expectation in each of two existing tests, for the two places the outline is drawn: "one card per tier" in `home-v2.spec.js` (Commons home) and "Pets tab: … missing on top" in `pets.spec.js` (the card Community Cats shares). Both read width and colour and pass before and after. Pictures of the three sections | Pass: `home-v2.spec.js`, `pets.spec.js`; sheet 1 |
| 7 | At 320 px, in English and Arabic, no label is cut off or pushes the page sideways, "Updated" beside a page's name in The Community included. A label is one line wherever its row has room. The ones longer than their card today (Pets' Good to Know, and Draft with its explanation) may still wrap, whole and readable, in a rounded box | The one-line walk in `button-case.spec.js` (OLB) already opens every screen at 320, 360 and 390 px, both languages: one more check there, for labels. An "Updated" page with a long name on the Community screen: OLB's test for it in `community.spec.js`, now at 320, 360 and 390 px in both languages | Pass: every screen, 320, 360 and 390 px, both languages; the long name beside "Updated" too, at the same widths in both languages |
| 8 | What isn't a label looks the same: buttons, filter choices, the Admin link, and the samples in the map key | The map-key tests in `theme-looks.spec.js` and `cats.spec.js`, unchanged; one expectation that a map-key sample is still 14 px and not bold; before and after pictures | Pass: map-key tests; both map keys, buttons and filters pixel for pixel the same before and after |
| 9 | Every section looks right with the new labels: English and Arabic, dark and light, 320 and 390 px | The existing picture script, before and after, main screen of each section and one event per look; looked at one by one, saved in `docs/qa/rb3-a/` | Pass: 416 pictures; only the expected screens changed. Three sheets in `docs/qa/rb3-a/` |
| 10 | The rules are written down: one label look, the logo always green | `docs/design.md` (the Chip rows become one, the slot labels, the header lockup) and `docs/brand.md` ("takes the look's accent" goes). A search finds no line left saying an event page recolours the logo | Pass: `docs/design.md`, `docs/brand.md` |
| 11 | Help still agrees with the app | Search of `commons/help/content*.js`, English and Arabic, recorded in the review | Pass: nothing to change |
| 12 | Nothing else breaks | The changed specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` runs on the PR; `design-guard` passes with no new line in its baseline | Pass: changed specs here; GitHub's full run 52347127120 on `134725c6` green (2434 Chromium, 2349 WebKit); `design-guard` green |
| 13 | After the merge: commons.ae shows the green logo on an event page with a look, and the new labels | DEFERRED: live screenshots, looked at, and sent to Zeeshan | DEFERRED: after the merge |

Re-agreed 2026-12-28 (self): #1: the event with no look and the phone's dark and light setting are now named for every look, and the proof names the two loops that open both. Tighter.
Re-agreed 2026-12-28 (self): #5: added the edge of at least 1 px and 3 to 1 against row and fill, and how Free and Yours differ; the test must fail without the edge. Tighter.
Re-agreed 2026-12-28 (self): #6: "thick, full-red" became 2 px on all four sides in the full red, read by two tests instead of pictures alone. Tighter.
Re-agreed 2026-12-28 (self): #7: the Check is unchanged. The proof for "Updated" beside a long name moved from the walk to OLB's own test, which was English at 320 px only until evaluator round 2 found that; it now runs the walk's widths in both languages. Equivalent.
Rows 1, 5 and 6 were changed in `1eadb524`, after the intent check answered FIX on the first version and before any app code; the changed version passed. These lines were written afterwards, when the evaluator found them missing (round 1). The first version was committed before its check had passed, so it has no PASS on record and never will: the order was wrong, and the history is left as it is.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| The new label shape | `.chip.soon` in `commons/assets/home.css` | MOVE into the shared `.chip` in `app.css`; the copy in `home.css` goes |
| A soft tint that stays readable | `color-mix(…, var(--jc-surface))` on the slot rows, `slots.css` | REUSE the method, at 12% |
| Amber Draft label | `.chip.draft` in `admin.css` | EXTEND: takes the shared amber; keeps its own line in the events list |
| Long labels in narrow cards | `.ptcard .chip` in `pets.css` | KEEP |
| Map key samples | `.legend .chip` in `mapui.css` | KEEP as they look today; needs its own normal weight, or it inherits the bold |
| The logo's green | `--jc-wordmark` in `tokens.css`, dark and light | REUSE: the two rules that recolour it on event pages go |
| Every screen in one list, and the picture script | `theme-screens.js`, `shots/theme-pics.spec.js` | REUSE |

Screens to match: no new screen. Labels match Coming Soon on the signed-in Commons home, and the tinted labels in the private mockup (Pets, Bookings, Community Cats), looked at outside this repo. The logo on event pages matches every other page.
Help pages: no change expected. A search on 2026-12-28 found no line about how labels look or the logo's colour; row 11 repeats it.
Cost: none.

Decisions this slice must not undo (plan §4 and later):
- Booked slots stay **amber**, although the mockup has them grey (2026-11-09).
- The accepted light and dark colours stay: no new colour, none changed (2026-12-28).
- Labels are never tappable and buttons never look like labels. Colour is never the only sign: the word stays.
- Buttons are always one line (2026-12-28): OLB's rules in `app.css` are not touched.
- The header keeps its language button, and the bell shows only while notifications are off.
- An event's look still colours everything else on its page. Only the logo stops following it.

Decided (Claude): Yours becomes a soft blue label with a full blue edge, as in the mockup, and its row keeps its blue tint and blue outline. The label's tint and the row's are the same mix, so without the edge the label would disappear. This gives up the solid fill of 2026-11-09, but not what answered his complaint: a colour no other slot uses. If Yours is harder to tell from Free in the court-day pictures than it is today, in either mode, the solid fill stays, with the new shape, and this line and row 3 are re-agreed.
Decided (Claude): the edge on slot labels is the full signal colour, 1 px, target 3 to 1 against row and fill (the usual minimum for a shape that has to be seen). Lowest calculated: Free 4.89, Booked 5.00, Blocked 5.10, Yours 5.60, all in light; dark is 5.24 or more. A paler edge of 45%, as elsewhere, would only reach 1.7 to 2.5 and fail.
Decided (Claude): labels outside court slots sit on a plain card, so their edge may be pale; the tint and the word carry them.
Decided (Claude): the tint is mixed with the card colour, never see-through. Over the inner surface in light a see-through one falls to 4.26 and fails; mixed, the lowest is 4.88 in light and 5.18 in dark and on the night looks (calculated).
Decided (Claude): on a night event the logo uses the dark-mode greens, on a light phone too, because those pages are always dark. Lowest calculated: name 9.65, outer dots 5.40.
Decided (Claude): Coming Soon on the Events list is a different piece (small amber capitals) and changes with the Events slice.
Decided (Claude): the For You cards, their outlines and the separate Missing label on them wait for the Commons home slice.
Decided (Claude): Zeeshan gets the pictures after this slice is live, as the plan he agreed to says; his "accept" beforehand is for the Commons home and Events.

Tier: cosmetic (`/ship-pr` 1b). A short saved review note, no reviewer agent.
Base: main with OLB merged. OLB edits `app.css`, `admin.css` and `design.md` too, on different lines, and leaves the label rules, `tokens.css` and `slots.css` alone. It also fixes the one place the two met: in The Community a page's name gets its own box (`.nm`) that ends in "…", and "Updated" beside it no longer shrinks. This slice keeps that rule and only changes how the label looks. Check the overlap again once OLB is merged.
Going back: revert the one PR; about a minute.
Main risk: labels appear in every section and get wider, so one could be cut off or wrap on a screen nobody is looking at. Rows 7 and 9 look for it.
