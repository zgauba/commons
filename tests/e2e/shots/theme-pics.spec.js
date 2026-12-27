// One picture per main screen, English and Arabic, against the suite's stubs (LGT, docs/plans/LGT-light-mode-plan.md).
//   THEME_OUT   absolute folder for the pictures (required)
//   THEME_BASE  an earlier folder: each picture must match its namesake there pixel for pixel
//   THEME_LIGHT set to 1: every picture in light, as slice e will switch it on
// Run: THEME_OUT=/tmp/after THEME_BASE=/tmp/before npx playwright test --config=playwright.theme.config.js
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, CONFIG, MEMBER } = require("../specs/stub");
const B = require("../specs/backends");
const T = require("../specs/theme-fixtures");
const { marketBackend, mkId, mkIso, MK_V40 } = require("../specs/market-backend");

const OUT = process.env.THEME_OUT, BASE = process.env.THEME_BASE;
const on = (keys) => Object.fromEntries(["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"]
  .map((k) => [k, { enabled: keys.includes(k) }]));
const config = (keys) => ({ jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: on(keys) })) });
const ALL = ["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"];
const cats = () => ({
  jc_cat_places: () => ok({ areas: [], stations: [] }), jc_stray_reports_mine: () => ok([]),
  jc_cats_public: () => ok({ cats: [
    { id: "dddddddd-0000-4000-8000-000000000001", code: "C-001", name: "Caramel", sex: "male", life_stage: "adult", coat: "Orange tabby",
      confirmed: true, story: "Very gentle.", status: "community", ear_tip: "present", sterilised: "yes", area: "Souk", photos: [] },
    { id: "dddddddd-0000-4000-8000-000000000002", code: "C-002", name: null, sex: "unknown", life_stage: "kitten", coat: "Black",
      confirmed: false, story: null, status: "missing", ear_tip: "unclear", sterilised: "unknown", area: "Seef", photos: [] }] }),
});
const events = () => B.eventsBackend().rpc;
const admin = () => Object.assign(events(), B.adminBackend({ scopes: ["community", "events"] }).rpc, config(["events"]));

// name, path, signed in?, what must be on screen, the backend, what to press then, the whole page?
const SCREENS = [
  ["front-door", "", false, "#picker", () => ({})],
  ["home", "", true, "#tabbar", () => B.hubBackend({ modules: on(ALL) }).rpc],
  ["events", "events/", true, "#lists .evcard", () => Object.assign(events(), config(["events"]))],
  ["event", "events/?id=" + B.LIVE_ID + "&tab=list", true, '[role="tabpanel"]', () => Object.assign(events(), config(["events"]))],
  ["bookings", "bookings/", true, "#view .panel, #view .card, #view li", () => B.courtsBackend().rpc],
  ["court", "bookings/?court=" + B.COURT_ID, true, "li.slot", () => B.courtsBackend().rpc],
  ["pets", "pets/", true, "[data-pet]", () => B.petsBackend().rpc],
  ["cats", "cats/", true, "#view", () => Object.assign(cats(), config(["cats"]))],
  ["marketplace", "marketplace/", true, "#view", () => marketBackend({ borrow: true, listings: [
    { id: mkId(1), kind: "sale", title: "Garden chairs", price_aed: 150, home: MK_V40, created_at: mkIso(-1) }] }).rpc],
  ["community", "community/", true, "#view", () => B.communityBackend().rpc],
  ["my-home", "home/", true, '[role="tabpanel"]', () => Object.assign(events(), config(["events"]))],
  ["my-home-app", "home/?tab=app", true, "#appRows", () => Object.assign(events(), config(["events"]))],
  ["account", "account/", false, "#email", () => ({})],
  ["organizer", "admin/?tab=events", true, '[role="tabpanel"]', admin],
  ["help", "help/", false, "main", () => ({})],
  ...T.LOOKS.map((l) => ["look-" + l, "events/?id=" + B.LIVE_ID, true, "#map .pin", () => T.lookPage(l)]),
  ...T.LOOKS.map((l) => ["look-list-" + l, "events/?id=" + B.LIVE_ID + "&tab=list", true, "#groups li", () => T.lookPage(l)]),
  ["look-cards", "events/", true, "#lists .evcard", T.lookCards, null, true],
  ["look-cards-past", "events/", true, "#lists .evcard", T.lookCards, (page) => page.locator("#evPast summary").click(), true],
  ["look-warning", "events/", true, "#lists .evcard", T.lookSoon, null, true],
  ["key-events", "events/?id=" + B.LIVE_ID, true, "#map .pin", () => T.lookPage("plain"), (page) => page.locator("#labelsBtn").click()],
  ["key-cats", "cats/", true, "#caTab_stations", T.catsMap, async (page) => { await page.locator("#caTab_stations").click(); await page.locator("#caLabelsBtn").click(); }],
  ...T.MAPS.map(([n, url, box, , rpc, act]) => ["map-" + n, url, true, "#view", rpc, async (page) => {
    if (act) await act(page);
    await page.locator(box).evaluate((m) => m.scrollIntoView({ block: "center" }));
  }]),
  ["privacy", "legal/privacy/", false, "main", () => ({})],
];

for (const lang of ["en", "ar"]) for (const [name, url, member, ready, rpc, act, whole] of SCREENS) {
  test(name + " " + lang, async ({ page }) => {
    expect(OUT && path.isAbsolute(OUT), "THEME_OUT must be an absolute folder").toBe(true);
    const r = rpc();
    if (!/^(organizer|home|key-cats|map-cats)$/.test(name)) delete r.jc_me_get;      // the stub's plain member
    await stubBackend(page, { rpc: r });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    if (process.env.THEME_LIGHT) await T.goLight(page);
    if (member) await B.signIn(page);
    await page.goto(url);
    await expect(page.locator(ready).first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    if (act) await act(page);
    await page.waitForLoadState("networkidle");
    const file = name + "-" + lang + ".png";
    fs.mkdirSync(OUT, { recursive: true });
    const shot = await page.screenshot({ path: path.join(OUT, file), animations: "disabled", caret: "hide", fullPage: !!whole });
    if (BASE) expect(shot.equals(fs.readFileSync(path.join(BASE, file))), file + " differs from " + BASE).toBe(true);
  });
}

// the event-day switch pressed to "done": the one dark colour LGT-a changes, so it's never compared, only looked at
for (const lang of ["en", "ar"]) test("done-button " + lang, async ({ page }) => {
  await stubBackend(page, { rpc: B.dayBackend().rpc });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await B.signIn(page);
  await page.goto("events/?id=" + B.DAY_ID + "&tab=mine");
  await page.locator("#live [data-live=done]").click();
  await expect(page.locator("#live [data-live=done]")).toHaveAttribute("aria-pressed", "true");
  fs.mkdirSync(OUT, { recursive: true });
  await page.locator("#live .tog").screenshot({ path: path.join(OUT, "done-button-" + lang + ".png"), animations: "disabled" });
});
