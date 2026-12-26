# MHA review, 2026-12-26

My Home → App becomes a list of rows, each opening its own screen. Contract: `docs/plans/MHA-contract.md`. Protected-file changes, not applied: `docs/plans/MHA-shared-changes.md`.

## Pictures looked at
`docs/qa/mha/`: the list beside Organizer Tools → Community (375 px EN, 320 px AR) and the three screens (EN). Same card, rows and chevron, mirrored in Arabic.

Seen, not from this change: on Bottom Bar & Start Page at 375 px, "Marketplace" and "The Community" run into their "Hidden" button. The row styles are unchanged here. Follow-up.

## Code review (code-reviewer, at 1ab922e)
0 critical, 0 high, 0 medium, 4 low. No test found weakened.

| Severity | Finding | Disposition |
|---|---|---|
| Low | Send feedback, then Back before the reply: the update hold stays on with nothing unsaved | Fixed: the form says when a send settles, My Home checks the hold again. Test failed on 1ab922e |
| Low | The footer's Ideas & Feedback or the bell's link, tapped from Household or Account, reloads the page and loses unsaved choices (same before MHA) | Fixed: opens in place, typed name kept. Tests failed on 1ab922e |
| Low | Removing the #fragment by hand leaves the screen open under the list's address | Fixed: goes back to the list. Test failed on 1ab922e |
| Low | Someone who owes the updated terms returns to My Home, not to the named screen | Accepted: how the terms screen already works, nothing is lost |
| Test | `app-tab` row 9 could pass while notifications were still loading | Fixed: waits for the loaded state |

## Evaluator, round 1 (interim, at 1ab922e)
9 of 9 rows PASS; 18 spec files, 515 passed (Chromium). Final round after GitHub's checks.

## Tests after the fixes
`app-tab`, `home`, `feedback`, `fbr`, `shell`, `rcn`: 170 passed (Chromium). `.claude/verify.sh` green.

## Second code review (code-reviewer, at cdc3820)
0 critical, 0 high, 0 medium, the 1 accepted low. All fixes confirmed; `app-tab`, `feedback`, `fbr`, `ntb-bell`, `rcn`: 118 passed.

## A random failure found on GitHub (not from this change)
`cats.spec.js` "IM-4 Show" read the server call straight after the tap, before the page had sent it. Fixed: it waits for the repaint first, as "IM-4 Hide" does. A search of the specs found no other test that does this.

## Third code review (code-reviewer, at c5ba5ff)
0 critical, 0 high, 0 medium, the 1 accepted low. The reordered Cats test still fails on a missing or wrong call; the merges of main lost nothing.

