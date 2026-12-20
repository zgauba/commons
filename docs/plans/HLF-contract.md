# HLF — Help entry points (? goes to the section) + HLB follow-ups — contract

Written 2026-12-20 by the HLF build lane; proof locations updated after the build (row 1 and 8 tests live in the
spec that sets each screen up; same checks); revised round 2 after the intent check (FIX on rows 1, 5, 7, 8 and the
Marketplace ?, contract 694ecc53) (worktree `commons-hlf`, branch `feat/hlf-help-entry`, from `origin/main`
8d19dbb) before any code. ROADMAP R7 "HLF". Tier 2 (screen logic): shared files `nav.js`, `api.js`, `strings.js`,
`app.css` change, approved by Zeeshan as a shared-files PR. No database, auth or PII change.

## Zeeshan's recorded words (2026-12-19)
- Asked: "If we have the help link in the footer, we do not need a help icon right? If someone clicks it, shouldnt it
  take them to the appropriate section of the help site?"
- Picked "**? goes to the section (Recommended)**": "Keep the ? at the top, drop the pop-up: it opens the matching Help
  section directly. The footer Help link also goes to that section. One set of help text to maintain; the '?-pop-ups as
  bullets' follow-up is dropped."
- Picked "**Same tab, forms excepted (Recommended)**": "Same tab (Back returns), except on screens with a form being
  filled (sign-up, claim home, new event, new listing), where it opens in a new tab so nothing typed is lost."
- Approved from `docs/plans/HLB-shared-changes.md`: **§1** (My Home "Save Commons as an app" steps as bullets, ready
  patch `docs/plans/HLB-shared-changes.patch`) and **§4** (a clear (×) button inside the shared search box, every
  search box in the app). **§2 is dropped.**
- Standing rules: instructions are bullets + sub-bullets, never bold-studded paragraphs; pre-launch, develop and test
  with every module on (`?community=e2e` / all modules stubbed on); module-off is a separate scenario.

## Zeeshan's recorded words (2026-12-20)
- On "no ? on Marketplace; the ? stays only where it is today": "Well we need to be consistent where the \"?\" shows
  up... so if its not someplace where it should be then put it there..."
- Read as: **every app screen has the ?**, in the same header spot (just before the language button), going to its
  Help section. Replaces the round-1 reading "keep, not add".

