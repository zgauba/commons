# SMK — review (2026-12-25)

Contract: `docs/plans/SMK-contract.md`. Test script, pictures and docs only; nothing under `commons/` or `supabase/`.
Code review of 909cc7a, passed on by the coordinating session: 0 critical, 0 high. Findings and fixes below.

## What was wrong in the smoke script
| Step | The app now | The script did |
|---|---|---|
| Create Your Account | Name required (SN-2) | Never filled: this is where it stopped first |
| Create Your Account | Terms box required (CNS) | Never ticked |
| After joining | Header shows the drawn name + place | Expected "E2E Test Commons" |
| Your Home | "Shows on the map" box required (CNS) | Never ticked |
| Pin Your Home | Pin required (T5.2) | Tapped a Skip button that is gone |
| After the pin | Stay in the loop, then the Commons home (SGN, FRM-d) | Expected My Home |
| Commons home | Line reads "Villa N · Test Village" | Expected "Welcome, Villa N" |
| Sign Out, Delete | On My Home's Account tab | Looked on the first tab |

It never opens an invite link, so the invite's own box doesn't apply.

## Code review findings
| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1a | Medium | A failure while signed out left the account on live `e2e` | Fixed: the clean-up signs in as this run's email first, on a page of its own, then deletes and checks that signing in no longer works |
| 1b | Medium | A failure before the join can't be deleted (`NOT_MEMBER`), and the header claimed deletion "even on failure" | Fixed: reported as "auth user left (never joined), purged after 30 days"; header corrected. Window: `jc_purge_orphan_users`, 30 days since sign-up and since the last sign-in (`20261105040000`, daily job) |
| 1c | Medium | A renamed control waited out the whole limit, so the clean-up never ran | Fixed: 15 s per action, 100 s for the walk, 30 s kept for the clean-up, 150 s in all |
| 1 | Medium | The clean-up must not hide the first failure or touch another account | Fixed: the walk's error is always the one thrown; nothing is deleted unless the signed-in email is exactly this run's |
| 2 | Low | The community sent with the join wasn't checked | Fixed: both `jc_join_v2` calls must send `e2e` |
| 3 | Low | The test rebuilt most of `sgnBackend` | Fixed: reuses it (two small options added: `me`, `auth`); the repeated `./stub` require is gone |
| 4 | – | ROADMAP's RBR entry said "built" | Fixed: merged and live (#204; the new tagline is on commons.ae) |

What the clean-up can't cover: a run stopped by hand. The script prints the account's email at the start for that.

## Tests
- `sgn-signup.spec.js`: Chromium 25 / 25, WebKit 25 / 25. `ahs-signup` and `sgn-screens` share the changed helper: Chromium 17 / 17.
- The clean-up tests against 909cc7a's clean-up, all 5 fail: signed out → the account still exists; never joined → "cleanup-failed:NOT_MEMBER"; renamed control and endless walk → the test's time runs out; another email → no sign-in, so no check.
- Join without `community=e2e`: fails, both calls sent `jubail`.
- First version of the walk test against the old steps: fails at "Please enter your name." Without the terms box: "Please tick the box to continue." Without the name, the map box or Later: fails at that step.
- `frm-empty.spec.js` "intro community", EN + AR: 2 / 2. `repo-rules.test.mjs` passes; `.claude/verify.sh` green.
- **Not run on 2026-12-25: the script against the live backend (run 2026-12-26, below).** The stub can't show the live village list, name rules or push key. The script expects the village `test-village` (from its migration) and a push key.

## Pictures looked at
`docs/qa/frm-c/frmc-community-en.png`, `frmc-community-ar.png`: row 2 now reads "Search Homes by house number, or filter by village." / «ابحث في «المنازل» برقم المنزل، أو اختر قرية.». Same size and layout. The header also shows the new drawn name (RBR); the other 12 pictures still have the old lettering.

## ROADMAP statuses and evidence
| Entry | Now | Evidence |
|---|---|---|
| Server-side consent gate (R8, and the R7 launch-path list) | Done | #129 merged 2026-12-19; both CGT migrations in the repo, live per the manifest; `account.js` and `home.js` call the `_v2` RPCs |
| BKP R1–R4 | Done | #114 merged 2026-12-18; #119 records the install on the mini |
| Re-consent prompt | Done | #195, #200, #201 merged; `account.js` consent screen |
| First-run messages FRM-b/c/d | Done | #194, #196, #199 merged |
| Map tile fallback + Vantor credit | Done | #96 (R8F); `map.js` `tileerror` and credit; no "Maxar" under `commons/` |
| Toolbar label, U+061C | Done | #96; `rich.js`; no axe exemption left. Info text only: event descriptions allow U+061C |
| Pets chip wrap | Done | #96; still wraps on a phone, in a tidy box (R8F contract row 9) |
| RBR stage 1 (status line, R7 entry) | Merged and live | #204 merged 2026-12-25; new tagline read on commons.ae |
| Small leftovers (status line) | Done | This change; live run below |
| Light mode (after launch) | No such entry any more: main took it off the after-launch list (7c64160), so the light mode sentence of contract row 5 no longer applies | ROADMAP on main |

