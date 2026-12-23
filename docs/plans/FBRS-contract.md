# FBRS — contract
Status: agreed 2026-12-23 (Claude; intent check)
Plan: /plan-change in session, 2026-12-23 (fbr.spec.js stops rewriting tracked screenshots)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A plain run of the FBR spec passes and leaves the repo untouched: no file under `docs/qa/` changes | `cd tests/e2e && npx playwright test --project=mobile specs/fbr.spec.js` passes (1 local run, 2 workers), then `git status --porcelain` prints nothing | |
| 2 | Screenshots are still there on purpose: with `SHOT_DIR` set to an empty folder, the same run writes exactly these 11 files into it and nothing into `docs/qa/fbr-screens/`: form-en, form-ar, window-event-en, window-event-ar, requests-bookings-en, requests-bookings-ar, requests-events-en, requests-events-ar, requests-codeholder-en, requests-codeholder-ar, owner-inbox-en (all `.png`) | `SHOT_DIR=<empty scratch dir>` + the row 1 command, then `ls` of that folder and `git status --porcelain` | |
| 3 | No test is lost: every spec still passes on GitHub's Chromium and WebKit runs, and the FBR spec's test count equals main's | PR checks `e2e` and `e2e-webkit` green; `npx playwright test --list specs/fbr.spec.js` count on the branch equals the count on origin/main | |
| 4 | The test assertions don't change: the diff of `tests/e2e/specs/fbr.spec.js` against origin/main touches only the 6 screenshot lines (each gains the `SHOT_DIR` guard and path) and the `SHOTS` path constant; no `expect` or other test-body line is added, removed or changed | `git diff origin/main -- tests/e2e/specs/fbr.spec.js` read line by line | |
| 5 | The 39 committed images in `docs/qa/fbr-screens/` stay as FBR-b's proof: the PR changes none of them | `git diff origin/main --stat -- docs/qa/fbr-screens/` prints nothing, and `ls docs/qa/fbr-screens \| wc -l` gives 39 | |

Decided (Claude): follow the `SHOT_DIR` pattern 13 other specs already use (`cats-reports.spec.js`), not a new mechanism: one way to ask for screenshots across the suite.
Decided (Claude): the 39 committed images in `docs/qa/fbr-screens/` stay as FBR-b's proof; none is deleted or regenerated.
Decided (Claude): no new rule check against unguarded screenshots: this spec is the only offender.
