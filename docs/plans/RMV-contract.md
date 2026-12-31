# RMV — contract: Remove takes someone out of Commons
Status: 2026-12-31. Intent check passed. The database part and the app part are built, rehearsed and reviewed (0 critical, 0 high), on `feat/rmv-wfa-app`, one pull request with WFA's. **Live and merged 2026-12-31 (#284).** Both rounds of the independent check and the live numbers: `docs/qa/rmv-wfa-app-review-2026-12-31.md`. Went live after SMF's database part. Migration `20261231130000`, SQL slice `s95`. Replaces rows 20 to 24 of `SMF-contract.md`; the cause and the count of functions are there, under "B".

## Zeeshan's words
- 2026-12-31, asked "Should Remove in Organizer Tools → Households also take someone out of Commons?", with: they'd need the residents' code to come back, also if they only moved within Jubail; someone who still knows the code could rejoin; leaving a home by themselves stays as it is; its own pull request. **Answer: "Yes".**
- 2026-12-31, on whether Remove should refuse the person who runs Commons, and on people who left by themselves staying members for now: "yes to 1–4, and no other admin can remove me".
- 2026-12-31, on whether that also covers taking away their roles: "No other admin can remove me should cover all scenarios".
- 2026-12-31, on the app pull request: "make sure the pull request has enough for a full suite. If the pull request has minor stuff, then wait till there's more stuff added to the pull request."
- 2026-12-31, asked "Do you accept the Remove pictures, including the "Delete my account" link on the join screen?", with sheets 4, 5 and 6: **"Yes"**.
- 2026-12-31: "Make sure there is appropriate space between Admin Log button the and search field below it".

## What changes
Today Remove ends the person's home, roles and links. Their membership (`jc_accounts`) stays, so they still read what every member reads. **Remove now deletes that row too.** Every check in the database asks for it, so nothing has to be changed function by function.

| What | Someone is removed, others still live there | They were the last person in the home |
|---|---|---|
| Home, roles, code unlocks, event roles, their invite and admin links | End, as today | The same |
| Pets | Stay with the home, as today | Leave with it, as today |
| Court bookings, event sign-ups | Belong to the home: stay, as today | Future bookings are released and sign-ups withdrawn, as today |
| Their Marketplace and Borrow items | Off the board at once, as today. **New: closed at once too**, also expired ones, so none comes back if they join again. Today they are closed by the nightly clean-up (03:40 UTC), and someone who claims a home before it gets them back on the board | The same |
| Something they borrowed | The lender still sees which home has it and can mark it returned, as today. **New: no more reminders to them** | The same |
| Something they lent | The item closes at once; the loan ends with the next clean-up, as today | The same |
| Something they asked to borrow, not answered yet | **New: withdrawn.** Today it waits up to 3 days, so it would come back if they join again (found while building, row 2) | The same |
| A photo they had begun to add to a stray report | **New: can't be uploaded any more.** Today that stays possible for 15 minutes (found while building, row 1) | The same |
| Requests to join another home | **New: end** | **New: end** |
| Daily or weekly digest | **New: ends at once**, the choice is deleted | The same |
| Notifications | **New: none are sent**, also those already queued | The same |
| Feedback they sent | Kept, with the home's label, for its usual time. The email or number they left with it can't be seen any more, as when an account is deleted | The same |
| Pet sightings, reports of stray animals, reports about listings and event homes | Kept. On a stray report their photo and phone number are hidden at once, and the number is deleted by the nightly clean-up | The same |
| Place reports | Kept: they belong to the home and name no person | The same |
| Consent record (what they agreed to, and when) | Kept until the sign-in is deleted | The same |
| The phone's registration for notifications, and their notification choices | Kept until the sign-in is deleted, but nothing is sent. A phone not seen for 90 days is dropped, as today | The same |
| Name, settings, activity days | **New: deleted** | The same |
| Sign-in (email and password) | Stays; the nightly clean-up deletes it after 30 days without use | The same |

