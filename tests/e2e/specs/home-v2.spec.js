// HV2c — Commons home v2 (docs/plans/HV2-plan.md; contract docs/plans/HV2c-contract.md): the signed-in hub's For You
// (one jc_home_for_me read), Explore tiles and What You Can Do Here. The stub answers as the live HV2a function does
// (backends.js hubBackend).
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, CONFIG } = require("./stub");
const { signIn, hubBackend, hubDay, hubAgo, hubMarket, HUB_FULL, HUB_ALL_ON, HUB_PET, HUB_PET2, HUB_EVENT, HUB_HOME40 } = require("./backends");

async function hub(page, opts = {}) {
  const b = hubBackend(opts);
  const stub = await stubBackend(page, { rpc: Object.assign(b.rpc, opts.rpc || {}) });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  return stub;
}
const named = (calls, n) => calls.filter((c) => c.name === n);
const cards = (page) => page.locator("#fyList a.fy:visible");   // FYM: cards past 4 sit hidden behind Show N More
const OFF = { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: false } };
const ONLY = (k) => Object.assign({}, OFF, { [k]: { enabled: true } });

// ── row 1: the reads ──
test("HV2c: a hub visit makes 3 reads + the hit: config, me, jc_home_for_me; never the old hub reads", async ({ page }) => {
  const { calls } = await hub(page, { forMe: HUB_FULL });
  await expect(cards(page)).toHaveCount(4);
  // AHS: plus exactly one device read for the notifications card (ahs-foryou.spec.js)
  await expect(page.locator("#foryou[data-ahs-read]")).toHaveCount(1);
  expect(named(calls, "jc_push_status")).toHaveLength(1);
  const rpcs = calls.filter((c) => c.kind === "rpc" && c.signedIn !== undefined && c.name !== "jc_push_status").map((c) => c.name);
  expect(named(calls, "jc_home_for_me")).toHaveLength(1);
  for (const n of ["jc_pets_alerts", "jc_market_for_me", "jc_events_list", "jc_my_bookings", "jc_cat_reports_list"]) expect(rpcs, n).not.toContain(n);
  expect([...new Set(rpcs)].sort()).toEqual(["jc_active_mark", "jc_config_get", "jc_hit_v2", "jc_home_for_me", "jc_me_get"]);
});

test("HV2c: every module the read covers is off (Cats on, but no Cats role) → no jc_home_for_me call, the friendly card", async ({ page }) => {
  const { calls } = await hub(page, { modules: Object.assign({}, OFF, { cats: { enabled: true }, community: { enabled: false } }) });
  await expect(page.locator("#fyEmpty")).toContainText("Nothing needs you right now.");
  await expect(page.locator("#fyEmpty")).toContainText("News for your home shows up here.");
  expect(named(calls, "jc_home_for_me")).toEqual([]);
});

// ── row 2: order, links, coalescing ──
test("HV2c: one card per tier → exactly 4, missing → to-do → deadline → booking, each a link to its screen", async ({ page }) => {
  await hub(page, { scopes: ["cats"], forMe: { missing: HUB_FULL.missing, cat_reports: HUB_FULL.cat_reports, event: HUB_FULL.event, booking: HUB_FULL.booking } });
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).locator(".kicker")).toHaveText(["Missing nearby", "Waiting for you", "Sign-ups open", "Your next booking"]);
  expect(await cards(page).evaluateAll((ns) => ns.map((n) => n.getAttribute("href")))).toEqual(
    ["pets/?pet=" + HUB_PET, "cats/?tab=reports", "events/?id=" + HUB_EVENT, "bookings/?tab=mine"]);
  const missing = cards(page).nth(0);
  await expect(missing).toHaveClass(/missing/);
  await expect(missing.locator("b")).toHaveText("Biscuit");
  await expect(missing.locator(".meta")).toHaveText("Cat · Last seen: Near the souk · 2 h ago");
  await expect(missing.locator(".chip.miss")).toHaveText("Missing");
  await expect(cards(page).nth(1).locator("b")).toHaveText("3 stray reports waiting");
  await expect(cards(page).nth(1).locator(".meta")).toHaveText("Community Cats · the oldest is from 30 h ago");
  await expect(cards(page).nth(2).locator(".meta")).toHaveText("Villa 12 hasn't signed up yet.");
  await expect(cards(page).nth(2).locator("b")).toContainText("Haq al Laila · ");
  await expect(cards(page).nth(3).locator("b")).toContainText("Football pitch 2 · ");
  await expect(cards(page).nth(3).locator(".meta")).toHaveText("18:00–19:00");
  await expect(page.locator("#fyEmpty, .fyfail")).toHaveCount(0);
  await cards(page).nth(1).click();
  await expect(page).toHaveURL(/cats\/\?tab=reports$/);
});

