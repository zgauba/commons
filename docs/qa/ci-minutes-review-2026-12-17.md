# CI minutes: measurement, plan and review (2026-12-17)

Why: the launch step "make the repo private" puts Actions on a budget. GitHub Free includes $12 of Actions a month
for private repos; a standard Linux runner costs $0.006 a minute (so 2,000 minutes), `ubuntu-slim` $0.002, jobs are
rounded up per job, self-hosted runners are free, and private repos get 2-CPU runners where public ones get 4
(GitHub docs, fetched 2026-12-17). Zeeshan's constraints: no spend, and no loss of the bugs CI catches.

Three pull requests carry the work: #101 (light checks and canary on `ubuntu-slim`), #102 (this one: the e2e
workflow), #103 (affected-specs fix and admin section map).

## 1. What Actions cost before (measured)

All 1,384 runs from 2026-11-26 (the day the repo was split out) to 2026-12-17, every job of every attempt, each job
rounded up to a whole minute as a private repo would be billed. Per 30 days = the 22-day number × 30 ÷ 22.

| Job group | Jobs | Billable min (22 days) | Per 30 days |
|---|---|---|---|
| e2e WebKit shards | 462 | 2,741 | 3,738 |
| e2e Chromium shards | 308 | 1,364 | 1,860 |
| e2e summary jobs | 308 | 308 | 420 |
| Five light checks | 1,189 | 1,189 | 1,621 |
| Canary | 31 | 31 | 42 |
| **Total** | | **5,633** | **7,681** |

- Setup is small: per successful shard job, browser install 0.6 to 0.8 min, tests 3.4 min (Chromium) and 4.9 min
  (WebKit). Caching would save under a minute per job.
- The light checks run about 10 seconds each and bill a minute each.
- Of 151 pull-request e2e runs, 66 followed a push that changed no app or test file since the run before it
  (the saved review and the contract at the end of /ship-pr); 40 of those followed a green run.
- Replaying `affected-specs` over the 48 app pull requests: 43 would still run every spec (shared files such as
  `strings.js` and `api.js`). Running only affected specs in CI was dropped for that reason.

## 2. What changes

| Change | Where | Saves (per 30 days, at the measured pace) |
|---|---|---|
| Light checks and canary on `ubuntu-slim` (a third of the rate) | #101 | 1,663 × 2/3 ≈ 1,110 minutes' worth |
| A docs-only push inherits the last green e2e result | #102 | 40 of 151 runs × 29.4 min ≈ 1,170 in 22 days ≈ 1,590, less about 150 for the inheriting jobs |
| e2e summary jobs on `ubuntu-slim` | #102 | 420 × 2/3 = 280 |
| WebKit on the Mac mini once the repo is private (repository variable) | #102 makes it possible | 3,738 |
| Chromium stays on GitHub's runners | | |

Mac mini trials (2026-12-17, M2, 8 GB): WebKit passed 1,257 of 1,257 in three runs of three at 2 workers, two of
them with the machine in normal use. Chromium failed 32 to 56 tests in every run, different tests each time, so it
stays on GitHub. Three runs is a small sample: WebKit is not a required check, so it can soak there without blocking.

Still open: a month with parallel lanes (204 e2e runs at the measured pace) is estimated above 2,000 minutes on
2-CPU runners even after these changes. The escape valve is the Chromium runner variable (the laptop is awake
whenever lanes push); it needs its own trial. Measure one real week after the switch before deciding.

## 3. Code review of #102 (independent reviewer, head 4d4787a)

Question put to it: can any sequence of events report green although the code at the head was never tested green?
Result: **0 critical, 0 high; no false-green sequence found.** Covered: force-push and rebase, main merged into the
branch, renames, the compare API's 300-file cap, re-runs and cancelled runs, chains of inherited runs, a green run on
the same commit from another pull request, manual runs, concurrency cancels, `bash -e`, the output written twice.

| Finding | Severity | Disposition |
|---|---|---|
| M1: two quick pushes can leave a newer test commit on the ref than the head the decision was made on | Medium | Fixed in 4d33db5: the tested main commit is recorded, and inheriting allowed, only when the test commit's second parent is this head |
| L2: the path list in the script must mirror the trigger's `paths` | Low | Comment added in 4d33db5 |
| L2b: a header comment claimed slightly more than the check does | Low | Reworded in 4d33db5 |
| L3: a Chromium shard list other than `[1, 2]` would leave merge-check waiting for a job name that never appears | Low | Documented in the workflow header: change it only together with `required_checks_when` |

Reviewer's unverified points, settled here: `gh` and `jq` exist on `ubuntu-slim` (throwaway #100); the first parent
of the test commit is main's tip (the run on 4d33db5 recorded `e2e-base-e6dbc47…`, main's head at that time).

## 4. Proofs

Dry-runs of the decision step, extracted from the workflow file and run locally against real commits:

| Case | Result |
|---|---|
| Docs-only push after a green run that recorded no main commit (history before this change) | Tests: "run … did not record the main commit it tested against" |
| Push that changes app files | Tests |
| Rewind (before and after swapped) | Tests |
| A value that is not a commit id | Tests: "could not read the commits" |
| Pull request opened; manual run | Tests |
| Test commit whose second parent is another head | Nothing recorded, tests |

Live runs on #102:

| Push | Expected | Result |
|---|---|---|
| 4d33db5 (changes the workflow file) | Tests; records the main commit | Run 50039418309: "Testing: this push changes app or test files"; artifact `e2e-base-e6dbc47…`; WebKit 3 of 3 shards green; Chromium shard 2 green; shard 1 red on one test (below) |
| 6dc56ce (this file: docs only, after a run that was not green) | Tests: no green run on the commit before | Run 50041261173: "Testing: no green run of this workflow on 4d33db5…"; all 8 e2e jobs green (the flaky test passed, untouched) |
| Next docs-only push after a green run | Inherits: every job green in seconds, nothing installed or run | See the pull request's Done-when table |

Not provable while the repo is public: the repository-variable path (the expressions parse and take the default
today). Prove it on the day of the switch with one probe pull request.

## 5. Flaky test seen (not caused by this change, not re-run)

`account.spec.js:613` "JWC remembered community: new tab + saved app keep ?community=e2e; a later link switches it"
(Chromium, shard 1, run 50039418309): `browserContext.newPage` at line 639 hung until the 30 s test timeout
("Protocol error (Target.createTarget): browserContextId") right after `app.close()`. 650 of 651 passed. Recorded in
`docs/plans/backlog.md`.
