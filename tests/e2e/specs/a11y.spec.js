// R3c — accessibility (docs/plans/R3-app-shell.md F + Step 8; audit: docs/qa/R3-a11y-audit-2026-11-08.md).
// 1. axe (test-only devDependency) on the main screens, EN + AR/RTL: fails on serious/critical only.
// 2. The three sub-tab rows (event, My Home, Organizer Tools) behave as WAI-ARIA tabs: roving tabindex,
//    ←/→ mirrored in Arabic, Home/End, aria-controls → a real tabpanel, focus kept after the redraw, ?tab= URLs.
// 3. Focus after an action that redraws the view stays on the control, not <body>.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const { AxeBuilder, scan } = require("./axe");
const { rootAssets } = require("./theme-pick");
const { signUpToPin } = require("./sgn-flow");
const { SCREENS: ALL_SCREENS, drawScreen } = require("./theme-screens");
const { stubBackend, ok, CONFIG } = require("./stub");
const { eventsBackend, adminBackend, signIn, LIVE_ID, PINS_ID } = require("./backends");

const MODULES = { events: { enabled: true }, bookings: { enabled: false }, pets: { enabled: false } };

async function setup(page, { persona = "member", lang = "en" } = {}) {
  const scopes = persona === "community-admin" ? ["community", "events"] : [];
  const rpc = Object.assign({}, eventsBackend().rpc, adminBackend({ scopes }).rpc, {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: MODULES })),
    jc_display_name_set: (a) => ok(Object.assign({}, require("./stub").MEMBER,
      { account: Object.assign({}, require("./stub").MEMBER.account, { display_name: a.p_name }) })),
  });
  if (!scopes.length) delete rpc.jc_me_get;            // stub.js's plain member
  await stubBackend(page, { rpc });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  if (persona !== "anon") await signIn(page);
}

// ── 1. axe ──
const SCREENS = [
  ["hub (signed out)", "", "anon", "#view, main"],
  ["hub", "", "member", "#tabbar"],
  ["events list", "events/", "member", "#lists .evcard, #lists p"],
  ["event · map", "events/?id=" + LIVE_ID + "&tab=map", "member", '[role="tabpanel"]'],
  ["event · list", "events/?id=" + LIVE_ID + "&tab=list", "member", '[role="tabpanel"]'],
  ["event · sign up", "events/?id=" + LIVE_ID + "&tab=mine", "member", '[role="tabpanel"]'],
  ["event with a look (pins)", "events/?id=" + PINS_ID + "&tab=list", "member", '[role="tabpanel"]'],
  ["My Home", "home/", "member", '[role="tabpanel"]'],
  ["My Home · household", "home/?tab=household", "member", '[role="tabpanel"]'],
  ["My Home · App", "home/?tab=app", "member", "#appRows"],
  ["My Home · App · Notifications", "home/?tab=app#notifications", "member", "#pushSec"],
  ["My Home · App · Bottom Bar", "home/?tab=app#bar", "member", "#shellSec"],
  ["My Home · App · Feedback", "home/?tab=app#feedback", "member", "#fbForm"],
  ["Organizer Tools · events", "admin/?tab=events", "community-admin", '[role="tabpanel"]'],
  ["Organizer Tools · banner", "admin/?tab=banner", "community-admin", "#bannerText"],
  ["Organizer Tools · community", "admin/?tab=community", "community-admin", '[role="tabpanel"]'],
  ["account (signed out)", "account/", "anon", "#email"],
];
const AR = ["hub", "event · list", "My Home · App", "My Home · App · Notifications", "My Home · App · Bottom Bar", "My Home · App · Feedback", "Organizer Tools · community"];

