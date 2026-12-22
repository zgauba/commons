// HLF (docs/plans/HLF-contract.md): the "?" goes straight to its Help section (no pop-up), the footer Help link follows
// the screen, Help opens in its own tab (the app screen stays put), and My Home's install steps are bullets.
// Every module on (pre-launch rule); module off is its own test. The search × is in hlf-x.js + each module's spec.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, CONFIG, MEMBER } = require("./stub");
const { eventsBackend, adminBackend, courtsBackend, petsBackend, communityBackend, signIn, LIVE_ID, COURT_ID } = require("./backends");
const { marketBackend, mkId, mkIso, MK_V40, MK_MY_HOME } = require("./market-backend");
const { helpLands, searchX, oneQ } = require("./hlf-x");
const { ROOT } = require("./strings-load");

const MODS = ["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"];
const allOn = (cfg) => Object.assign({ tz: "Asia/Dubai" }, cfg || CONFIG, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: true }])) });
const ALL_ON = allOn(CONFIG);
// a module backend with every module switched on (its own config otherwise kept: labels, tz, map)
function on(rpc) {
  const base = rpc.jc_config_get;
  return Object.assign({}, rpc, {
    jc_config_get: async (a, c) => {
      if (!base) return ok(ALL_ON);
      const r = await base(a, c);
      return r.status === 200 ? ok(allOn(r.body)) : r;
    },
  });
}
const re = (s) => new RegExp("/help/" + s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "$");

// ---------- row 1 (+ row 5: the footer matches the ? on each) ----------
test("HLF: the ? on the Events list and on an event lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("events/"); await expect(p.locator("h1")).toBeVisible(); }, "events/");
  await helpLands(page, async (p) => { await p.goto("events/?id=" + LIVE_ID); await expect(p.locator("#jcBackBtn")).toBeVisible(); }, "events/#map");
});

test("HLF: the ? on the Bookings list and on a place lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(courtsBackend().rpc) });
  await signIn(page);
  const list = async (p) => { await p.goto("bookings/"); await expect(p.locator(`[data-open="${COURT_ID}"]`)).toBeVisible(); };
  await helpLands(page, list, "bookings/");
  await helpLands(page, async (p) => { await list(p); await p.locator(`[data-open="${COURT_ID}"]`).click(); await expect(p.locator("#bkSlots")).toBeVisible(); }, "bookings/#book");
});

test("HLF: the ? on the Pets list and on a pet lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(petsBackend().rpc) });
  await signIn(page);
  const list = async (p) => { await p.goto("pets/"); await expect(p.locator("#ptList [data-open]").first()).toBeVisible(); };
  await helpLands(page, list, "pets/");
  await helpLands(page, async (p) => { await list(p); await p.locator("#ptList [data-open]").first().click(); await expect(p.locator("#ptFacts")).toBeVisible(); }, "pets/#report-seeing");
});

test("HLF: the ? on The Community lands on its Help page (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(communityBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("community/"); await expect(p.locator("#cmTab_homes")).toBeVisible(); }, "community/");
});

test("HLF: the ? on a Community info page lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(communityBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => {
    await p.goto("community/"); await p.locator("#cmTab_info").click();
    await p.locator("#cmInfo .setrow[data-page]").first().click(); await expect(p.locator("#jcBackBtn")).toBeVisible();
  }, "community/#info");
});

test("HLF: the ? on My Home lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("home/"); await expect(p.locator("#view h1")).toBeVisible(); }, "home/#my-home");
});

test("HLF: the ? on Sign In, Join and Reset lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("account/");
  await helpLands(page, async (p) => { await p.goto("account/"); await expect(p.locator("#email")).toBeVisible(); }, "getting-started/#sign-in");
  await helpLands(page, async (p) => { await p.goto("account/?view=join"); await expect(p.locator("#code")).toBeVisible(); }, "getting-started/#code");
  await helpLands(page, async (p) => {                                                   // the account step of Join too
    await p.goto("account/?view=join"); await p.locator("#code").fill("ANY"); await p.locator("#go").click();
    await expect(p.locator("#dname")).toBeVisible();
  }, "getting-started/#code");
  await helpLands(page, async (p) => { await p.goto("account/"); await p.locator("#toForgot").click(); await expect(p.locator("#view h1")).toBeVisible(); }, "getting-started/#forgot-password");
});

test("HLF: the ? on the Organizer Tools lock screen lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(adminBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("admin/"); await expect(p.locator("#code")).toBeVisible(); }, "organizers/#get-access");
});

test("HLF: the ? on Organizer Tools lands on the Organizers Help page (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(adminBackend().rpc) });
  await signIn(page);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();
  await page.locator("#code").fill("COMMUNITY-1");
  await page.locator("#go").click();
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await helpLands(page, async (p) => {                                       // unlocked for this visit from here on
    await p.goto("admin/");
    await expect(p.locator("#jcHelpBtn")).toBeVisible();
  }, "organizers/");
});

