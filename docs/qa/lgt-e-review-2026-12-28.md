# LGT-e review: light mode goes on (2026-12-28)
Contract: `docs/plans/LGT-e-contract.md`. PR zgauba/commons#245. Not merged before Zeeshan's "accept" (row 1).

## What changed
- `assets/theme.js`: the switch is on. It also sets the page's `color-scheme` tag and tells the page when the mode changes.
- All 29 pages say they handle light and dark. The 404 page follows the phone by its own few lines, because it allows no scripts.
- The front door's picture and the setting's marked choice follow a mode change while the page is open.
- Help ("The app", English and Arabic), `brand.md`, `design.md`, `architecture.md`, ROADMAP.

## Tests run here (once, affected files only)
Chromium, 2 workers, the 12 affected files: 452 passed, 1 failed. The failure was the new Help test using the wrong name for the search box; fixed, and that test passes. The full suite runs on GitHub.

## Pictures looked at
`docs/qa/lgt-e/404-and-help.jpg`: the 404 page and the new Help lines, dark and light, English and Arabic. The Arabic names had quote marks no other Help line has; removed after the picture. Every other screen is in `docs/qa/lgt/` and `docs/qa/lgt-d/`.

## Community colours (row 8a)
Read-only look at the live settings of `jubail` and `e2e`, 2026-12-28: neither sets its own colours.

## Outdated wording (row 8b)
A search of the docs and the app for "dark only", "light mode is off" and similar finds no line that says light mode is off.
