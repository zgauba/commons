// INB-b — For You as the notification inbox: Seen ✕ in the app (docs/plans/INB-contract.md rows 1, 2, 4, 6, 7).
// The server side (jc_home_for_me v 2 `news` / `org_todo`, jc_inbox_dismiss) is live since 2026-12-18 (INB-a, #117);
// here it is inbBackend (specs/backends.js), whose dismiss state can be shared by two browser contexts.
const { test, expect } = require("@playwright/test");
const path = require("path");
const { stubBackend, raise } = require("./stub");
const { signIn, inbBackend, inbNews, inbStamp, hubBackend, HUB_FULL, HUB_PET, HUB_EVENT } = require("./backends");

async function hub(page, opts = {}) {
  const b = opts.backend || inbBackend(Object.assign({ scopes: ["cats"] }, opts));
  const stub = await stubBackend(page, { rpc: Object.assign({}, b.rpc, opts.rpc || {}) });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  if (opts.list !== false) await expect(page.locator("#fyList")).toBeVisible();
  // the push-status read redraws For You once more when it settles: wait for it, or a tap can land on the old list
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  return Object.assign(stub, { st: b.st });
}
const cards = (page) => page.locator("#fyList > li");
const shown = (page) => page.locator("#fyList > li:visible");
const titles = (loc) => loc.locator("a.fy b").allTextContents();
const seenBtn = (page, title) => page.locator("#fyList > li", { has: page.locator("a.fy b", { hasText: title }) }).locator("button.fyseen");
const dismissCalls = (calls) => calls.filter((c) => c.kind === "rpc" && c.name === "jc_inbox_dismiss");
const shot = async (page, name) => {
  await page.locator("#fyTitle").evaluate((h) => h.scrollIntoView({ block: "start" }));
  if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, name + ".png") });   // pictures only when asked (SHOT_DIR=…/docs/qa/inb)
};

const newsDay = (kind) => inbNews().find((x) => x.kind === kind).starts_at.slice(0, 10);   // the sample's own day, whatever the hour
const NEWS_TITLES = ["Biscuit", "Mochi was seen out", "Movie Night"];   // + the two events

