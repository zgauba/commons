# FCB: contract (feedback form: be contacted by email, WhatsApp or both)
Status: agreed 2026-12-25 (Claude; intent check)
Plan: /plan-change in lane FCB, 2026-12-25. Builds on `docs/plans/FBR-contract.md`.
Lane: `feat/fcb-feedback-both`, migration `20261226100000`, SQL slice `s78`

Zeeshan's words this contract answers (2026-12-25):
- "btw, People should be able to select both by email AND whatsapp on the feedback form"
- Proposed to them, answered "yes": "Can we contact you about this?" offers "No", or tap Email, WhatsApp or both (today: pick one).
  Starts as "No"; with WhatsApp on, the number box shows, as today. Admins see both ways to reach the person, each one tappable.
  Who can see the details, and when they are deleted, stay the same. One line of the Privacy Policy changes, EN + AR; nobody is asked
  to agree again.

Scope: one migration on JubailCommons (`qrpxfssdeeuzmsmlbtbu`): two CHECKs on `jc_feedback`, and new bodies for `jc_feedback_send_v2` and
`jc_private.feedback_item`. App: `assets/feedback.js`, `assets/strings/fbr.js`, `admin/views.js` (`fbExtrasHtml`), one Policy line, three
Help lines, one line in `docs/design.md`. Cross-layer; tier data / PII, full rigor. No running cost. Under 200 lines without tests and docs.

