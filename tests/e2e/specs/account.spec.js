// Account page: sign in, join (code-first), T3 error contract, reset/recover.
const { test, expect } = require("@playwright/test");
const { oneQ } = require("./hlf-x");
const { stubBackend, ok, raise, session, fakeJwt, MEMBER_NO_HOME, MEMBER, CONFIG } = require("./stub");
const { looks, LIGHT, DARK } = require("./theme-pick");
const { settle } = require("./settle");
const mco = require("./mco-backend");

const joined = { member: false };
// jc_me_get answers NOT_MEMBER until jc_join_v2 succeeds — the real server's behaviour.
function joinFlowRpc(joinHandler) {
  joined.member = false;
  return {
    jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN")
      : joined.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER")),
    jc_join_v2: (a, ctx) => {
      const r = joinHandler(a, ctx);
      if (r.status === 200 && !(r.body && r.body.error)) joined.member = true;
      return r;
    },
  };
}

async function signIn(page, password) {
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill(password);
  await page.locator("#go").click();
}

test("sign in → member → lands on Commons", async ({ page }) => {
  const { calls } = await stubBackend(page);
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page).toHaveURL(/\/commons\/$/);
  expect(calls.some((c) => c.name === "token:password")).toBe(true);
});

test("wrong password shows a friendly error, stays on sign-in", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/");
  await signIn(page, "nope");
  await expect(page.locator("#msg")).toHaveText("Email or password is incorrect.");
  await expect(page.locator(".stepbar")).toHaveCount(0);   // no step line, so no bar (RB3-h2)
  await expect(page.locator("#go")).toBeEnabled();
});

test("join: code first → account → jc_join_v2 with community + code → in", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: joinFlowRpc(() => ok(MEMBER_NO_HOME)) });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/)  // new member → claim your home;
  const join = calls.find((c) => c.name === "jc_join_v2");
  expect(join.args).toEqual({ p_community: "jubail", p_code: "ABCD-EFGH-JK" });
  expect(join.signedIn).toBe(true);
});

// SN-2 (Zee 2026-12-09): the name is REQUIRED at sign-up (was optional, 2026-11-17). SGN (2026-12-19): marked * with
// no explanation under it. Saved after jc_join_v2 (the RPC needs a member).
test("SN-2 name required on the account step: marked *, no explanation, saves it after joining", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: Object.assign(joinFlowRpc(() => ok(MEMBER_NO_HOME)),
    { jc_display_name_set: () => ok(MEMBER_NO_HOME) }) });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await expect(page.locator("label:has(#dname)")).toHaveText("Your name*");
  await expect(page.locator("label:has(#dname)")).not.toContainText("optional");
  await expect(page.locator("#dname")).toHaveAttribute("required", "");
  await expect(page.locator("#dnameHelp")).toHaveCount(0);                 // SGN: no explanation
  await page.locator("#dname").fill("  Sam  ");
  await page.locator("#back").click();                                   // Back keeps what was typed
  await page.locator("#go").click();
  await expect(page.locator("#dname")).toHaveValue("  Sam  ");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  const names = calls.filter((c) => c.name === "jc_display_name_set");
  expect(names.map((c) => c.args)).toEqual([{ p_name: "Sam" }]);
  const order = calls.map((c) => c.name).filter((n) => n === "jc_join_v2" || n === "jc_display_name_set");
  expect(order).toEqual(["jc_join_v2", "jc_display_name_set"]);             // after joining, never before
});

test("SN-2 name required on the account step: empty (or only spaces) → 'Please enter your name', no account made", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: joinFlowRpc(() => ok(MEMBER_NO_HOME)) });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#dname").fill("   ");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Please enter your name.");
  await expect(page).toHaveURL(/account\//);
  expect(calls.some((c) => c.name === "signup")).toBe(false);
  expect(calls.some((c) => c.name === "jc_join_v2")).toBe(false);
});

// SN-2: a failed save still joins; the server's mark stays, so the name screen asks again straight away
test("a failed name save never blocks joining: the name screen asks again", async ({ page }) => {
  const st = { saved: false };
  const me = () => Object.assign({}, MEMBER_NO_HOME, { account: { email: "a@example.com", display_name: null, name_needed: !st.saved } });
  const { calls } = await stubBackend(page, { rpc: Object.assign(joinFlowRpc(() => ok(me())), {
    jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : joined.member ? ok(me()) : raise("NOT_MEMBER")),
    jc_display_name_set: () => raise("NETWORK_GLITCH") }) });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#dname").fill("Sam");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Your Name");
  expect(calls.some((c) => c.name === "jc_join_v2")).toBe(true);
  expect(calls.some((c) => c.name === "jc_display_name_set")).toBe(true);
});

