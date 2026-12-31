# DIG-c3 — contract: the digest in App Health
Status: agreed 2026-12-31 (Claude; intent check)
Third and last part of DIG-c (`DIG-plan.md` sections 7, 8 and 12; `DIG-b-plan.md` sections 5 and 6), on top of c1 and c2. Help, Privacy and Terms wait for launch (`LAUNCH-legal-help.md`).
Database and app. **The digest stays off in every community and everyone stays on hold.** Nothing here sends an email or switches anything on, and no test presses a button on the live database.

Zeeshan's words:
- 2026-12-26: "make sure we are clear in the notifications and digest section what we send out and when".
- Agreed with the plans of 2026-12-29 and 2026-12-30: App Health shows emails sent, failed, bounced and reported; "buttons to stop and resume in App Health: DIG-c. Until then, stopping and resuming is one line of SQL, done by hand"; when Resend last accepted an email; never a name, address or home.

## Screens to match
| New | Must match | What is reused |
|---|---|---|
| Row "Email digest" in App Health, for the platform owner only | The rows "Notifications" and "Storage" | the same row, states and colours |
| Stop and resume, and the open alarms, under it | App Health's own buttons | `.btn`, the shared confirm, the message line |

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Only the platform owner can read the digest's state or stop and resume it. A community admin, a member and someone signed out are refused by the server, and a community admin's App Health looks as today | New SQL slice, each role; `admin-health` browser spec, owner and admin | Pass, 2026-12-31: N01 to N07; owner and admin in `admin-health` |
| 2 | The owner sees whether sending is on hold and why, in how many communities the digest is on, how many people get it Daily and Weekly, the last morning's run (sent, failed, nothing to say), and in the last 7 days how many digests were sent, failed, came back, were reported, stopped and confirmed. **Code emails are counted apart**: how many went out today, and whether codes have stopped for the day (at 70 emails by our count or Resend's, whichever is higher). Counts only: never a name, address, home or person's id | SQL slice: the answer's exact fields, with marked test people whose data must not appear | Pass, 2026-12-31: N10, N11, N20 to N27; both languages |
| 3 | The owner sees when Resend last accepted a digest or a code; the words say it is about those two, and "none yet" until there is one | SQL slice: written by an accepted code and by a sent digest, not by a refused, failed or blocked one | Pass, 2026-12-31: N30, N34, N36, N38 |
| 14 | **Blocked addresses**: how many people's address Resend blocks, as found when they asked for a code; never the address. With the steps to unblock one at Resend, as bullets. The screen says that an address found blocked when a digest was sent is counted under "came back", with the same steps beside it | SQL slice: blocked, unblocked and a person who left; browser spec, English and Arabic | Pass, 2026-12-31: N30 to N35; both languages |
| 4 | **Stop Sending** holds everyone at once, after one confirmation, and works when it is on hold already. No morning's run starts and no digest is handed over while on hold | SQL slice, with the existing hold checks still green | Pass, 2026-12-31: N60 to N62, N72 |
| 5 | **Resume** asks first and shows the open alarms, so it can't be pressed without seeing why it stopped. What came in between reading and pressing is not wiped: the server refuses and the screen shows it | SQL slice: an alarm added between the two; browser spec | Pass, 2026-12-31: N63 to N68, N71, N76; browser spec |
| 6 | Each alarm has a sentence in English and Arabic that says what happened, never who. Resuming marks as read only the alarms that were shown | Browser spec: the list of alarms read from the database's own check, so a new one without words fails | Pass, 2026-12-31: N73 to N75; every kind the database allows has words in both languages |
| 15 | **The row's state. Problem (red):** a hold Commons set itself, a run that never started or never finished, any other alarm not marked as read, codes stopped after returned or reported emails, or the watch that raises the alarms off or silent for an hour (`digest_ok` in `jc_health`). **For information (never OK):** on hold by the owner's hand, or the digest on in no community, when nothing red applies. **OK:** only when none of these holds. **Couldn't check:** any missing or odd field in the answer | SQL slice: the answer in each case; browser spec: each state, and each field left out or odd in turn | Pass, 2026-12-31: N40 to N52; 12 states in the browser spec |
| 7 | Codes stopped after returned or reported code emails can be started again from here too, with its own question | SQL slice; browser spec | Pass, 2026-12-31: N80 to N82; browser spec |
| 8 | Stopping and resuming are written to the admin log, without personal data | SQL slice | Pass, 2026-12-31: N69, N90 |
| 9 | Nothing else changes in the database: all earlier checks pass, live equals the repository before and after, and the undo puts it back exactly. After the apply: the digest on in 0 communities, 0 runs, the hold as it was | `tests/sql/rehearse.sh`; `compare_live.sh` before, after and with the undo; a read-only query | Pass, 2026-12-31: REHEARSAL PASS, 10,088 checks; live comparison 0 unexplained before, with the undo and after; digest on in 0 communities, 0 runs, the hold as it was |
| 10 | A database review and a security review find nothing critical and nothing high before anything goes live | `docs/qa/dig-c3-review-<date>.md` | Pass, 2026-12-31: 0 critical, 0 high left after round 2 |
| 11 | Small phones, Arabic, light and dark: nothing cut off, contrast right, every button on one line | Rows added to `theme-screens.js`; pictures at 390, 375 and 320 px | Pass, 2026-12-31: 18 pictures looked at; the `organizer-health` rows pass the contrast and button checks |
| 12 | **Zeeshan has seen the pictures and said yes before the screen goes live** | Sheets in `docs/qa/dig-c3/`; Zeeshan's word, quoted in the review (HUMAN) | Pass, 2027-01-01: Zeeshan said yes, quoted in the review |
| 13 | The rest of App Health and the app are as before | GitHub's `e2e` and `e2e-webkit` green on the PR | **Pass**: run 53027589046 on `6a1dcbbf`, all 10 parts |

Decided (Claude): **"last accepted" covers digests and codes, not feedback and alert emails**: those are sent by other jobs, straight from the database, and the question here is whether the digest's sender still works.
Decided (Claude): **blocked addresses found by a digest stay under "came back"**: Resend tells the two apart, but Commons records both as "bounced" (`DIG-b-plan.md` section 6), because for the person the result is the same: paused, with the reason. Counting them apart means changing the live function that receives Resend's messages; it can go with that function's next change.
Decided (Claude): **no "rolled over" number**: DIG-a1 dropped rolling over.
Decided (Claude): **owner only, not community admins**: the hold is for the whole platform, and so are Resend's limits.
Decided (Claude): **the digest is still switched on for a community by hand**, not from here: that is the trial's step (DIG-d), and it needs Zeeshan's yes that day.
