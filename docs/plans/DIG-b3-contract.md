# DIG-b3: contract: the code email, telling the owner, and the health check
Status: intent check PASS 2026-12-30, built the same day. Nothing is live. Open: the three reviews (row 18), the pictures to Zeeshan (row 11), the live step (rows 19 and 20, `DIG-b3-go-live.md`).
Plan: `docs/plans/DIG-b-plan.md`, slice b3 (sections 3, 5, 6). It builds the email with the 6-digit code, one phone notification to the platform owner when the digest needs a look, and a health check that doesn't depend on the sender. **No digest can be sent by anything here. No code email can go out on live yet either: the digest is off in every community, no screen asks for a code (DIG-c), and the key at Resend comes with b4. The hold isn't touched.**

Zeeshan's words:
- 2026-12-30: "So let's start with the 2 test fixes, then open round 1 in 3 separate work trees." Round 1 = this slice, the Cats Protocols tab and the Organizer Tools redesign.
- 2026-12-30: "Yes" to both questions in `DIG-b-plan.md` section 12, on which the plan with its five slices was agreed.
- Standing: no digest goes to anyone until he has seen one.

## Words used below
| Word | Means |
|---|---|
| Wish | "This person asked for a code", with a time and a random number. It never holds the code |
| Alarm | A row in `jc_digest_alarms`: something the owner must be told. "Told" = a phone took the notification |
| Owner | Whoever is in `jc_platform_owners`. Not the same as a community admin |
| The watch | A new job in the database, every 10 minutes. It makes no web call |

## What the person asking for a code gets
The answers are built here; the screen with these words is DIG-c.

| Case | Answer | Words for DIG-c |
|---|---|---|
| Asked | `sending`, then `sent` | "We've emailed you a code." |
| Asked again within a minute | `wait`, with the seconds left | "Wait a minute before you ask again." |
| A 4th time in 24 hours | `limit` | "That's 3 codes today. Try again tomorrow." |
| The day's 70 are used, or Resend says the day is full | `morning`, with the date | "We'll email your code tomorrow morning." |
| Resend blocks the address, or refuses it as wrong | `blocked` | "We couldn't email you. Check your address." |
| No answer, a fault at Resend, or codes are stopped | `failed` | "That didn't work. Try again later." |

## What the owner reads
Title: "Commons". One alarm: "The digest needs a look: everyone is on hold after 2 spam reports." Several: the most serious one, a hold first, then "and 2 more". Arabic on a phone set to Arabic.

| Alarm | After "The digest needs a look:" | Written by |
|---|---|---|
| `reports`, `bounces` | everyone is on hold after {n} spam reports / {n} emails that came back | live (a3) |
| `refused` | Resend refused us: the key / the contact limit / the domain / the account is closed / no reason given. "Everyone is on hold" only if they are | b3, and b4's calls |
| `report` | one spam report | live (a3) |
| `stuck` | a contact couldn't be deleted for 3 days | live (a3) |
| `run` | a morning's run isn't finished | live (a4), and now the watch |
| `messages` | a message from Resend couldn't be recorded | live (b2) |
| `no_run` | readers were due this morning and nothing was sent | b3, the watch |
| `codes` | codes are stopped: too many came back | b3 |
| `codes_full` | today's 70 codes are used | b3 |
| `code_lost` | a code couldn't be emailed | b3 |
| `count`, `webhook`, `ids`, `readers` | the lists didn't match, nothing was sent / Resend's messages are switched off / Resend gave an id we can't read / 800 of 1,000 readers | words here; b4 writes them |

