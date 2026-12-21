// HDR-c — hub tile order + Organizer tile, Organizer as a choosable bottom-bar button (docs/plans/HDR-contract.md rows 7, 8, 11).
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { stubBackend, ok, raise, CONFIG, MEMBER } = require("./stub");
const { signIn, hubBackend, HUB_ALL_ON } = require("./backends");
const { loadStrings, ROOT } = require("./strings-load");

const ORG = { admin_scopes: ["bookings"] };
const tiles = (page) => page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => n.dataset.tile));
const bar = (page) => page.locator("#tabbar a").evaluateAll((as) => as.map((a) => a.dataset.tab));
const settings = (page) => page.locator("#shellSec li[data-dest]").evaluateAll((ls) => ls.map((l) => l.dataset.dest));
const ALL = Object.assign({}, HUB_ALL_ON, { community: { enabled: true } });

async function hub(page, opts = {}) {
  const b = hubBackend(Object.assign({ modules: ALL }, opts));
  const stub = await stubBackend(page, { rpc: b.rpc });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  return stub;
}
const boxes = (page) => page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, w: r.width }; }));

test("row 7: a resident sees 7 tiles in the new order, the last (odd) one centred, no Organizer tile", async ({ page }) => {
  await hub(page);
  expect(await tiles(page)).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"]);
  await expect(page.locator('#tiles [data-tile="admin"]')).toHaveCount(0);
  await expect(page.locator("#explain li")).toHaveCount(7);
  expect(await page.locator("#explain li").evaluateAll((ns) => ns.map((n) => n.dataset.x))).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"]);
  const b = await boxes(page), vw = await page.evaluate(() => document.documentElement.clientWidth);
  const last = b[6], first = b[0], second = b[1];
  expect(Math.abs((last.l + last.r) / 2 - (first.l + second.r) / 2)).toBeLessThan(2);   // centred on the grid
  expect(last.t).toBeGreaterThan(b[4].t);                                                // alone on its row
  expect(Math.abs(last.w - first.w)).toBeLessThan(2);                                    // keeps its size
  expect(last.r).toBeLessThanOrEqual(vw);
});

test("row 7: an organizer gets an Organizer tile last (8 tiles, none centred) that opens Organizer Tools, with no explainer row", async ({ page }) => {
  await hub(page, { scopes: ["bookings"] });
  expect(await tiles(page)).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community", "admin"]);
  await expect(page.locator('#tiles [data-tile="admin"] b')).toHaveText("Organizer");
  await expect(page.locator('#tiles [data-tile="admin"] a.tile')).toHaveAttribute("href", "admin/");
  const b = await boxes(page);
  expect(Math.abs(b[6].l - b[0].l)).toBeLessThan(2);
  expect(Math.abs(b[7].l - b[1].l)).toBeLessThan(2);                                     // even count: no centring
  expect(await page.locator("#explain li").count()).toBe(7);
  await expect(page.locator('#explain li[data-x="admin"]')).toHaveCount(0);
});

for (const scopes of [["cats"], ["cats_vol"], ["marketplace"]]) {
  test(`row 7: a ${scopes[0]}-only role gets no Organizer tile`, async ({ page }) => {
    await hub(page, { scopes });
    await expect(page.locator('#tiles [data-tile="admin"]')).toHaveCount(0);
  });
}

test("row 7: a module that is off drops out and the rest keep the order; an even count is not centred", async ({ page }) => {
  await hub(page, { modules: { events: { enabled: true }, bookings: { enabled: true }, pets: { enabled: true }, marketplace: { enabled: true } } });
  expect(await tiles(page)).toEqual(["events", "bookings", "marketplace", "pets", "community"]);   // Coming Soon tiles stay for the core ones
  const b = await boxes(page);
  expect(b[4].t).toBeGreaterThan(b[2].t);
  await expect(page.locator("#tiles > li").nth(0)).toBeVisible();
});

