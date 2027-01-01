# DIG-b: the program that sends the digest: plan

Status: agreed 2026-12-30: Zeeshan said "Yes" to both questions in section 12, so b1 can start; each slice still gets its own contract. b1 (the look) and b2 (stopping) are built, b2's database change, functions and webhook are live since 2026-12-30; b3 (codes, telling the owner) is live since 2026-12-30 (#280); b4b (the morning's run) is built, not live (`docs/qa/dig-b4b-review-2026-12-31.md`); b5 is done since 2027-01-01: the key is in, K0 to K6 are answered, and the first real digest went to Zeeshan alone (`docs/qa/dig-b5-key-review-2027-01-01.md`, `docs/qa/dig-b5-owner-review-2027-01-01.md`). Only b1's test emails were sent; the digest is off and on hold. b4a (deletions, the daily check) is live since 2026-12-31, off and on hold (`docs/qa/dig-b4a-review-2026-12-31.md`).
Follows `DIG-plan.md` (section 2a first) and the contracts DIG-a1 to DIG-a4, all live. Where this plan and `DIG-plan.md` differ about the sender, this one wins.
Marks: **[V]** read in the linked page on 2026-12-30, or in this repo · **[I]** inference · **[T]** only a test can settle it.

**Standing rule:** no digest goes to anyone until Zeeshan has seen one. Nothing in DIG-b lifts the hold (`digest_resume`) or turns the digest on in a community. Both need his word, and neither is part of approving a slice.

## 1. The weakest part: we can't make Resend's "send" safe to repeat

An ordinary email can carry a repeat key, so sending it twice delivers one. **A Broadcast can't:** the key works for ordinary emails, batches and inbox replies only ([V] [repeat keys](https://resend.com/docs/dashboard/emails/idempotency-keys)). If our program stops just after pressing Send, it must find out whether the email went.

The answer:
- Each Broadcast is first made as a draft whose name holds the run's number and language, then sent as a second step.
- After a stop, the program looks the name up in Resend's list, which gives name and status ([V] [list](https://resend.com/docs/api-reference/broadcasts/list-broadcasts)). It never presses Send on a Broadcast it finds there.
- "Sent": recorded as sent. Still a draft, or not there: it never went, recorded as failed. Anything unclear: "unknown", and never sent again.
- So the worst case is a missed email, not a double one.

**Second weakest: each reader's text sits on a contact at Resend for some minutes.** Wrong text on a contact is wrong text in someone's inbox. Four things guard against it: a new, empty list every morning; a count just before sending; one program at a time; and nothing starts until yesterday's text is gone (section 4).

**Third: most of Resend's behaviour around stopping an email is not written down.** Slice b1 tests it before anything is built on it.

## 2. What the documentation changes in the agreed plan

