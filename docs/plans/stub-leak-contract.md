# stub-leak — contract
Status: written by the builder under /ship-pr step 2 (no /plan-change: a fix to the test harness Zeeshan asked for on 2026-12-23)
Plan: none — "yes fix the leak and open a PR" (Zeeshan, 2026-12-23), after the investigation that found browser tests calling the real Commons project (`jc_hit_v2` adds to the live visit counts)

The four checks shown to Zeeshan before building, plus row 5 for the config that must keep reaching the real site.
Commands run from `tests/e2e`. "Main's bug back" = `git show origin/main:tests/e2e/specs/stub.js > specs/stub.js; git show origin/main:tests/e2e/specs/landing.spec.js > specs/landing.spec.js` (undo: `git checkout -- specs/stub.js specs/landing.spec.js`).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | No test run contacts anything outside the machine | With the fix: `TRIPWIRE_STRICT=1 npx playwright test --project=mobile '/landing\.spec\.js$' '/hlf-help\.spec\.js$'` exits 0 and prints no `tripwire:` line (these two files made all 33 outside requests of a full run on main). | |
| 2 | A new tab opened from a stubbed page gets the fake backend | `hlf-help.spec.js` "HLF: the ? and footer Help open Help in a new tab…" fails with main's bug back and passes with the fix. | |
| 3 | A future unstubbed page fails the run | With main's bug back, the command of row 1 exits 1 with `tripwire: … request(s) tried to leave this machine` naming `qrpxfssdeeuzmsmlbtbu.supabase.co:443`. | |
| 4 | Nothing else broke | `bash .claude/verify.sh` green (full Chromium suite); `npx playwright test --project=webkit` all passed; this PR's `e2e` and `e2e-webkit` checks green. | |
| 5 | The real-backend smoke config is untouched by the tripwire | `node -e 'const c=require("./playwright.smoke.config.js"); console.log(c.globalSetup, c.use.proxy)'` prints `undefined undefined`. | |
