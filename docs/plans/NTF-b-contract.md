# NTF-b — contract
Status: agreed 2026-12-27 (Claude; intent check). Built after Round A
Plan: /plan-change in session, 2026-12-27. Second of three parts: NTF-a Courts + Pets (live); NTF-b Marketplace + Borrow; NTF-c Cats, home, admins.

Zeeshan's words, 2026-12-26: "we need to make sure all modules have all the appropriate notifications"; "We just need to make sure we are clear in the notifications and digest section what we send out and when".

## The eight notifications
| Section | Notification | Goes to | When | On the phone (EN) |
|---|---|---|---|---|
| Marketplace | Is it still available? | Who posted the listing | Every 15 days after it was posted or last answered, once each time. Without an answer the listing is hidden 7 days later | "<Dining table>": "Still available? Tap to keep it listed." |
| Marketplace | Your listing ended | Who posted it | The day its 90 days are up | "<Dining table>": "Your listing has ended. Tap to relist it." |
| Borrow | Someone wants to borrow your item | The lender | 5 minutes after the request; several become one | "<Drill>": "A neighbour would like to borrow it. Tap to answer." |
| Borrow | Your request was accepted | Who asked | 5 minutes after the lender confirms | "<Drill>": "Your request was accepted. Tap for details." |
| Borrow | Your request wasn't accepted | Who asked | 5 minutes after a decline, or when it is lent to someone else | "<Drill>": "It isn't available this time." |
| Borrow | Return it tomorrow | Who borrowed it | 09:00 the day before the return date, if it was lent before then | "<Drill>": "Due back tomorrow." |
| Borrow | It's overdue | Who borrowed it | 09:00 the day after the return date, once | "<Drill>": "It was due back yesterday." |
| Borrow | Still lending this? | The lender | Every 6 months, once each time. The item is hidden 14 days later | "<Drill>": "Still lending it? Tap to keep it listed." |

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Each of the eight is queued for exactly the person in the table and nobody else. Nobody with that kind or that section off, nobody in another community, nobody without a device gets one | New SQL slice: one case for every trigger in the table's "When" column, one per exclusion. "Your request wasn't accepted" has two: a decline, and the item lent to someone else. Ran: `tests/sql/s82_ntfb_market_borrow_push.test.sql`, section "row 1", M01 to M17 (decline M08, lent to someone else M06, left out M16). In the rehearsal, 4,424 checks, PASS | Pass |
| 2 | What stopped being true is never sent: a listing already confirmed, sold, closed or hidden; a request withdrawn, answered or older than 3 days; an item already returned; a return date moved or removed; a section switched off | Same slice: change the state after queuing, then claim. Ran: `tests/sql/s82_ntfb_market_borrow_push.test.sql`, section "row 2", M20 to M23: changed after queuing, then claimed | Pass |
| 3 | Nobody is flooded and nobody is forgotten: "Is it still available?" goes out once in every 15-day round and "Still lending this?" once in every 6-month round, again each time the round after an answer is up; each ending, reminder and overdue notice is sent once per listing or loan and date; requests for one item join into one; nothing between 22:00 and 07:00 | Same slice, the daily job run twice; a listing confirmed on day 15 is asked again on day 30, and an item confirmed at 6 months again at 12. Ran: `tests/sql/s82_ntfb_market_borrow_push.test.sql`, section "row 3", M40 to M49 and M54 to M60: job run twice, next round after an answer, joined requests (M04), night (M47, M48) | Pass |
| 4 | A failure while queuing never stops anyone saving a listing, a request or a loan, and shows in App Health | Same slice: force the failure, check the save and the notice. Ran: `tests/sql/s82_ntfb_market_borrow_push.test.sql`, section "row 4", M50 to M53: the queue is broken on purpose, the saves go through, the notice is there | Pass |
| 5 | The phone text matches the table in English and Arabic, and the app never adds a person's name, a home, a phone number or a price (the title is what the resident typed) | `tests/push/push.test.mjs`: exact text for each kind, and the data the sender receives contains none of those. Ran: `tests/push/push.test.mjs` "the eight Marketplace and Borrow kinds, exact text" (17 of 17 pass; CI `push-tests`); `tests/sql/s82_ntfb_market_borrow_push.test.sql` section "row 5", M61 to M63 | Pass |
| 6 | Tapping one opens that listing or item, signed in, on a phone where Commons is closed, open, or open in the background | `tests/push/push.test.mjs` for the address; `push.spec.js` opens each. Ran: `tests/push/push.test.mjs`, same test, for the address, and "every kind to an iPhone carries its own link"; `push.spec.js` "the address a Marketplace or Borrow notification opens"; `sw.spec.js` for a tap with no Commons window and with one open, in front or not. CI `e2e`, `e2e-webkit`. Also when the item is off the board or the borrower has left their home: `tests/sql/s82_ntfb_market_borrow_push.test.sql` section "row 6" (M64 to M69 and M90 to M93: sent, then opened as that person) and `push.spec.js` "a return reminder opens the borrowed item when …" | Pass |
| 7 | My Home → App → Notifications shows Marketplace and Borrow groups that behave like today's: closed at first, the count under the name as today's groups say it ("All on" with every one on, "1 of 2 on" with some, "All off" with none), one switch each and one for all, each only when its section is on. Under every name is a line saying when it is sent, and every line is true: it also says that a request nobody answers in 3 days ends without a notification | `push-groups` spec extended, EN and AR, Chromium and WebKit; the slice compares the times in the lines with the database's. Ran: `push-groups.spec.js` (six groups, EN and AR, the 320 px test) and `push.spec.js` "every kind says when it is sent"; CI `e2e`, `e2e-webkit`; `tests/sql/s82_ntfb_market_borrow_push.test.sql` section "row 7", M70 to M72 | Pass |
| 8 | Everyone who already has notifications on gets the eight switched on and keeps every earlier choice; someone who switched everything off stays off | SQL slice, and a before and after probe around the migration. Ran: `tests/sql/probes/ntfb_prefs_before.sql` and `_after.sql` in the rehearsal, PASS; `tests/sql/s82_ntfb_market_borrow_push.test.sql` section "row 8", M73, M74 | Pass |
| 9 | Events, Courts, Pets and parcel notifications and Send Me a Test work as before | Existing push slices, `tests/push` and push specs all pass. Ran: The whole SQL suite in the rehearsal (`s60`, `s80`, `s81` for the earlier kinds), `tests/push` 17 of 17, CI `e2e` and `e2e-webkit` | Pass |
| 10 | Help → Notifications, Marketplace and Borrow list the eight in English and Arabic, named exactly as the switches are | Help specs; pictures looked at. Ran: `hlp-help.spec.js` "Help lists every notification with the screen's own words, EN and AR", now also the names in both sections; pictures `docs/qa/ntf-b/help-*.jpg`, looked at | Pass |
| 11 | The Notifications screen looks like today's, with two more groups | Side by side with today's, EN and AR, 320 and 375 px. Ran: `docs/qa/ntf-b/notifications-*.jpg`: today (main) beside this change, EN and AR, 320 and 375 px | Pass |
| 12 | Post-merge: on Zeeshan's phone, in e2e, a borrow request from another account arrives and opens that item | Zeeshan's check | |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Queue, sender, quiet hours, failure notice, the list of kinds | NTF-a (`20261226130000`) | REUSE: eight more rows |
| Timed reminders | `push_booking_scan`, every 15 minutes | REUSE the shape: one daily job at 09:00 community time |
| When a listing or loan needs its owner | `jc_market_for_me` (day 15, 90 days, 3 days, the day before, overdue, 6 months) | REUSE the same rules, so phone and For You never disagree |
| Switches and groups | `JC_PUSH_MODULES`, `commons/assets/push.js` | REUSE: two more groups |

Screens to match: Notifications → itself today. Help pages: Notifications, Marketplace, Borrow. Cost: none.

Agreed (Zeeshan, 2026-12-27: "add 'Your request wasn't accepted' and 'Still lending this?' for Marketplace and Borrow notifications"): these two are added to the mockup's six. Without the first, someone waits three days for an answer already given; without the second, an item disappears unnoticed.
Decided (Claude): a decline and "lent to someone else" read the same on the phone, so nobody is told on their lock screen that they were turned down.
Decided (Claude): overdue is sent once, to the borrower only. The For You card stays until the item is returned.
Decided (Claude): one change, database and app together, sender first, as in NTF-a.
Re-agreed 2026-12-27 (self): #7: "2 of 2 on" was a wrong quote of today's groups, which say "All on" when every one is on; the check now names all three states, so it asks for more than before and no longer contradicts "behave like today's".
Decided (Claude): the job runs every 15 minutes, not once a day. Listing questions go when they fall due (07:00 if that is at night), so the phone and For You agree; only the two return reminders keep to the 09:00 hour.
