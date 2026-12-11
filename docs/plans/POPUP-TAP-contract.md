# POPUP-TAP — contract
Status: written by the builder under /ship-pr step 2 (no /plan-change: a small fix from the ROADMAP's "Moved from `backlog.md` (2026-12-09)" list, first bullet)
Plan: `docs/plans/ROADMAP.md`, "Moved from `backlog.md` (2026-12-09)", first bullet; pattern copied from the Cats fix (PR #211)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The shared History / open button (`[data-popopen]`, Courts here; same kit call for Events, Pets, Cats) still works after Leaflet re-renders an open popup's content without a new `popupopen` | New spec `courts.spec.js` "the popup open button still works after Leaflet re-renders…": fails on the unfixed code (court page never opens), passes after the fix | |
| 2 | Events' "They're Out" button (`[data-report]`) still works in the same situation: one confirm, one `jc_entry_report` call, the popup shows the thank-you | New spec `event-day.spec.js` "report a neighbor: the button still works after Leaflet re-renders…": fails on the unfixed code (no report sent), passes after the fix | |
| 3 | Nothing else moved: the click is bound once per map (no stacking), and the existing Courts, Events, Event-day, Pets and Cats specs still pass | Local run of those five specs on the `mobile` project: all pass (323); CI full suite green on the PR | |
