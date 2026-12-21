# Help pinned breadcrumb — review note, 2026-12-21

Ask (Zeeshan 2026-12-21): "When the help opens to the anchored part of the page... we should make the breadcrumb be a
floating element", confirmed as: the breadcrumb stays pinned at the top while the page scrolls, on every Help page.

What changed:
- `commons/help/help.css`: `.hlpcrumbs` is `position:sticky; top:0`, page-coloured, full width, a thin line below.
  Section headings and jump-list targets get `scroll-margin-top` so an anchored section stops below the breadcrumb.
- `commons/help/help.js`: after rendering, sets `--hlp-crumbs-h` to the breadcrumb's real height (+8px), so the stop
  point holds when the breadcrumb wraps to two lines (long Arabic titles at 320px). Falls back to 64px.

Help pages: none describe the breadcrumb, so no Help text change.

Screenshots looked at (`docs/qa/hlp-crumbs/`): EN and AR at 320 and 390 px, opened at `organizers/events/#event-night`
and scrolled further: breadcrumb pinned at the top, heading fully below it, text scrolls under it. Also the Pets page
at rest (not in the folder): breadcrumb and line sit under the top bar as before.

Tests: new `hlp-help.spec.js` "Help breadcrumb stays pinned…" ×4 (EN/AR × 320/390): opened at the section, breadcrumb at
y≈0, heading below it, still pinned after scrolling, the breadcrumb is what sits at its own middle (nothing on top).
Fails on `main` (no sticky: the breadcrumb scrolls off). Help specs (`hlp-help`, `help`, `hlf-help`, `hlp-links`):
125/125 mobile. Design guard: OK.

## Code review (`code-reviewer`, d9058b4): 0 Critical / 0 High

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | MEDIUM | Height measured once at load; a language switch or resize can change it (two-line Arabic) | Fixed: `pinCrumbs()` runs at the end of every draw and on resize; new test "after switching language, a jump from On this page still lands below it" ×4 |
| 2 | LOW | Keyboard focus can land under the bar | Fixed: `html{scroll-padding-top}` replaces the per-heading `scroll-margin-top`, so focus, #links and the jump list all stop below it |
| 3 | LOW | Line and background show before any scrolling | Accepted: deliberate; looked at on the Pets page at rest |
| 4 | LOW | Only one page tested; the language-switch case untested | Partly fixed: language-switch test added. The rule is shared CSS on every Help page, so one long page stands for all |

After fixes: Help specs 129/129 mobile; design guard OK. The new language-switch test is a guard: whether it fails on the measure-once code depends on the title wrapping at that width.