## Done when
Rows 1 to 18 and 21 are proved on the Mac, the rehearsal copy and GitHub. Rows 19 and 20 are the live step, before the merge.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The code goes only to the address that came with it.** Address, code and language come out of one call and are used in one send. An address changed after asking: the code goes to the new one, never the old. Two people asking together each get their own | New SQL slice `s92`: one call hands out all three, address changed in between, two people. `tests/email/`: pretend Resend, two codes, each body compared with its address | Pass: `s92` J30 to J41; `codes.test.mjs` row 1 |
| 2 | **One code a minute.** Again within a minute: `wait`, nothing sent, nothing counted. This also holds after Off and On. Two taps at once: one wish, one code, one email. Still at most 3 in 24 hours, and the 4th is told so at once | `s92`: 59 and 60 seconds, Off and On in between, the row locked before the look, the 4th. `tests/email/`: two starts at once make one send | Pass: `s92` J50 to J61; `codes.test.mjs` row 2 |
| 3 | **A lost reply never gives a second email.** Each send carries the wish's random number as its repeat key. No answer or a 5xx: the same email with the same key, 3 tries in all, then `failed`. If the function dies halfway, nobody sends that code again: after 3 minutes the state is `failed` and the person can ask anew | `tests/email/`: reply lost after acceptance, 5xx then fine, 3 failures, "same key in progress", stopped at each step; key and body the same each time. `s92`: a wish taken and never answered isn't handed out again | Pass: `codes.test.mjs` row 3 (two tests); `s92` J70 to J76 |
| 4 | **The code is nowhere it could be read.** Stored only scrambled, as today. Not in the outgoing web-call queue, not in a log or an error, not in the subject, not in the repeat key. The wake-up call carries only the single-use number the other jobs use | `s92`: every column of the digest tables, the web-call queue and the job log searched for the code. `tests/email/`: everything logged is captured in every case and searched for code, address and key | Pass: `s92` J25, J33 to J37; every case in `codes.test.mjs` |
| 5 | **Asking wakes the sender at once,** and a job looks every minute for a wish that was missed. With nothing waiting, or no key in Vault, no call is made. A wish nobody dealt with in 10 minutes becomes `failed` and an alarm (`code_lost`, one a day). One waiting for the morning isn't counted as missed | `s92`: web calls queued by an ask (1), by the job with nothing waiting (0), without the key (0), with a missed wish (1); 9 and 11 minutes | Pass: `s92` J20 to J26, J77 to J82 |
| 6 | **Codes stop at 70 a day.** The day's number is the higher of Resend's own count, given with each reply, and ours, and starts again at 00:00 UTC. From 70 on, or when Resend answers that the day is full: `morning`, and one `codes_full` alarm that day. Those codes go out by themselves from 07:00 in the community's time on the next UTC day, oldest first, each valid 24 hours from then. `name+1@` and `name+2@` fall under the same stop. A full month is `failed` and an alarm, not "tomorrow" | `s92`: 69 and 70, ours higher, Resend's higher, midnight UTC, 06:59 and 07:00, order. `tests/email/`: the count read from the reply; no count; daily, monthly and "too many requests" answers | Pass: `s92` J90 to J106; `codes.test.mjs` row 6 |
| 7 | **Blocked at Resend means no code.** Looked up before each send. Blocked: nothing is sent, the code is ended, the state is `blocked`, nobody is held. This covers a new sign-up after a bounce or spam report. If the look-up gets no answer, nothing is sent. Commons never unblocks an address | `tests/email/`: blocked, not blocked (404), no answer: sends counted; no unblocking call in any case. `s92`: the ended code no longer works | Pass: `codes.test.mjs` row 7; `s92` J110 to J112 |
| 8 | **Dead addresses can't stop everybody's digest.** Code emails carry a mark that Resend signs and sends back. A marked email that comes back, or is blocked, pauses that one person and is counted apart: 3, 10 or 50 of them hold nobody. They stop codes instead: after 3 within 24 hours, or 6 within 30 days, no code goes until there are fewer, and the owner is told (`codes`). Readers who are On notice nothing. An unmarked one counts as a digest's, as today | `s92`: 3, 10 and 50 from accounts that exist and that were deleted, held or not; 2 and 3 in 24 hours, 5 and 6 in 30 days; three unmarked ones still hold; the same message twice. `tests/email/hook.test.mjs`: marked, unmarked, wrongly marked | Pass: `s92` J120 to J132; `hook.test.mjs`, 2 tests |
| 9 | **A code reported as spam still counts like a digest's,** as agreed in b2: the owner is told, and a second report within 30 days holds everyone | `hook.test.mjs`, unchanged for this case; `s92` | Pass: `hook.test.mjs` row 7; `s92` J133, J134 |
| 10 | **When Resend refuses us, everyone is held and the owner reads why.** 401, 403, and 400 "API key is invalid": key, contact limit, domain, closed, or unknown. Any other 400 or 422 is that one person's failure and holds nobody. While Resend has refused us, or reports or bounces hold everyone, no code goes; a hold set by hand doesn't stop codes, because a trial reader must be able to confirm | `tests/email/`: each answer in Resend's list of errors that these calls can give. `s92`: hold and reason; codes under each kind of hold, also a refusal that comes during a hold set by hand | Pass: `codes.test.mjs` row 10; `s92` J140 to J147 |
| 11 | **The code email reads right in both languages,** in the digest's look: what the code is, the code large and left to right, valid 24 hours, where to type it, "If you didn't ask for this, ignore this email." From `Commons <digest@news.commons.ae>`, Reply-To `hello@commons.ae`, with a plain-text version. No name, home or reader's link. The digest's own text doesn't change. **Zeeshan is sent the pictures before the merge;** the email goes to nobody in b3, so the work doesn't wait for his answer | `tests/email/`: exact text, English and Arabic; `digest.test.mjs` unchanged. Pictures in English and Arabic, light and dark, 320 and 390 px, saved in `docs/qa/dig-b3/` and looked at; the date they were sent to him, in the review | Pass for text and pictures (`docs/qa/dig-b3/`, looked at 2026-12-30). **Open: sent to Zeeshan** |
| 12 | **Only the owner is told, whatever their switches say.** A member, a community admin and a former owner get nothing, even if a row is queued for them. The kind can't be chosen or switched off in the app, and doesn't change the other switches. At night it waits until 07:00, like every other kind. Every other kind is handed out as before | `s92`: each person, with all switches off, at 23:00; a row planted for a non-owner is closed. `s59`, `s60`, `s80` to `s84` pass | Pass: `s92` J152, J172 to J175; `s59`, `s60`, `s80` to `s84` pass |
| 13 | **One notification for everything not yet told, at most one an hour.** An alarm is told only when a phone took the very notification that had it in. Not delivered: tried again the next hour. An alarm that comes while one is on its way goes into the next. Something already over is still told once | `s92`: 5 alarms, one row; 59 and 60 minutes; sent, failed, no phone, an alarm in between; two owners | Pass: `s92` J150 to J171 |
| 14 | **The words are right and private.** Exact text for each alarm above, alone and with others, English and Arabic; the number is the real one. No name, address, home or community. An alarm this file doesn't know still says "The digest needs a look." A tap opens App Health | `tests/push/push.test.mjs`: the sweep over all kinds, extended; every alarm kind the database allows has its words | Pass: `push.test.mjs`, 4 new tests and the iPhone sweep |
| 15 | **A morning with readers due and no run is noticed without the sender.** From 09:00 to 11:50 the watch notes whether readers are due, by the run's own rules (own day, second try, slow start). After 12:00, if some were due and no run began: one `no_run` alarm for that morning. None if everyone is held, the digest is off, nobody was due, or a run began, whatever became of it. An older run still open gives the `run` alarm instead, also when no sender asks. The watch gives nobody a place in the slow start | `s92`: each case, 11:59 and 12:00, two time zones, turned on at 14:00, two looks in one afternoon; the settings are the same before and after | Pass: `s92` J180 to J187 |
| 16 | **`jc_health` turns red when the owner isn't reached:** an alarm not told for 24 hours, or a watch that is off or hasn't run for an hour. It gains `digest_ok`, which counts towards `ok`; everything else in it is as before. The canary reads `ok` every 6 hours, and GitHub then emails Zeeshan: neither Resend nor his phone is needed. Once told, or marked as read by hand with one line of SQL, it is green again. A visitor sees only true or false | `s92`: 23 h 59 and 24 h, watch off, 59 and 61 minutes, told, marked by hand; `s59` and `s6` pass; the canary's own test of `ok` run on both answers | Pass: `s92` J190 to J194; `jq -e '.ok == true'` ends with 0 on a green answer and 1 on a red one |
| 17 | **Every notification kind still has a digest decision:** the new one is "phone only". Only the server can reach what is new for it; members get exactly one new function, asking for a code, for themselves only; visitors none. The function refuses a call without the single-use number before it touches the database | `s87` (the kind added to its list, its made-up kind still fails), `00_grants`, `s85` D28. `tests/email/`: no number, an old one, a used one | Pass: `s87`, `00_grants`, `s85` D28; `codes.test.mjs` row 17 |
| 18 | **Nothing else changes, and it can be undone.** The rehearsal passes with at least 8,614 checks plus the new ones; the undo, run with wishes, alarms and a queued notification in place, gives the same structure line for line. Earlier tests change only where they list what exists: number and callers of digest functions, the jobs (18, now 20), who makes a code, the kinds, and b2's one code-email case (row 8). 0 critical and 0 high in the database, security and code reviews | `rehearse.sh`; a fingerprint of every function before and after, only the ones under "Changed" differ; `git diff` of the earlier tests; `docs/qa/dig-b3-review-<date>.md` | Pass for the rehearsal (8,913 checks) and the undo (2,379 lines, no difference). **Open: the reviews** |
| 19 | **Live, before the merge:** live matches the repo, 20 jobs, held as before, off everywhere, 0 readers, no code asked for, no key for b4 in Vault, `digest_ok` true. `jc-email-send` refuses a call without the number; the webhook still refuses a made-up message; the watch has run by itself | `compare_live.sh` before (with `--without`) and after; the answers and a read-only count, in the review; one canary run by hand | Live step |
| 20 | **Live, sending nothing: the way to the owner's phone is ready.** The deployed `jc-push-send`, `jc-email-send` and `jc-email-hook` are the same as the branch. An owner has a phone registered with notifications on. No untold alarm is waiting before the migration; if one is, step 1 of the live step applies. No test notification goes to Zeeshan: the method is already proven on his iPhone. So the first real alarm is the first send of this kind, and until then `tests/push/` and `s92` cover the path from alarm to phone | Each function read back and compared with the branch; read-only counts of owners' phones and of untold alarms, in the review; no queued row of the new kind afterwards | Live step |
| 21 | **The Privacy and Help lines for this slice are written** for `LAUNCH-legal-help.md`, with everything in "What is kept, and for how long" below; no page changes. Each time in that table is kept to, and turning the digest off or deleting the account removes the wish at once | The lines for P2, P3 and H1 in `DIG-b3-shared-changes.md`, compared with that table; `git diff origin/main` shows nothing under `commons/`. `s92`: each time, just before and just after; Off and a deleted account while a wish waits | Pass: `DIG-b3-shared-changes.md` section 3; `s92` J200 to J205; no file under `commons/` changed |

