// MK-c — the Marketplace page's Reports tab: Marketplace admins and community admins only. Contract:
// docs/plans/MK-c-contract.md (row 1; row 3's axe check). The stub (market-backend.js) mirrors MK-a's queue: the report
// count by reason and the notes, the poster's name, masked email and home; never who reported, never the number.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("./axe").AxeBuilder;
const { stubBackend, MEMBER } = require("./stub");
const { signIn } = require("./backends");
const placeholder = require("./placeholder");
const { marketBackend, mkId: ID, MK_NOW: NOW, mkIso } = require("./market-backend");

test.use({ timezoneId: "Asia/Dubai" });

const named = (calls, name) => calls.filter((c) => c.name === name);
const asAdmin = (scopes) => Object.assign({}, MEMBER, { admin_scopes: scopes });
const POSTER = { name: "Rana", email_masked: "r***@example.com",
                 home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" } };

function queue() {
  return [
    { id: ID(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450, village: "seef-al-jubail",
      photo: "jubail/m/" + ID(1) + "/a.jpg", photos: ["jubail/m/" + ID(1) + "/a.jpg"], listed_at: mkIso(3), state: "open",
      hidden: false, description: "Seats six. Pickup only.", reports: 2, reasons: { scam: 1, wrong_info: 1 },
      notes: ["Asked me to pay first by bank transfer"], poster: POSTER },
    { id: ID(2), kind: "free", category: "kids_baby", title: "Baby stroller", price: null, village: "seef-al-jubail",
      photos: [], listed_at: mkIso(10), state: "open", hidden: true, hidden_reason: "reports", reports: 3,
      reasons: { offensive: 3 }, poster: POSTER },
    { id: ID(4), kind: "sale", category: "electronics", title: "Speaker", price: 90, village: "seef-al-jubail",
      photos: [], listed_at: mkIso(5), state: "open", hidden: true, hidden_reason: "scam", reports: 0, poster: POSTER },
  ];
}

async function open(page, b, opts = {}) {
  await page.clock.install({ time: NOW });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("marketplace/" + (opts.q || ""));
  return stub;
}
const row = (page, n) => page.locator('#rqList [data-rq="' + ID(n) + '"]');

for (const who of [{ t: "a resident", scopes: [] }, { t: "an Events admin", scopes: ["events"] }, { t: "a Cats coordinator", scopes: ["cats"] }]) {
  test(`${who.t} sees no Reports tab, and ?tab=reports falls back to Buy & Sell without reading the queue`, async ({ page }) => {
    const b = marketBackend({ me: asAdmin(who.scopes), queue: queue() });
    const { calls } = await open(page, b, { q: "?tab=reports" });
    await expect(page.locator('[role="tab"]')).toHaveText(["Buy & Sell", "My Listings"]);
    await expect(page.locator("#mktab-sell")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#rqList")).toHaveCount(0);
    await expect(page.locator(".ptcard").first()).toBeVisible();
    expect(named(calls, "jc_admin_market_queue")).toEqual([]);
  });
}

for (const scope of ["marketplace", "community"]) {
  test(`a ${scope} admin: the Reports tab shows counts by reason, notes and the poster — never a reporter or a number`, async ({ page }) => {
    const b = marketBackend({ me: asAdmin([scope]), queue: queue() });
    const { calls } = await open(page, b);
    await expect(page.locator('[role="tab"]')).toHaveText(["Buy & Sell", "My Listings", "Reports"]);
    await page.locator("#mktab-reports").click();
    await expect(page).toHaveURL(/\?tab=reports$/);
    await expect(page.locator("#rqList > li")).toHaveCount(2);
    expect(named(calls, "jc_admin_market_queue").map((c) => c.args)).toEqual([{ p_show: "reported" }]);
    const r1 = row(page, 1);
    await expect(r1.locator(":scope > .meta")).toHaveText("2 reports · Looks Like a Scam 1 · Wrong Information 1");
    await expect(r1.locator("b")).toHaveText("Oak dining table");
    // its photo: the first saved photo, signed, opens the photo viewer; no photo = the bag tile
    await expect(r1.locator('.mkrq .ptview[data-view]')).toHaveCount(1);
    await expect(r1.locator(".mkrq .ptph img")).toHaveCount(1);
    await expect(row(page, 2).locator(".mkrq .ptph.tile svg")).toHaveCount(1);
    await expect(row(page, 2).locator(".mkrq img")).toHaveCount(0);
    await expect(r1.locator("[data-rqwho]")).toHaveText("Posted by Rana · r***@example.com · Villa 40 · Seef Al Jubail");
    await expect(r1.locator("[data-rqnote]")).toHaveText(["“Asked me to pay first by bank transfer”"]);
    await expect(r1.locator(".desc")).toHaveText("Seats six. Pickup only.");
    await expect(r1.locator("[data-rqhide]")).toHaveText("Hide");
    await expect(r1.locator("[data-rqkeep]")).toHaveText("Keep It Up");
    await expect(r1.locator("[data-rqremove]")).toHaveText("Remove");
    const r2 = row(page, 2);
    await expect(r2.locator("[data-rqhidden]")).toHaveText("Hidden automatically: reported by 3 homes.");
    await expect(r2.locator("[data-rqunhide]")).toHaveText("Show Again");
    // nothing on the tab is a phone number or a WhatsApp link
    await expect(page.locator("#mkBody")).not.toContainText(/\+?971|050|wa\.me/);
    await expect(page.locator('#mkBody a[href*="wa.me"]')).toHaveCount(0);
    // SMF row 11: opened full screen when it can't be loaded, the icon of the tile, not the paw
    await page.context().route(/\/storage\/v1\/object\/sign\/.+token=/, (route) => route.abort());
    await r1.locator(".mkrq .ptview").click();
    expect(await placeholder(page.locator("#jcPhotoView .ptph.full"))).toBe("marketplace");
    await page.locator("#pvClose").click();
    // the Hidden filter
    await page.locator("#rqShow-hidden").click();
    await expect(page.locator("#rqList > li")).toHaveCount(2);
    await expect(row(page, 4).locator("[data-rqhidden]")).toHaveText("Hidden by an admin.");
    await expect(row(page, 4).locator("[data-rqkeep]")).toHaveCount(0);
    await expect(row(page, 4).locator(":scope > .meta")).toHaveText("No open reports");
    expect(named(calls, "jc_admin_market_queue").map((c) => c.args.p_show)).toEqual(["reported", "hidden"]);
  });
}

test("Hide: a reason is needed, one call, the queue is read again and the result is said", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await row(page, 1).locator("[data-rqhide]").click();
  await expect(page.locator("#rqAct legend")).toHaveText("Why hide it?");
  await expect(page.locator("#rqReason-banned")).toBeFocused();
  await page.locator("#rqActGo").click();
  await expect(page.locator("#msg")).toContainText("Pick a reason first.");
  expect(named(calls, "jc_admin_market_hide")).toEqual([]);
  await page.locator("#rqReason-scam").click();
  await expect(page.locator("#rqReason-scam")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#rqActGo").click();
  await expect(page.locator("#msg")).toContainText("Oak dining table is hidden.");
  expect(named(calls, "jc_admin_market_hide").map((c) => c.args)).toEqual([{ p_id: ID(1), p_reason: "scam" }]);
  await expect(row(page, 1)).toHaveCount(0);
  expect(named(calls, "jc_admin_market_queue").length).toBe(2);
});

test("Cancel closes the reason panel with nothing sent", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await row(page, 1).locator("[data-rqremove]").click();
  await expect(page.locator("#rqAct legend")).toHaveText("Why remove it?");
  await page.locator("#rqActKeep").click();
  await expect(page.locator("#rqAct")).toHaveCount(0);
  await expect(row(page, 1).locator("[data-rqremove]")).toBeFocused();
  expect(calls.filter((c) => /^jc_admin_market_(hide|remove|unhide|dismiss)$/.test(c.name))).toEqual([]);
});

test("Remove: reason + confirm; declining the confirm sends nothing; accepting sends one call", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await row(page, 1).locator("[data-rqremove]").click();
  await expect(page.locator("#rqAct .help")).toHaveText("It's closed for good: the poster's number and photos are deleted. The poster sees it was removed.");
  await page.locator("#rqReason-banned").click();
  const asked = [];
  page.once("dialog", (d) => { asked.push(d.message()); d.dismiss(); });
  await page.locator("#rqActGo").click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toBe("Remove Oak dining table for good? The poster's number and photos are deleted.");
  expect(named(calls, "jc_admin_market_remove")).toEqual([]);
  page.once("dialog", (d) => d.accept());
  await page.locator("#rqActGo").click();
  await expect(page.locator("#msg")).toContainText("Oak dining table is removed.");
  expect(named(calls, "jc_admin_market_remove").map((c) => c.args)).toEqual([{ p_id: ID(1), p_reason: "banned" }]);
  await expect(row(page, 1)).toHaveCount(0);
});

test("Show Again and Keep It Up: one call each, redraw, said in words", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["community"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await row(page, 1).locator("[data-rqkeep]").click();
  await expect(page.locator("#msg")).toContainText("Oak dining table stays up. Its reports are closed.");
  expect(named(calls, "jc_admin_market_dismiss").map((c) => c.args)).toEqual([{ p_id: ID(1) }]);
  await expect(row(page, 1)).toHaveCount(0);
  await row(page, 2).locator("[data-rqunhide]").click();
  await expect(page.locator("#msg")).toContainText("Baby stroller is listed again.");
  expect(named(calls, "jc_admin_market_unhide").map((c) => c.args)).toEqual([{ p_id: ID(2) }]);
  await expect(page.locator("#rqNone")).toHaveText("Listings that neighbours report show up here for you to review.");
});

test("a refused write (RATE_LIMITED) is said in words and the buttons stay usable", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  b.st.modFail = "RATE_LIMITED";
  await row(page, 1).locator("[data-rqhide]").click();
  await page.locator("#rqReason-other").click();
  await page.locator("#rqActGo").click();
  await expect(page.locator("#msg")).toContainText("That's a lot of hiding and removing in the last hour. Try again later.");
  await expect(row(page, 1).locator("[data-rqhide]")).toBeEnabled();
  await expect(row(page, 1).locator("[data-rqkeep]")).toBeEnabled();
  // and the next try goes through
  await row(page, 1).locator("[data-rqkeep]").click();
  await expect(page.locator("#msg")).toContainText("Oak dining table stays up.");
  expect(named(calls, "jc_admin_market_hide").length).toBe(1);
  expect(named(calls, "jc_admin_market_dismiss").length).toBe(1);
});

