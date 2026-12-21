# NTB — "Notifications are off" bell + dismissable Home Screen card — contract

Status: built 2026-12-20, PR #152 (planning lane, worktree `commons-ntb`, branch `feat/ntb-notif-off-bell` from `origin/main` 8d19dbb).
Plan: ROADMAP R7 "NTB" (`docs/plans/ROADMAP.md`). Built after HLF merged (HLF changed `nav.js`'s **?** button and the
footer); NTB is rebased on `main`. Tier 2 (screen logic: shared header, For You card,
device state). App only: no schema, no RPC change, no migration, no new server data.

## Zeeshan's recorded words (2026-12-19), verbatim

1. "Even the notification to add to home screen should have bullets and key info that notifications will not work until
   they add to home screen... and this particular card should be dismissable but pop a warming that notifications will
   not work ... once it is dismissed, it should show a red bell icon with a slash through it on the left of the language
   button indicating that notifications are not on... if someone clicks it, it should pop up a modal explaining
   notifications are not on due to not being added to homescreen and a link to the instructions..."
2. Question box:
   - When the bell shows → **"Every 'off' case (Recommended)"**: "One rule: notifications off on this phone and the card
     dismissed → bell. The modal names the reason: not on Home Screen (iPhone), switched off, blocked in Settings, or
     browser can't do them, each with its link."
   - Where → **"Every signed-in page (Recommended)"**: "Same header spot on Events, Bookings, Pets, My Home, etc., so the
     warning follows them around. Not on Help, legal or sign-in pages."
   - Card returns → **"Never; bell is the reminder (Recommended)"**: "Dismissed on this phone stays dismissed (kept on the
     phone only, no server data). The bell and its modal are the standing reminder; the card returns only if they sign in
     on another phone."
3. "wont the notifications off icon clash with the help icon? space issues?" (measured: ~28pt free on common phones, the
   bell needs ~40). His pick: **"A. Compact language button (Recommended)"**: "Language button becomes a round 44pt button
   ('ع' / 'EN') like the ?; bell sits left of it; the community name gets '…' only if still too long on small phones."