test("INB row 6: every News card has a Seen ✕ button beside its link; To do and booking cards have none", async ({ page }) => {
  await hub(page, { orgTodo: { n: 2 } });
  await page.locator("#fyMore").click();
  const all = await titles(cards(page));
  // News: one card per item from `news`; the v1 keys the same answer still carries are not drawn twice
  expect(all.filter((t) => t === "Biscuit")).toHaveLength(1);
  expect(all.filter((t) => /^Haq al Laila/.test(t))).toHaveLength(1);
  const news = page.locator("#fyList > li.fynews");
  await expect(news).toHaveCount(5);
  for (const t of NEWS_TITLES) await expect(seenBtn(page, t)).toHaveCount(1);
  // RB3-b: an event's date is on its tile and in full in the line under the name, for all three kinds of event news
  const [d5, d8, soon] = await page.evaluate((x) => [jcDayText(x[0]), jcDayText(x[1]), jcDayText(jcDateOf(x[2], { tz: "Asia/Dubai" }))],
    [newsDay("event_open"), newsDay("event_changed"), inbNews().find((x) => x.kind === "event_starting").starts_at]);
  const when = { "Haq al Laila": d5, "Beach Clean-up": d8, "Movie Night": soon };      // in the button's name too: two events can share a name
  const n = await news.count();
  for (let i = 0; i < n; i++) {
    const li = news.nth(i), b = li.locator("button.fyseen"), title = await li.locator("a.fy b").textContent();
    await expect(b).toHaveText(/^Seen\s*✕$/);
    await expect(b).toHaveAttribute("aria-label", "Mark as seen: " + title + (when[title] ? " · " + when[title] : ""));
    await expect(b).toHaveClass(/\bbtn\b/);
    await expect(b).toHaveClass(/\bghost\b/);
    await expect(li.locator("a.fy button")).toHaveCount(0);                    // its own button, never inside the link
    const box = await b.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  const line = (t) => page.locator("#fyList > li", { has: page.locator("a.fy b", { hasText: t }) }).locator(".meta");
  await expect(line("Haq al Laila")).toHaveText(d5 + " · Villa 12 hasn't signed up yet.");
  await expect(line("Beach Clean-up")).toHaveText("Now " + d8 + " at 09:00");
  await expect(line("Movie Night")).toHaveText(new RegExp("^" + soon + " · Start(s|ed) at \\d\\d:\\d\\d$"));
  await expect(news.locator(".datetile .day")).toHaveCount(3);
  // To do (stray reports, Marketplace, returns, organizer to-dos) and the booking: no button
  const plain = page.locator("#fyList > li:not(.fynews)");
  expect(await plain.count()).toBe((await cards(page).count()) - 5);
  await expect(plain.locator("button")).toHaveCount(0);
  expect(await titles(plain)).toEqual(expect.arrayContaining(["3 stray reports waiting", "2 organizer to-dos"]));
  await expect(page.locator("#fyList > li:has(a[href='bookings/?tab=mine']) button")).toHaveCount(0);
});

test("INB row 6: Seen ✕ sends one call with the card's {kind, ref, stamp}; the card leaves, the list reflows, focus moves on", async ({ page }) => {
  const { calls } = await hub(page);
  const total = await cards(page).count();
  await expect(shown(page)).toHaveCount(4);
  await expect(page.locator("#fyMore")).toHaveText(`Show ${total - 4} More`);
  const before = await titles(cards(page));
  await seenBtn(page, "Biscuit").click();
  await expect(cards(page)).toHaveCount(total - 1);
  const d = dismissCalls(calls);
  expect(d).toHaveLength(1);
  const item = inbNews().find((x) => x.kind === "pet_missing");
  expect(d[0].args).toEqual({ p_items: [{ kind: "pet_missing", ref: HUB_PET, stamp: item.stamp }] });
  expect(await titles(cards(page))).toEqual(before.slice(1));
  await expect(shown(page)).toHaveCount(4);                                     // the 5th card moved into the top 4
  expect(await titles(shown(page))).toEqual(before.slice(1, 5));
  await expect(page.locator("#fyMore")).toHaveText(`Show ${total - 5} More`);   // one fewer
  await expect(cards(page).first().locator("a.fy")).toBeFocused();             // the next card's link
});

test("INB row 6: dismiss behind Show N More; the last News card gone leaves no button, focus on the next card", async ({ page }) => {
  const { calls } = await hub(page);
  await page.locator("#fyMore").click();
  const changed = await seenBtn(page, "Beach Clean-up");
  const i = await page.locator("#fyList > li").evaluateAll((lis) => lis.findIndex((li) => /Beach Clean-up/.test(li.textContent)));
  expect(i).toBeGreaterThanOrEqual(4);                                          // behind Show N More
  await changed.click();
  await expect(page.locator("#fyList")).not.toContainText("Beach Clean-up");
  expect(dismissCalls(calls)).toHaveLength(1);
  expect(dismissCalls(calls)[0].args.p_items[0].kind).toBe("event_changed");
  await expect(page.locator("#fyList > li").nth(i).locator("a.fy")).toBeFocused();
  await expect(page.locator("#fyMore")).toHaveAttribute("aria-expanded", "true");
});

test("INB row 6: the only card dismissed → the empty card, focus on the For You heading", async ({ page }) => {
  await hub(page, { forMe: {}, scopes: [], news: () => inbNews().slice(0, 1) });
  await expect(cards(page)).toHaveCount(1);
  await seenBtn(page, "Biscuit").click();
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(page.locator("#fyTitle")).toBeFocused();
});

test("INB row 6: a failed call keeps the card and says so (role=alert)", async ({ page }) => {
  const { calls } = await hub(page, { dismiss: () => ({ status: 500, body: { message: "boom" } }) });
  const total = await cards(page).count();
  await seenBtn(page, "Biscuit").click();
  const err = page.locator("#fyList > li.fynews .fyseenerr");
  await expect(err).toHaveText("Couldn't mark it as seen.");
  await expect(err).toHaveAttribute("role", "alert");
  await expect(cards(page)).toHaveCount(total);
  await expect(cards(page).first().locator("a.fy b")).toHaveText("Biscuit");
  await expect(seenBtn(page, "Biscuit")).toBeEnabled();
  await expect(seenBtn(page, "Biscuit")).toBeFocused();
  expect(dismissCalls(calls)).toHaveLength(1);
});

test("INB row 6: tapping the card opens the item with no dismiss call; after Back the card is still there", async ({ page }) => {
  const { calls } = await hub(page);
  await cards(page).first().locator("a.fy").click();
  await expect(page).toHaveURL(new RegExp("/pets/\\?pet=" + HUB_PET));
  await page.goBack();
  await expect(page.locator("#hub")).toBeVisible();
  await expect(cards(page).first().locator("a.fy b")).toHaveText("Biscuit");
  await expect(seenBtn(page, "Biscuit")).toHaveCount(1);
  expect(dismissCalls(calls)).toHaveLength(0);
});

test("INB row 1: dismissed in one browser, gone in another (same person, empty storage)", async ({ browser }) => {
  const st = { seen: {} };
  const one = await browser.newContext({ ...require("@playwright/test").devices["iPhone 13"] });
  const two = await browser.newContext({ ...require("@playwright/test").devices["iPhone 13"] });
  try {
    const p1 = await one.newPage(), p2 = await two.newPage();
    await hub(p1, { st, forMe: {}, scopes: [] });
    await seenBtn(p1, "Biscuit").click();
    await expect(p1.locator("#fyList")).not.toContainText("Biscuit");
    await seenBtn(p1, "Haq al Laila").click();                                   // sign-ups open
    await expect(p1.locator("#fyList")).not.toContainText("Haq al Laila");
    await hub(p2, { st, forMe: {}, scopes: [] });                                // a fresh context: nothing on the phone
    await expect(p2.locator("#fyList")).toBeVisible();
    await expect(p2.locator("#fyList")).not.toContainText("Biscuit");
    await expect(p2.locator("#fyList")).not.toContainText("Haq al Laila");
    await expect(p2.locator("#fyList")).toContainText("Mochi was seen out");
  } finally {
    await one.close(); await two.close();
  }
});

test("INB row 2: a returned card says Updated; Seen ✕ again sends the new stamp", async ({ page }) => {
  // the person dismissed the sign-ups-open item before the organizer moved the time: the server sends it back with back: true
  const moved = "2026-12-18T09:00:00.250+00:00";
  const news = () => inbNews().map((x) => (x.kind === "event_open" ? Object.assign({}, x, { stamp: moved }) : x));
  const st = { seen: { ["event_open:" + HUB_EVENT]: Date.parse("1970-01-01T00:00:00Z") } };
  const { calls } = await hub(page, { st, news, forMe: {}, scopes: [] });
  const li = page.locator("#fyList > li", { has: page.locator("a.fy b", { hasText: "Haq al Laila" }) });
  await expect(li.locator(".kicker")).toHaveText("Updated");
  await expect(page.locator("#fyList > li", { has: page.locator("a.fy b", { hasText: "Biscuit" }) }).locator(".kicker")).toHaveText("Missing nearby");
  await shot(page, "en-updated");
  await li.locator("button.fyseen").click();
  await expect(li).toHaveCount(0);
  expect(dismissCalls(calls)[0].args.p_items).toEqual([{ kind: "event_open", ref: HUB_EVENT, stamp: moved }]);
});

test("INB row 4: the organizer to-dos card is a To do card linking to Admin → Events, no Seen ✕", async ({ page }) => {
  await hub(page, { forMe: {}, scopes: ["events"], orgTodo: { n: 1 }, news: () => [] });
  const li = cards(page);
  await expect(li).toHaveCount(1);
  await expect(li.locator("a.fy")).toHaveClass(/\btodo\b/);
  await expect(li.locator("a.fy")).toHaveAttribute("href", "admin/?tab=events");
  await expect(li.locator("a.fy b")).toHaveText("1 organizer to-do");
  await expect(li.locator("button")).toHaveCount(0);
});

test("INB row 5: a v1 answer (no news) draws today's cards with no Seen ✕", async ({ page }) => {
  const b = hubBackend({ scopes: ["cats"], forMe: HUB_FULL });
  await hub(page, { backend: b });
  await page.locator("#fyMore").click();
  expect(await cards(page).count()).toBeGreaterThan(4);
  await expect(page.locator("#fyList button")).toHaveCount(0);
  await expect(page.locator("#fyList > li.fynews")).toHaveCount(0);
});

test("INB row 6: a news item of the wrong shape shows the failure box, never a silent nothing", async ({ page }) => {
  await hub(page, { forMe: {}, scopes: [], list: false, news: () => [{ kind: "pet_missing", ref: HUB_PET, stamp: "not a date", name: "X" }] });
  await expect(page.locator(".fyfail")).toBeVisible();
});

/* the Seen ✕ sits inside the card's top end corner (right in English, left in Arabic), over no text; the arrow sits
   below it at the bottom end */
async function expectSeenInCorner(li, rtl) {
  const a = await li.locator("a.fy").boundingBox(), b = await li.locator("button.fyseen").boundingBox();
  const textBox = (loc) => loc.evaluate((el) => {                               // the text itself, not its padded box
    const r = document.createRange(); r.selectNodeContents(el); const q = r.getBoundingClientRect();
    return { x: q.left, y: q.top, width: q.width, height: q.height };
  });
  const k = await textBox(li.locator(".kicker")), t = await textBox(li.locator(".txt > b"));
  const c = await li.locator(".chev").boundingBox();
  const hit = (p, q) => p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;
  expect(b.x).toBeGreaterThanOrEqual(a.x);                                       // inside the card
  expect(b.x + b.width).toBeLessThanOrEqual(a.x + a.width);
  expect(b.y).toBeGreaterThanOrEqual(a.y);
  expect(b.y - a.y).toBeLessThanOrEqual(12);                                     // at the top
  if (rtl) expect(b.x - a.x).toBeLessThanOrEqual(12);                            // top left in Arabic
  else expect(a.x + a.width - (b.x + b.width)).toBeLessThanOrEqual(12);          // top right in English
  expect(hit(b, k)).toBe(false);                                                 // covers neither kicker nor title
  expect(hit(b, t)).toBe(false);
  if (rtl) expect(Math.abs(t.x + t.width - (k.x + k.width))).toBeLessThanOrEqual(2);   // title starts where the kicker does,
  else expect(Math.abs(t.x - k.x)).toBeLessThanOrEqual(2);                              // even a Latin name in Arabic
  expect(c.y).toBeGreaterThanOrEqual(b.y + b.height);                            // the arrow below the button
  expect(a.y + a.height - (c.y + c.height)).toBeLessThanOrEqual(20);             // at the bottom
  if (rtl) expect(c.x - a.x).toBeLessThanOrEqual(24); else expect(a.x + a.width - (c.x + c.width)).toBeLessThanOrEqual(24);
}

test("INB row 7: Arabic + RTL — Arabic button, label, kickers; the button in the top left corner; nothing overflows", async ({ page }) => {
  const moved = "2026-12-18T09:00:00.250+00:00";
  const news = () => inbNews().map((x) => (x.kind === "event_open" ? Object.assign({}, x, { stamp: moved }) : x));
  const st = { seen: { ["event_open:" + HUB_EVENT]: 0 } };
  await hub(page, { lang: "ar", orgTodo: { n: 2 }, st, news });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await shot(page, "ar-folded");
  await page.locator("#fyMore").click();
  const news1 = page.locator("#fyList > li.fynews");
  await expect(news1.first().locator("button.fyseen")).toHaveText(/^اطّلعت\s*✕$/);
  await expect(news1.first().locator("button.fyseen")).toHaveAttribute("aria-label", /^اطّلعت: /);
  await expect(page.locator("#fyList .kicker", { hasText: "تحديث" })).toHaveCount(1);
  await expect(page.locator("#fyList .kicker", { hasText: "موعد جديد" })).toHaveCount(1);
  await expect(page.locator("#fyList .kicker", { hasText: "يبدأ قريباً" })).toHaveCount(1);
  await expect(page.locator("#fyList a.fy b", { hasText: "مهام للمنظّمين: 2" })).toHaveCount(1);
  const d5 = await page.evaluate((d) => ({ full: jcDayText(d), mon: new Intl.DateTimeFormat("ar-AE", { month: "long", timeZone: "UTC" }).format(new Date(d)), n: String(+d.slice(8)) }), newsDay("event_open"));
  const open = page.locator("#fyList > li", { has: page.locator("a.fy b", { hasText: "حق الليلة" }) });   // RB3-b: the date in Arabic, on the tile and in the line
  await expect(open.locator(".datetile > *")).toHaveText([d5.mon, d5.n]);
  await expect(open.locator(".meta")).toHaveText(new RegExp("^" + d5.full + " · .*12"));
  const n = await news1.count();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 664 });
    for (let i = 0; i < n; i++) await expectSeenInCorner(news1.nth(i), true);
  }
  const vw = page.viewportSize().width;
  const over = await page.locator("#fyList > li").evaluateAll((lis, w) =>
    lis.filter((li) => { const r = li.getBoundingClientRect(); return r.left < 0 || r.right > w; }).length, vw);
  expect(over).toBe(0);
  await page.locator("#langBtn").click();                                       // back to English: the button reads Seen again
  await expect(news1.first().locator("button.fyseen")).toHaveText(/^Seen\s*✕$/);
});