test("a refused write that means the queue moved (NOT_OPEN: closed meanwhile) is said and the queue is read again", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await row(page, 1).locator("[data-rqhide]").click();
  await page.locator("#rqReason-other").click();
  b.st.queue[0].state = "sold";                       // the poster marked it sold while the admin was choosing
  await page.locator("#rqActGo").click();
  await expect(page.locator("#msg")).toContainText("That listing is already closed.");
  await expect(row(page, 1)).toHaveCount(0);
  await expect(row(page, 2).locator("[data-rqunhide]")).toBeEnabled();
  expect(named(calls, "jc_admin_market_queue").length).toBe(2);
});

test("switching filters while a queue read is still out never leaves the other filter stuck on Working", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const real = b.rpc.jc_admin_market_queue;
  let release;
  const gate = new Promise((r) => { release = r; });
  b.rpc.jc_admin_market_queue = async (a) => { if (a.p_show === "reported") await gate; return real(a); };
  await open(page, b, { q: "?tab=reports" });
  await expect(page.locator("#mkBody [role=status]")).toBeVisible();
  await page.locator("#rqShow-hidden").click();
  await expect(row(page, 4)).toBeVisible();
  release();
  await page.locator("#rqShow-reported").click();
  await expect(row(page, 1)).toBeVisible();
  await expect(page.locator("#rqList > li")).toHaveCount(2);
});

