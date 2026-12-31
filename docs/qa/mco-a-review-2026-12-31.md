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

## Evaluator — MCO, round 1 (final), 2026-12-31, HEAD 8039502a, contract faed9cd5
Repo: the worktree of `feat/mco-a-switch`

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 0.1 | Cats and 3 courts loaded before the join code | HUMAN | Needs the live database. Not DEFERRED: nothing in it waits for the merge. The "Pass" in the cell is the builder's word. Zeeshan must check: 3 courts and the full cat count, before the code was made |
| 0.2 | One account in each community, two super admin rows | HUMAN | Needs the live database, plus his private confirmation of both addresses |
| 0.3 | Community admin in both | HUMAN | Needs the live database, and he opens Organizer Tools in both (the contract says that part is still open) |
| 0.4 | No join code, "Opens soon", his is Jubail's only account | HUMAN | Needs the live database and a screenshot of commons.ae (the contract says the screenshot is still open) |
| a1 | Resident still signed in; Account looks as before | PASS | `account.spec.js` "MCO a1" green: stored sign-in unchanged, no unexpected storage keys. My own before/after pictures (before = main's app files) are byte-identical (`cmp`); I opened the after picture: one Sign Out, no "My communities" |
| a2 | Two tabs keep their own community and sign-in | PASS | `mco.spec.js` "a2" green in Chromium and WebKit. It asserts each tab's requests carry only its own account, through a reload, another page, a save and the other tab switching |
| a3 | Order in which the community is chosen | HUMAN | weaker re-agreement: the cells are unchanged, but the line changes what they mean. A community opened by a link no longer counts as "last used", and after a sign-out a new tab shows the signed-out page instead of the original sign-in. That is a different outcome, not clearly a stricter one. New proof: PASS ("a3" green in both browsers, one step per case) |
| a4 | "My communities", current one marked, switch, no email | PASS | "a4" green in EN and AR, both browsers. My pictures show the list, the "You're here" chip, "Add a community", and the header changing to Harbour Test after the tap; no other-account email |
| a5 | Adding with the wrong account keeps nothing | PASS | "a5" green in both browsers: wrong community, not a super admin, and a third account. Storage equal before and after, a message each time, first sign-in still works |
| a6 | Sign Out does what the button says | PASS | All 8 "a6" tests green in both browsers: My Home and account page, with the sign-out request answered, refused and never answered, plus the name and terms screens. After "Both", each community asks for a password |
| a7 | A resident never sees or uses the switch | HUMAN | weaker re-agreement: "never used but removed" became "asked once who it is, and then ended" for a sign-in the browser's note names. New proof: PASS (all "a7" tests green in both browsers; the forged-note case sends exactly `jc_me_get`, then `logout`) |
| a8 | His second sign-in never reaches someone else | HUMAN | weaker re-agreement: "no request carries his sign-in" now allows requests that end his session and this device's notifications. New proof: PASS (all "a8" tests green in both browsers). When his sign-in has expired, it is also renewed once, only to end it |
| a9 | No sign-in in an address, link or log | PASS | "a9" green in both browsers: 4 secrets searched for in every address, link, log line and non-auth request body, 0 hits |
| a10 | Notifications belong to one community | PASS | All 7 "MCO a10" tests in `push.spec.js` green, EN and AR included: no subscribe or unsubscribe without the matching tap; each sign-out case as written |
| a11 | Both accounts marked active once a day | PASS | `metrics.spec.js` "MCO a11" green: both accounts marked, 0 more marks on reopening |
| a12 | Looks like the settings list and Sign In | HUMAN | Needs Zeeshan's yes on the pictures; I have no record of one. My side-by-sides (EN, AR, 320 px with a long name) match: same rows, chevrons and form; nothing overflows. Worth his eye: at 320 px a long name in the switch row is cut with "…". The "a12" tests are green |
| a13 | Reset changes only the second account's password | PASS | Both "MCO a13" tests in `account.spec.js` green: only the Jubail account's password changed, first sign-in unchanged |
| a14 | Deleting one account leaves the other; last-admin question | HUMAN | weaker re-agreement: the SQL test is replaced by another branch's run of the same day. Browser half: PASS ("a14" green in both browsers, question shown for both accounts). SQL half: not run by me. This Mac has no Postgres 17, and the script's default route signs in to another machine over ssh, which I don't use. The saved "9,669 checks" is not my evidence |
| a15 | No database change; every browser test passes | PASS | `git diff` shows nothing under `supabase/`, `tests/sql/` or `.github/`. CI run 52923013963 on cb1ebb98: `e2e` success, 2,815 passed (1408 + 1407); `e2e-webkit` success, 2,723 passed (681 + 681 + 681 + 680); 0 failed, 0 flaky. cb1ebb98 is an ancestor of HEAD, and only `docs/plans/MCO-contract.md` changed since |
| a16 | On his iPhone: add, switch, reopen | DEFERRED | Post-merge; needs his phone, his two accounts and the released app |
| — | intent check docs/plans/MCO-contract.md | FAIL | no intent check. The file was added in e5b0315f with hash 935a0a15, and no intent record exists for that hash. What does exist: a PASS for d0221f2f, the next version (commit e25e700a), which precedes the first code commit in the branch history |

PASS 10 · FAIL 1 · DEFERRED 1 · HUMAN 9 · CI-LATER 0 → NOT READY

**What the FAIL needs to pass:** an intent PASS recorded for the contract as first added (935a0a15). It is a records gap, not an app fault. The first version calls itself "Not agreed, nothing built", and the version with Zeeshan's answers did get its PASS. My rules accept only the added version's hash, so I can't clear it myself.

**Baseline I used:** I compared rows with d0221f2f, the version marked agreed and intent-checked, not with the first draft. Against the draft, many rows were rewritten and parts MCO-b and MCO-c were dropped, with no Re-agreed lines. Read strictly, my rule would fail those rows as well. Against d0221f2f, the only changed Check or Proof cells are a7 and a8, and both have a line.

**What Zeeshan has to decide or check:**
- Accept or refuse the weaker re-agreements: a3, a7, a8, a14.
- Say yes or no to the a12 pictures.
- Confirm rows 0.1 to 0.4 on live.

**Also worth knowing:**
- The PR's head on GitHub is still cb1ebb98. The HEAD I judged, 8039502a, isn't pushed; it changes only the contract file.
- An earlier `plan-followed` run on cb1ebb98 failed; the later run on the same commit passed.
- Test changes: the diff under `tests/e2e` removes no lines. The one loosening is two new text links added to the exceptions list in `button-case.spec.js`; they are sentence-case links like the existing "Sign out". No skips or sleeps in the new spec files.

My pictures are in `ev/pics/`. The side-by-sides are:
- `ev/pics/s1-en.png`
- `ev/pics/s1-ar.png`
- `ev/pics/s2-en.png`
- `ev/pics/s2-ar.png`
- `ev/pics/s3-en.png`
- `ev/pics/s3-ar.png`

They come from a throwaway script outside the repo that uses the branch's stand-in backend, because main's app-check flows have no super admin.

Proofs run (each once): `npx playwright test specs/mco.spec.js --project=mobile --project=webkit --workers=2` → 114 passed; `npx playwright test specs/account.spec.js specs/push.spec.js specs/metrics.spec.js --project=mobile --workers=2` → 184 passed; my picture script → 6 passed; git diffs · CI checks read: `e2e` and `e2e-webkit`, run 52923013963, counts in a15
Possible flakes: none
Re-agreed rows: #a3 weaker (HUMAN), (self) · #a7 weaker (HUMAN), (self) · #a8 weaker (HUMAN), (self) · #a14 weaker (HUMAN), (self)
Disputes: none

(Word for word, except local paths. Its verdict line is under "Merge evidence".)

### What was done with it
| Row | Done |
|---|---|
| a3, a7, a8, a14 | For Zeeshan, named in the merge question |
| a12 | For Zeeshan: the pictures |
| 0.1 to 0.4 | Read on live by the coordinator; the open halves are Zeeshan's look at Organizer Tools and the picture of commons.ae |
| Intent check | The first file was a draft marked "Not agreed, nothing built". The version with Zeeshan's answers has its PASS, before any code. The record for the draft stays missing: for Zeeshan's word at the merge |

### Zeeshan's word
On 2026-12-31 the coordinator asked Zeeshan to accept: the look, from the four pictures sent before; the changes to the shared sign-in code in `api.js`; and rows a3, a7, a8 and a14 as reworded, each described in a sentence. Zeeshan was also told that the first draft of the plan has no passed check on record. The answer: **"Merge both"** (this and zgauba/commons#286).

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=8039502a2e59ab16f109fd5e60ca041af5fbffe8 contract=faed9cd5
CODE-REVIEW: critical=0 high=0 head=f597ab981f6005601f6b4b779215696424d78883
