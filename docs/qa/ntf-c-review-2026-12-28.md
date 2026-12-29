# NTF-c review: Cats, Your Home and Organizer Tools notifications (2026-12-28)
Contract: `docs/plans/NTF-c-contract.md`. This file holds the Privacy Policy reading (contract row 14) and the pictures (row 16).
The database and security reviews of `726931c2` are recorded first, with what was done. The database reviewer looks again at the result. The code review of `62b1607a` follows them.

## Database review, round 1
DB-REVIEW: critical=0 high=1 head=726931c2a839de09b56e1bffdd6cc262c44662c6

0 critical, 1 high, 1 medium, 7 low.

| Finding | Severity | Disposition |
|---|---|---|
| H1: someone given several roles in one go didn't get all their notifications switched on (community + cats: no Cats ones; both Cats roles: none), because each role was taken as already covered by the other | High | Fixed: the check runs once for the whole save, for both role tables, and works from the choices as they stand when written. s83 P90 to P92 |
| M1: the sender read the vet log for every notification of every kind | Medium | Fixed: only for "Vet due". Re-timed on the copy, same data before and after (50 test notifications, 600 vet visits): 525 ms → 11 ms. That is our own data set, so not comparable with the reviewer's 363 ms and 137 ms |
| L1: "at most one an hour" could break with a third event while the first was being sent | Low | Fixed: when a kind has a gap, a waiting row never moves earlier. s83 P65b |
| L2: two reports at the same moment could both count 4, and the 5th went unseen | Low | Fixed: counted one at a time per community. s83 P29g, and tried with two sessions at once on the copy: nothing queued before, one now |
| L3: a role by a code that has since changed counted as a role still held | Low | Fixed: one list of the roles someone holds now (`jc_private.push_roles`), used for both checks. s83 P93 |
| L4: a role removed and given again switches its notifications back on | Low | Accepted: it is a role given later (contract row 11) |
| L5: if the whole hour from 09:00 is missed, that day's vet notification isn't sent later | Low | Accepted: same as NTF-b's return reminders. The Vet Due group still shows the date |
| L6: a statement timeout inside a trigger can cancel the save | Low | Accepted: small now that M1 is fixed |
| L7: no index for counting reports | Low | Accepted: small table |

## Security review, round 1
SECURITY-REVIEW: critical=0 high=0 head=726931c2a839de09b56e1bffdd6cc262c44662c6

0 critical, 0 high, 2 low.

| Finding | Severity | Disposition |
|---|---|---|
| L1: leaving and rejoining a home again and again notifies the others each time | Low | Accepted: it takes someone already inside that home of up to 4, and changing it would alter the agreed wording |
| L2: one resident can set off "Reports spiking" alone | Low | Accepted: already in the contract's Main risks |

Test data corrected in the same round: `cats.spec.js` gave a missing cat a vet date, which the server never sends (contract row 4: nothing for a missing cat; row 9: the group and the notification use one rule). The missing cat now has none, and the Vet Due pictures were retaken.

## Code review, round 1
CODE-REVIEW: critical=0 high=0 head=62b1607aa06391c458aee6f744fa186cb8c7c23d

0 critical, 0 high, 2 medium, 4 low.

| Finding | Severity | Disposition |
|---|---|---|
| M1: with Marketplace and Borrow both off the server never sends "Reports spiking", but its switch still showed, and Help said Organizer Tools don't depend on sections | Medium | Fixed: the switch shows only while one of the two is on, and the stored choice is kept when another switch or the heading is saved. Help says so, EN and AR. `push-groups.spec.js` "Reports spiking shows only while Marketplace or Borrow is on…" |
| M2: after a coordinator hid or showed a vet entry, the Vet Due group and the cat's page kept the old date until a reload | Medium | Fixed: the register is read again, as after adding a visit. The Activity list keeps its place and focus. `cats.spec.js` "hiding or showing a vet entry updates Vet Due…" |
| L1: Help said a later role's notifications are switched on, without saying one of the person's devices must have notifications on | Low | Fixed, EN and AR |
| L2: no test for someone who is no longer a community admin but still has another role and opens the App Health link | Low | Test added: `push.spec.js` "the App Health link for a former community admin who still runs Events…". The code was right |
| L3: the shared-changes document had a wrong count (16 for 15) and called its commit the last one | Low | Corrected |
| L4: 38 pictures, 5.9 MB | Low | Condensed to 6 sheets, about 1 MB in total |