test("HV2c: every kind present → 4 shown in tier order (missing, seen out, then the to-dos), none dropped (FYM)", async ({ page }) => {
  await hub(page, { scopes: ["cats"], forMe: HUB_FULL });
  await expect(cards(page)).toHaveCount(4);
  expect(await page.locator("#fyList a.fy").count()).toBeGreaterThan(4);
  await expect(page.locator("#fyMore")).toBeVisible();
  await expect(cards(page).locator("b")).toHaveText(["Biscuit", "Mochi was seen out", "3 stray reports waiting", "A neighbour asked to borrow your Tent"]);
});

test("HV2c: within a kind, cards coalesce: 2 missing pets → Pets; 2 of your pets seen out → Pets", async ({ page }) => {
  await hub(page, { modules: ONLY("pets"), forMe: {
    missing: { n: 2, first: { id: HUB_PET, name: "Biscuit", species: "cat", since: hubAgo(2), note: null } },
    seen_out: [{ id: HUB_PET2, name: "Mochi", at: hubAgo(1) }, { id: "p3", name: "Luna", at: hubAgo(3) }] } });
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).locator("b")).toHaveText(["2 missing pets", "2 of your pets were seen out"]);
  await expect(cards(page).nth(0).locator(".meta")).toHaveText("The latest: Biscuit");
  await expect(cards(page).nth(1).locator(".meta")).toHaveText("Mochi, Luna");
  expect(await cards(page).evaluateAll((ns) => ns.map((n) => n.getAttribute("href")))).toEqual(["pets/", "pets/"]);
});

test("HV2c: your pet seen out in the last 24 h → a missing-tier card after missing pets, to the pet", async ({ page }) => {
  await hub(page, { modules: ONLY("pets"), forMe: { missing: HUB_FULL.missing, seen_out: HUB_FULL.seen_out } });
  await expect(cards(page).locator(".kicker")).toHaveText(["Missing nearby", "Seen out"]);
  const seen = cards(page).nth(1);
  await expect(seen.locator("b")).toHaveText("Mochi was seen out");
  await expect(seen.locator(".meta")).toHaveText("1 h ago");
  await expect(seen).toHaveAttribute("href", "pets/?pet=" + HUB_PET2);
});

// ── row 3: empty and failure ──
// LGL row 4: the line names only sections that are on (English, then Arabic through the language button)
const BUT = (...ks) => Object.assign({}, HUB_ALL_ON, ...ks.map((k) => ({ [k]: { enabled: false } })));
for (const [name, modules, scopes, en, ar] of [
  ["every section on", HUB_ALL_ON, [],
    "Event sign-ups, your next booking, missing pets nearby and your listings show up here.",
    "تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم والحيوانات المفقودة بالقرب منك وإعلاناتك."],
  ["every section on, a Cats volunteer", HUB_ALL_ON, ["cats_vol"],
    "Event sign-ups, your next booking, missing pets nearby, your to-dos and your listings show up here.",
    "تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم والحيوانات المفقودة بالقرب منك ومهامك وإعلاناتك."],
  ["every section off", OFF, [], "News for your home shows up here.", "يظهر هنا كل جديد يخص منزلك."],
  ["Events only", ONLY("events"), [],
    "Event sign-ups and other news for your home show up here.", "يظهر هنا فتح التسجيل في الفعاليات وكل جديد يخص منزلك."],
  ["Events off", BUT("events"), [],
    "Your next booking, missing pets nearby and your listings show up here.",
    "يظهر هنا حجزك القادم والحيوانات المفقودة بالقرب منك وإعلاناتك."],
  ["Bookings off", BUT("bookings"), [],
    "Event sign-ups, missing pets nearby and your listings show up here.",
    "تظهر هنا الفعاليات المفتوحة للتسجيل والحيوانات المفقودة بالقرب منك وإعلاناتك."],
  ["Pets off, a Cats coordinator", BUT("pets"), ["cats"],
    "Event sign-ups, your next booking, your to-dos and your listings show up here.",
    "تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم ومهامك وإعلاناتك."],
  ["Marketplace and Borrow off", BUT("marketplace", "borrow"), [],
    "Event sign-ups, your next booking and missing pets nearby show up here.",
    "تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم والحيوانات المفقودة بالقرب منك."],
  ["Bookings only", ONLY("bookings"), [],
    "Your next booking and other news for your home show up here.", "يظهر هنا حجزك القادم وكل جديد يخص منزلك."],
  ["Pets only", ONLY("pets"), [],
    "Missing pets nearby and other news for your home show up here.", "تظهر هنا الحيوانات المفقودة بالقرب منك وكل جديد يخص منزلك."],
  ["Cats only, a volunteer", ONLY("cats"), ["cats_vol"],
    "Your to-dos and other news for your home show up here.", "تظهر هنا مهامك وكل جديد يخص منزلك."],
  ["Borrow only", ONLY("borrow"), [],
    "Your listings and other news for your home show up here.", "تظهر هنا إعلاناتك وكل جديد يخص منزلك."],
]) {
  test(`HV2c: an empty answer → the friendly card, worded for ${name}`, async ({ page }) => {
    const { calls } = await hub(page, { modules, scopes });
    await expect(page.locator("#fyEmpty b")).toHaveText("Nothing needs you right now.");
    await expect(page.locator("#fyEmpty p")).toHaveText(en);
    await expect(page.locator(".fyfail")).toHaveCount(0);
    expect(named(calls, "jc_home_for_me")).toHaveLength(name === "every section off" ? 0 : 1);
    await page.locator("#langBtn").click();
    await expect(page.locator("#fyEmpty p")).toHaveText(ar);
  });
}

