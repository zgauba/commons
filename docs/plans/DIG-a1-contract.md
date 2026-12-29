# DIG-a1: contract: digest settings and confirming the address
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/DIG-plan.md`, section 2a first. DIG-a is the database part of the digest email. It ships in three parts, each harmless on its own; this contract covers **the first part only**.

| Part | What | Ships |
|---|---|---|
| **DIG-a1** (this one) | The setting, confirming the address, stopping by link, what a bounce or spam report does, deletion, the switch per community | First |
| DIG-a2, own contract | What each section says for one person, daily and weekly: the content table below. Read only. Main proof, the marker test: in a test community every home, person and item carries its own marker word; every section is built for every kind of person, and any marker they may not see fails it. Nothing to say gives no email | After a1 |
| DIG-a3, own contract | One morning's run for a later sender: start, hand over readers, confirm each, finish, empty Resend again. Also removing people from Resend's list, counting emails, and stopping everything after repeated reports or bounces | After a2 |

Why three: together they would be about as large as the biggest migrations so far (Marketplace, Borrow), with address checks, eight privacy rules and a sending procedure in one review.

Zeeshan's words, 2026-12-29: "And maybe we give people the option of a daily digest or a weekly digest"; "if it works we can go to daily digest" (the test passed that day). To the plan's other questions, "as recommended": no neighbour names or home numbers; footer "Commons · Jubail Island, Abu Dhabi · hello@commons.ae"; all sections ticked at the start and shown before anything is sent. The first digest part is approved "with no digest email sent to anyone until you've seen it" (Claude's wording, which he agreed to). Earlier, 2026-12-26: "make sure we are clear in the notifications and digest section what we send out and when". The parcel alert is part of the digest (2026-12-16).

## What each setting does
| Setting | Choices | At the start | What it does |
|---|---|---|---|
| The email | Off, Daily or Weekly; never both | Off. The screen preselects Weekly when someone turns it on | Off deletes the settings, language included. Daily and Weekly can be swapped at any time without a new code |
| Language | English or Arabic | The screen offers the app's current language | The language of the email only |
| Sections | A tick for each section this person may have | All ticked, shown before the code is asked for | An unticked section is left out. At least one stays ticked |
| Address | The account's own; it can't be typed | Not confirmed | A 6-digit code proves the person reads that mailbox. No digest goes to an unconfirmed address |

| Section | Who is offered it |
|---|---|
| Your Home | Every member |
| Events, Bookings, Pets, Marketplace, Borrow | Every member, while that section is on in the community |
| Cats | Cats coordinators, Cats volunteers and community admins, while Cats is on |
| Organizer Tools | Community admins; Events organizers while Events is on; Marketplace organizers while Marketplace or Borrow is on |

| The person's digest is | When |
|---|---|
| Off | No settings stored |
| Waiting for the code | Chosen, not confirmed. Forgotten after 7 days |
| On | Confirmed, and the account still has that address |
| Paused | An email came back, it was reported as spam, or the account's address changed. Nothing is sent. Confirming with a new code ends the pause |

## What each section will contain
Built in DIG-a2; written here because the settings promise it. "New" = since this person's last daily email. A first daily email shows everything still waiting, once. At most 5 lines a section, then "and 3 more". An empty section is left out; all empty means no email. Never a neighbour's name, a home number, a phone number, a note, a message or a location.

| Section | Daily | Weekly |
|---|---|---|
| Your Home | A neighbour has a parcel for your home, new · someone joined your home, new | Parcels still waiting · joined in the last 7 days |
| Events | You're signed up: today and tomorrow · date or time changed, new · sign-ups opened, new | Signed up: next 7 days · changed in the last 7 days · events open for sign-up that your home hasn't joined and that have places |
| Bookings | Yours today and tomorrow · a coming one was cancelled, new | Yours in the next 7 days · coming ones cancelled in the last 7 days |
| Pets | Someone saw your pet, new · a pet is missing, new · found, new | Your pet seen in the last 7 days · every pet missing now · found in the last 7 days |
| Marketplace | Is it still available?, new · your listing ended, new | Both, for as long as they wait for you |
| Borrow | Someone wants to borrow, new · your request was accepted or not, new · to return today or tomorrow · overdue, on its first morning · still lending this?, new | Requests waiting · answers from the last 7 days · to return in the next 7 days · everything overdue · still lending this? |
| Cats | Numbers only: new reports · vet dates today and tomorrow · new road incidents | Numbers only: reports waiting · vet dates overdue or in the next 7 days · incidents in the last 7 days |
| Organizer Tools | Numbers only, new ones: events to close · requests to join a full home · pins to check · people who left a home · reports on listings · unusual Pets moderation. Each only for the role that can open it | The same, everything still waiting |

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Nothing can send.** The digest is off in every community, and in a new one. No function this migration adds or changes makes a web call or reads the Vault; no scheduled job is added (18 before, 18 after); no Edge Function changes. The function that makes a code can't be called by members, signed-out visitors or the server key, and no other function calls it | New SQL slice `s85`: the switch of every community; the bodies of every new function (no `net.`, `http`, `vault.` or `cron.`); the job list; then turning on, confirming, changing and stopping, after which 0 rows were added to the web-call queue and to the notification queue. `git diff` shows nothing under `supabase/commons/functions/`. **Ran:** `s85` D01-D07 and D71. Scheduled jobs counted on the copy just before and just after the migration: 18 and 18; the file has no `cron.` call. `git diff origin/main` shows nothing under `supabase/commons/functions/` | Pass |
| 2 | While the community's switch is off, choosing and confirming are refused (`DIGEST_OFF`) and store nothing, no code can be made, and the settings read "not available". Turning off still works. With the switch on in a test community all of it works there, and a second community is still refused | `s85`: each function with the switch off, then on, in two communities. **Ran:** `s85` D08-D13 | Pass |
| 3 | Off is the default. Daily or Weekly, English or Arabic, and the sections are stored as chosen and read back the same; one person has one setting, never both. Swapping Daily and Weekly, the language or a section keeps a confirmed digest confirmed. Turning off deletes the row, with its language and any waiting code; turning on again starts from all ticked and needs a new code | `s85`: each change saved and read back; 0 rows after Off. **Ran:** `s85` D14-D17 | Pass |
| 4 | A new reader gets every section they are offered, ticked, and is offered exactly what the table above says, for nine people: a resident with a home, one without, a Cats volunteer, a Cats coordinator, an Events, a Marketplace and a Pets organizer, a community admin, and an admin of another community. With Events, Bookings, Pets, Marketplace, Borrow and Cats switched off one at a time, that section is no longer offered. A role that ends takes its section away at once. A role or a community section that comes later appears ticked. A page left open from before a section existed can't change that section's tick | `s85`: the nine people, the six switches, a role given and taken, a save with the older list. **Ran:** `s85` D18-D24 and D86 (nine people, six switches, Marketplace and Borrow off together, a role given and taken, an older page, a section switched off for a while) | Pass |
| 5 | Refused, with nothing changed: a choice other than Daily or Weekly (`BAD_CHOICE`); a language other than `en` or `ar` (`BAD_LANG`); a section that is unknown, empty, or unticked without being on the page's own list (`BAD_SECTION`); no section left ticked (`NO_SECTIONS`); someone who isn't a member (`NOT_MEMBER`) | `s85`: one case each, the row compared before and after. **Ran:** `s85` D25-D27 (15 refusals; not a member, not signed in) | Pass |
| 6 | Signed-in members can call exactly four new functions (read, save, confirm, turn off), reach only their own settings, and see their address masked. The server key can call exactly two new ones (the link, the mail event). Signed-out visitors: none. Nobody can read or write the two new tables through the API. No existing function's callers or signature change | `s85`, and `00_grants.test.sql` with the four added to its member list. **Ran:** `s85` D28-D32, all three new tables; `00_grants.test.sql` | Pass |
| 7 | Codes have 6 digits and are stored only scrambled. Valid 24 hours: accepted at 23 h 59 min, refused at 24 h. The 5th wrong try ends the code: the right one is then refused. Wrong tries are counted although the answer is a refusal. A new code replaces the old one; at most 3 in 24 hours, and turning off and on doesn't reset that. A code works once and for its own person only. It is refused if the account's address changed after it was made | `s85`: one case for each, with the times moved. **Ran:** `s85` D33-D48, D84, D85 (any 24 hours, not 24 hours from the first), D87, D88 (a new address or a new account doesn't reset it), D89-D91, D97 | Pass |
| 8 | A confirmation belongs to one address. When the account's address changes, the digest reads as paused at once, without any job running, and is on again only after a new code. The confirmed address is stored as a fingerprint, never as a second copy | `s85`: change the address, read the state; search both new tables for the address: 0 hits. **Ran:** `s85` D49-D53, D92, D96 | Pass |
| 9 | Stopping without signing in: each reader has a random link code of 32 characters, new each time the digest is turned on. With it the server can stop the digest, make it Weekly, or change the language. It can't turn it on or make it Daily, and never returns the address, a name, a home or the sections. An old, wrong or empty code gets the same answer as one that never existed. Stopping works while paused and while the community's switch is off | `s85`: each action, each refusal, and the exact keys in the answer. **Ran:** `s85` D54-D58, D93, D94, D98, D99 | Pass |
| 10 | Mail events, by address. **Unsubscribed at Resend** turns the digest off in Commons. **A permanent bounce or a blocked address** pauses it. **A spam report** pauses it. Nothing changes for: an unknown address; an address the reader has since left; an event dated before the digest was last turned on or confirmed; the same event a second time, which isn't counted again either. An unknown event is refused (`BAD_EVENT`) | `s85`: the three events, the four "nothing changes" cases, the refusal. **Ran:** `s85` D59-D65, D68, D69 | Pass |
| 11 | Counts without people: per community and day, how many confirmed, stopped, bounced and reported. No account, address or code | `s85`: the exact counts after row 10's cases, and the table's columns. **Ran:** `s85` D66, D67, D70 | Pass |
| 12 | Deleting the account (by the person, by an admin, or by the clean-up of unused accounts) deletes the settings and the code in the same step, and is never blocked by them. Leaving a home, or being removed from one, keeps the setting | `s85`: the three ways to delete, 0 rows each time; leaving and being removed, 1 row each time. **Ran:** `s85` D72-D77 | Pass |
| 13 | The existing daily clean-up also deletes a choice never confirmed after 7 days, a code after 24 hours and counts after 90 days, and leaves a confirmed digest alone. What it deleted before is still deleted, and a failure in the new step doesn't stop the others | `s85`: at 6 and 8 days, 23 and 25 hours, 89 and 91 days, and with the step made to fail. `s64`, `s65`, `s71`, `s77` and `s81`, unchanged, pass. **Ran:** `s85` D78-D83, D95; `s64`, `s65`, `s71`, `s77`, `s81` unchanged and green | Pass |
| 14 | Existing notifications, the feedback and no-admin emails, App Health and For You are unchanged: of the functions that exist today, only the daily clean-up differs afterwards | A fingerprint of every function on the copy before and after: 1 changed, 0 missing. All 84 test files of today pass, unchanged except the list in `00_grants`. **Ran:** Structure compared on the copy, function bodies included: 1 function changed (`records_retention`), 0 missing, 13 new. All 84 earlier test files green, unchanged except the list in `00_grants` | Pass |
| 15 | The migration passes a rehearsal, and its undo script puts the database back | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 4,640 checks plus the new ones, and `MIN_CHECKS` is raised to that number. The undo script in `tests/sql/rollback/`, run on the copy with a confirmed digest, a waiting code and a used-up code limit in it: the structure is the same as before, line for line. **Ran:** `REHEARSAL PASS`, 4,797 checks, 85 files, `MIN_CHECKS` 4797. Undo with a confirmed digest, a waiting code, a used-up limit and a count in place: 2,165 lines, identical | Pass |
| 16 | Database and security reviews are saved in `docs/qa/` with 0 critical and 0 high open | The review file. **Ran:** `docs/qa/dig-a1-review-2026-12-29.md`: 0 critical, 0 high open | Pass |
| 17 | `LAUNCH-legal-help.md` lists what the Privacy Policy and Help will need: what is stored (choice, language, unticked sections, fingerprint of the address, when confirmed, why paused, link code), for how long, and Daily or Weekly instead of a weekday. No page itself changes | The file, rows P3 and H1; `git diff` shows nothing under `commons/`. **Ran:** Rows P3 and H1; `git diff origin/main` shows nothing under `commons/` | Pass |
| 18 | Post-merge: live matches the repo, the switch is off in every community, both new tables are empty, and there are still 18 scheduled jobs | `compare_live.sh` PASS before (with `--without`) and after; a read-only count on live | |

Screens to match: no screen changes. Help pages: listed in `LAUNCH-legal-help.md` (H1). Residents see nothing until DIG-c.

## Shape
| Piece | Holds or does |
|---|---|
| `jc_digest_prefs`, one row per reader | Account, community, `daily` or `weekly`, language, unticked sections, fingerprint of the confirmed address, when turned on and confirmed, why paused, link code; and the waiting code (scrambled) with its address fingerprint, tries and time |
| `jc_digest_counts` | Community, day, what, how many |
| `jc_communities.digest_on` | The switch: off. Set by hand only, never from the app |
| `jc_digest_get()`, `jc_digest_save(how, lang, unticked, known)`, `jc_digest_confirm(code)`, `jc_digest_off()` | Signed-in members |
| `jc_digest_link(code, action)`, `jc_digest_event(address, what, when)` | Server key only, for DIG-b's two web functions |
| `jc_private.digest_sections(person, community)`, `jc_private.digest_code_new(person)` | Internal. DIG-b will email the code; until then only the tests call it |

## Prior art
Files are in `supabase/commons/migrations/`.

| Piece | Existing version | Decision |
|---|---|---|
| Who holds which role, without a session | `push_has_role`, `push_role_covers`: `20261228150000_ntfc_cats_home_admin_push.sql:47`, `:31` | REUSE |
| Is a section on | `push_section_on`: same file, `:59` | REUSE |
| An older page can't undo a choice it doesn't know | `push_prefs_save`: same file, `:472` | REUSE the idea |
| One closed settings row per account, deleted with it | `jc_push_prefs`: `20261216090000_wpa_push_subs.sql`; `jc_inbox_seen`: `20261218120000_inb_inbox.sql:52` | REUSE the shape |
| Limit per person | `jc_rate_take`: `20261105000000_t3_rate_limits.sql:51`; its list of names: `20261217140000_met_a_metrics.sql:134` | EXTEND: one more name, `digest_code` |
| Scrambled codes | `jc_code_ok`: `20261103120000_s1_identity_homes.sql:259` | REUSE the method |
| A refusal that still counts the try | `jc_fail_return`: `20261105000000_t3_rate_limits.sql:78` | REUSE the answer's shape; the function itself counts wrong community codes |
| Masked address | `jc_mask_email`: `20261103120000_s1_identity_homes.sql:50` | REUSE |
| Daily clean-up | `records_retention`: `20261226140000_pn_parcel_alert.sql:545` | EXTEND: one more step |
| Account deletion | `jc_account_delete`: `20261226110000_lad_last_admin_delete.sql:14` | REUSE, untouched: the row goes with the account |
| Emails sent from the database | `feedback_notify`: `20261225100000_fbm_feedback_email_hide_fix.sql:30`; `no_admin_alert_send`: `20261226120000_naa_no_admin_alert.sql:38` | Untouched |
| Link code, address fingerprint, mail events, the switch | None found | NEW |

For DIG-a2: `push_market_ok`, `cat_vet_dates`, `cat_on_station` and the full-home rule in `push_still_true` can be reused. The rules for events, bookings, pets and parcels sit inside `jc_push_claim` and `jc_home_for_me`: EXTRACT them, or compare with them in a test.

## Main risks
| Risk | Answer |
|---|---|
| A digest reaches somebody before Zeeshan has seen one | No sender, no timer, nobody who can ask for a code, and the switch off (rows 1, 2, 18) |
| A mistyped account address gives a stranger someone's digest | Nothing goes to an unconfirmed address (rows 7, 8) |
| A forwarded email lets a stranger change the settings | They can only stop it, make it rarer or change its language (row 9) |
| A late "unsubscribed" message turns off a digest that was turned back on since | Older than the last turn-on: ignored (row 10) |
| The app says On while Resend has blocked the address | A bounce, block or spam report pauses it and keeps the reason (row 10) |
| Replacing the live clean-up breaks what it deletes today | Start from the live version; the new step has its own error block (rows 13, 14) |
| Changing the communities table makes a sign-in wait | One column with a fixed value; gives up after 5 seconds. Done before with `metrics_exclude` |

## The plan's four "Still to check in DIG-a" questions
Read in Resend's documentation 2026-12-29. No digest is sent to settle them; the tests in DIG-b use invented content and our own addresses, after Zeeshan's go.

| Question | What is known | Settled in |
|---|---|---|
| Is there a message when someone unsubscribes at Resend? | There is no event of that name. [`contact.updated`](https://resend.com/docs/webhooks/contacts/updated) comes whenever a contact changes and carries the address, a date and `unsubscribed` true or false. That an unsubscribe triggers it is an inference. Row 10 therefore takes an address, "unsubscribed" and a date from its caller, and relies on nothing else | DIG-b, by a test, before anything relies on it. DIG-b passes on only `unsubscribed: true`; and the run sets it to false for a reader who turned the digest on again, or our own update would switch them off |
| What do Resend's unsubscribe page and the mail app's own button do? | Not described in the pages read | DIG-b, by pressing both in the test |
| Does removing a reader from the segment while a Broadcast is sending drop them? | Not described in the pages read. DIG-a3 is designed as if it does: nothing is emptied until the Broadcast reads as sent | DIG-b, by a test |
| Do the bounce and spam limits count Broadcasts the same way? | A blocked address is skipped for ordinary email and Broadcasts alike, across the team ([suppressions](https://resend.com/docs/dashboard/emails/email-suppressions)). Whether the 4% and 0.08% limits do: not stated. DIG-a3 counts them as if they do | DIG-b: ask Resend support |

Order: this migration, DIG-a2, DIG-a3, then the sender (DIG-b) and the screens (DIG-c). Database only; nothing to deploy first.
Migration: `<version>_diga1_digest_settings.sql`, slice `s85`. Cost: none.

## Decided (Claude)
- Decided (Claude): settings first, because the content and the run both read them.
- Decided (Claude): the unticked sections are stored, not the ticked ones. A role or a section that comes later is then in by itself, as with phone notifications.
- Decided (Claude): nobody is refused a section by role: it isn't offered, and there is no way to ask for it.
- Decided (Claude): Off means the row is gone, so Commons can't tell "never" from "stopped".
- Decided (Claude): a spam report pauses the digest instead of deleting it, so the person can see why nothing comes. Turn Off still deletes it.
- Decided (Claude): stopping everything after a second spam report in 30 days, or at 3% bounces, is in DIG-a3, where a run can be refused. The bounce and report counts start here.
- Decided (Claude): the link can make a digest Weekly but not Daily: a forwarded email must never cause more email.
- Decided (Claude): the button that asks for a code comes with DIG-b, which can email it.
- Decided (Claude): parcels are in Your Home, as in the agreed content list, although their phone switch is under The Community.
- Decided (Claude), while building and after the reviews (no Check changed): the code limit is its own small closed table, `jc_digest_asks`, not `jc_rate_take` as the prior-art table says. The shared helper counts from the first code, which lets 5 through around the 24th hour, and it is forgotten with the account, so deleting and signing up again would start the limit again. The new table holds the times of the last day's requests per fingerprint of the account and of the address, and nothing else. The checks on "both new tables" cover this third one too.
- Decided (Claude), after the reviews: one trigger on the accounts table ends the confirmation when the address changes, so an old address that comes back also needs a new code (row 8). The links in emails to the old address stop working at the same moment.
- Decided (Claude): no data probe: existing rows keep their meaning, and row 1 checks the new column.

## Dropped from the plan
| Dropped | Why |
|---|---|
| A weekday per person, the least full day | Broadcasts have no daily limit (2a) |
| The 80 a day stop for the digest, its monthly stop, `email_room`, small batches, rolling over | The same. **The 90 a day stop for codes and alerts stays**, and is built in DIG-b, in the two existing jobs, as the plan says |
| `jc_digest_queue`, `jc_email_claim`, `jc_email_done` | Nothing waits between days; DIG-a3 has one run at a time |
| `jc_digest_codes` as its own table | One waiting code per person fits in the settings row |
| `jc_email_events`, the ids of handled messages | The event's date and the change it makes already stop repeats |
| `jc_email_days` for every kind of email | Counts for the digest only; feedback and alerts keep their own log |
| "At most one in 6 days" | Becomes one per person per morning, in DIG-a3 |
