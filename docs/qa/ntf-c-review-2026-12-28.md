# NTF-c review: Cats, Your Home and Organizer Tools notifications (2026-12-28)
Contract: `docs/plans/NTF-c-contract.md`. This file holds the Privacy Policy reading (contract row 14) and the pictures (row 16).
The database, security and code reviews are still to be run; their findings are added here before merge.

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
