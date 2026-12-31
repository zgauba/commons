# RB3-i — contract: Organizer Tools and Platform Metrics in the new look
Status: done. Merged as #278, 2026-12-30, `ce70d8e1`; live check passed (rows 11 and 12)
Plan: `docs/plans/RB3-stage-3-plan.md`, slice i (§3 "Organizer Tools" and "Platform Metrics"; §4, §6, §7, §8). App only: no database, sign-in or permission change. Written against main at `114e7c6c`, with slices a to h live.

Zeeshan's words:
- 2026-12-30: "So let's start with the 2 test fixes, then open round 1 in 3 separate work trees". Round 1 is digest b3, the Cats Protocols tab and this Organizer Tools redesign.
- 2026-12-28: "agree with rebrand stage 3 recommendations". For these two screens the plan says: "Event status as labels instead of a sentence; lighter Sign-Ups button; Platform Metrics as a row for its owner", and "Three number boxes in a row; long sections fold". It keeps "Bookings, Pets, Community, Announcement and every screen behind them", and "Every number and its explanation".
- 2026-12-28, on testing (as quoted in `RB3-e-contract.md`): "Just seems like there's excessive testing". So the proofs are lines in tests that exist, plus rows in the shared screen list.
- 2026-12-29 (as quoted in `RB3-e-contract.md`): Privacy Policy, Terms and Help wait "until the last thing before launch", so Help is listed, not edited.

An expectation in an existing test changes only where this contract changes the look, and every one changed is listed in the review.

## What an event's card says

Order on every card: name, one muted line (place, date, homes, as today), labels, buttons.