// T3 contract: a wrong code is HTTP 200 + {"error":"BAD_CODE"}. Treating it as
// success would route a non-member into the app — this test fails if rpc() does.
test("BAD_CODE (200 + error body) is a failure; retry with the same account works", async ({ page }) => {
  let attempt = 0;
  const { calls } = await stubBackend(page, { rpc: Object.assign(joinFlowRpc(() =>
    (++attempt === 1 ? ok({ error: "BAD_CODE" }) : ok(MEMBER_NO_HOME))), { jc_display_name_set: () => ok(MEMBER_NO_HOME) }) });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("WRONG");
  await page.locator("#go").click();
  await page.locator("#dname").fill("Sam");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(/That code didn't work/);
  await expect(page).toHaveURL(/account\//);
  await expect(page.locator(".who")).toContainText("a@example.com");
  await page.locator("#code").fill("RIGHT-CODE");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/)  // new member → claim your home;
  expect(calls.filter((c) => c.name === "signup").length).toBe(1);
  expect(calls.filter((c) => c.name === "jc_join_v2").length).toBe(2);
  // the name typed before the wrong code is saved once, after the retry joins — never on the failed attempt
  expect(calls.filter((c) => c.name === "jc_display_name_set").map((c) => c.args)).toEqual([{ p_name: "Sam" }]);
});

test("RATE_LIMITED (raised) shows try-later copy", async ({ page }) => {
  await stubBackend(page, { rpc: joinFlowRpc(() => raise("RATE_LIMITED")) });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Too many attempts. Try again later.");
});

test("email already registered → offer sign-in", async ({ page }) => {
  await stubBackend(page, { auth: { signup: () => ({ status: 422, body: {
    code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered" } }) } });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("That email already has an account. Sign in instead.");
  // C1: the way to Sign In is right there, the email handed over, the password next
  await expect(page.locator("#toSigninTaken")).toBeVisible();
  await expect(page.locator("#toSigninTaken")).toHaveText("Sign In");
  await page.locator("#toSigninTaken").click();
  await expect(page.locator("h1")).toHaveText("Sign In");
  await expect(page.locator("#email")).toHaveValue("a@example.com");
  await expect(page.locator("#password")).toBeFocused();
});

test("email taken, then a too-short password: the Sign In offer goes away (only the latest answer counts)", async ({ page }) => {
  await stubBackend(page, { auth: { signup: () => ({ status: 422, body: {
    code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered" } }) } });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("#toSigninTaken")).toBeVisible();
  await page.locator("#password").fill("short");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toContainText("8");
  await expect(page.locator("#takenRow")).toBeHidden();
});

test("shared phone: a display name typed for one email is never saved to a different account that signs in", async ({ page }) => {
  const { calls } = await stubBackend(page, {
    rpc: joinFlowRpc(() => ok(MEMBER_NO_HOME)),
    auth: { signup: () => ({ status: 422, body: { code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered" } }) },
  });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#dname").fill("Sam");
  await page.locator("#go").click();
  await page.locator("#toSigninTaken").click();
  await page.locator("#email").fill("someone-else@example.com");      // a different person signs in on this phone
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Join Your Community");
  await page.locator("#go").click();                                   // joins with the kept community code
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  expect(calls.some((c) => c.name === "jc_display_name_set")).toBe(false);
});

test("email taken → Sign In → the code typed before is kept (straight back to the code step)", async ({ page }) => {
  await stubBackend(page, {
    rpc: joinFlowRpc(() => ok(MEMBER_NO_HOME)),
    auth: { signup: () => ({ status: 422, body: { code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered" } }) },
  });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await expect(page.locator("#takenRow")).toBeHidden();          // only after the server says the email is taken
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await page.locator("#toSigninTaken").click();
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Join Your Community");
  await expect(page.locator("#code")).toHaveValue("ABCD-EFGH-JK");
});

test("sign-up without a session (confirmation drifted ON) is said out loud", async ({ page }) => {
  const { calls } = await stubBackend(page, { auth: { signup: (b) => ok({ id: "x", email: b.email, aud: "authenticated" }) } });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  // C3: not an error — Sign In with the email filled in, the next step said in green, no second Create Account
  await expect(page.locator("h1")).toHaveText("Sign In");
  await expect(page.locator("#msg")).toHaveText("Check your email to confirm your account, then sign in.");
  await expect(page.locator("#msg")).toHaveClass(/\bok\b/);
  await expect(page.locator("#email")).toHaveValue("a@example.com");
  await expect(page.getByRole("button", { name: "Create Account" })).toHaveCount(0);
  expect(calls.some((c) => c.name === "jc_join_v2")).toBe(false);
});

test("Create Your Account: no privacy promise on the join screen (Zeeshan 2026-12-16); Create Account on the first screen", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await expect(page.locator("#dname")).toBeVisible();
  await expect(page.locator("#privacy, #privacyMore")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("third parties");
  await expect(page.locator("body")).not.toContainText("First-party");
  const vh = page.viewportSize().height;
  await expect.poll(async () => { const b = await page.locator("#go").boundingBox(); return b && b.y + b.height; }).toBeLessThanOrEqual(vh);
});

test("short password is refused client-side before any request", async ({ page }) => {
  const { calls } = await stubBackend(page);
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("short");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(/at least 8 characters/);
  expect(calls.some((c) => c.name === "signup")).toBe(false);
});

test("signed in but not a member → straight to the code step", async ({ page }) => {
  await stubBackend(page, { rpc: joinFlowRpc(() => ok(MEMBER_NO_HOME)) });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator(".who")).toContainText("a@example.com");
  await expect(page.locator("#signOut")).toHaveText("Sign out");   // a text link here (C4); Sign Out buttons keep Title Case
});

// RMV rows 10c and 11: never finished joining, or removed by an admin: the same screen, the only place to delete the account
for (const lang of ["en", "ar"]) test(`signed in but not a member (${lang}): a quiet link opens the delete box; DELETE typed → deleted and signed out`, async ({ page }) => {
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  let down = true, answer;
  const { calls } = await stubBackend(page, { rpc: Object.assign(joinFlowRpc(() => ok(MEMBER_NO_HOME)), {
    jc_account_delete: () => (down ? new Promise((done) => { answer = () => done(raise("SOMETHING_ELSE")); }) : { status: 204, body: null }) }) });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  const link = page.locator("#toDelete"), box = page.locator("#delBox"), msg = page.locator("#delMsg");
  await expect(link).toHaveText({ en: "Delete my account", ar: "احذف حسابي" }[lang]);
  await expect(box).toHaveCount(0);
  const gap = (a, b) => page.evaluate(([x, y]) => Math.round(document.querySelector(y).getBoundingClientRect().top - document.querySelector(x).getBoundingClientRect().bottom), [a, b]);
  await expect.poll(() => gap(".who", "#form")).toBe(12);
  const look = (id) => page.locator(id).evaluate((n) => { const s = getComputedStyle(n); return [s.color, s.fontSize, s.textDecorationLine, s.backgroundColor]; });
  expect(await look("#toDelete")).toEqual(await look("#signOut"));
  await link.click();
  await expect(box.locator("p.help")).toHaveText({ en: "This deletes your account for good.", ar: "يُحذف حسابك نهائياً." }[lang]);
  await expect(box.locator("label")).toHaveText({ en: "Type DELETE to confirm", ar: "اكتب DELETE للتأكيد" }[lang]);
  await expect.poll(() => gap("#toDelete", "#delBox")).toBe(12);
  await link.click();
  await expect(box).toHaveCount(0);
  await link.click();
  await page.locator("#delete").click();
  await expect(msg).toHaveText({ en: "Type DELETE to confirm.", ar: "اكتب DELETE للتأكيد." }[lang]);
  expect(calls.some((c) => c.name === "jc_account_delete")).toBe(false);
  await page.locator("#delConfirm").fill("DELETE");
  await page.locator("#delete").click();
  await expect.poll(() => typeof answer).toBe("function");   // the server has it and hasn't answered yet
  await expect(link).toBeDisabled();                         // or a tap would take the box away with the delete still running
  await expect(page.locator("#delete")).toBeDisabled();
  answer();
  await expect(msg).toHaveText({ en: "Something went wrong. Try again in a moment.", ar: "حدث خطأ ما. حاول مرة أخرى بعد قليل." }[lang]);
  await expect(link).toBeEnabled();
  expect(calls.some((c) => c.name === "logout")).toBe(false);
  down = false;
  await page.locator("#delete").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  expect(calls.filter((c) => c.name === "jc_account_delete").map((c) => c.args)).toEqual([{ p_confirm: "DELETE" }, { p_confirm: "DELETE" }]);
  expect(calls.some((c) => c.name === "logout")).toBe(true);
});

// All tabs share one session: a delete can't be undone, so it is only ever for the person this screen was drawn for
for (const now of ["someone else signed in", "they joined"]) test(`the join screen's delete, and in another tab ${now}: nothing is deleted, the screen is drawn again`, async ({ page }) => {
  let me = () => raise("NOT_MEMBER");
  const { calls } = await stubBackend(page, { rpc: Object.assign(joinFlowRpc(() => ok(MEMBER_NO_HOME)), {
    jc_me_get: (a, ctx) => (ctx.signedIn ? me() : raise("NOT_SIGNED_IN")), jc_account_delete: () => ({ status: 204, body: null }) }) });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page.locator(".who b")).toHaveText("a@example.com");
  await page.locator("#toDelete").click();
  await page.locator("#delConfirm").fill("DELETE");
  if (now === "they joined") me = () => ok(MEMBER);
  else await signInInAnotherTab(page, "b@example.com", "00000000-0000-4000-8000-000000000002");
  await page.locator("#delete").click();
  await expect(page.locator("#delBox")).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_account_delete" || c.name === "logout")).toEqual([]);
  if (now === "they joined") await expect(page.locator("#view").getByText("Continue to Commons")).toBeVisible();
  else await expect(page.locator(".who b")).toHaveText("b@example.com");
});

test("forgot password: same answer either way, redirect back to this page", async ({ page, baseURL }) => {
  const { calls } = await stubBackend(page);
  await page.goto("account/");
  await page.locator("#toForgot").click();
  await page.locator("#email").fill("someone@example.com");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(/reset link is on its way/);
  const rec = calls.find((c) => c.name === "recover");
  expect(rec.redirect).toBe(baseURL + "account/");
});

// PKCE (PR #18 review): the reset link comes back as ?code=, exchanged only in the
// browser that asked for it (it holds the verifier stored by resetPasswordForEmail).
const ON_ITS_WAY = { en: /reset link is on its way/, ar: /رابط الاستعادة في طريقه/ };
async function requestReset(page, lang = "en") {
  await page.goto("account/");
  if ((await page.locator("html").getAttribute("lang")) !== lang) await page.locator("#langBtn").click();
  await page.locator("#toForgot").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(ON_ITS_WAY[lang]);
}

test("recovery link (same browser) → new password → saved → in", async ({ page }) => {
  const { calls } = await stubBackend(page);
  await requestReset(page);
  expect(calls.find((c) => c.name === "recover").args.code_challenge).toBeTruthy();
  await page.goto("account/?code=reset-code-1");
  await expect(page.locator("h1")).toHaveText("Choose a New Password");
  const exch = calls.find((c) => c.name === "token:pkce");
  expect(exch.args.auth_code).toBe("reset-code-1");
  expect(exch.args.code_verifier).toBeTruthy();
  await page.locator("#password").fill("brand-new-pw");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  expect(calls.find((c) => c.name === "putUser").args.password).toBe("brand-new-pw");
});

test("Choose a New Password: the link says what it does (Send me a new link) and opens the reset request", async ({ page }) => {
  await stubBackend(page);
  await requestReset(page);
  await page.goto("account/?code=reset-code-1");
  await expect(page.locator("h1")).toHaveText("Choose a New Password");
  await expect(page.locator("#toForgot")).toHaveText("Send me a new link");
  await page.locator("#toForgot").click();
  await expect(page.locator("h1")).toHaveText("Reset Your Password");
});

test("help: a ? on Sign In, Join (both steps) and Reset, each linking to its own Help section", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/");
  const target = (re) => expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", re);
  await target(/\/help\/getting-started\/#sign-in$/);
  await page.locator("#toJoin").click();
  await target(/\/help\/getting-started\/#code$/);
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Create Your Account");
  await target(/\/help\/getting-started\/#account$/);
  await page.goto("account/");
  await page.locator("#toForgot").click();
  await target(/\/help\/getting-started\/#forgot-password$/);
  await page.locator("#langBtn").click();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("aria-label", "مساعدة");
  await target(/\/help\/getting-started\/#forgot-password$/);
});

test("reset code opened in a browser that didn't request it → refused, explained", async ({ page }) => {
  const { calls } = await stubBackend(page);
  await page.goto("account/?code=someone-elses-code");
  await expect(page.locator("h1")).toHaveText("Reset Your Password");
  await expect(page.locator("#msg")).toHaveText(/opened in a different browser/);
  expect(calls.some((c) => c.name === "token:pkce")).toBe(false);
});

// Login CSRF: under the implicit flow, a link carrying an attacker's tokens in the
// fragment would be adopted as the visitor's session. PKCE must ignore it.
test("a crafted link with someone else's session is NOT adopted", async ({ page }) => {
  const { calls } = await stubBackend(page);
  const now = Math.floor(Date.now() / 1000);
  await page.goto("./#access_token=" + fakeJwt("attacker@example.com") +
    "&expires_in=3600&expires_at=" + (now + 3600) + "&refresh_token=rt&token_type=bearer");
  await expect(page.locator("#brand")).toHaveText("Commons");  // signed-out platform entry
  await settle(page);
  await expect(page.locator("#authLink")).toBeHidden();  // still signed out — an adopted session would show Account/Finish joining
  expect(calls.some((c) => c.name === "getUser")).toBe(false);
  const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => /auth-token$/.test(k)));
  expect(stored).toEqual([]);
});

test("reusing the current password says so (not 'too short')", async ({ page }) => {
  await stubBackend(page, { auth: { putUser: () => ({ status: 422, body: {
    code: "same_password", error_code: "same_password",
    msg: "New password should be different from the old password." } }) } });
  await requestReset(page);
  await page.goto("account/?code=reset-code-2");
  await page.locator("#password").fill("my-current-pw");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("That's your current password. Choose a different one.");
});

test("expired reset link → forgot view with an explanation", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
  await expect(page.locator("h1")).toHaveText("Reset Your Password");
  await expect(page.locator("#msg")).toHaveText(/expired/);
});

// PRL (docs/plans/PRL-contract.md): a failure on the server's side says nothing about the link.
const AUTH_KEY = "sb-qrpxfssdeeuzmsmlbtbu-auth-token";
const UNCHECKED = { en: /^We couldn't check your reset link just now\. Wait a few minutes, then request a new one here/,
  ar: /^تعذّر التحقق من رابط الاستعادة الآن/ };
const EXPIRED = { en: /^That reset link has expired, was already used/, ar: /^انتهت صلاحية رابط الاستعادة/ };
// net.exchange: what the code exchange answers: a status, "html" (a 599 whose body isn't JSON), "offline", or null (works)
async function exchangeAnswers(page) {
  const net = { exchange: null, hits: 0 };
  await page.route(/\/auth\/v1\/token\?grant_type=pkce/, (route) => {
    const how = net.exchange, headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
    if (how === null || route.request().method() === "OPTIONS") return route.fallback();
    net.hits++;
    if (how === "offline") return route.abort("internetdisconnected");
    if (how === "html") return route.fulfill({ status: 599, headers: Object.assign({}, headers, { "content-type": "text/html" }), body: "<h1>Bad gateway</h1>" });
    const code = how === 429 ? "over_request_rate_limit" : how >= 500 ? "unexpected_failure" : "flow_state_not_found";
    return route.fulfill({ status: how, headers, body: JSON.stringify({ code, error_code: code, msg: code }) });
  });
  return net;
}
async function resetSays(page, lang, texts) {
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await expect(page.locator("#toForgot")).toHaveCount(0);
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("#password")).toHaveCount(0);
  await expect(page.locator("#msg")).toHaveText(texts[lang]);
}

for (const lang of ["en", "ar"]) {
  test("a reset link the server can't check never reads as expired, and a new link works (" + lang + ")", async ({ page }) => {
    await stubBackend(page);
    const net = await exchangeAnswers(page);
    await requestReset(page, lang);
    const ask = async () => {
      await page.locator("#email").fill("a@example.com");
      await page.locator("#go").click();
      await expect(page.locator("#msg")).toHaveText(ON_ITS_WAY[lang]);
    };
    for (const how of [500, 502, 503, 504, 520, 599, "html", "offline", 429]) {
      net.exchange = how;
      await test.step("exchange: " + how, async () => {
        await page.goto("account/?code=reset-code-1");
        await resetSays(page, lang, UNCHECKED);
        await ask();                                   // the next round needs a link of its own
      });
    }
    net.exchange = null;
    await page.goto("account/?code=reset-code-2");
    await expect(page.locator("#password")).toBeVisible();
    await page.locator("#password").fill("brand-new-pw");
    await page.locator("#go").click();
    await expect(page).toHaveURL(/\/commons\/$/);
  });

  test("a reset link the server refuses still reads as expired (" + lang + ")", async ({ page }) => {
    await stubBackend(page);
    const net = await exchangeAnswers(page);
    for (const how of [400, 403, 404]) {
      net.exchange = how;
      await test.step("exchange: " + how, async () => {
        await requestReset(page, lang);
        await page.goto("account/?code=reset-code-1");
        await resetSays(page, lang, EXPIRED);
      });
    }
    expect(net.hits).toBe(3);                          // refused by the server, not for want of a request
  });

  test("a failed reset link never opens the password form of whoever is signed in (" + lang + ")", async ({ page }) => {
    await stubBackend(page);
    const net = await exchangeAnswers(page);
    for (const [how, texts] of [[500, UNCHECKED], [400, EXPIRED], ["never asked for", EXPIRED]]) {
      await test.step(String(how), async () => {
        const asked = how !== "never asked for";
        net.exchange = asked ? how : null;
        const hits = net.hits;
        await page.goto("account/");
        await page.evaluate((l) => { localStorage.clear(); localStorage.setItem("jc_lang", l); }, lang);
        if (asked) await requestReset(page, lang);
        await page.evaluate(([k, s]) => localStorage.setItem(k, s), [AUTH_KEY, JSON.stringify(session("someone-else@example.com"))]);
        await page.goto("account/?code=reset-code-1");
        await resetSays(page, lang, texts);
        expect(net.hits - hits).toBe(asked ? 1 : 0);
        expect(await page.evaluate((k) => !!localStorage.getItem(k), AUTH_KEY)).toBe(true);
      });
    }
  });

  // Supabase's own page checks the link first and sends a failure back in the address (verify.go: query and fragment)
  test("a failure Supabase sends back in the address: the server's own is not called expired (" + lang + ")", async ({ page }) => {
    await stubBackend(page);
    await page.goto("account/");
    if (lang === "ar") await page.locator("#langBtn").click();
    const cases = [
      ["error=server_error&error_code=unexpected_failure", UNCHECKED],
      ["error=temporarily_unavailable&error_code=unexpected_failure", UNCHECKED],
      ["error_code=request_timeout", UNCHECKED],
      ["error_code=over_request_rate_limit", UNCHECKED],
      ["error=access_denied&error_code=otp_expired", EXPIRED],
      ["error=access_denied&error_code=otp_expired&error_description=server_error", EXPIRED],
    ];
    for (const [q, texts] of cases) for (const mark of ["?", "#"]) {
      await test.step(mark + q, async () => {
        await page.goto("about:blank");                // a fragment alone would not load the page again
        await page.goto("account/" + mark + q);
        await resetSays(page, lang, texts);
      });
    }
  });
}

// PFG (docs/plans/PFG-contract.md): the new-password form saves only for the person whose link opened it.
const SOMEONE_ELSE = { en: /^Someone else has signed in here since you opened your reset link, so no password was changed\. Request a new link here/,
  ar: /^سجّل شخص آخر الدخول هنا بعد أن فتحت رابط الاستعادة/ };
const saves = (calls) => calls.filter((c) => c.name === "putUser");
const signedInAs = (page) => page.evaluate((k) => (JSON.parse(localStorage.getItem(k)) || { user: {} }).user.email, AUTH_KEY);
async function openResetForm(page, lang) {
  await requestReset(page, lang);
  await page.goto("account/?code=reset-code-1");
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await expect(page.locator("#toForgot")).toBeVisible();
  await page.locator("#password").fill("brand-new-pw");
}
// a second tab of the same browser, where this person signs in
async function signInInAnotherTab(page, email, id) {
  const tab = await page.context().newPage();
  const { calls } = await stubBackend(tab, { auth: { password: () => {
    const s = session(email);
    return ok(Object.assign(s, { user: Object.assign(s.user, { id }) }));
  } } });
  await tab.goto("account/");
  const failed = await tab.evaluate(async (e) => (await jcDb.auth.signInWithPassword({ email: e, password: "their-own-pw" })).error, email);
  expect(failed).toBeNull();
  return calls;
}

for (const lang of ["en", "ar"]) {
  test("a new-password form left open never saves for someone who signed in since, and a new link works (" + lang + ")", async ({ page }) => {
    const { calls } = await stubBackend(page);
    await openResetForm(page, lang);
    const theirs = await signInInAnotherTab(page, "b@example.com", "00000000-0000-4000-8000-000000000002");
    await page.locator("#go").click();
    await resetSays(page, lang, SOMEONE_ELSE);
    expect(saves(calls).concat(saves(theirs))).toEqual([]);
    expect(await signedInAs(page)).toBe("b@example.com");
    await page.locator("#email").fill("a@example.com");
    await page.locator("#go").click();
    await expect(page.locator("#msg")).toHaveText(ON_ITS_WAY[lang]);
    await page.goto("account/?code=reset-code-2");
    await page.locator("#password").fill("brand-new-pw");
    await page.locator("#go").click();
    await expect(page).toHaveURL(/\/commons\/$/);
    expect(saves(calls).map((c) => c.args.password)).toEqual(["brand-new-pw"]);
  });

  test("another person's reset link never re-ties an open password form, or opens one in other tabs (" + lang + ")", async ({ page }) => {
    const { calls } = await stubBackend(page);
    const waiting = await page.context().newPage();          // a tab left on Sign In
    await stubBackend(waiting);
    await openResetForm(page, lang);
    await page.evaluate((k) => localStorage.removeItem(k), AUTH_KEY);
    await waiting.goto("account/");
    await expect(waiting.locator("#toForgot")).toBeVisible();
    for (const p of [page, waiting]) await p.evaluate(() => { window.heard = []; jcDb.auth.onAuthStateChange((e) => { heard.push(e); }); });

    const theirs = await page.context().newPage();
    const { calls: theirCalls } = await stubBackend(theirs);
    await theirs.route(/\/auth\/v1\/token\?grant_type=pkce/, (route) => {
      if (route.request().method() === "OPTIONS") return route.fallback();
      const s = session("b@example.com");
      return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
        body: JSON.stringify(Object.assign(s, { user: Object.assign(s.user, { id: "00000000-0000-4000-8000-000000000002" }) })) });
    });
    await requestReset(theirs, lang);
    await theirs.goto("account/?code=reset-code-b");
    await expect(theirs.locator("#password")).toBeVisible();

    for (const p of [page, waiting]) await expect.poll(() => p.evaluate(() => heard)).toContain("PASSWORD_RECOVERY");
    await expect(waiting.locator("#email")).toBeVisible();   // still Sign In
    await page.locator("#go").click();
    await resetSays(page, lang, SOMEONE_ELSE);
    expect(saves(calls).concat(saves(theirCalls))).toEqual([]);
    expect(await signedInAs(page)).toBe("b@example.com");
  });

  test("a new-password form saves nothing when the sign-in can't be confirmed (" + lang + ")", async ({ page }) => {
    const { calls } = await stubBackend(page);
    let renewal = 400;
    await page.route(/\/auth\/v1\/token\?grant_type=refresh_token/, (route) => {
      const code = renewal === 429 ? "over_request_rate_limit" : "refresh_token_not_found";
      return route.request().method() === "OPTIONS" ? route.fallback()
        : route.fulfill({ status: renewal, headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
          body: JSON.stringify({ code, error_code: code, msg: code }) });
    });
    const says = (code) => page.evaluate((c) => jcT("err_" + c), code);
    for (const [how, code] of [["signed out", "LINK_EXPIRED"], [400, "LINK_EXPIRED"], [429, "AUTH_LIMIT"], ["offline", "NETWORK"]]) {
      await test.step("sign-in: " + how, async () => {
        renewal = how;
        await openResetForm(page, lang);
        await page.evaluate(([k, h]) => {
          const s = JSON.parse(localStorage.getItem(k));
          if (h === "signed out") localStorage.removeItem(k);
          // the library's own answer once it gives up; offline it first retries for up to 30 s
          else if (h === "offline") jcDb.auth.getSession = async () => ({ data: { session: null },
            error: Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0 }) });
          else localStorage.setItem(k, JSON.stringify(Object.assign(s, { expires_at: 1 })));
        }, [AUTH_KEY, how]);
        await page.locator("#go").click();
        await expect(page.locator("#msg")).toHaveText(await says(code));
        await expect(page.locator(code === "LINK_EXPIRED" ? "#email" : "#password")).toBeVisible();   // expired: where a new link is requested
        expect(saves(calls)).toEqual([]);
      });
    }
  });

  test("a new-password form still saves after the same person signs in again and the language is switched (" + lang + ")", async ({ page }) => {
    const { calls } = await stubBackend(page);
    await openResetForm(page, lang);
    await signInInAnotherTab(page, "a@example.com", "00000000-0000-4000-8000-000000000001");
    await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang === "en" ? "ar" : "en");
    await page.locator("#password").fill("brand-new-pw");
    await page.locator("#go").click();
    await expect(page).toHaveURL(/\/commons\/$/);
    expect(saves(calls).map((c) => c.args.password)).toEqual(["brand-new-pw"]);
  });
}

test("?community= override is shown on the join step, never silent", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/?view=join&community=e2e");
  await expect(page.locator(".who")).toContainText("e2e");
});

test("?next= only accepts relative Commons paths (no open redirect)", async ({ page, baseURL }) => {
  await stubBackend(page);
  await page.goto("account/?next=https://evil.example/");
  await signIn(page, "correct-horse");
  await expect(page).toHaveURL(baseURL);
});

test("sign out returns to sign-in", async ({ page }) => {
  const { calls } = await stubBackend(page);
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page).toHaveURL(/\/commons\/$/);  // let the post-sign-in redirect land first
  await page.goto("account/");
  await expect(page.locator("#signOut")).toBeVisible();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/getting-started\/#sign-in$/);   // signed in: the ? too (HLF 2026-12-20)
  await page.locator("#signOut").click();
  await expect(page.locator("h1")).toHaveText("Sign In");
  await expect(page.locator("#jcHelpBtn")).toHaveCount(1);           // back on Sign In: still one ?
  expect(calls.some((c) => c.name === "logout")).toBe(true);
});

test("account page in Arabic is RTL", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/");
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("تسجيل الدخول");
});

// ---------- SN-2: the name screen (contract docs/plans/SN-2b-contract.md) ----------
// A server that marks a member as owing a name until jc_display_name_set succeeds (SN-2a's rule).
function nameBackend(opts = {}) {
  const st = { member: opts.member !== false, needed: opts.needed !== false, name: null, home: opts.home || null };
  const me = () => Object.assign({}, MEMBER_NO_HOME, { home: st.home,
    account: { email: "a@example.com", display_name: st.name, name_needed: st.needed } });
  return { st, rpc: {
    jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(me()) : raise("NOT_MEMBER")),
    jc_join_v2: () => { st.member = true; return ok(me()); },
    jc_display_name_set: (a) => {
      if (opts.refuse && opts.refuse[a.p_name]) return raise(opts.refuse[a.p_name]);
      st.name = a.p_name.trim(); st.needed = false; return ok(me());
    },
  } };
}

test("SN-2 signed-in join asks for the name: no page opens until it is saved, then on to where they were going", async ({ page }) => {
  const nb = nameBackend({ member: false });
  const { calls } = await stubBackend(page, { rpc: nb.rpc });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page.locator("#code")).toBeVisible();                      // signed in, not a member: the old bypass
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Your Name");
  await page.goto("home/");                                               // trying to skip it
  await expect(page).toHaveURL(/\/account\/\?view=name&next=\.\.%2Fhome%2F$/);
  await expect(page.locator("h1")).toHaveText("Your Name");
  await expect(page.locator("label:has(#dname)")).toHaveText("Your name*");   // SGN: marked, no explanation
  await expect(page.locator("#dnameHelp")).toHaveCount(0);
  await expect(page.locator("#reqNote")).toHaveText("*Required");
  await page.locator("#dname").fill("Sam");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  await expect(page.locator("h1")).not.toHaveText("Your Name");
  expect(calls.filter((c) => c.name === "jc_display_name_set").map((c) => c.args)).toEqual([{ p_name: "Sam" }]);
});

test("SN-2 name_needed sends every page to the name screen and back", async ({ page }) => {
  const nb = nameBackend({ home: require("./stub").HOME_V12 });
  await stubBackend(page, { rpc: nb.rpc });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page.locator("h1")).toHaveText("Your Name");             // straight after signing in
  for (const p of ["", "events/", "home/", "admin/", "pets/", "bookings/", "cats/"]) {
    await page.goto(p || "./");
    await expect(page).toHaveURL(/\/account\/\?view=name&next=/);
    expect(new URL(page.url()).searchParams.get("next"), p || "landing").toBe("../" + p);
    await expect(page.locator("h1")).toHaveText("Your Name");
  }
  await page.goto("home/?tab=account");                                   // back to where they were going
  await expect(page).toHaveURL(/view=name/);
  await page.locator("#dname").fill("Sam");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  await page.goto("events/");                                             // saved: no page sends them there again
  await expect(page).toHaveURL(/\/commons\/events\//);
});

for (const [label, acct] of [["no name_needed key", { email: "a@example.com", display_name: null }],
                             ["name_needed false", { email: "a@example.com", display_name: null, name_needed: false }]]) {
  test("SN-2 unmarked account without a name is not prompted (accounts from before SN-2): " + label, async ({ page }) => {
    const { MEMBER } = require("./stub");
    await stubBackend(page, { rpc: { jc_me_get: (a, ctx) => (ctx.signedIn ? ok(Object.assign({}, MEMBER, { account: acct })) : raise("NOT_SIGNED_IN")) } });
    await page.goto("account/");
    await signIn(page, "correct-horse");
    await expect(page).toHaveURL(/\/commons\/$/);                        // signed in → Commons, no name screen
    await page.goto("home/");
    await expect(page).toHaveURL(/\/commons\/home\/$/);
    await expect(page.locator("h1")).not.toHaveText("Your Name");
  });
}

test("SN-2 name errors on the name screen: empty, reserved, too long — in words", async ({ page }) => {
  const nb = nameBackend({ refuse: { Admin: "RESERVED_NAME", LongLongName: "BAD_NAME" } });
  const { calls } = await stubBackend(page, { rpc: nb.rpc });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page.locator("h1")).toHaveText("Your Name");
  await page.locator("#dname").fill("  ");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Please enter your name.");
  expect(calls.some((c) => c.name === "jc_display_name_set")).toBe(false);
  await page.locator("#dname").fill("Admin");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("That name is reserved — please use your own name.");
  await page.locator("#dname").fill("LongLongName");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Names can be up to 40 characters.");
  await expect(page.locator("h1")).toHaveText("Your Name");               // still asked
});

test("SN-2 copy says required (EN + AR): account step (* and *Required, SGN)", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await expect(page.locator("label:has(#dname)")).toHaveText("Your name*");
  await expect(page.locator("#reqNote")).toHaveText("*Required");
  await expect(page.locator("#view")).not.toContainText("Required, so admins");
  await page.locator("#langBtn").click();                               // redraws this same step in Arabic
  await expect(page.locator("label:has(#dname)")).toHaveText("اسمك*");
  await expect(page.locator("#reqNote")).toHaveText("*مطلوب");
  await expect(page.locator("#view")).not.toContainText("مطلوب، ليعرف المشرفون");
});

test("SN-2 Arabic account step: the name is required, RTL", async ({ page }) => {
  await stubBackend(page);
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("label:has(#dname)")).toHaveText("اسمك*");
  await expect(page.locator("#dname")).toHaveAttribute("required", "");
});

test("SN-2 Arabic name screen: same panel as the account step, RTL", async ({ page }) => {
  const nb = nameBackend();
  await stubBackend(page, { rpc: nb.rpc });
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await page.goto("account/");
  await signIn(page, "correct-horse");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("اسمك");
  await expect(page.locator("form.panel label:has(#dname)")).toHaveText("اسمك*");
  await expect(page.locator("#go")).toHaveText("احفظ وتابع");
});

// JWC (incident 2026-11-17): right code, wrong community. jc_join_v2 answers 200 + {"error":"WRONG_COMMUNITY"}; the join
// step says so in the reader's language and never names the other community.
for (const [lang, text, dir] of [
  ["en", "This code is for a different community. Open the exact link you were sent.", "ltr"],
  ["ar", "هذا الرمز لمجتمع آخر. افتح الرابط نفسه الذي أُرسل إليك.", "rtl"],
]) {
  test(`JWC wrong-community code: says so, names nothing (${lang})`, async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: Object.assign(joinFlowRpc(() => ok({ error: "WRONG_COMMUNITY" })),
      { jc_display_name_set: () => ok(MEMBER_NO_HOME) }) });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("account/?view=join");
    await page.locator("#code").fill("OTHER-COMMUNITY-CODE");
    await page.locator("#go").click();
    await page.locator("#dname").fill("Sam");
    await page.locator("#email").fill("a@example.com");
    await page.locator("#password").fill("long-enough-pw");
    await page.locator("#cnsJoin").check();   // CNS: the required join box
    await page.locator("#go").click();
    await expect(page.locator("#msg")).toHaveText(text);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(page.locator("#view")).not.toContainText("e2e");
    await expect(page.locator("#code")).toBeVisible();                     // back on the code step, ready for the right link
    expect(calls.filter((c) => c.name === "jc_join_v2").length).toBe(1);
    expect(calls.some((c) => c.name === "jc_display_name_set")).toBe(false);
  });
}

// JWC regression: a code valid nowhere still gets today's BAD_CODE text, on the same code step (EN + AR).
for (const [lang, text] of [
  ["en", "That code didn't work. Check it in the WhatsApp group and try again."],
  ["ar", "الرمز غير صحيح. تحقّق منه في مجموعة واتساب وحاول مرة أخرى."],
]) {
  test(`JWC regression: a code valid nowhere keeps the BAD_CODE text (${lang})`, async ({ page }) => {
    await stubBackend(page, { rpc: joinFlowRpc(() => ok({ error: "BAD_CODE" })) });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("account/?view=join");
    await page.locator("#code").fill("NOT-A-CODE");
    await page.locator("#go").click();
    await page.locator("#dname").fill("Sam");
    await page.locator("#email").fill("a@example.com");
    await page.locator("#password").fill("long-enough-pw");
    await page.locator("#cnsJoin").check();   // CNS: the required join box
    await page.locator("#go").click();
    await expect(page.locator("#msg")).toHaveText(text);
    await expect(page.locator("#code")).toBeVisible();
  });
}

// JWC: the community chosen by a link outlives the tab: a new tab and the saved app's entry point (manifest start_url
// "./") keep it; a later link switches it.
test("JWC remembered community: new tab + saved app keep ?community=e2e; a later link switches it", async ({ context, page }) => {
  const cfg = (a) => ok(a.p_community === "e2e" ? { id: "e2e", name_en: "E2E Test Commons", name_ar: null, modules: {} } : require("./stub").CONFIG);
  await stubBackend(page, { rpc: { jc_config_get: cfg } });
  await page.goto("account/?view=join&community=e2e");
  await expect(page.locator(".who")).toContainText("e2e");

  const app = await context.newPage();                                      // (b) the saved app opens start_url "./"
  const IN_E2E_NO_HOME = Object.assign({}, MEMBER_NO_HOME, { community: "e2e" });   // the real server answers the joined community
  const appStub = await stubBackend(app, { rpc: Object.assign(joinFlowRpc(() => ok(IN_E2E_NO_HOME)),
    { jc_display_name_set: () => ok(IN_E2E_NO_HOME), jc_config_get: cfg,
      jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : joined.member ? ok(IN_E2E_NO_HOME) : raise("NOT_MEMBER")) }) });
  await app.goto("./");
  const card = app.locator('.community[data-community="e2e"]');
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "Join" }).click();
  await expect(app.locator(".who")).toContainText("e2e");
  await app.locator("#code").fill("ABCD-EFGH-JK");                         // …and that join step signs up to e2e
  await app.locator("#go").click();
  await app.locator("#dname").fill("Sam");
  await app.locator("#email").fill("b@example.com");
  await app.locator("#password").fill("long-enough-pw");
  await app.locator("#cnsJoin").check();   // CNS: the required join box
  await app.locator("#go").click();
  await expect.poll(() => appStub.calls.filter((c) => c.name === "jc_join_v2").length).toBe(1);
  expect(appStub.calls.find((c) => c.name === "jc_join_v2").args.p_community).toBe("e2e");
  // The page navigates on after sign-up and is left open: closing it right before the next context.newPage() hung
  // Chromium's Target.createTarget now and then (the context then reports "closed" at the 30 s timeout).

  const other = await context.newPage();                                    // a later ?community=jubail link wins…
  // signed out again for these steps: the sign-up above left a session; drop it before any page script runs
  await other.addInitScript(() => Object.keys(localStorage).filter((k) => k.endsWith("-auth-token")).forEach((k) => localStorage.removeItem(k)));
  await stubBackend(other, { rpc: { jc_config_get: cfg } });
  await other.goto("./");
  expect(await other.evaluate(() => localStorage.getItem("jc_community"))).toBe("e2e");   // the sign-up kept the choice
  await other.goto("account/?view=join&community=jubail");
  await expect(other.locator("#code")).toBeVisible();
  await other.goto("./");                                                   // …and is remembered: only Jubail listed
  await expect(other.locator(".community")).toHaveCount(1);
  await expect(other.locator('.community[data-community="e2e"]')).toHaveCount(0);
  await other.goto("account/?view=join&community=e2e");                     // the tester's link again

  const tab = await context.newPage();                                      // (a) a new tab, plain join link → joins e2e
  const { calls } = await stubBackend(tab, { rpc: Object.assign(joinFlowRpc(() => ok(MEMBER_NO_HOME)),
    { jc_display_name_set: () => ok(MEMBER_NO_HOME), jc_config_get: cfg }) });
  await tab.goto("account/?view=join");
  await expect(tab.locator(".who")).toContainText("e2e");
  await tab.locator("#code").fill("ABCD-EFGH-JK");
  await tab.locator("#go").click();
  await tab.locator("#dname").fill("Sam");
  await tab.locator("#email").fill("a@example.com");
  await tab.locator("#password").fill("long-enough-pw");
  await tab.locator("#cnsJoin").check();   // CNS: the required join box
  await tab.locator("#go").click();
  await expect.poll(() => calls.filter((c) => c.name === "jc_join_v2").length).toBe(1);
  expect(calls.find((c) => c.name === "jc_join_v2").args.p_community).toBe("e2e");
});

