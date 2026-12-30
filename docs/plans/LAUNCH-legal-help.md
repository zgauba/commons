# Privacy Policy, Terms and Help: one update, last thing before launch

**Decided (Zeeshan, 2026-12-29):** "Let's wait on privacy policy, terms, and help updates until the last thing before launch... just document them so we don't lose track".

- **From now on** a change doesn't edit `commons/legal/` or `commons/help/`. It adds its lines here instead: what changed, and which page it affects. "None" needs no line.
- A contract's "Help pages" row now reads "Listed in LAUNCH-legal-help.md" or "none: why". `?` buttons must still open a section that exists.
- **At R8**, after the last feature and before any resident is invited: work through this list in one PR, English and Arabic, then read every Help page against the finished app.

## Privacy Policy

| # | Change | Facts | From |
|---|---|---|---|
| P1 | Mailtrap sends account emails such as password resets; Resend no longer does | Live since 2026-12-29. Handles the email address and that email. Free plan keeps logs and email contents 3 days (mailtrap.io/pricing). Company, per its data processing agreement (mailtrap.io/dpa): Railsware Products Studio LLC, Delaware, United States; or Railsware Ventures Limited, Ireland, if the account uses the EU region | Email set-up, 2026-12-29 |
| P2 | Resend's row: keep feedback, backup and no-admin alerts; take out account emails; add the digest if it is live | Lines to use: `DIG-plan.md` section 5 | Email set-up; DIG |
| P3 | The digest: readers' addresses and sections held at Resend. Kept in Commons, per reader: Daily or Weekly, a weekly reader's own weekday, language, unticked sections, a fingerprint of the confirmed address (never a second copy of it), when turned on and confirmed, why paused, a random link code; and while a code is waiting, the code scrambled with its address fingerprint, tries and time | How long: until the digest is turned off or the account is deleted; a choice never confirmed 7 days; a code until used, 24 hours at most, then deleted by the next daily clean-up. When someone asked for a code: the times of the last day's requests, under a fingerprint of the account and one of the address, never the address itself; deleted by the first daily clean-up after 24 hours, also when the account is deleted sooner. Counts per community and day, no people: 90 days. `DIG-plan.md` section 5, whose policy lines still say "weekly" and "the day it is sent": write Daily or Weekly instead. What an email can hold: event titles and starts, court names and times, names of the reader's own pets and titles of their own listings, names and kinds of missing and found pets, titles and return dates of borrowed things, and numbers (parcels, people who joined the home, Cats, Organizer Tools). Never a neighbour's name, a home number, a phone number, a note, a message or a location. Commons also keeps when an event's sign-ups first opened: the time, not who. New with DIG-a3: Resend's id for a reader's contact, kept until Resend confirms that the contact is deleted there; when a digest is turned off or an account deleted, only that id with times and tries is left, with no link to the person. Ids of spam reports and bounces with their date, 32 days, with no person in them. Notes for the owner of Commons (for example "a spam report came in"), 12 months after they are told and over, with no person in them. New with DIG-a4, kept per reader until the digest is turned off or the account is deleted: the own weekday and the date it was last dealt with, when their last daily email was built, and since when they have a place while the number of emails is still limited. During a morning's run, a list of its readers without content or address, deleted when the run finishes. Numbers without people: per morning how many emails were sent, failed or had nothing to say, 12 months; per community and day how many were sent and failed, 90 days | DIG-a1, DIG-a2, DIG-a3, DIG-a4, DIG-c |
| P4 | Place reports: the home, the choice, the date and any note | `CMP-plan.md`, "Help and Privacy" | CMP-c |
| P5 | Notification tracking, if built: what is recorded when one is opened | ROADMAP, notification tracking | NTF follow-up |

**Check first:** is the Mailtrap account's region Global or EU? Read Mailtrap's own privacy policy and terms (the addresses tried on 2026-12-29 answered "not found").

