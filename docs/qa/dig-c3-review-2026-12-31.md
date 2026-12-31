# DIG-c3 — review, 2026-12-31: the digest in App Health
Contract: `docs/plans/DIG-c3-contract.md` (intent check PASS, `9e62ef8f`, fourth round). Migration `20270104100000_digc3_health.sql`.

## Database and security reviews
Round 1 on `4a1b3366`, round 2 on `8ba11d69`. After round 2 only the test slice changed.

| # | Review | Severity | Finding | What was done |
|---|---|---|---|---|
| 1 | Database | Critical | The two new `accepted_at` updates had no `where`. Supabase refuses those in every call through its API (`safeupdate`, confirmed on live, read only), so every accepted code and every sent digest would have failed. The copy can't show it | `where one` |
| 2 | Database | High | "Start Codes Again" called a function with the same fault | Repaired here |
| 3 | Database | High, already live | `jc_digest_code_take` had it too since DIG-b3: **no code could ever have been handed out**. Nobody met it, the digest is off and has no key | Repaired here |
| 4 | Database | High | An alarm a phone had taken counted as read, so App Health lost the problem | Own column `read_at`, set only in App Health or by hand |
| 5 | Database | Medium | No test could catch 1 to 3 | `s100` N08 searches every function; planting the fault makes it fail by name |
| 6 | Security | Medium | An empty place in the list of alarms shown switched off the "something new came in" refusal | `is not true`; N66b |
| 7 | Both | Low | More than 50 alarms could push out why it stopped | Those come first; N75. Left: 50 more spam reports in one hold could still push out another reason. It stays unread, so the row stays red |
| 8 | Security | Low | An owner without an account could resume without a line in the log | Resume refuses; stopping stays possible for them |
| 9 | Database | Low | A code report could slip in between the check and the restart; the tables were locked in the other order than elsewhere | The same lock as the report takes; order swapped |
| 10 | Database | Low | The blocked number goes down only when a code is accepted; "turned on" includes people waiting for a place | Said on the screen |
| 11 | Database | Low | With two time zones another zone's run clears "never started" | Accepted: there is one |
| 12 | Database | Low | N08 took a `where` inside brackets for the update's own | Brackets are removed first; N09 |

`DB-REVIEW: critical=0 high=0 medium=0 low=4 head=8ba11d69dd646fef25410100b3190845ba9db43a`
`SECURITY-REVIEW: critical=0 high=0 medium=0 low=1 head=8ba11d69dd646fef25410100b3190845ba9db43a`

## Rehearsal and live
- `rehearse.sh`: REHEARSAL PASS, 10,088 checks.
- `compare_live.sh` before: 2,494 the same, 26 known, 0 unexplained. With the undo on top: the same.
- Applied 2026-12-31, 17:59 UTC, after both reviews (17:56). `compare_live.sh` after: 2,506 the same, 26 known, 0 unexplained; the history row is there.
- A read-only query before and after: the digest on in 0 communities, 0 runs, 0 people, one open hold, by hand. No button was pressed on live and nothing was sent.

## Code review
First pass, on `9ce69a4b`: 0 critical, 0 high, 3 medium, 5 low. Second, on `33f2f61b`: 0 critical, 0 high, 0 medium, 3 low. Third, on `b6dba2d6`: nothing found. It ran no browser suite.

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Medium | In a stop by Commons, "Mark Warnings as Read" stayed after it had worked | Fixed: it shows only while something is unread. Tested |
| 2 | Medium | Stopped by hand, and then a reason of Commons' own: the row said "Commons stopped it by itself" | Fixed: words of its own. Tested |
| 3 | Medium | A stop by Commons stops codes too, but the screen said they go on until 70 | Fixed. Tested |
| 4 | Low | "Until tomorrow" was said when codes wait for the owner | Fixed. Tested |
| 5 | Low | With many warnings the question could leave out why it stopped | Fixed: that comes first. Tested |
| 6 | Low | A question that ended in "Open warnings:" with none | Fixed. Tested |
| 7 | Low | Left and opened again while a press was running: the old state stayed, and a failure wasn't said | Fixed. Tested, also when it fails while they are elsewhere |
| 8 | Low | Gaps in the tests, and stubs that answered other than the server | Closed |
| 9 | Low | "Codes go out again" on a full day, or while Commons keeps it stopped (the second found while fixing) | Fixed: each has its own sentence. Tested |

The new tests for 1 to 7 were run against the screen before the fix: they failed.

