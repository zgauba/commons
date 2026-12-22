# HDR — shared-file changes for Zeeshan's review

Parallel-lane rule: a lane only **adds** lines, inside its own marked block, in the protected files
(`commons/assets/nav.js`, `commons/assets/landing.js`). Anything that changes or deletes an existing line is listed
here and applied at integration.

## HDR-c (feat/hdr-c)

**Approved by Zeeshan 2026-12-21** ("yes, approve all four clean-up changes"). All four applied 2026-12-22 in the
clean-up PR (`refactor/hdr-cleanup`, contract `docs/plans/HDR-cleanup-contract.md`).

HDR-c's blocks (`/* === HDR-c start === … end === */`) **redefine by assignment** functions that already exist
above them. They work as they are; the clean-up below only removes the superseded originals.

| # | File | Existing lines to change at integration | Why |
|---|---|---|---|
| 1 | `commons/assets/nav.js` | Delete the originals of `jcBarMax`, `jcShell` and `jcTabBar`; fold the HDR-c block's `jcShellSaved` wrapper (`s.hdr = …`) into `jcShellSaved` and delete the wrapper; set `JC_BAR_MAX` use directly | The HDR-c block assigns the new versions after them (Organizer is a choosable button; 4 chosen for everyone) |
| 2 | `commons/assets/nav.js` | Rewrite the header comment (lines 1–10: "Organizer Tools is never chosen either … they choose 3, not 4") and the `JC_DEST` comment; the comment above `jcShell` ("Organizer Tools is never among them") is stale | The comments describe the old rule |
| 3 | `commons/assets/landing.js` | In `renderHub`, replace the `keys` order with `events, bookings, marketplace, borrow, pets, cats, community` and draw the Organizer tile there; delete the HDR-c wrapper at the end of the file | The wrapper redraws the tiles after the original `renderHub` has drawn them once in the old order |
| 4 | `commons/assets/nav.js` | HDR-b will also touch `nav.js` (lockup): keep the HDR-c block just before the NTB block, because NTB wraps `jcTabBar` and must wrap HDR-c's version | Load-order dependency |

| # | Status |
|---|---|
| 1 | **Applied 2026-12-22.** Originals deleted; the HDR-c versions are now the function declarations in their place. `hdr` folded into `jcShellSaved`; `jcShell` uses `JC_BAR_MAX`. `jcBarMax()` stays (returns `JC_BAR_MAX`) because `commons/home/home.js` Settings calls it |
| 2 | **Applied 2026-12-22.** Header / `JC_DEST` comment and the comment above `jcShell` rewritten to the current rule |
| 3 | **Applied 2026-12-22.** `renderHub` draws the new order and the Organizer tile itself; HDR-c wrapper deleted; HDR-b lockup wrappers unchanged |
| 4 | **Applied 2026-12-22.** The shell and tab-bar code sits where the originals were, still before the NTB block, so NTB's wrapper wraps it |