**A community admin or coordinator** can be removed like anyone: their roles end with it. Not possible, as today: removing yourself, or the last community admin.

## The person who runs Commons
**No other admin can take them out of anything** (Zeeshan 2026-12-31: "no other admin can remove me", then "No other admin can remove me should cover all scenarios"). "Runs Commons" is a row in `jc_platform_owners`; no name or address is written into the code. They can still step down, leave their home or delete their own account.

Every way in the code today, also when the function is called directly and not through a button:

| # | Way | What another admin can do today | After |
|---|---|---|---|
| 1 | `jc_admin_member_remove` | End their home, all roles and, new here, their membership | Refused |
| 2 | The same, with "Also delete their account" | Delete the account; the row that says they run Commons goes with it | Refused |
| 3 | `jc_module_admin_revoke`, for a person | End any one of the seven roles: community, events, bookings, pets, cats, cats_vol, marketplace. Also ends an unlock by code | Refused, all seven |
| 4 | `jc_event_admin_revoke`, for a person | End their role for one event, and take down their banner about it | Refused |
| 5 | `jc_cat_station_save` | A Cats coordinator, no community admin needed, saves a station's people without them | Refused while they still have a Cats role. Lead, feeder or backup can still change |
| 6 | `jc_admin_code_rotate('community')` | A new admin code ends every unlock made with the old one, except the caller's own. If they are admin by code only, they are out | The code still changes, and their unlock stays valid like the caller's own. Refusing would stop a leaked code from being changed |

**Looked at and harmless:**
- `jc_admin_home_edit`, `jc_admin_home_pin_set`: correct a home's address or map pin. Nobody moves out. Nothing merges, empties, retires or reassigns a home.
- `jc_admin_invite_decide`: declines a request to join a home. They weren't in it.
- `jc_admin_roles_give`, and accepting an invitation as admin: only add.
- `jc_module_admin_revoke` and `jc_event_admin_revoke` for a link: cancel an open invitation, nobody's role.
- `jc_admin_member_name_clear`: clears the shown name and asks for a new one, as for anyone.
- Switching a section off, closing an event, archiving a Cats station: end something for everyone, not for a person.
- `jc_home_leave`, `jc_admin_step_down`, `jc_admin_exit`, `jc_account_delete`: only ever the caller. Nobody in a home can remove another person from it.
- `jc_home_detach`, `jc_admin_links_cancel_by` and the nightly clean-up aren't on the list of what a signed-in person may call, and the clean-up only takes accounts that aren't members. No function writes `jc_platform_owners`, and signed-in people have no direct write access to any of these tables.