test("INB row 7: English look — folded home, the button in the card's top right corner, the arrow bottom right", async ({ page }) => {
  await hub(page);
  await shot(page, "en-folded");
  const news1 = page.locator("#fyList > li.fynews:visible");
  const n = await news1.count();
  expect(n).toBe(2);                                                             // Biscuit and Mochi in the top 4
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 664 });
    for (let i = 0; i < n; i++) await expectSeenInCorner(news1.nth(i), false);
  }
  const cards = page.locator("#fyList > li:visible a.fy");                        // every card, News or To do:
  for (let i = 0; i < await cards.count(); i++) {                                // the arrow at the bottom right
    const a = await cards.nth(i).boundingBox(), c = await cards.nth(i).locator(".chev").boundingBox();
    expect(a.y + a.height - (c.y + c.height)).toBeLessThanOrEqual(20);
    expect(a.x + a.width - (c.x + c.width)).toBeLessThanOrEqual(24);
  }
});

test("INB: a dismiss error is Arabic with Arabic on", async ({ page }) => {
  await hub(page, { lang: "ar", forMe: {}, scopes: [], news: () => inbNews().slice(0, 1), dismiss: () => raise("UNKNOWN") });
  await page.locator("button.fyseen").click();
  await expect(page.locator(".fyseenerr")).toHaveText("تعذّر تحديده كمُطّلَع عليه.");
});

