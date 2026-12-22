# APP — shared changes (protected files) for Zeeshan's review

Contract row 11. No other build lane is running on these files (2026-12-22: TCL edits only `tests/e2e/specs`, TCL-b
only the Playwright config and specs), so the changes are made on the APP branch and listed here for review before
merge. Every change is a moved link target or a new key; nothing is restyled, no RPC changes.

| # | File | Before → after | Why | Proving test |
|---|---|---|---|---|
| S1 | `commons/assets/strings.js` | adds `mh_tab_app: "App"` (EN) and `mh_tab_app: "التطبيق"` (AR) after `mh_tab_account`; comment "(My Home → Account)" → "(My Home → App)" | the tab's name, used by the tab row and Help (`{{mh_tab_app}}`) | `app-tab.spec.js` row 1 (EN + AR names), `strings-parity.spec.js` |
| S2 | `commons/assets/api.js` | footer `#fbLink` `home/?tab=account#feedback` → `home/?tab=app#feedback` | Ideas & Feedback is on App | `feedback.spec.js` "hub footer…", `shell.spec.js` footer on every page |
| S3 | `commons/assets/api.js` | `JC_HELP_PAGE` adds `homeapp: "home/#app"` | the ? and footer Help on the App tab open "The app" | `hlf-help.spec.js` map list + sweep row "My Home → App" |
| S4 | `commons/assets/nav.js` | bell window "Turn On Notifications" link `home/?tab=account#notifications` → `home/?tab=app#notifications` | Notifications is on App | `ntb-bell.spec.js` (off reason) |
| S5 | `commons/assets/landing.js` | explainer foot link `home/?tab=account#bar` → `home/?tab=app#bar`; four For You card hrefs `…?tab=account#notifications` → `…?tab=app#notifications`; one comment | the bar and Notifications are on App | `home-v2.spec.js` (explainer), `ahs-foryou.spec.js` (card hrefs) |

Not protected, changed on the branch: `commons/home/home.js`, `commons/assets/strings/{ahs,ntb,hv2,wp}.js` (lane packs:
"My Home → Account" → "My Home → App", AR "منزلي ← الحساب" → "منزلي ← التطبيق"), `commons/help/content-start.js`,
`commons/help/content-organizers.js`.

Accepted: Zeeshan, 2026-12-22, "merge all and accept" (in session, after the S1–S5 list was put to him). Row 11's HUMAN item.