**The new value.** `p_contact` also accepts `both`, with the number in `p_whatsapp`. The row stores `contact_via = 'both'`, the account
link and the number: nothing that Email and WhatsApp don't each store today. Readers get
`contact: {"via": "email", "email": "…", "whatsapp": "+…"}`. The new page shows a link for each detail present; a page cached before the
update knows `via: "email"` and still shows the email link.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The form takes No, Email, WhatsApp or both, EN + AR.** Buttons "No", "Email", "WhatsApp", with "No" on at first and a line "Tap Email, WhatsApp or both." Tapping Email or WhatsApp turns that one on or off and leaves the other alone; either one turns "No" off; turning the last one off, or tapping "No", goes back to "No" alone. Email on shows the account email line; WhatsApp on shows the number box; both on shows both. A number typed before WhatsApp is turned off is there again when it is turned back on. | `fbr.spec.js` "contact permission" (en, ar), extended | Pass: Chromium + WebKit, en + ar |
| 2 | **What is sent.** Both on, with "+971 50 123-4567": `p_contact: "both"`, `p_whatsapp: "+971501234567"`. Both on, with no number or "0501234567": the country-code message, nothing sent. Email only, after typing a number and turning WhatsApp off: `p_contact: "email"` and no number. No: `p_contact: null`. After a send the form is back on "No" with no number. | same test | Pass: Chromium + WebKit, en + ar |
| 3 | **Volunteering to run an event still needs a contact.** "Yes" with "No" contact is stopped, on the page and by the server (`CONTACT_REQUIRED`); "Yes" with both is sent and stored. | `fbr.spec.js` "event request" (en, ar), extended; `s69` FB02i, FB02j unchanged; `s78` | Pass: `fbr.spec.js` en + ar; `s69`; `s78` FC01 |
| 4 | **What is stored.** `both` stores the account link and the number as "+971501234567", and no copy of the email address. `both` with no number, or one without a country code, is refused (`BAD_PHONE`); `email` with a number is still refused (`BAD_CONTACT`). The table itself refuses a `both` row that lacks the account link or the number. | `s78` | Pass: `s78` FC01 to FC08, FC21, rehearsed and on live |
| 5 | **Admins see both, each tappable.** Requests and the owner's Feedback Inbox show, for a `both` item, an email link (`mailto:`) and a WhatsApp link (`https://wa.me/971501234567`), one under the other and not touching, EN + AR. Items with one contact or none look as they do today. | `fbr.spec.js` "area requests" (en, ar) and "owner inbox fields", extended with a `both` item; `s78` for what each reader is sent | Pass: `fbr.spec.js` en + ar and the owner's inbox; `s78` FC09 to FC12 |
| 6 | **Who sees it is unchanged.** For a `both` item: the owner, and admins added by name for that section or the whole community, get both details; a holder of the shared code gets neither, only `contact_hidden: true`; nobody gets them once the sender has left the community. | `s78`; `fbr.spec.js` "code holder" (en, ar), extended | Pass: `s78` FC09 to FC13, FC17; `fbr.spec.js` "code holder" en + ar |
| 7 | **When it is deleted is unchanged.** For a `both` item the account link and the number go together: 90 days after it is handled (still there at 89), 180 days after sending if nobody handled it, and at once when the account is deleted. The message stays. | `s78`; `s69` FB04 unchanged | Pass: `s78` FC14 to FC16; `s69` unchanged |
| 8 | **An inbox cached before the update still reads.** Given a `both` item, the page as on `main` before this change shows the tappable email link, not "No contact given"; the WhatsApp link appears once that page updates. Items with only email or only WhatsApp are sent exactly as today, same keys and values. | `s78` for the shapes; one run of the old `admin/views.js` against a `both` item, screenshot in the review | Pass: `s78` FC09; the old page shows the email link, picture and run in the review |
| 9 | **A form cached before the update still sends.** After the migration, `none`, `email`, `whatsapp` and the older `jc_feedback_send` behave as before. | `s69` and `s11` pass with no edits by this lane | Pass: `s69` and `s11` in the live suite; this lane edited neither |
| 10 | **A new form on the old database loses nothing.** If `both` is refused with `BAD_CONTACT`, the page says "Choose how we can reach you again." and keeps the text, both choices and the number; Email alone then sends. | `fbr.spec.js`, a case in "contact permission" | Pass: Chromium + WebKit |
| 11 | **Only what is named changes in the database.** `jc_feedback_send_v2` and `jc_private.feedback_item` keep their signature, language, volatility, security definer, `search_path` and grants. `jc_feedback_send`, `jc_feedback_list`, `jc_feedback_area_list`, `jc_feedback_area_done`, `jc_purge_feedback` and the contact-gone trigger function keep their bodies. | `s78`, `00_grants`; md5s before and after, in the review | Pass: `s78` FC18 to FC20; md5s and grants before and after in the review |
| 12 | **Rehearsed, nothing persisted.** `s78` fails without the migration and passes with it. Parts 1 + 2 end in `ALL_TESTS_PASSED`, with at least 3882 checks plus those of `s78`. Afterwards the live md5s and CHECKs are unchanged, and there is no history row `20261226100000` and no test community. In a rolled-back transaction the header's rollback restores both md5s and both CHECKs, with a `both` row present. Database and security reviews: 0 critical, 0 high. | `docs/qa/fcb-db-security-review-<date>.md` | Pass: 2003 + 2043 = 4046; nothing stayed; the rollback restores both md5s and both CHECKs; reviews 0 critical, 0 high |
| 13 | **The Privacy Policy says it, and nobody is asked to agree again.** Section 3, the feedback row: "a link to your account, from which your current account email is read (no copy is kept), the WhatsApp number you typed, or both." Arabic: «رابط إلى حسابك يُقرأ منه بريد حسابك الحالي (دون الاحتفاظ بنسخة منه)، أو رقم واتساب الذي كتبته، أو كلاهما.» `docs/legal/privacy-policy-draft.md` has the same English. Still Version 1.1; "Last updated" is the day this merges. `JC_CNS_VERSION` stays `2026-12-23` and `jc_legal_versions` gets no row. | `leg-pages.spec.js` (en, ar, draft, date), extended; `cns-consent.spec.js` unchanged and passing; the diff has no `JC_CNS_VERSION` or `jc_legal_versions` change | Pass: Chromium + WebKit; date left at 25 December 2026 |
| 14 | **Help pages, EN + AR.** Three places say email, WhatsApp or both: Bookings › The places, My Home › the App tab's feedback lines, and Organizers › Requests (both links). All other Help lines about feedback contact were read and are still true (listed in the review). | the Help diff; `hlp-help.spec.js` and `strings-parity.spec.js` pass | Pass: Chromium + WebKit; lines read are in the review |
| 15 | **It looks like its references, EN + AR.** The form with both on beside today's form; a `both` request beside a request with one contact. No new CSS. | side-by-side screenshots in `docs/qa/fcb-screens/`, looked at | Pass: pictures looked at; `design-guard` OK |
| 16 | **Nothing else breaks.** Every way into the form still opens and sends, `feedback.spec.js` passes with no edits, and `design-guard` has no new baseline line. | `fbr.spec.js` "entry point" tests; full `e2e` + `e2e-webkit` green on the PR | Pass: GitHub run 51804418412 on `a385baa0`: Chromium 935 + 934, WebKit 609 + 609 + 608, 0 failed; `design-guard` OK |
| 17 | Post-apply: **the database, live before the page.** The two md5s and the two CHECKs are re-read just before and match the migration's base; applied in one transaction with its history row; live md5s equal the rehearsed ones; the suite passes with no migration argument; no new advisor category. | main session, recorded in the review | Pass: applied 2026-12-25 18:49 Abu Dhabi; md5s equal the rehearsed ones; 2003 + 2043 = 4046 on live; advisors identical |
| 18 | Post-merge: **the page, live.** commons.ae serves the new `feedback.js`, `admin/views.js`, Policy line and Help lines, EN + AR. | main session fetches the live files, recorded in the review | |

