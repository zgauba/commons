# DIG-b1: contract: what the digest looks like, and the first real test of it
Status: agreed 2026-12-30 (intent check PASS before any code); built; the test emails have run; every row closed 2026-12-30
Plan: `docs/plans/DIG-b-plan.md`, slice b1 (sections 3, 8 and 9). It turns the facts Commons already works out for one reader (DIG-a2) into an email, in English or Arabic. Then a script on the Mac sends invented digests, so Zeeshan can see them in his own inbox. **Nothing runs on the server, and no resident gets anything.**

Zeeshan's words:
- 2026-12-30: "2. Yes", to "May I build the digest's look and send test emails to you? … You'd get up to 12 emails with invented events and pets, across three of your own addresses. Four more would go to Resend's own test addresses." He gave two addresses and has no third, so it is up to 8, plus the 4. The addresses are in chat, never in this repo.
- 2026-12-29, "as recommended": no neighbour's name and no home number; the footer address "Commons · Jubail Island, Abu Dhabi · hello@commons.ae".
- 2026-12-29: each weekly reader has their own weekday, which the footer names.

## Words used below
| Word | Means |
|---|---|
| Line | One thing to say: a bold sentence, sometimes a grey line under it, and one link |
| Piece | A part of a reader's email stored on their contact at Resend. Resend takes 2,048 bytes in each |
| Made-up readers | A: everything on, weekly, 8 sections. B: one line, daily. C: nothing. D: as A, in Arabic. E: every section at 5 lines and "more". F: titles that try to break the email. E and F in both languages |

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Every kind of line the database can send has its own sentence in both languages**, 28 in all: parcel, joined your home; event changed, yours, open; booking cancelled, yours; pet seen, missing, found; listing still available, ended; borrow request, still lending, overdue, to return, accepted, declined; cat reports, vet dates, overdue vet dates, incidents; full-home requests, events to close, reported listings, pins, people who left, Pets moderation. A kind added to the database later, without a sentence, fails the test. An unknown kind at sending gives that reader no email, never half a one | New `tests/email/`: exact text of every kind, English and Arabic; the kinds read out of the newest migration that defines each section and compared with the table | Pass: all 28 kinds, exact text, both languages |
| 2 | Numbers and dates read correctly: "1 cat report is waiting", "3 cat reports are waiting"; Arabic uses the "label: number" form. "Sat 16 Jan, 17:00" and «السبت 16 يناير، 17:00», in the community's own time as handed over. An event without a date has no date line. A year change and 29 February are right | `tests/email/`: exact text | Pass |
| 3 | The top: ring over wordmark, the date, then "Your week on Commons" or "Today on Commons". Sections in the order handed over, one card each with its icon and name; "and 3 more" where lines were left out. Then Open Commons, "Run by the people who live here.", why you get it and when ("It comes on Tuesday mornings, only when there is something to say"), the address line, and the links: Choose What's In It, Change Language, Stop These Emails, and in a daily one Get This Weekly Instead. The subject holds a number and nothing else about the reader. From is `Commons <digest@news.commons.ae>` and Reply-To `hello@commons.ae` | `tests/email/`: exact text of readers A, B and D; both addresses in what the test script sends; both read in a received test email | Pass; From and Reply-To also read in the received email |
| 4 | **Typed text can't break out.** A title with tags, quotes, `{{{contact.x}}}`, a web address, line breaks, invisible or direction-changing characters, or 500 letters is shown as plain words, cut at 80 characters with "…", never inside an emoji. It can't become a link in the HTML, and can't pull in another value of the contact. In each language it keeps its own reading direction. **A title with no Arabic:** the Arabic email shows the English title as typed, left to right inside the Arabic sentence, never an empty space | `tests/email/`: reader F, parsed: the only links are ours, no tag that isn't ours, no `{{` left; exact Arabic text of an event and a court without an Arabic title. In the inbox test: the mail app shows no link either | Pass; the hostile email as received has no link but ours and Resend's test link |
| 5 | **Only what may be said is said.** The text uses only the eight keys a line may hold. A line that arrives with any other key (a name, a home number, a note) makes that reader fail, and the value appears nowhere, also not in the error | `tests/email/`: each forbidden key planted, output and error searched | Pass |
| 6 | **Every piece is at most 2,048 bytes**, counted in bytes after escaping. Pieces are cut only between lines; put together they give the same email as uncut. Too long for the number of pieces: fewer lines and a higher "and N more", so nothing is dropped silently. All pieces are always written, unused ones empty. The whole email stays under 60 KB, reader E in Arabic included | `tests/email/`: E and F in both languages, plus 500 random mixes from a fixed seed | Pass; all 31 values written and read back at Resend |
| 7 | Reader C, nothing to say, gives no email. Neither does an empty section list | `tests/email/` | Pass |
| 8 | A plain-text version says the same, with full addresses, and holds no tags | `tests/email/`: the same lines in the same order as the HTML, for A to F | Pass |
| 9 | Every link is `https://commons.ae/…` and opens a page that exists: the same address the phone notification for that kind uses, where there is one. Only Change Language, Stop These Emails and Get This Weekly Instead carry the reader's code, after a `#`. The code is nowhere else in the email. Their page comes in b2, so in the test they open "not found" | `tests/email/`: addresses compared with `push.ts` and with the folders in `commons/`; the code counted | Pass |
| 10 | The Arabic wordmark and 8 section icons are new pictures, drawn from the same drawings as the app, in the mid green, at double size. The three existing email pictures aren't changed | `app-manifest.spec.js`: the email-pictures test, extended to the new files; the three old files have no diff | Pass: `app-manifest` 10 of 10; the three old files have no diff |
| 11 | It looks like the design he approved on 2026-12-24: light and dark, English and Arabic, at 320 and 390 px and on a computer. Text on its background is at least 4.5:1. With pictures blocked it still reads | Pictures of A, B, D and E beside the private design, looked at one by one, saved in `docs/qa/dig-b1/`; contrast in `tests/email/` | Pass: 5 sheets looked at one by one |
| 12 | **The test script can't reach a resident.** It takes the key and the addresses from the Mac's environment only, allows two typed addresses and Resend's own test addresses, refuses more than 8 plus 4 emails counted across runs, uses only the made-up readers, and has no way to read the Commons database. No address or key is in the repo, the results or the PR | `tests/email/` with a pretend Resend: each limit; a search of the diff | Pass: `send.test.mjs`; no address or key in the diff |
| 13 | **The test has run, and each of these has an answer, or "still unknown" with the reason.** *Look:* Gmail and, if one of the two addresses is read there, Apple Mail; light, dark, Arabic; does Gmail cut the longest one. *Delivery:* DKIM and DMARC pass; the links arrive unchanged, and the `#` survives. *Stopping:* does the mail app's Unsubscribe show without Resend's link in the email; what do both Unsubscribe ways do, **and which message does Resend send after each**. *Contacts:* can the subject take a value; what does making a contact twice give; is one made again after deletion subscribed; are all values read by the time it says "sent"; what happens to a reader removed while it is sending; how many pieces fit. *Asked of Resend support:* do the bounce and spam limits count Broadcasts; do deleted contacts count that month; is our footer enough. The plan is corrected where an answer is bad | The answers table in `docs/qa/dig-b1-review-<date>.md`, one row each; for support, the date asked and the answer, or that none has come yet | Pass: answers table in the review; still unknown, with the reason: Resend's messages after an unsubscribe (b2), and whether a full postal address is needed |
| 14 | Before the first test email, Resend shows `news.commons.ae` as "Verified" and open and click tracking as off; if not, nothing is sent. Afterwards the test key, contacts, lists and values are deleted at Resend, and nothing else there has changed | The domain's status and settings, and Resend's lists before and after, saved without addresses | Pass: before and after in the review; the key is deleted at Resend and off the Mac |
| 15 | **Zeeshan has seen the emails in his inbox, on his phone, English and Arabic, light and dark, and said yes to the look** | His typed word or pick, quoted in the review (HUMAN) | Pass: quoted in the review (HUMAN) |
| 16 | Nothing else changes: no function deployed, no migration, no timer; the hold and the switch are untouched; no app screen changes | `git diff origin/main`: under `commons/` only new files in `assets/email/`; nothing under `migrations/`; no `index.ts` in the new function folder; read-only check on live: held, off everywhere | Pass: read on live 2026-12-30: held, off everywhere, 0 readers; no function, migration or app screen in the diff |
| 17 | Post-merge: `tests/email/` runs on GitHub on every PR that touches the digest's file, its tests or the push texts it is compared with, and merge-check requires it there. b1 isn't reported as finished before this is live | The new job, in the shape of `push-tests.yml`, in its own small PR with Zeeshan's word; a throwaway PR with one wrong sentence turns it red. **Ran 2026-12-30:** the job `email-tests` is on main since zgauba/commons#268 (`caa7ead8`), and merge-check requires it through `required_checks_when`; the throwaway zgauba/commons#269, with one wrong sentence, turned it red (29 of 30 passed), and was closed without merging | Pass |

