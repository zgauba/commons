// APP — My Home "App" tab (docs/plans/APP-contract.md): Organizer Tools, the bottom bar, Notifications and Ideas &
// Feedback move from Account to their own tab; old links still land there. MH3 (docs/plans/MH3-contract.md): three tabs.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, CONFIG, MEMBER } = require("./stub");
const { signIn, HUB_ALL_ON } = require("./backends");

const ALL_ON = Object.assign({}, CONFIG, { modules: HUB_ALL_ON });
const ORGANIZER = Object.assign({}, MEMBER, { admin_scopes: ["events"] });
const ar = (page) => page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });

async function open(page, { me = MEMBER, config = ALL_ON, lang = "en", path = "home/?tab=app", wait = true, push } = {}) {
  if (lang === "ar") await ar(page);
  const stub = await stubBackend(page, { rpc: Object.assign({
    jc_config_get: () => ok(config),
    jc_me_get: (a, ctx) => ok(me),
    jc_my_history: () => ok([]),
    jc_feedback_send: () => ok({ ok: true }),
  }, push ? { jc_push_status: () => ok(push) } : {}) });
  await signIn(page);
  await page.goto(path);
  if (wait) await expect(page.locator("#mhPanel")).toBeVisible();
  return stub;
}
// a Help section: its heading (which carries the id) and everything up to the next heading of the same level
const section = (page, id) => page.evaluate((id) => {
  const h = document.getElementById(id); let t = h.textContent, n = h.nextElementSibling;
  while (n && n.tagName !== h.tagName) { t += "\n" + n.textContent; n = n.nextElementSibling; }
  return t;
}, id);
const tabs = (page) => page.locator('.subtabs [role="tab"]');
const ids = (page) => page.locator("#mhPanel").evaluate((p) =>
  Array.from(p.querySelectorAll("#toAdmin, #shellSec, #install, #pushSec, #feedback, .orglink a")).map((n) => n.id || n.className || n.tagName));

// row 1
for (const lang of ["en", "ar"]) {
  test(`row 1: three tabs Household · App · Account, Household by default, fit at 320 and 375 px (${lang})`, async ({ page }) => {
    await open(page, { lang, path: "home/" });
    await expect(tabs(page)).toHaveText(lang === "en" ? ["Household", "App", "Account"] : ["أهل المنزل", "التطبيق", "الحساب"]);
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");   // no ?tab= → Household
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 700 });
      const fit = await page.locator(".subtabs").evaluate((s) => {
        const r = Array.from(s.querySelectorAll('[role="tab"]')).map((t) => t.getBoundingClientRect());
        return { over: s.scrollWidth - s.clientWidth, inside: r.every((x) => x.left >= 0 && x.right <= window.innerWidth),
          widths: r.map((x) => Math.round(x.width)) };
      });
      expect({ over: fit.over, inside: fit.inside }, `${width}px, tab widths ${fit.widths}`).toEqual({ over: 0, inside: true });
    }
  });
}
test("row 1: App is selected by a tap, by ?tab=app, by ArrowLeft from Account, and survives a reload", async ({ page }) => {
  await open(page, { path: "home/" });
  await page.locator("#mh-app").click();
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/\/home\/\?tab=app$/);
  await page.reload();
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await page.goto("home/?tab=account");
  await page.locator("#mh-account").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/\/home\/\?tab=app$/);
});

// row 2
for (const lang of ["en", "ar"]) {
  test(`row 2: App holds Organizer Tools, the bar (with Save as an app), Notifications, Ideas & Feedback, in order (${lang})`, async ({ page }) => {
    await open(page, { me: ORGANIZER, lang });
    expect(await ids(page)).toEqual(["toAdmin", "shellSec", "install", "pushSec", "feedback"]);
    await expect(page.locator("a#toAdmin.btn")).toHaveAttribute("href", "../admin/");
    await expect(page.locator("#shellSec #install")).toHaveCount(1);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/app-tab-${lang}.png`, fullPage: true });
  });
  test(`row 2: a resident's App has no Organizer Tools button; the code link comes last (${lang})`, async ({ page }) => {
    await open(page, { lang });
    await expect(page.locator("a#toAdmin.btn")).toHaveCount(0);
    expect(await ids(page)).toEqual(["shellSec", "install", "pushSec", "feedback", "toAdmin"]);
    await expect(page.locator(".orglink a")).toHaveAttribute("href", "../admin/");
  });
}

