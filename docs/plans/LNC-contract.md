# LNC — contract
Status: agreed 2026-12-29 (Claude; the intent check ran after the build, because the change also touches test files, so it isn't tier 1: FIX on row 3, answered below)
Plan: in session, 2026-12-29. Zeeshan: "How come in light mode the event cards do not have color like the dark mode does?", then "yes" to: "Shall I add the soft colour to those three cards in Light, and send you pictures to accept before it goes live?"

Replaces, for three cards only, row 3 of `LGT-b-contract.md` (every event's card in light has the plain card colour).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | In Light, on the Events list, the cards of Halloween, Haq al Laila and Holiday Lights have a soft wash of their own colour (pale orange, pale violet, pale green), upcoming and past, in English and Arabic. Gathering, Market, Yard Sale and plain cards stay white, and every coloured edge stays as it is | The Events list test in `theme-looks.spec.js`, extended: each card's background and edge. Fails on today's code | Pass: the Events list tests, both languages, both engines; all 4 fail on the old colours ("rgb(255, 255, 255)") |
| 2 | Everything on the three washes reads: title, grey date line, description and the event's own colour at least 4.5:1; the green and amber labels at least 4.5:1 on their own tint, and no serious or critical accessibility finding, in English and Arabic | `theme-colours.spec.js`, a check that reads the washes from `tokens.css`; the accessibility scan in the same Events list test, and the scan of the labels also run in Light | Pass: lowest is 4.88 (Halloween's own colour on its wash); scans clean in dark and light |
| 3 | Dark does not change, and a night event's own page stays dark in both | The existing "dark did not move" test and the three night-page picture tests, unchanged; and a test of every look's card on the Events list in Dark, background and edge, upcoming and past, that passes on the old colours too and fails if the wash reaches Dark | Pass: all of them; the new test passes on main's two stylesheets and fails with the wash put on Dark |
| 4 | It looks right: before beside after in Light at 390 px, and after at 320 px, in Arabic, and beside Dark | Pictures looked at, saved in `docs/qa/lnc/` | Pass: two sheets in `docs/qa/lnc/`, looked at |
| 5 | Nothing else breaks | GitHub's `e2e` and `e2e-webkit` on the PR; `design-guard` passes with no new line in its baseline | Pass: GitHub's run 52493851767 on `f05c175e`, both engines green; `design-guard` OK, baseline unchanged |
| 6 | Zeeshan has seen the pictures and accepted them. Until then the PR is not merged, whatever the checks say | HUMAN: his reply | HUMAN: waiting for Zeeshan |

Re-agreed 2026-12-29 (self): #3: tighter: the named tests never looked at an event card in Dark, so a test that does was added.
Decided (Claude): the wash is the card's background only; labels and the date tile keep the plain white base: mixed into the labels, the wash takes the green and amber words to 4.27–4.44:1, under the minimum.
Decided (Claude): the other three looks stay white: they have no card colour in Dark either.