**As built, 2026-12-30.** No row is weaker than agreed. What the text above doesn't say:
- Row 14: several alarms read "…after 2 spam reports. And 2 more to look at.", because "and 2 more" straight after a number could mean two more reports. If the alarm goes out together with other news for the same person, the alarm is what is shown, with "Also: 3 updates on Commons." after it. The reason for a refusal stands in brackets.
- Row 14: "everyone is on hold" is said only while it is still true when the notification leaves.
- Row 7: Resend's page doesn't say how it answers for an address that isn't blocked. 404 is taken as "not blocked"; any answer that isn't known means no code and an alarm. b4's first real code email shows it.
- Row 10: a 400 or 422 that names the `to` field gives `blocked` ("Check your address"), any other gives `failed`.
- Row 18: the lists in `s6`, `s60` and `s86` changed too (keys of `jc_health`, triggers, digest functions). They are lists of what exists, as the row allows.
- 32 faults were put into the migration on purpose, one by one. `s92` found all but two. One was a real gap (a run that begins after the look) and has its own check now; the other changes nothing that can be seen.

## What is kept, and for how long (row 21)
| New | Holds | Kept |
|---|---|---|
| A wish, in the reader's settings row | When they asked, its state, the random number. Never the code or the address | 24 hours after it is over (sent, blocked or failed); one for the morning until it is sent. At once on Off, on a deleted account, and when the code is confirmed |
| A marked email that came back | Resend's id of the email, "code", the date. No person | 32 days, as for the digest's bounces: the 30 the count looks back, plus 2 for a late message |
| The day's number of emails | One number and its date | Overwritten each day |
| The watch's notes | When it last ran; per time zone and morning, "readers were due" | The last run only; a morning's note 2 days |
| New kinds of alarm, and why Resend refused | Kind, reason, date. No person | As the other alarms: 12 months after they are told and over |
| The owner's queued notification | Whose phone, the kind. No content | 7 days, as every notification |
| **At Resend** | The person's address, the code email, and its tag, which says only "code" | The email 30 days; a blocked address until it is unblocked by hand |

