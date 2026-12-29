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
