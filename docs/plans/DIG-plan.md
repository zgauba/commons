# DIG — the Commons digest email: plan

**Help and Privacy Policy lines below wait for launch** (Zeeshan 2026-12-29): `LAUNCH-legal-help.md`.

Status (2026-12-30): the design is agreed and its database part (DIG-a1 to DIG-a4) is live since 2026-12-29. Nothing can send: the digest is off in every community, everyone is on hold, and there is no sender. Next: the sender, `DIG-b-plan.md`; where that plan differs about sending, it wins.
Sources: ROADMAP "Email" and "NTF", PN and FBM contracts, the digest mockup (2026-12-19), the sender code, Resend's docs read 2026-12-28.
Marks: **[V]** verified in the linked page or in this repo · **[I]** inference · **[T]** only a test can settle it.

## 1. The weakest part: the digest shares one Resend account with password resets

**Changed 2026-12-29: password resets go through Mailtrap now** (section 14, live). So a blocked address or a closed account at Resend no longer stops a reset. What is still at risk: the digest itself, its codes, the feedback and alert emails, and the good name of commons.ae. The rest of this section is as written on 2026-12-28, when resets still went through Resend.

A digest that annoys people can stop password resets for everyone, or for one person without anyone noticing.

| Fact | Source |
|---|---|
| Spam reports must stay under **0.08%** and bounces under **4%**; above that "your account may be shut down without warning" | [V] [acceptable use](https://resend.com/legal/acceptable-use), [limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits) |
| 0.08% is one report in 1,250 emails. 200 weekly readers get about 870 a month, so **one report is already over the line** | arithmetic; the period Resend measures over is not documented |
| An address that hard-bounces or reports spam is blocked for the **whole account**, "across all your domains and subdomains". That resident then gets **no password reset either** | [V] [suppressions](https://resend.com/docs/dashboard/emails/email-suppressions) |
| So a separate subdomain protects the domain's reputation but **not** against these two. A second free account to get around limits is forbidden | [V] same pages |

**What the plan does about it:** confirmed addresses only; one-tap unsubscribe; a slow start; one spam report pauses that person's digest and tells the owner, a second within 30 days holds every digest; blocked addresses show in App Health with the steps to unblock. It lowers the risk, it does not remove it. The full cure is a second sender for the digest: decision 3.

**Second weakest:** on an iPhone, links in an email open in Safari, not in the installed Commons app, and Safari usually isn't signed in there (`docs/architecture.md`, gap 18). So each line must be useful without tapping, and stopping the email or changing its language must work without signing in.

## 2. Recommended design

**A weekly email, "Your week on Commons", built from the live data at the moment of sending, sent one by one through Resend's normal sending, a few every 10 minutes in the morning.**

| Choice | Recommended | Why |
|---|---|---|
| How often | Weekly, on a fixed day per person | 80 a day serves 80 daily readers or 560 weekly ones (80 × 7) |
| What it is built from | Live tables, never a stored list of past notifications | Nothing already over, answered or withdrawn can appear, and no history of a person is kept |
| Who writes the email | The database returns each person's facts; the Edge Function turns them into HTML and text | **Departs from "our own database builds the finished email"** (Claude's line). Two languages and escaping are far easier to test in one TypeScript file, as `push.ts` shows. Changing sender still means changing one function |
| Which Resend product | Normal sending (`POST /emails`), not Broadcasts | See below |
| Which program sends | A new Edge Function, `jc-email-send`, in the same pattern as `jc-push-send` | An email fault must never delay a missing-pet push |

### 2a. Daily or weekly, through Broadcasts (2026-12-29; where another section differs, this one wins)

Replaces the "How often", "Which Resend product" and "What it is built from" rows above, and the 80-a-day pacing in section 7.

**The weekday is back** (Zeeshan 2026-12-29: "shouldn't we randomly assign the day for the weekly to help spread things out?"). Each weekly reader gets their own weekday, given evenly: the one with the fewest weekly readers, on a tie the soonest. They keep it, and see it on the settings screen and in the footer. So the weekday in sections 4, 5, 6 and 9 holds again. Replaced: "one fixed morning, the same for everyone", which this section said earlier the same day. Details: `DIG-a4-contract.md`.

| | Daily | Weekly |
|---|---|---|
| Covers | Today, tomorrow, and what is new since yesterday's | The next 7 days, from the reader's own day, and everything still waiting |
| Still waiting (parcel, borrow request) | Once, the first morning | Each week |
| Nothing to say | No email | No email |
| Arrives | Every morning | On the reader's own weekday, in the morning |
| Resend segment | One | One, filled each morning with that day's readers (the free plan has 3) |

**The setting:** Off, Daily or Weekly. Off is the default; Weekly is preselected when someone turns it on. One or the other, never both. The footer has "Get This Weekly Instead" in the daily one.

**One morning's run**
1. Commons works out each reader's sections from the live tables. Nothing to say: that reader is left out of today's segment.
2. It escapes typed text, builds the HTML and the plain-text values, cuts them to 2,048 bytes on tag boundaries, and updates the reader's Resend contact.
3. Only a reader whose update was confirmed today is in the segment. A failed update means no email that day, never yesterday's.
4. The Broadcast goes. Then every value is emptied and the segment cleared. If that fails, the next run may not start until it is done.

| Consequence | |
|---|---|
| Limits | Up to 1,000 contacts, no daily count [V]. The 100 a day stays free for codes and feedback, so the 80 stop goes; the 90 stop for codes and feedback stays |
| Speed | At 10 requests a second, 1,000 readers take about 2 minutes for updates and 2 for emptying, more with the segment changes [I] |
| Gap between building and sending | Minutes. Something withdrawn in that gap can still appear, unlike normal sending. Links open the live page |
| The key | Needs contacts and Broadcasts, so a send-only key is not enough. It can do anything in the account: Vault only, read by one function, security review |
| Privacy | Resend holds a list of readers' addresses, and their sections for minutes on the contact and 30 days in the sent email. The policy lines in section 5 must say so |
| Unsubscribe | Resend's link stops it at Resend. A webhook must switch the setting off in Commons too, or the app would say On |
| Resets | Not touched by the digest: they go through Mailtrap since 2026-12-29 (section 14). *Replaced: "one spam report or bounce still blocks that address for resets. Hence Amazon"* |

**Still to check** (in DIG-b, slice b1; `DIG-b-plan.md` section 9)**:** what Resend's unsubscribe page and the mail app's own button do; the webhook for an unsubscribe; whether removing a reader from a segment while a Broadcast is sending drops them; whether the bounce and spam limits count Broadcasts the same way.

**Amazon later:** *replaced 2026-12-29: resets moved to Mailtrap instead, and the digest stays on Resend (section 14). Amazon is only the second backup for resets.* As written before: SES has no Broadcasts, so moving there means normal sending, one email per person. The section builder and texts are written so that only the last step changes.

### Broadcasts or normal sending

| | Normal sending | Broadcasts |
|---|---|---|
| Free limit | 100 a day, 3,000 a month [V] [limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits) | Unlimited emails to 1,000 contacts [V] same page |
| Copy of residents' data at Resend | The sent email, 30 days [V] same page | The same, **plus** a contact list with every reader's address and their latest personal content |
| A different email per person | Yes | Only through contact values. Text or number; **no length limit is stated**, and whether HTML survives is not stated [V] [properties](https://resend.com/docs/dashboard/contacts/properties) [T] |
| Old content sent again | Not possible: built at sending | Possible if one update fails |
| Staggering over days | Ours | One Broadcast per day-group. Free plan has 3 segments, not 7 [V] [pricing](https://resend.com/pricing) |

This comparison is from before the test. **Broadcasts were chosen on 2026-12-29** (2a); normal sending stays the design for Amazon.

**Not settled:** Resend's guide calls "informative" email marketing and points marketing at Broadcasts ([guide](https://resend.com/docs/knowledge-base/what-sending-feature-to-use)). Its own scheduling page gives "a weekly digest email" as an example for the normal API ([page](https://resend.com/docs/dashboard/emails/schedule-email)), and it documents unsubscribe headers for people who keep their own list. I read that as allowed [I]. Ask Resend support, with decision 4.

### Other limits checked

| Fact | |
|---|---|
| The day is a UTC day, so it resets at **04:00 in Abu Dhabi**. Over the limit, an email is refused with `429 daily_quota_exceeded`, not queued. Received emails count too | [V] [limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits) |
| Replies carry the count used so far: `x-resend-daily-quota` (Free only) and `x-resend-monthly-quota` | [V] [rate limit](https://resend.com/docs/api-reference/rate-limit). Whether it includes emails Supabase sends through SMTP: [T] |
| 10 requests a second per team | [V] same page |
| Batch: up to 100 emails a call, with its own `headers` each | [V] [batch](https://resend.com/docs/api-reference/emails/send-batch-emails). **Not used:** single sends give one result per person and a fresh count each time |
| A repeat key stops double sending for 24 hours. The same key with a different body gives `409` | [V] [idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys) |
| `{{{contact.x}}}` works in Broadcasts only. Template values stop at 2,000 characters | [V] [variables](https://resend.com/docs/dashboard/templates/template-variables), [send](https://resend.com/docs/api-reference/emails/send-email) |
| Open and click tracking is off unless switched on | [V] [tracking](https://resend.com/docs/dashboard/domains/tracking). Ours: check in the dashboard. It stays off |
| Unsubscribe: `List-Unsubscribe` with an https address plus `List-Unsubscribe-Post: List-Unsubscribe=One-Click`; the POST must not redirect, and both headers must be covered by the DKIM signature | [V] [Resend](https://resend.com/docs/dashboard/emails/add-unsubscribe-to-transactional-emails), [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058). Whether Resend signs those two: [T] |
| Amazon SES: $0.10 per 1,000 without a plan, $0.16 on Essentials. A new account may only write to verified addresses until approved; first answer within 96 hours | [V] [pricing](https://aws.amazon.com/ses/pricing/), [approval](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html) |

## 3. What is in the email, and who gets which line

The content list was agreed on 2026-12-19. Below is its weekly version. Sections follow the app's order; an empty one is left out; **all empty means no email**. At most 5 lines a section, then "and 3 more".

| Section | Lines | Who gets them (checked at sending) |
|---|---|---|
| Your home | A neighbour has a parcel for your home · someone joined your home | Members of that home now |
| Events | You're signed up, next 7 days · new date or time · sign-ups open | Signed-up homes; for sign-ups open, homes not signed up, with places left |
| Courts | Your bookings, next 7 days · a coming booking was cancelled | Members of the home that booked |
| Pets | Someone saw your pet · missing now · found this week | Seen: the pet's home. Missing and found: everyone with Pets on, as in the app |
| Marketplace | Is it still available? · your listing ended | Who posted it |
| Borrow | Someone wants to borrow · your request was accepted or not · return dates in the next 7 days · overdue · still lending? | The lender or the borrower |
| Community Cats | Reports waiting (a number) · vet dates, next 7 days · road incidents (a number) | Cats volunteers or coordinators, per NTF-c's rule for each |
| Organizer to-dos | Numbers only: events to close, pins flagged, reports waiting | Admins of that section, checked at sending |

- **Left out:** "court in 1 hour" and "starts in 2 hours" (too late for a weekly email); community-wide news (rule 8).
- **Weekly is too slow for urgent things.** Missing pets and cancellations rely on push and the card in the app, and the settings screen says so.
- A borrow request lapses after 3 days and a parcel card after 7, so many never reach a digest. That is correct: only what is still open appears.

**Nobody is sent something they may not see:**
1. One function per section takes the person explicitly and applies the app's own rule. Where NTF has a shared rule (`push_market_ok`), the digest calls it; it doesn't copy it. No pretending to be the signed-in person.
2. Everything is decided in the same call that hands the email to the sender: member, home, section on, admin role, address still the confirmed one.
3. **Same limits as the phone text:** no neighbour's name, home number, phone number, last-seen note, typed message or location (decision 2). Allowed: event, court, own home's pet and listing titles, a missing pet's name.
4. Proof: a test community where every home, person and item carries its own marker word. Every section is built for every kind of person (resident, other home, no home, volunteer, each admin role, someone who just left, another community) and any marker they shouldn't see fails it. The same people are compared with the For You list.

## 4. The email, English and Arabic

Look: the one approved for the feedback email (`docs/brand.md` "Email"), which replaced the mockup's green header: ring over wordmark, date, heading, white cards on sand, dark version, system font. Needed: an Arabic wordmark picture and one icon picture per section, as new files under `commons/assets/email/`, live before the first send.

| | English | Arabic (draft) |
|---|---|---|
| Sender · Reply-To | `Commons <digest@news.commons.ae>` · `hello@commons.ae` | the same |
| Subject | Your week on Commons: 4 updates | أسبوعك في كومنز: التحديثات (4) |
| Heading | Your week on Commons | أسبوعك في كومنز |
| Example line | **Sat 24 Jan, 17:00** Tennis court, your booking | **السبت 24 يناير، 17:00** ملعب التنس، حجزك |
| Parcel | A neighbour has a parcel for your home. Open Commons to see where. | لدى أحد الجيران طرد لمنزلك. افتح كومنز لمعرفة مكانه. |
| Button | Open Commons | افتح كومنز |
| Footer | You get this because you turned on the weekly email. It comes on Tuesday mornings, only when there is something to say. | تصلك هذه الرسالة لأنك فعّلت البريد الأسبوعي. تصل صباح كل ثلاثاء، وفقط عند وجود جديد. |
| Footer links | Choose What's In It · Change Language · Stop These Emails | اختر محتواها · غيّر اللغة · أوقف هذه الرسائل |

- The subject holds only a number, so a lock screen shows nothing private. No greeting by name: it adds nothing.
- One text table for both languages in the sender, as in `push.ts`; counts use the "label: number" form in Arabic. Arabic runs right to left, with addresses and times kept left to right.
- Typed text (listing titles, pet names, court names) is cleaned, cut and escaped, and can't turn into a link, as in FBM. A plain-text part always goes with it.
- Links are plain `https://commons.ae/...` addresses with no personal code, except the two that work without signing in.
- Made-up readers for tests: everything on, one section, nothing, Arabic, very long lists, hostile titles. Target under 60 KB, because Gmail cuts very long emails [I].

## 5. What is stored, and for how long

| Table (all closed to the app, reached only by functions) | Holds | Kept |
|---|---|---|
| `jc_digest_prefs` | Account, language, sections, weekday, a fingerprint of the confirmed address (not a second copy of it), when confirmed, paused and why, a random unsubscribe code, last sent date, Resend's id of the last email | Until the digest is turned off or the account is deleted; then at once |
| `jc_digest_codes` | Account, scrambled 6-digit code, address fingerprint, tries | Until used, 24 hours at most |
| `jc_digest_queue` | A random id, account, due date, attempts. **No content** | Deleted as each one finishes; 7 days at most |
| `jc_email_days` | Per UTC day: how many of each kind, rolled over, failed, bounced, reported. No people | 90 days |
| `jc_email_events` (built in DIG-a3 as `jc_digest_mail_events`) | Ids of Resend's spam reports and bounces, so none counts twice. No person | 32 days: the 30 the count for everyone looks back, plus 2 for late messages. *Replaced 2026-12-29: "3 days"*, which covered only Resend's own repeats (about 28 hours [V] [retries](https://resend.com/docs/webhooks/retries-and-replays)) |

- Never stored: the email itself, who opened it, what was clicked. Nightly backups hold these rows as long as backups are kept.
- **Outside Commons:** Resend keeps each email and its content for 30 days, and a blocked address until someone removes it. Deleting an account cannot recall those 30 days, so the policy says so.

**Privacy Policy lines (English; Arabic twin at build):**
- §3, new heading "Weekly email (optional)": "Your choice of language and sections, the day it is sent, when you confirmed your address, and when the last one went. To send you the email you asked for."
- §6, Resend: "If you turn on the weekly email: your email address and that email. Resend keeps each email for 30 days. If an email can't be delivered or is reported as spam, Resend keeps that address on a list of addresses it won't write to."
- §8: "Weekly email settings: until you turn it off or delete your account."
- §9: "Emails already sent stay with Resend for up to 30 days."
- §4: the weekly email joins the list of things based on consent.
- Version: stays 1.1 with a new date, following Zeeshan's answer for PN, **if it goes live before residents are invited**. Later than that, §12 requires telling members in the app first.

## 6. Database functions, in outline

| Function | Called by | Does |
|---|---|---|
| `jc_digest_get`, `jc_digest_save(lang, sections)`, `jc_digest_off` | Signed-in member | Settings. Admin-only sections are refused for others |
| `jc_digest_code_send`, `jc_digest_confirm(code)` | Signed-in member | Confirms the address: 5 tries, 3 codes a day. Success picks the least full weekday; on a tie, the soonest |
| `jc_private.digest_<section>(person, community, home)` | Internal | One per section, the rules in section 3 |
| `jc_private.digest_enqueue()` | Timer, 08:50 Abu Dhabi | Queues today's readers |
| `jc_email_claim`, `jc_email_done` | Sender only | Hands over up to 5 people with their content; records results |
| `jc_email_link(code, action)` | The unsubscribe function only | Stop, or change language, by unsubscribe code |
| `jc_email_event(...)` | The webhook function only | Bounce, spam report, blocked |
| `jc_private.email_room(kind)` | All database email jobs | Is there room today and this month? |

Three Edge Functions, each doing one thing: `jc-email-send` (one-time timer code, as push), `jc-email-link` (unsubscribe), `jc-email-hook` (Resend's signed messages). A new Resend key that can only send, and only from commons.ae ([V] [keys](https://resend.com/docs/api-reference/api-keys/create-api-key)), goes in Vault with the webhook secret. One on/off switch per community, **off** at first.

## 7. Sending within the limit; resets never held

**Changed 2026-12-29:** resets go through Mailtrap, and the digest through Broadcasts, which have no daily count. So the 80 stop is gone, and the 90 stop only protects codes and alerts. The rest is as written on 2026-12-28.

Password resets go from Supabase straight to Resend. We can't queue or see them, so the only way never to hold one is to leave room. Invites are links, not emails (answer of 2026-11-17), so there are none to hold.

| Email | Stops when the day's total reaches | If stopped |
|---|---|---|
| Digest | **80** (rule 9) | Goes tomorrow, oldest first |
| Confirmation code, feedback and no-admin alerts | **90** | The code screen says "We'll email your code tomorrow morning"; alerts wait, as they do today after a failure |
| Password reset | never held by us | The last 10 are only for these |

- **A gap today:** the feedback email can go out every hour. After 80 digests by about 11:30, up to 16 more before the 04:00 reset would leave 4 for resets. Hence the 90 stop, a small change to two existing jobs.
- The total is Resend's own number from the last reply, or our count if higher. The first digest of the day is sent alone, to learn it.
- **Month:** digests stop at 2,700 of 3,000. 80 × 31 = 2,480, so this only bites when other email is heavy.
- **Pace:** from 09:00 Abu Dhabi (after the 04:00 reset, the 07:00 end of quiet hours and the 08:00 backup), 5 every 10 minutes: 80 take 16 runs, the last at 11:30. Nothing starts after 12:00.
- **Slow start** (2026-12-29): a limit on emails per morning, Daily and that day's Weekly together: 20 for two weeks (room for 140 weekly readers, or 20 daily ones), 40 for a week, 80 for a week, then none. Its reason now: `news.commons.ae` is a new sending address with no reputation. Built in DIG-a4, which counts mornings on which an email went out (14, then 7, then 7), not calendar weeks. *Replaced: "at most 20 a day for two weeks (room for 140 readers), then 40, then 80", where 80 was the daily limit of normal sending.*
- **Launch day:** if everyone turns the email on at sign-up, codes alone could reach the limit. The 90 stop protects resets; the screen lets people finish and confirm later.
- **Measured (rule 10):** App Health shows sent per kind, rolled over, failed, bounced, reported and blocked. The owner gets one phone notification a day at most, when anything rolls over or the total reaches 90. (ROADMAP proposed 80, but 80 is a normal full day.)

## 8. Unsubscribe, failures, bounces

**Three ways to stop:** the mail app's own Unsubscribe button; "Stop These Emails" in the footer; the switch in settings.
- The mail app's button goes to Resend, and Resend's message turns the digest off in Commons. *Replaced 2026-12-30: "posts to `jc-email-link`"*: a Broadcast can't carry our own unsubscribe address (`DIG-b-plan.md` section 2).
- The footer opens a small page, `commons.ae/email/`: **Stop These Emails**, or switch language. No sign-in. It says what happened, also for an old link that no longer works.
- Stopping deletes the settings row, including the language (agreed 2026-12-19).

| What happens | What Commons does |
|---|---|
| No answer, or a Resend fault (5xx) | Same key again in 10 minutes, 3 tries, then tomorrow |
| `409`, same key and different content | Treated as already sent, never sent again [T] |
| `429` daily or monthly | Stop the run; the rest wait |
| `401` or `403`, and `400` "API key is invalid" (added 2026-12-30: that is what a deleted key gives outside sending) | Stop everything; owner told |
| `400`, bad content | That one is dropped and logged by kind of error, never with its content |
| Permanent bounce, or "blocked" | Digest paused for that person; a card in the app: "We couldn't email you. Check your address." |
| Spam report | Digest **paused** for that person, until they confirm again; owner told. *Replaced: "digest off"; built as paused in DIG-a1.* A second within 30 days holds all digests until the owner resumes. Resuming doesn't restart the 30-day count |
| Three bounces within 30 days (DIG-a3); from DIG-a4 also at least 3% of the emails sent | All digests held; owner told |
| Address changed since confirming | Paused; the app asks to confirm the new one |

- Weekly: at most one digest in any 6 days (6, because a failed one comes a day later while the next keeps its day), whatever goes wrong, as long as the choice isn't broken off. Turning it Off and On again gives a new day, which can bring two closer together (`DIG-a4-contract.md`). Daily: at most one a morning. *Replaced 2026-12-29: "each person gets at most one digest in any 6 days", from before there was a daily one.*
- Gmail doesn't pass spam reports on ([V] [suppressions](https://resend.com/docs/dashboard/emails/email-suppressions)), so "no reports" doesn't mean nobody reported us.
- Unblocking an address is by hand in Resend, on purpose. Commons does look whether an address is blocked before it sends a code (`DIG-b-plan.md` section 6).

## 9. Settings and Help

**My Home → App → Notifications → Weekly Email**, a row that opens its own screen, with the same switches as today's groups.

- **Off:** "A short email once a week with what's coming up and what's waiting for you." Then bullets: what can be in it · "It comes in the morning, on a day we give you" · "Nothing to say, no email" · "Urgent things, like a missing pet, come as phone notifications, not here". Language, sections, then **Email Me a Code**.
- **Code:** a code, not a link, because a link would open Safari and not the installed app.
- **On:** "Every Tuesday, between 09:00 and 12:00, to z•••@example.com", sections, language, **Turn Off**. If a day was full: "This week's comes on Wednesday."
- **Paused:** why, and the one thing to do.
- **Stay in the loop** (sign-up) gets a box, not ticked. Ticking it offers **Daily** and **Weekly**, with Weekly already selected. The code is asked for there, and **Later** always works. Agreed by Zeeshan 2026-12-31; replaces the weekly-only box of 2026-12-17. Built in DIG-c.
- Screens to match: Notifications and its groups. No bare-element styles.

**Help pages (EN and AR):** Notifications (what, when, which day, stop it, change language, "it didn't arrive"), My Home → App, Getting started, Organizers (App Health's email numbers), Privacy. A test checks that Help names each section as the switches do.

## 10. Slices

| Slice | What | Needs | Proof |
|---|---|---|---|
| **DIG-0** First test | Part B passed 2026-12-29; part A moves to DIG-b | Zeeshan's go | Results table here; pictures from Gmail and Apple Mail, light and dark, EN and AR; test contacts and key deleted |
| **DIG-a** Database | Tables, settings, codes, section rules, queue, counts. Nothing can send | NTF-c live; DIG-0 | New SQL slice on the rehearsal copy: the marker test, each stop level, one weekly per 6 days and one daily per morning, deletion; database and security reviews; live compared before and after |
| **DIG-b** Sender, in five slices (`DIG-b-plan.md`) | Three functions, the texts, the `/email/` page, telling the owner. Codes stop at 70 a day; *replaced: the 90 stop in the two existing jobs*. Deployed, everyone still on hold | DIG-a | `tests/email/` in CI: exact EN and AR text for the made-up readers, every failure row in section 8, forged webhook refused, opening the link stops nothing; security review |
| **DIG-c** App | Settings, sign-up box, App Health, Help, Privacy Policy | DIG-b | Browser specs EN and AR, Chromium and WebKit; pictures at 320 and 375 px; accessibility, Help and legal specs |
| **DIG-d** Trial | On in `e2e` for our own accounts, two weekly rounds, then on for Jubail at the launch gate | DIG-c; go for Resend's bounce and spam test addresses | Two rounds arrive on the right day; every line compared with the app; a bounce and a spam report handled; a password reset arrives on a digest day; Unsubscribe pressed in Gmail and Apple Mail |

Lanes: DIG-a and DIG-b touch the shared sender and live migrations, so one at a time with NTF and NTK.

### DIG-a ships in four parts (2026-12-29; three until DIG-a3 was split)
| Part | Holds |
|---|---|
| **DIG-a1** Settings (`DIG-a1-contract.md`) | Off, Daily or Weekly, language, sections, the code, the link that stops it, what a bounce or spam report does, deletion, the switch per community. Its table "What each section will contain" is what a2 builds |
| **DIG-a2** Content | What each section says for one person, daily and weekly. Read only |
| **DIG-a3** The list and the stops (`DIG-a3-contract.md`) | Remove people from Resend's list; stop one person, or everyone after repeated reports or bounces; what the owner must be told; how long building takes |
| **DIG-a4** Run (`DIG-a4-contract.md`) | One morning's run: who is due, the weekday per reader, hand over readers, confirm each, finish, empty Resend again; the slow start; count emails |

**DIG-a2's contract needs a full row for each of:** the marker test (nobody sees what they may not see) · daily versus weekly content · nothing to say means no email.

**Still owed later:** telling the owner (DIG-a3 and DIG-a4 write down what, DIG-b tells). The test that every notification kind has a digest decision is in DIG-a3.

**DIG-b must also** (from DIG-a1's reviews): send a code only to the address `digest_code_new` returns with it · refuse a second code within a minute, for double taps · change nothing when a link is only opened, for Weekly and the language as well as for stopping · keep link codes out of function logs · check the signature of Resend's messages and pass on the event's own time · reach `digest_code_new`, which no API role can call, through a function for the server key only · decide what a new sign-up does after a bounce or spam report, since Off forgets it · keep code emails within the daily stop: `name+1@` and `name+2@` count as two addresses but are one mailbox.

**DIG-b must also** (from DIG-a4): the list "Left for DIG-b" in `DIG-a4-contract.md`. And from its reviews:
- **Hand-overs never answered:** `jc_digest_run_check` names them (`unanswered`). Before sending, look each one up at Resend and take it out: Commons may not know that contact, so it can't be in `out`. `jc_digest_run_emptied` says the same per contact (`answered: false`): confirm it only after looking.
- **Never update a contact's address in place, and never report an id for another address than the one the contact holds.** Commons can't see that: it stores no address with the id. Test it in DIG-b. A reader with a new address comes without a contact id, and the old contact is on the list to delete.
- **An id must belong to the reader it is reported for.** Commons refuses mixed-up ids it can recognise, not a contact it has never heard of.
- **Delete before starting a run.** Commons refuses a contact that still waits to be deleted, for anyone but the person it is still linked to. So someone who turned the digest off and on again, or took over another member's old address, could miss an email if Resend gives the same id again, each morning until the deletion works. Deleting first prevents that; DIG-a3's alarm after 3 days shows a deletion that keeps failing.

**DIG-c must also** (from DIG-a4's reviews): word "waiting for a place" so that it is also true for someone who gave a place up and comes back while there is room: they get it at the next morning's run, not at once.

**A restore from backup** doesn't bring back triggers on `auth.users`: `jc_users_offboard` and `jc_users_digest_moved` have to be made again from their migrations.

**Weekly morning:** each reader has their own weekday, given evenly (Zeeshan 2026-12-29, section 2a). *Replaced: "Monday recommended, Zeeshan to confirm".*

**Where the code differs from this plan** (found while writing DIG-a1; DIG-a2 settled 1 to 7, see `DIG-a2-contract.md`):
1. Events don't store when sign-ups opened. "Sign-ups opened, new" needs a small column in DIG-a2: `jc_events.signups_opened_at`.
2. "Pet found: everyone, as in the app" is wrong: today only people who were told it was missing, or who marked it Seen, hear it. The digest says it to everyone with Pets on.
3. `push_market_ok` knows only "due tomorrow" and "one day overdue", and "accepted" stays true for the whole loan. Use For You's return-date rule, and a date limit for answers.
4. `push_vet_cats` covers only today and 7 days ahead. Use `cat_vet_dates` with `cat_on_station`.
5. "Someone saw your pet": the phone skips your own sighting; For You doesn't, and shows 24 hours only. Use the phone's rule.
6. For You counts full-home requests (`over_cap`) for Events organizers, who can't open them. The digest shows them to community admins only.
7. The rules for events, bookings, pets and parcels still sit inside `jc_push_claim` and `jc_home_for_me`. DIG-a2 extracts nothing and compares with the real functions in a test (`s86`).
8. Turning off, or deleting an account, must also delete the contact at Resend. DIG-a3 builds the list of contact ids for that.
9. Section 5's policy lines describe only a weekly email. It is Daily or Weekly, and Weekly has a weekday again, which DIG-a4 adds. `LAUNCH-legal-help.md` P3 has the facts of what is live; DIG-a4 adds the weekday there.

**What it needs from NTF-c** (its contract isn't in this checkout yet):
1. The final kinds in `jc_push_kinds`, each with section and admin role, including new member, Cats and admin kinds.
2. One admin check that takes a person, community and role. Today's `push_is_events_admin` covers Events only.
3. Cats, home and admin rules written as "is it still true for this person?", as `push_market_ok` is, so the digest can call them.
4. The rules for events, courts, pets and parcels in the same form. Today they sit inside `jc_push_claim`. If NTF-c doesn't move them, DIG-a does.
5. An owner-only notification kind, for "email limit reached".
6. Final section names and order in both languages.

## 11. The first test

**Needs Zeeshan's go and the addresses, given in chat and never written in this public repo.** Three of our own addresses: one Gmail, one Apple Mail, one either. Invented content. Up to 9 emails, on a day with no other sending. Run from the Mac with a temporary key, deleted afterwards.

**Part A, normal sending (5 emails)**

| # | Send | Settles |
|---|---|---|
| A1 | English, every section | Look, light and dark; do links arrive unchanged; what do the count headers say? |
| A2 | Arabic, every section | Right to left, numbers, Arabic wordmark |
| A3 | One section only | No gaps where the others were |
| A4 | Very long lists, hostile titles | Is it cut in Gmail; do titles stay plain text? |
| A5 | One short email, sent twice with the same key, then with one word changed | One arrives; the third call answers `409` |

On A1, view the original message: `dkim=pass`, `dmarc=pass`, and both unsubscribe headers in the signature's `h=` list. Then request one password reset and send A2: did the count include the reset?

**Part B, one Broadcast (3 emails), the test ROADMAP asks for**

| Contact | Value of the section | Settles |
|---|---|---|
| 1 | A formatted section | Does HTML survive in a contact value? |
| 2 | None (`null`) | Does the section vanish cleanly? |
| 3 | Over 2,000 characters of Arabic | Refused, cut or whole? |

Schedule it 15 minutes ahead and change contact 1's value after scheduling: which version arrives? Then delete the contacts, the property and the Broadcast.

**Reading the results:** A passes → build as planned. The unsubscribe headers aren't signed → the footer link and the settings still work, but the mail app's button may not show: ask Resend before DIG-b. The count leaves out resets → lower the digest stop from 80 to 70. Part B changes the plan only if A fails.

### Result of part B, 2026-12-29: passed

One Broadcast, invented content, three of our own contacts, scheduled 6 minutes ahead. Sent within a minute of its time; all three delivered.

| Question | Answer | What it means for the design |
|---|---|---|
| Does HTML survive in a contact value? | Yes, unchanged, link included, as Gmail received it | Each section can be a ready-made card. **Nothing is escaped by Resend**: typed text must be escaped by us before it is stored |
| Does an empty section vanish? | Yes, no leftover text or markup | No conditions needed in the layout |
| Long Arabic | Over **2,048 bytes** a value is refused with `422` (about 1,000 Arabic letters, tags included). Split over three neighbouring values it arrived whole: 38 of 38 lines | Several values per section, or shorter sections; the sender cuts on tag boundaries and checks bytes, not characters |
| Which version arrives when a value changes after scheduling? | The **new** one | Values are read at sending. A failed update would send yesterday's text, so values are emptied after each send and a reader whose update fails is left out that day |
| Plain-text part | Resend makes it from the layout **before** filling in the values, so a formatted section shows raw tags there | We supply our own text version with its own plain values |
| Unsubscribe link | Resend's own link arrived in each email, and the phone's mail app shows its own **Unsubscribe** at the top | What pressing each one does is still to be checked |
| Dark mode, on the phone | One mail app turns the whole email dark and stays readable; another keeps the white page but turns links pale blue, hard to read on white | The layout sets its own link and button colours, light and dark; check both apps in part A |
| Sender picture | A plain letter or a generic building | Optional, later |

All three went to the inbox (the Gmail copies labelled Updates), the cards look right in Apple Mail, and each person got their own content (Zeeshan, 2026-12-29).
The test contacts, values and segment are deleted; a sent Broadcast can't be, so one line stays in Resend's history.

**So: daily or weekly, the reader's choice, through Broadcasts.** Section 2a has the design. Section 1 mattered more with a daily email, so password resets moved to Mailtrap the same day (section 14).

## 12. Premortem: it is three months on and this went wrong

| What happened | Prevented by | Seen by |
|---|---|---|
| Resend paused the account; nobody could reset a password | Section 1; decision 3 | The daily canary doesn't cover this: DIG-b adds "last email accepted" to App Health |
| A resident got another home's booking or parcel | Section 3: one rule, checked at sending, marker test | Marker test in the SQL suite, every change |
| One person got the same email twice, or 80 people did | Repeat key; one weekly per 6 days and one daily per morning, in the database | Count per day |
| It silently stopped sending | Queue older than a day turns App Health red | `jc_health`, which the canary already reads |
| Everyone's landed in spam | Slow start; confirmed addresses; text part; no tracking | Ask the trial readers; no tool tells us |
| It was dull, so people reported it | "Nothing to say, no email"; only open items; 5 lines a section | Turn-offs per week (a number only) |
| The digest said something was open that had just closed | Built at sending; links open the live page | Trial comparison |
| A new section was added to the app and forgotten here | A test fails when a notification kind has no digest decision (in or "push only") | CI |
| Launch-day codes used up the day | 90 stop; confirm later | App Health |

## 13. Cost

| | |
|---|---|
| Now | **$0**: Resend Free, Supabase Free. About 19 sender runs a day |
| Over about 560 readers, or for a separate sender | Amazon SES: 2,480 emails a month cost about $0.25 to $0.40. A few days' wait for approval, and one function changed |
| Alternative | Resend Pro, $20 a month, no daily limit, but resets and digests still share one account |

## 14. Decisions only Zeeshan can make

**Update 2026-12-29 (Zeeshan):** the Broadcast test (section 11, part B) comes first and decides the design: "if it works we can go to
daily digest", and "maybe we give people the option of a daily digest or a weekly digest". This replaces "Part B changes the plan only
if A fails" (section 11) and holds decision 1 below until the test is read. Passes: daily or weekly, the reader's choice, through
Broadcasts. **It passed on 2026-12-29:** section 2a.

1. **Weekly, on a day Commons picks?** Example: you turn it on Sunday, Tuesday has the fewest readers, so yours comes every Tuesday morning. This replaces "daily only for the first version". **Recommended: yes.** Choosing your own day can come later.
2. **May the email name neighbours?** The mockup you liked says "Villa 212 would like to borrow your ladder" and "Omar joined your home". The phone version says "A neighbour would like to borrow it". Resend keeps each email for 30 days. **Recommended: no names or home numbers, as on the phone.** The app shows them after a tap.
3. **Apply to Amazon for a second sender now?** Example: two people press "spam", Resend pauses us, and nobody can reset a password. With Amazon ready, only the digest stops. **Recommended: launch on Resend, apply to Amazon now (free until used), and move the digest there once approved and tested, or at 400 readers at the latest.** It needs your AWS account and adds Amazon to the Privacy Policy.
4. **Which address goes in the footer?** For bulk email, Resend asks for "a valid address and company name". Example: "Commons · Jubail Island, Abu Dhabi · hello@commons.ae". **Recommended: exactly that, never your villa.** Ask Resend support whether it is enough, and whether a weekly digest may use normal sending; if not enough, a PO box.
5. **When someone turns the email on, are all sections ticked?** Rule 6 says each is off until chosen; for phone notifications you said all should start on. Example: Sara taps Weekly Email and sees seven ticked boxes, unticks Marketplace, then confirms. **Recommended: all ticked, shown before anything is sent.** Organizer to-dos follow the same rule and show for organizers only.

Part B of the first test is done. Part A (look, Arabic, password reset on the same day) runs with the real layout in DIG-b.

**Answered (Zeeshan 2026-12-29: "as recommended"):** 2: no names or home numbers. 3: apply to Amazon now as the second sender. 4: the footer
address as written above. 5: all sections ticked, shown before anything is sent. Decision 1 is replaced by daily or weekly, the reader's choice (2a);
its other half, a weekday Commons picks for each weekly reader, was agreed later the same day (2a).

**Changed 2026-12-29 (Zeeshan: "lets switch password reset to mailtrap so we mitigate the spam risk"); replaces decision 3 and every "Amazon later"
line above:** the digest stays on Resend and **password resets move to Mailtrap**, so a spam report or a blocked account at Resend can't stop a reset.
- Mailtrap Free: 4,000 a month, 150 a day, free forever, no card, SMTP, contents kept 3 days ([pricing](https://mailtrap.io/pricing/), [plans](https://docs.mailtrap.io/account-and-organization/billing/plans), read 2026-12-29). Backup: Mailjet Free, then Amazon SES.
- Done: `commons.ae` added, three CNAME records in Cloudflare (`mt71`, `rwmt1._domainkey`, `rwmt2._domainkey`, DNS only), nothing else changed; open and click tracking off.
- Switch only after a test: inbox at both addresses, no logo or added footer, the reset link exactly as written, no tracking pixel. Then a real reset.
- With it: the Privacy Policy (EN and AR) names Mailtrap for account emails and Resend no longer does; the 90 stop in section 7 is then only for codes and alerts (replaced 2026-12-30 by a stop at 70 for codes, `DIG-b-plan.md` section 6); the "sent, resets" count leaves Resend.
- **Live 2026-12-29:** the test passed (inbox at both addresses, no logo or footer, link unchanged, no pixel), Supabase's SMTP now points at `live.smtp.mailtrap.io:587`, and a real reset went out through Mailtrap and arrived. Supabase's key there is `supabase password resets`. Not done again: opening the reset link (unchanged since PRE row 6).
- **Before launch:** check Supabase's hourly email limit (its guide says 30 an hour once custom SMTP is on).
- **Still shared: the reputation of commons.ae.** So the digest sends from `digest@news.commons.ae` (Zeeshan set it up 2026-12-29), its own domain in Resend; its three records (`send.news`, `rsend.news`, `resend._domainkey.news`) are in public DNS and every earlier record is unchanged. To confirm: Resend shows it as verified, with tracking off (free plan: 3 domains; each subdomain is added on its own, [domains](https://resend.com/docs/dashboard/domains/introduction), read 2026-12-29). It starts with no reputation, so the slow start stays.

## 15. Decided (Claude), open to correction
- 09:00 rather than the 07:00 example, so it follows the 08:00 backup and quiet hours.
- Sender: `digest@news.commons.ae`, its own domain at Resend (Zeeshan set it up 2026-12-29, section 14). It keeps the digest's reputation apart from commons.ae; it doesn't fix the blocking per account (section 1). *Replaced: "sender stays `digest@commons.ae`, no subdomain now".*
- "Change Language" and "Stop" work without signing in; "Choose What's In It" needs sign-in.
- One digest per person, not per home: two adults in a home may both get one.

**ROADMAP lines to update once agreed:** Email rules 3, 6 and 9; "Daily only for the first version"; the sign-up box wording; "our own database builds each person's finished email"; the subdomain idea; the 80-a-day alert.

**Confidence:** 0.85 on the design; 0.6 on Resend being content with a digest through normal sending; 0.5 on how strictly it applies the 0.08% rule at our size.
