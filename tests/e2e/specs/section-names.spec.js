// RM-b — renamable modules (server RM-a: jc_config_get 'labels', jc_admin_module_label_set).
// Plan: docs/plans/RM-renamable-modules.md. A NAME shows in the bar / tabs / Settings / Organizer Tools / Admins,
// a TITLE on the page heading, hub card and browser title (falls back to the name, then the built-in string).
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, CONFIG, MEMBER } = require("./stub");
const { adminBackend, signIn } = require("./backends");

const lastCall = (calls, name) => calls.filter((c) => c.name === name).pop();
const ON = { events: { enabled: true }, bookings: { enabled: true }, pets: { enabled: false } };
const SPORTS = {
  bookings: { name: { en: "Sports", ar: "الرياضة" }, title: { en: "Island Sports" } },
  events: { title: { en: "What's On", ar: "ما الجديد" } },
  pets: { title: { en: "Pets of Jubail", ar: "حيوانات الجبيل الأليفة" } },
};

// Premortem 2 (silent zero-output): a screen that prints a built-in module name directly would never show a
// rename. Only api.js (the fallback inside jcModName / jcModTitle) may read these keys.
test("no screen reads a built-in section name except through jcModName / jcModTitle", { tag: "@nobrowser" }, async () => {
  const fs = require("fs"), path = require("path");
  const root = path.join(__dirname, "../../../commons");
  const files = [];
  (function walk(d){ for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) { if (f !== "vendor") walk(p); }
    else if (p.endsWith(".js") && !/assets\/(api|strings)\.js$/.test(p)) files.push(p);
  } })(root);
  const bad = /jcT\("(module_(events|bookings|pets|community)|ev_title|feat_pets|adm_tab_(events|courts)|scope_(events|bookings|pets)|adm_ad_scope_(bookings|pets)|help_(events|courts|pets)_title)"\)/;
  // the concatenated / registry forms too — allowed only on lines marked RM-ok (the deliberate fallbacks)
  const bad2 = /jcT\("(scope_|adm_tab_|adm_ad_scope_)" \+|jcT\("help_" \+ \w+ \+ "_title"\)|jcT\(\w+\.label\)|jcT\(jcDest\(/;
  const hits = files.flatMap((p) => fs.readFileSync(p, "utf8").split("\n")
    .map((l, i) => (bad.test(l) || (bad2.test(l) && !/RM-ok/.test(l)) ? path.relative(root, p) + ":" + (i + 1) : null)).filter(Boolean));
  expect(hits).toEqual([]);
});

function residentBackend(opts = {}) {
  const st = { labels: opts.labels || {}, configFails: false, modules: opts.modules || ON };
  const rpc = {
    jc_config_get: () => (st.configFails ? raise("NETWORK_X") : ok(Object.assign({}, CONFIG, { modules: st.modules, labels: st.labels }))),
    jc_me_get: (a, c) => (c.signedIn ? ok(MEMBER) : raise("NOT_SIGNED_IN")),
    jc_events_list: () => ok([]),
    jc_my_history: () => ok([]),
    jc_facilities_list: () => ok([]),
    jc_my_bookings: () => ok([]),
  };
  return { st, rpc };
}
const barLabels = (page) => page.locator("#tabbar a span").allTextContents();

test("nothing renamed: today's labels everywhere; Pets is generic", async ({ page }) => {
  const b = residentBackend({ modules: Object.assign({}, ON, { pets: { enabled: true } }) });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect.poll(() => barLabels(page)).toEqual(["Commons", "Events", "Bookings", "Pets", "My Home"]);   // Pets has a page since R5b-1
  await expect(page.locator("#tiles .tile b")).toHaveText(["Events", "Bookings", "Pets", "The Community"]);   // HV2c: Explore tiles
});

test("renamed: bar, hub card, page heading, browser title — EN and AR, title falls back to the name", async ({ page }) => {
  const b = residentBackend({ labels: SPORTS });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect.poll(() => barLabels(page)).toEqual(["Commons", "Events", "Sports", "My Home"]);
  await expect(page.locator("#tabbar a[data-tab=bookings] span")).toHaveAttribute("dir", "auto");
  await expect(page.locator("#tiles .tile b")).toHaveText(["What's On", "Island Sports", "Pets of Jubail", "The Community"]);
  await page.setViewportSize({ width: 390, height: 800 });
  const tile = (k) => page.locator(`#tiles [data-tile="${k}"]`).evaluate((n) => {
    const r = document.createRange(); r.selectNodeContents(n.querySelector("b"));
    const c = [...r.getClientRects()], i = n.querySelector(".ico").getBoundingClientRect();
    return { lines: new Set(c.map((x) => Math.round(x.top))).size, below: c[0].top >= i.bottom, words: n.querySelector("b").textContent };
  });
  expect(await tile("bookings")).toMatchObject({ lines: 1, below: false });
  const title = await page.locator('#tiles [data-tile="bookings"]').evaluate((n) => {   // one that this font can only fit on a line of its own
    const b = n.querySelector("b"), t = n.querySelector(".tile"), css = getComputedStyle(t), r = document.createRange();
    b.style.whiteSpace = "nowrap";                                                 // the reload below draws it afresh
    const line = t.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), all = "Sports and Courts by the Sea";
    for (let i = 8; i <= all.length; i++) {
      b.textContent = all.slice(0, i); r.selectNodeContents(b);
      if (all[i - 1] !== " " && r.getBoundingClientRect().width > line - 15) return b.textContent;
    }
  });
  b.st.labels = { bookings: { title: { en: title } }, events: { title: { en: "Gatherings and Celebrations in Our Homes" } } };
  await page.reload();
  await expect(page.locator('#tiles [data-tile="bookings"] b')).toHaveText(title);
  expect(await tile("bookings")).toMatchObject({ lines: 1, below: true });          // RB3-b: too long beside its icon, whole below it
  const long = await tile("events");                                               // longer than a line: on, between words
  expect(long.lines).toBeGreaterThan(1);
  expect(await page.locator('#tiles [data-tile="events"] b').evaluate((n) => {
    const t = n.firstChild, top = (i) => { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); return Math.round(r.getBoundingClientRect().top); };
    return [...t.data].filter((c, i) => i && /\S/.test(c) && /\S/.test(t.data[i - 1]) && top(i) !== top(i - 1)).length;
  })).toBe(0);
  b.st.labels = { cats: { name: { en: "Street Cats" }, title: { en: "Our Community Cats" } } };      // Cats: the bar's name, not the title
  b.st.modules = Object.assign({}, ON, { cats: { enabled: true } });
  await page.reload();
  await expect(page.locator('#tiles [data-tile="cats"] b')).toHaveText("Street Cats");
  b.st.labels = SPORTS; b.st.modules = ON;

  await page.goto("bookings/");
  await expect(page.locator("h1")).toHaveText("Island Sports");
  await expect(page).toHaveTitle(/^Island Sports — /);
  await expect(page.locator(".subtabs")).toHaveAttribute("aria-label", "Sports");

  await page.goto("events/");
  await expect(page.locator("h1")).toHaveText("What's On");
  await expect(page).toHaveTitle(/^What's On — /);

  await page.locator("#langBtn").click();                       // Arabic: no AR title for Sports → its AR name
  await expect.poll(() => barLabels(page)).toEqual(["كومنز", "الفعاليات", "الرياضة", "منزلي"]);
  await expect(page.locator("h1")).toHaveText("ما الجديد");
  await page.goto("bookings/");
  await expect(page.locator("h1")).toHaveText("الرياضة");
});

