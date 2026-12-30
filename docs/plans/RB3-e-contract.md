# RB3-e — contract: the redesigned Marketplace and Borrow screens
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice e (§3 "Marketplace, Borrow" and "A listing", §4, §6, §7). App only: no database, sign-in or permission change. Built on main after slice d (Bookings).

Zeeshan's words:
- 2026-12-29, 22:30: "Go -- I'm going to bed so once the plan is written, keep going and execute... auto merge as needed". It answered a briefing that proposed "the Marketplace redesign (you see pictures before anything goes live) and the DIG-a4 plan".
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this slice, Q5: one listing per row, with the 104 px photo and the price in bold. The same plan, §7: his "accept" is needed for the Commons home and Events only; "the other slices merge on their checks and he gets the pictures after".
- 2026-12-28, on testing: "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29: Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

"The Marketplace tests" below are `marketplace`, `marketplace-borrow`, `marketplace-group` and `marketplace-moderation` in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the words or the look, and every one changed is listed in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Buy & Sell shows one listing per row: the 104 px photo (or the Marketplace icon in the same square) beside the text, which reads: name; price in bold; then category and village on one line of text that may wrap; then "Listed 3 days ago" or "Still available", as today. No village: no stray dot. A tap anywhere on the row opens the listing | `marketplace.spec.js`: the browsing test, extended (one row per listing, photo width, bold price, no village) | Pass (local): browsing test: the four lines exactly, 104 px photo, bold price, no village |
| 2 | A free listing shows a green "Free" label where the price stands, never a price of 0 | `marketplace.spec.js`: the browsing test, extended | Pass (local): browsing test: green Free, no price |
| 3 | Borrow looks the same, with its status as a label instead of a price: green "Available"; plain "Lent"; an item that is off the board keeps today's words in a plain label | `marketplace-borrow.spec.js`: the "Available / Lent on each card" test, extended | Pass (local): list test: green Available, plain Lent; `push.spec.js`: Not available in a plain label |
| 4 | My Listings and My Borrowed use the same rows and still say where each one stands: sold, given, closed, expired, removed, hidden, waiting for an answer, paused, lent to whom, return date, overdue. Those that need the owner stay amber. No row says the same status twice | The Mine tests in `marketplace.spec.js` and `marketplace-borrow.spec.js`, extended by one line each | Pass (local): state → test table in `docs/qa/rb3-e-review-2026-12-29.md` |
| 5 | A listing's page has the price in bold under its name, or the green Free label; a Borrow item has its Available or Lent label there. The Price or Status row below is gone, because it would say it twice; Category, From and Listed stay | `marketplace.spec.js` and `marketplace-borrow.spec.js`: the page tests, extended | Pass (local): page tests: price or label under the name; facts are Category, From, Listed |
| 6 | "Message Villa 40 directly…" and Message on WhatsApp stand together in one box, on a listing and on a Borrow item; the line comes first; the link, its text and who sees it are exactly as today. No contact: no empty box | `marketplace.spec.js`: the who-to-message test, extended; the link checks unchanged; `marketplace-borrow.spec.js`: a Lent item has no box | Pass (local): box holds the line, then the button; none without a contact or when Lent |
| 7 | Report This Listing is a quiet button at the end of the page, at least 44 px to tap, reached by keyboard, and opens the same report form. It never looks like a label | `marketplace.spec.js`: the report test, extended (size, no filled background) | Pass (local): 44 px, no fill or outline, keyboard, last on the page |
| 8 | Nothing is lost: search with its ×, the "Type" and "Category" captions and counts, the Reports tab, Post a Listing and Lend Something, the owner's tools, sharing to the classifieds group, the photo count and viewer, the borrow request and its disclosure, the first-visit intro, empty and no-home screens | The Marketplace tests, checks not weakened | Pass (local): all Marketplace tests passed; changed expectations listed in `docs/qa/rb3-e-review-2026-12-29.md` |
| 9 | Pets and Community Cats look exactly as before: they share the card. The Reports tab's queue looks as before | No change to a default in `jcCardHtml` or `jcHeroHtml` (new options only) or to an existing shared `.ptgrid`, `.ptcard` or `.pthero` rule; `pets`, `pets-v2` and `cats` specs unchanged and green | Pass (local): specs unchanged and green; `blocks.js` not touched; 80 pictures identical to main |
| 10 | Every state can be read in dark and light, English and Arabic: a price, Free, a long name, no photo, Available, Lent, an amber owner state, a listing with its message box | Rows added or extended in `theme-screens.js`, opened by the accessibility scan in `a11y.spec.js` | Pass (local): a11y scan green, new rows included |
| 11 | At 320, 360 and 390 px, in English and Arabic, no button breaks or is cut off, no price or label is cut off, and the page never scrolls sideways | The one-line walk in `button-case.spec.js`, which opens those rows | Pass (local): button-case green after `nowrap` on the price |
| 12 | It looks right: before beside after, 320 and 390 px, English and Arabic, dark and light: Buy & Sell, Borrow, My Listings, a listing, a free one, a Borrow item, my own listing | Pictures from the existing script, looked at one by one, sheets in `docs/qa/rb3-e/`; the private mockup looked at outside the repo | Pass (local): 8 sheets in `docs/qa/rb3-e/`, all looked at |
| 13 | The rules are written down: the listing row, the bold price, Free and Available as green labels, the message box, the quiet Report | `docs/design.md` | Pass (local): `docs/design.md` |
| 14 | Help and legal pages don't change; what they need is listed for launch. The `?` on each screen still opens a section that exists | A line in `LAUNCH-legal-help.md`; no diff in `commons/help/` or `commons/legal/`; the `?` tests, unchanged | Pass (local): H8 added; no diff in help or legal; `hlf-help` green |
| 15 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Pass: affected specs on the Mac in one run, 1,173 passed, 0 failed, after faults in the test tools were fixed (in the review); GitHub run 52605581641 at `96c9a858`: `e2e` 2,566 passed, `e2e-webkit` 2,475 passed, 0 failed; `design-guard` green, baseline unchanged |
| 16 | Post-merge: commons.ae shows the new screens, and the pictures are waiting for Zeeshan | The changed files on commons.ae match the merge; the sheets are sent to him | Pass: all six changed files on commons.ae matched the merge of #262 (2026-12-30); the 8 sheets were sent to him, and he said "Yes" to keeping it the same day |