// ---------- row 2: the map itself ----------
test("HLF: every map entry reaches a real page and section (EN + AR)", async ({ page, request }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("events/");
  const map = await page.evaluate(() => JC_HELP_PAGE);
  expect(Object.keys(map).sort()).toEqual(["admin", "borrow", "claim", "community", "court", "courts", "event", "events", "home", "hub",
    "join", "marketplace", "mkmine", "mkpost", "pet", "petedit", "pets", "pin", "reset", "signin", "start", "cats",
    "adminlock", "catreport", "catvol", "catcoord", "cminfo", "loop", "catpub", "mkgroup"].sort());
  for (const [key, target] of Object.entries(map)) {
    const url = await page.evaluate((k) => jcHelpUrl(k), key);
    expect(url, key).toMatch(re(target));
    const u = new URL(url);
    expect((await request.get(u.origin + u.pathname)).status(), key).toBe(200);
  }
  for (const lang of ["en", "ar"]) {
    for (const [key, target] of Object.entries(map)) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("help/" + target);
      const id = target.includes("#") ? "#" + target.split("#")[1] : "h1";
      await expect(page.locator("article.legal " + id), lang + " " + key).toBeVisible();
    }
  }
});

// ---------- row 4: no pop-up, no pop-up strings ----------
test("HLF: no help pop-up and none of its strings remain", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  expect(await page.evaluate(() => [typeof jcHelpOpen, typeof jcHelpClose])).toEqual(["undefined", "undefined"]);
  await expect(page.locator("#jcHelpBtn")).not.toHaveAttribute("aria-haspopup", /./);
  const left = await page.evaluate(() => ["en", "ar"].flatMap((l) => Object.keys(JC_STRINGS[l]).filter((k) => /^help_[a-z]+_(\d+|title)$/.test(k) || k === "hlp_more")));
  expect(left).toEqual([]);
  // the source files too (a pack a page doesn't load still counts)
  const files = [path.join(ROOT, "assets", "strings.js")].concat(fs.readdirSync(path.join(ROOT, "assets", "strings")).map((f) => path.join(ROOT, "assets", "strings", f)));
  for (const f of files) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/\bhelp_[a-z]+_(\d+|title)\s*:|\bhlp_more\b/);
});

// ---------- row 1 (+ 5): Marketplace, adding a pet, both Commons homes ----------
const MK_TIME = Date.parse("2026-12-14T06:30:00Z");
// Buy & Sell and Borrow both on, a listing in each and one of mine
const mkBackend = () => marketBackend({ borrow: true, listings: [
  { id: mkId(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450, village: "seef-al-jubail",
    created_at: mkIso(3), home: MK_V40, contact: "+971501234567" },
  { id: mkId(3), kind: "sale", category: "electronics", title: "Old TV", price: 300, village: "ain-al-maha",
    created_at: mkIso(1), home: MK_MY_HOME, contact: "+971551112222", mine: true },
  { id: mkId(11), kind: "borrow", category: "tools_garden", title: "Hedge trimmer", price: null, village: "seef-al-jubail",
    created_at: mkIso(2), home: MK_V40, contact: "+971501234567" },
] });
async function market(page) {
  await page.clock.install({ time: MK_TIME });
  await stubBackend(page, { rpc: on(Object.assign({}, petsBackend().rpc, mkBackend().rpc)) });
  await signIn(page);
}
const mkList = async (p, t) => {
  await p.goto("marketplace/" + (t ? "?tab=" + t : ""));
  await expect(p.locator(t === "mine" ? "#view" : "#mkList")).toBeVisible();
  if (t) await expect(p.locator("#mktab-" + t)).toHaveAttribute("aria-selected", "true");
};

test("HLF: the ? on Marketplace (Buy & Sell list and a sale listing) lands on its Help section (EN + AR)", async ({ page }) => {
  await market(page);
  await helpLands(page, (p) => mkList(p), "marketplace/#buy-sell");
  await helpLands(page, async (p) => { await mkList(p); await p.locator("#mkList [data-open]").first().click(); await expect(p).toHaveURL(/listing=/); }, "marketplace/#buy-sell");
});

test("HLF: the ? on Marketplace Borrow (list and a borrow listing) lands on its Help section (EN + AR)", async ({ page }) => {
  await market(page);
  await helpLands(page, (p) => mkList(p, "borrow"), "marketplace/#borrow");
  await helpLands(page, async (p) => { await mkList(p, "borrow"); await p.locator("#mkList [data-open]").first().click(); await expect(p).toHaveURL(/listing=/); }, "marketplace/#borrow");
});

test("HLF: the ? on Marketplace My Listings lands on its Help section (EN + AR)", async ({ page }) => {
  await market(page);
  await helpLands(page, (p) => mkList(p, "mine"), "marketplace/#my-listings");
});

test("HLF: the ? on a new Marketplace listing lands on its Help section (EN + AR)", async ({ page }) => {
  await market(page);
  await helpLands(page, async (p) => { await mkList(p); await p.locator("#mkPost").click(); await expect(p.locator("#mkTitle")).toBeVisible(); }, "marketplace/#post-listing");
});

test("HLF: the ? on adding a pet lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(petsBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("pets/?tab=mine"); await p.locator("#ptAdd").click(); await expect(p.locator("#ptName")).toBeVisible(); }, "pets/#add-pet");
});