**Version:** section 12 of the policy says people are told in the app before a new company handles their data. So this becomes version **1.2** with a new "Last updated" date, and members agree again once through the existing screen (`JC_CNS_VERSION` plus one `jc_legal_versions` row, rehearsed as in `B5-consent-contract.md`). Mailtrap started before that notice; only testers are affected, which is why P1 must be done before residents are invited.

## Terms of Use

| # | Change | From |
|---|---|---|
| T1 | Nothing known yet. Read them once against the finished app; if the text changes, move the date | R8 |

## Help (English and Arabic)

| # | Pages | Change | From |
|---|---|---|---|
| H1 | Notifications, My Home → App, Getting started, Organizers (App Health), Privacy | The digest: Off, Daily or Weekly (never both; swapping needs no new code), what each holds, the 6-digit code (24 hours, 5 tries, 3 a day), an unfinished sign-up is forgotten after 7 days, why it is paused (an email came back, reported as spam, or the account's address changed) and that a new code ends the pause, how to stop it (also from the email, signed out), "it didn't arrive". What each section says, daily and weekly (table "What each line shows" in `DIG-a2-contract.md`): daily is what is new plus today and tomorrow, weekly is everything waiting plus the next 7 days; at most 5 lines a section, then how many more; nothing to say, no email; never a neighbour's name, home number, phone number, note, message or location. Turning it off, or deleting the account, also deletes the reader's contact at Resend. All digests can be stopped for everyone at once, for example after spam reports: then no email comes though the setting says On. Weekly comes on the reader's own weekday, given by Commons and shown in the settings; if that morning fails it comes the next morning. It arrives between 9:00 and noon. In the first weeks the number of emails a morning is limited, so a new reader may wait for a place; the settings say so | DIG-a1, DIG-a2, DIG-a3, DIG-a4, DIG-c, `DIG-plan.md` section 9 |
| H2 | The Community; Organizers → Community | Places, Map Labels, Filters, Coming Soon, Report Status, Drop a Pin, homes switched off; Import a File, Places to Check, Show Homes | CMP-b, c, d; `CMP-plan.md`, "Help and Privacy" |
| H3 | Notifications, Organizers → Community (Households, App Health) | New notification "Someone asks to join a full home" (`admin_full`), for community admins: its name and line are in `strings/wp.js`; a tap opens Households. Then take the kind out of `later` in `hlp-help.spec.js` | NTF-d |
| H4 | Every page | Screens redrawn in rebrand stage 3 (Events, Bookings, Marketplace, Pets, Cats, My Home, Organizer Tools). The Commons home (#250) was checked: nothing to change | RB3 |
| H5 | Cats | The Protocols tab | Cats pre-launch work |
| H6 | Events → The events list | The kinds are open on every visit and can be folded with the "Kinds of Events" line (while an event is planned). A green label says "Your home is in". Nothing there is untrue today | Rebrand stage 3, Events; KOP |
| H7 | Bookings → Book a place | A place's card opens from a tap anywhere or its "Times" (was "See Times"); a court's finished slots wait under "Earlier today"; the notice is one line and "Why?" opens the full wording. Check each step still names what is on screen | Rebrand stage 3, Bookings |
| H8 | Marketplace; Borrow | One listing per row; the price, or Free, Available or Lent, stands under the name, and a listing's page has no Price or Status row any more; who to message and Message on WhatsApp share one box; Report This Listing is underlined text at the end of the page. Check each step still names what is on screen | Rebrand stage 3, Marketplace |
| H9 | Pets | A pet's home stands in the heading, beside the kind (no Lives at row any more); while a pet is missing, Report Seeing is one wide button above the tabs, on every tab. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Pets |
| H10 | Community Cats → Report a stray cat | "Report a Stray Cat" is one wide button straight after the list, with its explanation under it (no "Seen a stray cat?" heading any more). A cat with no photo shows a cat's head, not a paw. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Community Cats |

Already up to date: the eight notifications of NTF-c (#249).
