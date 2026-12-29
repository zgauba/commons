# DIG-a3: contract: taking readers off Resend's list, and stopping
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/DIG-plan.md`, section 2a first. After DIG-a1 (settings) and DIG-a2 (content), both live. **Database only. It sends nothing, makes no outside call, and the digest stays off in every community.**

## The split
"DIG-a3, the morning run" is too big for one safe change: about 25 rows, with a clean-up that must never lose a deletion, stops that must work on the worst day, and a sending procedure, all in one review. So it becomes two parts:

| Part | What | Ships |
|---|---|---|
| **DIG-a3** (this contract) | The list of contacts Commons has at Resend, and what must be deleted there. Stopping everyone, by hand or by itself. What the owner must be told. How long building 1,000 digests takes. Two tests still owed | First |
| DIG-a4, own contract | The morning run: who is due, handing readers over, confirming each, the moment of the last daily email, failures, the slow start. Outline below | After a3 |

Why this order: nobody may be put on a list at Resend before Commons can take them off it again and stop everything. It also gives the run real timings to be designed with.

## Words used below
| Word | Means |
|---|---|
| Contact | One reader's entry at Resend: their address and, for some minutes each morning, their sections. Commons keeps only Resend's id for it, never a second copy of the address |
| Wanted | A contact is wanted only while its reader's digest is On, the community's switch is on, and the contact was made after the address was last confirmed. Every other contact must be deleted at Resend |
| Held | Everyone's digest is stopped at once, whatever their own setting. Only a person lifts it |
| Alarm | Something the owner must be told. A hold is an alarm too |

## When a contact must be deleted
| What happens | The contact |
|---|---|
| The reader turns the digest off: in the app, by the link, or at Resend | To delete. The link to the person is gone in the same step: only Resend's id is left |
| The account is deleted, by the person, an admin or the clean-up of unused accounts | The same |
| The account's address changes, or the digest is paused after a bounce or spam report | To delete. Confirming again needs a new contact |
| The community's switch goes off | To delete, for all its readers |
| Everyone is held | Kept: a hold is a pause, not a goodbye |
| The reader leaves a home, swaps Daily and Weekly, or changes language or sections | Kept |

## What stops what
| What happens | That reader | Everyone | The owner |
|---|---|---|---|
| Spam report, no other dated within 30 days of it, earlier or later | Paused (as today) | Goes on | Told |
| Spam report, with another dated within 30 days of it, earlier or later, from anyone in any community | Paused | **Held** | Told |
| A permanent bounce or blocked address that doesn't make three dated within one period of 30 days | Paused (as today) | Goes on | Not told |
| The same, when it makes three dated within one period of 30 days, whether it is the first, middle or last of them | Paused | **Held** | Told |
| Resend refuses our key or account (answers 401 or 403) | | **Held**, at the first refusal | Told |
| The owner stops it by hand | | **Held** | Not told: they did it |
| A contact still not deleted after 3 days | | Goes on | Told |

**Lifting a hold doesn't restart the count.** Lifting by itself never holds again. But the next new report or bounce is counted together with all others within 30 days of it, those from before the lift included. So a report within 30 days of an earlier one holds everyone again, each time.

**While everyone is held** there is no second hold, but nothing is lost: each spam report is told, and a refusal or three bounces within 30 days are each told once per hold. This is the normal state until the first lift, because everyone starts held.

A report counts for everyone even when Commons no longer knows the reader: people who press "spam" often unsubscribe in the same tap.

## Done when
All proofs are in the new SQL slice `s87` on the rehearsal copy, unless another is named.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **It sends nothing and makes no outside call.** No function this migration adds or changes makes a web call, reads the Vault or adds a job. After every case in `s87`, 0 rows were added to the web-call queue and 0 to the notification queue. Scheduled jobs: 18 before, 18 after. No Edge Function changes | `s87`: the bodies of those functions (no `net.`, `http`, `vault.`, `cron.`) and both queues; the jobs counted directly on the copy, before and after; `git diff origin/main` shows nothing under `supabase/commons/functions/` | Pass. Rehearsal at `bcdd0366`: `s87` F01 to F03, F91; 18 jobs before and after; no diff under `supabase/commons/functions/` |
| 2 | **Nothing goes to anyone until Zeeshan has seen the emails: two locks.** The digest is off in every community, and in a new one. And everyone is **held from the moment this migration runs**, with the reason "by hand"; nothing lifts that by itself, and no member, visitor or server key can lift it | `s87`: every community's switch; one open hold right after the migration; every new function and the daily clean-up run, still held; the rights of the three API roles on the function that lifts it | Pass. Rehearsal at `bcdd0366`: F04 to F07, F11, F15, F55, F56 |
| 3 | **Each case in "When a contact must be deleted" does exactly that,** at once and without any job running. The three "kept" rows keep it. A contact that must go stays on the list until Resend confirms, also while everyone is held and while the community's switch is off | `s87`: one case for each row and each way to turn off or delete an account, read before and after | Pass. Rehearsal at `bcdd0366`: F16 to F29 |
| 4 | **Turned off or deleted leaves no trace of the person.** What is left is Resend's id, times and tries: no account, address, fingerprint, name, community or home. The row itself goes once Resend confirms the deletion | `s87`: every column of the row after each case; every new table searched for the account's id, address and its fingerprints: 0 hits | Pass. Rehearsal at `bcdd0366`: F20 to F22, F30 |
| 5 | **A contact is never forgotten.** Its id is stored even if the reader turned the digest off while it was being made: it is then on the list to delete at once. A reader has one contact at most: a newer one puts the older on the list to delete. If Resend gives back an id already on the list, because the same address came back, it belongs to the new reader and is wanted again | `s87`: turned off before the id is stored; a second id for one reader; an id on the to-delete list stored for another reader | Pass. Rehearsal at `bcdd0366`: F31 to F38, F92 to F95 |
| 6 | **Handing out deletions:** the server gets ids only, at most 100 at a time, longest waiting first (after a failure, counted from its last try, so contacts that keep failing can't hold up the rest). "Deleted" and "not found" both remove the row. A failure keeps it, counts the try, and offers it again after 10 minutes, without end. An id that isn't on the to-delete list is left alone, so a late or wrong answer can't remove a wanted contact. Anything else is refused (`BAD_RESULTS`) with nothing changed | `s87`: 101 waiting; each answer; a failure at 9 and at 10 minutes, and the 50th failure; a wanted id reported as deleted; malformed answers | Pass. Rehearsal at `bcdd0366`: F42 to F54 |
| 7 | **Strangers on Resend's list are found.** Given the ids Resend holds, Commons puts every one it doesn't know on the list to delete, and touches none it knows. Giving the same list twice changes nothing more | `s87`: known, unknown, already waiting, empty list | Pass. Rehearsal at `bcdd0366`: F39 to F41 |
| 8 | **Stopping one person** works as it does today, through one new entry for Resend's messages. A spam report or bounce pauses that reader, an unsubscribe turns the digest off. Each report and bounce has an id and counts once: the same one again changes nothing and isn't counted | `s87`: each message, once and twice, compared with what `jc_digest_event` does | Pass. Rehearsal at `bcdd0366`: F57 to F63 |
| 9 | **Stopping everyone** happens exactly as in "What stops what", each cause with its hold and its alarm. **One report:** not held, told. **Two reports** 29 days apart, from different communities: held, told. 31 days apart: not held, each told. **Two reports a day apart, the later one handled first:** held when the earlier one is handled, told. **Two bounces:** not held, not told. **Three bounces** within 30 days: held, told; the third 31 days after the first: not held, not told. **Three bounces within 30 days, handled last date first, and with the middle date last:** held at the third handled, told. **Resend refuses our key or account:** held at the first refusal, told. **The owner stops it by hand:** held, nothing to tell. **After a lift:** lifting alone doesn't hold again; after two reports and a lift, a third report within 30 days of either holds again and is told again; one 31 days after both doesn't hold, and is told; after three bounces and a lift, a fourth that makes three within 30 days holds again and is told, with only one other it doesn't; after a refusal and a lift, the next refusal holds again and is told. **Already held, for any reason and also from the first day:** no second hold; each spam report is still told; three bounces within 30 days, and a refusal, are each told once per hold, so the owner knows before lifting it. The same message twice counts as one. A report about an address Commons doesn't know counts. The date counted is the message's own, not when it arrived; a date in the future counts as now | `s87`: one named case for each sentence, with the hold and the alarms read before and after | Pass. Rehearsal at `bcdd0366`: F64 to F68 |
| 10 | Two reports arriving in the same second can't each think they are the first: the function takes one lock for everyone before it counts | `s87`: the lock is held after a call (`pg_locks`), and in the function's body it comes before the count | Pass. Rehearsal at `bcdd0366`: F08 to F10 |
| 11 | **What the owner must be told is written down once:** each spam report, each hold with its reason unless it was set by hand (a report that causes a hold is one alarm, not two), a refusal or three bounces that come while everyone is already held (once per hold for each), and a contact that couldn't be deleted for 3 days, which holds nobody (one alarm for all of them, not one a day). It names no person, address or home. Nothing is told yet: each of these is marked "not told", for DIG-b | `s87`: the alarms after rows 6 and 9; a contact at just under and just over 3 days; the clean-up run on two days; the table's columns | Pass. Rehearsal at `bcdd0366`: F64 to F76 |
| 12 | Pausing or turning off a reader never fails because of the list, the counting or an alarm | `s87`: alarms made to fail on purpose: the reader is still paused, and the failure is logged without an address | Pass. Rehearsal at `bcdd0366`: F77 to F79 |
| 13 | The daily clean-up also deletes the ids of spam reports and bounces once the message is **32 days** old, and lifted or told alarms after 12 months, never an open hold, an alarm not yet told, or a contact waiting to be deleted. A message older than 32 days that Resend sends again, after its id is gone, isn't stored and can't hold anyone. What the clean-up deleted before is still deleted, and a failure in the new step doesn't stop the others | `s87`: at 31 and 33 days, 11 and 13 months; a report dated 29 days after an earlier one but handled 31 days after it still holds everyone; a deleted id sent again; the step made to fail; `s64`, `s65`, `s71`, `s77`, `s81` pass unchanged | Pass. Rehearsal at `bcdd0366`: F80 to F86; the five older files pass unchanged |
| 14 | The server key can call exactly four new functions; members and visitors none. One of the four, `jc_digest_mail`, can cause a hold, by the causes in row 9 and no other way. No API role can lift a hold, store a contact, or read or write the new tables. No existing function's callers or signature change | `s87`: rights on each function and table; each of the four called while held: still held; `00_grants.test.sql` | Pass. Rehearsal at `bcdd0366`: F11 to F15, F56, `00_grants` |
| 15 | **Time for 1,000 readers is known.** On the copy, one community with 1,000 readers in 600 homes, 60 live events, 2,000 bookings, 600 pets, 2,000 listings, 600 loans, 300 cats and 5,000 organizer notices: all 1,000 weekly digests are built in at most 60 seconds, all 1,000 first dailies too, and none alone takes over half a second. `digest_admins` on its own takes at most 50 milliseconds. If it takes more, this migration adds the index it needs, and the time before and after is given | A probe that prints the times, `tests/sql/probes/diga3_speed_before.sql` and `_after.sql`, run on its own and not part of the suite, so a busy computer can't fail other work. The numbers are written here for DIG-a4 | Pass. The probe; times below |
| 16 | **The 13th reader:** the comparison with For You covers all 13 readers of the marker test, the other community's admin among them | `s86` E41, with the count of readers checked: 13 | Pass. Rehearsal at `bcdd0366`: `s86` E41, 13 readers |
| 17 | **Every notification kind has a digest decision.** Each of the 28 kinds is either said by a named digest line or marked "phone only" with a reason. A kind added later, or a digest line renamed, fails until it is decided | `s87`: the list below against `jc_push_kinds`, both ways, and each named line against the digest functions. Shown to work with a made-up kind | Pass. Rehearsal at `bcdd0366`: F87 to F90, with a made-up kind, a removed kind and a renamed line |
| 18 | Of the functions that exist today only the daily clean-up differs; 0 missing. No existing table changes. All 86 earlier test files pass unchanged, except three exact places: `s85`'s number of digest functions (D03), `s85`'s list of who may call each (D28), and row 16's reader in `s86` | A fingerprint of every function and the structure, before and after; the full suite; `git diff` of the two files | Pass. Fingerprint on the copy: 380 functions before, 390 after, only `records_retention` differs, 0 missing; `git diff` of `s85` and `s86` |
| 19 | The migration passes a rehearsal, and its undo script puts the database back | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS`, with at least 7,690 checks plus the new ones, and `MIN_CHECKS` is raised to that number. The undo, run with contacts, message ids, a lifted and an open hold in place: the structure is the same as before, line for line | Pass. `REHEARSAL PASS`, 8,021 checks, `MIN_CHECKS` 8021; undo: 2,630 lines identical |
| 20 | Database, security and code reviews are saved in `docs/qa/` with 0 critical and 0 high open | The review file | Pass. `docs/qa/dig-a3-review-2026-12-29.md`: 0 critical, 0 high |
| 21 | `LAUNCH-legal-help.md` lists what is new for the Privacy Policy and Help: Resend's id for a reader's contact, kept until Resend confirms its deletion; ids of bounce and spam messages, 32 days, with no person in them. No page itself changes | The file, rows P3 and H1; `git diff origin/main` shows nothing under `commons/` | Pass. P3 and H1; no diff under `commons/` |
| 22 | Post-merge: live matches the repo; the switch is off in every community; one open hold; no contacts, message ids or digest settings stored; still 18 scheduled jobs | `compare_live.sh` PASS before (with `--without`) and after; a read-only count on live | |