test("row 7: Arabic — the Organizer tile reads «التنظيم»", async ({ page }) => {
  await hub(page, { scopes: ["bookings"], lang: "ar" });
  await expect(page.locator('#tiles [data-tile="admin"] b')).toHaveText("التنظيم");
  await expect(page.locator('#tiles [data-tile="admin"] small')).toHaveText("أدِر ما يخص دورك");
});

// ---- row 8 ----
const ALL_ON = { events: { enabled: true }, bookings: { enabled: true }, pets: { enabled: true }, community: { enabled: true } };
function shellBackend(opts = {}) {
  const st = { me: JSON.parse(JSON.stringify(Object.assign({}, MEMBER, opts.extra || {}))), modules: opts.modules || ALL_ON };
  if (opts.prefs !== undefined) st.me.account = Object.assign({}, st.me.account, { prefs: opts.prefs });
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: st.modules })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_prefs_set: (a) => { st.me = Object.assign({}, st.me, { account: Object.assign({}, st.me.account, { prefs: a.p_prefs }) }); return ok(st.me); },
    jc_my_history: () => raise("MODULE_OFF"),
    jc_events_list: () => ok([]),
  };
  return { st, rpc };
}
async function allPagesExist(target) {
  await target.route("**/assets/nav.js", async (route) => {
    const res = await route.fetch();
    route.fulfill({ response: res, body: (await res.text()).replace(/page: false/g, "page: true") });
  });
}
async function openSettings(page) { await page.goto("home/?tab=account"); await expect(page.locator("#shellSec")).toBeVisible(); }

test("row 8: an organizer with no saved bar sees today's bar: 3 destinations, Organizer, My Home", async ({ page }) => {
  const b = shellBackend({ extra: { is_owner: true } });
  await allPagesExist(page); await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["commons", "events", "bookings", "admin", "home"]);
});

test("row 8: a bar saved BEFORE HDR (no marker, Organizer already in `known`) still shows Organizer before My Home", async ({ page }) => {
  const b = shellBackend({ extra: ORG, prefs: { shell: { v: 1, tabs: ["events", "commons"], start: "commons", known: ["commons", "events", "bookings", "pets", "community", "admin"] } } });
  await allPagesExist(page); await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["events", "commons", "admin", "home"]);
});

test("row 8: a full pre-HDR bar (3 chosen) keeps Organizer as the 4th", async ({ page }) => {
  const b = shellBackend({ extra: ORG, prefs: { shell: { v: 1, tabs: ["events", "commons", "bookings"], start: "commons", known: ["commons", "events", "bookings", "pets", "community", "admin"] } } });
  await allPagesExist(page); await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["events", "commons", "bookings", "admin", "home"]);
});

test("row 8: hide Organizer + save → gone from the bar, marker written, other prefs kept; show + save → back", async ({ page }) => {
  const b = shellBackend({ extra: ORG, prefs: { x: 1 } });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["commons", "bookings", "events", "admin", "home"]);   // a Courts organizer: Courts first
  await openSettings(page);
  await expect(page.locator('#shellSec li[data-fixed="admin"]')).toHaveCount(0);        // no "always shown" line
  await expect(page.locator('#shellSec li[data-dest="admin"]')).toBeVisible();
  await page.locator('#shellSec li[data-dest="admin"] [data-act="toggle"]').click();
  await page.locator("#saveShell").click();
  await expect(page.locator("#shellMsg")).toHaveText("Saved. Your bar is updated.");
  const saved = calls.filter((c) => c.name === "jc_prefs_set").pop().args.p_prefs;
  expect(saved.x).toBe(1);                                                              // another key survives
  expect(saved.shell.hdr).toBe(1);
  expect(saved.shell.tabs).not.toContain("admin");
  await expect.poll(() => bar(page)).toEqual(["commons", "bookings", "events", "home"]);
  await page.reload();
  await expect.poll(() => bar(page)).toEqual(["commons", "bookings", "events", "home"]);   // hidden stays hidden (known names admin)
  await page.locator('#shellSec li[data-dest="admin"] [data-act="toggle"]').click();
  await page.locator("#saveShell").click();
  await expect(page.locator("#shellMsg")).toHaveText("Saved. Your bar is updated.");
  await expect.poll(() => bar(page)).toEqual(["commons", "bookings", "events", "admin", "home"]);
});

