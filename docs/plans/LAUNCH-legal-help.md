# Privacy Policy, Terms and Help: one update, last thing before launch

**Decided (Zeeshan, 2026-12-29):** "Let's wait on privacy policy, terms, and help updates until the last thing before launch... just document them so we don't lose track".

- **From now on** a change doesn't edit `commons/legal/` or `commons/help/`. It adds its lines here instead: what changed, and which page it affects. "None" needs no line.
- A contract's "Help pages" row now reads "Listed in LAUNCH-legal-help.md" or "none: why". `?` buttons must still open a section that exists.
- **The "New to …?" cards too** (Zeeshan, 2026-12-31): a change that adds or renames something a module's card should mention adds its line under "New to …? cards" below, and its contract says so in the "Help pages" row.
- **At R8**, after the last feature and before any resident is invited: work through this list in one PR, English and Arabic, then read every Help page against the finished app.

## Privacy Policy

| # | Change | Facts | From |
|---|---|---|---|
| P1 | Mailtrap sends account emails such as password resets; Resend no longer does | Live since 2026-12-29. Handles the email address and that email. Free plan keeps logs and email contents 3 days (mailtrap.io/pricing). Company, per its data processing agreement (mailtrap.io/dpa): Railsware Products Studio LLC, Delaware, United States; or Railsware Ventures Limited, Ireland, if the account uses the EU region | Email set-up, 2026-12-29 |
| P2 | Resend's row: keep feedback, backup and no-admin alerts; take out account emails; add the digest if it is live | Lines to use: `DIG-plan.md` section 5. New with DIG-b3: the email with the digest's code also goes through Resend. Asking for a code sends the account's address and the code to Resend, also for someone who never finishes turning the digest on, and Commons first looks up at Resend whether that address is blocked. Resend keeps the address, the email and a tag that says only "code": the email 30 days; an address it has blocked stays blocked until it is unblocked by hand | Email set-up; DIG, DIG-b3 |
| P3 | The digest: readers' addresses and sections held at Resend. Kept in Commons, per reader: Daily or Weekly, a weekly reader's own weekday, language, unticked sections, a fingerprint of the confirmed address (never a second copy of it), when turned on and confirmed, why paused, a random link code; and while a code is waiting, the code scrambled with its address fingerprint, tries and time | How long: until the digest is turned off or the account is deleted; a choice never confirmed 7 days; a code until used, 24 hours at most, then deleted by the next daily clean-up. When someone asked for a code: the times of the last day's requests, under a fingerprint of the account and one of the address, never the address itself; deleted by the first daily clean-up after 24 hours, also when the account is deleted sooner. Counts per community and day, no people: 90 days. `DIG-plan.md` section 5, whose policy lines still say "weekly" and "the day it is sent": write Daily or Weekly instead. What an email can hold: event titles and starts, court names and times, names of the reader's own pets and titles of their own listings, names and kinds of missing and found pets, titles and return dates of borrowed things, and numbers (parcels, people who joined the home, Cats, Organizer Tools). Never a neighbour's name, a home number, a phone number, a note, a message or a location. Commons also keeps when an event's sign-ups first opened: the time, not who. New with DIG-a3: Resend's id for a reader's contact, kept until Resend confirms that the contact is deleted there; when a digest is turned off or an account deleted, only that id with times and tries is left, with no link to the person. Ids of spam reports and bounces with their date, 32 days, with no person in them. Notes for the owner of Commons (for example "a spam report came in"), 12 months after they are told and over, with no person in them. New with DIG-a4, kept per reader until the digest is turned off or the account is deleted: the own weekday and the date it was last dealt with, when their last daily email was built, and since when they have a place while the number of emails is still limited. During a morning's run, a list of its readers without content or address, deleted when the run finishes. Numbers without people: per morning how many emails were sent, failed or had nothing to say, 12 months; per community and day how many were sent and failed, 90 days. New with DIG-b2: Resend tells Commons when a reader unsubscribes, an email to them comes back, or they report one as spam. Commons uses the address in that message to find the reader and doesn't store it again; of a returned or reported email it keeps the id, 32 days. New with DIG-b3: when someone asks for a code, Commons keeps in their digest settings when they asked, how it went and a random number, never the code or the address: until 24 hours after it is over, or, for a code that comes the next morning, until it is sent; at once when the digest is turned off, the account is deleted or the code is confirmed. To keep to 3 codes a day for an account and an address and 5 for a home (10 for all accounts without a home): a fingerprint (SHA-256) of each, never the thing itself, with the times, until the last is 24 hours old. The one for the address also notes which account asked last, as a fingerprint. Of a code email that came back: its id at Resend, the word "code", the date and a fingerprint of the account that asked, 32 days: different accounts are counted, and one with two gets no more codes for 30 days. Of one reported as spam: the same; the reader's digest is paused, as after any report, and that account gets no code for 30 days. These fingerprints are kept for their time even if the digest is turned off or the account deleted, and Commons can match them to an account. Without people: how many code emails went out today (one number, overwritten each day), when the sender was last called, when codes were last allowed again by hand, when the digest's own check last ran, and per time zone "readers were due this morning", 2 days. Notes for the owner of Commons now also cover codes, runs that didn't start and why Resend refused, kept as the other notes. The phone notification to the owner is kept 7 days like every notification, without its text. New with DIG-b4: once a day Commons compares Resend's list of readers with its own; whoever unsubscribed there is turned off here, and contacts we no longer need are deleted there. Without people: when that was last done. On a morning with a digest, Resend holds that morning's email on the reader's entry, and Commons normally clears the text just after it has been sent. When something goes wrong it can stay longer: up to 5 hours, the longest when Resend doesn't confirm that a sending was stopped; until 36 hours after midnight UTC of that day when Resend can't tell when the run began either; and as long as that morning's run stays open, until a person has looked. The number of that run stays on the entry until the next run; the sent email stays there 30 days | DIG-a1, DIG-a2, DIG-a3, DIG-a4, DIG-c, DIG-b2, DIG-b3, DIG-b4 |
| P4 | Place reports, courts included: the home, the choice, the date, any note and any suggested pin; deleted when an organizer acts on them, and after 180 days at the latest | `CMP-plan.md`, "Help and Privacy" | CMP-c |
| P5 | Notification totals | "When you tap a notification, Commons adds one to a daily total for that kind of notification. The total doesn't record who tapped." Kept: community, day, kind, number sent, number opened: 90 days. A random code that stops double counting, with its day: 8 days. The list of queued notifications stays at 7 days and doesn't record opening. Don't write "anonymous" or "nobody can see": in a small community a total of 1 can point to someone. **Request logs of the hosting companies** (read 2027-01-01): Supabase keeps API and database logs 1 day on the Free plan, 7 on Pro (supabase.com/pricing); a logged request holds its path, IP address, country, browser **and the signed-in account's ID** (supabase.com/docs/guides/observability/log-field-reference and /logs, "User" filter). So for that time someone with access to the Supabase project can see that an account reported an opening, and when; the random code isn't among the listed fields. Cloudflare, which serves the page a tap opens, keeps sampled request records at least 31 days on every plan (developers.cloudflare.com/analytics/graphql-api/limits). They hold the visitor's IP address (developers.cloudflare.com/analytics/graphql-api/migration-guides/deprecated-graphql-names). The end of the tapped address, where the kind and the random code are: its docs show that field for security events and don't say for ordinary requests, so **the policy treats it as kept** | NTK |
| P6 | Pages in Community Cats → Protocols can show a contact number the programme chose; a coordinator's own number is shown only with that person's agreement, and stays until the page is changed | CC-8 |
| P7 | What happens when a community admin removes someone: their membership goes at once, with their name, settings, activity days, roles, home, digest choice and any request to join a home; their Marketplace and Borrow items close. Their sign-in (email and password) stays until it hasn't been used for 30 days, with the record of what they agreed to and their phone's registration; nothing is sent to it. They can delete it themselves from the join screen. Feedback, pet sightings and reports they sent stay for their usual time | `RMV-contract.md`, the table under "What changes" | RMV |
| P8 | Microchip numbers of community cats, where the programme types one: kept with the cat, seen by coordinators and community admins only. A chip can be registered to an owner elsewhere; Commons keeps no owner | CC-9 |