## Found while testing
- Pictures: in Arabic the day stood on the wrong side of "Resend". Fixed, with a test that fails without the fix. Too much empty space under the headings: fixed.
- The digest link test of MCO-c ran out of time on GitHub and was split there; here each part also checks that its last page left the community used last alone.
- `s99` H10a (CC-9a) let an empty answer pass for three of its four users, found by the last review of zgauba/commons#295. Fixed here: the whole suite passes, 10,088 checks, so none of those functions gives an empty answer.

## Checks run
- `admin-health.spec.js`: 60 of 60 in Chromium, 60 of 60 in WebKit. `button-case.spec.js` in WebKit: green. Contrast on the `organizer-health` rows: green.
- The full suite: green on GitHub, run 53027589046 on `6a1dcbbf`. After it only documents changed.

## Pictures
`docs/qa/dig-c3/`: everything wrong at once, stopped by hand (as it is today), and App Health with other checks failing; dark in English and Arabic at 390 and 320 px, light at 390, Arabic at 375. Nothing cut off.
**Zeeshan, 2027-01-01: "Yes to all six" and "Merge", in answer to the list of the six pull requests that asked for it. The pictures were offered there, not sent along (row 12).**

## Plan conformance
| Contract line | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| 1. Only the platform owner | FOLLOWED | `s100` N01 to N07; "only the platform owner sees the digest" |
| 2. State, readers, last morning, 7 days, codes apart | FOLLOWED | N10 to N27; "the numbers, in English and Arabic" |
| 3. When Resend last accepted one | FOLLOWED | N30 to N38 |
| 14. Blocked addresses, with the steps | FOLLOWED | N30 to N35; same browser test |
| 4. Stop Sending | FOLLOWED | N60 to N62, N72; "Stop asks once" |
| 5. Resume, with the open alarms; refused when something came in | FOLLOWED | N63 to N76; "Resume shows why it stopped" |
| 6. A sentence for each alarm; only those shown are read | FOLLOWED | N73 to N75; "every alarm the database can raise" |
| 15. The row's state | FOLLOWED | N40 to N52; "the row's state", 12 cases |
| 7. Codes again | FOLLOWED | N80 to N82; "codes again" |
| 8. In the admin log, without personal data | FOLLOWED | N69, N90 |
| 9. Nothing else changes | FOLLOWED | "Rehearsal and live" above |
| 10. Reviews before live | FOLLOWED | The two review lines above |
| 11. Small phones, Arabic, light and dark | FOLLOWED | Two rows in `theme-screens.js`, and App Health's own; the sheets |
| 12. Zeeshan's yes to the pictures | FOLLOWED | Zeeshan's word above |
| 13. The rest as before | FOLLOWED | GitHub run 53027589046 on `6a1dcbbf`: `e2e` 4 of 4, `e2e-webkit` 6 of 6 |
| Decided: owner only, no switching on from here, blocked by a digest under "came back" | FOLLOWED | N01 to N04; no such button; the words under Blocked addresses |

**Accepted, rows 9 (the live results):** Zeeshan, 2027-01-01: "Yes to all six" and "Merge", in answer to the list of the six pull requests that asked for it.

