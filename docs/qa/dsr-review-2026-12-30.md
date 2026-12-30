# DSR review: one settings read on Commons home, Safari tests in four groups (2026-12-30)
Contract: `docs/plans/DSR-contract.md`. Tier 2 (screen logic) plus a gate file (`.github/workflows/commons-e2e.yml`), so it merges only on Zeeshan's word.

## What it changes
- `commons/assets/landing.js`: a settings read that is still running is shared, so Commons home no longer asks twice. If the shared read fails, Commons home asks once more, as before.
- `commons-e2e.yml`: the Safari (WebKit) tests run in four groups instead of three. The 20-minute limit stays.
- `rcn.spec.js`: three tests, one per order of events. Docs: ROADMAP, the round 1 lanes, the Stack Manifest's group count.

No screen changes, so no pictures.

## Local runs (both engines, no retries)
| Run | Result |
|---|---|
| The "one read" test on the old code | Fails in both engines: expected 1, received 2 |
| The three new tests and the one that failed now and then, 10 times each | 80 of 80 |
| `rcn`, `home-v2`, `blk-wait`, once | 288 passed, 1 failed: `rcn` "row 10 (ar)", WebKit |

That failure is not from this change. It fails every time on this Mac, on the old code too: Safari's engine on macOS writes the Arabic date with a comma, GitHub's Linux build doesn't. On the ROADMAP.

## Code review findings
| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | If the shared read failed, Commons home no longer made its own second try and drew sections as Coming Soon | Fixed: it asks once more; new test |
| 2 | Medium | The tests checked that Commons home shows, not that it is drawn from the community's settings | Fixed: they check the Events tile is a link |
| 3 | Low | The Stack Manifest still said three WebKit groups | Fixed |
| 4 | Note | After a failed read and a good second one, the error bar stays up. Older than this change | Accepted here, not made worse |

Second round, on `fb5c3110`: 0 findings, all three fixed. Every contract row FOLLOWED; rows 4 to 6 wait for GitHub's run.

## Evaluator
Round 1 (interim), HEAD 23dad303, contract f7913498: rows 1 to 3 PASS; rows 4 to 6 HUMAN (the branch edits the workflow that judges it; no GitHub run yet). NOT READY.

Round 2 (final), HEAD 00e743d2, contract 083cc8f1:

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | One settings read, home drawn as usual | PASS | `rcn.spec.js -g "DSR:"`: 6 passed. The "one read" test on the base's code: 2 failed, "Expected: 1, Received: 2" |
| 2 | A failed read can be asked again | PASS | Same run, both engines; no existing test weakened |
| 3 | The now-and-then failing test passes every time | PASS | 10 repeats per engine: 20 passed |
| 4 | Safari tests in four groups | HUMAN | Run 52771436139: 640 + 640 + 640 + 639 = 2,559 passed, the same test names as `--list`, no duplicates; slowest group 12m49s. HUMAN only because the branch edits that workflow |
| 5 | Summary check keeps its name and needs all four | PASS | 3 changed lines, two of them comments; all 15 checks `success` |
| 6 | Nothing else breaks | HUMAN | Same run: `e2e` 1,326 + 1,325 passed, `e2e-webkit` 2,559 passed, 0 failed. HUMAN for the same reason |

"I found nothing wrong in either row." PASS 4 · FAIL 0 · HUMAN 2. Rows 4 and 6 are Zeeshan's to accept with the merge word.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=00e743d2a87aa3b2e16192cda9f8a687929a8325 contract=083cc8f1
CODE-REVIEW: critical=0 high=0 head=fb5c311085461e6488bab02f54db9e5897b4ac6a
