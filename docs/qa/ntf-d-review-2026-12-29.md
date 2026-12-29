# NTF-d: someone asks to join a full home. Review, 2026-12-29

Tier 3 (database). PR zgauba/commons#252, contract `docs/plans/NTF-d-contract.md`.

| Reviewer | Verdict | Read at |
|---|---|---|
| `database-reviewer` | APPROVE: 0 critical, 0 high, 0 medium, 2 low | 9f037267 |
| `security-reviewer` | No material findings: 0 critical, 0 high, 0 medium, 1 low (older than this change) | 9f037267 |
| `code-reviewer` | APPROVE: 0 critical, 0 high, 0 medium, 3 low; re-read after the fixes: APPROVE, 1 low | 9f037267, dcbaf69e |

## Findings
| # | From | Finding | Disposition |
|---|---|---|---|
| 1 | Database, code | Two guards in the still-true check had no test: an old request announced again; an admin told about their own request | **Fixed**: `s84` F19 and F20. Each was rehearsed with its guard taken out and failed |
| 2 | Database | Someone with a waiting request can get a home another way; Approve then says they already have one | **Accepted**: the same rule as the Waiting for You list, as the contract asks; Decline works |
| 3 | Security | One person can ask to join the same full home again and again; each adds a row to the list (phones stay at one every 6 hours) | **Deferred**: older than this change; in ROADMAP as its own small change |
| 4 | Code | "27 earlier notifications": the screen has 26 | **Fixed**: a note under the contract; the 27 count Send Me a Test |
| 5 | Code | The English picture cut off the new row | **Fixed**: retaken on a taller screen |
| 6 | Code (re-read) | Contract row 9 says Pass while GitHub's browser runs were still going | **Closed**: both green on dcbaf69e before the final evaluator round |

## Tests
- Rehearsal on the copy: `REHEARSAL PASS`, 4,640 checks, 84 test files, with the data probe.
- Undo on the copy: the same structure as before (2,165 lines), earlier choices kept.
- Sender: 18 of 18. Browser: the changed specs locally, the whole suite on GitHub (`e2e`, `e2e-webkit`).

## Plan conformance
The code reviewer answered FOLLOWED for every row of the contract, the prior art table and the screens to match; row 13 can only be judged after the merge. No duplication found.

## Evaluator

### Evaluator — NTF-d, round 1 (interim), 2026-12-29, HEAD dcbaf69e, contract 71bfbaa4
Repo: /Users/zeegauba/code/commons/.claude/worktrees/ntfd

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | The fifth person queues one notification, due in 5 minutes, for the right admins only | PASS | `rehearse.sh` with the migration → "4640 checks passed: 84 test files" and `REHEARSAL PASS`. New slice `s84` goes through `jc_invite_create` / `jc_invite_accept`. F02: third and fourth queue nothing. F03: exactly the community admins with the kind on and a device; residents, Events, Pets, Cats, another community, kind off and no device are all in the fixture. F04: 5 minutes. F06: not the person asking, though an admin |
| 2 | At most one every 6 hours per admin, none lost, two within 5 minutes are one, quiet at night | PASS | Same run. `s84` F07 (n=2, one row), F08 (sent 1 hour ago → due in 5 hours; the other admin still 5 minutes), F09 (the later one is claimed), F10 (23:xx → 07:00) |
| 3 | Never sent when nothing is left to decide; still sent if only marked resolved | PASS | Same run. `s84` F11 to F14 loop: waiting and resolved are sent; approved, declined and account deleted → `over`; role ended → `not_admin`. Also F19 and F20 |
| 4 | A queue failure never stops the request, and shows in App Health under Organizer Tools | PASS | Same run: F17 and F18 force the failure; the request and its notice survive, and a `push_failed` notice is written. `admin-health.spec.js` passed; its every-kind list now ends with `admin_full`, named "Organizer Tools" / «أدوات المنظمين» |
| 5 | Exact phone text and address, EN and AR, nothing personal | PASS | `node --test push.test.mjs` → pass 18, fail 0. The test compares the whole payload, with a name, home and note planted in the input. I compared its strings with the contract: same |
| 6 | A tap opens Households with Approve and Decline, also after sign-in; role ended → ordinary page | PASS | `push.spec.js`: both "someone asks to join a full home (NTF-d)" tests, "role has ended… admin/?open=households", and "the households link for a former community admin who still runs Events" passed. `home.spec.js` `jcSafeNext` passed; it admits the address and refuses `&x=1` |
| 7 | Switch, name and line, community admins only, last; numbers match the database | PASS | `push.spec.js` "every kind says when it is sent" (en) and (ar), "community admin sees it"; `push-groups.spec.js` passed. `s84` F02 to F04 and F08 prove 4 people, 5 minutes and 6 hours; F16 refuses an Events organizer |
| 8 | Switched on for admins with notifications on; earlier choices kept; all off stays off | PASS | Data probe `ntfd_prefs_before` / `_after` in the same rehearsal: "probe: 1 checks passed" (7 people, exact lists). `s84` F15: someone made an admin later |
| 9 | The 27 earlier notifications, Send Me a Test and open pages work as before | CI-LATER | Local part passed: whole SQL suite 4,640 checks, push specs green, `push.test.mjs` 18 of 18. Waiting for the PR's `push-tests` (runs all of `tests/push`), `e2e` and `e2e-webkit` |
| 10 | The Notifications screen looks like itself plus one row, EN and AR | PASS | My own pictures at 375 px, before and after: `/private/tmp/claude-501/s/452658202413/scratchpad/ntfd-eval/pics/before-en.png`, `/private/tmp/claude-501/s/452658202413/scratchpad/ntfd-eval/pics/after-en.png`, `/private/tmp/claude-501/s/452658202413/scratchpad/ntfd-eval/pics/before-ar.png`, `/private/tmp/claude-501/s/452658202413/scratchpad/ntfd-eval/pics/after-ar.png`. One new last row in the same style. All 26 earlier rows have the same position and size, measured. The saved `docs/qa/ntf-d/notifications.jpg` agrees |
| 11 | Help listed in H3, Help itself unchanged, the test lets a kind through only while listed | PASS | `hlp-help.spec.js` passed. H3 names `admin_full`; no Help file is in the branch diff. The test requires `admin_full` in LAUNCH-legal-help.md, in backticks, before it skips it |
| 12 | Rehearsal passes; the rollback restores functions, trigger and choices | PASS | Rehearsal: 4,640 checks, meeting the 4,617 plus new ones. My own rollback run on the copy: structure before and after the undo identical (2,165 lines), while with the migration it differs in exactly the 2 functions and 1 trigger. Main's own suite after apply and undo: 4,617 checks, `REHEARSAL PASS`. My probe: the choices of all 7 people are back and the kind is gone |
| 13 | Post-merge: live matches the repo, sender version, files served | DEFERRED | Needs the live apply and deploy; can't run before merge |

