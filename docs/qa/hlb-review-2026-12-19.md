# HLB review note — instructions as bullets, Help way back, drawings removed (2026-12-19)

Tier: **cosmetic / copy + layout** (no data, auth or schema). No reviewer agent; this note is the saved review
(`review-saved.yml`). The full Help-site UI review from the main session follows as its own round on this PR.

## What Zeeshan asked (2026-12-19)

1. "wherever you have instructions (help screens, My Home where the Notifications section is, make sure you use bullets
   and sub bullets... chunks of paragraphs with bold within it are very hard to read"
2. "remove the drawings within help"
3. "help site needs a back button or breadcrumbs ... use the info icon for things that are important to know"

## What changed

| Area | Change |
|---|---|
| Help text (`commons/help/content-*.js`) | All 13 guide pages, EN + AR: every instruction is a bullet, details/conditions are sub-bullets, at most one short lead-in line. Must-know lines moved into `note` panels. Section ids unchanged (the app's "?" anchors still land). Meaning unchanged; no new privacy promises. |
| Help renderer (`help.js`, `content.js`, `help.css`) | A list item may be `[text, [sub, …]]` → nested `ul.legul.legsub` (circle bullets, `padding-inline-start`, so Arabic indents from the right). Search reads sub-bullets. New block `["say", key]`: an app sentence (role descriptions) as plain text instead of one long bold paragraph. |
| Way back | Every Help page but the index: breadcrumb `Help › (Organizers ›) page` (links, `aria-current` on this page; `›` in EN, `‹` in AR) and the app's own top-bar back arrow (same markup and `.back` class as `nav.js jcBack`, mirrored by `app.css`) going one level up. Install page too. |
| Drawings | The install page's three SVG step drawings (iPhone / Android / Samsung), their `pic_*` strings and `.hlpfig*` CSS removed. They were inline SVG: no image files existed. `docs/qa/hlp/install-pictures-research.md` and old screenshots kept. |
| Install steps (`assets/install.js`, `strings/ahs.js`) | Each step is a head + sub-bullets ("Head\n- sub" in the string, `jcInstallItem`). Used by the install page, the sign-up "Stay in the loop" step and **My Home → Account → Notifications**. CSS in the `/* HLB lane */` block of `app.css`. |
| My Home "Save Commons as an app" (`home.js`, `home.css`) | Renders `inst_*` with `jcInstallItem`; the string rewrite is in `docs/plans/HLB-shared-changes.patch` (strings.js is protected). |

## Round 2: Help-site UI review fixes (approved by Zeeshan 2026-12-19, every module on)

| # | Finding | Fix |
|---|---|---|
| 1 | Key-info notes were the smallest, faintest text | `.hlpnote`: body size, `--jc-ink`, shared panel. Info icon: none exists (below) |
| 3 | Index descriptions ran 3–4 lines; long titles | Every lede cut to one line (spec measures one line at phone width, EN + AR); install row "Install and notifications" / "التثبيت والإشعارات"; "Home and My Home". The install page's own h1 unchanged |
| 4 | Two equal bottom buttons | "All help topics" dropped on guide and install pages (breadcrumb does that); "Back to Commons" kept |
| 5 | Phone picker looked like chips, nothing selected off-phone | The app's tab row (nav.js `jcTabsHtml`); detected phone selected; elsewhere a first "This Device" tab is selected and all three phones stay choosable |
| 6 | Links in brackets mid-sentence | Each moved to its own "See also: …" bullet (spec: no `(` before a link) |
| 7 | Long pages | "On this page" jump list on pages with 5+ top-level sections (spec checks the links = the section ids) |
| 8 | Search clear (×) | Needs `jcSearchHtml` (api.js, protected) → `docs/plans/HLB-shared-changes.md` §4 |
| 9 | "This section applies when…" box | Removed; the "isn't switched on" page and its tests kept |
| 10 | Heading repeated as bold first word | Bullets start with the content ("See every home…", "Your listings are listed here.") |
| 11 | Heading vs app label mismatch | Headings may use `{{key}}` (plain): `{{adm_h_open}}` = "App Health & Notices", `{{adm_hh_open}}`, `{{ev_tab_mine}}`, `{{mk_tab_mine}}`… so heading and text use the app's exact label |

Round 2 screenshots (all modules on): `after-help-index-{en,ar}`, `after-install-{iphone,android,desktop}-{en,ar}`,
`after-help-organizers-community-{en,ar}`, `after-help-{home,notifications,privacy}-{en,ar}` plus the module pages.
Looked at: index rows one line each; install tabs with the selected underline, "This Device" first on desktop, RTL
tab order mirrored; sub-bullets use a hollow bullet under a filled one.

**Info icon:** done in round 2b below (Zeeshan chose a plain circled "i").

## Round 2b: readability fixes (Zeeshan 2026-12-19, every module on)

What changed (`help.css`, `help.js`, and `app.css` inside the `/* HLB lane */` block only):
1. **Index group headings** ("Start here", "Sections of Commons", "Organizers"): 14px, ink colour, 28px above and
   10px below (first group 8px above), so each heading belongs to the list under it.
2. **Bullet spacing:** 14px between top-level bullets; sub-bullets stay tight (4px). Same 14px between steps on the
   install page and in My Home → Notifications / Stay in the loop (`.helplist.ahssteps`, `.install .helplist`).
3. **Section headings on long pages:** h2 is 19px with a thin `--jc-line` rule above every h2 except the first;
   20px padding above the heading text and less below, so a new section is easy to find mid-scroll.
4. **Info icon:** a plain circled "i" (18px, stroked in `--jc-accent`, `aria-hidden`), drawn in `help.js` and placed
   at the start of every note panel. Flex row, so it sits on the left in EN and on the right in AR. Help pages only;
   nothing added to `icons.js` and no `index.html` change.

Screenshots looked at (`docs/qa/hlb/round2-{before,after}-*-{en,ar}.png`; before = 79ec3d0, after = this commit):
`help-index`, `help-getting-started-midscroll`, `help-organizers-community-midscroll`, `help-marketplace-midscroll`,
`install-iphone`, `myhome-notifications`. Checked: group headings stand out with more space above than below; visible
space between top-level bullets while sub-bullets stay grouped; the rule above each h2 shows mid-scroll; the info
icon sits at the start edge in EN and AR with its text aligned beside it; nothing touches.

Tests: 4 new tests × EN/AR in `hlp-help.spec.js` (index headings, bullet/step spacing, h2 treatment, info icon
position). All 8 pass; with `help.css`, `help.js` and `app.css` stashed back to 79ec3d0 all 8 fail, so they catch
the old version. Full affected suite (`hlp-help ahs-install ahs-signup ahs-foryou push strings-parity button-case a11y
home home-v2 shell`, mobile): **276 passed, 0 failed**. `design-guard`: OK.

## Screenshots looked at (`docs/qa/hlb/`, iPhone 13, stubbed backend)

All taken with **every module on** (`jc_config_get` stubbed like `hlp-help.spec.js` ALL_ON: events, bookings, pets,
cats, community, marketplace, borrow), per Zeeshan's pre-launch rule (2026-12-19). "before-" shots are origin/main
(bbdc163) under the same config; "after-" shots are this branch. Module pages included:
`{before,after}-help-{index,events,bookings,pets,cats,community,marketplace}-{en,ar}.png`. The module-off scenarios
stay as their own tests (`hlp-help.spec.js` "modules off: their rows and search results are hidden, their page says so…").

- `before-/after-help-getting-started-{en,ar}.png`: bullets + sub-bullets render, sub-bullets indent from the left in
  EN and from the right in AR, notes in panels, breadcrumb + back arrow at top. Nothing touches.
- `before-/after-install-iphone-{en,ar}.png`, `after-install-android-{en,ar}.png`: drawing gone, Step n heads with
  sub-bullets, breadcrumb, back arrow mirrored in AR.
- `before-/after-myhome-notifications-{en,ar}.png`: Step 1/2/3 each with its actions as bullets.
- `after-help-organizers-events-{en,ar}.png`: three-part breadcrumb; first AR shot showed `›` pointing the wrong way
  (a lone generated character isn't mirrored) → fixed with `‹` under `[dir=rtl]`, re-shot, and a spec asserts it.

## Tests (Chromium `mobile` project, local)

`hlp-help strings-parity button-case a11y ahs-install ahs-signup ahs-foryou push home home-v2 shell`: **268 passed, 0 failed** (after round 2). The one-line-lede test was checked to fail on the previous ledes.
With the shared-changes patch applied: `home shell strings-parity` 62 passed. `design-guard`: OK. `repo-rules`: OK.

Specs changed, and why:
- `hlp-help.spec.js`: the {{key}} check flattens nested items and reads `say` keys; `#s-link-stops + p` → `+ .legul`
  (a list now); the six "install page picture" tests replaced by "no drawing; steps are bullets with sub-bullets;
  crumbs + back"; new tests for sub-bullets (incl. RTL indent), no long bold paragraphs, search inside sub-bullets,
  breadcrumb + back (EN + AR, separator direction, back click).
- `ahs-install.spec.js`, `ahs-signup.spec.js`, `push.spec.js`: `li` counts use direct children (`> li`) because steps
  now contain nested `li`; one assertion of the old Step 2 sentence updated to the new wording.

## Code review (code-reviewer, tier 2)

| Round | Head | Result |
|---|---|---|
| 1 | 4c25e7f (local, never pushed) | critical 0 / high 0 |
| 2 | 9aa77e8 | 0 / 0 / 0 / 0 |
| 3 | 8683e37 | critical 0 / high 0 |

| Finding | Disposition |
|---|---|
| M1: install page loaded nav.js dynamically, tabs could render before it arrived | **Fixed** in 9aa77e8: static `<script src="../../assets/nav.js">` after api.js; dynamic loader and guards removed |
| L2: Help back button had no `data-key`, so a language switch left it in the old language | **Fixed** in 9aa77e8 (`b.dataset.key = "back"`) |
| L3: two small renderers (guide pages vs install page) do similar list markup | **Accepted**: different inputs; merging them is a refactor outside this PR |
| L4: sub-bullet syntax undocumented | **Accepted as doc note**: described in content.js header comment |
| L5: one assertion matches exact wording | **Accepted**: wording is the thing under test |

## Intent check
- Round 1 on contract 7c99a628: FIX (row 14 proof weaker than Zeeshan's ask: repeated headings needed a real test).
- Contract revised (new test "HLB review 10"), round 2 on 903b638b: **PASS**.

## Evaluator
- Round 1 (final) on 9aa77e8: NOT READY. 13 FAIL rows, all from the `/shot` tool exiting 1 on any page loading api.js (unlisted `jc_active_mark` call, a main bug since MET-b); content itself fine. Fixed in 8683e37 (allow-list).
- Round 2 (final) on 8683e37: **READY**, 19/19 PASS.

## Evaluator disputes
None.

## Merge evidence
TIER: 2
EVALUATOR: READY head=8683e3707f28df12f6d2e727f7b606af841b9e89 contract=903b638b
CODE-REVIEW: critical=0 high=0 head=8683e3707f28df12f6d2e727f7b606af841b9e89
