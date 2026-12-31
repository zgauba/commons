# MCO — contract: the super admin in several communities at one time
Status: proposed 2026-12-31. **Not agreed, nothing built.** Before any build: Zeeshan's answers to questions 1 to 4, the intent check (not run yet), and a fresh look at `main` for collisions. Migration and SQL slice numbers are chosen then.
Plan: `docs/plans/MCO-plan.md`

## Zeeshan's words
- 2026-12-31: "well as a super admin, i need to be allowed to be in multiple communities at one time".

## MCO-0: his Jubail account, by hand (no code)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 0.1 | One super admin account is a member of `jubail` and another of `e2e`, each with exactly one community | Live query, counts per community only | |
| 0.2 | The `jubail` account is a community admin there, and the `e2e` account is still one in `e2e` | Live query, counts only; he opens Organizer Tools in both | |
| 0.3 | There are exactly two super admin rows, both for his accounts | Live query (count); he confirms both addresses privately, never in this repo | |
| 0.4 | After he has joined, `jubail` has no join code, and the front page says "Opens soon" for Jubail again | Live query on code scopes; screenshot of commons.ae | |

## MCO-a: two sign-ins and the switcher (app only)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| a1 | A resident who was signed in before the update is still signed in after it, in the same community, and sees no new control on My Home → Account | `account.spec.js`, extended: a stored sign-in from before, then the new page; the stored names are unchanged | |
| a2 | With two tabs open, one in Jubail and one in E2E, each keeps its community after a reload, a move to another page and the other tab switching; a save in each tab is sent with that tab's own sign-in | New `mco.spec.js`: two tabs, the sign-in on every request compared, Chromium and WebKit | |
| a3 | The community is chosen in this order: `?community=` with a stored sign-in, this tab's choice, the last one used, the original sign-in. A `?community=` without a stored sign-in changes nothing for someone signed in | `mco.spec.js`, one case per step | |
| a4 | On My Home → Account the super admin sees "My communities", the current one marked, and "Add a community". Tapping the other one reopens Commons there, with that place in the header | `mco.spec.js`; pictures EN and AR | |
| a5 | Adding Jubail but signing in with an account that belongs to E2E, or one that isn't a super admin, keeps nothing: a message says why, and the first sign-in still works | `mco.spec.js`, both cases; stored names compared before and after | |
| a6 | Sign Out ends only the community shown. The other still opens without a password, the message names it, and its notifications on this phone stay on | `mco.spec.js`, with notifications held by either community | |
| a7 | For someone who isn't a super admin, "My communities" never appears, also with a made-up second entry in the browser's storage | `mco.spec.js` | |
| a8 | Opening My Home in the other community never moves the phone's notifications. The screen says which community has them; a tap on Turn On there moves them | `push.spec.js`, extended: no subscribe request without the tap | |
| a9 | Using both communities on one device on one day marks both accounts active; reopening either doesn't send it again | The existing activity test, extended | |
| a10 | "My communities" looks like the settings list on My Home → App, and adding looks like Sign In, in EN and AR, on a small phone and with a long community name | Side-by-side screenshots; Zeeshan's yes on the pictures | |
| a11 | A password reset asked for in the second community, opened in the same browser while the first is in use, changes the second account's password only | `account.spec.js`, extended | |
| a12 | Deleting the account in one community leaves the other's sign-in working. The last-admin question still appears where he is the only admin | `mco.spec.js`; the existing last-admin SQL test stays green | |
| a13 | No database object changes, and every existing browser test passes | `git diff` shows nothing under `supabase/`; GitHub's full run, Chromium and WebKit | |
| a14 | Post-merge: on his iPhone, in the app, he adds the second community, switches both ways, closes and reopens the app, and is in the last one used | Zeeshan, on his phone | |

## MCO-b: both communities' notifications on one phone (only after a yes to question 4)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| b1 | A phone registered from both of his accounts gets one notification for something in each | SQL slice; `tests/push` | |
| b2 | A phone that passes from one resident to another belongs to the second only; the first gets nothing on it. The same for two super admins who aren't the same person | SQL slice: both cases, and two registrations at the same moment | |
| b3 | When both accounts hold the phone, a notification names its community, its tap opens there, and one community's never replaces the other's | `tests/push`; `sw.spec.js`; one real notification from each on his phone (Post-merge) | |
| b4 | Everyone else's notifications are byte for byte as before | `tests/push`, before and after | |
| b5 | No function's name, parameters or permissions change, and a page from before the update can still turn notifications on and off | `00_grants.test.sql`; SQL slice with the old calls | |
| b6 | The migration passes on the copy with the whole suite, with database and security reviews at 0 critical and 0 high; live equals the copy before and after | `tests/sql/rehearse.sh`, `tests/sql/compare_live.sh`; reviews in `docs/qa/` | |

## MCO-c: the digest's links name their community
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| c1 | Each link to a Commons page in a digest names the reader's community. For the super admin it opens there; for a resident it opens the same page as today | `tests/email` and `mco.spec.js`, after the digest lane has finished with the sender | |

## Decided (Claude), open to Zeeshan's veto
- One sign-in per community, not one account in several: it leaves the wall between communities untouched just before launch.
- Everyone else stays one account, one community: no strong reason found to change it.
- "Add a community" only signs in to an account that already exists; making the account is MCO-0. Fewer paths, and the super admin row must exist first.
- Super admin rows are only added by hand: no button or function can make one.
- A tab never changes community by itself; a new tab opens in the last one used.
- Parts a, b and c ship separately.

## Out of scope
Option A; "View as this person"; residents in two communities; switching on Jubail's sections; clearing `e2e`; the Terms line (plan, section 10).
