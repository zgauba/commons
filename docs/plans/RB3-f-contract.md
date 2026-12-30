# RB3-f — contract: the redesigned Pets screens
Status: agreed 2026-12-30 (intent check PASS before any code); merged and live 2026-12-30 (#265)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice f (§3 "Pets" and "A pet", §4, §6, §7). App only: no database, sign-in or permission change. Built on main after slice e (Marketplace).

Zeeshan's words:
- 2026-12-30: "2. Yes", to "Shall I start the Pets redesign next? I recommend yes, and this time you'd see the pictures before it goes live." So this one waits for his word (row 14).
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this slice, Q2, how loud a missing pet is: "in between. Soft label as in the mockup, but keep the thick, full-red outline."
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29 (as quoted in `RB3-e-contract.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

"The Pets tests" below are `pets` and `pets-v2` in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the words or the look, and every one changed is listed in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A card under Missing Now has its photo (or the paw) set in from the card's edge with rounded corners, and keeps the thick, full-red outline all round. The cards stay above the filters and the search | `pets.spec.js`: the "missing on top" test, extended (gap round the photo, 2 px outline in the danger colour) | Pass (local): inset photo and 2 px full-red outline measured in the "missing on top" test |
| 2 | The soft Missing label stands beside the name. A long name ends in "…" or the label moves under it; the label is never cut off or pushed off the card | Same test, extended; the long name in row 10's walk | Pass (local): beside the name; under a long one, whole and inside the card |
| 3 | Under the name, one line of text says kind, breed if given, home and village ("Cat · Home 41 · Seef Al Jubail"); it may wrap. No home sent: no stray dot. Then "Last seen: …" in the normal text colour, then Good to Know and Yours as today | Same test, extended | Pass (local): exact lines, colour, and "Rabbit · Pet" with no home sent |
| 4 | The other cards keep today's look: two columns, home and village on one line of text, at most 2 Good to Know labels and "+N", the amber "seen out" line on my own pet | `pets-v2.spec.js`: the list-card tests, unchanged | Pass (local): list-card tests unchanged and green |
| 5 | A pet's page says the home and village in the heading, beside the kind ("Cat · Home 40 · Seef Al Jubail"). The Lives at row below goes, because it would say it twice. A pet whose home isn't sent reads as today. Nobody sees a home they don't see today | `pets.spec.js` and `pets-v2.spec.js`: the pet page tests, extended | Pass (local): heading exact, home not on About; no home sent reads as before |
| 6 | While a pet is missing, Report Seeing ⟨name⟩ is one full-width filled button above the tabs, on every tab, for everyone who has it today. A tap opens the same form on Sightings with the cursor in the note; Cancel puts focus back on the button. It is never on the page twice | `pets.spec.js`: the "note + location sent exactly" test, extended (from About, and Cancel) | Pass (local): full width, above the tabs, once, on all three tabs; About → form → Cancel focus |
| 7 | For a pet at home nothing moves: "Seen ⟨name⟩ Out on Their Own?" stays an outlined button on Sightings, and a wanderer has none | `pets.spec.js`: those tests, unchanged | Pass (local): those tests unchanged and green |
| 8 | The two WhatsApp buttons stand side by side with equal widths where both labels fit on one line, and one under the other where they don't. Message, full link, group link and who can see it are as today | `pets.spec.js`: the WhatsApp checks, unchanged, plus one line on position; pictures at 320 and 390 px | Pass (local): equal widths, beside or stacked by measured fit; links unchanged; sheets 3 and 7 |
| 9 | Nothing is lost: search with its ×, filters, the sort line, My Pets with Add and its limit, Report a Stray Cat, the red box with "is back home" and "If you find ⟨name⟩", the Pets team's tools, sightings with their maps, the Map tab, everything else on About (description, breed, sex, age, size, wanderer, microchip, Personality, the family's words, my own pet's controls), the edit form and photos, empty and no-home screens | The Pets tests, checks not weakened | Pass (local): both Pets specs green; changed expectations listed in the review |
| 10 | At 320, 360 and 390 px, in English and Arabic, no button breaks or is cut off and the page never scrolls sideways. Every state can be read in dark and light | Rows added to `theme-screens.js` (a missing pet with a long name, a photo, a breed and labels; a missing pet's About), opened by `button-case.spec.js` and `a11y.spec.js` | Pass (local): `button-case` and `a11y` green with the new rows |
| 11 | Community Cats and the Marketplace look exactly as before: they share the card | New options only in `blocks.js`; no existing shared `.ptgrid`, `.ptcard`, `.pthero` or `.alarm` rule changed; their specs unchanged and green; their pictures compared with main | Pass (local): new option only; `cats` and `marketplace` specs unchanged and green; pictures identical to main in all 4 modes |
| 12 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md`; a line in `LAUNCH-legal-help.md`; no diff in `commons/help/` or `commons/legal/`; the `?` tests unchanged | Pass (local): `docs/design.md`; H9 in `LAUNCH-legal-help.md`; no diff in help or legal |
| 13 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Pass: local part passed (counts in the review); GitHub run 52670970194 at `d7d10ce1`: `e2e` 2,584 and `e2e-webkit` 2,493 passed, 0 failed |
| 14 | **Zeeshan has seen the pictures and accepted them before anything goes live.** Before beside after, 320 and 390 px, English and Arabic, dark and light: Pets, My Pets, a missing pet, a pet at home | Sheets in `docs/qa/rb3-f/`, looked at one by one, sent to him; his typed word or pick, quoted in the review (HUMAN) | Pass: 7 sheets sent; Zeeshan, 2026-12-30, to "Are you happy with the Pets pictures?": "1. Yes". His "merge" is asked for separately |
| 15 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge | Pass: 2026-12-30, all 5 changed files on commons.ae are the same as in merge `fc2ee9a3` |

Decided (Claude): the search box and the full-red outline stay, though the mockup has no search and a pale outline (plan §3 "Keep", Q2).
Decided (Claude): "Pet" leaves the line on missing cards and in the heading when the home is there: every animal here is a pet, so the word only takes room.
Decided (Claude): the breed stays on a missing card, though the mockup leaves it out: it helps someone recognise the animal.
Decided (Claude): button words stay ("Tell the Pets Group", not the mockup's "Send to the Group"), and so does the message with its full link (plan §3 "Keep").
Decided (Claude): in My Pets a missing pet keeps its two-column card with the photo to the edge; only Missing Now has the wide card.
Decided (Claude): the red "missing" box keeps its card-coloured fill and thick outline, and the group button stays filled, though the mockup tints the box and outlines both buttons: neither is in the agreed list, and Q2 keeps the thick outline.
Note: the plan's "Keep" list for a pet's page names the care record. Residents' Pets pages have had none since strays moved to Community Cats (CC-7c), so there is nothing to keep here; a cat's care record isn't touched.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Wide card, 104 px photo | `.ptgrid.wide`, `jcCardHtml` | EXTEND by an option for a label beside the name; the photo's margin is scoped to Missing Now in `pets.css` |
| Soft label | `.chip.miss` (slice a) | REUSE |
| Heading, red box | `jcHeroHtml`, `jcAlarmHtml` | REUSE |
| Full-width button | `.btn.wide` in `pets.css` | REUSE |
| WhatsApp block | `jcWaShareHtml`; `.share` in `pets.css` | REUSE; layout in `pets.css` only |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js` | EXTEND |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Pets | The private mockup's Pets (light and dark), looked at outside this repo | MATCH, except the calls above |
| A missing pet | The private mockup's PetPage | MATCH, except the calls above |
| My Pets, a pet at home, edit form | As today, with the new heading | No other change |

Decisions this slice must not undo (plan §4): the language button and the bell stay as they are; colour is never the only sign; buttons are one line; labels are never tappable.
Cost: none.
Not touched: `commons/cats/`, `commons/marketplace/`, `commons/admin/`, `commons/help/`, `commons/legal/`, the database.
Tier: screen logic (`/ship-pr` 1b): code review, no database or security review.
Going back: revert the one PR, about a minute.
Main risks: a missing pet becomes easier to overlook (rows 1, 2, 6); a half-typed sighting is lost when the button moves (row 6 and the existing language-switch test); a shared card change shows up in Cats or Marketplace (row 11).
