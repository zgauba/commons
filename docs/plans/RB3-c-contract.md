# RB3-c — contract: the redesigned Events screens
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice c (§3 "Events list" and "Event page", §4, §6, §7). App only: no database, sign-in or permission change. Built on main after slice b (Commons home, date tile).

Zeeshan's words:
- 2026-12-29: "Start both lanes: the full-home notification, live once its checks pass, and the Events redesign, pictures first." So he sees the pictures before anything goes live.
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this slice, Q3: Kinds of Events is folded when something is planned and stays open when nothing is.
- 2026-12-28, on testing: "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus one row in the shared screen list.
- 2026-12-29: Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

"The Events tests" below are `events`, `evl`, `events-audit`, `h26`, `looks-pins`, `safety-lights`, `event-day`, `events-share`, `frm-empty` and `theme-looks` in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the words or the look, and every one changed is listed in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every card on the Events list, upcoming and past, starts with the shared date tile (month over day, the community's own date). An event with no date, or a date that can't be read, shows the Events icon in the same square | `events.spec.js`: the two list tests, extended (tile text, an undated event); `evl.spec.js` for a past event | Pass: `events.spec.js`, `evl.spec.js` |
| 2 | The date in the text has its weekday, "Wed 2 Dec", in English and Arabic: on every card, under the title of an event's page, and on a past event's numbers page. Nobody depends on the tile. The WhatsApp message and the event-day times keep the date they have today | `events.spec.js` and `h26.spec.js` (list, event page, numbers page), one check in Arabic; `events-share.spec.js`, unchanged | Pass: `events.spec.js`, `h26.spec.js`, `evl.spec.js` (Arabic), `events-share.spec.js` unchanged |
| 3 | An upcoming card shows the first line of the event's description, on one line with "…" when it is longer: the words only, without the organizer's formatting marks, and typed tags stay text. No description: no empty line. Arabic uses the Arabic description, or the English one where there is none, lined up with the rest | `events.spec.js`: the list test and the description-formatting test, extended | Pass: `events.spec.js`, English and Arabic |
| 4 | When my home is signed up, an upcoming card has a green label "Your home is in" (Arabic «منزلك مشارك») instead of the plain words "you're in". It is the shared label in the green signal, readable in dark and light on every event look. An event that is over says "you took part" in its line, as closed ones do today | `events.spec.js` list tests; `theme-colours.spec.js`, unchanged, covers the green tint; the scan (row 9) reads the drawn label | Pass: `events.spec.js`, `theme-colours.spec.js`, `theme-looks.spec.js` |
| 5 | With an event planned (Coming Soon counts): the events, then Request an Event, then Kinds of Events as one closed line, then Past Events. Opening it shows the same six kinds, and a tap on one still opens the request window with that kind picked. With nothing planned: the box is open under its heading, then Request an Event, as today | `evl.spec.js`: the kinds, request and nothing-planned tests, English and Arabic | Pass: `evl.spec.js`, English and Arabic |
| 6 | Both folded lines show an arrow at the end that points down, and up when open; each is at least 44 px to tap and works from the keyboard | `evl.spec.js`: the kinds and past tests, one line each | Pass: `evl.spec.js` |
| 7 | Nothing is lost on the list: event colours and symbols on cards, Admin, Coming Soon, Full, the place's name, homes in or places left, sign-ups closed, Sign Up only where it shows today, the whole card opens the event, the first-visit intro, the same order | The Events tests, checks not weakened | Pass: the Events tests; changed expectations listed in the review |
| 8 | The event's page changes only its date: the filled Sign Up tab, Map Labels, Share, Admin, the looks, the event-day switches and the safety box are as today | The Events tests; pictures (row 11) | Pass: the Events tests; sheets 6 and 7 |
| 9 | Every state can be read in dark and light, English and Arabic: sign-ups open, my home in, Full, Coming Soon, no date, Admin, a night look, Kinds open | One row added to `theme-screens.js` (`events-cards`), opened by the accessibility scan in `a11y.spec.js`, also in Arabic; every look's card in `theme-looks.spec.js` | Pass: `a11y.spec.js`, both languages, dark and light; `theme-looks.spec.js` |
| 10 | At 320, 360 and 390 px, in English and Arabic, no button breaks or is cut off, no label is cut off and the page never scrolls sideways | The one-line walk in `button-case.spec.js`, which opens the new row | Pass: `button-case.spec.js` |
| 11 | It looks right: before beside after, 320 and 390 px, English and Arabic, dark and light: several events planned with the kinds folded, the box opened, nothing planned, my home in, Full, Coming Soon, no date, the event's page, a night look | Pictures from the existing script, looked at one by one, sheets in `docs/qa/rb3-c/`; the private mockup looked at outside the repo | Pass: seven sheets in `docs/qa/rb3-c/` |
| 12 | The rules are written down: the Date tile's second use, the green label, the event card and the folded Kinds of Events | `docs/design.md` | Pass: `docs/design.md` |
| 13 | Help pages: Listed in LAUNCH-legal-help.md. No file in `commons/help/` or `commons/legal/` changes, and the `?` on both screens still opens a section that exists | `docs/plans/LAUNCH-legal-help.md`; the `?` tests in `events.spec.js` and `evl.spec.js`, unchanged | Pass: H6 in `LAUNCH-legal-help.md`; no Help or legal file changed; in `evl.spec.js` the `?` test now waits for the closed line, its link check is unchanged |
| 14 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Pass: affected specs here; GitHub's full run 52480136120 on `f694efb3` green (Chromium 2,506 passed, Safari engine 2,421 passed); `design-guard` OK, baseline unchanged |
| 15 | Zeeshan has seen the pictures and said "accept". Until then the PR is not merged, whatever the checks say | HUMAN: his reply | HUMAN: waiting for Zeeshan |
| 16 | Post-merge: commons.ae shows the new Events list and event page | Live screenshots, looked at and sent to Zeeshan | After the merge |

Re-agreed 2026-12-29 (self): #4: `theme-colours.spec.js` is extended by one entry, not left unchanged: its tint check did not name the new green label, so it could have turned grey unseen. Also a scan of the label on every look's card in `theme-looks.spec.js`. Both ask for more.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Date tile, and the icon in the same square | `jcDateTileHtml` in `blocks.js`; `.jctile` in `app.css` | REUSE |
| Date with its weekday | `jcDayText(jcDateOf(…))` in `api.js`, as the Commons home | REUSE |
| Green label | `.chip` with `--chip` in `app.css` | EXTEND: one more colour, `.good` |
| Coming Soon on a card | `.soon` in `events.css`, its own older look | REPLACE with the shared amber label, `.chip.warn` |
| Description's first line | `jcRich` in `rich.js` escapes and formats | REUSE on the first line, tags dropped |
| Folded line | `details.more`, as Past Events | REUSE, with the arrow `JC_CHEVRON` |
| Kinds box, request window | `kindsHtml`, `jcExplainHtml`, `jcFeedbackOpen` | REUSE unchanged inside the fold |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js` | EXTEND: one row |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Events list | The private mockup's Events (light and dark), looked at outside this repo | MATCH, except the later decisions and the calls below |
| Event page | The private mockup's event page | Only the weekday; the rest DEPARTS by decision (plan §4) |
| Date tile, labels | The Commons home (slice b), Bookings' labels (slice a) | MATCH |

Decisions this slice must not undo (plan §4): the language button and the bell stay as they are; the filled Sign Up tab, and no button under the map; Map Labels keeps its name; Kinds of Events is open when nothing is planned; colour is never the only sign; buttons are one line.
Help today says "{Kinds of Events} lists the kinds of events that can be run here" and "Tap a kind": still true, with one more tap first.
Cost: none.

Decided (Claude), all to be seen in the pictures:
- The folded line reads "Kinds of Events", today's words, not the mockup's longer "Kinds of events you can request".
- Labels sit under the text, Coming Soon included, which was above the title. It takes the shared label's shape and stays amber.
- The description's first line is on upcoming cards only: on a past card an old invitation says nothing useful.
- Not taken from the mockup, because the plan doesn't list them: the "Coming up" heading, the tick inside the green label, the arrow on a card without a button.

Not touched (another lane): `commons/assets/push.js`, `commons/assets/strings/wp.js`, `commons/admin/`, the push specs. Also not touched: `commons/assets/landing.js`, `commons/help/`, `commons/legal/`.
Tier: screen logic (`/ship-pr` 1b): code review, no database or security review.
Going back: revert the one PR, about a minute. The Commons home's slice can only go back after this one.
Main risk: something people use disappears in the restyle (Sign Up, Admin, Full), or a card that reads well at 390 px in English is squeezed at 320 px or in Arabic. Rows 7, 10 and 11.
