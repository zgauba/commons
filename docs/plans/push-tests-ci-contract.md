# push-tests-ci — contract
Status: agreed 2026-12-25 (Claude; intent check)
Plan: automation-recommender findings in session, 2026-12-25

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A PR that changes the push sender (`supabase/commons/functions/jc-push-send/`), its tests (`tests/push/`) or the workflow itself runs a GitHub check named `push-tests`, which runs all 11 sender tests and is green when they pass. | CI run on this PR (it adds the workflow, so it triggers): the `push-tests` log shows `tests 11`, `pass 11` | PASS: run 51722493357, tests 11, pass 11 |
| 2 | `push-tests` goes red when the sender breaks. | In a scratch copy, one deliberate fault in `push.ts` makes the workflow's own test command exit non-zero; output quoted in the review | PASS: exit 1, 10 of 11, in docs/qa/push-tests-ci-review-2026-12-25.md |
| 3 | PRs that touch none of those files don't run it and aren't held up by it. | `paths:` list in the workflow; `push-tests` is not in branch protection's required checks (`gh api`) | PASS: paths list; protection has the five other checks only |
| 4 | merge-check asks for a green `push-tests` on a PR that touches those files, and only then. | `required_checks_when` entry in `.claude/auto-merge.json`; `conditionalRequired` in the harness's `merge-policy.js`, run on this branch's policy and workflow, returns `push-tests` for `push.ts` and not for `commons/index.html` | PASS: output in the review |
| 5 | No residents get a push and no live service is called by the tests. | The workflow uses no secrets and has a read-only token; `push.test.mjs` uses a fake database and a local server | PASS: no secrets, contents: read, fake database and local server |
| 6 | The manifest lists the new workflow, and that Dependabot alerts are on for this repo. | `docs/architecture.md` lines; `gh api -i repos/zgauba/commons/vulnerability-alerts` returns 204 | PASS: two manifest lines; API 204 on 2026-12-25 |

Decided (Claude): not a required check in branch protection: it only runs on some PRs, and GitHub waits forever for a required check that never starts (same reason as `e2e`).
Decided (Claude): Dependabot alerts only, no automatic update PRs: he asked for the alerts, and update PRs would add merge work.
