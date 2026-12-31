# DIG-b4: contract: the sender
Status: agreed; the intent check passed on 2026-12-31 (blob `2ea41ccc`, again `8f15a411`). **b4a is live since 2026-12-31 and merged (zgauba/commons#283)**, off and on hold, see `docs/qa/dig-b4a-review-2026-12-31.md`; only row 26 is open, for the first ordinary notification. **b4b is built, not live** (`docs/qa/dig-b4b-review-2026-12-31.md`); its rows passed an intent check of their own before any code (blob `9bf5b6bc`). **Rows 16 and 20 and four lines of the text were changed after its reviews (Re-agreed 21 to 25).** The intent check of that version (blob `b5aa9cf6`) answered FIX, on wording: corrected here (rows 16, 19 and 20, the longest times text can stay at Resend, the questions at the end), and to be checked again. **Row 19 is not met in full: two gaps, see there.** Zeeshan agreed the same day to the key in b5, the two pull requests and the few seconds in row 19.
Plan: `docs/plans/DIG-b-plan.md`, slice b4 (sections 3, 4, 7) and "What b4 takes over from b3". It builds the program that deletes contacts, does the morning's run and compares the lists with Resend every day. **It goes live unable to send a digest: the digest stays off in every community, the hold set by hand stays, nobody is a reader, and no key goes into Vault until b5.**

Zeeshan's words:
- 2026-12-31: asked "Shall I start round 2 with these three lanes, and write Daily or Weekly into the digest's sign-up plan? I recommend yes to both.", they answered "Yes". The lane was described as "Digest b4: the program that sends the digest. It stays off and on hold."
- 2026-12-31, question box: "may the new sending key at Resend wait until b5…? The plan you agreed to has you create it in b4… If it waits, we also learn some details of how Resend really behaves in b5 instead of b4." Answer: "Wait for b5 (Recommended)".
- 2026-12-31, after being told of the key, the two pull requests and the few seconds in which someone who turns the digest off may still get that morning's email: "Agree with digest plan".
- 2026-12-31, asked by the coordinator whether they accept the six changed rules (rows 2, 6, 7, 8, 12, 13) and b4a's live step: "Accept".
- Standing: no digest goes to anyone until they have seen one.

How sure: **[V]** read in Resend's or Supabase's public docs on 2026-12-31, or seen in b1's own test (then it says b1). **[I]** worked out. **[T]** not known until tried with the real Resend.

## Words used below
| Word | Means |
|---|---|
| Key | The full-access key at Resend, in Supabase Vault as `jc_resend_digest_key`. Not there today |
| Switch | `digest_on` of a community. Off everywhere today |
| Hold | Stops the digest for everyone. Set by hand since DIG-a3 |
| Contact | A reader's entry at Resend: address, and on a morning the text of their email |
| List | A "segment" at Resend. A run makes two, English and Arabic |
| Broadcast | One send to one list. One serves Daily and Weekly readers alike |
| Start | One call of `jc-email-send`. It lives 150 seconds at most ([V] [limits](https://supabase.com/docs/guides/functions/limits)) |
| Lease | "I'm at work", for 3 minutes, held in the database. Only its holder deletes, runs or compares |
| Daily check | Commons reads Resend's full list of contacts and compares. The plan's "weekly pass", daily at first |
| Open run | A morning that isn't finished: handing over, sending or emptying |
| Run mark | The number of the run ("run 12"), written in a contact's last-name field at Resend, in the same call as the text. No email uses that field |
| Stranger | A contact at Resend that Commons doesn't know |

## Two pull requests, not one (agreed 2026-12-31)
The run is the only part that can write to many people at once. It should be reviewed alone, not beside a migration.

| | **b4a: the ground** | **b4b: the run** |
|---|---|---|
| Builds | Lease, waking, deletions, daily check, alarms, places at 950, the push wording, restore steps | Lists, handing over, last check, sending, waiting, emptying |
| Database | Migration `20261231110000`, slice `s93`. Also what b4b needs, so that b4b has none | **None**, looked at again on 2026-12-31. Kept free in case building shows otherwise: `20261231150000` and slice `s97`, after RMV + WFA's (`…130000`, `…140000`, `s95`, `s96`). Then this contract is agreed again first |
| Functions | `jc-email-send` version 2, `jc-push-send` version 9 | `jc-email-send` version 3 |
| Live alone | Safe: with no key nothing is called. With a key it could only send codes, as today, delete contacts and read | Safe: off, held, no key |
| Rows | 1 to 13, 28, 25, 26 | 14 to 24, 29, 27 |

In between, b4a leaves an open run and a due morning alone. The database would call the function for either, as it does for b4b, and the function would find nothing it may do. Neither can exist while everyone is held.

## What the key opens, and what still blocks it
| | Without the key (today) | Key in Vault, all switches off, held | Key in Vault, one switch on, held |
|---|---|---|---|
| The minute job | Calls nothing | Calls nothing, unless a contact waits to be deleted or the daily check is due. With no contacts neither happens | Also for codes |
| **A digest** | Impossible | Impossible: switch and hold | Impossible: hold |
| **A code email** | Impossible | Refused in the database (`DIGEST_OFF`) before a code is made | **Goes out.** The hold set by hand doesn't stop codes (agreed in b3). There is no screen for it before DIG-c, but a signed-in member could call the function directly |
| Deleting contacts at Resend | Impossible | Those Commons has as "to delete": none today | The same, plus the strangers the daily check finds |
| Whoever steals the key | Nothing to steal | Can read 30 days of emails, change the account and send from any of our verified domains ([V] [key types](https://resend.com/docs/dashboard/api-keys/permissions)) | The same |

So for a digest the key is the third lock. **For codes the switch is then the only one.**

**Agreed: the key waits for b5** (Zeeshan 2026-12-31: "Wait for b5 (Recommended)", then "Agree with digest plan"). Nothing in b4 needs it, and "no key" is the strongest form of "can't send": the program isn't even called. Otherwise a key that can do everything would lie unused for weeks. In b5 Zeeshan sits at Resend anyway, because the first real digest to themselves is sent there. The price: what the real Resend does (next table) is learned in b5, not in b4. `DIG-b-plan.md` had the key in b4; it is changed with this correction.

**The safe order in b5:** 1. switches off, hold on, read back · 2. Zeeshan makes the key · 3. it goes into Vault · 4. ten quiet minutes: no call, nothing sent · 5. **K0, which only reads. Not as it should be: stop, no email of any kind** · 6. K1 to K5; K1 and K2 send something and each needs Zeeshan's yes · 7. the first real digest, to Zeeshan alone, also after their yes · 8. K6, the same day.

### First real checks, all in b5
The answers above are not a yes to any email: **the one code email to Zeeshan's own address is asked for on that day.** Run from the Mac with the same files the function uses. So no switch is turned on, no reader is made, and Commons stores no code.

| # | What is sent | What it shows |
|---|---|---|
| K0 | Nothing: Resend is asked about our sending domain | That `news.commons.ae` reads "verified" and that open and click tracking are off (plan, section 7). [V] [Resend's answer](https://resend.com/docs/api-reference/domains/get-domain) has all three, and b1's script already reads them |
| K1 | **One code email with an invented code to Zeeshan's own address** | That Resend answers 404 for an address it doesn't block ([T], its page doesn't say). Anything else means no code would go out. And that the answer carries the daily count at all |
| K2 | One marked code email to Resend's own test address for returned mail, `bounced@resend.dev`. No person gets it | The real shape of the mark in Resend's message ([T]; its page shows `tags` as an object, `kind: code`). One row is stored for 32 days; one alone holds nobody and stops no codes, even if the mark isn't recognised |
| K3 | Nothing: a look-up of an address Resend already holds as blocked | 200 for a blocked address |
| K4 | Nothing: a contact on Resend's test address is made twice, with a different run mark, then deleted and made once more | What Resend answers when an address already has a contact, and whether the last-name field then shows the new mark, also in the full list [T]. **If it doesn't, no leftover contact is ever passed over** (step 9, rule 5): the run stays open instead |
| K5 | Nothing: all 31 values written to that contact and cleared | That the live program can do what b1's script did |
| K6 | **On the day of the real digest,** the only kind of day that can show it: the count is read just before that Broadcast and again after it reads "sent", both between the same two midnights UTC. First with a call that only reads. If such answers don't carry the count [T], a second code email to Zeeshan's own address is needed, **with a yes of its own** | **Whether Resend's daily count includes Broadcasts.** Up by one with no other email in between: it does, and codes stop earlier on a morning with a run. Other emails of those minutes (feedback, alerts) are looked up in Resend's list and taken off. K1 can't show this: there is no Broadcast that day. Resend's price page says Broadcasts don't use up the limit for single emails [V], but not what this number holds |

**Why K0 isn't in b4:** b4 sends nothing, and the settings can change until b5, so the look belongs right before the first email. It needs the key or a sign-in at Resend. Public DNS shows only that the records are there, not what Resend says about them nor the tracking. With the key Claude reads it, and nothing is left for Zeeshan to click. Only if something is wrong do they open [resend.com/domains](https://resend.com/domains), and get the clicks then, from the page as it looks.

### Making the key, click by click (in b5)
From Resend's page [Create an API key](https://resend.com/docs/create-an-api-key) [V]. If a button is named differently by then, the screen wins.
1. Open [resend.com/api-keys](https://resend.com/api-keys) and sign in.
2. Click **Create API Key**.
3. Name: `Commons digest`.
4. Permission: **Full access**. "Sending access" isn't enough: it can only send, so it can't look up a blocked address or touch a contact.
5. Create it, and copy the key. It is shown **once**. Don't paste it into a chat, a note or a file.
6. In a second tab, open [Vault in Supabase](https://supabase.com/dashboard/project/qrpxfssdeeuzmsmlbtbu/integrations/vault/secrets) and add a new secret. Name: `jc_resend_digest_key`. Secret: paste. Save. (The same screen as for the webhook's secret in b2.)
7. Tell Claude "saved". Claude checks that it is there and looks like a key, without reading it out.
8. Copied wrong or lost: at Resend, **More options** beside the key, **Remove API key**, and start again at 2.

**Taking it away again:** Claude deletes the entry in Vault, and from the next minute nothing is called. Then remove the key at Resend.

## The run, step by step
| # | Step | Rules |
|---|---|---|
| 0 | Codes first, as today. Then take the lease. Somebody else has it: stop | Codes never wait for the lease |
| 1 | No open run: delete waiting contacts; the daily check, if due | "Not found" counts as deleted. One that fails doesn't stop the others (row 29). While a run hands over or sends, nothing is deleted from Commons' list; in step 9 it is. The one exception is a reader's own old contact in step 4 (row 16) |
| 2 | Start a run (`jc_digest_run_start`) | Held, off, early, late, already, nobody: stop |
| 3 | Delete lists left over from finished runs. See that the 31 values a contact needs exist. Make the two lists | The free plan has 3 lists and one is Resend's own ([V] b1), so old ones go first |
| 4 | Hand over, 10 at a time, 100 a start: build the email, write it and the run mark to the contact in one call, put the contact on its list, read everything back, report | Any difference on reading back: that reader is left out. An old contact is deleted, and that is reported (`jc_digest_contacts_done`), before a new one for the same person is made: it may get the old id. **A report that fails ends the hand-over of that start.** A start that goes on with a run first counts the contacts Commons may not know (rule 7 below) |
| 5 | Last check (`jc_digest_run_check`), only with enough of the start left for 5 to 7 | The yes comes once |
| 6 | Make the lists equal: take off whoever isn't to get an email, read both lists again, compare **id by id** with those Commons names | Someone missing, or someone still too many: no send, alarm |
| 7 | Look once more that nothing is held or off (`jc_digest_run_open`). "Late" stops nothing here: 12:00 is the limit for step 5. Then per language with readers: make a draft, press Send | **Send is pressed once, and only by the start that did step 5** |
| 8 | Every minute: has Resend sent it? Then report each language | After 60 minutes, or when a hold comes: cancel. "Unknown" only once Resend confirms the cancel; until then it waits, 5 hours at most from the making of the lists |
| 9 | Clear all 31 values on every contact of the run, report. **Readers handed over and never answered: see below.** Delete the two lists | No new run until this is done |

**A hand-over that was never answered (step 9).** Resend may have made a contact with somebody's address and text, and the answer with its id got lost, so Commons doesn't know it exists. So for every reader still marked "not answered":
1. Read Resend's **full list** of contacts to the end. A list that breaks off doesn't count.
2. Hand all ids to Commons (`jc_digest_contacts_seen`). One it doesn't know goes on the list to delete.
3. Delete what is on that list.
4. **Only when no contact that turned up since the run began is still waiting to be deleted** is that reader reported as emptied. If a deletion fails, or an id can't be read, the run stays open and the next start tries again. A failed deletion waits its 10 minutes, and the database answers this question itself, so a contact in that pause isn't overlooked.
5. **A leftover contact is passed over only when it is shown not to be the run's own.** Any doubt keeps the run open, and the owner is told. That it was on Commons' list before the run began doesn't show it: Resend may have given that id again for a contact of this run ([V] b1).
   **What shows it:** its deletion was tried in this very start and failed; it can be read; it carries the run mark of **another** run; and all 31 values are empty. No mark, this run's mark, any text, or not readable is doubt. The mark goes to Resend in the same call as the text, so a contact of this run can't have one without the other ([V] [one call takes both](https://resend.com/docs/api-reference/contacts/create-contact); K4 tries it).
   **The count must fit:** the run finishes only when the database's number of contacts still waiting equals the number passed over in this start. One in its 10-minute pause wasn't looked at, so the numbers differ and the run stays open. A contact passed over isn't reported as failed by the run, so it doesn't fall into that pause; the ordinary deletions take care of it afterwards, and tell the owner after 3 days.
6. **More than 20 strangers,** however many contacts Commons knows. This is stricter than the daily check (row 28): a run loses a few answers at most. The run asks for the number (`jc_digest_strangers`) **before** step 2 and then does neither 2 nor 3 nor 4: none is deleted, the owner is told (`strangers`), and **the run stays open**. The database's number would read 0 here, because strangers aren't on its list yet, so it isn't asked. Each start looks again; once a person has cleared them up at Resend, the run finishes by itself. Until then nobody gets a digest.
7. **The run itself never leaves more than 20.** A start that goes on with a hand-over reads the full list too, **only to count:** it asks for the number of strangers, and changes nothing. Contacts of somebody else don't matter there unless at least one stranger was made in the last 4 hours; then all count. If ten more could pass 20, nobody else is handed over that morning, those who are ready still get theirs, and the owner is told (`count`). The same if the number can't be found out while somebody is ready; with nobody ready the next start tries again. So does a start in which the last check no longer fits, for an hour at most from the making of the lists.

**When the full list is read, and what the limit of 20 stops:** rules 1 to 6 apply only on a morning with a hand-over that was never answered (coordinator, 2026-12-31). Rule 7 applies to a hand-over that takes more than one start.

Before the send such a contact does no harm: it isn't one of the ids Commons names, so step 6 takes it off the lists. The plan deletes it in step 5 already; here it waits for step 9, so that nothing is deleted while sending.

**Two gaps between the last check (step 5) and Send, not closed (row 19).** One run serves every community of a time zone, and after the last check it only looks whether *anything* still allows it to go on.
1. **A whole community is switched off in those seconds while another one in the same time zone stays on:** its readers' emails still go out. While Resend is sending, nothing notices it either.
2. **Someone deletes their account in those seconds:** their email can still go. The few seconds accepted on 2026-12-31 are about a reader's Off, not about a deleted account.

**Closed with a test, or accepted by Zeeshan in their own words: the account deletion before the digest is switched on for residents, the community before the digest is switched on in a second community in the same time zone.** What would close both up to Send: `jc_digest_run_open` leaves whoever isn't wanted any more out of "ready", and the run compares once more just before Send. That is a small migration; the moment of pressing Send itself always stays. Once Resend is sending, one Broadcast holds the readers of both communities: it can only be cancelled for both.

**How long a reader's text can stay at Resend.** Normally from the hand-over until just after the sending, minutes in all. Longer, by the cause:
- The hand-over doesn't get to its end: until 12:00 at the latest, then the last check says no and everything is cleared.
- Resend hasn't finished sending: up to 60 minutes after Send, then it is cancelled, and cleared once Resend confirms that.
- The cancel isn't confirmed, or the list of Broadcasts can't be read: up to 5 hours from the making of the lists.
- The date of the lists can't be read either: until 36 hours after midnight UTC of the run's day.
- **As long as the run stays open, without a limit, until a person has looked:** a contact that can't be cleared, a lost one that can't be deleted, more than 20 strangers, or Resend refuses us or the key is gone. Alarm `strangers` or `refused` the same day, otherwise `run` the next day.

**The alarm `count` needs words of its own before residents get the digest.** It says "the lists didn't match, nothing was sent", but since b4b it also comes when some emails did go out (`DIG-b-plan.md`, b5).

**Changed from the plan: ids, not only a number, in step 6.** With one stranger and one missing the number would be right and the wrong person would get an email.

## What happens when it fails, at each step
"Dies" = the start is cut off at any moment. After at most 3 minutes the lease is free and the next start carries on.

| Step | Fails or dies | Then |
|---|---|---|
| 0 Lease | Two starts at the same second | One gets it. The other sends codes at most |
| 1 Deletion | No answer, 5xx | "Failed": offered again after 10 minutes, without end; alarm after 3 days (a3) |
| 1, 9 | **Resend says "unsubscribed", but passing that on to Commons fails for one contact** | That one is "failed" and not deleted; the next ones go on (row 29) |
| 1 | Deleted at Resend, but the report to Commons is lost | Offered again, "not found", done |
| 1 Daily check | Breaks off halfway through the list | **Nothing is compared:** half a list would look like missing people. Again after an hour; alarm after 3 days |
| 2 Start | Dies straight after | The run is open; the next start goes on with step 3 |
| 3 Lists | The answer is lost | Looked up by name, never made a second time blind. Two with one name: no send |
| 4 Hand over | One reader's call fails | That reader gets nothing today |
| 4 | The answer to `jc_digest_run_give` is lost, or a report fails twice | Those ten get nothing today; the next start goes on |
| 4 | Dies in between | Those given but not answered get nothing today; the rest is handed over |
| 4 | It is 12:00 | Step 5 says no; nobody gets one; step 9 |
| 4 | **A contact was made, its id got lost** | Nobody gets that email. The contact is found through the full list and deleted; until then the run stays open and no new one starts |
| 5 Last check | Commons said yes, the answer is lost | The next start sees "sending" and finds no Broadcast: "failed", nothing sent |
| 6 Lists | They don't match | "Failed" for everyone, alarm `count`, step 9 |
| 7 Draft | The answer is lost, or it dies before Send | The next start finds the draft and deletes it: "failed". A deleted draft can never go, and Resend lets nobody delete one that is on its way ([V] [delete](https://resend.com/docs/api-reference/broadcasts/delete-broadcast)) |
| 7 Send | The answer is lost, or it dies just after | The next start looks up by name: on its way or sent = step 8; still a draft = as above. **Never pressed again** |
| 7 | One language went, the other didn't | Each is reported for itself |
| 8 Wait | No answer from Resend | Asked again each minute |
| 8 | **Cancelling is refused or not answered, or the list of Broadcasts can't be read** | The text stays, asked again each minute. After 5 hours from the making of the lists (their date can't be read either: 36 hours after midnight UTC of the run's day): "unknown", alarm `count`, step 9 |
| 8 | More than 60 minutes, cancelled, two with one name, or a state we don't know | Cancelled; once that is confirmed, "unknown". It may have gone to some, so nobody gets it again: a Weekly reader waits for next week, a Daily reader's next one covers this morning's news again |
| 9 Emptying | One contact fails, the full list breaks off, or a lost contact can't be deleted | Tried again each minute; alarm `run` the next day; **no new run until it is done** |
| 9 | **More than 20 strangers in the full list** | None deleted, alarm `strangers` once a day, the run stays open (rule 6) |
| Any | Resend refuses us (key, limit, domain, closed) | `jc_digest_refused(why)`: everyone held, owner told. A run then goes to step 9 as far as it can |
| Any | "Too many requests" (429), or "locked" (409, new in Resend's docs) | Waits as long as Resend asks, 3 tries |
| Any | The database gives no answer | The start ends; the next one goes on from what is stored |

## Done when
All rows without "live" are proved on the Mac, the rehearsal copy and GitHub. **`run.test.mjs`** is a new file in `tests/email/` that takes over the pretend Resend and the secret search of `codes.test.mjs`. "Stopped at every call" means one loop: the same morning is played again and again, cut off after the 1st, 2nd, 3rd … call until the last.

### b4a: the ground
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Without the key nothing is called,** whatever waits: a code, a contact to delete, a morning with readers due, an open run. With the key, everything off and no contacts, nothing is called either | `s93`, on `s92`'s counter of web calls (J20, J21): each case without the key: 0; with the key and nothing to do: 0 | Pass: `s93` K10, a code, a deletion, the check, a morning and an open run, 0 calls each; K11 with the key and nothing to do |
| 2 | **With the key it is called when there is work, and only then:** a code (as today), an open run, a contact to delete (by the rule the list itself uses, `jc_private.digest_contact_wanted`, not by when it was first noticed), a morning with readers due and no run, the daily check. At most one call a minute from the job, and none for a run or a deletion while the lease is held. Held or before 09:00: no call for a morning. A contact that failed isn't tried again before 10 minutes. **As long as the last start was refused and the hold isn't lifted: once an hour, not every minute.** The latest reason decides, not the first; not for "too many contacts", where deleting is the cure. The first start that isn't refused brings back the usual pace. Codes don't wait for it. **An error in finding out what there is to do** undoes neither the note of a missed code nor `check`. Still 20 jobs | `s93`: each reason alone, 1 call; each just before its time, 0; a contact nobody has noticed yet as waiting (its reader has just turned off): 1; J05 unchanged | Pass: `s93` K11 to K19; `s92` J05 |
| 3 | **One at a time.** The first start gets the lease, the second doesn't. It ends after 3 minutes or when handed back. A start that is late can't hand back somebody else's. Codes go out while another start holds the lease | `s93`: taken twice, 2:59 and 3:01, the wrong number. `run.test.mjs`: two starts at once, each call counted. **Not tested: two real database sessions;** the lock is read from the source, as J52 does | Pass: `s93` K20 to K29; `run.test.mjs` row 3. Two real sessions not tested, as agreed |
| 4 | **Codes work exactly as before,** also when a deletion or the check breaks in the same start | `codes.test.mjs` unchanged and green; one more case: the later part throws, the code has gone out | Pass: `codes.test.mjs`; `run.test.mjs` row 4 |
| 5 | **Deletions:** 100 at a time, never while a run hands over or sends; while it empties, yes (row 21 needs it). Deleted or "not found": off the list. Anything else: stays. By id only, never by address. **Each is looked at just before it is deleted:** an "unsubscribed" mark is passed on to Commons first, also when their community was switched off that day, because the mark goes with the contact | `run.test.mjs`: each answer, answer lost, stopped at every call. `s93`: none to delete at stages handing and sending, all at emptying | Pass: `run.test.mjs` row 5; `s93` K12, K43, K75, K76 |
| 6 | **Off and on again.** Someone turns the digest off and confirms again before the old contact is deleted, or its deletion had failed: the old contact goes first, the new one is made afterwards. **Their community was switched off and on in that minute:** a contact not deleted yet is wanted again and stays; one already deleted at Resend is found gone by the run, which makes a new one (row 16). In all three cases, **although Resend gives it the old id again ([V] b1), it isn't taken for somebody else's** | `s93`: the three cases through the real functions, with the same id coming back. `run.test.mjs`: the order of the calls | Pass for the database's side: `s93` K30 to K38. The order of the calls: b4b, Pass, `morning.test.mjs` row 16 and the probe of row 23 (Re-agreed 2) |
| 7 | **The daily check,** once a day, only when a community is on, Commons has contacts or the last check left strangers at Resend (row 28), never during a run. Contacts Commons doesn't know go on the list to delete. Whoever unsubscribed at Resend is turned off in Commons, but only if the contact is theirs, was made after they last confirmed and before the list was read, so nobody who has just come back is turned off by an old mark. **Also when the contact isn't wanted any more** (their community is off, or they are paused), as in row 5 (Re-agreed 8). Lists come in pages of 100. A list that breaks off is thrown away. **It also looks for two Broadcasts with one name** among those made since it last worked: somebody may have got the same email twice. Only the names our runs use count | `run.test.mjs`: 0, 100, 101 and 250 contacts, broken off on page 2; two Broadcasts with one name, two with different names, two old ones, two alike that aren't ours. `s93`: known, unknown, unsubscribed, unsubscribed on an old contact, given twice | Pass: `run.test.mjs` rows 7; `s93` K59 to K79 |
| 8 | **The owner is told, once each:** Resend's messages are switched off, missing, or one of the four kinds isn't ticked (`webhook`); an id we can't read, which is left out while the rest counts (`ids`); 800 contacts (`readers`); **two Broadcasts with one name (`twice`, new)**; **the check hasn't worked for 3 days (`check`, new)**. **many contacts Commons doesn't know (`strangers`, new, row 28).** `check` **stays silent while the daily check is off by design** (no community on, no contacts, no strangers left). The 3 days start when it becomes due, not at the last time it worked, so switching a community on after weeks doesn't set it off. None holds anyone. None names a person. `check` also works when the function is never reached: the database's own minute job writes it | `run.test.mjs`: each case. `s93`: each alarm once a day, `readers` once in 30 days, `twice` once for each daily check that finds new pairs (Re-agreed 1), also when the day before had one, any other word refused. `check` at 2 days 23 hours: no, at 3 days 1 hour: one; 10 days with everything off and no contacts: none; then a community on: none until 3 days later; off again before that: none | Pass: `run.test.mjs` row 8; `s93` K80 to K98 |
| 9 | **At 950 readers with a place, new ones wait,** as under the slow start, and see "queued". Nobody loses a place | `s93`: 949, 950, one leaves | Pass: `s93` K100 to K105 |
| 10 | **A refusal in any call** (deletion, check, run) holds everyone and says why. "You have reached your contacts quota" is recognised as the contact limit. Someone else's 403 page isn't a refusal | `codes.test.mjs` row 10's table with the two new texts; `run.test.mjs`: a 401 at every call | Pass for deletions and check: both files, row 10. The run: Pass, `morning.test.mjs` row 10, a 401 and a 403 at every call |
| 11 | **What the owner reads:** a report followed by two reports, both not yet told, is "2 spam reports", without "And 1 more to look at". `check` and `twice` have their words in English and Arabic: "the daily check with Resend hasn't worked for 3 days", "a morning's email may have gone out twice"; so has `strangers`: "Resend has many contacts we don't know, none was deleted". Every other notification reads as before | `push.test.mjs`: the pair, the three new kinds, and all 24 earlier tests | Pass: `push.test.mjs`, 26 tests, one of them SMF's |
| 12 | **The restore steps** are in `docs/rehearsals.md`: the key out, then the hold; the two triggers on `auth.users` again; an open run closed; whoever unsubscribed at Resend turned off; **every other reader confirms again, within 7 days, or their choices are dropped**; a new key and the comparison; only then lift. Also: after a change of the server key, one line starts the check at once | The file. `s93`: the one line makes the check due; the SQL of the steps, word for word, with readers of 30 days and the nightly clean-up after it | Pass: the file; `s93` K70 to K73, K78, K120 to K124 |
| 13 | **Nothing else changes.** Only the server key can call the new functions; the new columns can be read by nobody. No signature changes. Of the older functions only those named under "Files" differ. All earlier checks pass, apart from the lists that name functions and tables. Undo puts the structure back line for line, also with a lease and alarms in place. Database, security and code reviews: 0 critical, 0 high | `REHEARSAL PASS` with at least 8,987 checks plus the new ones; fingerprint before and after; undo compared; `docs/qa/dig-b4a-review-<date>.md` | Pass: 9,303 checks, on top of SMF; undo identical; all reviews 0 critical, 0 high; the database reviewer also read the last round (`2cd7974f`) |
| 28 | **A brake on deleting strangers** (new, Re-agreed 5). More than 20 contacts at Resend that Commons doesn't know, and more than those it knows: none goes on the list to delete, the owner is told (`strangers`). Marks of known contacts still count, and the check counts as done. **As long as the last check left some there, it stays on,** also with every community off and no contact in Commons. 20 or fewer, or fewer than the known ones, are deleted as before, so a contact whose id was lost is always cleaned up | `run.test.mjs`: 20, 21, as many as known, one more. `s93`: the count, which changes nothing; all off with strangers left: still due; none left: off. **b4b:** its run meets more than 20 strangers (row 21) | Pass for b4a: `run.test.mjs` row 7; `s93` K69b, K77, K79. The run: Pass, row 21 |

### b4b: the run
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 14 | **Everyone gets their own text and nobody else's.** Address, contact and text of a reader come from one row and go out in one piece of work. 50 readers, answers in any order: at the end each contact holds exactly the email built for that address | `run.test.mjs`: 50 different readers, answers shuffled; every value on every contact compared with `build()` | Pass: `morning.test.mjs` row 14, 50 readers, three orders, every value compared. The b4b tests are in `morning`, `stops`, `failures` and `run.test.mjs`, not in one file |
| 15 | **Read back before it counts.** One value or the run mark missing, old or changed: that reader gets nothing today, the others do. A value not used today is cleared, not left out: Resend ignores empty text and would leave yesterday's standing ([V] b1) | `run.test.mjs`: a long email yesterday, a short one today; one value altered, one that kept its old text | Pass: `morning.test.mjs` row 15 |
| 16 | **Every kind of contact:** known; known but gone at Resend; none known; none known but one is there; there and unsubscribed. The last two: the old one is deleted and a new one made, **in that order, and the deletion is reported to Commons in between** (from row 6). **One exception: Commons knew a contact for that reader, made since the reader confirmed, it is gone at Resend, and the one there is unsubscribed.** Then the mark counts as their wish: passed on to Commons, the marked contact deleted, no new one, no email. A known, wanted contact that is unsubscribed: that is the person's own wish, passed on to Commons, no email. **No call ever contains an address change, an "unsubscribed" value or an unblocking** | `run.test.mjs`: the five cases; every call of every test is looked through for the three | Pass: `morning.test.mjs` row 16; the exception: `failures.test.mjs` "Commons knew a contact", with the day after, and the probe on the real database. Every call of every test is looked through |
| 17 | **Only those Commons names, right before the send.** Both lists are compared id by id. A stranger is taken off; one stranger and one missing at once doesn't pass; somebody missing stops the send. Then: nothing sent, "failed", alarm `count` | `run.test.mjs`: too many, too few, swapped, in the wrong language | Pass: `morning.test.mjs` row 17; `failures.test.mjs`, one named twice |
| 18 | **At most one email per reader and morning, wherever it stops.** Send is pressed at most once per language, only by the start that did the last check, never by a later one. No later start calls something "failed" that may still go out | `run.test.mjs`: stopped at every call, and with the answer lost at every call, then carried on until the run is finished. Each time: the emails counted per reader (0 or 1), and what Commons recorded compared with what Resend did | Pass: `stops.test.mjs`, three ways at every call, and 600 mornings with two faults |
| 19 | **A stop is a stop.** A hold, the switch, or a reader's Off before step 5: no email. A hold or switch between step 5 and Send: nothing is sent. While Resend is sending: cancelled, "unknown". **Off by one reader between step 5 and Send, a few seconds: that email can still go.** DIG-a4 left this open for DIG-b. It is accepted here: Zeeshan was told on 2026-12-31 and answered "Agree with digest plan" | `run.test.mjs`: each stop before every step. `s88` unchanged | **Not met in full.** Met: a hold, the switch with one community on (or all switched off), and a reader's Off before step 5: `morning.test.mjs` row 19, each stop before every call. **NOT met, 1: a whole community switched off after the last check, or while Resend is sending, while another in the same time zone stays on; its emails still go out. NOT met, 2: someone who deletes their account in those seconds; their email can still go.** **Closed with a test, or accepted by Zeeshan in their own words: the account deletion before the digest is switched on for residents, the community before the digest is switched on in a second community in the same time zone.** See "Two gaps" under step 9 |
| 20 | **Waiting:** sent = reported for Daily and Weekly in that language. 60 minutes: cancelled, and "unknown" once Resend confirms the cancel. **Refused or not answered: it waits, and no text is cleared,** up to 5 hours from the making of the lists, or, if their date can't be read, until 36 hours after midnight UTC of the run's day; then "unknown", and the owner is told. Only one language with readers: only one Broadcast | `run.test.mjs`: 1, 59 and 61 minutes, each state in Resend's docs, one unknown, two with one name | Pass: `morning.test.mjs` row 20; the refused cancel, the 5 hours and the 36 hours: `failures.test.mjs` M-c, M-d |
| 21 | **Emptied afterwards, always:** also after a failed run, a hold and a refusal once that is lifted. All 31 values cleared on every contact of the run, both lists deleted. **A contact made at Resend whose answer was lost is found through the full list and deleted, and only then is its reader reported as emptied and the run finished.** **A leftover contact is passed over only when it is shown not to be the run's own; any doubt keeps the run open and the owner is told** (step 9, rule 5). **More than 20 strangers never finish a run** (rule 6). Nothing new starts until then | `run.test.mjs`: at the end of every test in the file no contact holds any text and no list is left, or the run is still open. **The lost contact:** made, answer lost; then also with the full list broken off, its deletion failing once and tried again after 10 minutes, and an id that can't be read. Each time: the run isn't finished while that contact exists at Resend. **Strangers:** 20: deleted, the run finishes; 21, also with 1,000 known ones: none deleted, `jc_digest_contacts_seen` not called, the run open though the database's number would read 0, the owner told once a day; then cleared up by hand: the run finishes. **The test "a leftover contact: passed over only when shown not to be the run's own"**, both ways, each with a contact that can never be deleted: another run's mark and no text, the run finishes; this run's mark, no mark, another run's mark but text on it, not readable, or an older id that Resend has given again: the run stays open and the owner is told. Also two leftovers, one of them in its pause: open. `s93` (built in b4a): the database's answer "still waiting to be deleted since the run began", also in the 10 minutes after a failure. Row 23's morning has one such reader | Pass: `morning.test.mjs`, the four tests of row 21; `failures.test.mjs` H1 and M-d |
| 22 | **It fits.** Time for 20, 100 and 1,000 readers, calls per second (at most 8) and computing time per start are measured and written here. Target: under 1 second for 100 readers on the Mac, because a start gets 2 ([V] limits); otherwise fewer readers a start. The real number shows only live [T]. Deletions count two calls each: 100 take at least 25 seconds. **The cost of doing nothing:** `digest_work()` each minute with 1,000 contacts takes under 200 ms, otherwise it is made cheaper first (a migration, so agreed again). **A run that stays open** makes one call of the function a minute, with 10 pages of the full list for 1,000 contacts; it lets go of the lease each time, and codes still go out | A measuring script, run by hand as in a3; the calls per second in `run.test.mjs`, also for a run that stays open; `digest_work()` timed on the copy | Idle cost: **59 ms on average**, 1,000 contacts, all wanted, timed 12 times on the copy, 2026-12-31. That is 0.1% of the time, so no migration. **Pass on the Mac** (2026-12-31, `measure.mjs`): 20 readers 97 calls, 2 starts, 6 ms; 100 readers 420 calls, 3 starts, 31 ms; 1,000 readers 4,111 calls, 13 starts, 14 minutes, 50 ms at most in one start; 8 calls a second. A run that stays open: `morning.test.mjs` row 22. The real number shows only live |
| 23 | **One whole morning with the real database:** the real `run.ts` against the real functions on the rehearsal copy, only Resend is pretended. 45 readers in two communities, both languages, Daily and Weekly, one of each kind in row 16 and one hand-over never answered. One reader had turned off and on: their old contact is deleted before the new one is made, with the old id coming back (from row 6). The day after: nobody twice | A probe on the copy, like those in `tests/sql/probes/`, run by hand; output in the review. It keeps the pretend database in `run.test.mjs` honest | Pass: `MORNING PASS`, 2026-12-31, output in the review file |
| 24 | **Nothing readable stays behind.** No address, code, key, text or answer from Resend in a log or an error, only the name of the step. Lists and Broadcasts are named by run number and language. All earlier email tests pass. Security and code reviews: 0 critical, 0 high | Everything said in every test is searched, as in `codes.test.mjs`; `email-tests.yml` green; `docs/qa/dig-b4b-review-<date>.md` | Everything said is searched in every start: Pass. Reviews, after four rounds: 0 critical, 0 high open. `email-tests.yml` on GitHub green on `68b539dd` (#285), 2026-12-31: Pass |
| 29 | **One failing contact doesn't block the others** (new, from b4a's code review). Passing one contact's "unsubscribed" on to Commons fails, twice: that contact is reported as failed and **not** deleted, all others in the start are done, and the check or the run goes on. It is tried again after 10 minutes, and the owner hears after 3 days, as with any other failed deletion. Only that call is passed over: a refusal or no time left ends the start as before | `run.test.mjs`: the first, a middle and the last of 5 fail; all 5 fail; each time what was deleted, what was reported and that the mark is still at Resend. Its present test, "not deleted if that fails", stays | Pass: `run.test.mjs` row 29; the run: `morning.test.mjs` row 21, "that can't be passed on" |

### Live, before each merge (one lane at a time, by the coordinator)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 25 | **b4a is live and nothing moved.** 108 migrations = 108 files, still 20 jobs. **Digest off everywhere, one hold set by hand, 0 readers, 0 contacts, no key in Vault,** before and after | `compare_live.sh` before (with `--without`) and after; counts read twice; one canary run green | Pass, 2026-12-31 (review file, "Live step") |
| 26 | **Both functions of b4a answer:** `jc-email-send` and `jc-push-send` refuse a call without the single-use number (403), and are read back file by file. After ten minutes: the minute job ran without an error and made **0** web calls to `jc-email-send`. The next ordinary notification reads "sent" | The refusals, the read-back, the job log, the queue | Pass, 2026-12-31: the first ordinary notification after 03:27:02 UTC went out at 05:36:04 UTC without an error (review file of b4b, "Live step") |
| 27 | **b4b is live and still can't send:** `jc-email-send` version 3, read back, 403 without the number, 0 web calls in ten minutes, the same five counts as in row 25. No migration: their number is the same before and after | The same | Pass, 2026-12-31: version 3, deployed 06:15 UTC; review file, "Live step" |

## What is kept, and for how long
| What | Where | Until |
|---|---|---|
| The lease: a random number and a time | One row in `jc_digest_watch` | Overwritten by the next start |
| When the daily check was last tried, last began and ended well, and since when it is due; how many strangers it left; why Resend last refused a start | The same row | Overwritten daily |
| Alarms `webhook`, `ids`, `readers`, `count`, `check`, `twice`, `strangers`: the word and the time, no person | `jc_digest_alarms` | 12 months, as today |
| **At Resend, on a run's mornings:** each reader's address and that morning's email, on their contact, with the number of the run | Resend | **The text: normally cleared just after sending.** Up to 5 hours from the making of the lists when something goes wrong, the longest when a cancel isn't confirmed; until 36 hours after midnight UTC of the run's day when the lists' date can't be read; and as long as a run stays open, until a person has looked. The number stays until the next run or until the contact is deleted; the contact is deleted within minutes after Off [I]; the sent email stays 30 days, as in `LAUNCH-legal-help.md` P3 |

Commons stores no text of an email and no address in addition.

## For b4b: what b4a taught us
Every point of that list in `DIG-b4-go-live.md`, and where it went.

| Point | Now in |
|---|---|
| "Late" isn't a reason to stop while sending | Step 7, row 19 |
| Strangers show only in the full list, so the run reads it before it asks | Step 9, rules 1 and 2, row 21 |
| Report a deletion before a new contact for the same person | Step 4, row 16 |
| K6 begins just before the first real digest | Not b4b: b5 |
| "Deleted, then made" is shown here | Rows 16 and 23 |
| More than 20 strangers must not finish a run | Step 9, rule 6, row 21 |
| A leftover that can never be deleted | Step 9, rule 5, row 21 |
| Idle cost | Row 22, measured |
| Two calls for each deletion | Row 22 |
| One failed unsubscribe must not block the others | Row 29 |

## Every duty handed to b4, and its row
| From | Duty | Row |
|---|---|---|
| Plan, section 4 | One program at a time · deletions · run · speed | 3 · 5 · 14 to 21 · 22 |
| b3 | The run in the same function and job; codes unchanged | 2, 4 |
| b3 | The key after b4's own checks | b5 (agreed 2026-12-31) |
| b3 | First real checks: 404, 200, the tag's shape | b5: K1, K3, K2 |
| b3 | Whether the daily count includes Broadcasts | b5: K6 |
| Plan, section 7 | `news.commons.ae` verified, tracking off, "again for b4" | b5: K0, before the first email |
| Plan, section 11 | Two Broadcasts with one name: looked for in the regular check | 7, 8 |
| b3 | Refusals through `jc_digest_refused` | 10 |
| b3 | Alarms `count`, `webhook`, `ids`, `readers` | 8, 17 |
| b3 review | The wording "2 spam reports. And 1 more" | 11 |
| b2 | An unsubscribed contact is deleted before that person gets one again; the check runs daily | 16, 7 |
| a3 | Deletions within minutes on any day; "is anything waiting" by the list's own rule; full list after a key change; restore steps | 5, 2, 7 and 12, 12 |
| a4, "Left for DIG-b" | A hand-over never answered, for a reader Commons has no id for: full list first, the stranger found and deleted, then that reader confirmed emptied | 21, 23 |
| a4, premortem | Off while Resend is sending: left open for DIG-b | 19 |
| a4 and its reviews | Deletions and hand-overs never together; never an address change; an id only for its own reader; own old id | 5, 16, 14, 6 |
| Plan, section 10 | Owner told at 800; places stop at 950 | 8, 9 |

## Re-agreed
**All by the coordinator on 2026-12-31, after b4a's three reviews. Not by Zeeshan,** except that they accepted rows 2, 6, 7, 8, 12 and 13 as changed the same day ("Accept"). **17 to 20 were proposed by the build lane for b4b and passed the intent check with it;** none of the four is weaker. **21 to 25 are the coordinator's decision of 2026-12-31, after b4b's reviews, not Zeeshan's.** The intent check asked for clearer words; 21 to 25 decide the same as before, 22 and 25 now name every limit.

| # | Row | Now |
|---|---|---|
| 1 | 8 | `twice` comes once for each daily check that finds new pairs, not for each pair: the alarm names no run, so a second one would say the same again |
| 2 | 6 | The order "deleted, then made" is shown in b4b (rows 16 and 23), because b4a makes nothing at Resend. A community switched off and on within the minute: a contact not deleted yet is wanted again and stays |
| 3 | 13 | `jc_digest_get` also gets a new body, same signature and grants: "queued" at 950 places (row 9). After the reviews `jc_digest_contacts_seen` too: it notes when a contact to delete was last shown (row 21) |
| 4 | 4 | Two tests of `codes.test.mjs` change: the list of files each file imports, and the table of refusals. All about codes themselves stay as they were |
| 5 | 28 | The brake |
| 6 | 12 | After a restore every reader confirms again, within 7 days |
| 7 | 5, 2 | A contact is looked at before it is deleted. After a refusal once an hour |
| 8 | 7 | An unsubscribe at Resend also counts on a contact that isn't wanted any more, as row 5 has it. So the mark of a **paused** reader removes their settings, spam report included; to come back they need a new code |
| 9 | 2, 28 | The latest refusal decides the pace. The daily check stays on while strangers are left at Resend |
| 10 | 8, 11, 28 | A word of its own for the brake, `strangers` instead of `count`: "nothing was sent" would have hidden that contacts were left. Confirmed by the coordinator |
| 11 | 21 | Step 9 has a rule 5: a leftover contact is passed over only when it is shown not to be the run's own; any doubt keeps the run open and the owner is told. A named test in b4b shows both. More than 20 strangers keep it open too |
| 12 | 2 | An error in finding out what there is to do undoes neither the note of a missed code nor `check`, and codes don't depend on it |
| 13 | 22 | The cost of doing nothing, `digest_work()` each minute with 1,000 contacts, is measured too |
| 14 | "In between", 2 | The database would call the function for an open run or a due morning already with b4a. The function leaves both alone. The contract first said that no call is made |
| 15 | #25 | 2026-12-31: 108 migrations = 108 files instead of 107, because the join-request change (SMF, `20261231120000`) went live first |
| 16 | #13 | 2026-12-31: `jc_digest_refused` also gets a new body, same signature and grants: it notes the latest reason (Re-agreed 9). So six older functions change instead of the three first named: `digest_wake`, `digest_minute`, `digest_let_in`, and `jc_digest_get`, `jc_digest_contacts_seen` (Re-agreed 3), `jc_digest_refused` |
| 17 | 21 | Not weaker: says what "shown not to be the run's own" means (run mark of another run, no text, readable, deletion tried in this start, and the count fits). Before, no way to show it was named, and the run would have had to guess or never finish |
| 18 | 21 | Not weaker: with more than 20 strangers the run neither deletes nor asks the database's number (which would read 0), and tells the owner by `strangers`. The limit is 20 whatever Commons knows, as rule 5 said; only the daily check also weighs the known ones |
| 19 | 15, 22 | Stricter: the run mark is read back too; the idle cost has a limit, 200 ms, and is measured |
| 20 | 29 | New |
| 21 | 16 | 2026-12-31, coordinator. An exception: Commons knew a contact made since the reader confirmed, it is gone at Resend, and another is there unsubscribed. That mark may be newer than their yes, so it is their wish: they are turned off and get nothing. Before, it would have been deleted and made anew, and they would have been written to again. For a reader Commons knows no contact for, nothing changes: there the mark is older than their yes. Price: if the mark was an old one after all, they have to turn the digest on again |
| 22 | 20 | 2026-12-31, coordinator. "Unknown" only once the cancel is confirmed; refused or unanswered, it waits up to 5 hours. Before, a refused cancel counted as done, and text was cleared while emails could still go out. Price: text can stay at Resend for up to 5 hours from the making of the lists instead of one hour after Send; until 36 hours after midnight UTC of the run's day when the lists' date can't be read; and, as before, as long as a run stays open, until a person has looked. No new run starts meanwhile |
| 23 | Step 4 | 2026-12-31, coordinator. Ten readers at a time instead of 50, still 100 a start: one lost answer costs ten readers their email, not fifty |
| 24 | Step 9, 21 | 2026-12-31, coordinator. Rule 7 is new: a start that goes on with a hand-over reads the full list, only to count, so that the run can't leave more than 20 contacts of its own and never finish. Rules 1 to 6 and the narrow reading of rows 21 and 29 stay |
| 25 | Failure table, step 8 | 2026-12-31, coordinator. As 22, and the same limits when the list of Broadcasts can't be read: 5 hours from the making of the lists, or 36 hours after midnight UTC of the run's day when their date can't be read |
| 26 | #27 | 2026-12-31, coordinator. Stricter: "No migration: their number is the same before and after" was added to the row when b4b turned out to need none. The evaluator found it had no line here |

## What is not in b4
- The key, K0 to K6, and the first real digest, to Zeeshan alone (b5).
- Lifting the hold, switching a community on, a reader (DIG-d, each with Zeeshan's yes).
- Screens, "Resend last accepted an email" in App Health, buttons to stop and resume, the box at sign-up (DIG-c).
- The mail app's own Unsubscribe button with a real email (DIG-d).
- Help, Privacy Policy, Terms: only listed.
- A paid plan above 1,000 contacts.

## Decided (Claude), open to correction
- Decided (Claude): the lease lives in the database, not in Resend or the function, because a dead function can't hand anything back.
- Decided (Claude): compared by id, not by number (step 6). This needs one new answer from the database: who is ready, per language.
- Decided (Claude): a morning's run is noticed through the note the watch makes every 10 minutes (b3), not by working out every minute who is due. So a run starts by about 09:10.
- Decided (Claude): "unknown" counts as sent, as agreed in a4. One missed email is better than two.
- Decided (Claude): one Broadcast per language for Daily and Weekly together. They have the same subject and sender, and it halves what can go wrong.
- Decided (Claude): a new alarm, `check`. Without it the daily check could stop for good and nobody would hear. `jc-push-send` is deployed anyway because of row 11.
- Decided (Claude): two Broadcasts with one name get an alarm of their own, `twice`. "The lists didn't match, nothing was sent" would say the opposite of what happened. It holds nobody: by then the emails are out.
- Decided (Claude): lists at Resend are always asked for in pages of 100, because from 9 March 2027 Resend returns 100 instead of everything ([V]). Code that relied on "all" would miss readers from then on.
- Decided (Claude): the run mark is a number in the last-name field, not a 32nd value: the full list shows that field ([V] [list](https://resend.com/docs/api-reference/contacts/list-contacts)), and b1's 31 values stay as tested. It says nothing about the person.
- Decided (Claude): **better a run that stays open than a text left behind.** Price: while it is open nobody gets a digest, and a person has to look. The owner hears the next day (`run`), for strangers the same day.
- Decided (Claude): **the daily check stays off while no community is on, Commons has no contacts and the last check left no strangers at Resend.** Otherwise its first act would be to delete contacts at Resend that Commons doesn't know, among them the test address that b2 left marked unsubscribed for DIG-d. The first reader or contact, so b5, turns it on: before that, note down that address or accept its deletion.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| The run's rules: who, when, twice, late, emptied | `jc_digest_run_*` (a4) | REUSE, unchanged |
| Deletion list and strangers | `jc_digest_contacts_*` (a3) | REUSE. `jc_digest_contacts_seen` EXTENDED: it notes when a contact to delete was last shown. The others unchanged |
| Calling Resend, waiting, refusals | `call`, `tried`, `refusal` in `codes.ts` (b3) | EXTEND: moved to a file of its own, two texts and one 409 more |
| The email and its pieces | `digest.ts` (b1) | REUSE, unchanged |
| Order of calls at Resend | `tests/email/send.mjs` (b1) | Pattern only; it stays a hand tool |
| Waking and the single-use number | `digest_wake`, `digest_minute` (b3) | EXTEND: more reasons |
| Morning with readers due | `jc_digest_mornings`, the watch (b3) | REUSE |
| Lease | `jc_push_claim` marks single notifications as taken; nothing holds a whole program | NEW, one row |

## Files
**b4a, new:** `supabase/commons/migrations/20261231110000_digb4_sender.sql` · `tests/sql/rollback/20261231110000_digb4_sender.down.sql` · `tests/sql/s93_digb4_sender.test.sql` · `supabase/commons/functions/jc-email-send/resend.ts` (calling Resend) and `contacts.ts` (deletions, daily check) · `tests/email/run.test.mjs` · `docs/plans/DIG-b4-go-live.md` · `docs/qa/dig-b4a-review-<date>.md`

**b4a, changed:** `jc-email-send/index.ts`, `codes.ts` · `jc-push-send/push.ts` · `tests/email/codes.test.mjs` · `tests/push/push.test.mjs` · `docs/rehearsals.md` · `docs/plans/DIG-b-plan.md` (status, the key, ids instead of a number)

**In the database, as built:**
- New, server key only: `jc_digest_work_take()` (gives the lease and what there is to do), `jc_digest_work_done(lease)`, `jc_digest_run_open(run)` (stage, day, may it still go, who is ready per language, how many contacts that turned up since it began still wait to be deleted), `jc_digest_alarm(what)` (only the six words the program writes), `jc_digest_checked(when read, unsubscribed ids, strangers left)`, `jc_digest_unsubscribed(ids)` (the same for contacts about to be deleted), `jc_digest_strangers(ids)` (how many Commons doesn't know)
- For nobody: `jc_private.digest_places`, `digest_check_on`, `digest_work`, `digest_check_now` (by hand), `digest_unsubscribe`
- New columns on `jc_digest_watch`, and `jc_digest_contacts.seen_at`; three more words allowed in `jc_digest_alarms`
- New bodies, same signatures: `jc_private.digest_wake` (reasons), `jc_private.digest_minute` (`check`), `jc_private.digest_let_in` (950), `jc_digest_get` ("queued" at 950), `jc_digest_contacts_seen` (`seen_at`), `jc_digest_refused` (the latest reason)

**b4b, new:** `jc-email-send/run.ts` · a measuring script and a probe (rows 22, 23) · `docs/qa/dig-b4b-review-<date>.md`
**b4b, changed:** `jc-email-send/index.ts`, `contacts.ts` (row 29, and handing an open run or a due morning to `run.ts`), `resend.ts` only if both need the same helper · `tests/email/run.test.mjs`, `codes.test.mjs` (only its list of which file imports which) · `docs/plans/DIG-b4-go-live.md` · `docs/plans/DIG-b-plan.md` (status)
**b4b, not touched:** any migration, `jc-push-send`, `MIN_CHECKS`, every SQL slice

**Through `docs/plans/DIG-b4-shared-changes.md` only:** `docs/architecture.md`, `docs/plans/ROADMAP.md`, `docs/plans/LAUNCH-legal-help.md`, `docs/plans/PARALLEL-lanes.md`, `MIN_CHECKS` in `tests/sql/copy/run.sh`, the two lists in `s85` (how many digest functions, who may call each), the columns of a contact in two checks of `s87`, and one line of preparation in `s92`: its test communities are switched on, so the daily check would be due and add a web call to its counts. `00_grants`, `s86` and `s88` need no change; the rehearsal shows it. The rehearsal needs these lines, so they go onto b4a's branch when it is built.

**Not touched, because lane SMF replaces them** (`20261231120000`, slice `s94`): `jc_private.jc_invite_accept_core`, `jc_admin_invite_decide`, `jc_home_vacated`. SMF went live first, on 2026-12-31, and is merged into this branch. This migration keeps its lower number: see the review file.

Nothing under `commons/`, no gate file, no browser test. Screens to match: no screen changes.
Tier: data. Cost: none ([V] [pricing](https://resend.com/pricing): Broadcasts don't count against the limit for single emails). Function calls: 0 now; on a morning with 1,000 readers about 30 [I].

## What must be applied live
| Order | b4a | b4b |
|---|---|---|
| 1 | Compare; the five counts of row 25; stop if an untold alarm is waiting | The five counts |
| 2 | `jc-push-send` (it must know `check`, `twice` and `strangers` before the database can write them), `verify_jwt` off | |
| 3 | Migration `20261231110000` | |
| 4 | `jc-email-send` version 2, `verify_jwt` off. The old one works with the new database: it only sends codes | `jc-email-send` version 3 |
| 5 | Rows 25 and 26, then the merge | Row 27, then the merge |

**Undo.** Fastest, for both: take the key out of Vault, if one is there; nothing is called from the next minute. b4b: deploy version 2 again. b4a, in this order: `jc-email-send` from `main` at `e5a1bc34`, the undo file, `jc-push-send` from the same commit. If a run is open: hold first, let it empty, then go back, otherwise text stays on contacts at Resend. Nobody is a reader today, so nobody notices.

## Premortem: three months on, this went wrong
| Mode | What happened | Prevented by |
|---|---|---|
| 1 Wrong data | A neighbour got another's email | One row, one piece of work (14); read back (15); ids compared (17) |
| 1 | Yesterday's lines were in today's email | All 31 values written or cleared (15); emptied before anything new (21) |
| 1 | A lost contact with somebody's text lay at Resend for months | Found, deleted, and only then is the run finished (21) |
| 2 | One contact that can't be deleted stopped every digest for good | Passed over once shown to be another run's (21); otherwise the owner is told, and one failure never blocks the rest (29) |
| 2 Runs, does nothing | The digest silently stopped | b3's `no_run`; `run`; the new `check` (8); the canary |
| 2 | "Sent", but some got none | Not fully prevented: "sent" is Resend's word for the whole list ([V] b1). Bounces and reports come back one by one |
| 2b Outside settings drift | Someone switched the webhook off, or Resend did after errors | Daily check (8) |
| 3 Cost | It called itself in a circle | Only with work, once a minute, 8 calls a second, one lease (2, 3, 22) |
| 4 Resend changes | Lists suddenly end at 100 | Pages (7). A state we don't know is "unknown", never "send again" (20) |
| 5 Order | Two starts, two emails | Lease, and Send belongs to one start (3, 18). If it happens all the same, the daily check says so (7, 8) |
| 5 | Turned off and on again: taken for somebody else, or turned off by an old mark | 6, 7 |
| 6 Rights | The server key could do more than before | New functions can lift no hold and read no address. **A stolen server key could take the lease and stall the digest, or read who is ready as ids:** less than it can do already (13) |
| 7 No way back | An undo in the middle of a run | "Undo": hold, empty, then go back |
| 8 Looks | None: no screen, the email is b1's | |

## Risks that stay
| Risk | How big | Answer |
|---|---|---|
| The pretend Resend behaves better than the real one | **The largest.** b1 showed three surprises that no page mentions | It behaves as b1 saw it; K0 to K6; then b5 with one reader |
| Off in the seconds between last check and Send | One unwanted email, rare | Left open by DIG-a4, accepted here; Zeeshan was told on 2026-12-31 (row 19) |
| A whole community switched off in those seconds, another in its time zone still on | Its whole morning goes out against the switch | **Not accepted, not closed:** row 19, before a second community in the same time zone |
| An account deleted in those seconds | One email to somebody who has just left | **Not accepted, not closed:** row 19, before residents |
| The 2 seconds of computing time are measured on the Mac | A start could be cut off | Then the next carries on (18); fewer readers a start |
| The database part for b4b was built one pull request early | A second small migration | Looked through for this version: every step has its function. Row 23's morning proves it before b4b goes live; if one is missing, stop and agree again |
| The run mark behaves differently at the real Resend | A run stays open that could have finished | K4 in b5; the mistake is on the safe side |

## Questions for Zeeshan
**Nothing holds up b4b going live,** because no community is on and there is no key. The key and the two pull requests are answered (see their words at the top). **But row 19 is not met in full, and two changes have a price** (rows 16 and 20, decided by the coordinator):

1. **Before the digest is switched on for residents: someone deletes their account in the seconds between the last check and Send. May that one email still go?** *Recommended: no, close it with a small database change and a test, together with 2.*
2. **Before the digest is switched on in a second community in the same time zone: a whole community is switched off in those seconds, or while Resend is sending. May its emails still go?** *Recommended: no for the seconds, the same change closes them; yes once Resend is sending, because one email run holds both communities and stopping it would stop the other one's too.*
3. **To know, and to object to:** when Resend doesn't confirm a cancel, that morning's texts can stay on the contacts for hours, not minutes (row 20). *Recommended: leave it so; clearing earlier could send people empty emails.* And who is found unsubscribed at Resend in the exception of row 16 is turned off, and has to turn the digest on again if that mark was an old one. *Recommended: leave it so.*

**To ask in b5, on that day:** may one code email with an invented code go to your own address (K1)? *Recommended: yes.* It is the only way to learn whether codes would really go out. Nothing is sent before that yes. K2, the real digest and, if it is needed, K6's second code email are asked for the same way.

## Corrected 2026-12-31, after the intent check (FIX)
| Point | Change |
|---|---|
| A hand-over never answered | Own passage under the steps; failure table, rows 5, 21, 23, duties, premortem |
| Domain verified, tracking off | K0 in b5, before the first email, with the reason |
| Two Broadcasts with one name | Rows 7 and 8, new alarm `twice` |
| Does the daily count include Broadcasts | K6, on the day of the real digest; no longer claimed for K1 |
| `check` while the daily check is off by design | Row 8: silent, with tests; counted from when it becomes due |
| Row 19 | DIG-a4 left it open; accepted here, Zeeshan told |
| Row 2 | The list's own "waiting" rule is named, with a test |
| Key | b5, in Zeeshan's words; `DIG-b-plan.md` changed to match |
