// The real-backend smoke test's walk through the app, kept apart from the run itself so CI can drive the same clicks
// against the stubbed backend (specs/sgn-signup.spec.js, "SMK …"). A new required box or step in sign-up then fails
// there, not months later in a run that only happens by hand. Nothing here may depend on which backend answers.
// smokeRun is the entry: the walk, then the clean-up.
const { expect } = require("@playwright/test");

const SLOW = { timeout: 15000 };   // the live project's answers
const step = (page) => page.locator("#sgnStep");

// who: { code, email, password, number, name } · returns once the account has been deleted through My Home
async function smokeWalk(page, who) {
  await page.goto("account/?view=join&community=e2e");
  await expect(page.locator(".who")).toContainText("e2e");

  // wrong code: the real server answers HTTP 200 + {"error":"BAD_CODE"}
  await page.locator("#code").fill("WRONGCODE1");
  await page.locator("#go").click();
  // Create Your Account (1 of 4): the name (SN-2) and the terms box (CNS) are required
  await page.locator("#email").fill(who.email);
  await page.locator("#password").fill(who.password);
  await page.locator("#dname").fill(who.name);
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(/That code didn't work/, SLOW);
  await expect(page.locator(".who").first()).toContainText(who.email);

  // right code, same account: the terms box is asked for here too and keeps the tick → a new member goes on to claim
  await page.locator("#code").fill(who.code);
  await expect(page.locator("#cnsJoin")).toBeChecked();
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/, SLOW);
  await expect(page.locator("h1")).toHaveText("Your Home", SLOW);
  await expect(step(page)).toContainText("Step 2 of 4");

  // claim a home in the e2e village (unique number per run); the "shows on the map" box is required (CNS)
  await page.locator('[data-village="test-village"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill(who.number);
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();

  // the pin is required (T5.2): save it where the map opens
  await expect(page.locator("h1")).toHaveText("Pin Your Home", SLOW);
  await page.locator("#savePin").click();

  // Stay in the loop (4 of 4, SGN) → Later → the Commons home (FRM-d), which names the home
  await expect(page.locator("h1")).toHaveText("Stay in the loop", SLOW);
  await page.locator("#loopLater").click();
  await expect(page).toHaveURL(/\/commons\/$/, SLOW);
  await expect(page.locator("#tagline")).toHaveText("Villa " + who.number + " · Test Village", SLOW);

  // My Home, Household tab
  await page.goto("home/");
  await expect(page.locator(".homehead b")).toHaveText("Villa " + who.number, SLOW);
  await expect(page.locator(".members li")).toHaveCount(1);

  // real jc_me_get shape: nothing still owed (the name saved, the current terms agreed)
  const me = await page.evaluate(() => rpc("jc_me_get"));
  expect(me.community).toBe("e2e");
  expect(me.home.number).toBe(who.number);
  expect(me.home.pin_set_at).toBeTruthy();
  expect(me.account.display_name).toBe(who.name);
  expect(me.consent.needed).toBe(false);

  // sign out (Account tab), wrong password, sign back in → straight to the Commons home
  await page.locator("#mh-account").click();
  await page.locator("#signOut").click();
  await expect(page).toHaveURL(/\/commons\/$/, SLOW);
  await page.goto("account/");
  await page.locator("#email").fill(who.email);
  await page.locator("#password").fill("not-the-password");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Email or password is incorrect.", SLOW);
  await page.locator("#password").fill(who.password);
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/, SLOW);

  // delete through the real My Home screen (UC-H1/H3) — the cleanup path itself
  await page.goto("home/?tab=account");
  await page.locator("#delConfirm").fill("DELETE");
  await page.locator("#delete").click();
  await expect(page).toHaveURL(/\/commons\/$/, SLOW);
}

// ms. action: one click or page load. walk + cleanup end well inside total (the test's own limit), so a control that was
// renamed, or a server that hangs, can never use up the time the clean-up needs.
const LIMITS = { action: 15000, walk: 100000, cleanup: 30000, total: 150000 };

// p, or an error once ms have passed
function within(ms, what, p) {
  let timer;
  return Promise.race([p, new Promise((_, no) => { timer = setTimeout(() => no(new Error(what + " took over " + ms + " ms")), ms); })])
    .finally(() => clearTimeout(timer));
}

// Deletes this run's account, whatever state the walk left it in, on a page of its own. It signs in as who.email first
// (the walk may have stopped while signed out) and deletes only if the server says that is who signed in.
//   gone    no such account: the walk deleted it, or never made it
//   deleted deleted here, and signing in no longer works
//   left    never joined, so jc_account_delete refuses it; jc_purge_orphan_users removes it after 30 days
//   failed: …  look for the account by hand
async function smokeCleanup(context, who) {
  const page = await context.newPage();
  page.setDefaultTimeout(LIMITS.action);
  await page.goto("account/");
  return page.evaluate(async ({ email, password }) => {
    const signIn = () => jcDb.auth.signInWithPassword({ email, password });
    const refused = (r) => !!r.error && r.error.code === "invalid_credentials";
    try {
      const r = await signIn();
      if (refused(r)) return "gone";
      if (r.error) return "failed: sign-in, " + (r.error.code || r.error.message);
      if (String(r.data.user.email).toLowerCase() !== email.toLowerCase()) return "failed: signed in as another account, nothing deleted";
      try { await rpc("jc_account_delete", { p_confirm: "DELETE" }); }
      catch (e) { return e.code === "NOT_MEMBER" ? "left" : "failed: delete, " + (e.code || e.message); }
      return refused(await signIn()) ? "deleted" : "failed: the account can still sign in";
    } catch (e) { return "failed: " + (e.code || e.message); }
  }, { email: who.email, password: who.password });
}

const SAY = { gone: "no account left", deleted: "account deleted", left: "auth user left (never joined), purged after 30 days" };

// The whole run: the walk, then always the clean-up. The walk's failure is the one thrown, never hidden by the clean-up's.
// opts (CI's tests): walk = other steps, limits = shorter ones, log
async function smokeRun(page, who, opts = {}) {
  const limits = Object.assign({}, LIMITS, opts.limits), log = opts.log || console.log;
  const context = page.context();
  page.setDefaultTimeout(limits.action);
  let failed = null, out;
  try { await within(limits.walk, "the walk", (opts.walk || smokeWalk)(page, who)); }
  catch (e) { failed = e || new Error("the walk failed"); }
  try {
    out = await within(limits.cleanup, "the clean-up", (async () => {
      if (failed) await page.close();          // a walk cut off mid-way must not go on clicking
      return smokeCleanup(context, who);
    })());
  } catch (e) { out = "failed: " + e.message; }
  log("CLEANUP " + (SAY[out] || out) + " · " + who.email);
  if (failed) throw failed;
  // the walk ends by deleting the account through My Home, so nothing may be left for the clean-up
  if (out === "gone") return;
  throw new Error((out === "deleted" || out === "left" ? "My Home's Delete did not remove the account" : "could not confirm the account is gone")
    + "; clean-up: " + (SAY[out] || out));
}

module.exports = { smokeRun, LIMITS };
