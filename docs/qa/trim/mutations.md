# TRIM — mutation proofs (contract row 2)

Run 2026-12-22 on branch `test/trim-help-ntb` (base main `3d278b8`), Chromium (`--project=mobile`), one spec at a time, `--retries=0`.
Each proof: apply the one-line change to the app file, run only the named surviving test, restore the file with `git checkout -- <file>`.
Re-run any one: apply the diff by hand (or with the runner below), then `cd tests/e2e && npx playwright test --project=mobile <spec> -g "<grep>" --retries=0`.

## Proofs that hold (the survivor went red; the removal stands)

### P1 — per-screen landing

- Removed test it stands for: R5 hlf-help:37 (the ? on the Bookings list …)
- Survivor: hlf-help:207 "HLF: every app screen has the ? (EN + AR)"
- File: `commons/bookings/bookings.js`
```diff
-name === "list" ? "courts" : null
+name === "list" ? "court" : null
```
- Run: `npx playwright test --project=mobile hlf-help -g "every app screen has the \?" --retries=0`
- Result: **red** (1 failed). Error: Bookings list (en) — Expected pattern: /\/help\/bookings\/$/ / Received string:  "http://localhost:4987/commons/help/bookings/#book"

### P2 — per-screen landing (footer)

- Removed test it stands for: R18 hlf-help:299 (the footer Help follows the screen)
- Survivor: hlf-help:207 "HLF: every app screen has the ? (EN + AR)"
- File: `commons/assets/nav.js`
```diff
-  jcHelpFooter(key);
-  var lb0
+  var lb0
```
- Run: `npx playwright test --project=mobile hlf-help -g "every app screen has the \?" --retries=0`
- Result: **red** (1 failed). Error: Commons home (en): footer Help = ? — Expected: "http://localhost:4987/commons/help/home/#commons-home" / Received: "http://localhost:4987/commons/help/"

### S1 — sampled loop (axe, Arabic)

- Removed test it stands for: R21–R29 hlp-help:199 axe in Arabic on 9 pages
- Survivor: hlp-help:199 "axe: getting-started (ar) …"
- File: `commons/help/help.js`
```diff
-viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
+viewBox="0 0 24 24" ' + (jcLang() === "ar" ? 'role="img"' : 'aria-hidden="true"') + ' focusable="false">' +
```
- Run: `npx playwright test --project=mobile hlp-help -g "axe: getting-started \(ar\)" --retries=0`
- Result: **red** (1 failed). Error: getting-started ar

### S2 — sampled loop (pinned bar)

- Removed test it stands for: R39–R58 hlp-help:555 pinned bar on 10 pages × EN/AR
- Survivor: hlp-help:555 "Help help/getting-started/: top bar and breadcrumb are pinned … (en)"
- File: `commons/help/help.css`
```diff
-.hlpcrumbs{position:sticky;
+.hlpcrumbs{position:static;
```
- Run: `npx playwright test --project=mobile hlp-help -g "Help help/getting-started/: top bar and breadcrumb are pinned.*\(en\)" --retries=0`
- Result: **red** (1 failed). Error: expect(received).toBe(expected) // Object.is equality — Expected: "sticky" / Received: "static"

### C1 — collapsed reasons

- Removed test it stands for: R66 ntb-bell:13 bell shows … : denied
- Survivor: ntb-bell:127 "row 7 bell window names the reason and links to its steps: denied en"
- File: `commons/assets/nav.js`
```diff
-if (!lb || !NTB.reason) { if (b) b.remove(); return; }
+if (!lb || !NTB.reason || NTB.reason === "denied") { if (b) b.remove(); return; }
```
- Run: `npx playwright test --project=mobile ntb-bell -g "row 7 bell window names the reason and links to its steps: denied en" --retries=0`
- Result: **red** (1 failed). Error: locator.click: Test timeout of 30000ms exceeded.

### X2 — cross-file: ntb2 → ntb-bell (+ call to status)

- Removed test it stands for: R79 ntb2:105 (notifications on for this device: neither card nor bell)
- Survivor: ntb-bell:24 "row 5 bell hides when notifications are on here …"
- File: `commons/assets/nav.js`
```diff
-return st.this_device ? null : "off";
+return "off";
```
- Run: `npx playwright test --project=mobile ntb-bell -g "row 5 bell hides when notifications are on here" --retries=0`
- Result: **red** (1 failed). Error: expect(locator).toHaveCount(expected) failed — Expected: 0 / Received: 1

### X3 — cross-file: ntb2 → ntb-card

- Removed test it stands for: R74–R75 ntb2:62 (iPhone Safari, no device gets notifications)
- Survivor: ntb-card:22 "row 1 card: bullets + info note, ios en"
- File: `commons/assets/landing.js`
```diff
-c.ntb = st.devices > 0 ? "iosw" : "ios";
+c.ntb = st.devices >= 0 ? "iosw" : "ios";
```
- Run: `npx playwright test --project=mobile ntb-card -g "row 1 card: bullets \+ info note, ios en" --retries=0`
- Result: **red** (1 failed). Error: expect(locator).toHaveText(expected) failed — Expected: "Notifications won't work until you add Commons to your Home Screen." / Received: "You've added Commons to the Home Screen on one of your devices, and notifications arrive there. To get them on this device too, add Commons to its Home Screen."

