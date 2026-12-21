# HLPC2 — contract
Status: agreed 2026-12-21 (Claude; intent check)
Plan: none (small change asked for in session, 2026-12-21; recorded in ROADMAP R7 as "Help: the breadcrumb stays pinned under the top bar", #157)
Ask (Zeeshan 2026-12-21): "When the help opens to the anchored part of the page... we should make the breadcrumb be a floating element", confirmed as the breadcrumb pinned just under the top bar while the page scrolls, on every Help page ("Yes you understood the floating breadcrumb currectly…"); then, asked whether the top bar scrolls away or stays: "keep top bar pinned with the breadcrumb".

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On a Help page the top bar (home link, language button) and the breadcrumb ("Help › Organizers › Run an event") both stay pinned while the page scrolls, the breadcrumb directly under the top bar, on every Help page, EN and AR, at 320 and 390 px; text scrolls under them | `hlp-help.spec.js` "Help top bar and breadcrumb stay pinned…" ×4 (bar at y≈0, breadcrumb top = bar bottom within 1.5px, after opening at a section and after scrolling further; each is what sits at its own middle) + screenshots `docs/qa/hlp-crumbs/{en,ar}-{320,390}.png` | |
| 2 | When Help opens at a section (from a ? button), the "On this page" jump list and keyboard focus, the section heading lands just below the bar and breadcrumb, also after switching language | `hlp-help.spec.js` pinned test (heading below the breadcrumb) + "after switching language, a jump from On this page still lands below it" ×4 | |
| 3 | You can still tap back up a level from the pinned breadcrumb: after scrolling, tapping its nearest parent link opens the parent page, EN and AR | `hlp-help.spec.js` "tapping a pinned link goes up a level" ×4 | |
| 4 | Nothing else in Help breaks | `hlp-help`, `help`, `hlf-help`, `hlp-links` specs pass (mobile) + design guard OK | |
| 5 | Help pages: none describe the top bar or breadcrumb behaviour, so no Help text change | grep of `commons/help/content*.js` and `commons/assets/strings/hlp.js` finds no page text about a pinned or floating bar | |
