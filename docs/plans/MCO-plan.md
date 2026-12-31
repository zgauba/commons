# MCO: the super admin in several communities at one time
Status: proposed 2026-12-31. **Planning only: nothing built, rehearsed or changed live.** Contract: `MCO-contract.md`.
Marks: **[V]** read on 2026-12-31 in the live database (read-only) or in this repo · **[D]** in the linked documentation · **[I]** inference · **[?]** can't confirm.

## 0. The conclusion first
**Recommended: option C. One sign-in per community, kept side by side on the device, with a switcher in the app that only the super admin sees.**

- **Its weakest part: it is two accounts, not one.** Zeeshan needs a second email address (or a variant of the same one), agrees to the terms twice, and appears as two people in the records. If "in multiple communities" has to mean one account, C is the wrong answer and A is the right one. That is question 1.
- **Why still C:** the database is built on "one account, one community", and that rule is also the wall between communities. One account in two communities means changing the keys under every permission check, just before launch, for one person. C leaves that wall alone.
- **He can start without a build:** two browsers do the same today (section 7).
- **It may be temporary anyway:** `e2e` is still due to be cleared when testing is done (ROADMAP, R7). After that he has one community until a second real one exists.

## 1. Whose decision is what
| Decision | Whose | Evidence |
|---|---|---|
| The super admin may be in several communities at one time | **Zeeshan 2026-12-31** | "well as a super admin, i need to be allowed to be in multiple communities at one time" |
| Work moves to `jubail`; `e2e` stays for testing with its testers | **Zeeshan 2026-12-31** | His question: "Well why don't we get rid of end to end now and work off of Jubail moving forward?" The final shape (`jubail` = real content and his reviews, `e2e` = testing) is his agreement as passed on by the coordinating session; its exact words were not available to this plan |
| Super admin = a row in `jc_platform_owners` | **Zeeshan 2026-12-31** | "Treat me as a super admin because I created Commons" (ROADMAP) |
| No other admin can remove him, in any way | **Zeeshan 2026-12-31** | `RMV-contract.md` |
| Everyone else stays one account, one community | Existing rule; no strong reason found to change it | section 2 |
| Option C, its split, and everything marked "Decided (Claude)" | **Claude, proposed** | open to his veto |

## 2. What is true today
| Fact | Mark |
|---|---|
| `jc_accounts` primary key `(user_id)`, plus unique `(user_id, community_id)`. `jc_home_members` primary key `(user_id)`. `jc_admin_grants` and `jc_module_admins` keyed `(user_id, scope)` | [V] |
| Seven tables point at `jc_accounts (user_id, community_id)` with delete cascade: activity days, admin grants, digest choices, event admins, home members, inbox seen, module admins | [V] |
| Of 455 functions in `public` and `jc_private`, 120 call `jc_me()`, 49 name `jc_accounts`, and **134** name at least one of the 11 per-person tables a key change would touch | [V] |
| `jc_me()` finds the community from the account row. The browser never says which community a signed-in person is in | [V] |
| Joining a second community answers `ALREADY_MEMBER_ELSEWHERE` | [V] |
| The app takes the community for signed-out screens from `?community=`, then local storage. After sign-in it is overwritten by the account's own community. Local storage is shared by all tabs | [V] |
| One super admin row, account in `e2e`, with a home, a community admin unlock by code (no lasting role) and one phone registered for notifications | [V] |
| `jubail`: 0 accounts, 0 homes, **no join code**, a community admin code, no admin; Events, Courts and Pets off and no other section switched on | [V] |
| One phone registration (`endpoint`) belongs to one account: subscribing from a second account moves it | [V] |

### The audit's latent faults (`docs/qa/grant-model-audit-2026-12-12.md`), checked against the live functions
| ID | Fixed? | What happens if one account could be in two communities |
|---|---|---|
| G1 `jc_admin_has` | Yes, RE-2 [V] | **The fix itself breaks.** It looks up "the" community of the account as a single value; two rows is a database error, so every Cats write fails [I] |
| G2 `jc_events_organizer` | Yes, RE-2 [V] | Same error, for organizers [I] |
| G3 `jc_me_get` roles | Yes, RE-2 [V] | Holds for roles; its name, email and household lists would show doubles [I] |
| G4 event-admin links | Yes, RE-2 [V] | Holds |
| G5 deleting the last admin | Yes, LAD [V] | Counts one community only, then deletes the whole sign-in |
| G6 changing a code | Yes, RE-2 [V] | Holds |
| G7 unlock with a code | Yes, RE-2 [V] | **Unlocking in one community moves the unlock out of the other**, because the key has no community [I] |