| Event | Today, in the muted line | Labels | Stays in words, at the start of the muted line |
|---|---|---|---|
| Draft | (already a label) | Amber "Draft — only organizers can see it", unchanged | — |
| Coming soon | "Coming Soon — residents see it, sign-ups not open yet" | Amber "Coming Soon" | "Residents see it, sign-ups not open yet" |
| Live, open | "Live · sign-ups open" | Green "Live", grey "Sign-ups open" | — |
| Live, paused | "Live · sign-ups paused" | Green "Live", amber "Sign-ups paused" | — |
| Ended | "Ended · closes automatically 7 Nov, 10:50" | Grey "Ended" | "Closes automatically 7 Nov, 10:50" |
| Closed | "Closed" | Grey "Closed" | — |

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every event in Organizer Tools → Events shows its status as in the table above, in English and Arabic, and the old sentence is gone from the muted line. Place, date and number of homes stay | `admin.spec.js`: the lock test (draft, live, closed) and the two coming-soon tests, extended; one line for paused; the Arabic words of all six states, read from one list holding all six. `events-audit.spec.js`: the two "closes automatically" tests, with the label. Sheet 1 shows all six states in English and in Arabic | Pass: the six states in both languages in `admin.spec.js`, the two closing-time tests in `events-audit.spec.js`; sheet 1 |
| 2 | Labels are the shared `.chip`, under the muted line, and a tap on one does nothing. Each stays on one line, except Draft with its explanation, which may take two | `admin.spec.js`: the lock test (not a button or link, order on the card); row 8's walk for the width | Pass: the lock test in `admin.spec.js`; the walk in row 8 |
| 3 | Sign-Ups is an outlined button like Edit beside it, still first, and still opens the sign-ups. "Publish and Open Sign-Ups" on a draft stays filled, and so does New Event | `admin.spec.js`: the lock test, one line on the look of each; `admin-signups.spec.js`, unchanged, opens it | Pass: the lock test; `admin-signups.spec.js` unchanged |
| 4 | Nothing in Organizer Tools is lost: the same tabs, chips with counts, search and order; the same buttons on each kind of event for the same people; the close form and the event's Admins panel; Bookings, Pets, Community, Announcement and every screen behind them | The `admin*` and `organizer-acts` specs, checks not weakened. The review shows that in `commons/admin/` only `eventRow` in `rows.js`, `admin.css` and `metrics/` changed | Pass: `admin*` and `organizer-acts` green; in `commons/admin/` only `rows.js` (`eventRow`), `admin.css` and `metrics/metrics.js` differ from main |
| 5 | Platform Metrics is a row (name, one line, arrow) that only the platform's owner sees, in Community, where it is today. Nobody else sees it, and the page still refuses them without asking for the numbers | `metrics.spec.js`: the owner test and the "not the owner" test, unchanged on this | Pass: the owner and "not the owner" tests in `metrics.spec.js` |
| 6 | On Platform Metrics, Penetration and Active Users each show three equal number boxes in one row, big number above its name: 31 "Homes with a member" "of 124", 25% "Penetration", 52 "Accounts"; then today, this week, this month. At 320, 360 and 390 px, in both languages, the three stay in one row and nothing is cut off or spills out. A missing number is a dash, never 0 | `metrics.spec.js`: the owner test, extended (numbers and names in their box); one new test for the three widths and both languages, because the shared walk checks buttons, not boxes; one line for a missing number | Pass: the owner test, the new test at 390, 360 and 320 px in both languages, the missing number |
| 7 | Last 12 weeks, Retention, Funnel, Sources and Modules are closed at first, each behind the app's shared fold line. Opened, each holds everything it holds today, its explanation included. Always in view: the opening line ("Counts only. No name, email or home appears on this screen."), "Updated …", the list per community, the test-community note and "As of …". Refresh and the language button leave open sections open | `metrics.spec.js`: the owner test: the five closed, then opened and visible, with every number and text check it has today, and the five lines named here visible while all sections are closed; the Refresh test, one line; the Arabic test, one line after a language switch | Pass: the owner, Refresh and Arabic tests in `metrics.spec.js` |
| 8 | At 320, 360 and 390 px, in English and Arabic, no button or fold line breaks or is cut off and the page never scrolls sideways. Both screens can be read in dark and light | Two rows added to `theme-screens.js`: `organizer-states` (all six kinds of event, one with a long name and place) and `metrics-open` (all five sections open). `button-case.spec.js` and `a11y.spec.js` walk that list already | Pass: `organizer-states` and `metrics-open` in `button-case.spec.js` (fold lines measured since the code review) and `a11y.spec.js` |
| 9 | The rules are written down, and Help is listed for launch, not edited | `docs/design.md`: Chip (event status), Number boxes (new), Tap-to-open line (its new use). The Help line in `RB3-i-shared-changes.md`. No diff in `commons/help/` or `commons/legal/` | Pass: `docs/design.md`; Help line H13 in `LAUNCH-legal-help.md`; no diff in `commons/help/` or `commons/legal/` |
| 10 | Nothing else breaks | The affected specs once on the Mac, then one full GitHub run (`e2e` and `e2e-webkit`) on the PR; `design-guard` passes with no new line in its baseline; code review saved with 0 critical and 0 high | Pass: GitHub run 52778285718 on `273393d4`: `e2e` 1,332 + 1,331 passed, `e2e-webkit` 643 + 643 + 643 + 642 = 2,571 passed, 0 failed; `design-guard` green, baseline unchanged; code review 0 critical, 0 high |
| 11 | **Zeeshan has seen all six sheets below and given the merge word before anything goes live.** With sheet 6 he is told plainly, before that word: the Platform Metrics row is in Community, where it is today; the mockup has it under the events list; he can choose either. If he picks the events list, it is moved and the new pictures sent before the merge | The sheets in `docs/qa/rb3-i/`, looked at one by one beside the private mockup, all sent to him; the review quotes what he was told about the row, his choice and his merge word (HUMAN) | Pictures accepted and row left in Community, 2026-12-30: "Agree leave it community... mockups look good". Merge word: "Merge", 2026-12-30 |
| 12 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge | Pass, 2026-12-30: 6 of 6 changed files are the same as `main` at `ce70d8e1`; `/`, `/admin/` and `/admin/metrics/` answer 200 |

Re-agreed 2026-12-30 (self): #6: "of 124" stands directly under the big 31, above "Homes with a member", in both languages. Equivalent: same numbers, same words, clearer place, because under the name it read as "a member of 124".

## The pictures (row 11)
Before beside after, English and Arabic, dark and light, with made-up data. Sheet 6 has no "before": that screen doesn't change.

| Sheet | Shows |
|---|---|
| `1-events.jpg` | Events tab at 390 px with all six states an event can have, in English and in Arabic |
| `2-events-small-phone.jpg` | The same at 320 px, with the long name and place |
| `3-metrics.jpg` | Platform Metrics at 390 px as it opens |
| `4-metrics-open.jpg` | The same with all five sections open |
| `5-metrics-small-phone.jpg` | Sheets 3 and 4 at 320 px |
| `6-community-metrics-row.jpg` | The Community tab as the platform's owner sees it, with the Platform Metrics row, at 390 and 320 px |