for (const lang of ["en", "ar"]) {
  for (const [name, path, persona, ready] of SCREENS) {
    if (lang === "ar" && !AR.includes(name)) continue;
    test(`axe ${lang}: ${name} has no serious or critical issues`, async ({ page }) => {
      await setup(page, { persona, lang });
      await page.goto(path);
      await expect(page.locator(ready).first()).toBeAttached();
      await page.waitForLoadState("networkidle");
      if (lang === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      expect(await scan(page)).toEqual([]);
    });
  }
}

// LGT-c: every section, each scanned in dark and in light (axe.js): its main screen in both languages, the rest in English.
// Event looks have their own scans (theme-looks.spec.js); screens in the list above aren't repeated in the language they have there.
const SECTIONS = ["front-door", "create-account", "your-home", "your-home-apartment", "your-home-error", "set-pin", "invite-question", "stay-in-the-loop", "home", "home-cards", "home-quiet", "events", "events-cards", "bookings", "bookings-cards", "court-day", "court-early", "court-over", "pets", "pets-cards", "pet-missing-new", "cats", "cats-protocols", "cats-protocol", "cats-protocols-edit", "marketplace", "market-listing", "market-mine", "borrow", "borrow-item", "community", "my-home", "my-home-account", "my-home-full", "my-home-no-pin", "account", "organizer", "organizer-states", "organizer-places", "organizer-place", "organizer-place-import", "metrics-open", "help", "privacy", "off-section", "off-admin", "email", "email-dead"];
test("axe, both modes: page not found has no serious or critical issues, and one main heading", async ({ page }) => {   // RB3-j: both languages on one page
  await rootAssets(page);
  await page.goto("404.html");
  await expect(page.locator(".placeico")).toHaveCSS("width", "88px");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator(".placeico")).toHaveAttribute("aria-hidden", "true");
  expect(await scan(page)).toEqual([]);
});
const ABOVE = ["front-door", "home", "events", "event", "my-home", "my-home-app", "app-notifications", "app-bar", "app-feedback", "account", "organizer", "organizer-banner", "organizer-community"];
for (const lang of ["en", "ar"]) for (const row of ALL_SCREENS) {
  const name = row[0];
  if (/^(look|key|map)-/.test(name) || (lang === "ar" ? !SECTIONS.includes(name) : ABOVE.includes(name))) continue;
  test(`axe ${lang}, both modes: ${name} has no serious or critical issues`, async ({ page }) => {
    await drawScreen(page, expect, stubBackend, row, { lang });
    expect(await scan(page)).toEqual([]);
  });
}

