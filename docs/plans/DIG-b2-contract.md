# DIG-b2: contract: stopping the digest from the email itself
Status: agreed 2026-12-30 (intent check PASS before any code); built and reviewed; database change, functions and webhook live 2026-12-30, the page live with #272
Plan: `docs/plans/DIG-b-plan.md`, slice b2 (sections 5, 6, 7). It builds three things: the small page `commons.ae/email/` that the links under the digest open, the function behind its buttons (`jc-email-link`), and the function that hears from Resend when someone unsubscribes, an email comes back, or a digest is reported as spam (`jc-email-hook`). **Nothing here can send an email. The digest stays off in every community and on hold for everyone.**

Zeeshan's words:
- 2026-12-30, asked how to go on with b2, "Stopping": he picked "Plan it, then build it". He was told: pictures of the page come to him before it goes live, and the digest stays off.
- 2026-12-30: "start round 1, with the digest, the Cats redesign and the join-request fix each in its own worktree".
- 2026-12-30, on b1's email: "Much better", with the links Change Language, Stop These Emails and, in a daily one, Get This Weekly Instead.

## Words used below
| Word | Means |
|---|---|
| Reader's code | 32 letters and digits, different for each reader, in the links under their digest. Whoever has it can stop that digest, make it weekly or change its language, and nothing else |
| Message | What Resend sends to Commons by itself when something happens to an email or a contact |
| Webhook | The setting at Resend that says where messages go. The free plan has one |

## The page
| Opened from | Button on top, filled | Below it, outlined |
|---|---|---|
| Stop These Emails | Stop These Emails | Get This Weekly Instead (daily readers only) · the other language |
| Get This Weekly Instead | Get This Weekly Instead | Stop These Emails · the other language |
| Change Language | «أرسلها بالعربية» in an English email, "Send Them in English" in an Arabic one | Stop These Emails · Get This Weekly Instead (daily readers only) |

| After | It says (EN) | It says (AR) |
|---|---|---|
| Stopped | "You won't get these emails any more." with "You can turn them on again in My Home." | «لن تصلك هذه الرسائل بعد الآن.» «يمكنك تفعيلها من جديد في منزلي.» |
| Weekly | "From now on it comes once a week." | «ستصلك من الآن مرة واحدة في الأسبوع.» |
| Language | "Your next one comes in English." | «ستصلك الرسالة القادمة بالعربية.» |
| A link that no longer works, or no code | "This link no longer works. These emails may already be off. If you still get them, write to hello@commons.ae and we'll stop them." | «هذا الرابط لم يعد يعمل. ربما أُوقفت هذه الرسائل بالفعل. إذا كانت لا تزال تصلك، راسلنا على hello@commons.ae وسنوقفها.» |
| No connection, or no answer in 15 seconds | "That didn't work. Check your connection and try again." The buttons stay | «لم ينجح ذلك. تحقق من اتصالك وحاول مرة أخرى.» |

