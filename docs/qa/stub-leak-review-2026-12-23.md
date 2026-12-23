# stub-leak — review, 2026-12-23

PR zgauba/commons#186, branch `fix/e2e-stub-leak`. Tier 2 (test harness logic; no app, schema, RPC or auth change).
Reviewers: `code-reviewer` (two rounds), `intent-check`, `evaluator` (one finished round). Contract: `docs/plans/stub-leak-contract.md`.

## Scope

Browser tests were calling the real Commons project: 33 requests per full run, one of them (`jc_hit_v2`) adding to the live page-view counts. The change: `specs/stub.js` routes on the browser context; six `landing.spec.js` tests call `stubBackend`; `tripwire.js` (a proxy every run goes through, set in `playwright.config.js`) refuses and lists anything that is not localhost; `specs/tripwire.spec.js` tests it; two test races fixed (`admin-pet-reports.spec.js`, and the dark-scheme test in `landing.spec.js`).

## Tests

| Run | Head | Result |
|---|---|---|
| `bash .claude/verify.sh` (full Chromium) | a4d1143 | 1682 passed, green |
| Full WebKit, local | a4d1143 | 1645 passed (6.2 min). An earlier run on the same commit, made while the machine's load average was 44, timed out 70 tests in 20 min; not counted as a pass or a failure of the change. |
| Strict two-browser run of `landing`, `hlf-help`, `tripwire` specs | a4d1143 | exit 0, 112 passed, no `tripwire:` line |
| Same strict run with main's `stub.js` and `landing.spec.js` put back (Chromium) | 4f1245d | exit 1: `tripwire: 33 request(s)` naming the project host; `hlf-help.spec.js:209` fails |
| CI on the PR's head | 18c382d | all 14 checks green: `e2e` shards 861 + 860, `e2e-webkit` shards 561 × 3 |

In CI the WebKit shards listed refused requests (9, 3, 1 on the first push; 4, 5, 3 on the last). The first four of the first push were matched against the log: each falls at the instant a stubbed test ended (the tab-close case in `tripwire.js`). The rest were not matched one by one.

## Findings and dispositions

### Intent check (contract as first committed, 95b9794a): FIX

| Finding | Disposition |
|---|---|
| Row 1's proof covered Chromium on two files only | **Fixed**: the proof runs both projects; contract re-agreed (self), tighter |
| Row 3 ("fails the run") was provable only in strict mode, weaker than Zeeshan's words | **Zeeshan's decision**: shown options A (ship as built), B (per-test guard across all 83 spec files), C (strict by default); he answered "A" on 2026-12-23. Recorded in the contract. |
| The fix list said "test files only, not gate files", but `playwright.config.js` changes | **Fixed**: row 6 added; the merge needs Zeeshan's word |

The first-committed contract has no PASS record, and that cannot be changed afterwards. It stays an open item for Zeeshan (see Evaluator).

### Code review, round 1 (head 90482bd): 0 critical, 0 high, 1 medium, 5 low

| Severity | Finding | Disposition |
|---|---|---|
| medium | The proxy's localhost bypass was untested on Linux WebKit (CI) | **Resolved by CI**: all three `e2e-webkit` shards pass on ubuntu |
| low | `mine()` could throw outside its try and leave a request paused | **Fixed** (5dd7d31) |
| low | An unstubbed second page in a stubbed context is answered by the newest stub, hiding a missing stub | **Accepted**, documented in `stub.js`; no test does this |
| low | Teardown could wait on a half-open socket | **Fixed** (5dd7d31, then a4d1143: refused tunnels are tracked and destroyed) |
| low | Tripwire port not documented in `port.js` | **Fixed** (5dd7d31) |
| low | A comment narrated history | **Fixed** (5dd7d31) |

### Code review, round 2 (head 5332fc1): 0 critical, 0 high, 1 medium, 2 low

| Severity | Finding | Disposition |
|---|---|---|
| medium | An audit run (`TRIPWIRE_STRICT=1`) failed on the tripwire's own spec, which leaves refused requests on purpose | **Fixed** (a4d1143): `setup()` takes `{ strict, say }`; the spec passes both and never reads the env. 40 of 40 in each mode. |
| low | `freePort()` closes the port before the tripwire listens on it | **Accepted**: each test gets its own OS-assigned port; a clash fails loudly at setup |
| low | `closeAllConnections()` does not cover CONNECT sockets | **Fixed** (a4d1143): tracked in a Set and destroyed, with a test |

a4d1143, which implements round 2's medium and one low, was not read by a reviewer. Its tests ran locally and in CI.

### Found while proving the change (no reviewer)

| Finding | Disposition |
|---|---|
| A browser resetting a refused tunnel raised an unheard socket error and Node ended the whole run (full WebKit run) | **Fixed** (4f1245d), with `tripwire.spec.js` "outlives a client that resets its connection" (fails on the version before) |
| With the stub, the dark-scheme test read a page mid-redirect on WebKit (11 of 30) | **Fixed** (4f1245d): the three redirecting pages are checked signed in; 40 of 40 on each browser |
| `admin-pet-reports.spec.js:27` failed 3 of 16 on untouched main (WebKit) | **Fixed** (aebb526): waits for the sign-in page's function; 40 of 40 |
| A request still waiting when its tab closes is sent on by the browser (Chromium 300 of 300 in a probe; also WebKit) | **Cannot be fixed in test code**; the tripwire refuses it. This is why a hit does not fail the run. |

