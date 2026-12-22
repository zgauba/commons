# HLPF — Help keyboard-focus test on WebKit — contract
Status: written by the builder before any code (no /plan-change: a failing test from PR #158 (HLPC3), coordinator asked for a fix, 2026-12-22)
Plan: none. Intent: the test must reflect what Zeeshan approved for #158 ("keep top bar pinned with the breadcrumb", 2026-12-21), and keyboard focus must never hide under the pinned bar.

## Diagnosis (evidence, 2026-12-22)
`tests/e2e/specs/hlp-help.spec.js:496` "keyboard focus stepping back up…" fails 4/4 on the Mac mini WebKit at origin/main `c949d9a` (`r.same` false) and failed 1/4 on CI WebKit (run 50982982020, ar 390px: `same` true, `r.top` −2111.6 vs edge 97.3). A diagnostic probe on the mini (not committed) showed two **test** faults, no app fault:
1. **macOS WebKit does not Tab to links by default** (Safari's "Press Tab to highlight each item" is off; Option+Tab reaches links). Shift+Tab from the link went to `BODY`, so the test never focused the link it meant to. Linux WebKit (CI) tabs to links, which is why CI got `same` true.
2. **WebKit scrolls a newly focused element into view at its next rendering update, not inside `focus()`.** Right after `prev.focus()` the probe read `scrollY` 3041 / link top −2530 (unchanged); one round trip later `scrollY` 128 / link top 383, i.e. well below the bars' edge (97.8). The CI −2111 is the same read taken before that update.
So on Safari the focused link does end up below the pinned bar and breadcrumb; the test read the page too early and used a keystroke Safari doesn't use for links.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The test fails before the fix and passes after it on WebKit (Mac mini) | Mac mini, own throwaway worktree, `npx playwright test specs/hlp-help.spec.js --project=webkit --workers=2`: at `c949d9a` the 4 "keyboard focus" tests fail; at this PR's head the whole spec passes | |
| 2 | The test measures what a Safari user sees: the keystroke that moves focus to the previous link (Option+Shift+Tab on macOS WebKit, Shift+Tab elsewhere), and the focused link's position after the browser has drawn the next frame; the link must be at or below the breadcrumb's bottom edge | Diff of `hlp-help.spec.js`: no `waitForTimeout`, no retries, no skip; the pinned-bar assertions (`r.same`, `r.top >= edge − 0.5`, nudge case) are unchanged in strength | |
| 3 | Chromium still passes | One local run, project `mobile`, `specs/hlp-help.spec.js`, all pass; and CI `e2e` + `e2e-webkit` green on the PR head | |
| 3b | The Linux WebKit failure seen on CI (1 of 4, `r.top` −2111) is gone, not just missed by one green run (intent check FIX, 2026-12-22) | Two throwaway branches, never merged, each running the 4 keyboard-focus tests ×10 (40 runs) through `workflow_dispatch` on CI WebKit: `probe/hlpf-before` (origin/main test) shows failures; `probe/hlpf-after` (this PR's test) 40/40 pass. Branches deleted afterwards | |
| 4 | No app change, so the Help pages and the pinned bar (#158) are untouched | `git diff origin/main --stat` lists no file under `commons/` (so no Help screenshots needed) | |

## Help pages
No change: the app and Help text are not touched.