Re-agreed 2026-12-29 (self): #6: the order after a failure is spelled out: a contact that failed goes behind those already waiting when it was last tried. In strict waiting order, 100 contacts that always fail would keep every later one from being deleted.

Re-agreed 2026-12-29: #6: **Zeeshan accepted** the order above, asked in session as "failed deletions go behind the others already waiting"; his answer: "merge zgauba/commons#258 and zgauba/commons#259".

**The times (row 15),** measured on the copy on 2026-12-29, with made-up data. Live is a different machine, so they are a guide.

| | Limit | Before | After |
|---|---|---|---|
| 1,000 weekly digests | 60 s | 2.3 s | 2.3 s |
| 1,000 first dailies | 60 s | 2.4 s | 2.4 s |
| Slowest single digest | 500 ms | 16 ms | 12 ms |
| `digest_admins` on its own | 50 ms | 5.0 ms | 5.0 ms |

No index was needed. Working out what to delete from 1,000 contacts: 116 ms when nothing has to go, 24 ms when all have to.

**When the 3 days start (row 11).** What must be deleted is worked out fresh each time, but how long it has waited is counted from when Commons first notices: when the list is asked for, or at the daily clean-up. Until DIG-b asks for the list, the alarm can come up to about two days later than 3 days after the reader left.