## Evaluator

### Round 1 (final), HEAD 5332fc1, contract 126d3121

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | No test run contacts anything outside the machine, on either browser (re-agreed self: tighter) | FAIL | The two-file part passed: `TRIPWIRE_STRICT=1 npx playwright test '/landing\.spec\.js$' '/hlf-help\.spec\.js$'` → exit 0, "108 passed", 0 `tripwire:` lines, with mobile and webkit both run. The whole-suite part failed: row 4's full WebKit run (`npx playwright test --project=webkit`) printed `tripwire: 4 request(s) tried to leave this machine during the run (all refused): qrpxfssdeeuzmsmlbtbu.supabase.co:443  x4  at 05:21:25.767, 05:21:25.770, 05:21:25.773, 05:21:25.775 UTC`. The row's exception covers only one refused request on a Chromium run. This was 4 requests on WebKit. Full Chromium (verify.sh) printed 0 `tripwire:` lines. To pass: the full WebKit run prints no `tripwire:` line. |
| 2 | A new tab opened from a stubbed page gets the fake backend | PASS | With main's bug back (own worktree, `specs/stub.js` and `specs/landing.spec.js` from origin/main): `[mobile] hlf-help.spec.js:209 "HLF: the ? and footer Help open Help in a new tab…"` ✘ at `hlf-help.spec.js:227`. It expected `jc_config_get` in calls and got `["jc_hit_v2","jc_events_list","jc_push_status"]`. With the fix (row 1's run): ✓ on both `[mobile]` and `[webkit]`. The test edit is new (the `calls` argument and an `expect.poll` for the tab's config read). No assertion was removed. |
| 3 | A future unstubbed page is refused and listed in every run, and fails only in strict mode (re-agreed) | HUMAN | weaker re-agreement: was "A future unstubbed page fails the run", now it fails only with `TRIPWIRE_STRICT=1` (lists it otherwise). The line names Zeeshan ("answered 'A'"), which I can't verify. New proof: PASS. With main's bug back, `TRIPWIRE_STRICT=1 npx playwright test --project=mobile '/landing\.spec\.js$' '/hlf-help\.spec\.js$'` → exit 1, `Error: tripwire: 32 request(s) tried to leave this machine… qrpxfssdeeuzmsmlbtbu.supabase.co:443  x32`. The 3 tests in `tripwire.spec.js` passed inside the verify.sh run (listed as 1675–1677 of 1681, run green). |
| 4 | Nothing else broke | PASS | `bash .claude/verify.sh` → "1681 passed (4.2m)", "verify: green", exit 0. `npx playwright test --project=webkit` → "1645 passed (5.9m)", exit 0. CI: `gh run view 51252393464` → headSha 5332fc10… (= HEAD), completed/success. In `gh pr checks 186`, `e2e`, `e2e shard 1/2`, `e2e-webkit` and `e2e-webkit shard 1/2/3` are all pass. None queued. |
| 5 | Real-backend smoke config untouched by the tripwire | PASS | `node -e 'const c=require("./playwright.smoke.config.js"); console.log(c.globalSetup, c.use.proxy)'` → `undefined undefined` |
| 6 | Test files only; includes a gate file (re-agreed self: added, tighter) | PASS | `git diff --name-only origin/main...HEAD` → `docs/plans/stub-leak-contract.md` plus 10 files under `tests/e2e/`, including `tests/e2e/playwright.config.js` |
| — | intent check docs/plans/stub-leak-contract.md | FAIL | no intent check. I looked for hash 95b9794a (the contract as added in c771c4f) and found only a FIX record (2026-12-23T04:22:28Z). There is no PASS record. To pass: a recorded `intent` PASS for contract 95b9794a with a cwd in this repo. |

PASS 4 · FAIL 2 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY

What changed after round 1: row 1's proof was corrected (it had claimed full runs list nothing; the tab-close case also happens on WebKit), re-agreed (self) in the contract; a4d1143 fixed code review round 2's findings.

### Round 2 (final), HEAD 18c382d: did not finish

It was stopped before it reported, so there is no verdict for the final head. It could not have been READY: the intent-check row cannot pass (above) and row 3 is HUMAN. The final head's evidence is the Tests table and CI.

## Evaluator disputes

None.

## Open for Zeeshan

- Row 3 is weaker than first agreed (his choice A). A per-test guard (option B) is a possible follow-up.
- The contract's first version has an intent check FIX, not PASS.
- The live visit counts were not queried or corrected; this PR only stops new test hits.
- `playwright.config.js` is a gate file: the merge needs his word.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=5332fc10a50e12af58148084f1b9ea4ceb85cc7d contract=126d3121
CODE-REVIEW: critical=0 high=0 head=5332fc10a50e12af58148084f1b9ea4ceb85cc7d
