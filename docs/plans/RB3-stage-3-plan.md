# RB3 — the redesigned screens (rebrand stage 3)

Status: **agreed by Zeeshan, 2026-12-28: "agree with rebrand stage 3 recommendations"**, his answer to "Shall I build stage 3 with these
five recommendations once the one-line buttons are live?" (Q1 to Q5, §9). Nothing is built yet. Each slice gets its own `RB3-<x>-contract.md`
and intent check first; slice a's is `RB3-a-contract.md`. He was told he sees real pictures of the Commons home (b) and Events (c) before either goes live.
Scope source: ROADMAP, R7, RBR "Stage 3". Order there: after light mode (live 2026-12-28), before the Community map (CMP-b / c / d).
App only: no database, sign-in or permission change in any slice. Checked against `265b3548`.
The mockups stay in the private handoff folder; this file describes them and names the screen ("mockup Home").

## 1. The weakest part

**The mockup shows the easy day, not the busy one.** It has 27 screens, English only, 390 px wide, with little data and nothing wrong.
Never drawn: Arabic, 320 px, forms, errors, empty lists, organizer and volunteer versions, event looks, and the red, amber, Dismiss
and Show More cards. So on the most important screen, the Commons home, about half of what people see is my design, not one he approved.

It also predates or misses decisions made since: 14 conflicts, §4. Copying the pictures would quietly undo them.

What this plan does about it:
- Later decisions win. The mockup only overrules one where Zeeshan said so (Q3, Q4 and Q5, §9).
- The undrawn cards are described in §5, and he sees real pictures of the Commons home and Events before those two go live.
- Copy text is not taken from the mockup unless this plan lists it. It drops privacy, safety and required-field wording.

## 2. What changes everywhere

| Piece | Today | New | Where |
|---|---|---|---|
| Labels (Missing, Free, Yours, Wanderer…) | 11.5 px, thin outline; Missing and Yours are solid blocks | 12 px bold, soft tint of the label's own colour, as Coming Soon's shape already is; court slot labels also get an edge in their full colour. One line, with two exceptions that may wrap where the card is too narrow: Pets' Good to Know labels, and Draft with its explanation | `.chip` in `app.css`, `slots.css`, `home.css` |
| Logo on event pages | Ring green, name in the event's colour | All green, on every page | Two rules in `tokens.css` |
| Date tile | None: the date is in the text | A small square with month and day | New shared piece, first used by the home, then Events |

**Labels need no new colours.** The tint is 12% of the signal colour over the card colour, the method `slots.css` already uses.
Calculated contrast of the label's words: lowest 4.88 in light, 5.18 in dark and on the three night looks (minimum 4.5). The tint must be
mixed with the card colour, never see-through: over the inner surface in light it drops to 4.26 and fails. A court slot's row is tinted too
(Yours with the very same mix), so those labels need their edge: full colour, at least 3 to 1 against row and label; lowest 4.89.

**The green logo passes on the night looks** (calculated; marks need 3, text 4.5):

| Page | Name and centre dot | Eight outer dots |
|---|---|---|
| Halloween | 9.80 | 5.48 |
| Haq al Laila | 9.65 | 5.40 |
| Holiday Lights | 9.80 | 5.48 |
| Daytime events in light | 6.00 | 3.19 |

## 3. Today against the mockup, screen by screen

"Keep" = the mockup leaves it out and it stays.