test("HLF: the ? on the signed-in Commons home lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto(""); await expect(p.locator("#hub")).toBeVisible(); }, "home/#commons-home");
});

test("HLF: the ? on the signed-out Commons home lands on its Help page (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await helpLands(page, async (p) => { await p.goto(""); await expect(p.locator("#picker")).toBeVisible(); }, "getting-started/");
});

// ---------- row 1b (+ 5): one ? on every app screen, before the language button; none on Help, legal, module-off ----------
test("HLF: every app screen has the ? (EN + AR)", async ({ page }) => {
  await page.clock.install({ time: MK_TIME });
  await stubBackend(page, { rpc: on(Object.assign({}, eventsBackend().rpc, courtsBackend().rpc, petsBackend().rpc,
    communityBackend().rpc, mkBackend().rpc, adminBackend().rpc)) });
  await signIn(page);
  const at = async (what, href, go) => {
    await go();
    await expect(page.locator("#jcHelpBtn"), what).toHaveAttribute("href", re(href));
    await oneQ(page, what);
  };
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const L = (w) => w + " (" + lang + ")";
    await at(L("Commons home"), "home/#commons-home", async () => { await page.goto(""); await expect(page.locator("#hub")).toBeVisible(); });
    await at(L("Events list"), "events/", async () => { await page.goto("events/"); await expect(page.locator(`#view a[href*="${LIVE_ID}"]`).first()).toBeVisible(); });
    await at(L("an event"), "events/#map", async () => { await page.locator(`#view a[href*="${LIVE_ID}"]`).first().click(); await expect(page.locator("#jcBackBtn")).toBeVisible(); });
    await at(L("back on Events"), "events/", async () => { await page.locator("#jcBackBtn").click(); await expect(page.locator("#jcBackBtn")).toHaveCount(0); });
    await at(L("Bookings list"), "bookings/", async () => { await page.goto("bookings/"); await expect(page.locator(`[data-open="${COURT_ID}"]`)).toBeVisible(); });
    await at(L("a place"), "bookings/#book", async () => { await page.locator(`[data-open="${COURT_ID}"]`).click(); await expect(page.locator("#bkSlots")).toBeVisible(); });
    await at(L("Pets list"), "pets/", async () => { await page.goto("pets/"); await expect(page.locator("#ptList [data-open]").first()).toBeVisible(); });
    await at(L("a pet"), "pets/#report-seeing", async () => { await page.locator("#ptList [data-open]").first().click(); await expect(page.locator("#ptFacts")).toBeVisible(); });
    await at(L("adding a pet"), "pets/#add-pet", async () => { await page.goto("pets/?tab=mine"); await page.locator("#ptAdd").click(); await expect(page.locator("#ptName")).toBeVisible(); });
    await at(L("editing a pet"), "pets/#add-pet", async () => {
      await page.goto("pets/?tab=mine"); await page.locator("#ptMine [data-pet]").first().click();
      await page.locator("#ptEdit").click(); await expect(page.locator("#ptName")).toBeVisible();
    });
    await at(L("The Community"), "community/", async () => { await page.goto("community/"); await expect(page.locator("#cmTab_homes")).toBeVisible(); });
    await at(L("a Community info page"), "community/#info", async () => {
      await page.locator("#cmTab_info").click(); await page.locator("#cmInfo .setrow[data-page]").first().click(); await expect(page.locator("#jcBackBtn")).toBeVisible();
    });
    await at(L("Marketplace"), "marketplace/#buy-sell", () => mkList(page));
    await at(L("a sale listing"), "marketplace/#buy-sell", async () => { await page.locator("#mkList [data-open]").first().click(); await expect(page).toHaveURL(/listing=/); });
    await at(L("Borrow"), "marketplace/#borrow", () => mkList(page, "borrow"));
    await at(L("My Listings"), "marketplace/#my-listings", () => mkList(page, "mine"));
    await at(L("Buy & Sell, by its tab"), "marketplace/#buy-sell", () => page.locator("#mktab-sell").click());   // a tab redraws in place
    await at(L("Borrow, by its tab"), "marketplace/#borrow", () => page.locator("#mktab-borrow").click());
    await at(L("a borrow listing"), "marketplace/#borrow", async () => { await page.locator("#mkList [data-open]").first().click(); await expect(page).toHaveURL(/listing=/); });
    await at(L("a new listing"), "marketplace/#post-listing", async () => { await mkList(page); await page.locator("#mkPost").click(); await expect(page.locator("#mkTitle")).toBeVisible(); });
    await at(L("My Home"), "home/#my-home", async () => { await page.goto("home/"); await expect(page.locator("#view h1")).toBeVisible(); });
    await at(L("My Home → Account"), "home/#my-home", async () => { await page.goto("home/?tab=account"); await expect(page.locator("#install")).toBeVisible(); });
    if (lang === "en") {          // unlocked for the rest of this visit (the lock screen in Arabic: its own row-1 test)
      await at(L("Organizer Tools lock screen"), "organizers/#get-access", async () => { await page.goto("admin/"); await expect(page.locator("#code")).toBeVisible(); });
      await at(L("Organizer Tools"), "organizers/", async () => {
        await page.locator("#code").fill("COMMUNITY-1"); await page.locator("#go").click(); await expect(page.locator("#code")).toHaveCount(0);
      });
    } else await at(L("Organizer Tools"), "organizers/", async () => { await page.goto("admin/"); await expect(page.locator("#newEv")).toBeVisible(); });
    await at(L("Account (signed in)"), "getting-started/#sign-in", async () => { await page.goto("account/"); await expect(page.locator("#signOut")).toBeVisible(); });
  }
});

