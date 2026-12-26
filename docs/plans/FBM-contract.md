# FBM — contract

Status: agreed 2026-12-25 (intent check PASS on the first committed version, `efcf5d04`); migration applied live 2026-12-25
Plan: lane brief, 2026-12-25; ROADMAP "Email" (sender addresses) and "Hide check on entries whose author deleted their account"

**The work was drafted before this version of the contract was agreed.** The migration, tests and pictures already existed when
these checks were written down, so each row was judged afresh against its proof.

One migration, `20261225100000_fbm_feedback_email_hide_fix`, four function bodies: the owner's feedback email moves to a commons.ae address
and gets the Commons look; and three places that ask "is this theirs?" now answer no when the account behind it has been deleted.

Zeeshan's words:
- 2026-12-25: "Yes but make sure the email takes the latest branding design"
- 2026-12-23 (ROADMAP "Email"): the sender name is "Commons", not "Jubail Commons"; never a `noreply@` address

Order: (1) the three pictures go live with another PR; (2) row 13, the sample seen in real mail apps; (3) the migration is applied;
(4) this PR merges.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The feedback email comes from `Commons <feedback@commons.ae>`, replies go to `hello@commons.ae`, and the subject reads "3 new messages in your Feedback Inbox", or "1 new message in your Feedback Inbox" for one | `s75` FM01 | Pass: FM01 |
| 2 | It has the approved digest look: ring over drawn wordmark in `#3E9B76`, date, heading, white card on sand, one green button; a dark version; no tagline, no web font, no inline SVG | `s75` FM05; `docs/qa/fbm/email-{phone,computer}-{light,dark}.png`, made from the function's own output, beside the approved pictures | Pass: FM05; pictures looked at beside the approved ones |
| 3 | It reads at 320, 390 and 700 px with nothing cut or scrolling sideways, and still reads with pictures blocked | The same pictures plus `email-images-blocked.png`, `email-images-blocked-dark.png`, `email-hostile-label-320.png`; page width = window width in all seven | Pass: page = window width in all seven |
| 4 | It says who and how many, never what: the message, the page it came from and the sender's contact choice, email or WhatsApp number are nowhere in the request. Both parts name the same homes and counts | `s75` FM02, FM04 (a message with a WhatsApp number and one with an email contact) | Pass: FM02, FM04 |
| 5 | The button and the plain-text link open `https://commons.ae/admin/?tab=community`, the tab that holds Feedback Inbox, and both parts give the path as "Organizer Tools → Community → Feedback Inbox" | `s75` FM02e; `?tab=` is read in `commons/admin/core.js` (`admTab`), the row is in `admCommunityHtml` | Pass: FM02e |
| 6 | A home label people typed can't change the email: HTML shows as text, one label stays on one line, hidden direction marks and line breaks are gone, and one that looks like a web address isn't written as one in the HTML; a long list is cut without breaking a character | `s75` FM03, FM07d; FM03 fails with the escaping, the cleaning or the breaks removed | Pass: FM03, FM07d; each fails with its protection removed |
| 7 | Unchanged: one email an hour, a failed email is logged once and sent again with the new ones, nothing is sent without the two Vault entries, nobody can call the function | `s75` FM06–FM08, `s11` F07 | Pass: FM06 to FM08, F07 |
| 8 | A volunteer can't hide, or show again, a visit, sighting, incident or vet entry whose author deleted their account; `can_hide` reads false, never null | `s75` HD01, HD02, which fail on the old bodies for visits, sightings and incidents | Pass: HD01, HD02; fail on the old bodies |
| 9 | An entry a coordinator hid stays the coordinators' decision after that coordinator deletes their account: the author can neither hide it again nor show it | `s75` HD05 (checks `hidden_by` is null first), which fails on the old body | Pass: HD05; fails on the old body |
| 10 | Still allowed: a coordinator hides any entry; an author hides and shows their own within 24 hours, not after | `s75` HD03, HD04 | Pass: HD03, HD04 |
| 11 | Marketplace and Borrow: an ad whose poster deleted their account is treated like any ad that isn't yours and isn't on the board, in every state (open, lending, lent, paused, hidden, sold, given, closed, expired, removed), with or without a home. A poster still sees their own in every state; other members see what they saw before; a Marketplace admin's queue is unchanged | `s75` MG01–MG05; MG01 fails on the old body | Pass: MG01 to MG05; MG01 fails on the old body |
| 12 | The whole SQL suite passes with the migration and nothing stays behind | `build_dryrun.sh --part 1` and `--part 2`, both `ALL_TESTS_PASSED`, sum 3993 (was 3850); persistence query in the review | Pass: 1951 + 2074 = 4025; nothing stayed (four old md5 values, no history row, no test community) |
| 13 | **Before the apply:** one sample of this exact HTML, with placeholder homes and the pictures live, has been seen in **Gmail** and in **Apple Mail**, each in light and in dark, and looks right | Zeeshan's word on what he saw, per app, recorded in the review with the date | Zeeshan's yes on the sample (light), then on the first real email (row 17); he named no app (see Re-agreed) |
| 14 | Help pages: searched for the feedback email, hiding Cats entries and removed ads; corrected if anything changed | Search noted in the review | Pass: nothing in Help to change; search in the review |
| 15 | Before row 13: the three pictures return 200 as `image/png` from `https://commons.ae/assets/email/` and are byte-identical to this branch's | `curl` and `cmp` on each | Pass: 200, `image/png`, byte-identical, 2026-12-25 |
| 16 | After the apply: the full suite with no migration argument passes on live with the same count; the history row exists; no new advisor category | Suite output, query, advisors | Pass: applied 2026-12-25; 1951 + 2074 = 4025 on live; history row there (89 in all); advisors identical |
| 17 | Post-merge: after the apply, as an extra: the first real feedback email arrives from the new address with its pictures | Its row in `jc_maintenance_log` has a 2xx in `net._http_response`; Zeeshan's inbox | Pass: sent 2026-12-25 18:10 Abu Dhabi, Resend answered 200, nothing left unsent; Zeeshan: "Feedback email is great" |

