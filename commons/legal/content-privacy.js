/* LEG: the Privacy Policy text, EN + AR. Source: docs/legal/privacy-policy-draft.md (draft 3, 2026-12-18; version 1.1, 2026-12-23; section 5 wording, 2026-12-25; parcel alerts, 2026-12-26; what stays on the device, 2026-12-28; version 1.2, 2027-01-01, see docs/plans/LAUNCH-legal-help.md); keep in step
   (leg-pages.spec.js compares the section headings). Blocks: ["h2"|"h3"|"p", text], ["ul", [text…]],
   ["t", [column heads], [[cells…]…]]. Inline: **bold**, {{terms}} / {{privacy}} links; email addresses become links.
   The in-force date is a placeholder for Zeeshan to fill (LEG-contract.md). Backups wording from #113. */
window.JC_LEGAL = window.JC_LEGAL || {};
JC_LEGAL.privacy = {
en: [
["h1", "Privacy Policy"],
["p", "**Commons** (commons.ae) · Version 1.2 · Last updated: 1 January 2027"],
["p", "This policy applies from the date it is published."],
["p", "This policy says what Commons keeps about you, why, who can see it, which companies handle it, where it goes and how long it stays. It applies to commons.ae and every community on it, including Jubail Commons."],
["p", "It is written to meet the UAE's personal data protection law (Federal Decree-Law No. 45 of 2021)."],

["h2", "1. Who runs Commons"],
["p", "Commons is run by **Zeeshan Gauba**, a resident of Jubail Island, Abu Dhabi, as a volunteer community project. In this policy \"we\" and \"us\" mean him, as the person responsible for your data (the \"controller\")."],
["p", "Commons is not run by, and is not part of, the developer or the community management company of any community it serves."],
["p", "Contact for anything in this policy: **privacy@commons.ae**"],

["h2", "2. The short version"],
["ul", [
"To join you give an **email, a password, your name and your home** (with a pin on the map). No phone number is needed to join.",
"**Neighbours in your community see your home, not your name.** Your house number and pin are on the community map. Your name is seen by your household, the community's organizers and the people in a programme you join (for example Cats volunteers).",
"Some things are optional and only kept if you add them: a WhatsApp number on a listing, a report or a parcel alert, a photo, a location on a sighting, notifications on your phone, an email digest.",
"Your data is stored in **India** and handled by companies in the **United States** and elsewhere. See section 6.",
"At the date of this policy Commons shows no adverts, uses no advertising trackers and no outside analytics service, and does not sell personal data. If any of that is going to change, section 12 says how you will be told first.",
"Commons keeps a date-only record of the days your account is used, to count active residents (section 3).",
"You can **delete your account yourself** at any time in My Home → Account."
]],

["h2", "3. What we keep, and why"],
["p", "We keep only what a feature needs. The table says what is kept for each part of Commons. A part that is switched off in your community keeps nothing."],
["h3", "Your account"],
["t", ["What", "Why"], [
["Email address", "To sign you in, reset your password, and let a community admin find you by your exact email to give you an organizer role"],
["Password", "To sign you in. It is stored only in scrambled (hashed) form by our sign-in provider. Nobody, including us, can read it"],
["Your name (required)", "So your household, organizers and programme members know who they are dealing with"],
["Your community and the date you joined", "To show you the right community and nothing from another"],
["Your settings (tab bar, start page, language, notification choices)", "To keep the app the way you set it"],
["What you agreed to when you joined and when you claimed or joined a home: the version of this policy and the Terms you were shown, and the time", "To show what you agreed to and when"],
["Sign-in records: time, IP address and browser type", "Kept by our sign-in provider to keep you signed in and to spot misuse"],
["Counts of attempts (for example wrong codes, reports sent per day)", "To limit abuse. Counted per account, not per device"]
]],
["h3", "Your home and household"],
["t", ["What", "Why"], [
["Village, home type, building and number", "To place your household in the community"],
["The pin you drop on the map (required)", "So neighbours can find your home for events, and to sort lists by what is nearest to you"],
["Who is in your household, and how they joined", "So a household acts as one in events, bookings and pets"],
["Household invite links you make or use", "To let someone join your home. Links are single-use and expire; only a scrambled copy of the link is stored"],
["Notices to community admins about a home: a household left, a pin was flagged as wrong", "So an admin can follow up"]
]],
["h3", "Events"],
["t", ["What", "Why"], [
["That your home signed up, your answers to the organizer's questions and your optional note", "To run the event: the map, the list and the numbers"],
["On the day: your status (for example \"handing out\", \"out of treats\") and supply level", "So neighbours know where to go"],
["A neighbour's \"they look out of treats\" report on a home, and which account sent it", "To ask the household to confirm. Who sent it is never shown to anyone"],
["A spot number or a pin for one event, set by an organizer", "To run markets and to fix a wrong pin"],
["An organizer's note to your household", "To tell you about a change to your sign-up"]
]],
["h3", "Courts and bookings"],
["t", ["What", "Why"], [
["The court, the time, your home, which member booked and whether the booking is private", "To hold the slot and apply the per-home limits"],
["The reason, if an organizer cancels your booking", "To tell your household why"]
]],
["h3", "Pets"],
["t", ["What", "Why"], [
["Your pet's profile: name, kind, breed, sex, birthday, description, photo and the other details you add", "To show your pet to neighbours, with your home"],
["Missing reports and \"last seen\" notes", "To help find a missing pet"],
["Sightings you send: time, note and, if you choose, a location", "To help the household or the pet admins"],
["A report of an unlisted stray: note, place or pin, optional photo, optional WhatsApp number", "So the pet admins can follow up"]
]],
["h3", "Community cats"],
["t", ["What", "Why"], [
["A report you send about a stray or a missing cat: note, pin, optional photo, optional WhatsApp number", "So the Cats coordinators can follow up"],
["If you are a Cats volunteer or coordinator: your role, your stations and what you log (feeding visits, sightings, vet visits, incidents), with your name as it was when you logged it", "To run the feeding and care programme and keep its record"],
["If you are a Cats coordinator: the trap-neuter-return steps you recorded and the problems you marked as solved, and when", "So the team knows who dealt with what"],
["About each cat: its record and its trap-neuter-return history, a note that only the cat team reads and, where the programme types one, its microchip number", "To care for the cats and to recognise them. A chip can be registered to an owner elsewhere; Commons keeps no owner"],
["A contact number on a page under Protocols, if the programme put one there. Coordinators are asked to get a person's agreement before they add that person's number", "So people know whom to call"]
]],
["h3", "Marketplace and Borrow"],
["t", ["What", "Why"], [
["Your listing: title, description, price, photos, village, your home, and your WhatsApp number", "So neighbours can see it and message you"],
["A borrow request: which account and home asked, and the dates", "So the lender can decide and the loan can be tracked"],
["A report on a listing: the reason, an optional note, and which account and home sent it", "So Marketplace admins can check it"]
]],
["h3", "The Community: parcel alerts"],
["t", ["What", "Why"], [
["A parcel alert you send: your home, the home it is for, which account sent it, when, and your WhatsApp number if you add one", "So that home knows where its parcel is, and to limit how many alerts a home can send"]
]],
["h3", "The Community: reports on places"],
["t", ["What", "Why"], [
["A report you send on a place or a court: your home (not your account), what you chose, the date and, if you add them, a note or a suggested pin", "So neighbours can see whether a place is open, a community admin can correct it, and each home counts once"]
]],
["h3", "Feedback"],
["t", ["What", "Why"], [
["Your message, your home (not your account) and the page you sent it from", "So the person who runs Commons, and for a request the admins of that section, can read it and follow up"],
["Only if you choose to be contacted about it: a link to your account, from which your current account email is read (no copy is kept), the WhatsApp number you typed, or both. For an event request: the kind of event and whether you would like to organize it", "So the admins of that section can reach you and plan the event"]
]],
["h3", "Notifications (optional)"],
["t", ["What", "Why"], [
["For each phone or browser you turn them on for: its push address, two encryption keys, the language and when it was last seen", "To send you the notifications you chose. Up to 5 devices per account"],
["When you tap a notification, Commons adds one to a daily total for that kind of notification. The total doesn't record who tapped", "To see whether notifications arrive and are useful"],
["A random code from a notification that was tapped, with its day", "So one notification is not counted twice"]
]],
["h3", "Email digest (optional)"],
["t", ["What", "Why"], [
["Your choices: Daily or Weekly, the language, the sections you left out and, for Weekly, your weekday", "To send you the digest you asked for"],
["When you turned it on and when you confirmed your address, a fingerprint of that address (not a second copy of it) and, if the digest is paused, why", "To send only to an address you have confirmed, and to stop when an email comes back, is reported as spam or your address changes"],
["While a code is waiting: the code in scrambled form, a fingerprint of the address it is for, your tries, when you asked and how it went", "To check the code you type"],
["The times of code requests in the last 24 hours, under fingerprints of your account, your address and your home", "To limit how many codes are sent"],
["A random code for the links under each email, and Resend's number for you as a reader", "So those links work when you are signed out, and so your entry at Resend can be deleted"],
["When your last daily digest was made, and when your weekday was last dealt with", "So a digest holds what is new and is not sent twice"],
["Of an email that came back or was reported as spam: its number at Resend and the date. If it was a code, also a fingerprint of the account that asked", "To stop sending where it causes trouble"]
]],
["p", "A digest can hold: titles and times of events, your home's bookings, the names of your own pets, the titles of your own listings and of things you borrow, the names and kinds of missing and found pets, and numbers, for example how many parcels wait for you. It never holds a neighbour's name, a home number, a phone number, a note, a message or a location."],
["h3", "For You (Seen marks)"],
["t", ["What", "Why"], [
["For each item on your For You list that you mark Seen: which item, and when", "So an item you dismissed stays hidden, and shows again once if it changes"]
]],
["h3", "Organizers"],
["t", ["What", "Why"], [
["Which organizer roles you hold, who gave them and when they were last used", "To control who can do what"],
["A log of organizer actions: who did what, to what, and when", "So a community can see how its tools were used and undo mistakes"],
["A record of status changes (a sign-up, a booking, a pet marked missing or found) and which account made them", "To show history and to fix problems"]
]],
["h3", "What Commons keeps on your device"],
["p", "Commons sets no cookies of its own. It uses your browser's storage on your device to keep you signed in and to remember your language, your community and its section names, and light or dark if you picked one. Signing out ends your sign-in; clearing your browser's site data removes everything kept on the device. Our host may set a security cookie to tell people from automated traffic."],
["h3", "Activity and counts"],
["p", "**Activity record.** When you open Commons while signed in, we record that your account was active on that day: the date only, not the time, the pages you opened or what you did. We use these records to count how many residents use Commons each day, week and month, and how many keep using it in the months after they join. Each record is deleted 13 months after its date; after that we keep only totals, which are not tied to any account or name. If you delete your account, its activity records are deleted with it. Deleted records leave our backups as those backups expire: within 14 days (section 8)."],
["p", "**Visit counts.** We count visits to each page per hour, and whether Commons was opened from your Home Screen or in a browser, as totals only. These counts use no cookies, we do not store IP addresses with them, and they are not linked to you or your account."],
["p", "**How you found Commons.** When you join, we add one to a count of how new members arrived (a household invite, a link shared on WhatsApp, or directly). Only the count is kept; it is not stored with your account."],
["p", "These records are stored with our database provider (Supabase), with the rest of your Commons data."],
["h3", "What Commons does not collect"],
["p", "A phone number to join. Identity documents. Payment or bank details. Your contacts. Your location in the background: a location is sent only when you tap to add one. Location data inside photos is removed on your phone before a photo is uploaded."],

["h2", "4. The legal basis"],
["p", "Under the UAE's data protection law we use your data on these bases:"],
["ul", [
"**To provide the service you joined.** Most of section 3 is needed to run Commons for you under the {{terms}}: your account, your home and its pin, sign-ups, bookings, listings, reports.",
"**Your consent**, for the optional things: notifications, the email digest, a WhatsApp number, a photo, a location on a sighting. You can withdraw it at any time by turning the thing off or removing it. That does not undo what was done before.",
"**Legal reasons**: to meet a duty under UAE law, or to bring or defend a legal claim."
]],
["p", "Commons makes no automated decisions about you and does no profiling. It does not use your data for direct marketing."],

["h2", "5. Who sees what"],
["t", ["Who", "What they see"], [
["**Members of your community** (signed in, joined with the community's code)", "Your home's village, type, building, number and pin on the community map and homes list. Never your name, email or who lives there"],
["", "Your home on events you sign up to, with your pick-one and yes/no answers and your note. For an event held at one place, only how many households are coming"],
["", "Your home on a court booking, unless you mark it private. Then just \"Booked\""],
["", "Your pets, with your home. Sightings of a missing pet or a stray, never who sent them"],
["", "Your listings, with your home and your WhatsApp number. Never your name"],
["", "Your home, with directions to its pin where one is set and isn't in doubt, and your WhatsApp number if you added it, on a parcel alert you send: only the members of the home the parcel is for. Never your name"],
["", "A cat photo you sent, if a coordinator makes it that cat's photo. Never with your name or home"],
["", "How many homes said the same about a place, and when. Never which home"],
["**Your household**", "Your name, your household's sign-ups, bookings, pets and reports about your pets"],
["**Organizers in your community** (volunteer neighbours with a role)", "Your name, or your email with most of it hidden, and your home, where their role needs it. Events organizers see sign-ups, answers and pins for their events and can download that list. Courts admins see which home booked, private or not. Pets and Cats coordinators see reports sent to them, the reporter's home and, if given, the WhatsApp number. Cats volunteers see open reports without the home or number. Marketplace admins see the reason and note of a report on a listing, never who sent it. Community admins see the list of homes and who holds roles"],
["", "Requests you send (a place, an event, an Info suggestion, an offer to help with Cats): Bookings admins, events organizers, community admins and Cats coordinators see the requests for their section, with your home. Only admins added by name see the contact you chose; someone who holds only the community code does not"],
["", "Reports on places: community admins see what was reported, by how many homes, and any note or suggested pin. Never which home"],
["", "In Community Cats: coordinators and volunteers see the team's note on a cat and who marked a problem as solved. Only coordinators and community admins see a cat's microchip number. A contact number on a page under Protocols is seen by everyone who can read that page: every neighbour, or only the programme"],
["**Other volunteers in a programme you join**", "Your name. Never your contact details"],
["**The person who runs Commons**", "Feedback, with the home it came from and the contact you chose. As administrator of the database he can reach any data in it, and does so only to run, fix or protect the service"],
["**People outside your community**", "Nothing about you or any household. A visitor who is not signed in sees only the community's name, its villages, its sections and any banner an organizer has posted"]
]],
["p", "A lender sees which home asked to borrow their item. The poster of a listing never sees who reported it."],
["p", "If you message someone on WhatsApp, or open a map link, you leave Commons. What happens there is between you and that service."],

["h2", "6. Who handles your data, and where"],
["p", "Commons runs on services from other companies. They handle data on our behalf, or receive a request directly from your device, as the table says. Most are outside the UAE."],
["t", ["Company", "What it does for Commons", "What it handles", "Where"], [
["**Supabase** (Supabase, Inc.)", "The database, sign-in, photo storage and scheduled jobs", "Everything in section 3", "Stored in **India** (Mumbai). The company is in the **United States**"],
["**Cloudflare** (Cloudflare, Inc.)", "Serves the app's pages", "Your IP address and the addresses your browser asks for, including the one a tapped notification opens", "Its worldwide network. The company is in the **United States**"],
["**Mailtrap** (Railsware Products Studio LLC)", "Sends account emails, such as a password reset", "Your email address and that email", "**United States**"],
["**Resend** (Resend, Inc.)", "Sends the email digest and its codes, and alerts to the person who runs Commons", "Only if you ask for the digest's code or turn the digest on: your email address, the code email and your digests. An address that an email came back from, or that reported one as spam, goes on a list it won't write to until we unblock it by hand. Alerts to the person who runs Commons: that feedback arrived (home labels only, never the text or contact details), that a nightly backup failed, or that a community has no admin. The last two hold no resident data", "**United States**"],
["**Healthchecks.io** (SIA Monkey See Monkey Do)", "Notices when the nightly backup does not report in", "A signal that a backup ran, with its time. No resident data", "**Latvia** (European Union)"],
["**OpenStreetMap Foundation**", "Street map images", "Your IP address and which part of the map you look at. Your device asks for these directly", "United Kingdom and its worldwide servers"],
["**Esri**", "Satellite map images", "The same", "**United States** and its worldwide servers"],
["**Apple, Google, Mozilla, Microsoft**", "Deliver notifications to your phone or browser, whichever makes it", "That a message was sent to your device, when, and its size. The message is encrypted; they cannot read it", "Worldwide"]
]],
["p", "We also give data to a court, the police or a regulator when UAE law requires it."],
["p", "At the date of this policy we do not share personal data with advertisers, data brokers or any company other than those above."],

["h2", "7. Sending data outside the UAE"],
["p", "Because of section 6, your data leaves the UAE: it is stored in India and handled by companies in the United States and on worldwide networks. The data protection laws of those countries differ from the UAE's."],
["p", "We do this because Commons cannot work without a database, a host and email, so the transfer is necessary to provide the service you asked for when you joined. When you join, you are asked to confirm that you have read this policy, including this section."],
["p", "How it is protected: data travels encrypted; the database is closed to the public internet except through Commons' own checked functions; and we use each company under its data processing terms, which bind it to protect the data and use it only on our instructions."],

["h2", "8. How long we keep it"],
["t", ["Data", "Kept until"], [
["Account (email, password, name, settings)", "You delete your account, or a community admin deletes it. A sign-in that is in no community, because it never joined one or was removed (section 9), is deleted after 30 days without use"],
["Sign-in sessions (with the IP address and browser type)", "You sign out, or your account is deleted"],
["Our database provider's own logs (time, IP address, country, browser, the request and the signed-in account's ID)", "Sign-in events: 24 hours. Other requests: 1 day. For that day they can show that an account reported opening a notification, and when"],
["Cloudflare's sample of requests (IP address and the address asked for)", "At least 31 days"],
["Account emails at Mailtrap", "The email and its log: 3 days on the plan we use. Mailtrap's own server logs can hold traces for up to 30 days, and its backups for up to 90 days after that"],
["Backups of the database", "The 14 newest nightly backups are kept; older ones are deleted. A record deleted from Commons can therefore stay in a backup for up to 14 days. Backups do not include photos. They stay on the operator's Mac mini in the UAE and are not copied anywhere else"],
["Household membership", "You leave the home or delete your account"],
["Court bookings", "90 days after the slot. After that only hourly totals remain, with no home"],
["Pet sightings", "Who sent it: erased within 48 hours. The sighting: 30 days"],
["Stray and cat reports", "30 days after the report is closed. An open report expires after 60 days. A WhatsApp number is deleted when the report closes, or sooner if you remove it"],
["Marketplace listings", "A listing expires after 90 days. Your WhatsApp number is deleted when it closes or expires. The listing and its photos are deleted 30 days after it ends"],
["Borrow requests", "7 days after they are declined, withdrawn or lapse; 30 days after an item is returned"],
["Reports on a listing", "Deleted with the listing"],
["Parcel alerts", "The alert disappears 7 days after it is sent, and its record is deleted in the next daily clean-up, up to a day later. If someone taps Got It or Undo, it disappears at once; its record is kept until a day has passed since it was sent, for the daily limit, then deleted in the next daily clean-up. The record is deleted at once when either home has no members left, or when the first member of a new household arrives. A WhatsApp number on it is deleted at once when someone taps Got It or Undo, or when you leave that home or delete your account; otherwise it goes with the record. Backups keep their copies for up to 14 days, as above"],
["Reports on places", "A community admin acts on them, or after 180 days at the latest"],
["Photos you remove or replace", "Deleted from storage within a day. The photo of a pet you remove is kept 30 days so you can restore it"],
["Feedback", "The message: 12 months after it is handled (read by the person who runs Commons; for a request, marked done by that section\'s admins), and never more than 24 months. Contact details: 90 days after it is handled, or at once when you delete your account"],
["Notification devices", "Until you turn notifications off, sign out or delete your account; or 90 days after the device was last seen. Queued notifications: 7 days. Daily totals of notifications sent and opened: 90 days. The random code of a tapped notification: 8 days"],
["Email digest: your settings", "You turn the digest off or delete your account. If you never confirm it: 7 days. A code works for 24 hours at most, and is deleted in the next daily clean-up"],
["Email digest: fingerprints of who asked for a code", "Until the last request is 24 hours old, then deleted in the next daily clean-up. This applies even if you turn the digest off or delete your account"],
["Email digest: numbers of emails that came back or were reported as spam", "32 days. This applies even if you turn the digest off or delete your account"],
["Email digest: at Resend", "Each email: 30 days. Your entry as a reader is deleted there after you turn the digest off or delete your account. A blocked address: until we unblock it"],
["Email digest: counts and notes about problems for the person who runs Commons, with no people in them", "Counts per community: 90 days. The rest: 12 months"],
["Your pet's profile", "You remove it or your household leaves. A removed pet's record is then deleted after about 30 days, with its photo, its sightings and its care notes"],
["Event sign-ups", "That your home took part is kept as the community's history. Your answers, notes and any pin set for that event are cleared 30 days after the event closes, or sooner if the last member of your household leaves"],
["\"Out of treats\" reports", "Deleted when the event closes, or sooner with the sender's account"],
["Your home's entry (address and pin)", "Kept while the community uses Commons, including after you leave: it records where the house is on the community map, not who lives there"],
["Organizer log, notices and the record of status changes", "Organizer log: 24 months. Notices, once resolved, and status changes: 12 months. Booking status changes: 90 days. The log's link to an account, as the organizer who acted or the member acted on, is removed when that account is deleted"],
["Cats programme record (the cats, feeding visits, sightings, vet visits, incidents, trap-neuter-return steps)", "Kept as the programme's lasting record. When a volunteer's or coordinator's account is deleted, their name on what they logged is removed and the entry shows \"Former volunteer\"; their name also goes from the problems they marked as solved. The team's note, a microchip number or a contact number on a page stays until a coordinator changes or removes it"],
["For You Seen marks", "The item ends, or your account is deleted"],
["The record of what you agreed to (version and time)", "Your account is deleted"],
["Activity record (date only)", "13 months after its date, then only totals not tied to any account or name; deleted with your account"]
]],

["h2", "9. If you leave"],
["p", "Deleting your account (My Home → Account) removes your sign-in, your name, your settings, your notification devices, your digest and your place in your household, straight away. Within a day, your listings close and any WhatsApp number you gave on a listing or a report is deleted. A number on a parcel alert goes straight away."],
["p", "If you were the last member of your household, then also: your event answers and notes are cleared and your home is withdrawn from open events; future court bookings are released; and your pets are removed."],
["p", "What stays: the home's entry; the fact that the home took part in past events; totals with no people in them; and the Cats programme's record, without your name. Emails already sent stay with the companies that sent them for the times in section 8."],
["p", "**If a community admin removes you.** Your place in the community and in your household, your name, settings, activity record, roles and digest, and any request to join a home go straight away, and your listings close. If you were the last member of your household, the paragraph above applies too. Your sign-in (email and password), the record of what you agreed to, your devices and notification choices, and your name on anything you logged for the Cats programme stay until the sign-in has not been used for 30 days; nothing is sent to those devices. You can delete the sign-in yourself before then, on the join screen. Feedback, pet sightings and reports you sent stay for their usual time (section 8)."],

["h2", "10. Your rights"],
["p", "Under UAE law you can ask us, free of charge:"],
["ul", [
"**what** we hold about you, why, who it is shared with and how long it is kept;",
"for **a copy** of the data you gave us, in a form a computer can read;",
"to **correct** anything wrong or incomplete. You can change your name, home, pets and listings yourself in the app;",
"to **delete** your data. You can do this yourself by deleting your account;",
"to **restrict or stop** a use of your data you object to, including any use for marketing;",
"to **withdraw consent** for anything that depends on it."
]],
["p", "Write to **privacy@commons.ae** from the email address on your account. We aim to reply within 30 days."],
["p", "We may decline a request the law lets us decline: for example one that would reveal another person's data, or data we need for a legal claim."],
["p", "If you think we have broken the law, you can complain to the UAE's data protection regulator, the **UAE Data Office** (or the federal authority that takes over its role). We would like the chance to put it right first."],

["h2", "11. Security, and if something goes wrong"],
["p", "The database accepts no direct reads or writes from the internet: every request goes through a function that checks who you are and which community you belong to. Photos are in private storage and are shown through links that expire. Passwords and access codes are stored only in scrambled form. All traffic is encrypted."],
["p", "Backups: each night a copy of the database is saved on a Mac mini run by the person who runs Commons, in the UAE, in an account only that purpose uses. It holds the data in section 3, and sign-in accounts with passwords only in scrambled (bcrypt) form. It does not hold photos. The 14 newest copies are kept. The copies stay on that Mac mini in the UAE: they are not copied to any cloud, Time Machine or other backup service."],
["p", "No system is perfectly secure. If a breach puts your data's privacy at risk, we will tell you and the regulator, as the law requires, and say what we have done about it."],

["h2", "12. Changes"],
["p", "**To this policy.** We will post the new version here with its date. If a change matters to you (a new kind of data, a new use, a new company handling it), you will be told in the app before it takes effect."],
["p", "**Adverts, partners or paid features.** None exist at the date of this policy. If Commons is ever to show adverts, work with partners, or use your data for a new purpose, this policy will be changed first, you will be told in advance, and you will be asked for your consent wherever the law requires it."],
["p", "**A new operator.** If Commons is to be run by a company or by someone else, you will be told in advance (at least 30 days), and can delete your account before your data moves."],

["h2", "13. Children"],
["p", "Commons is for adults. You must be 18 or over to have an account. We do not knowingly keep an account for anyone under 18, and delete one if we learn of it."],
["p", "Do not put children's names or faces in anything you post: photos, notes, listings, event answers."],

["h2", "14. Language"],
["p", "This policy is published in English and Arabic. If the two differ, the English version applies, as far as the law allows."],

["h2", "15. Contact"],
["p", "**privacy@commons.ae** · Zeeshan Gauba, Jubail Island, Abu Dhabi, United Arab Emirates"]
],

ar: [
["h1", "سياسة الخصوصية"],
["p", "**كومنز** (commons.ae) · الإصدار 1.2 · آخر تحديث: 1 يناير 2027"],
["p", "تسري هذه السياسة اعتباراً من تاريخ نشرها."],
["p", "توضح هذه السياسة ما الذي يحتفظ به كومنز عنك، ولماذا، ومن يستطيع رؤيته، وأي الشركات تعالجه، وأين يُنقل، ومدة بقائه. وهي تسري على commons.ae وعلى كل مجتمع فيه، ومنها جبيل كومنز."],
["p", "كُتبت هذه السياسة بما يتوافق مع قانون حماية البيانات الشخصية في دولة الإمارات (المرسوم بقانون اتحادي رقم 45 لسنة 2021)."],

["h2", "1. من يدير كومنز"],
["p", "يدير كومنز **زيشان جوبا**، وهو من سكان جزيرة جبيل في أبوظبي، كمشروع مجتمعي تطوعي. وتعني كلمتا \"نحن\" و\"لنا\" في هذه السياسة هو نفسه، بصفته المسؤول عن بياناتك (\"المتحكم\")."],
["p", "لا يديره المطوِّر أو شركة إدارة المجتمع في أي مجتمع يخدمه كومنز، ولا يتبع أياً منهما."],
["p", "للتواصل بشأن أي أمر في هذه السياسة: **privacy@commons.ae**"],

["h2", "2. باختصار"],
["ul", [
"للانضمام تقدّم **بريداً إلكترونياً وكلمة مرور واسمك ومنزلك** (مع دبوس على الخريطة). لا حاجة إلى رقم هاتف للانضمام.",
"**يرى جيرانك في مجتمعك منزلك لا اسمك.** رقم منزلك ودبوسه على خريطة المجتمع. أما اسمك فتراه أسرتك ومنظّمو المجتمع والأشخاص في أي برنامج تنضم إليه (مثل متطوعي القطط).",
"بعض الأشياء اختيارية ولا يُحتفظ بها إلا إذا أضفتها: رقم واتساب في إعلان أو بلاغ أو تنبيه طرد، أو صورة، أو موقع في مشاهدة، أو إشعارات على هاتفك، أو ملخص بالبريد.",
"تُخزَّن بياناتك في **الهند** وتعالجها شركات في **الولايات المتحدة** وغيرها. انظر القسم 6.",
"في تاريخ هذه السياسة لا يعرض كومنز إعلانات ولا يستخدم متتبعات إعلانية ولا خدمة تحليلات خارجية، ولا يبيع بيانات شخصية. وإذا كان أي من ذلك سيتغير فيبيّن القسم 12 كيف ستُبلَّغ مسبقاً.",
"يحتفظ كومنز بسجل بالتاريخ فقط للأيام التي استُخدم فيها حسابك، لإحصاء السكان النشطين (القسم 3).",
"يمكنك **حذف حسابك بنفسك** في أي وقت من منزلي ← الحساب."
]],

["h2", "3. ما الذي نحتفظ به ولماذا"],
["p", "لا نحتفظ إلا بما تحتاجه الميزة. يبيّن الجدول ما يُحتفظ به لكل جزء من كومنز. والجزء المُعطَّل في مجتمعك لا يحتفظ بشيء."],
["h3", "حسابك"],
["t", ["ماذا", "لماذا"], [
["عنوان البريد الإلكتروني", "لتسجيل دخولك وإعادة تعيين كلمة المرور، ولكي يجدك مدير المجتمع ببريدك الدقيق ليمنحك دور منظّم"],
["كلمة المرور", "لتسجيل دخولك. يخزّنها مزوّد تسجيل الدخول لدينا بصورة مشفّرة (مُجزّأة) فقط. لا يستطيع أحد قراءتها، بما فينا نحن"],
["اسمك (مطلوب)", "ليعرف أفراد أسرتك والمنظّمون وأعضاء البرنامج من يتعاملون معه"],
["مجتمعك وتاريخ انضمامك", "لنعرض لك المجتمع الصحيح ولا شيء من مجتمع آخر"],
["إعداداتك (شريط التبويب، صفحة البدء، اللغة، خيارات الإشعارات)", "لنُبقي التطبيق كما ضبطته"],
["ما وافقت عليه عند انضمامك وعند تسجيل منزلك أو انضمامك إلى منزل: نسخة هذه السياسة والشروط التي عُرضت عليك، والوقت", "لنبيّن ما وافقت عليه ومتى"],
["سجلات الدخول: الوقت وعنوان IP ونوع المتصفح", "يحتفظ بها مزوّد تسجيل الدخول لإبقائك مسجّلاً ولاكتشاف إساءة الاستخدام"],
["أعداد المحاولات (مثل الرموز الخاطئة، والبلاغات المرسلة يومياً)", "للحد من إساءة الاستخدام. تُحسب لكل حساب لا لكل جهاز"]
]],
["h3", "منزلك وأسرتك"],
["t", ["ماذا", "لماذا"], [
["القرية ونوع المنزل والمبنى والرقم", "لوضع أسرتك في المجتمع"],
["الدبوس الذي تضعه على الخريطة (مطلوب)", "ليجد الجيران منزلك في الفعاليات، ولترتيب القوائم حسب الأقرب إليك"],
["من في أسرتك وكيف انضم", "لتتصرف الأسرة كوحدة واحدة في الفعاليات والحجوزات والحيوانات الأليفة"],
["روابط دعوة الأسرة التي تنشئها أو تستخدمها", "للسماح لشخص بالانضمام إلى منزلك. الروابط للاستخدام مرة واحدة وتنتهي صلاحيتها؛ ولا تُخزَّن إلا نسخة مشفّرة من الرابط"],
["إشعارات لمديري المجتمع عن منزل: غادرت أسرة، أو أُبلغ عن دبوس خاطئ", "ليتابع المدير الأمر"]
]],
["h3", "الفعاليات"],
["t", ["ماذا", "لماذا"], [
["أن منزلك سجّل، وإجاباتك عن أسئلة المنظّم وملاحظتك الاختيارية", "لتشغيل الفعالية: الخريطة والقائمة والأعداد"],
["في يوم الفعالية: حالتك (مثل \"نوزّع\" و\"نفدت الحلوى\") ومستوى مخزونك", "ليعرف الجيران إلى أين يذهبون"],
["بلاغ جار \"يبدو أنهم نفدت لديهم الحلوى\" عن منزل، والحساب الذي أرسله", "لنطلب من الأسرة التأكيد. ولا يُعرض لأحد من أرسله"],
["رقم موقع أو دبوس لفعالية واحدة، يحدده المنظّم", "لتشغيل الأسواق ولتصحيح دبوس خاطئ"],
["ملاحظة من المنظّم إلى أسرتك", "لإبلاغك بتغيير في تسجيلك"]
]],
["h3", "الملاعب والحجوزات"],
["t", ["ماذا", "لماذا"], [
["الملعب والوقت ومنزلك والعضو الذي حجز وهل الحجز خاص", "لحجز الموعد وتطبيق حدود كل منزل"],
["السبب، إن ألغى المنظّم حجزك", "لنبلغ أسرتك بالسبب"]
]],
["h3", "الحيوانات الأليفة"],
["t", ["ماذا", "لماذا"], [
["ملف حيوانك الأليف: الاسم والنوع والسلالة والجنس وتاريخ الميلاد والوصف والصورة والتفاصيل الأخرى التي تضيفها", "لعرض حيوانك على الجيران مع منزلك"],
["بلاغات الفقدان وملاحظات \"شوهد آخر مرة\"", "للمساعدة في العثور على حيوان مفقود"],
["المشاهدات التي ترسلها: الوقت والملاحظة والموقع إن اخترت", "لمساعدة الأسرة أو مديري الحيوانات الأليفة"],
["بلاغ عن حيوان ضال غير مدرج: ملاحظة ومكان أو دبوس وصورة اختيارية ورقم واتساب اختياري", "ليتابع مديرو الحيوانات الأليفة"]
]],
["h3", "قطط المجتمع"],
["t", ["ماذا", "لماذا"], [
["بلاغ ترسله عن قطة ضالة أو مفقودة: ملاحظة ودبوس وصورة اختيارية ورقم واتساب اختياري", "ليتابع منسّقو القطط"],
["إذا كنت متطوعاً أو منسّقاً للقطط: دورك ومحطاتك وما تسجّله (زيارات الإطعام والمشاهدات وزيارات الطبيب البيطري والحوادث)، مع اسمك كما كان عند التسجيل", "لتشغيل برنامج الإطعام والرعاية والاحتفاظ بسجله"],
["إذا كنت منسّقاً للقطط: خطوات الإمساك والتعقيم والإعادة التي سجّلتها والمشكلات التي حددتها كمحلولة، ومتى", "ليعرف الفريق من تولّى كل أمر"],
["عن كل قطة: سجلها وتاريخ خطوات إمساكها وتعقيمها وإعادتها، وملاحظة لا يقرؤها إلا فريق القطط، ورقم شريحتها إن كتبه البرنامج", "للعناية بالقطط والتعرّف عليها. قد تكون الشريحة مسجّلة باسم مالك في مكان آخر، ولا يحتفظ كومنز بأي مالك"],
["رقم تواصل في صفحة من صفحات تبويب الإرشادات، إن وضعه البرنامج. ويُطلب من المنسّقين أخذ موافقة الشخص قبل إضافة رقمه", "ليعرف الناس بمن يتصلون"]
]],
["h3", "السوق والاستعارة"],
["t", ["ماذا", "لماذا"], [
["إعلانك: العنوان والوصف والسعر والصور والقرية ومنزلك ورقم واتساب", "ليراه الجيران ويراسلوك"],
["طلب استعارة: أي حساب ومنزل طلب والتواريخ", "ليقرر المُعير ويمكن تتبع الإعارة"],
["بلاغ عن إعلان: السبب وملاحظة اختيارية والحساب والمنزل اللذان أرسلاه", "ليتحقق منه مديرو السوق"]
]],
["h3", "المجتمع: تنبيهات الطرود"],
["t", ["ماذا", "لماذا"], [
["تنبيه طرد ترسله: منزلك، والمنزل الموجّه إليه، والحساب الذي أرسله، ووقت الإرسال، ورقم واتساب الخاص بك إن أضفته", "ليعرف ذلك المنزل أين طرده، وللحد من عدد التنبيهات التي يمكن لمنزل إرسالها"]
]],
["h3", "المجتمع: البلاغات عن الأماكن"],
["t", ["ماذا", "لماذا"], [
["بلاغ ترسله عن مكان أو ملعب: منزلك (لا حسابك)، وما اخترته، والتاريخ، وملاحظة أو دبوس مقترح إن أضفتهما", "ليعرف الجيران هل المكان مفتوح، وليصحّحه مشرف المجتمع، وليُحسب كل منزل مرة واحدة"]
]],
["h3", "الملاحظات والاقتراحات"],
["t", ["ماذا", "لماذا"], [
["رسالتك ومنزلك (لا حسابك) والصفحة التي أرسلتها منها", "ليقرأها من يدير كومنز، ومشرفو القسم المعني إن كانت طلباً، ويتابعوها"],
["فقط إذا اخترت أن يُتواصل معك بشأنها: رابط إلى حسابك يُقرأ منه بريد حسابك الحالي (دون الاحتفاظ بنسخة منه)، أو رقم واتساب الذي كتبته، أو كلاهما. ولطلب فعالية: نوع الفعالية وهل تودّ تنظيمها", "ليتمكن مشرفو ذلك القسم من التواصل معك والتخطيط للفعالية"]
]],
["h3", "الإشعارات (اختيارية)"],
["t", ["ماذا", "لماذا"], [
["لكل هاتف أو متصفح تفعّلها عليه: عنوان الدفع الخاص به ومفتاحا تشفير واللغة ووقت آخر ظهور", "لإرسال الإشعارات التي اخترتها. حتى 5 أجهزة لكل حساب"],
["عندما تضغط على إشعار، يضيف كومنز واحداً إلى إجمالي يومي لذلك النوع من الإشعارات. ولا يسجّل الإجمالي من ضغط", "لمعرفة هل تصل الإشعارات وهل هي مفيدة"],
["رمز عشوائي من إشعار ضُغط عليه، مع يومه", "لئلا يُحسب الإشعار الواحد مرتين"]
]],
["h3", "الملخص بالبريد (اختياري)"],
["t", ["ماذا", "لماذا"], [
["اختياراتك: يومي أو أسبوعي، واللغة، والأقسام التي استبعدتها، ويومك في الأسبوع إن كان أسبوعياً", "لإرسال الملخص الذي طلبته"],
["متى فعّلته ومتى أكدت عنوانك، وبصمة لذلك العنوان (لا نسخة ثانية منه)، وسبب الإيقاف إن كان متوقفاً مؤقتاً", "لئلا نرسل إلا إلى عنوان أكدته، ولنتوقف عندما تعود رسالة أو يُبلَّغ عنها كبريد مزعج أو يتغيّر عنوانك"],
["ما دام هناك رمز بانتظارك: الرمز بصورة مشفّرة، وبصمة العنوان المرسل إليه، ومحاولاتك، ومتى طلبته وما حدث له", "للتحقق من الرمز الذي تكتبه"],
["أوقات طلبات الرموز في آخر 24 ساعة، مع بصمات لحسابك وعنوانك ومنزلك", "للحد من عدد الرموز المرسلة"],
["رمز عشوائي للروابط أسفل كل رسالة، ورقمك كقارئ لدى Resend", "لتعمل تلك الروابط وأنت غير مسجّل الدخول، وليُحذف بيانك لدى Resend"],
["متى أُعدّ آخر ملخص يومي لك، ومتى جرى التعامل مع يومك الأسبوعي آخر مرة", "ليتضمن الملخص الجديد فقط ولا يُرسل مرتين"],
["عن رسالة عادت أو أُبلغ عنها كبريد مزعج: رقمها لدى Resend والتاريخ. وإن كانت رمزاً فبصمة الحساب الذي طلبه أيضاً", "لنتوقف عن الإرسال حيث يسبب مشكلة"]
]],
["p", "قد يتضمن الملخص: عناوين الفعاليات وأوقاتها، وحجوزات منزلك، وأسماء حيواناتك، وعناوين إعلاناتك والأشياء التي تستعيرها، وأسماء الحيوانات المفقودة والتي عُثر عليها وأنواعها، وأعداداً مثل عدد الطرود التي تنتظرك. ولا يتضمن أبداً اسم جار أو رقم منزل أو رقم هاتف أو ملاحظة أو رسالة أو موقعاً."],
["h3", "لك (علامات \"تمت المشاهدة\")"],
["t", ["ماذا", "لماذا"], [
["لكل عنصر في قائمة \"لك\" تضع عليه علامة \"تمت المشاهدة\": أي عنصر، ومتى", "ليبقى العنصر الذي أخفيته مخفياً، ويظهر من جديد مرة واحدة إذا تغيّر"]
]],
["h3", "المنظّمون"],
["t", ["ماذا", "لماذا"], [
["أدوار المنظّم التي تحملها ومن منحها لك ومتى استُخدمت آخر مرة", "للتحكم فيمن يستطيع فعل ماذا"],
["سجل بإجراءات المنظّمين: من فعل ماذا، بماذا، ومتى", "ليرى المجتمع كيف استُخدمت أدواته ويتدارك الأخطاء"],
["سجل بتغييرات الحالة (تسجيل أو حجز أو حيوان أُعلن فقدانه أو العثور عليه) والحساب الذي أجراها", "لعرض السجل التاريخي وإصلاح المشكلات"]
]],
["h3", "ما يحتفظ به كومنز على جهازك"],
["p", "لا يضع كومنز ملفات تعريف ارتباط (كوكيز) خاصة به. ويستخدم تخزين متصفحك على جهازك ليبقيك مسجّلاً وليتذكر لغتك ومجتمعك وأسماء أقسامه، والمظهر الفاتح أو الداكن إن اخترته. وتسجيل الخروج ينهي دخولك، ومسح بيانات المتصفح للموقع يزيل كل ما هو محفوظ على الجهاز. وقد يضع مضيفنا كوكيز أمنياً للتمييز بين الأشخاص والحركة الآلية."],
["h3", "النشاط والأعداد"],
["p", "**سجل النشاط.** عندما تفتح كومنز وأنت مسجّل الدخول نسجّل أن حسابك كان نشطاً في ذلك اليوم: التاريخ فقط، لا الوقت ولا الصفحات التي فتحتها ولا ما فعلته. نستخدم هذه السجلات لإحصاء عدد السكان الذين يستخدمون كومنز يومياً وأسبوعياً وشهرياً، وكم منهم يواصل الاستخدام في الأشهر التي تلي انضمامه. يُحذف كل سجل بعد 13 شهراً من تاريخه؛ وبعد ذلك لا نحتفظ إلا بإجماليات غير مرتبطة بأي حساب أو اسم. وإذا حذفت حسابك حُذفت سجلات نشاطه معه. وتغادر السجلات المحذوفة نسخنا الاحتياطية عند انتهاء صلاحية تلك النسخ: خلال 14 يوماً (القسم 8)."],
["p", "**أعداد الزيارات.** نحصي الزيارات لكل صفحة في كل ساعة، وهل فُتح كومنز من شاشتك الرئيسية أم من متصفح، كإجماليات فقط. لا تستخدم هذه الأعداد كوكيز، ولا نخزّن معها عناوين IP، وهي غير مرتبطة بك أو بحسابك."],
["p", "**كيف وجدت كومنز.** عند انضمامك نزيد واحداً على عدّاد لكيفية وصول الأعضاء الجدد (دعوة أسرة أو رابط مشارك على واتساب أو مباشرة). يُحتفظ بالعدّاد فقط؛ ولا يُخزَّن مع حسابك."],
["p", "تُخزَّن هذه السجلات لدى مزوّد قاعدة البيانات (Supabase)، مع بقية بياناتك في كومنز."],
["h3", "ما لا يجمعه كومنز"],
["p", "رقم هاتف للانضمام. وثائق الهوية. تفاصيل الدفع أو الحساب البنكي. جهات اتصالك. موقعك في الخلفية: لا يُرسَل الموقع إلا عندما تضغط لإضافته. وتُزال بيانات الموقع داخل الصور على هاتفك قبل رفع الصورة."],

["h2", "4. الأساس القانوني"],
["p", "بموجب قانون حماية البيانات في الإمارات نستخدم بياناتك على هذه الأسس:"],
["ul", [
"**لتقديم الخدمة التي انضممت إليها.** معظم ما في القسم 3 لازم لتشغيل كومنز لك بموجب {{terms}}: حسابك ومنزلك ودبوسه والتسجيلات والحجوزات والإعلانات والبلاغات.",
"**موافقتك**، للأمور الاختيارية: الإشعارات والملخص بالبريد ورقم واتساب والصورة والموقع في مشاهدة. ويمكنك سحبها في أي وقت بإيقاف الشيء أو إزالته. ولا يلغي ذلك ما جرى قبلها.",
"**أسباب قانونية**: للوفاء بالتزام بموجب قانون الإمارات، أو لرفع دعوى قانونية أو الدفاع فيها."
]],
["p", "لا يتخذ كومنز قرارات آلية بشأنك ولا يجري تنميطاً. ولا يستخدم بياناتك للتسويق المباشر."],

["h2", "5. من يرى ماذا"],
["t", ["من", "ماذا يرى"], [
["**أعضاء مجتمعك** (المسجّلون الذين انضموا برمز المجتمع)", "قرية منزلك ونوعه ومبناه ورقمه ودبوسه على خريطة المجتمع وقائمة المنازل. ولا يرون أبداً اسمك أو بريدك أو من يسكن فيه"],
["", "منزلك في الفعاليات التي تسجّل فيها، مع إجاباتك عن أسئلة \"اختيار واحد\" و\"نعم أو لا\" وملاحظتك. أما الفعالية التي تُقام في مكان واحد فلا يرون إلا عدد الأسر القادمة"],
["", "منزلك في حجز الملعب، ما لم تجعله خاصاً. عندها يرون \"محجوز\" فقط"],
["", "حيواناتك الأليفة مع منزلك. ومشاهدات حيوان مفقود أو ضال، ولا يرون أبداً من أرسلها"],
["", "إعلاناتك مع منزلك ورقم واتساب الخاص بك. ولا يرون اسمك أبداً"],
["", "منزلك، مع الاتجاهات إلى دبوسه إن كان محدداً ولا شك في صحته، ورقم واتساب الخاص بك إن أضفته، في تنبيه طرد ترسله: يراه أفراد المنزل الموجّه إليه الطرد فقط. ولا يرون اسمك أبداً"],
["", "صورة قطة أرسلتها، إذا جعلها المنسّق صورة تلك القطة. ولا تظهر أبداً مع اسمك أو منزلك"],
["", "كم منزلاً قال الأمر نفسه عن مكان، ومتى. ولا يرون أبداً أي منزل"],
["**أسرتك**", "اسمك، وتسجيلات أسرتك وحجوزاتها وحيواناتها الأليفة والبلاغات عن حيواناتك"],
["**المنظّمون في مجتمعك** (جيران متطوعون لديهم دور)", "اسمك، أو بريدك مع إخفاء معظمه، ومنزلك، حيث يحتاج دورهم إلى ذلك. يرى منظّمو الفعاليات التسجيلات والإجابات والدبابيس لفعالياتهم ويمكنهم تنزيل تلك القائمة. ويرى مديرو الملاعب أي منزل حجز، خاصاً كان أم لا. ويرى منسّقو الحيوانات الأليفة والقطط البلاغات المرسلة إليهم ومنزل المُبلِّغ ورقم واتساب إن وُجد. ويرى متطوعو القطط البلاغات المفتوحة دون المنزل أو الرقم. ويرى مديرو السوق سبب البلاغ عن إعلان وملاحظته، ولا يرون أبداً من أرسله. ويرى مديرو المجتمع قائمة المنازل ومن يحمل الأدوار"],
["", "الطلبات التي ترسلها (مكان، فعالية، اقتراح معلومة، عرض المساعدة في القطط): يرى مشرفو الحجوزات ومنظّمو الفعاليات ومشرفو المجتمع ومنسّقو القطط طلبات قسمهم مع منزلك. ولا يرى طريقة التواصل التي اخترتها إلا المشرفون المضافون بالاسم، لا من يحمل رمز المجتمع فقط"],
["", "البلاغات عن الأماكن: يرى مشرفو المجتمع ما أُبلغ عنه وعدد المنازل وأي ملاحظة أو دبوس مقترح. ولا يرون أبداً أي منزل"],
["", "في قطط المجتمع: يرى المنسّقون والمتطوعون ملاحظة الفريق عن القطة ومن حدد مشكلة كمحلولة. ولا يرى رقم شريحة القطة إلا المنسّقون ومشرفو المجتمع. ورقم التواصل في صفحة من صفحات الإرشادات يراه كل من يستطيع قراءة تلك الصفحة: كل الجيران، أو البرنامج فقط"],
["**المتطوعون الآخرون في برنامج تنضم إليه**", "اسمك. ولا يرون تفاصيل الاتصال بك أبداً"],
["**من يدير كومنز**", "الملاحظات والاقتراحات مع المنزل الذي جاءت منه وطريقة التواصل التي اخترتها. وبصفته مدير قاعدة البيانات يستطيع الوصول إلى أي بيانات فيها، ولا يفعل ذلك إلا لتشغيل الخدمة أو إصلاحها أو حمايتها"],
["**من هم خارج مجتمعك**", "لا شيء عنك ولا عن أي أسرة. والزائر غير المسجّل لا يرى إلا اسم المجتمع وقراه وأقسامه وأي لافتة نشرها منظّم"]
]],
["p", "يرى المُعير أي منزل طلب استعارة غرضه. ولا يرى صاحب الإعلان أبداً من أبلغ عنه."],
["p", "إذا راسلت شخصاً على واتساب أو فتحت رابط خريطة فإنك تغادر كومنز. وما يحدث هناك شأن بينك وبين تلك الخدمة."],

["h2", "6. من يعالج بياناتك وأين"],
["p", "يعمل كومنز بخدمات من شركات أخرى. وهي تعالج البيانات نيابة عنا، أو تتلقى طلباً مباشرة من جهازك، كما يبيّن الجدول. ومعظمها خارج الإمارات."],
["t", ["الشركة", "ما تفعله لكومنز", "ما تعالجه", "الموقع"], [
["**Supabase** (Supabase, Inc.)", "قاعدة البيانات وتسجيل الدخول وتخزين الصور والمهام المجدولة", "كل ما في القسم 3", "تُخزَّن في **الهند** (مومباي). والشركة في **الولايات المتحدة**"],
["**Cloudflare** (Cloudflare, Inc.)", "تقدّم صفحات التطبيق", "عنوان IP الخاص بك والعناوين التي يطلبها متصفحك، ومنها العنوان الذي يفتحه إشعار ضغطت عليه", "شبكتها العالمية. والشركة في **الولايات المتحدة**"],
["**Mailtrap** (Railsware Products Studio LLC)", "ترسل بريد الحساب، مثل إعادة تعيين كلمة المرور", "عنوان بريدك وتلك الرسالة", "**الولايات المتحدة**"],
["**Resend** (Resend, Inc.)", "ترسل الملخص بالبريد ورموزه، والتنبيهات إلى من يدير كومنز", "فقط إذا طلبت رمز الملخص أو فعّلته: عنوان بريدك ورسالة الرمز وملخصاتك. والعنوان الذي عادت منه رسالة، أو أبلغ عن رسالة كبريد مزعج، يوضع في قائمة لا ترسل إليها حتى نرفع الحظر يدوياً. والتنبيهات إلى من يدير كومنز: بوصول ملاحظات واقتراحات (تسميات المنازل فقط، لا النص ولا بيانات التواصل أبداً)، أو بفشل نسخة احتياطية ليلية، أو ببقاء مجتمع دون مشرف. ولا يحوي الأخيران بيانات سكان", "**الولايات المتحدة**"],
["**Healthchecks.io** (SIA Monkey See Monkey Do)", "ينبّه عندما لا تُبلِّغ النسخة الاحتياطية الليلية عن نفسها", "إشارة بأن نسخة احتياطية جرت، مع وقتها. لا بيانات سكان", "**لاتفيا** (الاتحاد الأوروبي)"],
["**مؤسسة OpenStreetMap**", "صور خرائط الشوارع", "عنوان IP الخاص بك وأي جزء من الخريطة تنظر إليه. يطلب جهازك هذه الصور مباشرة", "المملكة المتحدة وخوادمها حول العالم"],
["**Esri**", "صور الخرائط بالأقمار الصناعية", "الأمر نفسه", "**الولايات المتحدة** وخوادمها حول العالم"],
["**Apple وGoogle وMozilla وMicrosoft**", "توصيل الإشعارات إلى هاتفك أو متصفحك، حسب الشركة التي صنعته", "أن رسالة أُرسلت إلى جهازك، ومتى، وحجمها. الرسالة مشفّرة؛ ولا تستطيع قراءتها", "حول العالم"]
]],
["p", "نسلّم البيانات أيضاً إلى المحكمة أو الشرطة أو جهة تنظيمية عندما يقتضي قانون الإمارات ذلك."],
["p", "في تاريخ هذه السياسة لا نشارك بيانات شخصية مع المعلنين أو وسطاء البيانات أو أي شركة غير المذكورة أعلاه."],

["h2", "7. نقل البيانات خارج الإمارات"],
["p", "بسبب ما ورد في القسم 6 تغادر بياناتك الإمارات: فهي مخزّنة في الهند وتعالجها شركات في الولايات المتحدة وعلى شبكات حول العالم. وقوانين حماية البيانات في تلك البلدان تختلف عن قانون الإمارات."],
["p", "نفعل ذلك لأن كومنز لا يعمل دون قاعدة بيانات ومضيف وبريد إلكتروني، فالنقل ضروري لتقديم الخدمة التي طلبتها عند انضمامك. وعند انضمامك يُطلب منك أن تؤكد أنك قرأت هذه السياسة، بما فيها هذا القسم."],
["p", "كيف تُحمى البيانات: تنتقل مشفّرة؛ وقاعدة البيانات مغلقة أمام الإنترنت العام إلا عبر دوال كومنز الخاصة التي تتحقق من الطلبات؛ ونستخدم كل شركة بموجب شروط معالجة البيانات الخاصة بها، وهي تلزمها بحماية البيانات واستخدامها بناءً على تعليماتنا فقط."],

["h2", "8. مدة الاحتفاظ بها"],
["t", ["البيانات", "يُحتفظ بها حتى"], [
["الحساب (البريد وكلمة المرور والاسم والإعدادات)", "تحذف حسابك، أو يحذفه مدير المجتمع. وحساب دخول ليس في أي مجتمع، لأنه لم ينضم قط أو لأنه أُزيل (القسم 9)، يُحذف بعد 30 يوماً دون استخدام"],
["جلسات تسجيل الدخول (مع عنوان IP ونوع المتصفح)", "تسجّل الخروج، أو يُحذف حسابك"],
["سجلات مزوّد قاعدة البيانات نفسه (الوقت وعنوان IP والبلد والمتصفح والطلب ورقم الحساب المسجّل دخوله)", "أحداث تسجيل الدخول: 24 ساعة. الطلبات الأخرى: يوم واحد. ويمكن أن تبيّن في ذلك اليوم أن حساباً أبلغ عن فتح إشعار، ومتى"],
["عيّنة الطلبات لدى Cloudflare (عنوان IP والعنوان المطلوب)", "31 يوماً على الأقل"],
["رسائل الحساب لدى Mailtrap", "الرسالة وسجلها: 3 أيام في الخطة التي نستخدمها. وقد تبقى آثار منها في سجلات خوادم Mailtrap حتى 30 يوماً، وفي نسخها الاحتياطية حتى 90 يوماً بعد ذلك"],
["نسخ قاعدة البيانات الاحتياطية", "تُحفظ أحدث 14 نسخة ليلية؛ وتُحذف الأقدم. لذلك قد يبقى سجل حُذف من كومنز في نسخة احتياطية حتى 14 يوماً. ولا تتضمن النسخ الاحتياطية الصور. وتبقى على جهاز Mac mini الخاص بمن يدير كومنز داخل الإمارات ولا تُنسخ إلى أي مكان آخر"],
["عضوية الأسرة", "تغادر المنزل أو تحذف حسابك"],
["حجوزات الملاعب", "90 يوماً بعد موعد الحجز. وبعد ذلك لا تبقى إلا إجماليات بالساعة دون أي منزل"],
["مشاهدات الحيوانات الأليفة", "من أرسلها: يُمحى خلال 48 ساعة. المشاهدة نفسها: 30 يوماً"],
["بلاغات الحيوانات الضالة والقطط", "30 يوماً بعد إغلاق البلاغ. والبلاغ المفتوح ينتهي بعد 60 يوماً. ويُحذف رقم واتساب عند إغلاق البلاغ، أو أبكر إذا أزلته"],
["إعلانات السوق", "ينتهي الإعلان بعد 90 يوماً. ويُحذف رقم واتساب الخاص بك عند إغلاقه أو انتهائه. ويُحذف الإعلان وصوره بعد 30 يوماً من انتهائه"],
["طلبات الاستعارة", "7 أيام بعد رفضها أو سحبها أو انقضائها؛ و30 يوماً بعد إرجاع الغرض"],
["البلاغات عن إعلان", "تُحذف مع الإعلان"],
["تنبيهات الطرود", "يختفي التنبيه بعد 7 أيام من إرساله، ويُحذف سجله في التنظيف اليومي التالي، أي بعد يوم على الأكثر. وإذا ضغط أحدهم \"حسناً\" أو \"تراجع\" فإنه يختفي فوراً، ويُحفظ سجله حتى يمر يوم على إرساله من أجل الحد اليومي، ثم يُحذف في التنظيف اليومي التالي. ويُحذف السجل فوراً عندما لا يبقى أفراد في أحد المنزلين، أو عند وصول أول فرد من أسرة جديدة. ويُحذف رقم واتساب المرفق به فوراً إذا ضغط أحدهم \"حسناً\" أو \"تراجع\"، أو إذا غادرت ذلك المنزل أو حذفت حسابك؛ وإلا فيُحذف مع السجل. وتبقى نسخه في النسخ الاحتياطية حتى 14 يوماً، كما ورد أعلاه"],
["البلاغات عن الأماكن", "يتصرف مشرف المجتمع بشأنها، أو بعد 180 يوماً على الأكثر"],
["الصور التي تزيلها أو تستبدلها", "تُحذف من التخزين خلال يوم. وصورة حيوان أليف تزيله تُحفظ 30 يوماً لتتمكن من استعادته"],
["الملاحظات والاقتراحات", "الرسالة: 12 شهراً بعد إنجازها (قراءة من يدير كومنز لها؛ وللطلب، تمييز مشرفي القسم له كمنجز)، ولا تتجاوز 24 شهراً أبداً. بيانات التواصل: 90 يوماً بعد إنجازها، أو فوراً عند حذف حسابك"],
["أجهزة الإشعارات", "حتى توقف الإشعارات أو تسجّل الخروج أو تحذف حسابك؛ أو بعد 90 يوماً من آخر ظهور للجهاز. الإشعارات المنتظرة: 7 أيام. الإجماليات اليومية للإشعارات المرسلة والمفتوحة: 90 يوماً. الرمز العشوائي لإشعار ضُغط عليه: 8 أيام"],
["الملخص بالبريد: إعداداتك", "توقف الملخص أو تحذف حسابك. وإن لم تؤكده أبداً: 7 أيام. ويعمل الرمز 24 ساعة على الأكثر، ويُحذف في التنظيف اليومي التالي"],
["الملخص بالبريد: بصمات من طلب رمزاً", "حتى يمر 24 ساعة على آخر طلب، ثم تُحذف في التنظيف اليومي التالي. ويبقى هذا سارياً حتى إذا أوقفت الملخص أو حذفت حسابك"],
["الملخص بالبريد: أرقام الرسائل التي عادت أو أُبلغ عنها كبريد مزعج", "32 يوماً. ويبقى هذا سارياً حتى إذا أوقفت الملخص أو حذفت حسابك"],
["الملخص بالبريد: لدى Resend", "كل رسالة: 30 يوماً. ويُحذف بيانك كقارئ هناك بعد أن توقف الملخص أو تحذف حسابك. والعنوان المحظور: حتى نرفع الحظر عنه"],
["الملخص بالبريد: أعداد وملاحظات عن المشكلات لمن يدير كومنز، لا أشخاص فيها", "الأعداد لكل مجتمع: 90 يوماً. والباقي: 12 شهراً"],
["ملف حيوانك الأليف", "تزيله أنت أو تغادر أسرتك. ثم يُحذف سجل الحيوان المُزال بعد نحو 30 يوماً مع صورته ومشاهداته وملاحظات رعايته"],
["تسجيلات الفعاليات", "يُحتفظ بأن منزلك شارك كجزء من تاريخ المجتمع. أما إجاباتك وملاحظاتك وأي دبوس حُدد لتلك الفعالية فتُمسح بعد 30 يوماً من إغلاق الفعالية، أو أبكر إذا غادر آخر فرد من أسرتك"],
["بلاغات \"نفدت الحلوى\"", "تُحذف عند إغلاق الفعالية، أو أبكر مع حساب مرسلها"],
["بيان منزلك (العنوان والدبوس)", "يُحتفظ به ما دام المجتمع يستخدم كومنز، ويشمل ذلك ما بعد مغادرتك: فهو يسجّل مكان المنزل على خريطة المجتمع لا من يسكن فيه"],
["سجل المنظّمين والإشعارات وسجل تغييرات الحالة", "سجل المنظّمين: 24 شهراً. الإشعارات بعد حلّها وتغييرات الحالة: 12 شهراً. تغييرات حالة الحجوزات: 90 يوماً. ويُزال ارتباط السجل بحساب، سواء كمنظّم قام بالإجراء أو كعضو وقع عليه الإجراء، عند حذف ذلك الحساب"],
["سجل برنامج القطط (القطط وزيارات الإطعام والمشاهدات وزيارات الطبيب البيطري والحوادث وخطوات الإمساك والتعقيم والإعادة)", "يُحتفظ به كسجل دائم للبرنامج. وعند حذف حساب متطوع أو منسّق يُزال اسمه عمّا سجّله ويظهر في الإدخال \"متطوع سابق\"، ويُزال اسمه أيضاً عن المشكلات التي حددها كمحلولة. وتبقى ملاحظة الفريق أو رقم الشريحة أو رقم التواصل في صفحة حتى يغيّره منسّق أو يزيله"],
["علامات \"تمت المشاهدة\" في \"لك\"", "ينتهي العنصر، أو يُحذف حسابك"],
["سجل ما وافقت عليه (النسخة والوقت)", "يُحذف حسابك"],
["سجل النشاط (التاريخ فقط)", "13 شهراً بعد تاريخه، ثم لا تبقى إلا إجماليات غير مرتبطة بأي حساب أو اسم؛ ويُحذف مع حسابك"]
]],

["h2", "9. إذا غادرت"],
["p", "حذف حسابك (منزلي ← الحساب) يزيل فوراً تسجيل دخولك واسمك وإعداداتك وأجهزة إشعاراتك وملخصك بالبريد ومكانك في أسرتك. وخلال يوم تُغلق إعلاناتك ويُحذف أي رقم واتساب قدّمته في إعلان أو بلاغ. أما الرقم في تنبيه طرد فيُحذف فوراً."],
["p", "وإذا كنت آخر فرد في أسرتك فيُمسح أيضاً: إجاباتك وملاحظاتك في الفعاليات ويُسحب منزلك من الفعاليات المفتوحة؛ وتُلغى حجوزات الملاعب القادمة؛ وتُزال حيواناتك الأليفة."],
["p", "ما يبقى: بيان المنزل؛ وأن المنزل شارك في فعاليات سابقة؛ وإجماليات لا أشخاص فيها؛ وسجل برنامج القطط، دون اسمك. وتبقى الرسائل التي أُرسلت لدى الشركات التي أرسلتها للمدد الواردة في القسم 8."],
["p", "**إذا أزالك مدير المجتمع.** يزول فوراً مكانك في المجتمع وفي أسرتك، واسمك وإعداداتك وسجل نشاطك وأدوارك وملخصك بالبريد، وأي طلب للانضمام إلى منزل، وتُغلق إعلاناتك. وإذا كنت آخر فرد في أسرتك فتنطبق الفقرة أعلاه أيضاً. أما حساب دخولك (البريد وكلمة المرور) وسجل ما وافقت عليه وأجهزتك وخيارات إشعاراتك واسمك على ما سجّلته لبرنامج القطط فتبقى حتى يمر 30 يوماً دون استخدام الحساب، ولا يُرسل شيء إلى تلك الأجهزة. ويمكنك حذف حساب الدخول بنفسك قبل ذلك من شاشة الانضمام. وتبقى الملاحظات ومشاهدات الحيوانات والبلاغات التي أرسلتها للمدة المعتادة لكل منها (القسم 8)."],

["h2", "10. حقوقك"],
["p", "بموجب قانون الإمارات يمكنك أن تطلب منا، مجاناً:"],
["ul", [
"**ماذا** نحتفظ عنك، ولماذا، ومع من يُشارَك، ومدة الاحتفاظ به؛",
"**نسخة** من البيانات التي قدّمتها لنا، بصيغة يقرؤها الحاسوب؛",
"**تصحيح** أي شيء خاطئ أو ناقص. ويمكنك تغيير اسمك ومنزلك وحيواناتك وإعلاناتك بنفسك في التطبيق؛",
"**حذف** بياناتك. ويمكنك فعل ذلك بنفسك بحذف حسابك؛",
"**تقييد أو إيقاف** استخدام لبياناتك تعترض عليه، بما في ذلك أي استخدام للتسويق؛",
"**سحب الموافقة** عن أي شيء يعتمد عليها."
]],
["p", "اكتب إلى **privacy@commons.ae** من البريد المسجّل في حسابك. نهدف إلى الرد خلال 30 يوماً."],
["p", "قد نرفض طلباً يجيز القانون رفضه: كطلب يكشف بيانات شخص آخر، أو بيانات نحتاجها لدعوى قانونية."],
["p", "إذا رأيت أننا خالفنا القانون فيمكنك الشكوى إلى الجهة المنظمة لحماية البيانات في الإمارات، وهي **مكتب الإمارات للبيانات** (أو الجهة الاتحادية التي تتولى دوره). ونرجو أن تتيح لنا فرصة تصحيح الأمر أولاً."],

["h2", "11. الأمان، وإذا حدث خلل"],
["p", "لا تقبل قاعدة البيانات أي قراءة أو كتابة مباشرة من الإنترنت: كل طلب يمر عبر دالة تتحقق من هويتك ومن المجتمع الذي تنتمي إليه. والصور في تخزين خاص وتُعرض عبر روابط تنتهي صلاحيتها. وكلمات المرور ورموز الدخول لا تُخزَّن إلا بصورة مجزّأة (هاش) لا يمكن عكسها. وكل الاتصالات مشفّرة."],
["p", "النسخ الاحتياطية: كل ليلة تُحفظ نسخة من قاعدة البيانات على جهاز Mac mini يديره من يدير كومنز، داخل الإمارات، في حساب لا يُستخدم إلا لهذا الغرض. وهي تحوي البيانات الواردة في القسم 3، وحسابات الدخول مع كلمات المرور بصورة مشفّرة (bcrypt) فقط. ولا تحوي الصور. وتُحفظ أحدث 14 نسخة. وتبقى النسخ على جهاز Mac mini هذا داخل الإمارات: فلا تُنسخ إلى أي خدمة سحابية أو Time Machine أو أي خدمة نسخ احتياطي أخرى."],
["p", "لا يوجد نظام آمن تماماً. وإذا عرّض اختراق خصوصية بياناتك للخطر فسنبلغك والجهة المنظمة، كما يقتضي القانون، ونبيّن ما فعلناه بشأنه."],

["h2", "12. التغييرات"],
["p", "**على هذه السياسة.** سننشر الإصدار الجديد هنا مع تاريخه. وإذا كان التغيير مهماً لك (نوع جديد من البيانات أو استخدام جديد أو شركة جديدة تعالجها) فسيُبلَّغ بذلك في التطبيق قبل سريانه."],
["p", "**الإعلانات أو الشركاء أو الميزات المدفوعة.** لا شيء منها في تاريخ هذه السياسة. وإذا أراد كومنز يوماً عرض إعلانات أو العمل مع شركاء أو استخدام بياناتك لغرض جديد فستُعدَّل هذه السياسة أولاً، وستُبلَّغ مسبقاً، وسيُطلب موافقتك حيث يقتضي القانون ذلك."],
["p", "**مشغّل جديد.** إذا كان سيديره كومنز شركة أو شخص آخر فستُبلَّغ مسبقاً (قبل 30 يوماً على الأقل)، ويمكنك حذف حسابك قبل انتقال بياناتك."],

["h2", "13. الأطفال"],
["p", "كومنز للبالغين. يجب أن يكون عمرك 18 عاماً أو أكثر لتملك حساباً. ولا نحتفظ عن علم بحساب لمن هم دون 18 عاماً، ونحذفه إذا علمنا به."],
["p", "لا تضع أسماء الأطفال أو وجوههم في أي شيء تنشره: الصور والملاحظات والإعلانات وإجابات الفعاليات."],

["h2", "14. اللغة"],
["p", "تُنشر هذه السياسة بالإنجليزية والعربية. وإذا اختلفتا فتسري النسخة الإنجليزية، بقدر ما يسمح القانون."],

["h2", "15. التواصل"],
["p", "**privacy@commons.ae** · زيشان جوبا، جزيرة جبيل، أبوظبي، الإمارات العربية المتحدة"]
]
};
