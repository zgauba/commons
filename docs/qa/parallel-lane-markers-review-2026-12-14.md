# Parallel lane markers: review note (2026-12-14)

Tier: cosmetic (comments and trailing commas only; no behaviour change). No reviewer agent.

## What changed
- Empty marked blocks for lanes PV2, MK, R6 in: `strings.js` (EN and AR), `admin.js` (`ADM_TABS`, `VIEWS`, before boot), `admin.css`, `nav.js` (`JC_DEST`), `tests/e2e/specs/backends.js`.
- Trailing commas added after the last entry of `strings.js` EN/AR and `VIEWS`, so a lane adds lines without editing an existing one.
- `docs/plans/PARALLEL-lanes.md`: the rule (Zeeshan 2026-12-14).

## Checked
- `strings.js`, `nav.js`, `admin.js` parse (`new Function`); `backends.js` loads.
- `strings-parity.spec.js` + `admin.spec.js` + `landing.spec.js` (mobile): 90 passed.