Screens to match: no screen changes.

## Every notification kind and the digest (row 17)
| Notification | In the digest |
|---|---|
| `event_open`, `event_changed`, `booking_cancelled`, `pet_missing`, `pet_seen`, `pet_found`, `parcel`, `market_check`, `market_ended`, `borrow_request`, `borrow_accepted`, `borrow_declined`, `borrow_due`, `borrow_overdue`, `borrow_check`, `home_member`, `cat_report`, `cat_incident`, `event_todo`, `admin_pin`, `admin_left`, `admin_reports`, `admin_moderation`, `admin_full` | The line of the same name |
| `cat_vet_due` | `cat_vet` and `cat_vet_overdue` |
| `event_starting` | Phone only: "in 2 hours" is too late for an email. The event itself is in `event_mine` |
| `booking_soon` | Phone only, for the same reason. The booking itself is in `booking_mine` |
| `test` | Phone only: it tests the phone |

## Shape
| Piece | Holds or does |
|---|---|
| `jc_digest_contacts` | Resend's id, the reader (empties itself when the settings go), when the reader's address was read for it, when it was first seen to be waiting for deletion, tries, when last tried |
| `jc_digest_mail_events` | The message's id, spam report or bounce, and the message's date. 32 days. No person |
| `jc_digest_alarms` | What, when, whether it holds everyone, when lifted, when told |
| `jc_private.digest_contact_save(person, id, address read at)` | DIG-a4 will call it when a reader is handed over |
| `jc_private.digest_held()`, `digest_hold(why)`, `digest_resume()` | Is everyone held; hold; lift. The last two by hand until DIG-c adds a button for the owner |
| `jc_digest_contacts_due(limit)`, `jc_digest_contacts_done(results)`, `jc_digest_contacts_seen(ids)` | Server key: what to delete, what came of it, and what Resend holds |
| `jc_digest_mail(id, address, what, when)` | Server key: the one entry for what Resend tells us. A spam report, bounce or unsubscribe goes to `jc_digest_event`; reports and bounces are then counted. `refused` has no id or address and holds everyone |
| `jc_private.records_retention()` | One more step |

