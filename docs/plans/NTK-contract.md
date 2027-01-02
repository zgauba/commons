# NTK: how many notifications were sent and opened: contract
Status: database part live 2027-01-01; app and sender parts built and reviewed, not live
Plan: /plan-change in a planning session, 2026-12-30. Nothing built, rehearsed or sent. Zeeshan answered both questions on 2026-12-30 (section 11).
**2027-01-01: Zeeshan said to build it, before launch:** "Yes to all three questions", one of which was "Build notification totals before launch? I recommend yes, so its privacy line goes into the single legal update."
**2027-01-01: checked again against `main` at `20444e77`** (after DIG-b3 to b5 part 1, DIG-c1 to c3, MCO and the Organizer Tools redesign): line references, function bodies, collisions (section 7), size and slices (section 8). No "Done when" row was changed; additions are in section 5a. **Still to do before any code: the intent check**, in the session that holds his words.
Marks: **[V]** read on 2026-12-30 in the linked page or in this repo; everything about this repo was read again on 2027-01-01 · **[I]** inference · **[?]** I cannot confirm this.

## 0. The conclusion first
**Build a smaller version than the roadmap describes: totals of sent and opened, per kind, for the owner only. Leave "shown" out.**

- **The weakest part: this can't answer the question that started it.** Two test notifications on an iPhone were accepted by Apple and never appeared. With these numbers that reads "2 sent, 0 opened", which is also what being ignored looks like.
- **iPhone can't report "shown" today**, and the way to make it do so puts the notification itself at risk (section 3).
- **What it does answer:** which kinds people act on, and whether a kind or everything has gone quiet. "40 sent, 0 opened in 7 days" is worth looking into. Today nothing would show that.
- **For one phone, Send Me a Test stays the check:** the person holding the phone sees it or doesn't.
- **If built, before launch:** it needs a line in the Privacy Policy, and that text is updated once, just before residents join.

## 1. Zeeshan's recorded words
| Words | Where |
|---|---|
| "yes add the tracking to the roadmap" (2026-12-27) | `docs/plans/ROADMAP.md:64` |
| About the two missing tests: "don't worry about why the two notifications never appeared" (2026-12-29) | `docs/plans/ROADMAP.md:66` |
| "Yes to all three questions" (2027-01-01), one being "Build notification totals before launch? I recommend yes, so its privacy line goes into the single legal update." | His answer in the coordinating session, 2027-01-01 |
| "PII only when necessary" and app copy that makes "no privacy promises" (the rule, 2026-12-16) | `CLAUDE.md:28` |

The rest of the roadmap entry (queued → sent → shown → opened, a recent list in App Health, never a name or a home; now only in the history of `ROADMAP.md`, replaced by the 2026-12-30 text at line 64) is Claude's proposal that he said yes to. This plan departs from it in three ways: totals instead of a list and no "shown" (both his decisions, section 11), and Platform Metrics instead of App Health (Decided, section 9).

## 2. What is recorded, and who sees it
**Question answered:** of the notifications sent in the last 7 and 28 days, how many were opened, by kind and community?
**Seen by:** the platform owner, on Organizer Tools → Platform Metrics. Not community admins, not organizers.

| Kept | Holds | How long |
|---|---|---|
| `jc_push_counts` | community, day, kind, number sent, number opened. No person, device or time | 90 days, as the digest's counts |
| `jc_push_open_spent` | the random part of a mark already counted, and its day. No person, kind or community. Only stops double counting | 8 days |
| `jc_push_queue`, exists | who was sent what. **Unchanged:** it never learns whether they opened it | 7 days, as today |

No record per person is needed. With small numbers the owner could still guess ("Parcel: 1 sent, 1 opened"), so the policy calls these totals, not anonymous data.

**What the words mean**

| Word | Meaning |
|---|---|
| Sent | Apple, Google, Mozilla or Microsoft accepted it for at least one of the person's devices. Counted per person, not per device. Several waiting notifications that go out as one count once, as "Several at once". The owner's digest alarm always goes out on its own (`apart`, `push.ts:314`), so it counts on its own, also when it left in the same minute |
| Opened | Someone tapped it and Commons loaded, signed in, within 7 days. The first tap counts, on any of their devices |
| Not opened | Ignored, swiped away, read without a tap, never shown, or the report was lost. **We can't tell which** |