## Decisions
Decided (Claude), unless Zeeshan chooses otherwise when he sees sheet 6 (row 11): **the Platform Metrics row stays in Community.** It has been a row there since the screen was built, so this part of the plan is already met. The mockup draws it under the events list, where it would sink as events are added. Moving it would also change `core.js` and rows 4 and 5, so the contract is corrected first if he picks that.
Decided (Claude): **explanations stay as words, not labels.** "Residents see it…" and "Closes automatically…" say more than a status, and the mockup never drew those states.
Decided (Claude): **paused is amber, open is grey.** Residents can't sign up while it is paused, so it should stand out. The word says it too, so colour is never the only sign.
Decided (Claude): **"Last 12 weeks" folds too**, though the mockup leaves it out: it is up to twelve rows. The list per community stays open: it is short, and it explains the boxes above it.
Decided (Claude): **"31 / 124" becomes a big 31 with "of 124" directly under it, then the name.** Both numbers don't fit in a third of a 320 px screen at that size.
Decided (Claude): **left out of the mockup, because the plan doesn't list them:** the All Communities and Jubail Island switch on Metrics, shorter names in the boxes ("Today"), Refresh beside "Updated", a full-width New Event, and an icon beside "Organizer Tools" (§4 says no icon). The header keeps the language button and the red bell (§4).
Decided (Claude): **new words:** only "of 124" and the split halves of today's sentences, in both languages, so there is no new Arabic wording to judge beyond "of {n}".

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Status labels | `.chip`, `.good`, `.warn`, `.draft` (`app.css`, RB3-a) | REUSE |
| Fold line | `jcFoldHtml` (`blocks.js`), `.fold` (`app.css`), used by Events and Bookings | REUSE |
| Number boxes | None: no `stat` or number-box rule in the app's scripts or styles; `jcFactsHtml` is a two-column list | NEW, in `metrics.js` and `admin.css`, its only user. Sources keeps the facts list |
| Row for Platform Metrics | `setRow` in `core.js` | No change |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Organizer Tools → Events | The private mockup's Organizer (light and dark), looked at outside this repo | MATCH for the card; depart as decided above |
| Platform Metrics | The private mockup's Metrics (light and dark) | MATCH for boxes and folds; the folds look like Events' Past Events; depart as decided above |
| Bookings, Pets, Community, Announcement and the screens behind them | As today | No change |

## Files
- App: `commons/admin/rows.js` (`eventRow`), `commons/admin/admin.css`, `commons/admin/metrics/metrics.js`. New words in the unprotected packs `strings/evl.js` (event status) and `strings/met.js` ("of {n}").
- Tests: `admin`, `events-audit`, `metrics` specs, `theme-screens.js`.
- Docs: `docs/design.md`; `docs/qa/rb3-i-review-<date>.md` and `docs/qa/rb3-i/`; `docs/plans/RB3-i-shared-changes.md`, holding the four status sentences to take out of `strings/admin.js` once unused, the ROADMAP progress line, and the Help line for `LAUNCH-legal-help.md` (Organizers: an event's status is now labels; nothing there is untrue today).
- Not touched: `commons/assets/*.css`, `blocks.js`, `api.js`, `core.js`, `views.js`, `commons/cats/`, `commons/help/`, `commons/legal/`, `supabase/`, `docs/architecture.md`.

Tier: look and feel, plus a code review because button code changes. No database or security review.
Cost: none. Going back: revert the one PR, about a minute.

## Main risks
| It went badly because… | Prevented by |
|---|---|
| An organizer misread an event's state, because a label was wrong or missing | The table above, one check per state (row 1) |
| A number vanished behind a fold or in the new boxes | Row 7 keeps every number check the test has today |
| It broke at 320 px or in Arabic, which the mockup never drew | Rows 6 and 8, sheets 2 and 5 |
| Tests passed because closed sections were never looked at | `metrics-open` opens all five |
| It collided with the Cats Protocols lane, which may need lines in Organizer Tools | This lane stays out of `core.js` and `views.js` |

## Not confirmed
- That "Penetration" and the numbers fit a third of a 320 px screen is an estimate (about 72 px inside each box). If a name doesn't fit, its text gets smaller; the boxes stay three in a row.
- The live numbers were not looked up. The boxes are planned for up to four digits.