"To delete" is worked out from the settings each time, not written by triggers: a trigger that is missing, as after a restore, can't lose one. Migration: `<version>_diga3_digest_stops.sql`, slice `s87`. Cost: none.

**No scheduled job here.** A timer's only work would be to wake the function that talks to Resend, and that function is DIG-b. A timer without it would do nothing, or make an outside call this part may not make. DIG-b adds it, in the way `jc-push-send` works: it calls only when something is waiting.

## Prior art
Files are in `supabase/commons/migrations/`.

| Piece | Existing version | Decision |
|---|---|---|
| Is the digest on for this person | `digest_state`: `20261229130000_diga1_digest_settings.sql:105` | REUSE |
| Off, and what Resend reports about one person | `digest_stop`, `jc_digest_event`: same file, `:124`, `:263` | REUSE, unchanged |
| Work handed to an outside program in small lots, results reported back | `jc_photo_purge_queue`, `jc_photo_purge_done`: `20261105040000_t4c_cleanup.sql:96`, `:109` | REUSE the shape |
| Checking what the program reports | `jc_push_done`: `20261216120000_wpc_push_send.sql:203` | REUSE the shape |
| "Told once, then not again" | `jc_no_admin_alerts`, `no_admin_scan`: `20261226120000_naa_no_admin_alert.sql` | REUSE the idea; its email goes through Resend, so not the sending |
| Who the owner is | `jc_platform_owners`: `20261105090000_t5_3_feedback.sql:35` | For DIG-b |
| One lock before counting | `jc_account_delete`: `20261226110000_lad_last_admin_delete.sql:14` | REUSE the pattern |
| Daily clean-up | `records_retention`: `20261229130000_diga1_digest_settings.sql:296` | EXTEND: one more step |
| The kinds of notification | `jc_push_kinds`: `20261226130000_ntfa_courts_pets_push.sql:45` and later additions | READ by the test |
| Contacts, message ids, a hold for everyone | None found | NEW |

