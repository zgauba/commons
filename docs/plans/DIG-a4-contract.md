# DIG-a4: contract: the morning run
Status: agreed 2026-12-29 (Claude; intent check)
Plan: `docs/plans/DIG-plan.md`, section 2a first; the outline in `docs/plans/DIG-a3-contract.md`. After DIG-a1, a2 and a3, all live. **Database only. It sends nothing, makes no outside call, has no timer, and the digest stays off in every community and held for everyone.** DIG-b builds the program that talks to Resend and calls what is made here.

Zeeshan's words:
- 2026-12-29, 22:27: "Go -- I'm going to bed so once the plan is written, keep going and execute... auto merge as needed", answering a briefing that proposed the DIG-a4 plan "for your approval". So this plan is written and then built without a stop.
- 2026-12-29: "Well shouldn't we randomly assign the day for the weekly to help spread things out?" Agreed as: each weekly reader has their own weekday, given evenly.
- 2026-12-29: "maybe we give people the option of a daily digest or a weekly digest".
- Standing: no digest email to anyone until he has seen it.

## Words used below
| Word | Means |
|---|---|
| Morning | 09:00 to 12:00 in the community's own time |
| Own day | The weekday a weekly reader was given |
| Run | One morning's work, from working out who is due until Resend is empty again |
| Due | Gets an email this morning if there is something to say |
| Let in | Has a place under the slow start. Someone in stays in, except as row 7 says |
| Emptied | Resend has confirmed that the reader's sections are gone from their contact, or the contact itself is |

