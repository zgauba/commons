# BNO review, 2026-12-26

Names on Bottom Bar & Start Page no longer run into their buttons. Tier 2: styles, plus a wrapper around the buttons in `home.js` (first classed as tier 1; the evaluator corrected that). Contract: `docs/plans/BNO-contract.md`.

- **Before:** at 375 px "Marketplace" and "The Community" ran under "Hidden"; at 320 px every name did.
- **After:** at 375 px every built-in name fits beside its buttons ("The Community" and the Arabic Pets name on two lines). Where a name doesn't fit (320 px, or a long name set by an organizer), its three buttons go under it together.
- **Pictures looked at:** `docs/qa/bno/bar.jpg`, `docs/qa/bno/notifications.jpg`; before and after, EN and AR, 320 and 375 px. Notifications rows only gain a little room for their text.
- **First try dropped:** without the wrapper a single arrow went to the next line.
- **Tests:** `app-tab`, `shell`, `push`, `push-groups`: 116 passed (Chromium). Full suite and WebKit in CI.
- Also in this change: the MHA status lines (S2, S3 of `docs/plans/MHA-shared-changes.md`) and the digest findings in the ROADMAP.
- **Failed once on GitHub (WebKit, Arabic):** the new test gave the fake push device an incomplete value; its setup crashed and WebKit then skipped the script that sets Arabic. A fault in the test, not the app. Fixed; `app-tab` run again on both engines.
