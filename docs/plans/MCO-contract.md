# MCO — contract: the super admin in several communities at one time
Status: agreed 2026-12-31 (Zeeshan: "yes"). The intent check's verdict is recorded by the check itself, against this exact file. Migration: none.
Plan: `docs/plans/MCO-plan.md`

## Zeeshan's words (all 2026-12-31)
- "Well why don't we get rid of end to end now and work off of Jubail moving forward?"
- "well as a super admin, i need to be allowed to be in multiple communities at one time"
- "i agree with your plan" (the plan: Jubail is the home for all real content and his own reviews; e2e is kept only for testing)
- "oh and let's get rid off all the test users in e2e"
- "yes", to "Do you approve all three: building the switch, the three one-off Jubail changes, and preparing the e2e deletion?" The message he answered recommended separate sign-ins plus a switch only he sees, in My Home → Account, and named the main drawback: "You appear as two people, with two emails". It also told him that "Join" replaces "Opens Soon" for Jubail on the front page while the code exists, and that notifications stay with one community per phone, to be decided after a week of use.

## What this contract covers
- **MCO-0:** his Jubail account, by hand on live. It waits until the cats and the three courts are loaded in Jubail, so its rows are filled after the app part may already be merged.
- **MCO-a:** the switch in the app.
- **Not here:** both communities' notifications on one phone, and the digest's links (plan, section 12); deleting the e2e sign-ins (its own contract).

## MCO-0: his Jubail account, by hand (no code)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 0.1 | Post-merge: before Jubail gets a join code, its cats and its three courts are loaded | Live query just before the code is made: 3 courts, and as many cats as the import file holds | Pass 2026-12-31, live: 46 cats, as many as the import file, and 3 courts before the code was made |
| 0.2 | Post-merge: he has one account in `jubail` and one in `e2e`, and there are exactly two super admin rows, one for each | Live query, counts per community only; he confirms both addresses privately, never in this repo | Pass 2026-12-31, live: one account in each community, two super admin rows, one for each |
| 0.3 | Post-merge: he is a community admin in both | Live query, counts only; he opens Organizer Tools in both | Live query passes 2026-12-31: 1 community admin in each. Open: he opens Organizer Tools in both |
| 0.4 | Post-merge: right after he joins, `jubail` has no join code, the front page says "Opens soon" for Jubail again, and he is Jubail's only account | Live query on code scopes and the account count; screenshot of commons.ae | Pass 2026-12-31, live: no join code, 1 account; commons.ae looked at on a phone-size page at about 12:00: Jubail Island says "Opens Soon" |

