# LGL review, 2026-12-26

Launch-gate leftovers: one photo rule on every photo screen, the empty For You line, the backup failure email's sender. Contract: `docs/plans/LGL-contract.md`. Protected-file changes: `docs/plans/LGL-shared-changes.md`.

## Every photo picker in `commons/` (contract row 1)
| File | Picker | Covered |
|---|---|---|
| `pets/pets.js` | `#ptPhotoIn` | Yes |
| `cats/cats.js` | `#caPhotoIn` | Yes; a new cat gets its picker once it is saved |
| `cats/report.js` | `#rpPhotoIn` | Yes |
| `marketplace/marketplace.js` | `#mkPhotoIn`, shared by Marketplace and Borrow | Yes, both |

Cats road incidents have no photo picker.

## Pictures looked at (row 3)
`docs/qa/lgl/{pets,cat-editor,cat-report,marketplace,borrow}.jpg`, before and after, EN and AR, 320 and 375 px: the sentence is in the existing help style, nothing touches or overflows, Arabic is right-aligned.

## Help lines about photos (row 8)
- Marketplace "Post a listing": the only one with a rule; now the shared sentence, EN and AR.
- Pets "Add a pet", Cats "Report a stray cat": mention photos without a rule; unchanged.

## Code review (code-reviewer, at 59622a4)
0 critical, 0 high, 0 medium, 2 low.

| Severity | Finding | Disposition |
|---|---|---|
| Low | The old Marketplace rule, or the old Arabic Pets rule, could come back beside the new one with a green suite | Fixed (7ceecd2): the test checks the full text of both lines, EN and AR |
| Low | The file-picker source check missed `setAttribute("type", "file")` and unquoted `type=file` | Fixed (7ceecd2): the search covers both |

## Second code review (code-reviewer, at b4009b9, after merging main)
0 critical, 0 high, 0 medium, 2 low. Both earlier lows confirmed closed; the merge of main lost nothing.

| Severity | Finding | Disposition |
|---|---|---|
| Low | Contract row 6 still began "Before merge:" | Fixed: "Post-merge:", as re-agreed |
| Low | The roadmap line marked done still said the removed strings "promise" | Fixed: past tense |

## Tests
- `photo-rule.spec.js` after the fixes: 12 passed (Chromium).
- `ops/backup/test-local.sh`: 10 of 10, run again by the reviewer.
- Full suite and WebKit: in CI.

## Open
- Row 6: a real failure email from the Mac mini, after the merge (re-agreed 2026-12-26), with row 7.
- Approved by Zeeshan 2026-12-26: the photo wording and the For You lines (S1, S2).

## Evaluator — LGL, round 1 (final), 2026-12-26, HEAD 9323b1e, contract a59a34c5
Repo: (LGL worktree)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Shared photo sentence on every photo screen, before a photo is chosen, EN and AR | PASS | I ran `photo-rule.spec.js`: all 10 screen cases (pets, cat-editor, cat-report, marketplace, borrow × EN, AR) passed on Chromium and WebKit. Each asserts the exact sentence is visible once, before picking. My own grep finds 4 `type="file"` inputs in `commons/` (pets.js:919, cats.js:658, report.js:75, marketplace.js:577). The review lists all 4 as covered |
| 2 | Sentence stays during and after choosing; older lines still there | PASS | Same 10 cases: the test holds the shrink, checks the sentence, releases it, then checks the sentence and the older lines again. The diff removes only the old people/plates rule from `pt_photo_who` and `mk_photo_help`. The "who sees it", "up to 4" and "location data" texts remain |
| 3 | Existing help style, touches nothing, 320 and 375 px, EN and AR | PASS | I took and opened 20 fresh pictures (`(scratch)/shots/{pets,cat-editor,cat-report,marketplace,borrow}-{en,ar}-{320,375}.png`). The sentence has the same grey help text and paragraph gap as the line above, with clear space before the next field, no overflow, and Arabic right-aligned. I also opened the 5 before/after sheets in `(LGL worktree)/docs/qa/lgl/`. The only difference is the extra paragraph and the shortened old line. The "before" halves are the builder's pictures; their old wording matches the text removed in the diff |
| 4 | Empty For You line names only sections that are on | PASS | I ran `home-v2.spec.js`: all 12 "an empty answer" cases passed on both engines, each with exact EN and AR text, plus "every module the read covers is off". Every combination the Proof names is there. The "every section on" wording, with and without to-dos, equals the strings on the base. The changed expectations in this spec are the agreed new behaviour, not a weakened test |
| 5 | Backup failure email from `Commons <backup@commons.ae>`, nothing else changed | PASS | `bash ops/backup/test-local.sh` → "10 passed, 0 failed". The same test against the base's script → "9 passed, 1 failed" (sender was `onboarding@resend.dev`). The script diff is one line, the sender. `git grep onboarding@resend.dev`: one old migration (20261105090000, replaced by 20261225100000 and 20261226120000, which send from `feedback@commons.ae`); the rest are documents |
| 6 | Real failure email from the Mac mini arrives | HUMAN | weaker re-agreement: agreed as "Before merge:", now "Post-merge:", so the change can merge before any real email from `backup@commons.ae` is proved. New proof: not run (needs the Mac mini and its live Resend key, and Zeeshan confirming arrival). There is a `Re-agreed 2026-12-26: #6` line. The two answers it quotes are about healthchecks.io alerts, not about moving this Resend email, and I can't verify who agreed. Zeeshan must say whether he accepts the email being proved only after the merge |
| 7 | Post-merge: script installed on the mini, next nightly backup succeeds | DEFERRED | Was `Post-merge:` in the agreed contract. It needs the merged script installed on the mini and a nightly run |
| 8 | Help lines about photos agree with the sentence | PASS | My search of `commons/help/content*.js`: Marketplace "Post a listing" is the only one with a photo rule, and it now carries the exact sentence, EN and AR (test "Help says the same sentence…" passed). The Pets "add a photo" and Cats report lines state no rule, so nothing disagrees. The review lists them |

PASS 6 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY

What would clear row 6: Zeeshan accepts the weaker contract for row 6, or the original before-merge proof is done (email sent from the mini, "alert sent (HTTP 2xx)" in the review, and he confirms it arrived).

Intent check: contract as added in f8007bb hashes to 14e4bd98; a matching intent PASS for zgauba/commons is on record. No row needed.

Proofs run (each once): `bash ops/backup/test-local.sh`; the same script against the base's `commons-backup.sh`; `npx playwright test specs/photo-rule.spec.js specs/home-v2.spec.js` with SHOT_DIR set (120 passed, Chromium and WebKit, under the machine lock, which I released); greps and diffs · CI checks read (extra, no row depends on them): run 51893508761 on b4009b9, success; e2e shards 965 + 964 passed, e2e-webkit shards 628 + 628 + 628 passed, no failed or flaky lines. b4009b9 is an ancestor of HEAD and only `docs/` files differ
Possible flakes: none
Re-agreed rows: #6 weaker (HUMAN); the line quotes Zeeshan's answers but doesn't state his acceptance of the move
Disputes: none

Notes, not verdicts:
- When I read PR #223, GitHub's head was b4009b9. The judged HEAD 9323b1e was not on the PR yet.
- The PR body's row 6 still says "Before merge:", which no longer matches the contract.

EVALUATOR: NOT READY head=9323b1e4c24016ca073febc08946ecce8a1c734d contract=a59a34c5

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=9323b1e4c24016ca073febc08946ecce8a1c734d contract=a59a34c5
CODE-REVIEW: critical=0 high=0 head=b4009b9ad709d3558d53d6ebc2ba5607c0c8b71d