// ---- LV2 (docs/plans/LV2-contract.md): sign-in is per account; joining with an email already in another community ----
const E2E_CFG = { id: "e2e", name_en: "E2E Test Commons", name_ar: "كومنز الاختبار", brand: { place: { en: "E2E Test" } }, modules: {} };
const IN_E2E = Object.assign({}, MEMBER, { community: "e2e" });
const configByCommunity = (a) => ok(a.p_community === "e2e" ? E2E_CFG : CONFIG);

test("LV2: platform Sign In lands in the member's own community", async ({ page }) => {
  await stubBackend(page, { rpc: {
    jc_config_get: configByCommunity,
    jc_me_get: (args, ctx) => (ctx.signedIn ? ok(IN_E2E) : raise("NOT_SIGNED_IN")),
  } });
  await page.goto("./?community=jubail");                               // this phone remembers Jubail
  await page.locator("#signIn").click();
  await expect(page).toHaveURL(/\/commons\/account\/$/);
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#brand")).toHaveText("Commons");
  await expect(page.locator("header .lk-place")).toHaveText("E2E Test");  // their own hub, never Jubail's
  expect(await page.evaluate(() => localStorage.getItem("jc_community"))).toBe("e2e");
});

test("LV2: Sign In headed Commons, join headed with the community", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/?community=jubail");
  await expect(page.locator("h1")).toHaveText("Sign In");
  await expect(page.locator("#homeLink")).toHaveText("Commons");                 // Commons alone: no place line
  await page.locator("#toJoin").click();
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator("#homeLink .lk-brand")).toHaveText("Commons");
  await expect(page.locator("#homeLink .lk-place")).toHaveText("Jubail Island");  // joining keeps the community
  await page.locator("#toSignin").click();
  await expect(page.locator("#homeLink")).toHaveText("Commons");
});

