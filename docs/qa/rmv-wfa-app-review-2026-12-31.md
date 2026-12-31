# RMV and WFA, app part (2026-12-31)
Contracts: `docs/plans/RMV-contract.md` rows 9 to 12, `docs/plans/WFA-contract.md` rows 5 to 10. Branch `feat/rmv-wfa-app`, one pull request for both. Tier: screen logic, with an account deletion in it.
**Reviewed at `270edcdb`: 0 critical, 0 high; every point fixed, see "Reviews" at the end. Not pushed, not merged.** Order: `RMV-contract.md` row 8 (the database first, the merge straight after).

## What changed
| Where | What |
|---|---|
| Households, Remove | The new question, "Nobody else lives here…" only for the last person, the line about the join code, "… removed from Commons." The same call as before |
| Households, Admin Log | 12 px above the search field (was 0), with the existing `jcstack` |
| Refusal `RUNS_COMMONS` | One shared sentence; Households, Admins, an event's admins and a Cats station already fall back to the shared messages, so no code |
| Join screen, signed in but not a member | "Delete my account" under Sign out. A tap draws the red box, another tap takes it away. DELETE typed, then deleted and signed out. 12 px between "Signed in as" and the box |
| A page still open after someone was removed | "You're not a member of this community any more…" instead of "Something went wrong" |
| My Home without a home | Asks `jc_home_waiting`. Waiting: the card. Claim Another Home opens the form; the arrow at the top goes back. Back in front, the card looks again: approved opens the home, declined gives the form |
| Claiming, approved a moment earlier | Reads the account again and opens that home, with the same code as SMF's fix for accepting an invite |

