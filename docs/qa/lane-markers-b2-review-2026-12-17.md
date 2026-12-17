# Lane markers, batch 2: review note (2026-12-17)

Tier: cosmetic / no behaviour change (no reviewer agent, per `/ship-pr` step 1b).

What changed:
- Empty string packs `commons/assets/strings/ahs.js` and `h26.js`, loaded by every page right after `strings/wp.js` (10 HTML files).
- Empty marker blocks: AHS in `commons/assets/landing.js` (top level, before the start-up code), `commons/assets/app.css` (end),
  `tests/e2e/specs/stub.js` (before the exports line), `tests/e2e/specs/backends.js` (after the exports line); H26 in `backends.js`.
- `docs/plans/PARALLEL-lanes.md`: batch-2 lanes table (AHS, H26 with reserved migration `20261217120000`, R8F).
- `docs/plans/ROADMAP.md`: the Codes-section item moves to first-after-launch (second admin invited at launch); new entry for
  splitting `commons/admin/admin.js`.

Checks run locally: `repo-rules` OK (R1–R9), `design-guard` OK, `tests/ci` unit tests pass except
`affected-specs.test.mjs`, which fails identically on `origin/main` (1bc02cd): pre-existing, not touched here.
Screenshots: none needed (comments and empty objects only); e2e runs in CI.
