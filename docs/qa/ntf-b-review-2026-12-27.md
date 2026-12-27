# NTF-b review: Marketplace and Borrow notifications (2026-12-27)

## Carried over from PN (parcel alert, #227)
PN contract row 15 (post-merge, on Zeeshan's iPhone): **Pass**, 2026-12-27. A sample parcel alert in e2e was sent at 11:57 Dubai time.
Zeeshan: "When i clicked the parcel notification, it opened the homepage with the parcel For You card right at the top".
The "Mishmish found" notification (NTF-a, sent about 12:00) arrived too and opened the pet's page (Zeeshan, same day).

## Database review, round 1 (database-reviewer, at 6034703): 0 critical, 0 high, 1 medium, 4 low
| Severity | Finding | Done |
|---|---|---|
| Medium | After a sender outage, a leftover unsent row could repeat a return reminder up to four times | Fixed: leftover rows are closed first (job and request trigger). Test M49 |
| Low | A listing hidden for a while and shown again the same day was never asked | Fixed: a row closed without being sent isn't "told". Tests M54, M55 |
| Low | Withdrawing and asking again buzzes the lender each time | Fixed, see the security review |
| Low | The whole hour from 09:00 missed (an outage) = no return reminder | Accepted: the For You card still shows |
| Low | A probe's comment said the migration was live | Fixed |

## Security review, round 1 (security-reviewer, at 6034703): 0 critical, 0 high, 1 medium, 3 low
| Severity | Finding | Done |
|---|---|---|
| Medium | Ask, withdraw, ask again: up to 10 notifications a day for one lender | Fixed: once told of a person's request for an item, their withdrawing and asking again within 24 hours says nothing new. The switch's line and Help say so. Tests M56 to M59 |
| Low | A lender who moves the return date every day makes a reminder every day | Accepted: one per return date is what was agreed, and the borrower can switch it off |
| Low | A lender can rename the item before answering; the new title reaches the asker's phone | Accepted: the title is what the resident typed (contract row 5); a hidden listing is never named |
| Low | Someone removed from their home still got answers they can't open | Fixed for answers; whoever still holds an item keeps its return reminders |

## Round 2: database and security (both at `12d1f7d`), and the code review (at `12d1f7d`)

Database: 0 critical, 0 high, 0 medium, 1 low. Security: 0 critical, 0 high, 0 medium, 2 low. Code: 0 critical, 0 high, 2 medium, 3 low.
Round 1's findings are closed or accepted as recorded above.

| Finding | From | Disposition |
|---|---|---|
| A neighbour withdraws before the lender is told, someone else asks and the lender is told, the first asks again: no notification | database (low), security (low) | Fixed: only a notification sent while that person's earlier request was waiting counts. Test M60 |
| Asking for item after item of one lender still notifies once per item | security (low) | Accepted: each is about a different item; 10 requests a day is the cap |
| At 320 px in English the Marketplace switch dropped under its name | code (medium) | Fixed in `home.css` for phones under 360 px. New test at 320 px, EN and AR; it fails on the old layout |
| Help → Marketplace didn't name its two notifications | code (medium) | Fixed, EN and AR. The Help test now checks that both sections name theirs |
| "Return it tomorrow" said "if you borrowed it before then"; the date can also be set late | code (low) | Fixed: "if the date was set before then", on the screen and in Help, EN and AR |
| The statement that closes a leftover row is written twice | code (low) | Accepted: three lines, one for an item and one for a person and item |
| The plan said "one daily job at 09:00"; the job runs every 15 minutes | code (low, and conformance row 2) | A Decided line in the contract says why |

After the fixes: rehearsal on the separate copy PASS, 4,400 checks, probe included. Chromium `push`, `push-groups`, `hlp-help`: 157 passed.
Rule checks green. Pictures retaken in `docs/qa/ntf-b/`; EN and AR Notifications at 320 px and Help → Marketplace looked at.

## Round 3 rechecks (at `e112970`)
Database: the withdraw-and-ask gap is closed, nothing new; 0 critical, 0 high, 0 medium. Code: 0 critical, 0 high, 0 medium, 2 low:
the statement written twice (accepted above), and the retaken Notifications pictures had lost today's screen. Fixed: each picture in
`docs/qa/ntf-b/notifications-*` again shows today's screen (main) beside the new one.

### Plan conformance (code-reviewer)
| Plan row | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| Queue, sender, quiet hours, failure notice, list of kinds: reuse NTF-a | FOLLOWED | migration: eight rows in `jc_push_kinds`, `push_enqueue`, `push_fail` |
| Timed reminders: reuse the shape of `push_booking_scan` | FOLLOWED, as amended | the Decided line on the 15-minute job |
| Same rules as `jc_market_for_me` | FOLLOWED | `jc_private.push_market_ok` |
| Switches and groups: reuse `JC_PUSH_MODULES` | FOLLOWED | `commons/assets/push.js:92-93` |
| Screens to match: Notifications matches itself today | FOLLOWED | `docs/qa/ntf-b/notifications-*`, `push-groups.spec.js` at 320 px |
| Help: Notifications, Marketplace, Borrow, EN and AR | FOLLOWED | `content-start.js`, `content-sections.js`, `hlp-help.spec.js` |
| The Decided lines | FOLLOWED | migration and `push.ts` |
| No duplicated shared code | One small repeat, accepted | the statement that closes a leftover row |

## Live, 2026-12-27
| Step | Result |
|---|---|
| Combined with main (#228, #231): rehearsal | PASS, 4,400 checks, and the before and after probe |
| GitHub at `6cfe29b`: every check | Pass, both full browser suites included |
| Code review at `6cfe29b` | 0 critical, 0 high, 0 medium, 1 low (accepted above) |
| Comparison before | PASS: 2131 items the same, 26 known differences, 0 unexplained |
| Sender | Version 5, read back: the same files as this branch |
| Migration applied, 12:46 Dubai time | History row there, 95 migrations; job `jc-push-market` active; 19 kinds; the one person with notifications on now has 18 of the 19 (the count before wasn't read; the probe covers that nobody's choices change) |
| Comparison after | PASS: 2137 items the same, 26 known differences, 0 unexplained |
| Supabase's security advisors | Same categories; 5 and 201 callable functions, as before |

### NTAP2 (#228) and earlier rows, recorded here because their pull requests are merged
- NTAP2: merged 2026-12-27 on Zeeshan's word, which accepted its four iPhone rows; its Help text is live.
- NTAP contract row 8 (#226): **Fail** on the live app; NTAP2 replaced that approach.
- NTF-a contract row 14: a missing-pet notification (marked by Claude in the test community) arrived and opened that pet's page on Zeeshan's iPhone, 2026-12-27 (after NTAP2).

## Evaluator
### Evaluator — NTF-b, round 1 (final), 2026-12-27, HEAD 211b4c6, contract 9ffee950
PASS 10 · FAIL 1 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → NOT READY. Rows 1 to 5 and 7 to 11 PASS, row 12 DEFERRED (Zeeshan's phone).
Row 6 **FAIL**: "Return it tomorrow" and "It's overdue" were sent but the tap was refused (a) when the lender hadn't answered "Still lending
this?" for 14 days (NOT_FOUND) and (b) when the borrower had left their home (NO_HOME).

**Fixed** with a second migration, `20261227150000_ntfb2_borrower_opens_item.sql` (the first was already live): whoever has the item can always
open it, and whoever was answered in the last 7 days can while they have a home. A hidden item stays closed, a neighbour gets nothing new, and no
number is shown off the board. Tests: s82 M64 to M69 (16 checks), three in `push.spec.js`.
The first draft started from an older body of `jc_market_get` and would have undone FBM's fix; the rehearsal stopped it (MG01). Rebuilt on the newest body.
Rehearsal: PASS, 4,416 checks. Chromium `push` and all `marketplace` specs: 136 passed.

### Reviews of the fix (at `e2f834b`)
Security: 0 critical, 0 high, 0 medium, 2 low. Database: 0 critical, 0 high, 0 medium, 3 low. Code: 0 critical, 0 high, 1 medium, 2 new low.

| Finding | From | Disposition |
|---|---|---|
| An item opened this way still offers Report and Ask to Borrow, which are refused, and reads "Available" | code (medium), database (low), security (note) | Fixed: the server says `off_board`; the page then shows "Not available" and one line, EN and AR, and no such button. Pictures `docs/qa/ntf-b/item-off-board-*.jpg` |
| Photo paths are returned but storage refuses the files | all three (low) | Fixed: no photo paths off the board, so the page shows the usual placeholder. The storage rule stays as strict as it was |
| The 7-day limit, no home, hidden after an answer, and "lent to someone else" weren't tested | security, database (low) | Fixed: M90 to M93, for both answers |
| Someone removed from their home can read the item for as long as they hold it | security (low) | Accepted: they hold the lender's property and need to know whose it is. No number, no names |
| The rollback left the history row | database (low) | Fixed |
| The browser stand-in showed "Available" for a lent item | code (low) | Fixed, and the status is checked |

After these: rehearsal PASS, 4,424 checks. Chromium `push` and `marketplace` specs: 140 passed. Rule checks green.

### Rechecks of the fix (at `c3ceb5f`)
Security: 0 critical, 0 high, 0 medium, 1 low (accepted above). Database: 0 critical, 0 high, 0 medium, 1 low. Code: 0 critical, 0 high, 0 medium, 1 new low.

| Finding | Disposition |
|---|---|
| Nothing in the database tests would notice the photo paths coming back (database, low) | Fixed: M66 now has a photo, returned on the board and not off it |
| Asked again after an answer, then the item left the board: Withdraw was gone (code, low) | Fixed, with a test in `push.spec.js` |

Rehearsal PASS, 4,424 checks. Chromium `push` and `marketplace` specs: 141 passed.

### The fix on live, 2026-12-27
Code review at `ab27704`: 0 critical, 0 high, 0 medium, 1 low (accepted). GitHub at `ab27704`: every check passes, both full browser suites included.
Applied 13:22 Dubai time. Comparison before and after: PASS, 2137 items the same, 26 known differences, 0 unexplained. Read back: history row there,
96 migrations, `jc_market_get` still for signed-in people only. `jc-push-market` ran at 13:00 and 13:15, both succeeded; nothing was due.