// row 3
for (const [who, me] of [["organizer", ORGANIZER], ["resident", MEMBER]]) {
  test(`row 3: Account keeps only the account (${who})`, async ({ page }) => {
    await open(page, { me, path: "home/?tab=account" });
    for (const id of ["#signOut", "#dname", "#saveName", "#leave", "#delete"]) await expect(page.locator(id), id).toHaveCount(1);
    for (const sel of ["#toAdmin", ".orglink", "#shellSec", "#pushSec", "#feedback"]) await expect(page.locator(sel), sel).toHaveCount(0);
    if (who === "organizer" && process.env.SHOT_DIR) {
      await page.screenshot({ path: `${process.env.SHOT_DIR}/account-tab-en.png`, fullPage: true });
      await page.locator("#langBtn").click();
      await expect(page.locator("#mh-account")).toHaveText("الحساب");
      await page.screenshot({ path: `${process.env.SHOT_DIR}/account-tab-ar.png`, fullPage: true });
    }
  });
}

// row 4
test("row 4: an unsaved bar change, a typed feedback message and a typed name survive tab switches and a language switch", async ({ page }) => {
  const { calls } = await open(page);
  const order = () => page.locator("#shellSec li[data-dest]").evaluateAll((ls) => ls.map((l) => l.dataset.dest).join(","));
  const before = await order();
  await page.locator("#shellSec li[data-dest] [data-act=\"down\"]").first().click();     // move the first button down
  await expect.poll(order).not.toBe(before);
  const after = await order();
  await page.locator("#fbBody").fill("Half an idea");
  await page.locator("#mh-account").click();
  await page.locator("#dname").fill("Draft name");
  await page.locator("#mh-app").click();
  await page.locator("#mh-account").click();
  await page.locator("#langBtn").click();
  await expect(page.locator("#dname")).toHaveValue("Draft name");
  await page.locator("#mh-app").click();
  await page.locator("#langBtn").click();
  expect(await order()).toBe(after);
  await expect(page.locator("#fbBody")).toHaveValue("Half an idea");
  expect(calls.filter((c) => ["jc_prefs_set", "jc_display_name_set", "jc_feedback_send"].includes(c.name))).toEqual([]);   // nothing saved
});

