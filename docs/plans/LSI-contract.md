# LSI: a Marketplace or Borrow notification opens its listing after signing in
Status: written 2027-01-01. Tier 2 (screen logic, no data change). Found while building NTK. Zeeshan was told on 2027-01-01 that it would be fixed ("if you're signed out when you tap one, you land on the home page after signing in, not on the listing") and answered: "Go ahead and do and fix what you need to, and see if anything else can be done in parallel."

Cause: `marketplace.js` already asks sign-in to come back to `../marketplace/?listing=<id>`, but `jcSafeNext` in `commons/assets/api.js`, the list of addresses sign-in may return to, doesn't hold it, so the Commons home opens. Change: one added line there (protected file, additions only). No other address is allowed.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Signed out, a tap on a notification about a listing (Marketplace or Borrow) asks to sign in, then opens that listing | `push.spec.js`, the existing tap loop, "a listing", signed out first: now expects the listing; both browsers | Pass: failed on the old code (Chromium); green in #305's `e2e` and `e2e-webkit`, on `05356eac` |
| 2 | Someone who isn't a member yet comes back to the listing's link after joining. Listings are shown only to members with a home, so without one they get Claim My Home there, and after claiming and pinning it that listing opens | `home.spec.js`, the `jcSafeNext` test (the way back after joining); `marketplace.spec.js`, "LSI: a listing's link without a home", driven from the link to the open listing; both browsers | Pass: both tests in the same runs, on `05356eac`; pictures in `docs/qa/lsi/` |
| 3 | Nothing else gets in: a malformed listing id, an extra parameter or another site still ends on the Commons home | `home.spec.js`, the `jcSafeNext` test, with refused examples for listings | Pass: the same runs; security review of the allowed address: no findings |
| 4 | Everything else still works | GitHub's `e2e` and `e2e-webkit` | Pass: `e2e` and `e2e-webkit` green on #305, `05356eac` |

Re-agreed 2027-01-01: #2: the evaluator's round 1 found that somebody who has just joined has no home, and the database shows listings only to members with one (`jc_market_get`, `NO_HOME`), so "as with a pet's link" could not be true: they met a message without a button. The Check now says what they get, and it has a test that drives the journey. Zeeshan agreed, 2027-01-01: asked "is it right that someone without a home must claim one before seeing a listing?", answered "Yes".

Prior art: the pet link in the same list (R5b-1): MATCH. Screens to match: the listing page without a home | the Marketplace list without a home (`jcEmptyHtml`, `mk_no_home`): the same sentence and button, MATCH. Help pages: none, nothing described there changes.
