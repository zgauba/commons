# NTF-d — contract: someone asks to join a full home
Status: agreed 2026-12-29 (Claude; intent check)
Plan: /plan-change in session, 2026-12-29. One more notification kind on top of NTF-c (live). Database, sender and app.

Zeeshan's words, 2026-12-29: asked "Fifth person waiting to join a full home: notify admins? I recommend yes", he said "Yes". Then: "Start both lanes: the full-home notification, live once its checks pass, and the Events redesign, pictures first." What he had been told before that: for community admins only, a tap opens the request, at most one every 6 hours per community, every request still shows in Organizer Tools. Earlier, 2026-12-16: "Approve, drop over_cap": Events organizers are not told, because they can't open the request.

"A full home" = one that already has 4 people, the limit the app has today. The fifth person, and anyone after, accepts an invite and then waits for a community admin.

## The notification
| Goes to | When | On the phone (EN) | On the phone (AR) | A tap opens | What stops repeats |
|---|---|---|---|---|---|
| Community admins, not the person asking | 5 minutes after someone accepts an invite to a full home | "Organizer Tools": "Someone is asking to join a full home. Tap to approve or decline." | «أدوات المنظمين»: «يطلب شخص الانضمام إلى منزل اكتمل عدد أفراده. اضغط للموافقة أو الرفض.» | Organizer Tools → Households, where the request is at the top with Approve and Decline | At most one every 6 hours; requests in between wait and arrive as one |

