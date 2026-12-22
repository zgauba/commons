# HLPF review — 2026-12-22

Change: `tests/e2e/specs/hlp-help.spec.js` "Help breadcrumb: keyboard focus stepping back up stops below the bar and
breadcrumb" (from #158 HLPC3) now presses the key a Safari user presses to reach the previous link and reads the
link's position after WebKit has scrolled. **Test bug, not an app bug.** No app change. Contract
`docs/plans/HLPF-contract.md` (intent check FIX on 8c99597d → PASS on c6d171ac). PR zgauba/commons#170.

Tier: **2 (screen logic: test logic)**. Reviewer: `code-reviewer` at 178ff3c: 0 Critical / 0 High.

## Diagnosis
- **macOS WebKit:** 4/4 failed at origin/main `c949d9a` with `r.same` false. Shift+Tab from a link went to `BODY`:
  macOS WebKit, like Safari with its default setting, doesn't Tab to links (Option+Tab does). Linux WebKit does.
- **Linux WebKit (CI run 50982982020, ar 390):** `same` true, `r.top` −2111.6. A timing probe (CI run 51021638175)
  recorded the previous link's top at its `focus` event and at the next two frames: ar 390 **−2112** → 383 → 383.
  WebKit scrolls a focused element into view at its next rendering update, so the failing read was taken before it.
  Linux Chromium is already at 383 at the `focus` event. The same probe on the Mac mini WebKit gives −2530 … −2042 → 383.
- So on Safari the focused link does end up below the pinned bar and breadcrumb (383 against an edge of 98): no app fix.

## Fix
- Key: `Alt+Shift+Tab` on WebKit on macOS, `Shift+Tab` everywhere else (on Linux WebKit, Alt would turn tab-to-links off).
- Read after two `requestAnimationFrame` callbacks: tied to the rendering update, not a time delay.
- Assertions unchanged: `r.same`, `r.top >= edge − 0.5`, the nudge case.

## Findings
| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Minor (not a finding per reviewer) | The macOS-WebKit key rule is inline; pull it into a shared helper if a second spec needs it | Accepted: one use today |

## Tests
| Run | Head | Result |
|---|---|---|
| Mac mini WebKit, `-g "keyboard focus"` (before) | c949d9a | 4 failed |
| Mac mini WebKit, `specs/hlp-help.spec.js` (after) | 178ff3c | 121 passed |
| Local Chromium `mobile`, `specs/hlp-help.spec.js` | 178ff3c | 121 passed |
| CI run 51021790956 (full suite, PR #170) | 178ff3c | all green: e2e 856 + 855 passed; e2e-webkit 571 + 570 + 565 passed (5 skipped) |
| CI probe ×10, origin/main test (`probe/hlpf-before`, run 51019124015) | throwaway | 40/40 WebKit passes: the Linux failure did not reproduce in 40 runs |
| CI probe ×10, this test (`probe/hlpf-after`, run 51019130632) | throwaway | 40/40 WebKit passes |
| CI timing probe (`probe/hlpf-mech`, run 51021638175) | throwaway off 178ff3c | see Diagnosis; row 3b re-agreed to this proof (contract) |

Probe branches were deleted after the runs.

## Plan conformance
No plan: test-only fix of a failing WebKit test; contract `docs/plans/HLPF-contract.md`.

## Help pages
No change (nothing under `commons/`), so no EN/AR 320 px screenshots were needed.

## Zeeshan's decision (2026-12-22)

Zeeshan approved the row 3b proof swap (×10 repeat → CI timing probe) and the as-added intent FIX on contract 8c99597d by typing "merge zgauba/commons#170" after both were put to him. The evaluator's row 1 mini re-run was cut off by the Mac mini dropping off the network; row 1 rests on the builder's mini runs (4 failed before at c949d9a, 121 passed after at 178ff3c) and green CI.
