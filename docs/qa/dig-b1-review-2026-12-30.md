# DIG-b1 review: the digest's look and the test emails

## The test at Resend (rows 12 to 14)
Before: `news.commons.ae` verified, open and click tracking off; lists: General; no values, no contacts, 1 earlier broadcast.
Sent: rounds 1 to 4 (8 of 8, all delivered per Resend's log) and the four Resend inboxes (4 of 4).

| Question | Answer |
|---|---|
| DKIM, SPF, DMARC | All pass at Gmail (policy: reject), read from the raw message of round 1, #1 |
| Where it landed | Gmail: Inbox, category Updates; not spam |
| From and Reply-To, as received | `Commons <digest@news.commons.ae>` and `hello@commons.ae`, read in the raw message of round 1, #1 |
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
| Look, light and dark, Arabic, Gmail and Apple Mail | Zeeshan, 2026-12-30, after round 1: "The digest looks good in light and dark. The only thing is that the module headings are small, so it's tough to know as you're scrolling which module the update is for". Fixed: 22 px bold beside a 26 px icon, a line below, tested. After round 2: "Much better". Asked whether he had seen it in Apple Mail and the Gmail app: "I've seen it in both" |
| Making a contact again after deletion | Same id as before, and **subscribed, also when the person had unsubscribed**. So a contact is only ever remade after the person turns the digest on again (the plan already says so), and an id can't be taken as new: a late deletion could hit someone who came back. Added to the plan, step 1 |
| Are all values read by the time it says "sent" | Yes in this test: the contact was emptied the moment it said "sent", and the longest email had arrived whole (about 73 KB, as worked out beforehand) |
| Gmail's cut on the longest | About 73 KB as sent, which is the HTML (34 KB) and the text (10 KB) after encoding for email; row 6's 60 KB limit is before encoding, 44 KB here; Gmail cuts at about 102 KB of HTML. The email arrived whole; Zeeshan, asked whether it ends with the address line or is cut with "View entire message", and whether any title is tappable in the hostile one: "all good" |
| Hostile titles (round 4) | Read as received: plain words, no link but our own and Resend's, cleared values leave nothing behind |
| Making a contact twice | Not tried: the script updates the one it made instead |
| Both ways to unsubscribe | Both work after the list is deleted. The mail app's hidden one (one-click, 204) and the button on Resend's page ("Your email preferences were updated") each set the contact to unsubscribed. Done by Claude on the test contact, after Zeeshan opened the page and didn't press |
| Which message Resend sends after each | Still unknown: it needs the webhook, which comes in b2 |
| "Stop These Emails" | Opens "Page not found" on commons.ae, as expected until b2 |
| Do the bounce and spam limits count Broadcasts? | Read in Resend's docs, 2026-12-30: "All accounts must maintain a bounce rate of under 4%" and a spam rate under 0.08%, for the whole account, and the same figures can be broken down by Broadcast ([limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [metrics](https://resend.com/docs/api-reference/emails/get-metrics)). So yes (inferred: no line names Broadcasts). The design already counts them |
| Do deleted contacts count that month? | No, per the docs: the limit is on "the number of contacts you can store", and "remove contacts to get back within the limit" lifts it ([limits](https://resend.com/docs/api-reference/rate-limit)). Not tried |
| Is our footer enough? | The [policy](https://resend.com/legal/acceptable-use) asks for "a valid address and company name", why the person gets it, and an easy way out within 7 days. We have the name, the place, the reason and the way out. It doesn't say whether "address" means a full postal one: still unknown. To settle before a neighbour gets a digest |
| Support | Not asked. Zeeshan, 2026-12-30: "you can't check the internet or their help files for an answer?" The docs answered it, as above |

After: test contacts, lists and values deleted ("left behind: 0"); Resend shows General as the only list, no values, no contacts, tracking still off, and 10 broadcasts (the 1 from before and this test's 9, which stay in its history). The key is gone from the Mac; Zeeshan deleted it at Resend on 2026-12-30 ("deleted").

Live, read only, 2026-12-30: the digest is on hold, 0 communities have it on, 0 readers. No function, migration or timer in this change.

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

## Zeeshan's word on the look (row 15)
2026-12-30: "The digest looks good in light and dark" (with the headings to fix), then "Much better", then, asked about Apple Mail and the Gmail app, "I've seen it in both". Asked "Does your 'looks good' cover the Arabic emails on your phone too?": "yes".

## Plan conformance
| Plan (`DIG-b-plan.md` slice b1, `DIG-b1-contract.md`) | |
|---|---|
| The look, both languages, light and dark | FOLLOWED; section names made larger at Zeeshan's word |
| Emptying a contact | CHANGED: `null`, not empty text. The plan is corrected |
| Deleting a contact | ADDED to the plan: a remade contact gets its old id back |
| 8 own emails and 4 test inboxes, no more | FOLLOWED: 8 and 4 |

## Evaluator
## Evaluator — DIG-b1, round 2 (final), 2026-12-30, HEAD 9ab07354, contract f3e4b556

Evidence shortened by the builder; verdicts unchanged. Round 1 failed rows 13 and 14 (support not asked, the key not yet deleted); both were closed.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1, 2 | Sentences for all 28 kinds; numbers and dates | PASS | `node --test`: 30 of 30 |
| 3 | Top, sections, footer, subject, sender | HUMAN | Local part PASS; the sender as received is the builder's reading of the raw email |
| 4 | Typed text can't break out | HUMAN | Local part PASS; the inbox part is Zeeshan's ("all good") |
| 5 to 9 | Eight keys; piece sizes; nothing to say; plain text; links | PASS | Same run |
| 10, 11 | Pictures; the approved look | PASS | `app-manifest` 10 of 10; own renders, no sideways overflow |
| 12 | The script can't reach a resident | PASS | `send.test.mjs`; no private address or real key anywhere in the branch |
| 13 | Every question answered, or "still unknown" with the reason | HUMAN | Weaker re-agreement: Resend's docs instead of its support; the cited pages say what is quoted |
| 14 | Everything deleted after | HUMAN | On record; needs a Resend sign-in to see |
| 15 | Zeeshan has seen it and said yes | HUMAN | Quoted above |
| 16 | Nothing else changes | HUMAN | Local part PASS; the live reading is the builder's |
| 17 | Post-merge: the tests run on GitHub | DEFERRED | Agreed from the start |

PASS 10 · FAIL 0 · DEFERRED 1 · HUMAN 6 · CI-LATER 0 → NOT READY (Zeeshan's word closes the six)

## Merge evidence
Merges on Zeeshan's word only. After the evaluator's round only this review and one label in the plan changed.

TIER: 2
EVALUATOR: NOT READY head=9ab07354f17a59a1131aa03b5d4824e1393d9231 contract=f3e4b556
CODE-REVIEW: critical=0 high=0 head=6033df6c21096469b4b4f3df57ddbd10d205c83f
