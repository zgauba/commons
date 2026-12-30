// NTB (docs/plans/NTB-contract.md): shared setup for ntb-card / ntb-bell / ntb-header specs. Lane-owned file.
// Every module on (pre-launch rule); a spec passes `modules` for the module-off scenario.
const { expect } = require("@playwright/test");
const { stubBackend, CONFIG } = require("./stub");
const { signIn, hubBackend, HUB_ALL_ON } = require("./backends");
const { pushBackend, fakePush } = require("./push-backend");
const fs = require("fs");
const path = require("path");

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};
// this phone's four "off" reasons (the mobile project's own user agent is an iPhone in Safari)
const DEV = {
  ios: {},
  off: { ua: UA.android },
  denied: { ua: UA.android, perm: "denied" },
  unsupported: { standalone: true, noApis: true },
};
const REASONS = Object.keys(DEV);
const LONG_EN = "The Very Long Community Name Of Jubail Island Commons";
const LONG_AR = "اسم مجتمع جزيرة الجبيل الطويل جداً لاختبار عرض الشريط العلوي";

/* opts: modules, scopes, dev (browser fake), push (pushBackend opts), lang, name ({en, ar}), place ({en, ar}), rpc (overrides), forMe */
async function ntbHub(page, o = {}) {
  const config = o.name ? { name_en: o.name.en, name_ar: o.name.ar } : {};
  if (o.place) config.brand = { place: o.place };                  // HDR-b: the header's place line (jc_config_get brand.place)
  const h = hubBackend({ modules: o.modules || HUB_ALL_ON, scopes: o.scopes || [], forMe: o.forMe || {}, config });
  const p = pushBackend(o.push || {});
  const rpc = Object.assign({}, p.rpc, h.rpc, o.rpc || {});
  await fakePush(page, o.dev || {});
  if (o.lang) await page.addInitScript((l) => { if (!sessionStorage.getItem("__lang")) { sessionStorage.setItem("__lang", "1"); try { localStorage.setItem("jc_lang", l); } catch (e) {} } }, o.lang);
  const stub = await stubBackend(page, { rpc });
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  return Object.assign({ push: p }, stub);
}
const setFlag = (page) => page.evaluate(() => localStorage.setItem("jc_ntb_card_off", "1"));
const flag = (page) => page.evaluate(() => localStorage.getItem("jc_ntb_card_off"));
const bell = (page) => page.locator("#ntbBell");
const card = (page) => page.locator("#foryou a.fy.ahs");

// the signed-in pages (every page that draws the tab bar) and the pages that don't
const SIGNED_IN = ["./", "events/", "bookings/", "pets/", "cats/", "community/", "marketplace/", "home/", "admin/", "admin/metrics/"];
const NO_BELL = ["help/", "help/install/", "help/notifications/", "legal/privacy/", "legal/terms/", "email/", "account/"];

// screenshots: SHOT_DIR=<folder> npx playwright test … writes <folder>/ntb/<name>.png (looked at, not only saved)
async function shot(page, name, locator) {
  if (!process.env.SHOT_DIR) return;
  const SHOTS = path.join(process.env.SHOT_DIR, "ntb");
  fs.mkdirSync(SHOTS, { recursive: true });
  await (locator || page).screenshot({ path: path.join(SHOTS, name.replace("-denied-", "-blocked-") + ".png") });   // the contract calls this reason "blocked"
}

/* Zeeshan 2026-12-19: space after each main bullet and its sub-bullets. The gap between two main bullets must be clearly
   bigger than the gap between a main bullet's own line and its sub-bullets. `list` = the ul.ntbsteps locator. */
async function bulletGaps(list) {
  return list.evaluate((ul) => {
    const lis = [...ul.children];
    const first = lis[0], sub = first.querySelector("ul");
    const textBottom = (li) => { const r = document.createRange(); r.setStart(li, 0); r.setEndAfter(li.firstChild); return r.getBoundingClientRect().bottom; };
    return { between: lis[1].getBoundingClientRect().top - first.getBoundingClientRect().bottom,
             within: sub.getBoundingClientRect().top - textBottom(first) };
  });
}

module.exports = { bulletGaps, ntbHub, setFlag, flag, bell, card, DEV, REASONS, UA, SIGNED_IN, NO_BELL, LONG_EN, LONG_AR, shot };
