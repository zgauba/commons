// AHS — the optional "Stay in the loop" step right after sign-up (docs/plans/AHS-contract.md row 4).
// The push APIs are faked (push-backend.js fakePush); the server is push-backend.js + a join flow.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER_NO_HOME } = require("./stub");
const { pushBackend, fakePush, EP1, KEY1 } = require("./push-backend");

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  firefox: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};
const WHY = "On iPhone, notifications only work from the Commons app on your Home Screen.";

/* a new person: join code → account (name, email, password) → jc_join_v2; jc_me_get says NOT_MEMBER until then */
async function signUp(page, back = {}, dev = {}, lang) {
  const b = pushBackend(back);
  const st = { member: false };
  b.rpc.jc_me_get = (a, c) => (!c.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER"));
  b.rpc.jc_join_v2 = () => { st.member = true; return ok(MEMBER_NO_HOME); };
  b.rpc.jc_display_name_set = () => ok(MEMBER_NO_HOME);
  Object.assign(b.rpc, back.over || {});                                     // a spec's own answers (e.g. a failing read)
  await fakePush(page, dev);
  if (lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const stub = await stubBackend(page, { rpc: b.rpc });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("new@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
  return { b, calls: stub.calls };
}
const loop = (page) => page.locator("#loop");
const named = (calls, n) => calls.filter((c) => c.name === n);

test("iPhone Safari: Stay in the loop before the home claim; why, the three steps, WhatsApp line, link; no Turn On, no email box; Later → claim", async ({ page }) => {
  await signUp(page);
  await expect(page.locator("h1")).toHaveText("Stay in the loop");
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("ol.ahssteps > li")).toHaveCount(3);
  await expect(loop(page)).toContainText("Open Commons from the new iconThen sign in again")   // HLB: step + sub-bullet;
  await expect(loop(page)).toContainText("Opened from WhatsApp? Open this page in Safari first.");
  await expect(loop(page).locator('a[href="../help/install/"]')).toBeVisible();
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(loop(page).locator("input[type=checkbox], input[type=email]")).toHaveCount(0);
  await expect(page).toHaveURL(/\/account\/\?view=join$/);                     // still here: not yet the claim
  await page.locator("#loopLater").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
});

test("iPhone Safari in Arabic: the why line in Arabic", async ({ page }) => {
  await signUp(page, {}, {}, "ar");
  await expect(loop(page).locator("#loopWhy")).toHaveText("على الآيفون، لا تعمل الإشعارات إلا من تطبيق كومنز على الشاشة الرئيسية.");
  await expect(page.locator("#loopLater")).toHaveText("لاحقاً");
});

test("iPhone from the Home Screen: why + Turn On, no Add to Home Screen steps", async ({ page }) => {
  await signUp(page, {}, { standalone: true });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(page.locator("#loopOn")).toHaveText("Turn On Notifications");
  await expect(loop(page).locator(".ahssteps")).toHaveCount(0);
  await expect(loop(page)).not.toContainText("Add to Home Screen");
});

test("Android Chrome: why + Turn On + ⋮ install steps (recommended) + link; Turn On asks, subscribes and switches every member kind On", async ({ page }) => {
  const { calls } = await signUp(page, {}, { ua: UA.android });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page)).toContainText("⋮");
  await expect(loop(page)).toContainText("recommended, not required");
  await expect(loop(page)).toContainText("Opened from WhatsApp? Open this page in Chrome first.");
  await expect(loop(page).locator('a[href="../help/install/"]')).toBeVisible();
  await page.locator("#loopOn").click();
  await expect(loop(page).locator("#loopState")).toHaveText("Notifications are on for this device.");
  expect(named(calls, "jc_push_subscribe")).toHaveLength(1);
  const prefs = named(calls, "jc_push_prefs_set");
  expect(prefs).toHaveLength(1);
  expect(prefs[0].args.p_kinds).toEqual(["event_open", "event_changed", "event_starting"]);
  await page.locator("#loopNext").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
});

test("desktop: why + Turn On + the address-bar install line", async ({ page }) => {
  await signUp(page, {}, { ua: UA.desktop });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(page.locator("#loopOn")).toBeVisible();
  await expect(loop(page)).toContainText("address bar");
});

