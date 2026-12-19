# HLB — Instructions as bullets (Help site, install steps, My Home Notifications) — contract

Written 2026-12-19 by the main session from PR zgauba/commons#132's Done-when table, before merge (the lane was briefed
without /plan-change). Scope = this PR. Revised before push after the intent check (round 1: FIX on row 14, contract 7c99a628): review 10 now has its own all-pages test. Tier 2 (screen logic: help.js rendering, install page tabs, nested lists).

## Zeeshan's recorded words (2026-12-19, this session)
- "you know wherever you have instructions (help screens, My Home where the Notifications section is, make sure you use bullets and sub bullets... chunks of paragrpahs with bold within it are very hard to read"
- "remove the drawings within help"
- "And help site needs a back button or breadcrumbs ... use the info icon for things that are important to know or key informaion... essentially I want you to do a full ui review of the help site"
- "yes, send all the fixes to the bullets lane..." (UI review findings 1, 3–11; 2 withdrawn)
- Info icon: question box answer "Plain circled 'i' (Recommended)".
- "On the main help page, the headings (Start Here, Sections of Commons... etc) need to stand out a bit more and they are too close the list below them... For the bullets... there should be a space after each major bullet and its sub-bullets... Within getting started page, the headings get lost as you scroll... not sure what we can do to make them stand out"
- Standing rule: "for developing and testing purposes, we need to always assume all modules are on and then also test scenarios when certain modules may be off"

## Out of scope (moved, not dropped)
- UI review 8, search clear (×), and My Home "Save Commons as an app" steps as sub-bullets: both change existing lines in
  protected files (api.js, strings.js). Approved by Zeeshan 2026-12-19 for the **HLF** follow-up PR (ROADMAP R7 "HLF",
  #134), applied from `docs/plans/HLB-shared-changes.md` §1, §4 after this PR merges.
- "?" pop-ups as bullets (§2): dropped by Zeeshan's 2026-12-19 decision that "?" opens the Help section directly (HLF).

## Done when

| Check | Proof | Pass/Fail |
|---|---|---|
| Every Help guide page (EN + AR) gives instructions as bullets with sub-bullets; no long paragraph with bold names in it | `hlp-help.spec.js` "HLB: no Help page has a long paragraph…" (13 pages × EN/AR) + `after-help-getting-started-{en,ar}.png` | Pass |
| Sub-bullets render and indent from the start edge (right in Arabic); section ids unchanged | `hlp-help.spec.js` "HLB: instructions are bullets with sub-bullets…" + rows 2/3 section-id tests | Pass |
| Install steps (install page, sign-up step, My Home → Notifications) are step heads with sub-bullets | `ahs-install`, `ahs-signup`, `push` specs + `after-install-*.png`, `after-myhome-notifications-*.png` | Pass |
| Help drawings removed (install page iPhone / Android / Samsung, EN + AR), with their strings and CSS | `hlp-help.spec.js` "install page, … no drawing" ×6 + `after-install-iphone-{en,ar}.png` | Pass |
| Every Help page but the index has a breadcrumb (Help › (Organizers ›) page) and the app's top-bar back arrow, mirrored in Arabic | `hlp-help.spec.js` "HLB: breadcrumb + top-bar back…" (EN + AR) + `after-help-organizers-events-{en,ar}.png` | Pass |
| Key information shown with an info icon (plain circled "i", Zeeshan's choice): accent, 18px, aria-hidden, at the start edge of every note, right side in Arabic | `hlp-help.spec.js` "HLB round 2: info icon…" (EN + AR, fails on 79ec3d0) + `round2-after-help-getting-started-midscroll-{en,ar}.png` | Pass |
| UI review 1: notes at body size in ink, in the shared panel | `hlp-help.spec.js` "HLB review: notes at body size…" (15px, --jc-ink) + `after-help-getting-started-{en,ar}.png` | Pass |
| UI review 3: index descriptions one line; short install title | `hlp-help.spec.js` "HLB review: index rows are one short line" (measured, EN + AR; fails on the old ledes) + `after-help-index-{en,ar}.png` | Pass |
| UI review 4: one bottom button ("Back to Commons") | `hlp-help.spec.js` rows 2/3 (`#helpAll` count 0) + "HLB review" (`.legnav a` = 1) | Pass |
| UI review 5: install phone choice is the shared tab row, a tab always selected | `ahs-install.spec.js` (`#ph-*` aria-selected; desktop → "This Device"), `hlp-help.spec.js` install tests + `after-install-{iphone,android,desktop}-{en,ar}.png` | Pass |
| UI review 6: no links in brackets mid-sentence | `hlp-help.spec.js` "HLB review" (no `(` before a link, every page) | Pass |
| UI review 7: "On this page" on 5+ section pages | `hlp-help.spec.js` "HLB review" (links = section ids) + `after-help-home-{en,ar}.png` | Pass |
| UI review 9: "applies when switched on" box removed; off page kept | `hlp-help.spec.js` rows 2/3 (`#applies` count 0) + "modules off…" tests | Pass |
| UI review 10 + 11: headings use the app's labels; no section's first line repeats its heading | `hlp-help.spec.js` "HLB review 10: no section's first line repeats its own heading" (every guide page, EN + AR; fails on origin/main's content) + "HLB review" (`#health` = "App Health & Notices", `#admins`) + `after-help-organizers-community-{en,ar}.png` | Pass |
| Round 2: index group headings in ink, larger, more space above than below | `hlp-help.spec.js` "HLB round 2: index group headings…" (EN + AR, fails on 79ec3d0) + `round2-{before,after}-help-index-{en,ar}.png` | Pass |
| Round 2: space between top-level bullets and install/notification steps; sub-bullets tight | `hlp-help.spec.js` "HLB round 2: bullet spacing…" (EN + AR, fails on 79ec3d0) + `round2-after-install-iphone-*`, `round2-after-myhome-notifications-*` | Pass |
| Round 2: section h2s findable mid-scroll (19px, thin rule above each after the first, more space above than below) | `hlp-help.spec.js` "HLB round 2: section headings…" (EN + AR, fails on 79ec3d0) + `round2-after-help-{getting-started,organizers-community,marketplace}-midscroll-{en,ar}.png` | Pass |
| Screenshots with every module on (pre-launch rule) | `docs/qa/hlb/` before (origin/main) + after, all modules on, module pages included | Pass |
| Affected specs green | Local Chromium: affected specs pass (count in the review file); design-guard OK; repo-rules OK; CI on 378c7f0 14/14 green (Chromium + WebKit) | Pass |