| The plan says | The documentation says | So |
|---|---|---|
| An answer of 401 or 403 means Resend refused us: hold everyone (DIG-a3) | A deleted key gives **400** "API key is invalid" on every address except sending. And 403 also means "over your contact limit" or "domain not verified" ([V] [errors](https://resend.com/docs/api-reference/errors), [limits](https://resend.com/docs/api-reference/rate-limit)) | 401, 403 and that 400 all hold everyone. The owner is told which: key, contact limit, domain, or closed. Any other 400 is one reader's failure |
| The mail app's Unsubscribe button posts to our own address (section 8) | Making a Broadcast has no field for our own headers ([V] [create](https://resend.com/docs/api-reference/broadcasts/create-broadcast)) | That button goes to Resend, and Resend's message tells Commons. Only our footer link comes straight to us |
| A run sets "unsubscribed" back to false for someone who turned the digest on again (DIG-a1) | "Unsubscribed" is Resend's record of the person's own wish ([V] [statuses](https://resend.com/docs/dashboard/contacts/managing-unsubscribe-list)) | **Never write it on an existing contact.** If the message about an unsubscribe were late, we would sign the person up again. Off already deletes the contact, so On makes a new one |
| Emptying and clearing the list takes about 2 minutes for 1,000 readers | Changing a contact can't also put it on a list: two calls ([V] [change](https://resend.com/docs/api-reference/contacts/update-contact), [add](https://resend.com/docs/api-reference/contacts/add-contact-to-segment)) | Lists are made fresh each morning and deleted whole, which leaves the contacts ([V] [segments](https://resend.com/docs/dashboard/contacts/manage-segments)). Three calls a reader: about 6 minutes for 1,000 at 8 calls a second [I] |
| Unblocking an address by hand, because automating it needs a key that can do anything | The sender needs such a key anyway ([V] [key types](https://resend.com/docs/dashboard/api-keys/permissions)) | Commons **looks** whether an address is blocked. Unblocking stays by hand, on purpose |
| The free plan has 3 segments | I did not find that number on the pages read today | The design uses 2 at a time |
| Up to 1,000 contacts | "up to 1,000 contacts **per month**" ([V] [quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)). Over it, no Broadcast goes at all | A deleted contact doesn't count [I]: the limit is on contacts stored, and removing some lifts it ([V] [limits](https://resend.com/docs/api-reference/rate-limit)) |

Unchanged: spam reports under 0.08% and bounces under 4%, or "your account may be shut down without warning" ([V] [acceptable use](https://resend.com/legal/acceptable-use)). The help page now says a pause comes first, and a review must be asked for ([V] [quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)).

## 3. The slices

| Slice | What | Needs from Zeeshan | Proof |
|---|---|---|---|
| **b1 Look and Resend test** | The sentences in English and Arabic, the layout, the Arabic wordmark and section icons. One pure file: facts in, email out. Then the test in section 9, run by hand from the Mac with invented content | Go for the test, the addresses, and his yes to the look | New `tests/email/` in the shape of `tests/push/`, with its own CI job: exact text for the made-up readers in `DIG-plan.md` section 4, hostile titles, the 2,048-byte cut, under 60 KB. Pictures and the answers table saved in `docs/qa/` |
| **b2 Stopping** | `jc-email-hook` (Resend's signed messages), `jc-email-link`, and the small page `commons.ae/email/` | One webhook at Resend (section 7) | `tests/email/`: forged, old and changed messages refused. SQL slice. Browser spec: opening the page changes nothing; both languages; an old link. Security review |
| **b3 Codes and telling the owner** | The code email; the owner's phone notification; the health check | Nothing | SQL slice; `tests/email/` and `tests/push/`; `s87`'s test that every notification kind has a digest decision. **From b2:** code emails go from the digest's address, so their bounces count towards the hold for everyone: three within 30 days, when they are at least 3% of what was sent, which is always so while little is sent. b3 must make sure that three accounts made with dead addresses can't stop everybody's digest on purpose: met in `DIG-b3-contract.md`, rows 8 and 9, with a mark on the email |
| **b4 The sender** | `jc-email-send` and its timer: deletions, the run, the weekly list. Live, but everyone is held and there is no key, so it does nothing. Two pull requests: b4a deletions and the daily check, b4b the run (`DIG-b4-contract.md`) | Nothing. **The new key moved to b5** (Zeeshan 2026-12-31: "Wait for b5 (Recommended)") | `tests/email/` with a pretend Resend that can fail or stop at every step in section 4; SQL slice; database, security and code reviews; live compared before and after. **From b2:** a contact still marked unsubscribed at Resend is deleted before that person gets one again, because our own update of it would send a fresh "unsubscribed" message and turn them off. **Also from b2:** the "weekly pass" in this plan runs every day at first. Resend's own Unsubscribe link is proved to reach Commons (2026-12-30); the mail app's button was left untested by Zeeshan's choice. Weekly is enough once the trial (DIG-d) shows that the button's message arrives too |
| **b5 His own real digest** | One digest to the owner alone, while everyone stays held (section 8). First the key and the checks that need it: K0 to K6 in `DIG-b4-contract.md` | The new key at Resend (section 7). Zeeshan's yes to one code email to their own address, asked for on that day; their word that they may be sent a digest, then their answer to it | K0 to K6; a test that it can reach no one but an owner; the email in their inbox |

One contract each, one at a time, in this order: stopping works before anything can be sent. DIG-c (screens) and DIG-d (trial) follow.

**For DIG-d, from b2:** one of the two test addresses is marked unsubscribed at Resend since 2026-12-30. Check it, and set it back with Zeeshan, before that address can get a trial email. In the trial, press the mail app's own Unsubscribe once and see whether its message arrives.

**What b4 takes over from b3:**
- `jc-email-send` exists, with codes only (`codes.ts`), and is called every minute by the job `jc-email-send` through `jc_private.digest_minute()`. b4 adds the run to the same function and job. Today the job calls only when a code is due.
- The key: `jc_digest_key()` reads `jc_resend_digest_key` from Vault. **As soon as that key is there, codes can go out** in a community whose switch is on. It goes in with b5, not b4 (Zeeshan 2026-12-31).
- When Resend refuses us in any call: `jc_digest_refused(key | limit | domain | closed | unknown)`, not `jc_digest_mail(…, 'refused')`, so that the owner reads why. `refusal()` in `codes.ts` tells the reasons apart.
- Alarms that b4 writes with `jc_private.digest_alarm`: `count`, `webhook`, `ids`, `readers`. Their words are already in `jc-push-send`.
- One wording to fix in `jc-push-send` before the digest sends (code review of b3, Low): `report` followed by `reports`, both untold, reads "2 spam reports. And 1 more to look at.", although the 1 is in the 2. Put that pair into `tests/push/push.test.mjs`.
- *(Built in b5 part 1, `DIG-b5-gaps-contract.md` row 7.)* **The alarm `count` needs words of its own the next time `jc-push-send` changes, and before the digest is switched on for residents.** It says "the lists didn't match, nothing was sent". Since b4b it also comes when nobody was ready, when one language failed, when waiting for Resend was given up, and when only part of the readers was handed over, so emails may have gone out. English and Arabic; what it means today is in `DIG-b4-go-live.md`.
- *(Built in b5 part 1, row 5; the look at `created_at` is a step in `DIG-b5-gaps-go-live.md`.)* **A late start in a run more than an hour old gives up the count of unknown contacts without trying it** (code review of b4b, round 4, Low): in `run.ts`, `soon()`, skip only when `t.since() + TIMEOUT_MS >= CHECK_LAST_MS`, with a test (230 readers, 100 handed over, 70 minutes later, 15 seconds late: 230 emails). Before the digest is switched on for residents. And look, with the key, whether Resend's list of segments has `created_at`: without it the one-hour bound never applies.
- *(Closed in b5 part 1, rows 1 to 4, with tests; what is left is said there.)* **Two gaps of row 19 (`DIG-b4-contract.md`), not met:** a whole community switched off after the last check while another in the same time zone stays on, and someone who deletes their account in those seconds: the emails can still go. **Closed with a test, or accepted by Zeeshan in their own words: the account deletion before the digest is switched on for residents, the community before the digest is switched on in a second community in the same time zone.** *Recommended: one small migration for both.*
  - 2026-12-31: Zeeshan was asked to accept both gaps for now and the nine less strict rows, and answered "Merge" (zgauba/commons#285). **Still to be closed with a test in b5, before any resident gets the digest.**
- **In b5, with the key** (K1 and K6 in `DIG-b4-contract.md`): first real checks, with a code email to Zeeshan's own address, asked for on that day: that Resend answers 404 for an address that isn't blocked (its page doesn't say; anything else means no code goes, and an alarm), and whether its daily count includes Broadcasts (K6: **its first reading comes before the real digest,** the second after it reads "sent", so K6 begins before step 7 of the contract's b5 order). If it does, codes stop earlier on a morning with a run.
- **Also in b5** (K2, K3), with the first real code email: **the shape of the tag in Resend's own message.** The webhook reads `tags.kind = "code"`, as Resend's page shows it; **if the real tag has another shape, returned and reported codes count as digest ones and could hold everyone,** so look at the first real message before more codes go out. And that the look-up answers **200 for an address known to be blocked**, not only 404 for one that isn't: use an address Resend already holds as blocked.
- A reported code email arrives as `code_reported` and stops codes for everyone, for a day; a second account's within 30 days until lifted; `jc_private.digest_codes_resume()` lifts that. Resend counts reports for the whole account.
- A refusal while the hold set by hand is on: lifting both and setting the hold by hand again is one line, in `DIG-b3-go-live.md`.

**For DIG-c, from b3:** `jc_digest_code_ask()` and the `code` in `jc_digest_get()`, with the words for each answer in `DIG-b3-contract.md`. For `morning`, take the word from the date in the answer: a code asked for after midnight can come the same day, so never a fixed "tomorrow". `blocked` also comes when two codes to the account came back or it reported one: consider separate words for that case, because "Check your address" is wrong for someone whose address is fine; the answer would then have to tell the two apart. App Health also shows **when Resend last accepted an email** (`DIG-plan.md` section 12); nothing records that yet, so DIG-c adds it.

Decided (Claude): the `/email/` page moves from DIG-c to b2. The first email Zeeshan sees should have a stop link he can press.

## 4. One morning, step by step

A timer asks Commons every minute whether there is work. No work: no call is made, as with `jc-push-send`. **One program at a time:** it takes a lease of 3 minutes, longer than the 150 seconds a function can live on the free plan ([V] [limits](https://supabase.com/docs/guides/functions/limits)), and hands it back when done. If it dies, the next one carries on after the lease ends. The program keeps nothing itself: it reads the stage from Commons and the rest from Resend.

| # | Step | If it dies here |
|---|---|---|
| 1 | **Delete contacts** that are waiting (`contacts_due`, `contacts_done`). Runs on any day, never during a run. **A contact made again gets its old id back** (seen in b1), so an id is deleted only while its person is off, checked just before; b4 tests someone who turns the digest off and on before the deletion ran, or whose deletion failed: DIG-a4's mix-up check must not take their own old id for someone else's | Offered again. "Not found" counts as deleted |
| 2 | **Start** (`run_start`) from 09:00. Held, off, early, late, nobody: stop here | The run is open; the next minute continues it |
| 3 | **Make two empty lists** at Resend, English and Arabic, with the run's number in the name | Found by name and used again |
| 4 | **Hand over**, 50 readers at a time (`run_give`). Write the sentences, cut them to size, make or change the contact, add it to its list, report (`run_answers`). A contact that is "not found": make a new one and report its id | Readers given but not answered get no email today, and step 5 takes them out |
| 5 | **Last check** (`run_check`): yes once. Take out everyone it names. For the unanswered, read Resend's full list (`contacts_seen`), then delete the strangers. **Since 2026-12-31: strangers are taken off the lists here and deleted in step 9,** so that nothing is deleted while sending (`DIG-b4-contract.md`, step 9) | The yes is used up. Step 6 finds no Broadcast: recorded as failed, nobody gets a late one |
| 6 | **Count.** The two lists together must hold exactly the number Commons gave. If not: don't send, record failed, tell the owner | As step 5 |
| 7 | **Send:** a draft per language, then send it. An empty list gets no Broadcast | Look up by name (section 1). Drafts are deleted |
| 8 | **Wait** until Resend says "sent", asking once a minute. After 60 minutes: cancel, record "unknown". Then report each language (`run_result`) | Asks again next minute |
| 9 | **Empty** every contact with `null`, not with empty text (`run_emptied`), then delete the two lists | Offered again without end. No new run until it is done; `s88` proves that part |

**Why text can't reach the wrong person:** address, contact and text come from one row in one call; an id is accepted only for its own reader; the list is new each morning, so yesterday's reader is never on it; step 6 catches a stranger or a missing one.

**Speed:** 8 calls a second at most, below Resend's 10 for the whole account ([V] [rate](https://resend.com/docs/api-reference/rate-limit)); on `429`, wait as long as it asks. At most 100 readers per start, because a function gets 2 seconds of computing time ([V] [limits](https://supabase.com/docs/guides/functions/limits)); b4 measures it [T]. 1,000 readers then need about 20 to 30 minutes from start to empty [I]. Under the slow start of 20 emails, about 3.

**The text on a contact:** the email's body is cut into numbered pieces of at most 2,048 bytes, always between two lines, never inside one. All pieces are written each time, unused ones as `null`: Resend's update ignores empty text and leaves the old text standing (seen in the b1 test, 2026-12-30), so one reader's old lines would go out again. Before the send, the values are read back and compared; any difference and that reader is left out. HTML and plain text have their own. The subject stays a number only; if a subject can't take a value from the contact [T], it is "What's new for you on Commons" for Daily and Weekly alike.

**Once a week, between runs:** the full list of contacts goes to `contacts_seen`. An id in an odd form is left out and the owner told. The same pass passes on anyone Resend marks unsubscribed whom Commons still has On, and checks that the webhook is still switched on, since Resend turns off one that keeps failing ([V] [retries](https://resend.com/docs/webhooks/retries-and-replays)). The same pass runs at once, by hand, after a change of the server key.

## 5. Everything left for DIG-b, and where it is met

| Left by | What | Met by |
|---|---|---|
| a1 | A code goes only to the address returned with it | b3: address and code come from one call and are used in one send |
| a1 | No second code within a minute | b3: refused with "wait a minute"; two taps at once give one code |
| a1 | Opening a link changes nothing, for Weekly and language too | b2: the page only shows buttons; `jc-email-link` accepts only a press (POST) |
| a1 | Link codes stay out of logs | b2: the code comes after a `#` in the address, which browsers don't send to a server, and then in the body. Neither function logs a body. That mail apps keep the `#`: [T] |
| a1 | Check the signature; pass on the event's own time | b2, section 6 |
| a1 | `digest_code_new` only through a server-key function | b3 |
| a1 | A new sign-up after a bounce or spam report | b3, section 6: blocked at Resend means no code |
| a1 | Codes within the daily stop; `name+1@` and `name+2@` | b3: one stop for everyone together, section 6 |
| a1 | The two questions about unsubscribing, and removing someone while sending | b1's test. The design never touches a contact until the Broadcast says "sent" |
| a1 | Do the spam and bounce limits count Broadcasts alike? | Account-wide per the docs, so yes; designed that way |
| a1 | The 90 stop in the two existing email jobs | **Dropped**, section 6 |
| a2 | Sentences, safe titles, links, the subject's number, a title with no Arabic, the 2,048-byte cut | b1. A title is shown as typed, marked for its own direction. Too long: fewer lines and a higher "and N more", never half a line |
| a3 | The function, its timer, deletions within minutes | b4 |
| a3 | Tell the owner by phone, many alarms in one message | b3 |
| a3 | Messages go to `jc_digest_mail`; only the digest's and codes' own | b2: by sender address. "Refused" also covers the 400 in section 2 |
| a3 | Not counted: answer with an error; check the id first; one that never counts reaches the owner | b2. We use the email's id, which `jc_digest_mail_events` is built for. An alarm of the kind `messages` is written an hour after the event, or at once if it can't be read or its id is unusable; at most one a day (`jc_digest_hook_failed`). b3 tells the owner about it |
| a3 | "Is anything waiting" by the list's own rule | b4: the timer asks with `digest_contact_wanted` |
| a3 | Full list after a key change, and weekly between runs | b4 |
| a3 | Restore steps | Written with b4a in `docs/rehearsals.md`: the key out, then the hold; the two triggers again; an open run closed; whoever unsubscribed at Resend turned off; every other reader confirms again within 7 days; a new key and the comparison; only then lift |
| a3 | The footer names the weekday | b1 |
| a4 | Deletions and hand-overs never together | b4: one lease for both |
| a4 | "Not found" at hand-over | Step 4 |
| a4 | A hand-over never answered | Step 5 |
| a4 | The run's number in the Broadcast's name | Step 7 |
| a4 | A run that never starts | b3: after 12:00 Commons itself looks for a morning with readers due and no run, and writes an alarm. It doesn't depend on the sender being alive |
| a4 reviews | Never change a contact's address; never report an id for another address | b4: no call ever contains an address change. Test: every change call is checked for one |
| a4 reviews | An id belongs to the reader it is reported for | b4: a test hands over 50 readers with answers arriving out of order |
| a4 reviews | Delete before starting | Step 1 |
| a4 | How many Broadcasts a morning | Two at most: English and Arabic. Daily and Weekly share a list, because heading and footer are part of each reader's text |

## 6. Codes, stopping, and telling the owner

**The code.** The app asks; Commons notes the wish and wakes the sender at once. The sender takes the code and address in one call, sends an ordinary email with a repeat key, and reports. The code is never stored readable or put in the database's outgoing queue.

| Case | What happens |
|---|---|
| Codes in one day | Stop when Resend's own count for the day, given with each reply ([V] [headers](https://resend.com/docs/api-reference/rate-limit)), reaches **70** of 100. The screen says "We'll email your code tomorrow morning" |
| The address is blocked at Resend | Checked before sending ([V] [look up](https://resend.com/docs/api-reference/suppressions/get-suppression)). No code; "We couldn't email you. Check your address." The owner unblocks by hand if the person asks |
| Two taps, or a lost reply | One email |

Decided (Claude): 70 for codes replaces "90 in the two existing jobs". That stop kept room for password resets, which left Resend on 2026-12-29. Now only the feedback and no-admin emails need room. Feedback sends at most 24 a day, so stopping codes at 70 leaves enough and changes no working job.

**Stopping: two ways, one result.**

| The reader | What happens |
|---|---|
| Presses "Stop These Emails" in the footer | `commons.ae/email/` opens in their language, with **Stop These Emails**, "Get This Weekly Instead" and the other language. Nothing changes until they press. Then `jc_digest_link`. The link also says the language and Daily or Weekly: `/email/#<code>-<stop, weekly or lang>-<en or ar>-<daily or weekly>` (b2), so the page needs no call to know them |
| Presses the mail app's Unsubscribe | Resend records it at once and sends no more. Resend's message then turns the digest off in Commons: expected, not tried yet (see b4 in section 3's table; the trial shows it) |
| Resend's message is lost | Resend still sends nothing. The app says On until the weekly pass corrects it |

Our own page is the one we show, because Resend's page has one text for the whole account ([V] [page](https://resend.com/docs/dashboard/settings/unsubscribe-page)) and can't offer Weekly. If the mail app's button only appears when Resend's link is in the email [T], that link is added in small print. That an unsubscribe produces Resend's "contact updated" message is likely, not written [T].

**Resend's messages** (`jc-email-hook`): signature checked over the untouched text with the shared secret, and refused when older than 5 minutes ([V] [Resend](https://resend.com/docs/webhooks/verify-webhooks-requests), [Svix](https://docs.svix.com/receiving/verifying-payloads/how-manual)). Listened to: bounced (permanent only), blocked, spam report, contact updated. "Contact updated" comes after our own changes too, so only `unsubscribed: true` is passed on. "Blocked" is passed on as a bounce: it pauses the reader and, to be safe, counts.

**Telling the owner.**

| | |
|---|---|
| By phone | One notification for everything not yet told, at most one an hour: "The digest needs a look: everyone is on hold after 2 spam reports." A new kind only a platform owner gets, that can't be switched off by accident |
| What it covers | Holds, a spam report, bounces, refused with its reason, a contact not deleted for 3 days, a run not finished, a run that never started, a count that didn't match, the webhook switched off |
| If the phone misses it | An alarm not delivered to any phone within 24 hours turns `jc_health` red. The canary already reads that every 6 hours, and GitHub then emails Zeeshan. That path uses neither Resend nor his phone |
| Never in it | A name, address or home |
| Later | Buttons to stop and resume in App Health: DIG-c. Until then, stopping and resuming is one line of SQL, done by hand |

## 7. Secrets, and who does what where

| Secret | Kept | Read by |
|---|---|---|
| `jc_resend_digest_key`, new, **full access** | Supabase Vault | `jc-email-send` only, through a server-key function, as `jc_push_vapid` does |
| `jc_resend_hook_secret`, new | Vault | `jc-email-hook` only |
| `jc_resend_api_key`, exists | Vault | The feedback and alert emails; not touched |
| A test key for b1 | On the Mac, only while testing | Deleted the same day |

**The full-access key is a real step up.** It can read every email sent in the last 30 days, feedback alerts included, and change the account. A sending key can't handle contacts ([V] [key types](https://resend.com/docs/dashboard/api-keys/permissions)). It never goes in a database web call, only inside the function.

| Where | Who | What |
|---|---|---|
| Resend, once for b1, again for b5 (moved from b4, 2026-12-31) | Zeeshan signs in in the browser; Claude does the rest with him watching | Test key; later the real key; check that `news.commons.ae` reads "Verified" and that open and click tracking are off |
| Resend, for b2 | The same | One webhook, for the four messages above. The free plan has exactly one ([V] [pricing](https://resend.com/pricing)): check first that none exists |
| Supabase | Claude | Vault entries, functions, migrations, after rehearsal |
| Cloudflare, Mailtrap | Nobody | No change |

If Zeeshan does a step alone, he gets it click by click at that moment, from the page as it looks then.

## 8. How Zeeshan sees a digest before anyone else

| | First: the look (b1) | Second: the real one (b5) |
|---|---|---|
| Content | Invented | Built by the live functions from live tables, for his own account |
| Way | The test script, through a real Broadcast | The same program and steps as a normal morning, for one reader |
| The hold | In place | In place. A separate function sends to a platform owner and refuses everybody else. It starts no run and counts for nobody |
| His settings | None | Set by hand for his account only, because the settings screen comes with DIG-c |

If there is nothing to say about his account that day, no email comes, as for anyone. Then a suitable day is picked, or sample items in `e2e` are used.

**What he approves, one at a time:**
1. **The look**, after b1: English and Arabic, light and dark, on his phone.
2. **The real digest**, after b5: is every line true, is anything there that shouldn't be, does each link open the right page, does Stop stop it.
3. **Starting the trial** in `e2e`, at DIG-d: only this turns the switch on and lifts the hold. "The email looks good" is not taken as this.
4. **Jubail**, at the launch gate.

## 9. The Resend test in b1

He said yes on 2026-12-30. Up to 8 emails to two of his own addresses (there is no third), plus 4 to Resend's own test addresses for a bounce and a spam report ([V] [test addresses](https://resend.com/docs/dashboard/emails/send-test-emails)), which exist so that testing doesn't harm the account. On a day with little other email. Addresses are given in chat, never written here.

| Question | If the answer is bad |
|---|---|
| Look: Gmail and Apple Mail, light and dark, Arabic | Fix and send again |
| Does the mail app's Unsubscribe show without Resend's link in the email? | Add Resend's link |
| What do both Unsubscribe ways do, and which message comes? | No message: the weekly pass becomes daily |
| Can the subject take a value from the contact? | One fixed subject |
| Making a contact for an address that has one: same id, new id, or refused? | Look it up by address first |
| Is a contact made again after deletion subscribed? | Stop and rethink: someone who comes back would get nothing |
| Are all values read by the time it says "sent"? | Wait a fixed time before emptying |
| What happens to a reader removed while it is sending? | Nothing: the design doesn't do it. Good to know |
| How many pieces can one contact hold? | Shorter sections |
| Does the `#` in our link survive in mail apps? | A code in the address, and the page removes it at once |
| From Resend's docs: the limits are for the whole account, Broadcasts included; deleted contacts don't count; the footer needs "a valid address and company name", and whether that means a full postal one is open | **Before a neighbour gets a digest:** Zeeshan decides whether a postal address (a P.O. box, never his home) goes in the footer |

## 10. Cost and the ceiling

| | |
|---|---|
| Cost | **$0.** Broadcasts don't count against the 100 a day ([V] [pricing](https://resend.com/pricing)) |
| Ceiling | **1,000 readers**, all communities together. Over it, Resend sends to nobody. So the owner is told at 800, and at 950 new readers wait for a place, as under the slow start |
| The first weeks | 20 emails a morning: 140 weekly readers, or 20 daily ones. The full ceiling opens after 28 mornings with email |
| Function calls | At 1,000 daily readers about 90,000 a month for "contact updated" messages [I], of 500,000 free ([V] [pricing](https://supabase.com/docs/guides/functions/pricing)) |
| Above 1,000 | A paid Resend marketing plan. Price not checked; look it up at 800 |

## 11. Premortem: three months on, this went wrong

| What happened | Prevented by | Seen by |
|---|---|---|
| Everyone got the same email twice | Section 1: drafts, names, never send again | Two Broadcasts with one name: checked in the weekly pass |
| Sara got Omar's digest | Section 4: one row, new lists, the count | Test with answers out of order; count mismatch alarm |
| It stopped for two weeks and nobody knew | Alarms from the database, not from the sender | Phone; then the canary |
| Someone unsubscribed and got another | Resend blocks it itself; we never write that field | Weekly pass |
| The key leaked | Vault, one function, never in a web call | Resend's list of keys and logs. Then: new key, full list, hold |
| Resend changed an answer and the sender misread it | Unknown answers count as failures, never as success | More failures than usual in App Health |
| Resend paused us after one spam report | Slow start; confirmed addresses; easy stop | The report alarm. Resets are safe at Mailtrap |
| A test sent to real residents | Hold and switch, both by hand; b5 refuses all but owners | Test in b5 |
| It looked right in English and broken in Arabic | b1 before anything else | Zeeshan's yes to both |

## 12. Questions for Zeeshan: both answered "Yes", 2026-12-30
He gave two addresses in chat and has no third; they are not written here. The yes to question 1 covers the test in section 9 with invented content, to those two addresses only. The yes to question 2 is about which community his first real digest shows. Neither lifts the hold.

1. **May I run the email test in b1?** *Today:* you have only seen drawings of the digest, plus three plain test emails. *Example:* you'd get about four emails on each of three addresses, with invented events and pets, and press Stop and Unsubscribe in some. I'd also send four to Resend's own test addresses. **Recommended: yes**, and send me the three addresses in chat: one Gmail, one Apple Mail, one either.
2. **May your first real digest show the test community?** *Today:* your account is in the test community, which has sample neighbours. *Example:* it might say "Sign-ups are open" for a sample event. Everything about it is real except the neighbours. The other way is a second account of yours in Jubail, which has little to show before launch. **Recommended: yes, the test community.**

Everything else is decided below. Not known yet: whether one of the two addresses is read in Apple Mail. b1 checks that before it counts Apple Mail as tested.

## 13. Decided (Claude), open to correction
- Contacts stay at Resend between mornings, without text. Deleting them each day would be simpler, but an Unsubscribe pressed in the evening would then have nobody to act on [I].
- Three functions, as `DIG-plan.md` says. The one open to the internet for links can't reach the key.
- No Resend software package: about ten plain web calls and one signature check, tested against a pretend Resend.
- A morning that fails is not repeated the same day. Weekly readers get their second try the next morning; daily ones catch up in the next email.
- If one language is sent and the other fails, each is recorded for itself.
- The privacy and Help lines go into `LAUNCH-legal-help.md` with each slice; no page changes.

## 14. What is certain and what isn't

| | |
|---|---|
| Verified | The limits, statuses, answers and page texts linked above; the live functions' behaviour, from their migrations and contracts |
| Tested on 2026-12-29 | HTML survives in a contact's value, 2,048 bytes each, values read at sending, empty ones vanish (`DIG-plan.md` section 11) |
| Inferred | Speeds, number of function calls, that an unsubscribe sends "contact updated" |
| Only a test can tell | Every row of section 9, and computing time per 100 readers |

**Confidence:** 0.85 in the design; 0.6 that all of section 9 comes out as hoped, and each bad answer has a way round except a returning reader who stays unsubscribed.
