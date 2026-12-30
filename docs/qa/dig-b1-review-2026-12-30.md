# DIG-b1 review: the digest's look and the test emails (in progress)

## The test at Resend (rows 12 to 14)
Before: `news.commons.ae` verified, open and click tracking off; lists: General; no values, no contacts, 1 earlier broadcast.
Sent so far: round 1 (reader A in English to #1, reader D in Arabic to #2) and the four Resend inboxes. 2 of 8 and 4 of 4 used.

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
| A reader taken off the list just after Send | Resend accepted it (200); whether that email still went out: to be read in Resend's log |
| The bounce and spam inboxes | Both contacts still say subscribed right after "sent" and again a little later; to be read again |
| Look, light and dark | Zeeshan, 2026-12-30: "The digest looks good in light and dark. The only thing is that the module headings are small, so it's tough to know as you're scrolling which module the update is for". Fixed: 22 px bold beside a 26 px icon, a line below, tested. He reads mail in Superhuman; whether he also looked in the Gmail app and Apple Mail: to be asked |
| Contact made twice, made again after deletion, emptied at "sent", Gmail's cut on the longest, both ways to unsubscribe | Rounds 2 to 4 |
| Asked of Resend support | Not asked yet; Zeeshan sees the text first |