// LGT-d: the Light · Dark · Match Phone setting, on its App screen and on the last sign-up step (SHOT_DIR=<folder>: pictures)
for (const lang of ["en", "ar"]) for (const at of ["setting", "sign-up"]) test(`axe ${lang}, both modes: Light or Dark (${at}) has no serious or critical issues`, async ({ page }) => {
  if (at === "sign-up") await signUpToPin(page, {}, {}, lang);
  else {
    await setup(page, { lang });
    await page.goto("home/?tab=app#theme");
  }
  await expect(page.locator("#themeSec")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  expect(await scan(page)).toEqual([]);
  if (process.env.SHOT_DIR) for (const mode of ["dark", "light"]) {
    await page.locator(`[data-pick="${mode}"]`).click();
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${at}-${lang}-${mode}.png`, fullPage: true });
  }
});

test("every spec scans through axe.js, so in both modes", { tag: "@nobrowser" }, () => {
  const direct = fs.readdirSync(__dirname).filter((f) => f !== "axe.js" && /require\(["']@axe-core/.test(fs.readFileSync(__dirname + "/" + f, "utf8")));
  expect(direct).toEqual([]);
});

test("the scan finds a colour that is unreadable only in light, and leaves the page dark", async ({ page }) => {
  await setup(page);
  await page.goto("home/");
  await expect(page.locator('[role="tabpanel"]').first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await scan(page)).toEqual([]);
  await page.evaluate(() => document.querySelector("main").insertAdjacentHTML("beforeend", '<p id="cream" style="color:#f6f2e9">Cream</p>'));
  expect(await scan(page)).toEqual(["serious in light: color-contrast: #cream"]);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /./);
});

// ── 2. tab rows ──
const ROWS = [
  { name: "event", persona: "member", path: "events/?id=" + LIVE_ID + "&tab=map", prefix: "tab-", keys: ["map", "list", "mine"],
    url: (k) => new RegExp("\\?id=" + LIVE_ID + "&tab=" + k + "$") },
  { name: "My Home", persona: "member", path: "home/", prefix: "mh-", keys: ["household", "app", "account"],
    url: (k) => (k === "household" ? /\/home\/$/ : new RegExp("\\?tab=" + k + "$")) },
  { name: "Organizer Tools", persona: "community-admin", path: "admin/?tab=events", prefix: "atab-", keys: ["events", "courts", "pets", "community", "banner"],
    url: (k) => new RegExp("\\?tab=" + k + "$") },
];

async function expectSelected(page, row, k) {
  const tab = page.locator("#" + row.prefix + k);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(tab).toBeFocused();                              // focus survived the redraw
  await expect(page).toHaveURL(row.url(k));
  // roving tabindex: only the selected tab is in the Tab order
  const idx = await page.locator('[role="tablist"] [role="tab"]').evaluateAll((ts) => ts.map((t) => t.getAttribute("tabindex")));
  expect(idx).toEqual(row.keys.map((x) => (x === k ? "0" : "-1")));
  // aria-controls → an existing tabpanel labelled by the selected tab
  const panel = page.locator("#" + (await tab.getAttribute("aria-controls")));
  await expect(panel).toHaveAttribute("role", "tabpanel");
  await expect(panel).toHaveAttribute("aria-labelledby", row.prefix + k);
}

for (const row of ROWS) {
  test(`${row.name} tabs: ←/→ wrap, Home/End; focus stays on the selected tab; ?tab= URLs unchanged`, async ({ page }) => {
    await setup(page, { persona: row.persona });
    await page.goto(row.path);
    const a = row.keys[0], b = row.keys[1], c = row.keys[row.keys.length - 1];   // any number of tabs (R4b-1b: 4)
    await expect(page.locator('[role="tablist"]')).toHaveAttribute("aria-label", /\S/);
    await page.locator("#" + row.prefix + a).focus();
    for (const k of row.keys.slice(1)) { await page.keyboard.press("ArrowRight"); await expectSelected(page, row, k); }
    await page.keyboard.press("ArrowRight"); await expectSelected(page, row, a);   // wraps
    await page.keyboard.press("ArrowLeft");  await expectSelected(page, row, c);   // wraps back
    await page.keyboard.press("Home");       await expectSelected(page, row, a);
    await page.keyboard.press("End");        await expectSelected(page, row, c);
    await page.locator("#" + row.prefix + b).click();
    await expect(page.locator("#" + row.prefix + b)).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(row.url(b));
  });
}

test("Arabic: the arrows follow the reading direction (→ goes back, ← goes on)", async ({ page }) => {
  await setup(page, { lang: "ar" });
  await page.goto("home/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("#mh-household").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#mh-app")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#mh-household")).toBeFocused();
});

test("a one-place event (two tabs) still wires every key; Organizer Tools tab focus kept (was the only row that did)", async ({ page }) => {
  await setup(page, { persona: "community-admin" });
  await page.goto("admin/?tab=community");
  await page.locator("#atab-community").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#atab-pets")).toBeFocused();                // R5d-1: … Courts · Pets · Community · Banner
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#atab-banner")).toBeFocused();              // the Banner is the last tab (Zee 2026-11-14)
  await expect(page.locator("#bannerText")).toBeVisible();
  // a half-typed banner survives switching away and back by keyboard
  await page.locator("#bannerText").fill("Road closed");
  await page.locator("#atab-banner").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#atab-community")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#bannerText")).toHaveValue("Road closed");
  // a modified arrow (e.g. Alt/Cmd+← = browser Back) is left to the browser
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(page.locator("#atab-banner")).toHaveAttribute("aria-selected", "true");
});

// ── 3. names, focus ring, language, focus after an action ──
test("bottom bar has its own name (not its first button's); the language button says which language it's in", async ({ page }) => {
  await setup(page);
  await page.goto("events/");
  await expect(page.locator("#tabbar")).toHaveAttribute("aria-label", "Main");
  await expect(page.locator("#langBtn")).toHaveAttribute("lang", "ar");     // "عربي" is Arabic text
  await page.locator("#langBtn").click();
  await expect(page.locator("#tabbar")).toHaveAttribute("aria-label", "القائمة الرئيسية");
  await expect(page.locator("#langBtn")).toHaveAttribute("lang", "en");     // "EN"
});

test("textarea gets the same focus ring as inputs", async ({ page }) => {
  await setup(page, { persona: "community-admin" });
  await page.goto("admin/?tab=banner");
  await page.locator("#bannerText").focus();
  const o = await page.locator("#bannerText").evaluate((t) => { const s = getComputedStyle(t); return s.outlineStyle + " " + s.outlineWidth; });
  expect(o).toBe("solid 2px");
});

test("My Home: Save (keyboard) redraws the view and focus stays on Save, not <body>", async ({ page }) => {
  await setup(page);
  await page.goto("home/?tab=account");
  await page.locator("#dname").fill("Sam");
  await page.locator("#saveName").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#msg")).toHaveClass(/ok/);
  await expect(page.locator("#saveName")).toBeFocused();
});

test("My Home has a level-one heading for screen readers (visually hidden)", async ({ page }) => {
  await setup(page);
  await page.goto("home/");
  await expect(page.locator("h1.sr-only")).toHaveText("My Home");
});

// HV2c (Commons home v2): the signed-in hub with every For You kind, all tiles and the explainer, EN + AR. Cards and
// tiles are links with names; the hub's headings are h2.group.
const { hubBackend, HUB_FULL } = require("./backends");
for (const lang of ["en", "ar"]) {
  test(`axe ${lang}: the Commons home with For You full has no serious or critical issues`, async ({ page }) => {
    await stubBackend(page, { rpc: hubBackend({ scopes: ["cats"], forMe: HUB_FULL }).rpc });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await signIn(page);
    await expect(page.locator("#fyList a.fy:visible")).toHaveCount(4);                    // FYM: the rest sit behind Show N More
    for (const a of await page.locator("#fyList a.fy:visible, #tiles a.tile").all()) expect((await a.innerText()).trim().length).toBeGreaterThan(0);
    await expect(page.locator("#hub h2.group")).toHaveCount(3);
    expect((await page.locator("#fyMore").boundingBox()).height).toBeGreaterThanOrEqual(44);   // FYM button: a touch target too
    const hs = await page.locator("#fyList a.fy:visible, #tiles a.tile").evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().height));
    expect(hs.length).toBe(11);                                                    // 4 cards + 7 tiles
    for (const h of hs) expect(h).toBeGreaterThanOrEqual(44);                     // touch targets
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(", "));
    expect(bad).toEqual([]);
  });
}

// FRM-c (docs/plans/FRM-c-contract.md row 8): the page sweep once more with the module intro showing (Events, Marketplace), EN + AR
for (const lang of ["en", "ar"]) {
  for (const [name, path, ready, backend] of [
    ["events list", "events/", "#jcIntro_events", () => eventsBackend().rpc],
    ["marketplace", "marketplace/", "#jcIntro_marketplace", () => require("./market-backend").marketBackend({ listings: [], borrow: true }).rpc],
  ]) {
    test(`axe ${lang}: ${name} with the intro open has no serious or critical issues`, async ({ page }) => {
      const rpc = Object.assign({}, backend(), { jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai",
        modules: { events: { enabled: true }, marketplace: { enabled: true }, borrow: { enabled: true } } })) });
      await stubBackend(page, { rpc, intro: true });
      await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await signIn(page);
      await page.goto(path);
      await expect(page.locator(ready)).toBeVisible();
      await page.waitForLoadState("networkidle");
      if (lang === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      expect(await scan(page)).toEqual([]);
    });
  }
}