test("another Android browser: why + open in Chrome / Safari first + Later; no Turn On", async ({ page }) => {
  await signUp(page, {}, { ua: UA.firefox });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("#loopState")).toHaveText("Open Commons in Chrome (Android) or Safari (iPhone) first to turn on notifications.");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(page.locator("#loopLater")).toBeVisible();
});

test("a browser with no push: why + open in Chrome / Safari first + Later", async ({ page }) => {
  await signUp(page, {}, { standalone: true, noApis: true });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("#loopState")).toContainText("first to turn on notifications");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(page.locator("#loopLater")).toBeVisible();
});

test("a reload right after sign-up never shows the step again", async ({ page }) => {
  await signUp(page, {}, { ua: UA.android });
  await expect(loop(page)).toBeVisible();
  await page.reload();
  await expect(page.locator("#signOut")).toBeVisible();                       // the signed-in view, settled
  await expect(page.locator("#loop")).toHaveCount(0);
});

test("blocked here: why + where to fix it + Later; no Turn On", async ({ page }) => {
  await signUp(page, {}, { ua: UA.android, perm: "denied" });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("#loopState")).toHaveText("Notifications are blocked for Commons. Turn them on in this browser's site settings for commons.ae.");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(page.locator("#loopLater")).toBeVisible();
});

// contract row 4: the step is skipped only when already on or with no key; a failed read still shows it (no Turn On)
for (const [what, over] of [
  ["the status read fails (500)", { jc_push_status: () => ({ status: 500, body: { message: "boom" } }) }],
  ["the config read fails (500)", { jc_config_get: () => ({ status: 500, body: { message: "boom" } }) }],
]) {
  test(`${what}: the step still shows (why, Android install steps, link, Later), no Turn On; Later → home claim`, async ({ page }) => {
    await signUp(page, { over }, { ua: UA.android });
    await expect(page.locator("h1")).toHaveText("Stay in the loop");
    await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
    await expect(loop(page)).toContainText("⋮");
    await expect(loop(page).locator('a[href="../help/install/"]')).toBeVisible();
    await expect(page.locator("#loopOn")).toHaveCount(0);
    await page.locator("#loopLater").click();
    await expect(page).toHaveURL(/\/commons\/home\/$/);
  });
}

test("no push key on the server yet: straight to the home claim", async ({ page }) => {
  await signUp(page, { key: null }, { ua: UA.android });
  await expect(page).toHaveURL(/\/commons\/home\/$/);
});

test("this device already on: straight to the home claim", async ({ page }) => {
  await signUp(page, { endpoints: [EP1] }, { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } });
  await expect(page).toHaveURL(/\/commons\/home\/$/);
});

test("an existing member signing in never sees the step; nor does a reload of the account page", async ({ page }) => {
  await fakePush(page, { ua: UA.android });
  const b = pushBackend();
  await stubBackend(page, { rpc: b.rpc });
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await page.goto("account/");
  await expect(page.locator("#signOut")).toBeVisible();                       // the signed-in "member" view
  await expect(page.locator("#loop")).toHaveCount(0);
});

// HLF (Zeeshan 2026-12-20: every app screen has the ?): Stay in the loop → Help, Notifications, Turn them on
test("HLF: the ? on Stay in the loop lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  const b = pushBackend({});
  const st = { member: false };
  b.rpc.jc_me_get = (a, c) => (!c.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER"));
  b.rpc.jc_join_v2 = () => { st.member = true; return ok(MEMBER_NO_HOME); };
  b.rpc.jc_display_name_set = () => ok(MEMBER_NO_HOME);
  await fakePush(page, {});
  await stubBackend(page, { rpc: b.rpc });
  await page.goto("account/");
  await helpLands(page, async (p) => {
    // a new person each time: signed out, not yet a member
    st.member = false;
    await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
    await p.goto("account/?view=join");
    await p.locator("#code").fill("ABCD-EFGH-JK");
    await p.locator("#go").click();
    await p.locator("#email").fill("new@example.com");
    await p.locator("#dname").fill("Sam");
    await p.locator("#password").fill("long-enough-pw");
    await p.locator("#cnsJoin").check();
    await p.locator("#go").click();
    await expect(loop(p)).toBeVisible();
  }, "notifications/#turn-on");
});