| Screen | What changes | Keep, although the mockup leaves it out |
|---|---|---|
| **Commons home** | For You: larger tile, date tile for events, green line on top. Explore: icon beside the name, one short line, about half as tall. Community Cats reads "Cats", as in the bottom bar | What You Can Do Here with its Coming Soon badges (Zeeshan 2026-12-25); red, amber, Seen, Dismiss, Show N More and parcel cards; role and consent notes; the announcement; the Organizer tile |
| **Events list** | Date tile; weekday in the date; the description's first line; a green "your home is in" label instead of plain text; Kinds of Events folded (Q3) | Event colours and symbols on cards; Admin; Coming Soon; Full; place name; the first-visit intro |
| **Event page** | Weekday in the date. Little else | Filled Sign Up tab; Map Labels; Share; Admin; looks; event-day switches; the safety box |
| **Bookings list** | Shorter card: name, then times, then distance and place, with a "Times" link at the end instead of a filled button; shorter notice (Q4) | Walk-on places ("no booking needed"); Admin |
| **Court day** | Slots already over fold into one line ("Earlier today"); outlined green Book | Private tick, booking rules, who booked, blocked slots with reason, amber on booked slots |
| **Marketplace, Borrow** | One listing per row, price in bold, status as a label (Q5) | Search; the "Type" and "Category" captions (two filter rows need them, `design.md` §3); "still available" line; Reports tab |
| **A listing** | Price in bold under the name; the WhatsApp line and button in a card; report as a quiet button; the Price row goes, since the price is now under the name | Owner's tools, sharing, photo count |
| **Pets** | Softer Missing label; photo with a margin on missing cards; home and village on one line | Search; Good to Know labels; My Pets |
| **A pet** | Home in the heading; Report Seeing above the tabs, full width, while missing; WhatsApp buttons side by side when they fit | The full link in the message; sightings with their maps; care record |
| **Community Cats** | Cat icon, not the paw, where a photo is missing; report button under the list | Missing Now; volunteer and coordinator tabs; status and provisional labels; private stations |
| **The Community** | Nothing now. The map slices redraw this screen | Map Labels, search, village filter, sort |
| **My Home** | "On the map" as a green label; a "Who Lives Here" heading; Our Year as tappable rows | Invite states, moving out, pin problems |
| **My Home → App** | Nothing. The rows of 2026-12-26 are newer than the mockup | Everything |
| **Account tab** | Sign Out beside the email; a "Leaving" heading; a caption on the DELETE box | The full name explanation |
| **Sign in, sign up** | Progress bar under the step line; the chosen village and home type clearly ringed; "My Village Isn't Listed" looks lighter | All steps as they are now, consent boxes, the light and dark choice |
| **Organizer Tools** | Event status as labels instead of a sentence; lighter Sign-Ups button; Platform Metrics as a row for its owner | Bookings, Pets, Community, Announcement and every screen behind them |
| **Platform Metrics** | Three number boxes in a row; long sections fold | Every number and its explanation |
| **Section switched off, page not found** | Icon in a circle, a plain sentence, buttons to somewhere useful | Both languages on page not found |
| **Help, legal, front door** | Nothing. They already match or are newer | — |

The other sections' buttons and headings stay as they are.

## 4. Where the mockup conflicts with a decision

| Mockup | Decision | This plan |
|---|---|---|
| No language button once signed in | Same three buttons on every screen (HLF, 2026-12-20); reconfirmed in light mode's plan | Keep the button |
| A plain bell, always there | The bell is red and crossed out, and only shows while notifications are off (NTB, 2026-12-19) | Keep. There is no notification list for a plain bell to open |
| Arrow in the middle of a For You card | Arrow at the bottom end (2026-12-19) | Keep the bottom end |
| What You Can Do Here gone | Keep it (2026-12-25) | Keep |
| "My Home" as the third tab of an event, green button under the map | Filled Sign Up tab, because testers missed it (2026-11-15, kept 2026-11-21) | Keep. A button under the map would also shrink the map |
| Kinds of Events folded | Open box, layout B (2026-12-20) | **Q3**, agreed 2026-12-28: folded only when something is planned |
| Short bookings notice | His own choice of wording (2026-12-20) | **Q4**, agreed 2026-12-28: one line, his full wording behind "Why?" |
| Booked slots grey | Colours that tell booked, free and past apart (2026-11-09) | Keep amber |
| Theme and language switches on the App tab | A list of rows, each with its own screen (2026-12-26) | Keep the rows |
| An icon beside "Organizer Tools" | Icons only on a section's own page (HDR-b) | No icon |
| Listings as rows with small photos | Photo cards for anything with photos, never small-thumbnail rows (`design.md` §3) | **Q5**, agreed 2026-12-28: one per row, 104 px photo |
| "Labels" on the map | "Map Labels", also in the map's contract | Keep |
| A share symbol inside the install steps; phone tabs | Help has no drawings (2026-12-19); the page finds the phone itself | Keep Help as it is |
| "37 homes in so far" on a For You card | Not sent to that screen today | Keep "Villa 12 hasn't signed up yet." No database change for one line |

