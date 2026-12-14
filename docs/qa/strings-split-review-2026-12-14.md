# strings.js split: review (2026-12-14)

Tier: screen logic (every page's script loading changes). code-reviewer agent, static read: **APPROVE, 0 critical / 0 high / 0 medium / 3 low** (reviewed at base `b68fcc9`, uncommitted diff).

## What changed
- `commons/assets/strings.js` (3,464 lines) → core (779 lines) + packs `commons/assets/strings/{events,bookings,pets,cats,admin}.js`, lines moved verbatim by key prefix; empty lane packs `pv2.js`, `mk.js`, `r6.js` (`docs/plans/PARALLEL-lanes.md`).
- The 8 pages that load strings load the 8 packs right after `strings.js`, same order.
- Specs: `tests/e2e/specs/strings-load.js` (reads the list from `commons/index.html`); `strings-parity.spec.js` loads all packs and adds three guards (same packs on every page in the same order; every pack file loaded; no key in two files); `button-case.spec.js` loads via the helper.

## Proof
- Equivalence: a Node script loaded main's `strings.js` and the new core + packs: EN 1,930 and AR 1,930 keys, every value identical; `jcT` / `jcFmt` / `jcSetLang` / `jcLang` present.
- The page guard bites: with `strings/mk.js` removed from `pets/index.html` it failed on `pets/index.html`; restored.
- Full e2e suite (mobile project) and CI: see the PR.

## Findings and disposition
| # | Severity | Finding | Disposition |
|---|---|---|---|
| L1 | low | During a deploy a page could briefly load before a new pack exists → raw keys for that module until the next load (same class of hazard as before; ~1 minute; visible) | Accepted |
| L2 | low | Nothing stopped a key being defined in two files (the later pack silently wins), a real risk once three lanes add keys | **Fixed:** new test "no key is defined in two strings files" |
| L3 | low | Comments moved with the next key's pack; not audited line by line | Accepted: values proven identical, readability only |

Load order checked by the reviewer: only `map.js` loads before `strings.js`, and it calls `jcT` only inside functions; the only top-level `jcT` use is `jcSetLang(jcLang())` in page scripts, all after the packs. CI coverage: repo-rules R8 and affected-specs cover `commons/assets/strings/*.js`; design-guard reads CSS only.
