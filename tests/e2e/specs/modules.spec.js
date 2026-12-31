// AM-1b — Organizer Tools → Community → Modules (contract docs/plans/AM-1b-contract.md).
// Server: AM-1a jc_admin_module_set(p_module, p_on), community admins only; config `modules` drives the bar.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, CONFIG } = require("./stub");
const { adminBackend, signIn } = require("./backends");

const callsTo = (calls, name) => calls.filter((c) => c.name === name);

// like the real island today: no `cats` key at all; bookings carries its own settings
const START = { events: { enabled: true }, bookings: { enabled: true, per_home_active: 2 }, pets: { enabled: false } };

function modulesBackend(opts = {}) {
  const ab = adminBackend({ scopes: opts.scopes || ["community"] });
  const st = Object.assign(ab.st, { modules: JSON.parse(JSON.stringify(opts.modules || START)), fail: null, log: opts.log || [] });
  const rpc = Object.assign({}, ab.rpc, {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: st.modules })),
    jc_admin_module_set: (a) => {
      if (!st.scopes.includes("community")) return raise("NOT_ADMIN");
      if (st.fail) return raise(st.fail);
      const cur = st.modules[a.p_module];
      st.modules = Object.assign({}, st.modules,
        { [a.p_module]: Object.assign({}, cur && typeof cur === "object" ? cur : {}, { enabled: a.p_on }) });
      return ok(st.modules);
    },
    jc_admin_homes_list: () => ok({ homes: [], pending: [] }),
    jc_admin_log_list: () => ok(st.log),
  });
  return { st, rpc };
}
async function openModules(page) {
  await page.goto("admin/?tab=community");
  await page.locator("#mdOpen").click();
  await expect(page.locator("h1")).toHaveText("Modules");
}
const rowState = (page, k) => page.locator('[data-mdpick="' + k + '"] .cur');

test("community admin sees Modules: seven sections in words (MK-c: + Marketplace, MK-d: + Borrow, R6c: + The Community); a section with no entry is Off", async ({ page }) => {
  const b = modulesBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect(page.locator("#mdOpen")).toHaveCount(0);           // not on the Commons home, only in Organizer Tools
  await openModules(page);
  await expect(page.locator("[data-mdpick] .nm")).toHaveText(["Events", "Bookings", "Pets", "Cats", "Marketplace", "Borrow", "The Community"]);
  await expect(page.locator("[data-mdpick] .cur")).toHaveText(["On", "On", "Off", "Off", "Off", "Off", "Off"]);
});

test("a module-only admin (Events) doesn't see the Modules row", async ({ page }) => {
  const b = modulesBackend({ scopes: ["events"] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await expect(page.locator("#accessOpen")).toBeVisible();        // the Community screen did draw
  await expect(page.locator("#mdOpen")).toHaveCount(0);
});

test("switch off: confirm says nothing is deleted + hidden until back on; one call; row, bar and message follow", async ({ page }) => {
  const b = modulesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  await expect(page.locator('#tabbar a[data-tab="events"]')).toHaveCount(1);
  let asked = null;
  page.once("dialog", (d) => { asked = d.message(); d.accept(); });
  await page.locator('[data-mdpick="events"]').click();
  await expect(page.locator("#msg")).toHaveText("Events is now off.");
  expect(asked).toBe("Switch Events off? Residents can't open it until you switch it back on. Nothing is deleted.");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "events", p_on: false }]);
  await expect(rowState(page, "events")).toHaveText("Off");
  await expect(page.locator('#tabbar a[data-tab="events"]')).toHaveCount(0);   // gone from the bar at once
  expect(b.st.modules.bookings).toEqual({ enabled: true, per_home_active: 2 });
});

test("switch Cats on where the community has no cats key: confirm wording, one call, row and bar show it", async ({ page }) => {
  // Events off so the organizer's bar (3 chosen sections) has room for Cats; still no cats key
  const b = modulesBackend({ modules: Object.assign({}, START, { events: { enabled: false } }) });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  await expect(rowState(page, "cats")).toHaveText("Off");
  let asked = null;
  page.once("dialog", (d) => { asked = d.message(); d.accept(); });
  await page.locator('[data-mdpick="cats"]').click();
  await expect(page.locator("#msg")).toHaveText("Cats is now on.");
  expect(asked).toBe("Switch Cats on? Residents will see it straight away.");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "cats", p_on: true }]);
  await expect(rowState(page, "cats")).toHaveText("On");
  await expect(page.locator('#tabbar a[data-tab="cats"]')).toHaveCount(1);
});