## Evaluator
### Evaluator — DIG-c3, round 2 (final), 2027-01-01, HEAD aaae5636, contract 5dc54dc2
Repo: (this branch's worktree)

I ran every local proof again on this HEAD. "Rehearsal" is this round's single run of `tests/sql/rehearse.sh`: REHEARSAL PASS, 10088 checks, 100 test files. It includes `s100_digc3_health`, where a failed N-check fails the run. "Browser spec" is this round's single run of `specs/admin-health.spec.js`: 120 passed (Chromium and WebKit), 0 failed.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Only the platform owner reads, stops and resumes | PASS | Rehearsal: N01 to N07, all 5 functions refused for community admin, member, signed out and service_role; nothing written. Browser spec: "only the platform owner sees the digest; nobody else's App Health asks for it" |
| 2 | Hold and why, counts, codes apart, counts only | PASS | Rehearsal: N10 and N11 (exact fields), N20 to N27 (readers, 7 days, last morning, 70 by either count), N90 (no marked name, address, id or community in the answer). The words are in my pictures |
| 3 | When Resend last accepted a digest or a code; "none yet" | PASS | Rehearsal: N30, N34, N36 to N38 (written only by an accepted code or a sent digest). Pictures show "Resend hasn't accepted a digest or a code yet" and its Arabic |
| 14 | Blocked addresses: count, steps, "came back" note | PASS | Rehearsal: N30 to N35. Browser spec: "the numbers, in English and Arabic", 6 bullets in each. Pictures show the steps and the "came back" bullet in both languages |
| 4 | Stop holds everyone at once; no run or hand-over on hold | PASS | Rehearsal: N60 to N62, N72, and the existing hold checks in the same run (s88 G31, s93 K47). Browser spec: "Stop asks once; a No does nothing" |
| 5 | Resume shows the open alarms; refuses if something came in | PASS | Rehearsal: N63 to N68, N66b, N71, N76. Browser spec: "Resume shows why it stopped; something new in between is shown, not wiped" |
| 6 | A sentence per alarm in EN and AR; only shown alarms are read | PASS | Browser spec: "every alarm the database can raise has its own sentence", with the list read from the migration's own check. Rehearsal: N67, N73, N74 |
| 15 | The row's state | PASS | Rehearsal: N40 to N52. Browser spec: 12 state cases, plus every field left out or odd in turn gives "couldn't check", without buttons |
| 7 | Codes can be started again, with their own question | PASS | Rehearsal: N80 to N82. Browser spec: "codes again, and warnings marked as read, each with its own question" |
| 8 | Stop and resume in the admin log, no personal data | PASS | Rehearsal: N62, N69, N82. The log lines hold only the action and `{}` |
| 9 | Nothing else changes in the database; live equals the repo; undo exact; live state as it was | HUMAN | The local half passes: the rehearsal above. `compare_live.sh` (before, after, with the undo) and the read-only query need the live database, which I must not reach. Zeeshan must check or accept: comparison PASS with 0 unexplained in all three, digest on in 0 communities, 0 runs, one open hold by hand |
| 10 | Database and security reviews: 0 critical, 0 high before live | PASS | From the reviewers' own transcripts, read in round 1: security 0 critical / 0 high at 17:56:24 UTC, database 0 / 0 at 17:56:41 UTC, both on `8ba11d69`. The apply command was issued at 17:59:47 UTC. `git diff 8ba11d69 HEAD -- supabase` is still empty. The saved review now says 17:59 UTC, which matches |
| 11 | Small phones, Arabic, light and dark | PASS | 24 new pictures: the 2 new rows at 390, 375 and 320 px, EN and AR, dark and light. I viewed them as side-by-side sheets of the digest part in (a temporary folder). Nothing in the digest part is cut off and every button is on one line. Contrast and button checks: 22 passed. The automatic contrast scan covers these rows in English only; Arabic I judged by eye |
| 12 | Zeeshan has seen the pictures and said yes | HUMAN | The review still says "not yet asked (row 12)". Zeeshan must look at the sheets in (this branch's worktree), and his word must be quoted in the review |
| 13 | The rest of App Health and the app as before | PASS | CI run 53027589046 on `6a1dcbbf`: conclusion success, first attempt. It really tested; no shard inherited a result. `e2e` 760+759+759+759 passed, `e2e-webkit` 491+491+491+491+490+490 passed, no failed or flaky tests. `6a1dcbbf` is an ancestor of HEAD, and only 2 files under `docs/` changed since. `e2e` and `e2e-webkit` are also green on HEAD, inherited |

PASS 13 · FAIL 0 · DEFERRED 0 · HUMAN 2 · CI-LATER 0 → NOT READY

**What is left:** only rows 9 and 12, and both need Zeeshan. No builder work is open. Round 1's failure on row 13 is cleared by the new run.

Intent check: a recorded PASS exists for all 5 contracts the branch adds, at the hash as added: CC-9a c0835eda, DIG-c1 90102e48, DIG-c2 97593763, DIG-c3 9e62ef8f, MCO-c 75f233b5.
Contract drift: only the Pass/Fail column changed since 3cd4546a. No Check or Proof was changed and no row removed.
Tests changed by the branch: none since round 1, when I read the diffs of the changed SQL tests and most of the changed browser and email tests and found nothing weakened.
`.github/`: no change on the branch.

Proofs run (each once this round, one at a time): `tests/sql/rehearse.sh` · `npx playwright test specs/admin-health.spec.js --workers=2` · `npx playwright test specs/a11y.spec.js specs/button-case.spec.js -g "organizer-health|…button labels…" --workers=2` · `playwright.theme.config.js -g organizer-health-digest` at 3 widths, dark and light · CI checks read: all 20 PR checks on HEAD pass; run 53027589046 (counts in row 13)
Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: NOT READY head=aaae56367d315dfd3e52399bd6c196a7b4519b65 contract=5dc54dc2

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=aaae56367d315dfd3e52399bd6c196a7b4519b65 contract=5dc54dc2
CODE-REVIEW: critical=0 high=0 head=540b37ede42371d46afc23580c8e097e84cf6f8f