Re-agreed 2026-12-25 (self): #12, #16: the expected sum is 4025, not 3993: TAP and SLA went live first and added 32 checks (3882 + the 143 of `s75`).
Re-agreed 2026-12-25 (self): #17: marked `Post-merge:`; it was already "after the apply, as an extra", and needs a real feedback message.
Re-agreed 2026-12-25 by Zeeshan: #13: the Gmail tool that sent the sample removed its dark styles, so the sample could show the light version only.
Told that, and that "the first real one will also show us our dark version", he answered about the sample "Same email and share image look great!"
and about putting it live "All good, go". He did not name the apps he opened it in. The sample had the logo files embedded
instead of loaded from commons.ae, so it was not byte for byte this HTML. Gmail and Apple Mail, light and dark, move to the first real email (#17).

Decided (Claude): the address is `feedback@commons.ae`: it says what the email is, as `digest@` and `account@` do. Not in the agreed list of 2026-12-19, which only said the feedback email moves to a commons.ae address.
Decided (Claude): the digest's "Jubail Island" in the date line is left out: the inbox covers every community, so one community's name would be wrong. The date stays.
Decided (Claude): the digest's second button, "Open Commons", is left out: this email has one thing to do.
Decided (Claude): a small "From" is added above the homes: "No home yet" alone read like a heading.
Decided (Claude): "messages", not "feedback", in the counts: since FBR the inbox also holds requests, questions and offers to volunteer.
Decided (Claude): the button says "Open Organizer Tools" and opens the Community tab. There is no link that opens Feedback Inbox itself, so the line above the button gives the last step.
Decided (Claude): the digest's "Reply to this email to reach a person" is left out: the reader is that person.
Decided (Claude): Feedback Inbox has no icon in the app, so the card uses the Organizer Tools icon, as the digest does for organizer items.
Known limit: someone signed out signs in first and then lands on Organizer Tools' first tab, not Community: the sign-in page doesn't carry `?tab=` back. The path in the email still leads there.
Known limit: a phone-like number in a home label can still be turned into a call link by a mail app that ignores the request not to. The plain-text part shows labels as typed.
