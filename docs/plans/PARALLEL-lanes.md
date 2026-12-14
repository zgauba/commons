# Parallel build lanes: how features share the protected files

Decided by Zeeshan, 2026-12-14. Replaces the blanket "never two build agents on the same files" rule (2026-11-06) for
feature lanes that run at the same time.

## The rule
Each lane builds in its own git worktree and branch. **Protected files** may be edited only like this:

| Edit to a protected file | Rule |
|---|---|
| **Add** new lines (keys, a tab entry, a view, functions, CSS rules, test fixtures) | Allowed, **only inside that lane's own marked block** (`/* === <ID> (<name>) additions === */`) |
| **Change or delete** an existing line, or add anywhere outside the lane's block | **Not done.** Written up in `docs/plans/<ID>-shared-changes.md`: file, location, exact before → after, why, which test proves it. Zeeshan reviews it; it is applied at integration, one lane at a time |

**Protected files:** `commons/assets/strings.js`, `commons/admin/admin.js`, `commons/admin/admin.css`,
`commons/assets/nav.js`, `commons/assets/landing.js`, `commons/assets/api.js`, `commons/assets/app.css`,
`commons/assets/tokens.css`, `tests/e2e/specs/backends.js`, `tests/e2e/specs/stub.js`, `docs/architecture.md`,
`docs/plans/ROADMAP.md`. A lane that needs a protected file without a marked block adds nothing there: it writes the
need into its shared-changes file.

**Database:** lanes write and rehearse their migrations (`/db-rehearse`, dry run only). Live applies happen at
integration, one at a time.

**Exports:** in `backends.js` a lane exports its fixtures with its own `Object.assign(module.exports, { … });` line
inside its block, never by editing the shared `module.exports` line.

## Integration (one lane at a time)
1. `git diff main -- <protected files>` shows only added lines inside the lane's block; anything else goes back to the lane.
2. Zeeshan reviews `<ID>-shared-changes.md`; the changes are applied.
3. Rebase on `main`, live migration apply (if any), full e2e suite + SQL suite, reviews saved, merge.
4. The next lane rebases on the new `main`.
5. After the last lane merges, delete the empty marker blocks.

## Lanes (2026-12-14)
| ID | Feature | Worktree branch |
|---|---|---|
| PV2 | Pets profile v2 | `feat/pv2-*` |
| MK | Marketplace | `feat/mk-*` |
| R6 | The Community | `feat/r6-*` |
| HV2 | Commons home v2 | after the three above (its main file `landing.js` is protected); mockup only until then |