## MCO-a: two sign-ins and the switch (app only)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| a1 | A resident who was signed in before the update is still signed in after it, in the same community, and My Home → Account looks the same as before | `account.spec.js`, extended: a stored sign-in from before, then the new page; what is stored is unchanged; before and after pictures | Pass (local, 2026-12-31): the same test passes on the code from before; pictures identical |
| a2 | With two tabs open, one in Jubail and one in E2E, each keeps its community after a reload, a move to another page and the other tab switching; a save in each tab is sent with that tab's own sign-in | New `mco.spec.js`: two tabs, the sign-in on every request compared, Chromium and WebKit | Pass (local, Chromium and WebKit, 2026-12-31) |
| a3 | The community is chosen in this order: `?community=` with a stored sign-in, this tab's choice, the last one used, the original sign-in. A `?community=` without a stored sign-in changes nothing for someone signed in | `mco.spec.js`, one case per step | Pass (local, 2026-12-31) |
| a4 | On My Home → Account the super admin sees "My communities", the current one marked, and "Add a community". Tapping the other one reopens Commons there, with that place in the header. The list shows community names only, never the other account's email | `mco.spec.js`; pictures EN and AR | Pass (local, 2026-12-31) |
| a5 | Adding Jubail but signing in with an account that belongs to E2E, or one that isn't a super admin, keeps nothing: a message says why, and the first sign-in still works | `mco.spec.js`, both cases; what is stored compared before and after | Pass (local, 2026-12-31) |
| a6 | **Signing out does what the button says.** With one sign-in on the device: "Sign Out", as today. With two, everywhere the app offers Sign Out, there are two buttons: "Sign Out of ⟨this community⟩" ends that one only, and a message names the one still signed in; "Sign Out of Both" leaves no sign-in on the device, and neither community opens without a password, also when the server can't be reached | `mco.spec.js`: My Home and the account page, each button, with the server answering and not answering; stored sign-ins and the next page checked in both communities | Pass (local, 2026-12-31) |
| a7 | **A resident never sees or uses the switch.** "My communities" is drawn only after the server says this account is a super admin. For anyone else it never appears and a second stored sign-in is never used but removed, also when it was put into the browser's storage by hand, and for an account that stops being super admin. A second sign-in that the browser's own note names, even a forged note, is asked once who it is, and then ended | `mco.spec.js`: a plain resident, a community admin, a hand-made second entry, and a super admin whose server answer changes | Pass (local, 2026-12-31) |
| a8 | **The second sign-in never reaches someone else.** After he signs out of one community, a person who isn't a super admin and signs in or signs up on the same device gets only their own account: his other sign-in is removed at that moment, and `?community=` for it shows them nothing of his | `mco.spec.js`: his two sign-ins, sign out of one, then a resident signs in and, separately, a new one signs up; both addresses opened, no request carries his sign-in after the moment it is removed; at that moment it is used at most to end its own session and this device's notifications | Pass (local, 2026-12-31) |
| a9 | No sign-in is ever sent to the other community's pages as a parameter, a link or a log line; each stays in this browser's storage for commons.ae only | `mco.spec.js`: every address and request body in the run is searched for both sign-ins; only the authorization header, and the sign-in service's own calls, may hold one | Pass (local, 2026-12-31) |
| a10 | Notifications on a phone belong to one community. Opening My Home in the other never moves them; the screen says which community has them; a tap on Turn On there moves them. Signing out of the community that doesn't have them leaves them on; signing out of the one that has them, or of both, ends them | `push.spec.js`, extended: no subscribe or unsubscribe request without the matching tap | Pass (local, 2026-12-31) |
| a11 | Using both communities on one device on one day marks both accounts active; reopening either doesn't send it again | The existing activity test, extended | Pass (local, 2026-12-31) |
| a12 | "My communities" looks like the settings list on My Home → App, and adding looks like Sign In, in EN and AR, on a small phone and with a long community name | Side-by-side screenshots; Zeeshan's yes on the pictures | Pass 2026-12-31: pictures accepted by Zeeshan, "Merge both"; the question is in the review, "Zeeshan's word" |
| a13 | A password reset asked for in the second community, opened in the same browser while the first is in use, changes the second account's password only | `account.spec.js`, extended | Pass (local, 2026-12-31) |
| a14 | Deleting the account in one community leaves the other's sign-in working. The last-admin question still appears where he is the only admin, which after the e2e sign-ins are deleted is both communities | `mco.spec.js`; the existing last-admin SQL test stays green | Pass (2026-12-31): browser part local. The last-admin SQL tests (`s19`, `s44`, `s79`, `s95`) are part of the full database suite that ran on the throwaway copy the same day: REHEARSAL PASS, 9,669 checks (`docs/qa/dig-b4b-review-2026-12-31.md`). This branch changes nothing under `supabase/` |
| a15 | No database object changes, and every existing browser test passes | `git diff` shows nothing under `supabase/`; GitHub's full run, Chromium and WebKit | Pass 2026-12-31: nothing under `supabase/`; GitHub's `e2e` and `e2e-webkit` green on `cb1ebb98` (run 52923013963) |
| a16 | Post-merge: on his iPhone, in the app, he adds the second community, switches both ways, closes and reopens the app, and is in the last one used | Zeeshan, on his phone, with his own two accounts | |

Re-agreed 2026-12-31 (self): a3: "the last one used" now means last switched to or signed in to, not last opened by a link; and when that sign-in has ended, or he signed out of it, a new tab shows the signed-out page with Open instead of going on to the original sign-in. Why: the security review found that a link changed the default for later tabs, and that signing out of one community opened the other account by itself. Stricter; the order itself is unchanged.
Re-agreed 2026-12-31 (self): a7: added what happens to a second sign-in that the browser's note names. Was: never used. Why: only the server can say whether that account is a super admin, so it has to be asked once; the code review found the old words weren't literally true for a forged note. Nothing of it is shown.
Re-agreed 2026-12-31 (self): a8: proof was "no request carries his sign-in". Now none after the moment of removal, and at that moment only to end it. Why: ending his session and his notifications on the server, which the security review asked for, needs that sign-in once (renewed first if it has run out). Safer for him than leaving both running.
Re-agreed 2026-12-31 (self): a14: the SQL half is met by the full suite's run of the same day, not by a run of its own. Why: this branch has no database change, so its own run would test the same code again. Check and Proof cells unchanged.

## Decided (Zeeshan 2026-12-31, "yes" to the message above)
- Two separate sign-ins, with a second email address. He appears as two people.
- The switch is in My Home → Account, and only he sees it.
- A temporary join code for Jubail, removed right after he joins, and a super admin row for that account; not before the cats and the three courts are loaded.
- Notifications stay with one community per phone for now.

## Decided (Claude), open to Zeeshan's veto
- Everyone else stays one account, one community: no strong reason found to change it.
- "Add a community" only signs in to an account that already exists; making the account is MCO-0. Fewer paths, and the super admin row must exist first.
- Super admin rows are only added by hand: no button or function can make one.
- A tab never changes community by itself; a new tab opens in the last one used.
- A notification's link names no community, so its tap opens in the last community used on that phone, which may not be the one it came from. The header shows which; he switches if needed. Naming the community in the link needs a database and sender change, which is part b.
- With two sign-ins, Sign Out becomes two buttons that name what they end: one plain "Sign Out" would be wrong for one of the two meanings.
- When someone who isn't a super admin signs in on the device, any second sign-in there is removed (row a8).

## Out of scope
One account in several communities; "View as this person"; residents in two communities; switching on Jubail's sections; loading its cats and courts; deleting the e2e sign-ins or e2e's data; the Terms line (plan, section 10).