test("Help link and Settings use the section name", async ({ page }) => {
  const b = residentBackend({ labels: SPORTS });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("bookings/");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/bookings\/$/);   // HLF: no sheet; a link to the section
  await page.goto("home/?tab=app#bar");
  await expect(page.locator('#shellSec li[data-dest="bookings"] .nm')).toHaveText("Sports");
  await expect(page.locator('label[for="start-bookings"], #shellSec .starts label').filter({ hasText: "Sports" })).toHaveCount(1);
});

test("module off: the page says so without naming the section", async ({ page }) => {
  const b = residentBackend({ labels: SPORTS, modules: { events: { enabled: true }, bookings: { enabled: false }, pets: { enabled: false } } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("bookings/");
  await expect(page.locator("h1")).toHaveText("Island Sports");
  await expect(page.locator("#bkOff")).toHaveText("This section isn't open in your community right now.");
  // RB3-j: what is open, and only that
  await expect(page.locator(".placeopen")).toHaveText("Here is what is open:");
  await expect(page.locator(".jcplace a.setrow")).toHaveCount(1);
  await expect(page.locator(".jcplace a.setrow")).toHaveAttribute("href", "../events/");
  await expect(page.locator(".jcplace a.setrow b")).toHaveText("What's On");
  await expect(page.locator(".jcplace a.setrow small")).toHaveText("What's on, mapped");
});

test("config fails on a later page: the last names this browser saw, never the old ones", async ({ page }) => {
  const b = residentBackend({ labels: SPORTS });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect.poll(() => barLabels(page)).toContain("Sports");
  b.st.configFails = true;
  await page.goto("bookings/");
  await expect(page).toHaveTitle(/^Island Sports — /);
});

test("a renamed community, then names cleared: the built-in labels come back", async ({ page }) => {
  const b = residentBackend({ labels: SPORTS });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect.poll(() => barLabels(page)).toContain("Sports");
  b.st.labels = {};
  await page.reload();
  await expect.poll(() => barLabels(page)).toEqual(["Commons", "Events", "Bookings", "My Home"]);
});

// ---------- one line per bar button (OLB, Zeeshan 2026-12-28) ----------
const BAR_KEYS = ["commons", "events", "bookings", "pets", "cats", "community", "marketplace", "borrow", "admin"];
const ALL_ON = Object.fromEntries(BAR_KEYS.slice(1, -1).map((k) => [k, { enabled: true }]));
// What is wrong with the bar on screen now: a label on two lines, cut off, or a button off the screen or on its neighbour.
// Runs in the page. (The screen's width, not innerWidth: that grows with an overflow.)
function barFaults(){
  const W = document.documentElement.clientWidth, out = [];
  let last = null;
  document.querySelectorAll("#tabbar a").forEach((a) => {
    const s = a.querySelector("span"), t = s.textContent, box = a.getBoundingClientRect();
    const words = document.createRange(); words.selectNodeContents(s);
    const tops = new Set([...words.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
    if (!t) out.push("a button has no label");
    if (tops.size !== 1) out.push(`"${t}" takes ${tops.size} lines`);
    if (words.getBoundingClientRect().width > s.getBoundingClientRect().width + 0.1) out.push(`"${t}" is cut off`);
    if (box.left < -0.5 || box.right > W + 0.5) out.push(`"${t}" is off the screen`);
    if (last && box.left < last.right - 0.5 && box.right > last.left + 0.5) out.push(`"${t}" is on top of its neighbour`);
    last = box;
  });
  return out;
}
function splitWords(sel){
  const out = [];
  document.querySelectorAll(sel).forEach((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) for (const m of n.data.matchAll(/\S+/g)) {
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      if (new Set([...r.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round(c.top))).size > 1) out.push(m[0]);
    }
  });
  return out;
}
function organizerBackend(labels, tabs) {
  const me = Object.assign({}, MEMBER, { admin_scopes: ["community"],
    account: Object.assign({}, MEMBER.account, { prefs: { shell: { v: 1, tabs, start: "commons", known: BAR_KEYS, hdr: 1 } } }) });
  const b = residentBackend({ labels, modules: ALL_ON });
  b.rpc.jc_me_get = (a, c) => (c.signedIn ? ok(me) : raise("NOT_SIGNED_IN"));
  return b;
}

for (const lang of ["en", "ar"]) {
  test(`every bar a person can choose has one-line labels at 320, 360 and 390 px (${lang})`, async ({ page }) => {
    await stubBackend(page, { rpc: organizerBackend({}, ["commons", "events", "bookings", "community"]).rpc });
    if (lang === "ar") await page.addInitScript(() => localStorage.setItem("jc_lang", "ar"));
    await signIn(page);
    await expect.poll(() => barLabels(page)).toEqual(lang === "en"
      ? ["Commons", "Events", "Bookings", "Community", "My Home"] : ["كومنز", "الفعاليات", "الحجوزات", "المجتمع", "منزلي"]);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      await expect.poll(() => page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
      const seen = await page.evaluate(([keys, modules, faults]) => {
        const check = new Function("return (" + faults + ")()"), bad = new Set();
        let bars = 0;
        for (let a = 0; a < keys.length; a++) for (let b = a + 1; b < keys.length; b++)
          for (let c = b + 1; c < keys.length; c++) for (let d = c + 1; d < keys.length; d++) {
            JC_ME.account.prefs.shell.tabs = [keys[a], keys[b], keys[c], keys[d]];
            jcTabBar("", "commons", { modules });
            if (document.querySelectorAll("#tabbar a").length === 5) bars++;
            check().forEach((x) => bad.add(x));
          }
        return { bars, bad: [...bad] };
      }, [BAR_KEYS, ALL_ON, barFaults.toString()]);
      expect(seen, `${width} px`).toEqual({ bars: 126, bad: [] });     // every 4 of the 9, + My Home
    }
  });
}

// The caps (EN 14 / AR 18) must fit a full 5-button bar. Worst cases: two long words, and one long word.
for (const [lang, names] of [
  ["en", { events: "Island Happens", bookings: "Racquet Sports" }],
  ["en", { events: "Neighbourhoods", bookings: "Sportsfacility" }],
  ["ar", { events: "فعاليات جبيل كلها", bookings: "ملاعب الجبيل الأول" }],
]) {
  for (const width of [320, 360]) {
    test(`longest names fit the bar on one line at ${width} px (${lang}: ${names.events} / ${names.bookings})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      const labels = {
        events: { name: { en: lang === "en" ? names.events : "Events2", ar: lang === "ar" ? names.events : "فعاليات" } },
        bookings: { name: { en: lang === "en" ? names.bookings : "Courts2", ar: lang === "ar" ? names.bookings : "ملاعب" } },
      };
      await stubBackend(page, { rpc: organizerBackend(labels, ["commons", "events", "bookings", "admin"]).rpc });
      if (lang === "ar") await page.addInitScript(() => localStorage.setItem("jc_lang", "ar"));
      await signIn(page);
      await expect(page.locator("#tabbar a")).toHaveCount(5);
      await expect.poll(() => barLabels(page)).toContain(names.bookings);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(barFaults)).toEqual([]);
      const pad = await page.evaluate(() => [parseFloat(getComputedStyle(document.body).paddingBottom), document.getElementById("tabbar").offsetHeight]);
      expect(pad[0], "the page keeps clear of the bar").toBeGreaterThanOrEqual(pad[1]);
      // the same names on Commons home's tiles: no word split across lines, and the page no wider than the phone
      expect(await page.evaluate(splitWords, "a.tile b")).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/bar-${lang}-${width}-${names.events.replace(/\s/g, "")}.png` });
    });
  }
}

