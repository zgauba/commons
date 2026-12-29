// LGT-b (docs/plans/LGT-b-contract.md): events and map pins in light. goLight picks Light in the setting. Night events keep their dark page, daytime events go light, and pins look the same in both.
const fs = require("fs");
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("./axe").AxeBuilder;
const { stubBackend } = require("./stub");
const { signIn, LIVE_ID } = require("./backends");
const { settle } = require("./settle");
const T = require("./theme-fixtures");
const { looks, LIGHT, DARK } = require("./theme-pick");

const SAND = "rgb(251, 247, 239)", WHITE = "rgb(255, 255, 255)";
const WASH = { halloween: "rgb(253, 238, 221)", haq_al_laila: "rgb(239, 237, 251)", holiday_lights: "rgb(233, 243, 230)" };   // LNC
const PAGE_ACCENT = { gathering: "rgb(161, 72, 28)", market: "rgb(107, 96, 0)", yard_sale: "rgb(31, 95, 148)", plain: "rgb(28, 107, 82)" };
const CARD_EDGE = Object.assign({ halloween: "rgb(168, 79, 0)", haq_al_laila: "rgb(79, 71, 156)", holiday_lights: "rgb(79, 100, 20)" }, PAGE_ACCENT);

// a context of its own per mode, so both can be compared inside one test
async function open(browser, { light, rpc, url, ready, lang = "en" }) {
  const page = await (await browser.newContext()).newPage();   // a context: axe needs one
  if (light) await T.goLight(page);
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  if (light) await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(ready).first()).toBeVisible();
  await settle(page);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function serious(page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target.join(" ") + " " + (n.any[0] ? n.any[0].message : "")).join(" | ")}`);
}
// the whole logo is green on every page, in the page's own mode (RB3-a): name, centre dot, the eight round it
const logo = (page) => page.locator("header .lockup, .topbar .lockup").first().evaluate((n) => {
  const fills = (q) => [...n.querySelectorAll(q)].map((x) => getComputedStyle(x).fill), one = (list) => [...new Set(list)].join(), dots = fills(".lk-ring circle");
  return [one(fills(".lk-word path")), dots[0], one(dots.slice(1))]; });
const GREEN = (light) => (light ? ["rgb(28, 107, 82)", "rgb(28, 107, 82)"] : ["rgb(111, 207, 143)", "rgb(111, 207, 143)"]).concat("rgb(62, 155, 118)");
const css = (loc, prop) => loc.evaluate((n, p) => getComputedStyle(n)[p], prop);
const TABS = [["map", "#map .pin"], ["list", "#groups li"]];

// every element's own colours, exactly: a light colour anywhere on the page shows up here
const colours = (page) => page.evaluate(() => [...document.querySelectorAll("body, body *")].map((n) => {
  const c = getComputedStyle(n);
  return [n.tagName, n.id, c.color, c.backgroundColor, c.borderTopColor, c.borderInlineStartColor, c.fill, c.stroke, c.boxShadow, c.outlineColor].join(" ");
}));
// and the picture: the biggest difference in any pixel, 0 to 255. Not a byte comparison: the browser rounds edge pixels
// differently from one run to the next (two dark pictures differ by up to 14, in 70 pixels of 2.3 million)
const NOISE = 30;
const apart = (page, a, b) => page.evaluate(async (two) => {
  const [x, y] = await Promise.all(two.map(async (d) => {
    const i = new Image(); i.src = "data:image/png;base64," + d; await i.decode();
    const c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }).getContext("2d");
    c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height);
  }));
  if (x.width !== y.width || x.height !== y.height) return 255;
  return x.data.reduce((m, v, i) => Math.max(m, Math.abs(v - y.data[i])), 0);
}, [a.toString("base64"), b.toString("base64")]);

for (const look of T.NIGHT) test(`${look}: the event's page is the same picture in light as in dark`, async ({ browser }, info) => {
  for (const [tab, ready] of TABS) {
    const shots = [], drawn = [];
    for (const light of [false, true]) {
      const page = await open(browser, { light, rpc: T.lookPage(look), url: `events/?id=${LIVE_ID}&tab=${tab}`, ready });
      await expect(page.locator("html")).toHaveAttribute("data-look", look);
      expect(await css(page.locator("html"), "colorScheme")).toBe("dark");
      expect(await logo(page), look).toEqual(GREEN(false));
      drawn.push(await colours(page));
      shots.push(await page.screenshot({ animations: "disabled", caret: "hide" }));
      await page.context().close();
    }
    expect(drawn[1], look + " " + tab).toEqual(drawn[0]);
    const blank = await (await browser.newContext()).newPage();
    const most = await apart(blank, ...shots);
    await blank.context().close();
    if (most > NOISE) for (const i of [0, 1]) fs.writeFileSync(info.outputPath(`${look}-${tab}-${i ? "light" : "dark"}.png`), shots[i]);
    expect(most, look + " " + tab + ": light differs from dark").toBeLessThanOrEqual(NOISE);
  }
});

