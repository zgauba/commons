# OLB — contract
Status: agreed 2026-12-28 (Claude; intent check)
Plan: in session, 2026-12-28. App only, no database change.

Zeeshan's words, 2026-12-28: "\"The Community\" button in the bottom bar should only read Community because otherwise it has a line break due to the two words and being so long... ensure all buttons are always single line labels"

Measured before the change, every screen in the tests' screen list, English and Arabic, at 320, 360 and 390 px: labels broke in the bottom bar (The Community; Arabic Pets; more at 320), Fix House Details, Post / Remove Announcement, Missing a Court or Pitch? Request It, the four supply buttons on event day, Marketplace's category buttons and the Arabic Townhouse button.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The bottom bar says "Community" (Arabic «المجتمع», already one word), and so do the rows where a person picks their bar buttons and start page | Tests in `section-names.spec.js` and `shell.spec.js`: the bar and My Home → App → Bottom Bar & Start Page | Pass: `section-names.spec.js` (bar reads Community / المجتمع), `shell.spec.js` (button row and start-page row) |
| 2 | The page heading, the Commons home tile, Organizer Tools and Help still say "The Community"; a community that renamed the section still sees its own name in the bar | Existing tests in `community.spec.js`, `home-v2.spec.js`, `modules.spec.js`, plus a renamed case in `section-names.spec.js` | Pass: `community`, `home-v2`, `modules` specs (local); "a renamed Community shows its own name in the bar" |
| 3 | Every bottom-bar label is on one line at 320, 360 and 390 px, in English and Arabic, with the built-in names, and none is cut off | Bar test in `section-names.spec.js`, over every built-in label. Fails on today's code | Pass: every 4 of the 9 choosable buttons + My Home, 3 widths, EN and AR; fails on the old code |
| 4 | The longest section names a community can set (14 letters in English, 18 in Arabic) also stay on one line at 320 and 360 px, inside their buttons, not cut off | The existing "longest names fit the bar at 360 px" tests, run at both widths and changed from "at most two lines" to one | Pass at both widths, measured to 0.1 px; fails on the old code |
| 5 | Every other button label in the app is on one line and not cut off, in English and Arabic, at 320, 360 and 390 px. On a button that has a name with a description or detail under it (settings rows, cards, category buttons, the day strip), each name is on one line and the description may wrap. The one exception: a label holding something a person typed may end in "…" (Decided, below) | Three tests beside the Title Case button test in `button-case.spec.js`. **(a) Every screen:** the tests' screen list, with these added: Organizer Tools → Courts (list, editor, day view with Block), Pets, Households (list and one home), Admins, Codes, Requests, Section Names, Modules, Your Access, the organizer log, one event's organizer screens, and Feedback for the owner. Fails on today's code and names each button that breaks. **(b) Every label:** every button label in the source, each drawn in its own button style at the width a 320 px phone gives it. The collector is widened to find the ones it misses today (long buttons, text set after the button is drawn, labels inside other calls; among them "Report Seeing {n}", "I've Seen {n}", "Mark {c} Deceased", "Update {h}'s Entry", "Withdraw {h}", "Sign Up {h}", "We're Still Open", "Yes, We're Done", "They're Done", "Confirm Loan", "Undo", "Publish"), and the test **fails** when any button or button-styled link in the source has no label it could find. A button may be left out only by name, and only because it has no words (an icon), shows only typed or stored text, or is checked on a named screen in (a); never because its label breaks. Labels with a filled-in part use a long realistic value: a home (`{h}`) is not typed text and must fit whole ("Townhouse 1234"); only names people type (pets, cats, places, people) may end in "…". **(c) Never breaks by rule:** on every screen in (a), each button's label is set not to break, so a label longer than any tested still can't take a second line | Pass: (a) with (c) in `every button label is one line`, (b) in the two source tests; (a) and (b) fail on the old code |
| 6 | Two buttons side by side that no longer fit go one under the other; nothing runs off the screen sideways | Same test: no sideways scrolling at each width. Pictures before and after, EN and AR, in `docs/qa/olb/` | Pass: no sideways scrolling, same tests; pictures in `docs/qa/olb/` |
| 7 | The rule is written down for new screens | `docs/design.md`: Buttons and Bottom tab bar | Pass: `docs/design.md` "Button labels are one line" and the bottom bar's Accessibility row |
| 8 | Help still agrees with the app | Search of `commons/help/content*.js`, recorded in the review | Pass: recorded in `docs/qa/olb-review-2026-12-28.md`; the text is unchanged, long headings were shortened |
| 9 | Nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: `e2e` and `e2e-webkit` green on 3baffee7 |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Labels that never break, with equal widths while they fit | `.subtabs button` in `commons/assets/app.css` | REUSE the same rule for the bar and `.row .btn` |
| Smaller bar text when a label doesn't fit | `fit()` / `.tight` in `commons/assets/nav.js`, `tabbar.css` | EXTEND: for one line, not three |
| Every screen in one list | `tests/e2e/specs/theme-screens.js` | REUSE |

Screens to match: no new screen. Same screens, same look, labels on one line.
Cost: none.

Decided (Claude): "Community" only where the bar's own label is shown; the section keeps its name everywhere else, because he asked about the button in the bottom bar.
Decided (Claude): a button whose text holds something a person typed (a pet's name) ends in "…" if it is wider than the screen, because no size fits every name; screen readers still get the whole label.
Main risk: a label that runs off its button or the screen instead of breaking. Rows 3 to 6 check for it at three widths in both languages.
