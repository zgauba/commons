# NTB — shared-file changes for Zeeshan's review (applied at integration, one lane at a time)

Lane rule (CLAUDE.md §11, `docs/plans/PARALLEL-lanes.md`): this branch only **added** lines in protected files, each inside
an `/* === NTB (notifications-off bell) additions === … /* === end NTB === */` block at the end of the file
(`commons/assets/nav.js`, `commons/assets/landing.js`, `commons/assets/app.css`). Nothing existing was changed or deleted.
Because of that, two NTB functions **override** same-named originals (a later `function` declaration wins in one script) and one
original function is wrapped. They work as they are; the entries below are the clean edits that remove the leftover originals.
Applying them is optional tidying, not a behaviour change. Each entry: file, location, before → after, why, proving test.

## S1. `commons/assets/landing.js`: drop the superseded originals

| Where | Before → after | Why | Proof |
|---|---|---|---|
| `function ahsCard(card){ … }` (≈ line 446) | delete the whole function; the NTB block's `ahsCard` stays (move it up if wanted) | Two declarations of one name; the later one (NTB) is the live one. The NTB version adds the "dismissed → no card, no read" check and tags the card with its reason | `ntb-card.spec.js`, `ahs-foryou.spec.js` |
| `function fyCardHtml(c){ … }` (≈ line 301) | delete; the NTB block's `fyCardHtml` stays | Same. The NTB version renders the bulleted body and the Dismiss button next to the card's link | `ntb-card.spec.js` "row 2", `inb.spec.js` (Seen ✕ cards unchanged) |
| comment above `ahs`: "No Not Now (Zeeshan 2026-12-17): it leaves when done." (≈ line 431) | → "Dismissable since NTB (Zeeshan 2026-12-19): see the NTB block at the end of this file." | The AHS decision "no Not Now" is replaced by NTB | (comment only) |

## S2. `commons/assets/nav.js`: call the bell from `jcTabBar` instead of wrapping it

| Where | Before → after | Why | Proof |
|---|---|---|---|
| NTB block: `var ntbTabBarCore = jcTabBar; jcTabBar = function(root, active, cfg){ … };` | delete the wrapper; in `jcTabBar`, right after `jcBanner(cfg);` add `ntbBarStart(root);` (a new function in the NTB block holding the wrapper's body: `NTB.root = root \|\| ""; if (!NTB.started) { NTB.started = true; ntbRefresh(); } else ntbDraw();`) | Same behaviour with no reassigned global. Optional | `ntb-bell.spec.js` "row 6 … every signed-in page" |

## S3. Not needed (already in `main` from HLF, #143)

- `commons/assets/strings.js` `toggle_label` ("ع" / "EN") and `lang_switch_name`, and `app.css` `#langBtn` (round, 44 px): HLF applied these (its comment names NTB pick A). NTB adds only the bell and changes nothing there.
- `jcHelp` inserting the **?** before the bell: no edit needed. The bell code re-seats itself just before the language button (a `MutationObserver` on the bar), so the order is ? · bell · language whichever draws first. Proof: `ntb-bell.spec.js` "row 6".

## S4. Help's circled "i": promote to one shared piece (open, not applied)

The contract says "promote `INFO_ICON` + `.hlpnote` to a shared piece". Help pages don't load `nav.js` (so they can't use NTB's `NTB_INFO`),
and Help's own copy is in `commons/help/help.js` + `help.css` (`.hlpinfo`), not protected. The NTB info icon + note live in the NTB blocks
(`NTB_INFO`, `ntbNote`, `.ntbnote`, `.ntbinfo` in `app.css`, which every page loads). To make them one copy: Help would switch to `.ntbnote` / `.ntbinfo` and
drop `.hlpinfo` / `.hlpnote` (`help/help.css`, `help/help.js`). The glyph is identical. Not done here: it edits existing Help lines and shipped Help look; say if you want it.
Design-guard passes today because the two rule bodies differ (`.ntbinfo` is not a copy of `.hlpinfo`).

## S5. `docs/plans/ROADMAP.md` (protected)

At integration: the NTB entry (≈ lines 796–797) status → shipped with the PR number; the AHS decision "For You card: no Not Now"
(`docs/plans/AHS-contract.md`) is replaced by NTB's dismissable card (this lane's contract already says so; the AHS file is not edited).

## S6. `commons/assets/api.js` (protected): Help opens in its own tab (Zeeshan 2026-12-21, applied in this branch)
Zeeshan asked for it directly in session ("The help button and footer link should open in a different window/tab ... if the app is saved on the homescreen, it should open in the default browser"), so it is made here, not proposed:
- The `a[data-help-link]` click handler: always `target="_blank"` + `rel="noopener"` (inside Help: same tab); in the iOS 17+ Home Screen app, `location.href = "x-safari-" + href` instead (his Activity Playbook method). Replaces the same-tab-unless-typed rule and its `jc_help_from_app` marker.
- Deleted as dead: `jcTypedForms`, `jcFormKey`, the `input` listener, `jcTypedInput`, `jcSelectChanged` (only that rule used them).
- `commons/help/content.js` (not protected): the back arrow's history step and `jcHelpFromApp` / `JC_HELP_DEPTH` removed (nothing sets the marker now).
- `commons/assets/app.css` (protected): the 30px language button is **added inside the NTB block** (overrides HLF's 44px rule; fold into that rule at integration).

## Not a shared-file change, listed so nothing is missed

- Every page that loads the strings gained one line `<script src="…assets/strings/ntb.js"></script>` after `hlp.js` (28 HTML pages; required by `strings-parity.spec.js`, "every pack file is loaded"). Additions only.
- `commons/assets/push.js` (not protected): `jcPushChanged()` after Turn On / Turn Off, so the bell updates without a reload. Two existing lines of `jcPushTurnOn` / `jcPushTurnOff` gained a `.then(jcPushChanged)` tail.
- `commons/help/content-start.js` (not protected): the Notifications → "For You and notifications" section, EN + AR (Help pages row).
- `tests/e2e/specs/ahs-foryou.spec.js` (not protected): two assertions that read the card's old one-line `.meta` text now read its bullets.