Found while checking, all harmless today and all live under option A [V for the code, I for the effect]:
- `jc_admin_member_remove` deletes the membership by person only: removed in one community = removed in both. With "delete the account" ticked, one community's admin deletes the person everywhere.
- `jc_home_detach` and the clean-up before a sign-in is deleted handle one home, so a second home would skip its clean-up.
- `jc_admin_exit` drops code unlocks in every community.

**With option C none of these wakes up**, because every account still has exactly one community.

## 3. The options compared
| | A. One account, several memberships | B. Owner-only layer over one membership | **C. One sign-in per community, plus a switcher** |
|---|---|---|---|
| How it works | Keys become `(user_id, community_id)`. Each request says which community; `jc_me()` checks membership | A record for the owner says "act in X"; `jc_me()` answers X | Two ordinary accounts. The app keeps both sign-ins and uses one per page |
| Effort | Large: keys or unique rules on 11 tables, `on conflict` in 10 functions, 134 functions to read, tests throughout | Medium to look at, large to finish: see below | Small: the app only. No database change in the first part |
| What breaks | Everything in section 2's second table, until each is fixed | No membership row in X, so the foreign keys refuse a home, a role, activity days and digest choices. No home means no bookings, pets or event sign-ups. He could look, not live there | Nothing on the server. In the app: sign-in storage, sign-out, notifications on a shared phone |
| Two open tabs | Works only if each request names its community. A header can carry it: the browser is allowed to send one [V], and the database can read it [D: [Securing your API](https://supabase.com/docs/guides/api/securing-your-api)]. Photo uploads go through a separate service, where this is [?] | With a stored "active community", switching in one tab silently moves the other: **a write can land in the wrong community** | Works: a page holds one sign-in for as long as it is open |
| Security | The wall between communities depends on 134 functions each being right | `jc_me()`, the most important check, gets a way past membership | Unchanged. The server never learns about switching |
| Privacy | One identity links both communities; name and email could cross in lists | The owner reads a community without being on its member list | Each community sees only its own account |
| Ordinary residents | Same screens, but every one of their checks is rewritten | `jc_me()` changes for all | No change: they never have a second sign-in stored |
| Leave or delete one only | Must be built | Not meaningful | Already right |
| Undo | Hard once two memberships exist | Medium | Put the old files back; both accounts keep working |
| Cost for him | None day to day | None day to day | A second email address, one extra sign-in per device |

**B in its other form**, where the server swaps him into a linked account, keeps one sign-in, but it is the machinery for acting as someone else. That belongs to "View as this person", with its own safeguards.

**When A becomes right:** residents with homes in two Commons communities, or more communities than he can reasonably keep sign-ins for. C doesn't block A, but his records would sit under two accounts, and joining them would be a job of its own.

## 4. How it works (option C)
**Choosing the community, per page, in this order:**
1. `?community=` in the address, if this device has a sign-in for it;
2. this tab's choice (session storage);
3. the last community used on this device (local storage);
4. the sign-in the device already had.

The page opens one sign-in and keeps it until it is closed. The library supports a storage name per sign-in, and two names don't disturb each other ([D: supabase-js `storageKey`](https://github.com/supabase/supabase-js/blob/master/packages/core/supabase-js/src/SupabaseClient.ts)). The existing sign-in keeps its current name, so nobody is signed out.

| Case | What happens |
|---|---|
| Two open tabs | Each stays in its own community, also after a reload. A new tab opens in the last one used |
| Installed app | One app, switch inside it. On iPhone the app and Safari don't share storage, so each needs its own sign-in once |
| Notification tap | Part a: notifications on a phone belong to one community, shown in words. Its tap opens in that one. Part b: both, each link naming its community |
| Email link | The digest's links don't name a community [V], so they open in the last one used. Fixed in part c. The digest is off in both communities today [V] |
| Link shared by a neighbour | Names no community either: opens in the last one used. The header says which |
| Password reset | The page finds which sign-in asked for the email on this browser and finishes that one |
| Sign Out | Signs out the community shown; the other stays, and the screen says so |
| Wrong account typed | The server's answer is compared with the community chosen. No match: that sign-in is dropped and he is told. Never kept under the wrong label |
| Cached old page | Knows only the original sign-in and shows that community, as today. It can't write to the other |

**Per community, right without any work, because they are separate accounts:** home, name, language and other settings, consents, digest choice, inbox, roles, bookings, pets, listings, activity and member counts. `e2e` is already left out of platform totals [V], so he counts once there.

**Admin rights:** separate in each. In `jubail` he unlocks with the community admin code or gets a role; nothing is inherited.

**Super admin rights:** each of his accounts needs its own row in `jc_platform_owners`. Every place that reads the table accepts more than one row [V]. RMV's protection then covers both. The alarm about the digest would go to both accounts.

**Last admin:** unchanged and per community. If he is Jubail's only admin, stepping down is refused and deleting asks for the second confirmation, as today. **Give Jubail a second admin before launch.**

**Leaving or deleting:** in one community only. Deleting the `jubail` account removes that sign-in, home, roles and super admin row; `e2e` stays.

**"View as this person"** stays separate. The switcher only moves between accounts whose passwords he typed. It never takes a person's id and never shows someone else's view. If View As is built, the switcher is hidden while it is on.

**Nobody else can cross communities with it:**
- the server gets no new ability: no function, parameter or header;
- a second sign-in is kept only if the server says that account is a super admin;
- super admin rows are added by hand in the database; no function writes them [V];
- someone who fakes the switcher in their own browser only reaches accounts whose password they have, as with two browsers today.

**Public functions:** no signature changes in any part.

## 5. Parts, order, size
| Part | What | Size [I] | Tier |
|---|---|---|---|
| **MCO-0** | Interim: his `jubail` account, by hand | No code. Three one-off changes on live, each on his go | Data and sign-in |
| **MCO-a** | App: two sign-ins, the switcher, sign-out, reset, one community's notifications per phone | About 200 lines plus tests. `api.js`, `account.js`, `home.js`, `push.js`, a strings file `mco.js`. `api.js` is protected: `MCO-shared-changes.md` | Full: it touches sign-in |
| **MCO-b** | Both communities' notifications on one phone. **Only if he wants it (question 4)** | One migration, the push sender, about 50 lines of app | Full |
| **MCO-c** | Community in the digest's links | A few lines in the email sender. Waits until the digest lane is finished with that file | Localized, email |

Order: 0, then a, then b if wanted; c before the digest is switched on. Cost per month: none.

**MCO-b in short:** a phone registration may be held by two accounts only if both super admin rows carry the same `person` mark (a new column; the rows are linked by hand, no ids in this public repo). For everyone else a phone that changes hands still moves completely. Order: migration, sender, app.

### Existing pieces to use
| Piece | Existing | Decision |
|---|---|---|
| List of communities | `ul.setrows`, `jcSetRowHtml` (`docs/design.md`, Settings rows) | REUSE |
| Sign-in form | Account page, Sign In | REUSE, with the community's name above it |
| Which community am I in | Header lockup (place name) | REUSE |
| Messages | `jcSay`, `jcMsgBox` | REUSE |
| Several sign-ins | None (searched `storageKey`, `createClient`: one client, `api.js`) | NEW |

| Changed screen | Must look like | |
|---|---|---|
| My Home → Account, "My communities" | My Home → App settings list | MATCH |
| Adding a community | Account page, Sign In | MATCH |

## 6. Premortem
| Mode | How it goes wrong | Prevention |
|---|---|---|
| 1 Wrong data, silently | He thinks he is in `e2e` and posts a test event to real residents | Header names the place; a tab never changes community by itself; wrong-account check. Rows a2, a3, a5. **The remaining risk is a person not reading the header** |
| 2 Runs, does nothing | Opening My Home in the other community quietly takes the phone's notifications | Only a tap on Turn On moves them, and the screen says which community has them. Row a8 |
| 2 Runs, does nothing | "Active today" is noted once per device, so the second account is never counted | Noted per sign-in. Row a9 |
| 2b Settings drift | The second account has no super admin row, so protection and tools are missing | Row 0.3 checks for two rows |
| 3 Cost | None | No new service |
| 4 Library change | Sign-in storage changes in an update | The library is pinned in the repo (2.118.0); rows a1 and a2 run on every pull request |
| 5 Timing | Two tabs renew sign-ins at once | Locks and messages are per storage name [D/I]. Row a2 has both open |
| 6 Access | A resident gets the switcher, or is signed out by the update | Rows a1 and a7 |
| 7 Undo | Part a must be reversed | Put the old files back. The original sign-in works at once; the second stays unused in storage until browser data is cleared |
| 8 Looks different | Its own list style | Row a10 |
| Extra | Sign Out in one also silences the other's notifications | Row a6 |
| Extra | Shared computer: two sign-ins stay behind | The Sign Out message names the one still signed in. Row a6 |

## 7. Interim for now, without a build
**On a computer:** `e2e` in the browser he uses now, `jubail` in another browser.
**On iPhone:** the Commons app stays on `e2e`; Safari holds `jubail`. Notifications arrive only for the app's community.

One-off changes on live, **not done, each needs his go**:
1. Make a join code for `jubail` and give it to him privately. **Side effect:** while a code exists, the public front page shows Join for Jubail instead of "Opens soon". Nobody gets in without the code. Remove it as soon as he has joined.
2. He signs up with the second email address, joins, and enters Jubail's community admin code. If he no longer has that code, a new one is made the same way.
3. Add the super admin row for that account.

Jubail's sections are off, so he sees little there until they are switched on. That choice belongs to the content work. Switching them on shows them to Jubail's members, and before launch that is only him.

## 8. Before launch?
- **MCO-0: now**, if question 2 is a yes. It is all that is needed to fill Jubail.
- **MCO-a: before launch**, because he will move between the two daily while content goes in and testing goes on. It is a convenience, not a launch gate: if launch work is short of room, two browsers will do.
- **MCO-b: not yet.** Decide after a week of using part a.
- **A: not before launch.**

## 9. Open questions for Zeeshan
1. **Is a second sign-in all right?**
   - Screen: Create Your Account.
   - Today: an email already in one community can't join another.
   - Example: your current email stays in the test community; Jubail gets a second address, or your address with "+jubail" before the @ if your mail provider supports it.
   - **Recommendation: yes.** If it has to be one account, say so before anything is built: that is option A, after launch.
2. **May the three one-off changes in section 7 be made now?**
   - Screen: the public front page and Join.
   - Today: Jubail says "Opens soon" and nobody can join, you included.
   - Example: for the minutes it takes you to join, visitors see "Join" there, but can't get in without the code.
   - **Recommendation: yes, with the code removed right after.**
3. **Where should the switcher be?**
   - Screen: My Home → Account.
   - Today: it shows your email and Sign Out, no communities.
   - Example: under your email, "My communities": Jubail (you're here) and E2E Test. One tap changes this tab.
   - **Recommendation: there only.** A second place can follow if it feels far away.
4. **Do you want notifications from both communities on one phone?**
   - Screen: My Home → App, Notifications.
   - Today: a phone gets notifications for one account.
   - Example: the phone is on Jubail; a tester reports a cat in the test community; you see it only when you open Commons.
   - **Recommendation: not yet.** Start with Jubail on the phone, and build part b if you miss the others.

## 10. Also to know
- **The Terms say "One account per person."** With C he has two. Recommendation: one line in the launch text update that the person who runs Commons may hold one per community. Belongs in `LAUNCH-legal-help.md`; not changed here.
- **His super admin sign-ins are the keys to every community.** Two accounts are two passwords to protect: different ones, both strong.
- His `jubail` account is a real resident account: its name and home will be seen by neighbours after launch.

## 11. Not verified
- That two sign-ins work side by side on a real iPhone, in the app and in Safari: documentation and code only.
- That a custom header reaches the database here: the browser may send it [V], the documentation describes the rest; not tried, since it needs a new function. Only matters for A.
- What section 2 says would break under A: read from the functions, not run.
- Whether he still has Jubail's community admin code, and whether his mail provider accepts "+" addresses.
- Sizes are estimates.
