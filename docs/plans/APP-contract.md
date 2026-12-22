# APP — My Home "App" sub-section — contract

Status: agreed 2026-12-20 (Claude; intent check)
Plan: /plan-change in session, 2026-12-20 (planning lane, branch `plan/app` from `origin/main` ea84a89). ROADMAP R7 "APP"
(`docs/plans/ROADMAP.md`). Tier 2 (screen logic: My Home tabs, deep-link routing, Help). App only: no schema, no RPC
change, no migration, no new server data.

## Zeeshan's recorded words (2026-12-20), verbatim

1. "Create a new sub-section in My Home called "App" and move Organizer Tools button, Bottom Bar & Start Page,
   Notifications, and Ideas & Feedback to that section"
2. ROADMAP APP entry: "Help pages for My Home / Notifications / Organizers move with it (standing rule)."
3. Standing rule (2026-12-20): "any changes edits i'm asking for, you have to make it a rule to check the help files and
   see what needs to be edited -- ALWAYS". Every contract carries a "Help pages" row; `JC_HELP_PAGE` targets must still
   exist.
4. Standing rules: pre-launch, build and test with every module on (`?community=e2e`), module-off as its own scenario;
   Title Case buttons; reuse shared pieces (tabs, sub-menu) across modules.

## Today (main ea84a89)

