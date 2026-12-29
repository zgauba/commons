// AHS — the optional "Stay in the loop" step (docs/plans/AHS-contract.md row 4), since SGN (docs/plans/SGN-contract.md)
// the LAST sign-up step: Create Your Account → Your Home → Pin → Stay in the loop, on the My Home page. No "See the
// steps" link any more (SGN row 2). The push APIs are faked (push-backend.js fakePush); the flow is sgn-flow.js.
const { test, expect } = require("@playwright/test");
const { stubBackend, HOME_V12_NO_PIN } = require("./stub");
const { pushBackend, fakePush, EP1, KEY1, ORDER } = require("./push-backend");
const { signUpToPin, sgnBackend, savePin, atCommonsHome, toAccountStep } = require("./sgn-flow");
const { looks, LIGHT, DARK } = require("./theme-pick");
const { checkSteps, shot } = require("./install-steps");

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  firefox: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};
const WHY = "On iPhone, notifications only work from the Commons app on your Home Screen.";

/* a new person through account → home → pin; the step (or the Commons home, FRM-d row 10) comes next */
const signUp = (page, back, dev, lang) => signUpToPin(page, back, dev, lang);
const noLink = (page) => expect(page.locator('#loop a[href$="help/install/"]')).toHaveCount(0);
const atMyHome = (page) => expect(page.locator(".homehead")).toBeVisible();
const loop = (page) => page.locator("#loop");
/* this phone's steps on the step, EN then AR (ISI-contract.md row 3); ends in English again */
async function bothLangs(page, phone) {
  for (const lang of ["en", "ar"]) {
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await checkSteps(loop(page).locator(".ahssteps"), lang, phone);
    await shot(page, `signup-${phone}-${lang}`);
    await page.locator("#langBtn").click();
  }
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
}
const named = (calls, n) => calls.filter((c) => c.name === n);

test("iPhone Safari: Stay in the loop after the pin; why, the three steps, WhatsApp line, no link; no Turn On, no email box; Later → the Commons home", async ({ page }) => {
  await signUp(page, { modules: ["events", "bookings", "pets"] });
  await expect(page.locator("h1")).toHaveText("Stay in the loop");
  /* NTF-a: Turn On covers every section that is on, so the step names them, not only events */
  await expect(page.locator("#view > p.sub").last()).toHaveText("Get a notification when something needs you. Turning them on covers: Events, Bookings, Pets, Your Home. Choose which ones any time in My Home → App → Notifications.");
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("ol.ahssteps > li")).toHaveCount(3);
  await expect(loop(page)).toContainText("Open Commons from the new iconThen sign in again")   // HLB: step + sub-bullet;
  await expect(loop(page)).toContainText("Opened from WhatsApp? Open this page in Safari first.");
  await noLink(page);
  await bothLangs(page, "iphone");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(loop(page).locator("input[type=checkbox], input[type=email]")).toHaveCount(0);
  await page.locator("#loopLater").click();
  await atCommonsHome(page);
});

test("iPhone Safari in Arabic: the why line in Arabic; Later → the Commons home with its Arabic Start Here card", async ({ page }) => {
  await signUp(page, {}, {}, "ar");
  /* only Events is on in this community; Your Home is always there (NTF-c) */
  await expect(page.locator("#view > p.sub").last()).toHaveText("احصل على إشعار عندما يحتاجك أمر ما. تفعيلها يشمل: الفعاليات، منزلك. اختر ما يصلك في أي وقت من منزلي ← التطبيق ← الإشعارات.");
  await expect(loop(page).locator("#loopWhy")).toHaveText("على الآيفون، لا تعمل الإشعارات إلا من تطبيق كومنز على الشاشة الرئيسية.");
  await expect(page.locator("#loopLater")).toHaveText("لاحقاً");
  await page.locator("#loopLater").click();
  await atCommonsHome(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator('#fyList a.fy[data-frmd="events"] b')).toHaveText("اكتشف ما يجري");
});

