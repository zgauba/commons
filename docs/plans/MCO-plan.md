# MCO: the super admin in several communities at one time
Status: agreed 2026-12-31 (Zeeshan: "yes"). **Nothing built, rehearsed or changed live yet.** Contract: `MCO-contract.md` (MCO-0 and MCO-a).
Marks: **[V]** read on 2026-12-31 in the live database (read-only) or in this repo · **[D]** in the linked documentation · **[I]** inference · **[?]** can't confirm.

## 0. The conclusion first
**Chosen: option C. One sign-in per community, kept side by side on the device, with a switcher in the app that only the super admin sees.**

- **Its weakest part: it is two accounts, not one.** Zeeshan needs a second email address (or a variant of the same one), agrees to the terms twice, and appears as two people in the records. He was told this ("You appear as two people, with two emails") and said yes.
- **Why still C:** the database is built on "one account, one community", and that rule is also the wall between communities. One account in two communities means changing the keys under every permission check, just before launch, for one person. C leaves that wall alone.
- **He can start without a build:** two browsers do the same today (section 7).
- **It may be temporary anyway:** `e2e` keeps only him and is for testing. If it goes, he has one community until a second real one exists.

## 1. Whose decision is what
| Decision | Whose | Evidence |
|---|---|---|
| The super admin may be in several communities at one time | **Zeeshan 2026-12-31** | "well as a super admin, i need to be allowed to be in multiple communities at one time" |
| `jubail` is the home for all real content and his own reviews; `e2e` is kept only for testing | **Zeeshan 2026-12-31** | "Well why don't we get rid of end to end now and work off of Jubail moving forward?", then "i agree with your plan" |
| Every `e2e` sign-in except his is deleted | **Zeeshan 2026-12-31** | "oh and let's get rid off all the test users in e2e" |
| Option C with the switch in My Home → Account; the three one-off Jubail changes; preparing the `e2e` deletion | **Zeeshan 2026-12-31** | "yes", to "Do you approve all three: building the switch, the three one-off Jubail changes, and preparing the e2e deletion?" |
| Super admin = a row in `jc_platform_owners` | **Zeeshan 2026-12-31** | "Treat me as a super admin because I created Commons" (ROADMAP) |
| No other admin can remove him, in any way | **Zeeshan 2026-12-31** | `RMV-contract.md` |
| Everyone else stays one account, one community | Existing rule; no strong reason found to change it | section 2 |
| The split into parts, and everything marked "Decided (Claude)" in the contract | **Claude** | open to his veto |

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
| Security | The wall between communities depends on 134 functions each being right | `jc_me()`, the most important check, gets a way past membership | The server's checks are unchanged; it never learns about switching. On the device there is more to lose: a script that got into the page (XSS), or someone holding his unlocked phone, reaches both super admin sign-ins instead of one |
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
3. the last community switched to or signed in to on this device (local storage); a `?community=` link is for its own tab and doesn't change it;
4. the sign-in the device already had.

The page opens one sign-in and keeps it until it is closed. The library supports a storage name per sign-in, and two names don't disturb each other ([D: supabase-js `storageKey`](https://github.com/supabase/supabase-js/blob/master/packages/core/supabase-js/src/SupabaseClient.ts)). The existing sign-in keeps its current name, so nobody is signed out.