My Home (`commons/home/home.js`, view `myhome`) has three sub-tabs, `MH_TABS = ["home", "household", "account"]`, drawn
with the shared `jcTabsHtml` / `jcTabsWire`. The **Account** tab holds, top to bottom: the **Organizer Tools** button
(organizers only, `#toAdmin`) · signed in as + Sign Out · Your name + Save · **Bottom bar and start page** (`#shellSec`,
with "Save Commons as an app" inside it) · **Notifications** (`#pushSec`) · **Ideas & Feedback** (`#feedback`) · Leave home
· Delete account · for non-organizers, the quiet "Have a community admin code?" link (`.orglink`, to `../admin/`).
Deep links into it: `home/?tab=account#bar` (Commons home explainer), `#notifications` (For You card), `#feedback`
(footer on every page), `home/#feedback` (The Community's Info "Tell us" link: today it opens the **Home** tab, where the
form isn't, so the link is already broken).

## Done when

Proof specs: new `tests/e2e/specs/app-tab.spec.js` (stubbed backend, Chromium mobile, `?community=e2e` with every module
on unless the row says otherwise) plus the existing specs named. Screenshots go in `docs/qa/app/` and are looked at, not
only saved.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **My Home has four tabs, App last.** My Home's tab row reads **Home · Household · Account · App** (AR: المنزل · أهل المنزل · الحساب · التطبيق, right to left), using the shared sub-tabs (same look, ←/→ and Home/End keys, mirrored in Arabic). At 320 px and 375 px wide, in EN and AR, all four tab labels are fully visible with no sideways scrolling. Tapping App selects it and the address bar reads `home/?tab=app`; opening `home/?tab=app` directly selects App; a reload keeps it. | `app-tab.spec.js` "four tabs": `role=tab` names in order (EN + AR), `.subtabs` `scrollWidth <= clientWidth` and each tab's rect inside the viewport at 320 and 375 px (EN + AR), click App → `aria-selected=true` + URL `?tab=app`, ArrowRight from Account → App, `goto home/?tab=app` → App selected, reload → still App || Pass: `app-tab.spec.js` row 1 (EN + AR, 320 + 375 px, tap / URL / ArrowRight / reload) |
| 2 | **The App tab holds the four things, in Zeeshan's order.** Organizer persona: **Organizer Tools** button first (links to Organizer Tools), then **Bottom bar and start page** (with "Save Commons as an app" inside it, as today), then **Notifications**, then **Ideas & Feedback**. Resident with no role: no Organizer Tools button; the same three sections in the same order, then the **"Have a community admin code?"** link at the bottom (the way into Organizer Tools for someone given a code). EN and AR. | `app-tab.spec.js` "app tab contents": organizer persona → `#toAdmin` (`href` ends `admin/`), `#shellSec`, `#install` inside `#shellSec`, `#pushSec`, `#feedback` present in that DOM order inside the App panel; resident persona → `#toAdmin.btn` count 0, the three sections in order, then `.orglink a` (`href` ends `admin/`) last; both in EN and AR || Pass: `app-tab.spec.js` row 2, organizer + resident, EN + AR |
| 3 | **The Account tab keeps only the account.** Account shows: signed in as + **Sign Out**, **Your name** + Save, **Leave Home**, **Delete Account** (with its DELETE box), and nothing else: no Organizer Tools button or code link, no Bottom bar, no Notifications, no Ideas & Feedback; for organizer and resident personas. Sign Out, name save, Leave and Delete still work from it. | `app-tab.spec.js` "account tab": both personas, `home/?tab=account` → `#signOut`, `#dname`, `#saveName`, `#leave`, `#delete` present; `#toAdmin`, `.orglink`, `#shellSec`, `#pushSec`, `#feedback` count 0. Existing `home.spec.js` (name / leave / delete / sign out tests) and `account.spec.js` pass || Pass: `app-tab.spec.js` row 3 (both personas); `home.spec.js`, `account.spec.js` green |
| 4 | **Everything moved still works from App.** On the App tab: switching a bottom-bar button and moving it, picking a start page and tapping Save redraws the bar and says "Saved"; unsaved bar choices, a typed feedback message and a typed (unsaved) name each survive a switch to another tab and back and a language switch; Turn On / Turn Off / Send Me a Test and the per-section notification switches behave as before; an update banner (not a reload) shows while bar choices are unsaved; Ideas & Feedback sends and says it's sent. | Existing specs re-pointed from `?tab=account` to `?tab=app` and passing in Chromium: `home.spec.js` (bottom bar, start page, install details), `push.spec.js`, `push-groups.spec.js`, `feedback.spec.js`, `section-names.spec.js`, `update.spec.js`, `ahs-install.spec.js` (row 3); plus `app-tab.spec.js` "drafts survive tab switch": change a bar switch, type feedback text, type a name on Account, go App → Account → App → Account (and toggle the language): all three still there, unsaved || Pass: re-pointed specs green (654 tests, Chromium); `app-tab.spec.js` row 4 (bar order, feedback text, name) |
| 5 | **Old links still land in the right place.** `home/?tab=account#notifications`, `home/?tab=account#feedback`, `home/?tab=account#bar`, and `home/#feedback` (The Community's "Tell us" link, which today opens the Home tab with no form) each open the **App** tab scrolled to that section (feedback: the message box focused); afterwards the address bar reads `home/?tab=app` with the `#…` dropped, so a reload stays on App. `home/?tab=account` with no `#…` still opens **Account** (the account page's Delete Account link). | `app-tab.spec.js` "old links": each of the four URLs → App `aria-selected=true`, the target section in the viewport, `#fbBody` focused for the two feedback links, URL matches `/home\/\?tab=app$/`; `home/?tab=account` → Account selected; `account.spec.js` "signed in elsewhere" test (existing: its Delete link still `../home/?tab=account`) passes || Pass: `app-tab.spec.js` row 5 (four old links + plain `?tab=account`); mutations A2 (no scroll) and A3 (no redirect) went red |
| 6 | **Every link and instruction now says App.** The footer "Ideas & Feedback" link goes to `home/?tab=app#feedback`; the Commons home explainer reads "Make the bottom bar yours in **My Home → App**" and links to `home/?tab=app#bar`; the For You notifications card links to `home/?tab=app#notifications`; the install steps and the card read "My Home → App → Notifications" / "Turn them on in My Home → App" (AR: "منزلي ← التطبيق ← الإشعارات" / "منزلي ← التطبيق"). Nothing in `commons/` still sends people to My Home → Account for the bottom bar, notifications, feedback or Organizer Tools: the only `tab=account` / "My Home → Account" / "منزلي ← الحساب" left are about the account itself (the Delete Account link, the Privacy Policy and Terms lines on deleting your account) and the service worker's code comment. If NTB has merged first, its card text and its bell window's "Turn On Notifications" link are included. | `grep -rn "tab=account\|My Home → Account\|منزلي ← الحساب" commons/` output pasted in the PR with each remaining hit named as account-only (allowed list: `account/account.js` Delete link, `legal/content-privacy.js`, `legal/content-terms.js`, `sw.js` comment); `home-v2.spec.js` (explainer text + href), `ahs-install.spec.js`, `ahs-foryou.spec.js` (card href), `shell.spec.js` footer `#fbLink` check (every page) updated to the new texts/hrefs and passing, EN + AR || Pass: grep in the PR body: only the allowed account-only leftovers |
| 7 | **Help pages** (standing rule). The **?** and footer Help on the App tab open Help → Home and My Home at a new **"The app"** section (`help/home/#app`); the Home, Household and Account tabs keep `help/home/#my-home`. Help → Home and My Home, EN + AR: "My Home" says **four** tabs and names App ("the app: Organizer Tools, your bottom bar and start page, notifications, Ideas & Feedback"); "Your account" lists only the name, Sign Out, leaving and deleting; the new "The app" section lists the four things with how to use each (Organizer Tools button for organizers, the code link for someone given a code; bottom bar; start page; notifications; Ideas & Feedback). Help → Notifications → Turn them on says "My Home → App → Notifications". Help → Organizers says where the way in is: the Organizer Tools bottom-bar button **or** My Home → App, and "Have a community admin code?" under My Home → App. Every `JC_HELP_PAGE` target still exists. | `hlf-help.spec.js`: the ? and footer Help on `home/?tab=app` → `help/home/#app`, on `?tab=account` → `help/home/#my-home` (EN + AR); `hlp-links.spec.js` and `hlp-help.spec.js` pass (every target and section id exists); new asserts in `app-tab.spec.js` "help text": `help/home/` `#my-home` contains the App tab name, `#account` does not mention notifications / bottom bar / feedback, `#app` lists all four; `help/notifications/#turn-on` contains "My Home → App → Notifications" (AR "منزلي ← التطبيق ← الإشعارات"); `help/organizers/` contains the My Home → App way in. Screenshots `docs/qa/app/help-app-{en,ar}.png` || Pass: `app-tab.spec.js` row 7 (EN + AR), `hlf-help.spec.js` map + sweep; `docs/qa/app/help-app-{en,ar}.png` looked at |
| 8 | **Looks like today's Account tab (visual).** The App tab is today's Account-tab sections moved, not restyled: same panels, `h2` group headings, buttons, switch rows and spacing; no heading repeating "App" inside the tab. The shortened Account tab keeps its existing look. | Side-by-side screenshots at 375 px, organizer persona, EN + AR: `docs/qa/app/app-tab-{en,ar}.png` next to the reference `docs/qa/app/ref-account-main-{en,ar}.png` (today's Account tab, taken on `main` before the change), and `docs/qa/app/account-tab-{en,ar}.png` next to the same reference; looked at and described in the review note; CI `design-guard.yml` green (no new rules in module CSS restyling bare elements, no copied rule bodies) || Pass: `docs/qa/app/` app-tab, account-tab and ref-account-main (EN + AR) looked at side by side (review note); design-guard in CI |
| 9 | **Module-off scenario.** With Events, Bookings and Pets switched off for the community, My Home still has the four tabs; App shows the bottom-bar section with only the offered buttons, Notifications with only the groups for modules still on, and Ideas & Feedback; Account is as in row 3. | `app-tab.spec.js` "modules off": stubbed config with Events, Bookings and Pets off → four tabs; App: `#shellSec li[data-dest]` has no events / bookings / pets row, `#pushSec` shows no group for them, `#feedback` present; Account as row 3 || Pass: `app-tab.spec.js` row 9 with a device on + an all-on control; mutation A1 (module filter ignored) went red |
| 10 | **Nothing else breaks.** The sign-up steps that end on My Home (claim → pin → Stay in the loop → My Home; an invitee lands on Household), the Home and Household tabs, the bottom bar and its Organizer Tools button, Organizer Tools' own door (`admin/`), and every other page behave as before. Every new string has an AR twin. | Specs once locally in Chromium: `home.spec.js`, `account.spec.js`, `sgn-signup.spec.js`, `sgn-screens.spec.js`, `ahs-signup.spec.js`, `admin.spec.js`, `shell.spec.js`, `hlf-help.spec.js`, `button-case.spec.js`, `strings-parity.spec.js`, `a11y.spec.js`, `desktop.spec.js`; **full mobile suite in CI green**; CI `design-guard.yml` green || Local Pass: 654 tests in the named specs, Chromium; full suite: CI on the PR |
| 11 | **Shared-file rules kept; no database change.** Changes to existing lines of protected files (expected: `strings.js` the App tab name EN + AR; `api.js` the footer link and the `JC_HELP_PAGE` entry for the App tab; `landing.js` the explainer and For You card links) are written in `docs/plans/APP-shared-changes.md` (file, before → after, why, proving test) for Zeeshan's review and applied only at integration, after his OK, one lane at a time. Nothing under `supabase/` changes and no RPC name or argument changes. | `git diff origin/main --stat -- supabase/` empty; `git diff origin/main -- <protected files>` on the lane branch before integration shows only lines listed in `APP-shared-changes.md`; `grep -o "rpc(\"[a-z_0-9]*\"" commons/home/home.js | sort -u` identical before and after || HUMAN: `docs/plans/APP-shared-changes.md` S1–S5 for Zeeshan's "accept"; `supabase/` untouched; RPC list in `home.js` unchanged |

## Decided

Decided (Claude): **"App" is the fourth tab, after Account** (Home · Household · Account · App). Zeeshan named a new
sub-section, not an order; appending keeps every existing tab where residents and tests know it, and settings-style
tabs sit last in the app's other tab rows. Row 1 proves all four fit on a 320 px phone in both languages.

Decided (Claude): **inside App, the order is Zeeshan's list order**: Organizer Tools button, Bottom bar and start page,
Notifications, Ideas & Feedback. It is also today's order within Account, so nothing is reshuffled.

Decided (Claude): **"Organizer Tools button" moves together with its non-organizer twin**, the "Have a community admin
code?" link (`.orglink`, bottom of the tab). Both are the one way into Organizer Tools from My Home (the button for
people who have a role, the link for someone just given a code: Zee, 2026-11-06); leaving the link in Account would
split that door across two tabs. Organizer Tools' button in the bottom bar is untouched.

Decided (Claude): **"Save Commons as an app" stays inside the Bottom bar and start page section** and so moves to App
with it. It is part of that section today (`#install` in `#shellSec`) and Zeeshan didn't ask to change it.

Decided (Claude): **old links keep working (no split needed).** The `#bar`, `#notifications` and `#feedback` fragments
always open App, whatever `tab=` says, and the address bar is rewritten to `?tab=app` (row 5). So links already on
phones (the Home Screen app, open tabs, NTB's bell window if it lands first, FBR's entry points) keep landing in the
right place; the in-repo links are also updated (row 6). Because no caller breaks, this is not a contract change that
needs splitting (Step 4 split rule). It also fixes The Community's "Tell us" link, which today opens the Home tab.

Decided (Claude): **the App tab name goes in the core strings** (`mh_tab_app` next to `mh_tab_home` / `_household` /
`_account` in `commons/assets/strings.js`, EN "App", AR "التطبيق") through `APP-shared-changes.md`, not a new strings
pack: Help pages use the same key (`{{mh_tab_app}}`), and a new pack would add a script tag to all 28 pages for one
key. Help-only wording is written in the Help content files, as every Help page is.

Decided (Claude): **the service worker's comment ("Registered only by a Turn On tap on My Home → Account") is left
as is.** Changing any byte of `sw.js` makes every phone reinstall the service worker; a stale comment isn't worth that.
Row 6 names it as the one allowed leftover.

Decided (Claude): **no database change.** The move is presentation only: the same RPCs (`jc_prefs_set`,
`jc_push_status`, `jc_push_prefs_set`, `jc_push_test`, `jc_feedback_send`, `jc_display_name_set`, `jc_home_leave`,
`jc_account_delete`) are called with the same arguments (row 11). Push notifications open `/home/` (the Home tab):
unchanged.

**How APP fits with NTB (lane building now).** NTB adds the "notifications are off" bell and the dismissable card; it
links to My Home's Notifications (`home/?tab=account#notifications`, NTB row 7) and its card says "Turn On
Notifications (My Home → Account)" (NTB row 1). APP doesn't change when the bell or card shows, or how push state is
read. Fit: (1) APP's row 5 keeps NTB's link working whichever lands first; (2) **APP builds after NTB merges**, rebased
on `main`, and row 6's sweep then updates NTB's card text and bell link to App (if APP lands first instead, NTB's
integration uses `?tab=app#notifications` and "My Home → App"); (3) NTB row 5 ("bell disappears after Turn On on My Home
without a reload") is re-run after the rebase from the App tab (it is in `push.spec.js` / `ntb-bell.spec.js`, covered by
row 4 and row 10's CI suite).

**How APP fits with FBR.** FBR changes the Ideas & Feedback form APP moves (contact permission, reasons, presets from
entry points). The canonical link for its entry points is `home/?tab=app#feedback` (plus its reason parameter); row 5
keeps `?tab=account#feedback` working anyway. Recommended order: APP before FBR builds its form, so FBR edits the form
in its new home and the two never edit the same lines at once.

## Prior Art (Step 1b)

| Building block | Existing version | Decision |
|---|---|---|
| Sub-tabs | `jcTabsHtml` / `jcTabsWire` / `jcTabPanel` (`assets/nav.js`), `MH_TABS` + `mh_tab_*` (`home/home.js`, `strings.js`); design §2 "Sub-tabs" | REUSE (one more key) |
| Tab in the URL | `jcSetUrl("tab=…")`, `?tab=` read at load (`home.js` top) | REUSE |
| Bottom bar + start page section | `shellHtml` / `wireShell` / `saveShell` (`home.js`), `.shellrows` (`home.css`) | REUSE as-is (moved, not changed) |
| Save Commons as an app | `#install` details in `shellHtml`, `jcInstallItem` (#141 numbered steps, #143 "Steps for other phones") | REUSE as-is |
| Notifications section | `pushHtml` / `wirePush` / `pushLoad` (`home.js`), `jcInstallStepsHtml` etc. (`install.js`, AHS) | REUSE as-is |
| Ideas & Feedback form | `wireFeedback` + `#fbForm` (`home.js`), `.opts`, `textarea` (`app.css`) | REUSE as-is |
| Organizer Tools button / code link | `#toAdmin` `.btn` and `.orglink` (`home.js`, `app.css` "My Home → account" rule) | REUSE as-is |
| Deep-link scroll to a section | `#bar` / `#notifications` / `#feedback` handlers in `wireShell` / `wirePush` / `wireFeedback` (scroll, then drop the fragment) | REUSE; the tab choice at load gains "fragment → App" |
| Settings list that opens screens | `jcSetRowHtml` settings rows (`blocks.js`, design §3) | Not used: App is a tab of sections like Account today, not a list of screens (keeps every control one tap away, as now) |
| Help entry per screen | `jcHelp(key)` + `JC_HELP_PAGE` (`api.js`), `helpKey()` (`home.js`); HLF #136 | EXTEND (one key for the App tab → `home/#app`) |
| Help text tokens | `{{mh_tab_*}}`, `{{wp_title}}`, `{{set_title}}`, `{{fb_title}}`, `{{mh_organizer}}`, `{{mh_have_code}}` (`help/content-start.js`, `content-organizers.js`; #131 shared links) | REUSE |
| Footer feedback link | `jcFooter` `#fbLink` (`api.js`) | REUSE (href updated) |

## Screens to match

| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| My Home → App tab | My Home → Account tab today (`home/?tab=account` on `main`; reference shots `docs/qa/app/ref-account-main-{en,ar}.png`) | MATCH: the same sections moved, same panels and headings |
| My Home → Account tab (shorter) | My Home → Account tab today | MATCH (sections removed only) |
| My Home tab row (four tabs) | My Home tab row today; Organizer Tools tab row (`admin/`, 5 tabs) for a wider row | MATCH |
| Help → Home and My Home, "The app" section | The same page's "Your account" / "Your bottom bar" sections | MATCH |

## Premortem (§0.5)

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Silent data corruption | Low: no writes change; `jc_prefs_set` still reads fresh prefs first | Row 4 (bar save), row 11 (same RPCs and arguments) |
| 2 | Silent zero-output | Yes: an old link (`?tab=account#notifications`, installed apps, NTB's bell, footer) would open Account with nothing there, no error | Row 5 (fragment → App), row 6 (links updated) |
| 2b | Out-of-band drift | Yes: instructions that name the path ("My Home → Account → Notifications") in install steps, the For You card, Help, NTB's new strings | Row 6 grep sweep with an allowed list; row 7 Help |
| 3 | Cost | None: no new calls (`pushLoad` already runs on every My Home draw) | — |
| 4 | Contract drift | The `?tab=account#…` URL is used by 4 callers (footer, Commons home ×2, The Community) and soon NTB and FBR | Kept working (row 5); callers updated (row 6) |
| 5 | Race / ordering | Lanes: NTB and FBR touch the same files (`home.js`, Help, `landing.js`, AHS strings) | Build after NTB merges, before FBR builds its form; rebase on `main`; protected-file edits via `APP-shared-changes.md` (row 11) |
| 6 | Auth / RLS | None: Organizer Tools stays display-only on My Home; `admin/` still checks the role server-side | Row 2 (button only for organizers), row 10 (`admin.spec.js`) |
| 7 | Rollback | Revert the PR; old links still worked before, new `?tab=app` links fall back to the Home tab (unknown tab → Home) | Git revert, no data to undo |
| 8 | Visual drift / "behaves differently" | Four tabs may crowd 320 px in Arabic; residents who learnt "Account" look there | Row 1 (fit at 320/375 EN + AR), row 8 (side-by-side), row 7 (Help says where things are) |

**Top risks:** (1) lane collision with NTB / FBR in `home.js`, Help and the AHS strings; (2) stale links and stale
"My Home → Account" instructions sending people to a tab where the thing no longer is; (3) four tabs not fitting a small
phone in Arabic.

## Files the build will touch

- `commons/home/home.js`: `MH_TABS` + App branch + tab choice from the fragment + `helpKey` for App (not protected; **NTB** may touch for the bell refresh, **FBR** changes the feedback form here).
- `commons/assets/strings.js` (protected): `mh_tab_app` EN + AR, via shared-changes.
- `commons/assets/api.js` (protected): footer `#fbLink` href, `JC_HELP_PAGE` App entry, via shared-changes (**FBR** may add Help "Ask Us" / feedback presets; **NTB** none expected).
- `commons/assets/landing.js` (protected): explainer `#bar` link, For You card `#notifications` href, via shared-changes (**NTB** rewrites that card).
- `commons/assets/strings/hv2.js`, `commons/assets/strings/ahs.js`: "My Home → Account" texts EN + AR (**NTB** may edit AHS card strings or add its own in `strings/ntb.js`, also swept).
- `commons/community/community.js`: none needed (row 5 fixes its link); **FBR** replaces that link with "Suggest Info", **CMP** edits this file.
- `commons/help/content-start.js` (Home and My Home, Notifications), `commons/help/content-organizers.js` (Organizers) (**FBR** adds Help "Ask Us" and privacy lines; **NTB** may add a "blocked" section in Notifications; **EVL**/**CMP** edit `content-sections.js`, not these).
- Tests: new `tests/e2e/specs/app-tab.spec.js`; `?tab=account` → `?tab=app` in `home.spec.js`, `push.spec.js`, `push-groups.spec.js`, `feedback.spec.js`, `section-names.spec.js`, `update.spec.js`, `ahs-install.spec.js`, `hlf-help.spec.js`, `home-v2.spec.js`, `ahs-foryou.spec.js` (**NTB** edits `ahs-foryou.spec.js` / `ahs-install.spec.js`; **FBR** edits `feedback.spec.js`).
- `docs/qa/app/` screenshots, `docs/qa/app-review-<date>.md`, `docs/plans/APP-shared-changes.md`.

## Out of scope

- Changing any of the four moved things (FBR changes the feedback form; NTB the bell and card).
- Moving anything else out of Account (name, Sign Out, Leave, Delete stay).
- The bottom bar's own Organizer Tools button, and Organizer Tools itself.
- `sw.js` (see Decided).
