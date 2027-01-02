// HLP — the Help site (docs/plans/HLP-contract.md rows 1–11): index + search, every page EN and AR, the guide names only
// real buttons, links resolve, axe, the install page's step pictures, the hide rule for modules that are off.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("./axe").AxeBuilder;
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, CONFIG } = require("./stub");
const { fakePush } = require("./push-backend");
const { loadStrings, loadHelp, ROOT } = require("./strings-load");
const HCR = require("./hcr-rows");

const H = loadHelp();
const S = loadStrings();
const SLUGS = H.pages.map((p) => p.slug);
const GUIDES = SLUGS.filter((s) => !H.pages.find((p) => p.slug === s).external);

// contract row 2: the topics each page must have, as section ids
const IDS = {
  "getting-started": "code account claim-home pin-home sign-in forgot-password app",
  home: "commons-home my-home household account bottom-bar start-page language leave-delete",
  events: "list sign-up map homes-list my-sign-up event-night reports",
  notifications: "kinds turn-on sections blocked for-you turn-off digest",
  privacy: "neighbours household organizers admins your-data policy",
  bookings: "places list-map book my-bookings private limits official organizers",
  pets: "directory my-pets add-pet missing report-seeing out-alone stray-cats organizers",
  cats: "what report-stray my-reports protocols volunteers coordinators",
  community: "map homes places parcels info organizers",
  marketplace: "buy-sell post-listing my-listings borrow report organizers",
  organizers: "levels community-admin event-organizers event-admins module-admins programmes get-access scenarios s-member-left s-helper s-wrong-pin s-out-of-treats s-locked s-remove-signup s-link-stops",
  "organizers/events": "new-event questions publish sign-ups announcement event-night close",
  "organizers/community": "admins households codes announcement health section-names modules info-pages places requests feedback admin-log",
};
const MODS = ["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"];
const cfg = (on) => Object.assign({}, CONFIG, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: on.includes(m) }])) });
const ALL_ON = cfg(MODS);