// Races (code review M1): held calls, no sleeps. A gate is a Promise the test resolves.
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };

test("INB race: a double tap sends one call; the button stays disabled across a language switch mid-call", async ({ page }) => {
  const g = gate();
  const { calls } = await hub(page, { forMe: {}, scopes: [], dismiss: () => g.p });
  const b = seenBtn(page, "Biscuit");
  await b.evaluate((x) => { x.click(); x.click(); });
  await expect(b).toBeDisabled();
  await page.locator("#langBtn").click();                                       // redraw while the call is out
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#fyList > li.fynews").first().locator("button.fyseen")).toBeDisabled();
  await page.locator("#fyList > li.fynews").first().locator("button.fyseen").evaluate((x) => x.click());
  g.open();
  await expect(page.locator("#fyList")).not.toContainText("Biscuit");
  expect(dismissCalls(calls)).toHaveLength(1);
});

test("INB race: a re-read answered before the dismiss landed does not bring the card back", async ({ page }) => {
  const d = gate(), r = gate();
  const { calls } = await hub(page, { forMe: {}, scopes: [], dismiss: () => d.p, holdRead: (n) => (n === 2 ? r.p : null) });
  await seenBtn(page, "Biscuit").click();
  await expect.poll(() => dismissCalls(calls).length).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));   // Back (bfcache): read again
  await expect.poll(() => calls.filter((c) => c.name === "jc_home_for_me").length).toBe(2);   // built while Biscuit was not yet dismissed
  d.open();
  await page.waitForFunction(() => Object.keys(window.inb.gone).length === 1);   // the dismiss has landed (the list shows Loading meanwhile)
  r.open();                                                                     // the stale answer, still holding Biscuit
  await expect(page.locator("#fyList")).toContainText("Mochi was seen out");
  await expect(page.locator("#fyList > li.fynews")).toHaveCount(4);
  await expect(page.locator("#fyList")).not.toContainText("Biscuit");
});

test("INB: a failed Seen ✕ error belongs to that version; a newer version of the item shows no error", async ({ page }) => {
  const newer = inbStamp(new Date(Date.now() - 60e3).toISOString());
  const news = (n) => (n === 1 ? inbNews().slice(0, 1) : [Object.assign(inbNews()[0], { stamp: newer, since: newer })]);
  await hub(page, { forMe: {}, scopes: [], news, dismiss: () => ({ status: 500, body: { message: "boom" } }) });
  await seenBtn(page, "Biscuit").click();
  await expect(page.locator(".fyseenerr")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(page.locator("#fyList")).toContainText("Biscuit");
  await expect(page.locator(".fyseenerr")).toHaveCount(0);
});
