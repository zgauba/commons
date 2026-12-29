# LNC review: a soft colour on the night events' cards in light (2026-12-29)

Tier 1 (cosmetic): CSS and tests only, no reviewer agent. Contract: `docs/plans/LNC-contract.md`.

- **What changed:** in light, the Events list cards of Halloween, Haq al Laila and Holiday Lights have a pale wash of their own colour (`--jc-wash` in `tokens.css`), used in one rule in `events.css`. Dark, the other looks and the event pages are untouched.
- **Pictures looked at:** `docs/qa/lnc/1-before-after-dark.jpg`, `docs/qa/lnc/2-arabic-past-small.jpg` (Arabic, past events, 320 px, labels). The bottom bar across the middle of some pictures comes from the full-page screenshot, not the app.
- **Contrast on the washes:** lowest 4.88 (Halloween's own colour), grey date line 5.09 or more.
- **Tests on the Mac:** 13 of 13 affected tests pass (Chromium and WebKit); on the old colours the 5 that cover this change fail. Full suites: GitHub.
- **After the first independent check:** the contract called this tier 1 with no intent check; it also edits test files, so the check was run after the build. It answered FIX on row 3: no test looked at an event card in Dark. Added one (every look, background and edge, upcoming and past): passes on main's two stylesheets, fails in both engines with the wash put on Dark.

## Recorded for zgauba/commons#253 (RB3-c), after its merge
- Row 15: Zeeshan accepted the pictures with "merge", 2026-12-29.
- Row 16: Pass. commons.ae serves all four changed files of `cd887f92`; live screenshots of the Events list (English light, Arabic dark), an event's List tab and Sign Up, with invented data, were looked at and sent to Zeeshan. No page errors.

## Evaluator

### Evaluator — LNC, round 1 (final), 2026-12-29, HEAD 0ae01a48, contract 0869f90f

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Light: soft wash on the three night cards, upcoming and past, EN and AR; other cards white; edges unchanged | PASS | `the Events list en` and `ar` ran in mobile and webkit, part of "16 passed (15.0s)". The test diff changes the expected background to the exact wash for the three looks only; the edge assertions are untouched. My own colour read of all 14 cards gave halloween `rgb(253,238,221)`, haq_al_laila `rgb(239,237,251)`, holiday_lights `rgb(233,243,230)`, and the other four white, in EN and AR. With main's two CSS files swapped in, all 14 read `rgb(255,255,255)`, which the new assertion rejects, and every edge colour is identical. I did not run the test itself against main's CSS |
| 2 | Words on the washes at least 4.5:1, labels at least 4.5:1 on their tint, no serious or critical accessibility finding, EN and AR | PASS | "light: the words on a night event's wash are at least 4.5:1, and no other look has a wash" (new) reads `--jc-wash` from `tokens.css` and checks ink, muted, accent, good and warn. "every coloured label's words are at least 4.5:1 on its own tint" is unchanged. Both passed. The accessibility scans inside the Events list tests, including the label scan now run in dark and in light, found nothing in either language or engine |
| 3 | Dark unchanged; a night event's page stays dark in both | PASS | "dark did not move" passed. The three "same picture in light as in dark" tests passed in both engines. None of the four is touched by the diff. My dark Events list screenshots with main's CSS and with the branch's CSS are byte-identical (`cmp`) |
| 4 | Looks right: before beside after at 390 px, after at 320 px, in Arabic, beside Dark | PASS | I took and opened my own pictures: `eval-lnc/s1.png` (before, after, dark at 390 px) and `eval-lnc/s2.png` (Arabic 390 px, Arabic 320 px, English 320 px). The only visible difference from before is the pale orange, violet and green backgrounds. Text is legible, Arabic edges are on the right, and there is no sideways overflow. I also opened both saved sheets in `docs/qa/lnc/`; they show the same, plus the green and amber labels on washed cards |
| 5 | Nothing else breaks | PASS | Run 52493851767, head sha `f05c175e`, an ancestor of HEAD; the only file changed since is `docs/plans/LNC-contract.md`. `e2e` success: 1254 + 1253 passed. `e2e-webkit` success: 807 + 807 + 807 passed. No failed, flaky or retried test in the logs. No `.github/` change on the branch. `node tests/ci/design-guard.mjs` → "OK (only baseline offenders remain)", exit 0; baseline file unchanged. The CI `design-guard` check also passes |
| 6 | Zeeshan has seen the pictures and accepted them | HUMAN | Zeeshan must look at the two sheets in `docs/qa/lnc/` and accept them. The messages passed to me ("merge", the question, "yes") are not evidence of that: the contract itself quotes the "yes" as the answer to whether to make the change and send pictures |
| — | intent check docs/plans/LNC-contract.md | FAIL | tier 1 claimed, `tests/e2e/specs/theme-looks.spec.js` and `tests/e2e/specs/theme-colours.spec.js` are not cosmetic. The exception allows only stylesheets and copy-only edits outside `docs/plans/` and `docs/qa/`; these two are test logic. The app files (`tokens.css`, `events.css`) are stylesheets and `docs/design.md` is a wording edit, so the test files are the only thing that breaks the exception. No intent record exists for the hash as added, `dab8db28` (commit `cd7bcfe1`): neither PASS, FIX nor ASK |

What would have to be true to pass:
- Intent check row: a recorded intent PASS for contract hash `dab8db28` in this repo.
- Row 6 (HUMAN, not a FAIL): Zeeshan's own acceptance of the pictures.

Contract history: no Check or Proof cell changed since `cd7bcfe1`; only the Pass/Fail cells were filled in. No test was weakened.

Also worth knowing:
- HEAD `0ae01a48` is one commit ahead of the PR. GitHub's PR head is still `f05c175e`, so the last contract commit is not pushed.
- All test runs and the screenshot run held the lock, one at a time. One short Chromium launch that only stitched my finished screenshots together ran just after I released it. The lock is released and the working tree is clean.

PASS 5 · FAIL 1 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY
Proofs run (each once): `npx playwright test specs/theme-colours.spec.js specs/theme-looks.spec.js -g "the Events list|same picture in light as in dark|night event|dark did not move|every coloured label|no look, dark or light" --workers=2` (16 passed) · `node tests/ci/design-guard.mjs` · my own screenshot and colour-read script, `eval-lnc/shots.js` · CI checks read: `e2e` (2507 passed, 0 failed) and `e2e-webkit` (2421 passed, 0 failed) in run 52493851767; `design-guard` pass in run 52493851733
Possible flakes: none
Re-agreed rows: none
Disputes: none

### Evaluator — LNC, round 2 (final), 2026-12-29, HEAD da1b5687, contract a80fb5f6

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Light: soft wash on the three night looks' cards, others white, edges unchanged | PASS | My run of the two specs: 81 passed. "the Events list en" and "ar" are green in Chromium and WebKit. The test diff only adds expected washes for the night looks; the other looks are still held to white. My own probe, serving main's two stylesheets, found all 14 cards `rgb(255, 255, 255)`, so the new assertion can't pass on the old colours. With the branch's CSS they are `253,238,221` / `239,237,251` / `233,243,230`, upcoming and past. Edge colours and widths are identical before and after. |
| 2 | Everything on the washes reads at 4.5:1 or more; labels on their tint; no serious or critical accessibility finding | PASS | Same run: "light: the words on a night event's wash are at least 4.5:1…" (new; checks ink, muted, accent, good and warn against each wash, and that only the three night looks have one). "every coloured label's words are at least 4.5:1 on its own tint" is also green. The accessibility scans of the light list and of the labels, dark and light, are green in EN and AR on both engines. The label scan was extended to light, not loosened. |
| 3 | Dark does not change; night event pages stay dark (re-agreed: tighter) | PASS | Same run: "dark did not move", the three "same picture in light as in dark" tests (halloween, haq_al_laila, holiday_lights; both engines) and the new "the Events list in dark" test (both engines) are green. My probe: Dark card backgrounds and edges are identical with main's CSS and the branch's. Adding a wash to Dark changes the values the new test compares exactly, so it would catch that. |
| 4 | It looks right | PASS | I took and opened my own pictures, and opened both saved sheets in `docs/qa/lnc/`. `before.png` has all white cards; `after.png` has pale orange, violet and green on the three night looks only. `dark.png` keeps its dark tints. `ar390.png` and `ar320.png` are right-to-left with the edge on the right. `en320.png` and `states320.png` show the "Your home is in" and "Coming Soon" labels readable. No sideways overflow. All in `ev/`. |
| 5 | Nothing else breaks | PASS | CI run 52499652159, built from `46fcad6d`: an ancestor of HEAD, and the only file changed since is `docs/plans/LNC-contract.md`. `e2e` success (shards 1254 + 1254 passed); `e2e-webkit` success (808 + 807 + 807 passed). No failed, flaky or skipped tests in the logs; retries are 0. No `.github/` change on the branch. `design-guard` run here: "OK (only baseline offenders remain)"; the CI check is green and the baseline is unchanged. |
| 6 | Zeeshan has seen the pictures and accepted them | HUMAN | Zeeshan must look at the two sheets in `docs/qa/lnc/` and say he accepts them. I can't verify his reply. |
| — | intent check docs/plans/LNC-contract.md | FAIL | no intent check. The contract as added (`cd7bcfe1`) hashes to `dab8db28`, and the only intent record for that hash is FIX. There is a PASS for this repo, but for `ad206500`, the later version in `46fcad6d` with the tighter row 3. The rule accepts only a PASS for the hash as added. |

PASS 5 · FAIL 1 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY
Proofs run (each once): `npx playwright test specs/theme-looks.spec.js specs/theme-colours.spec.js --workers=2` (81 passed) · my own picture and colour probe outside the repo (1 passed) · `node tests/ci/design-guard.mjs --root . --base tests/ci/design-guard-baseline.txt` · git diffs · CI checks read: `e2e` and `e2e-webkit` (run 52499652159, counts above), `design-guard` (run 52499648867)
Possible flakes: none
Re-agreed rows: #3 tighter (self): the Check is unchanged, the old proofs are kept and a new Dark card test is added
Disputes: none

What would have to be true to pass:
- Intent check: a recorded intent PASS for `dab8db28`, the contract as added. Re-running tests can't clear this. The later PASS on `ad206500` shows the revised contract was checked, but accepting it instead is Zeeshan's call, not mine.
- Row 6: Zeeshan's acceptance of the pictures.

Notes:
- HEAD `da1b5687` is not pushed: the PR head on GitHub is still `46fcad6d`. The difference is the contract file only.
- The browser lock was taken before the runs and released after. The working tree is clean.

## The open procedural row
The intent check should have run before the build. It ran after, answered FIX on row 3 for the contract as first added (`dab8db28`), and PASS for the corrected one (`ad206500`, only tighter). The first version can't be given a PASS afterwards, and the branch's history is not rewritten to hide it, so the evaluator's row stays FAIL. Zeeshan is told, and decides with his "merge".

## Merge evidence
TIER: 1
EVALUATOR: NOT READY head=da1b5687e7f0bb2ec46cf7a9a9b33436d68dba02 contract=a80fb5f6
