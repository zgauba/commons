// HDR-b (docs/plans/HDR-contract.md rows 3, 4, 5): the header lockup on every page, the home line under the icons on the
// Commons home, and the module icon in each module's main heading. Stubbed RPCs; the place comes from
// jc_config_get brand.place (stub CONFIG: "Jubail Island" / «جزيرة الجبيل»).
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME } = require("./stub");
const { signIn, eventsBackend, petsBackend, petId, LIVE_ID, PINS_ID } = require("./backends");
const { ntbHub, setFlag, bell } = require("./ntb-x");

const APP = ["./", "account/", "admin/", "admin/metrics/", "bookings/", "cats/", "community/", "email/", "events/", "home/",
  "legal/privacy/", "legal/terms/", "marketplace/", "pets/"];
const HELP = ["help/", "help/bookings/", "help/cats/", "help/community/", "help/events/", "help/getting-started/", "help/home/",
  "help/install/", "help/marketplace/", "help/notifications/", "help/organizers/", "help/organizers/community/",
  "help/organizers/events/", "help/pets/", "help/privacy/"];
const PAGES = APP.concat(HELP);
// the event page (back button + lockup + bell + ? + language) is the tightest bar there is
const evRpc = () => Object.fromEntries(Object.entries(eventsBackend().rpc).filter(([k]) => k !== "jc_config_get" && k !== "jc_me_get"));
const PLACE = { en: "Jubail Island", ar: "جزيرة الجبيل" }, BRAND = { en: "Commons", ar: "كومنز" };
const LONG40 = "Jubail Island Grand Estate Villa Zone 12";   // 40 characters, the most the database allows
const ACCENT = "rgb(62, 155, 118)";                          // --jc-accent #3e9b76
const WORDMARK = "rgb(111, 207, 143)";                       // --jc-wordmark #6fcf8f (RBR)

test("the page list is every page that has a top bar: 14 app + 15 Help = 29", { tag: "@nobrowser" }, async () => {
  const root = path.join(__dirname, "../../../commons");
  const found = [];
  (function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) { if (f !== "vendor" && f !== "assets") walk(p); }
      else if (f === "index.html" && /id="homeLink"|class="brandrow lockup"/.test(fs.readFileSync(p, "utf8"))) found.push(path.relative(root, path.dirname(p)) + "/");
    }
  })(root);
  expect(found.map((p) => (p === "/" ? "./" : p)).sort()).toEqual(PAGES.slice().sort());
  expect(PAGES.length).toBe(29);
});

test("the ring is drawn from one shared piece: no page holds its own copy of the mark", { tag: "@nobrowser" }, async () => {
  const root = path.join(__dirname, "../../../commons");
  const own = [];
  (function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) { if (f !== "vendor") walk(p); }
      else if (/\.(html|js)$/.test(f) && fs.readFileSync(p, "utf8").includes('viewBox="0 0 96 96"')) own.push(path.relative(root, p));
    }
  })(root);
  expect(own).toEqual([]);                                                       // grep -rl 'viewBox="0 0 96 96"' commons = 0
  expect(fs.readFileSync(path.join(root, "assets/nav.js"), "utf8")).toContain('viewBox="8.5 8.5 79 79"');
});