## Evaluator — MHA, round 2 (final), 2026-12-26, HEAD c5ba5ff, contract 5e176a9f
Repo: (MHA worktree)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | App tab is only a list of rows, in order; resident gets the code link instead of Organizer Tools | PASS | `app-tab.spec.js` "MHA row 1", 4 of 4 (organizer and resident, EN and AR). Read the test: it asserts exact names in order, a line under each, zero form/input/switch elements, and the code link directly under the list. My pictures show the four rows in order (`app-en.png`, `app-ar.png`) |
| 2 | Each row opens only its section, name as heading, shared Back; focus returns to the row; Organizer Tools opens its page | PASS | "MHA row 2", 2 of 2 (EN, AR). Asserts the h1 text, the other sections absent, `#jcBackBtn` first in the top bar, focus back on the tapped row, and the `/commons/admin/` address |
| 3 | Looks like Organizer Tools → Community; rows ≥ 56 px, chevron mirrored, nothing cut off at 320 / 375 | PASS | "MHA row 3", 2 of 2 (list and three screens at both widths). Opened all four saved side-by-sides in `docs/qa/mha/`, and took my own App and Community pictures at default phone size, EN and AR: same card, dividers, type and chevron, mirrored in Arabic. The code uses `jcSetRowHtml` and `ul.setrows`. Caveat: my two Community shots exited 1, see the note below |
| 4 | Every existing way in lands on its own screen; a reload stays | PASS | "MHA row 4": 3 fragments × app / account / no tab, each reloaded, 9 of 9; footer link and bell window tapped on App, Household and Account. Also the For You card tapped (`ahs-foryou`), footer from another page with the message box focused (`fbr`), `#bar` landing (`home`) and the Commons home link's address (`home-v2`) |
| 5 | Nothing typed or chosen is lost; an unsaved bar change holds off the auto-reload | PASS | "MHA row 5", 6 of 6, plus the two "rows 4 and 5" tests. Includes a control where nothing is unsaved and the page does reload. The `shell` update test also passes |
| 6 | Notifications, bar, install and feedback work as before; no assertion weakened | PASS | `push` 39, `push-groups` 9, `shell` 27, `feedback` 10, `fbr` 28, `ahs-foryou` 11, `ahs-install` 15, `ahs-signup` 15, `ntb-bell` 19, `ntb-card` 17, `ntb-header` 13, all passed. Read the full test diff: changes are the way in, h2 → h1 headings, "its own screen" replacing "below the bar", and the fragment staying in the address. These follow the agreed layout; none is looser |
| 7 | Household and Account unchanged; owed terms reach only Account | PASS | `home` 44, `rcn` 20. Includes the new checks that `?tab=account#feedback` and a `#feedback` typed on Account both go to the consent screen |
| 8 | List and three screens pass the accessibility check, EN and AR | PASS | `a11y` 39, including 8 of 8 for App, Notifications, Bottom Bar and Feedback in EN and AR |
| 9 | Help paths match, EN and AR; the ? on the four screens opens a real section | PASS | My own search of `commons/help/content*.js`: every path to these sections matches the new layout in both languages, and `set_title` is no longer used in Help. `app-tab` "row 7" 2 of 2; `hlf-help` 38 (the ? on the list and three screens lands on `home/#app`, EN and AR); `hlp-help` 95; `help` 1 |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

**Contract:** compared with the version added in c3605e8. No Check or Proof cell changed; only the Pass/Fail column was filled in and notes added below the table. The intent check PASS is on record for the agreed hash 3c585d3b (zgauba/commons).

**Row 3 note:** my two extra Community shots wrote complete pictures, then exited 1 because the screenshot tool has no stub for `jc_feedback_area_list`. The branch does not change the screenshot tool, the stubs, `admin.js`, `blocks.js` or `app.css`, so this gap isn't from this change. I did not re-run them. The row rests on its named proof (the saved side-by-sides and the width test), which passed.

**Not blocking:** `docs/plans/MHA-shared-changes.md` lists three edits to protected files, not applied, waiting for Zeeshan's review at integration. The app does not depend on them.

**Evidence folder (outside the repo):** `(scratch)/mha-ev/`. Test log: `(scratch)/mha-ev/run.log`. My pictures: `(scratch)/mha-ev/pics-r2/`. The repo is clean, and the Playwright lock was released after each run.

Proofs run (each once): `npx --no-install playwright test --project=mobile` on 19 named spec files (Chromium) → 522 passed, 0 failed; four stubbed `/shot` pictures (App and Community, EN and AR) · CI checks read: run 51891395972, attempt 1, on this exact HEAD, success; Chromium shards 955 + 954 passed, WebKit shards 622 + 622 + 622 passed, no failed or flaky lines in the summaries (extra evidence; no contract row needs a CI proof)
Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: READY head=c5ba5ff19ace13171575be73fdd11e5a7fcf1d36 contract=5e176a9f

## Merge evidence
TIER: 2
EVALUATOR: READY head=c5ba5ff19ace13171575be73fdd11e5a7fcf1d36 contract=5e176a9f
CODE-REVIEW: critical=0 high=0 head=c5ba5ff19ace13171575be73fdd11e5a7fcf1d36