test("HLF: every account step has the ? (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("account/");
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const steps = [
      ["Sign In", "getting-started/#sign-in", async () => { await page.goto("account/"); await expect(page.locator("#email")).toBeVisible(); }],
      ["Forgot password", "getting-started/#forgot-password", async () => { await page.locator("#toForgot").click(); await expect(page.locator("#email")).toBeVisible(); }],
      ["Join: code", "getting-started/#code", async () => { await page.goto("account/?view=join"); await expect(page.locator("#code")).toBeVisible(); }],
      ["Join: account", "getting-started/#code", async () => { await page.locator("#code").fill("ANY"); await page.locator("#go").click(); await expect(page.locator("#dname")).toBeVisible(); }],
    ];
    for (const [what, href, go] of steps) {
      await go();
      await expect(page.locator("#jcHelpBtn"), what).toHaveAttribute("href", re(href));
      await oneQ(page, what + " (" + lang + ")");
    }
  }
});

test("HLF: no ? on Help, legal and module-off screens", async ({ page }) => {
  const off = Object.assign({}, ALL_ON, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: false }])) });
  const mb = marketBackend({ enabled: false });
  await stubBackend(page, { rpc: Object.assign({}, petsBackend().rpc, courtsBackend().rpc, communityBackend({ config: off }).rpc, mb.rpc,
    { jc_config_get: () => ok(off) }) });
  await signIn(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    for (const url of ["help/", "help/getting-started/", "help/marketplace/", "legal/privacy/", "legal/terms/"]) {
      await page.goto(url);
      await expect(page.locator("#langBtn")).toBeVisible();
      await expect(page.locator("#jcHelpBtn"), url).toHaveCount(0);
      await expect(page.locator("#ftHelp"), url).toHaveAttribute("href", re(""));
    }
    for (const [url, offSel] of [["marketplace/", "#mkOff"], ["pets/", "#ptOff"], ["bookings/", "#bkOff"], ["community/", "#cmOff"], ["cats/", "#caOff"]]) {
      await page.goto(url);
      await expect(page.locator(offSel)).toBeVisible();                     // the module's off screen
      await expect(page.locator("#jcHelpBtn"), url + " off").toHaveCount(0);
      await expect(page.locator("#ftHelp"), url + " off").toHaveAttribute("href", re(""));
    }
  }
});

test("HLF: the footer Help follows the screen as you move (events list → an event → back)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re("events/"));
  await page.locator(`#view a[href*="${LIVE_ID}"]`).first().click();
  await expect(page.locator("#jcBackBtn")).toBeVisible();
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re("events/#map"));
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", re("events/#map"));
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re("events/"));
});

test("HLF: footer Help is help/ where there is no key", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("");
  await expect(page.locator("#picker")).toBeVisible();
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re("getting-started/"));   // the signed-out home: as its ?
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", re("getting-started/"));
  for (const url of ["help/getting-started/", "legal/privacy/"]) {
    await page.goto(url);
    await expect(page.locator("#ftHelp")).toHaveAttribute("href", re(""));
  }
});

test("HLF: module off → the Marketplace off screen, footer Help is help/", async ({ page }) => {
  const mb = marketBackend({ enabled: false });
  const off = Object.assign({}, ALL_ON, { modules: Object.assign({}, ALL_ON.modules, { marketplace: { enabled: false }, borrow: { enabled: false } }) });
  await stubBackend(page, { rpc: Object.assign({}, mb.rpc, { jc_config_get: () => ok(off) }) });
  await signIn(page);
  await page.goto("marketplace/");
  await expect(page.locator("#mkList")).toHaveCount(0);
  await expect(page.locator("#view")).toContainText("This section isn't open yet in your community.");   // the off screen itself
  await expect(page.locator("#jcHelpBtn")).toHaveCount(0);
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re(""));
});

// ---------- row 6: Help opens in its own tab (Zeeshan 2026-12-21: "The help button and footer link should open in a
// different window/tab"; replaces 2026-12-19's same-tab-unless-typed) ----------
test("HLF: the ? and footer Help open Help in a new tab; the app screen stays as it was", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await opensNewTab(page, "#jcHelpBtn", "events/");
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await opensNewTab(page, "#ftHelp", "events/");
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
});

