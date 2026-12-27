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
