# ADS: split `commons/admin/admin.js` into one file per section: contract

Asked by Zeeshan 2026-12-17 ("we had split the strings but not the admin"); "go" 2026-12-18. Plan of record: ROADMAP
"Split `commons/admin/admin.js` into one file per section". Lane ADS, batch 4 (`docs/plans/PARALLEL-lanes.md`).
Tier: screen logic (app JS moves, nothing is meant to change). App only: no migration, no string, no CSS.

## Approach

Same as the strings split (#51): plain scripts, loaded in order by `admin/index.html`. `admin.js` is not an IIFE (globals
and function declarations at top level, no `"use strict"`), so cutting it into contiguous pieces at top-level boundaries
keeps scope and order identical: a classic script's top-level `var` / `function` / `let` land on the same global scope
whichever file they are in. The one trap (a function declaration is hoisted only within its own file) is why `admin.js`
keeps the start-up code (`paint`, the language-button handler, `jcState().then(...)`) and loads **last**; a piece
that ran code at load time using a function declared in a later piece would fail. It did once: `ADM_TABS` (core) holds
references to the panel builders (`admEventsHtml` ...), so the state, App health and home-panel code are one file, `core.js`. The courts and pets builders still sit in later
files, so the two `ADM_TABS` entries for them become `html: function(){ return admCourtsHtml(); }` (and pets): the only
code change, two lines, applied to the old text by the proof script before it compares. Everything else is moved bytes.
**Accepted by Zeeshan 2026-12-19** ("accept the two line tab list change").

Files are `admin/<section>.js`, the names `tests/ci/affected-specs.mjs` already expects (`ADMIN_SECTIONS`), so a change
to one section runs only that section's specs. Pieces are contiguous (the proof needs the original order); where a
section's functions are interleaved with another's the piece is named for the bulk and noted in its header, or left
off the map (`names`, `rows`, `eventadmins`, `core`, `views`, `modules`), which makes a change there run all admin specs.

Each new file starts with one header comment line (`/* admin/<name>.js: ... */`); the proof strips exactly that line.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The new files joined in load order, minus their one header line each, equal the old `admin.js` byte for byte (apart from the two `ADM_TABS` lines above) | `node tests/ci/admin-split-proof.mjs --against origin/main` prints `IDENTICAL` and the sha256 of the old file | |
| 2 | `admin/index.html` loads every new file once, in that order, `admin.js` (start-up) last | the same script reads the order from `index.html`; `grep -c` of script tags | |
| 3 | No behaviour change: the full suite (both Playwright projects, `mobile` and `webkit`, as `playwright.config.js` defines it) passes as on main | the affected admin specs first, then `cd tests/e2e && npx playwright test --project=mobile` locally; CI checks `e2e` (Chromium, all shards) and `e2e-webkit` (WebKit, all shards) green on the PR head, counts recorded | |
| 4 | Gates know the new files: affected-specs picks the section's specs; repo-rules and design-guard stay green | `node --test tests/ci/*.test.mjs`; `bash .claude/verify.sh` or the CI checks | |
| 5 | No edit to any protected file (the list in `docs/plans/PARALLEL-lanes.md`) other than `admin.js` / `admin/index.html`, except one added ROADMAP line (the affected-specs follow-up Zeeshan asked to record, 2026-12-19: "yes") | `git diff --stat origin/main...HEAD -- commons/assets/strings.js commons/assets/strings/events.js commons/assets/strings/bookings.js commons/assets/strings/pets.js commons/assets/strings/cats.js commons/assets/strings/admin.js commons/admin/admin.css commons/assets/nav.js commons/assets/landing.js commons/assets/api.js commons/assets/app.css commons/assets/tokens.css tests/e2e/specs/backends.js tests/e2e/specs/stub.js docs/architecture.md` is empty, and `git diff origin/main...HEAD -- docs/plans/ROADMAP.md` is that one added line | |
| 6 | Review saved | `docs/qa/ads-review-2026-12-18.md` (code-reviewer findings + disposition) | |
| 7 | Every section the ROADMAP names has a named home: Events organizer tools → `events.js` (editor, sign-ups, banner), `rows.js` (row actions), `eventadmins.js` (event admins), home panel `admEventsHtml` in `core.js`; Households → `households.js`; Codes → `codes.js` (`admCodesHtml`, loaded right after `core.js`); Modules → `modules.js`; Pets → `pets.js`; Courts → `courts.js`; Admins → `admins.js`; Info → `info.js`; App health → `core.js`; **Cats → none**: the old `admin.js` has no Cats section (only the `cats` / `cats_vol` role names in `INVITE_ROLES` / `AD_CATS`, kept in `core.js`); Cats admin lives in `commons/cats/` | `grep -n "^function admCodesHtml\|^function admPetsHtml\|^function admCourtsHtml\|^function admEventsHtml" commons/admin/*.js` and each file's header line match this list; `git show origin/main:commons/admin/admin.js | grep -ciE "jc_cat|admCat"` = 0 | Pass |

## Out of scope

Any refactor, rename, dead-code removal or cleanup inside the moved code; splitting the `VIEWS` object (one literal,
kept whole in `views.js`); any change to `admin.css` or the admin strings packs.
