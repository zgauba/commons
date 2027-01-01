# LSI: a Marketplace or Borrow notification opens its listing after signing in
Status: written 2027-01-01. Tier 2 (screen logic, no data change). Found while building NTK. Zeeshan was told on 2027-01-01 that it would be fixed ("if you're signed out when you tap one, you land on the home page after signing in, not on the listing") and answered: "Go ahead and do and fix what you need to, and see if anything else can be done in parallel."

Cause: `marketplace.js` already asks sign-in to come back to `../marketplace/?listing=<id>`, but `jcSafeNext` in `commons/assets/api.js`, the list of addresses sign-in may return to, doesn't hold it, so the Commons home opens. Change: one added line there (protected file, additions only). No other address is allowed.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Signed out, a tap on a notification about a listing (Marketplace or Borrow) asks to sign in, then opens that listing | `push.spec.js`, the existing tap loop, "a listing", signed out first: now expects the listing; both browsers |  Pass: failed on the old code (Chromium); green in #305's `e2e` and `e2e-webkit`, on `c6472d60` |
| 2 | Someone who isn't a member yet comes back to the listing after joining, as with a pet's link | The same allowed list and the same way back in `marketplace.js`: `home.spec.js`, the `jcSafeNext` test |  Pass: `home.spec.js` in the same runs; the joining journey itself was read by the reviewer, not driven by a test |
| 3 | Nothing else gets in: a malformed listing id, an extra parameter or another site still ends on the Commons home | `home.spec.js`, the `jcSafeNext` test, with refused examples for listings |  Pass: `home.spec.js` in the same runs; security review: no findings |
| 4 | Everything else still works | GitHub's `e2e` and `e2e-webkit` |  Pass: `e2e` and `e2e-webkit` green on #305, `c6472d60` |

Prior art: the pet link in the same list (R5b-1): MATCH. Screens to match: no screen changes. Help pages: none, nothing described there changes.
