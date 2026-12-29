# RB3-d — contract: the redesigned Bookings screens
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice d (§3 "Bookings list" and "Court day", §4, §6, §7). App only: no database, sign-in or permission change. Built on main after slice c (Events).

Zeeshan's words:
- 2026-12-29: "Start booking redesign", answering "Shall I start the Bookings redesign now?", which said it "stops for your accept of the pictures before it goes live".
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this slice, Q4: one line, "Community management's bookings always come first. Why?", and Why? opens his full wording unchanged. The notice is always on the booking screen.
- 2026-12-28, on testing: "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29: Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A place's card on the List reads: name; then kind and hours; then distance, village and the place's note on one line of text that may wrap. No distance or no note: no empty gap or stray dot. A green "Times" with an arrow stands at the end instead of the filled See Times button, at least 44 px to tap; a tap anywhere else on the card opens the same day | `courts.spec.js`: the List test and the NF-2 sorting tests, extended, one in Arabic | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 2 | A walk-on place still says "Walk-on: no booking needed." and has no Times; its card does nothing when tapped. Someone without a home sees no Times and no card opens. Admin shows for the same organizers as today and opens Organizer Tools, not the day | `courts.spec.js`: the walk-on, no-home and Admin tests, extended by the card tap | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 3 | On the List, Map and My Bookings tabs and on every court's day, the notice reads "Community management's bookings always come first. Why?" (Arabic «حجوزات إدارة المجتمع تأتي دائمًا أولًا. لماذا؟»). It can't be dismissed. Why? opens Zeeshan's full wording, unchanged in both languages, and closes it again; at least 44 px to tap, and works from the keyboard | `courts.spec.js`: the two notice tests, extended (all three tabs, the day, both languages, keyboard) | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 4 | On today's page, slots already over fold into one closed line above the rest, "Earlier today (4)", with the number of slots in it. A tap opens them with everything they show today (Over, Booked and who, Your booking, Unavailable and its reason); it stays open while the page redraws. Same line in Arabic | `courts.spec.js`: the clock mid-day, open, redraw, Arabic | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 5 | The fold never hides a slot that can still be booked, or one still running: only a slot that has ended, or a free one that has started (shown as Over today), goes in. My own booking, a neighbour's booking and a blocked time stay visible until they end | `courts.spec.js`: at 10:30 with my booking, a neighbour's and a block each running from 10:00; at 12:10 after the page was opened at 10:30; every free slot still to come has its Book button outside the fold | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 6 | Nothing over yet: no fold line. Another day: no fold line, all its slots listed. Every slot over: the fold line, then "No times left today. Pick another day." instead of an empty page | `courts.spec.js`: before opening, another day chosen, after the last slot; English and Arabic | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 7 | Book is an outlined green button at the end of the slot's line, at least 44 px to tap, and opens the same confirm box | `courts.spec.js`: the one-row test, extended (outline, size), and the booking tests | Pass. Passed on the Mac and on GitHub at `cba34b9f` |
| 8 | Nothing is lost: the private tick and its explanation, the booking rules, who booked, blocked times with their reason, amber on booked slots, the five slot looks, Cancel, the day strip, Nearest Home and Nearest Me, the request button, the first-visit intro, My Bookings with Past, and the Map | `courts.spec.js`, checks not weakened; an expectation changes only where this contract changes the words or the look, and each one is listed in the review | Pass. Passed on the Mac and on GitHub at `cba34b9f`; the changed expectations are listed in `docs/qa/rb3-d-review-2026-12-29.md` |
| 9 | The organizers' day view of a court looks exactly as before | No change to `slots.css` or `commons/admin/`; the admin courts spec, unchanged | Pass. No diff in `commons/admin/` or `slots.css` |
| 10 | Every new state can be read in dark and light, English and Arabic: the cards with Times, a walk-on card, Admin, Why? open, the fold closed and open, every slot over | Rows added to `theme-screens.js`, opened by the accessibility scan in `a11y.spec.js` | Pass. Passed on the Mac at `628bfe9d`: the four Bookings rows, both languages |
| 11 | At 320, 360 and 390 px, in English and Arabic, no button breaks or is cut off, the notice takes at most two lines while closed, and the page never scrolls sideways | The one-line walk in `button-case.spec.js`, which opens the new rows; one height check on the notice in `courts.spec.js` | Pass. Passed on the Mac: the walk at `0086174e`, the notice height at `0b2bae9d` |
| 12 | It looks right: before beside after, 320 and 390 px, English and Arabic, dark and light: the List, a court mid-day, the fold open, every slot over, Why? open, the confirm box, My Bookings | Pictures from the existing script, looked at one by one, sheets in `docs/qa/rb3-d/`; the private mockup looked at outside the repo | Pass. Seven sheets in `docs/qa/rb3-d/`, looked at one by one; compared with the private mockup |
| 13 | The rules are written down: the Bookings card, the short notice, the folded line's second use, the outlined Book | `docs/design.md` | Pass. `docs/design.md`, the Bookings card, notice, folded line and outlined Book |
| 14 | Help and legal pages don't change; what they need is listed for launch. The `?` on the List and on a court still opens a section that exists | A line in `LAUNCH-legal-help.md`; the `?` test in `courts.spec.js`, unchanged | Pass. H7 in `LAUNCH-legal-help.md`; no diff in `commons/help/` or `commons/legal/`; the `?` test passed |
| 15 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Pass. GitHub run 52516659573 at `cba34b9f`: Chromium 2,531 passed, Safari engine 2,445 passed; `design-guard` green, baseline unchanged |
| 16 | Zeeshan has seen the pictures and said "accept". Until then the PR is not merged, whatever the checks say | HUMAN: his reply | |
| 17 | Post-merge: commons.ae shows the new List and court day | Live screenshots, looked at and sent to Zeeshan | |

