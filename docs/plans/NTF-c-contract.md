# NTF-c — contract
Status: draft 2026-12-28 (Claude; intent check round 1: FIX, revised below, to be checked again). Built in round A, beside the install icons
Plan: lane NTF-c, 2026-12-28. Last of three parts: NTF-a Courts + Pets (live); NTF-b Marketplace + Borrow (live); NTF-c Cats, home, admins.

Zeeshan's words, 2026-12-26: "we need to make sure all modules have all the appropriate notifications ... I think notifications is incomplete"; "all need to be there for launch"; "We just need to make sure we are clear in the notifications and digest section what we send out and when". 2026-12-28: "start round A".

Checked against the kinds in the repo's migrations: all eight below are missing, and each has data to work from. Seven are the ones the roadmap lists; Unusual Pets moderation is extra. Two need something small in the app: Cats has no list of what is due at the vet, and App Health can't be opened by a link.

## The eight notifications
"Cats programme" = Cats coordinators, Cats volunteers and community admins. "Coordinators" = Cats coordinators and community admins. A cat's "carers" = the lead, feeders and backups of its usual station who still have a Cats role.

| Section | Notification | Goes to | When | On the phone (EN) | On the phone (AR) | A tap opens | What stops repeats |
|---|---|---|---|---|---|---|---|
| Your home | Someone joined your home | Everyone already in that home, not the person who joined | 5 minutes after they accept an invite, or an admin approves them | "Your home": "Someone joined your home on Commons. Tap to see who." | «منزلك»: «انضم شخص إلى منزلك على كومنز. اضغط لمعرفة من هو.» | My Home → Household | People who join within the 5 minutes arrive as one |
| Cats | New cat report | Cats programme, not whoever sent the report | 5 minutes after a neighbour reports a cat | "Cats": "New cat report. Tap to open the reports." | «القطط»: «بلاغ جديد عن قطة. اضغط لفتح البلاغات.» | Cats → Reports | At most one an hour each; later reports join the next |
| Cats | Vet due | Coordinators, for every cat; carers, for their own station's cats | 09:00, a week before the date in the vet log, and again on the day | "Cats": "A vet date is coming up. Tap to see which cats." On the day: "A vet date is today. Tap to see which cats." | «القطط»: «اقترب موعد بيطري. اضغط لمعرفة القطط.» وفي اليوم نفسه: «هناك موعد بيطري اليوم. اضغط لمعرفة القطط.» | Coordinators: Cats → Cats, with a new Vet Due group on top. Carers: the cat's page, which links to any others of theirs that are due | One notification a morning each, however many cats; if some are due today and some in a week, it says today. Each date is sent twice at most |
| Cats | Road incident | Cats programme, not whoever logged it | 5 minutes after it is logged, if it happened in the last 48 hours | "Cats": "A road incident was logged. Tap to see it." | «القطط»: «سُجّل حادث طريق. اضغط لعرضه.» | Cats → Activity, showing incidents | At most one an hour each; later ones join the next |
| Organizer Tools | A home's pin needs checking | Community admins, not whoever set the pin | 5 minutes after a pin is flagged: far from the community, or on top of another home's | "Organizer Tools": "A home's pin looks wrong. Tap to check it." | «أدوات المنظمين»: «دبوس أحد المنازل يبدو غير صحيح. اضغط للتحقق منه.» | Organizer Tools → App Health | Once per home until its notice is resolved; at most one an hour each |
| Organizer Tools | Someone left a home | Community admins, not the person who left or the admin who removed them | 5 minutes after | "Organizer Tools": "Someone left a home. Tap to see what to do." | «أدوات المنظمين»: «غادر شخص أحد المنازل. اضغط لمعرفة المطلوب.» | Organizer Tools → App Health | Once per home until its notice is resolved; at most one an hour each |
| Organizer Tools | Reports spiking | Community admins | 5 minutes after the 5th report on Marketplace or Borrow listings within an hour. One person counts once per listing; reports already dealt with don't count | "Organizer Tools": "Several reports about listings came in within an hour. Tap to check." | «أدوات المنظمين»: «وصلت عدة بلاغات عن إعلانات خلال ساعة. اضغط للتحقق.» | Marketplace → Reports | At most once in 24 hours each |
| Organizer Tools | Unusual Pets moderation | Community admins | The morning after 24 hours with 10 or more pets removed or restored, or 20 or more sightings hidden or shown again | "Organizer Tools": "A lot of Pets moderation in the last day. Tap to check." | «أدوات المنظمين»: «إشراف كثير على الحيوانات الأليفة خلال اليوم الماضي. اضغط للتحقق.» | Organizer Tools → App Health | Once until its notice is resolved |

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Each of the eight (someone joined your home, new cat report, vet due, road incident, a home's pin needs checking, someone left a home, reports spiking, unusual Pets moderation) is queued for exactly the people, at the time, in the table above, and nobody else | New SQL slice `s83`: one case for every trigger in the "When" column and one per person left out, for each kind. Vet due: a coordinator, and a lead, a feeder and a backup of the cat's station. Reports spiking: 4 in an hour sends nothing, the 5th does; 5 spread over more than an hour, or the same person reporting one listing again, do not. Ran: `s83` "row 1", P01 to P29. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 2 | Only people entitled to see a thing are told about it. A resident, a volunteer who isn't on that cat's station (for Vet due), an organizer of another section, an admin of another community, or someone whose role, or place on the station, ended after it was queued gets nothing. The server refuses anyone switching on a kind their role doesn't allow; a coordinator and a volunteer can each switch on the three Cats kinds, a community admin all of them | Same slice, by role, at queuing, at sending and at saving the choice. Ran: `s83` "row 2", P30 to P39. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 3 | Nobody gets one with that kind off, without a device, with Cats off (Cats kinds), or with Marketplace and Borrow both off (Reports spiking). The other home and Organizer Tools kinds work whichever sections are on | Same slice. Ran: `s83` "row 3", P40 to P45. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 4 | What stopped being true is never sent: a report closed, an incident hidden, a vet date already dealt with or its entry hidden, a cat adopted, moved away, missing or dead, a pin corrected, a notice resolved, every one of the reports behind a spike dealt with, the new member gone again, or the reader no longer in that home | Same slice: change it after queuing, then claim. Ran: `s83` "row 4", P50 to P62. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 5 | Repeats stop as the last column says, and nothing is lost by it: a second report within the hour arrives when the hour is up. The vet job run twice sends once. A second spike within 24 hours sends nothing; one after that does. Nothing between 22:00 and 07:00 | Same slice. Ran: `s83` "row 5", P63 to P72. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 6 | A failure while queuing never stops anyone joining or leaving a home, setting a pin, sending a cat report, reporting a listing, logging a vet visit or an incident, and shows in App Health under the right section's name | Same slice: force the failure, check the save and the notice; `admin-health.spec.js` for the name. Ran: `s83` "row 6", P73 to P76; `admin-health.spec.js` "a notification that couldn't be queued names its section, whichever kind it is" (CI `e2e`) |  |
| 7 | The phone text matches the table in English and Arabic, and never holds a person's name, a home, a cat's name, a place or a note | `tests/push/push.test.mjs`: exact text for each kind, and the data the sender receives contains none of those. Ran: `push.test.mjs` "the last eight kinds, exact text and address, EN and AR; never a name, a home, a place or a note": 18 of 18 tests pass | Pass |
| 8 | A tap opens the screen in the table, also after signing in first. For Vet due, a coordinator lands on the Vet Due group and a carer on the cat's page, which shows the date; with several cats due, that page links to the carer's others. Someone whose role has ended sees the ordinary page, not the item | `push.test.mjs` for the address; `push.spec.js` opens each, Vet due as a coordinator and as a volunteer with one cat and with several. Ran: `push.test.mjs`, same test; `push.spec.js` "NTF-c: the tap opens its screen", "after signing in first", "the tap when the role has ended" and "the App Health link for a former community admin" (CI `e2e`, `e2e-webkit`) |  |
| 9 | Cats → Cats shows coordinators a Vet Due group: every cat with a date in the next 7 days or overdue, with that date. It goes when a later visit covers it. Volunteers, carers included, and residents don't see the group; the programme sees a cat's date on its own page. The group, the page and the notification use one rule, so they never disagree | Slice `s83` for the rule; `cats.spec.js`, EN and AR. Ran: `s83` "row 9", V01 to V12; `cats.spec.js` "NTF-c: Vet Due above the cats for coordinators only", "no vet date in the next week" and "hiding or showing a vet entry" (CI `e2e`) |  |
| 10 | My Home → App → Notifications shows three more groups that behave like today's: Your Home for everyone, Cats (three kinds) only for the Cats programme, Organizer Tools (four kinds) only for community admins. Every kind has its name and, under it, the line below; every line is true | `push-groups.spec.js` and `push.spec.js`, by role, EN and AR, Chromium and WebKit; the slice compares the times with the database's. Ran: `push-groups.spec.js` "Your Home for everyone, Cats for its programme, Organizer Tools for community admins", by role, EN and AR; `push.spec.js` (CI `e2e`, `e2e-webkit`) |  |
| 11 | Everyone who already has notifications on gets the kinds they are entitled to switched on and keeps every earlier choice; someone who switched everything off stays off. Someone given a role later gets that role's kinds switched on then, by the same rule | Slice `s83`; probes before and after the migration (`tests/sql/probes/ntfc_prefs_*.sql`). Ran: `s83` "row 11", P84 to P93; the probe passed. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 12 | Older app versions are unaffected: a page open from before keeps working, saving on it keeps the new kinds, and no function's signature changes | Slice `s83`: save with the old list of kinds through both save functions; grants test unchanged. Ran: `s83` "row 12", P88 and P89. In the rehearsal of 2026-12-29: PASS, 4,615 checks | Pass |
| 13 | The 18 earlier notifications and Send Me a Test work as before | The whole SQL suite, `tests/push` and the push specs pass. Ran: In the rehearsal of 2026-12-29: PASS, 4,615 checks; `tests/push` 18 of 18; push specs in CI `e2e`, `e2e-webkit` |  |
| 14 | Help lists the eight in English and Arabic, named as the switches are: Notifications, My Home, Cats, Marketplace, Organizer Tools. The Privacy Policy is read against this change, line by line, and is true as it stands or corrected | Help and legal specs; pictures looked at; the reading recorded in `docs/qa/`. Ran: `hlp-help.spec.js` and the legal specs (CI `e2e`); `docs/qa/ntf-c/help-en.jpg`, `help-ar.jpg`; the reading is in `docs/qa/ntf-c-review-2026-12-28.md` |  |
| 15 | The migration passes a rehearsal on the copy, with its rollback, and nothing in this lane touches live | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS`, with at least 4,424 checks plus the new ones. Ran 2026-12-29 at `567d4459`: `REHEARSAL PASS`, 4,615 checks, with the probe before and after; comparison before the apply: PASS, 0 unexplained | Pass |
| 16 | The Notifications screen and the Vet Due group look like the app's own | Side by side with the screens below, EN and AR, 320 and 375 px. Looked at: the picture sheets in `docs/qa/ntf-c/`, listed in the review | Pass |
| 17 | Post-merge: on Zeeshan's phone, in e2e, a cat report sent by another account arrives and opens Reports | Zeeshan's check | |

## What the screen says
| Notification | Line under its name (EN) | AR |
|---|---|---|
| Someone joined your home · «انضم شخص إلى منزلك» | About 5 minutes after they join. | بعد انضمامه بنحو 5 دقائق. |
| New cat report · «بلاغ جديد عن قطة» | About 5 minutes after a neighbour reports a cat. At most one an hour: later reports arrive together. | بعد نحو 5 دقائق من إرسال أحد الجيران بلاغاً عن قطة. إشعار واحد في الساعة على الأكثر، والبلاغات اللاحقة تصل معاً. |
| Vet due · «موعد بيطري» | At about 09:00, a week before a date in the vet log and again on the day. Coordinators: every cat. Volunteers: cats at the stations you are on. | نحو الساعة 09:00، قبل أسبوع من الموعد المسجّل في السجل البيطري، ومرة أخرى في اليوم نفسه. للمنسّقين: كل القطط. للمتطوعين: قطط المحطات المسندة إليك. |
| Road incident · «حادث طريق» | About 5 minutes after someone logs one from the last 48 hours. At most one an hour. | بعد نحو 5 دقائق من تسجيل حادث وقع خلال آخر 48 ساعة. إشعار واحد في الساعة على الأكثر. |
| A home's pin needs checking · «دبوس منزل يحتاج إلى تحقق» | About 5 minutes after a pin is flagged. Not again for the same home until its notice is resolved. At most one an hour. | بعد نحو 5 دقائق من ظهور تنبيه على دبوس. ولا يتكرر للمنزل نفسه حتى يُغلق تنبيهه. إشعار واحد في الساعة على الأكثر. |
| Someone left a home · «غادر شخص أحد المنازل» | About 5 minutes after. Not again for the same home until its notice is resolved. At most one an hour. | بعد المغادرة بنحو 5 دقائق. ولا يتكرر للمنزل نفسه حتى يُغلق تنبيهه. إشعار واحد في الساعة على الأكثر. |
| Reports spiking · «بلاغات كثيرة» | About 5 minutes after the 5th report about listings within an hour. At most once in 24 hours. | بعد نحو 5 دقائق من البلاغ الخامس عن إعلانات خلال ساعة. مرة واحدة كل 24 ساعة على الأكثر. |
| Unusual Pets moderation · «إشراف غير معتاد على الحيوانات الأليفة» | The morning after 10 or more pets are removed or restored, or 20 or more sightings are hidden or shown again, in 24 hours. Not again until its notice is resolved. | في الصباح التالي لإزالة أو استعادة 10 حيوانات أو أكثر، أو إخفاء أو إظهار 20 مشاهدة أو أكثر، خلال 24 ساعة. ولا يتكرر حتى يُغلق تنبيهه. |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Queue, sender, quiet hours, failure notice, list of kinds | NTF-a, NTF-b (`20261226130000`, `20261227120000`) | REUSE: eight more rows |
| 09:00 reminders | `push_market_scan` | REUSE the shape: its own job, exact dates |
| Pin flagged, left a home, moderation | `jc_admin_notices`, already written by the app | REUSE: a new trigger on new notices; the Events one is untouched |
| Reports on listings | `jc_market_reports`, one per person per listing (`jc_market_report`); Marketplace → Reports | REUSE: a trigger counts them; the screen is unchanged |
| A cat's carers | `jc_cat_station_people` (lead, feeder, backup), through the cat's usual station | REUSE |
| Who is an organizer | `push_is_events_admin` | EXTEND: the same check for any role |
| Vet dates | Cat page: latest entry per vaccine (`jc_cat_json`) | EXTEND: one shared rule, also for dates without a vaccine |
| Vet Due group, coordinators only | The Missing group above the cat list; the roadmap's "due this week" list for coordinators | REUSE its layout |
| Switches and groups | `JC_PUSH_MODULES`, `commons/assets/push.js` | REUSE: three more groups, two not tied to a section |

Screens to match: Notifications → itself today. Vet Due → the Missing group in Cats. A cat's page → itself today. App Health → unchanged.
Help pages: Notifications, My Home, Cats, Marketplace, Organizer Tools. Privacy Policy: no change expected, since nothing new is kept (queued notifications: 7 days, already listed).
Migration: `20261228150000`. Cost: none.

Decided (Claude): Reports spiking counts reports on listings (`jc_market_reports`, Marketplace and Borrow together): residents flagging a problem that an admin has to judge. 5 in an hour is the 2026-12-19 mockup's number. A listing is hidden after reports from three homes and can't be reported again, so a spike will nearly always involve more than one listing. Three other kinds of report don't count:
- "Out of treats" reports (`jc_entry_reports`): normal on an event night, already shown to the home concerned, and nothing for an admin to do.
- Reports on places (`jc_place_reports`): news about opening and closing, not complaints, and no screen sends or shows them yet. Look again when CMP-c and CMP-d are built.
- Cat reports (`jc_stray_reports`): each one already notifies the Cats programme.

Decided (Claude): Unusual Pets moderation stays as an extra kind. It is about what organizers do, not what residents report, and App Health already detects it.
Decided (Claude): Vet due goes to the lead, feeders and backups alike, because Commons has no rota that says who is on duty. A cat with no usual station, or an archived one, notifies the coordinators only.
Decided (Claude): road incidents go to the Cats programme only, not to residents. Residents see place, day and outcome on the map, and nobody needs a phone alert about a hurt cat they can't help.
Decided (Claude): incidents older than 48 hours are logged silently, so catching up on old records buzzes nobody.
Decided (Claude): the person who sent the invite is told too: it confirms that the right person used it.
Decided (Claude): a vet date counts until a later visit for that cat repeats the same vaccine or, without a vaccine, the same kind of treatment.
Decided (Claude): overdue vet dates stay in the Vet Due group but send nothing more.
Decided (Claude): one change, database and app together, sender first, as in NTF-a.

## Main risks
| Risk | Answer |
|---|---|
| A resident learns of something only the programme or admins may see | Role checked at saving, queuing and sending, and the station too for carers (row 2) |
| One person sets off Reports spiking alone, by reporting five listings | Accepted: five reports in an hour from one person is also worth a look; 24 hours before the next |
| Many homes set pins on launch day and flood the admins | One an hour at most |
| Rewriting the live sender's claim step or the cat list breaks them | Start from the live versions; row 13 and the Cats specs |
| The vet job stops unnoticed | Failures go to App Health, as the other jobs' do |