// A wider font than ours (CI's Linux WebKit Arabic font is), simulated with wider word gaps: the whole bar gets smaller
// text, so the names still fit on one line.
test("names that don't fit get smaller text, still on one line (wide font)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const labels = { events: { name: { en: "Events2", ar: "فعاليات جبيل كلها" } }, bookings: { name: { en: "Courts2", ar: "ملاعب الجبيل الأول" } } };
  await stubBackend(page, { rpc: organizerBackend(labels, ["commons", "events", "bookings", "admin"]).rpc });
  await page.route("**/assets/tabbar.css", async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, body: (await r.text()) + "\n.tabbar a span{word-spacing:16px}" });
  });
  await page.addInitScript(() => localStorage.setItem("jc_lang", "ar"));
  await signIn(page);
  await expect(page.locator("#tabbar a")).toHaveCount(5);
  await expect(page.locator("#tabbar")).toHaveClass(/\btight\b/);
  expect(await page.evaluate(barFaults)).toEqual([]);
});

// Too wide even at the smaller size: the text steps down further until nothing is cut (OLB)
test("names too wide for the smaller text step down again, and none is cut (wide font)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const labels = { events: { name: { en: "Neighbourhoods", ar: "فعاليات" } }, bookings: { name: { en: "Sportsfacility", ar: "ملاعب" } } };
  await stubBackend(page, { rpc: organizerBackend(labels, ["commons", "events", "bookings", "admin"]).rpc });
  await page.route("**/assets/tabbar.css", async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, body: (await r.text()) + "\n.tabbar a span{letter-spacing:.08em}" });
  });
  await signIn(page);
  await expect(page.locator("#tabbar a")).toHaveCount(5);
  const size = () => page.evaluate(() => parseFloat(document.getElementById("tabbar").style.getPropertyValue("--tab-size")));
  await expect.poll(size).toBeLessThan(9.5);
  expect(await size()).toBeGreaterThanOrEqual(8);
  expect(await page.evaluate(barFaults)).toEqual([]);
});

