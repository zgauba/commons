# CTG: contract: four gaps from the cat team's list
Status: agreed 2027-01-01 (Claude; intent check)
Plan: /plan-change in session, 2027-01-01. Zeeshan, asked whether to build all four before launch: "build all 4."

The four, as put to Zeeshan:
1. A flagged problem can't be marked as solved, so that list only grows.
2. The trap, neuter and return (TNVR) stage is overwritten at each step, with no dates kept.
3. There's no note on a cat that only the team can read.
4. The vet form says "Next dose due" even when nothing was vaccinated.

## What changes
| Gap | New |
|---|---|
| 1 | On a visit with a flagged problem, a coordinator or community admin taps **Mark as Solved**. The entry then says "Solved", the day and who. **Not Solved** puts it back. The **Problems** list shows only unsolved ones; **Show Solved** under it lists the solved ones, and **Show Unsolved** goes back. Everywhere else (All, a station's or a cat's list) the visit stays, with its mark |
| 2 | Each change of the TNVR stage, its date or its place is kept as a dated line. The cat's page shows them under "TNVR history", newest first, to the cat team |
| 3 | A field "Team note" on the cat's form, 500 characters, coordinators write it, the whole cat team reads it on the cat's page. Residents never get it. A merged record's note shows on the cat it was merged into |
| 4 | The date is called "Next dose due" only when Vaccination is ticked, else "Next vet visit due"; a logged visit without a vaccine says "next vet visit due ⟨date⟩" |

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A coordinator and a community admin can mark a visit's problem as solved and take that back; a volunteer, a resident, an Events organizer and another community's coordinator are refused, also for a visit without a problem. Doing it twice changes nothing, and the first day and name stay | New SQL slice, through the app's functions. **Ran:** `s105` T01–T06 | Pass |
| 2 | The Problems list has unsolved problems only; the solved list has solved ones only; a hidden visit is in neither for a volunteer who didn't log it. All, station and cat lists still hold both. Pages of 50 still follow each other without a gap or a repeat | New SQL slice. **Ran:** `s105` T07–T10: 230 problems, three pages each way | Pass |
| 3 | A problem solved before its notification goes out isn't sent | New SQL slice: solve after queuing, then claim. **Ran:** `s105` T11, solved and not solved | Pass |
| 4 | On the page: the button for coordinators only, the "Solved" line with day and name, the entry leaves the Problems list without a reload, Show Solved / Show Unsolved switch between the two, each with its own "nothing here" sentence, EN and AR | `cats.spec.js`, EN and AR. **Ran:** `cats.spec.js` "CTG row 4", EN and AR, and the volunteer's | Pass |
| 5 | A new cat with a stage, and each later change of stage, date or place, adds one line with its day and place; saving the form without touching them adds none. Cats that have a stage today get that one as their first line, with the date they already have | New SQL slice; data probe before and after the migration. **Ran:** `s105` T12–T16; `probes/ctg_tnvr_before.sql` + `_after.sql`; live: 35 cats with a stage, 35 lines | Pass |
| 6 | The cat's page lists those lines newest first to coordinators and volunteers, those of merged records too. A cat with no lines shows no heading | New SQL slice; `cats.spec.js`, EN and AR. **Ran:** `s105` T17, T18; `cats.spec.js` "CTG rows 6 and 8", EN and AR | Pass |
| 7 | A coordinator writes, changes and clears the team note; 500 characters are saved and 501 refused. A volunteer reads it and can't write it. No function a resident can call returns the note, a TNVR line or who solved a problem | New SQL slice: every resident function's answer searched for a marker text. **Ran:** `s105` T19–T24: every function a resident, an Events organizer or a signed-out visitor can call | Pass |
| 8 | The team note is on the cat's page for the cat team, with a merged record's note under it, and on the form with a line that says who reads it and not to write names, phone or villa numbers | `cats.spec.js`, EN and AR. **Ran:** `cats.spec.js` "CTG rows 6 and 8", "CTG row 8", EN and AR | Pass |
| 9 | The vet form's date label follows Vaccination as it is ticked and unticked, without losing a typed date; a logged visit without a vaccine says "next vet visit due" or "overdue since", one with a vaccine reads as today | `cats.spec.js`, EN and AR. **Ran:** `cats.spec.js` "CTG row 9", EN and AR | Pass |
| 10 | The cat's page, the cat's form, the vet form and Activity look like themselves with the additions above | Side by side with today's screens, 375 px, EN and AR, in `docs/qa/ctg/`. **Ran:** `docs/qa/ctg/{cat,form,log,problems,vet}-{en,ar}.png` | Pass |
| 11 | A page left open from before still saves a cat without wiping the team note, and still lists and logs visits | New SQL slice: a save without the new field; the whole SQL suite. **Ran:** `s105` T25; the whole suite | Pass |
| 12 | The earlier Cats functions, notifications and the vet log work as they did | The whole SQL suite; GitHub's `e2e` and `e2e-webkit` on this PR. **Ran** 2027-01-01: 10,324 checks passed on the copy; `e2e` and `e2e-webkit` green on `b465a37d` (run 53157247273) | Pass |
| 13 | The migration passes a rehearsal on the copy, and its rollback puts the structure and the replaced functions back | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 10,289 checks plus the new ones; the rollback run on the copy, compared with a snapshot from before. **Ran:** REHEARSAL PASS, 10,324 checks; rollback equal to the snapshot from before | Pass |
| 14 | The how-to pages say how to mark a problem as solved, and nothing in them is made untrue by this change, in the default pages and in Jubail's and e2e's own, EN and AR; a page a coordinator has edited is left alone and reported | Read-only query before and after; texts stay out of this repo. **Ran** 2027-01-01, `jc_cat_protocols` against `jc_cat_howto_defaults`: before, 12 of 12 pages equal to the default (none edited by a coordinator); after, 12 of 12 equal to the new default, which equals the reviewed text. 3 titles changed, EN and AR, one line each: solved problems, the TNVR history, the team note | Pass |
| 15 | Post-merge: live matches the repo and commons.ae serves the new files | `compare_live.sh` PASS, the files fetched | |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Solved mark and its undo | `jc_cat_log_hide` and its Hide / Show Again button (`log.js`) | Same pattern, a function of its own (that one's signature is live) |
| TNVR lines | `jc_cat_status_log`, written by `jc_cat_save`; the "History" list on the cat's page | EXTEND: the same list piece, a table beside it |
| Team note | `access_notes` on a station: team only; the story field on the form | Same form piece, `txtHtml` |
| Switching the list | Activity's chips (`jcChipsHtml`) | DEPART: a button under the list, not an eighth chip: the row is already two lines on a phone |

Screens to match: Activity, the cat's page, the cat's form and the vet form → themselves today.
Help pages: listed in `LAUNCH-legal-help.md`, unchanged until launch.
Cost: none. Order: database, app.

Decided (Claude): coordinators mark as solved, not volunteers: following up flagged problems is their job in the how-to pages.
Decided (Claude): a mark, not a case with an owner and a due date: those are the welfare cases listed for after launch.
Decided (Claude): volunteers read the team note: they are the ones at the station. What only coordinators may see (chip number) keeps its own field.
Decided (Claude): older TNVR steps can't be brought back, they were never kept; only today's stage becomes a first line.
Decided (Claude): one pull request: all four change the same Cats functions and screens.

## Main risks
| Risk | Answer |
|---|---|
| The note reaches residents | Row 7, every resident function searched |
| An old open page wipes the note by saving the whole form | Row 11: only a field that is sent is changed |
| A solved problem looks deleted | Row 4: Show Solved, and it stays in every other list |
| A replaced function loses an earlier fix | Start from the newest live body; whole suite (row 12) |
