// HLF (docs/plans/HLF-contract.md): the "?" goes straight to its Help section (no pop-up), the footer Help link follows
// the screen, Help opens in the same tab unless a form has typed input, and My Home's install steps are bullets.
// Every module on (pre-launch rule); module off is its own test. The search × is in hlf-x.js + each module's spec.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, CONFIG, MEMBER } = require("./stub");
const { eventsBackend, adminBackend, courtsBackend, petsBackend, communityBackend, signIn, LIVE_ID, COURT_ID } = require("./backends");
const { marketBackend } = require("./market-backend");
const { helpLands, searchX } = require("./hlf-x");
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

test("HLF: the ? on Organizer Tools lands on the Organizers Help page (EN + AR); none on the lock screen", async ({ page }) => {
  await stubBackend(page, { rpc: on(adminBackend().rpc) });
  await signIn(page);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator("#jcHelpBtn")).toHaveCount(0);
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re(""));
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
    "join", "marketplace", "mkmine", "mkpost", "pet", "petedit", "pets", "pin", "reset", "signin", "start", "cats"].sort());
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

// ---------- rows 1b + 5: footer-only screens, footer elsewhere ----------
test("HLF: footer-only screens (no ?) send the footer Help to their section: Marketplace, adding a pet, the Commons home", async ({ page }) => {
  const mb = marketBackend({ borrow: true });
  await page.clock.install({ time: Date.parse("2026-12-14T06:30:00Z") });
  await stubBackend(page, { rpc: on(Object.assign({}, petsBackend().rpc, mb.rpc)) });
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  await expect(page.locator("#jcHelpBtn")).toHaveCount(0);                  // the Commons home (signed in): footer only
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re("home/#commons-home"));
  const footerOnly = async (target) => {
    await expect(page.locator("#jcHelpBtn")).toHaveCount(0);
    await expect(page.locator("#ftHelp")).toHaveAttribute("href", re(target));
  };
  await page.goto("marketplace/");
  await expect(page.locator("#mkList")).toBeVisible();
  await footerOnly("marketplace/#buy-sell");
  await page.locator("#mkList [data-open]").first().click();                // a listing's own page: no ? either
  await expect(page).toHaveURL(/listing=/);
  await expect(page.locator("#jcHelpBtn")).toHaveCount(0);
  await page.goto("marketplace/");
  await expect(page.locator("#mkList")).toBeVisible();
  await page.locator("#mktab-borrow").click();
  await footerOnly("marketplace/#borrow");
  await page.locator("#mktab-mine").click();
  await footerOnly("marketplace/#my-listings");
  await page.locator("#mktab-sell").click();
  await page.locator("#mkPost").click();
  await expect(page.locator("#mkTitle")).toBeVisible();
  await footerOnly("marketplace/#post-listing");
  await page.goto("pets/?tab=mine");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", re("pets/"));
  await page.locator("#ptAdd").click();
  await footerOnly("pets/#add-pet");
  await page.locator("#ftHelp").click();                                    // and it lands there
  await expect(page).toHaveURL(re("pets/#add-pet"));
  await expect(page.locator("article.legal #add-pet")).toBeVisible();
  await page.goto("pets/?tab=mine");                                        // editing a pet: footer only, same section
  await page.locator("#ptMine [data-pet]").first().click();
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptName")).toBeVisible();
  await footerOnly("pets/#add-pet");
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

test("HLF: footer Help on the signed-out Commons home goes to Getting Started; help/ where there is no key", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("");
  await expect(page.locator("#picker")).toBeVisible();
  await expect(page.locator("#jcHelpBtn")).toHaveCount(0);                  // the Commons home (signed out): footer only
  await expect(page.locator("#ftHelp")).toHaveAttribute("href", re("getting-started/"));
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

// ---------- row 6: same tab ----------
test("HLF: same tab when nothing is typed; Back returns", async ({ page, context }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  let popups = 0;
  context.on("page", () => popups++);
  await page.locator("#jcHelpBtn").click();
  await expect(page).toHaveURL(re("events/"));
  await page.goBack();
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await page.locator("#ftHelp").click();
  await expect(page).toHaveURL(re("events/"));
  await page.goBack();
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  expect(popups).toBe(0);
  await expect(page.locator("#jcHelpBtn")).not.toHaveAttribute("target", /./);
});

// ---------- row 7: typed input → new tab ----------
async function opensNewTab(page, link, target) {
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator(link).click()]);
  await tab.waitForLoadState();
  expect(tab.url()).toMatch(re(target));
  await expect(page.locator(link)).toHaveAttribute("target", "_blank");
  await expect(page.locator(link)).toHaveAttribute("rel", "noopener");
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await tab.close();
}

test("HLF: typed input in a form → Help opens in a new tab, nothing lost: Join (? and footer)", async ({ page }) => {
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

test("HLF: typed input in a form → Help opens in a new tab, nothing lost: new listing (footer, after a redraw too) and a new event (?)", async ({ page }) => {
  const mb = marketBackend();
  await page.clock.install({ time: Date.parse("2026-12-14T06:30:00Z") });
  await stubBackend(page, { rpc: on(Object.assign({}, mb.rpc, adminBackend({ scopes: ["events"] }).rpc)) });
  await signIn(page);
  await page.goto("marketplace/");
  await page.locator("#mkPost").click();
  await page.locator("#mkTitle").fill("Garden chairs");
  await opensNewTab(page, "#ftHelp", "marketplace/#post-listing");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await page.locator("#langBtn").click();                                   // the language switch redraws the form
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await opensNewTab(page, "#ftHelp", "marketplace/#post-listing");
  // rule 2 at node level (this form keeps its defaults on a redraw; some id-less / data-form forms don't): a typed field
  // whose text has become its default still counts as typed
  await page.locator("#mkTitle").evaluate((i) => { i.defaultValue = i.value; });
  await opensNewTab(page, "#ftHelp", "marketplace/#post-listing");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await page.locator("#langBtn").click();
  await page.goto("admin/");
  await page.locator("#newEv").click();
  await page.locator('[data-tpl="blank"]').click();
  await page.locator("#title_en").fill("Beach Clean");
  await opensNewTab(page, "#jcHelpBtn", "organizers/");
  await expect(page.locator("#title_en")).toHaveValue("Beach Clean");
});

test("HLF: typed input in an id-less form (data-form) still counts after a redraw writes it back (code review M1)", async ({ page }) => {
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

test("HLF: typing only in a search box keeps Help in the same tab", async ({ page, context }) => {
  await stubBackend(page, { rpc: on(petsBackend().rpc) });
  await signIn(page);
  await page.goto("pets/");
  await page.locator("#ptSearch").fill("mo");
  let popups = 0;
  context.on("page", () => popups++);
  await page.locator("#jcHelpBtn").click();
  await expect(page).toHaveURL(re("pets/"));
  expect(popups).toBe(0);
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