// ---------- row 7: typed input → new tab (Help always opens a new tab now; these keep the 'nothing lost' check) ----------
async function opensNewTab(page, link, target) {
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator(link).click()]);
  await tab.waitForLoadState();
  expect(tab.url()).toMatch(re(target));
  await expect(page.locator(link)).toHaveAttribute("target", "_blank");
  await expect(page.locator(link)).toHaveAttribute("rel", "noopener");
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await tab.close();
}

test("HLF: Help opens in a new tab, typed input not lost: Join (? and footer)", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await expect(page.locator("#dname")).toBeVisible();
  await page.locator("#dname").fill("Sara");
  await opensNewTab(page, "#jcHelpBtn", "getting-started/#code");
  await expect(page.locator("#dname")).toHaveValue("Sara");
  await opensNewTab(page, "#ftHelp", "getting-started/#code");
  await expect(page.locator("#dname")).toHaveValue("Sara");
});

test("HLF: Help opens in a new tab, typed input not lost: new listing (after a redraw too) and a new event", async ({ page }) => {
  const mb = marketBackend();
  await page.clock.install({ time: Date.parse("2026-12-14T06:30:00Z") });
  await stubBackend(page, { rpc: on(Object.assign({}, mb.rpc, adminBackend({ scopes: ["events"] }).rpc)) });
  await signIn(page);
  await page.goto("marketplace/");
  await page.locator("#mkPost").click();
  await page.locator("#mkTitle").fill("Garden chairs");
  await opensNewTab(page, "#jcHelpBtn", "marketplace/#post-listing");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await page.locator("#langBtn").click();                                   // the language switch redraws the form
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await opensNewTab(page, "#jcHelpBtn", "marketplace/#post-listing");
  // rule 2 at node level (this form keeps its defaults on a redraw; some id-less / data-form forms don't): a typed field
  // whose text has become its default still counts as typed
  await page.locator("#mkTitle").evaluate((i) => { i.defaultValue = i.value; });
  await opensNewTab(page, "#jcHelpBtn", "marketplace/#post-listing");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await page.locator("#langBtn").click();
  await page.goto("admin/");
  await page.locator("#newEv").click();
  await page.locator('[data-tpl="blank"]').click();
  await page.locator("#title_en").fill("Beach Clean");
  await opensNewTab(page, "#jcHelpBtn", "organizers/");
  await expect(page.locator("#title_en")).toHaveValue("Beach Clean");
});

test("HLF: Help opens in a new tab, typed input in an id-less form (data-form) not lost after a redraw", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await page.evaluate(() => {                               // the shape of Cats' area forms: no id, a data-form name
    const f = document.createElement("form");
    f.setAttribute("data-form", "area-1");
    f.innerHTML = '<input type="text" id="hlfIdless">';
    document.querySelector("main").appendChild(f);         // outside #view: the list's own redraw must not take it away
  });
  await page.locator("#hlfIdless").fill("North gate");
  await page.locator("#hlfIdless").evaluate((i) => { i.defaultValue = i.value; });
  await opensNewTab(page, "#jcHelpBtn", "events/");
  await expect(page.locator("#hlfIdless")).toHaveValue("North gate");
});

// iPhone app saved to the Home Screen: Help goes to Safari (x-safari-https://, Zeeshan 2026-12-21, Activity Playbook method)
for (const [os, safari] of [["17_2", true], ["16_6", false]]) {
  test(`HLF: iPhone Home Screen app on iOS ${os.replace("_", ".")} → Help ${safari ? "opens in Safari (x-safari-https)" : "opens in a new tab"}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL,
      userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148` });
    await ctx.addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); });
    const page = await ctx.newPage();
    await stubBackend(page, { rpc: on(eventsBackend().rpc) });
    await signIn(page);
    await page.goto("events/");
    await page.evaluate(() => { window.jcOpenInSafari = (u) => { window.__safari = u; }; });
    let tabs = 0;
    ctx.on("page", () => tabs++);
    for (const link of ["#jcHelpBtn", "#ftHelp"]) {
      await page.evaluate(() => { window.__safari = null; });
      await page.locator(link).click();
      const href = await page.locator(link).getAttribute("href");
      if (safari) {
        await expect.poll(() => page.evaluate(() => window.__safari)).toBe("x-safari-" + href);
        expect(href).toMatch(/^https?:\/\/.*\/help\/events\/$/);
      } else await expect.poll(() => tabs).toBeGreaterThan(0);
      await expect(page).toHaveURL(/\/commons\/events\/$/);           // the app screen stays as it was
    }
    if (safari) expect(tabs, "no second copy in the app").toBe(0);
    await ctx.close();
  });
}
test("HLF: iPhone Safari (not the Home Screen app) → Help opens in a new tab, no Safari hand-off", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1" });
  const page = await ctx.newPage();
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await page.evaluate(() => { window.__safari = null; window.jcOpenInSafari = (u) => { window.__safari = u; }; });
  const [tab] = await Promise.all([ctx.waitForEvent("page"), page.locator("#jcHelpBtn").click()]);
  await expect(tab).toHaveURL(/\/help\/events\/$/);
  expect(await page.evaluate(() => window.__safari)).toBeNull();
  await ctx.close();
});

