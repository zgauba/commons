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
| P3 | The digest: readers' addresses and sections held at Resend, and the Daily / Weekly choice kept | `DIG-plan.md` section 5 | DIG-c |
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
| H1 | Notifications, My Home → App, Getting started, Organizers (App Health), Privacy | The digest: Off, Daily or Weekly, what each holds, how to stop it, "it didn't arrive" | DIG-c, `DIG-plan.md` section 9 |
| H2 | The Community; Organizers → Community | Places, Map Labels, Filters, Coming Soon, Report Status, Drop a Pin, homes switched off; Import a File, Places to Check, Show Homes | CMP-b, c, d; `CMP-plan.md`, "Help and Privacy" |
| H3 | Notifications, Organizers → Community (Households, App Health) | New notification "Someone asks to join a full home" (`admin_full`), for community admins: its name and line are in `strings/wp.js`; a tap opens Households. Then take the kind out of `later` in `hlp-help.spec.js` | NTF-d |
| H4 | Every page | Screens redrawn in rebrand stage 3 (Events, Bookings, Marketplace, Pets, Cats, My Home, Organizer Tools). The Commons home (#250) was checked: nothing to change | RB3 |
| H5 | Cats | The Protocols tab | Cats pre-launch work |
| H6 | Events → The events list | While an event is planned, the kinds are folded under the "Kinds of Events" line: tap it first, then a kind. A green label says "Your home is in". Nothing there is untrue today, only a tap short | Rebrand stage 3, Events |

Already up to date: the eight notifications of NTF-c (#249).
