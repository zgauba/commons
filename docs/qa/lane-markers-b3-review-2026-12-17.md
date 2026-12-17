# Lane markers, batch 3: review note (2026-12-17)

Tier: cosmetic / no behaviour change (no reviewer agent, per `/ship-pr` step 1b), plus one test fix.

What changed:
- Empty string packs `commons/assets/strings/met.js` and `inb.js`, loaded by every page right after `strings/ret.js` (11 HTML files).
- Empty marker blocks: MET in `commons/assets/api.js` (end), `commons/admin/admin.js` (before the start-up code),
  `tests/e2e/specs/stub.js`; INB in `api.js`, `commons/assets/landing.js` (after the AHS block), `commons/assets/app.css`
  (end), `stub.js`, `tests/e2e/specs/backends.js`. The empty batch-2 AHS blocks in `stub.js` and `backends.js` are
  removed (the AHS blocks that hold code stay).
- `docs/plans/PARALLEL-lanes.md`: batch-3 lanes table (MET-b, INB with reserved migration `20261218120000`).
- **Fix:** `commons/help/install/index.html` (added by AHS #98) never loaded `strings/ret.js` (RET #105 added the pack to
  the pages it knew). No visible effect (the install page uses no RET string). `strings-parity.spec.js` missed it because
  `tests/e2e/specs/strings-load.js` matched only one `../`; it now matches any depth.

Checks run locally (mobile project): `strings-parity`, `home-v2`, `fym`: 45 passed. Proof the test fix bites: with the
install page's `ret.js` line removed, `strings-parity` fails at `help/install/index.html` (1 failed, 7 passed); restored, passes.
Screenshots: none needed (comments and empty objects only); full e2e runs in CI.