test("switch The Community on: one call; the hub card becomes a link and the bar offers it", async ({ page }) => {
  // R6c (S6): Events off so the organizer's bar has room for The Community
  const b = modulesBackend({ modules: Object.assign({}, START, { events: { enabled: false } }) });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  await expect(rowState(page, "community")).toHaveText("Off");
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="community"]').click();
  await expect(page.locator("#msg")).toHaveText("The Community is now on.");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "community", p_on: true }]);
  await expect(rowState(page, "community")).toHaveText("On");
  await expect(page.locator('#tabbar a[data-tab="community"]')).toHaveCount(1);
  await page.goto("./");
  const card = page.locator('#tiles [data-tile="community"]');                // HV2c: module cards → Explore tiles
  await expect(card.locator("a.tile b")).toHaveText("The Community");
  await expect(card.locator("a.tile")).toHaveAttribute("href", "community/");
});

test("cancel the confirm: no call, nothing changes", async ({ page }) => {
  const b = modulesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  page.once("dialog", (d) => d.dismiss());
  await page.locator('[data-mdpick="pets"]').click();
  await expect(rowState(page, "pets")).toHaveText("Off");
  expect(callsTo(calls, "jc_admin_module_set")).toHaveLength(0);
});

test("the server refuses: error shown, the section keeps its old state", async ({ page }) => {
  const b = modulesBackend();
  b.st.fail = "BAD_MODULE";
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="pets"]').click();
  await expect(page.locator("#msg")).toHaveText("That section can't be switched on or off here.");
  await expect(page.locator("#msg")).toHaveClass(/err/);
  await expect(rowState(page, "pets")).toHaveText("Off");
});

test("the network fails: an error line, the section keeps its old state", async ({ page }) => {
  const b = modulesBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  let aborted = 0;                                               // the request itself fails (no server reply at all)
  await page.route("**/rest/v1/rpc/jc_admin_module_set", (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    aborted++; return route.abort("internetdisconnected");
  });
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="bookings"]').click();
  await expect(page.locator("#msg")).toHaveClass(/err/);
  await expect(page.locator("#msg")).not.toBeEmpty();
  await expect(rowState(page, "bookings")).toHaveText("On");
  expect(aborted).toBe(1);
  expect(b.st.modules.bookings.enabled).toBe(true);
});

test("two quick taps send one call", async ({ page }) => {
  const b = modulesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  page.on("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="pets"]').dblclick();
  await expect(page.locator("#msg")).toHaveText("Pets is now on.");
  expect(callsTo(calls, "jc_admin_module_set")).toHaveLength(1);
});

test("the admin log says which section was switched, on or off, in words", async ({ page }) => {
  const b = modulesBackend({ log: [
    { at: "2026-12-11T08:00:00Z", actor: "Zee", action: "module_set", target: { module: "pets", on: false } },
    { at: "2026-12-11T07:00:00Z", actor: "Zee", action: "module_set", target: { module: "cats", on: true } },
  ] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#hhOpen").click();
  await page.locator("#logOpen").click();
  await expect(page.locator(".fblist .fbkind")).toHaveText(["Switched Pets off", "Switched Cats on"]);
});

test("Arabic: the Modules screen and its states are translated, right to left", async ({ page }) => {
  const b = modulesBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  await page.locator("#langBtn").click();
  await expect(page.locator("h1")).toHaveText("تشغيل الأقسام");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("[data-mdpick] .cur")).toHaveText(["يعمل", "يعمل", "متوقف", "متوقف", "متوقف", "متوقف", "متوقف"]);
  await expect(page.locator("[data-mdpick] .nm")).toHaveText(["الفعاليات", "الحجوزات", "الحيوانات الأليفة", "القطط", "السوق", "استعارة", "المجتمع"]);
});

test("the server says NOT_ADMIN mid-switch: the screen leaves Modules (no stale admin view)", async ({ page }) => {
  const b = modulesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  b.st.scopes = [];                                              // the role was removed meanwhile
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="pets"]').click();
  await expect(page.locator("h1")).not.toHaveText("Modules");
  expect(callsTo(calls, "jc_admin_module_set")).toHaveLength(1);
});

test("an odd module_set log entry falls back to words, never the raw action name", async ({ page }) => {
  const b = modulesBackend({ log: [
    { at: "2026-12-11T08:00:00Z", actor: "Zee", action: "module_set", target: { module: "directory", on: "yes" } },
  ] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#hhOpen").click();
  await page.locator("#logOpen").click();
  await expect(page.locator(".fblist .fbkind")).toHaveText(["Switched a section on or off"]);
});

// MK-c (shared change A7): Marketplace has its own switch; the log names the four moderation actions in words
test("Marketplace on / off: one jc_admin_module_set call each way; the bar follows", async ({ page }) => {
  const b = modulesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  page.on("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="marketplace"]').click();
  await expect(rowState(page, "marketplace")).toHaveText("On");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "marketplace", p_on: true }]);
  await expect(page.locator("#msg")).toContainText("Marketplace");
  await page.locator('[data-mdpick="marketplace"]').click();
  await expect(rowState(page, "marketplace")).toHaveText("Off");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "marketplace", p_on: true }, { p_module: "marketplace", p_on: false }]);
});

