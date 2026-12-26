# BNO — contract

Status: agreed 2026-12-26 (Claude; tier 1, no intent check)
Plan: small follow-up to MHA, found in its pictures. Styles, and one wrapper around a row's buttons.

Zeeshan's words, 2026-12-26: "Yes fix overlapping names"

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On Bottom Bar & Start Page and on Notifications, no row's name touches or runs under its buttons, at 320 and 375 px, EN and AR, with every section on. A name that doesn't fit beside its buttons keeps its own line and the buttons go under it, together | `app-tab.spec.js` "MHA row 3", extended: measures each name against each button in its row; fails on today's styles | Pass: 2 of 2 (EN, AR); on the old styles it fails with 9 rows at 320 px |
| 2 | A long section name set by an organizer doesn't touch the buttons either | Same test, with a long name for one section | Pass: "Courts, Halls and Barbecue Places" and one 23-letter word, EN and AR |
| 3 | Buttons stay at least 44 px high and wide, and nothing scrolls sideways | Same test | Pass: same run |
| 4 | The screen looks right beside today's | Before and after pictures in `docs/qa/bno/`, EN and AR, 320 and 375 px | Pass: `docs/qa/bno/bar.jpg`, `notifications.jpg`, looked at |

Help pages: nothing to change, no words or paths change.

Re-agreed 2026-12-26 (self): #1: tighter: the row's three buttons also stay on one line. The first version let a single arrow drop down alone.