## Done when
Rows 1 to 11 are proved first, on the Mac, the rehearsal copy and GitHub. Then the database change, both functions and the webhook go live from the branch, and rows 12 to 15 are proved, still before the merge. Only row 16 needs the page on commons.ae, so only that one comes after the merge.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Opening a link changes nothing.** Each of the three links under the email opens the page signed out, and no call leaves the page until a button is pressed: none to Supabase, and no visit count. The function changes nothing for GET, HEAD or OPTIONS; only a press (POST) does | New `tests/e2e/specs/email-page.spec.js`, English and Arabic: every request recorded, none before the press. `tests/email/`: GET, HEAD, OPTIONS, PUT and DELETE make no database call. **Ran 2026-12-30:** `email-page.spec.js` rows 1 and 3, also signed in and with a sign-in that ran out; `link.test.mjs` row 1 | Pass |
| 2 | **Each button does one thing, once.** Stop ends the digest; Weekly makes a daily one weekly; the language button changes the email's language. The page then says what happened, as in the table above. While it waits the buttons can't be pressed again. There is no way to ask for Daily, on the page or by calling the function | `email-page.spec.js`: each button's call and its words, a double tap makes one call. `tests/email/`: only `stop`, `weekly`, `en`, `ar` are passed on; `daily`, empty and anything else are refused. **Ran 2026-12-30:** `email-page.spec.js` row 2, all four kinds of email; `link.test.mjs` row 2 | Pass |
| 3 | **The page opens in the email's language**, with the button for the link that was tapped on top. A weekly reader isn't offered Weekly. It doesn't change the language Commons itself uses on that phone. To know this, the links in the email now also say the language and Daily or Weekly, for example `/email/#<code>-stop-ar-weekly` | `email-page.spec.js`: all combinations of three links, two languages, daily and weekly; the stored app language is the same before and after. `tests/email/`: exact links of readers A, B and D. **Ran 2026-12-30:** `email-page.spec.js` rows 1 and 3; `digest.test.mjs` rows 3 and 9 | Pass |
| 4 | **Old, wrong and missing codes** say so in the words above, never an error page, and never whether a reader exists. A lost connection keeps the buttons and says to try again | `email-page.spec.js`: each case, both languages; `tests/email/`: a code of the wrong shape makes no database call, and gets the same answer as an unknown one. **Ran 2026-12-30:** `email-page.spec.js` row 4; `link.test.mjs` row 4 | Pass |
| 5 | **The code stays private.** It is after the `#`, so it isn't in the address the server receives; the page sends it only in the body of the press, and keeps it nowhere on the phone. Neither function writes a body, a code or an address to its log, also not in an error | `email-page.spec.js`: the code in no request address, no Referer, no storage. `tests/email/`: everything logged is captured in every case, errors included, and searched. **Ran 2026-12-30:** `email-page.spec.js` row 5; `link.test.mjs` rows 4 and 5; `hook.test.mjs`, every case | Pass |
| 6 | **Only Resend's own messages count.** Checked over the untouched text with the shared secret. Refused with no database change: no signature, a wrong one, one changed letter in the text, another message's signature, a date more than 5 minutes old or ahead, another secret, a text over 256 KB. Accepted: the right signature alone, or among several (Resend sends two while a secret is being changed). With no secret set, everything is refused | `tests/email/`: each case, and Svix's own published example as a known-good value. **Ran 2026-12-30:** `hook.test.mjs` row 6; see the corrections below | Pass |
| 7 | **Each message does the right thing:** a contact now unsubscribed turns the digest off; a permanent bounce or a blocked address pauses it as "bounced"; a spam report pauses it as "reported". These change nothing: a contact update that isn't an unsubscribe, a bounce that isn't permanent, any other kind of message, and a bounce, block or report of an email not sent by `digest@news.commons.ae` (feedback and alert emails). Code emails (b3) are the digest's own: they go from the same address, `digest@news.commons.ae`, so a bounce, block or report of one counts exactly like a digest's. The time passed on is the message's own top-level date, not the date the email or the contact was made, and the id is the email's | `tests/email/`: one example of each in the shape Resend's documentation shows, with the exact values handed to the database; a code email's bounce, block and report among them. **Ran 2026-12-30:** `hook.test.mjs` row 7 | Pass |
| 8 | **An unsubscribe that arrives late can't undo a newer choice**, and the same message twice counts once | New SQL slice `s89`: messages dated before and after turning on again; the same message twice, for all three kinds. **Ran 2026-12-30:** `s89`, in the rehearsal | Pass |
| 9 | **A message that couldn't be recorded isn't lost silently.** The function answers with an error, so Resend tries again (8 times over about 28 hours). If one still fails an hour after it happened, or can't be read at all, an alarm is written for the owner, at most one a day. A correctly signed, readable bounce, block or report whose email id is missing or has the wrong shape is checked before anything is recorded: nothing is passed to `jc_digest_mail`, the answer is an error, and the alarm is written at once. It holds nobody and has no address in it. Sending it to his phone is b3 | `tests/email/`: the answer in each case, with a missing, an empty and a malformed id; `s89`: alarm after an hour and not before, one a day, the hold unchanged. **Ran 2026-12-30:** `hook.test.mjs` row 9; `s89` H29 to H39 | Pass |
| 10 | **Only the server can reach what is new in the database.** The secret comes from Supabase's Vault and can be read only with the server key; a signed-out visitor and a member can call none of it. No secret is in the repo | `s89` and `00_grants`: refused for both; service_role +2, anon and authenticated unchanged. Full SQL suite on the rehearsal copy, and again after the undo. A search of the diff. **Ran 2026-12-30:** `s89` H02, `s85` D28; rehearsal 8,435 checks; after the undo 8,371, and the structure is as before; secret scan: none found | Pass |
| 11 | **It looks like Commons:** like the page for a section that is switched off, with the usual top bar and language button. English and Arabic, light and dark, 320 and 390 px; nothing off the side, buttons on one line and 44 px high, text at least 4.5:1, usable by keyboard and read aloud when the words change. **Zeeshan has seen the pictures and accepted them before the page goes live** | Pictures beside its reference screen in `docs/qa/dig-b2/`; the page added to the lists the accessibility, one-line-button, light and dark, header and security-rule specs already walk; his word quoted in the review (HUMAN) | Pass (HUMAN) |
| 12 | **Nothing else changes.** No email can be sent: neither function calls an email service. The hold and the switch are untouched. The digest's text is as in b1 except its links. Every other page is as before | `tests/email/`: no web call out of either function; b1's exact-text tests with only the links changed; full browser suite on GitHub; `compare_live.sh` before and after: 0 unexplained; read on live: held, off everywhere, 0 readers | Pass: GitHub's full suite green at `6e3c4b53`; live 0 unexplained before and after, still held, off everywhere, 0 readers (review, "Going live") |
| 13 | **The live functions answer, before the merge.** A press with a made-up code gets the answer for a link that no longer works and changes nothing; a message with a made-up signature is refused and changes nothing | Both functions' answers, and the digest tables counted before and after, in the review | Pass |
| 14 | **The webhook works with a real message, before the merge.** First checked that Resend has none. It listens to four kinds: contact updated, bounced, complained, suppressed. A test contact with Resend's own test address, unsubscribed by hand, gives a message that Commons accepts. No email is sent. The contact is deleted afterwards | Resend's list of webhooks before and after, and its delivery log with the answer 200, without addresses | Pass, as re-agreed below (HUMAN) |
| 15 | **Before the merge, which message each kind of unsubscribe gives has an answer, or "still unknown" with the reason:** the mail app's own button, and the button on Resend's page. Tried on b1 emails already in Zeeshan's inbox, so no new email is sent. How a bounce or a spam report of a real digest shows stays open until the trial (DIG-d) | The answers table in the review; if no message comes, the weekly pass in b4 becomes daily and the plan says so | Pass, as re-agreed below (HUMAN) |
| 16 | Post-merge: **the live page works.** On commons.ae a made-up code gives "This link no longer works", in both languages, and the changed files match the merge | Pictures of the live page and the file compare, in the review | Pass, 2026-12-30 (review, "The live page") |

