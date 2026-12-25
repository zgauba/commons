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