for (const lang of ["en", "ar"]) {
  test(`LV2: already in another community (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const { calls } = await stubBackend(page, {
      rpc: {
        jc_config_get: configByCommunity,
        jc_me_get: (args, ctx) => (ctx.signedIn ? ok(IN_E2E) : raise("NOT_SIGNED_IN")),
      },
      auth: { signup: () => ({ status: 422, body: { code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered" } }) },
    });
    await page.goto("account/?community=jubail&view=join");             // joining Jubail…
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#go").click();
    await page.locator("#email").fill("a@example.com");
    await page.locator("#dname").fill("Sam");
    await page.locator("#password").fill("long-enough-pw");
    await page.locator("#cnsJoin").check();   // CNS: the required join box
    await page.locator("#go").click();
    await page.locator("#toSigninTaken").click();
    await page.locator("#password").fill("correct-horse");
    await page.locator("#go").click();                                  // …with an email that is already in e2e
    const t = lang === "ar"
      ? { msg: "هذا البريد الإلكتروني مسجّل بالفعل في كومنز الاختبار.", sub: "اخرج منه أولاً من «منزلي»، أو استخدم بريداً إلكترونياً آخر.",
          go: "اذهب إلى كومنز الاختبار", del: "احذف حسابي في كومنز الاختبار", other: "استخدم بريداً آخر", signin: "تسجيل الدخول" }
      : { msg: "This email is already in E2E Test Commons.", sub: "Leave it in My Home first, or use another email.",
          go: "Go to E2E Test Commons", del: "Delete My E2E Test Commons Account", other: "Use Another Email", signin: "Sign In" };
    await expect(page.locator("#elsewhereMsg")).toHaveText(t.msg);
    await expect(page.locator(".elsewhere")).toContainText(t.sub);
    await expect(page).toHaveURL(/\/account\//);                         // never dropped silently into e2e's hub
    await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/getting-started\/#account$/);   // HLF 1b/5, HCR-44
    await oneQ(page, "signed in elsewhere (" + lang + ")");
    await expect(page.getByRole("link", { name: t.go })).toHaveAttribute("href", "../");
    await expect(page.getByRole("link", { name: t.del })).toHaveAttribute("href", "../home/?tab=account");
    await expect(page.getByRole("link", { name: t.del })).toHaveClass(/\bdanger\b/);   // red: it leads to deleting an account
    expect(calls.some((c) => c.name === "jc_join_v2")).toBe(false);         // nothing was joined
    await page.getByRole("button", { name: t.other }).click();
    await expect(page.locator("h1")).toHaveText(t.signin);
    await expect(page.locator("#email")).toBeVisible();
    await expect.poll(() => calls.some((c) => c.kind === "auth" && c.name === "logout")).toBe(true);
  });
}

// LV2 #4: the server's own ALREADY_MEMBER_ELSEWHERE from jc_join_v2 opens the same "already in <A>" screen, never the bare error
for (const lang of ["en", "ar"]) {
  test(`LV2: jc_join_v2 ALREADY_MEMBER_ELSEWHERE shows the "already in" screen (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const st = { refused: false };
    const { calls } = await stubBackend(page, { rpc: {
      jc_config_get: configByCommunity,
      jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : st.refused ? ok(IN_E2E) : raise("NOT_MEMBER")),
      jc_join_v2: () => { st.refused = true; return raise("ALREADY_MEMBER_ELSEWHERE"); },
    } });
    await page.goto("account/?community=jubail&view=join");
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#go").click();
    await page.locator("#dname").fill("Sam");
    await page.locator("#email").fill("a@example.com");
    await page.locator("#password").fill("long-enough-pw");
    await page.locator("#cnsJoin").check();   // CNS: the required join box
    await page.locator("#go").click();
    const msg = lang === "ar" ? "هذا البريد الإلكتروني مسجّل بالفعل في كومنز الاختبار." : "This email is already in E2E Test Commons.";
    await expect(page.locator("#elsewhereMsg")).toHaveText(msg);
    await expect(page).toHaveURL(/\/account\//);
    await expect(page.locator(".elsewhere")).toBeVisible();                   // the screen, not the bare error
    expect(calls.some((c) => c.name === "jc_join_v2")).toBe(true);
  });
}