test("HV2c: the read fails → \"Couldn't load your updates.\", never the empty card; Try Again reads once more", async ({ page }) => {
  const { calls } = await hub(page, { fail: (n) => n === 1, forMe: { booking: HUB_FULL.booking } });
  await expect(page.locator(".fyfail p")).toHaveText("Couldn't load your updates.");
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
  await expect(cards(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(cards(page)).toHaveCount(1);
  await expect(page.locator(".fyfail")).toHaveCount(0);
  expect(named(calls, "jc_home_for_me")).toHaveLength(2);
});

test("HV2c: a section failed on the server → the cards it has + the failure box, never the empty card", async ({ page }) => {
  await hub(page, { forMe: { booking: HUB_FULL.booking, failed: ["event"] } });
  await expect(cards(page)).toHaveCount(1);
  await expect(page.locator(".fyfail p")).toHaveText("Couldn't load your updates.");
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
});

test("HV2c: nothing at all but a failed section → the failure box, not \"Nothing needs you\"", async ({ page }) => {
  await hub(page, { forMe: { failed: ["missing"] } });
  await expect(page.locator(".fyfail")).toBeVisible();
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
});

test("HV2c: a Marketplace answer missing its lists (MK renamed a key) → the failure box, not a silent nothing", async ({ page }) => {
  await hub(page, { modules: Object.assign({}, OFF, { marketplace: { enabled: true } }), forMe: { market: { sell: {}, borrow: {} } } });
  await expect(page.locator(".fyfail")).toBeVisible();
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
});

// ── row 4: Marketplace and Borrow ──
test("HV2c: Marketplace: check-ins + ended coalesce; requests, Still Lending, due tomorrow, overdue; all to My Listings", async ({ page }) => {
  await hub(page, { modules: Object.assign({}, OFF, { marketplace: { enabled: true }, borrow: { enabled: true } }), forMe: { market: HUB_FULL.market } });
  // to-do tier (requests, listings, Still Lending) then the deadline tier (overdue, to return): cut to 4
  await expect(cards(page).locator(".kicker")).toHaveText(["Waiting for you", "Waiting for you", "Waiting for you", "Overdue"]);
  await expect(cards(page).locator("b")).toHaveText(["A neighbour asked to borrow your Tent", "2 listings need a look",
    "Still lending your Pressure washer?", "Return the Ladder to Villa 40"]);
  await expect(cards(page).nth(3).locator(".meta")).toHaveText("Was due " + await page.evaluate((d) => jcDayText(d), hubDay(-2)));
  // the lines name the tab as it reads: My Listings (MKL, Zeeshan 2026-12-15)
  await expect(cards(page).nth(0).locator(".meta")).toHaveText("Answer in Marketplace → My Listings");
  await expect(cards(page).nth(1).locator(".meta")).toHaveText("Still available, or ended: see Marketplace → My Listings");
  expect(await cards(page).evaluateAll((ns) => ns.map((n) => n.getAttribute("href")))).toEqual(Array(4).fill("marketplace/?tab=mine"));
  await expect(page.locator("#hubMk-sell, #hubMk-borrow")).toHaveCount(0);           // MK's interim notice is gone (H6)
});

test("MKL: Arabic: the Marketplace lines name the tab as the Arabic tab reads (إعلاناتي)", async ({ page }) => {
  await hub(page, { lang: "ar", modules: Object.assign({}, OFF, { marketplace: { enabled: true }, borrow: { enabled: true } }), forMe: { market: HUB_FULL.market } });
  await expect(cards(page).nth(0).locator(".meta")).toHaveText("ردّ في السوق ← إعلاناتي");
  await expect(cards(page).nth(1).locator(".meta")).toHaveText("ما زال متاحاً، أو انتهى: راجع السوق ← إعلاناتي");
});

test("HV2c: Borrow reminders: due tomorrow → To return; overdue → Overdue; due in 3 days → none", async ({ page }) => {
  const loan = (id, title, d, overdue) => ({ listing: "l" + id, loan: "o" + id, title, lender_home: HUB_HOME40, return_by: hubDay(d), overdue });
  await hub(page, { modules: Object.assign({}, OFF, { borrow: { enabled: true } }), forMe: { market: hubMarket({ borrow: {
    borrowed: [loan(1, "Ladder", -1, true), loan(2, "Drill", 1, false), loan(3, "Tent", 3, false)] } }) } });
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).locator(".kicker")).toHaveText(["Overdue", "To return"]);
  await expect(cards(page).locator("b")).toHaveText(["Return the Ladder to Villa 40", "Return the Drill to Villa 40"]);
  await expect(cards(page).nth(0)).toHaveClass(/todo/);
  await expect(cards(page).nth(1).locator(".meta")).toHaveText("Due " + await page.evaluate((d) => jcDayText(d), hubDay(1)));
  expect(await cards(page).evaluateAll((ns) => ns.map((n) => n.getAttribute("href")))).toEqual(["marketplace/?tab=mine", "marketplace/?tab=mine"]);
});