// row 5 (MH3 row 3: the Household links join the loop)
for (const [link, target] of [["home/?tab=account#notifications", "#pushSec"], ["home/?tab=account#feedback", "#feedback"],
                              ["home/?tab=account#bar", "#shellSec"], ["home/#feedback", "#feedback"]]) {
  test(`row 5: the old link ${link} opens App at its section`, async ({ page }) => {
    await open(page, { path: "./", wait: false });
    await page.goto(link);
    await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(target + " h2")).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY), "scrolled to the section, not left at the top").toBeGreaterThan(0);
    if (target === "#feedback") await expect(page.locator("#fbBody")).toBeFocused();
    await expect(page).toHaveURL(/\/home\/\?tab=app$/);
    await page.reload();
    await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  });
}
// MH3 row 3: the Home tab is gone; its old address, the household one and the bare address all open Household
for (const [link, address] of [["home/", /\/home\/$/], ["home/?tab=household", /\/home\/\?tab=household$/], ["home/?tab=home", /\/home\/$/]]) {
  test(`MH3 row 3: ${link} opens Household${link.includes("tab=home") ? " and drops tab=home from the address" : ""}`, async ({ page }) => {
    await open(page, { path: link });
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".homehead")).toHaveCount(1);
    await expect(page.locator("#invite")).toHaveCount(1);
    await expect(page).toHaveURL(address);
    expect(page.url()).not.toContain("tab=home");
  });
}
test("row 5: ?tab=account with no fragment still opens Account", async ({ page }) => {
  await open(page, { path: "home/?tab=account" });
  await expect(page.locator("#mh-account")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#delete")).toBeVisible();
});

// row 7
test("row 7: Help: My Home names three tabs (Household, App, Account), Account only the account; Notifications and Organizers say App", async ({ page }) => {
  await stubBackend(page);
  await page.goto("help/home/");
  await expect(page.locator("#app")).toHaveText("The app");
  const myHome = await section(page, "my-home");
  expect(myHome).toContain("Three tabs:");
  expect(myHome).toContain("Household: your home, its pin and details, the people in it, and Invite Someone to This Home.");
  expect(myHome).not.toContain("Home: your home");
  await page.goto("help/getting-started/");
  expect(await section(page, "pin-home")).toContain("My Home → Household → Move Pin");
  await page.goto("help/home/");
  expect(myHome).toContain("App: the app: Organizer Tools, your bottom bar and start page, notifications, Ideas & Feedback.");
  const account = await section(page, "account");
  for (const gone of ["otification", "bottom bar", "Ideas & Feedback"]) expect(account, gone).not.toContain(gone);
  const app = await section(page, "app");
  for (const t of ["Organizer Tools", "Have a community admin code?", "Bottom bar and start page", "Save Commons as an app", "Notifications", "Ideas & Feedback"]) {
    expect(app, t).toContain(t);
  }
  if (process.env.SHOT_DIR) { await page.locator("#app").scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/help-app-en.png` }); }
  await page.goto("help/notifications/");
  await expect(page.locator("#turn-on")).toBeAttached();
  expect(await section(page, "turn-on")).toContain("My Home → App → Notifications");
  await page.goto("help/organizers/");
  await expect(page.locator("#levels")).toBeAttached();
  expect(await section(page, "levels")).toContain("Organizer Tools button in My Home → App");
  expect(await section(page, "get-access")).toContain("My Home → App → Have a community admin code?");
});
test("row 7: Help in Arabic says التطبيق", async ({ page }) => {
  await ar(page);
  await stubBackend(page);
  await page.goto("help/home/");
  await expect(page.locator("#app")).toHaveText("التطبيق");
  if (process.env.SHOT_DIR) { await page.locator("#app").scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/help-app-ar.png` }); }
  await page.goto("help/notifications/");
  await expect(page.locator("#turn-on")).toBeAttached();
  expect(await section(page, "turn-on")).toContain("منزلي ← التطبيق ← الإشعارات");
  await page.goto("help/getting-started/");
  expect(await section(page, "pin-home")).toContain("منزلي ← أهل المنزل ←");
  await page.goto("help/home/");
  const myHome = await section(page, "my-home");
  expect(myHome).toContain("أهل المنزل: منزلك ودبوسه وتفاصيله، ومن يعيش فيه،");
});

// row 9 (a device on, so the Notifications groups are drawn: with no device there are none to filter)
const ONE_DEVICE = { public_key: "k", this_device: false, devices: 1, kinds: [] };
test("row 9: all modules on, Notifications shows the Events group (the control for the module-off case)", async ({ page }) => {
  await open(page, { push: ONE_DEVICE });
  await expect(page.locator('#pushKinds [data-mod="events"]').first()).toBeVisible();
});
test("row 9: with Events, Bookings and Pets off: three tabs, App without their rows or groups, Account as row 3", async ({ page }) => {
  await open(page, { config: CONFIG, push: ONE_DEVICE });
  await expect(tabs(page)).toHaveCount(3);
  await expect(page.locator("#pushSec")).toHaveCount(1);
  for (const k of ["events", "bookings", "pets"]) {
    await expect(page.locator(`#shellSec li[data-dest="${k}"]`), k).toHaveCount(0);
    await expect(page.locator(`#pushKinds [data-mod="${k}"]`), k).toHaveCount(0);
  }
  await expect(page.locator("#feedback")).toHaveCount(1);
  await page.locator("#mh-account").click();
  for (const sel of ["#shellSec", "#pushSec", "#feedback"]) await expect(page.locator(sel), sel).toHaveCount(0);
});