test("a renamed Community shows its own name in the bar", async ({ page }) => {
  await stubBackend(page, { rpc: organizerBackend({ community: { name: { en: "Residents", ar: "السكان" } } }, ["commons", "events", "community"]).rpc });
  await signIn(page);
  await expect.poll(() => barLabels(page)).toEqual(["Commons", "Events", "Residents", "My Home"]);
});

// ---------- Organizer Tools → Community → Section Names ----------
function namesBackend(opts = {}) {
  const ab = adminBackend({ scopes: opts.scopes || ["community"] });
  const st = Object.assign(ab.st, { labels: opts.labels || {}, fail: null });
  const rpc = Object.assign({}, ab.rpc, {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: opts.modules || ON, labels: st.labels })),
    jc_admin_module_label_set: (a) => {
      if (!st.scopes.includes("community")) return raise("NOT_ADMIN");
      if (st.fail) return raise(st.fail);
      const e = {};
      if (a.p_name_en) e.name = { en: a.p_name_en, ar: a.p_name_ar };
      if (a.p_title_en || a.p_title_ar) e.title = Object.assign({}, a.p_title_en ? { en: a.p_title_en } : {}, a.p_title_ar ? { ar: a.p_title_ar } : {});
      st.labels = Object.assign({}, st.labels);
      if (Object.keys(e).length) st.labels[a.p_module] = e; else delete st.labels[a.p_module];
      return ok(st.labels);
    },
  });
  return { st, rpc };
}
async function openNames(page, sec) {
  await page.goto("admin/?tab=community");
  await page.locator("#mnOpen").click();
  await expect(page.locator("h1")).toHaveText("Section Names");
  if (sec) await page.locator('[data-mnpick="' + sec + '"]').click();
}

