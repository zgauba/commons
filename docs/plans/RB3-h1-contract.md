# RB3-h1 — contract: the redesigned My Home
Status: proposed
Plan: `docs/plans/RB3-h-plan.md`, part h1, from `docs/plans/RB3-stage-3-plan.md`, slice h (§3 "My Home", "Account tab"; §4, §6, §7, §8). App only: no database, permission or sign-in change. Written against main at `caa7ead8`; built on main after slice g (Community Cats, zgauba/commons#270).

Zeeshan's words:
- 2026-12-30, question box: "Yes, both (Recommended)", to "Can I start building round 2 as soon as Community Cats is merged and each plan has passed its check against your words?" The question went on: "My Home first: a green "On the map" label, clearer headings, Sign Out beside your email. Then sign-up: a step bar and clearer village tiles, with the same steps and fields."
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this part the plan says:
  - My Home: "On the map" as a green label; a "Who Lives Here" heading; Our Year as tappable rows. Keep invite states, moving out, pin problems.
  - My Home → App: nothing. "The rows of 2026-12-26 are newer than the mockup".
  - Account tab: Sign Out beside the email; a "Leaving" heading; a caption on the DELETE box. Keep the full name explanation.
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29 (as quoted in `RB3-e-contract.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

"My Home's tests" are `home`, `app-tab` and the Our Year tests in `events`, in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the words or the look, and every one changed is listed in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| h1-1 | On Household, a pinned home has the soft green label "On the map" (Arabic «على الخريطة») in its card, at the end of the line with the home's name and village. It replaces the green sentence "Pinned on the map". A long name ("Apt 1204, Building 12") is never cut off: the label moves under it instead. The label can't be tapped | `home.spec.js`: the two tests that read the old sentence, changed to the label; the Household test (English and Arabic), extended by one line on position; the long name in row h1-10's walk | |
| h1-2 | A home without a pin (someone who joined by invite a home that has none) shows no green label. The amber sentence "Not pinned yet — your home isn't on the community map." and the Pin My Home button stay | `home.spec.js`: the test of an accepted invite, extended by a home without a pin | |
| h1-3 | A heading "Who Lives Here" («من يسكن هنا») stands above the card with the people and Invite Someone to This Home. Everyone's name, "you" on my own line and the invite button are as today, and so is the invite once made: the sentence with its end date, the link, Copy Link, Share, Done, and the question when the link wasn't copied | `home.spec.js`: the Household and invite-link tests, extended by the heading; the rest of them unchanged | |
| h1-4 | Our Year is a list of rows, each one link over its whole width and at least 56 px high: the event's name in bold, its date under it with the year ("31 Oct 2026", in the community's time), an arrow at the end, mirrored in Arabic. A tap opens the same event as today. No date: no empty second line. No events: "No events yet." Events switched off: no section | `events.spec.js`: the two Our Year tests, extended (row height, date, a row without a date); the Household test in `home.spec.js` for Arabic | |
| h1-5 | On Account, Sign Out stands beside "Signed in as ⟨email⟩", at the end of the line. The whole email can always be read, never "…"; where both don't fit, the button goes under it. Sign Out is still not in the name box | `home.spec.js`: the Account tab test, extended (same line at 390 px, whole email); a long email in row h1-10's walk | |
| h1-6 | A heading "Leaving" («المغادرة») stands above the two red boxes. They stay two: Leave This Home in one; the delete text, the box and Delete My Account in the other | `home.spec.js`: the Account tab test, extended by the heading; its checks on the two boxes unchanged | |
| h1-7 | The DELETE box has a caption you can see, "Type DELETE to confirm" («اكتب DELETE للتأكيد»), which is also its name for a screen reader. The sentence above it no longer says the same. Anything but DELETE is refused with today's message; the last community admin still gets the warning, Open Admins and Delete Anyway | `home.spec.js`: the Account tab test, extended (caption tied to its box); the delete and last-admin tests, unchanged | |
| h1-8 | Nothing is lost. **Household:** Move Pin; Fix House Details only while one person lives there; My Pets only while Pets is on. **Account:** Your name with its full explanation and Save, an unsaved name kept through a tab or language switch. **App:** the rows and their screens (Notifications, Bottom Bar & Start Page, Light or Dark, Ideas & Feedback) look exactly as before | My Home's tests, checks not weakened; pictures `my-home-app`, `app-notifications`, `app-bar`, `app-feedback` identical to main, English and Arabic, dark and light (`theme-pics.spec.js` with `THEME_BASE`); for Light or Dark, its tests in `home.spec.js`, unchanged | |
| h1-9 | What the buttons do doesn't change: no server call, sign-out, leave or delete step is added, removed or changed | The review shows the diff of `home.js`: only markup and `loadHistory`'s drawing; no changed line in the `signOut`, `leave`, `delete` or `invite` handlers; `commons/account/`, `api.js`, `push.js` and `supabase/` not in the diff | |
| h1-10 | At 320, 360 and 390 px, in English and Arabic, no button or label breaks or is cut off and the page never scrolls sideways. Every state can be read in dark and light | Two rows added to `theme-screens.js`: a full household (four people, long names, a long home, a pinned home, two events) and a home without a pin; the `my-home-account` row gets a long email. Opened by `button-case.spec.js` and `a11y.spec.js`, both languages | |
| h1-11 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md` (Settings rows also as a link; the label in the home's card); h1's line in `RB3-h-shared-changes.md`; no diff in `commons/legal/`, and in `commons/help/` only the one style rule that moves to `app.css`; no Help words change; pictures `help` and `community-info` identical to main; the `?` tests unchanged | |
| h1-12 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | |
| h1-13 | **Zeeshan has seen the pictures and accepted them before anything goes live.** Before beside after, 320 and 390 px, English and Arabic, dark and light: Household with one person, a full Household with two events in Our Year, a home without a pin, Account. Pointed out to him by name, because the plan he agreed doesn't list them: the full date in Our Year instead of the year, and the words "Type DELETE to confirm" as the caption on the box, no longer at the end of the sentence above it | Sheets in `docs/qa/rb3-h1/`, looked at one by one beside the private mockup's MyHome and MyHomeAccount, sent to him; his typed word or pick, quoted in the review (HUMAN) | |
| h1-14 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge | Pass: all 8 changed files on commons.ae match merge 57f4fe36, 2026-12-30 09:57 UTC |

Two visible changes the plan of 2026-12-28 doesn't list, both shown to him by name (h1-13): the full date in Our Year instead of the year; and the words "Type DELETE to confirm" as the box's caption, taken off the end of the sentence above it (the plan lists a caption, not its words).
Decided (Claude): **Leave and Delete stay in two boxes**, though the mockup has one. They were split on 2026-11-25 because leaving read as deleting. The new heading covers both.
Decided (Claude): **"Your home took part" is not used** under an event. Our Year also lists events that are still to come, so it could be untrue. The date replaces today's bare year, which often only repeats the name ("Halloween 2026 · 2026").
Decided (Claude): **the light, dark and language switches on the mockup's App tab stay out**: the list of rows is newer (2026-12-26, plan §4).
Decided (Claude): the "On the map" label has **no tick**, as "Your home is in" on Events: one look for all green labels.
Decided (Claude): **the header stays**: language button, `?`, and the red bell only while notifications are off (plan §4).
Decided (Claude): **words stay ours** unless the plan lists them: "you", the delete text, the full name explanation. New words are only "On the map", "Who Lives Here", "Leaving" and "Type DELETE to confirm".
Decided (Claude): Zeeshan sees the pictures before it goes live, though the plan asks that only for the Commons home and Events: he did for Pets and Cats too.
Decided (Claude): sign-up is a separate pull request, h2, after this one. The digest settings (DIG-c) come later, on the App tab, which this part doesn't touch.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Green label | `.chip.good` (`app.css`, RB3-a) | REUSE. The card's `.homehead span` rule in `home.css` would restyle it: narrow that rule |
| Section heading | `.section h2` in `home.css` (Our Year) | REUSE |
| Tappable row | `ul.setrows`, `jcSetRowHtml` (`blocks.js`); as a link, drawn by hand in Help and The Community, each with its own copy of the colour rule | EXTEND `jcSetRowHtml` by an optional address, default unchanged. EXTRACT the two copies of `a.setrow, a.setrow:visited` to `app.css`, or a visited row turns green |
| Dates | `jcDateOf`, `jcDayText` (`api.js`) | REUSE |
| Caption on a field | `label` round its input (`design.md` §5) | REUSE |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js` | EXTEND |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Household | The private mockup's MyHome (light and dark), looked at outside this repo | MATCH, except the calls above |
| Account | The private mockup's MyHomeAccount | MATCH, except the two boxes and the words |
| App and its screens | As today | No change |

Shared files changed: `app.css` (the link-row rule), `community/community.css` and `help/help.css` (their copies of it go), `blocks.js` (an option), `strings.js` (four lines), `strings/mha.js` (new keys). The lines in protected files are in `RB3-h-shared-changes.md`.
Decisions this part must not undo (plan §4): the language button and the bell stay as they are; colour is never the only sign; buttons are one line; labels are never tappable.
Cost: none.
Not touched: `commons/account/`, `commons/help/` pages and texts, `commons/legal/`, `landing.js`, `push.js`, `feedback.js`, `supabase/`, the sign-up steps.
Tier: screen logic (`/ship-pr` 1b): code review, no database or security review. It moves the Sign Out, Leave and Delete buttons, not what they do (h1-9).
Going back: revert the one PR, about a minute. Once h2 is live, h2 goes back first if the two touch the same lines.

## Main risks
| It went badly because… | Prevented by |
|---|---|
| Leave was tapped for Delete, or the other way round | Two boxes stay; h1-6, h1-7 |
| A long email or home name pushed Sign Out or the label off a small phone | Long names in the walk at 320 px; h1-10 |
| Someone looked for "Pinned on the map" and thought the pin was gone | The label is in the same card; the amber sentence still says when there is none; h1-2 |
| Help or The Community changed colour when their link rule moved | Their pictures (`help`, `community-info`), compared with main (review) |
| It collided with Cats or the digest | Order: g, h1, h2, then DIG-c |
