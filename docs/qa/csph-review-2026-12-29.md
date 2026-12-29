# CSPH review: security rules sent by the server, so pages load faster (2026-12-29)

Tier 3 (security). Contract: `docs/plans/CSPH-contract.md`. Reviewers: `security-reviewer`, `code-reviewer` (two rounds).

- **What changed:** the Content-Security-Policy moved from a `<meta>` tag in 28 pages to `commons/_headers`. The tag switched off Chrome's early fetching of scripts, so they loaded one by one. `404.html` keeps its own, tighter tag. The rules themselves are the same.
- **Tests on the Mac:** `page-rules` 22 passed (both engines); three repeats of the 21 before the last test was added, 63 passed; landing, app-manifest, update and pets specs 249 passed. On the old pages 8 of the 21 fail: the script tests in Chromium and the header tests.
- **Preview of `b800041d`:** `check-headers.js` 29 of 29 addresses right.
- **Timing, five fresh Chromium loads each, in turn, from Abu Dhabi:** something shows in 228 ms, then 208 ms on a second run (middle load; slowest 940 ms) on the preview; 4,648 and 4,584 ms on commons.ae. Part of the gap is routing: the preview was served from Dubai and commons.ae from Zurich. Row 9 measures commons.ae itself after the merge.

## Security review (read at `b800041d` and `f2849da2`): 0 critical, 0 high
Every page's rules compared directive by directive with the old tag: all 28 match. About 55 address variants tried on the preview: none got looser rules, and no page was served without rules.

| Severity | Finding | Disposition |
|---|---|---|
| Medium | M1: the test server accepted a rules file Cloudflare reads differently (a repeated path block, a line over 2,000 characters, placeholders), so tests could pass while live pages had no rules | Fixed in `851b8fe4`: it stops on each of these, with a test per case |
| Low | L1: nothing checks the live headers after later deploys | Accepted for now: the page-rules test fails on any wrong or missing rule in the file, and `check-headers.js` runs before and after this merge. A scheduled check would be a gate file; not proposed here |
| Low | L2: percent-encoded addresses (`/%65vents/`) get the narrower base set, so map tiles are blocked there | Accepted: tighter, not looser, and no link uses them |
| Low | L3: the test server treats `//` and `..` differently from live | Accepted: tests only; the preview check is the proof for live |

## Code review
| Round | Severity | Finding | Disposition |
|---|---|---|---|
| 1 (`b800041d`) | High | The "rules hold" test opened signed-in pages while signed out, so it checked the sign-in page instead | Fixed in `e8171f32`: it signs in and checks the address before and after |
| 2 (`851b8fe4`) | – | Nothing open at any level; approved | – |

## Plan conformance
| Plan row | Result | Evidence |
|---|---|---|
| Rows 1 to 4 | FOLLOWED | `tests/e2e/specs/page-rules.spec.js`, `tests/e2e/serve.py`, `tests/e2e/page-rules.js` |
| Rows 5 and 8 | FOLLOWED | `check-headers.js` and `time-first-load.js` on the preview, above |
| Rows 6 and 7 | FOLLOWED | GitHub's run on the PR (evaluator's table); security review above |
| Row 9 | After the merge | – |