test("community admin renames Courts: exact RPC, bar + tab follow at once, counter, Reset", async ({ page }) => {
  const b = namesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page);
  // first the list of sections (one long scroll was hard to use — Zee 2026-11-11); no boxes until one is picked
  await expect(page.locator("[data-mnpick] .nm")).toHaveText(["Events", "Bookings", "Pets", "The Community"]);
  await expect(page.locator("[data-mnpick] .cur")).toHaveText(["Usual Name", "Usual Name", "Usual Name", "Usual Name"]);
  await expect(page.locator("form[data-mn]")).toHaveCount(0);
  await page.locator('[data-mnpick="bookings"]').click();
  await expect(page.locator("form[data-mn]")).toHaveCount(1);
  const f = page.locator('form[data-mn="bookings"]');
  await expect(f.locator("[data-mnreset]")).toHaveCount(0);
  await expect(f.locator('[data-f="name_en"]')).toHaveAttribute("maxlength", "14");
  await expect(f.locator('[data-f="name_ar"]')).toHaveAttribute("maxlength", "18");
  await f.locator('[data-f="name_en"]').fill("Sports");
  await expect(f.locator('[data-count="name_en"]')).toHaveText("6/14");
  await f.locator('[data-f="name_ar"]').fill("الرياضة");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("#msg")).toHaveText("Saved. Everyone sees “Sports” the next time they open Commons.");
  expect(lastCall(calls, "jc_admin_module_label_set").args).toEqual(
    { p_module: "bookings", p_name_en: "Sports", p_name_ar: "الرياضة", p_title_en: "", p_title_ar: "" });
  await expect(page.locator("#tabbar a[data-tab=bookings] span")).toHaveText("Sports");
  await expect(page.locator('form[data-mn="bookings"] [data-f="name_en"]')).toHaveValue("Sports");
  await page.locator("#jcBackBtn").click();                                // back to the list, which shows the new name
  await expect(page.locator('[data-mnpick="bookings"] .cur')).toHaveText("Sports");
  await page.locator('[data-mnpick="bookings"]').click();

  await page.locator('form[data-mn="bookings"] [data-mnreset]').click();
  await expect(page.locator("#tabbar a[data-tab=bookings] span")).toHaveText("Bookings");
  expect(lastCall(calls, "jc_admin_module_label_set").args).toEqual(
    { p_module: "bookings", p_name_en: "", p_name_ar: "", p_title_en: "", p_title_ar: "" });
  await expect(page.locator('form[data-mn="bookings"] [data-mnreset]')).toHaveCount(0);
});

