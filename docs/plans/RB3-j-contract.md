# RB3-j — contract: section switched off, and page not found, in the new look
Status: contract written 2026-12-31; first intent check said FIX (the light or dark pick on page not found), fixed the same day, then PASS. Built 2026-12-31; rows 13, 14 and 15 open.
Plan: `docs/plans/RB3-stage-3-plan.md`, slice j (§3 "Section switched off, page not found"; §4, §6, §7, §8). App only: no database, sign-in or permission change. Written against main at `e5a1bc34`, with slices a to i live.

This contract shares its pull request with SMF's app part (`SMF-contract.md`, rows 10 to 19), combined 2026-12-31 on `feat/rb3-j-off-and-404`.

Zeeshan's words:
- 2026-12-31: asked "Shall I start round 2 with these three lanes…? I recommend yes to both.", they answered "Yes". This lane was described as: "Redesign: the switched-off section and page-not-found screens. You get pictures before anything goes live."
- 2026-12-28: "agree with rebrand stage 3 recommendations". For these screens the plan says: "Icon in a circle, a plain sentence, buttons to somewhere useful", and keeps "Both languages on page not found".
- 2026-12-31: "I have the site marked as light but when I opened help it was dark". That was Help, handed from the iPhone app to Safari; the small-fixes lane (SMF) fixes it. The same expectation holds here: a page not found follows the pick too (row 16).
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist.
- 2026-12-29 (as quoted in `LAUNCH-legal-help.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

An expectation in an existing test changes only where this contract changes the screen, and every one changed is listed in the review.

## Today

| Screen | What it shows | Where in the code |
|---|---|---|
| Bookings, Pets, Cats | Small icon and name, then a bordered line: "This section isn't open yet in your community." No button | `VIEWS.off` in `bookings.js`, `pets.js`, `cats.js`; words `bk_off` |
| Marketplace and Borrow (one page) | The same. With only Borrow open, an old link to something for sale says "Borrow" isn't open, although it is | `VIEWS.off` in `marketplace.js`; `bk_off` |
| The Community | The same look, other words: "The Community isn't switched on here yet." | `VIEWS.off` in `community.js`; `cm_off` |
| Events | **No such screen.** The page asks the server, is refused, and shows the refusal in a red box under its heading. A link to one event shows only the red box and a back arrow | `err_MODULE_OFF`, through `showErr` in `events.js` |
| Cats and The Community when the settings can't be read | They say the section isn't open. That may be untrue: nothing was read | the start-up of `cats.js`, `community.js` |
| Page not found | Two headings and two lines, English and Arabic, one button "Commons · كومنز". No logo. No scripts, no requests | `commons/404.html` |
| Commons Emails (`/email/`, from links under the digest) | Heading, bordered line, buttons. Built to look like a switched-off section and to be redrawn with it (`DIG-b2-contract.md`) | `commons/email/email.js` |

Signed out, or not in a community yet: a section's page sends the person to sign in or join first, then back. That stays.

## The new screen

From top to bottom, centred, one shared piece for all seven sections:
1. The section's icon in an 88 px circle, in the muted colour.
2. The section's name as the heading, as today (a renamed section shows its own name).
3. One sentence: "This section isn't open in your community right now."
4. "Here is what is open:" and one row for each section that is open: its name, one short line, an arrow. These are the names and lines of the Commons home's Explore tiles. Left out when nothing else is open or the settings couldn't be read.
5. Only for someone who can switch sections on: "You can switch it on in Organizer Tools → Modules." and the button **Open Modules**.
6. **Back to Commons**, outlined.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Each of the seven sections, when off, shows the new screen as listed above, in English and Arabic: Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community. The sentence is the same for all seven. No "?", no back arrow, no first-visit box | `hlf-help.spec.js`, "no ? on Help, legal and module-off screens": its loop over the off pages, both languages, gains `events/`, `marketplace/?tab=borrow`, the heading, the sentence and Back to Commons. The off tests in `courts`, `pets`, `marketplace`, `cats`, `community`, `section-names` with the new sentence | Pass |
| 2 | The rows are exactly the sections that are open, in the bottom bar's standard order, each leading to its own page. The section itself and any other that is off are never among them, also when it was switched off while the page was open; the bottom bar then drops it too. Nothing else open: no rows and no "Here is what is open:" | The same loop, all off: no rows. `section-names.spec.js` "module off": Events open, Bookings and Pets off: one row, `../events/`. `courts.spec.js` "MODULE_OFF from Past": settings say on, the server says off: Bookings is in neither the rows nor the bar | Pass |
| 3 | Events is like the others: when the settings say it is off, nothing is asked of the server and no visit is counted, for the list and for a link to one event. When the settings say on but the server says off, or can't be read and the server says off, the same screen shows, not the red box | `events.spec.js` "module off → explained" (server says off) and `evl.spec.js` "module off" (settings say off), both changed; the second also opens `events/?id=…` and checks no `jc_event…` call and no `jc_hit_v2` for events | Pass |
| 4 | An old link or a tapped notification into a section that is off lands on the same screen, never on an error, a blank page or another section's name: a court, a pet, a cat, a listing, an event. With only Borrow open, a link to something for sale says Marketplace is off and offers Borrow; with only Marketplace open, a link to something to borrow says Borrow is off and offers Marketplace. Heading, browser title and bottom bar agree | `marketplace-borrow.spec.js`, "only Borrow on" and "Borrow off", one line each with a `?listing=` link; the loop in row 1 opens `bookings/?court=`, `pets/?pet=`, `cats/?cat=` too | Pass |
| 5 | A community admin sees line 5 and the button; it opens the Modules screen itself. Nobody else sees either: not a resident, a Pets admin, an Events admin or the platform's owner without that role. Opening Modules changes nothing; the switch and its question stay as they are. Someone without the role who types the address gets Organizer Tools as today | `modules.spec.js`: the test that starts with Events off, from Events' own page to Modules, and no `jc_admin_module_set` before the switch is pressed; one line for the other four people | Pass |
| 6 | When the settings can't be read, Cats and The Community say "Commons couldn't be reached. You're still signed in." with Try Again, instead of claiming to be closed. Still nothing else is asked of the server. The other sections go on as today and let the server decide | `cats.spec.js` and `community.spec.js`, the off tests: one case each with the settings call failing, then working after Try Again | Pass |
| 7 | A member with no home yet sees the same screen and can use every button on it | `courts.spec.js`, the switched-off test, also as `MEMBER_NO_HOME` | Pass |
| 8 | Page not found: the green Commons logo, linking to the front door; the ring in a circle; the heading and today's sentence in English, then in Arabic, right to left; two full-width buttons, **Commons · كومنز** (filled, to the front door) and **Help · المساعدة** (outlined, to Help) | `app-manifest.spec.js` "404 page stays static", extended: both languages, both links. `theme-colours.spec.js`, the 404 test: its ring and name are the same drawing as `nav.js`'s, and its light colours are `tokens.css`'s own, the logo's greens included | Pass |
| 9 | It works without the app's data and at any depth. It asks for three files and nothing else: its two style files and the app's own `theme.js` (row 16). Nothing is sent to the server, no visit is counted. Its own rule still refuses everything else: scripts from other sites, scripts written into the page, any data request. It is still answered with "404". Every address in it starts from the site's root | `app-manifest.spec.js`, the same test: the page's file served at `/x`, `/events/a/b/c` and `/help/no/such/`: styled at all three, requests are exactly the page, `theme.js`, `tokens.css`, `app.css`, and `theme.js` is the only script in the file. `page-rules.spec.js`: the page's rule, written out in full, and a script in the page and one from another site both refused. `check-headers.js` unchanged. On commons.ae: row 15 | Pass here; commons.ae is row 15 |
| 10 | Commons Emails has the same look: the ring in a circle, its heading, the sentence without a border, its buttons under it. After a press, and for a link that no longer works, it also offers Back to Commons. Everything else as today: the words, which button comes first, the page's language, nothing called before a press, the code kept private | `email-page.spec.js`: every check stays, one line for Back to Commons | Pass |
| 11 | At 390, 360, 345 and 320 px, in English and Arabic, no button or row breaks, is cut off or touches another, and the page never scrolls sideways. A long renamed section (40 letters) shows whole in the heading; in a row it may end in "…", as in every settings row | Four rows added to `theme-screens.js`: `off-section` (Bookings off under a 40-letter name; Pets open under another), `off-admin` (everything off, a community admin), `email-ask`, `email-dead`. `button-case.spec.js` walks that list; its 404 test covers two buttons and takes 345 px too | Pass |
| 12 | Readable in dark and light, by keyboard and by a screen reader: no serious or critical finding; the icon and ring are skipped by a screen reader; one main heading per page | `a11y.spec.js`: the four rows in both languages and modes; page not found is added there, because no scan opens it today | Pass |
| 13 | Nothing else changes and nothing else breaks. The Commons home's Coming Soon tiles, the notices organizers see about a section that is off, and Help are as before. The new words exist in both languages and are loaded by every page | `strings-parity.spec.js`. No diff in `commons/help/*.js`, `commons/legal/*.js`, `landing.js`, `home/`, `supabase/`. The affected specs once on the Mac, then one full GitHub run (`e2e`, `e2e-webkit`); `design-guard` with no new line in its baseline; code review saved with 0 critical and 0 high | Open: GitHub's full run. The specs shared with SMF passed on the combined branch; code review saved, 0 critical, 0 high, its one medium fixed |
| 14 | **Zeeshan has seen all five sheets below and accepted them, and given the merge word, before anything goes live.** With them they are told plainly the two questions at the end of this file and what was built for each; a different answer is built and pictured again before the merge | The sheets in `docs/qa/rb3-j/`, looked at one by one beside the private mockups, all sent to them; the review quotes their answers and merge word (HUMAN) | Open: Zeeshan |
| 15 | Post-merge: commons.ae has the new screens | Changed files on commons.ae match the merge; `/no-such-page`, `/events/a/b/c` and `/help/no/such/` each answer 404 with the styled page | Open: after the merge |
| 16 | Page not found shows in the Light or Dark someone picked in My Home → App, also when the phone is set to the other; with nothing picked, or Match Phone, it follows the phone. If `theme.js` doesn't load or scripts are switched off, the page is complete and follows the phone. No flash: the pick is read before the styles and before anything is drawn. The pick is the one kept in the browser or app that opened the page | `theme-colours.spec.js`: its loop over every page (light and dark phone; nothing, Light and Dark picked) now expects the pick on this page as on the others, instead of excusing it; "every page reads the light or dark choice before its styles" no longer skips it; one new test, phone light and dark, with `theme.js` blocked and with scripts off. Both engines (`e2e`, `e2e-webkit`) | Pass, both engines |

Re-agreed 2026-12-31 (self, on the intent check's FIX): #9: "no script" becomes "one script, `theme.js`", because the page must know the pick (row 16). Everything else in the row stays, and two proofs are added.
Re-agreed 2026-12-31 (self, on the intent check's FIX): #14: sheets 3 and 5 also at 320 px, and sheet 4 also with Light picked on a dark phone. Tighter.
Added 2026-12-31 (on the intent check's FIX): #16.
Re-agreed 2026-12-31 (self, while building): #11, #12: `theme-screens.js` already had the two email screens, as `email` and `email-dead`, so two rows were added, not four. All four screens are checked as written, the email ones now in Arabic for `a11y` too. Equivalent.
Re-agreed 2026-12-31 (self, on taking in SMF): #16: on a wrong address inside Help that the iPhone app handed to Safari (`/help/…?app=`), the look handed over counts for that tab, before a pick kept in Safari, as on every Help page. Anywhere else `?app=` is ignored. Proof: one added test in `theme-colours.spec.js`.

## The pictures (row 14)
Before beside after, English and Arabic, dark and light, made-up data.

| Sheet | Shows |
|---|---|
| `1-section-off.jpg` | A section off with others open, 390 px, and Events, whose screen is new |
| `2-section-off-small-phone.jpg` | The same at 320 px, with a 40-letter name |
| `3-admin-and-nothing-open.jpg` | What a community admin sees, and a resident when nothing else is open, each at 390 and 320 px |
| `4-page-not-found.jpg` | Page not found at 390 and 320 px, and with Light picked on a phone set to dark |
| `5-emails.jpg` | Commons Emails: asking, done, and a link that no longer works, each at 390 and 320 px |

## Decisions
Decided (Claude): **the heading stays the section's name.** The mockup has "Marketplace isn't open yet" as the heading. An earlier decision keeps section names out of sentences, because a renamed one breaks Arabic grammar (`RM-renamable-modules.md`, Q1), and the plan says such decisions win over the mockup.
Decided (Claude): **all open sections are listed**, not the mockup's two: at most six rows, and a cut list would hide something.
Decided (Claude): **Back to Commons is outlined**, as in the mockup: the rows are the useful step.
Decided (Claude): **no new words on page not found** except "Help · المساعدة". The buttons carry both languages, because the page can't know the reader's. The mockup's "?" and language button are left out: a language button needs a script, and Help is a button.
Decided (Claude): **page not found honours the Light or Dark pick** (row 16), by loading `/assets/theme.js`, unchanged in what it does.
- *Why it had no scripts:* it was written static on 2026-11-03 because it needed none. No review, incident or plan names a danger; the light-mode plan only took it as given.
- *What changes:* its rule gains `script-src 'self'`, the same as every other page has. Scripts from other sites and scripts written into the page stay refused, and nothing on the page takes input. A browser rule can't name one file without fixing the site's address, which would break previews, so "only `theme.js`" is held by the test in row 9, not by the browser.
- *How:* the page's own light colours apply only while no script has run. `theme.js` already rewrites the page's `color-scheme` tag from "light dark" to one of the two, and the style reads that.
- *Tried 2026-12-31, throwaway copy:* both phone settings, no pick, Light and Dark, script on, blocked and off, three depths, Chromium and WebKit: 108 page loads, all the right colour.
Decided (Claude): **its Help button is a plain link**, as its other link is. How the app hands Help its settings belongs to the small-fixes lane (`api.js`), and this page doesn't load that file. In the same browser or app, Help reads the same pick.
Decided (Claude): **`?tab=borrow` with Borrow off still opens Buy & Sell**, as tested today: that page is open and useful.
Decided (Claude): **no Claim My Home button** for someone with no home: it wouldn't open the section.
Decided (Claude): **a code review, although the plan calls j cosmetic**: Events' start-up, the settings failure and the way into Modules are logic.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| The Light or Dark pick | `theme.js`, in every other page's head | REUSE, same file |
| Icon in a circle, centred heading, sentence, buttons | None. `jcEmptyHtml` is one line for an empty list, `.panel` a form's card, `.fyempty` belongs to the home | NEW, shared: `jcPlaceHtml` (the look; also Commons Emails) and `jcSectionOffHtml` (the seven sections) in `blocks.js`; `.jcplace` in `app.css`, also used by `404.html` |
| Rows of open sections | `.setrows`, `jcSetRowHtml` with a link (`blocks.js`) | REUSE |
| Which sections are open, and where they are | `JC_DEST`, `jcDestOk` (`nav.js`) | REUSE, not copied |
| Names and short lines | `jcModTitle`; `hv2_tile_…` (Explore tiles) | REUSE |
| Icon, ring, logo | `jcIcon`, `JC_RING`, `JC_WORDMARK` | REUSE; `404.html` holds a copy checked by a test, because it doesn't load the app's scripts |
| Couldn't load, Try Again | `jcFailHtml`, `jcWaitRetry`, `blk_fail` (`wait.js`) | REUSE |
| Into one Organizer Tools screen | `?open=health`, `?open=households` | REUSE the pattern: `?open=modules` |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| A section that is off | The private mockup's ModuleOff (light and dark), looked at outside this repo | MATCH; depart as decided above |
| Page not found | The private mockup's NotFound (light and dark) | MATCH; depart as decided above |
| Commons Emails | A section that is off | MATCH |
| Rows of open sections | My Home → App's rows | MATCH |

## Files
- **App:** `commons/404.html`; `commons/assets/theme.js` (its opening comment only, which says the 404 page allows no scripts); `commons/assets/blocks.js`; `commons/assets/app.css` (new rules in their own block); `VIEWS.off`, start-up and `MODULE_OFF` handling in `commons/events/events.js`, `bookings/bookings.js`, `pets/pets.js`, `cats/cats.js`, `marketplace/marketplace.js`, `marketplace/moderation.js` and `marketplace/borrow.js` (which area was refused), `community/community.js`; `commons/email/email.js` and `email/index.html` (loads `blocks.js`); `commons/admin/core.js` and `admin/events.js` (one line each, `?open=modules`).
- **Words:** a new pack `commons/assets/strings/off.js`: `off_line`, `off_open`, `off_admin`, `off_admin_btn`. One added line in each of the 29 `index.html` files that load the packs. Reused: `ahs_back_home`, `hv2_tile_…`, `adm_title`, `adm_md_title`, `blk_fail`, `hv2_fy_retry`.
- **Tests:** `hlf-help`, `courts`, `pets`, `marketplace`, `marketplace-borrow`, `cats`, `community`, `section-names`, `events`, `evl`, `modules`, `email-page`, `app-manifest`, `page-rules`, `theme-colours`, `button-case`, `a11y` specs; `theme-screens.js`, `button-labels.js`.
- **Docs:** `docs/qa/rb3-j-review-<date>.md`, `docs/qa/rb3-j/`, `docs/plans/RB3-j-shared-changes.md`.
- **Written up, not applied by this lane:** unused words out of the protected packs, `design.md`, `ROADMAP.md`, `architecture.md`, `LAUNCH-legal-help.md`: all in the shared-changes file.
- **Not touched:** `landing.js`, `nav.js`, `api.js`, `tokens.css`, `strings.js`, `home/home.js`, `info-editor.js`, `pet-photo.js`, `commons/help/*.js`, `commons/legal/*.js`, `_headers`, `supabase/`, `tests/email/`, `tests/sql/`.

**Beside the other lanes.** SMF's app part (its pull request 2) comes after this lane and is moved onto it (`SMF-contract.md`). It meets this lane in `cats/cats.js`, `marketplace/marketplace.js`, `theme.js` (here only the opening comment) and the `cats`, `marketplace`, `marketplace-borrow` and `hlf-help` specs. Row 16's tests then also guard its change to `theme.js`. DIG-b4 shares no file; its `tests/email/` reads the link pattern in `commons/email/email.js`, and that line isn't changed.

Tier: look and feel, plus a code review. No database or security review. Cost: none. Going back: revert the one PR, about a minute.

## Not included
- Help's own page about a section that is off (its box and words): listed for launch.
- The notices organizers see in Organizer Tools about a section that is off, and the Coming Soon tiles on the Commons home.
- Telling a neighbour when a section opens.
- What signed-out people see, and who may switch sections.

## Premortem
It went badly. Why?

| What happened | Prevented by |
|---|---|
| A button led into another section that was off (most likely after a switch, when the page's settings are old) | Rows come from the same check as the bottom bar, and the section just refused is marked off first (row 2) |
| Events, open, showed as closed, because its start-up now checks a switch it never checked | Off only when the settings were read and say so; unreadable settings go on to the server (row 3); every other Events test stays |
| A connection problem was reported as "not open" | Row 6 |
| The page not found was unstyled deep in the site, or broke because more scripts were added | Row 9, three depths, and on commons.ae |
| Page not found was unreadable or the wrong colour when `theme.js` didn't load | Row 16, with the file blocked and with scripts off |
| The logo on it drifted from the real one | Compared with `nav.js` in a test (row 8) |
| Someone stopping their emails couldn't, because the restyle broke the page | Every check in `email-page.spec.js` stays (row 10) |
| It broke in Arabic or at 320 px, which the mockup never drew | Rows 11 and 12, sheets 2 and 4 |
| Residents saw the admin's button | Row 5, five kinds of people |
| Phones showed new pages with old styles for a moment after the release | As with every release; the page still reads as plain text and links |

## Not confirmed
- The safeguard for a page without its script needs a browser that knows `:has()`: from memory, Safari and Chrome from 2022, Firefox from the end of 2023. An older one that also can't load the script shows the page dark; with the script it is right.
- That six rows and the buttons look calm at 320 px. If not, the space above the icon shrinks; no row is dropped.

## Questions for Zeeshan
Neither blocks building: the recommendation is built, and they choose when they see the pictures (row 14).

**Q1. "Right now" instead of "yet"?** Screen: any section that is off. Today: "This section isn't open yet in your community." Example: Marketplace has been open for a month, an admin switches it off for a week, and a neighbour taps an old link; "yet" is then wrong. **Recommend: "This section isn't open in your community right now."** It is true both before a section opens and after it is switched off.

**Q2. A shortcut for community admins?** Screen: the same. Today: an admin sees what everyone sees and has to find Organizer Tools → Community → Modules. Example: an admin opens Pets, sees it is off, and taps Open Modules to switch it on there. **Recommend: yes.** Only community admins see it, and the switch still asks before it changes anything.