4. Standing rules: instructions as bullets + sub-bullets, never bold-studded paragraphs; key info uses the circled "i"
   info icon (#132, `commons/help/help.js` `INFO_ICON`); pre-launch, test with every module on (e2e), module-off is a
   separate scenario.

This **replaces** the AHS decision "For You card: no Not Now" (`docs/plans/AHS-contract.md`, 2026-12-17).

## Done when

Proof specs are new unless marked: `tests/e2e/specs/ntb-card.spec.js`, `ntb-bell.spec.js`, `ntb-header.spec.js`
(stubbed backend, Chromium mobile, `?community=e2e` with every module on unless the row says otherwise). Screenshots go in
`docs/qa/ntb/` and are looked at, not only saved.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Card as bullets with the key line in an info note.** The For You notifications card (the AHS card, every variant) shows its steps as a bulleted list (`ul`, one step per `li`, sub-bullets where a step has parts), never one run-on line or a paragraph with bold names in it. It opens with an info note: the circled "i" icon (the same glyph as Help's `INFO_ICON`, accent, `aria-hidden`) + the key line for its reason. iPhone in Safari: "Notifications won't work until you add Commons to your Home Screen." then bullets Share → Add to Home Screen · Open Commons from the new icon and sign in · Turn On Notifications (My Home → Account), then "Already added? Open Commons from your Home Screen." and the WhatsApp line. Switched off / blocked / browser can't: the same shape with that reason's key line ("…until you turn them on", "…until you allow them in Settings", "…in this browser: open Commons in Chrome or Safari") and its steps. EN and AR (AR right-to-left, icon at the start edge = right). | `ntb-card.spec.js` "card: bullets + info note" on **all four variants** (iPhone Safari UA; Chromium no subscription; `Notification.permission` denied; no `PushManager`), each in EN and AR: `.fy.ahs ul > li` count ≥ 3 (iPhone) / ≥ 2 (switched off, blocked, browser can't), the shared info icon visible inside the card's note, key-line text exact, no `\n`-joined `.meta`; fails on `main` (today's card is `.meta` text). Spacing (Zeeshan 2026-12-19: a space after each main bullet and its sub-bullets): on the iPhone variant the gap between main bullets is ≥ 12 px and > the gap to a bullet's own sub-bullets + 6 px, EN + AR. Screenshots `docs/qa/ntb/card-{ios,off,blocked,unsupported}-{en,ar}.png` | PASS: ntb-card 8 variant tests + steps test green; screenshots docs/qa/ntb/card-*.png |
| 2 | **The card has a Dismiss control.** A separate button (never inside the card's link, the INB "Seen ✕" placement: `li > a.fy + button`), label **"Dismiss"** (Title Case; AR twin), ≥ 44×44 px target, kicker and title keep clear of it. Present on every variant of the notifications card; no other For You card gains one. | `ntb-card.spec.js` "dismiss button": `#ntbDismiss` is a `button` not inside `a.fy`, bounding box ≥ 44×44, text "Dismiss" / AR; `button-case.spec.js` (existing) passes | PASS: ntb-card row 2 test; button-case.spec.js green in full suite |
| 3 | **Dismiss first warns that notifications won't work.** Tapping Dismiss opens a `dialog.sheet` (the app's window, never `window.confirm` or an overlay `div`) titled "Notifications won't work": the reason line for this phone (as row 1) in the shared info note (circled "i"), then bullets: "A red bell at the top will remind you; tap it for the steps." Buttons **"Dismiss Anyway"** and **"Keep Card"** (Title Case, nothing touching). Keep Card, Esc, or a tap outside → window closes, card still there, nothing stored; focus back on Dismiss. EN and AR. | `ntb-card.spec.js` "dismiss warns" (EN + AR): dialog `open`, title + reason text inside the info note with the shared info icon visible, `ul > li` present, both buttons; Keep Card / Esc / outside tap → card visible and `localStorage.getItem("jc_ntb_card_off")` null. Screenshots `docs/qa/ntb/dismiss-warning-{en,ar}.png` | PASS: ntb-card row 3 (EN, AR); dismiss-warning-{en,ar}.png |
| 4 | **Confirmed → the card is gone on this phone for good, no server call.** Dismiss Anyway → card removed at once, `localStorage["jc_ntb_card_off"] = "1"`, the bell appears in the header without a reload (when notifications are off), and **no network request** is made by the dismissal. After a reload, a visit to Events and back, sign-out + sign-in, and turning notifications on then off again, the card stays gone. A fresh browser context (another phone) shows the card again. | `ntb-card.spec.js` "dismissed stays dismissed": request listener counts 0 requests between the tap and the card's removal; reload → no `.fy.ahs`; navigate `events/` → hub → none; sign out/in (stubs) → none; new context → `.fy.ahs` visible | PASS: ntb-card row 4 (0 requests, flag, reload, events and back, sign out/in, new context) |
| 5 | **Bell: when it shows.** One rule: the card was dismissed on this phone (`jc_ntb_card_off`) **and** notifications are off on this phone → the bell shows. "Off" = iPhone not from the Home Screen (`jcPushState()` "ios"), browser can't (`"unsupported"`), blocked (`"denied"`), or switched off (`"ok"` with no subscription on this device, or `jc_push_status.this_device` false). Hidden when: card not dismissed (any state); notifications on (subscription + `this_device` true); the status read fails (advice only, as the AHS card). It appears after Turn Off and disappears after Turn On on My Home without a reload. | `ntb-bell.spec.js` "bell shows only when dismissed + off": the four off states (UA / permission / no `PushManager` / stubbed `jc_push_status`) × dismissed → `#ntbBell` visible; not dismissed → count 0; on (`this_device` true) → 0; failing `jc_push_status` → 0; My Home Turn On (permission granted) → bell gone, Turn Off → bell back, no reload | PASS: ntb-bell row 5 tests (4 states, on, status read fails, Turn On/Off without reload) |
| 6 | **Bell: where and how it looks.** On **every signed-in page** (every page that draws the tab bar: Commons home, Events, Bookings, Pets, Cats, The Community, Marketplace, My Home, Organizer Tools, Metrics), in the same header spot: immediately before the language button (left of it in English; mirrored, right of it, in Arabic). **Not** on Help (incl. `/help/install/`), legal, or account (sign-in / sign-up / join) pages. A bell with a slash through it, stroked in `--jc-danger` (a new glyph: the icon set has no bell); a `button`, ≥ 44×44 px target, accessible name "Notifications are off" / AR "الإشعارات متوقفة", `aria-haspopup="dialog"`; the slash + name mean colour is never the only signal. | `ntb-bell.spec.js` "bell on every signed-in page": loops the 10 pages (organizer persona for admin/metrics), asserts `#ntbBell` is the language button's previous element sibling, computed `color` = the `--jc-danger` value, box ≥ 44×44, `aria-label` EN + AR; loops `help/`, `help/install/`, `help/notifications/`, `legal/privacy/`, `legal/terms/`, `account/` → count 0. `a11y.spec.js` (existing) passes. Screenshots `docs/qa/ntb/bell-{hub,events,home}-{en,ar}.png` | PASS: ntb-bell row 6 (10 pages EN+AR, 6 pages none); a11y.spec.js green; bell-*.png |
| 7 | **Bell's modal names the reason and links to its steps.** Tapping the bell opens a `dialog.sheet` (`.sheethead` h2 "Notifications are off" + Close), body as bullets with the info note. One reason per state, each with its link: **iPhone, not on Home Screen** → "Commons isn't on your Home Screen yet; on iPhone, notifications only work from there" + steps → **See the Steps** → `help/install/`; **switched off** → "Notifications are switched off on this phone" → **Turn On Notifications** → `home/?tab=account#notifications`; **blocked in Settings** → "Notifications are blocked in this phone's / browser's settings" (the existing `wp_denied_ios` / `wp_denied` wording) → **How to Unblock** → `help/notifications/#blocked`; **browser can't** → "This browser can't show notifications; open Commons in Chrome (Android) or Safari (iPhone)" → **See the Steps** → `help/install/`. Close, Esc and a tap outside close it; focus returns to the bell. EN and AR (AR right-to-left). | `ntb-bell.spec.js` "modal per reason": each of the 4 states, EN + AR: dialog `open`, reason text exact, link `href` ends with the path above (resolved from a module page and from the hub), `ul > li` present, info icon present; Close / Esc / outside → closed + `document.activeElement` is `#ntbBell`. Same spacing check on the iPhone window, EN + AR (the warning window has one bullet: n/a). Screenshots `docs/qa/ntb/bell-modal-{ios,off,blocked,unsupported}-{en,ar}.png` | PASS: ntb-bell row 7 (4 reasons x EN/AR x hub and module page); bell-modal-*.png |
| 8 | **Compact language button.** The language button (`#langBtn`) on every page is round, ≥ 44×44 px, showing **"ع"** in English and **"EN"** in Arabic, with an accessible name naming the language it switches to ("العربية" / "English"); same round look as the **?** (border, surface, `--jc-radius-pill`). Other controls are unchanged: the ? (30 px) and a window's Close (a pill). Tapping it still switches language everywhere it does today. | `ntb-header.spec.js` "compact language button": on the hub, Events, My Home, Help, legal, account pages: box ≥ 44×44, width = height ±1, text "ع" / "EN", `aria-label` set; `#jcHelpBtn` is 30×30 and a window's Close (`#ntbBellSheetClose`) stays a pill, as on `main`; existing language-switch specs (`landing.spec.js`, `shell.spec.js`, `help.spec.js`) pass | PASS: ntb-header row 8 (compact button already on main from HLF #143; asserted here) |
| 9 | **Header never wraps.** At 320, 375 and 393 px wide, EN and AR, with a long community name (stubbed config name ≥ 40 characters, EN and AR) and back + ? + bell + language all present: the header is one row (its height equals the single-row height, the tallest of its controls, ±1 px), nothing overflows the viewport, every control is fully on screen; the name ends in "…" only when it doesn't fit and shows in full with a short name ("Jubail"). Same on the Commons home header (brand + bell + language). | `ntb-header.spec.js` "header stays one row" (3 widths × EN/AR × {events page with back, hub} × {long, short name}): `.topbar` / hub `header` height ≤ single-row height + 1, `scrollWidth ≤ clientWidth`, each button's rect inside the viewport, name `scrollWidth > clientWidth` ⇔ long name; fails on `main` at 320 px with the bell present. Screenshots `docs/qa/ntb/header-{320,375,393}-{en,ar}-{events,hub}.png` | PASS: ntb-header row 9 (3 widths x EN/AR x long/short x events + hub); header-*.png |
| 10 | **Module-off scenario.** With Events, Bookings and Pets switched off for the community, the bell still shows (dismissed + off) on the Commons home, My Home and every page still on, the header still fits (row 9 at 320 px), and the card still dismisses. | `ntb-bell.spec.js` "modules off": stubbed config with Events, Bookings and Pets off → on the hub, the card shows, Dismiss → warning → Dismiss Anyway → card gone and `jc_ntb_card_off` = "1"; then bell on hub + `home/` + the remaining module pages; row 9's 320 px check on `home/` | PASS: ntb-bell row 10 (modules off, 320 px) |
| 11 | **Nothing else breaks.** The AHS card's other behaviour (which variant shows, its link, absent when on / no push key / read fails, to-do tier order, 4-card cut, leaves after Turn On via Back), the Seen ✕ News cards, Turn On / Turn Off / Send Me a Test, the sign-up "Stay in the loop" step, the install page, the **?** button, the bottom bar and its padding all behave as before. Every new string has an AR twin. | Specs once locally in Chromium: `ahs-foryou.spec.js` (its "no dismiss" assertion replaced by NTB's, as decided below; its card-text assertions now read the bulleted card and pin the exact text: key line, each bullet, sub-bullets), `ahs-install.spec.js`, `ahs-signup.spec.js`, `push.spec.js`, `push-groups.spec.js`, `home-v2.spec.js`, `inb.spec.js`, `fym.spec.js`, `landing.spec.js`, `shell.spec.js`, `help.spec.js`, `hlp-help.spec.js`, `button-case.spec.js`, `strings-parity.spec.js`, `a11y.spec.js`, `desktop.spec.js`, `section-names.spec.js`; **full mobile suite in CI green**; CI `design-guard.yml` green | PASS: full mobile suite 1580/1580 locally via .claude/verify.sh; CI to confirm; design-guard OK |
| 12 | **Shared-file rules kept.** In protected files the branch only adds lines inside the `NTB` marked blocks. Every change to an **existing** line of a protected file (the expected ones are listed under "Changes to existing lines" below) is written in `docs/plans/NTB-shared-changes.md` for Zeeshan's review and applied only at integration, after his OK. New strings live in `commons/assets/strings/ntb.js` (EN + AR). | `git diff origin/main -- <protected files>` on the lane branch shows only `+` lines inside the NTB markers; `NTB-shared-changes.md` lists each existing-line change with its diff; `strings-parity.spec.js` passes | PASS: protected files (app.css, nav.js, landing.js) only gain lines inside NTB blocks; changes listed in docs/plans/NTB-shared-changes.md; strings-parity green |
| 13 | **Help pages.** The Help site says what changed: Notifications → "For You and notifications" (EN + AR) describes the bulleted card, Dismiss + its warning, the red bell and the iPhone Safari / Home Screen app difference. Getting started → "The Commons home" (EN + AR) says Help opens in its own tab and, from the iPhone Home Screen app (iOS 17 or later), in Safari (re-agreed 2026-12-21 with row 11). No Help page describes the language button's size, so its change needs no Help text. | `git diff origin/main -- commons/help/content-start.js`; `hlp-help.spec.js`, `hlp-links.spec.js`, `help.spec.js` green in the full suite | PASS: section updated EN + AR; full suite green |

Re-agreed 2026-12-21 (Zeeshan): #6: "the order of icons should be notifications off, help, and language... so when notifications are on then the red bell icon will disappear and the help and language will still be in their own spots": order bell · ? · language (mirrored in Arabic); the bar's gaps no longer change when the bell shows. Proof `ntb-bell.spec.js` row 6 (bell right before the ?, ? right before language) and "the ? and language keep their spots whether the bell shows or not" (Commons home + event page, EN + AR: same x/y with and without the bell). Help (Notifications) updated EN + AR: "just before the ? and language buttons". Replaces "immediately before the language button" in row 6.
Re-agreed 2026-12-21 (Zeeshan): #8: the letter ع "should float in the middle of the circle": its ink centre is within 1 px of the circle's centre with Apple fonts (what iPhones draw), within 2 px with CI's Linux fonts (measured 1.5 px there) (it was 2.4 px low in Chromium, 2.9 px in WebKit); proof `ntb-header.spec.js` row 8 ink-centre check.
Re-agreed 2026-12-21 (Zeeshan): #6: "The bell icon circle shouldnt be bigger than the other two icons": the bell is the same 30 px circle as the ? and the language button, its tap area stays 44 px tall (as on the language button); proof `ntb-bell.spec.js` row 6 (30×30, same as the ?, points 20 px above and below the centre still hit it). Replaces "44×44 px target" in row 6.
Re-agreed 2026-12-21 (Zeeshan): #9: with the real name "Jubail Commons" the event page's top bar ends in "…" at 375 and 393 px (EN; AR fits), found by the intent check's FIX. Zeeshan: "yes, merge NTB and plan the stacked name next", i.e. NTB merges with the real name allowed to end in "…" on event pages; the stacked name ("Jubail" over a small "Commons", his mockup 2026-12-21) follows as its own change and makes it fit. Row 9's proof stays as is: the short-name case ("Jubail") is exactly what the stacked name will show on the top line. The bell is a 30 px circle (row 6 re-agreed the same day).
Re-agreed 2026-12-20 (self): #3: Check wording tightened to what is built (the reason line sits in the shared info note, then the bullets); same behaviour, same proof.
Re-agreed 2026-12-20 (self): #8: the proof's `#jcHelpClose` no longer exists (HLF #143 made the ? a link); the unchanged-size check is now the ? (30 px) and a window's Close (still a pill), asserted in `ntb-header.spec.js`.
Re-agreed 2026-12-20 (self): #11: names the `ahs-foryou.spec.js` card-text assertions, rewritten for the bulleted card and pinned exactly (no looser than before).
Re-agreed 2026-12-20 (self): #1, #7: Proof tightened with the bullet-spacing check (intent-check FIX, Zeeshan 2026-12-19 19:23Z).
Re-agreed 2026-12-20 (self): #12: Check wording follows the lane rule given for this build (the branch only adds lines inside the NTB blocks; every existing-line change is listed in `NTB-shared-changes.md`); tighter than "the approved ones", same proof.
Accepted 2026-12-21 (**Zeeshan**, in session: "Yes, accept NTB rows 3 and 8"): the self re-agreed wording of #3 (the reason line inside the shared info note) and #8 (the ? button and a window's Close as the unchanged-size check, since `#jcHelpClose` no longer exists).
Re-agreed 2026-12-21 (**Zeeshan**, in session: "The help button and footer link should open in a different window/tab... and if the app is saved on the homescreen, it should open in the default browser... Also, the language button circle is too big"; then his Activity Playbook method for iPhone): #8, #11 changed, nothing lowered.
- **#8:** the language button is the **same 30px circle as the ?** (was ≥ 44×44 px), round, 'ع' / 'EN', named for the language it switches to; its **tap area stays 44px tall** (an invisible strip above and below it, never sideways past the header edge). Proof: `ntb-header.spec.js` row 8 (30×30 on 6 pages; a tap 20px above and below the centre still hits it) and `hlf-help.spec.js` compact-language-button tests (30×30, EN + AR); row 9's one-row header checks still pass.
- **#11:** the **?** and the footer Help link **always open Help in its own tab** (`target="_blank"`, `rel="noopener"`; the app screen stays as it was), replacing 2026-12-19's same-tab-unless-typed; inside Help the footer Help link stays in Help's tab. **In the app saved to the Home Screen on iPhone / iPad (iOS 17+)** the tap opens the Help page **in Safari** (`x-safari-https://`, undocumented by Apple; no fallback timer, so never two copies; if an iOS update breaks it the tap does nothing, and the fix is to remove that branch). Android's saved app gets the new tab, which Android hands to the browser or a browser view depending on version. Help's back arrow always goes up a level (the "back to the app screen" history step, HLF row 14, is gone with the same-tab rule). Proof: `hlf-help.spec.js` "the ? and footer Help open Help in a new tab", "inside Help, the footer Help link stays in Help's tab", "Help opened from the app (its own tab)", the iPhone-app Safari test, every module's `helpLands` (new tab, app screen unchanged), `hlp-links.spec.js` footer test.

Intent check (session d66c4df4): round 1 on e88d7439 = FIX (no row covered the space after each main bullet and its sub-bullets). Tightened as above; re-run recorded below.

## Decided

Decided (Zeeshan, 2026-12-19): **the card is dismissable, with a warning first.** "this particular card should be
dismissable but pop a warming that notifications will not work". Replaces AHS "For You card: no Not Now" (2026-12-17).

Decided (Zeeshan, 2026-12-19): **bell in every "off" case once the card is dismissed.** His answer: "Every 'off' case
(Recommended)": "One rule: notifications off on this phone and the card dismissed → bell. The modal names the reason: not
on Home Screen (iPhone), switched off, blocked in Settings, or browser can't do them, each with its link."

Decided (Zeeshan, 2026-12-19): **bell on every signed-in page.** His answer: "Every signed-in page (Recommended)": "Same
header spot on Events, Bookings, Pets, My Home, etc., so the warning follows them around. Not on Help, legal or sign-in
pages."

Decided (Zeeshan, 2026-12-19): **a dismissed card never comes back on this phone.** His answer: "Never; bell is the
reminder (Recommended)": "Dismissed on this phone stays dismissed (kept on the phone only, no server data). The bell and
its modal are the standing reminder; the card returns only if they sign in on another phone."

Decided (Zeeshan, 2026-12-19): **compact language button.** His answer: "A. Compact language button (Recommended)":
"Language button becomes a round 44pt button ('ع' / 'EN') like the ?; bell sits left of it; the community name gets '…'
only if still too long on small phones."

Decided (Zeeshan, standing): instructions as bullets + sub-bullets; key info with the circled "i"; build and test with
every module on, module-off as its own scenario (row 10).

**Changes to existing lines of protected files (expected).** Zeeshan's picks above approve the *behaviour* (round
language button, bell left of it, card dismissable); the *line edits* still go through `docs/plans/NTB-shared-changes.md`
for his review (lane rule, CLAUDE.md §11) and are applied at integration after HLF merges, one lane at a time:
- `commons/assets/app.css`: the language button's look (round, 44 px) and the top bar's name truncation, scoped to
  `#langBtn` / the top bar so other `.lang` buttons are unchanged (row 8, 9). The hub's own `#langBtn` rule in
  `commons/assets/home.css` (not protected) changes the same way.
- `commons/assets/nav.js`: the top bar gains the bell (called from `jcTabBar`, which only signed-in pages draw, beside
  `jcBanner`); `jcHelp` inserts the **?** before the bell when the bell is there, so the order is ? · bell · language.
- `commons/assets/landing.js`: the AHS card (`ahsCard`, `fyCardHtml`) becomes bullets + info note + Dismiss (rows 1–4);
  the AHS comment "No Not Now (Zeeshan 2026-12-17)" is replaced.
- `commons/assets/strings.js`: `toggle_label` becomes "ع" (EN) / "EN" (AR) so every page's language button changes from
  one line; the full language names for its accessible name are new keys in `strings/ntb.js`. If the accessible name
  needs a shared setter, it goes in `jcSetLang` (`strings.js`) as one listed changed line, else in the
  NTB block.
Any further existing-line change found during the build is added to the same file, never applied on the lane branch.

Decided (Claude): **the Dismiss applies to the one notifications card in all its variants** (iPhone install, switched
off, blocked, browser can't). It is one card that adapts to the phone (AHS), and Zeeshan's "One rule: … the card
dismissed → bell" covers all four reasons, so a card that couldn't be dismissed in three of them would leave no way to
reach the bell there.

Decided (Claude): **the warning is the app's `dialog.sheet`, not `window.confirm`.** Design §7 ("never a custom overlay
`div`") and the bullets rule: a browser confirm box can't show bullets or Arabic right-to-left reliably.

**Decided (Zeeshan 2026-12-20, "ok with your reco on bell dismissed"): reading A. iPhone Safari vs the Home Screen app.** "On this phone" is stored in this browser's storage
(`localStorage["jc_ntb_card_off"]`, no account field, no server call, as his pick says). On iPhone, Safari and the Home
Screen app keep separate storage, so a card dismissed in Safari would **show again the first time Commons is opened from
the Home Screen icon** (while notifications are still off there). Keeping it gone there too needs data beyond the
phone's browser storage (an account flag), which his pick excluded ("no server data"). Row 4's proof follows his answer;
he picked A: browser storage; the card shows once more in the Home Screen app.

Decided (Claude): **how "off" is read, with no new server load.** Nothing runs unless the card was dismissed on this
phone. Then: iPhone not from the Home Screen, browser can't, blocked, or no subscription on this device → off, decided
on the phone with no call. Only a phone that has a subscription asks `jc_push_status` (the same read the AHS card uses)
to confirm `this_device`; a failed read shows no bell (advice, never the only path; the Notifications section says its
own error).

Decided (Claude): **"left of the language button" mirrors in Arabic** (the bell sits on the language button's start
side: left in English, right in Arabic), as every other top-bar control does (design §1, RTL rules).

Decided (Claude): **the compact language button is on every page**, not only signed-in ones: one shared look for one
control (design §8 rule 2); Help, legal and account pages get the round button but no bell.

Decided (Claude): **"signed-in page" = a page that draws the bottom tab bar (`jcTabBar`)**: the Commons home (signed
in), Events, Bookings, Pets, Cats, The Community, Marketplace, My Home, Organizer Tools, Metrics. The account page
(sign-in / sign-up / join, incl. "Stay in the loop"), Help and legal pages don't draw it.

Decided (Claude): **the info icon is promoted, not copied**: Help's `INFO_ICON` and its note style become one shared
piece used by Help, the card and both windows (design §8 rule 2; design-guard blocks copied rule bodies).

Decided (Claude): **bell glyph** = a new inline SVG (bell outline + diagonal slash, `currentColor`, coloured by
`--jc-danger`), like the back arrow and info icon; the dots-only icon family (`icons.js`) has no bell and stroked UI
glyphs already live beside it.

## Prior Art (Step 1b)

| Building block | Existing version | Decision |
|---|---|---|
| Device push state | `jcPushState()`, `jcPushIos()`, `jcPushApis()`, `jcPushSub()`, `jcPushStatus()` (`assets/push.js`) | REUSE (push.js is loaded on every signed-in page that doesn't load it yet: script tag added) |
| The card | AHS `ahsCard()` / `ahsRead()` + `fyCardHtml()` (`assets/landing.js`), `.fy.todo` (`home.css`) | EXTEND (bullets, info note, Dismiss) |
| A button beside a For You card | INB "Seen ✕": `li.fynews > a.fy + button.btn.ghost.fyseen`, 44 px, over the top end corner (`landing.js` `inbSeenHtml`, `home.css`) | REUSE the placement and look |
| Install steps text | `strings/ahs.js` (`ahs_ios_*`, `ahs_fy_s*`, `ahs_already`, `ahs_wa_ios`), `install.js` | REUSE wording; card bullets from these where they fit |
| Blocked / unsupported wording | `wp_denied_ios`, `wp_denied`, `wp_unsupported` (`strings/wp.js`), `ahs_fy_open_m` | REUSE |
| Info icon + note | `INFO_ICON` + `.hlpnote` / `.hlpinfo` (`help/help.js`, `help/help.css`, #132) | PROMOTE to shared (one copy) |
| Window | `dialog.sheet > .sheethead (h2 + Close)` + `.acts` row (`jcHelpOpen` in `nav.js`, `jcKeySheet` in `map.js`; design §7) | REUSE |
| Round top-bar button | `.topbar .help-btn` (round, border, surface; `app.css`) | REUSE the look for `#langBtn` and the bell |
| Header slot | `.topbar` (`jcBack`, `jcHelp` in `nav.js`); hub `header .hdr-actions` (`commons/index.html`, `home.css`) | EXTEND |
| Signed-in page hook | `jcTabBar()` → `jcBanner(cfg)` (`nav.js`): runs on exactly the signed-in pages | REUSE (bell drawn from the same call) |
| Name truncation | `.topbar a.home span{overflow:hidden; text-overflow:ellipsis; white-space:nowrap}` (`app.css`) | REUSE (keep it, prove it with row 9) |
| Bell glyph | none: no bell in `icons.js` or anywhere in `commons/` | NEW |
| Phone-only flag | `localStorage` already used for language / chosen community (JWC) | REUSE the pattern (new key `jc_ntb_card_off`) |

## Screens to match

| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| For You notifications card with bullets + Dismiss | INB News card with Seen ✕ (`docs/qa/inb/`) and the AHS card today (`docs/qa/ahs/`) | MATCH (placement); DEPART only for the bulleted body |
| Dismiss warning window | Help "?" sheet (`jcHelpOpen`) and WSH Share window (`dialog.sheet .acts`) | MATCH |
| Bell modal | Help "?" sheet | MATCH |
| Info note in card / windows | Help key-info note (`docs/qa/hlb/` getting-started screenshots) | MATCH |
| Top bar with bell + round language button | Top bar today with the round **?** | MATCH (round controls); DEPART: language pill → round |
| Hub header | Commons home header today | MATCH |

## Premortem

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Lane collision | Yes: HLF is editing `nav.js` (? button) and the footer now | Build starts after HLF merges, rebased on `main`; row 12 |
| 2 | Header squeeze on small phones / Arabic | Yes: back + name + ? + bell + language at 320 px | Row 9 measures one row at 3 widths × EN/AR × long name |
| 3 | Bell lies (says off when on, or on when off) | Medium: local subscription vs server row can disagree | Subscribed phones confirm with `jc_push_status`; failed read → no bell (row 5) |
| 4 | Silent failure | The bell hides on a failed read | Deliberate (advice only); My Home's Notifications section still shows the error |
| 5 | Users notice it behaves differently | iPhone: card returns once in the Home Screen app (separate storage) | Decided by Zeeshan 2026-12-20: reading A (see Decided) |
| 6 | Data / PII | None: one `localStorage` flag, no server field | Row 4 asserts no request |
| 7 | Global CSS blast radius | `.lang` class is shared by Close and ? | Row 8 scopes the change to `#langBtn` and checks the others unchanged |
| 8 | Scale / cost | At most one `jc_push_status` per page draw, and only on dismissed + subscribed phones | None needed (free tier) |
| 9 | Colour-only signal / contrast | Red bell on dark bar | Slash + accessible name; `--jc-danger` on `--jc-bg` well above 3:1 (dark theme is the app's only theme on these pages) |

**Riskiest:** row 9 on Arabic at 320 px with a long community name: four 44 px controls leave little room, so the name
may end in "…" on most small phones. That is what the pick allows; screenshots show how much is left.

## Out of scope

- The **?** button's behaviour, the footer Help link (HLF).
- Any server-side dismissal, per-account memory, or a dismissed-card return after a time.
- A dismiss on any other For You card; Not Now anywhere else.
- Bell on Help, legal, or account pages (Zeeshan: "Not on Help, legal or sign-in pages").
- Step illustrations for the install page (AHS follow-up).
- Light theme contrast for the bell (no signed-in page uses it).
Superseded 2026-12-21 by NTB2 (`docs/plans/NTB2-contract.md`, Zeeshan: "we should show both"): row 5's "bell only once the card is dismissed" and risk 8's "a read only on dismissed + subscribed phones" no longer hold; the bell shows with the card, at one shared status read per page view. Row 3's warning line now reads "The red bell at the top stays; tap it for the steps."