### X4 — cross-file: cgt-gate → cns-consent (call order)

- Removed test it stands for: R80 cgt-gate:65 (join → signup, record, jc_join_v2)
- Survivor: cns-consent:36 "row 1: join box text + links; … signup, record, jc_join_v2 in order"
- File: `commons/account/account.js`
```diff
-return jcConsentRecord("join")
-    .then(function(){ return rpc("jc_join_v2", { p_community: jcCommunity(), p_code: joinCode }); })
+return rpc("jc_join_v2", { p_community: jcCommunity(), p_code: joinCode })
+    .then(function(){ return jcConsentRecord("join"); })
```
- Run: `npx playwright test --project=mobile cns-consent -g "row 1: join box text" --retries=0`
- Result: **red** (1 failed). Error: expect(received).toEqual(expected) // deep equality

### K1 — collapsed codes

- Removed test it stands for: R83 cgt-gate:101 (claim answers CONSENT_REQUIRED)
- Survivor: cgt-gate:91 "row 7: join answers CONSENT_REQUIRED …"
- File: `commons/assets/update.js`
```diff
-if (!e || (e.code !== "APP_OUTDATED" && e.code !== "CONSENT_REQUIRED")) return false;
+if (!e || (e.code !== "APP_OUTDATED")) return false;
```
- Run: `npx playwright test --project=mobile cgt-gate -g "row 7: join answers CONSENT_REQUIRED" --retries=0`
- Result: **red** (1 failed). Error: expect(locator).toHaveText(expected) failed — Expected: "A new version of Commons is ready. Tap to refresh."

### X1 — cross-file: help.spec.js → ntb-header (R4 `help:56`, narrow phone 320 px)

- Survivor: `ntb-header:57` "row 9 header stays one row: 320px …" (EN + AR, long + short)
- Three breaks of the 320 px header, each run against the survivor **and** the removed `help:56` (restored from `origin/main` into a throwaway spec file for the run, then deleted):

| Break in `commons/assets/app.css` | Removed `help:56` | Survivor `ntb-header` 320 px |
|---|---|---|
| delete `.topbar a.back{margin-inline:-18px -12px}` inside `@media (max-width:359px)` | passed | passed: not a fault either test guards (discarded as a proof) |
| delete the whole `@media (max-width:359px){…}` block | passed | **red**: "Commons is never cut" (Expected false, Received true) |
| add `@media (max-width:359px){ #langBtn{margin-inline-start:140px} }` (push the language button off the edge) | passed (the header squeezes the name instead) | **red**: "Commons is never cut"; "the place ends in … only when it doesn't fit" |

- Result: the survivor catches both real breaks; the removed test caught neither. The removal stands.

## Proofs that put removed tests back (the survivor stayed green)

### W1 / W2 — collapsed widths (R70–R73 `ntb-header` at 393 px; by the same reasoning R59–R60 `hlp-help:533` at 390 px)

| # | Break in `commons/assets/app.css` | Survivor | Result |
|---|---|---|---|
| W1 | add `@media (min-width:360px){ .topbar{gap:30px} }` | `ntb-header` 375 px EN long | **red** (Error: Commons is never cut) |
| W2 | add `@media (min-width:380px){ .topbar{gap:30px} }` (a rule only above 380 px) | `ntb-header` 375 px and `hlf-help:530` ("headers … fit on one line", 320/375/393) | **green** — while the removed 393 px copies went **red** (2 failed: "Commons is never cut") |

- Outcome (contract rule: "a proof whose survivor stays green puts the removed test back"): the four 393 px copies of `ntb-header` row 9 are back. The "same CSS on both sides of 359 px" argument holds only until a second width rule is added, and that applies equally to the 390 px copies of `hlp-help:533` (tapping a pinned breadcrumb link), so those two are back as well. No width copies are removed by TRIM.

## Coverage of row 2's bar

| Kind (Zeeshan 2026-12-22) | Proofs |
|---|---|
| per-screen landing test | P1 (R5), P2 (R18) |
| sampled loop | S1 (axe Arabic, R21–R29), S2 (pinned bar, R39–R58) |
| collapsed reasons | C1 (R65–R67) |
| collapsed widths | W1, W2 → the width removals went back (none removed) |
| call order | X4 (R80) |
| also: collapsed error codes | K1 (R83) |

Survivor in a different file: X1 (help.spec → ntb-header), X2 (ntb2 → ntb-bell), X3 (ntb2 → ntb-card), X4 (cgt-gate → cns-consent) — 4 (bar: 3).
Holding proofs: P1, P2, S1, S2, C1, K1, X1, X2, X3, X4 — 10 (bar: 8). After every run `git status -- commons` was empty.