## Main risks
| Risk | Answer |
|---|---|
| Someone deletes their account and their address stays at Resend | Worked out from the settings, kept until Resend confirms, tried without end, the owner told after 3 days (rows 3 to 6, 11); strangers are found (row 7) |
| Resend closes the account after spam reports | Held at the second one, also when the reader is already gone (row 9) |
| A hold nobody hears about | An alarm for each (row 11). **Until DIG-b tells the owner, nobody is told**; nothing is sent before that either |
| Three bounces from old addresses hold everyone for no reason | On purpose: at the start there are few emails. DIG-a4 adds "and at least 3% of the emails sent" |
| "Seen at Resend" deletes contacts that aren't ours | The digest is the only thing that uses contacts there. If that changes, this has to change first |
| Replacing the live clean-up breaks what it deletes today | Start from the live version; its own error block (rows 13, 18) |
| A restore from backup brings back readers who had turned the digest off since | The restore steps must hold everyone first; written under "Left for DIG-b" |

## Decided (Claude)
- Decided (Claude): two parts, the list and the stops first, for the reasons under "The split".
- Decided (Claude): everyone is held from the first day. The switch per community alone is one hand movement; "nothing until you've seen it" deserves a second lock.
- Decided (Claude): a paused reader's contact is deleted too. It isn't needed while nothing is sent, and a fresh confirmation makes a new one.
- Decided (Claude): an exact count, not a share, holds everyone: 2 reports or 3 bounces in 30 days. At our size one report is already over Resend's 0.08%. Lifting a hold doesn't restart the count, because Resend's own count doesn't restart either.
- Decided (Claude): reports are counted for all communities together, because they share one Resend account.
- Decided (Claude): `jc_digest_event` stays as it is and gets a new front door. It can't count a report from a reader who is gone, and it has no message id. DIG-a1 dropped the table of message ids because dates were enough for one person; for counting everyone they aren't.
- Decided (Claude): message ids are kept 32 days: the 30 the count looks back, plus 2 for a message that arrives late (Resend tries again for about 28 hours). Shorter would lose reports the count needs: the plan's 3 days covered only Resend's own repeats. Longer adds nothing: an older message isn't counted, so it can't be counted twice, even if somebody sends it again by hand from Resend's dashboard.
- Decided (Claude): a refusal by Resend comes in through `jc_digest_mail`, not a fifth function. A stolen server key could then stop the digest, but never start it again.
- Decided (Claude): nothing lifts a hold by itself, not even 30 quiet days.
- Decided (Claude): speed is measured in a probe, not in the suite, where a limit in seconds would fail at random.

