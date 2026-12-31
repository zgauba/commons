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
**Zeeshan's word on the pictures: not yet asked (row 12).**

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
| 12. Zeeshan's yes to the pictures | WAITS | |
| 13. The rest as before | FOLLOWED | GitHub run 53027589046 on `6a1dcbbf`: `e2e` 4 of 4, `e2e-webkit` 6 of 6 |
| Decided: owner only, no switching on from here, blocked by a digest under "came back" | FOLLOWED | N01 to N04; no such button; the words under Blocked addresses |
