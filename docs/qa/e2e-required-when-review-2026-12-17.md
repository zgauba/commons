# e2e-required-when — review (2026-12-17)

Scope: `.claude/auto-merge.json` (e2e shards move from `required_checks` to `required_checks_when`) and the merge-question
lesson in `docs/plans/PARALLEL-lanes.md`. Part 2 of zgauba/claude-config `docs/plans/e2e-required-paths-contract.md`;
part 1 (the merge-check code that reads `required_checks_when`) merged as zgauba/claude-config#15 (ee27998).
Contract: `docs/plans/e2e-required-when-contract.md` (intent check PASS, contract 7af5d078, round 2; round 1 FIX tightened row 4 to both a docs-only and a database-only PR).
Tier: 2 (gate policy, no app or database code). `.claude/` is a gate path, so this PR never auto-merges.

## Tests

No app or test code changed; the Commons suites are not affected. Contract proofs (rows 1–3) ran locally on 2026-12-17
against the merged harness code (`~/.claude` main at ee27998) and main's real `.github/workflows/commons-e2e.yml`.
Live check names on zgauba/commons#88's head: `e2e`, `e2e shard 1`, `e2e shard 2`, `e2e-webkit`, `e2e-webkit shard 1–3`,
so the two names in the policy match what CI reports.

## Proof script (rows 1 and 2)

Saved at `/private/tmp/claude-501/s/002531961546/scratchpad/e2e-when-check.js`; run from a Commons checkout. Source:

```js
// Usage (from a commons checkout): node e2e-when-check.js  → validates .claude/auto-merge.json and prints which e2e checks each PR shape requires
const m = require(process.env.HOME + "/.claude/scripts/hooks/lib/merge-policy.js"), fs = require("fs"), cp = require("child_process");
const pol = JSON.parse(fs.readFileSync(".claude/auto-merge.json", "utf8"));
console.log("validatePolicy:", JSON.stringify(m.validatePolicy(pol)));
console.log("e2e in required_checks:", pol.required_checks.filter(c => /e2e/.test(c)));
const wf = ".github/workflows/commons-e2e.yml", text = cp.execSync("git show origin/main:" + wf, { encoding: "utf8" });
console.log("paths read from main:", JSON.stringify(m.pullRequestPaths(text)));
const shapes = {
  "docs-only": ["docs/qa/x-review-2026-12-17.md", "docs/plans/x.md"],
  "database-only": ["supabase/migrations/20261217_x.sql", "tests/sql/x.sql"],
  "policy-only": [".claude/auto-merge.json"],
  "app": ["commons/index.html"],
  "e2e spec": ["tests/e2e/specs/a.spec.js"],
  "docs + app": ["docs/qa/r.md", "commons/assets/app.js"],
  "e2e workflow": [wf],
};
for (const [k, fl] of Object.entries(shapes))
  console.log(k.padEnd(14), "=>", JSON.stringify(m.conditionalRequired(pol.required_checks_when, fl.map(f => ({ filename: f })), { [wf]: text })));
console.log("workflow unreadable =>", JSON.stringify(m.conditionalRequired(pol.required_checks_when, [{ filename: "docs/x.md" }], { [wf]: null })));
```

Output at head 57ae219:

```
validatePolicy: null
e2e in required_checks: []
paths read from main: ["commons/**","tests/e2e/**",".github/workflows/commons-e2e.yml"]
docs-only      => []
database-only  => []
policy-only    => []
app            => ["e2e shard 1","e2e shard 2"]
e2e spec       => ["e2e shard 1","e2e shard 2"]
docs + app     => ["e2e shard 1","e2e shard 2"]
e2e workflow   => ["e2e shard 1","e2e shard 2"]
workflow unreadable => ["e2e shard 1","e2e shard 2"]
```

## Code review (code-reviewer, head 1d332c9)

Verdict: APPROVE. Critical 0 · High 0 · Medium 0 · Low 1.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | The corrected lesson in `PARALLEL-lanes.md` left out two conditions from `merge-word.js`: the PR must be named in `owner/repo#N` form, and the question or option must say merge, land or ship | **Fixed** (docs/plans only, after READY): the line now names both conditions. Row 3's greps still hold (1 match, no match) |

Reviewer's notes, not findings:
- No new race: an app PR both triggers the workflow and makes the shards required, and a required check that hasn't reported keeps the PR from ELIGIBLE, as before.
- The policy's `allow` app paths (`commons/**`, `tests/e2e/**`) equal the workflow's paths; `tier1` sits inside `commons/**`.
- If a third Chromium shard were added it would not be required. That was already true and is not a regression.
- The JSON diff is a single hunk; nothing else changed. Nothing in the diff a public repo must not carry.

## Evaluator

Round 1 (final), HEAD 1d332c9, contract aa156bd3:

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | e2e shards only under `required_checks_when`, out of `required_checks`, rest unchanged; validatePolicy null | PASS | Diff changes only the shard lines and adds the map; script printed `validatePolicy: null`, `e2e in required_checks: []`; script byte-identical to the source above; `~/.claude` at ee27998 |
| 2 | No e2e for docs, database and policy PRs; both shards for app, spec, docs+app, workflow PRs and an unreadable workflow | PASS | Same run: `[]` for the first three, both shards for the rest |
| 3 | Lesson says one PR per merge question | PASS | grep found line 60; "doesn't pass merge-guard" no match |
| 4 | Post-merge: next docs-only and next database-only PR ELIGIBLE with no e2e "never ran" | DEFERRED | Needs PRs opened after merge |

PASS 3 · FAIL 0 · DEFERRED 1 · HUMAN 0 → READY. Disputes: none. Re-agreed rows: none.

## Open after merge

- Contract row 4: record merge-check output on the next docs-only and the next database-only Commons PR, in each PR's review file.

## Merge evidence
TIER: 2
EVALUATOR: READY head=1d332c9f6a44ea1f3e3b7aea8a0383fb30f7c990 contract=aa156bd3
CODE-REVIEW: critical=0 high=0 head=1d332c9f6a44ea1f3e3b7aea8a0383fb30f7c990