In My Home → App → Notifications, under Organizer Tools, last: "Someone asks to join a full home" · «طلب انضمام إلى منزل مكتمل». Line under it: "About 5 minutes after someone accepts an invite to a home that already has 4 people. At most one every 6 hours: later requests arrive together." · «بعد نحو 5 دقائق من قبول شخص دعوة إلى منزل فيه 4 أفراد. إشعار واحد كل 6 ساعات على الأكثر، والطلبات اللاحقة تصل معاً.»

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A fifth person accepting an invite to a home of 4 queues one notification, due in 5 minutes, for every community admin with the kind on and a device. Not for: the person asking (even if an admin), residents, Events, Pets or Cats organizers, admins of another community, an admin with the kind off or without a device. A third or fourth person joining queues nothing for admins | New SQL slice `s84`, through the app's own accept function. Ran: `s84` F01 to F06. In the rehearsal of 2026-12-29: PASS, 4,640 checks | Pass |
| 2 | At most one every 6 hours for each admin: a second request 1 hour after one was sent waits until the 6 hours are up and then goes, so none is lost. Two requests within the 5 minutes arrive as one. Nothing between 22:00 and 07:00 | `s84`. Ran: `s84` F07 to F10. In the rehearsal of 2026-12-29: PASS, 4,640 checks | Pass |
| 3 | Never sent once there is nothing to decide: approved, declined, or the person asking deleted their account, or the reader is no longer a community admin. Still sent if the notice was only marked resolved in App Health, because the request still waits | `s84`: change it after queuing, then claim. Ran: `s84` F11 to F14, F19, F20 (F19 and F20 each fail when their rule is taken out). In the rehearsal of 2026-12-29: PASS, 4,640 checks | Pass |
| 4 | A failure while queuing never stops someone asking to join, and leaves a notice in App Health under Organizer Tools' name | `s84` forces the failure; `admin-health.spec.js`, every kind in its list. Ran: `s84` F17, F18 (In the rehearsal of 2026-12-29: PASS, 4,640 checks); `admin-health.spec.js` passed | Pass |
| 5 | The phone text and address are exactly those above, in English and Arabic, with no name, home or email in them | `tests/push/push.test.mjs`, exact text. Ran: `tests/push`, 18 of 18 | Pass |
| 6 | A tap opens Households with the request and its Approve and Decline, also after signing in first. If the role has ended, the ordinary page and nothing about the request; someone who still runs Events sees Organizer Tools' home | `push.spec.js`, new rows in the three tap loops; `home.spec.js`, the list of allowed return addresses. Ran: `push.spec.js`, the tap loops and "the households link for a former community admin who still runs Events"; `home.spec.js`: passed | Pass |
| 7 | My Home → App → Notifications shows the switch, its name and its line as above, to community admins only, last under Organizer Tools; the numbers in the line match the database's | `push-groups.spec.js`, `push.spec.js`, EN and AR; `s84` for 5 minutes, 6 hours and 4 people. Ran: `push-groups.spec.js`, `push.spec.js`: passed; `s84` F01, F04, F08, F16 | Pass |
| 8 | Community admins who have notifications on get it switched on; every earlier choice stays exactly as it was, including Organizer Tools kinds they switched off; someone with everything off stays off. Someone made an admin later gets it by the existing rule | `s84`; data probe before and after the migration (`tests/sql/probes/ntfd_prefs_*.sql`). Ran: `s84` F15; the probe passed in the rehearsal and again after the undo. In the rehearsal of 2026-12-29: PASS, 4,640 checks | Pass |
| 9 | The 27 earlier notifications, Send Me a Test and pages open from before work as they did | The whole SQL suite, `tests/push` and the push specs. In the rehearsal of 2026-12-29: PASS, 4,640 checks; `tests/push` 18 of 18; GitHub's `e2e` and `e2e-webkit` on this PR | Pass |
| 10 | The Notifications screen looks like itself with one more row, English and Arabic | Side by side with today's screen, 375 px, EN and AR, in `docs/qa/ntf-d/`. `docs/qa/ntf-d/notifications.jpg`, looked at: one more row, last, nothing else moved | Pass |
| 11 | Help pages: listed in LAUNCH-legal-help.md (H3), Help itself unchanged. The test that Help names every notification lets a kind through only while it is named in that list | `hlp-help.spec.js`; the file. Ran: `hlp-help.spec.js`: passed; H3 names `admin_full` | Pass |
| 12 | The migration passes a rehearsal on the copy, and its rollback puts the replaced functions, trigger and choices back | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 4,617 checks plus the new ones; the rollback run on the copy. Ran 2026-12-29: `REHEARSAL PASS`, 4,640 checks; the undo on the copy gave back the same structure (2,165 lines) and the earlier choices | Pass |
| 13 | Post-merge: live matches the repo, the sender is the reviewed version, and commons.ae serves the new files | `compare_live.sh` PASS, the sender read back, the files fetched | |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| The request, its notice and its Approve and Decline | `jc_invite_accept`, `jc_admin_notices` kind `over_cap`, Households → Waiting for you | REUSE, untouched |
| Queue for admins, gap, quiet hours, failure notice | `push_admin_notices_trg`, `push_fan` (NTF-c) | EXTEND: one more notice kind, with its own 6 hours |
| Still true when sent | `push_still_true` (NTF-c) | EXTEND: one more case, the same rule as the Waiting for you list |
| Opening a screen from a link | `?open=health` (NTF-c) | EXTEND: `?open=households` |
| Switch, name, line | `JC_PUSH_MODULES`, `strings/wp.js` | EXTEND: one more row |

Screens to match: Notifications → itself today. Households → unchanged.
Help pages: listed in LAUNCH-legal-help.md (H3). Privacy Policy: nothing new is kept.
Migration: `20261229120000`. Cost: none. Order: sender, database, app.

Note on #9: the 27 are the kinds in the database, which count Send Me a Test; the screen has 26 switches today and 27 after this.
Decided (Claude): 6 hours are counted for each admin, not once for the community: with one shared clock, an admin whose phone was off or who joined later would miss a request.
Decided (Claude): Help's test changes, not Help: he said on 2026-12-29 that Help waits for launch and is only listed until then.
Decided (Claude): no phone check by Zeeshan: the same method was proven on his iPhone on 2026-12-29 with the cat report.

## Main risks
| Risk | Answer |
|---|---|
| Switching the kind on also switches back on something an admin turned off | The update adds this one kind only (row 8, with a probe) |
| Two residents page the admins all day | 6 hours (row 2) |
| The replaced trigger stops the pin, leaving or moderation notifications | The whole suite runs (row 9) |
| The app or sender doesn't know the kind yet while the database already sends it | Sender first; until the app follows, a tap opens Organizer Tools |
