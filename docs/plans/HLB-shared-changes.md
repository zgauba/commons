# HLB — shared-file changes for review (instructions as bullets, 2026-12-19)

> **Status (2026-12-20):** §1 and §4 applied by HLF (`docs/plans/HLF-contract.md`); §2 dropped (Zeeshan 2026-12-19: "?" goes straight to the Help section, no pop-up).

Lane rule (CLAUDE.md §11): this lane only **added** lines in protected files (one `/* HLB lane */` block at the end of
`commons/assets/app.css`). Changes to **existing** lines in protected files are listed here for Zeeshan's review and
applied at integration. The patch is `docs/plans/HLB-shared-changes.patch` (`git apply --check` passes on this branch).

## 1. In the patch: My Home → Account → "Save Commons as an app" steps

`commons/home/home.js` (not protected, already on this branch) now renders these keys with `jcInstallItem`, which turns
`"Head\n- sub\n- sub"` into a bullet with sub-bullets. Until the patch lands, the old one-line strings render exactly
as today (no `\n- ` → no sub-list), so the branch is safe without it.

| File | Before → after | Why |
|---|---|---|
| `commons/assets/strings.js` `inst_iphone` (EN + AR) | "**iPhone:** open commons.ae in Safari, tap **Share**, then **Add to Home Screen**." → "**iPhone**" + sub-bullets: Open commons.ae in Safari. / Tap **Share**. / Tap **Add to Home Screen**. | One action per bullet (Zeeshan 2026-12-19) |
| `commons/assets/strings.js` `inst_android` (EN + AR) | "**Android:** open commons.ae in Chrome, tap the **⋮** menu, then **Install app** or **Add to Home screen**." → "**Android**" + sub-bullets: Open commons.ae in Chrome. / Tap the **⋮** menu. / Tap **Install app** or **Add to Home screen**. | Same |
| `commons/assets/strings.js` `inst_reset` (EN + AR) | one 3-sentence paragraph → "**Forgot your password?** On iPhone, reset links open in Safari, not the app." + sub-bullets: Ask for the reset in Safari. / Set the new password there. / Then sign in inside the app. | Same |

## 2. Not in the patch: the "?" help panels (inventory, needs a decision)

The "?" panels (`jcHelp` in `commons/assets/nav.js`, text `help_<key>_1…n`) already render as one bullet per key,
but several bullets are 2–4 sentences with bold names inside — the pattern Zeeshan called hard to read. Fixing them
properly needs sub-bullet support in `jcHelp` (nav.js, protected: an existing function body changes) plus rewritten
keys in `strings.js` (protected) and `strings/r6.js`. Too big to do blind as a patch; proposed as its own small change.

| Panel (keys) | File | Long bullets with bold inside |
|---|---|---|
| `help_event_*` | strings.js | `_2` (List / Use Where I Am / By House Number), `_4` (event night + They're Out of Treats) |
| `help_home_*` | strings.js | short already; `_4` makes a storage statement ("never your phone") — review against the PII-only-when-necessary rule |
| `help_join_*` | strings.js | `_2` (email, password, name + who sees it) |
| `help_reset_*` | strings.js | `_1`, `_2` |
| `help_courts_*` | strings.js | `_3` (My Bookings, Private, Past), `_6` (nearest + Use Where I Am) |
| `help_court_*` | strings.js | `_1` (four colours in one line), `_2` |
| `help_admin_*` | strings.js | `_2`, `_5`, `_6` |
| `help_pets_*` | strings.js | `_3` (Report Seeing + Seen … Out on Their Own?), `_4` |
| `help_pet_*` | strings.js | `_1` (3 sentences) |
| `help_cats_*` | strings.js | `_2` (residents / volunteers / coordinators in one bullet) |
| `help_community_*` | strings/r6.js | check after the jcHelp change |
| `forgot_standalone` | strings.js | one 3-step paragraph (shown on the reset screen inside the app) |

Proposed shape when approved: `jcHelp` uses `jcInstallItem`-style parsing (`"Head\n- sub"`), then each long key
becomes a short head + sub-bullets, EN and AR together; `help_*` specs that assert whole strings updated.

## 3. Not changed: role descriptions

`adm_ad_can_*` (strings/admin.js) are single sentences listing what a role can do. On the Help organizers page they
now render as plain text (`["say", key]`, not bold). Splitting them into bullets would change the Admins screen too;
left as is.

## 4. Not in the patch: a clear (×) button on the search field (UI review item 8)

`jcSearchHtml` (`commons/assets/api.js`, protected) draws only the input; it has no clear control, and every module
search uses it. Proposed: `jcSearchHtml` adds a `button.jcsearch-x` (aria-label from a new `search_clear` string,
hidden while empty) plus one shared wire function that clears the field and fires `input`; CSS in `app.css` next to
`.jcsearch`. Not done in this lane because it changes an existing function body in a protected file and every
module's search with it.

## 5. Superseded (round 2b): info icon

Done without a shared change: the circled "i" is drawn in `commons/help/help.js` (Help pages only), so
nothing goes into `icons.js` or any `index.html`. The original note is kept below for history.

### Original note: info icon on key-information notes (UI review item 1)

No info icon exists anywhere in the repo: `JC_ICONS` (`assets/icons.js`) has events, bookings, pets, cats,
marketplace, borrow, mark, house, tools and community; the only other inline SVGs are chevrons and a check. Per the
instruction, not invented. Notes now render at body size in ink inside the shared panel. Adding one means a new
`info` entry in `JC_ICONS` (protected? `icons.js` is not on the list, but it is the shared icon set) plus loading
`icons.js` on the Help pages, which needs a `<script>` line in every `commons/help/**/index.html` (off-limits to this
lane while the other PR edits them).

## 6. Not a protected-file change, noted for the reviewer: nav.js on the install page

The install page's phone choice now uses the shared tab row (`jcTabsHtml` / `jcTabPanel` / `jcTabsWire` from
`nav.js`). `nav.js` isn't in `help/install/index.html` and that file is off-limits, so `install/page.js` loads it
once at start-up (same origin, allowed by the page's CSP). When the index.html PR lands, a plain `<script>` line can
replace the loader.