Each new test was run against `62b1607a` and failed there; the L2 one against a copy without the community check, as the code already had it.

## Privacy Policy, read line by line against this change (EN and AR, version 1.1, last updated 28 December 2026)
Result: true as it stands, nothing corrected.

What the change keeps: the switches someone turned on (as before), and a row per queued notification: whose account, which kind and the times. The row doesn't say which cat, home, report or notice it was about. For a volunteer's vet notification the address it opens carries the cat's id, inside the encrypted message. No new kind of personal data, no new table, no new company.

| Section | Line it could touch | Reading |
|---|---|---|
| 2 The short version | Neighbours see your home, not your name | True. The phone text holds no name, home, cat, place or note (`tests/push/push.test.mjs`) |
| 3 Your account | "Your settings (… notification choices)" | True: the new switches are more of the same choices. Someone given a role later gets that role's switches turned on, inside the same setting |
| 3 Your home | "Notices to community admins about a home: a household left, a pin was flagged as wrong. So an admin can follow up" | True: these notices already exist. The notification only says one is waiting |
| 3 Pets, Cats, Marketplace | What a report holds, and why | True: a report is only counted, or announced without its content |
| 3 Notifications | Push address, keys, language, last seen: "To send you the notifications you chose. Up to 5 devices" | True, unchanged |
| 3 Activity and counts | Date only | True, not touched |
| 4 Legal basis | Notifications rest on consent, withdrawn by turning them off | True: nothing is sent without a device turned on, and someone who switched everything off stays off (`s83`) |
| 5 Who sees what: your household | "Your name, …" | True: "Someone joined your home" goes to that household only, and My Home already shows them who |
| 5 Organizers | Cats volunteers see open reports without the home or number; Marketplace admins see who reported | True: volunteers get "New cat report" and open the same list. "Reports spiking" goes to community admins and names nobody |
| 5 Other volunteers | "Your name. Never your contact details" | True, not touched |
| 6 Who handles your data | Apple, Google, Mozilla, Microsoft: that a message was sent, when, its size; encrypted | True, the same sender |
| 8 How long | "Queued notifications: 7 days"; devices; "Notices, once resolved: 12 months" | True: the new kinds use the same queue and its clean-up |
| 9 If you leave | Settings, devices and place in the household go straight away | True: queued rows go with the account. The admins hear that someone left a home, not who |
| 11 Security | Every request goes through a function that checks who you are | True: the role is checked at saving, at queuing and at sending |

## Pictures looked at (`docs/qa/ntf-c/`, sample data, EN and AR; the screens at 320 and 375 px, Help at 375)
| Sheet | Matches | Looked at |
|---|---|---|
| `notifications-community-admin.jpg`, `notifications-volunteer-resident.jpg` | The earlier groups in the same picture | Same cards, switches and spacing |
| `vet-due.jpg` | The Missing group directly above it | Same heading and wide card, one added line with the date |
| `cat-page-app-health.jpg`: cat page | The page's own Health rows | One more row; a volunteer's other due cats are the page's usual cat buttons |
| `cat-page-app-health.jpg`: App Health | Unchanged screen, opened by the link | The notice carries its section's name |
| `help-en.jpg`, `help-ar.jpg`: the sections this change edits | The pages' own bullets | The eight listed under the names the switches have, and the two lines corrected after the code review |

One wording fix came out of looking: a card's line now starts "Overdue since …", with a capital.
In these pictures some bottom-bar and button labels still take two lines: that is today's app, fixed by `fix/one-line-buttons`, which merges first.

## Database review, round 2 (database-reviewer, on 62b1607a)
All five fixes hold; nothing new to change. Checked with the reviewer's own probes on the copy: several roles given at once, a second to fourth event during a send, a rotated code, and the rollback. The sender's step on the reviewer's own data went from 363 to 10 ms. Lock order read, no cycle found. Two reports at the same moment were tried only by the builder (two sessions on the copy).

DB-REVIEW: critical=0 high=0 head=62b1607aa06391c458aee6f744fa186cb8c7c23d

## Code review after moving onto the one-line buttons and the install icons
0 critical, 0 high, 0 medium, 2 low. Commit ids named above are from before the move.
| Finding | Done |
|---|---|
| The shared-changes document named a commit id that the move changed | Fixed: it names the commit by its title |
| A coordinator who hides a vet entry, goes straight to the Cats tab and starts typing in the search box can lose the keyboard once, when the list arrives. The typed text is kept | Left: it lasts one request, and nothing is lost |

