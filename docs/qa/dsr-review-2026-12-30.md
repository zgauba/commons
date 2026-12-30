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
