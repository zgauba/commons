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
| 1 | My Home → App shows only a list of rows, each with a name and one line under it, in this order: Organizer Tools (organizers only) · Notifications · Bottom Bar & Start Page · Ideas & Feedback. No switches and no form on the list itself. Someone with no admin role sees no Organizer Tools row, and keeps the quiet "Have a community admin code?" link under the list | `app-tab.spec.js`, organizer and resident, EN and AR | |
| 2 | Tapping Notifications, Bottom Bar & Start Page or Ideas & Feedback opens a screen with only that section, its name as the heading, and the shared Back button at the top. Back returns to the App list with focus on the row that was tapped. Organizer Tools opens the Organizer Tools page | `app-tab.spec.js`, every row | |
| 3 | The list looks like Organizer Tools → Community: same shared row (`jcSetRowHtml`, `ul.setrows`), rows at least 56 px high, chevron mirrored in Arabic, nothing cut off or scrolling sideways at 320 and 375 px | Side-by-side pictures, EN and AR, of the App list next to Organizer Tools → Community, saved in `docs/qa/mha/`; width check in `app-tab.spec.js` | |
| 4 | Every existing way in still lands on the right thing, now on that section's own screen: `#notifications`, `#bar` and `#feedback` with `?tab=app`, with `?tab=account` and with no tab; the For You notifications card; the red bell's window; the footer feedback link (message box focused); the Commons home's "My Home → App" link. A reload stays on the same screen | `app-tab.spec.js` for each address; the existing bell, For You and feedback specs | |
| 5 | Nothing typed or chosen is lost: an unsaved bar change and a half-written feedback message survive Back, opening another row, a tab switch and a language switch. An unsaved bar change still stops the page reloading itself for an update | `app-tab.spec.js` | |
| 6 | Turn On, Turn Off, Send Me a Test and the switches grouped by module work as before; so do saving the bar and start page, "Save Commons as an app", and sending feedback | Existing `push`, `push-groups`, `shell`, `feedback`, `fbr`, `ahs-*` and `ntb-*` specs: no assertion weakened, only the way in to each section changed | |
| 7 | Household and Account tabs are unchanged, and someone who still owes the updated terms can reach only Account | Existing `home.spec.js` and `rcn.spec.js` | |
| 8 | The list and its three screens pass the accessibility check, in English and Arabic | `a11y.spec.js`, extended with the new screens | |
| 9 | Help pages: every Help line that says where to find Notifications, the bottom bar, Save as an app, Organizer Tools or Ideas & Feedback matches the new path, EN and AR; the **?** on each of the four screens opens a Help section that exists | A search of `commons/help/content*.js` for each path, listed in the review; `app-tab.spec.js` row on Help | |

Decided (Claude): Notifications comes before the bar: it is the row people are sent to most, and the coming notification work adds to it.
Decided (Claude): "Save Commons as an app" stays inside Bottom Bar & Start Page, where it is today. Moving it is not part of what was asked.
Decided (Claude): the phone's own back gesture leaves My Home, as it does in Organizer Tools. Changing that belongs to both places together.
Decided (Claude): no digest row or digest settings yet: the digest isn't built.
