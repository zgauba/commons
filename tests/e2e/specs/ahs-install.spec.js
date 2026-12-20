// AHS — the install page /help/install/ and the Notifications section's steps (docs/plans/AHS-contract.md rows 1–3).
// Phones are faked by user agent (push-backend.js fakePush); the default project device is an iPhone 13 in Safari.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { signIn } = require("./backends");
const { pushBackend, fakePush } = require("./push-backend");

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  firefox: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};
const WA_IOS = "Opened from WhatsApp? Open this page in Safari first.";
const WA_ANDROID = "Opened from WhatsApp? Open this page in Chrome first.";

/* the install page, with every request to the Supabase host recorded (there must be none) */
async function openInstall(page, dev = {}, lang) {
  await fakePush(page, dev);
  if (lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const sb = [];
  page.on("request", (r) => { if (/supabase\.co/.test(r.url())) sb.push(r.url()); });
  await page.goto("help/install/");
  await expect(page.locator("#steps")).toBeVisible();
  return sb;
}
const steps = (page) => page.locator("#steps");
const fireInstallOffer = (page) => page.evaluate(() => {
  const e = new Event("beforeinstallprompt");
  e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); };
  window.dispatchEvent(e);
});

// ---------- row 1: only this phone's steps ----------
test("install page, iPhone Safari: WhatsApp line, Share → Add to Home Screen → open from the icon and sign in again → Turn On; no Android steps, no network", async ({ page }) => {
  const sb = await openInstall(page);
  await expect(page.locator("h1")).toHaveText("Save Commons as an app and turn on notifications");
  await expect(steps(page)).toContainText(WA_IOS);
  await expect(steps(page)).toContainText("Using another browser? Open commons.ae in Safari first.");
  const li = steps(page).locator("ol.ahssteps > li");
  await expect(li).toHaveCount(3);
  await expect(li.nth(0).locator(".ahsn")).toHaveText("1.");   // S2: number only, never "Step 1"
  await expect(steps(page)).not.toContainText("Step ");
  await expect(li.nth(0)).toContainText("Share");
  await expect(li.nth(0)).toContainText("Add to Home Screen");
  await expect(li.nth(1)).toContainText("sign in again");
  await expect(li.nth(2)).toContainText("My Home → Account → Notifications");
  await expect(steps(page)).not.toContainText("⋮");
  await expect(steps(page)).not.toContainText("☰");
  await expect(page.locator("#ph-iphone")).toHaveAttribute("aria-selected", "true");
  expect(sb).toEqual([]);
});

test("install page, iPhone from the Home Screen: you're in the app + Turn On only", async ({ page }) => {
  await openInstall(page, { standalone: true });
  await expect(steps(page)).toContainText("You're in the Commons app.");
  await expect(steps(page)).toContainText("My Home → Account → Notifications");
  await expect(steps(page)).not.toContainText("Share");
  await expect(steps(page)).not.toContainText("WhatsApp");
});

test("install page, Android Chrome: WhatsApp → Chrome first, ⋮ steps, Turn On works here (recommended, not required); Install button only once Chrome offers it", async ({ page }) => {
  await openInstall(page, { ua: UA.android });
  await expect(steps(page)).toContainText(WA_ANDROID);
  await expect(steps(page)).toContainText("⋮");
  await expect(steps(page)).toContainText("Install app");
  await expect(steps(page)).toContainText("recommended, not required");
  await expect(steps(page)).not.toContainText("Share");
  await expect(page.locator("#ahsInstall")).toHaveCount(0);
  await fireInstallOffer(page);
  await expect(page.locator("#ahsInstall")).toHaveText("Install Commons");
  await expect(steps(page)).toContainText("⋮");                                  // the menu steps stay beside it
  await page.locator("#ahsInstall").click();
  expect(await page.evaluate(() => window.__prompted)).toBe(1);
  await expect(page.locator("#ahsInstall")).toHaveCount(0);                      // Chrome's offer is used once
});

test("install page, Samsung Internet: ☰ → Add page to → Home screen", async ({ page }) => {
  await openInstall(page, { ua: UA.samsung });
  await expect(steps(page)).toContainText(WA_ANDROID);
  await expect(steps(page)).toContainText("☰");
  await expect(steps(page)).toContainText("Add page to");
  await expect(steps(page)).not.toContainText("⋮");
  await expect(page.locator("#ph-samsung")).toHaveAttribute("aria-selected", "true");
});

test("install page, another Android browser: open this page in Chrome first, no menu steps", async ({ page }) => {
  await openInstall(page, { ua: UA.firefox });
  await expect(steps(page)).toContainText("Open this page in Chrome first.");
  await expect(steps(page)).not.toContainText("⋮");
  await expect(steps(page)).not.toContainText("☰");
});

test("install page, desktop: install optional, Turn On in this browser", async ({ page }) => {
  await openInstall(page, { ua: UA.desktop });
  await expect(steps(page)).toContainText("address bar");
  await expect(steps(page)).toContainText("My Home → Account → Notifications");
  await expect(steps(page)).not.toContainText("WhatsApp");
  await expect(page.locator("#ph-here")).toHaveAttribute("aria-selected", "true");   // HLB: "This Device" tab first and selected
  await expect(page.locator(".subtabs [role=tab][aria-selected=true]")).toHaveCount(1);
});

