# BNO review, 2026-12-26

Names on Bottom Bar & Start Page no longer run into their buttons. Tier 2: styles, plus a wrapper around the buttons in `home.js` (first classed as tier 1; the evaluator corrected that). Contract: `docs/plans/BNO-contract.md`.

- **Before:** at 375 px "Marketplace" and "The Community" ran under "Hidden"; at 320 px every name did.
- **After:** at 375 px every built-in name fits beside its buttons ("The Community" and the Arabic Pets name on two lines). Where a name doesn't fit (320 px, or a long name set by an organizer), its three buttons go under it together.
- **Pictures looked at:** `docs/qa/bno/bar.jpg`, `docs/qa/bno/notifications.jpg`; before and after, EN and AR, 320 and 375 px. Notifications rows only gain a little room for their text.
- **First try dropped:** without the wrapper a single arrow went to the next line.
- **Tests:** `app-tab`, `shell`, `push`, `push-groups`: 116 passed (Chromium). Full suite and WebKit in CI.
- Also in this change: the MHA status lines (S2, S3 of `docs/plans/MHA-shared-changes.md`) and the digest findings in the ROADMAP.
- **Failed once on GitHub (WebKit, Arabic):** the new test gave the fake push device an incomplete value; its setup crashed and WebKit then skipped the script that sets Arabic. A fault in the test, not the app. Fixed; `app-tab` run again on both engines.

**Intent check:** PASS on the contract as first agreed (49fa61e9). It ran after the build, because the change was first classed as tier 1.

**Disposition of the code review's two LOW notes:** left as they are. `SHOT_DIR` is a pictures-only mode that CI never sets; the reviewer measured long names inside their row at 320 px and found no fault.

## Review of zgauba/commons#224 (fix/bar-name-overlap) at fbc2c431802ac41fce21e0f93a4f01fdbe9f1885

No CRITICAL, HIGH or MEDIUM findings. There are two optional LOW notes on the test.

**[LOW] Setting `SHOT_DIR` turns the overlap check off**
`tests/e2e/specs/app-tab.spec.js:104` and `:124-125`
With `SHOT_DIR` set, the test uses `ALL_ON` instead of `LONG_NAMES`, takes screenshots and skips `rowClashes` (the `else`), so it can pass with names overlapping. Normal and CI runs don't set it. Fix: take the screenshot and always run the assertion, or note that this mode is for pictures only.

**[LOW] The test does not check that a name stays inside its own row**
Same file, `:44-52`
`rowClashes` compares names only with buttons. Once the buttons drop to a second line, a long word sticking out of the row's right or left edge would pass, and `wide()` only catches it if it leaves the page. There is no such bug today (measured below). One extra comparison of the name's text boxes with the `li` box would close the gap.

**Checked, no problem found**
- **Long words:** I loaded the real `app.css` and `home.css` into a static 320 px frame in headless Chrome (not Playwright). One-word names of 23, 33 and 40 characters stayed inside the row, with no sideways scroll. This covers Chrome and English only, not WebKit or Arabic.
- **Other `.shellrows` users:** the notification rows have a `div` or `span` as the last child of `.nm` and a button directly in the `li`, and the new rules handle both. The fixed My Home row has no buttons.
- **Handlers and selectors:** the click handler uses `closest("button[data-act]")` and `closest("li")`, and focus restore uses descendant selectors, so the new `.acts` wrapper breaks nothing. I found no child selector that depends on the old nesting.
- **Shared `.acts` class:** `.jcpage .acts` also sets `flex-wrap:wrap` on the wrapper. That would only matter in a row too narrow for the three buttons, which does not happen at 320 px in the pictures.
- **Right-to-left and tap size:** the styles use logical padding and flex, the Arabic pictures mirror correctly, and buttons keep a 44 px minimum in both directions.
- **Would the test fail on the bug:** by reading, yes. The old `min-width:0` let the name text run under the buttons, and the text boxes would intersect them. I did not run it, so the "9 rows at 320 px" figure in the contract is unverified.
- **`set_title`:** I found no remaining reference in `commons/` or `tests/`.
- **Public repo:** I found no codes, keys or personal data in the diff or the two pictures. The push key and endpoint in the test are existing fake fixtures.