So "opened" is a minimum. The screen says so in one line.

## 3. Why "shown" is left out
| Fact | Source |
|---|---|
| Our iPhone notifications use Apple's own format without `mutable`. iPhone then shows them itself and the background program (`sw.js`) isn't asked | [V] `push.ts:302` `declarative()`; [Apple, WWDC25](https://developer.apple.com/videos/play/wwdc2025/235/): if `mutable` "is missing, or false, the browser displays the notification automatically"; [Push API](https://www.w3.org/TR/push-api/): default false |
| WebKit's first article reads differently: with a worker installed, "a push event is dispatched to it like before" | [V] [WebKit](https://webkit.org/blog/16535/meet-declarative-web-push/). The two newer sources above win; which one a given iOS version follows: [?] |
| `mutable: true` would wake `sw.js`, but the message then comes without the data `sw.js` reads | [V] Push API: the event carries the notification "and no data" |
| `sw.js` answers a push without data by showing "Commons", with no text and no link, **in place of the real one** | [V] `commons/sw.js` `jcPushView`; replacing is Apple's rule [V]. That a real iPhone does this with our worker: [I] |
| Every phone that hasn't fetched the new `sw.js` would get that empty notification | [I] from the rows above |
| Android could report "shown" from `sw.js`, but the worker has no sign-in, so the report needs an address open to the internet | [V] `sw.js` loads no other script; `00_grants` lists what may be called signed out |
| Even there "shown" means the browser passed it to the phone, not that anyone could see it | [V] [Notifications standard](https://notifications.spec.whatwg.org/), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification): success carries no such promise |
| The web push standard has delivery receipts from the push service. That Apple or Google offer them: [?], nothing found | [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030.txt), sections 5.1 and 6.3 |

"Opened" doesn't have this problem: the tap opens an address, and the page that loads can report it, the same way on iPhone, Android and computers. `notificationclick` isn't fired when iPhone opens the address itself ([V] Notifications standard), so the page is the only place that works everywhere.

## 4. How it works
1. **The sender adds a mark to the link:** `/pets/?pet=…&jcn=<day>-<kind>-<random>-<signature>`. It is signed with a secret key only the sender and the database can read. It holds no person, home or community. One mark per person and message, the same on all their devices.
2. **The page takes the mark out of the address at once**, before anything else reads the address, and keeps it for this tab only.
3. **Once the person is known to be a signed-in member**, the page sends it with `jc_push_opened(p_mark)` and doesn't wait for the answer.
4. **The database checks** signature, day and that it is new, then adds 1 to that kind's "opened" on the day it was **sent**. It never stores who called and always answers with nothing.
5. **Each night**, before the 7-day clean-up, finished days are counted from the queue into "sent".

| Case | What happens |
|---|---|
| Someone tries to push the numbers up | Each mark counts once, and only the sender can make one. The most a person can add is 1 for each notification they really got |
| Someone tries to learn who got what | A right, wrong, used or old mark all get the same empty answer. Only the owner can read totals |
| Repeats: two devices, a reload, a shared link | Counted once. The mark is gone from the address, so a copied link doesn't carry it |
| Offline | The page can't load, so nothing is counted until it does. If only the report fails, the next page in the same tab tries again |
| Signed out | Not reported until they sign in in the same tab; otherwise lost |
| Late | Counted up to 7 days after sending |
| Phones with an old `sw.js` | `sw.js` doesn't change. It opens whatever link it is given |
| A page from before the app part went live | Opens normally; the mark stays in the address and isn't counted. The app goes live before the sender, so this passes within minutes |

**Effect on delivery.** The sending path makes no extra call to the database or anywhere else. If the key is missing or signing fails, the link goes out as today. `jc_push_claim` and `jc_push_done`, which decide who gets what, aren't touched. Deleting the key switches tracking off at the next send, without a deploy.

**Why the mark is a query and not a `#`:** opening the page you are already on with only a `#` added doesn't reload it ([V] [HTML standard](https://html.spec.whatwg.org/multipage/browsing-the-web.html)), so a pet's page could keep saying "missing" after "has been found" (NTAP2 row 7).

## 5. Done when
(a) = database part (slice a), (b) = app and sender part (slices b and c: rows 1 to 3 need the sender, rows 9 to 14 the app).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | (b) Delivery is unchanged without tracking: with no key, what is sent for every kind, EN and AR, to Apple and to the others, is exactly today's. With signing made to fail, every notification still goes out with today's link and the run's log says so, without hiding a real sending error | `tests/push/push.test.mjs`: the existing exact-content tests pass unedited; new cases for a missing key and failing signing in the existing handler tests |  Pass: `tests/push/push.test.mjs`, 31 of 31 (2027-01-01) |
| 2 | (b) With the key, the link of every kind is today's plus one mark, in both the plain and Apple's part. Title, text and tag are unchanged, and `mutable` is absent. Two devices of one person carry the same mark, two people never do. Several at once has its own kind. The mark holds only day, kind, random part and signature. The sender makes the same database calls, in the same order, as today | `tests/push/push.test.mjs`: extends "every kind to an iPhone carries its own link", "what is really sent to an iPhone" and the 25-people test |  Pass: `tests/push/push.test.mjs`, in the same 31 |
| 3 | (a) A mark made by the sender's code is accepted by the database. It adds exactly 1 to its kind on the day it was sent, in the caller's community | One fixed example (made-up key, day, kind, random part, expected signature), the same in `tests/push/push.test.mjs` and the new SQL slice | Pass: `s101`, in the joined rehearsal on the copy: `REHEARSAL PASS`, 10204 checks (2027-01-01); the same fixed example in `tests/push/push.test.mjs`, 31 of 31 |
| 4 | (a) Nobody can inflate or probe: the same mark twice, also from another account, counts once. A changed day, kind, random part or signature, a mark over 7 days old or dated tomorrow, null, empty and 10,000 characters change no table. All of them, and a good one, get the same empty answer without an error. Signed out and non-members are refused and nothing is written. With no key, nothing counts | New SQL slice | Pass: `s101`, in the joined rehearsal on the copy: `REHEARSAL PASS`, 10204 checks (2027-01-01) |
| 5 | (a) No record of who: neither new table has a column for an account, home, device or time of day; after an open, that person's row in the queue is exactly as before | New SQL slice: the column lists, and the queue row compared before and after | Pass: `s101`, in the joined rehearsal on the copy: `REHEARSAL PASS`, 10204 checks (2027-01-01) |
| 6 | (a) Sent is right: for a made-up day with one person on two devices, one message holding two kinds, one failed, one expired and one test, the totals equal the hand count. A second nightly run changes nothing. A missed night is filled in the next night. Deleting an account doesn't change a finished day. If counting fails, the 7-day and 90-day clean-ups still run and App Health's job log holds the error | New SQL slice; `s59` (the existing clean-up test) still passes | Pass: `s101`, in the joined rehearsal on the copy: `REHEARSAL PASS`, 10204 checks (2027-01-01); `s59` in the same run |
| 7 | (a) Deleted on time: counts older than 90 days and used marks older than 8 days go in the nightly run; those at exactly 90 and 8 days stay | New SQL slice | Pass: `s101`, in the joined rehearsal on the copy: `REHEARSAL PASS`, 10204 checks (2027-01-01) |
| 8 | (a) Owner only: `jc_push_numbers()` answers the platform owner; a community admin, a resident and a signed-out visitor are refused. None of them can read or write the two tables or the key. No earlier function's arguments change; signed-out callable functions stay 5, signed-in ones grow by 2 | New SQL slice; `00_grants.test.sql` with the two names added | Pass: `s101`, in the joined rehearsal on the copy: `REHEARSAL PASS`, 10204 checks (2027-01-01); `00_grants.test.sql` in the same run |
| 9 | (b) A tap still opens the right page: for one address of each section, with a mark, signed in, and signed out then signing in, the same screen opens as without one, and the address shows no mark. A parcel's link still opens the Commons home when another start page is chosen | `push.spec.js`: the existing tap loops run with a mark; `shell.spec.js`: one more address in its start-page loop | Pass: `push.spec.js`, `shell.spec.js`, both browsers, local, 2027-01-01: in the 607 passed |
| 10 | (b) The page reports once and never gets in the way: one report per opened mark, none for an ordinary visit. When the report fails or never answers, the page works and shows no error, and the next page in the tab tries again. When something is half typed and the "Tap to open your notification" banner shows, nothing is reported until it is tapped | `metrics.spec.js`, beside the daily-activity tests; `update.spec.js`, the half-typed test | Pass: `metrics.spec.js`, `update.spec.js`, both browsers, local, 2027-01-01: in the 607 passed |
| 11 | (b) Already on that page: a tap loads it again and adds no step to Back, though the link now carries a mark | `update.spec.js`: "already there" runs with and without a mark | Pass: `update.spec.js`, both browsers, local, 2027-01-01: in the 607 passed |
| 12 | (b) The owner sees, on Platform Metrics, a **Notifications** part for each community: per kind, sent and opened in the last 7 and 28 days up to yesterday. Kinds with nothing sent are left out, and nothing sent at all says so. A missing or odd number shows a dash, not 0. If only this part fails to load, it says so and the other parts still show. A community admin still can't open the page | `metrics.spec.js`, EN and AR | Pass: `metrics.spec.js`, EN and AR, both browsers, local, 2027-01-01: 78 passed with `strings-parity` |
| 13 | (b) Going quiet is visible: 20 or more sent and none opened in the last 7 days, for a community or for one kind, adds a line in words: "None opened in 7 days. Check that notifications arrive." With 19 sent, or 1 opened, no such line | `metrics.spec.js` | Pass: `metrics.spec.js`, both browsers, local, 2027-01-01: in the same 78 |
| 14 | (b) The new part looks like the rest of that page: the same headings, lines and spacing, EN and AR, 320 and 375 px | Side by side with today's Platform Metrics, in `docs/qa/ntk/` | Pass: `docs/qa/ntk/`: 12 pictures, EN and AR, 320 and 375 px, looked at; the table as re-agreed below |
| 15 | (a+b) Everything else still works: Send Me a Test, all notification kinds, the nightly jobs, App Health | The whole SQL suite in the rehearsal, all of `tests/push`, GitHub's `e2e` and `e2e-webkit` | Local part passed: rehearsal 10204 checks, `tests/push` 31 of 31, `tests/email` 124 of 124; **pending: `e2e` and `e2e-webkit` on pull request 304**, which merges only when they are green |
| 16 | (a) The migration passes a rehearsal on the copy; its undo gives back the earlier structure and deletes the key | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS`; the undo run on the copy | Pass: `REHEARSAL PASS`; the undo run on the copy, 2027-01-01 |
| 17 | Post-merge: live equals the repo; the sender read back equals the merge; the first run with something to send has no error; commons.ae serves the changed files | `compare_live.sh`, the function read back, `jc_maintenance_log`, files fetched | |
| 18 | Post-merge: the first finished day's "sent" equals a count of the queue made by hand, and within 7 days ordinary use has given at least one "opened" | One live query each. No phone test is asked of Zeeshan | "Sent": 2027-01-01 total 1 = 1 counted by hand, nightly run without errors. "Opened": open until 2027-01-08 |
| 19 | **The privacy facts are on the single legal update's list when this work closes:** P5 in `LAUNCH-legal-help.md` holds the finished text of `NTK-shared-changes.md` S4 (what is counted, what is kept and how long, no "anonymous"), not today's placeholder, and says what the hosting company's request logs keep about the tapped address, with the source it was read from | The diff of `LAUNCH-legal-help.md`; the source and its date in the review | Pass: P5 in `LAUNCH-legal-help.md`, with sources and what could not be confirmed; also in `docs/qa/ntk-b-review-2027-01-01.md` |
| 20 | **Help pages:** the Platform Metrics line is listed in `LAUNCH-legal-help.md` (what sent and opened mean; a phone can't tell us whether it showed one). Residents' Help: none, nothing they see changes | The diff of `LAUNCH-legal-help.md` | Pass: H20 in `LAUNCH-legal-help.md` |
| 21 | (b) **The screen says what "opened" means:** the Notifications part says in one line that opened is a minimum (not opened can also mean never shown, or that the report was lost). Two numbers per kind, no percentage | `admin-metrics` browser test in EN and AR (the line is there, no `%` in the part); pictures EN and AR | Pass: `metrics.spec.js`, EN and AR, both browsers, local, 2027-01-01; pictures in `docs/qa/ntk/` |
| 22 | (b) **A tap while signed out counts once, after signing in in the same tab:** nothing is reported before sign-in, exactly one report after it, none on the pages after that | Browser test, both projects | Pass: `metrics.spec.js`, `push.spec.js`, both browsers, local, 2027-01-01: in the 607 passed |

Re-agreed 2027-01-01 (Zeeshan, on seeing the report's design described: "Make sure the notification report is easy to read -- headings, bullets, bold etc..." and "Tables even"): #12, #14: each community's numbers are a table under its name, sent and opened side by side for 7 and 28 days, every number on one line also at 320 px; the explanation is two bullets. Headings, cards and spacing stay the page's own.
Re-agreed 2027-01-01 (self, after the evaluator): #14: each name has a line of its own with its four numbers under it, and the cards are the same as in Modules; no name breaks inside a word at 320 px.

**No new phone check.** Opening a notification's link with a query in it on an iPhone is already proven (`NTAP2-contract.md` rows 1 and 5, 2026-12-27). This plan only makes that query longer. If "shown" were ever added on iPhone, a phone check would be needed first: whether the right notification still appears, with the old and the new background program.

## 5a. Added 2027-01-01, on top of the rows above
No row is weaker. These are extra cases, each in a proof the row already names.

| Row | Extra case | Why |
|---|---|---|
| 2, 6 | One person with two kinds **and** a digest alarm in the same run: two notifications, two marks (`updates`, `digest_alarm`), and the night's count gives 1 and 1 | New since DIG-b3: `jc_push_done` gives both the same `sent_at`. Grouping by person and time alone would count one message of three |
| 12 | `test`, `digest_alarm` and several at once have names, EN and AR; a kind the page doesn't know shows its code, never "undefined" | They have no `wp_kind_*` name |
| 13 | The "None opened" line shows without opening anything | The long parts of the page are folded since RB3-i; a warning inside a closed fold isn't visible |
| 8 | Signed-in callable functions go from 219 to 221 | Today's list in `00_grants.test.sql` holds 219 [V] |
| 15 | `tests/email` passes too | `digest.test.mjs` imports `buildPayload` from `push.ts` |

**Known limit: two communities on one phone (MCO; super admin only).** A notification's link names no community, so a tap opens the community used last (`MCO-contract.md`, "Decided (Claude)": "A notification's link names no community"). Row 3 counts the opening in the caller's community, so for Zeeshan alone a Jubail notification can be counted as opened in e2e. Accepted: nobody else can have two sign-ins, and a fix would mean putting the community in the mark or changing `jc_push_claim`. It ends by itself if links ever name their community.

## 6. Prior art
| Building block | Existing version | Decision |
|---|---|---|
| Fire-and-forget report from a page | `jcActiveMark`, `api.js` | REUSE the pattern and its place in `jcState` |
| Totals with no person | `jc_hits`, `jc_join_sources` (MET) | REUSE the pattern |
| Owner-only numbers and screen | `jc_platform_metrics`, `commons/admin/metrics/` | EXTEND the screen; a separate function, so the live one isn't replaced |
| Nightly clean-up with logged errors | `jc_push_retention` | EXTEND |
| Key in Vault, read by the sender | `jc_push_vapid`, `jc_private.push_vapid_private` | EXTEND: one more field; no extra call |
| Names of the kinds | `wp_kind_*` in `strings/wp.js`: 27 of the 29 kinds | REUSE; `test`, `digest_alarm` and "Several at once" get names in `strings/met.js` |
| Leaving for a tapped page | `leave()` in `update.js` | EXTEND: replace instead of add when the page is the same apart from the mark |
| A signed, single-use mark | None (searched `hmac`, `sign`, `nonce` in migrations and functions; the cron nonces are stored before use) | NEW |

| Changed screen | Must look like | |
|---|---|---|
| Platform Metrics → Notifications | The Modules part of the same page (`metrics.js:129` `modules`, folded with `fold`, `:29`) | MATCH. The "None opened" lines stand above the fold |

## 7. What changes, and what it could break
Cross-layer; tier 3 (data and PII): rehearsal, suite twice, database, security and code reviews.

| Layer | Change | Could break |
|---|---|---|
| Database | One migration, `20270105100000_ntk_push_totals.sql`: two tables; key created inside the database with `gen_random_bytes` and `vault.create_secret`, so it is never in the repo; `jc_private.push_open_key()` (public functions may not name `vault.`, `00_grants` G17); `jc_push_opened(text)`, `jc_push_numbers()`; new bodies for `jc_push_vapid` and `jc_push_retention`, same arguments. **Start from** `20261216120000_wpc_push_send.sql` lines 108 and 324: still the only definition of each [V] | Clean-up (row 6), sending without a key (row 1) |
| Sender | `push.ts`: one mark per person and message, made in `handle` after `apart`; `wirePayload` (`:308`, called at `:456`) adds it after `buildPayload` (`:241`), which stays as it is, because the digest's tests compare addresses with it | Every link (rows 1, 2) |
| App | `api.js` (before line 118; line 689; after `jcActiveMark`, line 858), `update.js` (`leave`, line 79), `admin/metrics/metrics.js`, `strings/met.js` | Start page, sign-in return, Back (rows 9 to 11) |
| Not touched | `sw.js`, `push.js`, page heads and `_headers` (same Supabase address), jobs, `jc_health`, `jc_admin_report`, `jc_push_claim`, `jc_push_done`. Checked by reading each; nothing live was queried | |

Manifest: `docs/architecture.md` LAST VERIFIED 2026-12-31, fresh. Live was not queried for this update: re-read the two live function bodies, and the live sender (version 10 by the manifest), just before the apply and the deploy.
- `jc_push_claim` has a newer body than when this was written (`20261231100000_digb3_codes_alarms.sql:493`). NTK still doesn't touch it.
- The nightly count gets its own error block inside `jc_push_retention`: the one there now undoes everything in the run when something fails (row 6). A failed count is logged under `push_purge`, which also turns `jc_health` red: wanted.
- Every `update` and `delete` carries a `where` (`s100` N08).
- First migration here that creates a Vault secret. The copy's Vault is a stand-in, so after the live apply check that the name exists, never its value.
- Backups hold no Vault keys. After a restore tracking is off until the key is made again; slice a adds that line to `docs/rehearsals.md`.

**Collisions, as of 2027-01-01**

| Work | Shares with NTK | Rule |
|---|---|---|
| DIG-b3, b4, b5 part 1, c1 to c3, MCO, Organizer Tools redesign | All merged, in `main` | Gone. The reason to wait is met |
| `fix/dig-b5-sender-links`, about to merge | `ROADMAP.md` only, other lines than NTK's. Its program change is in `jc-email-send` | None |
| `feat/ril-road-incident-rows` (zgauba/commons#301): `cats/maplayers.js`, `cats.spec.js` | `ROADMAP.md` only, other lines | None |
| DIG-b5 part 2 and DIG-d (first real digest, trial), later | No file today. A fix to the alarm's words would be in `push.ts` | Not two sender changes at once. Don't deploy NTK-c on the morning of the first real digest |
| Anything new that edits `api.js`, `update.js` or `admin/metrics/` | NTK-b | One after the other |
| Any other migration | Order of live applies, `00_grants.test.sql`, `MIN_CHECKS` | One live migration at a time; take the next free version and slice number if one lands first |

## 8. Slices, size, cost, undo
| Slice | Holds | Files | Size, estimated |
|---|---|---|---|
| **NTK-a** Database | Migration `20270105100000`, its undo, tests | `supabase/commons/migrations/20270105100000_ntk_push_totals.sql`, `tests/sql/rollback/20270105100000_ntk_push_totals.down.sql`, `tests/sql/s101_ntk_push_totals.test.sql`, `00_grants.test.sql`, `MIN_CHECKS` in `tests/sql/copy/run.sh` (10088 now), `docs/rehearsals.md` | About 160 lines of SQL, 40 of undo, 250 of tests. Live but idle: nothing makes marks yet |
| **NTK-b** App | Takes the mark out and reports it; the Notifications part of Platform Metrics | `api.js`, `update.js`, `admin/metrics/metrics.js`, `strings/met.js`; `metrics.spec.js`, `push.spec.js`, `shell.spec.js`, `update.spec.js`, `metrics-backend.js`, `push-backend.js` | About 120 lines, 190 of tests |
| **NTK-c** Sender | The mark | `jc-push-send/push.ts`, `tests/push/push.test.mjs` | About 35 lines, 90 of tests |

NTK-b was one slice, "app, then sender"; it is now two, because the app must be served before the sender is deployed, and `main` should never hold a sender that isn't live.

**Built at the same time:** a, b and c share no file, so each can have its own worktree. What they must agree on is fixed here:
- **Mark:** `<YYYYMMDD, UTC>-<kind>-<32 hex>-<64 hex>`, at most 124 characters with today's kinds. Kind is the queue's own name, or `updates` for several at once. The last part is HMAC-SHA-256, in lower-case hex, of everything before the last `-`; its key is the Vault text as it stands, read as UTF-8.
- **Fixed example for row 3:** key `ntk-example-key`, mark `20270105-pet_missing-000102030405060708090a0b0c0d0e0f-11171f745be3999a990fd508e1d0b6041f71816c0858b7125874260e65444dde`.
- **Key:** Vault name `jc_push_open_key`; `jc_push_vapid()` returns it as `open_key`, null when missing.
- **`jc_push_opened(p_mark text)`** returns nothing. **`jc_push_numbers()`** returns `{"to": "YYYY-MM-DD", "communities": [{"id", "kinds": [{"kind", "sent_7", "opened_7", "sent_28", "opened_28"}]}]}`.

**Going live, one at a time:** a (rehearse, reviews, compare, apply) → b (merge; commons.ae serves it) → c (merge, then deploy and read back). Each step is harmless without the next: today's sender ignores the extra field, and the app finds no marks. Documents (`ROADMAP.md`, `architecture.md`, `LAUNCH-legal-help.md`) are changed at close-out only, by whoever merges.

**Changed while building (Claude, 2027-01-01): b and c go in one pull request**, because rows 1 to 3 can only be proved with the sender present. The order of going live is unchanged: merge, commons.ae serves the app part, then the sender is deployed and read back. Until that deploy `main` holds a sender that isn't live yet, which section 8 wanted to avoid; harmless, since today's sender ignores the key. No "Done when" row changed.

Migration version and slice number are the first free ones on 2027-01-01, checked on every branch here: the newest migration is `20270104100000`, the newest slice `s100`.

**Cost: $0.** Reports go to the database's own address, not to an Edge Function, so function calls don't rise at all (500,000 a month free, [V] [pricing](https://supabase.com/docs/guides/functions/pricing)). API requests are unlimited on the free plan ([V] [pricing](https://supabase.com/pricing)). Even 1,000 residents opening 5 a day is 150,000 tiny requests a month; at about 1 KB each [I], 0.15 GB of the free 5 GB. Both pages read again 2027-01-01: unchanged.

**Undo:** (1) at once: delete the Vault key; links go back to today's. (2) Sender: deploy the previous version. (3) App: `git revert`. (4) Database: the undo file, last. Marks already on phones keep opening the right page throughout.

## 9. Decided (Claude)
- Decided (Claude): "opened" is counted on the day the notification was sent: so opened never belongs to a different day than its sent.
- Decided (Claude): days run in UTC: midnight UTC is 04:00 in Dubai, inside the quiet hours, so no message except a test can fall across two days.
- Decided (Claude): counts per person, not per device: "opened by 12 of 30 people" is the useful sentence.
- Decided (Claude): Platform Metrics, not App Health: App Health shows only the owner's own community, and Platform Metrics is already owner-only and lists every community.
- Decided (Claude): a signed mark instead of storing each one before sending: storing would add a call that could delay or stop a notification.
- Decided (Claude): signed-in reports only: no new function open to the internet. Cost: a tap while signed out may not count.
- Decided (Claude): no limit on how often a person may report: the limiter keeps a row per person, and a bad mark writes nothing.
- Decided (Claude): 90 days, the digest's figure; 28 days is the longest period shown.
- Decided (Claude): 20 sent before "none opened" is flagged: with fewer, none opened can be chance. No alarm to a phone; it is a line on the page.
- Decided (Claude): iPhone and Android aren't separated: knowing which phone opened would add data about people. Limit: if only iPhones stopped, Android opens could hide it.
- Decided (Claude), 2027-01-01: the Notifications part is folded like its neighbours, with the "None opened" lines above it: a warning nobody sees is no warning.
- Decided (Claude), 2027-01-01: random part and signature in hex, not base64: base64url may contain `-`, which separates the parts.
- Decided (Claude): Privacy Policy and Help lines are listed in `NTK-shared-changes.md`, and put into `LAUNCH-legal-help.md` when this work closes (rows 19 and 20); the policy page itself is not edited. The policy text must be live before residents join; until then only testers are counted.
- Decided (Claude), 2027-01-01: the super admin's tap may be counted in the community that is open on the phone, not the one the notification came from: fixing it would touch the code that decides who gets what, for one person's taps.

## 10. Premortem
| Mode | What could happen | Answer |
|---|---|---|
| 1 Wrong data, looks fine | Database and sender disagree on the signature; sent and opened count different things | Rows 3 and 6; the hand count in row 18 |
| 2 Runs, produces nothing | Reports stop and every kind reads 0 | Row 13's line; it can't say whether tracking or delivery broke, and says "check" |
| 2b Stale copy | The key differs between sender and database | Both read the same Vault entry each time; nothing is copied |
| 3 Cost | A flood of reports | A bad mark costs one check and writes nothing; no function calls |
| 4 Others change | Apple changes how it opens links | Row 13 shows it as quiet; links work without us |
| 5 Order | A tap before the night's count; two taps at once | "Opened" can exist before "sent"; one insert decides which tap counts (rows 4, 6) |
| 6 Who can read | A mark or total leaks who got what | Rows 4, 5, 8. A mark in a link shows its kind and day to whoever holds the phone, who has the notification anyway |
| 7 Going back | | Section 8 |
| 8 Looks different | | Row 14 |
| People misread it | "30% opened" taken as "70% never arrived" | The "not opened" line on the screen; no percentage, only the two numbers |

## 11. Decided by Zeeshan, 2026-12-30 (question box)
| Asked | His answer | So |
|---|---|---|
| "Notification tracking: totals only, for you as owner?" with the example "Parcels, last 7 days: 9 sent, 6 opened", against the roadmap's list of single notifications, such as "Parcel, 17:04, opened", "which in a small community can point to one person" | "Totals only (Recommended)" | No list of single notifications. Totals per kind, owner only |
| "Notification tracking: leave out "was it shown", and count only sent and opened?" He was told that asking iPhones could replace a real notification with an empty "Commons" on some phones, and: "The catch: tracking then can't explain a notification that never appeared, which is what started this idea." | "Leave it out (Recommended)" | Sent and opened only. The limit in section 0 is known and accepted |

No open questions. These answers settled what it would be; his "Yes to all three questions" of 2027-01-01 (section 1) settles that it gets built, before launch.

## 12. Not verified
- The outside sources in sections 3 and 4 were not read again on 2027-01-01: "shown" stays out by his decision, and opening a link with a query is proven on his iPhone. Only the prices were.
- Live itself: on 2027-01-01 only this repo was read.
- Apple's own developer page on web push returned only its title, so it isn't used as a source.
- Which iOS versions wake the background program for our current format (section 3).
- Whether Apple or Google offer delivery receipts.
- How many residents' devices are iPhones: a live query, not allowed in this task.
- Whether Supabase's request logs could tie an account to a report for as long as they are kept. The security review of NTK-a checks this and the policy line follows it.

**Confidence:** 0.9 that delivery isn't affected; 0.85 in the counting; 0.6 that the numbers will change a decision in the first months, because they will be small.
