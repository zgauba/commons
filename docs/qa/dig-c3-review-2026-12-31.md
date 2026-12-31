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
