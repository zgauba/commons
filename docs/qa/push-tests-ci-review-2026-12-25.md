# Review: push-tests-ci (2026-12-25)

Scope: new workflow `push-tests.yml`, its `required_checks_when` entry, two manifest lines. No app, database or
function change. Tier 2.

## Deliberate fault (contract row 2)

Scratch copy, `CONCURRENCY = 10` changed to `20` in `push.ts`, then `node --test` in `tests/push`: exit 1.

```
✖ handler: 25 people, never more than 10 sends at once, everyone reported once
tests 11 / pass 10 / fail 1
```

Unchanged code: tests 11 / pass 11 / fail 0.

## merge-check rule (contract row 4)

`conditionalRequired` with this branch's policy and workflow files:
`push.ts` → `push-tests`; `tests/push/push.test.mjs` → `push-tests`; `commons/index.html` → `e2e shard 1`, `e2e shard 2`
only; `docs/qa/x.md` → nothing.

## Code review (head 13317b2): 0 critical, 0 high, 0 medium, 1 low

| Severity | Finding | Disposition |
|---|---|---|
| Low | The manifest's "check by hand" list leaves out the `npm:` imports in `supabase/commons/functions/`, which Dependabot doesn't read | Accepted: add it at the next manifest edit |

## Plan conformance

Contract rows 1 to 6: FOLLOWED (evaluator round 2, below). No screen changes.

## Evaluator

Round 1 (head 13317b2): NOT READY. The intent check was recorded against another folder, and row 1 was left for a person.
The intent check was run again from this repo: PASS 37cf0d83.

Round 2 (head 13317b2, contract 98cf99f3): READY.

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | `push-tests` runs all 11 tests | PASS | Run 51727351614 on this head: 11 pass, 0 fail, 0 skipped |
| 2 | Goes red when the sender breaks | PASS | Evaluator's own fault (410 no longer "gone"): exit 1, 9 pass, 2 fail |
| 3 | Other PRs don't run it or wait for it | PASS | `paths:` list; not in branch protection |
| 4 | merge-check asks for it on those files only | PASS | `conditionalRequired` replay |
| 5 | No live service, no push to residents | PASS | No secrets, read-only token; tests ran with the network blocked |
| 6 | Manifest lists it; Dependabot alerts on | PASS | `docs/architecture.md`; API 204 |

## Merge evidence
TIER: 2
EVALUATOR: READY head=13317b20b01cdfad447c6a43e18d65d996948f73 contract=98cf99f3
CODE-REVIEW: critical=0 high=0 head=13317b20b01cdfad447c6a43e18d65d996948f73