**Help must say:** the code comes by email, usually within a minute; it works for 24 hours; wait a minute before asking again; 3 codes in 24 hours; on a busy day it comes the next morning; "it didn't arrive": look in spam, check the address, or write to hello@commons.ae, because a blocked address is unblocked by hand.
**The policy must say:** asking for a code sends the account's address and the code to Resend, also for someone who never finishes turning the digest on; and that Commons looks up at Resend whether that address is blocked.

## Every duty handed to b3, and its row
| From `DIG-b-plan.md` | Duty | Row |
|---|---|---|
| Section 3 | The code email · the owner's phone notification · the health check | 1 to 11 · 12 to 14, 20 · 15, 16, 19 |
| Section 3 | Proof in `s87`: every kind has a digest decision | 17 |
| Section 3, from b2 | Three accounts with dead addresses can't stop everybody's digest | 8 |
| Section 5, a1 | A code only to the address returned with it | 1 |
| Section 5, a1 | No second code within a minute; two taps give one code | 2 |
| Section 5, a1 | `digest_code_new` only through a server-key function | 1, 17 |
| Section 5, a1 | A new sign-up after a bounce or spam report | 7 |
| Section 5, a1 | Codes within the daily stop; `name+1@` and `name+2@` | 6 |
| Section 5, a3 | By phone, many alarms in one message | 12, 13, 14 |
| Section 5, a3 | The `messages` alarm reaches the owner | 13, 14 |
| Section 5, a4 | After 12:00: readers due and no run, without the sender | 15 |
| Section 6 | Wakes the sender at once · repeat key · never readable, never in the queue | 5 · 3 · 4 |
| Section 6 | 70 by Resend's own count, "tomorrow morning" | 6 |
| Section 6 | Blocked is checked before sending; unblocking by hand | 7 |
| Section 6 | At most one an hour; owners only; can't be switched off | 12, 13 |
| Section 6 | What it covers: holds, a report, bounces, refused with its reason, 3 days, not finished, never started, count, webhook | 10, 14, 15; b4 writes the last two |
| Section 6 | Untold after 24 hours turns `jc_health` red; never a name, address or home | 16; 14 |
| Sections 2 and 6 | The owner is told which: key, contact limit, domain, closed | 10 |
| Section 13 | Privacy and Help lines with each slice | 21 |

