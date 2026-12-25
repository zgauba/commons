// REAL-BACKEND smoke test (plan D6) — no stubs. Hits the live JubailCommons project
// in the dedicated `e2e` community, never `jubail`. Run deliberately, not in CI:
//   E2E_JOIN_CODE=<code> E2E_EMAIL=<real mailbox> npx playwright test -c playwright.smoke.config.js --project=mobile
// The e2e join code comes from jc_code_bootstrap('e2e','join') — never commit it.
// Side effects: one auth user and ONE deliberate BAD_CODE, which advances jc_join_fail_count by 1 —
// that is the price of proving the 200+{"error"} contract against the real server.
// The auth user is deleted at the end, after a failure too, if it had joined. One that never joined can't be
// (jc_account_delete needs a member): jc_purge_orphan_users removes it after 30 days. The CLEANUP line printed at the
// end says which; if it says "failed", or the run was stopped by hand, delete the account it names yourself.
const { test } = require("@playwright/test");
const { smokeRun, LIMITS } = require("./steps");

// The clicks and the clean-up are in steps.js; specs/sgn-signup.spec.js drives the same ones on the stubbed backend in CI.
const CODE = process.env.E2E_JOIN_CODE;
// Supabase Auth rejects reserved domains (example.com → email_address_invalid), so
// use a plus-address on a real mailbox: E2E_EMAIL=you@gmail.com → you+commons-smoke-<ts>@gmail.com.
// Nothing is sent (email confirmation is off) and the run deletes the account.
const BASE = process.env.E2E_EMAIL || "";
const EMAIL = BASE.replace("@", "+commons-smoke-" + Date.now() + "@");
const PASSWORD = "smoke-" + Date.now() + "-pw";
const NUMBER = String(Date.now() % 100000);

test("join (wrong code, then right) → home, pin → sign out/in → delete account", async ({ page }) => {
  test.skip(!CODE || !BASE.includes("@"), "set E2E_JOIN_CODE and E2E_EMAIL");
  test.setTimeout(LIMITS.total);
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  console.log("ACCOUNT", EMAIL);
  await smokeRun(page, { code: CODE, email: EMAIL, password: PASSWORD, number: NUMBER, name: "Smoke Test" });
});
