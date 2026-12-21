# NTB code review, 2026-12-20

Reviewer: `code-reviewer` (tier 2, screen logic), read HEAD ba6cb8f. Scope: card bullets + Dismiss + warning, bell + window, push.js event, strings pack, Help text, specs. Local runs: full mobile suite 1580/1580 (`.claude/verify.sh`, before the review fixes); `ntb-*`, `ahs-foryou` 57/57 after them; design-guard OK.

## Findings

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | MEDIUM | Focus lost after Dismiss Anyway on the hub (the Dismiss button is redrawn away) | Fixed (5cbbe94): focus moves to the bell (else the For You box); asserted in `ntb-card.spec.js` row 4 |
| 2 | MEDIUM | Bell doesn't check the server has a push key, which the card requires | Accepted: the flag is only set from the card, which needs the key; a community that later drops its key is a rare operator action, and Turn On then says its own error |
| 3 | LOW | Language-button click listener added each time the bell is redrawn | Fixed (5cbbe94): bound once |
| 4 | LOW | bfcache `pageshow` on the hub still reads push status after dismissal | Accepted: no UI effect; the dismissal itself makes no request (asserted) |

Override-and-wrap pattern (`ahsCard`, `fyCardHtml`, `jcTabBar`): reviewed correct and safe; cleanup edits are in `docs/plans/NTB-shared-changes.md` S1/S2.

## Plan conformance

| Plan row | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| Done when 1–13 | FOLLOWED | reviewer table; specs `ntb-card`, `ntb-bell`, `ntb-header` |
| Prior Art: reuse push state, INB placement, `dialog.sheet`, ahs/wp strings, `jcTabBar` hook | FOLLOWED | nav.js / landing.js NTB blocks |
| Prior Art: promote the info icon to one shared copy | NOT FOLLOWED, DEPART | Help pages don't load `nav.js`; open as S4 in `NTB-shared-changes.md` for Zeeshan |
| Screens to match (6 rows) | FOLLOWED | `docs/qa/ntb/*.png`, looked at |

## Evaluator

Three rounds (cap). Round 1 (5cbbe94): NOT READY (rows 3, 8, 11, 12 + intent). Round 2 (a8a33f3): NOT READY (rows 7, 8, 11 + intent; 3 HUMAN). Round 3 (0929aa0, contract e88d7439, CI green on that head): PASS 11 · FAIL 2 · HUMAN 2 → NOT READY.

| Row | Round 3 verdict | Why / next |
|---|---|---|
| 3 | HUMAN | re-agreed (self) wording: reason line in the info note instead of a body bullet; Zeeshan to accept |
| 8 | HUMAN | re-agreed (self) proof: `#jcHelpClose` no longer exists (HLF #143); ? stays 30 px, new window's Close stays a pill; Zeeshan to accept |
| 10 | FAIL | modules-off test checks bar height + overflow at 320 px but not every control inside the viewport / name cut only when long (row 9's full check) |
| intent check | FAIL | no recorded intent PASS for the contract as first committed (5dd5dd07; recorded FIX, then ASK on round 2). Not fixable by the builder: Zeeshan's call |

EVALUATOR: NOT READY head=0929aa0f6a3e279db36cc00950787b3b7f023a33 contract=e88d7439

## After round 3 (no further evaluator round: the 3-round cap is spent; for Zeeshan to accept)

| Item | What changed |
|---|---|
| Intent check | Run in session d66c4df4 (where his NTB words and his "ok with your reco on bell dismissed" are recorded). Round 1 on contract e88d7439: **FIX**, one gap: his 19:23Z rule "a space after each major bullet and its sub-bullets" had no row. Applied (tightening only): rows 1 and 7 proofs now measure the gap between main bullets vs a bullet's own sub-bullets (card and bell window, iPhone variant, EN + AR; `ntb-card.spec.js`, `ntb-bell.spec.js` `bulletGaps`), `.ntbsteps` gap 8→14 px, a Re-agreed line for #1, #7, stale status line and premortem row 5 updated. Round 2 on the file as committed: **INTENT: PASS contract=4680d39f** (the verdict is recorded here, not in the contract, so the hash stays what it judged). Known cosmetic leftover: the contract's "Plan:" status line reads garbled; fixing it would change the hash. |
| Row 10 (was FAIL) | The modules-off test now runs row 9's full check at 320 px on the hub, My Home, Cats, The Community and Marketplace, in EN and AR, with a long and a short name: one row, every control inside the viewport, no overflow, the name cut only when long. 8/8 on Chromium and WebKit locally. |
| Row 3 (HUMAN) | Unchanged. Re-agreed (self): the reason line is in the info note instead of a body bullet; the bell line is now worded exactly as the Check quotes it ("…remind you; tap it for the steps."). Zeeshan to accept. |
| Row 8 (HUMAN) | Unchanged. Re-agreed (self): `#jcHelpClose` no longer exists; the proof is the ? at 30×30 and a window's Close staying a pill. Zeeshan to accept. |
| Screenshots | The "denied" screenshots are renamed `blocked` as the contract says (`card-blocked-*`, `bell-modal-blocked-*`). |

## Round 2, 2026-12-21: Help in its own tab, iPhone Home Screen → Safari, 30 px language button (adce94b)

Reviewer: `code-reviewer`, read adce94b (diff + surrounding code). Result: **0 Critical / 0 High**.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | MEDIUM | iPad Home Screen apps don't take the Safari route: iPadOS 13+ Safari reports a Mac user agent with no iOS version, so they fall through to a new tab (likely in-app) | Accepted: Zeeshan's ask and the Help copy are about iPhone; a Mac-UA + touch check can't tell iPadOS 16 (where `x-safari-` does nothing) from 17, and a dead tap is worse than an in-app tab |
| 2 | LOW | `nav.js` comment still described "new tab when a form has typed input" | Fixed: says always its own tab, Safari from the iPhone Home Screen app on iOS 17+ |
| 3 | LOW | Five test titles still named the removed typed-input detection | Fixed: renamed to "Help opens in a new tab, typed input not lost" |
| 4 | LOW | Help line didn't say the Safari route needs iOS 17+ | Fixed: EN and AR now say "(iOS 17 or later)" |

Reviewer notes kept: the "inside Help stays in the same tab", iOS 16 and Safari-not-standalone tests are guards (they pass on the old code too); the new-tab, iOS 17 hand-off and 30 px / 44 px tap tests fail on the old code. The language button's `::after` tap strip is vertical only, checked at 320 px.

## CI fixes, 2026-12-21 (test timing only, no app change)

- `ntb-card.spec.js` row 4: counted the Commons home's own on-load push-status read as the dismissal's request on a slow runner. Now waits for `#foryou[data-ahs-read]` first; the "no request from the dismissal" assertion is unchanged. 15/15 repeated.
- `update.spec.js` (pre-existing, failed once on WebKit CI): fixed 800 ms sleeps assumed the updater's baseline check had run; on a slow runner the deploy could land first and become the baseline. Now waits for the checks by count (`fakeDeploy().polls`), no sleeps left in the file. 40/40 (Chromium + WebKit, ×5).