test("LV2: ALREADY_MEMBER_ELSEWHERE with no community to name still says it in plain words", async ({ page }) => {
  await stubBackend(page, { rpc: {
    jc_config_get: configByCommunity,
    jc_me_get: (a, ctx) => raise(ctx.signedIn ? "NOT_MEMBER" : "NOT_SIGNED_IN"),
    jc_join_v2: () => raise("ALREADY_MEMBER_ELSEWHERE"),
  } });
  await page.goto("account/?community=jubail&view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#dname").fill("Sam");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("This email is already in another community. Leave it in My Home first, or use another email.");
});

test("LV2: a member of another community who opens a Join link sees the same message", async ({ page }) => {
  await stubBackend(page, { rpc: {
    jc_config_get: configByCommunity,
    jc_me_get: (args, ctx) => (ctx.signedIn ? ok(IN_E2E) : raise("NOT_SIGNED_IN")),
  } });
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await page.goto("account/?community=jubail&view=join");
  await expect(page.locator("#elsewhereMsg")).toHaveText("This email is already in E2E Test Commons.");
});

test("LV2 code review M1: a join code typed then abandoned for Sign In never turns sign-in into the 'already in' screen", async ({ page }) => {
  await stubBackend(page, { rpc: {
    jc_config_get: configByCommunity,
    jc_me_get: (args, ctx) => (ctx.signedIn ? ok(IN_E2E) : raise("NOT_SIGNED_IN")),
  } });
  await page.goto("account/?community=jubail&view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();                                   // the code is held…
  await page.locator("#back").click();
  await page.locator("#toSignin").click();                             // …then they choose plain Sign In
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);                         // their own hub, no message
  await expect(page.locator("#brand")).toHaveText("Commons");
  await expect(page.locator("header .lk-place")).toHaveText("E2E Test");
});

