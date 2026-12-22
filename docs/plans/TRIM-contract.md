# TRIM — contract
Status: agreed 2026-12-22 (Claude; intent check)
Plan: /plan-change in session, 2026-12-22 (input: docs/plans/test-trim-findings.md, read at main 9a98e41; every finding re-checked here against main 3d278b8)

Scope: test files only, and only these nine: `help.spec.js`, `hlf-help.spec.js`, `hlp-help.spec.js`, `hlp-links.spec.js`,
`ntb-bell.spec.js`, `ntb-card.spec.js`, `ntb-header.spec.js`, `ntb2.spec.js`, `cgt-gate.spec.js` (all in `tests/e2e/specs/`).
No app file, no other spec, nothing in `.github/`. The CLAUDE.md rule is a second, separate PR.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The removal list below names every test removed (70 per browser) or merged (2), and next to each one the surviving test(s) that cover the same behaviour; after the change every removed title is gone from the specs, every merged test still exists, and every named survivor still exists | The removal list in this file + a check script run on the branch: each removed title absent, each merged and survivor title present (output pasted under the table) | **Pass**: `check-removals.js` on the branch → PASS (62 patterns absent = 64 tests, 111 kept patterns present, 1,650 listed); against untrimmed main → FAIL (63 problems) |
| 2 | At least 8 removed tests have a mutation proof, picked by risk: the app line the removed test guarded is broken, a named surviving test goes red on Chromium, and the line is restored. The 8 include at least one of each kind of removal (a per-screen landing test, a sampled loop, collapsed reasons, collapsed widths, a call-order test), and at least 3 are removals whose survivor lives in a different file (`help.spec.js` → `ntb-header`; `ntb2` → `ntb-card` / `ntb-bell` / `ahs-foryou`; `cgt-gate` → `cns-consent`). A proof whose survivor stays green puts the removed test back | The mutation table below, filled in: for each, the app line changed (as a diff), the survivor run, and its failure message; each patch saved in `docs/qa/trim/mutations.md` so it can be re-run | **Pass** (re-agreed #2, accepted by Zeeshan): 10 holding proofs (P1, P2, S1, S2, C1, K1, X1–X4), every survivor red; kinds: per-screen landing, sampled loop, collapsed reasons, call order (+ codes); 4 cross-file (X1 → ntb-header, X2 → ntb-bell, X3 → ntb-card, X4 → cns-consent); W2 green → width copies put back |
| 3 | The whole suite is green on Chromium and WebKit, and the test count drops by exactly the number removed: 1,714 → 1,644 tests in each browser (249 → 179 in the nine files); run time before and after recorded for both browsers | `npx playwright test --list --project=mobile` and `--project=webkit` totals before (1,714 at 3d278b8, taken 2026-12-22) and after; the PR's CI e2e run (Chromium + WebKit shards) green, its shard times next to those of the last green full run on the base tree | **Pass** (re-agreed #3: 1,714 → 1,650): `--list` mobile 1,714 → 1,650, webkit 1,714 → 1,650, nine files 249 → 185. CI run 51042562782 on f214b99, all green: Chromium 825 + 825 = 1,650 passed (6.5 + 7.0 min; shard jobs 7m00s, 7m28s); WebKit 550 + 550 + 545 passed + 5 skipped = 1,650 (10.1 + 10.4 + 9.8 min; jobs 10m48s, 10m56s, 10m20s). Before, run 51027532001 (base tree): Chromium 857 + 857 = 1,714 (7.6 + 6.8 min; jobs 8m12s, 7m12s); WebKit 572 + 571 + 566 + 5 skipped = 1,714 (11.0 + 11.1 + 9.4 min; jobs 11m46s, 9m58s, 11m43s). Test time −6% Chromium, −4% WebKit (one run each side) |
| 4 | Nothing but tests changes: the PR touches only the nine spec files and `docs/` (this contract, the findings, the mutation record, the review note); no app file, no other spec, no Help page, no `.github/` | `git diff --stat origin/main...` on the PR branch | **Pass**: `git diff --name-only origin/main...` → six of the nine specs (cgt-gate, help, hlf-help, hlp-help, ntb-bell, ntb2) + `docs/plans/` (TRIM-contract, test-trim-findings) + `docs/qa/` (trim/, trim-review); nothing else |
| 5 | The Commons CLAUDE.md gains one rule, in its own PR: a proof for a contract row extends an existing sweep or loop when one exists, and a new per-screen test is added only when none does | The second PR's diff: one added rule in `CLAUDE.md` under Workflow rules, no other change; merged only on Zeeshan's typed "merge" | **Pass**: zgauba/commons#171, diff `CLAUDE.md | 1 +` (the rule, under Workflow rules), merged on Zeeshan's "yes merge" as 0762d04 |

## Removal list

Line numbers are at main `3d278b8`. "Sweep" = `hlf-help.spec.js:207` "HLF: every app screen has the ? (EN + AR)": on every
app screen, in English and Arabic, it checks the ? href and (via `oneQ`) exactly one ?, just before the language button,
footer Help = the ? href.

### help.spec.js (5 tests → 1)

| # | Removed test | Survivor(s) covering the same behaviour |
|---|---|---|
| R1 | :9 "events list and an event page each link to their own Help section" | `hlf-help:30` (Events list + an event, EN + AR, tap → Help tab at events/ and events/#map) + the sweep ("Events list", "an event") |
| R2 | :20 "My Home links to the My Home Help section, in Arabic too" | the sweep ("My Home", EN + AR) + `help:43` (label turns "مساعدة" after the in-place language switch; one ?) |
| R3 | :31 "Organizer Tools links to the Organizers Help page; the lock screen to how someone gets access" | `hlf-help:86` (lock screen, EN + AR, → organizers/#get-access) + the sweep (lock screen EN; Organizer Tools after unlocking EN, and AR → organizers/) |
| R4 | :56 "narrow phone (320 px): back arrow, name, '?' and language all stay on screen" | `ntb-header:57` at 320 px, EN + AR, long + short name: an event page with back + ? + bell + language, every header item inside 0–320 px, no sideways scroll |

### hlf-help.spec.js (44 tests → 28, 1 merged)

R5–R17 are 13 of the 16 per-screen "the ? on X lands on its Help section" tests. Shared survivors for all of them: the
sweep (that screen's href + one ? + footer = ?, EN + AR) + `hlf-help:107` (every map entry reaches a real page and its
section, EN + AR) + `hlf-help:338` (the ? and footer open Help in a new tab, `rel=noopener`, no opener, app screen
unchanged) + the three kept per-screen tests `:30`, `:86`, `:201` (the full tap → new tab → section shown, EN + AR).

| # | Removed test | Survivor(s) |
|---|---|---|
| R5 | :37 "the ? on the Bookings list and on a place …" | sweep "Bookings list", "a place" + shared survivors |
| R6 | :45 "the ? on the Pets list and on a pet …" | sweep "Pets list", "a pet" + shared survivors |
| R7 | :53 "the ? on The Community …" | sweep "The Community" + shared survivors |
| R8 | :59 "the ? on a Community info page …" | sweep "a Community info page" + shared survivors |
| R9 | :68 "the ? on My Home …" | sweep "My Home" + `hlf-help:589` (Help reached from My Home's ? shows #my-home on screen, EN + AR) + shared survivors |
| R10 | :74 "the ? on Sign In, Join and Reset …" | `hlf-help:257` (Sign In, Forgot password, Join code, Join account: href + one ? + footer, EN + AR) + `hlf-help:360` (Join account step: ? and footer open Help in a new tab) + shared survivors |
| R11 | :92 "the ? on Organizer Tools lands on the Organizers Help page" | sweep "Organizer Tools" (EN + AR) + shared survivors |
| R12 | :167 "the ? on Marketplace (Buy & Sell list and a sale listing) …" | sweep "Marketplace", "a sale listing", "Buy & Sell, by its tab" + shared survivors |
| R13 | :173 "the ? on Marketplace Borrow (list and a borrow listing) …" | sweep "Borrow", "Borrow, by its tab", "a borrow listing" + shared survivors |
| R14 | :179 "the ? on Marketplace My Listings …" | sweep "My Listings" + shared survivors |
| R15 | :184 "the ? on a new Marketplace listing …" | sweep "a new listing" + `hlf-help:373` (new listing: ? opens Help in a new tab, typed title kept) + shared survivors |
| R16 | :189 "the ? on adding a pet …" | sweep "adding a pet", "editing a pet" + shared survivors |
| R17 | :195 "the ? on the signed-in Commons home …" | sweep "Commons home" + `hlf-help:561` (hub: one ?, EN + AR) + shared survivors |
| R18 | :299 "the footer Help follows the screen as you move (events list → an event → back)" | sweep: "Events list" → "an event" → "back on Events", footer = ? at each step (`oneQ`), EN + AR |
| R19 | :312 "footer Help is help/ where there is no key" | `hlf-help:201` (signed-out home: ? and footer = getting-started/) + `hlf-help:276` (help/, help/getting-started/, help/marketplace/, legal/privacy/, legal/terms/: no ?, footer = help/, EN + AR) |
| R20 | :324 "module off → the Marketplace off screen, footer Help is help/" | `hlf-help:276` (marketplace off: `#mkOff` shown, no ?, footer = help/, EN + AR; also Pets, Bookings, Community, Cats off) + `marketplace.spec.js` (the off screen's text) |
| M1 | :677 "the compact language button: a 30px circle like the ?, …" — **merged**: its loop over Commons home, Events and Help (EN + AR) is removed; its 320 px check (the signed-in home name stays one line, "…" when it can't fit) stays in it | `hlf-help:704` runs the same text, label, 30 × 30 and round checks on 18 pages that include those three, EN + AR |

### hlp-help.spec.js (121 tests → 92 after the W2 put-back; 90 as first agreed)

| # | Removed test | Survivor(s) |
|---|---|---|
| R21–R29 | :199 "axe: … has no serious or critical issue; one h1 …" in Arabic for home, notifications, privacy, bookings, pets, cats, community, marketplace, organizers/community (9) | the same axe test in English on all 15 pages (each page's own content scanned: Zeeshan 2026-12-22, a per-page fault is only caught where that page is scanned) + in Arabic for index, install, getting-started, events, organizers, organizers/events (every Help template — the index, the install page's own script, a shared guide page, a module guide page, a nested organizer page — and every content block type: `organizers` is the only page with numbered steps and quoted lines) + `hlp-help:127` (each guide page in Arabic: right-to-left, the same sections and block counts as English) + `hlp-help:211` (no page scrolls sideways, EN + AR) |
| R39–R58 | :555 "Help <url>: top bar and breadcrumb are pinned, breadcrumb directly under the bar" for help/home, notifications, privacy, bookings, pets, cats, marketplace, community, organizers, organizers/community × EN, AR (20) | the same test kept for help/, help/install/, help/getting-started/, help/events/, help/organizers/events/ × EN, AR (10): the index (no breadcrumb), the install page (its own script), a shared and a module guide page, a nested organizer page + `hlp-help:461` (pinned bar and breadcrumb on a long page, at 320 and 390 px, EN + AR) |
| ~~R59–R60~~ **put back (W2)** | :533 "tapping a pinned link goes up a level" — the 390 px copies, EN + AR (2) | the same test at 320 px, EN + AR (the narrower width, where the bar and breadcrumb are tallest) + `hlp-help:461` at 390 px, EN + AR (pinned layout and the section landing below the breadcrumb) |

### ntb-bell.spec.js (24 tests → 19, 1 merged)

| # | Removed test | Survivor(s) |
|---|---|---|
| R65–R67 | :13 "row 5 bell shows whenever notifications are off here, card dismissed or not" for off, denied, unsupported (3) | the same test for ios (bell with the card not dismissed, and after) + `ntb-bell:127` for all four reasons, EN + AR (bell shown and opened on Events and the Commons home) + `ntb2:94` (off: card and bell together). The bell is drawn by one function whose only condition is "there is a reason" (`nav.js` `ntbDraw`) |
| M2 | :127 "row 7 bell window names the reason and links to its steps" — **merged**: the Close / Esc / outside-tap cycle runs for the ios reason only (EN + AR), not all four; every reason keeps its exact text, steps and link checks from both starting pages | `ntb-bell:127` ios EN + AR: the same window (`ntbSheet`) for every reason |
| R68–R69 | :177 "row 10 modules off (Events, Bookings, Pets): card dismisses, bell shows …" for EN short and AR long (2) | the same test for EN long and AR short + `ntb-header:57` at 320 px for all four language × name-length pairs |

### ntb-header.spec.js (13 tests → 13 after the W2 put-back; 9 as first agreed)

| # | Removed test | Survivor(s) |
|---|---|---|
| ~~R70–R73~~ **put back (W2)** | :57 "row 9 header stays one row" at 393 px × EN, AR × long, short (4) | the same test at 375 px and 320 px (all four pairs each). The only header width rule is `max-width:359px`: 375 and 393 get the same CSS and 375 is narrower + `hlf-help:530` (headers fit one row at 320 / 375 / 393, EN + AR) |

### ntb2.spec.js (15 tests → 9)

| # | Removed test | Survivor(s) |
|---|---|---|
| R74–R75 | :62 "row 3 iPhone Safari, no device gets notifications: card and bell window as before" EN, AR (2) | `ntb-card:22` ios EN + AR (the card's exact iPhone key line; the push stub's default is no device) + `ntb-bell:127` ios EN + AR (the bell window's exact iPhone line, so not the "elsewhere" one) + `ahs-foryou.spec.js:29` (title and steps) + `ntb2:36` (the "Already added?" step, EN + AR) |
| R76–R78 | :94 "row 4 card and bell show together; Dismiss Anyway removes only the card" for ios, denied, unsupported (3) | the same test for off + `ntb-card:20` (card for each reason, EN + AR) + `ntb-bell:127` (bell for each reason, EN + AR) + `ntb-card:104` (Dismiss Anyway: card gone, bell shown) |
| R79 | :105 "row 4 notifications on for this device: neither card nor bell" | `ntb-bell:24` (on → no bell on Events) + `ntb-bell:206` (on → no bell on the Commons home and Events, EN + AR) + `ahs-foryou.spec.js:74` (on → no card) |

### cgt-gate.spec.js (12 tests → 8)

| # | Removed test | Survivor(s) |
|---|---|---|
| R80 | :65 "row 6: join → signup, record, jc_join_v2 …" | `cns-consent.spec.js:36` (calls exactly signup, jc_consent_record, jc_join_v2, in order). No old RPC name is called anywhere in `commons/` |
| R81 | :73 "row 6: claim and invite use the gated RPCs after the record" | `cns-consent.spec.js:125` (exactly jc_consent_record, then jc_home_claim_v2) |
| R82 | :81 "row 6: invite accept → record, then jc_invite_accept_v2" | `cns-consent.spec.js:152` (exactly jc_consent_record ×2, then jc_invite_accept_v2) |
| R83 | :101 "row 7: claim answers CONSENT_REQUIRED …" | the APP_OUTDATED copy at the same call site (same banner checks) + `cgt-gate:91` and `:109` CONSENT_REQUIRED at join and invite accept. All three call sites hand the error to one function (`update.js` `jcAppOutdated`) that checks both codes in one condition |

### Kept although the findings flagged them

| Finding | Kept because |
|---|---|
| `hlf-help:131` (pop-up gone) | also checks the ? has no `aria-haspopup`; a link announced as a pop-up is a real screen-reader fault |
| `hlf-help:659` (no "pop-up" wording) | its second half is the only Arabic check of the Help line that describes the ? |
| `hlf-help:257` (said to repeat `:74`) | kept as the sweep-style survivor; `:74` goes instead (R10) |
| `hlf-help:30`, `:86`, `:201` (per-screen) | `:30` is the one full tap → land test on a screen with a section anchor; `:86` is the only Arabic check of the lock screen's ? (the sweep reaches it in English only); `:201` is the only check of the signed-out home's ? target (the sweep is signed in) |
| `hlf-help:561`, `:589` (screenshots) | they assert one ? on the hub, Marketplace and start page and that Help opened from My Home shows its section (R9, R17 rely on them) |
| `help:43` | the only test that switches language in place (no reload) and checks the label follows and no second ? appears (`nav.js` R4 listener) |
| `hlp-links:11` | the only check of the footer link's own text ("Help" / "المساعدة") and of a signed-out module page's footer target |
| `hlp-help:394` (CSS values, 8) | the only guards of Zeeshan's 2026-12-19 round-2 asks (ink headings, spacing, rule, info icon) |
| `hlp-help:127` (13), `:224` (6) | per-page content and per-phone install steps: each is different input |
| `ntb-card:46` | the only check that the iPhone steps carry 3 sub-bullets in all (`ahs-foryou:29` checks the first step's 2) |
| `ntb-header` 375 px copies | the narrowest width above the 359 px rule |
| `ntb2:74`, `:118` | Zeeshan's own asks (the ? in the text colour, even gaps); nothing else checks them |
| `cgt-gate:109` CONSENT_REQUIRED at invite accept | its body cites a past review bug ("code review M1": the reload comes back to the same invite question): kept by Zeeshan's rule |
| `hlp-help:485` and `:496` at 390 px (EN + AR) | `:485` cites "code review M1" (the language redraw); `:496` records the WebKit focus behaviour behind the #170 fix: kept by Zeeshan's rule |
| `ntb-bell:127` lines 147–148 (two identical branches) | code inside a test, not a test; left as is (no bundled clean-up) |

Re-agreed 2026-12-22 (self): #1, #3: 70 removed → 64 removed per browser (1,714 → 1,650 in each browser; 249 → 185 in the nine files). Row 2's own rule put back R59–R60 and R70–R73: proof W2 (a header rule that applies only above 380 px) left every survivor green while the removed 393 px copies went red. The same reasoning covers the 390 px copies of the breadcrumb tap test. Fewer removals: tighter.
Re-agreed 2026-12-22 (self): #2: the "collapsed widths" kind was proved (W1 red, W2 green) and, by the row's put-back rule, ended with no width removal left, so no holding proof of that kind exists; every other kind has one and the bar of 8 holding proofs (10) and 3 cross-file proofs (4) is met. Nothing removed rests on an unproved kind: tighter.
Re-agreed 2026-12-22: #2 — Zeeshan accepted dropping the "collapsed widths" kind (no width removal is left after W2), in reply to the row 2 question: "yes merge".

Row 1 check, run on the branch (`cd tests/e2e && node ../../docs/qa/trim/check-removals.js`): `62 removed-title patterns checked absent (64 tests; …), 111 kept patterns checked present; total listed: 1650` → **PASS**. The same script against untrimmed main: **FAIL: 63 problem(s)** (it can tell the two apart).

## Mutation proofs (row 2)

Full diffs and commands: `docs/qa/trim/mutations.md`; runner: `python3 docs/qa/trim/mutate.py [ID …]` (applies, runs the survivor, restores). Chromium, `--retries=0`, 2026-12-22.

| # | Kind | Removed test(s) it stands for | App line broken | Survivor | Result |
|---|---|---|---|---|---|
| P1 | per-screen landing | R5 `hlf-help:37` Bookings | `bookings.js:161` list key `"courts"` → `"court"` | `hlf-help:207` sweep | red: "Bookings list (en)": expected `/help/bookings/`, got `/help/bookings/#book` |
| P2 | per-screen landing (footer) | R18 `hlf-help:299` footer follows | `nav.js:308` `jcHelpFooter(key);` deleted | `hlf-help:207` sweep | red: "Commons home (en): footer Help = ?": got `/help/` |
| S1 | sampled loop (axe, Arabic) | R21–R29 axe Arabic on 9 pages | `help.js:48` info icon: `role="img"` without a name in Arabic only | `hlp-help:199` axe getting-started (ar) | red: "getting-started ar" (serious violation) |
| S2 | sampled loop (pinned bar) | R39–R58 pinned on 10 pages | `help.css:24` `.hlpcrumbs{position:sticky` → `static` | `hlp-help:555` help/getting-started/ (en) | red: expected "sticky", got "static" |
| C1 | collapsed reasons | R65–R67 bell for off / denied / unsupported | `nav.js:438` `ntbDraw` hides the bell when the reason is "denied" | `ntb-bell:127` denied en | red: the bell can't be tapped (timeout) |
| K1 | collapsed codes | R83 `cgt-gate:101` claim CONSENT_REQUIRED | `update.js:68` drop `CONSENT_REQUIRED` from the condition | `cgt-gate:91` join CONSENT_REQUIRED | red: banner text expected, not shown |
| X1 | cross-file: help.spec → ntb-header | R4 `help:56` 320 px | `app.css` 320 px rule: language button pushed 140 px; also the whole `max-width:359px` block deleted | `ntb-header:57` 320 px en long | red both times ("Commons is never cut"); the removed `help:56` stayed green both times |
| X2 | cross-file: ntb2 → ntb-bell | R79 `ntb2:105` on → neither | `nav.js:423` `st.this_device ? null : "off"` → `"off"` | `ntb-bell:24` | red: bell expected 0, got 1 |
| X3 | cross-file: ntb2 → ntb-card | R74–R75 `ntb2:62` no device | `landing.js:627` `st.devices > 0` → `>= 0` | `ntb-card:22` ios en | red: got the "on one of your devices" line |
| X4 | cross-file: cgt-gate → cns-consent; call order | R80 `cgt-gate:65` | `account.js:300` jc_join_v2 called before the consent record | `cns-consent:36` | red: call list out of order |
| W1 | collapsed widths | R70–R73 (393 px) | `app.css` + `@media (min-width:360px){.topbar{gap:30px}}` | `ntb-header:57` 375 px en long | red: "Commons is never cut" |
| W2 | collapsed widths | R70–R73 (393 px); R59–R60 by the same reasoning | `app.css` + `@media (min-width:380px){.topbar{gap:30px}}` | `ntb-header` 375 px; `hlf-help:530` | **green**: removed 393 px copies red → **put back** |

Decided (Claude): the 14 per-screen "? lands on its section" tests in `hlf-help.spec.js` were not a deliberate second layer on top of the sweep. They were row 1's first proofs (commit 3b37875, 2026-12-20); the sweep came later for row 1b, after evaluator round 1 and Zeeshan's "be consistent" ask (0cf964f, 5f8d4ca), and the per-screen tests were left in place. No comment or contract line calls them a second layer. What they add over the sweep is the tap itself, and the tap runs shared code (`nav.js` `jcHelp` builds every ?, one click listener in `api.js` opens every Help tab). Three are kept where the sweep can't reach (see "Kept").
Decided (Claude): 64 (after re-agreement; 70 as first agreed) of the findings' ~200 for this cluster are removed. The rest stay because each guards a different language, state, page template or one of Zeeshan's visual asks (list above).
Decided (Claude): every removed test's body was searched for a comment citing a past bug or review finding (bug, review, M1, incident, regress, flake, fix, broke, WebKit); the three that cite one (`cgt-gate:109`, `hlp-help:485` and `:496` at 390 px) are kept.
Decided (Claude): past contracts (`HLF-contract.md`, `NTB-contract.md`, `NTB2-contract.md`, `CGT-contract.md`, `HLP-contract.md`) are records of what was proved at their merge and are not edited; this contract maps each removed proof to its survivor. Comments inside the nine spec files that would become false are corrected.
Decided (Claude): mutation proofs run locally on Chromium only, one affected spec at a time (load rule); the full two-browser suite runs once in CI.
Decided (Claude): verification tier 2 (test-only change, but it removes protection): affected specs locally, full suite in CI, code-reviewer on the diff.