test("on a phone set to light, a night event's page and browser bar are dark, a daytime event's light, and the list after either is light", async ({ browser }) => {
  for (const look of T.NIGHT.concat("market")) {
    const page = await (await browser.newContext({ colorScheme: "light" })).newPage(), night = look !== "market";
    await stubBackend(page, { rpc: T.lookPage(look) });
    await signIn(page);
    await page.goto(`events/?id=${LIVE_ID}&tab=list`);
    await expect(page.locator("html")).toHaveAttribute("data-look", look);
    expect(await css(page.locator("html"), "colorScheme"), look).toBe(night ? "dark" : "light");
    const got = await looks(page), want = night ? DARK : LIGHT;
    expect([got.bar, got.scheme], look + ": the browser's bar and tag").toEqual([want.bar, want.scheme]);
    await page.locator("#jcBackBtn").click();
    await expect(page.locator("#lists .evcard").first()).toBeVisible();
    expect(await looks(page)).toEqual(LIGHT);
    await page.context().close();
  }
});

for (const lang of ["en", "ar"]) for (const look of T.DAY) test(`${look} ${lang}: the event's page is light, in its colour, and readable`, async ({ browser }) => {
  for (const [tab, ready] of TABS) {
    const page = await open(browser, { light: true, lang, rpc: T.lookPage(look), url: `events/?id=${LIVE_ID}&tab=${tab}`, ready });
    expect(await css(page.locator("body"), "backgroundColor")).toBe(SAND);
    expect(await css(page.locator("#tab-mine"), "backgroundColor")).toBe(PAGE_ACCENT[look]);
    expect(await serious(page)).toEqual([]);
    await page.context().close();
  }
});

for (const lang of ["en", "ar"]) test(`the Events list ${lang}: every look's card is light with its own edge, a night event's in its soft colour, open and past`, async ({ browser }) => {
  const page = await open(browser, { light: true, lang, rpc: T.lookCards(), url: "events/", ready: "#lists .evcard" });
  await page.locator("#evPast summary").click();
  for (const look of T.LOOKS) for (const slug of ["look-", "past-"]) {
    const card = page.locator(`.evcard[data-event="${slug}${look}"], [data-event="${slug}${look}"] .evcard`);   // a past card is the link inside
    await expect(card).toBeVisible();
    expect(await css(card, "backgroundColor"), slug + look).toBe(WASH[look] || WHITE);
    if (look !== "plain") expect(await css(card, "borderInlineStartColor"), slug + look).toBe(CARD_EDGE[look]);
  }
  expect(await serious(page)).toEqual([]);
  await page.context().close();
  // the green and amber labels on every look's card, scanned in dark and in light (RB3-c)
  for (const light of [false, true]) {
    const labels = await open(browser, { light, lang, rpc: T.lookSoon(), url: "events/", ready: "#lists .evcard" });
    await expect(labels.locator(".evcard .chip.good")).toHaveCount(T.LOOKS.length - 1);
    await expect(labels.locator(".evcard .chip.warn")).toHaveCount(T.LOOKS.length - 1);
    expect(await serious(labels)).toEqual([]);
    await labels.context().close();
  }
});

// LNC: the wash is light's alone; in dark every look's card keeps the colours it had
test("the Events list in dark: every look's card and edge keep their own dark colours, open and past", async ({ browser }) => {
  const dark = { halloween: ["rgb(32, 26, 43)", "rgb(242, 140, 40)"], haq_al_laila: ["rgb(27, 24, 56)", "rgb(232, 192, 90)"], holiday_lights: ["rgb(19, 32, 27)", "rgb(255, 207, 102)"],
    gathering: ["rgb(31, 28, 23)", "rgb(232, 149, 106)"], market: ["rgb(31, 28, 23)", "rgb(217, 164, 65)"], yard_sale: ["rgb(31, 28, 23)", "rgb(111, 179, 232)"], plain: ["rgb(31, 28, 23)", "rgb(59, 53, 44)"] };
  const page = await open(browser, { rpc: T.lookCards(), url: "events/", ready: "#lists .evcard" });
  await page.locator("#evPast summary").click();
  for (const look of T.LOOKS) for (const slug of ["look-", "past-"]) {
    const card = page.locator(`.evcard[data-event="${slug}${look}"], [data-event="${slug}${look}"] .evcard`);
    await expect(card).toBeVisible();
    expect([await css(card, "backgroundColor"), await css(card, "borderInlineStartColor")], slug + look).toEqual(dark[look]);
  }
  await page.context().close();
});