Re-agreed 2026-12-30 (Zeeshan, after the first test emails: "the module headings are small, so it's tough to know as you're scrolling which module the update is for"): #3 and #10: each section's name is bigger than the items under it (22 px bold, a 26 px icon, a line below it), and all 8 section icons are new files at 52 px. `icon-tools.png` stays as it is for the emails that already use it.

Re-agreed 2026-12-30 (Zeeshan, asked to send three questions to Resend support: "you can't check the internet or their help files for an answer?"): #13: the three support questions are answered from Resend's own docs and policy, one row each, with what stays unknown.

Decided (Claude): the email shows the date but not the community's name, though the design has "Jubail Island · Monday 11 January": the hand-over doesn't carry the name. The footer has the address line.
Decided (Claude): no greeting by name, as `DIG-plan.md` section 4 says, though the design has "Good morning, Sara". Details the database doesn't hand over (village, reason, breed) are left out too.
Decided (Claude): one link in each line, as in the design. Only "sign-ups are open" gets a filled button.
Decided (Claude): the test emails take their pictures from the PR's preview address, so they can be judged before anything is merged. Real emails use commons.ae.
Decided (Claude): the job that runs `tests/email/` on GitHub is a gate file, so it comes as its own small PR and needs Zeeshan's word (row 17). Until then the tests run on the Mac, and the evaluator runs them again.
Decided (Claude): if a question can't be answered with 8 emails, it stays "still unknown". The number isn't raised without asking. The questions to Resend support name no person and no address, and Zeeshan sees the text before it goes, because it goes from his account.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Layout, colours, footer | The no-admin email in `20261226120000_naa_no_admin_alert.sql`; `docs/brand.md` "Email" | REUSE the look, written once more in TypeScript: that one lives inside a database function |
| Sentences, days, months, animals | `TEXT` in `jc-push-send/push.ts` | REUSE the wording; the digest has its own table, because "Tap to…" makes no sense in an email |
| Addresses a tap opens | `push.ts` | The same, compared in a test (row 9) |
| A pure file tested under Node | `push.ts` with `tests/push/` | REUSE the pattern |
| Pictures from the app's drawings | The three files in `commons/assets/email/` | EXTEND |

## Screens to match
| New | Must look like | Match or depart |
|---|---|---|
| The digest, English and Arabic | The private design of 2026-12-24, looked at outside this repo | MATCH, except the calls above |

New files: `supabase/commons/functions/jc-email-send/digest.ts` (facts in, email out; no web calls), `tests/email/`, pictures.
Cost: none. Tier: the texts carry residents' data later, so code review and security review; no database review, because nothing there changes.
Going back: revert the PR; nothing uses it yet. Sent test emails can't be called back, and they hold only invented content.

## Main risks
| Risk | Answer |
|---|---|
| A typed title breaks the email or shows another value | Rows 4 and 6 |
| It is right in English and broken in Arabic | D, E and F in Arabic; row 15 asks for both |
| A new kind of line is added and forgotten here | Row 1 |
| The test hurts the account's good name | 8 emails to his own inboxes; bounces and reports only at Resend's test addresses (row 12) |