PASS 11 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 1 → NOT READY (interim; ready for the final round)

Proofs run (each once):
- `tests/sql/rehearse.sh --before … --after … 20261229120000_ntfd_full_home_push.sql`
- `node --test push.test.mjs`
- `npx playwright test push.spec.js push-groups.spec.js home.spec.js admin-health.spec.js hlp-help.spec.js --project=mobile --workers=2` → 282 passed
- rollback on the copy: 3 structure reads, plus main's suite with migration and undo
- 4 pictures for row 10

CI checks read: none (interim)
Possible flakes: none
Re-agreed rows: none. No Check cell changed since the adding commit ca8c2be7; only proof results, Pass marks and one note on #9 were added.
Disputes: none

Notes:
- Intent check: PASS on record for the contract as added (9aa8b4ee, zgauba/commons).
- Test changes: none weakened. `s83` narrows two "last kinds" assertions to its own eight kinds, and `s84` F01 covers the new one. The Help exception is the one agreed in row 11.
- Row 10 method: the "before" pictures are this checkout with main's `push.js` and `wp.js` served in place of the branch's.
- `.github/` is untouched on the branch, and the working tree is clean after my runs. The browser lock was taken and released each time.
- The final round needs `push-tests`, `e2e` and `e2e-webkit` green on the judged code, with nothing still running.

EVALUATOR: NOT READY head=dcbaf69e4f8e2803ff34fa020840ace8c9b85a9b contract=71bfbaa4

