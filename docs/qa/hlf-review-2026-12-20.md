# HLF review — 2026-12-20

Change: the "?" goes straight to its Help section (no pop-up), the footer Help link follows the screen, Help opens in a
new tab only when a form has typed input, a clear (×) in every shared search box, My Home install steps as bullets
(HLB §1 + §4). Contract `docs/plans/HLF-contract.md`. Tier 2 (screen logic; shared files approved by Zeeshan).

## Intent check
- Round 1 (contract 694ecc53 by the checker's hash): **FIX**: rows 1, 5, 7, 8 proofs too narrow; adding a "?" to
  Marketplace was a fork in meaning. Contract revised: the "?" stays only where it is today (footer-only keys for
  Marketplace, a pet's add form, the Commons home); every "?" key, every search box and the footer new-tab case proven.
- Round 2 (contract f1696406 by the checker's hash, commit 19ae283): **PASS**.

## Code review (`code-reviewer`)
Round 1, head 3b37875: `CODE-REVIEW: critical=0 high=0 head=3b37875bad76fd1acff8cd50ef43e73d6e747147`

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | `api.js` typed-input rule 2 keyed only on `form.id`; id-less forms (admin `data-form`, Cats `data-area`) redrawn with typed text as default would open Help in the same tab | **Fixed**: `jcFormKey` = id, else `data-form`, else `data-area`; new test "HLF: typed input in an id-less form (data-form) still counts…" (fails on 3b37875) |
| L1 | Low | `docs/design.md` dialog row and `docs/architecture.md` page-help line still described the pop-up | **Fixed** |
| L2 | Low | Rule 1 flags prefilled forms (edit forms, the email handed over from Join): new tab with nothing typed | **Accepted, documented** in the `api.js` comment (nothing is lost) |
| L3 | Low | Redundant ternary in the helpQ test | **Fixed** |
| L4 | Low | The rule-2 step in the new-listing test sets `defaultValue` by hand (node-level check) | **Accepted**: comment says so; the id-less test covers the same rule |

Round 2 (fixes): `CODE-REVIEW: critical=0 high=0 head=3b37875bad76fd1acff8cd50ef43e73d6e747147+working-tree`; no
findings.

## Removed strings (EN + AR, nothing else used them: grep before removal)
65 `help_<key>_*` keys (`strings.js`: admin 1–6 + title, cats 1–2 + title, court 1–4 + title, courts 1–6 + title,
event 1–4 + title, events 1–3 + title, home 1–5 + title, join 1–4 + title, pet 1–4 + title, pets 1–4 + title,
reset 1–3 + title, signin 1–3 + title; `strings/r6.js`: community 1–4 + title) and `hlp_more` (`strings/hlp.js`).
Added: `search_clear` "Clear search" / "مسح البحث".

## Tests
- Affected specs (16 files, mobile/Chromium): 552 passed, 0 failed (before review fixes); `hlf-help.spec.js` after
  the fixes: 21 passed.
- Full mobile suite (`npx playwright test --project=mobile`, Chromium): run 1 at the end: 1479 passed, 1 failed (the new
  id-less-form test: the events list redrew over the form it injected into `#view`; fixed by injecting into `main` after
  the ? is drawn; 5/5 on a local repeat). Run 2 after the fix: **1480 passed, 0 failed** (3.2 min).
- Removed pop-up assertions (copy that lived only in the pop-up): `courts.spec.js` NF-2 line, `home.spec.js` /
  `account.spec.js` SN-2 lines, `community.spec.js` parcel sentence, `cats.spec.js` sheet text, `pets.spec.js` sheet
  items, `hlp-links.spec.js` 13-panel test (replaced by "HLF: every map entry reaches a real page and section").

## Screens looked at (`docs/qa/hlf/`, phone size, all modules on)
- `topbar-help-{en,ar}.png`: the "?" as a link looks the same as the old button (30px circle beside the language button).
- `search-x-{en,ar}.png`: × at the end side (right in English, left in Arabic), muted ink, vertically centred.
- `myhome-install-{en,ar}.png`: iPhone / Android / password note as head + sub-bullets.
- `help-landed-{en,ar}.png`, `help-landed-section-{en,ar}.png`: the Pets Help page and the My Home section reached
  from the "?".

## Integration (main session, 2026-12-20)

### Code review rounds after the lane

| Head | Result | Notes |
|---|---|---|
| f0fefd3 | critical 0 / high 0 | F1 (a form with no id / data-form / data-area, `admin/views.js:488`, gets no rule-2 memory; no redraw path found) **accepted**; F2 (`jcHelpUrl` re-derives `JC_ROOT`) **accepted**, works as written; F3 stale comment **accepted** |
| a94578c | 0 / 0, no findings | INB test helper waits for For You's last draw |
| a85fd0c | 0 / 0, no findings | FYM test helper, same wait |
| 0cf964f | 0 / 0, no findings | evaluator round 1 test gaps closed (tests + one contract line only) |

### CI flakes found and fixed at the cause (both on main too, not HLF)
- `inb.spec.js` "INB race: a double tap…": failed in CI; **1 in 40 locally on main**. The hub draws For You, then
  redraws it when `jc_push_status` settles; the test's double tap could land on the replaced button. The helper now
  waits for `#foryou[data-ahs-read]` (the page's own settle marker). 150/150 after.
- `fym.spec.js` "FYM row 1": CI read 0 cards; the helper returned before For You loaded. Same wait. 100/100 at 8 workers.

### Evaluator round 1 (final) on a85fd0c: NOT READY (PASS 8 · FAIL 4 · HUMAN 3)
- **Fixed in 0cf964f:** 1b (no ? now asserted on a listing, a pet's edit form and both Commons homes), 5b (the off
  screen's own text), row 5 (Re-agreed line added: tighter), and the `hlp-links` footer test now expects the exact
  `getting-started/#sign-in` target instead of a loose `/help/`.
- **For Zeeshan:** the intent-check PASS is on the round-2 revision (19ae283, written before any code, after the
  round-1 FIX), not on the contract as first added (7b827d9). Rows 1, 7 and 8 read "weaker" than that first draft
  because the round-2 revision applied the intent check's own FIX (the ? stays only where it is today, so no ? on
  Marketplace; "tapping Help" covers ? or footer; AR label proven on the Help index box).

## ? on every screen (2026-12-20)
Zeeshan 2026-12-20: "we need to be consistent where the "?" shows up... so if its not someplace where it should be then
put it there". Contract rows 1, 1b, 5, 7, 8, 10, 13, plus the new rows 14 (Help back arrow) and 15 (Help text).

### What changed
- `nav.js` `jcHelp`: draws the ? just before `#langBtn` in whichever header holds it (a `.topbar`, or the Commons
  home's `.hdr-actions`); `app.css` extends the existing `.help-btn` selectors to `.hdr-actions` (no copied rule body).
- Callers: Marketplace (`jcHelp(helpKey())`), Pets add / edit (`petedit`), The Community info page (`cminfo`), Cats
  (per screen, below), Account (`loop`; `elsewhere` and `member` → `signin`), Organizer Tools lock (`adminlock`),
  Organizer Tools metrics page (`admin`; it had no ? and no footer key), Commons home (`hub` / `start`). Module off
  screens keep no ?.
- New keys in `JC_HELP_PAGE`: `adminlock` → `organizers/#get-access`, `catreport` → `cats/#report-stray`, `catvol` →
  `cats/#volunteers`, `catcoord` → `cats/#coordinators`, `cminfo` → `community/#info`, `loop` →
  `notifications/#turn-on`.
- Cats screens: home → `cats`; report, report sent → `catreport`; visit, sighting, incident, station log, a cat seen by a
  volunteer / coordinator → `catvol`; cat editor, station editor, vet log → `catcoord`; a cat seen by a resident →
  `catpub` (`cats/#what`). Marketplace → Reports → the classifieds group screen → `mkgroup` (`marketplace/#organizers`).
  (Map decisions by the main session, 2026-12-20, after the lane reported the first three as wrongly filed.)
- Marketplace `draw()` (a tab tap, a listing's kind arriving) now redraws the ? too, not only the footer: before, a tab
  tap left the ? on the old tab's section while the footer moved.
- **Still no ?:** Marketplace → Reports tab (admins' queue): `helpKey` has no key for it and the map names none.
- Row 14: `jcHelpBack` (help/content.js) now runs on every Help page (the index via `help.js`, the install page instead
  of `jcBack`). Opened in this tab by an app screen's ? or footer Help (api.js marks the Help page's own address in
  sessionStorage at the tap; Commons pages send no referrer), the arrow goes back through history (over same-page
  section links too); otherwise it goes up a level (topic → Help home, Organizers sub-page → Organizers, Help home →
  Commons home).
- Row 15, Help text: grep of `commons/help/content*.js` found no pop-up / panel wording and no page describing the ?.
  Added to Home and My Home → "The Commons home" (EN + AR): "The ? at the top of every screen opens Help at the part
  about that screen." with sub-bullets for the footer Help link and Help's back arrow.

### Tests
- New: row 1 for `marketplace`, `borrow`, `mkmine`, `mkpost`, `petedit`, `hub`, `start`, `cminfo`, `adminlock`
  (`hlf-help.spec.js`), `catreport`, `catvol`, `catcoord`, `catpub` (`cats.spec.js`), `mkgroup`
  (`marketplace-group.spec.js`), `loop` (`ahs-signup.spec.js`); row 1b "every app screen has the ? (EN + AR): Cats"
  (`cats.spec.js`: every Cats screen incl. station editor and vet log, as a coordinator); row 1b "every
  app screen has the ?" + "every account step has the ?" + "no ? on Help, legal and module-off screens" (replaces the
  old footer-only test); row 13 header fit; rows 14 and 15. `helpLands` now also asserts one ?, just before `#langBtn`,
  footer = ? (`oneQ`). Row 7 new listing taps the ?. Row 8: all 7 module search × tests also check "مسح البحث" after the
  language switch. `account.spec`, `help.spec` updated (they asserted no ? on the signed-in account step and the lock).
- Row 13 note: at 320 px "Jubail Commons" already wraps to two lines on the signed-in home without the ?; the test
  checks the ? adds no line, no row and no sideways overflow, and leaves the language button / sign-in link unchanged.
- Full mobile suite: run 1 1499 passed, 1 failed (`help.spec` read the ? href before it updated after unlocking; now a
  web-first assertion, 25/25 on repeat); run 2 **1500 passed, 0 failed** (3.5 min). After the map decisions
  (catpub, mkgroup, station / vet → catcoord, Marketplace redraw): affected specs (hlf-help, marketplace,
  marketplace-group, marketplace-borrow, cats) 220 passed; full suite run 3 **1503 passed, 0 failed** (3.8 min).

### Screens looked at (390 px, `SHOT_DIR=docs/qa/hlf`)
- `hub-help-{en,ar}.png`, `start-help-{en,ar}.png`: ? beside the language button in the home header, same circle as
  elsewhere, aligned with it; Arabic mirrored (EN pill then ? on the left). Nothing cramped.
- `marketplace-help-{en,ar}.png`: the same top bar as Events.

### Main session, 2026-12-20: Marketplace Reports tab
The builder flagged the Reports tab (admins' queue) as the one screen left without a ?. It now shares `mkgroup` → `help/marketplace/#organizers` (contract map + Re-agreed line). New test in `marketplace-group.spec.js`: "HLF: the ? on the Marketplace Reports tab lands on its Help section (EN + AR)". marketplace-group + marketplace + hlf-help specs: 81 passed.

## Code review (code-reviewer) on a95b127, 2026-12-20: APPROVE, 0 critical / 0 high
Checked: no open redirect (the stored marker is only compared with the Help page's own URL, never navigated to); no app URL or token stored; every new map anchor exists; AR twins; no copied CSS rule bodies or bare-element rules; no sleeps/retries/skips.
| Finding | Severity | Disposition |
|---|---|---|
| Back arrow may step to another Help page, not the app, after Help→Help cross-links or a reload (`JC_HELP_DEPTH` read once per load), `commons/help/content.js:74-84` | LOW | Accepted: the result is a valid page one step back, never a lost screen or a wrong site; contract row 14 tests the main paths |
| `jc_help_from_app` is never cleared; a later direct open of the same Help URL in that tab may step back instead of up, `commons/assets/api.js:~523` | LOW | Accepted: same tab, same session only, lands on a page the person was just on; recorded for the NTB lane's next pass over `api.js` |

CODE-REVIEW: critical=0 high=0 head=a95b1276200a240b2cd8fc39b70cc0e6f4c7f676

### Main session, 2026-12-20: compact language button (row 16)
CI WebKit (Linux, wider fallback font) failed row 13: with the ? on the signed-in Commons home, "Jubail Commons" took 2 lines at 375 px (macOS WebKit with the real iPhone font passed). Zeeshan picked "Compact language button now" (his NTB pick A, brought forward):
- `strings.js`: `toggle_label` "ع" / "EN"; new `lang_switch_name` "العربية" / "EN, English", set as the button's `aria-label` in `jcSetLang` (one place for every page). "EN, English" starts with the visible text: axe `label-content-name-mismatch` flagged "English" alone (seen and fixed).
- `app.css`: `#langBtn` round 44×44 (ع at 18px); `home.css`: the home's `#langBtn` keeps its colours, drops its pill padding; the home name (`#brand`) is one line with "…" when it can't fit (320 px English: "Jubail Com…").
- Screenshots looked at (WebKit, macOS): Commons home 320 EN / 375 AR, Events 375 AR: one row, no overlap. The ? stays 30 px beside the 44 px language circle.
- New test (row 16) passes in Chromium and WebKit; a11y.spec 29/29; row 13 header test passes in WebKit locally.

## Code review (code-reviewer) on b5f6d9e: critical=0 high=1, fixed
| Finding | Severity | Disposition |
|---|---|---|
| `#brand` ellipsis rule in home.css copied the body of `.topbar a.home span` (app.css:22); `design-guard` exit 1 | HIGH | Fixed: `#brand` joins the existing app.css rule's selector; home.css rule removed; `node tests/ci/design-guard.mjs` → OK |
| Commons home `#langBtn` "EN" at 13.5px vs 13px elsewhere | LOW | Fixed: 13px |
Re-run: hlf-help + a11y + landing + home-v2 (Chromium) 123 passed; row 13 + row 16 tests in WebKit 2 passed.

## Code review (code-reviewer) on 3e6a8a5: HIGH resolved, nothing new
CODE-REVIEW: critical=0 high=0 head=3e6a8a56a4d3745d6410d62c9926a87d1cb42f76

### Evaluator round 2 (final) on f998c0e: NOT READY (PASS 15 · FAIL 4), fixed
- Rows 1b / 5: the walks did not reach the Cats road incident and report-sent screens, Organizer Tools metrics or an ended event's numbers. Added to the Cats walk (`cats.spec.js`) and as walks in `metrics.spec.js` and `events.spec.js`; each asserts one ? before the language button and footer = ?.
- Row 10: the 16 pictures predated the compact language button; all re-taken by two named `SHOT_DIR` tests in `hlf-help.spec.js` and looked at (top bar AR, Help index search ×, Help reached from ?).
- Intent check: the contract as first added (694ecc53) was re-checked against Zeeshan's later words: FIX again (it predates his 2026-12-20 rulings; it cannot pass). Needs Zeeshan.
- Intent check on the current contract (c97d4a90): FIX on two proofs: row 16 "every page" proven on 3 pages; row 15 bullets not checked. Both tests added: "HLF: the compact language button on every page (EN + AR)" (18 pages, Chromium + WebKit) and "HLF: the Help text about the ? is bullets with sub-bullets (EN + AR)".
- Full mobile suite: 1510 passed.

### Evaluator round 3 (final, the last allowed) on 48bfa97: NOT READY (PASS 16 · FAIL 3)
- Rows 1b and 5: three account screens in the map were never reached by a test: the Join name step, Choose a New Password, and signed in elsewhere. **Fixed after the round** in `account.spec.js`: the existing EN + AR "LV2: already in another community" test now asserts the ? (`#sign-in`) and footer = ? on the elsewhere screen; a new "HLF: the name step and Choose a New Password have the ?" test (EN + AR) does the same for `#code` and `#forgot-password`. 8/8 in Chromium + WebKit; account spec 52/52.
- Intent check: no PASS for the contract as first added (694ecc53): two FIX records; it predates Zeeshan's 2026-12-20 rulings. The current contract (f6a0c6af) has intent PASS.
- The round cap is spent, so the evaluator cannot run again: merging needs Zeeshan's typed "merge", which accepts (a) the first-draft intent check and (b) the rows 1b/5 fix made after the last round.
- Code review on 48bfa97: 0 critical / 0 high, 3 LOW accepted (trailing blank line; AR branch skips one heading-text check but keeps the structure check; screenshot test also keeps real assertions).