## Done when
All proofs are in the new SQL slice `s88` on the rehearsal copy, unless another is named.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **It sends nothing and makes no outside call.** No function added or changed here makes a web call, reads the Vault or adds a job. After every case in `s88`, 0 rows were added to the web-call queue and 0 to the notification queue. Scheduled jobs: 18 before, 18 after. No Edge Function changes | `s88`: the bodies of those functions, both queues, the jobs; `git diff origin/main` shows nothing under `supabase/commons/functions/` | Pass: G01, G03 and G170; 18 jobs before and after in the fingerprint run; nothing changed under `supabase/commons/functions/` |
| 2 | **Both locks still hold.** After the migration the digest is off in every community and everyone is still held. While held, or with the switch off, no run starts, a run under way hands over nobody more, and the last check before sending says no. Nothing here lifts a hold or turns a switch on | `s88`: the switches and the open hold after the migration; a run started, then held, at each stage; the same with the switch | Pass: G04, G05, G31, G32, G43, G106 to G109, G184; the open hold after the migrations is `s87` F06 |
| 3 | **Every weekly reader gets their own weekday, spread evenly.** It is the weekday with the fewest weekly readers in all communities together; on a tie the soonest, counting from tomorrow. It is given when a Weekly address is confirmed, or when a confirmed Daily reader changes to Weekly in the app or by the email's link. A choice never confirmed takes no day. 70 readers one after another: 10 on each day. Two at once can't both take the same last place | `s88`: 70 readers; a tie; each of the three ways; unconfirmed; the lock is held before the count | Pass: G10 to G21; the lock before the count: G14, G15 |
| 4 | **The day stays** through Weekly, Daily, Weekly (while on Daily it isn't counted), a pause, a new address, other sections and another language. Off, then On gives a new day, because Off forgets everything | `s88`: each case | Pass: G22 to G27 |
| 5 | **Readers already confirmed for Weekly when this goes live get a day** in the order they confirmed, by the same rule | A data probe, `tests/sql/probes/diga4_days_before.sql` and `_after.sql`. Live has 0 readers today, checked again before the apply | Pass: both probe files, run with the whole suite |
| 6 | **Who is due:** digest on (confirmed, not paused, same address), switch on, let in. Daily: every morning. Weekly: on the own day. If that morning failed or never came, once more on the next morning, then not until the next own day; the own day stays. So weekly emails from one unbroken choice are at least 6 days apart. Nobody is due twice in one morning, also not after changing between Daily and Weekly | `s88`: each state; own day, the day after success, after failure, after no run at all, two days after; changed on the day itself | Pass: G40 to G47, G185, G186 |
| 7 | **Slow start:** at most 20 emails a morning, Daily and Weekly together, for the first 14 mornings on which an email went out; 40 for the next 7; 80 for the next 7; then no limit. Mornings without an email, held ones included, don't count. Readers are let in by the order they confirmed, each as soon as every morning they need has room (Daily needs all seven, Weekly one), and someone who doesn't fit yet doesn't stop the next who does. Off, a pause, or a change from Weekly to Daily gives the place up. Those who get a second try (row 6) come after everyone whose morning it is, and never push a morning over its limit | `s88`: 25 daily; 20 daily and one weekly; 140 weekly; one who doesn't fit followed by one who does; mornings 14, 15, 21, 22, 28 and 29; a morning without an email in between; off, a pause and Weekly to Daily each free the place; 20 due plus second tries | Pass: G50 to G63 |
| 8 | **A run starts** only in the morning, only if nobody is held, only once a day, and only when the last run is finished. Anything else gets the reason and changes nothing: too early, too late, held, already run, not finished, nobody due. Two calls at once start one run | `s88`: 08:59, 09:00, 11:59 and 12:00; each reason; the lock is held before the look | Pass: G30 to G39 |
| 9 | **Handing over a reader** gives the sender, for at most 50 readers a call: the address, Resend's id if there is one, Daily or Weekly, language, own day, the stop link's code, and the sections built at that moment. Whether the reader is still due is asked again in the same call. Nothing to say: no email, no failure. A digest that can't be built: that reader gets nothing this morning and is counted, the others go on, and the log holds no content and no address. The sections are never stored in Commons | `s88`: 51 due; nothing to say; a builder made to fail for one reader; turned off between start and hand-over; the columns of every table searched for a marker word from the content | Pass: G70 to G82, G180 |
| 10 | **The sender's answer for each reader** stores Resend's id with the time the address was read, taken a few seconds early from the database's clock. An address confirmed after that puts the contact on the list to delete. An id in an unexpected form, or a failure, means no email for that reader this morning. An answer about a reader who isn't in this run, or the same one twice, changes nothing. An answer that is malformed as a whole is refused (`BAD_RESULTS`) with nothing changed | `s88`: each answer | Pass: G83 to G93, G181, G183, G188, G189 |
| 11 | **The last check, just before sending:** held, the switch, the time (nothing starts after 12:00) and every reader again. It answers yes or no, and names each contact that must be taken out first: turned off, deleted, paused, another address, or changed between Daily and Weekly since. It says yes once: asked again, it never allows a second send. No: nobody gets anything, and the run goes on to emptying | `s88`: one case for each, a second ask, 12:00 | Pass: G100 to G110, G181, G184 |
| 12 | **What happened is recorded for Daily and Weekly apart:** sent, failed, or unknown. **Only a confirmed send moves a daily reader's "last email" moment**, to 5 minutes before their sections were built. So something saved in those minutes may appear twice: better twice than never. After a failure nothing moves and the next email catches up. **Unknown is never sent again:** a weekly reader counts as served, a daily one keeps the old moment | `s88`: each result; a parcel saved in the 5 minutes, during the run, and after a failure | Pass: G111 to G122, G185, G190 |
| 13 | **Resend is emptied before anything else happens.** After sending, or a no, the run lists every contact that may hold sections, those whose hand-over was never answered included. It is finished only when each one is confirmed emptied or gone. Until then no other run can start, on that day or any later one. A failure is offered again without end | `s88`: emptied, gone, failed; a hand-over never answered; the next morning with one left | Pass: G130 to G143, G181, G182, G187 |
| 14 | **Turned off or deleted during a run leaves no trace of the person** in the run, and their contact is on the list to delete. When a run finishes, its list of readers is deleted. What stays is numbers: per morning how many were sent, failed or had nothing to say, 12 months; per community and day how many were sent and failed, 90 days | `s88`: off and deleted at each stage; every table searched for the account's id and address after a finished run; 11 and 13 months | Pass: G150 to G154; all public tables searched |
| 15 | **Three bounces hold everyone only if they are also at least 3% of the emails sent in the same 30 days.** Two reports still hold, whatever the number sent. With nothing sent yet, three bounces hold, as today | `s88`: 3 of 100, 3 of 101; 2 reports of 1,000; `s87` passes unchanged | Pass: G160, G161; `s87` unchanged |
| 16 | **A run that is stuck reaches the owner's list:** one still not finished when a later morning asks for a new one makes one alarm, not one a day; it is over when the run finishes. Like DIG-a3's alarms it is only written down: DIG-b tells | `s88`: the next two mornings, then finished | Pass: G135 to G138, G141 |
| 17 | **The settings screen can show it:** `jc_digest_get` also gives a confirmed weekly reader's own day, and says when a reader is waiting for a place under the slow start. Everything else in its answer is as before | `s88`; `s85`'s checks of the answer pass unchanged | Pass: G17, G18, G20, G22, G52, G53, G62; `s85` |
| 18 | The server key can call exactly six new functions, for the sender: start, hand over, answers, last check, result, emptied. Members and visitors none. No API role can read or write the new tables, give a day or a place, or lift a hold. No signature or caller of an existing function changes | `s88`: rights on each function and table; `00_grants.test.sql` | Pass: G02, G05 to G09; `00_grants` green |
| 19 | **1,000 readers fit in a morning.** On the copy, with the data of DIG-a3's speed test and no limit: starting, handing over all 1,000, answers, last check, result and emptying take at most 90 seconds of database time together, and no single call over 7 seconds | A probe that prints the times, `tests/sql/probes/diga4_speed_before.sql` and `_after.sql`; not part of the suite. The numbers are written here | Pass: 4.8 s together, the slowest single call 0.2 s, 1,000 readers with something to say; two runs alike |
| 20 | Of the functions that exist today only `jc_digest_get`, `jc_digest_mail` and the daily clean-up may differ; 0 missing. Existing tables change only by what "Shape" names. All 87 earlier test files pass unchanged, except five checks. Four are exact lists that must name what is new: the count of digest functions (`s85` D03), who may call each (`s85` D28), who calls the content builder, nobody until now (`s86` E04), and the triggers in the database (`s60` E81). One more check allows the own day: that the email's link changes nothing but Daily or Weekly and the language (`s85` D55), since a first change to Weekly now also gives a day | A fingerprint of every function and the structure, before and after; the full suite; `git diff` of `s85`, `s86` and `s60` | Pass: 390 functions before, 403 after; changed only `jc_digest_get`, `jc_digest_mail`, `records_retention`; 0 missing; the five named checks are the only edits |
| 21 | The migration passes a rehearsal, and its undo script puts the database back | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 8,021 checks plus the new ones, and `MIN_CHECKS` is raised. The undo, run with readers, days, an open and a finished run in place: the structure is the same as before, line for line | Pass: rehearsal of 2026-12-29 (8,350 checks, `REHEARSAL PASS`), `MIN_CHECKS` 8,350; undo with readers, days and runs in place: 2,275 lines before and after, no difference |
| 22 | Database, security and code reviews are saved in `docs/qa/` with 0 critical and 0 high open | The review file | Pass: `docs/qa/dig-a4-review-2026-12-29.md`: database, security and code, 0 critical, 0 high, 0 medium open |
| 23 | `LAUNCH-legal-help.md` lists what is new for the Privacy Policy and Help: the own day, the moment of the last daily email, the place in the slow start; that a reader may wait for a place. No page itself changes | The file; `git diff origin/main` shows nothing under `commons/` | Pass: P3 and H1; nothing changed under `commons/` |
| 24 | Post-merge: live matches the repo; the switch is off in every community; one open hold; no run, reader or contact stored; still 18 scheduled jobs | `compare_live.sh` PASS before (with `--without`) and after; a read-only count on live | Pass at the apply, 2026-12-29: `COMPARISON PASS` before (2,272 items) and after (2,338), 0 unexplained; both switches off, 1 open hold, 0 runs, readers, contacts and settings; 18 jobs. The merge changes nothing on live |

Screens to match: no screen changes.

## A run, step by step
| Step | Who | What |
|---|---|---|
| Start | sender asks | Row 8. The slow start lets readers in, then those due are written on the run's list |
| Hand over | sender, 50 at a time | Commons builds each digest and gives it; the sender puts it on the reader's contact; answers come back |
| Last check | sender asks once | Row 11 |
| Send | sender | Outside Commons |
| Result | sender | Row 12 |
| Empty | sender | Row 13, then the list is deleted and the run is finished |

## Shape
| Piece | Holds or does |
|---|---|
| `jc_digest_prefs`, new columns | `weekly_day` (0 is Sunday); the date of the last own day dealt with; the moment of the last daily email; since when let in, and for Daily or Weekly |
| `jc_digest_runs` | Per morning: date, time zone, stage, times, numbers. No people. 12 months |
| `jc_digest_run_readers` | The open run's list: reader, Resend's id, stage, when built. No content, no address. Deleted when the run finishes |
| A trigger on `jc_digest_prefs` | Gives the own day, whichever way someone becomes a confirmed weekly reader |
| `jc_digest_counts` | Two more kinds: sent, failed |
| `jc_digest_alarms` | One more kind: a run that is stuck |
| Six functions for the server key | Start, hand over, answers, last check, result, emptied |
| `jc_digest_get`, `jc_digest_mail`, `records_retention` | The own day and "waiting"; the 3%; finished runs after 12 months |

Migration `<version>_diga4_digest_run.sql`, slice `s88`. Cost: none.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Is the digest on; what it says; who is held; storing a contact | `digest_state` (DIG-a1), `digest_content` (DIG-a2), `digest_held`, `digest_contact_save` (DIG-a3) | REUSE, unchanged |
| Work handed to an outside program in small lots, answers reported back | `jc_push_claim` / `jc_push_done`; `jc_digest_contacts_due` / `_done` | REUSE the shape and `BAD_RESULTS` |
| One lock before counting | `digest_hold` | REUSE the pattern, with its own lock |
| Numbers per community and day | `digest_count`, `jc_digest_counts` | EXTEND |
| A trigger that keeps a rule whichever function writes | `jc_events_digest_opened` (DIG-a2) | REUSE the pattern |
| Speed probe | `diga3_speed_*` | REUSE its data |
| A run with stages, a weekday, a slow start | None found (`grep -rnE "digest_run\|weekly_day\|let_in" supabase/`) | NEW |

## Main risks
| Risk | Answer |
|---|---|
| Someone gets another reader's sections | Address, contact and sections come from one row in one call; an answer only counts for a reader in this run (rows 9, 10); the marker test of DIG-a2 covers what a digest may say |
| Yesterday's sections go out today | Nothing starts until every contact is confirmed empty (row 13) |
| The same email twice | One yes per run, one run a day, unknown is never sent again (rows 8, 11, 12) |
| It silently stops for good because one contact can't be emptied | An alarm (row 16). **Until DIG-b tells the owner, nobody is told**; nothing is sent before that either |
| Someone who turned it off gets one more | Asked at every step, the last just before sending (row 11). What Resend does with a reader removed while it is sending is still open, for DIG-b |
| Replacing three live functions breaks them | Start from the live versions; rows 15, 17, 20 |
| The slow start keeps someone waiting without knowing | The settings screen can say so (row 17); DIG-c shows it |

## Decided (Claude)
- Decided (Claude): Off, then On can bring two weekly emails less than 6 days apart. Preventing it means remembering people who turned it off, and "Off forgets everything" is the stronger promise. The reader asked for it both times.
- Decided (Claude): the slow start counts mornings on which an email went out, not calendar weeks. The aim is a reputation, and quiet or held mornings build none.
- Decided (Claude): Weekly to Daily gives the place up when a limit is on, because Daily needs seven places. They keep their rank by when they confirmed. The alternative, going over the limit, defeats it.
- Decided (Claude): "unknown" counts as sent for a weekly reader. One missed email is better than two; the daily rule "better twice than never" is about a line that appears again, not a second email.
- Decided (Claude): one contract, not two: who is due, the slow start and the run read the same rows, and apart neither could be tested end to end.
- Decided (Claude): how many Broadcasts a morning needs (Daily and Weekly, English and Arabic, with 3 segments on the free plan) is DIG-b's. The result can be given for one language or for both.

## Left for DIG-b, besides the list in `DIG-a3-contract.md`
| What |
|---|
| The timer and the sender. Deletions and hand-overs never at the same time, and the weekly full list only between runs |
| "Not found" at hand-over: make a new contact and give its id |
| A hand-over never answered, for a reader Commons has no id for: get the full list from Resend first, so the stranger is found and deleted, then confirm that reader emptied |
| Give each Broadcast the run's number in its name, so that after a crash the sender can ask Resend whether it went out, before it reports "unknown" |
| App Health: a run that never starts. The alarm in row 16 needs someone to ask for a run |