Decided (Claude): this merges on its checks, and he gets the pictures after. Tonight's "auto merge as needed" is his latest word and fits the plan he agreed; the briefing's "pictures before anything goes live" was my offer, not his condition. Going back is one revert, about a minute.
Decided (Claude): no "Yours" label on my own items, though the mockup has one: it isn't in the agreed list, and My Listings says it.
Decided (Claude): no home number on the list, though the mockup has "Villa 40": today the list shows the village only, and the home is on the listing's page. Showing more about a neighbour isn't a restyle.
Decided (Claude): the search box stays on Buy & Sell too; the mockup has it only on Borrow (plan §3, "Keep").
Decided (Claude): photos are 104 px, not the mockup's 68 (Q5).

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| One row, 104 px photo beside the text | `.ptgrid.wide` in `app.css`, `jcCardHtml` in `blocks.js` (missing pets) | REUSE |
| Green and plain labels | `.chip`, `.chip.good` in `app.css` | REUSE |
| Bold price | None: the price is a grey `.meta` line in `card()`, `marketplace.js` | NEW, one small rule in `marketplace.css` |
| Price or label under a name on a page | `jcHeroHtml` in `blocks.js`: grey `meta`, `chipsHtml` | EXTEND by an option if `chipsHtml` can't carry it; defaults unchanged |
| A box with a line and a button | `.panel` in `app.css` | REUSE |
| Quiet button | The quiet text button of the Commons home (Dismiss), `design.md` | REUSE; EXTRACT to `app.css` if it is module-only today |
| Pictures and screen list | `theme-screens.js`, the picture script used for slice d | EXTEND |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Buy & Sell, Borrow | The private mockup's Market and Borrow (light and dark), looked at outside this repo | MATCH, except the calls above |
| A listing, a Borrow item | The private mockup's Listing | MATCH, except the calls above |
| My Listings | Buy & Sell | MATCH |
| Post form, Reports tab, classifieds group | As today | No change |

Decisions this slice must not undo (plan §4): the language button and the bell stay as they are; colour is never the only sign; buttons are one line; labels are never tappable.
Cost: none.
Not touched: `commons/pets/`, `commons/cats/`, `commons/admin/`, `commons/help/`, `commons/legal/`, the database.
Tier: screen logic (`/ship-pr` 1b): code review, no database or security review.
Going back: revert the one PR, about a minute.
Main risks: a shared card change shows up in Pets or Cats (row 9); an owner misses that a listing needs them (row 4); it fits in English but not in Arabic or on a small phone (rows 10 to 12).