test("HV2c: both Marketplace switches off → no Marketplace card, no Marketplace or Borrow tile", async ({ page }) => {
  const { calls } = await hub(page, { modules: ONLY("events"), forMe: { market: HUB_FULL.market } });
  await expect(page.locator("#fyEmpty")).toBeVisible();      // the server sends market: null while both are off
  await expect(page.locator('#tiles [data-tile="marketplace"], #tiles [data-tile="borrow"]')).toHaveCount(0);
  expect(named(calls, "jc_market_for_me")).toEqual([]);
});

// ── row 5: the stray-reports to-do by role ──
for (const [who, scopes, shown] of [["a Cats coordinator", ["cats"], true], ["a Cats volunteer", ["cats_vol"], true],
  ["a community admin", ["community"], true], ["a resident", [], false]]) {
  test(`HV2c: stray reports waiting, ${who} → ${shown ? "a to-do card to Cats → Reports" : "no card"}`, async ({ page }) => {
    await hub(page, { modules: Object.assign({}, OFF, { cats: { enabled: true }, events: { enabled: true } }), scopes,
                      forMe: { cat_reports: { n: 1, oldest_at: hubAgo(5) } } });
    if (shown) {
      await expect(cards(page)).toHaveCount(1);
      await expect(cards(page).locator("b")).toHaveText("1 stray report waiting");
      await expect(cards(page)).toHaveAttribute("href", "cats/?tab=reports");
    } else {
      await expect(page.locator("#fyEmpty")).toBeVisible();
      await expect(cards(page)).toHaveCount(0);
    }
  });
}

// ── rows 6–7: tiles and What You Can Do Here ──
test("HV2c: Explore: 2 columns of tiles with fixed lines; What You Can Do Here below, one row per tile, positive copy", async ({ page }) => {
  await hub(page);
  const tiles = page.locator("#tiles > li");
  await expect(tiles).toHaveCount(7);
  expect(await tiles.evaluateAll((ns) => ns.map((n) => n.dataset.tile))).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"]);   // HDR-c order
  await expect(page.locator("#tiles a.tile b")).toHaveText(["Events", "Bookings", "Marketplace", "Borrow", "Pets", "Community Cats", "The Community"]);
  await expect(page.locator("#tiles a.tile small")).toHaveText(["Community events, mapped", "Book courts and pitches",
    "Buy, sell and give away", "Borrow and lend among neighbours",
    "The neighbourhood pet directory", "Feeding, care and the cat register", "Find a home in the community, get directions"]);
  expect(await page.locator("#tiles a.tile").evaluateAll((ns) => ns.map((n) => n.getAttribute("href")))).toEqual(
    ["events/", "bookings/", "marketplace/", "marketplace/?tab=borrow", "pets/", "cats/", "community/"]);
  const [a, b, c] = await tiles.evaluateAll((ns) => ns.slice(0, 3).map((n) => n.getBoundingClientRect()));
  expect(Math.round(a.top)).toBe(Math.round(b.top));                    // 2 columns: the 1st and 2nd share a row …
  expect(c.top).toBeGreaterThan(a.bottom - 1);                          // … the 3rd starts the next
  expect(Math.round(a.height)).toBe(Math.round(b.height));
  for (const box of await page.locator("#tiles a.tile").evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  await expect(page.locator("#explain li")).toHaveCount(7);
  await expect(page.locator('#explain li[data-x="community"]')).toHaveText("Find a home in the community and get directions, helpful contacts, and other community info.");
  await expect(page.locator('#explain li[data-x="marketplace"]')).toHaveText("Sell or give away things to neighbours, and agree the price and pickup directly with each other.");
  await expect(page.locator('#explain li[data-x="borrow"]')).toHaveText("Lend things you don't use every day, or borrow a neighbour's: ask, collect, and return by the date you agree.");
  await expect(page.locator("#hub")).not.toContainText("part of the deal");
  await expect(page.locator("#explain .foot")).toHaveText("Make the bottom bar yours in My Home → App");
  await expect(page.locator("#explain .foot a")).toHaveAttribute("href", "home/?tab=app#bar");
  // order on the page: For You, Explore, What You Can Do Here
  await expect(page.locator("#hub h2.group")).toHaveText(["For You", "Explore", "What You Can Do Here"]);
  const y = await page.locator("#foryou, #tiles, #explain").evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().top));
  expect(y[0]).toBeLessThan(y[1]); expect(y[1]).toBeLessThan(y[2]);
});