**While the database part isn't live:** My Home gets no answer from `jc_home_waiting` and shows today's form, no error (tested with the server's own answer for a missing function). Two things would be untrue until then, which is why row 8 puts the database first: the Remove question, and "Delete my account" on the join screen, which today's server refuses for someone who isn't a member.

## Choices worth a look
- The box's own messages stand in the box, not above Continue as My Home's would: there are two forms on this screen.
- The waiting read has at most 4 seconds, the same limit as the notification read beside it; after that, today's form.
- If the look on coming back to the front fails, the card stays as it is.
- The ? on the card opens Help's section about invites; its text is on the launch list (H17).
- After an approval the message is "You've joined Villa 14.", as after accepting an invite.

## The new checks on the old code
Chromium, before the change: all 14 new and changed tests failed, as they should (two of them after the correction named below).

| Row | Failed with |
|---|---|
| RMV 10 (English, Arabic) | the old question |
| RMV 10a, all four screens | "Something went wrong. Try again in a moment." |
| RMV 10b | 0 instead of 12 |
| RMV 11 (English, Arabic) | no link. A test stops at its first failure, so 10c, measured after it, wasn't seen failing; today's gap shows in picture 4 |
| RMV 12 | "Something went wrong. Try again in a moment." |
| WFA 6 to 8 | no card |
| WFA 9 | the server was never asked |
| WFA 10 (English, Arabic) | "You already belong to a home. Leave it first in My Home." |

## Tests on the new code
| Run | Result |
|---|---|
| The new and changed tests, first run | 12 passed, 3 failed, all three mistakes in the tests: "Step 2 of 4" is 3 where this phone has no notifications step, and in two tests the refusal didn't reach the page. Corrected, then passed |
| 15 spec files once: the six changed, and those around sign-up, joining, consent, notifications, Help, empty screens, colours and the bottom bar | 761 passed, 0 failed, no retries (Chromium, 2 workers) |
| `.claude/verify.sh` | Green |

Not run: WebKit (needs a commit; GitHub runs it on the pull request), the other specs (GitHub).

## Pictures, `docs/qa/rmv-wfa-app/`
| File | |
|---|---|
| `4-join-screen.jpg`, `5-…-english.jpg`, `6-…-arabic.jpg` | The accepted sheets left, the built screens right; made-up names, long name at 320 px, light and dark. The only difference: the two 12 px gaps |
| `7-admin-log-gap.jpg` | The Admin Log gap before and after, normal and 320 px, English and Arabic, light and dark |
| `8-waiting.jpg`, `9-waiting-two-homes-and-long-name.jpg` | Accepted beside built. Compared by program: no visible pixel differs in any of the eight, nor in "today" |

## Reviews of `270edcdb` (2026-12-31)
0 critical, 0 high.

| Point | What was done |
|---|---|
| Security, low, can't be undone: all tabs share one session, so Delete could delete the account of someone who signed in in another tab since | **Fixed on both screens.** Just before the delete, the signed-in user's id is compared with the one the screen was drawn for. If it differs, nothing is deleted: the join screen is drawn again for whoever is signed in, My Home opens again |
| The same on the join screen, for someone who has joined in another tab | **Fixed:** it also asks whether they are still not a member. If they are one, nothing is deleted and the page says they are signed in |
| Claiming (or accepting an invite), approved a moment earlier for a home nobody has put on the map: "You've joined" and no pin step | **Fixed:** the pin step (step 3 of signing up), also for an invitee |
| Join screen: "Delete my account" could take the box away while a delete was running | **Fixed:** the link is disabled while it runs, and enabled again if it fails |
| Two database tests (R15, W04) couldn't fail | **Fixed:** `rmv-db-review-2026-12-31.md` and `wfa-db-review-2026-12-31.md` |

**Known and accepted:** a few milliseconds remain between the check and the delete. Somebody would have to finish signing in in another tab in that instant.

**Not changed:** the waiting card, when it is brought back to the front after an approval, still says "You've joined" for a home without a pin. My Home then shows its usual "not on the map" line with a button, and opening the page again gives the pin step.

**On the old code** (Chromium, `166a2b33`), all six new or changed tests failed as they should:

| Test | Failed with |
|---|---|
| Join screen, someone else signed in | `jc_account_delete` and the sign-out were sent |
| Join screen, they joined | the same |
| My Home, someone else signed in | the same |
| Approved, home not on the map | no pin step |
| Join-screen delete (English, Arabic) | the link was enabled while the delete ran |

**On the new code:** `account.spec.js` and `home.spec.js` once, 130 passed, 0 failed (Chromium, 2 workers). `.claude/verify.sh` green. Not run: WebKit and the other specs; GitHub runs them on the pull request.

## Re-checks of `02787edf`
| Re-check | Answer | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Code, app and database, range `a90f44c5..02787edf` | APPROVE; all four earlier findings closed | 0 | 0 | 0 | 0 |
| Security, the wrong-account finding | PASS; closed on the join screen and in My Home | 0 | 0 | 0 | 0 |

Both by reading; neither ran a test. For an invitee the pin step after a late approval has no test of its own: breaking it would only mislabel the step counter.

## Independent check, first round, at `86f93380` (2026-12-31)
One real bug, one gap in a test, and paperwork in the contracts.

| Point | What was done |
|---|---|
| **My Home could still delete the wrong account.** The person it was opened for was noted once, but a later answer could turn the page into somebody else's. Reproduced: A's waiting card is open; B signs in in another tab; A's page comes to the front and becomes B's; A signs in again elsewhere; Delete under B's name deleted A | **Fixed: one page stays one person's.** Every new answer about "me" goes through one function, `setMe`. If the answer is about somebody else (another email), the page opens again for them instead of being redrawn. That covers all eight places that took over an answer: the waiting card, a late approval (two), an accepted invite, claiming or editing a home, the pin, the name, leaving a home, and the bottom bar's settings |
| The join screen, looked at for the same | No change needed: each time it is drawn it notes again whom it is drawn for, and that has to fit the email it shows |
| `s95` couldn't see Remove hitting a housemate's things | **Fixed:** `rmv-db-review-2026-12-31.md` |
| Contracts: changed rows without a "Re-agreed" line, old status lines, the shared pull request | **Written down** in both contracts |

**On `86f93380`** the new test fails in all three of its cases (the waiting card, claiming a home, saving the name): `jc_account_delete` and the sign-out were sent. **Now:** `home.spec.js` once, 60 passed, 0 failed (Chromium, 2 workers); `.claude/verify.sh` green. `account.js` didn't change, so `account.spec.js` wasn't run again.

**Leave This Home** has the same check now (coordinator's decision, after this round): it could take the wrong person out of their home, and for the last person there the pets and bookings go too. Its case in the same test fails on `28c65be9`: `jc_home_leave` was sent. `home.spec.js` once more: 61 passed, 0 failed.

**Known and accepted:** Save and Claim on a page left open still act for whoever is signed in at that moment, as on every page of the app. The page then opens again for that person.

**Read in the migrations, not the stubs:** every function whose answer goes through `setMe` ends in `jc_me_get()`, which gives `account.email` from `auth.users`: `jc_home_claim_v2`, `jc_home_edit`, `jc_home_pin_set`, `jc_home_leave`, `jc_display_name_set`, `jc_prefs_set`, and `jc_invite_accept_v2` under `me`. So the page doesn't reload after ordinary use.

## Re-checks after the independent check's first round
| Check | Answer |
|---|---|
| Code review of `b9aebd24`, range `a90f44c5..b9aebd24` without SMF's files | APPROVE: 0 critical, 0 high, 0 medium, 0 low, app and database |
| Intent, `RMV-contract.md` `f21b3923` | PASS |
| Intent, `WFA-contract.md` `5ed1fbe7` | PASS |

**The first committed text of `RMV-contract.md` (`e7fbfab8`) was not checked at the time.** An earlier text (`31eef8c9`) had passed a few minutes before. Read afterwards, on 2026-12-31, the checker says it would have passed; it lacked the check that Zeeshan's own row is in `jc_platform_owners`, added before anything went live.

**On top of DIG-b4a** (live since 03:27 UTC, zgauba/commons#283), merged into this branch: no function is changed by both. Rehearsed together: `REHEARSAL PASS`, 9,669 checks in 96 files; `MIN_CHECKS` is raised to that.

## The independent check, round 2 (`d3f27fce`)
No failing row in the code or the tests. It repeated its own wrong-account steps, for Delete and for Leave This Home: nothing was sent, and the page opened again for the person signed in. Both housemate faults fail `s95` now. Rehearsal 9,669 checks; undo on top of DIG-b4a: 0 lines differ.

It says NOT READY for two reasons:
- RMV rows 8 and 8b and WFA row 4 are the live step, done after the green GitHub run and before the merge. Their results go into the pull request's text, because a commit here would start the full browser run again.
- The first committed text of `RMV-contract.md` has no verdict from its own time (see above). Only Zeeshan can accept that.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=d3f27fcec63127c7bb2c7c0cfa0fda867a48ea29 contract=f21b3923
CODE-REVIEW: critical=0 high=0 head=b9aebd2403693d4e626cfa90a28aa3736dd0cdbf

WFA has the same EVALUATOR line with contract 5ed1fbe7. After the code review only documents changed here, plus the merges of `feat/dig-b4-sender` and `main` and the number in `MIN_CHECKS`.

## Live (2026-12-31)
| Step | Result |
|---|---|
| Just before | `COMPARISON PASS`: 2464 the same, 26 known, 0 unexplained. Members without a home 0; one row in `jc_platform_owners` (04:39:18 UTC) |
| Applied | `20261231130000 rmv_remove_member` 04:39:20 UTC, `20261231140000 wfa_home_waiting` 04:39:23 UTC, both first try |
| After | `COMPARISON PASS`: 2473 the same, 26 known, 0 unexplained. 110 migrations = 110 files; `jc_` functions callable signed in 212, anon 5; 20 cron jobs, 0 failed in the hour; `jc_health` ok; canary run 52902966241 success |
| Merged | #284 at 04:39:43 UTC (`4bac871e`), after the green full run on `51032a67` |
| commons.ae | The 6 changed app files equal `main`, 04:40 UTC |