### Evaluator — NTF-d, round 2 (final), 2026-12-29, HEAD dcbaf69e, contract 71bfbaa4
Repo: /Users/zeegauba/code/commons/.claude/worktrees/ntfd

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Fifth person asking queues one notification, due in 5 min, for the right admins only; third and fourth queue nothing | PASS | I ran `tests/sql/rehearse.sh` with the migration and the data probe → `4640 checks passed: 84 test files`, `REHEARSAL PASS`. I read `s84`: F02 to F06 go through `jc_invite_create` / `jc_invite_accept`. They cover the asker who is an admin, residents, Events/Pets/Cats organizers, another community's admin, kind off and no device |
| 2 | One every 6 hours per admin, none lost; two within 5 min are one; quiet 22:00 to 07:00 | PASS | Same rehearsal. `s84` F07 (one row, n=2), F08 (second request due at +5 h, the other admin's at +5 min), F09 (still sent), F10 (23:xx waits for 07:00) |
| 3 | Not sent once nothing is left to decide; still sent if only marked resolved | PASS | Same rehearsal. `s84` F11 to F14 loop over waiting, resolved, approved, declined, account and role, changing it after queuing and then claiming. F19 and F20 cover an old request and the admin's own request |
| 4 | A queue failure never stops the request, and shows in App Health under Organizer Tools | PASS | Same rehearsal: `s84` F17 and F18 force the failure. `admin-health.spec.js` passed in my run; it lists every kind including `admin_full`, with the section name in EN and AR |
| 5 | Phone text and address exact, EN and AR, no name, home or email | PASS | `node --test push.test.mjs` → pass 18, fail 0; "payload: the last nine kinds, exact text and address…" in the output. It compares the whole payload. I also matched the EN and AR sender text to the contract as first committed: identical |
| 6 | Tap opens Households with Approve and Decline, also after sign-in; ended role shows nothing of it | PASS | My browser run (282 passed) includes: the "someone asks to join a full home" tap, signed in and after signing in first; the ended role on `admin/?open=households`; "the households link for a former community admin who still runs Events"; and "jcSafeNext admits exactly…" |
| 7 | Switch, name and line as agreed, community admins only, last; numbers match the database | PASS | `push.spec.js` and `push-groups.spec.js` passed, EN and AR, exact text and order. The app strings match the agreed contract exactly. Numbers: `s84` F02/F03 (4 people), F04 (5 min), F08 (6 h) |
| 8 | Switched on for admins with notifications on; every earlier choice unchanged | PASS | Data probe in the rehearsal: `probe: 1 checks passed`. It has 7 people, including an admin with other kinds off, one with all off and one with no device. `s84` F15 covers someone made an admin later |
| 9 | The 27 earlier notifications, Send Me a Test and old pages still work | PASS | Whole SQL suite: 4,640 checks. CI on this exact HEAD: `push-tests` 18 pass, 0 fail (run 52475905098); `e2e` 1250 + 1250 passed and `e2e-webkit` 805 + 805 + 805 passed (run 52475905112). No failed, flaky or skipped tests in the logs, and the shards were not inherited. Push specs also passed locally. The `s83` edits only make room for the new kind; no earlier expectation is loosened |
| 10 | Notifications screen looks like itself plus one row, EN and AR | PASS | I took my own pictures of `origin/main` and HEAD at 375 px and looked at them: `/private/tmp/claude-501/s/452658202413/scratchpad/eval-ntfd-r2/side.png`. One new row, last under Organizer Tools; the count goes from "1 of 4" to "1 of 5". The measured position and size of all 26 earlier rows are identical in both languages. The repo's `docs/qa/ntf-d/notifications.jpg` shows the same |
| 11 | Help listed in H3 and unchanged; the test lets a kind through only while listed | PASS | `hlp-help.spec.js` passed. The diff has no file under `commons/help`. H3 names `admin_full`. I read the test: each kind in `later` must appear in LAUNCH-legal-help.md |
| 12 | Migration rehearses clean; rollback restores functions, trigger and choices | PASS | `REHEARSAL PASS` with 4,640 checks (4,617 + 23 new). I ran the rollback on the throwaway copy: structure without the migration and after migration + undo are both 2,165 lines with an empty diff. The migration alone changes exactly 2 functions and 1 trigger. Choices and the kinds table equal the snapshot taken before |
| 13 | Post-merge: live matches the repo, the sender is the reviewed version, new files served | DEFERRED | Marked `Post-merge:` in the agreed contract; needs the live apply, sender deploy and merge |

PASS 12 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → READY

Proofs run (each once):
- `tests/sql/rehearse.sh --before tests/sql/probes/ntfd_prefs_before.sql --after tests/sql/probes/ntfd_prefs_after.sql supabase/commons/migrations/20261229120000_ntfd_full_home_push.sql`
- the rollback on the copy, with structure and choices compared
- `node --test push.test.mjs`
- `npx playwright test --project=mobile --workers=2 push.spec.js push-groups.spec.js home.spec.js admin-health.spec.js hlp-help.spec.js`, under the lock
- my before/after picture script, under the lock. I took the pictures twice: my first screen height cut off the last English row. It is a picture script, not a test

CI checks read: `e2e` (2 shards, 2,500 passed), `e2e-webkit` (3 shards, 2,415 passed), `push-tests` (18 passed), all on head dcbaf69e. The branch changes nothing under `.github/`.

Contract history: added in ca8c2be7 (hash 9aa8b4ee). No Check cell changed and no row was removed. The Proof cells only gained results, and row 9 also gained the GitHub checks. One explanatory note on row 9 was added below the table.
Intent check: PASS recorded for 9aa8b4ee, zgauba/commons.
Possible flakes: none
Re-agreed rows: none
Disputes: none
The working tree is clean after my runs, and the lock is released.

EVALUATOR: READY head=dcbaf69e4f8e2803ff34fa020840ace8c9b85a9b contract=71bfbaa4

## Live, 2026-12-29
Approved by Zeeshan in session ("live once its checks pass"). Order: sender, database, then the merge.
- Sender: version 7, read back, the same as the branch; a call without the key gets 403.
- Database: `COMPARISON PASS` before (2,161 the same, 26 known, 0 unexplained) and after (the same numbers); history row there; 28 kinds.
- Choices: every earlier choice unchanged (compared by fingerprint); only `admin_full` was added.

## Merge evidence
TIER: 3
EVALUATOR: READY head=dcbaf69e4f8e2803ff34fa020840ace8c9b85a9b contract=71bfbaa4
CODE-REVIEW: critical=0 high=0 head=dcbaf69e4f8e2803ff34fa020840ace8c9b85a9b