## Review Summary

Repo: (BNO worktree)

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 0     | pass   |
| HIGH     | 0     | pass   |
| MEDIUM   | 0     | pass   |
| LOW      | 2     | note   |

Verdict: APPROVE. The LOW notes do not block the merge.
CODE-REVIEW: critical=0 high=0 head=fbc2c431802ac41fce21e0f93a4f01fdbe9f1885

## Evaluator — BNO, round 2 (final), 2026-12-26, HEAD fbc2c43, contract 7a2f760f
Repo: (BNO worktree)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | No name touches its buttons on the Bar and Notifications screens, at 320 and 375 px, EN and AR, every section on. Buttons drop below a long name together | PASS | "MHA row 3" run at HEAD on `mobile` and `webkit`: 4 passed. I read the test diff: `rowClashes` measures each name's text boxes against every button in its row (4 px margin) and fails if a row's buttons split over two lines. No assertion was removed. **Negative control:** the same test against `origin/main`'s `home.css` and `home.js` fails in EN and AR, with 9 rows "touches" on `#appBar` at 320 px. All 7 modules are on. Notifications shows only Events because `JC_PUSH_MODULES` in `push.js` has only that group today |
| 2 | A long section name set by an organizer doesn't touch the buttons | PASS | Same run. The config sets "Courts, Halls and Barbecue Places" and the one-word "Neighbourhoodcompanions", plus Arabic equivalents. Both rows clash on the old code and neither does at HEAD |
| 3 | Buttons at least 44 px, no sideways scroll | PASS | Same run. The test asserts each switch-row button is at least 44 px wide and high, and that scrollWidth minus clientWidth is 0 on each screen at both widths |
| 4 | The screen looks right beside today's | PASS | I opened `docs/qa/bno/bar.jpg` and `notifications.jpg`, and took my own before and after pictures (EN and AR, 320 and 375 px). **Before:** at 320 px the bar names run under the buttons; at 375 px "Marketplace" and "The Community" do. **After:** every name is readable. At 375 px all fit beside their buttons; at 320 px most rows become two lines with the three buttons together, and short names stay on one line. Arabic is mirrored correctly. Notifications is nearly unchanged. The cost is a longer Bar screen at 320 px |

PASS 4 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

**Intent check on record:** found, so no row is needed. The contract as first committed (b99ac9a) hashes to 49fa61e9. `merge-verdicts.jsonl` has a matching `intent` PASS for `zgauba/commons`, session 9e64da06, 2026-12-26T04:30:36Z. BNO is the only contract the branch adds.

**Contract history:** compared with b99ac9a, only row 1's Check changed. No row was removed and no Proof was weakened.

Proofs run (each once, one at a time, 2 workers, lock taken and released):
- `npx playwright test specs/app-tab.spec.js -g "MHA row 3" --project=mobile --project=webkit`: 4 passed
- The same test on `mobile` against the base's `home.css` and `home.js`, served from a scratch copy: 2 failed, as expected
- Two picture runs on `mobile`, base and HEAD: 2 passed each. In this mode the test skips the clash check, so they count only as pictures

CI checks read: none used as proof, because every contract proof is a filtered local test.

**Not covered by this verdict:** when last read, `e2e` shards 1 and 2, `e2e-webkit` shards 1 to 3 and `secret-scan` were still pending on PR #224. READY covers the contract, not the full suite; merging still needs those green. The PR head is still e102434. The judged HEAD adds only `docs/qa/bno-review-2026-12-26.md` and must be pushed for this verdict to match the PR.

Possible flakes: none seen
Re-agreed rows: #1 tighter (self): the buttons must also stay together on one line
Disputes: none

Pictures, outside the repo:
- (scratch)/bno/shellSec.png
- (scratch)/bno/pushSec.png

The repo is unchanged (`git status` clean).

EVALUATOR: READY head=fbc2c431802ac41fce21e0f93a4f01fdbe9f1885 contract=7a2f760f

## Merge evidence
TIER: 2
EVALUATOR: READY head=fbc2c431802ac41fce21e0f93a4f01fdbe9f1885 contract=7a2f760f
CODE-REVIEW: critical=0 high=0 head=fbc2c431802ac41fce21e0f93a4f01fdbe9f1885