test("HLF: inside Help, the footer Help link stays in Help's tab", async ({ page, context }) => {
  await stubBackend(page, { rpc: on(petsBackend().rpc) });
  await page.goto("help/pets/");
  let popups = 0;
  context.on("page", () => popups++);
  await page.locator("#ftHelp").click();
  await expect(page).toHaveURL(/\/help\//);
  expect(popups).toBe(0);
  await expect(page.locator("#ftHelp")).not.toHaveAttribute("target", /./);
});

// ---------- row 8 (Help index; the module boxes are in their own specs) ----------
for (const [lang, label] of [["en", "Clear search"], ["ar", "مسح البحث"]]) {
  test(`HLF: search × on helpQ (Help index, ${lang === "ar" ? "Arabic" : "English"})`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
    await page.goto("help/");
    await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14);
    await searchX(page, "helpQ", "zzzzqq", page.locator("#helpTopics:not([hidden]) a.setrow"), label);
    await expect(page.locator("#helpFound")).toBeEmpty();
  });
}

// ---------- row 9: My Home install steps ----------
test("HLF: My Home install steps are bullets with sub-bullets (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  for (const [lang, head] of [["en", ["iPhone", "Android", "Forgot your password?"]], ["ar", ["آيفون", "أندرويد", "نسيت كلمة المرور؟"]]]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("home/?tab=account");
    await page.locator("#install summary").click();
    const subs = page.locator("#install .helplist > li > ul.ahssub");
    await expect(subs).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(subs.nth(i).locator("> li")).toHaveCount(3);
    await expect(page.locator("#install .helplist > li > b")).toHaveText(head);
  }
});

// ---------- row 13: headers with the new ? still fit on one line ----------
// one row: every item in the header overlaps the others vertically and the header is no taller than its tallest item;
// the brand name takes no more lines with the ? than without it (at 320 px "Jubail Commons" already takes two on the
// signed-in home, before the ?: header layout is out of HLF's scope); nothing overflows sideways; the ?, language button and sign-in / My Home link are the
// same size with the ? as without it (the ? itself is the 30px circle it is on every screen header)
async function fitsOneRow(page, header, what) {
  const r = await page.locator(header).evaluate((h) => {
    const box = (e) => e.getBoundingClientRect();
    const kids = Array.from(h.children).filter((k) => k.offsetParent !== null);
    const tall = Math.max(...kids.map((k) => box(k).height));
    const rows = kids.every((a) => kids.every((b) => box(a).top < box(b).bottom && box(b).top < box(a).bottom));
    const cs = getComputedStyle(h);
    const inner = h.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const name = h.querySelector("h1, a.home span");
    const lh = name ? parseFloat(getComputedStyle(name).lineHeight) || parseFloat(getComputedStyle(name).fontSize) * 1.3 : 1;
    const sizes = () => ["#jcHelpBtn", "#langBtn", "#authLink"].map((s) => { const e = document.querySelector(s); return e && !e.hidden ? [box(e).width, box(e).height] : null; });
    const withQ = sizes(), nameH = name ? box(name).height : 0;
    const q = document.querySelector("#jcHelpBtn");
    q.style.display = "none";
    const without = sizes(), nameH0 = name ? box(name).height : 0;
    q.style.display = "";
    return { tall, inner, rows, nameH, nameH0, lh, sw: h.scrollWidth, cw: h.clientWidth,
      docSw: document.documentElement.scrollWidth, docCw: document.documentElement.clientWidth, withQ, without };
  });
  expect(r.rows, what + ": one row").toBe(true);
  expect(r.inner, what + ": header height = its single row").toBeLessThanOrEqual(r.tall + 1);
  expect(Math.round(r.nameH / r.lh), what + ": the name's lines, with the ? = without").toBe(Math.round(r.nameH0 / r.lh));
  expect(r.sw, what + ": header scrollWidth <= clientWidth").toBeLessThanOrEqual(r.cw);
  expect(r.docSw, what + ": page scrollWidth <= clientWidth").toBeLessThanOrEqual(r.docCw);
  expect(r.withQ[0], what + ": the ? is the 30px circle").toEqual([30, 30]);
  expect(r.withQ.slice(1), what + ": language button and sign-in / My Home link unchanged by the ?").toEqual(r.without.slice(1));
}

test("HLF: headers with the ? fit on one line (320/375/393, EN + AR)", async ({ page }) => {
  await market(page);
  const listing = async () => { await mkList(page); await page.locator("#mkList [data-open]").first().click(); await expect(page).toHaveURL(/listing=/); };
  for (const width of [320, 375, 393]) {
    await page.setViewportSize({ width, height: 740 });
    for (const lang of ["en", "ar"]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("");
      await expect(page.locator("#hub")).toBeVisible();
      await fitsOneRow(page, "main > header", `signed-in Commons home ${width} ${lang}`);
      await listing();
      await fitsOneRow(page, ".topbar", `a Marketplace listing ${width} ${lang}`);
    }
  }
  await page.context().clearCookies();
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
  for (const width of [320, 375, 393]) {
    await page.setViewportSize({ width, height: 740 });
    for (const lang of ["en", "ar"]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("");
      await expect(page.locator("#picker")).toBeVisible();
      // HDS (Zeeshan 2026-12-22): signed out, the header is no longer one row: the ? · language row is on top and the
      // stacked logo under it (hds-landing.spec.js). Its icon row itself still fits on one line
      await fitsOneRow(page, "main .hdr-actions", `signed-out Commons home ${width} ${lang}`);
    }
  }
});