Not b3, so that nobody thinks they are done: runs, deletions, the lease and the weekly pass (b4); buttons to stop and resume, "last email accepted" in App Health (asked for in `DIG-plan.md` section 12), and the code screen (DIG-c). This slice writes "last email accepted" into `DIG-b-plan.md` as a DIG-c duty, so that it can't get lost.

## Decided (Claude), open to correction
- Decided (Claude): code emails need b4's key, because a key that can only send may not look up a blocked address ([Resend](https://resend.com/docs/dashboard/api-keys/permissions)). So b3 goes live without it and asks nothing of Zeeshan at Resend. The first real code email is b4's proof.
- Decided (Claude): codes live in `jc-email-send`, not a fourth function, because only that one may read the key. b3 makes the function with codes only; b4 adds the run.
- Decided (Claude): the every-minute job comes now, though the plan names b4's timer. One lost web call must not lose a code. b4 uses the same job.
- Decided (Claude): this replaces one half of b2's row 7: a code email that comes back no longer counts like a digest's.
- Decided (Claude): two spam reports of code emails within 30 days still hold everyone's digest. Resend counts reports for the whole account and may pause it, the limit is 0.08%, and a reporter needs a real mailbox, unlike a dead address. The owner is told by phone and undoes it with one line: `select jc_private.digest_resume();`
- Decided (Claude): the mark is a tag on the email, which Resend's messages carry back ([bounced](https://resend.com/docs/webhooks/emails/bounced)). It needs no list of sent codes and works after the account is deleted. A Broadcast has none, so a missing mark falls on the safe side.
- Decided (Claude): 3 in 24 hours and 6 in 30 days stop codes. Someone could stop new sign-ups for a while that way; it is the smaller harm, and the owner hears of it. A dead address costs one bounce only: after that Resend blocks it, and row 7 stops it.
- Decided (Claude): a code goes out while everyone is held by hand. A code isn't a digest, and the trial (DIG-d) needs confirmed readers before the hold is lifted.
- Decided (Claude): the code isn't in the subject, so a locked phone doesn't show it there.
- Decided (Claude): the owner's notification waits for 07:00 at night. Nothing the digest does needs an answer at 03:00, and a hold has already stopped it.
- Decided (Claude): `jc-push-send` is redeployed for the new words, so its `supabase-js` is pinned to `2.121.0` in the same step, as in b2's two. `jc-photo-purge` isn't touched, so that ROADMAP item stays open for it alone.
- Decided (Claude): the words for b4's alarms are made now, so that b4 needn't deploy the push sender again.
- Decided (Claude): live functions keep their signatures. New work goes into new functions; four bodies gain lines.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Making and checking a code | `jc_private.digest_code_new`, `jc_digest_confirm` (DIG-a1) | REUSE, unchanged |
| A function woken by the database with a single-use number | `jc-push-send`, `jc_cron_nonce_new`, `jc_push_due` | REUSE the pattern |
| A secret from Vault | `jc_digest_hook_secret` (b2) | REUSE the pattern |
| Queue, quiet hours, sending, removing dead phones | `push_enqueue`, `jc_push_claim`, `jc_push_done` | REUSE; `jc_push_claim` EXTEND |
| Who is due, places, limits | `digest_let_in`, `digest_due` (a4), tried and undone as `jc_digest_run_start` does | REUSE, unchanged |
| Alarms and holds | `jc_digest_alarms`, `digest_hold` (a3) | EXTEND: kinds, reason |
| Email look | `digest.ts` (b1) | REUSE |
| Health | `jc_health`, `commons-canary.yml` | EXTEND the first; the canary file isn't touched |