## Final code review, 2026-12-29 (code-reviewer, whole diff at `0964149f`, then the fixes at `567d4459`)
0 critical, 0 high, 1 medium, 1 low open at `567d4459`.
| Finding | Severity | Disposition |
|---|---|---|
| The sender tests were counted as 19; they are 18 | Low | Fixed |
| Two copies of the rule for who is an organizer | Low | Fixed: `push_is_events_admin` calls `push_has_role`; the rollback puts the old body back |
| `log.js` repeated the steps of `openCat` | Low | Fixed |
| Someone whose role by code had lapsed when the migration runs, and who enters the code again, gets no new kinds switched on | Low | Accepted: live has 1 role by code and 0 lapsed (read 2026-12-29) |
| `ca_vd_past` beside `ca_vt_due_past`; `wp_mod_home` beside `claim_title` | Low | Accepted, reviewer agrees: another place in the line and other Arabic agreement; two different headings |
| `logVetReload` beside `incRegReload`; `cat_on_station` beside the list in `jc_cat_programme` | Low | Accepted, reviewer agrees: other screens and no message; sharing the second would replace one more live function |
| The rehearsal in the contract was from before the role-rule change | Medium | Run again on `567d4459`: `REHEARSAL PASS`, 4,615 checks, with the probe before and after |

## Database review, round 3 (database-reviewer, 2026-12-29, on `567d4459`)
0 critical, 0 high, 0 medium, 1 low. The new `push_is_events_admin` gave the same answer as the old body in all 148 cases tried on the copy (named and code roles, idle 59 to 61 days, a changed or missing code, other community, nulls). Privileges and settings unchanged. The rollback brings back every earlier function exactly. Cost: about 0.07 ms a call.
| Finding | Severity | Disposition |
|---|---|---|
| The headers of the migration and the rollback left out the fourth replaced function | Low | Fixed, comments only |

DB-REVIEW: critical=0 high=0 head=567d4459a5c9ef013cc01964538439569a469471

## Last look and GitHub, 2026-12-29
- Code review at `1c46a1c2`: 0 open findings; only comments changed since `567d4459`. The four accepted repeats stand, with the reviewer's agreement.
- Rehearsal at `1c46a1c2`: `REHEARSAL PASS`, 4,615 checks, with the probe before and after.
- GitHub at `567d4459` (run 52449268287): every check passes, both full browser suites included.