test("HV2c: off core modules → a Coming Soon tile that isn't a link; Cats, Marketplace, Borrow hidden; the explainer still shows", async ({ page }) => {
  await hub(page, { modules: OFF });
  expect(await page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => n.dataset.tile))).toEqual(["events", "bookings", "pets", "community"]);
  await expect(page.locator("#tiles a")).toHaveCount(0);
  await expect(page.locator("#tiles .tile.off .chip")).toHaveText(["Coming Soon", "Coming Soon", "Coming Soon", "Coming Soon"]);
  await expect(page.locator("#explain li")).toHaveCount(4);
  await expect(page.locator("#explain .foot")).toBeVisible();
});

// HCR-08 (Zeeshan 2026-12-25): every row stays, and a section that is off carries the tiles' own Coming Soon badge
for (const [lang, soon] of [["en", "Coming Soon"], ["ar", "قريباً"]]) {
  test(`HCR-08: What You Can Do Here: a section that is off has the Coming Soon badge, one that is on doesn't (${lang})`, async ({ page }) => {
    const chips = () => page.locator("#explain li").evaluateAll((ns) => ns.map((n) => [n.dataset.x, [...n.querySelectorAll(".chip")].map((c) => c.textContent).join("|")]));
    let modules = ONLY("events");
    await hub(page, { lang, rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, { modules })) } });
    expect(await chips()).toEqual([["events", ""], ["bookings", soon], ["pets", soon], ["community", soon]]);
    expect(await page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => [n.dataset.tile, n.querySelector(".chip") ? n.querySelector(".chip").textContent : ""]))).toEqual(await chips());   // tile and row always agree
    const off = page.locator('#explain li[data-x="bookings"]');
    await expect(off).toHaveText(lang === "ar" ? "احجز ملعباً بضغطات قليلة؛ تبقى حجوزاتك في «حجوزاتي». قريباً" : "Book a court or pitch in a few taps; your bookings stay in My Bookings. Coming Soon");   // read as one sentence, then the badge
    await expect(page.locator("#explain li").locator("a, button, [role=button], [tabindex]")).toHaveCount(0);
    // the tiles' badge and dimming, nothing new
    const look = (sel, props) => page.locator(sel).evaluate((n, ps) => ps.map((p) => getComputedStyle(n)[p]), props);
    // the rebrand's neutral label, in both places (Zeeshan 2026-12-25: "in line with the latest branding")
    const [muted, line] = await page.evaluate(() => ["--jc-muted", "--jc-line"].map((v) => { const i = document.body.appendChild(document.createElement("i")); i.style.color = `var(${v})`; const c = getComputedStyle(i).color; i.remove(); return c; }));
    const CHIP = { fontSize: "12px", fontWeight: "700", paddingTop: "3px", paddingBottom: "3px", paddingLeft: "9px", paddingRight: "9px", color: muted,
      borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: line, borderTopLeftRadius: "999px", backgroundColor: "rgba(0, 0, 0, 0)" };
    for (const at of ['#tiles [data-tile="bookings"]', '#explain li[data-x="bookings"]']) {
      expect(await look(at + " .chip", Object.keys(CHIP)), at).toEqual(Object.values(CHIP));
      await expect(page.locator(at + " .chip"), at).not.toHaveCSS("cursor", "pointer");
    }
    expect(await look('#explain li[data-x="bookings"] b', ["opacity"])).toEqual(await look('#tiles [data-tile="bookings"] b', ["opacity"]));
    await expect(page.locator('#explain li[data-x="events"] b')).toHaveCSS("opacity", "1");
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "sideways at " + width).toBeLessThanOrEqual(0);
      const fit = await page.locator("#explain li .chip, #tiles .chip").evaluateAll((ns) => ns.map((n) => {
        const r = n.getBoundingClientRect(), box = n.closest(".row1") || n.closest("div"), d = box.getBoundingClientRect();
        const t = document.createRange(); t.selectNodeContents(n);
        const i = box.querySelector(".ico"), q = i && i.getBoundingClientRect();   // a tile's icon: 6px clear, beside it or under it
        return { lines: new Set([...t.getClientRects()].map((c) => Math.round(c.top))).size, inside: r.left >= d.left - 1 && r.right <= d.right + 1,
          clear: !q || r.left >= q.right + 5.5 || r.right <= q.left - 5.5 || r.top >= q.bottom + 5.5 };
      }));
      expect(fit, "badges at " + width).toEqual(Array(6).fill({ lines: 1, inside: true, clear: true }));
    }
    // the community switches Bookings on: that badge goes, the others stay
    modules = Object.assign({}, modules, { bookings: { enabled: true } });
    await page.reload();
    await expect(page.locator("#hub")).toBeVisible();
    expect(await chips()).toEqual([["events", ""], ["bookings", ""], ["pets", soon], ["community", soon]]);
  });
}