Re-agreed 2026-12-30: #14 the real message came from Resend's own Unsubscribe link in one of b1's test emails, not from a test contact unsubscribed by hand. It reached Commons as "contact updated", unsubscribed, and was accepted with 200. No contact had to be made or deleted: the list was already empty. Zeeshan: "we can forego this last test... it should work... no need to test gmail's functionality".
Re-agreed 2026-12-30: #15 the link in the email has its answer (as in #14); the mail app's own button stays "still unknown", because Zeeshan chose not to test it (same words). So the weekly pass in b4 runs daily until the trial shows it, and `DIG-b-plan.md` says so.

Corrected 2026-12-30, after the reviews (the table above is as it was agreed):
- **Row 6, no usable secret:** nothing is accepted, as the row says, but the answer is an error (500), not "refused" (401), and the alarm is written at once. It would be our own mistake, and with a 401 nobody but Resend would know. Resend then sends the message again.
- **Row 1, signed-in phones:** the page doesn't load the Supabase client at all (`commons/email/no-client.js` stands in its place). With it, a phone whose sign-in had run out renewed it before any press.
- **Row 5:** once a press has worked, or the link turns out to be dead, the code also leaves the address bar. Until then it stays, so that a reload works.
- **Row 10:** who may call what is proved by `s89` H02 and `s85` D28. `00_grants` needed no change.
- **Main risks, the link's shape:** `email-page.spec.js` does take its links from `digest.ts`, but GitHub doesn't start the browser suite for a change to `digest.ts` alone. So `tests/email/digest.test.mjs` (row 9) also reads the page's own pattern and matches it against every link, in both languages, daily and weekly.
- **Row 6, the secret can't be read from the database:** also an error and an alarm at once. If the alarm can't be written either, the answer is still an error.
- **The page after a press:** only the result, no buttons (Zeeshan, 2026-12-30: "Yes, keep it simple (Recommended)"). A reload shows the same result again. Only the action and the page's language are kept, in that one entry of the tab's history; not the code, and nothing in the phone's storage.

