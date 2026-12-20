# "Steps for other phones" link — review note (2026-12-20)

Tier 1 (copy, one small branch in the link helper). Zeeshan 2026-12-20: "Yes re-label it "Steps for other phones"".

## What changed
- My Home → Notifications ends with a link to Help → Save Commons as an app. Where this phone's steps are already shown right above it, the link now reads **"Steps for other phones"** / «خطوات الهواتف الأخرى».
- Where no steps are shown above it (another Android browser: "open this page in Chrome first"), it still reads "See the steps", since there it is the way to them.
- `jcInstallLinkHtml(root, stepsAbove)` in `commons/assets/install.js`; its two callers in `commons/home/home.js` say which case they are.

## Help pages
Checked under the Help-files rule: no Help page mentions this link's text. No change needed.

## Proof
- `ahs-install`, `push`, `ahs-signup`, `sgn-signup` specs (mobile): 88 passed.
- iPhone Safari test checks the link reads "Steps for other phones" (EN) and «خطوات الهواتف الأخرى» (AR); another-Android-browser test checks it still reads "See the steps".
- With main's old `install.js`, the iPhone test fails, so it catches a revert.

No reviewer agent (tier 1, cosmetic).