test("coming back to Reports reads the queue again; after a write, Buy & Sell is read again", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await expect(row(page, 1)).toBeVisible();
  await page.locator("#mktab-sell").click();
  await expect(page.locator(".ptcard").first()).toBeVisible();
  const lists = named(calls, "jc_market_list").length;
  b.st.queue[0].reports = 0;                          // another admin handled it meanwhile
  await page.locator("#mktab-reports").click();
  await expect(page.locator("#rqList > li")).toHaveCount(1);
  expect(named(calls, "jc_admin_market_queue").length).toBe(2);
  await row(page, 2).locator("[data-rqkeep]").click();
  await expect(page.locator("#msg")).toContainText("Baby stroller stays up.");
  await page.locator("#mktab-sell").click();
  await expect(page.locator(".ptcard").first()).toBeVisible();
  expect(named(calls, "jc_market_list").length).toBe(lists + 1);
});

test("a write that lands but whose queue re-read fails says both", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  const real = b.rpc.jc_admin_market_queue;
  let n = 0;
  b.rpc.jc_admin_market_queue = (a) => (++n === 2 ? { status: 500, body: { message: "boom" } } : real(a));
  await open(page, b, { q: "?tab=reports" });
  await row(page, 1).locator("[data-rqkeep]").click();
  await expect(page.locator("#msg")).toContainText("Oak dining table stays up.");
  await expect(page.locator("#msg")).toHaveClass(/err/);
  await expect(page.locator("#rqRetry")).toBeVisible();
  await page.locator("#rqRetry").click();
  await expect(page.locator("#rqList > li")).toHaveCount(1);
});