test("a refused name says why and keeps what was typed; a language switch keeps it too", async ({ page }) => {
  const b = namesBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page, "pets");
  b.st.fail = "RESERVED_NAME";
  const f = () => page.locator('form[data-mn="pets"]');
  await f().locator('[data-f="name_en"]').fill("Account");
  await f().locator('[data-f="name_ar"]').fill("حسابي");
  await f().getByRole("button", { name: "Save" }).click();
  await expect(page.locator("#msg")).toHaveText("That name is already used elsewhere in the app. Choose another.");
  await expect(f().locator('[data-f="name_en"]')).toHaveValue("Account");
  await page.locator("#langBtn").click();
  await expect(f().locator('[data-f="name_ar"]')).toHaveValue("حسابي");
  await expect(f().locator('[data-f="name_ar"]')).toHaveAttribute("dir", "rtl");
});

test("renamed sections in Organizer Tools: tab, scope line, Admins heading", async ({ page }) => {
  const b = namesBackend({ labels: SPORTS });
  b.rpc.jc_module_admins_list = (a) => ok({ scope: a.p_scope, admins: [], links: [] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await expect(page.locator("#atab-courts")).toHaveText("Sports");
  await page.locator("#adOpen").click();
  await expect(page.locator("h2.group")).toHaveText(["Community admins", "Event organizers", "Sports admins", "Pets admins"]);
});

test("Section Names is for community admins only", async ({ page }) => {
  const b = namesBackend({ scopes: ["events"] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await expect(page.locator("#atab-community")).toBeVisible();
  await expect(page.locator("#mnOpen")).toHaveCount(0);
});

// Review M4: '&' and an apostrophe are allowed by the server — shown literally everywhere, never as markup.
test("a name with & and ' shows literally in the bar, aria-labels and the browser title", async ({ page }) => {
  const b = residentBackend({ labels: { bookings: { name: { en: "R&D 'Club'", ar: "النادي" } } } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect(page.locator("#tabbar a[data-tab=bookings] span")).toHaveText("R&D 'Club'");
  await expect(page.locator("#tabbar a")).toHaveCount(4);
  await page.goto("bookings/");
  await expect(page).toHaveTitle(/^R&D 'Club' — /);
  await expect(page.locator(".subtabs")).toHaveAttribute("aria-label", "R&D 'Club'");
  await page.goto("home/?tab=app#bar");
  await expect(page.locator('#shellSec li[data-dest="bookings"] [data-act="toggle"]')).toHaveAttribute("aria-label", "Show R&D 'Club' in the bar");
});

test("another community's cached names never show; built-in labels while the config fails", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jc_labels", JSON.stringify({ id: "elsewhere", labels: { bookings: { name: { en: "Elsewhere", ar: "مكان" } } } })));
  const b = residentBackend();
  b.st.configFails = true;
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("bookings/");
  await expect(page).toHaveTitle(/^Bookings — /);
});

test("losing community admin mid-save: no stale editor, back to what this person can still do", async ({ page }) => {
  const b = namesBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page, "bookings");
  b.st.scopes = ["events"];
  const f = page.locator('form[data-mn="bookings"]');
  await f.locator('[data-f="name_en"]').fill("Sports");
  await f.locator('[data-f="name_ar"]').fill("الرياضة");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("#mnOpen")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Organizer Tools");
  expect(calls.filter((c) => c.name === "jc_me_get").length).toBeGreaterThan(1);
});

test("Back while a save is in flight is ignored; then Back goes to the list, then Organizer Tools", async ({ page }) => {
  const b = namesBackend();
  let release;
  const inner = b.rpc.jc_admin_module_label_set;
  b.rpc.jc_admin_module_label_set = (a) => new Promise((r) => { release = () => r(inner(a)); });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page, "bookings");
  const f = page.locator('form[data-mn="bookings"]');
  await f.locator('[data-f="name_en"]').fill("Sports");
  await f.locator('[data-f="name_ar"]').fill("الرياضة");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(f.getByRole("button", { name: "Save" })).toBeDisabled();
  await page.locator("#jcBackBtn").click();                                // ignored while the save is in flight
  await expect(f).toBeVisible();
  await expect.poll(() => typeof release).toBe("function");
  release();
  await expect(page.locator("#tabbar a[data-tab=bookings] span")).toHaveText("Sports");   // the bar follows
  await expect(page.locator("#msg")).toHaveText("Saved. Everyone sees “Sports” the next time they open Commons.");
  await page.locator("#jcBackBtn").click();                                // then: the list…
  await expect(page.locator("[data-mnpick]")).toHaveCount(4);
  await page.locator("#jcBackBtn").click();                                // …then Organizer Tools
  await expect(page.locator("h1")).toHaveText("Organizer Tools");
  await expect(page.locator("form[data-mn]")).toHaveCount(0);
});

// MK-c (shared change A7): Marketplace can be renamed while it is switched on
test("Section Names lists Marketplace only while it is on", async ({ page }) => {
  const b = namesBackend({ modules: Object.assign({}, ON, { marketplace: { enabled: true } }) });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page);
  await expect(page.locator("[data-mnpick] .nm")).toHaveText(["Events", "Bookings", "Pets", "Marketplace", "The Community"]);
  await page.locator('[data-mnpick="marketplace"]').click();
  await expect(page.locator('form[data-mn="marketplace"]')).toBeVisible();
});

// MK-d (shared change A8): Borrow likewise, on its own switch
test("Section Names lists Borrow only while it is on, apart from Marketplace", async ({ page }) => {
  const b = namesBackend({ modules: Object.assign({}, ON, { borrow: { enabled: true } }) });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page);
  await expect(page.locator("[data-mnpick] .nm")).toHaveText(["Events", "Bookings", "Pets", "Borrow", "The Community"]);
  await page.locator('[data-mnpick="borrow"]').click();
  await expect(page.locator('form[data-mn="borrow"]')).toBeVisible();
});

test("Section Names leaves Marketplace out while it is off", async ({ page }) => {
  const b = namesBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openNames(page);
  await expect(page.locator('[data-mnpick="marketplace"]')).toHaveCount(0);
});