Decided (Claude): the fold shows a number in brackets, not "10 slots over", because Arabic needs a different word for almost every number.
Decided (Claude): the notice says "Community management", as agreed on 28 December, not the mockup's "Official JICM".
Decided (Claude): "Your booking" and the red Cancel stay, and booked slots stay amber. The mockup's "Yours" and grey aren't in the agreed list.
Decided (Claude): the whole card opens the day, as event cards do.
Decided (Claude): a sentence is added for a day with nothing left, because the fold would otherwise leave an empty page.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Card that opens on a tap anywhere | The event card in `events.js` | REUSE its behaviour |
| Arrow | `JC_CHEVRON` | REUSE |
| Folded line with an arrow | `details.more` with `.evfold` (Events, slice c) | EXTRACT the arrow part to `app.css` on its second use, Events unchanged to look at |
| Notice wording | `bk_precedence` in `strings/bookings.js` | REUSE unchanged, behind Why?; one new short line |
| Whether a slot is over | `over()` and the "started" rule in `slotRow`, `bookings.js` | REUSE: one rule for the fold and the label |
| Slot looks | `slots.css`, shared with Organizer Tools | REUSE unchanged |
| Outlined green button | None: `.btn.ghost` and `.mini` have grey outlines (`app.css`) | NEW, in `bookings.css`, on the shared `.mini` |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js` | EXTEND |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Bookings list | The private mockup's Bookings (light and dark), looked at outside this repo; the Events list (slice c) | MATCH, except the calls above |
| Court day | The private mockup's Court | MATCH, except the calls above |
| My Bookings, Map, confirm box | As today | No change |

Decisions this slice must not undo (plan §4): the language button and the bell stay as they are; booked slots stay amber; the notice is always on the booking screen; colour is never the only sign; buttons are one line.
Cost: none.
Not touched: `commons/admin/`, `commons/assets/slots.css`, `commons/help/`, `commons/legal/`, the database.
Tier: screen logic (`/ship-pr` 1b): code review, no database or security review.
Going back: revert the one PR, about a minute.
Main risks: the fold hides a slot that can still be booked (rows 5, 6); something people use disappears in the restyle (rows 2, 8); it fits in English but not in Arabic or on a small phone (rows 11, 12).
