# OLB review: every button label on one line (2026-12-28)
Contract: `docs/plans/OLB-contract.md`. Tier 2 (screen logic): app only, no database change.

## What changed
- The bottom bar and its chooser say "Community"; the section keeps "The Community".
- No button label breaks, English or Arabic, from 320 px up. Buttons side by side that don't fit go one under the other. A bar whose names don't all fit gets smaller text.
- The update and "open your notification" bars show their first sentence as the label and the rest as a smaller line.
- The four supply buttons (event day, Organizer Tools) share one rule in `app.css`, two by two on the smallest phones.
- `docs/design.md`: "Button labels are one line" and the bottom bar's row.

## Found by looking at the pictures
With the longest section names at 320 px the bar showed "Commo…" although the test passed: the text was under a pixel too wide and the test allowed one. The tests now measure to a tenth of a pixel. That also found "Organizers: what each level can do" in Help. Both fixed.

## Code review (code-reviewer, uncommitted work on 9b5eb23d): 0 critical, 3 high, 2 medium, 3 low
| # | Finding | Disposition |
|---|---|---|
| HIGH 1 | An organizer's long answer pushes the sign-up form off the screen | Fixed: it stays in the form, with smaller text on small phones, "…" only if still too wide. The first fix failed the new test (a fieldset is never narrower than its longest button), so the fieldset is fixed too. New screen `event-signup-long` |
| HIGH 2 | Long cat names spill out of their tiles in the visit form | Fixed: "…" inside the tile. New screen `cats-add-visit` |
| HIGH 3 | "We're Still Open" / "Yes, We're Done" cut off at 320 px | Fixed: one under the other. New screen `event-day-reports` |
| MEDIUM 1 | Two counts were excused as typed names | Removed from the list; both fit |
| MEDIUM 2 | The source test only proves a label fits alone | True, and stated here: whether it fits where it is used is proved by the every-screen test, now with the four screens above and below |
| LOW 1 | The update bar was never drawn | New screen `update-bar` |
| LOW 2 | "Got It" was left out of the label test | Included. `evl_past`, `ct_retired` and `adm_title` were traced: a fold line and headings, not buttons |
| LOW 3 | `overflow-wrap` in the Section Names list no longer does anything | Left: names are capped at 14 / 18 letters |

With each of the three high fixes taken out, its new test fails.

Also fixed: a long Info page title in The Community would have hidden its "Updated" label (found while planning RB3-a). New test in `community.spec.js`.

## Code review, round 2 (code-reviewer, on d4cbda73): 0 critical, 2 high, 2 medium, 1 low
| # | Finding | Disposition |
|---|---|---|
| HIGH 1 | "Archive {a long pet name}" runs off the screen in Organizer Tools | Fixed: a button in a row that holds a typed name may shrink and end in "…". New screen `organizer-pet-archive` |
| HIGH 2 | Four Help headings are cut off in Help's search results | Fixed: shortened (the links to them keep working, their ids are unchanged). New screen `help-results` draws every heading of every Help page |
| MEDIUM 1 | Two long section names overlap in Section Names | Fixed: the second goes under the first. New screen `organizer-names-long`; the button test now also fails when two texts in one button overlap |
| MEDIUM 2 | An apartment's label can be cut off when the building name is long | Accepted: the resident types the building name, so the contract's "typed text may end in …" covers it. The number comes first and stays in view |
| LOW | `press()` was copied | Shared from `theme-screens.js` |

With the fixes taken out, the new checks fail.