## Outline of DIG-a4, the morning run (for its own contract; only the weekday per reader is agreed, the rest is proposed)
| Subject | Proposed |
|---|---|
| Who is due | Digest On, community switch on, not held. Daily: every morning. Weekly: on the reader's own weekday. Nobody gets two in one morning |
| **The weekday: each reader has their own** (Zeeshan 2026-12-29: "shouldn't we randomly assign the day for the weekly to help spread things out?") | Commons gives it, evenly instead of by chance: the weekday with the fewest weekly readers, in all communities together because they share one Resend account; on a tie the soonest, counting from tomorrow. Given when the address is confirmed, or when a confirmed Daily reader changes to Weekly, so choices never confirmed take no place. The settings screen and the email's footer name it |
| When the day stays or changes | **Weekly, Daily, Weekly:** the same day comes back; while on Daily it isn't counted. **Off, then On:** a new day, because Off forgets everything. So someone who does this can get two weekly emails less than 6 days apart. The plan says at most one in any 6 days, so DIG-a4 settles this in its own contract. A pause, a new address, other sections or another language: the same day |
| What a weekly email covers | The next 7 days from the day it is sent. `digest_content` already counts from that day, so DIG-a2 doesn't change |
| Where the day is stored | A new column, `weekly_day`, on `jc_digest_prefs`, **added by DIG-a4**. Its migration gives every reader already confirmed for Weekly a day, one by one in the order they confirmed, by the same rule. Live has 0 settings today, so a data probe comes first. `jc_digest_confirm`, `jc_digest_save` and `jc_digest_link` must then give a day, and `jc_digest_get` return it; signatures stay |
| When | From 09:00 in the community's time; nothing starts after 12:00. If a weekly reader's morning failed, they get it the next morning, once; their own day stays the same. If that fails too, or everyone is still held, they wait for their next own day. So weekly emails are at least 6 days apart |
| The moment of the last daily email | Stored 5 minutes before the build began, and only when that reader's email is confirmed sent. Something saved in those minutes **may appear in two dailies**: better twice than never. A failed build or send doesn't move it, so the next email catches up |
| A run | One at a time. Start, hand over readers in small lots, confirm each, send, confirm sent, empty, finish. The next can't start until everything of the last one is emptied at Resend |
| Failures | A digest that can't be built or handed over: that reader gets nothing that day and is counted. Never yesterday's content |
| Off, paused or held during a run | Asked again at every step; the last time just before sending |
| Slow start | Its reason changes: not one crowded weekly morning, but a new sending address with no reputation, and Daily readers who come every morning. So a limit on emails **per morning**, Daily and that day's Weekly together: 20 for two weeks, 40 for a week, 80 for a week, then none. 20 a morning is room for 140 weekly readers, or 20 daily ones. Readers come in by the order they confirmed, each as soon as every morning they need has room; someone in stays in. A hold stops the steps. A reader who has to wait is told so on the settings screen |
| Address changed during hand-over | The run notes the time, from the database's clock and a few seconds early, before it reads the reader's address, never after the call to Resend, and passes it to `digest_contact_save`; a confirmation after it puts the contact on the list to delete |
| Resend answers with an id in an unexpected form | `digest_contact_save` refuses it (`BAD_ID`), so Commons has no record of that contact: the run reports it as a failure. The weekly list doesn't find it either: one such id makes `jc_digest_contacts_seen` refuse the whole list, so DIG-b leaves such ids out and tells the owner |
| Commons knows a contact that Resend no longer has | "Not found" at hand-over means: make a new one and store its id. Deletions and hand-overs never run at the same time |
| Two locks | The run checks the hold at every step, not only the switch: the server key can turn a community's switch on (checked on live 2026-12-29), but can't lift the hold |
| Counts | Emails sent, per community and day; then bounces hold everyone from 3 and at least 3% |

