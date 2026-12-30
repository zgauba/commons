# RB3-h2 — contract: the redesigned sign-up
Status: proposed
Plan: `docs/plans/RB3-h-plan.md`, part h2, from `docs/plans/RB3-stage-3-plan.md`, slice h (§3 "Sign in, sign up"; §4, §6, §7, §8). App only: no database, permission or sign-in change. Written against main at `57f4fe36`, with h1 (My Home, zgauba/commons#273) merged and live.

Zeeshan's words:
- 2026-12-30, question box: "Yes, both (Recommended)", to "Can I start building round 2 as soon as Community Cats is merged and each plan has passed its check against your words?" The question went on: "My Home first: a green "On the map" label, clearer headings, Sign Out beside your email. Then sign-up: a step bar and clearer village tiles, with the same steps and fields." The option's text: "Each screen change comes to you as pictures before it goes live".
- 2026-12-28: "agree with rebrand stage 3 recommendations". For this part the plan says: progress bar under the step line; the chosen village and home type clearly ringed; "My Village Isn't Listed" looks lighter. Keep all steps as they are now, the consent boxes, the light and dark choice.
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29 (as quoted in `RB3-e-contract.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

"The sign-up tests" are `sgn-signup`, `sgn-screens`, `ahs-signup`, `cns-consent`, `cgt-gate`, `account`, `rcn` and the claim, pin and invite tests in `home`, all in `tests/e2e/specs/`. An expectation in them changes only where this contract changes the look, and every one changed is listed in the review.

How the tests measure (learned from h1): no fixed count of text lines, because GitHub's fonts are wider than the Mac's; two elements are compared inside one `page.evaluate`, never with two `boundingBox()` calls, because the page can redraw between them.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| h2-1 | Under the step line of each of the four numbered sign-up screens stands a bar with one part per step, filled up to and including the current one: Create Your Account 1 of 4, Your Home 2, Pin Your Home 3, Stay in the loop 4. In Arabic it fills from the right. The step line keeps its words; the bar is hidden from screen readers, because the line says the same | `sgn-signup.spec.js`: the two row 1 tests (English and Arabic), extended: parts, filled parts and the filled side on all four screens | Pass |
| h2-2 | The bar always has as many parts as the line says: 3 when Stay in the loop is skipped, and 3 for someone invited (Create Your Account, the invite question, Stay in the loop). Where there is no step line there is no bar: the community code, Sign In, moving a pin later, Fix Your House Details | `sgn-signup.spec.js`: the row 3 and row 4c tests, extended by the bar; no bar on the code screen (row 1) and on moving a pin (row 2); `account.spec.js` (Sign In) and the Fix House Details test in `home.spec.js`, one line each | Pass |
| h2-3 | On Your Home the village names are bold, and the chosen village has a 2 px green ring, at least 3 to 1 against its tile and the card, in dark and light. Only one is ringed, and a screen reader hears which. The second name under a village (Arabic in English, and the other way round) stays | `home.spec.js`: the claim test, extended (bold, ring width and colour, one pressed after a second choice); `theme-colours.spec.js`: the ring's contrast, in its existing loop | Pass |
| h2-4 | A village that isn't delivered yet can't be chosen, and says why in words that can be read ("Coming Late 2027"): 4.5 to 1 or better, not faded as today, on a tile without a fill | `home.spec.js`: the claim test (still disabled, same words), extended by no fading and no fill; `theme-colours.spec.js` for the contrast | Pass |
| h2-5 | Home type is the app's shared choice buttons (rounded): Villa, Townhouse, Apartment, the chosen one ringed. Apartment still adds Building and turns "House number" into "Apartment number". At 320 px they may take two rows; no name breaks | `home.spec.js`: the claim and apartment tests, extended by the ring; the walk in h2-10 | Pass |
| h2-6 | "My Village Isn't Listed" is quiet underlined text under the villages, still at least 44 px high to tap, and opens the same feedback form with the same start text. It shows at sign-up only, not on Fix Your House Details | `fbr.spec.js`: its Your Home entry, checks unchanged, plus height and no fill or outline; the Fix House Details test in `home.spec.js`, one line that it isn't there | Pass |
| h2-7 | Fix Your House Details has the same village tiles and home types with today's values chosen, and Save and Cancel side by side | `home.spec.js`: the Fix House Details test, extended by the two chosen ones | Pass |
| h2-8 | **Nobody signs up differently.** Same screens, order, fields, stars, "*Required", tick boxes and their words, and light or dark choice on the last step. Same messages for: a wrong, foreign or missing code, too many tries, an email already used, a weak password, no name, a box not ticked, no village or type chosen, a home already taken, offline, an out-of-date app. Invites: the question, Not Now, joined, waiting for approval, a dead link, already in a home. What was typed or chosen survives a language switch as today | The sign-up tests, checks not weakened, among them the `SMK` tests in `sgn-signup.spec.js`, which walk the same steps as h2-15 | Pass on the tests; the real run is h2-15 |
| h2-9 | **No sign-up or sign-in call changes.** The same calls in the same order with the same fields: `signUp`, `jc_consent_record`, `jc_join_v2`, `jc_display_name_set`, `jc_home_claim_v2`, `jc_home_pin_set`, `jc_invite_accept_v2`. Sign in, sign out, password reset and staying signed in are untouched | `cgt-gate`, `cns-consent` and `account` specs, their checks on calls unchanged; the review shows the diff: in `account.js` only the step line on Create Your Account, in `home.js` only `obStep` and the drawing in `claimForm`; no file in `supabase/`; the security review saved with 0 critical and 0 high | Pass |
| h2-10 | At 320, 360 and 390 px, in English and Arabic, no button or label breaks or is cut off and the page never scrolls sideways. Every state can be read in dark and light | Five rows added to `theme-screens.js`: Create Your Account, Your Home with an apartment chosen, Your Home with an error, the invite question, Stay in the loop; the rows `your-home` and `set-pin` are there already. Opened by `button-case.spec.js` and `a11y.spec.js`, both languages | Pass, as re-agreed below |
| h2-11 | Sign In and the screens without a step line look exactly as before: Sign In and its error, the community code, Reset Your Password, Choose a New Password, Your Name, the updated terms, "already in another community", already signed in, waiting for approval | Pictures `account`, `sign-in-error` and `join` identical to main, English and Arabic, dark and light (`theme-pics.spec.js` with `THEME_BASE`); for the others, the review shows that their code isn't in the diff and that no existing rule in `app.css` changed | Pass |
| h2-12 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md` (Step bar, new; Choice pills: My Home now uses the shared one); h2's lines in `RB3-h-shared-changes.md`; no diff in `commons/help/` or `commons/legal/`; the `?` tests unchanged | Pass |
| h2-13 | Nothing else breaks | The affected specs **twice** on the Mac with the same result, then GitHub's full `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | On the Mac: pass, twice; GitHub on the PR |
| h2-14 | **Zeeshan has seen all twelve sheets named below and accepted them before anything goes live.** Pointed out to him by name, because the plan he agreed doesn't list them: bold village names, rounded home types, and a village that isn't ready no longer faded | The twelve sheets in `docs/qa/rb3-h2/`, made with `theme-pics.spec.js` on main and on the branch, looked at one by one beside the private mockup's Join and SignIn. The review lists all twelve file names, each with when it was sent to him, and quotes his typed word or pick; a sheet taken again after a fix is sent again (HUMAN) | Pass (HUMAN): "Accept as shown (Recommended)" |
| h2-15 | **A real person can sign up with the new screens, before they go live.** Wrong code, right code, home, pin, sign out, wrong password, sign in, account deleted, on the live database | The existing real sign-up run, once by hand from the branch, as described under "The real sign-up run": `1 passed`, and its clean-up line says "no account left". Output quoted in the review without the code or the address | Pass, 2026-12-30 (review, "The real sign-up run") |
| h2-16 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge | After the merge |

## The twelve sheets (h2-14)
Before beside after on every sheet. Sheets 1 to 9 are at 390 px, in English and Arabic, dark and light. Sheets 10 to 12 show all the same screens at 320 px, also in English and Arabic, dark and light, with the screens under each other.

| Sheet in `docs/qa/rb3-h2/` | Shows |
|---|---|
| `1-create-your-account.jpg` | Step 1 with the bar |
| `2-your-home.jpg` | Step 2 as it opens: nothing chosen, one village not ready yet |
| `3-your-home-apartment.jpg` | A village and Apartment chosen, with Building |
| `4-your-home-error.jpg` | Continue tapped with no village chosen |
| `5-pin-your-home.jpg` | Step 3 with the bar |
| `6-stay-in-the-loop.jpg` | Step 4 with the bar |
| `7-invite-question.jpg` | "Join this home?" for someone invited: three parts |
| `8-fix-your-house-details.jpg` | Today's values chosen, no bar, no quiet link |
| `9-sign-in.jpg` | Sign In and its error, to show they are the same |
| `10-small-phone-your-home.jpg` | Sheets 2 and 3 at 320 px |
| `11-small-phone-error-and-details.jpg` | Sheets 4 and 8 at 320 px |
| `12-small-phone-other-steps.jpg` | Sheets 1, 5, 6, 7 and 9 at 320 px |

All twelve go to him, not a selection: in h1 seven of ten were sent first, and the evaluator rightly failed the row. If a sheet is added or split in the build, the list and the sending follow it.

## The real sign-up run (h2-15)
- **Who and when:** the coordinating session, by hand on Zeeshan's Mac, from the PR branch, after the last change to app code and before the merge. The building agent doesn't run it. A later change to `commons/account/`, `commons/home/` or `api.js` means running it again.
- **How:** in `tests/e2e`, `npx playwright test -c playwright.smoke.config.js --project=mobile`, with `E2E_JOIN_CODE` and `E2E_EMAIL` set in the terminal only. The branch's pages are served on the Mac and talk to the live database, in the test community `e2e`, never `jubail`; the run itself checks that.
- **The code and the address:** today's private `e2e` join code. If it isn't at hand, a new one replaces it and the old one stops working for testers, so only on Zeeshan's word, as on 2026-12-26. The address is a real mailbox with `+commons-smoke-<time>` added; signing up sends it no email.
- **What it creates on live:** one account named "Smoke Test" with its membership and its two agreements; one villa with a number of up to five digits in `e2e`'s "Test Village", with a pin; one wrong code, which raises the wrong-code counter by one; and, on leaving, one notice "Someone left this home" for `e2e`'s community admins. Those who have that notification on can get it on their phone about five minutes later. It names nobody.
- **How it is cleaned up:** the run deletes its own account through My Home, then checks that it can't sign in any more. If it stops halfway because something failed, it deletes the account itself. If someone stops it by hand, the account printed at the start is deleted by hand. The last line says what happened: "no account left" is the pass; "account deleted" comes only with a failed run; "auth user left (never joined), purged after 30 days" needs nothing more; "failed" means the coordinating session tells Zeeshan at once, and the account it names is deleted by hand.
- **What stays:** the empty villa, as after every account deletion ("Your home and its history stay with the house"), the counter, and the notice until an `e2e` community admin taps Resolve on it in Organizer Tools. All of it is in `e2e` only.

Two things are less new than they sound. The ring round a chosen village is already 2 px and green today; what makes the tiles clearer is the bold names, and that a village you can't choose no longer looks like one you can. And the bar tells nothing the step line doesn't.

Re-agreed 2026-12-30: #h2-10 a village name on Your Home and Fix Your House Details may take two lines, only when it doesn't fit on one; every other button and label stays on one line. One column of villages up to 359 px. Zeeshan, question box, after being reminded of their rule that button labels stay on one line, and told that this is for an unusually wide or enlarged font: "Yes to both (Recommended)".

Corrected 2026-12-30, after the code review (the table above is as it was agreed):
- **Row h2-10, long village names:** in a font wider than this Mac's, a village name may take two lines instead of pushing its tile out of the card. It is never cut off, and no other button or label may break. On the Mac no name breaks at 320, 345, 360 or 390 px, and the 320, 360 and 390 px pictures are the same as those Zeeshan accepted (at 360 px, the same as the code they were taken from).
- **One column of villages on very small phones,** which the plan didn't have: up to 359 px wide. Zeeshan, asked about "up to 340 px": "Yes, one column (Recommended)". It was then raised to 359, because the longest name had almost no room left just above 340; 360 px and wider keep two columns. They said yes to 359 too (above).

Decided (Claude): **step count and words stay** ("Step 2 of 4 — village, type, number"); the mockup says 3 steps. Four is Zeeshan's own order of 2026-12-19, and it is 3 for some people, so the bar follows the line.
Decided (Claude): **the ring stays the shared one**, 2 px as on every other choice in the app, not thicker on villages only.
Decided (Claude): **a village that isn't ready is no longer faded**: the mockup shows it so, and the reason someone can't choose their village should be readable.
Decided (Claude): **village names are bold and home types are rounded buttons**: both are in the mockup, and rounded is the app's shared look for a short choice.
Decided (Claude): **"My Village Isn't Listed" uses the app's quiet style** (muted, underlined) and keeps its capitals, not the mockup's green link: one look for rare actions, and every button is in Title Case.
Decided (Claude): **Your Home stays inside its card**, though the mockup draws it without one: all other forms have the card, and the plan doesn't list it.
Decided (Claude): **the header stays**: language button, `?`, and the red bell only while notifications are off (plan §4). The mockup's back arrow on Sign In is left out: the plan doesn't list it, and the logo already leads to the front door.
Decided (Claude): **no new words.** "New here? Join with a code" and everything else stay ours.
Decided (Claude): **nothing is built for the digest settings (DIG-c).** Their box on Stay in the loop goes between its card and Light or Dark; h2 only adds the bar at the top of that screen. DIG-c is built after h2, never beside it.

Nothing in the mockup needs a database, sign-up call or sign-in change, and nothing was left out for that reason.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Home type | `jcPillsHtml` (`blocks.js`, loaded by My Home) and `.opts` (`app.css`); `design.md` says My Home still builds its own and to switch "when next touched" | REUSE; `.seg` leaves `home.css` |
| Village tiles | `.villages`, `.choice` in `home.css`, used only there (`admin.css` has its own `.choice` with another meaning) | Keep, restyle |
| Quiet button | `.btn.quiet` (`app.css`, RB3-e) | REUSE |
| Step bar | None: `grep -rniE "progress\|stepbar\|<meter" commons` over scripts and styles finds only busy-cursor rules and a comment | NEW, shared by the account page and My Home: one function in `api.js` (the account page doesn't load `blocks.js`), one rule in `app.css` |
| Pictures, screen list, real run | `theme-screens.js`; `shots/theme-pics.spec.js`; `smoke/` | EXTEND the first; the other two unchanged |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Your Home | The private mockup's Join (light and dark), looked at outside this repo | MATCH, except the card, the words, the step count and the quiet link |
| Create Your Account, Pin Your Home, Stay in the loop, the invite question | Not drawn. Today's screens, with Your Home's bar in the same place | No other change |
| Sign In | The private mockup's SignIn | No change: it already matches, but for the back arrow above |
| Fix Your House Details | Your Home, without the bar and the quiet link | MATCH |

Shared files changed: `api.js` (one new function), `app.css` (one new rule). Their lines, the Help line and the ROADMAP line are in h2's block of `RB3-h-shared-changes.md`, unchanged since the plan.
Decisions this part must not undo (plan §4): the language button and the bell stay as they are; colour is never the only sign; buttons are one line (village names: see h2-10, re-agreed); labels are never tappable.
Cost: none.
Not touched: `commons/help/`, `commons/legal/`, `commons/index.html`, `landing.js`, `push.js`, `feedback.js`, `supabase/`, the Cats Protocols tab, notification tracking.
Tier: one above screen logic (`/ship-pr` 1b), because it is how residents get in: code review and security review, affected specs twice, the real run. No database review: there is no SQL.
Going back: revert the one PR, about a minute. My Home (h1) stays.

## Main risks
| It went badly because… | Prevented by |
|---|---|
| **Someone couldn't sign up**, because a drawing change broke a choice, a box or an order | h2-8, h2-9; a real sign-up before the merge (h2-15) |
| The bar and the line disagreed ("Step 2 of 3", four parts) | Both are drawn from the same two numbers in one place; h2-2 |
| A village that isn't ready now looked as if it could be chosen | No fill, "Coming …" under its name, still disabled; h2-4, and he sees it in sheets 2 and 10 |
| The real run left something on live or puzzled a tester | `e2e` only; what it leaves is listed above |
| A test passed on the Mac and failed on GitHub | "How the tests measure", above |
| It collided with the digest | DIG-c only after h2 |

## Not confirmed
- Contrast is calculated from the colour values: the ring on the card 4.98 dark and 6.41 light, on today's tile 4.41 and 5.55; a filled part of the bar against an unfilled one 3.55 and 4.54. Not measured on a phone.
- That Townhouse and Apartment fit beside Villa at 320 px is an estimate; two rows are allowed.
- What the real run leaves is read from the migrations and `tests/e2e/smoke/steps.js`, not looked up on live. Its pin may also raise a notice that a pin is far from its village.
