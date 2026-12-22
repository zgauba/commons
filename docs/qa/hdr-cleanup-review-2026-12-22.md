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

## Evaluator

Round 1 (final), 2026-12-22, HEAD e2e8219, contract bd057b77 — verbatim verdict lines:

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | The four approved shared changes applied, and only they | PASS | declaration grep → 3; leftover-wrapper grep → 0 in every file; `node --check` passes on both; diff read against entries 1–4 (bodies match the deleted HDR-c block line for line apart from comments and `cap = JC_BAR_MAX`; `hdr` folded; comments current; renderHub order + Organizer tile; HDR-b wrappers intact; shell/tab-bar code before NTB, `ntbTabBarCore = jcTabBar` at nav.js:482; shared-changes file marked applied with approval quote; `jcBarMax()` kept for home.js) |
| 2 | No behaviour change: the 8 named specs pass unedited; no change under tests/ | PASS | Local Chromium `mobile` → 183 passed (27.8s); Mac mini WebKit at d158a36 → 183 passed (1.3m); `git diff --stat origin/main -- tests/` empty; d158a36..HEAD is docs/plans only |
| 3 | CI green on the PR head, incl. full e2e and design-guard; baseline does not grow | PASS | `gh pr checks 166`: all 14 pass at d158a363; e2e shard log "Running 823 tests … shard 1 of 2"; d158a36 ancestor of HEAD, later diff docs-only; design-guard baseline unchanged |

PASS 3 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY. Re-agreed rows: none. Disputes: none. Possible flakes: none.

### Round 2 (final), 2026-12-22, HEAD c4c8c18, contract 6e2fe4be — after merging origin/main (Help pinned breadcrumb)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | The four approved shared changes are applied, and only those four | PASS | greps 3 / 0; `node --check` both; diff read; only reassignment left is NTB's `jcTabBar = function` after the declarations |
| 2 | No behaviour change: eight specs pass unedited on Chromium and WebKit; nothing under `tests/` changes | FAIL | Chromium `mobile` 183 passed; Mac mini WebKit at ec931c7: 1 failed, 182 passed — `shell.spec.js:118` timed out in `signIn` (backends.js:458) waiting for `#email` on account/, before any bar step; evaluator: "Possible flake … Zeeshan decides" |
| 3 | CI green on the final head | PASS | all 14 checks pass at ec931c7 (run 50975223185); ec931c7..HEAD docs-only; design-guard baseline unchanged |

PASS 2 · FAIL 1 → NOT READY. Not re-run (flake rule). Same family as the open follow-up in
`docs/qa/admin-pets-flake-review-2026-12-21.md` (a WebKit page load that never draws its form/h1). Also seen on this
PR: CI run 50972857243 at 464ce39 (docs-only over d158a36, which was all green), `e2e-webkit shard 1`,
`ahs-foryou.spec.js:51` — My Home kept `#notifications` in the URL past 5 s; that spec passed 11/11 on the Mac mini
WebKit at the same head. Code re-review at c4c8c18: no new findings (nav.js / landing.js identical to 746e60a).

### Round 3 (final), 2026-12-22, HEAD 214cda5, contract 6e2fe4be — with Zeeshan's decision in the brief

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | The four approved shared changes are applied, and nothing else | PASS | greps 3 / 0; `node --check` both; diff (2 files, +41/−118) read against the four entries; `jcTabBar` (line 129) before NTB (326), `ntbTabBarCore = jcTabBar` (482); HDR-b wrappers intact |
| 2 | No behaviour change: the 8 specs pass with no edits; nothing under `tests/` changes | PASS | `tests/` diff empty; local Chromium `mobile` 183 passed (35.9s); Mac mini WebKit 183 passed (1.3m), own throwaway worktree at 214cda5 on port 4757. "The Proof as written passed, so Zeeshan's CI-evidence acceptance was not needed for this verdict" |
| 3 | CI green, full e2e suite and design-guard included | PASS | all 14 pass at 214cda5; full-suite evidence run 50975223185 at ec931c7 (ancestor; later diff docs-only); design-guard passed; baseline unchanged |

PASS 3 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY. Possible flakes: none (shell.spec.js:118 did not recur).
Re-agreed rows: none. Disputes: none.

## Zeeshan's decision (2026-12-22)

Contract row 2 (WebKit half): Zeeshan accepted the CI evidence ("yes, accept the CI evidence") in place of a clean
Mac mini WebKit re-run. Evidence: CI full suite (Chromium + WebKit shards) all green at d158a36 (run 50969982672) and at
the merged head ec931c7 (run 50975223185); Mac mini WebKit 183/183 on the eight specs at 746e60a (nav.js / landing.js
byte-identical since). The two one-off failures, `ahs-foryou.spec.js:51` (CI, 464ce39) and `shell.spec.js:118` (mini,
evaluator round 2), are the WebKit page-load flake family (a page that never draws its form / drops its fragment), now
under separate investigation; neither touches code this PR changes.

## Evaluator disputes

None.

## Merge evidence
TIER: 2
EVALUATOR: READY head=214cda5d65fe12f3e7a9eb092fbbf1767f367085 contract=6e2fe4be
CODE-REVIEW: critical=0 high=0 head=c4c8c1868bcaf42b905509b7e03e13b4700c7df9