async function open(page, url, { lang, config = ALL_ON, status } = {}) {
  if (lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const rpc = { jc_config_get: () => (status ? { status, body: { message: "x" } } : ok(config)) };
  const st = await stubBackend(page, { rpc });
  await page.goto(url);
  await expect(page.locator("h1")).toBeVisible();
  return st;
}
const dictText = (l, k) => S[l][k].replace(/\s*\(?\{[a-z]\}\)?$/, "");
const sectionIds = (page) => page.locator("article.legal h2[id], article.legal h3[id]").evaluateAll((els) => els.map((e) => e.id));
const blockCounts = (page) => page.locator("article.legal").evaluate((a) => {
  const out = {}; let cur = "";
  for (const e of a.children) { if (/^H[23]$/.test(e.tagName)) { cur = e.id; out[cur] = 0; } else if (cur) out[cur] += e.tagName === "P" ? 1 : e.querySelectorAll("li").length || 1; }
  return out;
});

// ---------- row 9: the structure takes a page with one entry ----------
test("every page in the list has a folder, an index.html and text in both languages", { tag: "@nobrowser" }, () => {
  for (const p of H.pages) {
    expect(fs.existsSync(path.join(ROOT, "help", p.slug, "index.html")), p.slug).toBe(true);
    for (const l of ["en", "ar"]) expect(H.text[p.slug] && H.text[p.slug][l] && H.text[p.slug][l].title, p.slug + " " + l).toBeTruthy();
  }
  expect(fs.existsSync(path.join(ROOT, "help", "index.html"))).toBe(true);
  expect(SLUGS.length).toBe(14);
});

// ---------- row 4: the guide names only real buttons ----------
test("every {{key}} in the guide is a real app string in EN and AR; no hand-typed bold; no stray markup", { tag: "@nobrowser" }, () => {
  for (const [slug, t] of Object.entries(H.text)) for (const l of ["en", "ar"]) {
    const strs = [];
    for (const s of t[l].sections || []) { strs.push(s.h); for (const b of s.b) typeof b === "string" ? strs.push(b) : strs.push(...(b[0] === "note" ? [b[1]] : b[0] === "say" ? ["{{" + b[1] + "}}"] : b[1].flat(2))); }
    for (const s of strs) {
      for (const m of s.matchAll(/\{\{([a-z0-9_]+)\}\}/g)) {
        const v = S[l][m[1]];
        expect(v, `${slug} ${l} {{${m[1]}}}`).toBeTruthy();
        expect(v.replace(/\s*\(?\{[a-z]\}\)?$/, ""), `${slug} ${l} {{${m[1]}}} has a placeholder in the middle`).not.toMatch(/\{[a-z]\}/);
      }
      expect(s, `${slug} ${l}`).not.toMatch(/\*\*|\[\[(?![a-z/-]+(#[a-z-]+)?\]\])|TODO|CONFIRM/);
      for (const m of s.matchAll(/\[\[([a-z/-]+)(?:#([a-z-]+))?\]\]/g)) {
        expect(H.text[m[1]], `${slug} links to ${m[1]}`).toBeTruthy();
        if (m[2]) expect((H.text[m[1]][l].sections || []).map((x) => x.id), `${slug} → ${m[1]}#${m[2]}`).toContain(m[2]);
      }
    }
  }
  // HCR row 7: each section names the same app labels in both languages
  const keys = (s) => (JSON.stringify([s.h, s.b]).match(/\{\{[a-z0-9_]+\}\}|\["say","[a-z0-9_]+"/g) || []).sort();
  for (const [slug, t] of Object.entries(H.text)) (t.en.sections || []).forEach((s, i) =>
    expect(keys(t.ar.sections[i]), `${slug}#${s.id}: the same {{keys}} in Arabic`).toEqual(keys(s)));
});

// ---------- HCR rows 1, 5, 10: the help-copy fixes (the table and what "shared" means: hcr-rows.js) ----------
test("HCR row 1: every fix in Help and the string packs is in, EN + AR, and the list matches the contract", { tag: "@nobrowser" }, () => {
  const docs = path.join(ROOT, "../docs");       // found by name: the plan may move to another docs folder
  const contract = fs.readFileSync(path.join(docs, fs.readdirSync(docs, { recursive: true }).find((f) => path.basename(f) === "HCR-contract.md")), "utf8");
  const marked = contract.split("\n").filter((l) => /^\| HCR-\d\d \| yes/.test(l)).map((l) => l.split("|").map((c) => c.trim()));
  const ids = (re) => marked.filter((c) => re.test(c[3])).map((c) => c[1]).sort();
  const inTable = (half) => [...new Set(HCR.ROWS.filter((r) => half(r.half)).map((r) => r.id))].sort();
  expect(inTable((h) => h !== "shared"), "findings with a Help or pack fix").toEqual(ids(/\bHelp\b|\bpack\b/));
  expect(inTable((h) => h === "shared"), "findings with a shared fix (HCR-44: hlf-help.spec.js)").toEqual(ids(/\bshared\b/).filter((i) => i !== "HCR-44"));
  for (const r of HCR.ROWS.filter((x) => x.half !== "shared")) expect.soft(HCR.problems(r, { S, H }), HCR.name(r)).toEqual([]);
});
test("HCR row 10: the shared fixes are all in, EN + AR", { tag: "@nobrowser" }, () => {
  for (const r of HCR.ROWS.filter((x) => x.half === "shared")) expect.soft(HCR.problems(r, { S, H }), HCR.name(r)).toEqual([]);
});

// NTF-a row 10: Help → Notifications names every kind as its switch does and says when it is sent in the same words as
// the screen, with the night rule; Bookings, Pets, Marketplace and Borrow point there. The kinds are read from push.js, so a new one must be added here too
test("NTF-a: Help lists every notification with the screen's own words, EN and AR", { tag: "@nobrowser" }, () => {
  const src = fs.readFileSync(path.join(ROOT, "assets/push.js"), "utf8").split("var JC_PUSH_MODULES = [")[1].split("\n];")[0];
  const kinds = [...src.matchAll(/\{ k: "([a-z_]+)"(, org: true)?/g)];
  expect(kinds).toHaveLength(28);
  for (const l of ["en", "ar"]) {
    const list = H.text.notifications[l].sections.find((x) => x.id === "kinds").b;
    const said = list[1][1].flatMap((g) => g[1]);
    // each group under the name it has on the screen: the section's own (JC_MOD_NAME), or its title (NTF-c)
    const names = Object.fromEntries([...fs.readFileSync(path.join(ROOT, "assets/api.js"), "utf8").match(/JC_MOD_NAME *= *\{([^}]*)\}/)[1].matchAll(/(\w+): "(\w+)"/g)].map((m) => [m[1], m[2]]));
    expect(list[1][1].map((g) => g[0])).toEqual([...src.matchAll(/\{ key: "(\w+)"[^\[]*?(?:title: "(\w+)")?, (?:roles|kinds): \[/g)].map((m) => `{{${m[2] || names[m[1]]}}}:`));
    // whom it is for, where that isn't everyone: Cats volunteers aren't organizers and don't get the flagged problem, community admins get every Cats kind (push_role_covers), and Organizer Tools' own are for community admins (NTF-c)
    const only = (k) => (k === "cat_problem" ? [" (only for Cats coordinators and community admins)", " (لمنسّقي القطط ومشرفي المجتمع فقط)"] :
      k.startsWith("cat_") ? [" (only for the Cats programme and community admins)", " (لبرنامج القطط ومشرفي المجتمع فقط)"] : k.startsWith("admin_") ? [" (only for community admins)", " (لمشرفي المجتمع فقط)"] : [" (only for organizers)", " (للمنظّمين فقط)"])[l === "en" ? 0 : 1];
    expect(said).toEqual(kinds.map(([, k, org]) => `{{wp_kind_${k}}}${org ? only(k) : ""}: ${S[l]["wp_when_" + k]}`));
    expect(JSON.stringify(list), l).toContain('["say","wp_quiet"]');
    for (const [slug, id] of [["bookings", "my-bookings"], ["pets", "missing"], ["marketplace", "my-listings"], ["marketplace", "borrow"],
      ["home", "household"], ["cats", "volunteers"], ["cats", "coordinators"], ["marketplace", "organizers"], ["organizers/community", "health"]])
      expect(JSON.stringify(H.text[slug][l].sections.find((x) => x.id === id).b), `${slug} ${l}`).toContain("[[notifications#kinds]]");
    // NTF-c row 14: each of the eight is named, as its switch is, on the page of what it is about
    for (const [slug, id, own] of [["home", "household", ["home_member"]], ["cats", "volunteers", ["cat_report", "cat_vet_due", "cat_incident"]], ["cats", "coordinators", ["cat_vet_due", "cat_problem"]], ["organizers/community", "households", ["admin_full"]],
      ["marketplace", "organizers", ["admin_reports"]], ["organizers/community", "health", ["admin_pin", "admin_left", "admin_moderation"]]])
      for (const k of own) expect(JSON.stringify(H.text[slug][l].sections.find((x) => x.id === id).b), `${slug} ${l} ${k}`).toContain(`{{wp_kind_${k}}}`);
    // NTF-b row 10: the two sections name theirs as the switches are
    for (const [id, m] of [["my-listings", "marketplace"], ["borrow", "borrow"]]) {
      const own = src.split(`key: "${m}"`)[1].split("]")[0].match(/k: "[a-z_]+"/g).map((x) => x.slice(4, -1));
      expect(own.length).toBeGreaterThan(1);
      for (const k of own) expect(JSON.stringify(H.text.marketplace[l].sections.find((x) => x.id === id).b), `${id} ${l}`).toContain(`{{wp_kind_${k}}}`);
    }
  }
});

// DIG: Help → Notifications → Email Digest gives the steps by the screen's own buttons, and names the button in the email as the email does
test("DIG: Help says how to turn the digest on, what is in it and how to stop it, EN and AR", { tag: "@nobrowser" }, () => {
  const words = fs.readFileSync(path.join(ROOT, "email/words.js"), "utf8");
  for (const [l, stop] of [["en", "Stop These Emails"], ["ar", "أوقف هذه الرسائل"]]) {
    const text = JSON.stringify(H.text.notifications[l].sections.find((x) => x.id === "digest").b);
    for (const k of ["mh_tab_app", "dig_title", "dig_how_daily", "dig_how_weekly", "dig_code_btn", "dig_code_ok", "dig_code_new", "dig_off"]) expect(text, `${l} ${k}`).toContain(`{{${k}}}`);
    for (const k of ["daily", "weekly", "hours", "none", "urgent"]) expect(text, `${l} ${k}`).toContain(`["say","dig_when_${k}"]`);
    expect(words, "the email page's own word").toContain(`"${stop}"`);
    expect(text).toContain(stop);
    expect(text, "the mail app's own button stops it too (proved live 2027-01-02)").toContain(l === "en" ? "its own Unsubscribe button" : "زر إلغاء الاشتراك الخاص به");
    const rows = H.text.home[l].sections.find((x) => x.id === "app").b.flat(3).filter((x) => /^\{\{\w+\}\}:/.test(x)).map((x) => x.match(/\w+/)[0]);
    expect(rows.slice(0, 2), "its own row, right under Notifications").toEqual(["wp_title", "dig_title"]);
  }
});

// FRM-d row 6: Notifications › For You and notifications names the Start Here cards (what, first two weeks, Dismiss on
// this phone, the pin card going once pinned), and the sign-up path says it ends on the Commons home; EN and AR alike
test("FRM-d: the Start Here cards are in For You and notifications and at the end of sign-up, EN and AR", { tag: "@nobrowser" }, () => {
  const flat = (sec) => sec.b.map((b) => (typeof b === "string" ? b : b[0] === "note" ? b[1] : JSON.stringify(b[1]))).join(" ");
  for (const l of ["en", "ar"]) {
    const fy = H.text.notifications[l].sections.find((x) => x.id === "for-you");
    for (const k of ["frmd_k", "frmd_ev_t", "frmd_pin_t", "frmd_dismiss", "hv2_fy"]) {
      expect(flat(fy), `${l} for-you {{${k}}}`).toContain("{{" + k + "}}");
      expect(S[l][k], `${l} ${k}`).toBeTruthy();
    }
    const pin = H.text["getting-started"][l].sections.find((x) => x.id === "pin-home");
    expect(flat(pin), `${l} pin-home`).toContain("{{frmd_k}}");
  }
});

// ---------- row 1: the index ----------
test("index, EN: the fourteen topics in three groups, only jc_config_get asked, search works", async ({ page }) => {
  const st = await open(page, "help/");
  await expect(page.locator("h1")).toHaveText("Help");
  await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14);
  await expect(page.locator("h2.group")).toHaveText(["Start here", "Sections of Commons", "Organizers"]);
  await expect(page.locator('a.setrow[data-page="install"]')).toHaveAttribute("href", /help\/install\/$/);
  const asked = st.calls.map((c) => c.name);
  expect(asked.every((n) => n === "jc_config_get"), asked.join()).toBe(true);
  expect(st.escaped).toEqual([]);

  await page.locator("#helpQ").fill("sign up");
  const res = page.locator("#helpResults a.setrow");
  expect(await res.count()).toBeGreaterThan(0);
  await expect(page.locator("#helpTopics")).toBeHidden();
  const first = await res.first().getAttribute("href");
  expect(first).toMatch(/help\/[a-z/-]+\/#[a-z-]+$/);
  await page.locator("#helpQ").fill("zzzzqq");
  await expect(page.locator("#helpNone")).toHaveText("Nothing matches.");
  await page.locator("#helpQ").fill("");
  await expect(page.locator("#helpTopics")).toBeVisible();
});

test("LGT-e: Help says Commons follows the phone and where to change it, EN and AR; searching for dark finds it", async ({ page }) => {
  for (const [lang, row, words, q] of [["en", "Light or Dark", ["Match Phone is the usual setting", "light when your phone is light"], "dark"],
    ["ar", "فاتح أو داكن", ["حسب الهاتف", "فاتحاً عندما يكون هاتفك فاتحاً"], "داكن"]]) {
    const t = sectionText("home", lang, "app");
    expect(t).toContain(row);
    for (const w of words) expect(t).toContain(w);
    await stubBackend(page);
    await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
    await page.goto("help/");
    await page.locator("#helpQ").fill(q);
    await expect(page.locator('a[href*="home/#app"]').first()).toBeVisible();
  }
});

test("index, AR: topics, search finds an Arabic section with or without short vowels", async ({ page }) => {
  await open(page, "help/", { lang: "ar" });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("المساعدة");
  await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14);
  await page.locator("#helpQ").fill("نسيت كلمة المرور");
  await expect(page.locator("#helpResults a.setrow").first()).toHaveAttribute("href", /getting-started\/#forgot-password$/);
  await page.locator("#helpQ").fill("نَسِيتَ كلمة المرور");
  await expect(page.locator("#helpResults a.setrow").first()).toHaveAttribute("href", /getting-started\/#forgot-password$/);
});

// ---------- rows 2 + 3: every page, EN and AR ----------
for (const slug of GUIDES) {
  test(`${slug}: EN has its topics, no stray markup, links home and to the index; AR is right-to-left with the same sections and blocks`, async ({ page }) => {
    const st = await open(page, `help/${slug}/`);
    const ids = IDS[slug].split(" ");
    const en = await sectionIds(page);
    for (const id of ids) expect(en, slug).toContain(id);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("h1")).toHaveText(H.text[slug].en.title);
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/\{\{|\}\}|\[\[|\*\*|TODO|CONFIRM/);
    await expect(page.locator("#toHome")).toHaveAttribute("href", /\/$/);
    await expect(page.locator("#helpAll")).toHaveCount(0);                      // HLB: the breadcrumb is the way to the index
    await expect(page.locator("#crumbs a").first()).toHaveAttribute("href", /help\/$/);
    const shared = !H.pages.find((p) => p.slug === slug).module;
    await expect(page.locator("#applies")).toHaveCount(0);                     // HLB: the "applies when on" box is gone
    const names = st.calls.map((c) => c.name);
    expect(names.every((n) => n === "jc_config_get"), names.join()).toBe(true);
    if (shared) expect(names).toEqual([]);
    const enCounts = await blockCounts(page);

    await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("h1")).toHaveText(H.text[slug].ar.title);
    expect(await sectionIds(page)).toEqual(en);
    expect(await blockCounts(page)).toEqual(enCounts);
    expect(await page.locator("main").innerText()).not.toMatch(/\{\{|\}\}|\[\[|\*\*/);
    await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("h1")).toHaveText(H.text[slug].en.title);
  });
}

test("household invite section names Invite Someone to This Home, once, the expiry and the 4-member limit; organizers has all seven scenarios with two sentences each", async ({ page }) => {
  await open(page, "help/home/");
  const t = await page.locator("#household").evaluate((h) => { let s = ""; for (let e = h.nextElementSibling; e && !/^H[23]$/.test(e.tagName); e = e.nextElementSibling) s += e.innerText + " "; return s; });
  expect(t).toContain(dictText("en", "mh_invite"));
  expect(t).toMatch(/works once/);
  expect(t).toMatch(/expires/);
  expect(t).toMatch(/4 members/);
  await open(page, "help/organizers/");
  for (const id of ["s-member-left", "s-helper", "s-wrong-pin", "s-out-of-treats", "s-locked", "s-remove-signup", "s-link-stops"]) {
    const body = await page.locator("#" + id).evaluate((h) => { let s = ""; for (let e = h.nextElementSibling; e && !/^H[23]$/.test(e.tagName); e = e.nextElementSibling) s += e.innerText + " "; return s; });
    expect((body.match(/[.!?](\s|$)/g) || []).length, id).toBeGreaterThanOrEqual(2);
  }
  await expect(page.locator("#s-link-stops + .legul")).toContainText("60 days");   // HLB: bullets now, not a paragraph
});

// ---------- row 5: links ----------
test("every link on every Help page resolves to a page and, for #id, to a section that exists; the app's own link target works", async ({ page, request, baseURL }) => {
  const seen = new Set();
  for (const slug of ["index", ...SLUGS]) {
    await open(page, slug === "index" ? "help/" : `help/${slug}/`);
    const hrefs = await page.locator("main a[href], footer a[href]").evaluateAll((as) => as.map((a) => a.href));
    for (const h of hrefs) {
      const u = new URL(h);
      if (u.origin !== new URL(baseURL).origin || seen.has(h)) continue;
      seen.add(h);
      const r = await request.get(u.origin + u.pathname);
      expect(r.status(), h).toBe(200);
      const m = u.pathname.match(/\/help\/(.+?)\/$/);
      if (u.hash && m) {
        expect((((H.text[m[1]] || {}).en || {}).sections || []).map((s) => s.id), h).toContain(u.hash.slice(1));
      }
    }
  }
  expect((await request.get("help/install/")).status()).toBe(200);
  const landing = fs.readFileSync(path.join(ROOT, "assets/landing.js"), "utf8");
  expect(landing).toContain('"help/install/"');
});

// ---------- row 6: axe ----------
// Every page in English (each page's own content is scanned: a fault on one page is only caught where that page is
// scanned); in Arabic a sample with every template and block type: the index, the install page (its own script), a
// shared and a module guide page, organizers (the only numbered steps and quoted lines) and a nested organizer page.
// TRIM 2026-12-22 (Zeeshan: "keep all 15 pages in English plus a sample in Arabic that covers each template")
const AXE_AR = ["index", "install", "getting-started", "events", "organizers", "organizers/events"];
for (const slug of ["index", ...SLUGS]) for (const lang of ["en", "ar"]) {
  if (lang === "ar" && !AXE_AR.includes(slug)) continue;
  test(`axe: ${slug} (${lang}) has no serious or critical issue; one h1; the search box has a label`, async ({ page }) => {
    await open(page, slug === "index" ? "help/" : `help/${slug}/`, { lang });
    await expect(page.locator("h1")).toHaveCount(1);
    if (slug === "index") await expect(page.locator("#helpQ")).toHaveAttribute("aria-label", /.+/);
    const r = await new AxeBuilder({ page }).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(" | ")), `${slug} ${lang}`).toEqual([]);
  });
}

// ---------- row 7 (overflow part): nothing wider than the phone ----------
// FBR row 9: every Help page ends with "Didn't Find Your Answer? Ask Us" (the same sweep: every page, EN and AR)
test("no page scrolls sideways at phone width, EN and AR; every page ends with Ask Us", async ({ page }) => {
  for (const lang of ["en", "ar"]) for (const slug of ["index", ...SLUGS]) {
    await open(page, slug === "index" ? "help/" : `help/${slug}/`, { lang });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, `${slug} ${lang}`).toBeLessThanOrEqual(0);
    await expect(page.locator("#helpAsk"), `${slug} ${lang}`).toHaveText(S[lang].fbr_help_ask);
  }
});

// ---------- row 9: install page pictures: removed (HLB, Zeeshan 2026-12-19 "remove the drawings within help") ----------
const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
};
for (const [phone, ua] of [["iphone", null], ["android", UA.android], ["samsung", UA.samsung]]) for (const lang of ["en", "ar"]) {
  test(`install page, ${phone} (${lang}): no drawing; the steps are bullets with sub-bullets; crumbs + back to Help`, async ({ page }) => {
    await fakePush(page, ua ? { ua } : {});
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: {} });
    await page.goto("help/install/");
    await expect(page.locator("#steps")).toBeVisible();
    await expect(page.locator("main svg[role=img], figure, .hlpfig")).toHaveCount(0);
    expect(await page.locator("#steps .ahssteps > li .ahssub > li").count()).toBeGreaterThanOrEqual(2);
    // the phone choice is the app's tab row, the detected phone selected (HLB UI review)
    await expect(page.locator(`.subtabs[role=tablist] #ph-${phone}`)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#steps")).toHaveAttribute("role", "tabpanel");
    await expect(page.locator("#steps")).toContainText(lang === "ar" ? "الشاشة الرئيسية" : "Home");
    await expect(page.locator("#crumbs a")).toHaveAttribute("href", "../");
    await expect(page.locator("#crumbs [aria-current=page]")).toHaveText(H.ui[lang].install_crumb);
    await expect(page.locator("#jcBackBtn")).toHaveAttribute("href", "../");
    await expect(page.locator("#jcBackBtn")).toHaveAttribute("aria-label", S[lang].back);
  });
}
test("install page research file names a source and a version for each phone", { tag: "@nobrowser" }, () => {
  const f = fs.readFileSync(path.join(__dirname, "../../../docs/qa/hlp/install-pictures-research.md"), "utf8");
  for (const k of ["iphone-share-bottom-toolbar", "chrome-more-menu-add-to-home-screen", "samsung-hamburger-bottom-right-add-page-to-home-screen", "support.apple.com", "developer.chrome.com", "ushl.samsung.com", "iOS 27", "Chrome 68"]) expect(f).toContain(k);
});

// ---------- row 11: the hide rule ----------
test("modules off: their rows and search results are hidden, their page says so; shared pages always show; all on / config failing: everything shows", async ({ page }) => {
  const partial = cfg(["events", "pets"]);
  await open(page, "help/", { config: partial });
  await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14 - 4);       // bookings, cats, community, marketplace hidden
  for (const s of ["bookings", "cats", "community", "marketplace"]) await expect(page.locator(`a.setrow[data-page="${s}"]`)).toHaveCount(0);
  for (const s of ["events", "pets", "install", "organizers"]) await expect(page.locator(`a.setrow[data-page="${s}"]`)).toHaveCount(1);
  await page.locator("#helpQ").fill("tennis");                                  // a word only the Bookings page has
  await expect(page.locator("#helpNone")).toBeVisible();

  await open(page, "help/bookings/", { config: partial });
  await expect(page.locator("#off")).toHaveText("This section isn't switched on in your community");
  await expect(page.locator("#places")).toHaveCount(0);
  await expect(page.locator("#crumbs a").first()).toBeVisible();
  await open(page, "help/events/", { config: partial });
  await expect(page.locator("#sign-up")).toBeVisible();
  await expect(page.locator("#off")).toHaveCount(0);
  await open(page, "help/organizers/", { config: cfg([]) });
  await expect(page.locator("#levels")).toBeVisible();

  await open(page, "help/", { config: ALL_ON });
  await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14);
  await open(page, "help/", { status: 500 });                                    // the read fails: fail open
  await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14);
  await open(page, "help/bookings/", { status: 500 });
  await expect(page.locator("#places")).toBeVisible();
  await expect(page.locator("#off")).toHaveCount(0);
});

test("modules off, Arabic: the page says so in Arabic and the row is hidden", async ({ page }) => {
  await open(page, "help/cats/", { lang: "ar", config: cfg(["events"]) });
  await expect(page.locator("#off")).toHaveText("هذا القسم غير مفعّل في مجتمعك");
  await open(page, "help/", { lang: "ar", config: cfg(["events"]) });
  await expect(page.locator('a.setrow[data-page="cats"]')).toHaveCount(0);
});

// ---------- HLB (Zeeshan 2026-12-19): instructions as bullets + sub-bullets; a way back on every page ----------
test("HLB: instructions are bullets with sub-bullets, EN and AR, sub-bullets indented from the start edge (right in Arabic)", async ({ page }) => {
  await open(page, "help/getting-started/");
  const sub = page.locator("#account ~ ul.legul > li > ul.legsub").first();
  await expect(sub).toBeVisible();
  await expect(sub.locator("li")).toHaveCount(3);
  const ltr = await sub.evaluate((u) => { const p = u.parentElement.getBoundingClientRect(), r = u.firstElementChild.getBoundingClientRect(); return [r.left - p.left, p.right - r.right]; });
  expect(ltr[0]).toBeGreaterThan(8);                                    // indented on the left in English
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const subAr = page.locator("#account ~ ul.legul > li > ul.legsub").first();
  await expect(subAr.locator("li")).toHaveCount(3);
  const rtl = await subAr.evaluate((u) => { const p = u.parentElement.getBoundingClientRect(), r = u.firstElementChild.getBoundingClientRect(); return [r.left - p.left, p.right - r.right]; });
  expect(rtl[1]).toBeGreaterThan(8);                                    // indented on the right in Arabic
});

test("HLB: no Help page has a long paragraph with bold names in it; search still finds text inside sub-bullets", async ({ page }) => {
  // a paragraph may still name a screen in bold, but only as a short lead-in line (≤ 110 characters) before a list
  for (const slug of GUIDES) for (const lang of ["en", "ar"]) {
    await open(page, `help/${slug}/`, { lang });
    const long = await page.locator("article.legal p.legp").evaluateAll((ps) => ps.filter((p) => p.querySelector("b") && p.innerText.length > 110).map((p) => p.innerText));
    expect(long, `${slug} ${lang}`).toEqual([]);
  }
  await open(page, "help/", { lang: "en" });
  await page.locator("#helpQ").fill("8 or more characters");             // a sub-bullet of getting-started#account
  await expect(page.locator("#helpResults a.setrow").first()).toHaveAttribute("href", /getting-started\/#account$/);
});

test("HLB review 10: no section's first line repeats its own heading (every guide page, EN + AR)", async ({ page }) => {
  // the first bullet or paragraph under a heading must not open with that heading's words ("Admins" → "**Admins** lists…")
  const all = [];
  const norm = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  for (const slug of GUIDES) for (const lang of ["en", "ar"]) {
    await open(page, `help/${slug}/`, { lang });
    const pairs = await page.locator("article.legal h2[id], article.legal h3[id]").evaluateAll((hs) => hs.map((h) => {
      let n = h.nextElementSibling;
      while (n && !/^(P|UL|OL|DIV)$/.test(n.tagName)) n = n.nextElementSibling;
      if (!n) return [h.innerText, ""];
      const first = n.matches("ul, ol") ? n.querySelector("li") : (n.querySelector("li, p") || n);
      return [h.innerText, first ? first.innerText.split("\n")[0] : ""];
    }));
    const rep = pairs.filter(([h, t]) => norm(h).length > 2 && norm(t).startsWith(norm(h))).map(([h, t]) => h + " → " + t.slice(0, 60));
    rep.forEach((r) => all.push(`${slug} ${lang}: ${r}`));
  }
  expect(all).toEqual([]);
});

for (const lang of ["en", "ar"]) {
  test(`HLB: breadcrumb + top-bar back on a guide page and an organizer sub-page (${lang})`, async ({ page }) => {
    await open(page, "help/getting-started/", { lang });
    const c = page.locator("#crumbs");
    await expect(c.locator("a")).toHaveCount(1);
    await expect(c.locator("a")).toHaveText(H.ui[lang].title);
    await expect(c.locator("a")).toHaveAttribute("href", "../../help/");
    await expect(c.locator("[aria-current=page]")).toHaveText(H.text["getting-started"][lang].title);
    await expect(page.locator(".topbar a#jcBackBtn.back")).toHaveAttribute("href", "../../help/");
    await expect(page.locator("#jcBackBtn")).toHaveAttribute("aria-label", S[lang].back);

    await open(page, "help/organizers/events/", { lang });
    await expect(c.locator("a")).toHaveCount(2);
    await expect(c.locator("a").nth(1)).toHaveText(H.text.organizers[lang].crumb);
    await expect(c.locator("[aria-current=page]")).toHaveText(H.text["organizers/events"][lang].crumb);
    // the separator points along the reading direction: › in English, ‹ in Arabic
    const sep = await c.locator("li").nth(1).evaluate((li) => getComputedStyle(li, "::before").content);
    expect(sep).toBe(lang === "ar" ? '"‹"' : '"›"');
    await expect(page.locator("#jcBackBtn")).toHaveAttribute("href", "../../../help/organizers/");
    // the arrow points back: left in English, mirrored in Arabic (app.css)
    const t = await page.locator("#jcBackBtn svg").evaluate((s) => getComputedStyle(s).transform);
    lang === "ar" ? expect(t).not.toBe("none") : expect(t).toBe("none");
    await page.locator("#jcBackBtn").click();
    await expect(page).toHaveURL(/help\/organizers\/$/);
  });
}

// ---------- LGH: who sees the organizer's note and a resident's name ----------
test("LGH: Help never says only the household sees an organizer's note, or that neighbours see your name, EN and AR @nobrowser", () => {
  const all = JSON.stringify(H.text);
  for (const untrue of ["only that household sees", "to your household and nobody else", "organizers and neighbours know who you are", "لا يراها إلا أهل ذلك المنزل", "المنظّمون والجيران من أنت"]) expect(all, untrue).not.toContain(untrue);
  for (const now of ["Only they and the event's organizers see it.", "لا يراها إلا هم ومنظّمو الفعالية."]) expect(all, now).toContain(now);
});

// ---------- HLB UI review (Zeeshan 2026-12-19, every module on) ----------
test("HLB review: notes at body size in ink; On this page on 5+ section pages; no See-also link in brackets; headings use the app's labels; one bottom button", async ({ page }) => {
  await open(page, "help/getting-started/");
  const note = page.locator(".hlpnote .legp").first();
  const [fs, col] = await note.evaluate((p) => [getComputedStyle(p).fontSize, getComputedStyle(p).color]);
  const ink = await page.evaluate(() => { const d = document.createElement("p"); d.style.color = "var(--jc-ink)"; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  expect(fs).toBe("15px");
  expect(col).toBe(ink);
  await expect(page.locator(".legnav a")).toHaveCount(1);
  await expect(page.locator("#toHome")).toBeVisible();
  for (const slug of GUIDES) {
    const top = H.text[slug].en.sections.filter((s) => !/^s-/.test(s.id));
    await open(page, `help/${slug}/`);
    if (top.length >= 5) {
      const links = await page.locator("#onPage a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      expect(links, slug).toEqual(top.map((s) => "#" + s.id));
    } else await expect(page.locator("#onPage"), slug).toHaveCount(0);
    const html = await page.locator("article.legal").innerHTML();
    expect(html, slug).not.toMatch(/\(\s*(see |انظر )?<a /);                 // links never sit in brackets mid-sentence
  }
  await open(page, "help/organizers/community/");
  await expect(page.locator("#health")).toHaveText(S.en.adm_h_open);           // "App Health & Notices", as the app says it
  await expect(page.locator("#admins")).toHaveText(S.en.adm_ad_open);
});

test("HLB review: index rows are one short line; the install row is short", async ({ page }) => {
  for (const lang of ["en", "ar"]) {
    await open(page, "help/", { lang });
    // each description fits on one line at phone width
    const multi = await page.locator("#helpTopics a.setrow small").evaluateAll((ss) => ss.filter((s) => { const r = document.createRange(); r.selectNodeContents(s); return new Set(Array.from(r.getClientRects()).map((x) => Math.round(x.top))).size > 1; }).map((s) => s.innerText));
    expect(multi, lang).toEqual([]);
    await expect(page.locator('a.setrow[data-page="install"] b')).toHaveText(H.ui[lang].install_crumb);
  }
});

// ---------- HLB round 2 (Zeeshan 2026-12-19): stronger group headings, space between bullets, findable headings, info icon ----------
for (const lang of ["en", "ar"]) {
  test(`round 2 (${lang}): index group headings in ink, apart from the group above, close to their list`, async ({ page }) => {
    await open(page, "help/", { lang });
    const ink = await page.evaluate(() => { const d = document.createElement("p"); d.style.color = "var(--jc-ink)"; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    const hs = page.locator("#helpTopics h2.group");
    await expect(hs).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const m = await hs.nth(i).evaluate((h) => {
        const cs = getComputedStyle(h), r = h.getBoundingClientRect(), list = h.nextElementSibling.getBoundingClientRect();
        const prev = h.previousElementSibling ? h.previousElementSibling.getBoundingClientRect().bottom : null;
        return { color: cs.color, size: parseFloat(cs.fontSize), below: list.top - r.bottom, above: prev === null ? null : r.top - prev };
      });
      expect(m.color).toBe(ink);
      expect(m.size).toBeGreaterThanOrEqual(14);
      expect(m.below).toBeGreaterThanOrEqual(8);
      if (m.above !== null) expect(m.above).toBeGreaterThan(m.below * 2);
    }
  });

  test(`round 2 (${lang}): each top-level bullet + its sub-bullets is a block with space between blocks; sub-bullets tight`, async ({ page }) => {
    await open(page, "help/getting-started/", { lang });
    const gaps = await page.locator("#account ~ ul.legul:not(.legsub)").first().evaluate((u) => {
      const top = Array.from(u.children), sub = u.querySelector(".legsub");
      const between = top[1].getBoundingClientRect().top - top[0].getBoundingClientRect().bottom;
      const subs = Array.from(sub.children);
      return { between, sub: subs[1].getBoundingClientRect().top - subs[0].getBoundingClientRect().bottom };
    });
    expect(gaps.between).toBeGreaterThanOrEqual(12);
    expect(gaps.sub).toBeLessThanOrEqual(6);
    // the install steps too
    await page.goto("help/install/");
    await expect(page.locator("#steps")).toBeVisible();
    const step = await page.locator("#steps .ahssteps").evaluate((o) => { const l = o.children; return l[1].getBoundingClientRect().top - l[0].getBoundingClientRect().bottom; });
    expect(step).toBeGreaterThanOrEqual(12);
  });

  test(`round 2 (${lang}): section headings stand out (larger, a rule above all but the first, more space above than below)`, async ({ page }) => {
    await open(page, "help/getting-started/", { lang });
    const hs = await page.locator("article.legal h2.legh2").evaluateAll((els) => els.map((h) => {
      const cs = getComputedStyle(h);
      return { size: parseFloat(cs.fontSize), rule: cs.borderTopWidth, above: parseFloat(cs.marginTop) + parseFloat(cs.paddingTop), below: parseFloat(cs.marginBottom) };
    }));
    expect(hs.length).toBeGreaterThan(5);
    hs.forEach((h, i) => {
      expect(h.size).toBeGreaterThanOrEqual(19);
      if (i > 0) { expect(h.rule).toBe("1px"); expect(h.above).toBeGreaterThan(h.below + 20); }
    });
  });

  test(`round 2 (${lang}): every key-information note starts with the circled i, in the accent, hidden from screen readers, on the start edge`, async ({ page }) => {
    await open(page, "help/getting-started/", { lang });
    const notes = page.locator(".hlpnote");
    expect(await notes.count()).toBeGreaterThan(1);
    expect(await page.locator(".hlpnote > svg.hlpinfo:first-child[aria-hidden=true]").count()).toBe(await notes.count());
    const accent = await page.evaluate(() => { const d = document.createElement("p"); d.style.color = "var(--jc-accent)"; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    const r = await notes.first().evaluate((n) => { const i = n.querySelector("svg").getBoundingClientRect(), t = n.querySelector("p").getBoundingClientRect(); return { color: getComputedStyle(n.querySelector("svg")).color, iconLeft: i.left, textLeft: t.left, w: i.width }; });
    expect(r.color).toBe(accent);
    expect(r.w).toBe(18);
    lang === "ar" ? expect(r.iconLeft).toBeGreaterThan(r.textLeft) : expect(r.iconLeft).toBeLessThan(r.textLeft);
  });
}

// Pinned breadcrumb (Zeeshan 2026-12-21: "When the help opens to the anchored part of the page... we should make the
// breadcrumb be a floating element"; then "keep top bar pinned with the breadcrumb": the top bar stays at the top with
// the breadcrumb directly under it, on every Help page)
for (const lang of ["en", "ar"]) {
  for (const width of [320, 390]) {
    test(`Help top bar and breadcrumb stay pinned, breadcrumb directly under the bar, and an anchored section lands below both (${lang}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, "help/organizers/events/#event-night", { lang });
      const c = page.locator("#crumbs");
      const h = page.locator("#event-night");
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);   // opened at the section
      const bar = page.locator(".topbar");
      const cb = await c.boundingBox();
      const bb = await bar.boundingBox();
      const hb = await h.boundingBox();
      expect(Math.abs(bb.y)).toBeLessThan(1);                    // the top bar is pinned at the top of the screen
      expect(Math.abs(cb.y - (bb.y + bb.height))).toBeLessThan(1.5);   // the breadcrumb sits directly under it
      expect(hb.y).toBeGreaterThanOrEqual(cb.y + cb.height);     // the section heading is not under either
      expect(hb.y).toBeLessThan(cb.y + cb.height + 40);          // and just below them, not far down the screen
      // still pinned after scrolling further, and its links still work
      await page.evaluate(() => window.scrollBy(0, 400));       // instant, so the picture below isn't caught mid-scroll
      await expect.poll(async () => Math.abs((await bar.boundingBox()).y)).toBeLessThan(1);
      await expect.poll(async () => { const b = await bar.boundingBox(), k = await c.boundingBox(); return Math.abs(k.y - (b.y + b.height)); }).toBeLessThan(1.5);
      // they cover the page: whatever sits at the middle of each is that element itself, not text scrolled underneath
      const hit = await page.evaluate(() => ["#crumbs", ".topbar"].map(sel => { const r = document.querySelector(sel).getBoundingClientRect();
        const e = document.elementFromPoint(r.left + r.width - 4, r.top + r.height / 2); return !!e && !!e.closest(sel); }));
      expect(hit).toEqual([true, true]);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/hlp-crumbs/${lang}-${width}.png` });
    });
    test(`Help breadcrumb: after switching language, a jump from "On this page" still lands below it (${lang}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, "help/organizers/events/", { lang });
      await page.locator("#langBtn").click();                       // redraws in the other language (code review M1)
      await page.locator("#onPage a[href='#event-night']").click();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
      const cb = await page.locator("#crumbs").boundingBox();
      const hb = await page.locator("#event-night").boundingBox();
      expect(hb.y).toBeGreaterThanOrEqual(cb.y + cb.height);
      expect(hb.y).toBeLessThan(cb.y + cb.height + 40);            // and just below it, not far down the screen
    });
    test(`Help breadcrumb: keyboard focus stepping back up stops below the bar and breadcrumb (${lang}, ${width}px)`, async ({ page, browserName }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, "help/organizers/events/#event-night", { lang });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
      // the first link just below the pinned bars, with the link before it hidden above them: Shift+Tab goes back up to it
      const found = await page.evaluate(() => {
        const edge = document.getElementById("crumbs").getBoundingClientRect().bottom;
        const all = [...document.querySelectorAll("#view a[href], #view button")].filter(e => !e.closest("#crumbs") && e.getClientRects().length);
        const i = all.findIndex((e, k) => k > 0 && e.getBoundingClientRect().top >= edge && all[k - 1].getBoundingClientRect().bottom <= edge);
        if (i < 0) return false;
        all[i].focus({ preventScroll: true });
        window.__prev = all[i - 1];
        return true;
      });
      expect(found).toBe(true);
      // Safari on a Mac skips links on Tab unless Option is held (its default setting), so that is the keystroke its
      // users press; WebKit on Linux tabs to links like other browsers (and Option there would turn it off).
      await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Shift+Tab" : "Shift+Tab");
      // WebKit scrolls the newly focused link into view at its next rendering update, not inside the key press:
      // measure after two frames, i.e. what is on screen
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const r = await page.evaluate(() => ({ same: document.activeElement === window.__prev,
        top: window.__prev.getBoundingClientRect().top, edge: document.getElementById("crumbs").getBoundingClientRect().bottom }));
      expect(r.same).toBe(true);
      expect(r.top).toBeGreaterThanOrEqual(r.edge - 0.5);        // not under the bar and breadcrumb
      // Chrome centres a focused element, so also check the nudge case: the smallest scroll that reveals a hidden element
      // (what focus does in other browsers, and what an #link does) must stop below both
      const nudge = await page.evaluate(() => {
        const edge = document.getElementById("crumbs").getBoundingClientRect().bottom;
        const all = [...document.querySelectorAll("#view a[href], #view button")].filter(e => !e.closest("#crumbs") && e.getClientRects().length);
        window.scrollBy(0, 1000);                                          // push the link above the bars again
        const hidden = all.filter(e => e.getBoundingClientRect().bottom <= edge).pop();
        hidden.scrollIntoView({ block: "nearest" });
        return { top: hidden.getBoundingClientRect().top, edge };
      });
      expect(nudge.top).toBeGreaterThanOrEqual(nudge.edge - 0.5);
    });
    test(`Help breadcrumb: tapping a pinned link goes up a level (${lang}, ${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, "help/organizers/events/#event-night", { lang });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
      await page.evaluate(() => window.scrollBy(0, 400));
      const up = page.locator("#crumbs a").last();                  // the nearest parent: Organizers
      await expect.poll(async () => Math.abs((await page.locator("#crumbs").boundingBox()).y - (await page.locator(".topbar").boundingBox()).height)).toBeLessThan(1.5);
      await up.click();
      await expect(page).toHaveURL(/\/help\/organizers\/$/);
      await expect(page.locator("#crumbs [aria-current]")).toBeVisible();
      await expect(page.locator("#event-night")).toHaveCount(0);   // it is the parent page, not the Events one
    });
  }
}

// The bar and breadcrumb are pinned on every Help page, the index and the install page (drawn by its own script) included.
// On a page too short to scroll the pinning can't be seen, so the rule is checked as computed style + the offset under the bar.
// One shared CSS rule (help.css), so a sample of each template (TRIM 2026-12-22): the index (no breadcrumb), the install
// page (its own script), a shared and a module guide page, a nested organizer page.
const HELP_PAGES = ["help/", "help/install/", "help/getting-started/", "help/events/", "help/organizers/events/"];
for (const lang of ["en", "ar"]) {
  for (const url of HELP_PAGES) {
    test(`Help ${url}: top bar and breadcrumb are pinned, breadcrumb directly under the bar (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 500 });
      await open(page, url, { lang });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const r = await page.evaluate(() => {
        const bar = document.querySelector(".topbar"), c = document.getElementById("crumbs");
        const bs = getComputedStyle(bar), bb = bar.getBoundingClientRect(), cs = c && getComputedStyle(c), cb = c && c.getBoundingClientRect();
        return { barPos: bs.position, crumbPos: c ? cs.position : "sticky", crumbTop: c ? parseFloat(cs.top) : bb.height, barH: bb.height,
          barY: bb.top, crumbY: c ? cb.top : bb.height, scrolled: window.scrollY > 50 };   // the Help home has no breadcrumb
      });
      expect(r.barPos).toBe("sticky");
      expect(r.crumbPos).toBe("sticky");
      expect(Math.abs(r.crumbTop - r.barH)).toBeLessThan(1.5);          // offset = the bar's real height
      if (r.scrolled) {                                                    // long page: they really are still on screen
        expect(Math.abs(r.barY)).toBeLessThan(1);
        expect(Math.abs(r.crumbY - r.barH)).toBeLessThan(1.5);
      }
    });
  }
}

// ── HDR-c row 11: the Organizer tile and bar button in Help (docs/plans/HDR-contract.md) ──
function sectionText(slug, lang, id) {
  const sec = H.text[slug][lang].sections.find((s) => s.id === id);
  return JSON.stringify(sec.b).replace(/\{\{(\w+)\}\}/g, (m, k) => S[lang][k] || m);
}
test("HDR-c row 11: Help says the Organizer tile exists, only My Home is always in the bar, Organizer can be hidden (EN + AR)", { tag: "@nobrowser" }, () => {
  for (const [lang, tile, only, hide] of [["en", "Organizer tile", "only button that is always there", "hide or move Organizer"], ["ar", "بطاقة التنظيم", "الزر الوحيد الذي يظهر دائماً", "إخفاء التنظيم"]]) {
    expect(sectionText("home", lang, "commons-home")).toContain(tile);
    expect(sectionText("home", lang, "bottom-bar")).toContain(only);
    expect(sectionText("home", lang, "bottom-bar")).toContain(hide);
    expect(sectionText("organizers", lang, "levels")).toContain(tile);
    expect(sectionText("organizers", lang, "levels")).not.toMatch(/always/);
  }
});
