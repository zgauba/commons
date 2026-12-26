# MHA — shared changes (for Zeeshan's review at integration)

Lane rule (`docs/plans/PARALLEL-lanes.md`): this branch edits **no** protected file. The app works without the changes
below; they only remove a string nothing reads any more and bring two documents up to date.

## S1. `commons/assets/strings.js`: remove the unused `set_title` (EN + AR)

The screen and Help now use `mha_bar` ("Bottom Bar & Start Page", `strings/mha.js`).

- EN, under the `/* R3a: your bar + start page … */` comment, before:
  ```js
      set_title: "Bottom bar and start page",
  ```
  after: line deleted.
- AR, same place in the second object, before:
  ```js
      set_title: "الشريط السفلي وصفحة البداية",
  ```
  after: line deleted.
- Proof: `grep -rn "set_title" commons tests/e2e/specs` finds nothing after it; `strings-parity.spec.js` (EN/AR parity,
  every key the app asks for exists), `hlp-help.spec.js`, `hlf-help.spec.js`.

## S2. `docs/plans/ROADMAP.md`: MHA status

- Location: the entry "MHA: My Home → App becomes a list of rows".
- Before:
  ```
      in English and Arabic. Needs `/plan-change`.
  ```
- After:
  ```
      in English and Arabic.
    - ✓ **Built 2026-12-26** (`docs/plans/MHA-contract.md`): rows, each on its own screen; the address names the screen
      (`?tab=app#notifications`, `#bar`, `#feedback`) and a reload stays on it. Digest settings come with the digest.
  ```
- Why: the plan of record should say what is done. Proof: none needed (document only).

## S3. `docs/architecture.md`: one new line

- Location: directly after the "First-run empty screens (FRM-a, #187, 2026-12-23)" line.
- Before: nothing. After:
  ```
  - [repo] **My Home → App is a list of rows (MHA, 2026-12-26):** `commons/home/home.js` draws `ul.setrows` (`jcSetRowHtml`): Organizer Tools (any admin role) · Notifications · Bottom Bar & Start Page · Ideas & Feedback. The last three open their own screen with `jcBack`; `appScreen` is the address's `#notifications` / `#bar` / `#feedback`, kept so a reload stays there. Unsaved bar choices and a half-written message hold off the auto-update from any My Home screen (`holdReload`). Strings pack `commons/assets/strings/mha.js`, loaded by 28 pages.
  ```
- Why: the manifest describes the App tab nowhere else. Proof: `app-tab.spec.js`.

Applied 2026-12-26 with BNO: S1 (Zeeshan: "Yes"), S2 and S3.