test("listing text and notes are shown as text, never markup", async ({ page }) => {
  const q = queue();
  q[0].title = '<img src=x onerror="window.__x=1">Table';
  q[0].notes = ['<script>window.__x=2</script>note'];
  q[0].poster = Object.assign({}, POSTER, { name: "<b>Rana</b>" });
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: q });
  await open(page, b, { q: "?tab=reports" });
  await expect(row(page, 1).locator("b").first()).toHaveText('<img src=x onerror="window.__x=1">Table');
  await expect(row(page, 1).locator("[data-rqnote]")).toHaveText(["“<script>window.__x=2</script>note”"]);
  await expect(row(page, 1).locator("[data-rqwho]")).toContainText("<b>Rana</b>");
  await expect(row(page, 1).locator("img[src='x'], script")).toHaveCount(0);
  expect(await page.evaluate(() => window.__x)).toBeUndefined();
});

test("Arabic: the Reports tab reads right to left in Arabic", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  await open(page, b, { q: "?tab=reports", lang: "ar" });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mktab-reports")).toHaveText("البلاغات");
  await expect(row(page, 1).locator("[data-rqhide]")).toHaveText("إخفاء");
  await expect(row(page, 1).locator(":scope > .meta")).toContainText("بلاغات");
});

test("axe: the Reports tab, its reason panel and the Hidden filter have no violations", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  await open(page, b, { q: "?tab=reports" });
  await expect(row(page, 1)).toBeVisible();
  let r = await new AxeBuilder({ page }).include("#view").analyze();
  expect(r.violations).toEqual([]);
  await row(page, 1).locator("[data-rqremove]").click();
  await expect(page.locator("#rqAct")).toBeVisible();
  r = await new AxeBuilder({ page }).include("#view").analyze();
  expect(r.violations).toEqual([]);
  await page.locator("#rqActKeep").click();
  await page.locator("#rqShow-hidden").click();
  await expect(row(page, 4)).toBeVisible();
  r = await new AxeBuilder({ page }).include("#view").analyze();
  expect(r.violations).toEqual([]);
});

test("a Marketplace admin gets no Organizer Tools button in the bar", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: queue() });
  await open(page, b, { q: "?tab=reports" });
  await expect(row(page, 1)).toBeVisible();
  await expect(page.locator('#tabbar [data-tab="admin"]')).toHaveCount(0);
});