## Live run, 2026-12-26 (contract row 2)
1. First try: `1 failed` at the right-code step. The app answered "That code didn't work": the code used was an old one (the `e2e` join code was changed 2026-12-19). Clean-up: "auth user left (never joined), purged after 30 days", the case described in finding 1b.
2. With a new `e2e` join code (made on Zeeshan's word): `1 passed (7.7s)`, clean-up "no account left". Joined, claimed in `test-village`, pinned, signed out and in, deleted.

After merging main the same day: ROADMAP conflicts taken from main, keeping this lane's two statuses in the order line. `sgn-signup.spec.js` 27 passed (Chromium).

## Second code review (code-reviewer, at 5206a99)
0 critical, 0 high. It confirmed every earlier finding fixed, and found no path on which the clean-up deletes another account, hides the original failure or runs out of time.

| Severity | Finding | Disposition |
|---|---|---|
| Medium | The "renamed control" test gave the clean-up's own page load 1 s: a random failure on a slow runner | Fixed: the clean-up always uses the real 15 s limit, the test's page load too, and the error must name `#renamed` |
| Low | No test for a walk that ends well but leaves the account; the message could blame My Home's Delete when the check itself failed | Fixed: two tests, two messages |
| Low | `back.me` meant two things in `sgn-flow.js` | Fixed: renamed `meExtra` |

After these: `sgn-signup.spec.js` 27 passed in Chromium, 27 in WebKit (one run each).

`ahs-signup.spec.js` and `sgn-screens.spec.js` (they share `sgn-flow.js`): 34 passed, Chromium and WebKit. `.claude/verify.sh` green.

## Third code review (code-reviewer, at cbcda24)
0 critical, 0 high, 0 medium, 1 low. All three findings above confirmed fixed.

| Severity | Finding | Disposition |
|---|---|---|
| Low | If typing the join code or password times out in a hand run, Playwright's log probably prints the value in the terminal (not reproduced; the old script did the same) | Accepted: hand runs only, CI uses fake values. Raw failure output of a live run is never pasted or saved |

CODE-REVIEW: critical=0 high=0 head=cbcda24e1b7658dbf4a2da867424964d1c069a57

## Fourth code review (code-reviewer, at 44e58ab, after merging main)
0 critical, 0 high, 0 medium, 1 low (the two outdated rows in the ROADMAP table above): fixed in this file. Contract row 5 keeps its text, because the contract may not change after the evaluator's final round.

## Evaluator
## Evaluator — SMK, round 1 (final), 2026-12-26, HEAD 44e58ab, contract 9963e95c
Repo: (SMK worktree)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Smoke script walks today's whole sign-up path; a changed required step fails in CI | PASS | **Chromium, run here:** `sgn-signup.spec.js` → "27 passed (8.9s)", including "SMK: the real-backend smoke test's steps still walk the app, wrong code to deleted account". **CI run 51887051623 on 44e58ab:** the same SMK test passed in Chromium (`e2e shard 2`: 941 passed) and WebKit (`e2e-webkit shard 3`: 613 passed), with no failed, flaky or skipped counts. **Steps removed:** I changed `steps.js` in memory only, with no repo file touched, and ran the SMK test once per change. Each gave "1 failed" at the expected place: old steps from main → "Please enter your name."; no name → the same; no terms box → "Please tick the box to continue."; no map box → stays on "Your Home", never "Pin Your Home"; no Later → stays on `/commons/home/`. **Test diff read:** only additions to the spec, plus two options on the shared helper; nothing weakened |
| 2 | Script joins, claims and deletes on live `e2e`, before merge | HUMAN | The proof needs the live backend and a private join code, so I did not run it. The only evidence is the builder's record in `docs/qa/smk-review-2026-12-25.md`: a first try `1 failed` (old join code), then `1 passed (7.7s)`, clean-up "no account left". It is consistent with the code I read: "no account left" with a pass is only reachable when the walk succeeded and sign-in was then refused. It is still the builder's word. **Zeeshan must check:** accept the recorded run, or see its terminal output or confirm that no `+commons-smoke-` account remains in JubailCommons |
| 3 | Community intro pictures show today's row 2 wording, EN + AR; no other picture changes | PASS | Ran the named command with `SHOT_DIR` outside the repo → "2 passed". My two pictures are byte-identical (same SHA-1) to the committed ones. I opened old, new and mine. EN row 2 was "Homes lists the same homes. Search a number or pick a village.", now "Search Homes by house number, or filter by village."; AR now reads «ابحث في «المنازل» برقم المنزل، أو اختر قرية.». The only other difference is the header wordmark (the merged rebrand). These two are the only pictures in the file list |
| 4 | Listed ROADMAP entries no longer read as open | PASS | Searched the ROADMAP for every entry. Each is marked done: consent gate (lines 43 and 1159), R1–R4 (1393), re-consent (1170), FRM-b/c/d (33, 36, 1213), map tiles and Vantor (1193), `rich.js` label and U+061C (1225, 1227), Pets chip (1229), RBR stage 1 (33, 36, 844). `gh pr view`: #96, #114, #119, #129, #194, #195, #196, #199, #200, #201 and #204 are all MERGED. Code confirms `tileerror` and Vantor in `map.js`, no "Maxar" under `commons/`, U+061C in `rich.js`, both CGT migrations, and the `_v2` calls in `account.js` and `home.js`. The evidence table is in the review and the leftovers line says what this PR did. Note: line 36 keeps its dated "Status 2026-12-23" text ("next FRM-b…", "Then RBR stage 1"), followed at once by "Status 2026-12-24: batch 6 done"; I read that as history, not an open item |
| 5 | Every changed status is true; nothing reordered, removed or decided | PASS | `git diff origin/main -- docs/plans/ROADMAP.md` changes one line (36). RBR stage 1 "merged and live 2026-12-25 (#204)": PR merged 2026-12-25; "live" is inferred from deploy-on-merge, not checked on the site. The leftovers are proved by rows 1 and 3, except "one live run on `e2e`", which rests on row 2. No order change. Feedback email, Cats hide check, shared-link picture and light mode entries are untouched |
| 6 | No help page changes, because no screen changes | PASS | `git diff --name-only --no-renames origin/main`: 10 files, none under `commons/` |
| 7 | No protected file edited except ROADMAP.md; rule checks green | PASS | Of the protected list (quoted in the parallel-work skill), only `ROADMAP.md` is in the diff. `bash .claude/verify.sh` → repo-rules OK (R1–R9), design-guard OK, "verify: green", rc=0. The one other need (`docs/architecture.md`, backup R1–R4) is S1 in `docs/plans/SMK-shared-changes.md` |

PASS 6 · FAIL 0 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY

Proofs run (each once, one at a time, under the Playwright lock): `sgn-signup.spec.js` (mobile); `frm-empty.spec.js -g "intro community"` (mobile, `SHOT_DIR`); the SMK walk test with 5 in-memory changes (old steps, name, terms, map box, Later); `bash .claude/verify.sh`; git diffs and ROADMAP searches · CI checks read: run 51887051623, head 44e58ab, all success: `e2e shard 1` 941 passed, `e2e shard 2` 941 passed, `e2e-webkit shards 1, 2, 3` 613 passed each; every other PR check is also success
Contract: added in d6d7c78 (hash dcc10e9d). Against that version only "Ran:" notes and Pass/Fail cells changed; no Check or Proof changed. Intent check on record: PASS for dcc10e9d, `zgauba/commons`.
Possible flakes: none
Re-agreed rows: none
Disputes: none
What row 2 needs: Zeeshan's own acceptance of the recorded live run. An agent relaying it does not count.
Not blocking: the review's ROADMAP table still says "Done, live smoke run open" for the leftovers, although the same file records the live run of 2026-12-26.
Working tree clean after the run; my lock was released (the lock seen afterwards belongs to the `mha` worktree's run).

EVALUATOR: NOT READY head=44e58abac88924f4b3d1c6c84b27f51a3a1893f9 contract=9963e95c

### Row 2, extra evidence (builder, read-only query on JubailCommons, 2026-12-26)
One `+commons-smoke-` account exists, created 02:50 UTC: the first, failed try, which never joined and is purged after 30 days. The passing run left none. Zeeshan's acceptance of the recorded run is still needed.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=44e58abac88924f4b3d1c6c84b27f51a3a1893f9 contract=9963e95c
CODE-REVIEW: critical=0 high=0 head=44e58abac88924f4b3d1c6c84b27f51a3a1893f9
