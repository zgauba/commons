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

**Info icon: not done.** No info icon exists in the repo (`JC_ICONS` has events, bookings, pets, cats, marketplace,
borrow, mark, house, tools, community; no other "i" drawing anywhere). Per the instruction, not invented. Notes still
render in the existing `.panel` style.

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

`hlp-help strings-parity button-case a11y ahs-install ahs-signup ahs-foryou push home home-v2 shell`: **266 passed, 0 failed**.
With the shared-changes patch applied: `home shell strings-parity` 62 passed. `design-guard`: OK. `repo-rules`: OK.

Specs changed, and why:
- `hlp-help.spec.js`: the {{key}} check flattens nested items and reads `say` keys; `#s-link-stops + p` → `+ .legul`
  (a list now); the six "install page picture" tests replaced by "no drawing; steps are bullets with sub-bullets;
  crumbs + back"; new tests for sub-bullets (incl. RTL indent), no long bold paragraphs, search inside sub-bullets,
  breadcrumb + back (EN + AR, separator direction, back click).
- `ahs-install.spec.js`, `ahs-signup.spec.js`, `push.spec.js`: `li` counts use direct children (`> li`) because steps
  now contain nested `li`; one assertion of the old Step 2 sentence updated to the new wording.
