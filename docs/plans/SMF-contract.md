# SMF — contract: small fixes
Status: agreed. Intent check PASS on 2026-12-31 for pull requests 1 and 2 (blob fcf8fd99). Rows 20 to 24 aren't built here.

**Re-agreed 2026-12-31 (order only, no Check changed):** the app part (pull request 2, rows 10 to 19) goes first, on `fix/smf-small-fixes` with the paperwork, because Zeeshan ran into the Help fault. It doesn't wait for RB3-j; RB3-j moves onto it. The database part (pull request 1, rows 1 to 9) follows on `fix/smf-join-requests`, branched from it. `20261231130000` and `s95` are reserved for rows 20 to 24.

**Re-agreed 2026-12-31 (pull requests only, no Check changed):** the app part gets no pull request of its own; it goes into one app pull request with RB3-j, for one full GitHub run. Zeeshan: "make sure the pull request has enough for a full suite. If the pull request has minor stuff, then wait till there's more stuff added to the pull request." The coordinator combines the branches. Combined 2026-12-31 on `feat/rb3-j-off-and-404`: this app part shares its pull request with RB3-j (`RB3-j-contract.md`).

**Re-agreed 2026-12-31 (order only, no Check changed):** the database part (pull request 1, rows 1 to 9) ships first, on its own, on `fix/smf-join-db`, made from `main` with the content of `fix/smf-join-requests`. The app part follows with RB3-j. This text of the contract is the final one; the app branch still carries an earlier one.