## Evaluator — NTF-c, round 1 (final), 2026-12-29, HEAD 8d64be84, contract 83d4f28a
Repo: /Users/zeegauba/code/commons/.claude/worktrees/ntfc

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Eight kinds queued for exactly the right people, at the right time | FAIL | `the agreed proof is incomplete`. The agreed Proof is "New SQL slice `s83`: one case for every trigger in the 'When' column". `s83` has no case for "20 or more sightings hidden or shown again" (Unusual Pets moderation). P29e/P29f only use `pet_archive` / `pet_restore`, and the word "sighting" does not appear in the file. **This is a gap in the proof; I found no fault in the behaviour.** All other P01–P29 cases are there and passed in my rehearsal. My own probe on the copy: 19 sightings queued nothing, the 20th queued both community admins and nobody else, at once. `s31` SA09c separately covers 20 hides → notice |
| 2 | Only entitled people, at queuing, sending and saving | PASS | My `rehearse.sh` run: `REHEARSAL PASS`, 4,615 checks, 83 test files. I read `s83` P30–P37: ended role, ended station place, archived station, and 7 kinds × 5 roles at saving |
| 3 | Kind off, no device, or section off → nothing | PASS | Same run; `s83` P40–P45c read |
| 4 | What stopped being true is never sent | PASS | Same run; `s83` P50–P62 cover every item in the Check |
| 5 | Repeats, 24 hours, quiet hours | PASS | Same run; `s83` P63–P72. P72 leaves `home_member` out of quiet hours. My own probe: queued at 23:xx, it waits for 07:00 |
| 6 | A queuing failure never stops a save and shows under the right section | PASS | `s83` P73–P76 in the same run. `admin-health.spec.js`, run here at HEAD: "names its section, whichever kind it is" passes in EN and AR |
| 7 | Phone text matches the table, no private details | PASS | `node --test push.test.mjs`: 18 pass, 0 fail, incl. "the last eight kinds, exact text and address, EN and AR…". It compares whole payloads, and the strings match the contract table. `s83` P15 checks the vet item. My probe checked what the sender receives for six other kinds: no name, home, place or note |
| 8 | A tap opens its screen, also after sign-in or an ended role | PASS | `push.spec.js` run here at HEAD, Chromium and WebKit, all green. 16 "the tap opens its screen" tests (8 cases, signed in and signed out), 6 "role has ended", 1 former community admin |
| 9 | Vet Due group, coordinators only, one shared rule | PASS | `s83` V01–V13 in the rehearsal. `cats.spec.js` run here: 125 passed, incl. 4 roles × EN/AR, "no vet date in the next week", "hiding or showing a vet entry" |
| 10 | Three more groups, by role, with the agreed lines | PASS | `push-groups.spec.js` and `push.spec.js` run here, Chromium and WebKit: 5 roles × EN/AR, and all 26 names and lines word for word. `s83` checks the 5-minute, 1-hour, 24-hour, 48-hour and 09:00 times |
| 11 | Switched on for people with notifications on; roles given later | PASS | `s83` P84–P93, and the named `ntfc_prefs_*` probe: "probe: 1 checks passed" |
| 12 | Older app versions unaffected, no signature changes | PASS | `s83` P88 and P89. The grants test is unchanged and green. The migration only uses `create or replace` on existing functions |
| 13 | The 18 earlier notifications and Send Me a Test still work | PASS | Whole SQL suite passed (4,615). `tests/push`: CI check `push-tests` at 8d64be84 (run 52452003984) shows 18 pass, 0 fail, 0 skipped. Push specs green here on both engines. Edits to older tests only add the new kinds; I found none weakened |
| 14 | Help lists the eight; Privacy Policy read | PASS | `hlp-help`, `leg-pages`, `hlp-links`, `hlf-help` and `cns-consent` specs green here. I opened `docs/qa/ntf-c/help-en.jpg` and `help-ar.jpg` (the builder's pictures): all eight are named on the five pages. The line-by-line reading is in `docs/qa/ntf-c-review-2026-12-28.md`. I checked its main claims against `commons/legal/content-privacy.js`, and they hold |
| 15 | Rehearsal passes, with rollback; live untouched | PASS | The named rehearsal: `REHEARSAL PASS`, 4,615 checks (at least 4,424 required). It doesn't run the rollback, so I did, on the copy: every function, grant, trigger, scheduled job, kind and earlier choice came back. The 6 differences listed are 3 functions shown with and without `public.`, caused by the test shim's search path. Live: nothing in the branch applies anything to live. I did not read live, so this rests on the branch and the copy only |
| 16 | Notifications and Vet Due look like the app's own | PASS | My own pictures, EN and AR, 320 and 375 px, in `/private/tmp/claude-501/s/452658202413/scratchpad/shots/` (`ev-notif-*.png`, `vet-due-*.png`). The new groups use the same cards, switches and spacing as the earlier groups in the same picture. Vet Due has the Missing group's heading and wide card, plus one date line, without the red border |
| 17 | Post-merge: a cat report arrives on Zeeshan's phone | DEFERRED | Needs the live sender and his phone after merge |

PASS 15 · FAIL 1 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → NOT READY

**For row 1 to pass:** `s83` holds a passing case for the "20 or more sightings hidden or shown again" trigger, as the agreed Proof says.

Contract: all 16 Check cells changed since `fdc18c87` are word for word the same, and every Proof cell only had text added after it. Intent check: a PASS is recorded for `9bac3e9b`, the contract as added, repo `zgauba/commons`.

**The browser suites did not run on HEAD.**
- At 8d64be84 all five `e2e` / `e2e-webkit` shards are green because they inherited run 52449268287, which tested `567d4459`. No browser test ran on HEAD itself.
- Two files outside `docs/` changed since `567d4459`: the migration and its rollback, comments only.
- I did not use that run for any row. The contract names spec files, so I ran those files here at HEAD.

Proofs run (each once unless noted):
- `tests/sql/rehearse.sh` with the `ntfc_prefs` probes and the NTF-c migration: PASS.
- My own extra probe on the copy: 3 runs. The first two stopped on mistakes in my probe file (a village key, then a wrong expected count). The third reached the rollback comparison. All three end in `REHEARSAL FAIL` because of my probe; the suite's four parts passed each time.
- `node --test push.test.mjs`: 18 passed.
- Chromium: `push`, `push-groups`, `admin-health`, `hlp-help`, `leg-pages`: 242 passed.
- Chromium: `cats`: 125 passed.
- WebKit: `push`, `push-groups`: 104 passed.
- Chromium: `hlp-links`, `hlf-help`, `cns-consent`, `ahs-signup`, `home`: 121 passed.
- My own screenshot spec, kept outside the repo: 4 passed. Its first start failed on a server path in my config, before any test ran.

After my runs, another session's Playwright run was active in the `rb3b` worktree (its server started 09:03:36). I left it alone. The repo is unchanged.

CI checks read: `push-tests` (run 52452003984, 18 pass, 0 fail) · `Commons e2e` run 52452003961 (inherited, 0 tests) · `Commons e2e` run 52449268287 at `567d4459` (Chromium 2 × 1241 passed, WebKit 3 × 799 passed; read only, not used as proof)
Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: NOT READY head=8d64be841620a9787b53b73746b71886b12ffe5c contract=83d4f28a

**Round 1, row 1: fixed.** `s83` gained P29h (19 sightings hidden or shown again: nothing) and P29i (the 20th: both community admins, at once). Rehearsal with the probe before and after: `REHEARSAL PASS`, 4,617 checks. Test file only; no app or database code changed.

## Evaluator — NTF-c, round 2 (final), 2026-12-29, HEAD 0de0ae7e, contract 130bd87d
Repo: /Users/zeegauba/code/commons/.claude/worktrees/ntfc

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Eight kinds queued for exactly the right people, at the right time | PASS | My `rehearse.sh` run at HEAD: `REHEARSAL PASS`, 4,617 checks, 83 test files. I read `s83` P01–P29i. The round 1 gap is closed: P29h (19 sightings hidden or shown again: nothing) and P29i (the 20th: both community admins and nobody else, at once). The action names in the test are the ones the app's own functions log |
| 2 | Only entitled people, at queuing, sending and saving | PASS | Same run. `s83` P30–P37 read: role ended, station place ended, archived station, 7 kinds × 5 roles at saving |
| 3 | Kind off, no device or section off → nothing | PASS | Same run. `s83` P40–P45c read |
| 4 | What stopped being true is never sent | PASS | Same run. `s83` P50–P62 cover every item in the Check |
| 5 | Repeats, 24 hours, quiet hours | PASS | Same run. `s83` P63–P72 read. P72 has no `home_member` case; that kind goes through the same `push_fan` / `push_due_at` step as the six it does test (code read) |
| 6 | A queuing failure never stops a save and shows under the right section | PASS | `s83` P73–P76 in the same run. `admin-health.spec.js` run here: "names its section, whichever kind it is" passes in EN and AR |
| 7 | Phone text matches the table, no private details | PASS | `node --test push.test.mjs`: 18 pass, 0 fail, incl. "the last eight kinds, exact text and address, EN and AR…". It compares the whole payload while names, homes, places and notes are fed in. `s83` P15 checks exactly what the sender receives for Vet due |
| 8 | A tap opens its screen, also after sign-in or an ended role | PASS | Same `push.test.mjs` run for the addresses. `push.spec.js` run here on Chromium and WebKit, green: 16 "the tap opens its screen" tests (8 cases, signed in and signed out), 6 "role has ended", 1 former community admin |
| 9 | Vet Due group, coordinators only, one shared rule | PASS | `s83` V01–V13 in the rehearsal. `cats.spec.js` run here, green: 4 roles × EN/AR, "no vet date in the next week", "hiding or showing a vet entry" |
| 10 | Three more groups, by role, with the agreed lines | PASS | `push-groups.spec.js` and `push.spec.js` run here on Chromium and WebKit, green: 5 roles × EN/AR, and all 26 names and lines word for word. `s83` checks the times |
| 11 | Switched on for people with notifications on; roles given later | PASS | `s83` P84–P93 read. The `ntfc_prefs_*` probe ran around the migration: "probe: 1 checks passed" |
| 12 | Older app versions unaffected, no signature changes | PASS | `s83` P88 and P89. The grants test is untouched and green. Existing functions are only replaced with `create or replace` |
| 13 | The 18 earlier notifications and Send Me a Test still work | PASS | Whole SQL suite: 4,617 checks passed. `tests/push`: CI check `push-tests` on HEAD (run 52453826899) shows 18 pass, 0 fail, 0 skipped. Push specs green here on both engines. Edits to older tests only add the new kinds, groups and triggers; none weakened |
| 14 | Help lists the eight; Privacy Policy read | PASS | `hlp-help`, `leg-pages`, `hlp-links`, `hlf-help` and `cns-consent` specs green here. I opened `docs/qa/ntf-c/help-en.jpg` and `help-ar.jpg` (the builder's pictures) and read the Help diff: all eight are named on the five pages. The line-by-line reading is in `docs/qa/ntf-c-review-2026-12-28.md`; its notification, notice and retention lines match `commons/legal/content-privacy.js` |
| 15 | Rehearsal passes, with rollback; live untouched | PASS | `REHEARSAL PASS`, 4,617 checks (at least 4,424 required). The script doesn't run the rollback, so I did, on the copy: `origin/main` compared with `origin/main` + migration + rollback. The two structure listings (2,141 lines each: functions, triggers, rights, scheduled jobs) are identical. Nothing in the branch applies anything to live. I did not read live, so this rests on the branch and the copy only |
| 16 | Notifications and Vet Due look like the app's own | PASS | My own pictures, EN and AR, 320 and 375 px: `sheet-en.png`, `sheet-ar.png`, `sheetv-en.png` and `sheetv-ar.png` in `/private/tmp/claude-501/s/452658202413/scratchpad/r2shots/`. The new groups have the same cards, switches and spacing as the earlier ones beside them. Vet Due uses the Missing group's heading and wide card, plus a date line, without the red border. The bottom bar across some pictures comes from full-page capture |
| 17 | Post-merge: a cat report arrives on Zeeshan's phone | DEFERRED | Needs the live sender and his phone after merge |

PASS 16 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → READY

**Contract:** all 17 Check cells are word for word the same as in `fdc18c87`. Proof cells only had text added after the agreed wording, and no row was removed.

**Intent check:** a PASS is recorded for `9bac3e9b` (the contract as added), repo `zgauba/commons`.

**No browser test ran on GitHub for HEAD.**
- The `e2e` and `e2e-webkit` checks in run 52453826887 are green because they inherited an earlier result. The run that did test, 52449268287, was on `567d4459`.
- Since then the only changes outside `docs/` are comments in the migration and its rollback, and the new `s83` cases.
- I used neither run as proof. The contract names spec files, so I ran those files here at HEAD.

Proofs run (each once, one at a time):
- `tests/sql/rehearse.sh` with the `ntfc_prefs` probes and the NTF-c migration: PASS
- Structure listing on the copy, without and with migration + rollback: identical
- `node --test push.test.mjs`: 18 passed
- Chromium `push`, `push-groups`, `admin-health`, `cats`, `hlp-help`, `leg-pages`: 367 passed
- WebKit `push`, `push-groups`: 104 passed
- Chromium `hlp-links`, `hlf-help`, `cns-consent`, `ahs-signup`, `home`: 121 passed
- My screenshot spec, kept outside the repo: 4 passed

The repo is unchanged (`git status` clean), and the PR head is the same commit I judged.

CI checks read: `push-tests` (run 52453826899, 18 pass, 0 fail) · `Commons e2e` run 52453826887 (inherited, 0 tests, not used as proof)
Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: READY head=0de0ae7ea9653e54b18677d1a6e38ad1415a2945 contract=130bd87d

## Code review of the added test, 2026-12-29 (code-reviewer, `1c46a1c2..0de0ae7e`)
No findings. P29h and P29i fail if the sightings threshold or either action name is wrong, and the cleanups hide no later case.

## Live, 2026-12-29
| Step | Result |
|---|---|
| Sender | Before: live was `main`, byte for byte. Deployed `jc-push-send` version 6, `verify_jwt` off as before; read back, it is this branch byte for byte. A call without the header answers 403 |
| Comparison before | PASS, 2,137 the same, 26 known differences, 0 unexplained |
| Migration `20261228150000` | Applied once, first try, history row present |
| Comparison after | PASS, 2,161 the same, 26 known differences, 0 unexplained |
| Kinds | 19 rows before, 27 after |
| People with notifications on | 1 before and after; kinds switched on 18, then 26. Queue unchanged at 17 |
| Scheduled job | `jc-push-cats`, every 15 minutes, active |
| Supabase's security advisor | No errors; none of its 5 notices names a function this migration replaces |

## Merge evidence
TIER: 3
EVALUATOR: READY head=0de0ae7ea9653e54b18677d1a6e38ad1415a2945 contract=130bd87d
CODE-REVIEW: critical=0 high=0 head=0de0ae7ea9653e54b18677d1a6e38ad1415a2945
