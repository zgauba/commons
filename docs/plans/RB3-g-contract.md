# RB3-g — contract: the redesigned Community Cats screens
Status: proposed
Plan: `docs/plans/RB3-stage-3-plan.md`, slice g (§3 "Community Cats", §4, §6, §7). App only: no database, sign-in or permission change. Built on main after slice f (Pets), `709e3393`.

Zeeshan's words:
- 2026-12-30: "start round 1, with the digest, the Cats redesign and the join-request fix each in its own worktree".
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this section the plan says: "Cat icon, not the paw, where a photo is missing; report button under the list". It keeps: "Missing Now; volunteer and coordinator tabs; status and provisional labels; private stations".
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist.
- 2026-12-29 (as quoted in `RB3-e-contract.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

"The Cats tests" below are `cats` and `cats-reports` in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the look, and every one changed is listed in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Wherever Community Cats has no photo to show, because there is none, it is still loading or it can't be loaded, the cat's head from the section's own icon stands there, not the paw: the cards (Missing Now, Vet Due and all others), a cat's page, the cat picker in a feeding visit, the photos in the cat editor, a report's photo (My Reports and the Reports tab) and the full-screen photo | `cats.spec.js`: the resident list test and the "photo cards" test, extended (no photo, and a photo that fails, on a card and on a cat's page); the feeding visit's picker and the full-screen photo, one line each in tests that open them; `cats-reports.spec.js`: one line on a report's photo. Each compares the drawing with the cats icon | Pass: every place named has its own assertion, loading included; without the Cats setting, 10 of the 15 changed Cats tests fail |
| 2 | Pets keeps the paw, and Marketplace and Borrow keep their own icon, on cards, pages and in the full-screen photo | `pets.spec.js`: the "no photo = the paw" test, with one line that it is the paw's drawing; `marketplace` and `photo-viewer` specs unchanged | Pass, with one note: Pets' line and the unchanged Marketplace and photo-viewer specs are green. Marketplace and Borrow's full-screen photo shows the paw while loading, as on main, not their own icon |
| 3 | On the Cats tab, "Report a Stray Cat" is one full-width outlined button straight after the list of cats. Its explanation ("Seen a cat that isn't in the list? Tell the Cats coordinators.") stands under it, and the heading "Seen a stray cat?" is gone, as on Pets. My Reports follows, then for residents "Volunteer for Cats" | `cats.spec.js`: the "photo cards" test's list of headings, and the resident test, extended (order, width equal to the list's, text) | Pass: resident and photo-cards tests |
| 4 | The button is there for everyone who has it today: residents, volunteers, coordinators, with cats in the list, with none, and when a search finds none. For a coordinator who has merged cats it stands after that group, as today. A tap opens the same form | The Cats tests and `frm-empty.spec.js`, checks not weakened; one line for a search with no match | Pass: Cats tests, `frm-empty`, the search line and the merged-cats line |
| 5 | Nothing is lost: Missing Now on top with its red outline; Vet Due; search with its ×; status and Provisional ID labels; the Activity, Reports, Map and Areas tabs and who sees each; private stations never shown to residents; a missing cat's red box with its Report Seeing button; health, vaccines, invoices and history; the editor, merge and undo; My Reports; the residents' incident list | The Cats tests, checks not weakened | Pass: `cats` and `cats-reports` green; the only expectations changed are the two heading lists |
| 6 | At 320, 360 and 390 px, in English and Arabic, no button breaks or is cut off and the page never scrolls sideways. The screens can be read in dark and light | The rows `cats`, `cats-report`, `cats-add`, `key-cats` in `theme-screens.js`, opened by `button-case.spec.js` and `a11y.spec.js` | Pass: `button-case` and `a11y` green |
| 7 | Pets looks exactly as before, although its full-width button rule moves to the shared stylesheet | `pets` and `pets-v2` specs green with only row 2's added line; pictures of a missing pet and of my own pet, compared with main in English and Arabic, dark and light: identical | Pass: `pets` and `pets-v2` 92 passed; the Pets pictures are identical to main |
| 8 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md` ("Photo + viewer", full-width button); the Help line in `RB3-g-shared-changes.md`; no diff in `commons/help/` or `commons/legal/`; the `?` tests unchanged | Pass: `docs/design.md`; H10 listed; no help or legal diff |
| 9 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Local part passes; GitHub's `e2e` and `e2e-webkit` open until the PR |
| 10 | **Zeeshan has seen the pictures and accepted them before anything goes live.** Before beside after, 320 and 390 px, English and Arabic, dark and light: the Cats tab as a resident (with a missing cat, and cats with and without a photo), a cat's page without a photo, and the Cats tab as a coordinator | Sheets in `docs/qa/rb3-g/`, looked at one by one beside the private mockup's Cats and CatPage, sent to him; his typed word or pick, quoted in the review (HUMAN) | Pass: "Accept as shown", quoted in the review (HUMAN) |
| 11 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge | Pass: commons.ae matched merge b4b2ebd7, 6 of 6 files, 2026-12-30 |

Decided (Claude): the button keeps its words, "Report a Stray Cat", not the mockup's "Report a Cat You've Seen": the plan takes no words from the mockup unless it lists them (§1), and Pets and Help use the same name.
Decided (Claude): the heading above the button goes and the explanation moves under it. The mockup shows neither, and Pets already has button, then explanation, without a heading. The explanation stays because it says when to use the button.
Decided (Claude): the placeholder keeps today's green, not the mockup's brown: Pets and Marketplace use the same shared colour, and the plan lists only the icon.
Decided (Claude): the mockup's "Report Seeing" button on a cat that isn't missing is left out: the plan doesn't list it. A missing cat keeps its button in the red box.
Decided (Claude): Missing Now cards stay as they are today, photo to the edge and label under the name, although Pets' cards changed in slice f: the plan lists Missing Now under "Keep".
Decided (Claude): the Map tab and the residents' incident list don't change. The mockup's map differs only in small ways the plan doesn't list, and the incident list's look is a separate open choice in ROADMAP.
Decided (Claude): Zeeshan sees the pictures before it goes live, though the plan asks that only for the Commons home and Events: he chose that for Pets.
Corrected 2026-12-30 (code review), row 2: Marketplace and Borrow keep their own icon on cards and pages. Their full-screen photo shows the paw while loading or when it can't be loaded, exactly as on main; it never had their own icon. Proof for the icon on cards and pages: `marketplace.js` still passes its own icon on each call, and the pictures match main; the two specs named don't check it.
Re-agreed 2026-12-30: #2 Pets keeps the paw, and Marketplace and Borrow keep their own icon on cards and pages. Their full-screen photo keeps the paw while loading or when it can't be loaded, as on main. Zeeshan, question box: "Correct the plan and merge (Recommended)".
Decided (Claude): this is screen logic, not cosmetic as the plan guessed: page scripts, a shared photo script and Arabic layout change. Code review, no database or security review.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Placeholder icon | `jcPetPhotoHtml` (`pet-photo.js`), `opt.icon` per call; the full-screen photo always uses the paw | EXTEND: one page-wide default in `pet-photo.js`, the paw unless the page sets it, in the way a page may already set `JC_PET_PHOTO_TTL`. Cats sets it once, so no call is missed |
| Cat's head | `JC_ICONS.cats` | REUSE |
| Report button, explanation under it | Pets' foot (`pets.js`, `#rpOpen`, `#rpCtaHelp`) | REUSE the order |
| Full-width button | `.btn.wide`, only in `pets.css` | EXTRACT to `app.css`; the copy in `pets.css` goes |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js` | REUSE |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Cats tab | The private mockup's Cats (light and dark), looked at outside this repo | MATCH, except the calls above |
| A cat's page | The private mockup's CatPage, for the photo tile | MATCH for the icon; the rest as today |
| Map, Activity, Reports, Areas, forms | As today | No change, except the icon |

Shared files changed: `assets/pet-photo.js` (the default icon), `assets/app.css` (one rule in, `.btn.wide`), `pets/pets.css` (the same rule out). Nothing else shared.
Decisions this slice must not undo (plan §4): the language button and the bell stay as they are; colour is never the only sign; buttons are one line; labels are never tappable.
Cost: none.
Not touched: `commons/marketplace/`, `commons/admin/`, `commons/help/`, `commons/legal/`, `pets.js`, the database; the Protocols tab and the cat import.
Going back: revert the one PR, about a minute.
Main risks: the paw changes on Pets or Marketplace too (rows 2, 7); a place in Cats is missed and still shows the paw (row 1); the report button is harder to notice without its heading (rows 3, 10); Pets' buttons lose their width when the rule moves (row 7).