// ---------- row 10: the new ? places, by eye ----------
// pictures only when asked (SHOT_DIR=…/docs/qa/hlf, as the other specs' shots), so a suite run leaves the tree clean
test("HLF: the new ? places on screen (Commons homes, Marketplace), EN + AR", async ({ page }) => {
  const dir = process.env.SHOT_DIR;
  const shot = (name) => (dir ? page.screenshot({ path: path.join(dir, name) }) : null);
  await page.setViewportSize({ width: 390, height: 844 });
  await market(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("");
    await expect(page.locator("#hub")).toBeVisible();
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "hub " + lang);
    await shot(`hub-help-${lang}.png`);
    await mkList(page);
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "marketplace " + lang);
    await shot(`marketplace-help-${lang}.png`);
  }
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("");
    await expect(page.locator("#picker")).toBeVisible();
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "start " + lang);
    await shot(`start-help-${lang}.png`);
  }
});

test("HLF: the ? and its pieces on screen (top bar, search ×, My Home steps, Help reached from ?), EN + AR", async ({ page }) => {
  const dir = process.env.SHOT_DIR;
  const shot = (name, full) => (dir ? page.screenshot({ path: path.join(dir, name), fullPage: !!full }) : null);
  await page.setViewportSize({ width: 390, height: 844 });
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("events/");
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "events " + lang);
    await shot(`topbar-help-${lang}.png`);
    await page.goto("help/");
    await page.locator("#helpQ").fill(lang === "en" ? "pin" : "دبوس");
    await expect(page.locator(".jcsearch-x")).toBeVisible();
    await shot(`search-x-${lang}.png`);
    await page.goto("home/?tab=account");
    await page.locator("#install summary").click();
    await page.locator("#install").scrollIntoViewIfNeeded();
    await shot(`myhome-install-${lang}.png`);
    await page.goto("pets/");
    await page.goto(await page.locator("#jcHelpBtn").getAttribute("href"));   // Help opens in its own tab: read it here
    await expect(page).toHaveURL(/\/help\/pets\/$/);
    await expect(page.locator("#jcBackBtn")).toBeVisible();
    await shot(`help-landed-${lang}.png`);
    await page.goto("home/");
    await page.goto(await page.locator("#jcHelpBtn").getAttribute("href"));   // Help opens in its own tab: read it here
    await expect(page).toHaveURL(/\/help\/home\/#my-home$/);
    await expect(page.locator("#my-home")).toBeInViewport();
    await shot(`help-landed-section-${lang}.png`);
  }
});

// ---------- row 14: the Help back arrow ----------
test("HLF: Help opened from the app (its own tab): its back arrow goes up a level, the app tab is untouched", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator("#jcHelpBtn").click()]);
  await tab.waitForLoadState();
  await expect(tab.locator("#jcBackBtn")).toHaveAttribute("href", "../../help/");     // up one level: the Help home
  await tab.locator("#jcBackBtn").click();
  await expect(tab).toHaveURL(/\/commons\/help\/$/);
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await tab.close();
});

test("HLF: Help back arrow goes up a level when opened directly", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  for (const lang of ["en", "ar"]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("help/");                                               // opened directly: no app screen behind it
    const back = page.locator(".topbar a#jcBackBtn.back");
    await expect(back).toHaveAttribute("href", "../");
    await expect(back).toHaveAttribute("aria-label", lang === "ar" ? "رجوع" : "Back");
    const t = await page.locator("#jcBackBtn svg").evaluate((s) => getComputedStyle(s).transform);
    if (lang === "ar") expect(t, "mirrored in Arabic").toMatch(/^matrix\(-1/); else expect(t).toBe("none");
    await back.click();
    await expect(page).toHaveURL(/\/commons\/$/);                            // the Help home → the Commons home
    await page.goto("help/events/");
    await page.locator("#jcBackBtn").click();
    await expect(page).toHaveURL(/\/commons\/help\/$/);                      // a topic → the Help home
    await page.goto("help/organizers/events/");
    await page.locator("#jcBackBtn").click();
    await expect(page).toHaveURL(/\/commons\/help\/organizers\/$/);          // an Organizers sub-page → Organizers
  }
});