test("iPhone from the Home Screen: why + Turn On, no Add to Home Screen steps", async ({ page }) => {
  await signUp(page, {}, { standalone: true });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(page.locator("#loopOn")).toHaveText("Turn On Notifications");
  await expect(loop(page).locator(".ahssteps")).toHaveCount(0);
  await expect(loop(page)).not.toContainText("Add to Home Screen");
  await noLink(page);
});

test("Android Chrome: why + Turn On + menu install steps (recommended), no link; Turn On asks, subscribes and switches every member kind On", async ({ page }) => {
  const { calls } = await signUp(page, {}, { ua: UA.android });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await bothLangs(page, "android");
  await expect(loop(page)).toContainText("recommended, not required");
  await expect(loop(page)).toContainText("Opened from WhatsApp? Open this page in Chrome first.");
  await noLink(page);
  await page.locator("#loopOn").click();
  await expect(loop(page).locator("#loopState")).toHaveText("Notifications are on for this device.");
  expect(named(calls, "jc_push_subscribe")).toHaveLength(1);
  const prefs = named(calls, "jc_push_prefs_set_v2");
  expect(prefs).toHaveLength(1);
  expect(prefs[0].args).toEqual({ p_kinds: ["event_open", "event_changed", "event_starting", "home_member"], p_known: ORDER });
  await page.locator("#loopNext").click();
  await atCommonsHome(page);
});

test("desktop: why + Turn On + the address-bar install line", async ({ page }) => {
  await signUp(page, {}, { ua: UA.desktop });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(page.locator("#loopOn")).toBeVisible();
  await expect(loop(page)).toContainText("address bar");
  await bothLangs(page, "desktop");
  await noLink(page);
});

test("Samsung Internet: why + Turn On + its menu steps", async ({ page }) => {
  await signUp(page, {}, { ua: UA.samsung });
  await expect(page.locator("#loopOn")).toBeVisible();
  await bothLangs(page, "samsung");
  await noLink(page);
});

test("another Android browser: why + open in Chrome / Safari first + Later; no Turn On", async ({ page }) => {
  await signUp(page, {}, { ua: UA.firefox });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("#loopState")).toHaveText("Open Commons in Chrome (Android) or Safari (iPhone) first to turn on notifications.");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(page.locator("#loopLater")).toBeVisible();
  await noLink(page);
});

test("a browser with no push: why + open in Chrome / Safari first + Later", async ({ page }) => {
  await signUp(page, {}, { standalone: true, noApis: true });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("#loopState")).toContainText("first to turn on notifications");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(page.locator("#loopLater")).toBeVisible();  await noLink(page);
});

test("a reload on the step never shows it again (My Home instead)", async ({ page }) => {
  await signUp(page, {}, { ua: UA.android });
  await expect(loop(page)).toBeVisible();
  await page.reload();
  await atMyHome(page);                                                       // the signed-in My Home, settled
  await expect(page.locator("#loop")).toHaveCount(0);
});

test("blocked here: why + where to fix it + Later; no Turn On", async ({ page }) => {
  await signUp(page, {}, { ua: UA.android, perm: "denied" });
  await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
  await expect(loop(page).locator("#loopState")).toHaveText("Notifications are blocked for Commons. Turn them on in this browser's site settings for commons.ae.");
  await expect(page.locator("#loopOn")).toHaveCount(0);
  await expect(page.locator("#loopLater")).toBeVisible();  await noLink(page);
});