test("row 8: a resident is never offered Organizer, and a hand-written 'admin' in their bar is ignored", async ({ page }) => {
  const b = shellBackend({ prefs: { shell: { v: 1, tabs: ["admin", "events"], start: "commons", known: ["commons", "events"], hdr: 1 } } });
  await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["events", "bookings", "pets", "community", "home"]);   // "admin" is dropped; the rest joined as newly available
  await openSettings(page);
  await expect(page.locator('#shellSec li[data-dest="admin"]')).toHaveCount(0);
});

test("row 8: a resident who saved a bar and later becomes an organizer gets Organizer (not in `known` yet)", async ({ page }) => {
  const b = shellBackend({ extra: ORG, prefs: { shell: { v: 1, tabs: ["events"], start: "commons", known: ["commons", "events", "bookings", "pets", "community"], hdr: 1 } } });
  await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["events", "admin", "home"]);
});

test("row 8: a pre-HDR resident bar (no marker, `known` lacks Organizer) who becomes an organizer gets ONE Organizer button", async ({ page }) => {
  const b = shellBackend({ extra: ORG, prefs: { shell: { v: 1, tabs: ["events"], start: "commons", known: ["commons", "events", "bookings", "pets", "community"] } } });
  await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["events", "admin", "home"]);
  await openSettings(page);
  await expect(page.locator('#shellSec li[data-dest="admin"]')).toHaveCount(1);
});

test("row 8: at most 4 chosen + My Home, Organizer counts as one of the 4", async ({ page }) => {
  const b = shellBackend({ extra: { is_owner: true }, prefs: { shell: { v: 1, tabs: ["commons", "events", "bookings", "pets", "admin"], start: "commons", known: ["commons", "events", "bookings", "pets", "community", "admin"], hdr: 1 } } });
  await allPagesExist(page); await stubBackend(page, { rpc: b.rpc }); await signIn(page);
  await expect.poll(() => bar(page)).toEqual(["commons", "events", "bookings", "pets", "home"]);
});

// ---- row 11: Help text ----
function loadHelp() {
  const ctx = {}; vm.createContext(ctx);
  const src = ["content.js", "content-start.js", "content-sections.js", "content-organizers.js"].map((f) => fs.readFileSync(path.join(ROOT, "help", f), "utf8")).join("\n;\n");
  vm.runInContext(src + ";this.H = JC_HELP;", ctx);
  return ctx.H;
}
const H = loadHelp(), S = loadStrings();
function sectionText(slug, lang, id) {
  const sec = H.text[slug][lang].sections.find((s) => s.id === id);
  return JSON.stringify(sec.b).replace(/\{\{(\w+)\}\}/g, (m, k) => S[lang][k] || m);
}
test("row 11: Help says the Organizer tile exists, only My Home is always in the bar, Organizer can be hidden (EN + AR)", () => {
  for (const [lang, tile, only, hide] of [["en", "Organizer tile", "only button that is always there", "hide or move Organizer"], ["ar", "بطاقة التنظيم", "الزر الوحيد الذي يظهر دائماً", "إخفاء التنظيم"]]) {
    expect(sectionText("home", lang, "commons-home")).toContain(tile);
    expect(sectionText("home", lang, "bottom-bar")).toContain(only);
    expect(sectionText("home", lang, "bottom-bar")).toContain(hide);
    expect(sectionText("organizers", lang, "levels")).toContain(tile);
    expect(sectionText("organizers", lang, "levels")).not.toMatch(/always/);
  }
});
