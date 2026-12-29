# KOP review: Kinds of Events starts open (2026-12-29)

Tier 2 (screen behaviour). Contract: `docs/plans/KOP-contract.md`. Reviewer: `code-reviewer`.

- **What changed:** on the Events list, the Kinds of Events accordion starts open on every visit while an event is planned; it can still be folded. One option on the shared fold line (`jcFoldHtml`), no new fold code.
- **Pictures looked at:** `docs/qa/kop/1-before-after.jpg` (before and after; English Light, Arabic Dark). The bar across the middle comes from the full-page screenshot.
- **Tests on the Mac:** `evl` + `fbr` 81 passed; `theme-looks` + `theme-colours` 81 passed; both engines. The changed kinds list test fails 4 of 4 on the old code.

## Findings
| Severity | Finding | Disposition |
|---|---|---|
| Low | Entry H6 of `docs/plans/LAUNCH-legal-help.md` still described the folded start | Fixed: H6 says it starts open |

## Plan conformance
| Plan row | Result | Evidence |
|---|---|---|
| Rows 1 to 4 and 6 | FOLLOWED | `events.js:229`; `evl.spec.js:42-76`; `fbr.spec.js:185`; the picture sheet; `docs/design.md:259`, `:434` |
| Row 5 | GitHub's run on the PR | See the evaluator's table |
| Prior art: reuse `jcFoldHtml` and its `open` option | FOLLOWED | `events.js:229`; `blocks.js` not in the diff |

## Recorded for zgauba/commons#258 (RB3-d, Bookings), after its merge
- Row 16: Zeeshan accepted the pictures with "merge zgauba/commons#258 and zgauba/commons#259", 2026-12-29.
- Row 17: Pass. commons.ae served all 7 changed files of `13e5f8ce`. Live pictures of the list (English Light, Arabic Dark) and a court today (Light and Dark), with invented data, were looked at and sent to Zeeshan. No page errors.

## Recorded for zgauba/commons#259 (DIG-a3, digest stops), merged as `141d06b7`
- Row 6: accepted by Zeeshan in the same message.
- Row 22: Pass. Migration `20261229200000` applied live; the comparison with the repo passed before (2,228 same) and after (2,272 same), nothing unexplained. Read back on live: digest on in 0 communities, one open `by_hand` hold, 0 contacts, 0 message ids, 18 jobs active; the server key can't lift the hold and members can't call `jc_digest_mail`. Security advisor: the new tables appear only as "RLS on, no policies", as intended.

## Evaluator
Round 1 (final), HEAD ef1c01c9, contract b5602c56
Repo: /Users/zeegauba/code/commons/.claude/worktrees/diga2

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Kinds of Events open on load, six kinds, arrow up, open again after being closed, EN + AR | PASS | `npx playwright test evl.spec.js fbr.spec.js --workers=2` → "81 passed", exit 0. "kinds list (en)" and "(ar)" were green in mobile and webkit. The test asserts the first row is visible with no tap, 6 rows, arrow up, then closed, `page.reload()`, and visible with the arrow up again. "Fails on today's code": the same test, with origin/main's `commons/` served, gave 4 failed of 4 at `evl.spec.js:57` (expected visible, received hidden). |
| 2 | Still an accordion: tap and Enter, arrow turns | PASS | Same test and run. A tap hides the rows (arrow down), Enter shows them (arrow up), Enter hides them. The arrow is not asserted after that last Enter; the same closed state is asserted after the tap. |
| 3 | Surroundings unchanged | PASS | Same run. The "past folded", "request opens the form", "no upcoming events" and fbr "event request" tests were green in EN and AR, both engines. They cover Request an Event above the line, Past Events closed, a kind tap picking `market`, and the plain heading when nothing is planned. The diff of these tests against base only drops the opening tap (one line in each file); no assertion was loosened. `theme-screens.js` drops the same tap. |
| 4 | Looks right at 390 px, EN Light and AR Dark, beside the old page | PASS | I took my own four pictures and looked at them: `/private/tmp/claude-501/s/452658202413/scratchpad/eval-kop/new-en.png`, `/private/tmp/claude-501/s/452658202413/scratchpad/eval-kop/new-ar.png`, `/private/tmp/claude-501/s/452658202413/scratchpad/eval-kop/old-en.png`, `/private/tmp/claude-501/s/452658202413/scratchpad/eval-kop/old-ar.png`. The only visible difference is the open box of six kinds with its arrow up. Arabic is mirrored, page width is 390 with no sideways overflow, and Past Events stays closed below. The saved `docs/qa/kop/1-before-after.jpg` shows the same. The tab bar across the middle comes from the full-page capture and is in the old pictures too. |
| 5 | Nothing else breaks | PASS | Run 52542264285 (success, head 4b4ede75): `e2e` success, shards 1266 + 1265 = 2,531 passed. `e2e-webkit` success, 815 × 3 = 2,445 passed. No failed, flaky or retry lines in the shard logs. `design-guard` (run 52542264453) success: "OK (only baseline offenders remain)". 4b4ede75 is an ancestor of HEAD, and the files changed since are all under `docs/`. No changes under `.github/` or `tests/ci/`, so the baseline is unchanged. |
| 6 | Rule written down | PASS | `docs/design.md:434`, "Tap-to-open line": Kinds of Events starts **open**, Past Events starts closed, Bookings' Earlier today is "closed at first". Line 259 agrees. |

PASS 6 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY
Proofs run (each once, one at a time): `evl.spec.js` + `fbr.spec.js` on the branch · the kinds list test against origin/main's `commons/` · a picture script on old and new code · CI checks read: `e2e` 2,531 passed, `e2e-webkit` 2,445 passed, `design-guard` OK
Possible flakes: none
Re-agreed rows: none (only the Pass/Fail cells changed since the adding commit 8829e202)
Disputes: none

Notes:
- **Intent check:** on record as PASS for hash df87f49e, the contract as added, in zgauba/commons.
- **Method for the old-code runs:** I did not run app-check. I used a throwaway Playwright config and picture script in the scratch folder, with the repo's own stubs. An exported copy of origin/main's `commons/` was served from there. No worktree was made and the repo is unchanged. The `pw.lock` was taken and released.
- **Not a contract row:** PR #260 on GitHub is still at 4b4ede75; the three later docs commits are not pushed. `review-saved` is red on that older commit. The review file is in the unpushed commits, so that check needs a push to run again.

## Merge evidence
TIER: 2
EVALUATOR: READY head=ef1c01c93afa06fd01ba7658e3e4680179a3f703 contract=b5602c56
CODE-REVIEW: critical=0 high=0 head=4b4ede750d1e8a743f1c36138f1e276db941fe93