**Re-agreed 2026-12-31 (row 8, #8, tighter):** the counts before the live step went from two to four. Added on the security and database reviews' advice: a home that changed hands, and links that work again after their person's account was deleted. No other Check changed since the intent check of fcf8fd99.

**2026-12-31 (order only, no Check changed):** in the end the app part (rows 10 to 19) merged first, in #281; rows 1 to 9 follow on their own.

Lane: `fix/smf-small-fixes`, from `main` at e5a1bc34. Reserved: migration `20261231120000`, SQL slice `s94`.

## Zeeshan's words
- 2026-12-31: asked "Shall I start round 2 with these three lanes…? I recommend yes to both.", they answered "Yes". This lane was described as: "Small fixes: the join-request edge cases, removed members who can still read member pages, and the wrong photo icon in Marketplace and Borrow. The paperwork left from round 1 goes in here too." That covers A, B and C.
- 2026-12-31, for H: "Oh and we also need to make sure the Help site is also in light mode and not just dark" and "Well I have the site marked as light but when I opened help it was dark".
- **D, E, F and G weren't in that description.** They are small open items in `ROADMAP.md` (lines 76, 77, 601, 597), added by the coordinator.

## How it is split
| Pull request | Holds | When |
|---|---|---|
| **1. Database** (`SMF-a`) | A1 to A4, and F (one line in an Edge Function, deployed by the coordinator) | First |
| **2. App** (`SMF-b`) | A5, C, D, E, G, H | After RB3-j: both change `cats.js` and `marketplace.js` |
| **3. Removed members** (`SMF-c`) | B: database and app | On its own, **only after Zeeshan's answer** (question 1), and after RB3-j, because it changes words in Organizer Tools. Needs its own migration number and slice: `20261231130000` and `s95` proposed, not reserved |

"Said again: waiting for approval" isn't in any of these: see "Not included".

## Causes
All found by reading the code on `main`, function bodies as the migrations leave them. Nothing was run and live wasn't read. "Not reproduced" means that; each test below must fail on today's code first, and that run is the reproduction.

| Item | Cause |
|---|---|
| **A1** People stay on Waiting for You | A request is a link with `requested_by` set and no `used_at` or `declined_at`. Only Approve and Decline end it. None of the three ways into a home (claim, invite, approval) closes the person's other requests, and a request has no end date |
| **A2** Deleting an account reopens the link | `requested_by` is `on delete set null`. An empty `requested_by` is also how an unused link looks, so the link works again until its 72 hours are up |
| **A3a** Waiting without a new alert | Mark Resolved in App Health closes the notice, not the request. Since RJR a repeat request writes nothing while the first waits, so no new notice either |
| **A3b** An old request absorbs a new one | When a home empties, `jc_home_vacated` ends its links' dates, but not its requests: the list and Approve don't look at the date. So a request made to the family that left still waits, swallows one made to the next family, and **Approve would put the person into a home whose people never invited them** |
| **A4** One deadlock | Accept and Approve lock the link, then the home. Leaving (`jc_home_detach`) locks the home, then its links. **Not reproduced** |
| **A5** Wrong advice | `doAccept` in `home.js` shows every refusal as text. `ALREADY_HAS_HOME` reads "You already belong to a home. Leave it first in My Home.", also when the home is the one they were just approved for |
| **B** Removed, but still reading | See "B" below |
| **C** Wrong photo icon | `ROADMAP.md` line 937: opened full screen, a Marketplace or Borrow photo shows **the paw** while it loads or when it can't. The viewer draws `JC_PET_PHOTO_ICON`; Cats sets it for its page, Marketplace only passes its icon call by call, which the viewer never sees |
| **D** The Cats page keeps its data | `cats.js` loads once into page variables. Nothing listens for a change of account: not in another tab, not when the page comes back to the front or out of Back |
| **E** Phone numbers in Arabic | `ciRowHtml` puts the number inside a right-to-left line without marking its direction, so "+971 2 000 0000" is drawn in the wrong order |
| **F** `jc-photo-purge` | Its import says `@2`; the other four functions say `@2.121.0` |
| **G** Mac-only test failure | Safari's engine on macOS writes "1 يناير، 2099"; the test wants "1 يناير 2099". The app is right |
| **H** Help is dark | In the app saved to an iPhone, `api.js` hands Help to Safari. Safari has its own storage, so Help knows neither the look, the language nor the community. **Not reproduced on an iPhone** |

**H, checked further.** *Language:* same fault; Help opens in English for someone using the app in Arabic. *Community:* Help reads the community's settings to decide which sections to list, and falls back to Jubail; today that is wrong for testers only. *Signed in or not:* Help doesn't use it. *Other ways out of the installed app:* none to a Commons page. The hand-off is the only one; the Privacy Policy and Terms open as an ordinary new tab, which by the note in `api.js` stays inside the app on iPhone (not checked on a phone). On Android and on iPhones before iOS 17 there is no hand-off.

## Done when

### Pull request 1: database
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **A1.** Someone with waiting requests who gets a home in any way (claims one, joins by another link, is approved for one of two) is gone from Waiting for You at once, everywhere. The notices of those requests are closed, and a notification still queued for them isn't sent. Their old links no longer work. Other people's requests stay | `s94`, through the app's own functions: the three ways, the list, the notices, `jc_push_claim`, the link again (`BAD_INVITE`) | Pass here, 2026-12-31: `s94` N01 to N08, N25 to N29, N31, N34 |
| 2 | **A2.** When someone who is waiting deletes their account, or an admin deletes it, or the nightly clean-up does, their link is dead (`BAD_INVITE` for the next person) and the notice is closed. An unused link that nobody asked with still works | `s94`: the three ways, a second person tries the link | Pass here, 2026-12-31: `s94` N09 to N12 |
| 3 | **A3a.** If the notice was marked resolved while the request waits, asking again adds no second request but does write one new notice, so admins are told again, within the existing limit of one notification every 6 hours. If the notice is still open, a repeat writes nothing, as today | `s94`; `s90` J05 unchanged | Pass here, 2026-12-31: `s94` N13 to N15; J05 unchanged |
| 4 | **A3b.** When the last person leaves a home, its waiting requests end. Someone invited by the next family makes a new request with its own alert. If only the person who sent the link leaves and others stay, the request keeps waiting for the admin, as today | `s94`: empty the home, a new family of four, the same person asks | Pass here, 2026-12-31: `s94` N17 to N23, N30, N32 |
| 5 | **A4.** Accepting, and approving, at the moment the sender leaves finish without a deadlock, in both orders. The answer is a clear one: joined, waiting, or `BAD_INVITE` | Two real sessions on a throwaway copy, with today's functions beside them, output in the review (as RJR row 7); `s94` reads both functions: the home is locked before the link | Pass here, 2026-12-31: today's functions deadlock in both, the new ones in none; `s94` N16 |
| 6 | **Nothing else changes.** Same names, parameters, permissions and answers. Approving one of two requests now also ends the other: that is row 1, and it changes what RJR kept "as today", so two expectations in `s90` (J14 for Approve, J19) change and are listed in the review | The whole SQL suite; `s1`, `s68`, `s84` and `00_grants` unchanged | Pass here, 2026-12-31, with one more changed expectation: `s60` E81 leaves out the two new triggers. N33: only an admin of the request's own community decides it, as before |
| 7 | **Safe to apply and undo.** Rehearsed; the undo gives back exactly today's functions; no stored row changes | `rehearse.sh` ends in `REHEARSAL PASS` with at least the count on `main` (8,987 today) plus the new checks; structure compared after the undo; database and security reviews saved | Pass here, 2026-12-31: rehearsal (9,048 checks), undo and stored rows. Reviews of `23c2cb94` and re-checks of `8fff687f`: 0 critical, 0 high; the one low left has its test (N32) |
| 8 | **Live, before the merge.** Just before: live is the repo without this migration, and these four counts are 0 (if one isn't, stop: it needs a clean-up first). Requests waiting (1) for someone who has a home, (2) for an empty home, (3) for a home where nobody living there now had joined when the link was made: it changed hands. (4) Links that work again after their person's account was deleted: unused, not declined, not expired, nobody on them, but named by a full-home notice, resolved ones too. After: live is the repo, history row there | `compare_live.sh` before and after; the read-only query in `docs/qa/smf-db-review-2026-12-31.md`; in the review | |
| 9 | **F.** Every Edge Function names an exact version of every package it loads | `tests/push/push.test.mjs`, one new check over all `supabase/commons/functions/*/index.ts`. After the coordinator's deploy: `jc-photo-purge` read back the same as the branch, and its next run in `jc_maintenance_log` without an error | Test passes here, 2026-12-31. Open: the deploy and its next run |

### Pull request 2: app
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 10 | **A5.** Accepting a link when they were approved a moment ago opens My Home → Household with "You've joined …", as after any accept, and nothing tells them to leave. Someone who already had a home when they opened the link still gets today's advice. If the account can't be read again, a plain "couldn't load" message, never the advice | `home.spec.js`, "invite outcomes" extended: the three cases, English and Arabic | Pass here, 2026-12-31: `home.spec.js`, both languages |
| 11 | **C.** Opened full screen, a photo in Buy & Sell, Borrow and Reports shows the icon its card and page show, never the paw, while it loads and when it can't be loaded. Pets keeps the paw, Cats the cat's head | `marketplace.spec.js`, "a listing's page", with the photo held back, using `placeholder.js`; one line for Borrow in `marketplace-borrow.spec.js`; Pets' and Cats' checks unchanged | Pass here, 2026-12-31: Buy & Sell and Borrow; Pets' and Cats' own checks unchanged and passing. Reports passed at `5d0ca28b`; its own check was then dropped on the coordinator's word, since the same line sets the icon for the whole page |
| 12 | **D.** When the account on this phone changes, an open Cats page empties at once and starts again: signed out goes to sign in, another person gets their own page. That holds for a sign-out in another tab, for coming back to the page, and for Back. Nothing happens while the same person stays signed in, or while the network is down: a half-written form stays | `cats.spec.js`, one test extending the coordinator's: sign out in a second tab; another account in storage, then the page comes to the front; the same person, with a form open; a failed renewal. Back from the browser's cache is tested by sending the page the event, not on a phone | Pass here, 2026-12-31: `cats.spec.js`; the network case uses the library's own answer, Back is the event |
| 13 | **E.** In Arabic, a phone number, email or link under a row reads left to right, in Info Pages and in Protocols. The words around it stay right to left. A name with HTML in it still shows as text | `admin-info.spec.js`, "edit: row edit / move / remove", in Arabic: on screen the "+" stands left of the last digit; the same line in `cats.spec.js`, "Protocols: a coordinator writes a page"; the escaping test unchanged | Pass here, 2026-12-31: Info Pages and Protocols, Chromium and WebKit |
| 14 | **G.** "row 10 (ar)" passes in WebKit on macOS and on GitHub, and still fails for another day, month or year | `rcn.spec.js`: the comma is optional, everything else exact; the same matcher is checked against three wrong dates. Run once in WebKit on a Mac, output in the review | Pass here, 2026-12-31: WebKit on two Macs. GitHub's run still to come |
| 15 | **H, look.** Help opened from the iPhone app is in the look the app shows, light or dark, whatever the phone or Safari says, from the first paint. It stays so on Help's own links and after a reload, in that tab only. Safari's own pick is unchanged for later visits | `hlf-help.spec.js`, the iPhone hand-off test extended: take the address given to `jcOpenInSafari`, open it in a fresh browser context with a dark device: light; the reverse; then with the opposite pick stored: the app's wins, the stored one is untouched, a new tab has the stored one | Pass here, 2026-12-31: first paint, reload and Help's own links, both looks |
| 16 | **H, language and sections.** The same for the language and for the community whose sections Help lists. The language button in Help works as always, and a language tapped there is kept in Safari | Same test, English and Arabic, and a second community | Pass here, 2026-12-31: both languages, second community |
| 17 | **H, the address.** It holds only the look, the language and the community's short name; nothing about the person. Help takes it out of the address at once and keeps the `#` part, so the right section opens. A wrong or unknown value changes nothing. iPhone in Safari, Android and older iPhones: no such address, as today | Same test: a link with a section; five wrong values; the existing cases for iOS 16 and Safari, unchanged | Pass here, 2026-12-31: five wrong values; iOS 16 and Safari unchanged |
| 18 | **Nothing else breaks** | The affected specs once on the Mac, one full GitHub run (`e2e`, `e2e-webkit`), `design-guard` with no new line; code review and a security look at rows 12 and 17, 0 critical and 0 high | |
| 19 | Post-merge: commons.ae serves the changed files, and on Zeeshan's next ordinary use of Help from the iPhone app it opens in the app's look | Files compared; the second part is Zeeshan's word, not a test asked of them | |

### Pull request 3: removed members
Built under `docs/plans/RMV-contract.md`, which covers these five rows and more. They stay here, word for word, until that pull request is merged. "Waiting for approval" is in `docs/plans/WFA-contract.md`. Both files come with their own pull request.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 20 | Someone an admin removed can read nothing members read: every function a member may call answers `NOT_MEMBER`, photos included | `s95`: loop over the signed-in list in `00_grants` with an explicit list of the exceptions, so a new function is covered by itself; the photo rule for a pet's and a cat's photo | Open; not in this pull request. Built as row 1 of `RMV-contract.md` |
| 21 | They can still sign in, see the join screen, join again with the residents' code, delete their account and sign out. After joining they start like a new member: a name, then a home. No old role, home or digest comes back | `s95`; `account.spec.js`: the join screen with Delete My Account | Open; not in this pull request. Built as rows 2 and 11 of `RMV-contract.md` |
| 22 | Nobody else changes: someone who leaves a home by themselves, who hasn't claimed one yet, or an organizer without a home | `s95`; the whole suite. `s18` MA13a and MA13b and `s19` UA10b change: `NOT_MEMBER` instead of an empty role list | Open; not in this pull request. Built as rows 5 and 6 of `RMV-contract.md` |
| 23 | Remove in Organizer Tools says what it does, in English and Arabic | `admin-households.spec.js`, the exact words; Zeeshan sees them first | Open; not in this pull request. Built as rows 9 and 10 of `RMV-contract.md` |
| 24 | Rehearsed, reviewed (database, security, code), live compared before and after | As rows 7 and 8 | Open; not in this pull request. Built as rows 7, 8 and 8b of `RMV-contract.md` |

## B: someone removed as a member
**What "removed" means in the data: nothing is recorded.** Organizer Tools → Households → Remove ends the person's home, roles and links and leaves `jc_accounts`, which is what makes someone a member. After it, they look exactly like someone who left a home or never claimed one. The dialog says so: "Remove {n} from {h}? They keep their account and can join a home again." So today it means "removed from the home", and whether it should also mean "out of Commons" is Zeeshan's to say.

**What it covers.** By a count over the migration files, 197 of 206 functions a signed-in person may call go through one check, `jc_me()`, which only asks for a `jc_accounts` row. (Live counted 211 on 2026-12-30; the build counts again on the copy. The other nine are open to everyone, retired, the owner's, or someone's own consent record.)

| | Functions |
|---|---|
| **Can still be read without a home or role** | `jc_directory_list`, `jc_places_list`, `jc_info_pages`; `jc_events_list`, `jc_event_get`, `jc_event_stats_get`; `jc_facilities_list`; `jc_pets_list`, `jc_pet_get`, `jc_pets_alerts`, `jc_pets_group_get`; `jc_cats_public`, `jc_cat_places`, `jc_cat_incidents_public`, `jc_cat_protocols_public`; `jc_market_group_get`; `jc_home_for_me`; and the photo rule `jc_private.pet_photo_can_read` |
| **Can still be written** | `jc_pet_sighting_add`, `jc_stray_report_add` and its photo, feedback |
| Refused already, without a home | Marketplace and Borrow lists and listings, a court's day and booking, event sign-up, parcels, place reports, invites |
| Refused already, without the role | Everything for organizers and the Cats programme |

**Recommended fix: Remove also deletes the person's `jc_accounts` row.** One statement in `jc_admin_member_remove`. `jc_me()` then refuses everywhere, the photo rule too, and later functions are covered without anyone remembering. The app already knows this state: a signed-in person who isn't a member gets the join screen. `jc_account_delete` needs a second change, because it asks `jc_me()` first and would refuse them. Both keep their signatures.
**Why not a "removed" mark:** `jc_me()` would have to check it, and so might the 28 functions that read `jc_accounts` without it, the photo rule and the notification sender among them. One forgotten is a hole nobody sees.
**The weakest part:** someone who still knows the residents' code can type it and be back. To keep a person out, an admin also has to change the code (Organizer Tools has that). The dialog must say it.
**Side effects:** their name, settings and digest choice are gone, and their activity days leave Platform Metrics, as when an account is deleted. The nightly clean-up deletes a sign-in without membership after 30 days without use, so "they keep their account" is no longer true for ever.

## Decided (Claude)
- **One rule for a request that ends without an admin** (A1, A2, A3b): the person is taken off the link, the link's date is ended and its notice closed, in one trigger on `jc_home_invites`. Deleting an account already takes the person off, so every way of deleting is covered.
- A trigger on `jc_home_members` closes the other requests, so claim, invite and approval don't each need to remember. It skips a request that is locked at that moment, so it never waits for one. One rare new deadlock is left and accepted: two crossed leftovers, in the review. What can remain for a while: a request locked, or made, in the same instant. Approve then says they have a home, Decline ends it, and it ends by itself when they leave that home (the same trigger, after the security review).
- Everywhere the order becomes home, then link. The link's home never changes, so it can be read first without a lock and checked again after.
- Mark Resolved keeps working for this notice: refusing it would leave App Health with a line nobody can clear.
- C: the viewer shows what the card shows. Borrow's cards use the Marketplace icon today; giving Borrow its own on cards would be a change of look, not this fix.
- D: a reload, not a list of variables to clear: a list misses the next one someone adds. Only Cats, as the roadmap says.
- H: **the app's look wins over Safari's own pick, for that tab.** The person has just tapped in the app and expects it to look the same. What is handed over is the look on screen, so someone who follows the phone also gets what they were seeing; that tab then doesn't follow a later switch of the phone.
- H: one value in the address, such as `?app=light.ar.jubail`, checked as a whole against fixed patterns, kept in `sessionStorage`. The existing `?community=` isn't used, because it is remembered for good.
- H: opening Help in Safari stays (Zeeshan, 2026-12-21).

## Premortem
| What could go wrong | Answer |
|---|---|
| The new trigger closes the request being approved, and Approve logs nothing or fails | Approve marks the link used before adding the member; row 1, "approved for one of two" |
| A real request disappears | Rows 1 and 4: other people's stay; one whose sender left but whose home isn't empty stays |
| Closing requests blocks leaving a home or deleting an account | The whole suite deletes accounts and empties homes in many slices; rows 2 and 4. Low-risk residue: an approval and that person's account deletion in the same instant can still collide once, as today |
| The lock order is turned round in one function but not the other | Row 5 tests Accept and Approve, both orders |
| Another lane replaces one of these functions first | Bodies compared with live just before the apply (row 8). DIG-b4 is asked not to replace them (list below) |
| Cats reloads while someone writes, because the sign-in was renewed | Row 12: only a different person or a real sign-out counts |
| Help keeps Arabic in Safari for ever because the page stores its language at start | `jcSetLang` doesn't store a value that was carried; row 15 and 16 check the stored one |
| The look flashes dark first | `theme.js` reads the value in the head, before the first paint; row 15 |
| Someone sends a link that turns Help dark | Harmless: one tab, look and language only |
| B: an admin removes someone who only moved house | They need the code again. The words in the question (`RMV-contract.md`) |
| B: the platform's owner is removed by another admin | They lose the owner's screens until they join again with the code. Told in the review |

## Not included
- **"Waiting for approval, said again":** a feature of its own, not a fix. The app would have to be told about a waiting request, My Home needs a new state and words in two languages, and Zeeshan should see a picture. **Recommended: build it straight after pull request 1**, which first makes "waiting" mean one thing. Without that, it would tell people who already have a home that they are waiting.
- An end date for requests; telling the person when they are declined.
- Other pages that keep what they loaded when the account changes (Pets, Events, Marketplace and The Community work the same way).
- Phone numbers typed inside a page's own text or line.
- Shared CSS: none needed. Help texts, Privacy Policy: only lines for the launch list, with pull request 3 (what Remove does; how long a removed person's sign-in is kept).
- An iPhone fix for a hand-off that stops working in a later iOS: known, noted in `api.js`.

## Files
| Pull request | Files |
|---|---|
| 1 | `supabase/commons/migrations/20261231120000_smf_join_requests.sql` and its undo in `tests/sql/rollback/`; `tests/sql/s94_smf_join_requests.test.sql`; `tests/sql/s90_rjr_repeat_join_requests.test.sql`; `tests/sql/copy/run.sh` (`MIN_CHECKS`); `tests/sql/slice_times.txt`; `supabase/commons/functions/jc-photo-purge/index.ts`; `tests/push/push.test.mjs` |
| 2 | `commons/home/home.js`; `commons/marketplace/marketplace.js`; `commons/cats/cats.js`; `commons/assets/info-editor.js`; `commons/assets/theme.js`; protected, written up in `SMF-shared-changes.md`: `commons/assets/api.js`, `commons/assets/strings.js`. Tests: `home`, `marketplace`, `marketplace-borrow`, `cats`, `admin-info`, `rcn`, `hlf-help` `.spec.js` |
| 3 | A migration, its undo and slice `s95`; `s18`, `s19`; `commons/account/account.js`; `commons/assets/strings/admin.js` (protected); a strings file; `account.spec.js`, `admin-households.spec.js` |
| All | `docs/qa/smf-*-review-<date>.md` |

Functions with a new body in pull request 1: `jc_private.jc_invite_accept_core`, `jc_admin_invite_decide`, `jc_home_vacated`. New: two trigger functions in `jc_private`, callable by nobody. In pull request 3: `jc_admin_member_remove`, `jc_account_delete`.

**Meets other lanes:** RB3-j changes `cats.js`, `marketplace.js`, and the `cats`, `marketplace`, `marketplace-borrow` and `hlf-help` specs, in other places (the switched-off view and start-up): pull request 2 is moved onto it. DIG-b4 also raises `MIN_CHECKS` and may add to `slice_times.txt`: whoever is second counts again.

## Questions for Zeeshan
1. **Should Remove in Households also take someone out of Commons?** Today: Organizer Tools → Households → Remove takes them out of the home only. Example: you remove a tenant who moved away; they can still open Commons and see the map of homes, events and pets, and later the phone numbers on Protocols pages. **Recommended: yes.** They'd need the residents' code to come back, someone who moves within Jubail included. If they know the code, you'd also have to change it to keep them out. Leaving a home by themselves stays as it is.
2. **Tell someone each time they open My Home that they are still waiting for approval?** Today: said once, then My Home looks as if they never asked. **Recommended: yes, as its own small feature after pull request 1**, with a picture first.

**Answered by Zeeshan 2026-12-31: "1. Yes 2. Yes".** Both become pull requests of their own after the database part: removed members in `RMV-contract.md`, still waiting for approval in `WFA-contract.md`.