// MK-d (shared change A8): Borrow has its own switch, apart from Marketplace
test("Borrow on / off: one jc_admin_module_set('borrow') call each way; the bar follows; Marketplace untouched", async ({ page }) => {
  const b = modulesBackend({ modules: Object.assign({}, START, { events: { enabled: false } }) });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openModules(page);
  page.on("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="borrow"]').click();
  await expect(rowState(page, "borrow")).toHaveText("On");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "borrow", p_on: true }]);
  await expect(page.locator("#msg")).toContainText("Borrow");
  await expect(page.locator('#tabbar a[data-tab="borrow"]')).toHaveAttribute("href", "../marketplace/?tab=borrow");
  await expect(page.locator('#tabbar a[data-tab="marketplace"]')).toHaveCount(0);
  await expect(rowState(page, "marketplace")).toHaveText("Off");
  await page.locator('[data-mdpick="borrow"]').click();
  await expect(rowState(page, "borrow")).toHaveText("Off");
  expect(callsTo(calls, "jc_admin_module_set").map((c) => c.args)).toEqual([{ p_module: "borrow", p_on: true }, { p_module: "borrow", p_on: false }]);
  await expect(page.locator('#tabbar a[data-tab="borrow"]')).toHaveCount(0);
});

test("the log shows the four Marketplace moderation actions in words", async ({ page }) => {
  const b = modulesBackend({ log: ["market_hide", "market_unhide", "market_remove", "market_dismiss"].map((a, i) => (
    { at: "2026-12-14T0" + i + ":00:00Z", actor: "Mona", action: a, target: { listing: "33333333-cccc-4ccc-8ccc-000000000001" } })) });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#hhOpen").click();
  await page.locator("#logOpen").click();
  await expect(page.locator(".fblist .fbkind")).toHaveText(["Hid a Marketplace listing", "Showed a Marketplace listing again",
    "Removed a Marketplace listing", "Kept a reported Marketplace listing up"]);
});

test("RB3-j: from a switched-off section to Modules, where the switch still asks; nobody else is offered it", async ({ page }) => {
  const off = Object.assign({}, START, { events: { enabled: false } });
  const b = modulesBackend({ modules: off });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#offAdmin")).toHaveText("You can switch it on in Organizer Tools → Modules.");
  await page.locator("#offModules").click();
  await expect(page.locator("h1")).toHaveText("Modules");
  await expect(rowState(page, "events")).toHaveText("Off");
  expect(callsTo(calls, "jc_admin_module_set")).toEqual([]);
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-mdpick="events"]').click();
  await expect(rowState(page, "events")).toHaveText("On");
  await page.unrouteAll({ behavior: "ignoreErrors" });

  for (const who of [{}, { scopes: ["pets"] }, { scopes: ["events"] }, { owner: true }]) {
    const rpc = Object.assign({}, adminBackend(who).rpc, { jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: off })) });
    await stubBackend(page, { rpc });
    await page.goto("events/");
    await expect(page.locator("#evOff"), JSON.stringify(who)).toBeVisible();
    await expect(page.locator("#offAdmin, #offModules"), JSON.stringify(who)).toHaveCount(0);
    if (who.scopes) {                                                 // the address typed by an organizer without the role: Organizer Tools as ever
      await page.goto("admin/?open=modules");
      await expect(page.locator('[role="tabpanel"]')).toBeVisible();
      await expect(page.locator("[data-mdpick]")).toHaveCount(0);
    }
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});