// HLF rows 1b + 5 (Zeeshan 2026-12-20: "if its not someplace where it should be then put it there"): the Join name step
// and Choose a New Password have the ?, just before the language button, and the footer Help goes to the same section.
for (const lang of ["en", "ar"]) {
  test(`HLF: the name step and Choose a New Password have the ? (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const nb = nameBackend({ member: false });
    await stubBackend(page, { rpc: nb.rpc });
    await page.goto("account/");
    await signIn(page, "correct-horse");
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect(page.locator("#dname")).toBeVisible();                     // the Join name step
    await expect(page.locator("#email")).toHaveCount(0);                    // not the Join account step (that one asks for email)
    await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/getting-started\/#account$/);
    await oneQ(page, "name step (" + lang + ")");

    await page.context().clearCookies();
    await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
    await page.goto("account/");                                            // ask for a reset link (any language)
    await page.locator("#toForgot").click();
    await page.locator("#email").fill("a@example.com");
    await page.locator("#go").click();
    await expect(page.locator("#msg")).not.toBeEmpty();
    await page.goto("account/?code=reset-code-1");
    await expect(page.locator("#password")).toBeVisible();                  // Choose a New Password
    await expect(page.locator("#email")).toHaveCount(0);                    // not Sign In
    await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/getting-started\/#forgot-password$/);
    await oneQ(page, "choose a new password (" + lang + ")");
  });
}

test("LGT-e: the phone changes to light with the sign-in form half typed: the page follows, the text stays", async ({ page }) => {
  await stubBackend(page);
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("half-typed");
  expect(await looks(page)).toEqual(DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => looks(page)).toEqual(LIGHT);
  await expect(page.locator("#email")).toHaveValue("a@example.com");
  await expect(page.locator("#password")).toHaveValue("half-typed");
});

// ---------- MCO (docs/plans/MCO-contract.md) ----------
// a1: the sign-in a page from before the update stored is the one the new page uses, and a resident stores nothing new
test("MCO a1: signed in before the update → still signed in after it; Account as before; nothing new is stored", async ({ page }) => {
  const { calls } = await stubBackend(page);
  await page.goto("manifest.webmanifest");
  const before = await page.evaluate(([k, s]) => {
    localStorage.clear();                                    // the stub's "seen" marks: set again by the next page
    localStorage.setItem(k, s);
    localStorage.setItem("jc_community", "jubail");
    return s;
  }, [AUTH_KEY, JSON.stringify(session("a@example.com"))]);
  await page.goto("home/?tab=account");
  await expect(page.locator(".signline .who b")).toHaveText("a@example.com");
  await expect(page.locator(".signline button")).toHaveText(["Sign Out"]);
  await expect(page.locator("#mhPanel > *")).toHaveCount(3);                    // who you are, your name, Leaving
  await expect(page.locator(".lk-place")).toHaveText("Jubail Island");
  await page.goto("");
  await expect(page.locator("#hub")).toBeVisible();
  await page.goto("account/");
  await expect(page.locator(".panel button")).toHaveText(["Sign Out"]);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("jc_active_day"))).toBeTruthy();
  await settle(page);
  const kept = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => !/^jc_intro_/.test(k)).map((k) => [k, localStorage.getItem(k)])));
  expect(kept[AUTH_KEY]).toBe(before);
  expect(Object.keys(kept).sort()).toEqual(["jc_active_day", "jc_community", "jc_lang", "jc_name", "jc_place", AUTH_KEY].sort());
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual(["jc_seen"]);
  expect(calls.filter((c) => c.kind === "auth")).toEqual([]);                   // no new sign-in, no renewal
});

// a13: the reset link finishes for the sign-in that asked for it, whoever else is signed in here
for (const from of ["Add a community", "after signing out of one"]) test(`MCO a13: a reset asked for in the second community (${from}), opened while the first is in use: only its password changes`, async ({ page, context }) => {
  const w = mco.world({ resetFor: mco.JUB });
  await mco.use(page, w);
  await mco.signInAs(page, mco.E2E);
  if (from === "Add a community") { await page.goto("home/?tab=account"); await page.locator("#mcoAdd-jubail").click(); }
  else {
    await mco.addSecond(page);
    await page.goto("home/?tab=account");
    await page.locator("#signOut").click();
    await expect(page.locator("#mcoLeft")).toBeVisible();
  }
  await page.locator("#toForgot").click();
  await page.locator("#email").fill(mco.JUB);
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(ON_ITS_WAY.en);
  const first = await page.evaluate((k) => localStorage.getItem(k), AUTH_KEY);

  const using = await mco.tab(context, w);                                      // the first community, in use
  await using.goto("account/");
  if (from !== "Add a community") await using.locator("#mcoOpen").click();      // signed out of one: a new tab asks first
  await using.goto(""); await mco.atHome(using); await mco.place(using, "e2e");
  const link = await mco.tab(context, w);
  await link.goto("account/?code=reset-code-1");
  await expect(link.locator("h1")).toHaveText("Choose a New Password");
  expect(await mco.signIns(link)).toEqual({ original: mco.E2E });               // not stored before the server confirmed it
  await link.locator("#password").fill("brand-new-pw");
  await link.locator("#go").click();
  await mco.atHome(link); await mco.place(link, "jubail");
  expect(w.newPassword).toEqual({ [mco.JUB]: "brand-new-pw" });
  expect(await mco.signIns(link)).toEqual({ original: mco.E2E, jubail: mco.JUB });
  expect(await link.evaluate((k) => localStorage.getItem(k), AUTH_KEY)).toBe(first);
  await using.reload(); await mco.atHome(using); await mco.place(using, "e2e");
});