## GitHub's first full run (on d4cbda73): 15 browser failures, two causes
GitHub's Safari run draws with a wider font than an iPhone, so it showed every label that only just fitted. The labels got more room; the tests were not loosened.
- **A real break:** at 320 px the Notifications screen dropped The Community's switch below its name. Narrow phones now get tighter spacing and slightly smaller text there.
- **Labels with no room to spare**, shortened: "WhatsApp the Organizers", "New here? Join with a code", "Move Pin Everywhere", "A new version is ready. Tap to refresh.", and Help headings ("Organizer levels", "Organizers: Community", "Reporting a home as done", "Homes reported as done", "Remove a mistaken sign-up"; ids unchanged, so links keep working).
- The bar's text steps down to 8 px at most when a phone's own font is wide. The four supply buttons are two by two up to 380 px.
- Commons home's tiles may shrink to their column, so a long section name can't push the page sideways.
- A listing's title in Marketplace / Borrow is typed by a person, so it is in the test's typed-text list (contract row 5's exception).

Checked by running the button, bar and Notifications tests with Verdana in place of the phone font.

## GitHub's second full run (on c3be520d): 2 failures
Three Help headings were still cut off at 320 px in its font (one English, two Arabic). Shortened: "Admin link not working", «مساعد لفعالية واحدة», «أول زيارة لأي قسم»; ids unchanged. Then the button, bar and Notifications tests ran in WebKit with DejaVu, the font GitHub most likely draws with: 262 passed. Help specs: 137 passed.

## Code review, round 4 (code-reviewer, on c3be520d): 0 critical, 0 high, 1 medium, 2 low
(Round 3, on 8a609891, approved with one note: the saved test count was out of date. Corrected below.)
| # | Finding | Disposition |
|---|---|---|
| MEDIUM | On Commons home at 320 px a 14-letter section name splits mid-word on its tile | Fixed: slightly smaller name and side padding on narrow phones. The longest-names test now also fails on a split word or a page wider than the phone; passes with Verdana too. The reviewer's second look found Safari's engine ignored the padding (an older `a.tile:visited` rule outranks it); same selector now, and the wide-font runs cover both engines |
| LOW 1 | No local test reached the bar's step-down below 9.5 px | New test in `section-names.spec.js` |
| LOW 2 | Turning the phone can log a harmless "ResizeObserver loop" notice | Left: it settles on the next frame, nothing shows, and it was there before |

## Evaluator, round 1 (final, on 7974f1e2): NOT READY, 8 of 9 rows pass
Row 5: no visible label broke, but the source test missed eight labels, so it couldn't guard them.
- `accept="image/*"` was read as the start of a comment and hid six buttons. Comments are now read properly, and the test counts that every `<button` in the source is seen (423).
- Links styled as buttons with `.go` ("Join", "Review and Agree") were not covered. They are now, in both the source test and the every-screen test, and `.go` is set not to break.
- A button whose label is passed in was excused by name. Now every place that passes one (114) must pass a label the test can read, so no such excuse is left; the exemptions are the contract's own reasons.
- A new test takes five labels out, one at a time, and checks each is reported. Without the `.go` rule the tests fail on "Join" and "Review and Agree".
- Run on this code: `button-case`, `section-names`, `landing` in Chromium 282 passed; `button-case`, `landing` in WebKit (Mac mini) 250 passed.
- Picture 3 retaken with the current wording.

## Code review of the rebuilt guard (code-reviewer, on 72f6bff5): 0 critical, 0 high, 2 medium, 1 low
| # | Finding | Disposition |
|---|---|---|
| MEDIUM 1 | An exemption covered every button with the same name, so six labelled ones and any new one could lose their label unseen | Fixed: one entry excuses one button |
| MEDIUM 2 | Two kinds of link were never seen: "Open in Google Maps" (its class is passed in) and an Info page's Call / Email / Directions / Open Link (made in code) | Fixed: both are read, measured and required |
| LOW | No tested screen drew the WhatsApp contact button | Fixed: the feedback fixture now has a number |

Checked by blanking each of the 395 labels written on a button, one at a time: every one is reported. Four of these cases are in the "taken out" test.

## Code review of the fixes (code-reviewer, on c988bc20): approved, 6 low
Fixed: every link made in code is on a fixed list; any class passed in is read; "not a button" exceptions name their file; exemptions are compared by count; the page-not-found button is now drawn and checked in its own test instead of being listed as wordless.

What the source test can't see, left to the every-screen test: a two-label button (`x ? "a" : "b"`) that loses only one of its labels.

## The court-day test failed in the evening (found after a8dad625)
It pressed Cancel on today's 18:00 booking, and the app rightly removes Cancel once that hour is over. The test now opens tomorrow (3baffee7); no app change. Every button test was then run with the clock at 00:30, 06:00 and 23:30 in Dubai: 223 passed each time. On a8dad625, WebKit (Mac mini): 220 passed.

## Tests run here (Chromium, 2 workers)
Fifteen affected spec files on c3be520d: 719 passed; `button-case`, `section-names` and `push-groups` with Verdana: 264 passed. After round 4's fixes: `section-names`, `home-v2`, `landing`, `button-case` 334 passed; `section-names` with Verdana 29 passed. In WebKit: `section-names`, `push-groups`, `button-case` with Verdana 262 passed; `section-names` and `home-v2`, both engines, normal font: 163 passed. On the old app code the new button and bar tests fail. The full suite runs on GitHub.

## Help (contract row 8)
Searched `commons/help/content*.js` for "The Community", "bottom bar" and line wording. Help names the section, not the button, so its text doesn't change; the long headings above were shortened. The bar's own Help lines read the button names from the app.

## Pictures looked at
`docs/qa/olb/`: before and after, English and Arabic, and the screens with long names.

## Evaluator, round 2 (final, on 11194c15): READY, 9 of 9 rows pass
Known and accepted: an apartment in a building with a very long name (20 letters, typed by the resident) is shortened with "…" on two event buttons.

## Merge evidence
TIER: 2
EVALUATOR: READY head=11194c15f71ca472d458c3160fe4f594d1ca3952 contract=7f2ac958
CODE-REVIEW: critical=0 high=0 head=11194c15f71ca472d458c3160fe4f594d1ca3952
