# PN — contract
Status: agreed 2026-12-26 (Claude; intent check)
Plan: /plan-change in session, 2026-12-26. Builds after NTF-a (both change the sender and the list of kinds).

Zeeshan's words, 2026-12-16: "have functionality within The Community to alert someone that their package was delivered to them now that we will have notifications... that would be the extent of it... no need for posting about packages or anything like that". 2026-12-26: "Yes even parcel alert needs to be launched"; "We just need to make sure we are clear in the notifications and digest section what we send out and when". He answered yes to showing the sender's home and to building this right after NTF-a.

## How it works
1. In The Community, on a home's card or map pin, tap **I Have Their Parcel**.
2. A window says what they will see: "They'll see that your home, Villa 12 · Ain Al Maha, has a parcel for them. No names or phone numbers are shared." **Send Alert** or **Cancel**.
3. Everyone in that home with notifications on gets: "Parcel for your home": "A neighbour has a parcel for you. Tap to see where."
4. Everyone in that home sees a card on their Commons home: "A parcel for you is at Villa 12 · Ain Al Maha", with **Directions** when that home has a pin, and **Got It**.
5. **Got It** clears it for the whole home. Otherwise it goes after 7 days.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A member with a home can send the alert from a home's card and from its map pin. Their own home has no button. Without a home, they are told to add one first | `community.spec.js`, EN and AR, Chromium and WebKit. Ran: `community.spec.js`, EN and AR | Pass |
| 2 | The window shows exactly what will be shared before anything is sent, and Cancel sends nothing | Same spec. Ran: `community.spec.js`; Cancel is off once the alert is on its way | Pass |
| 3 | Only the members of that home get the notification and the card. Nobody else can read the alert, in the app or through the database | New SQL slice, run in the rehearsal and again on live: member, neighbour, organizer, another community, signed out. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P01 to P25, P95 | Pass |
| 4 | The phone text holds no home number and no name; the card shows the sender's home and never a person | `tests/push/push.test.mjs` and the SQL slice check the exact content. Ran: `tests/push/push.test.mjs` (14 of 14); s81 P81 | Pass |
| 5 | A home with notifications off still gets the card, and the sender sees the same message either way: "Sent. They'll see it when they open Commons." | SQL slice and `community.spec.js`. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P30 to P35; `community.spec.js` | Pass |
| 6 | Limits hold: 5 alerts a day per sending home, and one open alert from one home to another | SQL slice, including two members sending at once. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P40 to P47, P8B to P8D | Pass |
| 7 | A mistake can be undone: Undo removes the card, and the notification too if it hasn't gone out yet | SQL slice and `community.spec.js`. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P50 to P53; `community.spec.js` | Pass |
| 8 | Got It clears the card for everyone in the home. After 7 days, or when either home empties, the alert is deleted, not hidden | SQL slice. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P36, P37, P60 to P69 | Pass |
| 9 | With The Community off there is no button, no card and no notification | SQL slice (card and notification), `community.spec.js` (section off: no button). Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P70 to P73; `community.spec.js` | Pass |
| 10 | The rest of The Community and the other For You cards work as before | Full `community` and home specs pass. Ran: `community`, `home-v2` and `shell` specs, 116 passed; full suite on GitHub | Pass |
| 11 | Notifications has a The Community section that opens and closes like the others, with "Parcel for your home" and, under it, when it is sent: "About a minute after a neighbour says they have your parcel." Help and the Privacy Policy describe the alert, in English and Arabic | `push-groups`, help and legal specs; pictures looked at. Ran: `push-groups`, help and legal specs; `docs/qa/pn/notifications-{en,ar}.jpg` | Pass |
| 12 | The button, window and card look like the app's own | Side by side, EN and AR, 320 and 375 px, with the screens below. Ran: `docs/qa/pn/` | Pass |
| 13 | Everyone who already has notifications on gets this one switched on and keeps every earlier choice; someone who switched everything off stays off. Between 22:00 and 07:00 the phone waits until 07:00, while the card shows at once | SQL slice, and a check around the real migration like NTF-a's. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P84 to P87; `tests/sql/probes/pn_prefs_before.sql` / `_after.sql` around the migration | Pass |
| 14 | Directions on the parcel card opens the map app at the sender's home's own pin. When that home has no pin, the card still names the home and shows no Directions button | Home spec: the exact link for a home with a pin, and no button for one without, EN and AR, Chromium and WebKit; SQL slice: the card's position is the sender's home's, and nobody else can read it. Ran: `home-v2.spec.js`; s81 P26, P28 | Pass |
| 15 | Post-merge: on Zeeshan's phone, in e2e, an alert sent by another account arrives and opens the card | Zeeshan's check | |
| 16 | Tapping I Have Their Parcel first suggests taking it over: "Could you take it over yourself? {home} is about {distance} away.", with Directions as the main button and "I Can't, Alert Them" beside it. Nothing is sent from this step. A home with no pin, or no known distance, gets the same suggestion without the distance, and without Directions when there is no pin. Alerting is one tap further | `community.spec.js`: with a pin, without a pin, without a distance, nothing sent on step 1, EN and AR, Chromium and WebKit; side-by-side picture. Ran: `community.spec.js`; `docs/qa/pn/window-{en,ar}.jpg` | Pass |
| 17 | Before sending, the person can add their WhatsApp number. The field is optional, starts empty, and says who will see it and when it is deleted. An invalid number is refused before anything is sent. With no number the alert works exactly as before | `community.spec.js`: empty, valid, invalid; SQL slice: the number is stored only when given, in the international form, and a bad one is refused. Ran: `community.spec.js`; s81 P90 to P94 | Pass |
| 18 | The other home's card then has "Message on WhatsApp", which opens a chat with that number. Without a number there is no such button. Only that home's members can read the number. It is never in the phone notification | Home spec: the exact link, and no button without a number; SQL slice: who can read it, and what the notification carries. Ran: `home-v2.spec.js`; s81 P81, P95 | Pass |
| 19 | The number is deleted at once on Got It or Undo, when the person who added it leaves that home or deletes their account, and otherwise with the alert after 7 days | SQL slice, one case each. Ran: `tests/sql/s81_pn_parcel_alert.test.sql` P97 to P99, P60 on, P66 | Pass |

