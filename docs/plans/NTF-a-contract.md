# NTF-a — contract
Status: agreed 2026-12-26 (Zeeshan: "yes" to the plan's three questions, rows 12 and 13 added from his answer; intent check)
Plan: /plan-change in session, 2026-12-26. First of three parts: NTF-a Courts + Pets; NTF-b Marketplace + Borrow; NTF-c Cats, home, admins.

Zeeshan's words, 2026-12-26: "we need to make sure all modules have all the appropriate notifications"; "Yes start planning notifications and the parcel alert"; "We just need to make sure we are clear in the notifications and digest section what we send out and when"; "Yes show the pets name"

## The five notifications
| Notification | Goes to | When | On the phone (EN) |
|---|---|---|---|
| Booking cancelled | The home that booked | An organizer cancels that booking, or blocks, retires or unpublishes the court. Not when the household cancels, or leaves its home | "<Court>": "Your booking on <Sat 17 Jan, 17:00> was cancelled." |
| Court in 1 hour | The home that booked | About an hour before (60 minutes for a start on the quarter hour, 44 to 74 at most; at 07:00 for a booking that starts before 08:00). None for a start from 23:00 up to and including 07:00 | "<Court>": "Your booking starts at <18:00>." |
| Missing pet | Everyone with it on, except the pet's own home | 5 minutes after a pet is marked missing. At most two pets a day from one home or one person | "<Luna> is missing": "Have you seen this <cat>? Tap to help." |
| Someone saw your pet | The pet's home, except whoever sent the sighting | 5 minutes after a sighting; several become one | "<Max> was seen": "A neighbour sent a sighting. Tap to see it." |
| Found | Those whose phone got the missing alert in the last 7 days | 5 minutes after the pet is marked found | "<Max> has been found": "Thanks for looking." |

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Each of the five is queued for exactly the people in the table above and nobody else. Nobody in another community, nobody with that kind or that section off, and nobody without a device gets one | New SQL slice, run in the rehearsal and again on live: one case per kind for who gets it, and one per exclusion. Ran: `tests/sql/s80_ntfa_courts_pets_push.test.sql` N01 to N07b and the who-gets-it cases per kind; live, 4,193 checks, output in `docs/qa/ntf-a/sql-live-output.txt` | Pass |
| 2 | What stopped being true is never sent: a pet found before its missing alert goes out, a booking cancelled before its reminder, a sighting hidden by an admin, a section switched off | Same slice: change the state after queuing, then claim. Ran: `tests/sql/s80_ntfa_courts_pets_push.test.sql` (the claim cases, N27 on) | Pass |
| 3 | Nobody is flooded: one missing alert per pet per 24 hours however often it is switched, one reminder per booking, repeat sightings of a pet join into one, nothing between 22:00 and 07:00 | Same slice. Ran: `tests/sql/s80_ntfa_courts_pets_push.test.sql` N10, N31, N39, N70 to N79 | Pass |
| 4 | A failure while queuing never stops a resident or organizer saving a booking, court, pet or sighting, and shows in App Health | Same slice: force the failure, check the save and the notice. Ran: `tests/sql/s80_ntfa_courts_pets_push.test.sql` (row 4 section) | Pass |
| 5 | The phone text matches the table in English and Arabic. It never holds a home number, a person's name, a location, the organizer's reason or a resident's note | `tests/push/push.test.mjs`: exact text for each kind, EN and AR, and the data the sender receives contains none of those. Ran: `tests/push/push.test.mjs`, 13 of 13 | Pass |
| 6 | Tapping one opens the right screen: the booking ones open Bookings, the pet ones open that pet | `tests/push/push.test.mjs` for the address; `push.spec.js` opens each and sees the screen. Ran: `tests/push/push.test.mjs`; `push.spec.js` | Pass |
| 7 | My Home → App → Notifications shows Courts and Pets groups, each with its own switches and an all-on / all-off switch, only when that section is on. A saved choice survives a reload | `push-groups` spec extended, EN and AR, Chromium and WebKit. Ran: `push-groups` spec, EN and AR, Chromium and WebKit | Pass |
| 8 | Everyone who already has notifications on gets the five switched on, and keeps every choice made before | SQL slice: a person with some Events kinds off keeps them off and gains the five. Ran: `tests/sql/probes/ntfa_prefs_before.sql` / `_after.sql` around the migration; live: the one account kept its four and gained five | Pass |
| 9 | The four Events notifications and Send Me a Test work as before | Existing push SQL slices, `tests/push` and push specs all pass. Ran: s58, s59, s60 on live; `tests/push`; push specs | Pass |
| 10 | Help → Notifications lists the five in English and Arabic, and names them exactly as the switches do | Help specs; pictures looked at. Ran: `hlp-help.spec.js`; `docs/qa/ntf-a/help-{en,ar}.jpg` | Pass |
| 11 | The Notifications screen looks like today's, with more groups | Side by side with today's screen, EN and AR, 320 and 375 px. Ran: `docs/qa/ntf-a/notifications-{en,ar}-{320,375}.jpg` | Pass |
| 12 | The Notifications screen says what is sent and when. Every notification, the four Events ones included, has its name and under it the line from "What the screen says" below, in English and Arabic. The list can be read before notifications are turned on. Above it: "Nothing is sent between 22:00 and 07:00. It waits until 07:00, unless it is out of date by then." Every line and that sentence are true for every kind, and an early or late booking that gets no reminder is named in its line | `push.spec.js`: the exact line for every kind and the exact sentence above (fails if one is missing or the early and late booking exception is not said), before and after Turn On, EN and AR. SQL slice: the times in the lines match the database's; for each of the nine kinds, one queued at night waits until 07:00, and one out of date by then (an event or booking that starts first, a pet found) is never sent. Ran: `push.spec.js`, `ahs-signup.spec.js`; `tests/sql/s80_ntfa_courts_pets_push.test.sql` N70 to N79 | Pass |
| 13 | The same rule is written down for the digest, whose settings don't exist yet: `docs/plans/ROADMAP.md`'s digest entry says its settings must list what is in the email, which day and about what time it comes, and that no email is sent when there is nothing to say | Read the entry on this branch. Ran: `docs/plans/ROADMAP.md`, digest entry | Pass |
| 14 | Post-merge: on Zeeshan's phone, in e2e, a missing pet marked by another account arrives and opens that pet | Zeeshan's check | |
| 15 | Each section's heading in Notifications opens and closes its list. All start closed, several can be open at once, and a closed heading still says how many are on ("2 of 3 on"). The all-on / all-off switch works without opening the list, and a group stays as it was left when a switch is saved. Works by tap and by keyboard | `push-groups` spec, EN and AR, Chromium and WebKit; pictures closed and open at 320 and 375 px. Ran: `push-groups` spec; `docs/qa/ntf-a/` | Pass |

Re-agreed 2026-12-26 (Zeeshan): #15 added: "we should make each module heading of the notifications like an accordion, so it can be expanded and contracted". Rows 7, 11 and 12 keep their bars; row 12's lines are read after opening a section.
Re-agreed 2026-12-26 (self): #1, #12: "Booking cancelled" also covers an organizer cancelling one booking (Admin → Courts), which the list had missed; its line now says so. Tighter: one more case that must notify.
Re-agreed 2026-12-26 (self): #1, #3, #12: after the security and database reviews, at most two different pets a day from one home reach the neighbours' phones (a third still shows in Pets), and the missing line says so; an alert on its way is never queued twice; the reminder is an hour before, not up to 75 minutes. Tighter: less flooding.
Re-agreed 2026-12-26 (self): #8: someone who has switched every notification off keeps everything off. Tighter: keeps an earlier choice the first version would have changed.
Re-agreed 2026-12-26 (self): #1, #3, #12: after the code review, a cancellation is sent at once instead of after 5 minutes, so a home whose booking starts within minutes is told too; the night rule also holds when the sender runs late, not only when a notification is queued; the reminder line now says 07:00 itself is included. Tighter: more cases told, no late-night leak.
Re-agreed 2026-12-26 (self): #12: one more screen, the last sign-up step (Stay in the loop): its line named only events, and Turn On there covers every section that is on, so it now lists those sections. Tighter: "what we send" is also true where people first switch it on.
Re-agreed 2026-12-26 (Zeeshan): #1, #2, #3, #4, #8, #9, #12: asked "do you accept the limit of two missing-pet alerts a day and the database test results, and want me to merge the notifications PR once the remaining checks are clean?", he answered "yes". So a third pet from one home or one person in a day alerts nobody's phone (it still shows in Pets), and the live database results (`docs/qa/ntf-a/sql-live-output.txt`, 4,193 checks) are accepted for these rows. The "when" lines sit behind a tap because of the sections he asked for in #15; he was told this in the same question and didn't object.

## What the screen says
| Notification | Line under its name |
|---|---|
| Sign-ups open for an event | About 5 minutes after sign-ups open. |
| Your event's date or time changes | About 10 minutes after the change, if your home is signed up. |
| Your event starts in about 2 hours | About 2 hours before, if your home is signed up. |
| Organizer to-dos for Events | About 10 minutes after something needs an organizer. |
| Your booking is cancelled | Within a few minutes, when an organizer cancels it or closes the court. Not when your household cancels. |
| Your booking starts in about 1 hour | About 1 hour before. No reminder if you booked less than 90 minutes ahead, or if it starts from 23:00 up to and including 07:00. |
| A pet is missing | About 5 minutes after a neighbour marks their pet missing. At most once a day for each pet, and two pets a day from one home. |
| Someone saw your pet | About 5 minutes after a neighbour sends a sighting. |
| A missing pet is found | About 5 minutes after, if you were alerted in the last 7 days. |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Queue, sender, quiet hours, failure notice | WP-c, WP-d (`20261216120000`, `20261216150000`) | REUSE; triggers follow `push_events_trg`, the reminder follows `push_starting_scan` |
| The list of kinds | Written out in four places in the database | EXTRACT into one table (kind, section, who may choose it), so NTF-b, NTF-c and the parcel alert add rows |
| Notification switches | `JC_PUSH_MODULES`, `commons/assets/push.js` | REUSE: two more groups |
| The same news inside the app | For You pet cards; My Bookings shows cancelled ones with the reason | REUSE: no new cards |

Screens to match: Notifications (My Home → App) matches itself today; the new lines use its existing small help text. The last sign-up step keeps its layout; one sentence changes (see the re-agreed line).
Help pages: Notifications (`content-start.js`), Courts, Pets.
Cost: none. No new service; the sender already runs every minute.

Decided (Claude): one change, database and app together: if the switches came later, people would get alerts they couldn't turn off.
Decided (Claude): the pet's name is on the phone, as event titles are today. Home numbers, people's names and places are not (the live rule; the 2026-12-19 mockup showed "near Seef").
Decided (Claude): "Missing pet", not "Missing pet nearby": Commons doesn't work out who is near.
Decided (Claude): all five start ON for people who already have notifications on (WP-plan "New kinds added later").
Decided (Claude): Found reaches people alerted in the last 7 days only, because the Privacy Policy says queued notifications are kept 7 days. After that the For You card still shows it to those who had dismissed the missing card.
Decided (Claude): quiet hours apply to all five. A pet lost at 23:00 is sent at 07:00, a booking that starts after 07:00 and before 08:00 is reminded at 07:00, and one that starts from 23:00 up to and including 07:00 gets no reminder, which the screen says.
Decided (Claude): the digest gets no section on the screen until it exists, so nothing is promised early; its rule is in the roadmap (row 13).
Decided (Claude): no reminder when the booking was made less than 90 minutes before it starts.

## Main risks
| Risk | Answer |
|---|---|
| An app page left open from before saves the old list and drops the new kinds | The save keeps any kind the page didn't know about; tested |
| Rewriting the live sender's claim step breaks Events | Start from the live version; row 9 |
| The reminder job stops unnoticed | Failures go to App Health, as "starting soon" does |
| Someone gets round the two-pets limit with a new account | Accepted before launch: a full sign-up each time, and organizers see it |
| The database goes live before the sender knows the new texts | Sender first, then the migration, then the app |
