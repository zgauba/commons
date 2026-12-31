# CMP-c: contract: Report Status and Drop a Pin
Status: draft 2026-12-31, waiting for the intent check and for Zeeshan's answers to the plan's questions 1 and 2.
Plan: `docs/plans/CMP-plan.md`, section 4 for the database. Two pull requests: **c1** the database (tier: full rigor), then
**c2** the app (tier: screen logic). c2 needs CMP-b merged and c1 live, and goes live only after row 15.

Zeeshan's words (`ROADMAP.md`, CMP):
- 2026-12-20: "I think we need a Report Status or something like that where residents can report a place closed, temporarily closed, never opened, wrong place, or wrong pin...."
- 2026-12-29: "All places should be reportable by residents... if it's marked open on the app but isn't in reality, the residents should be able to report it... and vice versa for places not open yet"
- 2026-12-29: "I do not agree with one report per place every 30 days ... we should not have that type of limit"
- 2026-12-20, question box: "2 homes (Recommended)", "Never from age (Recommended)". 2026-12-21, two "It's open" on a Coming soon place: "Yes for CMP"

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **(c1) No 30-day limit; the latest answer counts.** A home can report the same place again at once. Its new status answer replaces its earlier one; a "wrong details" or "wrong pin" report replaces only its own earlier one of that sort. One home sending "It's open" ten times, or switching back and forth, never changes a place's status | Slice `s97`: repeat at once, replace, ten times, back and forth. `s71`'s 30-day checks are changed to the new rule, each named in the review | |
| 2 | **(c1) Two homes change a status, both ways.** Two "It's open" → Open, from Not confirmed, Coming soon and Closed for now. Two "Temporarily closed" → Closed for now and Places to Check. Two "Not open yet" on an Open place → Not confirmed and Places to Check; on any other place nothing changes. "Closed for good" and "Never opened" go to Places to Check and change nothing | `s97` for the new choice and the replaced answers; `s71` for the rest | |
| 3 | **(c1) Courts can be reported like any place**, before anyone has reported them and after, through `jc_court_report`. The answer to residents holds the court's status and counts, with name and pin from Bookings: renaming or moving the court there shows at once. A court of another community, an unpublished one, or any court while Bookings is off: refused, and not listed | `s97`, one case each | |
| 4 | **(c1) Admins.** Places to Check lists courts and "Not open yet" items. Keep, reopen and dismiss work on the new kind; "use the new pin" on a court moves its pin in Bookings; `jc_admin_court_status_set` sets Open, Not confirmed or Closed for now. A court can't be edited, removed or imported as a place. Only Community admins can do any of this, and each write adds one log line | `s97`, one case per action and per refused role | |
| 5 | **(c1) Nothing private leaks.** The residents' answer has exactly the agreed keys, for a place and for a court: never a home, a person, source or evidence. Reports still have no column for a person | `s97` exact key list and column list; `00_grants` (signed out: nothing callable) | |
| 6 | **(c1) No live signature changes**, and pages from before keep working: `again_on` is still a key. `records_retention` and every Bookings function are unchanged | `compare_live.sh` before and after: only the objects in the plan's section 4 differ | |
| 7 | **(c1) Rehearsed on the copy, never on live.** The whole suite passes with more checks than before; the undo file works on the copy; database and security reviews have no open Critical or High | `rehearse.sh`, `compare_live.sh`, `docs/qa/cmp-c1-review-<date>.md`. Post-merge: `compare_live.sh` after the apply | |
| 8 | **(c2) Report Status is on every place:** pinned or not, any status, courts and walk-on courts too, in the popup and on the Places tab. The window lists It's Open · Temporarily Closed · Closed for Good · Never Opened, or Isn't Here · Wrong Details · Pin in the Wrong Spot, each with a line on what happens next; "Not Open Yet" is there only on a place marked Open. Nothing is chosen at first, and Send Report waits for a choice | `community.spec.js`, new test "report status": a loop over the choices, checking what is sent for a place and for a court | |
| 9 | **(c2) Wrong details** takes an optional note (200 characters at most). **Pin in the wrong spot** and **Drop a Pin** (on a place without one) open the shared pin picker; the place's pin doesn't move, and the screen says an organizer checks it | Same test | |
| 10 | **(c2) After sending**, the window says thanks and what happened: opened, closed, not confirmed, one more home needed, or an organizer checks. No "again in 30 days" anywhere. A refusal is said in plain words and keeps what was typed: daily stop with its date, no connection, place gone. No home yet: the way to add one, and nothing is sent. A double tap sends once | Same test: one case per outcome and refusal | |
| 11 | **(c2) Cards show counts and dates, never who**, for example "1 home says it's open · 12 Mar". An Open place not checked for 6 months shows "Last checked" and "Still open?", which opens the window; its status doesn't change | New test "counts and still open"; `s71` "no change from age" | |
| 12 | **(c2) A court shown as Closed for now can still be booked**: its card keeps Book This Court and says that bookings stay open unless an organizer closes them | One case in the test of row 8 | |
| 13 | **(c2) Small phones, Arabic, light and dark:** at 320, 360 and 393 px the window fits or scrolls, and Send Report can be reached; every choice is a word, never colour alone | Rows added to `theme-screens.js` for the window and its outcome | |
| 14 | **The rest is as CMP-b left it** | `community.spec.js`, `courts.spec.js`; GitHub's `e2e` and `e2e-webkit` green | |
| 15 | **(c2) Zeeshan has seen the pictures and accepted them before it goes live:** the window beside the parcel window, a place, a court, Drop a Pin, each outcome; light and dark, English and Arabic, 390 and 320 px, long names | Sheets in `docs/qa/cmp/`; his typed word or pick, quoted in the review (HUMAN) | |
| 16 | **Help, Privacy and Terms:** no page edited; lines are in `LAUNCH-legal-help.md` (P4, H2) | The diff has nothing under `commons/help/` or `commons/legal/` | |
| 17 | **No real place** in the repository | Read through the diff, recorded in the review; `secret-scan` green | |
| 18 | Post-merge (c2): commons.ae serves the new files | The changed files match the merge | |

## Decided (Claude)
- Decided (Claude): "Not Open Yet" and its effect. ROADMAP marks it as proposed; the need is his ("if it's marked open on the app but isn't in reality").
- Decided (Claude): the five status answers replace one another; details and pin reports stand apart.
- Decided (Claude): replaced reports are marked, not deleted, or the daily stop could be passed by repeating.
- Decided (Claude): a report never stops bookings: two homes must not cancel neighbours' bookings.
- **Open, his to answer:** the stop at 20 a day (row 10 is built with it kept, the recommendation), and who handles a court's reports (row 4 is written for Community admins, the recommendation).
