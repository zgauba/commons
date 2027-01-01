# CVP — contract: a flagged problem reaches the coordinators, and a vet visit updates the cat
Status: agreed 2027-01-01 (Claude; intent check)
Plan: /plan-change in session, 2027-01-01. Database, sender and app.

What Zeeshan was asked, 2027-01-01: "Shall I start on the two Cats gaps, with the requirements check alongside? I recommend yes. I'd begin with the plan: who gets the alert, and which vet details update the cat's record." His answer: "the rest of the stuff that's still outstanding, see what we can do in parallel and let's complete it." The gaps, from `ROADMAP.md`: "flagging a problem on a visit notifies nobody; logging a vet visit doesn't update the cat's own record."

## The notification
| Goes to | When | On the phone (EN) | On the phone (AR) | A tap opens | What stops repeats |
|---|---|---|---|---|---|
| Cats coordinators and community admins, not the person who logged it | 5 minutes after a feeding visit is saved with "Flag a problem" | "Cats": "A problem was flagged on a feeding visit. Tap to see it." | «القطط»: «أُبلغ عن مشكلة في زيارة إطعام. اضغط لعرضها.» | Cats → Activity → Problems | At most one an hour; later ones wait and arrive as one |

In My Home → App → Notifications, under Cats, last: "Problem flagged on a visit" · «مشكلة في زيارة إطعام». Line under it: "About 5 minutes after someone flags a problem on a feeding visit. At most one an hour." · «بعد نحو 5 دقائق من الإبلاغ عن مشكلة في زيارة إطعام. إشعار واحد في الساعة على الأكثر.»

## What a vet visit changes on each cat in it
| Ticked under "What was done" | The cat's record |
|---|---|
| Sterilisation | Sterilised = Yes. Its source becomes the clinic's name, if one was given |
| Microchip | Microchip = Chipped. The number stays empty for the coordinator to add |
| Anything else | Nothing (vaccines already show from the vet log) |

A record that already says Yes or Chipped keeps its source and number. Ear tip, TNVR stage and status never change by themselves: the saved message asks the coordinator to check them.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A visit saved with a flagged problem queues one notification, due in 5 minutes, for every Cats coordinator and community admin with the kind on and a device. Not for: the person who logged it, volunteers, residents, Events or Pets organizers, another community, someone with the kind off or without a device. A visit without a problem queues nothing | New SQL slice, through the app's own save function. `s104` C01-C06 and C07. **Ran** in the rehearsal, 10,289 checks | Pass |
| 2 | At most one an hour for each person: a second problem 10 minutes after one was sent goes once the hour is up. Two within the 5 minutes arrive as one. Nothing between 22:00 and 07:00 | New SQL slice. `s104` C07-C10. **Ran** | Pass |
| 3 | Not sent if, before sending, the visit was hidden, the person lost the role, or Cats was switched off. A failure while queuing never stops the visit being saved, and leaves a notice in App Health | New SQL slice: change it after queuing, then claim; force the failure. `s104` C11-C16. **Ran** | Pass |
| 4 | The phone text and address are exactly those above, English and Arabic, with no name, cat, station or problem text in them | `tests/push/push.test.mjs`, exact text. `tests/push/push.test.mjs`. **Ran:** 31 of 31 | Pass |
| 5 | A tap opens Activity with Problems chosen, also after signing in first | `push.spec.js`, the tap loops; `home.spec.js`, the allowed return addresses. `push.spec.js`, `home.spec.js`. **Ran:** passed; again in `e2e` | Pass |
| 6 | Notifications shows the switch, name and line above to coordinators and community admins, and not to volunteers. Coordinators and admins who have notifications on get it switched on; every other choice stays as it was; someone with everything off stays off | `push-groups.spec.js`, EN and AR; new SQL slice; data probe before and after the migration. `push-groups.spec.js` (EN, AR, and a coordinator who became a volunteer); `s104` C17-C19; probe `tests/sql/probes/cvp_prefs_*.sql`. **Ran:** passed | Pass |
| 7 | Saving a vet visit changes every cat in it exactly as the table above says, for one cat and for several; an existing Yes or Chipped keeps its source and number | New SQL slice. `s104` C20-C27. **Ran** | Pass |
| 8 | Before saving, ticking Sterilisation or Microchip shows a line saying what will change on the cats' records. After saving, the cat's page shows the new values without a reload, and the message asks to check ear tip, TNVR stage and status | `cats.spec.js`, EN and AR. `cats.spec.js` "CVP", EN and AR, ticked and unticked. **Ran:** passed | Pass |
| 9 | Hiding a vet visit logged by mistake puts back what that visit changed on each cat, unless someone has changed that field since or another visible visit says the same. Showing it again applies it again | New SQL slice. `s104` C30-C43, merged records too. **Ran** | Pass |
| 10 | The vet form and the Notifications screen look like themselves with one line and one row more | Side by side with today's screens, 375 px, EN and AR, in `docs/qa/cvp/`. `docs/qa/cvp/vet-*.png`, `notif-*.png`: today and new side by side. **Looked at** | Pass |
| 11 | The how-to pages no longer say that problems notify nobody or that the vet log doesn't change the record: the default pages and Jubail's and e2e's own, EN and AR. Only those sentences change, and a page a coordinator has edited is left alone and reported | Read-only query of the pages before and after; texts stay out of this repo. **Ran** 2027-01-01, `jc_cat_protocols` against `jc_cat_howto_defaults`: before, 12 of 12 pages equal to the default (none edited by a coordinator), 5 of 6 titles with a false sentence; after, 12 of 12 equal to the new default, 0 with one. 5 titles changed, EN and AR | Pass |
| 12 | The earlier notifications, the vet log, visits, and pages left open from before work as they did | The whole SQL suite; `tests/push`; GitHub's `e2e` and `e2e-webkit` on this PR. SQL suite 10,289 checks; `tests/push` 31; `e2e` and `e2e-webkit` green on `dffa4a05` | Pass |
| 13 | The migration passes a rehearsal on the copy, and its rollback puts the replaced functions and choices back | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 10,247 checks plus the new ones; the rollback run on the copy. `REHEARSAL PASS`, 10,289 checks (10,247 + 42). Rollback run on the same copy: functions, grants, triggers, columns, constraints, kinds and choices equal to a snapshot from before | Pass |
| 14 | Post-merge: live matches the repo, the sender is the reviewed version, and commons.ae serves the new files | `compare_live.sh` PASS, the sender read back, the files fetched | |
| 15 | My Home → App has Email Digest as a row of its own, right after Notifications, for everyone whose community has the digest; it is no longer inside Notifications. Back from it returns to the App list. Without a digest there is no row, and its address opens the App list. The sign-up step names the new place, EN and AR | `digest-settings.spec.js`; side by side with today's App list, 375 px, EN and AR, `docs/qa/cvp/app-*.png`. **Ran:** 109 passed with `push-groups` and `app-tab`; pictures looked at | Pass |