## Files
New:
- `supabase/commons/migrations/20261231100000_digb3_codes_alarms.sql`, undo `tests/sql/rollback/20261231100000_digb3_codes_alarms.down.sql`
- `supabase/commons/functions/jc-email-send/index.ts`, `codes.ts` (look up, send, report), `code-email.ts` (the words)
- `tests/sql/s92_digb3_codes_alarms.test.sql`, `tests/email/codes.test.mjs`
- `docs/plans/DIG-b3-go-live.md`, `docs/plans/DIG-b3-shared-changes.md`, `docs/qa/dig-b3-review-<date>.md`, `docs/qa/dig-b3/`

Changed:
- Live function bodies, same signatures: `jc_push_claim` (the owner's kind), `jc_digest_mail` (marked bounces), `jc_digest_get` (the state of a wish, only when there is one), `jc_health`
- `jc-push-send/push.ts` and `index.ts`; `jc-email-hook/hook.ts` (passes the mark on)
- `tests/push/push.test.mjs`, `tests/email/hook.test.mjs`; the lists in `00_grants`, `s85`, `s87`, `s88`; `MIN_CHECKS` in `tests/sql/copy/run.sh`
- `docs/plans/DIG-b-plan.md` (status, what b4 inherits, "last email accepted" under DIG-c)

Through the shared-changes file only: `docs/architecture.md`, `docs/plans/ROADMAP.md`, `docs/plans/LAUNCH-legal-help.md`, `docs/plans/PARALLEL-lanes.md`. Nothing under `commons/`, no gate file, no browser test.
Migration: made and rehearsed here, applied by the coordinator. It changes no resident's row, so no data probe.
Screens to match: no screen changes. The code email matches the digest's look.
Tier: data. Cost: none; one function call per code.

## What waits for a live step (coordinator, one at a time, after the reviews)
1. Compare before. Read whether an owner has a phone with notifications on, and whether an untold alarm is waiting. **If one is, stop before the migration,** because the watch would send it within minutes (at night, at 07:00). The coordinator first tells Zeeshan what it says. He then chooses: let it come as the first real one, or have it marked as read by hand, so that nothing comes. Recommended: marked as read, since he has just been told.
2. Deploy `jc-push-send`, so that it knows the new words, then `jc-email-send` (both `verify_jwt` off).
3. The migration. Then `jc-email-hook`, because the old database doesn't know a marked bounce.
4. Compare after, the checks in row 19, one canary run.
5. Read the three functions back (row 20). The pictures of the code email have been sent to Zeeshan (row 11). Then the merge.

Waits for b4: the key, and the first real code email to Zeeshan's own address, which also shows whether Resend's daily count includes Broadcasts.
Going back: the old `jc-email-hook`, then the undo file, then the old `jc-push-send`; delete `jc-email-send`. Nobody is a reader yet, so nobody notices.

## Premortem: three months on, this went wrong
| What happened | Prevented by |
|---|---|
| Someone got another person's code | Row 1: address and code from one call, one send |
| Three fake accounts stopped everyone's digest | Row 8 |
| Two people reported codes as spam on purpose, and everyone was held | Not prevented (row 9). The owner is told within the hour and lifts it with one line. Real reports could cost us the whole account |
| It stopped for two weeks and nobody knew | Rows 13, 15 and 16: the database looks, the phone tells, the canary checks both |
| The watch itself died | Row 16: red after an hour without it |
| Nobody could turn the digest on, on launch day | 70 a day; the rest get theirs in the morning (row 6), and the owner is told |
| The owner got a notification every hour for one fault | Told once (row 13). Only one that wasn't delivered comes again |
| Changing the push sender broke missing-pet alerts | Rows 12 and 18: all earlier push tests; the words go live before the database |
| `ok` went red for the digest and hid a real failure of something else | The answer names `digest_ok` apart; it is marked as read with one line (row 16) |