// ---------- row 15: the Help text ----------
test("HLF: no Help page mentions a help pop-up", async ({ page }) => {
  const dir = path.join(ROOT, "help");
  const files = fs.readdirSync(dir).filter((f) => /^content.*\.js$/.test(f));
  for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");   // the Help text, not code comments
    expect(text, f).not.toMatch(/pop-?up|help panel|help sheet|نافذة منبثقة|لوحة المساعدة/i);
  }
  // and the pages that describe the ? say it opens the matching section and is on every screen (EN + AR)
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  for (const [lang, says] of [["en", "The ? at the top of every screen opens Help at the part about that screen."],
                              ["ar", "علامة ? أعلى كل شاشة تفتح المساعدة عند الجزء الخاص بتلك الشاشة."]]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("help/home/");
    await expect(page.locator("article.legal #commons-home")).toBeVisible();
    await expect(page.locator("article.legal")).toContainText(says);
  }
});

test("HLF: the compact language button: a 30px circle like the ?, 'ع' / 'EN', named for screen readers (EN + AR)", async ({ page }) => {
  await stubBackend(page, {});
  await signIn(page);
  for (const path of ["", "events/", "help/"]) {
    for (const [lang, label, name] of [["en", "ع", "العربية"], ["ar", "EN", "EN, English"]]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto(path);
      const b = page.locator("#langBtn");
      await expect(b, `${path || "home"} ${lang}`).toHaveText(label);
      await expect(b).toHaveAttribute("aria-label", name);
      const r = await b.evaluate((e) => { const x = e.getBoundingClientRect(), cs = getComputedStyle(e); return [Math.round(x.width), Math.round(x.height), cs.borderTopLeftRadius]; });
      expect(r[0], `${path || "home"} ${lang}: width`).toBe(30);     // Zeeshan 2026-12-21: "the language button circle is too big"
      expect(r[1], `${path || "home"} ${lang}: height`).toBe(30);
      expect(r[2], `${path || "home"} ${lang}: round`).toBe("50%");
    }
  }
  // the signed-in home name never takes a 2nd line: "…" when it can't fit (320 px)
  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => { try { localStorage.setItem("jc_lang", "en"); } catch (e) {} });
  await page.goto("");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  const h = await page.locator("#brand").evaluate((e) => [e.getBoundingClientRect().height, parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3, getComputedStyle(e).textOverflow]);
  expect(Math.round(h[0] / h[1]), "home name: one line").toBe(1);
  expect(h[2]).toBe("ellipsis");
});

// row 16 on every page that carries the language button (intent check 2026-12-20: "on every page")
test("HLF: the compact language button on every page (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(adminBackend({ scopes: ["community"], owner: true }).rpc) });
  await signIn(page);
  const check = async (where) => {
    for (const [lang, label, name] of [["en", "ع", "العربية"], ["ar", "EN", "EN, English"]]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto(where);
      const b = page.locator("#langBtn");
      await expect(b, `${where || "home"} ${lang}`).toHaveText(label);
      await expect(b, `${where || "home"} ${lang}`).toHaveAttribute("aria-label", name);
      const r = await b.evaluate((e) => { const x = e.getBoundingClientRect(); return [Math.round(x.width), Math.round(x.height), getComputedStyle(e).borderTopLeftRadius]; });
      expect(r, `${where || "home"} ${lang}: round 30px`).toEqual([30, 30, "50%"]);
    }
  };
  for (const where of ["", "events/", "bookings/", "pets/", "cats/", "community/", "marketplace/", "home/", "admin/", "admin/metrics/",
    "help/", "help/getting-started/", "help/organizers/community/", "help/install/", "legal/privacy/", "legal/terms/"]) await check(where);
  // signed out: the start page and Account (sign in / join)
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
  for (const where of ["", "account/"]) await check(where);
});

// row 15: the Help text edited here is bullets + sub-bullets, EN + AR (Zeeshan: "use bullets and sub bullets")
test("HLF: the Help text about the ? is bullets with sub-bullets (EN + AR)", async ({ page }) => {
  await stubBackend(page, {});
  for (const [lang, head] of [["en", "The ? at the top of every screen"], ["ar", null]]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("help/home/");
    await expect(page.locator("#commons-home")).toBeVisible();
    // the section = the heading's following siblings up to the next heading
    const r = await page.evaluate(() => {
      const out = []; let n = document.getElementById("commons-home").nextElementSibling;
      while (n && !/^H[23]$/.test(n.tagName)) { out.push(n); n = n.nextElementSibling; }
      const withSub = out.flatMap((e) => Array.from(e.querySelectorAll("ul > li"))).filter((li) => li.querySelector(":scope > ul"));
      const q = withSub.find((li) => li.textContent.includes("?"));
      return { found: !!q, text: q ? q.firstChild.textContent : "", subs: q ? q.querySelectorAll(":scope > ul > li").length : 0,
        boldInP: out.filter((e) => e.tagName === "P").reduce((k, p) => k + p.querySelectorAll("b, strong").length, 0) };
    });
    expect(r.found, lang + ": the ? line is a bullet with sub-bullets").toBe(true);
    if (head) expect(r.text).toContain(head);
    // footer Help · its own tab · Safari from the iPhone Home Screen app (Zeeshan 2026-12-21)
    expect(r.subs, lang + ": three sub-bullets").toBe(3);
    expect(r.boldInP, lang + ": no bold inside paragraphs").toBe(0);
  }
});

