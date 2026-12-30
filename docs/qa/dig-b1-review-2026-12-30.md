# DIG-b1 review: the digest's look and the test emails (in progress)

## The test at Resend (rows 12 to 14)
Before: `news.commons.ae` verified, open and click tracking off; lists: General; no values, no contacts, 1 earlier broadcast.
Sent: rounds 1 to 4 (8 of 8, all delivered per Resend's log) and the four Resend inboxes (4 of 4).

| Question | Answer |
|---|---|
| DKIM, SPF, DMARC | All pass at Gmail (policy: reject), read from the raw message of round 1, #1 |
| Where it landed | Gmail: Inbox, category Updates; not spam |
| Links | Arrive unchanged in the HTML and the text part; the `#` and what follows survive |
| Can the subject take a value | Yes |
| How many values fit | All 31 (subject, 20 HTML, 10 text) |
| Are values read back as written | Yes, all 31, as `properties[key].value` |
| Is an unsubscribe header there without Resend's link in the email | Yes: `List-Unsubscribe` and one-click `List-Unsubscribe-Post`, both to Resend. Zeeshan's mail app, Superhuman, shows its own Unsubscribe beside the sender, which it can only take from that header (inferred) |
| **Updating a contact with empty text** | **Resend keeps the old text.** `null` clears it (its docs say so too). Found when round 2 refused to send to #2 because one old text part was still there. The script and the plan (sections on sending and on the text on a contact) are corrected; the pretend Resend in the tests now behaves the same way |
| Size | About 30 KB for reader A |
| Time from Send to "sent" | About 35 s |
| A reader taken off the list just after Send | Got nothing: Resend's log has no email for them, and the Broadcast still said "sent". So "sent" is no proof for one reader |
| The bounce and spam inboxes | In a Broadcast, Resend's log says "delivered" for both, and neither contact was unsubscribed, read about 10 minutes later. They can't be used to test how a bounce or a spam report shows in a Broadcast: still unknown until b2's webhook |
| Look, light and dark | Zeeshan, 2026-12-30: "The digest looks good in light and dark. The only thing is that the module headings are small, so it's tough to know as you're scrolling which module the update is for". Fixed: 22 px bold beside a 26 px icon, a line below, tested. He reads mail in Superhuman; after round 2 he said "Much better"; whether he also looked in the Gmail app and Apple Mail: to be asked |
| Making a contact again after deletion | Resend gives the same id as before, subscribed. So deleting is not forgetting: an id can't be taken as new |
| Are all values read by the time it says "sent" | Yes in this test: the contact was emptied the moment it said "sent", and the longest email had arrived whole (about 73 KB, as worked out beforehand) |
| Gmail's cut on the longest | About 73 KB as sent, which is the HTML (34 KB) and the text (10 KB) after encoding for email; row 6's 60 KB limit is before encoding, 44 KB here; Gmail cuts at about 102 KB of HTML. Seen on screen: waiting for Zeeshan |
| Hostile titles (round 4) | Read as received: plain words, no link but our own and Resend's, cleared values leave nothing behind |
| Making a contact twice | Not tried: the script updates the one it made instead |
| Both ways to unsubscribe, and Resend's message after each | Waiting for Zeeshan's taps |
| Asked of Resend support | Not asked yet; Zeeshan sees the text first |

## Reviews
| Reviewer | Head | Result |
|---|---|---|
| code-reviewer | `4d41f0af` | 1 high (nine lists at Resend, the free plan has three), 3 medium, 2 low: all fixed |
| security-reviewer | `4d41f0af` | 2 medium, 8 low: all fixed |
| code-reviewer, security-reviewer | `b0bb806d` | 0 critical, 0 high; 1 medium (a hidden typo in an address) and the lows about phone numbers and a lost reply fixed |
| code-reviewer | `1184cefa` | 0 critical, 0 high, 0 medium, 2 low (below) |

Left as they are, because the script is run by hand and these didn't happen in this test:
- A lost reply while making a list, draft, value or contact could leave it at Resend without `clean` knowing. For row 14, Resend's lists are compared before and after.
- A Broadcast that never settles stops `clean`; it would then be done by hand.