// ── row 9: Back re-reads ──
test("HV2c: back to the hub from the page cache (pageshow persisted) → For You is read again", async ({ page }) => {
  const { calls } = await hub(page, { forMe: (n) => (n === 1 ? { booking: HUB_FULL.booking } : {}) });
  await expect(cards(page)).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(page.locator("#fyEmpty")).toBeVisible();
  expect(named(calls, "jc_home_for_me")).toHaveLength(2);
});

// ── row 10: Arabic ──
test("HV2c: Arabic: headings, cards and tiles in Arabic, the chevrons mirror", async ({ page }) => {
  await hub(page, { lang: "ar", scopes: ["cats"], forMe: { missing: HUB_FULL.missing, event: HUB_FULL.event } });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#hub h2.group")).toHaveText(["يخصّك", "استكشف", "ماذا يمكنك أن تفعل هنا"]);
  await expect(cards(page).locator(".kicker")).toHaveText(["مفقود بالقرب منك", "التسجيل مفتوح"]);
  await expect(cards(page).nth(1).locator("b")).toContainText("حق الليلة");
  await expect(page.locator('#explain li[data-x="borrow"] b')).toHaveText("أعِر ما لا تستخدمه كل يوم، أو استعِر من جارك:");
  await expect(page.locator('#explain li[data-x="community"]')).toHaveText("اعثر على منزل في المجتمع واحصل على الاتجاهات والأرقام المفيدة ومعلومات أخرى عن المجتمع.");
  expect(await cards(page).first().locator(".chev").evaluate((n) => getComputedStyle(n).transform)).toBe("matrix(-1, 0, 0, 1, 0, 0)");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/hv2c-hub-ar.png", fullPage: true });
});

// ── code review (2026-12-15) ──
test("HV2c: the community's config fails → For You still asks the server; never a false \"Nothing needs you\"", async ({ page }) => {
  const { calls } = await hub(page, { forMe: { missing: HUB_FULL.missing }, rpc: { jc_config_get: () => ({ status: 500, body: { message: "down" } }) } });
  await expect(page.locator("#errbar")).toBeVisible();
  expect(named(calls, "jc_home_for_me")).toHaveLength(1);
  await expect(cards(page).locator("b")).toHaveText(["Biscuit"]);
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
});

test("HV2c: a loan due today is \"To return\", not \"Overdue\"", async ({ page }) => {
  await hub(page, { modules: Object.assign({}, OFF, { borrow: { enabled: true } }), forMe: { market: hubMarket({ borrow: {
    borrowed: [{ listing: "l1", loan: "o1", title: "Drill", lender_home: HUB_HOME40, return_by: hubDay(0), overdue: false }] } }) } });
  await expect(cards(page).locator(".kicker")).toHaveText(["To return"]);
  await expect(cards(page)).not.toHaveClass(/todo/);
});

test("HV2c: a section that says it has items but sends none → the failure box, not a silent nothing", async ({ page }) => {
  await hub(page, { modules: ONLY("pets"), forMe: { missing: { n: 2, first: null } } });
  await expect(page.locator(".fyfail")).toBeVisible();
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
});

test("HV2c: names and titles are text, never markup", async ({ page }) => {
  page.on("dialog", (d) => { throw new Error("script ran: " + d.message()); });
  await hub(page, { forMe: { missing: { n: 1, first: { id: "\"><img src=x onerror=alert(1)>", name: "<img src=x onerror=alert(2)>", species: "cat", since: hubAgo(1), note: "<b>x</b>" } },
                             market: hubMarket({ borrow: { to_answer: [{ loan: "o", listing: "l", title: "\"><script>alert(3)</script>", home: HUB_HOME40, requested_at: hubAgo(1) }] } }) } });
  await expect(cards(page).nth(0).locator("b")).toHaveText("<img src=x onerror=alert(2)>");
  await expect(cards(page).nth(0).locator(".meta")).toContainText("Last seen: <b>x</b>");
  await expect(cards(page).nth(1).locator("b")).toHaveText("A neighbour asked to borrow your \"><script>alert(3)</script>");
  await expect(page.locator("#foryou img, #foryou script, #foryou .meta b")).toHaveCount(0);
  await expect(cards(page).nth(0)).toHaveAttribute("href", "pets/?pet=" + encodeURIComponent("\"><img src=x onerror=alert(1)>"));
});