Decided (Claude): the language and Daily or Weekly are added to the links in the email. Without them the page would open in English for an Arabic reader, or would have to ask the database before anything is pressed. No real digest has been sent, so no old link breaks; b1's test emails held invented codes.
Decided (Claude): after a press the page never says "you were not signed up". An old code and a digest already off look the same to it, so the words are true for both.
Decided (Claude): stopping needs one press and no "Are you sure?": it is what the link promised, and it can be turned on again.
Decided (Claude): the page isn't counted in the visit numbers. That would be a call before the press.
Decided (Claude): the function accepts calls from any website address, because the code is what protects it, and it uses no cookies or sign-in.
Decided (Claude): the page's words live in its own file, as the Privacy Policy's do, not in a pack that every page loads. So no other page's file changes while the redesign lane works on them.
Decided (Claude): a message from Resend that can't be read is answered with an error, not "fine", so it can be sent again after a fix. Resend switches off a webhook that keeps failing and emails the account; b4's weekly check looks for that too.
Decided (Claude): real bounces and spam reports are not tested here. b1 showed that Resend's test addresses don't show them for a Broadcast, and a spam report would count towards the hold. DIG-d already has this row.
Decided (Claude): the order of going live: Zeeshan accepts the pictures; the migration, then both functions, then the webhook go live from the branch and are proved (rows 12 to 15); then the merge puts the page live (row 16). Nobody gets a digest, so no reader can meet a link before its page exists.
Going live: the order, the commands and Zeeshan's steps are in `docs/plans/DIG-b2-go-live.md`. Corrected 2026-12-30: the webhook's secret exists only once the webhook does, so it goes into Vault straight after the webhook is made, and no contact is touched before that. The migration is `20261230150000`: `20261230140000` was already live, and versions go up.
Decided (Claude): code emails go from the digest's own address, so that b3 can't pick another one unnoticed.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| A page without sign-in, with top bar, language button and footer | `commons/legal/privacy/` with `legal.js` | REUSE the frame; not its help and list styles |
| Heading, a plain sentence, buttons | `app.css`: `h1`, `.sub`, `.btn`, `.btn.ghost`, `.btn.wide` | REUSE |
| Words read aloud when they change | `#view` with `aria-live="polite"` | REUSE |
| Function: thin `index.ts`, logic in a file tested under Node | `jc-push-send` with `push.ts` and `tests/push/`; `digest.ts` with `tests/email/` | REUSE the pattern |
| A secret from Vault through a server-key function | `jc_push_vapid` | REUSE the pattern |
| What stop, weekly and language do; what a message does | `jc_digest_link` (DIG-a1), `jc_digest_mail` (DIG-a3, a4) | REUSE, unchanged |
| Alarms | `jc_digest_alarms` (DIG-a3) | EXTEND with one kind |
| Checking a signature | None: `grep -rn "createHmac\|HMAC" supabase commons` | NEW, with the browser's own crypto; no package |

## Screens to match
| New | Must look like | Match or depart |
|---|---|---|
| `/email/` | A section that is switched off: heading, one plain sentence, buttons | MATCH. That screen is redrawn later (RB3-j), and `/email/` goes with it then |

New files: `commons/email/` (page, script, words), `supabase/commons/functions/jc-email-link/`, `supabase/commons/functions/jc-email-hook/`, migration `20261230150000` with its undo, `tests/sql/s89_digb2_stopping.test.sql`, `tests/email/` for both functions, `tests/e2e/specs/email-page.spec.js`.
Changed: the links in `jc-email-send/digest.ts` and their tests; the page lists of the shared specs; `DIG-b-plan.md`.
Layers not touched: sign-in (no new path; the page has no session), Storage, scheduled jobs (none added), `_headers` (the "/*" rules already cover a new page and allow this Supabase project), the push sender.
Cost: none. At most two function calls a stop; "contact updated" messages were counted in the plan's section 10.
Tier: data. Database, security and code reviews; rehearsal on the copy.
Help and Privacy: listed in `DIG-b2-shared-changes.md` for `LAUNCH-legal-help.md`.
Going back: take the webhook away at Resend, delete the two functions, revert the PR, run the undo file. While nobody gets a digest, none of this affects a reader. Once digests go out, going back needs the hold first, because the links under old emails would stop working.

## Main risks
| Risk | Answer |
|---|---|
| **A mail program opens links by itself and unsubscribes people** | Opening does nothing; only a press (row 1) |
| **Someone forges a message and turns people's digests off** | Signature, age and size checks before anything is read (row 6) |
| **Someone turns it off, then on again, and is switched off by an old message** | The message's own time decides (rows 7 and 8). For b4: a contact that is still marked unsubscribed must be deleted before it is used again, because our own update of it would send a fresh "unsubscribed" message |
| **Messages stop arriving and nobody notices** | Resend blocks an unsubscribed person by itself, so nobody gets an email they refused; only the app's setting is wrong meanwhile. Alarm (row 9), Resend's own email, b4's weekly check |
| **The code leaks through a log or an address** | Row 5. With it a stranger could only stop one digest, make it weekly or change its language |
| It is right in English and wrong in Arabic | Rows 3, 4 and 11 in both languages |
| The link's shape changes here and the email's tests don't notice | One shape, built in `digest.ts` and read by the page; `email-page.spec.js` takes its links from `digest.ts` itself |
| A feedback email that bounces pauses someone's digest | The sender's address is checked (row 7) |
