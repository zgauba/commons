# HLPC — contract
Status: agreed 2026-12-21 (Claude; intent check)
Plan: none (small change asked for in session, 2026-12-21; recorded in ROADMAP R7 as "Help: the breadcrumb stays pinned under the top bar", #157)
Ask (Zeeshan 2026-12-21): "When the help opens to the anchored part of the page... we should make the breadcrumb be a floating element", confirmed as: the breadcrumb stays pinned at the top while the page scrolls, on every Help page.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On a Help page the breadcrumb ("Help › Organizers › Run an event") stays pinned at the top of the screen while the page scrolls, on every Help page, EN and AR, at 320 and 390 px; text scrolls under it | `hlp-help.spec.js` "Help breadcrumb stays pinned…" ×4 (breadcrumb at y≈0 after opening at a section and after scrolling further; it is what sits at its own middle) + screenshots `docs/qa/hlp-crumbs/{en,ar}-{320,390}.png` | |
| 2 | When Help opens at a section (from a ? button), the "On this page" jump list and keyboard focus, the section heading lands just below the breadcrumb, also after switching language | `hlp-help.spec.js` pinned test (heading below the bar) + "after switching language, a jump from On this page still lands below it" ×4 | |
| 3 | Nothing else in Help breaks | `hlp-help`, `help`, `hlf-help`, `hlp-links` specs pass (mobile) + design guard OK | |
| 4 | Help pages: none describe the breadcrumb, so no Help text change | grep of `commons/help/content*.js` for "breadcrumb" finds nothing | |
