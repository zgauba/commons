// AHS — the For You "turn on notifications" card on the Commons home (docs/plans/AHS-contract.md row 5).
// Hub reads: backends.js hubBackend; this device's state: push-backend.js (jc_push_status + the browser fake).
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { signIn, hubBackend, hubMarket, hubDay, HUB_EVENT } = require("./backends");
const { pushBackend, fakePush, EP1, KEY1 } = require("./push-backend");

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};
const OFF = { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: false } };

/* the hub, with o.push (pushBackend opts) for jc_push_status, o.dev for the browser, o.fail = the status read fails */
async function hub(page, o = {}) {
  const h = hubBackend({ modules: o.modules || OFF, forMe: o.forMe || {} });
  const p = pushBackend(o.push || {});
  const rpc = Object.assign({}, p.rpc, h.rpc, {   // pushBackend first: My Home's reads when a card is followed
    jc_push_status: o.fail ? () => ({ status: 500, body: { message: "boom" } }) : p.rpc.jc_push_status });
  await fakePush(page, o.dev || {});
  if (o.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, o.lang);
  const stub = await stubBackend(page, { rpc: Object.assign(rpc, o.rpc || {}) });
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  return stub;
}
const card = (page) => page.locator("#foryou a.fy.ahs");
const named = (calls, n) => calls.filter((c) => c.name === n);

test("iPhone Safari: Add Commons to your Home Screen with the steps as bullets, already added?, WhatsApp line → the install page; Dismiss beside it (NTB)", async ({ page }) => {
  await hub(page);
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toHaveClass(/todo/);
  await expect(card(page).locator("b")).toHaveText("Add Commons to your Home Screen");
  await expect(card(page).locator(".ntbnote")).toHaveText("Notifications won't work until you add Commons to your Home Screen.");
  await expect(card(page).locator("ul.ntbsteps > li").evaluateAll((ns) => ns.map((n) => n.firstChild.textContent.trim()))).resolves.toEqual([
    "Add Commons to your Home Screen", "Open Commons from the new icon and sign in", "Turn On Notifications",
    "Already added? Open Commons from your Home Screen.", "Opened from WhatsApp? Open this page in Safari first."]);
  await expect(card(page).locator("ul.ntbsteps > li").first().locator("ul > li")).toHaveText(["In Safari, tap Share (the square with an arrow).", "Tap Add to Home Screen, then Add."]);
  await expect(card(page)).toHaveAttribute("href", "help/install/");
  await expect(card(page).locator("button")).toHaveCount(0);                  // the Dismiss button sits beside the link, never inside it
  await expect(page.locator("#foryou #ntbDismiss")).toHaveCount(1);
});

test("iPhone Home Screen app, off here: Turn on notifications → My Home → Account, not the install card", async ({ page }) => {
  await hub(page, { dev: { standalone: true } });
  await expect(card(page).locator("b")).toHaveText("Turn on notifications");
  await expect(card(page)).toHaveAttribute("href", "home/?tab=account#notifications");
  await expect(page.locator("#foryou")).not.toContainText("Add Commons to your Home Screen");
});

test("Android Chrome, off here: Turn on notifications; the link opens My Home → Account scrolled to Notifications", async ({ page }) => {
  await hub(page, { dev: { ua: UA.android } });
  await expect(card(page).locator("b")).toHaveText("Turn on notifications");
  await expect(card(page).locator("button")).toHaveCount(0);
  await card(page).click();
  await expect(page).toHaveURL(/\/home\/\?tab=account$/);                     // the #notifications fragment is used, then dropped
  await expect(page.locator("#pushSec")).toBeInViewport();
});

test("blocked here: the card says where to turn them back on", async ({ page }) => {
  await hub(page, { dev: { ua: UA.android, perm: "denied" } });
  await expect(card(page).locator("b")).toHaveText("Notifications are blocked");
  await expect(card(page).locator(".ntbnote")).toHaveText("Notifications won't work until you allow them in Settings.");   // NTB: key line + bullets
  await expect(card(page).locator("ul.ntbsteps > li")).toHaveText(["Open this browser's site settings for commons.ae", "Allow notifications", "Come back and tap Turn On Notifications"]);
  await expect(card(page)).toHaveAttribute("href", "home/?tab=account#notifications");
});

test("no push in this browser: open Commons in Chrome or Safari → the install page", async ({ page }) => {
  await hub(page, { dev: { standalone: true, noApis: true } });
  await expect(card(page).locator("b")).toHaveText("Open Commons in Chrome or Safari");
  await expect(card(page)).toHaveAttribute("href", "help/install/");
});

test("absent: on for this device", async ({ page }) => {
  const { calls } = await hub(page, { dev: { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } }, push: { endpoints: [EP1] } });
  await expect.poll(() => named(calls, "jc_push_status").length).toBe(1);
  await expect(page.locator("#foryou[data-ahs-read]")).toHaveCount(1);        // the read has settled: absence is real
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test("absent: no push key on the server", async ({ page }) => {
  const { calls } = await hub(page, { push: { key: null } });
  await expect.poll(() => named(calls, "jc_push_status").length).toBe(1);
  await expect(page.locator("#foryou[data-ahs-read]")).toHaveCount(1);        // the read has settled: absence is real
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test("absent when the status read fails", async ({ page }) => {
  const { calls } = await hub(page, { fail: true });
  await expect.poll(() => named(calls, "jc_push_status").length).toBe(1);
  await expect(page.locator("#foryou[data-ahs-read]")).toHaveCount(1);        // the read has settled: absence is real
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator(".fyfail")).toHaveCount(0);
});

test("order: after the Marketplace to-do, before the event card", async ({ page }) => {
  await hub(page, {
    modules: Object.assign({}, OFF, { events: { enabled: true }, borrow: { enabled: true } }),
    forMe: {
      market: hubMarket({ borrow: { to_answer: [{ id: "r1", title: "Drill" }] } }),
      event: { n: 1, first: { id: HUB_EVENT, title_en: "Haq al Laila", title_ar: "حق الليلة", starts_at: hubDay(5) + "T15:00:00Z" } },
    },
  });
  await expect(card(page)).toHaveCount(1);
  const hrefs = await page.locator("#fyList a.fy").evaluateAll((ns) => ns.map((n) => n.getAttribute("href")));
  expect(hrefs).toEqual(["marketplace/?tab=mine", "help/install/", "events/?id=" + HUB_EVENT]);
});

test("Back after turning them on (bfcache): read again, the card leaves", async ({ page }) => {
  const p = pushBackend({});
  const { calls } = await hub(page, { dev: { ua: UA.android }, rpc: { jc_push_status: (a) => p.rpc.jc_push_status(a) } });
  await expect(card(page)).toHaveCount(1);
  p.st.endpoints.push(null);              // turned on meanwhile: the fake device has no subscription, so its read sends p_endpoint null
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect.poll(() => named(calls, "jc_push_status").length).toBe(2);
  await expect(page.locator("#foryou[data-ahs-read]")).toHaveCount(1);
  await expect(card(page)).toHaveCount(0);
});

test("Arabic: the card in Arabic", async ({ page }) => {
  await hub(page, { lang: "ar" });
  await expect(card(page).locator("b")).toHaveText("أضِف كومنز إلى الشاشة الرئيسية");
  await expect(card(page).locator(".meta")).toContainText("فتحت هذه الصفحة من واتساب؟ افتحها في سفاري أولاً.");
});
