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

## Evaluator
Round 1 (final), HEAD 85b06e76, contract aa8cda05
Repo: /Users/zeegauba/code/commons/.claude/worktrees/rb3c

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Chrome asks for the last script while the first is held (5 pages) | PASS | `npx playwright test page-rules --workers=2` → "22 passed (4.8s)". New spec, read: it holds the first `<script>` and requires a request for the last within 5 s, before release. "Fails on today's pages" checked with my own probe, which used the same hold in Chromium. With origin/main's HTML and header on `/`, `/events/`, `/bookings/`, `/pets/` and `/home/`: "NOT asked in 5 s", 5 of 5. With HEAD's pages: "asked while first held", 5 of 5. |
| 2 | Every page keeps exactly today's rules; 29 pages, five sets, no framing | PASS | Same run: the "exactly its rules" and "no page carries a rules tag, except page-not-found" tests are in the 22. I also compared origin/main's `<meta>` in each page with the written-out list. All 28 pages are identical plus `; frame-ancestors 'none'`, which main already sent as a header. `404.html` (the 29th page, fifth set) is unchanged. X-Frame-Options DENY is asserted for the 28 listed pages. |
| 3 | A page with no line of its own gets the base set | PASS | Same run: "an address with no line of its own gets the base rules" covers `/new-section/`, a deeper page, `/eventsx/` and `/help/new/`. On the preview, `/no-such-page/` also gets the base set. |
| 4 | Tests run under the real `_headers`; outside and inline scripts refused, both engines | PASS | `serve.py` reads `commons/_headers`. "the rules hold" passes on 4 pages in both engines (same run); it asserts both violations and that the inline script never ran. Existing tests: `npx playwright test -g "CSP violation" --workers=2` → "18 passed (6.5s)". `git diff origin/main...HEAD -- tests/` changes no existing spec. |
| 5 | Cloudflare sends the rules as written, before the merge | PASS | `node check-headers.js https://2c5a304f.commons-app-cp6.pages.dev` → "29 of 29 addresses right", exit 0 (28 pages plus one missing address). Cloudflare's check on `a2ddd236` names this preview URL, and `commons/` and `tests/` are identical from there to HEAD. |
| 6 | `e2e` and `e2e-webkit` all green | PASS | Run 52546134933, head `a2ddd236`: an ancestor of HEAD, and only `docs/plans/CSPH-contract.md` differs. Both checks `success`. Shard logs: `e2e` 1272 + 1272 = 2,544 passed; `e2e-webkit` 818 × 3 = 2,454 passed; no failed, flaky or retried tests. The run tested the merge with `a2e67275`, still origin/main. `e2e` shard 1 is attempt 2. I read attempt 1's log: 8 min 27 s fetching packages, then cancelled at the 20-minute limit with 1,159 tests passed and none failed. So this was a timeout, not a test that passed on a retry. |
| 7 | Security review: nothing critical or high | PASS | `/Users/zeegauba/code/commons/.claude/worktrees/rb3c/docs/qa/csph-review-2026-12-29.md`: 0 critical, 0 high, 1 medium, 3 low. The medium fix is real: "the test server stops on a rules file Cloudflare would read differently" passed in my run. After the reviewed commits this branch changed only test files and docs; `events.js` came from main. |
| 8 | Home shows something within 1 s (middle) and 2 s (slowest) on the preview, commons.ae beside it | HUMAN | The proof loads both addresses, and commons.ae is production, which I may not load. Preview half, run once: `node time-first-load.js https://2c5a304f.commons-app-cp6.pages.dev` → first paint 228, 408, 196, 208, 232 ms; **middle 228, slowest 408**. That meets both limits. Zeeshan must check only the commons.ae comparison figure, which has no limit attached: `cd /Users/zeegauba/code/commons/.claude/worktrees/rb3c/tests/e2e && node time-first-load.js https://2c5a304f.commons-app-cp6.pages.dev https://commons.ae`. The builder's 4,696 ms for commons.ae is not confirmed by me. |
| 9 | Post-merge: commons.ae sends every page its set and meets the times | DEFERRED | commons.ae serves main, so this can't run before the merge. |

PASS 7 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY
Proofs run (each once): `npx playwright test page-rules --workers=2`; `npx playwright test -g "CSP violation" --workers=2`; old-versus-new page probe (`/private/tmp/claude-501/s/452658202413/scratchpad/eval-csph/old.js`); `check-headers.js` on the preview; `time-first-load.js` on the preview only; git comparison of old tags with the new list · CI checks read: `e2e` (run 52546134933, 2,544 passed, 0 failed), `e2e-webkit` (same run, 2,454 passed, 0 failed), Cloudflare Pages (success on `a2ddd236`)
Possible flakes: none
Re-agreed rows: none (only Pass/Fail cells changed since the adding commit `5557cf88`)
Disputes: none
Intent check: PASS on record for `b06eccab`, the contract as added.

Notes:
- The only thing blocking READY is row 8's commons.ae half. It clears when Zeeshan runs or accepts that comparison.
- HEAD `85b06e76` is not pushed yet: PR #261's head on GitHub is still `a2ddd236`. The difference is the contract file only.
- The lock folder was taken and removed for each run, and the working tree is clean.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=85b06e76f69c9335ddd4af5e99864176e6988716 contract=aa8cda05
CODE-REVIEW: critical=0 high=0 head=851b8fe4f91bed6d13c94e951b15286120e168ef