| Case | What happens |
|---|---|
| Two open tabs | Each stays in its own community, also after a reload. A new tab opens in the last one used |
| Installed app | One app, switch inside it. On iPhone the app and Safari don't share storage, so each needs its own sign-in once |
| Notification tap | Notifications on a phone belong to one community, shown in words. **Known limit:** its link names no community, so the tap opens in the last one used (or the open tab's). If that is the other one, the item isn't found there and he has to switch. Fixed only by part b (section 12) |
| Email link | The digest's links don't name a community [V], so they open in the last one used. Fixed in part c (section 12). The digest is off in both communities today [V] |
| Link shared by a neighbour | Names no community either: opens in the last one used. The header says which |
| Password reset | The page finds which sign-in asked for the email on this browser and finishes that one |
| Sign Out | One sign-in: "Sign Out", as today. Two: "Sign Out of ⟨this community⟩" and "Sign Out of Both", so the label always says what ends. After the first, a message names the community still signed in, with a button to open it. A new tab, or the app opened again, starts with that message too, until he opens it, switches or signs in |
| A sign-in ends by itself, or its account is deleted or removed from its community elsewhere | Only that one goes. The same message as after signing out of it, also in a new tab, and also when it ended on a page that doesn't ask who is signed in (Help). With no other sign-in left, it is what it is for anyone: Sign In, or the join screen |
| Someone else uses the device | After Sign Out of Both, nothing of his is left. After signing out of one, the other is still open to whoever holds the device, which is why the message says so. If a person who isn't a super admin signs in, his remaining sign-in is removed at that moment and ended on the server, with this device's notifications if they were his. A sign-in idle for over an hour is renewed for that first, never stored. **Best effort, 3 s at most:** without a connection, or when it can't be renewed, it is still removed from the device, but its session on the server runs on until it is ended elsewhere, and the notifications end on the device only. **Known limit:** if the server fails right after a neighbour signed in on a page left open from one of his sign-ins, nobody can say who they are yet. Their sign-in isn't used, so they have to sign in again; until they do, his other sign-in stays, behind the "signed out" message, and his notifications stay on |
| Wrong account typed | The server's answer is compared with the community chosen. No match: that sign-in is dropped and he is told. Never kept under the wrong label |
| Cached old page | Knows only the original sign-in and shows that community, as today. It can't write to the other |

**Per community, right without any work, because they are separate accounts:** home, name, language and other settings, consents, digest choice, inbox, roles, bookings, pets, listings, activity and member counts. `e2e` is already left out of platform totals [V], so he counts once there.

**Admin rights:** separate in each. In `jubail` he unlocks with the community admin code or gets a role; nothing is inherited.

**Super admin rights:** each of his accounts needs its own row in `jc_platform_owners`. Every place that reads the table accepts more than one row [V]. RMV's protection then covers both. The alarm about the digest would go to both accounts.

**Last admin:** unchanged and per community. If he is Jubail's only admin, stepping down is refused and deleting asks for the second confirmation, as today. Once the `e2e` sign-ins are deleted he is the only admin in both communities. **Give Jubail a second admin before launch.** In `e2e` his admin right is a code unlock that ends after 60 days unused [V]; he then enters the code again.

**Leaving or deleting:** in one community only. Deleting the `jubail` account removes that sign-in, home, roles and super admin row; `e2e` stays.

**"View as this person"** stays separate. The switcher only moves between accounts whose passwords he typed. It never takes a person's id and never shows someone else's view. If View As is built, the switcher is hidden while it is on.

**Nobody else can cross communities with it:**
- the server gets no new ability: no function, parameter or header;
- the switch is drawn, and a second sign-in used, only after the server says that account is a super admin; otherwise the second one is removed (rows a7, a8);
- super admin rows are added by hand in the database; no function writes them [V];
- someone who fakes the switcher in their own browser only reaches accounts whose password they have, as with two browsers today.

**Public functions:** no signature changes in any part.

## 5. Parts, order, size
| Part | What | Size [I] | Tier |
|---|---|---|---|
| **MCO-0** | His `jubail` account, by hand, once the cats and the three courts are loaded there | No code. Three one-off changes on live, approved | Data and sign-in |
| **MCO-a** | App: two sign-ins, the switcher, sign-out of one or both, reset, one community's notifications per phone | About 250 lines plus tests. `api.js`, `account.js`, `home.js`, `push.js`, a strings file `mco.js`. `api.js` is protected: `MCO-shared-changes.md` | Full: it touches sign-in |
| **MCO-b** | Both communities' notifications on one phone. **Not built now:** he decides after a week of use | One migration, the push sender, about 50 lines of app | Full |
| **MCO-c** | Community in the digest's links | A few lines in the email sender. Waits until the digest lane is finished with that file | Localized, email |

Order: 0 and a don't wait for each other; until both are done he can't switch. b if wanted; c before the digest is switched on. Cost per month: none.

### Existing pieces to use
| Piece | Existing | Decision |
|---|---|---|
| List of communities | `ul.setrows`, `jcSetRowHtml` (`docs/design.md`, Settings rows) | REUSE |
| Sign-in form | Account page, Sign In | REUSE, with the community's name above it |
| Which community am I in | Header lockup (place name) | REUSE |
| Two Sign Out buttons | `.btn.ghost` in the sign line on My Home → Account | REUSE |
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
| 2 Runs, does nothing | Opening My Home in the other community quietly takes the phone's notifications | Only a tap on Turn On moves them, and the screen says which community has them. Row a10 |
| 2 Runs, does nothing | "Active today" is noted once per device, so the second account is never counted | Noted per sign-in. Row a11 |
| 2b Settings drift | The second account has no super admin row, so protection and tools are missing | Row 0.2 checks for two rows |
| 3 Cost | None | No new service |
| 4 Library change | Sign-in storage changes in an update | The library is pinned in the repo (2.118.0); rows a1 and a2 run on every pull request |
| 5 Timing | Two tabs renew sign-ins at once | Locks and messages are per storage name [D/I]. Row a2 has both open |
| 6 Access | A resident gets the switcher, or is signed out by the update | Rows a1 and a7 |
| 6 Access | The next person on his device reaches his second sign-in | Rows a6 and a8 |
| 6 Access | Clearing the `e2e` sign-ins takes his with it | The protection against other admins does not stop a deletion run by hand in the database [V]. The deletion's own contract must leave out every account with a super admin row, touch `e2e` only, and count before and after |
| 7 Undo | Part a must be reversed | Put the old files back. The original sign-in works at once; the second stays unused in storage until browser data is cleared |
| 8 Looks different | Its own list style | Row a12 |
| Extra | Sign Out in one also silences the other's notifications | Row a10 |
| Extra | Shared computer: a sign-in stays behind unnoticed | Two buttons that say what they end, and the message. Row a6 |

## 7. The three one-off changes, and until the switch exists
**Approved (Zeeshan 2026-12-31, "yes"), not done. They wait until the cats and the three courts are loaded in Jubail.**
1. Make a join code for `jubail` and give it to him privately. While it exists, the front page shows Join for Jubail instead of "Opens soon" (he was told). Nobody gets in without the code.
2. He signs up with the second email address, joins, and enters Jubail's community admin code. If he no longer has that code, a new one is made the same way. **The join code is removed right after he joins.**
3. Add the super admin row for that account.

**Until the switch is live**, two browsers do the same. On a computer: `e2e` in the browser he uses now, `jubail` in another. On iPhone: the Commons app stays on `e2e`; Safari holds `jubail`, without notifications.

Jubail's sections are off, so he sees little there until they are switched on. That choice belongs to the content work. Before launch, only he would see them.

## 8. Before launch?
- **MCO-0:** as soon as the cats and courts are loaded.
- **MCO-a: before launch**, approved. It is a convenience, not a launch gate: if launch work is short of room, two browsers will do.
- **MCO-b: not now.** He decides after a week of using the switch. The known limit on notification taps (section 4) is the likeliest reason to want it.
- **One account in several communities (A): not before launch.**

## 9. Zeeshan's answers (2026-12-31)
| # | Question | Answer |
|---|---|---|
| 1 | Is a second sign-in, with a second email address, all right? | Yes |
| 2 | May the three one-off changes be made? | Yes, once the cats and the three courts are loaded in Jubail |
| 3 | Where is the switch? | My Home → Account, as recommended |
| 4 | Notifications from both communities on one phone? | Not now: one community per phone, decided after a week of use |

**Still open:** only question 4, after that week. Recommendation then: build part b only if he missed something.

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

## 12. Kept for later: not in the contract
**MCO-b in short:** a phone registration may be held by two accounts only if both super admin rows carry the same `person` mark (a new column; the rows are linked by hand, no ids in this public repo). For everyone else a phone that changes hands still moves completely. Order: migration, sender, app.

### MCO-b: both communities' notifications on one phone (only if he asks for it after a week)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| b1 | A phone registered from both of his accounts gets one notification for something in each | SQL slice; `tests/push` | |
| b2 | A phone that passes from one resident to another belongs to the second only; the first gets nothing on it. The same for two super admins who aren't the same person | SQL slice: both cases, and two registrations at the same moment | |
| b3 | When both accounts hold the phone, a notification names its community, its tap opens there, and one community's never replaces the other's | `tests/push`; `sw.spec.js`; one real notification from each on his phone (Post-merge) | |
| b4 | Everyone else's notifications are byte for byte as before | `tests/push`, before and after | |
| b5 | No function's name, parameters or permissions change, and a page from before the update can still turn notifications on and off | `00_grants.test.sql`; SQL slice with the old calls | |
| b6 | The migration passes on the copy with the whole suite, with database and security reviews at 0 critical and 0 high; live equals the copy before and after | `tests/sql/rehearse.sh`, `tests/sql/compare_live.sh`; reviews in `docs/qa/` | |

### MCO-c: the digest's links name their community
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| c1 | Each link to a Commons page in a digest names the reader's community. For the super admin it opens there; for a resident it opens the same page as today | `tests/email` and `mco.spec.js`, after the digest lane has finished with the sender | |

If either is built, its rows move into a contract of their own.
