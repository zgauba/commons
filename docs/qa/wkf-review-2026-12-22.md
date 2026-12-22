# WKF — WebKit page-load flake — review (2026-12-22)

Tier 2 (test harness: `tests/e2e/serve.py`, `tests/e2e/port.js`, `tests/e2e/specs/test-server.spec.js`,
`tests/ci/e2e-port.test.mjs`; no app code). Contract: `docs/plans/WKF-contract.md`. Investigation:
`docs/qa/webkit-pageload-flake-2026-12-22.md`. Gate file touched: `tests/ci/e2e-port.test.mjs` → typed merge.

## Intent check
- Round 1 on the first-committed contract (1da93697): FIX — row 1 tied only one failure to its log; row 4 was one pass
  of specs that flake ~1 in 330. Both rows tightened (Re-agreed (self) lines in the contract).
- Round 2 on 54ffd83 (bedbfb84): PASS.

## Code review (code-reviewer agent, head f1064c7)
APPROVE, 0 critical / 0 high / 0 medium.

| Finding | Severity | Disposition |
|---|---|---|
| 900 ms threshold in `test-server.spec.js` could flake on a loaded runner; the spec runs in both projects | Low | Accepted: a drop-and-retry is ≥ 1000 ms; the fixed server's worst seen is 40 ms locally, 0 slow in 10 local repeats + 2 CI projects + 4 mini runs. Running it in both projects is cheap (no browser) and covers both CI lanes' servers |
| Spec connects to 127.0.0.1 while baseURL says `localhost` | Low | No action: same as before this PR; the server binds IPv4 only |

## Tests
- Local (MacBook, one run at a time, mobile project, Node-only spec): old server 1 run FAIL + `--repeat-each=5` 4 failed;
  new server 1 run + `--repeat-each=10` all passed. `node --test tests/ci/e2e-port.test.mjs`: 9 pass; queue = 5 mutation fails.
- Mac mini WebKit: old server burst spec 4/4 FAIL (ECONNRESET); new server family specs 118 passed, then
  `--repeat-each=3` 354 passed.
- CI: dispatch run 50980605049 (test only, old server): burst spec FAIL on both lanes. PR run 50982982020 (f1064c7):
  all green except `hlp-help.spec.js:496` WebKit (ar, 390px) — not this family, fails on main on the mini too (see the
  investigation). Final CI: see Merge evidence head.

## Evaluator
Round 1 (final), HEAD 1f681e3, contract 6b2e53d6: PASS 5 · FAIL 1 → NOT READY.

| # | Verdict | Note |
|---|---|---|
| 1 | PASS | Re-parsed the three traces and shard logs itself; mini repro on the old server: 39 × ECONNRESET |
| 2 | PASS | Fails at 6a30a56 locally and on CI (both lanes); passes at HEAD and on CI 50985152898 |
| 3 | PASS | 9 pass; queue = 5 mutation → 1 fail |
| 4 | PASS | Mid-test bursts 0 / 0 / 0 after vs 66 / 67 / 34 before; mini 354 passed |
| 5 | PASS | All 14 checks green on 5cd8b10; only docs changed since |
| intent | FAIL | No intent PASS recorded for the contract as added (1da93697): that version got FIX; the PASS is for the tightened version (bedbfb84). Not fixable without rewriting the first commit, which the process forbids |

Re-agreed rows: #1 tighter, #4 tighter (evaluator's labels). Disputes: none.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=1f681e3ee73a8ae4a58ebf29a48cae5784fafc32 contract=6b2e53d6
CODE-REVIEW: critical=0 high=0 head=5cd8b1040c925d28e2c86721859c26235dcac0f6
