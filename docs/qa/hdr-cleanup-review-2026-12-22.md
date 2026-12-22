# HDR clean-up — review (2026-12-22)

Scope: PR zgauba/commons#166, branch `refactor/hdr-cleanup`. Applies the four HDR-c entries in
`docs/plans/HDR-shared-changes.md` (approved by Zeeshan 2026-12-21: "yes, approve all four clean-up changes").
Files: `commons/assets/nav.js`, `commons/assets/landing.js`, `docs/plans/HDR-shared-changes.md`,
`docs/plans/HDR-cleanup-contract.md`. Tier 2 (screen logic, pure refactor). Reviewer: `code-reviewer` (head 746e60a).
Intent check: PASS, contract=148dce5c, session c33b1505.

## Tests

| Run | Where | Specs | Result |
|---|---|---|---|
| 1 | MacBook, Chromium (`mobile`) | home-v2, shell, landing, hdr-lockup, ntb-bell, ntb-card, ntb-header, ntb2 | 183 passed |
| 1 | Mac mini, WebKit (`--workers=2`) | same | 183 passed |
| CI | GitHub Actions | full suite | see Evaluator |

No file under `tests/` changed. `node --check` passes on both JS files.

## Findings

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | LOW | `commons/home/home.js:489` comment says "(nav.js HDR-c)" though nav.js no longer has an HDR-c block | Accepted: reads as a historical tag naming the change; home.js is outside the approved four entries |

Behaviour parity (reviewer, static read): no load-time call to the redefined functions between the old declarations
and the old reassignment point; NTB (`var ntbTabBarCore = jcTabBar`) and the HDR-b wrappers still wrap the final
versions; `hdr: s.hdr === 1` equals the old wrapper; `renderHub` now draws tiles before `loadForYou` /
`renderForYou` / `jcTabBar` / `renderRoleNotes`, none of which read `#tiles` / `#explain`, and `hubMe` is only set
asynchronously, so the final DOM is identical.

## Plan conformance

| Plan row | Plan said | Verdict | Evidence |
|---|---|---|---|
| Shared change 1 | Delete originals; fold `s.hdr` into `jcShellSaved`; use `JC_BAR_MAX` | FOLLOWED | nav.js:24, 89, 104–105, 129 |
| Shared change 2 | Rewrite stale header / `JC_DEST` / `jcShell` comments | FOLLOWED | nav.js:1–10, 23, 92–103 |
| Shared change 3 | `renderHub` new order + Organizer tile; delete wrapper | FOLLOWED | landing.js:363–379; HDR-b wrappers landing.js:673–679 |
| Shared change 4 | Keep HDR-c code before NTB (NTB wraps `jcTabBar`) | FOLLOWED | nav.js:104–170 before NTB at 331; wrapper nav.js:482 |
| Duplication | none in shared code | none introduced | diff only removes duplication |
