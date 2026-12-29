# DIG-a2: contract: what the digest says
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/DIG-plan.md`, section 2a first. Second of the three parts of DIG-a, after DIG-a1 (live). For one reader it works out what each section says, daily or weekly. **Database only, read only. It can't send, and nothing calls it yet except tests.**

What it gives back is facts, not sentences: `{how, lang, sections: [{key, lines: [{kind, …}], more}]}`. DIG-b turns those into English or Arabic. Nothing to say gives `null`.

## Words used below
| Word | Means |
|---|---|
| Today | The date now in the community's time zone (Dubai for Jubail) |
| Tomorrow, next 7 days | By that calendar: up to the end of tomorrow; up to the end of today + 7. The same weekday next week is included, because next week's email may come after an early booking that morning |
| Last 7 days | From 00:00, seven days before today |
| New | At or after the moment this reader's last daily email was built, which the caller passes in |
| First daily email | No such moment. "New" then means: still waiting, however old; for news that doesn't wait (marked *), the last 7 days. News never reaches back further than that in any daily email |

## What each line shows
A line holds only what the second column names, plus its kind. "Link" is the id of the event, pet or listing. Order in a section: as listed, then soonest first for dates ahead, newest first for the rest. Rules are in "Prior art".

| Section | Line shows | Daily | Weekly | Rule |
|---|---|---|---|---|
| **Your Home** | A neighbour has a parcel: how many | New | Waiting | For You: open, under 7 days old, The Community and its homes on |
| | Someone joined your home: how many | New* | Last 7 days | `home_member` in `push_still_true`: by invite, after you, not you |
| **Events** | Date or time changed: title, new start, link | New* | Last 7 days | For You: live, not over, your home signed up before the change |
| | You're signed up: title, start, link | Today, tomorrow | Next 7 days | For You's sign-up check: your home is in; not over. No date: no line |
| | Sign-ups open: title, start, link | Opened, new | All open | For You: open, not over, places left, your home has no entry, not even a withdrawn one |
| **Bookings** | A coming one was cancelled: court, start | New* | Last 7 days | My Bookings: by an organizer, since you joined the home; not started, not "Household left" |
| | Yours: court, start | Today, tomorrow | Next 7 days | For You: your home's, not started |
| **Pets** | Someone saw your pet: name, link | New* | Last 7 days | The phone's: sighting not hidden and not your own |
| | Missing: name, kind of animal, link | New | All missing now | The phone's: every home except the pet's own |
| | Found: name, kind of animal, link | New* | Last 7 days | As Missing, now found |
| **Marketplace** | Is it still available?: title, link | Due, new | Waiting | For You: from day 15 until it ends |
| | Your listing ended: title, link | New | Waiting | `push_market_ok`: until you have seen it |
| **Borrow** (lender) | Someone wants to borrow: title, link | New | Waiting | `push_market_ok`: under 3 days old |
| | Still lending this?: title, link | Due, new | Waiting | For You: from its date until answered or closed |
| **Borrow** (borrower) | Overdue: title, return date, link | Overdue since the last daily email | All overdue | Return date before today, on a loan still out |
| | To return: title, return date, link | Today, tomorrow | Next 7 days | The same, from today |
| | Accepted, or not: title, link | New* | Last 7 days | `push_market_ok`, and answered in that time |
| **Cats**, numbers | Reports | New, not your own | All waiting | `cat_report` in `push_still_true`; For You |
| | Cats with a vet date coming | Today, tomorrow | Next 7 days | `cat_vet_dates`: a coordinator every cat, a volunteer those of their stations (`cat_on_station`) |
| | Cats with a vet date overdue | First email only | All | The same |
| | Road incidents, not your own | New* | Last 7 days | `cat_incident` in `push_still_true` |
| **Organizer Tools**, numbers | Requests to join a full home | New | Waiting | `admin_full` in `push_still_true`: community admins |
| | Events to close | New | Waiting | Open `event_ended` and `autoclose_failed` notices: Events organizers, Events on |
| | Listings with reports | New | Waiting | The reports list, `jc_admin_market_queue`: Marketplace organizers, Marketplace or Borrow on |
| | Pins to check; people who left a home; unusual Pets moderation: one number each | New | Waiting | `admin_pin`, `admin_left`, `admin_moderation` in `push_still_true`: community admins |

An event or a loan has one line at most: the first that fits, in the order above. A community admin may open every Organizer Tools list, as in the app.

## Done when
All proofs are in the new SQL slice `s86` on the rehearsal copy, unless another is named.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **It can't send or change anything, and nobody can call it.** None of the new functions makes a web call, reads the Vault or adds a job. The content functions write nothing: all of them run with the database set to read only. No member, visitor or server key can call any new function, and no function outside this migration calls one. Scheduled jobs: 18 before, 18 after. No Edge Function changes | `s86`: function bodies (no `net.`, `http`, `vault.`, `cron.`); every reader built in read-only mode; rights of the three API roles on each new function; a search of all function bodies; the job list. `git diff origin/main` shows nothing under `supabase/commons/functions/` | Pass: E01–E05, E53. Scheduled jobs counted directly on the copy: 18 without the migration, with it, and after the undo. No Edge Function in the diff |
| 2 | **Nobody is shown what they may not see: the marker test.** In a test community every home, person, pet, cat, event, court and listing has its own marker word, and so has every typed or private field: names, home numbers, buildings, phone numbers, notes, messages, reasons, descriptions, places. A second community has the same. Daily, first daily and weekly are built for 13 readers, every organizer role the app has among them: a resident; a resident of another home; someone with no home; someone who just left a home; someone who just joined one; a Cats volunteer on one station; a Cats coordinator; an Events, a Bookings, a Marketplace and a Pets organizer; a community admin; the other community's admin. Each result holds exactly the markers on that reader's own list: one too many fails, and so does one missing. Numbers can't carry a marker, so they are compared exactly, with a different number expected for each kind of item | `s86`: 39 results against 39 lists; the roles tested are compared with the list of roles the database allows, so a role added later fails the test until it has a reader. To show that the test works, two temporary copies of a section, one without its home check and one without its community check, must each fail it | Pass: E06–E09, 39 results against 39 lists; both broken copies are caught; E56: every title is exactly one seeded title |
| 3 | **Never a neighbour's name, a home number, a phone number, a note, a message or a location**, for any reader, also about the reader's own home. A line has only these keys: `kind`, `n`, `ref`, `title_en`, `title_ar`, `species`, `at`, `by`. `ref` is only ever the id of an event, a pet or a listing. No cat's name or id, and no reader's address, account or home id, appears | `s86`: the keys of every line in row 2's results; 0 private-field markers, account ids, home ids, cat ids or loan ids in any | Pass: E12–E17 |
| 4 | Daily and weekly each say exactly what each line of the table above says. An item appears just inside its time limit and not just outside. A daily reader gets no weekly-only item, and a weekly reader gets the same whatever "last daily email" says | `s86`: for each kind, one item inside and one outside each limit, daily and weekly, compared with the exact expected result | Pass: E19–E24, 185 cases × 3 time zones × 5 digests; order E30, E57 |
| 5 | **"New since the last daily email".** Something that happened at that moment or after it appears; a second before, it doesn't. Built again with a later moment, a waiting parcel, borrow request or missing pet is gone from the daily and still in the weekly. After three days without an email, a loan that became overdue on any of them appears. **The first daily email** shows everything still waiting, also a request or a missing pet from before the digest was turned on, and all overdue; news from 8 days ago stays out. A last email from 60 days ago brings no news older than 7 days | `s86`: each case, for each kind marked New | Pass: E19–E24, the same cases |
| 6 | **Nothing to say gives no digest** (`null`, never an empty list), daily and weekly. A section with nothing is left out. Also `null`, although there is something to say: the community's switch is off; the digest is off, waiting for its code or paused; the account's address changed; the person has left the community | `s86`: one case each | Pass: E31, E32 |
| 7 | **A switched-off section or an ended role gives nothing.** Unticked by the reader: gone. Events, Bookings, Pets, Marketplace, Borrow or Cats switched off in the community: that section is gone. In Organizer Tools, Events off also removes events to close, and Marketplace and Borrow both off removes reports; the other numbers stay. The Community or its homes off: no parcels. A Cats, Events, Marketplace or community role that ends, by name or by an old code: its section or numbers are gone in the next build. Someone who left their home gets none of its parcels, events, bookings or pets, and still what they borrowed | `s86`: each switch, each role and leaving, built before and after | Pass: E33–E39 |
| 8 | At most 5 lines a section, then how many more: 5 items give 5 lines and `more` 0; 6 give 5 and 1; 12 give 5 and 7. Six neighbours' parcels are one line with the number 6. Which five is the same each time | `s86`: Events, Bookings, Pets, Marketplace, Borrow with 5, 6 and 12 items; all six numbers of Organizer Tools: 5 and 1 | Pass: E25–E29, and E26 for which five, in all five title sections; E58: a cancelled booking survives the cut |
| 9 | **Days are the community's days.** In Dubai, something at 00:00 today that isn't over and something at 23:59 tomorrow are in the daily; 00:00 the day after is not. The weekly ends at 23:59 on today + 7. Return and vet dates follow the same days. Starts are given in local time. It also holds in the hours when the date in Dubai is already a day ahead of the server's | `s86`: the limits to the minute in Dubai time; the same in two test communities at UTC+14 and UTC-11, because at any moment the date in at least one of them differs from the server's | Pass: E18 and the cases of row 4, in Dubai, UTC+14 and UTC-11 |
| 10 | **It agrees with the app.** For each reader the weekly holds the same open events, parcels, waiting cat reports, listings to confirm, ended listings, borrow requests and "still lending" items as their For You list. Every line about something the phone also tells passes the phone's own last check at that moment. The only differences are those named in "Where it differs from the app on purpose" | `s86`: the real `jc_home_for_me()` for each reader; and a queued phone notification for each line, put through the real `jc_push_claim`: 0 closed as no longer true | Pass: E40–E45, the real `jc_home_for_me()` and `jc_push_claim` |
| 11 | **Sign-ups opened** is remembered from now on: a new column on events, filled when an event's sign-ups open for the first time by publishing or by opening a Coming Soon event. Pausing and opening again doesn't make it new; going back to Coming Soon and opening later does. Changing a title, a date or a sign-up never touches it. Nothing members or organizers see changes | `s86`: each route, through the organizer's real functions | Pass: E46–E52 |
| 12 | **Existing events:** the column is empty for all of them and nothing else in their rows changes. Such an event is never "new" in a daily, but is in a first daily and in a weekly while it is open. One that is still Coming Soon gets its time when it opens | Data probe `tests/sql/probes/diga2_events_before.sql` and `_after.sql`: a draft, an open, a paused, a Coming Soon and a closed event from before the migration | Pass: probe ME1–ME4 |
| 13 | **Existing functions are unchanged:** nothing is extracted, so 0 changed and 0 missing; only the new ones are added. The only existing table that changes is events: one column, one trigger. All 85 earlier test files pass unchanged | A fingerprint of every function on the copy before and after, and the structure compared; the full suite | Pass as re-agreed below: 370 existing functions with the same fingerprint, 0 missing, 10 new; one column and one trigger; the full suite |
| 14 | The migration passes a rehearsal, and its undo script puts the database back | `tests/sql/rehearse.sh` with the probe ends in `REHEARSAL PASS`, with at least 4,797 checks plus the new ones, and `MIN_CHECKS` is raised to that number. The undo script in `tests/sql/rollback/`, run with a filled column: the structure is the same as before, line for line | Pass: `REHEARSAL PASS`, 7,690 checks in 86 files and the probe; `MIN_CHECKS` 7690. Undo with a filled column and rows in place: structure identical |
| 15 | Database, security and code reviews are saved in `docs/qa/` with 0 critical and 0 high open | The review file | Pass: `docs/qa/dig-a2-review-2026-12-29.md`, 0 critical and 0 high in all three |
| 16 | `LAUNCH-legal-help.md` lists what the digest can contain, for the Privacy Policy and Help: event titles, court names and times, the reader's own pets' and listings' names, names of missing and found pets, titles of borrowed things, numbers for organizers; and what it never contains (row 3). No page itself changes | The file, rows P3 and H1; `git diff origin/main` shows nothing under `commons/` | Pass: rows P3 and H1; nothing under `commons/` |
| 17 | Post-merge: live matches the repo; the digest switch is off in every community and no digest settings are stored; the new column is empty for every event not opened since; still 18 scheduled jobs | `compare_live.sh` PASS before (with `--without`) and after; a read-only count on live | |

Re-agreed 2026-12-29 (self): #13: 83 of the 85 earlier test files pass unchanged. The other two hold exact lists of what exists, which row 11's trigger and this part's functions must join: `s60` E81 gains the one trigger by name, `s85` D03 goes from 14 to 24 functions. Both checks stay exact, and nothing else in either file changes. 0 changed and 0 missing functions stands.
Re-agreed 2026-12-29: #13: the same change, accepted by Zeeshan ("Merge both", in answer to "Do you accept … the two test-file edits").

Screens to match: no screen changes.

## Shape
| Piece | Does |
|---|---|
| `jc_events.signups_opened_at`, set by the trigger function `jc_private.digest_event_opened()` | Row 11. The time only, not who |
| `jc_private.digest_home`, `_events`, `_bookings`, `_pets`, `_market`, `_borrow`, `_cats`, `_admins` | One per section. Each takes the person and never asks who is signed in |
| `jc_private.digest_content(person, last_daily)` | Checks that the digest is on and confirmed, runs only the sections offered and ticked (`digest_sections`), cuts to 5, gives the result or `null`. Reads Daily or Weekly and the language from the reader's settings |

Migration: `<version>_diga2_digest_content.sql`. Cost: none. **One part, not split:** eight small read-only queries, one column and one trigger; about the size of DIG-a1.

## Prior art
Files are in `supabase/commons/migrations/`; the newest version of each.

| Piece | Existing version | Decision |
|---|---|---|
| Which sections, for whom; is the digest on | `digest_sections`, `digest_state`: `20261229130000_diga1_digest_settings.sql:84`, `:105` | REUSE |
| Roles; section on | `push_has_role`, `push_section_on`: `20261228150000_ntfc_cats_home_admin_push.sql:47`, `:59` | REUSE |
| Listing ended, borrow request, answers | `push_market_ok`: `20261227120000_ntfb_market_borrow_push.sql:31` | REUSE, plus a time limit for answers |
| Vet dates; on this station | `cat_vet_dates`, `cat_on_station`: `20261228150000_ntfc_cats_home_admin_push.sql:83`, `:71` | REUSE |
| When an event is over | `event_ends`: `20261106120000_r2a_events_audit.sql:31` | REUSE |
| Joined, cat reports, incidents, organizer kinds | `push_still_true`: `20261229120000_ntfd_full_home_push.sql:16` | It says yes or no and the digest needs a number: NEW counts, compared with it (row 10) |
| Events, bookings, parcels | `jc_home_for_me`: `20261226140000_pn_parcel_alert.sql:319` | NEW per-person queries, compared with it (row 10) |
| Pets, and the phone's last check | `jc_push_claim`: `20261228150000_ntfc_cats_home_admin_push.sql:317` | The same |
| Cancelled bookings | `jc_my_bookings`: `20261108090000_r4a_courts.sql:332` | The same |
| To confirm, still lending, return dates | `jc_market_for_me`: `20261215120000_mk_d_borrow.sql:478` | The same |
| Reports on listings | `jc_admin_market_queue`: `20261214200000_mk_a_marketplace.sql:540` | The same |
| When something on an event happened | `inb_event_time_trg`: `20261218120000_inb_inbox.sql:94` | REUSE the pattern; a trigger of its own |
| The builder, "new since", 5 and how many more | None found | NEW |

## Where it differs from the app on purpose
| The app | The digest |
|---|---|
| Phone: "found" only to people told it was missing. For You: only to those who marked it Seen | Everyone with Pets on, except the pet's own home |
| For You lists your own missing pet | Left out, as on the phone: you know |
| For You shows a sighting for 24 hours, your own too, and not while the pet is missing | The phone's rule, over the digest's own time |
| Phone: overdue on the first day only; asks "still available?" for 7 days and "still lending?" for 14 | Weekly, for as long as they wait, as For You |
| For You keeps a borrow request or a borrowed item whose listing an organizer hid | Left out, as on the phone: a hidden title never goes out |
| Phone: a return date only the day before; a vet date only on the day and a week ahead | Every one in the period the table names |
| For You counts full-home requests for Events organizers, who can't open them | Community admins only |
| Phone: reports on listings only after 5 in an hour, to community admins | A number, to whoever can open the list |
| Phone: opening sign-ups again after a pause counts as "sign-ups open" (`push_events_trg`, `20261216150000_wpd_event_pushes.sql:95`) | Only the first opening is new (row 11). Whoever changes one rule looks at the other |
| For You leaves out what was marked Seen | The digest doesn't know Seen, except for an ended listing and a refused request |

## Main risks
| Risk | Answer |
|---|---|
| A neighbour's private fact goes out in an email that can't be called back | Rows 2 and 3: a fixed list of keys, and markers in every private field |
| The app's rules change later and the digest's copies don't | Row 10 runs the app's real functions, so the full suite fails |
| A daily item is lost because an email failed | "New" counts from the last email that went, not from yesterday. DIG-a3 moves that moment only after a confirmed send |
| One faulty section hides quietly | It isn't swallowed: that reader's build fails with an error, no half digest goes out, and DIG-a3 counts it |
| The new trigger breaks publishing an event | It sets one time and reads nothing else; tested through the organizer's real functions (row 11) |
| Changing the events table makes someone wait | One empty column, no rewrite; gives up after 5 seconds |
| A typed title carries HTML or a link | It is handed over as typed. DIG-b must clean, cut and escape it |

## Decided (Claude)
- Decided (Claude): no existing rule is extracted. The rules sit inside the function that sends every phone notification; moving them would put a working thing at risk for tidiness. Comparing with the real functions gives the same safety.
- Decided (Claude): the function reads Daily or Weekly and the confirmed state itself, so no caller can build a digest for someone who hasn't confirmed one.
- Decided (Claude): parcels and new members are one line with a number. Without a name or a home, two lines would read the same.
- Decided (Claude): a changed event has one line, with the new time; a loan has one line, with its return date if that is near. Nothing is said twice in five lines.
- Decided (Claude): news that doesn't wait for anyone (marked *) never goes back more than 7 days, also when the last daily email is older. This departs from the plan's "since this person's last daily email". It happens only after a pause or repeated failures; a booking cancelled a month ago is no longer news, and would push newer lines out of the five. Everything still waiting is shown however old it is.
- Decided (Claude): a cat with two vet dates counts once in each number, because a number stands for cats to take. A cat with one date coming and another overdue is in both.
- Decided (Claude): a thing to borrow that has an open request and whose lending date has passed gets both lines, as in For You: they ask for two different things.
- Decided (Claude): a home that signed up and withdrew isn't offered the event again, as in For You.
- Decided (Claude): only an organizer's cancellation is news, without the typed reason. Your own home's isn't.
- Decided (Claude): Organizer Tools has six numbers and the limit is five lines, so a community admin with all six reads five "and 1 more". The agreed limit stays; Pets moderation is last because it is rarest.
- Decided (Claude): existing events aren't given an opening time from the organizers' log. The first digest shows every open event anyway.
- Decided (Claude): no pretend clock for tests: the reused rules read the real one. The tests move the stored times.

## Left for later
| Part | What |
|---|---|
| **DIG-a3** | When to run and for whom; storing the moment of each reader's last daily email: a few minutes before the build began, and only once it is confirmed sent (a row saved by a transaction that started earlier but committed after the build would otherwise never be new); readers whose build failed; time for 1,000 readers, with `digest_admins` timed on its own, because `jc_admin_notices` has no index for it; the contact list at Resend, and deleting someone from it when they turn the digest off or delete their account; stopping after reports or bounces |
| **DIG-b** | The English and Arabic sentences; cleaning typed text; links; the subject's number; what to show when a title has no Arabic; the 2,048-byte cut |
