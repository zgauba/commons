# RB3-a — contract: labels in the new look, the whole logo green on every page
Status: draft 2026-12-28 (go-means-done; intent check still to run, before any code)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice a (§2, §4, §6, §7). Styles, tests and docs only: no wording, no database change. Built on main after the one-line buttons (OLB) are merged.

Zeeshan's words:
- 2026-12-28, on stage 3: "agree with rebrand stage 3 recommendations", answering "Shall I build stage 3 with these five recommendations once the one-line buttons are live?" For this slice that covers doing it first, and Q2: a soft Missing label, the thick full-red outline stays.
- 2026-12-28, on the logo: "yes whole logo always green please".
- 2026-11-09, on court slots: "more obvious visually what is booked vs free vs in the past".
- 2026-12-28, on testing: "Just seems like there's excessive testing". So the proofs are lines in tests that exist, and only this slice takes pictures of every section.

**What changes.** A label is the small pill that only tells you something: Missing, Free, Yours, Wanderer, Draft. All take the shape Coming Soon already has: 12 px, bold, a little more room. Those with a colour get a soft tint of it behind the word, instead of a thin outline or a solid block.

| Label | Today | New |
|---|---|---|
| Missing | Solid red | Red words on a soft red tint |
| Wanderer and other amber labels, Draft | Amber outline | Amber words on a soft amber tint |
| Court slots: Free / Yours / Booked / Blocked | Green outline / solid blue / amber outline / red outline | The same four colours, as soft tints. The rows' own tints and side bars stay |
| Everything else (Updated, Hidden, Opens Soon, a slot that is over…) | Grey outline | Grey outline, new shape |

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The whole logo, ring and name, is green on every event page: the three night looks, the daytime looks in dark and in light, and events with no look | "RBR row 9" in `hdr-lockup.spec.js` turned round (a Halloween event's name is green, not orange). In `theme-looks.spec.js`, one more expectation in the loops that already open every night and daytime look: name, centre dot and outer dots. Both fail on today's code | |
| 2 | The logo can be read on every look's background: name at least 4.5 to 1, dots at least 3 to 1 | `theme-colours.spec.js`, a line in the check that reads each look's colours | |
| 3 | Every label has the one new shape, and Missing, amber, Draft, Free, Yours, Booked and Blocked each have a soft tint in their own colour. None is a solid block any more | "dark: the ring and the four red pieces…" in `theme-colours.spec.js`: the Missing label leaves that list (three solid reds stay) and the label kinds are read there instead, in dark and light. Fails on today's code | |
| 4 | Each label's words are at least 4.5 to 1 on its own tint, in dark, light and every look | `theme-colours.spec.js`: the four tints calculated from the colours in `tokens.css`. The accessibility loop in `a11y.spec.js` runs unchanged | |
| 5 | Free, yours, booked, blocked and over are still five different looks, booked still amber, and each still says its word | The slot test in `courts.spec.js` that reads the "Free" label, extended to read word and colour for all five kinds; pictures of a court day | |
| 6 | A missing pet's or cat's card keeps its thick, full-red outline | Existing tests stay as they are; pictures of the Commons home, Pets and Community Cats | |
| 7 | At 320 px, in English and Arabic, no label is cut off or pushes the page sideways, "Updated" beside a page's name in The Community included. A label is one line wherever its row has room. The ones longer than their card today (Pets' Good to Know, and Draft with its explanation) may still wrap, whole and readable, in a rounded box | The one-line walk in `button-case.spec.js` (OLB) already opens every screen at 320, 360 and 390 px, both languages: one more check there, for labels. An "Updated" page with a long name is added to its Community screen | |
| 8 | What isn't a label looks the same: buttons, filter choices, the Admin link, and the samples in the map key | The map-key tests in `theme-looks.spec.js` and `cats.spec.js`, unchanged; one expectation that a map-key sample is still 14 px and not bold; before and after pictures | |
| 9 | Every section looks right with the new labels: English and Arabic, dark and light, 320 and 390 px | The existing picture script, before and after, main screen of each section and one event per look; looked at one by one, saved in `docs/qa/rb3-a/` | |
| 10 | The rules are written down: one label look, the logo always green | `docs/design.md` (the Chip rows become one, the slot labels, the header lockup) and `docs/brand.md` ("takes the look's accent" goes). A search finds no line left saying an event page recolours the logo | |
| 11 | Help still agrees with the app | Search of `commons/help/content*.js`, English and Arabic, recorded in the review | |
| 12 | Nothing else breaks | The changed specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` runs on the PR; `design-guard` passes with no new line in its baseline | |
| 13 | After the merge: commons.ae shows the green logo on an event page with a look, and the new labels | DEFERRED: live screenshots, looked at, and sent to Zeeshan | |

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

Decided (Claude): Yours becomes a soft blue label like the rest, because the mockup's labels are all soft; its whole row stays tinted blue with a blue border.
Decided (Claude): the tint is mixed with the card colour, never see-through. Over the inner surface in light a see-through one falls to 4.26 and fails; mixed, the lowest is 4.88 in light and 5.18 in dark and on the night looks (calculated).
Decided (Claude): on a night event the logo uses the dark-mode greens, on a light phone too, because those pages are always dark. Lowest calculated: name 9.65, outer dots 5.40.
Decided (Claude): Coming Soon on the Events list is a different piece (small amber capitals) and changes with the Events slice.
Decided (Claude): the For You cards, their outlines and the separate Missing label on them wait for the Commons home slice.
Decided (Claude): Zeeshan gets the pictures after this slice is live, as the plan he agreed to says; his "accept" beforehand is for the Commons home and Events.

Tier: cosmetic (`/ship-pr` 1b). A short saved review note, no reviewer agent.
Overlap with OLB, read in its unfinished changes on 2026-12-28: both edit `app.css`, `admin.css` and `design.md`, on different lines, and OLB leaves the label rules, `tokens.css` and `slots.css` alone. One real meeting point: OLB makes a settings row's name one line ending in "…", and "Updated" sits inside that name, so a long name could hide it (row 7). Check again once OLB is merged.
Going back: revert the one PR; about a minute.
Main risk: labels appear in every section and get wider, so one could be cut off or wrap on a screen nobody is looking at. Rows 7 and 9 look for it.