// contract row 4: the step is skipped only when already on or with no key; a failed read still shows it (no Turn On).
// A failed config read leaves no villages to claim, so that case starts from a claimed home that still needs its pin.
for (const [what, over, start] of [
  ["the status read fails (500)", { jc_push_status: () => ({ status: 500, body: { message: "boom" } }) }, null],
  ["the config read fails (500)", { jc_config_get: () => ({ status: 500, body: { message: "boom" } }) }, "pin"],
]) {
  test(`${what}: the step still shows (why, Android install steps, Later, no link), no Turn On; Later → the Commons home`, async ({ page }) => {
    if (start === "pin") {
      await sgnBackend(page, { over, member: true, home: HOME_V12_NO_PIN }, { ua: UA.android });
      await page.goto("account/?next=" + encodeURIComponent("../home/"));
      await page.locator("#email").fill("a@example.com");
      await page.locator("#password").fill("correct-horse");
      await page.locator("#go").click();
      await expect(page.locator("#sgnStep")).toHaveText("Step 3 of 4 — your home on the map");
      await savePin(page);
    } else await signUp(page, { over }, { ua: UA.android });
    await expect(page.locator("h1")).toHaveText("Stay in the loop");
    await expect(loop(page).locator("#loopWhy")).toHaveText(WHY);
    await checkSteps(loop(page).locator(".ahssteps"), "en", "android");
    await noLink(page);
    await expect(page.locator("#loopOn")).toHaveCount(0);
    await page.locator("#loopLater").click();
    await atCommonsHome(page, start !== "pin");   // the pin-start case is an existing member: no joined_at, no See What's On
  });
}

test("no push key on the server yet: the pin goes straight to the Commons home", async ({ page }) => {
  await signUp(page, { key: null }, { ua: UA.android });
  await atCommonsHome(page);
  await expect(page.locator("#loop")).toHaveCount(0);
});

test("this device already on: the pin goes straight to the Commons home", async ({ page }) => {
  await signUp(page, { endpoints: [EP1] }, { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } });
  await atCommonsHome(page);
  await expect(page.locator("#loop")).toHaveCount(0);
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

// HLF (Zeeshan 2026-12-20: every app screen has the ?): Stay in the loop → Help, Notifications, Turn them on.
// Since SGN it is step 4, on the My Home page, after the account, the home and the pin.
test("HLF: the ? on Stay in the loop lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  const { st } = await signUpToPin(page);
  await expect(loop(page)).toBeVisible();
  await helpLands(page, async (p) => {
    st.home = Object.assign({}, st.home, { lat: null, lng: null, pin_set_at: null });   // a first pin again → step 4
    await p.goto("home/?view=pin");
    await savePin(p);
    await expect(loop(p)).toBeVisible();
  }, "notifications/#turn-on");
});

// ---------- LGT-d row 5: Light · Dark · Match Phone under the last step ----------
const pick = (page) => page.locator('#themeSec [data-pick][aria-pressed="true"]');
for (const [lang, words, count] of [["en", ["Light", "Dark", "Match Phone"], "Step 4 of 4"], ["ar", ["فاتح", "داكن", "حسب الهاتف"], /4.*4/]]) {
  test(`Stay in the loop also offers Light, Dark or Match Phone; a tap changes the page and My Home shows it (${lang})`, async ({ page }) => {
    await signUp(page, {}, {}, lang);
    await expect(page.locator("#themeSec [data-pick]")).toHaveText(words);
    await expect(page.locator("#view > p.sub").first()).toHaveText(count);
    await expect(pick(page)).toHaveAttribute("data-pick", "phone");
    await page.locator('[data-pick="light"]').click();
    expect(await looks(page)).toEqual(LIGHT);
    await page.locator("#loopLater").click();
    await atCommonsHome(page);
    expect(await looks(page)).toEqual(LIGHT);
    await page.goto("home/?tab=app#theme");
    await expect(pick(page)).toHaveAttribute("data-pick", "light");
  });
}

test("an invitee's third and last step offers it too; left alone, nothing changes", async ({ page }) => {
  await sgnBackend(page, {}, { ua: UA.android });
  await toAccountStep(page, "../home/?invite=abcdefghijklmnop1234");
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await page.locator("#cnsHome").check();
  await page.locator("#inviteYes").click();
  await expect(page.locator("#view > p.sub").first()).toHaveText("Step 3 of 3");
  await expect(pick(page)).toHaveAttribute("data-pick", "phone");
  await page.locator("#loopLater").click();
  await expect(page).toHaveURL(/tab=household/);
  expect(await looks(page)).toEqual(DARK);
  expect(await page.evaluate(() => localStorage.getItem("jc_theme"))).toBeNull();
});
