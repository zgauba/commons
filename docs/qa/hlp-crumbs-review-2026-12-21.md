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

## Round 1 (superseded): breadcrumb only, pinned at y=0 (d9058b4, d44e562)
Zeeshan then said "keep top bar pinned with the breadcrumb" (2026-12-21): the top bar stays pinned too and the breadcrumb sits directly under it. The design below was reworked (see "Round 2"); the contract is `docs/plans/HLPC3-contract.md`.

## Code review (`code-reviewer`, d9058b4): 0 Critical / 0 High

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | MEDIUM | Height measured once at load; a language switch or resize can change it (two-line Arabic) | Fixed: `pinCrumbs()` runs at the end of every draw and on resize; new test "after switching language, a jump from On this page still lands below it" ×4 |
| 2 | LOW | Keyboard focus can land under the bar | Fixed: `html{scroll-padding-top}` replaces the per-heading `scroll-margin-top`, so focus, #links and the jump list all stop below it |
| 3 | LOW | Line and background show before any scrolling | Accepted: deliberate; looked at on the Pets page at rest |
| 4 | LOW | Only one page tested; the language-switch case untested | Partly fixed: language-switch test added. The rule is shared CSS on every Help page, so one long page stands for all |

After fixes: Help specs 129/129 mobile; design guard OK. The new language-switch test is a guard: whether it fails on the measure-once code depends on the title wrapping at that width.


## Round 2: top bar + breadcrumb both pinned (Zeeshan 2026-12-21: "keep top bar pinned with the breadcrumb")

What changed: `.topbar` is `position:sticky` on every Help page (help.css); the breadcrumb sticks directly under it (`--hlp-bar-h`); `scroll-padding-top` = bar + breadcrumb heights. The measuring moved to `content.js` `jcHelpPin()` (called by `help.js` and `install/page.js`: the install page draws its own breadcrumb and does not load `help.js`), re-measured on every draw, resize and `fonts.ready`. Tests: pinned test now checks the bar at y≈0 and the breadcrumb directly under it; new "tapping a pinned link goes up a level" ×4; new all-15-pages test ×2 languages (30). Screenshots `docs/qa/hlp-crumbs/` retaken (bar + breadcrumb). Help text: none describes the bar (grep).
Negative control: with the bar `position:static`, the pinned test fails ×4.
Intent check on HLPC3 (first committed): PASS (an earlier FIX on the y=0 reading, then a FIX for "every page" proved on one page, both resolved).
Tests: `hlp-help`, `help`, `hlf-help`, `hlp-links`: 166/166 mobile (Chromium); design guard OK.

## Code review round 2 (`code-reviewer`, d27fd0f): 0 Critical / 0 High

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | LOW | `.topbar` keeps app.css `margin-bottom:16px`, so on the Help home (no breadcrumb) text could show through a 16px gap under the bar | Not an issue: the help.css rule is `margin:0 -18px` (shorthand), which sets margin-bottom to 0 and loads after app.css; the all-pages test asserts the breadcrumb offset equals the bar height within 1.5px |

## Evaluator round 2 (final, head 0f6d5f4): NOT READY, fixed
Row 2 FAIL: "keyboard focus" was not exercised and "just below" had no upper bound for opening at a section. Fixed in the tests: a keyboard-focus test ×4 (Shift+Tab back to a hidden link, plus the smallest-scroll nudge; negative control: without `scroll-padding-top` it fails ×4) and a 40px bound in the pinned test; contract row 2 proof extended (`Re-agreed … (self)`, tighter). "no intent check" FAIL: the earlier PASS runs named session cecccbbe, which the recorder does not take; re-run in this session, PASS recorded for contract 68cb3b90. Help specs after the fix: 170/170 mobile.

## Round 3: merged with main (HDR-b header), evaluator final (head dbc9a07)
`origin/main` merged in (20a9bba): HDR-b's lockup header now on every Help page. One conflict, in `hlp-help.spec.js` (HDR-c row-11 test vs the HLPC3 tests): both kept. The pinned offset is the bar's measured height (`jcHelpPin`), and Help draws the lockup synchronously before measuring, so the new header needs no change. Screenshots `docs/qa/hlp-crumbs/` re-shot with the lockup (dbc9a07) and looked at: bar on top, breadcrumb directly under it, EN and AR. `hlp-help.spec.js` 121/121 mobile after the merge.
Code review: the PR's own `commons/` diff against main is content-identical to the one reviewed at d27fd0f (0 Critical / 0 High); no new code-reviewer run.
Evaluator round 3 (final, head dbc9a07, contract 0eb98896): READY, 5 PASS / 0 FAIL / 0 HUMAN. Help specs 171/171 mobile; design guard OK.

## Merge evidence
TIER: 2
EVALUATOR: READY head=dbc9a070a7b7b27d8907fb26f843a7ac810bbb88 contract=0eb98896
CODE-REVIEW: critical=0 high=0 head=dbc9a070a7b7b27d8907fb26f843a7ac810bbb88
