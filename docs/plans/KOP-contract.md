# KOP — contract
Status: agreed 2026-12-29 (Claude; intent check)
Plan: in session, 2026-12-29. Zeeshan: "Kinds of Events accordion should be open by default..."

Replaces, for one point only, row 5 of `RB3-c-contract.md` (Kinds of Events starts as one closed line while an event is planned).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On the Events list with an event planned, Kinds of Events is open when the page is opened: all six kinds show without a tap, its arrow points up, and it is open again on the next visit even if it was closed before. English and Arabic | The kinds list test in `evl.spec.js`, changed to expect it open, then closed and reloaded. Fails on today's code | Pass: 81 of 81 in `evl` + `fbr`, both engines; the kinds list test fails 4 of 4 on the old code |
| 2 | It is still an accordion: a tap or the Enter key closes it and opens it again, and the arrow turns each time | The same test | Pass: same test (tap, Enter twice, arrow each time) |
| 3 | What is around it does not change: Request an Event stays above it, Past Events stays closed under it, a tap on a kind opens the request window with that kind picked, and with nothing planned the kinds show under their heading as before | The other tests in `evl.spec.js` and the event request tests in `fbr.spec.js`; the only edit is dropping the tap that used to open the section | Pass: same run |
| 4 | It looks right at 390 px, in English Light and Arabic Dark, beside the page as it was | Pictures looked at, saved in `docs/qa/kop/` | Pass: `docs/qa/kop/1-before-after.jpg`, looked at |
| 5 | Nothing else breaks | GitHub's `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline |  Pass: GitHub run 52542264285 on `4b4ede75`: `e2e` 2,531 passed, `e2e-webkit` 2,445 passed; `design-guard` green, baseline unchanged |
| 6 | The rule is written down: Kinds of Events starts open, Past Events and Earlier today start closed | `docs/design.md`, "Tap-to-open line" | Pass: `docs/design.md`, "Tap-to-open line" and the Kinds of Events row |

Decided (Claude): Past Events and Bookings' Earlier today stay closed at first: he named Kinds of Events only.
Decided (Claude): the choice is not remembered: "open by default" means on every visit.
Decided (Claude): the Help text stays true as it is ("lists the kinds of events that can be run here"), so nothing goes on the launch list.