/* what the lockup measures on this page */
function measure(page) {
  return page.evaluate(() => {
    const q = (s) => document.querySelector(s), r = (n) => { const b = n.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
    const ring = q(".lockup .lk-ring"), name = q(".lockup .lk-name"), brand = q(".lockup .lk-brand"), place = q(".lockup .lk-place");
    const ink = document.createElement("i"); ink.style.color = "var(--jc-ink)"; document.body.appendChild(ink);
    const inkRgb = getComputedStyle(ink).color; ink.remove();
    const pieces = {};
    for (const [k, sel] of [["back", "#jcBackBtn svg"], ["ring", ".lockup .lk-ring"], ["name", ".lockup .lk-name"], ["bell", "#ntbBell"],
      ["help", "#jcHelpBtn"], ["auth", "#authLink"], ["lang", "#langBtn"]]) {
      const n = q(sel);
      if (n && n.getClientRects().length) pieces[k] = r(n);
    }
    return {
      ring: ring && { w: ring.getBoundingClientRect().width, h: ring.getBoundingClientRect().height, vb: ring.getAttribute("viewBox") },
      /* RBR: the name is a drawing: cut = any of its ink outside its line, its block or the screen */
      brand: (() => { const w = brand.querySelector("svg.lk-word"), ink = r(w.querySelector("path")), box = r(brand), nm = r(name);
        return { text: brand.textContent, lang: w.classList.contains("lk-word-ar") ? "ar" : "en", hidden: w.getAttribute("aria-hidden"), w: ink.w, h: ink.h,
          color: getComputedStyle(w.querySelector("path")).fill, h1: brand.tagName === "H1", fonts: document.fonts.size,
          cut: ink.l < Math.max(box.l, nm.l, 0) - 0.5 || ink.r > Math.min(box.r, nm.r, innerWidth) + 0.5 || ink.t < box.t - 0.5 || ink.b > box.b + 0.5 }; })(),
      place: { text: place.textContent, hidden: place.hidden || !place.getClientRects().length, size: getComputedStyle(place).fontSize, color: getComputedStyle(place).color,
        cut: place.scrollWidth > place.clientWidth, h: place.getBoundingClientRect().height, overflow: getComputedStyle(place).textOverflow },
      nameH: name.getBoundingClientRect().height, ringH: ring.getBoundingClientRect().height, ink: inkRgb, pieces,
      scrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
}
function noOverlap(pieces, where) {
  const ks = Object.keys(pieces);
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = pieces[ks[i]], b = pieces[ks[j]];
    const apart = a.r <= b.l - 0.5 || b.r <= a.l - 0.5 || a.b <= b.t || b.b <= a.t;
    expect(apart, `${where}: ${ks[i]} and ${ks[j]} overlap or touch (${JSON.stringify(a)} / ${JSON.stringify(b)})`).toBe(true);
  }
}

for (const w of [320, 375, 393]) {
  for (const lang of ["en", "ar"]) {
    test(`row 3 the lockup on all 29 pages at ${w}px, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await ntbHub(page, { lang, rpc: evRpc() });
      await setFlag(page);                                                        // the card is dismissed: the bell shows (widest bar)
      for (const p of PAGES.concat(["events/?id=" + LIVE_ID])) {
        await page.goto(p);
        await expect(page.locator(".lockup .lk-name"), p).toBeVisible();
        await expect(page.locator("#langBtn"), p).toBeVisible();
        await expect(page.locator(".lockup .lk-place"), p + " the place arrives").toHaveText(PLACE[lang]);   // the page's own config read may still be in flight
        const m = await measure(page);
        const where = `${p} ${w}px ${lang}`;
        expect([m.ring.w, m.ring.h], where + " ring 36 × 36").toEqual([36, 36]);
        expect(m.ring.vb, where).toBe("8.5 8.5 79 79");
        expect(m.brand.text, where).toBe(BRAND[lang]);
        expect([m.brand.lang, m.brand.hidden], where + " its language's drawing, hidden from screen readers (the text is read once)").toEqual([lang, "true"]);
        expect(m.brand.w, where + " drawn name's width").toBeGreaterThan(lang === "ar" ? 50 : 95);
        expect(m.brand.color, where + " the ring's centre green").toBe(WORDMARK);
        expect(m.brand.h1, where + " an h1 on the Commons home only").toBe(p === "./");
        expect(m.brand.fonts, where + " no font file").toBe(0);
        expect(m.brand.cut, where + " Commons is never cut").toBe(false);
        expect(m.place.text, where).toBe(PLACE[lang]);                              // account/ too: a signed-in member's community is known
        expect(m.place.size, where + " place 13px").toBe("13px");
        expect(m.place.color, where + " place in ink").toBe(m.ink);
        expect(m.place.cut, where + " the place fits: no “Jubail Commo…”").toBe(false);
        expect(m.nameH, where + " name block no taller than the ring").toBeLessThanOrEqual(m.ringH);
        noOverlap(m.pieces, where);
        expect(m.scrolls, where + " nothing overflows sideways").toBe(false);
      }
    });
  }
}

test("row 3 a 40-character place shrinks to 11px, then ends in …, on one line (320px, EN and AR; app page and Commons home)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const place = { en: LONG40, ar: "جزيرة الجبيل الكبرى للفلل والمنتجعات الراقية الحديثة" };
  expect(LONG40.length).toBe(40);
  await ntbHub(page, { place, rpc: evRpc() });
  await setFlag(page);
  for (const lang of ["en", "ar"]) {
    for (const p of ["events/", "events/?id=" + LIVE_ID, "./", "help/"]) {
      await page.evaluate((l) => localStorage.setItem("jc_lang", l), lang);
      await page.goto(p);
      await expect(page.locator(".lockup .lk-place")).toBeVisible();
      const m = await measure(page);
      const where = `${p} ${lang}`;
      expect(m.place.text, where).toBe(place[lang]);
      expect(parseFloat(m.place.size), where + " no smaller than 11px").toBe(11);
      expect(m.place.cut, where + " ends in …").toBe(true);
      expect(m.place.overflow, where).toBe("ellipsis");
      expect(m.place.h, where + " one line").toBeLessThanOrEqual(16);
      expect(m.brand.cut, where + " Commons is never cut").toBe(false);
      expect(m.nameH, where).toBeLessThanOrEqual(m.ringH);
      noOverlap(m.pieces, where);
    }
  }
});

test("row 3 a place that fits keeps 13px (the shrink only starts when it has to)", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 800 });
  await ntbHub(page, { rpc: evRpc() });
  await page.goto("events/");
  expect((await measure(page)).place.size).toBe("13px");
});

test("row 3 a place in between shrinks by whole pixels to fit, never below 11px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await ntbHub(page, { place: { en: "Jubail Island Estate" } });
  await setFlag(page);
  await page.goto("events/");
  const m = await measure(page);
  const px = parseFloat(m.place.size);
  expect(px).toBeGreaterThanOrEqual(11);
  expect(px).toBeLessThanOrEqual(13);
  const over = await page.locator(".lockup .lk-place").evaluate((n) => n.scrollWidth - n.clientWidth);
  expect(px === 11 || over <= 1, "above the floor it fits (to a pixel of rounding)").toBe(true);
});

test("row 3 no place set, or no community known: “Commons” shows alone", async ({ page, browser }) => {
  // a community whose config has no brand.place, signed in
  await ntbHub(page, { rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, { brand: {} })) } });
  for (const p of ["events/", "./", "help/"]) {
    await page.goto(p);
    await expect(page.locator(".lockup .lk-brand")).toHaveText("Commons");
    await expect(page.locator(".lockup .lk-place")).toBeHidden();
    const m = await measure(page);
    expect(m.nameH, p).toBeLessThanOrEqual(m.ringH);
  }
  // signed out (the picker) and a fresh Help (nothing cached)
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });   // nothing remembered
  const fresh = await ctx.newPage();
  await stubBackend(fresh);
  for (const p of ["./", "help/", "legal/terms/"]) {
    await fresh.goto(p);
    await expect(fresh.locator(".lockup .lk-brand")).toHaveText("Commons");
    await expect(fresh.locator(".lockup .lk-place")).toBeHidden();
  }
  await ctx.close();
});

test("row 3 a failed config read shows the last place this browser saw for that community", async ({ page }) => {
  const eb = eventsBackend();
  let fail = false;
  await stubBackend(page, { rpc: Object.assign({}, eb.rpc, { jc_config_get: () => (fail ? { status: 500, body: { message: "down" } } : ok(CONFIG)) }) });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator(".lockup .lk-place")).toHaveText("Jubail Island");     // remembered
  fail = true;
  await page.goto("events/");
  await expect(page.locator(".lockup .lk-place")).toHaveText("Jubail Island");     // read failed: the last one seen
  await page.goto("help/");
  await expect(page.locator(".lockup .lk-place")).toHaveText("Jubail Island");     // Help reads no config: same
  // a community that has since lost its place stops showing it once a read succeeds without it
  fail = false;
  await page.route("**/rest/v1/rpc/jc_config_get", (route) => route.fulfill({ status: 200, contentType: "application/json",
    headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(Object.assign({}, CONFIG, { brand: {} })) }));
  await page.goto("events/");
  await expect(page.locator(".lockup .lk-place")).toBeHidden();
});

test("row 3 the place is Arabic in Arabic and falls back to English when the community has no Arabic place", async ({ page }) => {
  await ntbHub(page, { lang: "ar", place: { en: "E2E Test" } });
  await page.goto("events/");
  await expect(page.locator(".lockup .lk-brand")).toHaveText("كومنز");
  await expect(page.locator(".lockup .lk-place")).toHaveText("E2E Test");
  await page.goto("./");
  await expect(page.locator("#brand")).toHaveText("كومنز");
  await expect(page.locator("header .lk-place")).toHaveText("E2E Test");
});

test("row 3 the place is written as text, never as markup", async ({ page }) => {
  const evil = '<img src=x onerror="window.__hdrXss=1"><b>Island</b>';
  await ntbHub(page, { place: { en: evil, ar: evil } });
  for (const p of ["events/", "./", "help/"]) {
    await page.goto(p);
    await expect(page.locator(".lockup .lk-place")).toHaveText(evil);               // shown literally
    expect(await page.locator(".lockup .lk-place *").count(), p + ": no elements inside the place").toBe(0);
    expect(await page.evaluate(() => window.__hdrXss), p).toBeUndefined();
  }
  // and the source: the place is only ever assigned through textContent
  const src = fs.readFileSync(path.join(__dirname, "../../../commons/assets/nav.js"), "utf8");
  const block = src.slice(src.indexOf("// HDR-b start"), src.indexOf("// HDR-b end"));
  expect(block).toMatch(/pl\.textContent = place/);
  expect(block).not.toMatch(/place[^;\n]*innerHTML|innerHTML[^;\n]*place/i);
});

// ---------------- row 4: the home line ----------------

async function homeLine(page, lang) {
  return page.evaluate(() => {
    const r = (s) => { const n = document.querySelector(s); const b = n.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, h: b.height }; };
    return { line: r("#tagline"), actions: r(".hdr-actions"), ring: r(".lockup .lk-ring"), name: r(".lockup .lk-name"),
      text: document.querySelector("#tagline").textContent, align: getComputedStyle(document.querySelector("#tagline")).textAlign };
  });
}
const sep = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;

for (const lang of ["en", "ar"]) {
  test(`row 4 the home line sits under the bell · ? · language row on its end edge (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await ntbHub(page, { lang });
    await setFlag(page);
    await page.goto("./");
    await expect(page.locator("#tagline")).toHaveText(lang === "en" ? "Villa 12 · Ain Al Maha" : /12.*عين المها|عين المها.*12/);
    const h = await homeLine(page, lang);
    expect(h.line.t, "under the icons").toBeGreaterThanOrEqual(h.actions.b - 0.5);
    if (lang === "en") expect(Math.abs(h.line.r - h.actions.r), "right edges line up").toBeLessThanOrEqual(1.5);
    else expect(Math.abs(h.line.l - h.actions.l), "left edges line up").toBeLessThanOrEqual(1.5);
    expect(sep(h.line, h.ring) && sep(h.line, h.name), "clear of the lockup").toBe(true);
    expect(h.line.h, "one line for a short home").toBeLessThanOrEqual(22);
  });
}

test("row 4 a 30-character village name shows in full, over one or more lines, clear of the lockup and the icons (320px)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const village = "Ain Al Maha Gardens Phase Two!";           // 30 characters
  expect(village.length).toBe(30);
  const villages = CONFIG.villages.map((v, i) => (i === 0 ? Object.assign({}, v, { en: village }) : v));
  await ntbHub(page, { rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, { villages })) } });
  await setFlag(page);
  await page.goto("./");
  await expect(page.locator("#tagline")).toHaveText("Villa 12 · " + village);
  const h = await homeLine(page, "en");
  const fullWidth = await page.locator("#tagline").evaluate((n) => n.scrollWidth <= n.clientWidth + 1);
  expect(fullWidth, "not cut").toBe(true);
  expect(sep(h.line, h.ring) && sep(h.line, h.name), "clear of the lockup").toBe(true);
  expect(h.line.t, "under the icons").toBeGreaterThanOrEqual(h.actions.b - 0.5);
  expect(h.line.r, "inside the screen").toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("row 4 no other page shows a home line", async ({ page }) => {
  await ntbHub(page);
  for (const p of PAGES.filter((x) => x !== "./")) {
    await page.goto(p);
    await expect(page.locator(".lockup .lk-name")).toBeVisible();
    expect(await page.locator("#tagline, .hdr-side, .tagline").count(), p).toBe(0);
  }
});

test("row 4 no claimed home on the hub: the spot holds the tagline shown there today, in the same place", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await ntbHub(page);
  await setFlag(page);
  await page.goto("./");
  await expect(page.locator("#tagline")).toHaveText("Villa 12 · Ain Al Maha");
  // the hub never opens for a member with no home (it goes on to My Home), so draw it the way it draws itself without one
  await page.evaluate(() => { hubHome = null; render(); });
  await expect(page.locator("#tagline")).toHaveText("Everything your community has in common.");
  expect(await page.locator("#tagline").evaluate((n) => getComputedStyle(n).fontSize), "small, as before").toBe("13px");
  const h = await homeLine(page, "en");
  expect(h.line.t, "under the icons").toBeGreaterThanOrEqual(h.actions.b - 0.5);
  expect(Math.abs(h.line.r - h.actions.r), "end edge").toBeLessThanOrEqual(1.5);
  expect(sep(h.line, h.ring) && sep(h.line, h.name), "clear of the lockup").toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.locator("#langBtn").click();
  await expect(page.locator("#tagline")).toHaveText("كل ما يجمع مجتمعنا");
  await expect(page.locator("svg.lk-word-ar"), "the name is redrawn in Arabic").toHaveCount(1);
});

test("RB3-a row 1 an event page with its own look keeps the drawn name green (Zeeshan 2026-12-28)", async ({ page }) => {
  await ntbHub(page, { rpc: evRpc() });
  await page.goto("events/?id=" + LIVE_ID);
  await expect(page.locator("#jcBackBtn")).toBeVisible();
  const fill = () => page.locator(".lk-word path").evaluate((n) => getComputedStyle(n).fill);
  expect(await fill()).toBe(WORDMARK);
  await page.goto("events/?id=" + PINS_ID);                                                      // a Halloween event
  await expect(page.locator("html")).toHaveAttribute("data-look", "halloween");
  await expect(page.locator(".lk-word path").first()).toBeVisible();
  expect(await fill()).toBe(WORDMARK);
});

// ---------------- row 5: module headings carry their icon ----------------

const HEADS = [["events/", "events", "Events", "الفعاليات"], ["bookings/", "bookings", "Bookings", "الحجوزات"], ["pets/", "pets", "Pets", "الحيوانات الأليفة"],
  ["cats/", "cats", "Community Cats", null], ["community/", "community", "The Community", null],
  ["marketplace/", "marketplace", "Buy & Sell", null], ["marketplace/?tab=borrow", "borrow", "Borrow", null]];

async function heading(page) {
  return page.evaluate(() => {
    const h = document.querySelector("#view h1");
    const svg = h.querySelector("svg");
    const range = document.createRange(); range.selectNodeContents(h);
    const text = [...h.childNodes].filter((n) => n.nodeType === 3);
    const tr = document.createRange(); tr.setStartBefore(text[0]); tr.setEndAfter(text[text.length - 1]);
    const sr = svg.getBoundingClientRect(), t = tr.getBoundingClientRect();
    return { text: h.textContent, svgCount: h.querySelectorAll("svg").length, firstIsSvg: h.firstChild === svg, w: sr.width, h: sr.height, color: getComputedStyle(svg).color,
      hidden: svg.getAttribute("aria-hidden"), svgLeft: sr.left, svgRight: sr.right, textLeft: t.left, textRight: t.right, body: svg.innerHTML,
      dir: getComputedStyle(h).direction };
  });
}

for (const lang of ["en", "ar"]) {
  test(`row 5 each module's main heading starts with its icon: 20px, accent green, hidden from screen readers (${lang})`, async ({ page }) => {
    await ntbHub(page, { lang });
    for (const [p, key] of HEADS) {
      await page.goto(p);
      await expect(page.locator("#view h1 svg"), p).toHaveCount(1);
      const h = await heading(page);
      const want = await page.evaluate((k) => { const d = document.createElement("div"); d.innerHTML = jcIcon(k, 20); return d.firstChild.innerHTML; }, key);
      expect(h.body, p + " the module's own icon").toBe(want);
      expect([h.w, h.h], p + " 20px").toEqual([20, 20]);
      expect(h.color, p + " accent green").toBe(ACCENT);
      expect(h.hidden, p).toBe("true");
      expect(h.firstIsSvg, p + " before the title").toBe(true);
      if (lang === "en") expect(h.svgRight, p + " icon on the left of the title").toBeLessThanOrEqual(h.textLeft + 0.5);
      else expect(h.svgLeft, p + " icon on the right of the title (Arabic)").toBeGreaterThanOrEqual(h.textRight - 0.5);
      // the heading's text is the section's own name, unchanged by the icon (no stray space or label from the svg)
      const title = await page.evaluate((k) => jcModTitle(k), key);
      expect(h.text, p).toBe(title);
    }
  });
}

test("row 5 a renamed section (RM) keeps its icon, and its title text is unchanged", async ({ page }) => {
  const labels = { pets: { title: { en: "Pets of Jubail", ar: "حيوانات الجبيل الأليفة" } }, events: { title: { en: "What's On", ar: "ما الجديد" } } };
  await ntbHub(page, { rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: { events: { enabled: true }, pets: { enabled: true }, bookings: { enabled: true } }, labels })) } });
  for (const [p, key, title] of [["pets/", "pets", "Pets of Jubail"], ["events/", "events", "What's On"]]) {
    await page.goto(p);
    await expect(page.locator("#view h1 svg")).toHaveCount(1);
    const h = await heading(page);
    expect(h.text).toBe(title);
    expect(h.hidden).toBe("true");
    expect(h.body).toBe(await page.evaluate((k) => { const d = document.createElement("div"); d.innerHTML = jcIcon(k, 20); return d.firstChild.innerHTML; }, key));
  }
});

test("row 5 detail pages keep their headings as today: one event has no module icon", async ({ page }) => {
  const eb = eventsBackend();
  await stubBackend(page, { rpc: eb.rpc });
  await signIn(page);
  await page.goto("events/?id=" + LIVE_ID);
  await expect(page.locator("#view h1").first()).toBeVisible();
  expect(await page.locator("#view h1 svg.hdico").count()).toBe(0);
});

test("row 5 detail pages keep their headings as today: one pet has no module icon", async ({ page }) => {
  const b = petsBackend();
  await stubBackend(page, { rpc: b.rpc, storage: b.storage });
  await signIn(page);
  await page.goto("pets/?pet=" + petId(1));
  await expect(page.locator("#view h1").first()).toBeVisible();
  await expect(page.locator("#view h1").first()).not.toHaveText("Pets");
  expect(await page.locator("#view h1 svg.hdico").count()).toBe(0);
});
// (one cat's detail page: cats.spec.js "a resident sees the cats …", which owns the cats fixtures)