for (const [k, href] of [["marketplace", "marketplace/"], ["borrow", "marketplace/?tab=borrow"]]) {
  test(`HV2c: only ${k} switched on → its tile alone of the two (each follows its own switch)`, async ({ page }) => {
    await hub(page, { modules: Object.assign({}, OFF, { [k]: { enabled: true } }) });
    expect(await page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => n.dataset.tile))).toEqual(["events", "bookings", k, "pets", "community"]);
    await expect(page.locator(`#tiles [data-tile="${k}"] a.tile`)).toHaveAttribute("href", href);
  });
}

// ── HDR-c row 7: tile order + the Organizer tile (docs/plans/HDR-contract.md) ──
const tilesOf = (page) => page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => n.dataset.tile));
const tileBoxes = (page) => page.locator("#tiles > li").evaluateAll((ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, w: r.width }; }));
const HDR_ALL = Object.assign({}, HUB_ALL_ON, { community: { enabled: true } });
test("HDR-c row 7: a resident sees 7 tiles in the new order, the last (odd) one centred, no Organizer tile", async ({ page }) => {
  await hub(page, { modules: HDR_ALL });
  expect(await tilesOf(page)).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"]);
  await expect(page.locator('#tiles [data-tile="admin"]')).toHaveCount(0);
  await expect(page.locator("#explain li")).toHaveCount(7);
  expect(await page.locator("#explain li").evaluateAll((ns) => ns.map((n) => n.dataset.x))).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"]);
  const b = await tileBoxes(page), vw = await page.evaluate(() => document.documentElement.clientWidth);
  const last = b[6], first = b[0], second = b[1];
  expect(Math.abs((last.l + last.r) / 2 - (first.l + second.r) / 2)).toBeLessThan(2);   // centred on the grid
  expect(last.t).toBeGreaterThan(b[4].t);                                                // alone on its row
  expect(Math.abs(last.w - first.w)).toBeLessThan(2);                                    // keeps its size
  expect(last.r).toBeLessThanOrEqual(vw);
});

test("HDR-c row 7: an organizer gets an Organizer tile last (8 tiles, none centred) that opens Organizer Tools, with no explainer row", async ({ page }) => {
  await hub(page, { modules: HDR_ALL, scopes: ["bookings"] });
  expect(await tilesOf(page)).toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community", "admin"]);
  await expect(page.locator('#tiles [data-tile="admin"] b')).toHaveText("Organizer");
  await expect(page.locator('#tiles [data-tile="admin"] a.tile')).toHaveAttribute("href", "admin/");
  const b = await tileBoxes(page);
  expect(Math.abs(b[6].l - b[0].l)).toBeLessThan(2);
  expect(Math.abs(b[7].l - b[1].l)).toBeLessThan(2);                                     // even count: no centring
  expect(await page.locator("#explain li").count()).toBe(7);
  await expect(page.locator('#explain li[data-x="admin"]')).toHaveCount(0);
});

for (const scopes of [["cats"], ["cats_vol"], ["marketplace"]]) {
  test(`row 7: a ${scopes[0]}-only role gets no Organizer tile`, async ({ page }) => {
    await hub(page, { modules: HDR_ALL, scopes });
    await expect(page.locator('#tiles [data-tile="admin"]')).toHaveCount(0);
  });
}

test("HDR-c row 7: a module that is off drops out and the rest keep the order; five tiles (odd): the last is centred", async ({ page }) => {
  await hub(page, { modules: { events: { enabled: true }, bookings: { enabled: true }, pets: { enabled: true }, marketplace: { enabled: true } } });
  expect(await tilesOf(page)).toEqual(["events", "bookings", "marketplace", "pets", "community"]);   // Coming Soon tiles stay for the core ones
  const b = await tileBoxes(page);
  expect(b[4].t).toBeGreaterThan(b[2].t);
  await expect(page.locator("#tiles > li").nth(0)).toBeVisible();
});

test("HDR-c row 7: Arabic — the Organizer tile reads «التنظيم»", async ({ page }) => {
  await hub(page, { modules: HDR_ALL, scopes: ["bookings"], lang: "ar" });
  await expect(page.locator('#tiles [data-tile="admin"] b')).toHaveText("التنظيم");
  await expect(page.locator('#tiles [data-tile="admin"] small')).toHaveText("أدِر ما يخص دورك");
});


