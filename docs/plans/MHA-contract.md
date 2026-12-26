# MHA — contract

Status: agreed 2026-12-26 (Claude; intent check)
Plan: ROADMAP "MHA: My Home → App becomes a list of rows"; /plan-change in session, 2026-12-26. App only: no database change.

Zeeshan's words:
- 2026-12-26: "the App section in my home is becoming too big and we may need to treat it the same as organizer tools > community"
- 2026-12-26: "Yes start My Home → App and the launch-gate leftovers as two build lanes"

Today the App tab stacks Organizer Tools, the bottom bar, notifications and the whole Ideas & Feedback form on one page.
After: the tab is a short list of rows, and each row opens its own screen with Back, like Organizer Tools → Community.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | My Home → App shows only a list of rows, each with a name and one line under it, in this order: Organizer Tools (organizers only) · Notifications · Bottom Bar & Start Page · Ideas & Feedback. No switches and no form on the list itself. Someone with no admin role sees no Organizer Tools row, and keeps the quiet "Have a community admin code?" link under the list | `app-tab.spec.js`, organizer and resident, EN and AR | Pass: `app-tab.spec.js` "MHA row 1", 4 of 4 (organizer, resident; EN, AR). Pictures `docs/qa/mha/list-*.png` |
| 2 | Tapping Notifications, Bottom Bar & Start Page or Ideas & Feedback opens a screen with only that section, its name as the heading, and the shared Back button at the top. Back returns to the App list with focus on the row that was tapped. Organizer Tools opens the Organizer Tools page | `app-tab.spec.js`, every row | Pass: `app-tab.spec.js` "MHA row 2", 2 of 2 (EN, AR; all four rows) |
| 3 | The list looks like Organizer Tools → Community: same shared row (`jcSetRowHtml`, `ul.setrows`), rows at least 56 px high, chevron mirrored in Arabic, nothing cut off or scrolling sideways at 320 and 375 px | Side-by-side pictures, EN and AR, of the App list next to Organizer Tools → Community, saved in `docs/qa/mha/`; width check in `app-tab.spec.js` | Pass: pictures looked at, `docs/qa/mha/list-beside-community-{375,320}-{en,ar}.png`; `app-tab.spec.js` "MHA row 3", 2 of 2 (the list and its three screens, 320 and 375 px) |
| 4 | Every existing way in still lands on the right thing, now on that section's own screen: `#notifications`, `#bar` and `#feedback` with `?tab=app`, with `?tab=account` and with no tab; the For You notifications card; the red bell's window; the footer feedback link (message box focused); the Commons home's "My Home → App" link. A reload stays on the same screen | `app-tab.spec.js` for each address; the existing bell, For You and feedback specs | Pass: `app-tab.spec.js` "MHA row 4", 12 of 12 (3 addresses × app / account / no tab, each reloaded; footer and bell used on the App tab itself). `home` (#bar), `home-v2`, `ahs-foryou` (card tapped), `ntb-bell`, `ntb-card`, `fbr` (footer from another page), `community` |
| 5 | Nothing typed or chosen is lost: an unsaved bar change and a half-written feedback message survive Back, opening another row, a tab switch and a language switch. An unsaved bar change still stops the page reloading itself for an update | `app-tab.spec.js` | Pass: `app-tab.spec.js` "MHA row 5", 6 of 6 (drafts; Back while feedback is sending, sent and refused; a deploy with an unsaved bar, an unsaved message, and nothing unsaved as the control); `shell.spec.js` update test |
| 6 | Turn On, Turn Off, Send Me a Test and the switches grouped by module work as before; so do saving the bar and start page, "Save Commons as an app", and sending feedback | Existing `push`, `push-groups`, `shell`, `feedback`, `fbr`, `ahs-*` and `ntb-*` specs: no assertion weakened, only the way in to each section changed | Pass: `push` 39, `push-groups`, `shell` 27, `feedback` 10, `fbr` 28, `ahs-install`, `ahs-foryou` 11, `ntb-bell`, `ntb-card`. Besides the way in, assertions about the old layout changed: section headings are the screen's `h1`; push's "below the bar" is "its own screen"; the #fragment stays in the address |
| 7 | Household and Account tabs are unchanged, and someone who still owes the updated terms can reach only Account | Existing `home.spec.js` and `rcn.spec.js` | Pass: `home.spec.js` 44, `rcn.spec.js` 20 (two new checks: `?tab=account#feedback`, and an App address typed on Account, both go to the consent screen) |
| 8 | The list and its three screens pass the accessibility check, in English and Arabic | `a11y.spec.js`, extended with the new screens | Pass: `a11y.spec.js` 39, incl. the list and the three screens in EN and AR (8 checks) |
| 9 | Help pages: every Help line that says where to find Notifications, the bottom bar, Save as an app, Organizer Tools or Ideas & Feedback matches the new path, EN and AR; the **?** on each of the four screens opens a Help section that exists | A search of `commons/help/content*.js` for each path, listed in the review; `app-tab.spec.js` row on Help | Pass: search listed below; `hlp-help`, `hlf-help` (the ? on the list and the three screens, EN + AR, lands on `home/#app`, added to its existing sweep), `help`, `hlp-links`, `app-tab` "row 7" 2 of 2 |

Decided (Claude): Notifications comes before the bar: it is the row people are sent to most, and the coming notification work adds to it.
Decided (Claude): "Save Commons as an app" stays inside Bottom Bar & Start Page, where it is today. Moving it is not part of what was asked.
Decided (Claude): the phone's own back gesture leaves My Home, as it does in Organizer Tools. Changing that belongs to both places together.
Decided (Claude): no digest row or digest settings yet: the digest isn't built.

Proof runs (2026-12-26, local, Chromium `mobile`, 2 workers): 23 affected spec files, 611 passed and 1 failed (`hlp-help`: an
Arabic Help line opened with its own heading). The line was reworded and the four Help and App specs re-run: 169 passed.
After the code review fixes: `app-tab` (41 tests), `home`, `feedback`, `fbr`, `shell`, `rcn`: 170 passed.
WebKit and the full suite run on GitHub.

Help paths checked for row 9 (EN and AR twins), in `commons/help/content*.js`:
- `home/#my-home`: what the App tab holds, in the new order. Changed.
- `home/#app`: rows that open their own screens with Back; rows in order; "Save Commons as an app" inside the bar's row. Changed.
- `home/#bottom-bar`, `home/#start-page`: My Home → App → Bottom Bar & Start Page. Changed.
- `organizers/#levels`: the Organizer Tools **row** in My Home → App; hiding the bar button under Bottom Bar & Start Page. Changed.
- `organizers/#get-access`: My Home → App → Have a community admin code? Still right.
- `notifications/#turn-on` and the dismissed-card lines: My Home → App → Notifications. Still right.
- `help/install/` steps (`strings/ahs.js`) and the bell's window (`strings/ntb.js`): My Home → App → Notifications. Still right.
- `privacy`: names Ideas & Feedback without a path. Nothing to change.