## 5. The For You cards the mockup doesn't show

All cards share one shape: a 54 px tile, a small coloured line, a bold title, a muted line, the arrow at the bottom end.

| Card | Looks like |
|---|---|
| **Event** | Date tile. The full date also stays in the muted line ("Wed 2 Dec · Villa 12 hasn't signed up yet."), so nobody depends on the tile. No date set, or several events in one card: the Events icon |
| **Booking** | Bookings icon, green line, place name, then "Today, 18:00–19:00" |
| **Red: missing pet** | Red outline, the tile tinted red with a red paw, red line "Missing nearby". The separate Missing label goes, because the line already says it (Q2) |
| **Amber: waiting for you, overdue** | Same with amber |
| **Seen ✕ and Dismiss** | As today: quiet text button in the top corner, 44 px to tap, clear of the title. Not a filled button |
| **Parcel** | Amber, its buttons on their own line under the text, one under the other when they don't fit |
| **Show N More** | Full-width outlined button, as Request an Event. Today it is a small box on the left |
| **Nothing needs you** | Solid outline instead of dashed, same words |

Colour is never the only sign: each red or amber card says why in words.

**Explore at small sizes** (measured in this Mac's system font, 15 px bold). Icon and gap need about 26 px. At 390 px a tile has 147 px
inside, so "The Community" (116) fits. At 375 px (139) it doesn't, and at 320 px (112) neither does "Marketplace" (91). Rule: up to
389 px the icon sits above the name as today, from 390 px beside it, and a renamed section too long for that also drops below its icon.
Names never break. A section that is off shows Coming Soon on its own line under the text.

**Date tile in dark:** green on the tile's fill is only 4.41, so the month is in the muted text colour.
Arabic months are at most 40 px wide at 11 px (measured) and fit.

## 6. Slices, in order

One at a time, each live on its own. Sizes are estimated changed lines, app plus tests.

| # | Slice | Main files | Size | Risk |
|---|---|---|---|---|
| **a** | Labels in the new look; whole logo green | `tokens.css`, `app.css`, `slots.css`, `home.css`; `brand.md`, `design.md` | ~150 | **Medium.** Small, but labels appear in every section. Bold text is wider at 320 px |
| **b** | Commons home; makes the shared date tile | `landing.js`, `home.css`, `blocks.js`, `app.css`, `strings/hv2.js` | ~400 | **High.** `landing.js` draws cards through several layers (news, parcels, first steps), and over 80 tests cover them |
| **c** | Events | `events.js`, `events.css`, `strings/events.js` or `evl.js`, Help | ~250 | **Medium.** Six looks, two modes, two languages |
| **d** | Bookings | `bookings.js`, `bookings.css`, `strings/bookings.js`, Help | ~250 | **Medium.** The fold must never hide a slot that can still be booked |
| **e** | Marketplace and Borrow | `marketplace.js`, `borrow.js`, `marketplace.css`, `blocks.js` | ~200 | Medium |
| **f** | Pets | `pets.js`, `pets.css`, `app.css` | ~200 | Medium. Missing pets must stay unmissable |
| **g** | Community Cats | `cats.js`, `pet-photo.js`, `cats.css` | ~120 | Low |
| **h** | My Home, sign in, sign up | `home.js`, `home/home.css`, `account.js` | ~250 | **Medium.** Sign-up is how residents get in |
| **i** | Organizer Tools, Platform Metrics | `admin/rows.js`, `core.js`, `admin.css`, `admin/metrics/` | ~250 | Low. Few people |
| **j** | Section switched off, page not found | A shared "off" block, the section pages' off views, `404.html` | ~120 | Low. Not seen by residents once everything is on |

**First, always a.** Then the home, because it is the first signed-in screen and makes the date tile Events needs. c to i can swap places. If
time gets short, **j** and the Metrics half of **i** matter least; nothing is cut without Zeeshan.
The Community has no slice: its new look is built once, by the map slices.

Changing `jcCardHtml` (e, f, g share it): add an option, never change its default. Pets, Cats and Marketplace all draw from it.

## 7. How each slice is proved

No new app-wide sweep. Proofs extend a test that exists.

| What | How | When |
|---|---|---|
| Works as before | That section's own specs, once on the Mac, 2 workers; the full suite on GitHub | Every slice |
| Readable in light and dark | The accessibility loop in `a11y.spec.js` already scans each section in both modes and languages; add a row only for a new state (red, amber, Dismiss) | Every slice |
| 320 px, one-line buttons, nothing off the side | The one-line button test being added now (`button-case.spec.js`) walks the shared screen list (`theme-screens.js`) at 320, 360 and 390 px; add the slice's new states to that list | Every slice |
| Looks right | That section's pictures at 320 and 390 px, English and Arabic, dark and light, before beside after, with the mockup looked at outside the repo. Saved in `docs/qa/rb3-<x>/` | Every slice |
| Label contrast | `theme-colours.spec.js`: the four tints on the card colour, all modes and looks; `courts.spec.js`: each slot label's edge against its row | a |
| Green logo on all looks | The Halloween test in `hdr-lockup.spec.js` ("RBR row 9") turned round: green, not orange; `theme-looks.spec.js` for the other looks, in the loops that open dark and light | a |
| Every section after the label change | The existing picture script, main screens, before and after. The only slice that needs this | a |
| Every kind of For You card | `home-v2`, `inb`, `ntb-card`, `fym`, `frm`, `ahs-foryou` and parcel tests: same order, links, focus and buttons, checks not weakened | b |
| Bookable slots never folded | `courts.spec.js`: with the clock mid-day, all slots over, none over, and another day chosen; your own current booking stays visible | d |
| Help matches | Search of `commons/help/content*.js`, English and Arabic; changed lines listed in the review | Every slice |

- **Tier:** a, g and j are cosmetic; the rest are screen logic and get `code-reviewer`. No database or security review.
- **Pictures before live** (Decided, Claude): Zeeshan's "accept" for **b** and **c** only, the two screens with the most undrawn parts. The other
  slices merge on their checks and he gets the pictures after. If he wants to see every slice first, that is one more row in each contract.
- **Undo:** each slice is one revert. b goes back only after c, or the date tile stays.
- **Slice b, the Commons home, live 2026-12-29** (zgauba/commons#250; undo `git revert -m 1 7f8a080ba101`). Zeeshan accepted the pictures (row 19) and one
  exception to row 12: a renamed section with a very long title (40 letters) may take three lines on its Explore tile ("Yes exception is fine"). Row 20:
  every changed file on commons.ae matched the merge, and the live pictures were looked at and sent to him.
- `design.md`: chip table, For You entry, a Date tile entry, new reference pictures, in the slice that changes them.

## 8. What can run beside it

| Neighbour | Shares | Verdict |
|---|---|---|
| **One-line buttons** (in progress) | `app.css`, `events.css`, `home/home.css`, `tabbar.css`, `marketplace.css` | **Must merge before a.** It also gives stage 3 its 320 px test |
| **Install icons** (branch open, empty at the time of checking) | Page heads and the manifest, expected | Beside any slice except j (`404.html`) |
| **NTF-c, more notification kinds** (branch open, empty) | Likely `push.js`, `home.js`, Help → Notifications | Beside a to g. **Not h.** If it adds a For You card, not b either |
| **Digest** (being planned) | Planning: none. Building: settings in My Home → App, `home.js`, Privacy Policy | Planning beside anything; building beside a to g and i, **not h** |
| **NTK, notification shown and opened** | Database, sender, `sw.js` | Beside anything |
| **Community map, CMP-b / c / d** | `community.js`, `mapui.css`, `tokens.css`, labels | **After stage 3** (his order). Its plan can be refreshed for the new look meanwhile |
| **Cats import** | Data | Beside anything, but not on the day g goes live |
| **Two stage 3 slices together** | `app.css`, `blocks.js`, `design.md`, the screen list | No. "One section at a time" is his rule, and the shared files agree |

Beside another lane: own worktree, the protected-file rules of `PARALLEL-lanes.md`, one local browser run at a time, one merge at a time. Stage 3
changes existing lines in `landing.js`, `app.css` and `tokens.css`, so while a or b is open no other lane should touch those three.

## 9. Questions for Zeeshan: all five answered

**Agreed 2026-12-28, all as recommended: "agree with rebrand stage 3 recommendations".** The questions stay below as he was asked them.

**Q1. Commons home first?** *Agreed 2026-12-28: yes.* Screen: the order of the work. Today: nothing is redesigned after sign-in. Example: he opens Commons and sees
the new For You cards while Events and Bookings still look as now, apart from their labels. **Recommend: yes**, straight after the small labels and logo
slice, then Events, Bookings, Marketplace, Pets, Cats, My Home, Organizer Tools.

**Q2. How loud should a missing pet be?** *Agreed 2026-12-28: in between.* Screens: the Commons home and Pets. Today: thick red outline and a solid red Missing label.
The mockup is softer: thin pale red outline and a pale label. Example: Biscuit goes missing and shows above a tennis booking.
**Recommend: in between.** Soft label as in the mockup, but keep the thick, full-red outline. The mockup's pale outline is only 2.1 to 1
against white, easy to miss in sunlight. Amber cards keep a thin, full-amber outline.

**Q3. Fold Kinds of Events?** *Agreed 2026-12-28: fold when something is planned.* Screen: Events. Today: below the upcoming events an open box lists six kinds, as he picked on 2026-12-20,
then Request an Event. The mockup puts Request an Event right under the events and folds the kinds behind one line. Example: with two
events planned, the button is on the first screen instead of below six rows. **Recommend: fold it when something is planned, keep it open when
nothing is**, so an empty page still shows what is possible.

**Q4. Shorten the bookings notice?** *Agreed 2026-12-28: yes.* Screens: Bookings and each court. Today: his wording, four lines on a phone, on both screens. The
mockup has one line and a "Why?" link. Example: on a court's page the days and free times move up by about three lines. **Recommend: yes.** One
line, "Community management's bookings always come first. Why?", and Why? opens his full wording unchanged. The rule that this notice
is always on the booking screen still holds.

**Q5. Listings one per row?** *Agreed 2026-12-28: yes, with the 104 px photo.* Screen: Marketplace, both Buy & Sell and Borrow. Today: two photo cards side by side, price in small grey
text. The mockup: one per row, small photo, bold price. Example: "Oak dining table, AED 450" reads at a glance, but the photo shrinks.
**Recommend: one per row with a larger photo than the mockup** (104 px, the size missing pets have today). It reuses that card, so nothing new is
built, and the photo still sells the item.

## 10. Premortem

It is a month later and stage 3 went badly. Why?

| What happened | Prevented by |
|---|---|
| **An old decision was undone without anyone noticing** (most likely) | §4 is copied into each contract; the intent check reads his words, not this summary |
| A For You card lost its button, order or link in the restyle, so a missing pet or parcel went unseen | Tests for every card kind keep their checks; markup changes only inside the card, not in how cards are chosen |
| It looked fine in English at 390 px and broke in Arabic or at 320 px | Pictures in both, and the one-line test, in every slice |
| The label change broke a section nobody was looking at | Slice a alone takes the main pictures of every section |
| A free court slot was hidden in the "Earlier today" fold | Folds only what the page already treats as over; clock tests |
| The app looked half new for weeks | a gives every section the new labels first; each slice covers its whole section |
| Stage 3 swallowed the time before launch | c to i are independent, each one live and finished by itself. He sets the date and the scope |
| Notifications work and stage 3 broke each other in `home.js` | h never runs beside NTF-c or the digest |
| Green logo unreadable on a night event | Calculated in §2, tested in a |
| Two styles for one thing | New pieces go straight into the shared files and `design.md`; `design-guard` blocks copies |

Not exposed: data, sign-in, permissions, running cost.

## 11. Not confirmed

- Contrast figures are calculated from the colour values, not measured on a phone in daylight.
- Text widths come from Chrome on a Mac. Android and older Arabic fonts can be wider; the one-line test and WebKit on GitHub are the check.
- What NTF-c and the digest will touch is read from the ROADMAP; their branches had no changes yet on 2026-12-28.
- Sizes in §6 are estimates.

**Confidence:** 0.85 in the order and the split, 0.7 in the sizes, 0.6 that §5 is right first time. That is why b waits for his "accept".
