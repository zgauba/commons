# RB3-h — contract: the redesigned My Home, sign in and sign up
Status: proposed
Plan: `docs/plans/RB3-stage-3-plan.md`, slice h (§3 "My Home", "Account tab", "Sign in, sign up"; §4, §6, §7, §8). App only: no database, permission or sign-in change.
Written against main at `caa7ead8`. **Build after slice g** (Community Cats, zgauba/commons#270): both change `app.css` and `design.md`.

Zeeshan's words:
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this slice the plan says:
  - My Home: "On the map" as a green label; a "Who Lives Here" heading; Our Year as tappable rows. Keep invite states, moving out, pin problems.
  - My Home → App: nothing. "The rows of 2026-12-26 are newer than the mockup".
  - Account tab: Sign Out beside the email; a "Leaving" heading; a caption on the DELETE box. Keep the full name explanation.
  - Sign in, sign up: progress bar under the step line; the chosen village and home type clearly ringed; "My Village Isn't Listed" looks lighter. Keep all steps as they are now, the consent boxes, the light and dark choice.
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29 (as quoted in `RB3-e-contract.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

## Two pull requests, in this order

| | What | Tier (`/ship-pr` 1b) | Size, estimated |
|---|---|---|---|
| **h1** | My Home: the Household and Account tabs | Screen logic: code review. It moves the Sign Out, Leave and Delete buttons but not what they do (row h1-9) | ~130 lines, app and tests |
| **h2** | Sign up: step bar, village and home type, "My Village Isn't Listed" | **One tier up, because it is how residents get in:** code review and security review, affected specs twice. No database review: there is no SQL | ~140 lines, app and tests |

Decided (Claude): split, although the whole is about 270 lines: h2 can be taken back without touching My Home, and only h2 needs the heavier checks. h1 first, because it is the smaller risk. One after the other, never together: both change `home.js`, `home.css` and `theme-screens.js`.

**When h1 is built:** `merge-check` allows one `*-contract.md` per pull request and the evaluator judges every row in it. So h1's first commit renames this file to `RB3-h-plan.md` and copies table h1 unchanged into `RB3-h1-contract.md`; h2's first commit copies table h2 into `RB3-h2-contract.md`. Each gets its own intent check.

"My Home's tests" are `home`, `app-tab` and the Our Year tests in `events`. "The sign-up tests" are `sgn-signup`, `sgn-screens`, `ahs-signup`, `cns-consent`, `cgt-gate`, `account`, `rcn` and the claim, pin and invite tests in `home`. All in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the words or the look, and every one changed is listed in the review.

## h1: My Home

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
| h1-11 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md` (Settings rows also as a link; the label in the home's card); h1's line in `RB3-h-shared-changes.md`; no diff in `commons/help/` or `commons/legal/`; the `?` tests unchanged | |
| h1-12 | Nothing else breaks | The affected specs once on the Mac, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | |
| h1-13 | **Zeeshan has seen the pictures and accepted them before anything goes live.** Before beside after, 320 and 390 px, English and Arabic, dark and light: Household with one person, a full Household, a home without a pin, Account | Sheets in `docs/qa/rb3-h1/`, looked at one by one beside the private mockup's MyHome and MyHomeAccount, sent to him; his typed word or pick, quoted in the review (HUMAN) | |
| h1-14 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge | |

## h2: sign up

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| h2-1 | Under the step line of every numbered sign-up screen stands a bar with one part per step, filled up to and including the current one: Create Your Account 1 of 4, Your Home 2, Pin Your Home 3, Stay in the loop 4. In Arabic it fills from the right. The step line keeps its words; the bar is hidden from screen readers, because the line says it | `sgn-signup.spec.js`: the row 1 tests (English and Arabic), extended: parts and filled parts on all four screens | |
| h2-2 | The bar always has as many parts as the line says: 3 when Stay in the loop is skipped, 3 for someone invited (Create Your Account, the invite question, Stay in the loop). No bar where there is no step line: the community code, Sign In, changing a pin later, Fix Your House Details | `sgn-signup.spec.js`: the row 3 and row 4c tests, extended by one line each; one line that the four screens without a counter have no bar | |
| h2-3 | On Your Home, village names are bold, and the chosen village has a clear 2 px green ring, at least 3 to 1 against the tile and the card in dark and light. Only one is ringed, and a screen reader hears which. The second name under a village (Arabic in English, and the other way round) stays | `home.spec.js`: the claim test, extended (ring width and colour, one pressed); `theme-colours.spec.js`: the ring's contrast, in its existing loop | |
| h2-4 | A village that isn't delivered yet can't be chosen, and says why in words that can be read ("Coming Late 2027"): muted text at 4.5 to 1 or better, not faded as today, on an unfilled tile | `home.spec.js`: the claim test (still disabled, same words), extended by no fading; `theme-colours.spec.js` for the contrast | |
| h2-5 | Home type is the app's shared choice buttons (rounded): Villa, Townhouse, Apartment, the chosen one ringed. Apartment still adds Building and turns "House number" into "Apartment number". They may take two rows at 320 px; no name breaks | `home.spec.js`: the claim and apartment tests, unchanged but for the ring; row h2-10's walk | |
| h2-6 | "My Village Isn't Listed" is quiet underlined text under the villages, still at least 44 px to tap, and opens the same feedback form with the same start text. It shows at sign-up only, not on Fix Your House Details | `fbr.spec.js`: its village test, unchanged, plus one line on height and no fill or outline | |
| h2-7 | Fix Your House Details has the same village tiles and home types with today's values chosen, and Save and Cancel side by side | `home.spec.js`: the Fix House Details test, extended by the two chosen ones | |
| h2-8 | **Nobody signs up differently.** Same screens, order, fields, stars, "*Required", tick boxes and their words, and light or dark choice on the last step. Same messages for: a wrong, foreign or missing code, too many tries, an email already used, a weak password, no name, a box not ticked, no village or type chosen, a home already taken, offline, an out-of-date app. Invites: the question, Not Now, joined, waiting for approval, a dead link, already in a home. What was typed or chosen survives a language switch as today | The sign-up tests, checks not weakened; the `SMK` tests in `sgn-signup.spec.js` | |
| h2-9 | **No sign-up or sign-in call changes.** The same calls in the same order with the same fields: `signUp`, `jc_consent_record`, `jc_join_v2`, `jc_display_name_set`, `jc_home_claim_v2`, `jc_home_pin_set`, `jc_invite_accept_v2`; sign in, sign out, password reset and staying signed in untouched | `cgt-gate`, `cns-consent` and `account` specs, unchanged; the review shows the diff: in `account.js` only the step line on Create Your Account, in `home.js` only `obStep` and the drawing in `claimForm`; no `supabase/` file; security review saved with 0 critical and 0 high | |
| h2-10 | At 320, 360 and 390 px, in English and Arabic, no button or label breaks or is cut off and the page never scrolls sideways. Every state can be read in dark and light | Rows added to `theme-screens.js`: Create Your Account, Your Home with an apartment chosen, Your Home with an error, the invite question, Stay in the loop. Opened by `button-case.spec.js` and `a11y.spec.js`, both languages | |
| h2-11 | Sign In and the screens without a step line look exactly as before: Sign In and its error, the community code, Reset Your Password, Choose a New Password, Your Name, the updated terms, "already in another community", already signed in, waiting for approval | Pictures `account`, `sign-in-error` and `join` identical to main, English and Arabic, dark and light (`theme-pics.spec.js` with `THEME_BASE`); the others: their code isn't in the diff, and no existing shared rule in `app.css` changed | |
| h2-12 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md` (Step bar, new; Choice pills: My Home now uses the shared one); h2's line in `RB3-h-shared-changes.md`; no diff in `commons/help/` or `commons/legal/`; the `?` tests unchanged | |
| h2-13 | Nothing else breaks | The affected specs **twice** on the Mac with the same result, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | |
| h2-14 | **Zeeshan has seen the pictures and accepted them before anything goes live.** Before beside after, 320 and 390 px, English and Arabic, dark and light: the four steps, an error, an apartment chosen, the invite question, Fix Your House Details; and Sign In, to show it is the same | Sheets in `docs/qa/rb3-h2/` from `sgn-screens.spec.js` and `theme-pics.spec.js`, looked at one by one beside the private mockup's Join and SignIn, sent to him; his typed word or pick, quoted in the review (HUMAN) | |
| h2-15 | Post-merge: commons.ae shows the new screens, and a real person can still sign up | The changed files on commons.ae match the merge; the existing real sign-up run (`playwright.smoke.config.js`) passes once in the `e2e` community, never in `jubail`, and deletes its account | |

## Every screen and state

| Where | State | h1 | h2 |
|---|---|---|---|
| Front door (signed out) | All | — | — (plan §3: "They already match or are newer") |
| Sign In, password reset, new password | Empty, wrong password, too many tries, offline, dead link | — | Unchanged, h2-11 |
| Community code | Empty, wrong, other community; signed in but not a member | — | Unchanged, h2-11 |
| Create Your Account | Empty, each error, email already used | — | Bar |
| Invite question | Asked, not ticked | — | Bar |
| Invite's answer | Waiting for approval, dead link, already in a home | — | Unchanged, h2-8 |
| Your Home | Nothing chosen, chosen, apartment, village not ready, home taken, no villages loaded | — | Bar, tiles, types, quiet link |
| Pin Your Home | First pin; moving a pin | — | Bar on the first pin only |
| Stay in the loop | iPhone, Android, computer, blocked, turned on | — | Bar |
| Your Name; updated terms; already in another community | All | — | Unchanged, h2-11 |
| Household | One person, several, invite made, no pin, Pets off, Events off, no events | h1-1 to h1-4 | — |
| Fix Your House Details | Filled in, error | — | h2-7 |
| Account | Name saved or refused, Leave, Delete, last admin; terms still to agree to, also without a home | h1-5 to h1-7 | — |
| App and its four screens | All | Unchanged, h1-8 | — |

## Where the mockup and the app disagree

Decided (Claude): **step count and words stay** ("Step 2 of 4 — village, type, number"); the mockup says 3 steps. Four is Zeeshan's own order of 2026-12-19, and it can be 3 for some people, so the bar follows the line.
Decided (Claude): **Leave and Delete stay in two boxes**, though the mockup has one. They were split on 2026-11-25 because leaving read as deleting. The new heading covers both.
Decided (Claude): **"Your home took part" is not used** under an event. Our Year also lists events that are still to come, so it could be untrue. The date replaces today's bare year, which often only repeats the name ("Halloween 2026 · 2026").
Decided (Claude): **the light, dark and language switches on the mockup's App tab stay out**: the list of rows is newer (2026-12-26, plan §4).
Decided (Claude): **the header stays**: language button, `?`, and the red bell only while notifications are off (plan §4). The mockup's back arrow on Sign In is left out: the plan doesn't list it, and the logo already leads to the front door.
Decided (Claude): **words stay ours** unless the plan lists them: "New here? Join with a code", "you", the delete text, the full name explanation. New words are only "On the map", "Who Lives Here", "Leaving" and "Type DELETE to confirm".
Decided (Claude): the "On the map" label has **no tick**, as "Your home is in" on Events: one look for all green labels.
Decided (Claude): **Your Home stays inside its card**, though the mockup draws it without one: all other forms have the card, and the plan doesn't list it.
Decided (Claude): a village that isn't ready is **no longer faded**. The plan doesn't list it, the mockup shows it, and the reason someone can't choose their village should be readable.
Decided (Claude): "My Village Isn't Listed" uses the app's existing quiet style (muted, underlined) and its capitals, not the mockup's green link: one look for rare actions, and every button is in Title Case.
Decided (Claude): Zeeshan sees the pictures before either part goes live, though the plan asks that only for the Commons home and Events: he did for Pets and Cats too.

**Nothing in the mockup needs a database, sign-up call or sign-in change.** Nothing was left out for that reason.

## A place for the digest settings (DIG-c)

Decided (Claude): the place is the one agreed in `DIG-plan.md` section 9, and h leaves it free. Nothing is built: no empty row, no "coming soon".
- **Settings:** My Home → App → Notifications, a row that opens its own screen. h1 doesn't touch the App tab (h1-8), so DIG-c starts from today's code.
- **Sign-up:** the box on Stay in the loop, between its card and Light or Dark. h2 adds only the bar at the top of that screen, so DIG-c changes other lines.
- DIG-c is built after h2, never beside h1 or h2 (plan §8).

## Prior art

| Piece | Existing version | Decision |
|---|---|---|
| Green label | `.chip.good` (`app.css`, RB3-a) | REUSE. The card's `.homehead span` rule in `home.css` would restyle it: narrow that rule |
| Section heading | `.section h2` in `home.css` (Our Year) | REUSE |
| Tappable row | `ul.setrows`, `jcSetRowHtml` (`blocks.js`); as a link, drawn by hand in Help and The Community, each with its own copy of the colour rule | EXTEND `jcSetRowHtml` by an optional address, default unchanged. EXTRACT the two copies of `a.setrow, a.setrow:visited` to `app.css`, or a visited row turns green |
| Dates | `jcDateOf`, `jcDayText` (`api.js`) | REUSE |
| Home type | `jcPillsHtml` and `.opts`; `design.md` says My Home still builds its own and to switch "when next touched" | REUSE; `.seg` leaves `home.css` |
| Village tiles | `.villages`, `.choice` in `home.css`, only here | Keep, restyle |
| Quiet button | `.btn.quiet` (`app.css`, RB3-e) | REUSE |
| Caption on a field | `label` round its input (`design.md` §5) | REUSE |
| Step bar | None: `grep -rniE "progress\|stepbar\|<meter" commons` over scripts and styles finds only busy-cursor rules and a comment | NEW, shared by the account page and My Home: one function in `api.js` (the account page doesn't load `blocks.js`), one rule in `app.css` |
| Pictures and screen list | `theme-screens.js`, `shots/theme-pics.spec.js`, `sgn-screens.spec.js` | EXTEND |

## Screens to match

| Screen | Must look like | Match or depart |
|---|---|---|
| Household | The private mockup's MyHome (light and dark), looked at outside this repo | MATCH, except the calls above |
| Account | The private mockup's MyHomeAccount | MATCH, except the two boxes and the words |
| Your Home | The private mockup's Join | MATCH, except the card, the words and the quiet link |
| Create Your Account, Pin, Stay in the loop, the invite question | Not drawn. Today's screens, with Your Home's bar in the same place | No other change |
| Sign In | The private mockup's SignIn; it already matches | No change |
| Fix Your House Details | Your Home, without the bar and the quiet link | MATCH |

Shared files: h1 `app.css` (link rows, one label rule at most), `blocks.js`, `strings.js`, `strings/mha.js`; h2 `app.css`, `api.js`. The lines in protected files are in `RB3-h-shared-changes.md`.
Decisions this slice must not undo (plan §4): the language button and the bell stay as they are; colour is never the only sign; buttons are one line; labels are never tappable.
Cost: none.
Not touched: `commons/help/`, `commons/legal/`, `commons/index.html`, `landing.js`, `push.js`, `feedback.js`, `supabase/`; the Cats Protocols tab; notification tracking. RJR (repeat join requests) is database only and changes no screen here.
Going back: revert the one PR, about a minute. h2 can go back without h1.

## Premortem

| It went badly because… | Prevented by |
|---|---|
| **Someone couldn't sign up**, because a drawing change broke a choice, a box or an order | h2 is its own PR, a tier up; h2-8, h2-9; a real sign-up right after the merge (h2-15) |
| The bar and the line disagreed ("Step 2 of 3", four parts) | Both are drawn from the same two numbers in one place; h2-2 |
| Leave was tapped for Delete, or the other way round | Two boxes stay; h1-6, h1-7 |
| A long email or home name pushed Sign Out or the label off a small phone | Long names in the walk at 320 px; h1-10 |
| Someone looked for "Pinned on the map" and thought the pin was gone | The label is in the same card; the amber sentence still says when there is none; h1-2 |
| An old decision was undone unnoticed | The list of disagreements above; the intent check reads his words |
| It collided with the digest or the Cats slice | Order: g, h1, h2, then DIG-c |

Not exposed: stored data, permissions, running cost.

## Questions for Zeeshan
None. Everything above follows the plan he agreed on 2026-12-28, or shows in the pictures he accepts.

## Found on the way, not in this slice
- After "a community admin has to approve you", someone who opens My Home again sees Your Home, as if nothing had been asked. The app isn't told that they are waiting, so fixing it needs a database change. The line for ROADMAP is in the shared-changes file.

## Not confirmed
- Contrast is calculated from the colour values (`tokens.css`): ring on the card 4.98 dark and 6.41 light, on today's tile fill 4.41 and 5.55; bar against page 5.48 and 6.00, filled against unfilled part 3.55 and 4.54; label 7.05 and 4.88; muted text on the page 7.37 and 5.50. Not measured on a phone.
- No screen was opened for this plan: today's look is read from the code and the tests.
- That Townhouse and Apartment fit beside Villa at 320 px is an estimate; two rows are allowed.
- Arabic words are Claude's.
- Sizes are estimates.