## Screens to match
| New | Must look like | |
|---|---|---|
| Button on a home's card and pin | The Directions and Show on Map buttons there today | MATCH |
| Confirm window | The app's existing confirm window | MATCH |
| Parcel card | A To do card in For You | MATCH |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Notification | NTF-a's list of kinds and sender | REUSE: one more row |
| Card | For You (`jc_home_for_me`) | REUSE; it stays until Got It, so it has no Seen ✕ |
| Limits | `jc_rate_take` | REUSE for the daily limit |
| Wireframe `ParcelNotice.dc.html` (2026-11-30) | Three places to choose from, "Thanks, Coming", 3 days | DEPART: "that would be the extent of it" came later. One meaning: it's at my home |

Help pages: The Community, Notifications.
Privacy Policy: what is kept (both homes, who sent it, when) and for how long. It is a new kind of data, and section 12 promises to tell people in the app first, so this goes in before launch. Zeeshan, 2026-12-26: "yes keep the privacy policy version": it stays 1.1 with a new date, so nobody is asked to accept it again.
Cost: none.

Decided (Claude): the sender's home is shown, because the alert is no use without it; the sender sees that before sending. Homes are already listed in The Community.
Decided (Claude): no typed message in Commons, so nothing rude can be sent through it.
Decided (Claude): no reply and no "collected" message back to the sender.
Decided (Claude): 7 days, not the wireframe's 3, so a weekend away doesn't lose it.
Decided (Claude): it never tells the sender whether a home has notifications on, or whether anyone from it still uses Commons.
Decided (Claude): it goes on the home's card and pin as they are now; CMP-b's new map keeps both.
Decided (Claude): the daily limit counts the sending home's own alerts under a lock instead of `jc_rate_take`, because it is per home, not per person. The SQL slice pins the lock; two real sessions sending at once were played on a throwaway local Postgres (the sixth was refused, and got through with the lock removed).
Decided (Claude): "deleted after 7 days" means the card goes at 7 days and the row goes with the next daily clean-up, up to a day later. Nightly backups keep their own copies for as long as backups are kept. The Privacy Policy says it that way.
Re-agreed 2026-12-26 (self): #6: tighter. One person's phone also gets at most 6 parcel notifications in 24 hours, whoever sends them; past that the card still shows. One that was undone or closed before it went out doesn't count, so nobody can mute a phone by sending and undoing. Without it, leaving a home and claiming it again reset the sender's five (security review).
Re-agreed 2026-12-26 (self): #8: tighter. Alerts to a home are also deleted when its first member arrives, so a new family never sees an old one. An empty home now answers exactly like any other, also when sending twice (both reviews).
Re-agreed 2026-12-26 (self): #14: tighter. A pin flagged as far from where the home should be counts as no pin: no Directions (security review).
Re-agreed 2026-12-26: rows 16 to 19 added, asked for by Zeeshan: "we should give option for the house that got the wrong parcel the ability to share their WhatsApp number so they can communicate or coordinate. Also, before giving the option of alerting, maybe we should nudge the neighbor who got the wrong parcel to go ahead and deliver it to the right place themselves rather than notifying... if they can't then they can notify".
Re-agreed 2026-12-26: #2: the window no longer says no phone numbers are shared. It says the name isn't, and that a WhatsApp number is shared only if the person adds it (follows from row 17).
Re-agreed 2026-12-26: #4: the card never names a person, and shows a phone number only when the sender chose to add one (follows from rows 17 and 18). The phone notification still carries neither.
Re-agreed 2026-12-26 (self): #9: equivalent, only the proof changed. The page test for "no card" could not fail, because the test's own stand-in server left the card out; the live database check (SQL slice) is what proves it.
Re-agreed 2026-12-26 (self): #4: tighter. The notification opens the Commons home, where the card is, even for someone whose start page is another section (code review).
Decided (Claude): the number is typed each time and not remembered, so it is never shared by accident.
Decided (Claude): it is the sender's number only. The other home chooses whether to write, and shares its own number only by doing so.
Decided (Claude): Commons doesn't record whether the parcel was taken over by hand: the suggestion sends and stores nothing.
Decided (Claude): the number isn't verified, so a member could type somebody else's. Accepted: it takes a registered account, only the members of the home the parcel is for see it, and Got It deletes it (security review).
Later: a line in the digest, when the digest is built.

## Main risks
| Risk | Answer |
|---|---|
| Used to pester a neighbour | Limits, the sending home is always shown, no free text, and the kind can be switched off |
| Sent to the wrong home | The window names the home; Undo |
| The sender assumes it was seen | The message says "when they open Commons", never "delivered" |
| The home hasn't joined Commons | It isn't listed, so there's no button; the existing "it may not have joined" line covers it |
