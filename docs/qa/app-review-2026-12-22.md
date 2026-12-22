# APP review: My Home "App" tab (2026-12-22)

Contract: `docs/plans/APP-contract.md`. Tier 2 (screen logic: My Home tabs, deep-link routing, Help). App only, no
schema or RPC change.

## code-reviewer (read-only, before the fixes below)

Verdict: approve; 0 critical, 0 high, 2 medium, 3 low.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | medium | `app-tab.spec.js` row 9: the module-off Notifications check could not fail (groups are drawn only with a device; the stub has none) | Fixed: row 9 runs with one device, plus an all-on control test; mutation A1 (module filter ignored) now goes red |
| 2 | medium | row 5 `#bar`: the section is near the top of App anyway, so "in view" passed without a scroll | Fixed: every old link also asserts the page scrolled (`scrollY > 0`); mutation A2 (no `scrollIntoView`) goes red |
| 3 | low | row 4 covers drafts only; Saved / banner / Turn On rely on the re-pointed specs | Kept: those specs (`home`, `shell`, `push`, `push-groups`, `feedback`, `update`) are in the local run and CI |
| 4 | low | two comments in `home.js` still said "Account tab" | Fixed |
| 5 | low | the fragment match is exact and case-sensitive | Kept: the app makes only these three fragments |
| — | nit | AR Help bullet read "التطبيق: التطبيق: …" | Fixed: the repeated word removed |

Confirmed by the reviewer: the redirect touches only `tab` (`invite`, `view`, `next`, `community` kept); each section
drops its fragment once and the URL ends `?tab=app`; `pushPaint` / `wireFeedback` / `wireShell` are safe when their
section is on the other tab; drafts (`shellDraft`, `fbDraft`, `draftName`) survive tab switches; no link sends people to
Account for a moved thing (allowed leftovers only).

## Mutations (Chromium, on the committed branch, each restored)

| # | Broken | Test | Result |
|---|---|---|---|
| A1 | `pushGroups` ignores the module switches | row 9 "with Events, Bookings and Pets off" | red: 2 Events groups, expected 0 |
| A2 | `#bar` no longer scrolls to the section | row 5 `?tab=account#bar` | red: scrollY 0 |
| A3 | no fragment → App redirect | row 5 | red: 4 old links stay off App; plain `?tab=account` still passes |

## Screens looked at (`docs/qa/app/`, 375 px, organizer)

- `app-tab-en.png` vs `ref-account-main-en.png` (today's Account tab on `main`): the same Organizer Tools button,
  "Bottom bar and start page" panel with Save Commons as an app inside, Notifications, Ideas & Feedback, same panels,
  headings and spacing; no new heading inside the tab. The tab row reads Home · Household · Account · App, all on screen.
- `account-tab-en.png`: signed in as + Sign Out, Your name + Save, Leave This Home, Delete My Account; nothing else.
- `app-tab-ar.png`, `account-tab-ar.png`, `ref-account-main-ar.png`: right to left, four tabs fit, same order mirrored.
- `help-app-en.png` / `help-app-ar.png`: "The app" section after "Your account", the four things as bullets.

## Tests

- Chromium, the row 10 specs plus every re-pointed spec: 654 passed, 0 failed. `app-tab.spec.js`: 19 passed.
- Full suite, Chromium + WebKit: CI on the PR.

## CI round 1 fixes (2026-12-22)

- **Row 1 failed on Linux WebKit** (run 51067152327, webkit shard 1): at 320px the four tabs overflowed by 16px (EN) and
  also in AR. Measured locally: at 320px the tabs fill the row to the pixel in both languages (Chromium and macOS
  WebKit: 284 of 284), so any wider font (Linux WebKit's fallback, a larger iOS text size) pushes App off the edge.
  Fix: `commons/home/home.css` (module CSS, not a protected file), below 360px only: tab gap 4→2px and side padding
  6→2px, which frees 38px. Same reasoning as the existing 320px topbar rule in app.css (Linux WebKit draws bold Latin wider).
  The row 1 assertion message now carries the tab widths, so a future failure shows the numbers.
- **home.spec.js:193 failed once on local WebKit under load** (`jcSafeNext` not defined yet): an old race on main too
  (it passes 3/3 alone on both branches). The URL commits before the Join page's scripts run; the test now waits for the
  function before calling it. A one-line test fix; no app change.
- Local after both: `app-tab` + `home` on WebKit and Chromium, 112 passed.

## Evaluator round 1 fixes (2026-12-22)

- Rows 4 and 10 (`test weakened`): the `home.spec.js` #bar test had lost its scroll assertions when it was re-pointed.
  Restored for both links (`?tab=app#bar`, old `?tab=account#bar`): the section's top < 40 and `scrollY > 0`, with a
  control (no `#bar`: `scrollY` 0, top > 100). Mutation A2 (`sec.scrollIntoView()` removed) now turns it red:
  "Expected: < 40, Received: 141".
- Row 6: the redirect's comment in `home.js` quoted the old link literally; reworded ("the Account tab's old
  #fragments"). The row 6 grep now shows only the contract's allowed leftovers.
- Local: home + app-tab on Chromium, 56 passed; the #bar test on WebKit passed.
- CI on 753136e: webkit shard 2 failed `hds2-flash.spec.js:51` ("page.goto … interrupted by another navigation"), the
  sign-in redirect race already on main and fixed in TCL (#174, 032d7a0). The same one-line test fix is cherry-picked
  here so this PR's CI proves the suite; identical lines, so whichever merges second sees no conflict.

## Evaluator round 2 and acceptance (2026-12-22)

- Evaluator round 2: PASS 10, HUMAN 1 (row 11). `EVALUATOR: NOT READY head=e37fedb contract=c3b94066`, with row 11 as
  the only open item. A2 re-run by the evaluator: home:242 and app-tab row 5 both red.
- Row 11: Zeeshan accepted S1–S5 on 2026-12-22 ("merge all and accept"), recorded in `APP-shared-changes.md`.
- origin/main (with #174 TCL) merged into the branch, with no conflicts. The branch has no `waitForTimeout`, and every
  screenshot is behind `SHOT_DIR`.