**Mailtrap's region: Global** (settled 2027-01-01: our server is `live.smtp.mailtrap.io`; an EU account uses `live.smtp.eu.mailtrap.io`, docs.mailtrap.io/account-and-organization/data-regions). So P1 names Railsware Products Studio LLC, United States. Mailtrap's own privacy policy and terms were read on 2027-01-02 (effective 26 November 2026): they match what our policy says, and the data agreement applies by accepting the terms, so there is nothing to sign.

**Version:** section 12 of the policy says people are told in the app before a new company handles their data. So this becomes version **1.2** with a new "Last updated" date, and members agree again once through the existing screen (`JC_CNS_VERSION` plus one `jc_legal_versions` row, rehearsed as in `B5-consent-contract.md`). Mailtrap started before that notice; only testers are affected, which is why P1 must be done before residents are invited.

## Terms of Use

| # | Change | From |
|---|---|---|
| T1 | Nothing known yet. Read them once against the finished app; if the text changes, move the date | R8 |
| T2 | "One account per person" (`content-terms.js`) isn't true of the person who runs Commons, who holds one per community. **Agreed (Zeeshan, 2027-01-01):** "**One account per person in each community.**" The version and date move with it | MCO |

## Help (English and Arabic)

| # | Pages | Change | From |
|---|---|---|---|
| H1 | Notifications, My Home → App, Getting started, Organizers (App Health), Privacy | The digest: Off, Daily or Weekly (never both; swapping needs no new code), what each holds, the 6-digit code (24 hours, 5 tries, 3 a day), an unfinished sign-up is forgotten after 7 days, why it is paused (an email came back, reported as spam, or the account's address changed) and that a new code ends the pause, how to stop it (also from the email, signed out), "it didn't arrive". What each section says, daily and weekly (table "What each line shows" in `DIG-a2-contract.md`): daily is what is new plus today and tomorrow, weekly is everything waiting plus the next 7 days; at most 5 lines a section, then how many more; nothing to say, no email; never a neighbour's name, home number, phone number, note, message or location. Turning it off, or deleting the account, also deletes the reader's contact at Resend. All digests can be stopped for everyone at once, for example after spam reports: then no email comes though the setting says On. Weekly comes on the reader's own weekday, given by Commons and shown in the settings; if that morning fails it comes the next morning. It arrives between 9:00 and noon. In the first weeks the number of emails a morning is limited, so a new reader may wait for a place; the settings say so. The links under each email open a small page that works signed out: Stop These Emails, Get This Weekly Instead (daily readers), and the other language. Nothing changes until a button is pressed; after it the page shows only the result. The mail app's own Unsubscribe turns the digest off too (**not proved yet: publish this sentence only once the trial, DIG-d, has shown it**). The code comes by email, usually within a minute, and works for 24 hours. Wait a minute before asking again; 3 codes in 24 hours, 5 for a home; someone who hasn't claimed a home shares 10 a day with all others who haven't. On a busy day it comes the next morning. It didn't arrive: look in spam, check the address, or write to hello@commons.ae, because a blocked address is unblocked by hand. After two codes that came back, or one reported as spam, no more codes go to that account for 30 days: write to hello@commons.ae | DIG-a1, DIG-a2, DIG-a3, DIG-a4, DIG-c, `DIG-plan.md` section 9, DIG-b2, DIG-b3 |
| H2 | The Community; Organizers → Community | Places, Map Labels, Filters, Coming Soon, Report Status (every place, courts included; seven choices, "Not Open Yet" only on an Open place; no 30-day limit), Drop a Pin, homes switched off; Organizer Tools → Community → Places (Community admins): To Check, All, No Pin; Add a Place (four statuses, five sources, which only admins see); Import a File (.csv or .geojson, 500 rows, read on the device, pins never from Google; a second import changes only names and notes unless ticked); Places to Check; Mark All Still Open; setting a court's status; Show Homes | CMP-b, c, d; `CMP-plan.md`, "Help and Privacy" |
| H3 | Notifications, Organizers → Community (Households, App Health) | New notification "Someone asks to join a full home" (`admin_full`), for community admins: its name and line are in `strings/wp.js`; a tap opens Households. Then take the kind out of `later` in `hlp-help.spec.js` | NTF-d |
| H4 | Every page | Screens redrawn in rebrand stage 3 (Events, Bookings, Marketplace, Pets, Cats, My Home, Organizer Tools). The Commons home (#250) was checked: nothing to change | RB3 |
| H5 | Cats | The Protocols tab: where it is, who reads which pages (everyone, or the programme only), the link on the report, sighting and incident forms; for coordinators, writing a page, who can read it, hiding it | CC-8c |
| H6 | Events → The events list | The kinds are open on every visit and can be folded with the "Kinds of Events" line (while an event is planned). A green label says "Your home is in". Nothing there is untrue today | Rebrand stage 3, Events; KOP |
| H7 | Bookings → Book a place | A place's card opens from a tap anywhere or its "Times" (was "See Times"); a court's finished slots wait under "Earlier today"; the notice is one line and "Why?" opens the full wording. Check each step still names what is on screen | Rebrand stage 3, Bookings |
| H8 | Marketplace; Borrow | One listing per row; the price, or Free, Available or Lent, stands under the name, and a listing's page has no Price or Status row any more; who to message and Message on WhatsApp share one box; Report This Listing is underlined text at the end of the page. Check each step still names what is on screen | Rebrand stage 3, Marketplace |
| H9 | Pets | A pet's home stands in the heading, beside the kind (no Lives at row any more); while a pet is missing, Report Seeing is one wide button above the tabs, on every tab. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Pets |
| H10 | Community Cats → Report a stray cat | "Report a Stray Cat" is one wide button straight after the list, with its explanation under it (no "Seen a stray cat?" heading any more). A cat with no photo shows a cat's head, not a paw. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Community Cats |
| H11 | My Home → Household, Account | A pinned home shows a green "On the map" label; "Who Lives Here" stands above the people; Our Year is a list of rows with the event's date; Sign Out is beside your email; "Leaving" stands above Leave This Home and Delete My Account, and the box says "Type DELETE to confirm". Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, My Home |
| H12 | Getting started (create your account, claim your home, pin it) | A bar under "Step 2 of 4" shows how far you are; "My Village Isn't Listed" is underlined text under the villages; a village that isn't ready says when it is coming. Steps and names are unchanged; check each step still names what is on screen | Rebrand stage 3, sign up |
| H13 | Organizers → Publish and open sign-ups | In Organizer Tools → Events an event's status is now labels: Draft, Coming Soon, Live with Sign-ups open or Sign-ups paused, Ended, Closed. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Organizer Tools |
| H14 | Every topic page of a section that is off; Organizers → Community | The Help page of a section that is off keeps its own box ("This section isn't switched on in your community"): give it the new look and words. The section itself now shows what is open and, to community admins, Open Modules: add that to the Modules steps | Rebrand stage 3, section switched off |
| H15 | Organizers → Households | Remove now takes someone out of Commons, not only out of the home: they lose what members see and any role, and need the join code to come back; the last person's removal also takes the home's pets, bookings and event sign-ups; if they know the code, change it under Codes. Nobody can remove the person who runs Commons or take away their roles | RMV |
| H16 | My Home → deleting your account; Getting started → join your community | Someone signed in who isn't a member (never finished joining, or was removed) deletes the account with "Delete my account" under Sign out on the join screen. Leaving a home by yourself still doesn't take you out of Commons | RMV |
| H17 | Joining a home (the invite section, where the ? on this screen leads) | A full home: My Home keeps showing it with "Waiting for approval" until an admin answers; Claim Another Home ends the request | WFA |
| H18 | None for residents: they see nothing new. Only if Help gains a page for the person who runs Commons: My Home → Account → My communities (switch, Add a community), Sign Out of one community or of both, a password reset changes only the account it was asked for, and notifications on a device come from one community at a time (Turn On Notifications in the other one moves them) | MCO |
| H19 | Community Cats → Volunteers, Coordinators | A cat's Microchip under Health (Not Scanned, No Chip Found, Chipped); the number is for coordinators only. Security's reference on a feeding station, for the cat team | CC-9 |
| H20 | Organizers → Platform Metrics, if that page has a Help section by then. Residents' Help: none, nothing they see changes | Notifications: what Sent and Opened mean; opened is a minimum; a phone can't tell us whether it showed one; what "None opened in 7 days" asks you to check | NTK |
| H21 | My Home → App; Notifications; Community Cats → Coordinators | Email Digest is its own row in My Home → App, right after Notifications, no longer inside Notifications (Zeeshan 2027-01-01): for H1 too. New notification "Problem flagged on a visit" (`cat_problem`), for Cats coordinators and community admins, not volunteers: its name and line are in `strings/wp.js`; a tap opens Activity → Problems. Then take the kind out of `later` in `hlp-help.spec.js`. A vet visit with Sterilisation or Microchip ticked now updates the cats' own records (the clinic as the source; the chip number is added by hand), and hiding the visit puts them back unless changed since | CVP |
| H22 | Community Cats → Coordinators, Volunteers; Privacy Policy | Coordinators: Activity → Problems shows what is not solved yet; Mark as Solved, Not Solved, Show Solved. A cat's page: "TNVR history" (each stage with its day and place) and "Team note", for the cat team only. The vet form: "Next vet visit due" unless a vaccine was given. For the Privacy Policy: who marked a problem as solved (their name goes with their account), and free text about a cat that only the cat team reads | CTG |

Already up to date: the eight notifications of NTF-c (#249).

**Look at every Help page before it goes live** (Zeeshan, 2026-12-31: "we also need to make sure the Help site is also in light mode and not just dark"): in light and in dark, in English and in Arabic, and also opened from the iPhone app, where Help opens in Safari and has to arrive in the app's look and language (`SMF-contract.md`, item H).

## "New to …?" cards (English and Arabic)

**Decided (Zeeshan, 2026-12-31):** "Also at the very end before launch, we need to make sure the "New to [module name]" section that shows up when you first enter a module is updated with latest functionality for all modules".

- **What they are:** the card at the top of a module on someone's first visit: a heading, three lines, a link to that module's Help page, and Got It. Seven modules, three lines each.
- **Where they are:** the words are `frm_in_<module>_1` to `_3` in `commons/assets/strings/frm.js` (each line has a bold part, `b`, and a text, `t`). `commons/assets/blocks.js` (`JC_INTRO`, about line 138) says which button or tab each line names, and draws the card. Those names come from the module's own words, so a renamed button changes on the card by itself; a new or removed one doesn't.
- **From now on** a change that adds or renames something a card should mention adds its line here.
- **At R8** they are done together with Help, because each card links to its module's Help page.
- **An updated card reaches new residents only.** Got It is remembered on the phone, per module (`jc_intro_<module>`), and the card isn't drawn there again, whatever it says by then. Someone who never tapped Got It, uses another phone or cleared the browser's data does see the new one.

Compared with the app on 2026-12-31, by reading the code. Every button and tab named on a card exists today, in both languages.

| # | Card | Change | From |
|---|---|---|---|
| N1 | Events | Line 2 says "Tap an event to see the homes signed up". True for an event where each home is a stop; an event in one place shows only how many are coming, never which homes. Reword it to fit both | Comparison, 2026-12-31 |
| N2 | Bookings | Nothing to change today. Not mentioned: "Missing a Court or Pitch? Request It" | Comparison, 2026-12-31 |
| N3 | Marketplace | Nothing to change today | Comparison, 2026-12-31 |
| N4 | Borrow | Nothing to change today | Comparison, 2026-12-31 |
| N5 | Pets | Nothing to change today. Not mentioned: reporting that you have seen a neighbour's missing pet (Report Seeing) | Comparison, 2026-12-31 |
| N6 | Community Cats | The Protocols tab isn't mentioned: what to do for an injured cat, for example | CC-8c |
| N7 | The Community | Line 1 says the Map tab "shows every home that has joined". Homes without a pin are only under Homes, so it isn't quite true. Not mentioned: telling a home that you have their parcel (its button is on the map and under Homes). To add once built: Places (CMP-b), and what lines 1 and 2 say where homes are switched off | Comparison, 2026-12-31; PN; CMP |

### The new cards (Zeeshan, 2027-01-01)

"Cards should focus on the main and best and most useful features of each module"; the three per card below: "Yes these are the right three for each module". They replace N1, N6 and N7. «…» / "…" is the real button or tab, filled in by the app (`JC_INTRO`, so its keys change too).

| Card | English | Arabic |
|---|---|---|
| Events 1 | **Sign your home up.** Open an event and tap "Sign Up". | **سجّل منزلك.** افتح فعالية واضغط «{t}». |
| Events 2 | **See who's taking part.** When an event is held at homes, its map shows which signed up. Some also show which are done for the night. | **اعرف من يشارك.** عندما تُقام الفعالية في المنازل، تعرض خريطتها المنازل المسجلة. وتعرض بعض الفعاليات أيضاً المنازل التي انتهت تلك الليلة. |
| Events 3 | **Want something new?** Tap "Request an Event". You can offer to run it too. | **تريد شيئاً جديداً؟** اضغط «{b}». ويمكنك أن تعرض تنظيمها أيضاً. |
| Bookings 1 | **Find a court or pitch.** See where each one is and when it's free. | **اعثر على ملعب أو ساحة.** اعرف موقع كل منها ومتى يكون متاحاً. |
| Bookings 2 | **Book in a few taps.** Tap "Times", pick a day, then a free time. | **احجز بضغطات قليلة.** اضغط «{b}»، ثم اختر يوماً ووقتاً متاحاً. |
| Bookings 3 | **Keep track.** Your bookings are under "My Bookings". | **تابع حجوزاتك.** تجدها في تبويب «{t}». |
| Marketplace 1 | **Buy from neighbours.** See what's for sale or free. | **اشترِ من جيرانك.** شاهد ما يُعرض للبيع أو مجاناً. |
| Marketplace 2 | **Ask the seller.** Tap "Message on WhatsApp" to agree the price and pickup. | **اسأل البائع.** اضغط «{b}» للاتفاق على السعر والاستلام. |
| Marketplace 3 | **Sell or give away.** Tap "Post a Listing" to add yours. | **بِع أو أهدِ.** اضغط «{b}» لتضيف إعلانك. |
| Borrow 1 | **Borrow instead of buying.** Agree it with the lender, then tap "I'm Borrowing This". | **استعر بدلاً من أن تشتري.** اتفق مع صاحب الغرض، ثم اضغط «{b}». |
| Borrow 2 | **Lend what you rarely use.** Tap "Lend Something". | **أعِر ما لا تستخدمه كثيراً.** اضغط «{b}». |
| Borrow 3 | **Know who has what.** Both homes see the loan, and its return date if you set one. | **اعرف ما أُعير ولمن.** يرى المنزلان الإعارة، وموعد الإعادة إن حددتماه. |
| Pets 1 | **Lost a pet?** Open your pet and tap "Report as Missing" to alert neighbours. | **فقدت حيواناً؟** افتح حيوانك واضغط «{b}» لتنبيه الجيران. |
| Pets 2 | **Seen a missing pet?** Open it here and tell its family where you saw it. | **رأيت حيواناً مفقوداً؟** افتحه هنا وأخبر أهله أين رأيته. |
| Pets 3 | **Add yours.** Neighbours will know whose it is. Open "My Pets" and tap "Add a Pet". | **أضف حيوانك.** ليعرف الجيران لمن هو. افتح «{t}» واضغط «{b}». |
| Cats 1 | **Seen a stray?** Tap "Report a Stray Cat" to tell the coordinators. | **رأيت قطة ضالّة؟** اضغط «{b}» لتخبر المنسّقين. |
| Cats 2 | **Found an injured cat?** "Protocols" says what to do. | **وجدت قطة مصابة؟** يوضح تبويب «{t}» ما عليك فعله. |
| Cats 3 | **Meet the cats.** See each cat's photos and story. | **تعرّف على القطط.** شاهد صور كل قطة وقصتها. |
| Community 1 | **Got a neighbour's parcel?** Find their home and tap "I Have Their Parcel". | **وصلك طرد لأحد الجيران؟** اعثر على منزله واضغط «{b}». |
| Community 2 | **Find a home.** Search "Homes" by number, or look on the "Map". | **اعثر على منزل.** ابحث في «{t}» برقمه، أو انظر في «{b}». |
| Community 3 | **See what's open.** "Places" shows what's open and what's coming soon. | **اعرف ما هو مفتوح.** يعرض «{t}» الأماكن المفتوحة وما سيُفتح قريباً. |

- Cats 2 needs the programme's injured-cat page in Jubail before residents come (R8, "Protocols in Jubail").
- Homes switched off in a community: Community 1 and 2 aren't drawn there.

Checked for RMV and WFA (2026-12-31): no card names Households, the join screen or My Home, so no line here.

Checked for CC-9 (2026-12-31): the chip and Security's reference are for the cat team only, so no line here.

Checked for MCO (2026-12-31): the switch is only for a super admin and no card names Account, so no line here.

## Status: drafted 2027-01-01 (branch `feat/r8-launch-texts`), not published

| Part | State |
|---|---|
| Privacy Policy P1–P8 (and H22's two facts) | Written, English, Arabic and the draft: version 1.2 |
| Terms T1, T2 | Written: version 1.1. One more line changed while reading them against the app: section 12 said "remove a member from a home", and Remove now takes someone out of Commons. Zeeshan: yes (2027-01-01) |
| Help H1–H22 | Written where a page needed it. No change needed: H4, H8 to H13 (no step was untrue), H18, H20 |
| The 21 card lines | In `frm.js` and `JC_INTRO`; Community 1 and 2 left out where homes are switched off |
| Tests | Updated and run; results in `docs/qa/lgh-review-2027-01-01.md` |
| Every Help page read against the app | Done 2027-01-01: 24 corrections, listed in the same review |

**Before it is published**

1. ~~The date~~: 1 January 2027, in both pages and both drafts.
2. **The mail app's own Unsubscribe.** Not written in Help: it waits for the live proof (DIG-d). When it is proved, add one line to Notifications → Email Digest, EN and AR, and lift the check in `hlp-help.spec.js` ("DIG: Help says how…").
3. **The injured-cat page in Jubail's Protocols**, before residents see the Cats card.
4. ~~Every Help page looked at~~ in light and dark, EN and AR: done 2027-01-01.

**What the consent step needs** (done in LGH: `20270109100000_lgh_consent_1_2.sql`)

- A new `JC_CNS_VERSION` in `commons/assets/api.js` (today `2026-12-23`): the new "Last updated" date.
- One migration that adds rows to `jc_legal_versions` for **both** kinds, `join` and `home_location`, with that version and a `published` date a few days later (a UTC date: it changes at 04:00 in Abu Dhabi). Rehearsed on the copy, with a test slice like `s72_b5_consent_bump`.
- Order: the migration first, then the app, and the app live before the `published` date.
- Rollback: `tests/sql/rollback/20270109100000_lgh_consent_1_2.down.sql` (never a far-future date: everyone would see a note about it).
- The version strings in `cns-consent.spec.js`.
- **Notice:** the Terms (section 17) promise 14 days' notice in the app for a change that matters, and the Policy (section 12) notice before a new company handles data. Mailtrap already sends the account emails. Done before residents are invited, only testers are affected.

**Left out, and why**

- Help: the mail app's Unsubscribe (above); App Health's digest rows (for the person who runs Commons only); what the vet form asks for next (the form says it itself).
- Policy: a daily total of 1 could point to someone who knows who was notified (too fine for the page; the policy doesn't say "anonymous"); Mailtrap may scan an email it flags for abuse (its own terms).

**Mailtrap, read 2027-01-01** (its terms, privacy policy and DPA, in effect since 26 November 2026): emails and logs are deleted within 30 days at most (3 on our plan), server logs within 30 days, backups up to 90 days after that.