## Prior Art
| Building block | Existing version | Decision |
|---|---|---|
| The buttons | `.opts button[aria-pressed]` in a `fieldset`, `assets/feedback.js`; `docs/design.md` §1 and "Choice pills" | REUSE the markup and look |
| Several on at once | `docs/design.md`: `jcChipsHtml` `multi` (map layers: each tap toggles one, with a help line); `.pttog` (Pets, emoji badges) | REUSE the behaviour and the help line. DEPART in one way: "No" clears the others. `docs/design.md` §1 gets one line for it |
| Number box and check | `#fbWa`, `jcWaPhone` (`blocks.js`); the same rule in `jc_feedback_send_v2` | REUSE |
| Contact links | `a.mini.fbcontact`, `jcWaChatHref`, in `fbExtrasHtml` (`admin/views.js`), shared by both inboxes | REUSE; draws one link per detail |
| Deleting contact details | `jc_purge_feedback`, `feedback_contact_gone_trg`: both clear all three contact columns whatever `contact_via` says | REUSE unchanged |

## Screens to match
| Changed screen | Must look like | |
|---|---|---|
| The feedback form (My Home › App, and the window) | today's form, `docs/qa/fbr-screens/form-{en,ar}.png`, `window-event-{en,ar}.png` | MATCH |
| Organizer Tools › Requests, and the Feedback Inbox | today's, `docs/qa/fbr-screens/requests-events-{en,ar}.png`, `owner-inbox-en.png` | MATCH |

## Ship order
1. **Migration first** (rehearsal, both reviews, apply, row 17). Pages already open keep working, and no `both` row can exist yet.
2. **Then the page, Policy and Help, in one merge.** Pages open in a browser update themselves within minutes, or show the "new version" banner.
3. The reverse order is safe but poor: picking both is refused until the migration is in (row 10).

Rollback: the page first, then the database. The CHECKs can't go back while `both` rows exist, so the rollback first turns them into
`email` rows and drops their number. That number can't be restored; the migration header says so.

## Premortem
| Risk | Mitigation |
|---|---|
| An admin on a cached page sees "No contact given" for someone who gave two | `via` stays `email` for a `both` row (row 8) |
| The page goes live before the migration | Ship order; nothing typed is lost (row 10) |
| People don't notice that two can be picked, since other buttons like these are pick-one | The line under the buttons (row 1) |
| A number is sent after the person turned WhatsApp off | It is sent only with WhatsApp on; the server refuses it otherwise (rows 2, 4) |
| Half of a `both` contact outlives the other | The CHECK requires both or nothing (rows 4, 7) |
| The live bodies are not what the repo says | md5s re-read before the rehearsal and just before the apply (rows 12, 17). `feat/fbm-feedback-email` replaces `feedback_notify` and edits `s11`; neither is this lane's |

Decided (Claude): **a new value, not a new function.** `jc_feedback_send_v2` keeps its signature, so cached pages and the API are unaffected.
Decided (Claude): **an old inbox falls back to email, not WhatsApp.** An old page can show only one; email is the first button and the account's own address.
Decided (Claude): **the labels are "Email" and "WhatsApp"**, without today's "Yes, by …", as in the proposal. The text of the two existing keys changes, so a page with one old and one new file never shows a raw key for them.
Decided (Claude): **the one added line, "Tap Email, WhatsApp or both."**, wasn't in the proposal; it follows the design rule for buttons that combine.
Decided (Claude): **one PR.** The database part is two CHECKs and two bodies; the migration is applied from the branch before the merge.
Decided (Claude): **protected files.** Only `docs/architecture.md` and `docs/plans/ROADMAP.md` need a change, at the closeout, through `docs/plans/FCB-shared-changes.md`.