// fill, ring and text of every pin on the map, svg dots and round markers alike
const paint = (page, box) => page.locator(box).locator(T.PINS).evaluateAll((ns) => ns.map((n) => {
  const c = getComputedStyle(n);
  return n.tagName === "path" ? [c.fill, c.stroke] : [c.backgroundColor, c.color, c.borderTopColor, c.borderRightColor];
}).map(String).sort());

const LOOK_MAPS = ["gathering", "market", "yard_sale"].map((l) => ["events-" + l, "events/?id=" + LIVE_ID, "#map", 6, () => T.lookPage(l)]);
for (const [name, url, box, count, rpc, act] of T.MAPS.concat(LOOK_MAPS)) test(`map pins, ${name}: the same colours in light as in dark`, async ({ browser }) => {
  const got = [];
  for (const light of [false, true]) {
    const page = await open(browser, { light, rpc: rpc(), url, ready: name === "cats" ? "#caTab_stations" : box });
    if (act) await act(page);
    await expect(page.locator(box).locator(T.PINS)).toHaveCount(count);
    expect(await css(page.locator("body"), "backgroundColor")).toBe(light ? SAND : "rgb(20, 18, 16)");
    expect(await logo(page)).toEqual(GREEN(light));
    got.push(await paint(page, box));
    await page.context().close();
  }
  expect(got[1]).toEqual(got[0]);
});

test("the crosshair for setting a home's pin: the same colours in light as in dark", async ({ browser }) => {
  const got = [];
  for (const light of [false, true]) {
    const page = await open(browser, { light, rpc: {}, url: "home/?view=pin", ready: ".pinmap .ring" });
    expect(await css(page.locator("body"), "backgroundColor")).toBe(light ? SAND : "rgb(20, 18, 16)");
    got.push(await page.locator(".pinmap .ring").first().evaluate((n) => [getComputedStyle(n).borderTopColor, getComputedStyle(n, "::after").backgroundColor]));
    await page.context().close();
  }
  expect(got[0]).toEqual(["rgb(62, 155, 118)", "rgb(62, 155, 118)"]);
  expect(got[1]).toEqual(got[0]);
});

const lum = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
for (const [name, rpc, url, button, key, marks, count] of [
  ["Events", () => T.lookPage("plain"), "events/?id=" + LIVE_ID, "#labelsBtn", "#labels .legend", ".ringdot", 5],
  ["Cats", T.catsMap, "cats/", "#caLabelsBtn", "#caKey", ".caKeyDot, .caKeySi, .pin", 5],
]) test(`the ${name} map key in light: an outline of at least 3:1 round every sample`, async ({ browser }) => {
  const page = await open(browser, { light: true, rpc: rpc(), url, ready: name === "Cats" ? "#caTab_stations" : button });
  if (name === "Cats") await page.locator("#caTab_stations").click();
  await page.locator(button).click();
  const samples = page.locator(key).locator(marks);
  await expect(samples).toHaveCount(count);
  await expect(page.locator(key).locator(".chip").first()).toHaveCSS("font-weight", "400");   // a sample, not a label (RB3-a)
  await expect(page.locator(key).locator(".chip").first()).toHaveCSS("font-size", "14px");
  for (const s of await samples.evaluateAll((ns) => ns.map((n) => ({ name: n.closest(".chip").textContent.trim(),
    edge: getComputedStyle(n).boxShadow, card: getComputedStyle(n.closest(".chip")).backgroundColor })))) {
    expect(s.card).toBe(WHITE);
    expect(s.edge, s.name).toMatch(/^rgb\(\d+, \d+, \d+\) 0px 0px 0px 1px$/);
    const [a, b] = [lum(s.card), lum(s.edge)];
    expect((a + 0.05) / (b + 0.05), s.name).toBeGreaterThanOrEqual(3);
  }
  expect(await serious(page)).toEqual([]);
  await page.context().close();
});
