# NTF-c review: Cats, Your Home and Organizer Tools notifications (2026-12-28)
Contract: `docs/plans/NTF-c-contract.md`. This file holds the Privacy Policy reading (contract row 14) and the pictures (row 16).
The database and security reviews of `726931c2` are recorded first, with what was done. The database reviewer looks again at the result. The code review is still to be recorded.

## Database review, round 1
DB-REVIEW: critical=0 high=1 head=726931c2a839de09b56e1bffdd6cc262c44662c6

0 critical, 1 high, 1 medium, 7 low.

| Finding | Severity | Disposition |
|---|---|---|
| H1: someone given several roles in one go didn't get all their notifications switched on (community + cats: no Cats ones; both Cats roles: none), because each role was taken as already covered by the other | High | Fixed: the check runs once for the whole save, for both role tables, and works from the choices as they stand when written. s83 P90 to P92 |
| M1: the sender read the vet log for every notification of every kind | Medium | Fixed: only for "Vet due". Re-timed on the copy, same data before and after (50 test notifications, 600 vet visits): 525 ms → 11 ms. That is our own data set, so not comparable with the reviewer's 363 ms and 137 ms |
| L1: "at most one an hour" could break with a third event while the first was being sent | Low | Fixed: when a kind has a gap, a waiting row never moves earlier. s83 P65b |
| L2: two reports at the same moment could both count 4, and the 5th went unseen | Low | Fixed: counted one at a time per community. s83 P29g, and tried with two sessions at once on the copy: nothing queued before, one now |
| L3: a role by a code that has since changed counted as a role still held | Low | Fixed: one list of the roles someone holds now (`jc_private.push_roles`), used for both checks. s83 P93 |
| L4: a role removed and given again switches its notifications back on | Low | Accepted: it is a role given later (contract row 11) |
| L5: if the whole hour from 09:00 is missed, that day's vet notification isn't sent later | Low | Accepted: same as NTF-b's return reminders. The Vet Due group still shows the date |
| L6: a statement timeout inside a trigger can cancel the save | Low | Accepted: small now that M1 is fixed |
| L7: no index for counting reports | Low | Accepted: small table |

## Security review, round 1
SECURITY-REVIEW: critical=0 high=0 head=726931c2a839de09b56e1bffdd6cc262c44662c6

0 critical, 0 high, 2 low.

| Finding | Severity | Disposition |
|---|---|---|
| L1: leaving and rejoining a home again and again notifies the others each time | Low | Accepted: it takes someone already inside that home of up to 4, and changing it would alter the agreed wording |
| L2: one resident can set off "Reports spiking" alone | Low | Accepted: already in the contract's Main risks |

Test data corrected in the same round: `cats.spec.js` gave a missing cat a vet date, which the server never sends (contract row 4: nothing for a missing cat; row 9: the group and the notification use one rule). The missing cat now has none, and the four `vet-due-*` pictures were retaken.

## Privacy Policy, read line by line against this change (EN and AR, version 1.1, last updated 28 December 2026)
Result: true as it stands, nothing corrected.

What the change keeps: the switches someone turned on (as before), and a row per queued notification: whose account, which kind and the times. The row doesn't say which cat, home, report or notice it was about. For a volunteer's vet notification the address it opens carries the cat's id, inside the encrypted message. No new kind of personal data, no new table, no new company.

| Section | Line it could touch | Reading |
|---|---|---|
| 2 The short version | Neighbours see your home, not your name | True. The phone text holds no name, home, cat, place or note (`tests/push/push.test.mjs`) |
| 3 Your account | "Your settings (… notification choices)" | True: the new switches are more of the same choices. Someone given a role later gets that role's switches turned on, inside the same setting |
| 3 Your home | "Notices to community admins about a home: a household left, a pin was flagged as wrong. So an admin can follow up" | True: these notices already exist. The notification only says one is waiting |
| 3 Pets, Cats, Marketplace | What a report holds, and why | True: a report is only counted, or announced without its content |
| 3 Notifications | Push address, keys, language, last seen: "To send you the notifications you chose. Up to 5 devices" | True, unchanged |
| 3 Activity and counts | Date only | True, not touched |
| 4 Legal basis | Notifications rest on consent, withdrawn by turning them off | True: nothing is sent without a device turned on, and someone who switched everything off stays off (`s83`) |
| 5 Who sees what: your household | "Your name, …" | True: "Someone joined your home" goes to that household only, and My Home already shows them who |
| 5 Organizers | Cats volunteers see open reports without the home or number; Marketplace admins see who reported | True: volunteers get "New cat report" and open the same list. "Reports spiking" goes to community admins and names nobody |
| 5 Other volunteers | "Your name. Never your contact details" | True, not touched |
| 6 Who handles your data | Apple, Google, Mozilla, Microsoft: that a message was sent, when, its size; encrypted | True, the same sender |
| 8 How long | "Queued notifications: 7 days"; devices; "Notices, once resolved: 12 months" | True: the new kinds use the same queue and its clean-up |
| 9 If you leave | Settings, devices and place in the household go straight away | True: queued rows go with the account. The admins hear that someone left a home, not who |
| 11 Security | Every request goes through a function that checks who you are | True: the role is checked at saving, at queuing and at sending |

## Pictures looked at (`docs/qa/ntf-c/`, sample data, 320 and 375 px, EN and AR)
| Screen | Matches | Looked at |
|---|---|---|
| `notifications-*`: community admin, Cats volunteer, resident | The earlier groups in the same picture | Same cards, switches and spacing |
| `vet-due-*` | The Missing group directly above it | Same heading and wide card, one added line with the date |
| `cat-page-*` | The page's own Health rows | One more row; a volunteer's other due cats are the page's usual cat buttons |
| `app-health-*` | Unchanged screen, opened by the link | The notice carries its section's name |
| `help-*` | The pages' own bullets | The eight listed under the names the switches have |

One wording fix came out of looking: a card's line now starts "Overdue since …", with a capital.
In these pictures some bottom-bar and button labels still take two lines: that is today's app, fixed by `fix/one-line-buttons`, which merges first.
