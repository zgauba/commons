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
