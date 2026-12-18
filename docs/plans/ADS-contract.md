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
that ran code at load time using a function declared in a later piece would fail, and the suite would show it.

Files are `admin/<section>.js`, the names `tests/ci/affected-specs.mjs` already expects (`ADMIN_SECTIONS`), so a change
to one section runs only that section's specs. Pieces are contiguous (the proof needs the original order); where a
section's functions are interleaved with another's the piece is named for the bulk and noted in its header, or left
off the map (`names`, `rows`, `eventadmins`, `home`, `core`, `views`), which makes a change there run all admin specs.

Each new file starts with one header comment line (`/* admin/<name>.js: ... */`); the proof strips exactly that line.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The new files joined in load order, minus their one header line each, equal the old `admin.js` byte for byte | `node tests/ci/admin-split-proof.mjs --against origin/main` prints `IDENTICAL` and the sha256 of the old file | |
| 2 | `admin/index.html` loads every new file once, in that order, `admin.js` (start-up) last | the same script reads the order from `index.html`; `grep -c` of script tags | |
| 3 | No behaviour change: the full mobile suite passes as on main | `cd tests/e2e && npx playwright test --project=mobile`: counts recorded; the affected admin specs first | |
| 4 | Gates know the new files: affected-specs picks the section's specs; repo-rules and design-guard stay green | `node --test tests/ci/*.test.mjs`; `bash .claude/verify.sh` or the CI checks | |
| 5 | No edit to any protected file other than `admin.js` / `admin/index.html` | `git diff --stat origin/main -- commons/assets docs/architecture.md docs/plans/ROADMAP.md` is empty | |
| 6 | Review saved | `docs/qa/ads-review-2026-12-18.md` (code-reviewer findings + disposition) | |

## Out of scope

Any refactor, rename, dead-code removal or cleanup inside the moved code; splitting the `VIEWS` object (one literal,
kept whole in `views.js`); any change to `admin.css` or the admin strings packs.