**Ordinary moderation stays as it is** (the coordinator's reading of the words: they are about the person, not about single items). Another admin can still hide or remove one listing, archive a pet, cancel a booking, withdraw an event sign-up, or correct an address, pin or name.

**How:** one shared check, `jc_private.runs_commons_guard(uuid)`: if that person runs Commons and the caller is someone else, it stops with `RUNS_COMMONS`. One trigger runs it before a row is deleted from `jc_accounts`, `jc_home_members`, `jc_module_admins`, `jc_admin_grants`, `jc_event_admins` or `jc_platform_owners`. That covers 1 to 4, and any function written later that deletes such a row. Number 5 calls it by itself, because saving a station deletes and rewrites all its people. The whole call is undone, so nothing changes. Work without a signed-in caller (the nightly jobs, and SQL run by hand in Supabase) isn't stopped.

## Words (Zeeshan sees them, with pictures, before the app part is built)
| Where | English | Arabic (draft) |
|---|---|---|
| The question | Remove {n} from {h} and from Commons? They lose what members see, and any role they have here. To come back they need the join code. | إزالة {n} من {h} ومن كومنز؟ لن يرى ما يراه الأعضاء، وتنتهي أي صلاحية له هنا. للعودة يحتاج إلى رمز الانضمام. |
| Under it, always | If they know the join code, change it under Codes to keep them out. | إذا كان يعرف رمز الانضمام، فغيّره من «الرموز» لمنع عودته. |
| Under it, last person in the home | Nobody else lives here: the home's pets, bookings and event sign-ups go too. | لا يسكن هنا أحد غيره: تُزال أيضًا حيوانات المنزل وحجوزاته وتسجيلاته في الفعاليات. |
| Afterwards | {n} removed from Commons. | أُزيل {n} من كومنز. |
| Refused, the person who runs Commons: the same sentence everywhere | This person runs Commons. Another admin can't remove them or take away their roles. | هذا الشخص يدير كومنز. لا يمكن لمشرف آخر إزالته أو سحب صلاحياته. |
| A page the person still has open | You're not a member of this community any more. Open Commons again to join. | لم تعد عضوًا في هذا المجتمع. افتح كومنز من جديد للانضمام. |
| Join screen, a quiet link under Sign out, in the same style | Delete my account | احذف حسابي |
| In the box the link opens, over Delete My Account. My Home's sentence ("Your home and its history stay with the house") doesn't fit someone without a home | This deletes your account for good. | يُحذف حسابك نهائياً. |

**Pictures** (`docs/qa/rmv/`, before beside after, light and dark, made-up names): 1 one of several people; 2 the last person; 3 the refusal; 4 the join screen, with the box closed and open; 5 and 6 all four on a small phone (320 px) with a long name, English and Arabic. **Sheets 4, 5 and 6 as redrawn on 2026-12-31 (the link instead of a box that is always there) are the ones to match.** The gaps under Admin Log (row 10b) and on the join screen (row 10c) aren't in them; both are in the pictures of the built screens, `docs/qa/rmv-wfa-app/`. They are drafts: the real pages, with the new words and the box put in while they are served; no app code changed. The refusal and the box use looks that exist, so no shared CSS is needed.

"Join code" is what Organizer Tools calls the residents' code. "Also delete their account" stays as it is.

**What the removed person sees:** the next time they open Commons, the existing Join Your Community screen, with their email and Sign out. New on it: a quiet link, "Delete my account", under Sign out. Only a tap on it opens the red box: this is also a new resident's first screen. It doesn't say they were removed: nothing in the data tells that from someone who never finished joining.

## Done when
### Database (in one pull request with the app part, see "Re-agreed")
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Someone an admin removed can read and write nothing a member can: every function a signed-in person may call answers `NOT_MEMBER`, and a pet's or cat's photo isn't served | `s95`: loop over the signed-in list in `00_grants`, with an explicit list of the exceptions and why, so a new function is covered by itself; the photo rule. Twelve exceptions: deleting their account, joining again, what signed-out visitors get too, three retired functions, and one only for the person who runs Commons | Pass (rehearsal, 2026-12-31) |
| 2 | They can delete their account and join again with the code. After joining they start like a new member: a name, then a home. No old role, home, waiting request, name or digest comes back, and **no old listing is on the board again**, also when they claim a home before the nightly clean-up. What does come back: their notification choices, something they still have on loan, and their ended listings in their own list for up to 30 days | `s95`, through the app's own functions | Pass (rehearsal, 2026-12-31) |
| 3 | Each line of the table above, for both columns, and for an admin, a coordinator and an event admin | `s95`; the digest as one more case in `s87`; a reminder already queued ends as `not_member` | Pass (rehearsal, 2026-12-31) |
| 4 | Refused as today: yourself, the last community admin (nobody can remove them: whoever removes is an admin who stays; Step Down refuses), someone from another community. A refused Remove changes nothing | `s95`; `s1` T25 unchanged | Pass (rehearsal, 2026-12-31) |
| 4a | **Nobody else can take the person who runs Commons out of anything.** Ways 1 to 5 above answer `RUNS_COMMONS` and change nothing | `s95`, one loop over a list of the calls, as a community admin, and as a Cats coordinator for way 5: 1, 2, 3 seven times, 4, 5. The person's rows in all seven tables, their home, its pets and links, and the organizer log are the same before and after. The same calls on an ordinary admin work | Pass (rehearsal, 2026-12-31) |
| 4b | A new admin code: the person who runs Commons, admin by code only, is still an admin; everyone else's old unlock ends, as today. An unlock of theirs that had already run out doesn't come back | `s95` | Pass (rehearsal, 2026-12-31) |
| 4c | They can do it themselves: step down from each role, leave their home, delete their account. The last-admin rule still holds for them. The nightly jobs still run | `s95`, the same person as the caller | Pass (rehearsal, 2026-12-31) |
| 4d | Functions written later that **delete** a membership, home, role or station row are covered too. A role ended by an update isn't caught | `s95`: the six tables have the trigger, switched on. Any table named like a list of people (`…_accounts`, `_admins`, `_grants`, `_members`, `_people`, `_owners`) that isn't on the list fails, `jc_cat_station_people` named as the exception; and any function that deletes from that one must call the shared check | Pass (rehearsal, 2026-12-31) |
| 5 | Nobody else changes: someone who leaves a home by themselves, hasn't claimed one yet, or an organizer without a home. Other people in the home keep everything | `s95`; the whole suite | Pass (rehearsal, 2026-12-31) |
| 6 | Same names, parameters and permissions. These tests expected a removed person to stay a member and change: `s18` MA13a and MA13b, `s19` UA10b, `s83` P27 and what follows it, `s85` D73 | The whole suite; each change listed in the review | Pass (rehearsal, 2026-12-31) |
| 7 | Rehearsed; the undo gives back today's functions; no stored row changes when it is applied. Database, security and code review with 0 critical and 0 high | `rehearse.sh`; undo with a removed person in place; reviews saved | Pass (2026-12-31): rehearsed, undone and compared; database, security and code review 0 critical, 0 high (`docs/qa/rmv-db-review-2026-12-31.md`) |
| 8 | **Order.** The database change is applied only once Zeeshan has accepted the pictures (row 9) and the app pull request is green and ready to merge; the merge follows straight after. Until then Organizer Tools says "They keep their account and can join a home again", which would be untrue | The review records both times: the apply, and the app pull request's merge; and that row 9 and the green run came before | Pass (2026-12-31): pictures accepted and the full run green on `51032a67` first; applied 04:39:20 UTC, merged 04:39:43 UTC (#284) |
| 8b | Live, at the apply: compared before and after, history row there. Members without a home counted just before (0 on 2026-12-31, 02:13 UTC). `jc_platform_owners` has Zeeshan's own account in it: without that row the protection covers nobody. **If that row is missing, the apply stops. If the count of members without a home isn't 0, it stops too,** until it's known whether those people left or were removed, and Zeeshan is told | `compare_live.sh`, read-only count; in the review | Pass (2026-12-31): just before, 0 members without a home and one row in `jc_platform_owners`; compared before (2464 the same) and after (2473), 26 known, 0 unexplained; 110 migrations = 110 files |

### App (one pull request together with WFA's app part)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 9 | Zeeshan has seen the words and the pictures: the question for one of several people and for the last one, and the join screen; English and Arabic, light and dark, a small phone | "Yes" (Zeeshan, 2026-12-31), to "Do you accept the Remove pictures, including the "Delete my account" link on the join screen?". They were sent sheets 4, 5 and 6, not 1 to 3; 5 and 6 show the question, the last person and the refusal at 320 px, both languages, light and dark. Still to be added when the screens are built, and named as missing: the gap under Admin Log. This accepts the pictures only | Pass |
| 10 | Remove shows those words, the last-person line only for the last person, and the new message afterwards. The same call is sent as today | `admin-households.spec.js`, "remove a member" and "Arabic: households" extended | Pass (Chromium, 2026-12-31) |
| 10a | The refusal shows as that one sentence in Households, Admins, an event's admins and a Cats station, and the screen works on | One case each in `admin-households`, `admin-admins`, `admin` and `cats` `.spec.js`; Arabic in one of them | Pass (Chromium, 2026-12-31); Arabic in Households |
| 10b | Households: a clear gap between the Admin Log button and the search field, 12 px as between other stacked blocks (`docs/design.md`; the existing `jcstack`). Asked for by Zeeshan, see above | `admin-households.spec.js`: the distance is measured in a test that already opens Households, at normal width and 320 px, English and Arabic. Fails on today's page, where it is 0. And a picture | Pass (Chromium, 2026-12-31). Picture: `docs/qa/rmv-wfa-app/7-admin-log-gap.jpg` |
| 10c | The join screen: the same 12 px between "Signed in as …" and the box under it | Measured in the same test as row 11 | Pass (Chromium, 2026-12-31) |
| 11 | The join screen has a quiet link "Delete my account" under Sign out for someone signed in. The box is closed until it is tapped, then: the same question and typed word as in My Home. After it they are signed out. Someone who never finished joining gets it too | `account.spec.js`, "signed in but not a member" extended | Pass (Chromium, 2026-12-31) |
| 12 | A page still open says the sentence above instead of "Something went wrong" | One case in an existing spec, English and Arabic | Pass (Chromium, 2026-12-31): `home.spec.js`, the test of the name's errors in My Home |
| 13 | Post-merge: commons.ae serves the changed files | Files compared | Pass (2026-12-31, 04:40 UTC): the 6 changed app files on commons.ae equal `main` |

Locally the affected specs run once, no repeats and no extra sweeps; the full suite runs once, on GitHub, on the shared app pull request.

**Button above a search field, all of Organizer Tools** (read in the code, 2026-12-31): only three screens have a search field. Households touches (0 px) when nobody is waiting; with people waiting, the list above it already has 12 px. Events (New Event) and Pets are fine: their search sits in the filter block, which has 16 px above it. No shared CSS is needed for 10b and 10c.

## Decided (Claude)
- **Deleting the membership, not marking it.** A "removed" mark would have to be checked in `jc_me()` and in the functions that read `jc_accounts` by themselves; one forgotten is a hole nobody sees.
- `jc_account_delete` asks for membership first today and would refuse a removed person. It gets a new body that also works without one. Same name and parameters.
- The person's own old Cats entries keep their name until the sign-in is deleted, as records.
- Remove closes the person's open and expired listings itself, in the same way as the nightly clean-up; photos and loans of a closed listing are the clean-up's work, as today.

## Re-agreed
Rows changed since this file's first commit. "Self" is the build lane; nobody else was asked, except where it says so.

Re-agreed 2026-12-31 (self): #4: the Check cell now says why the last community admin can't be removed: whoever removes is an admin who stays, and Step Down refuses. Only wording was added, because the database gives no separate refusal for it. Same meaning.

Re-agreed 2026-12-31 (self): #8b: the Check cell also asks for Zeeshan's own row in `jc_platform_owners`, and the apply stops without it, because the protection would then cover nobody. Tighter.

Re-agreed 2026-12-31 (self; Zeeshan accepted the pictures that show it, "Yes", quoted at the top): #11: the box opens from a quiet link, "Delete my account", instead of always being there, because this is also a new resident's first screen. The question, the typed word and the sign-out are the same.

Re-agreed 2026-12-31 (self): #1: the Check cell is unchanged; the Proof cell now also counts the exceptions, twelve, and says what they are. Same proof.

Added 2026-12-31: #10b, asked for by Zeeshan (quoted at the top), and #10c, the same gap on the join screen (self).

Re-agreed 2026-12-31 (coordinator's decision, not put to Zeeshan): the database part no longer has a pull request of its own. It shares one with the app part and with WFA's two parts, so that the database change and the screens that describe it go live together, with one full GitHub run. Zeeshan's "Yes" at the top was to a question that said "its own pull request". SMF's database part, which this one is built on, isn't in it: it was merged on its own (zgauba/commons#282). The order in row 8 stays. No Check or Proof cell changes.

Added 2026-12-31, after the independent check (coordinator's decision, not put to Zeeshan): "Leave". In My Home, Leave This Home has the same check as Delete: if somebody else has signed in in another tab since, nothing is sent and the page opens again for them. For the last person in a home, leaving also takes its pets and bookings. Proof: `home.spec.js`, "#leave on a page that became someone else's".

## Premortem
| What could go wrong | Answer |
|---|---|
| A resident is removed because they moved house, and is surprised | The question says so. They join again with the code |
| Someone removed knows the code and is back in a minute | The line about Codes. Changing the code also locks out people who haven't joined yet, so it stays the admin's choice |
| An admin approves the person's request in the same instant | One of the two waits. If Remove was first, Approve fails once with a general message and the list is right after a reload |
| A function answers something other than `NOT_MEMBER` and nobody notices | Row 1 lists every exception by name |
| The undo after someone was removed | They stay out and can join with the code; nothing is lost that Remove wouldn't delete anyway |
| The trigger stops something that should work | It only looks at people in `jc_platform_owners`, and only when someone else is signed in. Row 4c, and the whole suite |
| The person who runs Commons has to be taken out some day, and won't do it | By hand in Supabase, on purpose |
| Something of theirs is made in the very instant of Remove | A request to join a home is ended by a second look at the end of Remove; the window that is left is almost nothing. A listing closes in the nightly clean-up (it could be back only if they join again and claim a home before that), a request to borrow runs out. None lets them read anything |
| Photos already open on their phone | Links the app made work until they run out: up to an hour, 5 minutes for listings. Someone who called Storage by hand while a member could have asked for longer; they could also have saved the photo. They get no new ones |
| An invite link someone sent them, never used | Still works if they join again, for which they need the code, within the link's 72 hours and while its sender still lives there. Row 2 is about what they had, not about that |
| Another lane changes one of these functions | Bodies compared with live just before the apply |

## Not included
- Removing someone who has no home: Households lists people by home, so there is no button for them. Same as today. Later: a list "Members without a home", with Remove (`ROADMAP.md`).
- Keeping a person out for good (a block list); telling them they were removed.
- Shared CSS: none expected. If the join screen needs some, that stops for the coordinator.

## Files
- Database: a migration and its undo; `s95`; `s18`, `s19`, `s83`, `s85`, `s87`, and `s60` (its list of triggers leaves out the six new ones); `MIN_CHECKS`. New bodies: `jc_admin_member_remove`, `jc_account_delete`, `jc_cat_station_save`, `jc_admin_code_rotate`; signatures unchanged. New: the shared check and its trigger function in `jc_private`, callable by nobody, and six triggers. Nothing in the digest's functions changes.
- App: `commons/admin/households.js`, `commons/admin/views.js` (the Admin Log gap), `commons/account/account.js`. Protected, written up for review first: `commons/assets/strings/admin.js`, `commons/assets/strings.js`. The refusal needs one new line there (`err_RUNS_COMMONS`) and no code: those screens already fall back to the shared messages. Tests: `admin-households`, `admin-admins`, `admin`, `cats`, `account` and one more spec.
- `LAUNCH-legal-help.md`: what Remove deletes and that the sign-in stays 30 days (Privacy Policy); Help for Households.

## Answered by Zeeshan, 2026-12-31
"yes to 1–4, and no other admin can remove me", then "No other admin can remove me should cover all scenarios".
1. **Nobody else can take the person who runs Commons out of anything,** not only with Remove. Rows 4a to 4d and the words above.
2. **Someone who left their home by themselves stays a member for now,** and Organizer Tools has no button to remove them: yes, with a list "Members without a home" in Households, with Remove, later (`ROADMAP.md`).

**People removed before this goes live:** none are left over. On live there were 0 members without a home on 2026-12-31, 02:13 UTC (counted by the coordinator). Counted again just before the apply (row 8b).