Re-agreed 2027-01-01 (self): #15: added, nothing else changed. Zeeshan asked for it while this was being built ("have email digest shown at the same level as notifications in the sub-menu"); tighter.
Re-agreed 2027-01-01 (self): #9: proved for records merged into the cat as well, after the database review; tighter.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Queue, gap, quiet hours, failure notice | `push_fan`, `push_cats_trg`, `push_still_true` (NTF-c) | EXTEND: one more kind |
| Opening a list from a link | `/cats/?tab=log&kind=incident` (NTF-c) | EXTEND: `kind=problem` |
| Switch, name, line | `JC_PUSH_MODULES`, `strings/wp.js` | EXTEND: one more row, coordinators only |
| A log entry changing the cat | A coordinator's Killed incident marks the cat Deceased (IM-3) | Same idea |

Screens to match: Log activity → Vet visit, Notifications, and My Home → App (#15) → themselves today.
Help pages: listed in `LAUNCH-legal-help.md`, Help unchanged until launch. Privacy Policy: nothing new about people is kept.
Cost: none. Order: sender, database, app.

Decided (Claude): coordinators and community admins, not volunteers: reading what volunteers flag is the coordinators' job in the how-to pages.
Decided (Claude): sterilisation and microchip only: they are facts the visit proves. Ear tip, TNVR stage and status depend on what happened next.
Decided (Claude): no catch-up for old visits: checked live 2027-01-01, every cat with a sterilisation visit already says Yes, and no visit has a microchip.
Decided (Claude): one pull request, not two: both parts change the Cats database rules and the same how-to pages, and one rehearsal and one live change are safer than two.

## Main risks
| Risk | Answer |
|---|---|
| A wrong tick marks a cat as sterilised, so it is never trapped | The line before saving (row 8) and the undo when hidden (row 9) |
| Switching the kind on turns back on something a person switched off | Adds this one kind only (row 6, with a probe) |
| A replaced function loses an earlier fix | Start from the newest live body; whole suite (row 12) |
| The database sends the kind before the sender knows it | Sender first |