## Left for DIG-b
| What |
|---|
| The function that talks to Resend, and its timer: runs, and deletions within minutes on any day, not only in the morning |
| **Telling the owner, by phone notification, not through Resend:** if Resend has closed the account, an email about it wouldn't arrive. Needs a notification kind for the owner only |
| Resend's messages go to `jc_digest_mail`, never straight to `jc_digest_event`; only messages about the digest and its codes, not the feedback or alert emails. When Resend answers one of our own calls with 401 or 403, the function reports `refused` there |
| When `jc_digest_mail` answers `"counted": false`, or fails: answer Resend with an error, so it sends the message again. Check the message's id before calling: a missing or malformed one can never be counted. One that still isn't counted must reach the owner |
| Tell the owner about many alarms in one message, not one each |
| "Is anything waiting" is asked with the same rule as the list (`digest_contact_wanted`), not from when a contact was first seen waiting |
| After the server key is changed, give Commons the full list of contacts at once: a stolen key could have emptied the list to delete |
| Once a week, and only between runs, give Commons the full list of contacts (`jc_digest_contacts_seen`) |
| The restore steps: hold everyone first, then compare with Resend's list of unsubscribed readers before lifting |
| The footer names the reader's weekday: "It comes on Tuesday mornings" |
| For DIG-c: the hold and the alarms in App Health, with a button for the owner to stop and resume; the settings screen shows the weekday once the address is confirmed |

## To check at Resend (not recorded as checked in the plan)
"Read" is from Resend's public pages on 2026-12-29, not tested. Nothing in this contract depends on an unanswered line. All of it is settled in DIG-b with our own addresses, after Zeeshan's go.

| Question | Known so far |
|---|---|
| Can a contact be deleted by its id alone? | Read: yes, by id or address ([page](https://resend.com/docs/api-reference/contacts/delete-contact)) |
| What does deleting one that is already gone answer? | Not described there. "Not found" is treated as deleted |
| Does creating a contact answer with its id? What if the address already has one? | Read: it answers with an id ([page](https://resend.com/docs/api-reference/contacts/create-contact)). A second one for the same address: not described. Row 5 covers the same id and a new one |
| Can all contacts be listed? | Read: yes, 100 at a time ([page](https://resend.com/docs/api-reference/contacts/list-contacts)) |
| Does each spam report and bounce have an id of its own? | Read: both carry the email's id ([report](https://resend.com/docs/webhooks/emails/complained), [bounce](https://resend.com/docs/webhooks/emails/bounced)). Whether a repeated message keeps its own id: to check |
| Does deleting a contact also delete its past emails there, or lift a block on the address? | Not described in the pages read |
| Does deleting a contact while a Broadcast is being sent stop that reader's email? | Not described; the same question as in `DIG-a1-contract.md` |
