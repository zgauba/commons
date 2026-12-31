# MCO-a: a super admin signed in to several communities (2026-12-31)
Contract: `docs/plans/MCO-contract.md`, rows a1 to a16. Plan: `docs/plans/MCO-plan.md`. Branch `feat/mco-a-switch`. Tier: sign-in, so full rigor: code review and security review, two rounds each.
**Reviewed at `22897fcc` (round 1) and `6878509f` (round 2). Round 2: 0 critical, 0 high. Everything raised is fixed or listed under "Known limits".** Round 3, code only, at `f597ab98`: 0 critical, 0 high, 0 medium, 3 low.

The findings below are written by the builder from the coordinator's summaries of the reviewers' reports, not copied from the reports.

## What changed
| Where | What |
|---|---|
| My Home → Account, super admin only | "My communities": the current one marked, one tap switches, "Add a community" |
| Account page | Adding (Sign In with the community's name on top); "You're signed out of ⟨one⟩. This device is still signed in to ⟨the other⟩" with Open |
| Sign Out with two sign-ins | "Sign Out of ⟨this community⟩" and "Sign Out of Both" |
| Notifications | The screen says which community has this phone's notifications; only a tap on Turn On moves them |
| `api.js` | One marked block; five changes to existing lines, listed in `docs/plans/MCO-shared-changes.md` for Zeeshan's review |

For a resident nothing is drawn and nothing new is stored. Nothing under `supabase/` changes.

## Round 1, on `22897fcc`
2 high, 3 medium, several low. Fixed in `33bfc8a7` and `6878509f`.

| Severity | Point | What was done |
|---|---|---|
| High | When his added sign-in had ended by itself, the page stayed tied to it, and the next person to sign in there was sent to his other account | **Fixed twice over:** the page loads again, tied to neither (`jcMcoGone`); and somebody else signing in on such a page is noticed (`jcMcoOther`), also through Forgot password |
| High | His notifications stayed on the device after a neighbour took it over | **Fixed:** they end with his sign-in, on the device and on the server, unless they are the neighbour's own |
| Medium | A new tab after signing out of one opened the other one without a word | **Fixed:** the "signed out" message is kept for new tabs until he opens, switches or signs in |
| Medium | A `?community=` link changed the last community used | **Fixed:** a link is for its own tab |
| Medium | No tests for renewing a sign-in, Back, deleting an account with notifications, and the activity day | **Added** |
| Low | Ending a refused sign-in ended the account's sessions on other devices too | **Fixed:** this session only |
| Low | Long community names in Arabic and English mixed | **Fixed** (`dir="auto"`). Wrapping of long button labels: left, buttons are one line by the rule of 2026-12-28 |
| Low | Some repeated code | **Left:** joining it would change existing lines that every resident uses |
| Low | The plan's security part and the ROADMAP change weren't written down | **Written down** |

## Round 2, on `6878509f`
0 critical, 0 high, 1 medium, 4 low, 3 points of contract wording. All earlier serious findings closed.

| Severity | Point | What was done |
|---|---|---|
| Medium | **An account deleted on another device took the wrong sign-in away.** `jc_me()` answers NOT_MEMBER for a deleted account as long as its token works (confirmed: it has one definition, `20261103120000_s1_identity_homes.sql`). The app expected NOT_SIGNED_IN, and so did the tests' stand-in server. The dead sign-in stayed, the working one was removed and signed out | **Fixed:** with two sign-ins, only the one that isn't a member any more goes, and he sees "You're signed out of …" with Open. With one sign-in, NOT_MEMBER is the join screen, as for anyone. The stand-in server now answers what the real one does |
| Low | His other sign-in, idle for over an hour, could probably not be ended: its token had run out | **Fixed:** renewed first, within the same 3 seconds, never stored |
| Low | A sign-in that ended on Help, a legal page or in the background left no mark, so the next launch opened the other community without a word | **Fixed:** if the last community used isn't one of the sign-ins any more, the message shows |
| Low | A Sign In page left open from his added sign-in, while a resident took the device over in another tab: the next person to sign in on it was signed out at once | **Fixed:** they stay signed in, as the only one on the device. Also for a super admin, who is then signed in as anyone is, without a second one |
| Low | The server fails right after a neighbour signs in on a page tied to his sign-in | **Written down** under "Known limits" |
| Wording | a7, a8, a14 in the contract | **Changed**, each with a "Re-agreed 2026-12-31 (self)" line |

## Round 3, code review on `f597ab98`: APPROVE
The reviewer reran the simulations: an account deleted elsewhere loses only its own sign-in, a resident on a stale Sign In page keeps theirs, and five kinds of ordinary resident behave as on main. Read only, no Playwright.

| Severity | Finding | Done |
|---|---|---|
| Low | When one of his sign-ins ends by itself, the notifications can move to his other account at the next visit to My Home, without a tap | **Accepted**, under "Known limits": his own accounts on his own device |
| Low | a3 had no "Re-agreed" line | **Added** |
| Low | This file said there was no third review; a7, a8 and a14 should be named to Zeeshan | **Done** here; named in the merge question |

## The new tests on the code from before
| Round | Result |
|---|---|
| The feature | 39 of the 40 new tests failed; the 40th is a1, which has to pass on both |
| Round 1 | 29 of 80 selected tests failed on `22897fcc` |
| Round 2 | On `6878509f`, 8 new or changed tests failed (table below). The "one sign-in left" tests pass on both: they guard what must stay |

| Round 2 test | Failed with |
|---|---|
| The added / the original account is gone from the server (2) | no "signed out" message |
| Ended on Help | a new tab opened the other community |
| Page left open: a second resident, a super admin (2) | the resident from the other tab was shown |
| Idle for over an hour: renewal answers | his notifications stayed on the server |
| Idle: renewal fails, never answers (2) | the run-out token was sent |

## Tests on the new code
| Run | Result |
|---|---|
| Round 1: 20 spec files (Chromium, 2 workers) | 1,124 passed, 0 failed |
| Round 1: WebKit | 82 passed |
| Round 2: `mco`, `push`, `account`, `metrics`, `button-case` (Chromium, 2 workers) | 532 passed, 0 failed |
| Round 2: WebKit, `mco`, `account`, `metrics` | 152 passed, 1 failed: a mistake in a new test (it opened a page while the app was moving on by itself). Corrected, then `mco` again |
| Round 2: `mco` after that correction, both browsers | 57 of 57 passed in each |
| `.claude/verify.sh` | Green |
| GitHub's full run | Not run yet (row a15) |

No sleeps, retries or skips were added.

## Planted faults
Each breaks one thing in a copy; the named tests have to fail.

- Before the reviews: 8 of 8 caught.
- Round 1: 9 of 9 caught (Back; the activity day; a renewal stored under the wrong name; no reload after a sign-in ended; somebody else not noticed; notifications not ended; a link changing the last one used; a new tab ignoring the message; notifications of nobody known left on).
- Round 2: 8 of 8 caught (NOT_MEMBER ignored; NOT_MEMBER also with one sign-in left; the run-out token used as it is; the renewal without a time limit; the last one used not looked at; an ended second sign-in left as the last one used; nobody noticed on the page left open; a super admin there stored as a second one).

## Pictures, `docs/qa/mco/`
Ten: a1 before and after; a6 signing out, English and Arabic; a10 notifications; a12 the list beside My Home → App, adding beside Sign In, a long name at 320 px, each in English and Arabic. All names and addresses are made up. Each was looked at.

After round 1, 104 of 120 raw screens were identical and 16 differed by a few faint pixels, so none was retaken. Round 2 changes no markup, text or style; none was retaken and no comparison was run. Zeeshan's yes is still open (row a12).

## Known limits
- **The server fails right after a neighbour signed in on a page left open from one of his sign-ins:** nobody can say who they are yet. Their sign-in isn't used, so they have to sign in again. Until they do, his other sign-in stays on the device behind the "signed out" message, one tap on Open away, and his notifications stay on.
- **Ending a removed sign-in on the server is best effort, 3 seconds at most.** Without a connection, or when it can't be renewed, it is still removed from the device, but its session runs on until it is ended elsewhere, and the server keeps a notification entry for a device that no longer listens.
- Notifications that belong to neither of his accounts may be shown as the other community's.
- When one of his sign-ins ends by itself, or its account is deleted elsewhere, this device's notifications can move to the account that is left at the next visit to My Home, without a tap on Turn On.
- "Last one used" is the last one switched to or signed in to, not the last one looked at.
- A tap on a notification opens the last one used, which may not be the one it came from (plan, section 4; part b).
- Not checked: a real iPhone (row a16), Back in a real browser's page cache, the live sign-in service. All tests use a stand-in server.