// ---------- PN (docs/plans/PN-contract.md rows 5, 8, 9, 14, 18): the parcel card ----------
const PARCELS = [
  { id: "a1a1a1a1-0000-4000-8000-000000000001", at: hubAgo(2), village: "ain-al-maha", type: "villa", building: null, number: "9", lat: 24.5304, lng: 54.4324, whatsapp: "+971501234567" },
  { id: "a1a1a1a1-0000-4000-8000-000000000002", at: hubAgo(5), village: "ain-al-maha", type: "apartment", building: "B2", number: "4", lat: null, lng: null, whatsapp: null },
];
const parcel = (page, i) => page.locator("#fyList [data-parcel]").nth(i);
const PN_T = {
  en: { one: "A parcel for you is at Villa 9 · Ain Al Maha", dir: "Directions", wa: "Message on WhatsApp", got: "Got It", err: "Couldn't clear this card. Try again." },
  ar: { one: "لك طرد في فيلا 9 · عين المها", dir: "الاتجاهات", wa: "مراسلة عبر واتساب", got: "حسناً", err: "تعذّر إخفاء هذه البطاقة. حاول مرة أخرى." },
};
const VILLAGE = { villages: [{ key: "ain-al-maha", en: "Ain Al Maha", ar: "عين المها", status: "delivered", delivery: null, parent: null }] };

for (const lang of ["en", "ar"]) {
  test(`PN: each parcel is its own To do card, first of the to-dos; Directions only with a pin, WhatsApp only with a number; Got It clears it (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    let answer = () => ({ status: 503, body: { message: "upstream unavailable" } });
    const { calls } = await hub(page, { lang, modules: ONLY("community"), config: VILLAGE, forMe: { parcels: PARCELS }, rpc: { jc_parcel_got: () => answer() } });
    const w = PN_T[lang];
    await expect(page.locator("#fyList [data-parcel]")).toHaveCount(2);                  // The Community alone is enough to ask
    await expect(parcel(page, 0)).toHaveClass(/todo/);
    await expect(parcel(page, 0).locator("b")).toHaveText(w.one);
    const [dir, wa] = [parcel(page, 0).locator("a").nth(0), parcel(page, 0).locator("a").nth(1)];
    await expect(parcel(page, 0).locator("a")).toHaveText([w.dir, w.wa]);
    await expect(wa).toHaveAttribute("href", "https://wa.me/971501234567");
    await expect(wa).toHaveAttribute("target", "_blank");
    await expect(wa).toHaveAttribute("rel", "noopener noreferrer");
    expect(await parcel(page, 0).evaluate((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll(".btn")].every((b) => { const x = b.getBoundingClientRect(); return x.left >= r.left && x.right <= r.right; }); })).toBe(true);
    await expect(dir).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=24.5304%2C54.4324&travelmode=walking");
    await expect(dir).toHaveAttribute("rel", "noopener noreferrer");
    await expect(parcel(page, 1).locator("b")).toContainText("B2");
    await expect(parcel(page, 1).locator("a")).toHaveCount(0);                           // no pin, no number: named, neither button
    await expect(page.locator("#fyList .fyseen:not(#ntbDismiss):not([data-frmd-x])")).toHaveCount(0);   // no Seen ✕
    const got = parcel(page, 0).locator("button");
    await expect(got).toHaveText(w.got);
    await got.click();                                                                   // a failure keeps the card and says so
    await expect(parcel(page, 0).locator('[role="alert"]')).toHaveText(w.err);
    await expect(got).toBeFocused();
    answer = () => ok({ ok: true });
    await got.click();
    await expect(page.locator("#fyList [data-parcel]")).toHaveCount(1);
    await expect(parcel(page, 0).locator("b")).toContainText("B2");
    await expect(parcel(page, 0).locator("button")).toBeFocused();                       // on to the next card
    expect(named(calls, "jc_parcel_got").map((c) => c.args)).toEqual([{ p_id: PARCELS[0].id }, { p_id: PARCELS[0].id }]);
    answer = () => raise("NOT_FOUND");                                                   // undone meanwhile and deleted: it leaves too
    await parcel(page, 0).locator("button").click();
    await expect(page.locator("#fyList [data-parcel]")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("PN: parcels lead the to-dos, after a missing pet; the other cards keep their order", async ({ page }) => {
  await hub(page, { scopes: ["cats"], forMe: { missing: HUB_FULL.missing, cat_reports: HUB_FULL.cat_reports, parcels: PARCELS } });
  await expect(page.locator("#fyList .fy:visible b")).toHaveText(["Biscuit", /Villa 9/, /B2/, "3 stray reports waiting"]);
});

test("PN: The Community off → no parcel card", async ({ page }) => {
  await hub(page, { modules: ONLY("events"), forMe: { parcels: PARCELS } });
  await expect(page.locator("#fyList a.fy, #fyEmpty").first()).toBeVisible();
  await expect(page.locator("[data-parcel]")).toHaveCount(0);
});

test("PN: a parcel answer in the wrong shape shows the Try Again box, never a false nothing", async ({ page }) => {
  await hub(page, { modules: ONLY("community"), forMe: { parcels: "odd" } });
  await expect(page.locator(".fyfail")).toBeVisible();
  await expect(page.locator("#fyEmpty")).toHaveCount(0);
});