## Out of scope
- SGN S2 (sign-up step 4 numbering: waits for PR #135); the notifications-off bell (NTB, its own lane); any other header
  layout change (the ? keeps its place, size and look everywhere; on the Commons home it joins `.hdr-actions`, before
  the language button). Not on the Help site or legal pages (they are the help), and not on a module's "isn't switched
  on" screen (nothing there to explain; footer Help goes to `help/`).

## Prior art (reused, not rebuilt)
- `JC_HELP_PAGE` in `commons/assets/nav.js` (HLP, #131): 13 keys → Help page + section. Becomes the one map both the
  ? and the footer use; extended with the keys below.
- `jcHelp(key)` in `nav.js`: draws the ? (`#jcHelpBtn`, `.lang.help-btn`) left of the language button and keeps its
  label in the current language. Keeps its name, signature, place and look; the element becomes a link (`<a>`), the
  pop-up (`jcHelpOpen`, `jcHelpClose`, `dialog#jcHelp`) is deleted.
- `jcFooter(root)` in `commons/assets/api.js`: `#ftHelp` today always `help/`. Becomes context-aware.
- `jcSearchHtml(o)` in `api.js`: the one search box used by Cats, Pets, Marketplace, Community, Organizer Tools
  (events, households, pets) and the Help index. The × is added there once; each module keeps its own `input`
  listener, which the × re-triggers.
- Help site anchors: section ids in `commons/help/content-*.js`; `help.js` scrolls to `location.hash` after rendering.
- `jcInstallItem(k)` in `commons/assets/install.js` already renders `"Head\n- sub"` as a bullet with sub-bullets;
  My Home → Account already calls it, so §1 is strings only (the HLB patch; `git apply --check` passes on 8d19dbb).

## The map (? and footer share it)

| Screen | Key | Help target |
|---|---|---|
| Events list | `events` | `help/events/` |
| An event | `event` | `help/events/#map` |
| Bookings list | `courts` | `help/bookings/` |
| A place | `court` | `help/bookings/#book` |
| Pets list | `pets` | `help/pets/` |
| A pet | `pet` | `help/pets/#report-seeing` |
| Add / edit a pet (new) | `petedit` | `help/pets/#add-pet` |
| Cats | `cats` | `help/cats/` |
| The Community | `community` | `help/community/` |
| Marketplace, Buy & Sell list or a sale listing (new) | `marketplace` | `help/marketplace/#buy-sell` |
| Marketplace, Borrow list or a borrow listing (new) | `borrow` | `help/marketplace/#borrow` |
| Marketplace, My Listings (new) | `mkmine` | `help/marketplace/#my-listings` |
| Marketplace, new / edit listing (new) | `mkpost` | `help/marketplace/#post-listing` |
| My Home (incl. Account tab) | `home` | `help/home/#my-home` |
| Claim / edit your home (new) | `claim` | `help/getting-started/#claim-home` |
| Pin your home (new) | `pin` | `help/getting-started/#pin-home` |
| Sign In | `signin` | `help/getting-started/#sign-in` |
| Join (code, account, name steps) | `join` | `help/getting-started/#code` |
| Password reset (forgot, new password) | `reset` | `help/getting-started/#forgot-password` |
| Organizer Tools (incl. its metrics page) | `admin` | `help/organizers/` |
| Marketplace: Reports tab and the moderators' WhatsApp group screen (new ?) | `mkgroup` | `help/marketplace/#organizers` |
| Organizer Tools lock screen (new ?) | `adminlock` | `help/organizers/#get-access` |
| Cats: report a stray, report sent (new ?) | `catreport` | `help/cats/#report-stray` |
| Cats: volunteer screens (a cat seen by the programme, visit, sighting, incident, station log) (new ?) | `catvol` | `help/cats/#volunteers` |
| Cats: a cat seen by a resident (new ?) | `catpub` | `help/cats/#what` |
| Cats: coordinator screens (add / edit a cat, vet log, station editor) (new ?) | `catcoord` | `help/cats/#coordinators` |
| The Community: an info page (new ?) | `cminfo` | `help/community/#info` |
| Account: "Stay in the loop" (new ?) | `loop` | `help/notifications/#turn-on` |
| Account: other steps (already a member, signed in elsewhere) (new ?) | `signin` | `help/getting-started/#sign-in` |
| Commons home, signed in (new ?) | `hub` | `help/home/#commons-home` |
| Commons home, signed out (new ?) | `start` | `help/getting-started/` |
| No key: Help pages, legal pages, a module's off screen | none | `help/` (footer only) |

**Every app screen has the ?** (Zeeshan 2026-12-20, replacing "stays exactly where it is today"): every key above
draws the ?, including Marketplace, a pet's add / edit form, both Commons homes, every Cats screen, every account step
and the Organizer Tools lock screen. Every new key's section exists today (checked 2026-12-20). `jcHelp(key)` draws the ? and sets the footer target; a new `jcHelpFooter(key)` sets the
footer target only. The ? and footer always agree wherever there is a ?.

## "Typed input" (when Help opens in a new tab), defined
Checked at the moment of the tap, on the ? and on the footer Help link alike. The page has typed input when any
`<form>` on it contains a control (an `input` other than hidden / button / submit / reset / image, a `textarea`, a
`select`) where:
1. its current state differs from its default: `value ≠ defaultValue` (text-like and file inputs, textareas),
   `checked ≠ defaultChecked` (checkboxes, radios), or any option's `selected ≠ defaultSelected` (selects); **or**
2. the person typed into that form during this visit (an `input` event on one of its controls, remembered by the
   form's id, else its `data-form` / `data-area`) and one of its text fields or textareas still holds text. This covers pages that redraw a half-filled
   form with the typed text written back as the default (language switch, a chip tap).
The shared search box is never typed input (it isn't in a form; excluded by `.jcsearch` too). Typed input → the link
gets `target="_blank" rel="noopener"` for that tap; otherwise neither attribute (same tab, Back returns).

## Done when

| Check | Proof | Pass/Fail |
|---|---|---|
| 1. The ? opens the Help page itself, no pop-up: `#jcHelpBtn` is a link whose href is its screen's target (table above); clicking it navigates there and the section (its id) is visible, EN and AR — on **every key in the map**: `events`, `event`, `courts`, `court`, `pets`, `pet`, `petedit`, `cats`, `catreport`, `catvol`, `catpub`, `catcoord`, `community`, `cminfo`, `marketplace`, `borrow`, `mkmine`, `mkpost`, `mkgroup`, `home`, `claim`, `pin`, `hub`, `start`, `signin`, `join`, `reset`, `loop`, `admin`, `adminlock` | "HLF: the ? on <screen> lands on its Help section (EN + AR)" tests, one per key, in `hlf-help.spec.js` or the spec that already sets that screen up (`cats`, `home`, `marketplace` …); shared helper `helpLands` in `hlf-x.js` | |
| 1b. Every app screen has exactly one ?, in the same header spot (immediately before the language button), with every module on (e2e stubs), EN and AR: every view of Events, Bookings, Pets, Cats, The Community, Marketplace, My Home, Account and Organizer Tools, plus both Commons homes; the only screens with none are Help pages, legal pages and a module's off screen | `hlf-help.spec.js` "HLF: every app screen has the ? (EN + AR)" (walks each view listed in the map, asserts `#jcHelpBtn` count 1 and that its next sibling is `#langBtn`) + "HLF: no ? on Help, legal and module-off screens" + the per-module walks "HLF: every app screen has the ? (EN + AR): Cats" (`cats.spec.js`, incl. road incident and report sent), "…: Organizer Tools metrics" (`metrics.spec.js`), "…: an ended event's numbers" (`events.spec.js`), and every account step (`account.spec.js`) | |
| 2. Every key in `JC_HELP_PAGE` resolves to a Help page that loads (200) and, where it names a section, that section exists on that page, EN and AR | `hlf-help.spec.js` "HLF: every map entry reaches a real page and section (EN + AR)" (replaces `hlp-links.spec.js` "each of the 13 \"?\" panels") | |
| 3. Existing per-screen ? checks now assert the target, not pop-up text | `help.spec.js`, `account.spec.js`, `courts.spec.js`, `pets.spec.js`, `cats.spec.js`, `home.spec.js`, `section-names.spec.js` updated: each asserts `#jcHelpBtn` href, none opens `#jcHelp` | |
| 4. No pop-up remains: tapping ? opens no dialog; `jcHelpOpen` / `jcHelpClose` are gone; no `help_<key>_*` string and no `hlp_more` is left in any strings file (EN or AR); nothing else used them (grep before removal) | `hlf-help.spec.js` "HLF: no help pop-up and none of its strings remain" + every removed key listed in the PR body | |
| 5. Footer Help href equals the ? href on **every** screen in rows 1 and 1b, incl. after moving between screens; `help/` where there is no key (a Help page, a legal page, a module's off screen) | the row 1 and 1b tests also assert `#ftHelp` href = `#jcHelpBtn` href + `hlf-help.spec.js` "HLF: footer Help is help/ where there is no key" + `hlp-links.spec.js` footer test kept | |
| 5b. Module off (separate scenario): with Marketplace off, the Marketplace page shows its off screen and the footer Help goes to `help/` | `hlf-help.spec.js` "HLF: module off → footer Help is help/" | |
| 6. Same tab when nothing is typed: no `target` on ? or footer Help; the page navigates in place and Back returns | `hlf-help.spec.js` "HLF: same tab when nothing is typed; Back returns" | |
| 7. New tab when a form has typed input: on Join (account step), claim home, new listing (Marketplace) and an Organizer Tools new event, after typing, tapping the **?** opens a new tab (popup event) at the target with `rel=noopener`, and the typed text is still in the original tab; on Join the **footer** link is tapped too; after a redraw that writes the text back (language switch) it still counts; typing only in a search box does not | `hlf-help.spec.js` "HLF: typed input in a form → Help opens in a new tab, nothing lost: Join …" and "…: new listing … and a new event …" (incl. a redraw), `home.spec.js` "…: claim home", + `hlf-help.spec.js` "HLF: typing only in a search box keeps Help in the same tab" | |
| 8. Search ×, in **all 8** `jcSearchHtml` boxes (`helpQ`, `caQ`, `ptSearch`, `mkSearch`, `cmQ`, `evSearch`, `hhSearch`, `paSearch`): hidden while empty; shown with text; tap clears the box, puts focus back in it and the list re-filters (the count of shown items goes back to the unfiltered count); `aria-label` "Clear search" / "مسح البحث" (EN and AR on **every** box); target ≥ 44×44 px; at the end side (left in Arabic) | "HLF: search × on <box>" tests, one per box, in the spec that already sets that screen up (shared helper `searchX` in `hlf-x.js`): `hlf-help.spec.js` (helpQ, EN + AR), `cats.spec.js`, `pets.spec.js`, `marketplace.spec.js`, `community.spec.js`, `admin-events-chips.spec.js`, `admin-households.spec.js`, `admin-pets.spec.js` | |
| 9. My Home → Account → "Save Commons as an app": iPhone, Android and the password note are a short head with sub-bullets, EN and AR (HLB §1 patch) | `hlf-help.spec.js` "HLF: My Home install steps are bullets with sub-bullets (EN + AR)" (3 sub-lists, 3 items each) | |
| 10. Look unchanged / new pieces checked by eye at phone size, EN + AR | `docs/qa/hlf/`: `topbar-help-{en,ar}.png` (screen header with ?), `search-x-{en,ar}.png`, `myhome-install-{en,ar}.png`, `help-landed-{en,ar}.png` + `help-landed-section-{en,ar}.png` (Help page / section reached from ?), `hub-help-{en,ar}.png` (Commons home header with ?), `start-help-{en,ar}.png`, `marketplace-help-{en,ar}.png`; all 16 taken by `SHOT_DIR=docs/qa/hlf` runs of `hlf-help.spec.js` "HLF: the new ? places on screen …" and "HLF: the ? and its pieces on screen …", after the compact language button | |
| 11. Rules: every new EN string has its AR twin; Title Case buttons; module CSS restyles no bare element; tokens only | `strings-parity.spec.js`, `button-case.spec.js`, design-guard (CI) | |
| 12. Full mobile suite green once at the end; no sleeps, retries or skips added | local `npx playwright test --project=mobile` count in `docs/qa/hlf-review-2026-12-20.md`; CI | |
| 13. Headers still fit with the new ?: on both Commons homes and a Marketplace listing, at 320, 375 and 393 px wide, EN and AR, the header stays on one line, nothing overflows sideways, and the ?, language button and sign-in / My Home link are each ≥ 44×44 px tap targets or unchanged from today | `hlf-help.spec.js` "HLF: headers with the ? fit on one line (320/375/393, EN + AR)" (header height equals its single-row height; `scrollWidth <= clientWidth`) | |
| 14. Every Help page has a back arrow in the top bar, the Help home included. Opened from an app screen in the same tab (? or footer), the arrow returns to that screen (browser history, so the app screen comes back as it was); opened any other way (a shared link, a new tab), it goes up one level: a topic → the Help home, an Organizers sub-page → Organizers, the Help home → the Commons home. EN and AR (arrow mirrored in Arabic as on app pages) | `hlf-help.spec.js` "HLF: Help back arrow returns to the app screen" (Events list → ? → arrow → Events list URL) + "HLF: Help back arrow goes up a level when opened directly" (index → Commons home, topic → index, organizers sub-page → organizers, EN + AR) | |
| 15. Help pages updated for this change: the pages that describe the ? or the footer Help link say it opens the matching Help section and is on every screen (EN + AR); no Help text mentions a help pop-up | `hlf-help.spec.js` "HLF: no Help page mentions a help pop-up" (grep of `commons/help/content*.js` for pop-up / panel wording) + the changed sections listed in the review + `hlf-help.spec.js` "HLF: the Help text about the ? is bullets with sub-bullets (EN + AR)" | |
| 16. Compact language button (Zeeshan's pick A, brought forward from NTB): `#langBtn` on every page is a round 44×44 px button showing "ع" in English and "EN" in Arabic, with a screen-reader name ("العربية" / "EN, English"); the signed-in Commons home name stays on one line and gets "…" only when it can't fit | `hlf-help.spec.js` "HLF: the compact language button: round 44px, 'ع' / 'EN', named for screen readers (EN + AR)" (Commons home, Events, Help; plus the 320 px one-line name) + `a11y.spec.js` axe EN + AR + row 13's header test in Chromium and WebKit + `hlf-help.spec.js` "HLF: the compact language button on every page (EN + AR)" (every page with `#langBtn`: both Commons homes, each module, My Home, Account, Organizer Tools + metrics, Help pages incl. install, both legal pages) | |

Re-agreed 2026-12-20 (self): #1: same tests, now in the spec that already sets each screen up (`hlf-help`, `cats`, `home` specs, shared helper `helpLands`); Check unchanged.
Re-agreed 2026-12-20 (self): #5: made in the round-2 revision (19ae283, before any code, intent check PASS on that version): the footer must equal the ? on **every** row-1 screen rather than in general, and each footer-only screen's target is named; the signed-in / signed-out Commons home and `help/` cases are unchanged. Tighter, nothing dropped.
Re-agreed 2026-12-20 (self): #7: same four forms plus the search-only case, split across `hlf-help.spec.js` and `home.spec.js` (claim home); the typed-input rule also recognises a form by its `data-form` / `data-area` when it has no id (code review M1), so more forms are covered, none fewer; Check unchanged.
Re-agreed 2026-12-20 (self): #8: same one-test-per-box for all 8 boxes, placed in each screen's own spec (shared helper `searchX`) instead of a new `hlf-search.spec.js`; Check unchanged.
Re-agreed 2026-12-20 (self): #10: two more screenshots added (`help-landed-section-{en,ar}.png`); the original eight are unchanged.
Re-agreed 2026-12-20: #1, #1b, #5, #7: Zeeshan, 2026-12-20: "we need to be consistent where the "?" shows up... so if its not someplace where it should be then put it there": every app screen has the ? (map above). Row 1 covers every key; 1b now asserts one ? on every app screen instead of none on some; row 5 follows; row 7 taps the ? on all four forms again (new listing now has one), plus the footer on Join.
Re-agreed 2026-12-20 (self): #8: the Arabic label is asserted on every box, not only the Help index. Tighter.
Re-agreed 2026-12-20 (self): #10: six more screenshots for the new ? places. Tighter. #13 is new (header fit), added with Zeeshan's 2026-12-20 ruling.

## Screens to match
- The ? in the top bar: today's `#jcHelpBtn` on Events (30px circle, `.lang` look), unchanged.
- Search box with ×: the shared field look (`docs/design.md` §5, Filters · search · sort choice); × in the muted ink,
  like the field's own chevron on selects.
- My Home install steps: My Home → Notifications steps (`.helplist` with `.ahssub` sub-bullets, HLB).
- Help section reached from ?: the Help guide pages as HLB left them.

## Risks
- A redraw that resets a form *and* keeps the id could leave rule 2 seeing an old "typed" mark: guarded by "still holds
  text"; worst case a new tab where none was needed (nothing lost).
- Removing the pop-up removes the only in-app copy of some copy checks (e.g. NF-2 "your location stays on your phone",
  SN-2 "required"); the same facts live on the Help pages, which the Help site specs already cover.
Re-agreed 2026-12-20: #14: new row, Zeeshan, 2026-12-20: "The help page should have an arrow to go back... right now it does not show any arrow or anything..." (the live Help home has none; topic pages' arrow only goes up to the Help home). #15: new row, Zeeshan, 2026-12-20: "any changes edits i'm asking for, you have to make it a rule to check the help files and see what needs to be edited -- ALWAYS".
Re-agreed 2026-12-20 (self): map: the builder found that a cat page is also seen by residents, and that the vet log and station editor are coordinator-only; they now go to `cats/#what` (new key `catpub`) and `cats/#coordinators`. The Marketplace moderators' group screen (`mkgroup` → `marketplace/#organizers`) and Organizer Tools metrics (`admin`) were missing from the map and are added. More screens with a ?, none fewer. Tighter.
Re-agreed 2026-12-20 (self): map: the Marketplace Reports tab (admins' queue) was missing from the map; it shares `mkgroup` → `marketplace/#organizers`. One more screen with a ?. Tighter.
Re-agreed 2026-12-20: #13, #16: Zeeshan, question box 2026-12-20, on the CI WebKit run where the ? pushed "Jubail Commons" to two lines at 375 px: picked "Compact language button now (Recommended)" ("Bring your bell-plan pick forward: the language button becomes a round 44pt 'ع' / 'EN' like the ?, on every page"). His 2026-12-19 pick A also said "the community name gets '…' only if still too long on small phones": row 16 adds both; row 13 is unchanged and now passes in WebKit too. The bell lane (NTB) drops its row 8 (already built here).
Re-agreed 2026-12-20 (self): #1b, #5: Proof cell names the per-module walks, now incl. the Cats road incident and report-sent screens, Organizer Tools metrics and an ended event's numbers (evaluator round 2 found them unproven). #10: all 16 pictures re-taken by two named tests after the compact language button. Tighter.
Re-agreed 2026-12-20 (self): #15, #16: intent check on this contract (c97d4a90) asked that his "on every page" be proven on every page with the language button, and that the Help text edited here be proven as bullets with sub-bullets; both tests added. Tighter.