test("install page: the phone choice shows another phone's steps", async ({ page }) => {
  await openInstall(page, { ua: UA.android });
  await page.locator("#ph-iphone").click();
  await expect(steps(page).locator("ol.ahssteps > li")).toHaveCount(3);
  await expect(steps(page)).toContainText(WA_IOS);
  await expect(steps(page)).not.toContainText("⋮");
  await expect(page.locator("#ph-iphone")).toBeFocused();
  await page.locator("#ph-samsung").click();
  await expect(steps(page)).toContainText("☰");
});

test("install page in Arabic: right-to-left, Arabic steps and WhatsApp line", async ({ page }) => {
  await openInstall(page, {}, "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("احفظ كومنز كتطبيق وفعّل الإشعارات");
  await expect(steps(page)).toContainText("فتحت هذه الصفحة من واتساب؟ افتحها في سفاري أولاً.");
  await expect(steps(page).locator("ol.ahssteps > li").nth(0)).toContainText("إضافة إلى الشاشة الرئيسية");
  await expect(steps(page).locator("ol.ahssteps > li .ahsn")).toHaveText(["1.", "2.", "3."]);   // S2
  await expect(steps(page)).not.toContainText("الخطوة");
  await page.locator("#langBtn").click();
  await expect(page.locator("h1")).toHaveText("Save Commons as an app and turn on notifications");
});

// ---------- row 2: text only, nothing that shows broken ----------
// every tap each phone's steps name, in words (contract row 2)
const NAMED = {
  en: {
    iphone: ["Share", "Add to Home Screen"],
    android: ["⋮", "Add to Home screen", "Install app"],
    samsung: ["☰", "Add page to", "Home screen"],
  },
  ar: {
    iphone: ["مشاركة", "إضافة إلى الشاشة الرئيسية"],
    android: ["⋮", "إضافة إلى الشاشة الرئيسية", "تثبيت التطبيق"],
    samsung: ["☰", "إضافة الصفحة إلى", "الشاشة الرئيسية"],
  },
};
test("install page: text-only steps, no image or empty slot, in every phone (EN + AR)", async ({ page }) => {
  await openInstall(page);
  for (const lang of ["en", "ar"]) {
    for (const p of ["iphone", "android", "samsung"]) {
      await page.locator(`#ph-${p}`).click();
      await expect(page.locator("#steps img, #steps [src='']")).toHaveCount(0);
      await expect(page.locator("#view img")).toHaveCount(0);
      for (const w of NAMED[lang][p]) await expect(steps(page)).toContainText(w);
    }
    if (lang === "en") {
      await page.locator("#langBtn").click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }
  }
});

// ---------- row 3: the Notifications section on My Home → Account ----------
async function account(page, dev = {}) {
  await fakePush(page, dev);
  await stubBackend(page, { rpc: pushBackend().rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  await expect(page.locator("#pushSec")).toBeVisible();
  return page.locator("#pushSec");
}
const LINK = '#pushSec a[href="../help/install/"]';

test("Notifications, iPhone Safari: 1 → 2 → 3, already added?, WhatsApp line, link; no Turn On", async ({ page }) => {
  const sec = await account(page);
  const li = sec.locator("ol.ahssteps > li");
  await expect(li).toHaveCount(3);
  await expect(li.locator(".ahsn")).toHaveText(["1.", "2.", "3."]);   // S2: number only
  await expect(sec.locator("ol.ahssteps")).not.toContainText("Step ");
  await expect(page.locator(LINK)).toHaveText("Steps for other phones");   // steps shown above: the link is for other phones
  await expect(sec).toContainText("Already added? Open Commons from your Home Screen.");
  await expect(sec).toContainText(WA_IOS);
  await expect(page.locator(LINK)).toBeVisible();
  await expect(page.locator("#pushOn")).toHaveCount(0);
  await page.locator("#langBtn").click();
  await expect(page.locator(LINK)).toHaveText("خطوات الهواتف الأخرى");
});

test("Notifications, Android Chrome: Turn On now + ⋮ steps (recommended) + Install once offered + WhatsApp line + link", async ({ page }) => {
  const sec = await account(page, { ua: UA.android });
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(sec).toContainText("recommended, not required");
  await expect(sec).toContainText("⋮");
  await expect(sec).toContainText(WA_ANDROID);
  await expect(page.locator(LINK)).toBeVisible();
  await fireInstallOffer(page);
  await expect(page.locator("#ahsInstall")).toHaveClass(/ghost/);
  await expect(page.locator("#pushOn")).toBeVisible();
});

test("Notifications, Samsung Internet: Turn On + ☰ steps + link", async ({ page }) => {
  const sec = await account(page, { ua: UA.samsung });
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(sec).toContainText("☰");
  await expect(page.locator(LINK)).toBeVisible();
});

test("Notifications, another Android browser: open this page in Chrome first, no ⋮ / ☰ steps, link", async ({ page }) => {
  const sec = await account(page, { ua: UA.firefox });
  await expect(sec).toContainText("Open this page in Chrome first.");
  await expect(sec).not.toContainText("⋮");
  await expect(sec).not.toContainText("☰");
  await expect(page.locator(LINK)).toHaveText("See the steps");   // no steps shown here: the link is the way to them
});

test("Notifications, desktop Chrome: Turn On + the address-bar install line + link", async ({ page }) => {
  const sec = await account(page, { ua: UA.desktop });
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(sec).toContainText("address bar");
  await expect(page.locator(LINK)).toBeVisible();
});

test("Notifications in the Home Screen app: Turn On, no install steps", async ({ page }) => {
  await account(page, { standalone: true });
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(page.locator("#pushInstall")).toHaveCount(0);
});
