// NTB (docs/plans/NTB-contract.md rows 8 + 9): the compact language button on every page, and the header that never wraps
// with the back button, ?, the bell and the language button all present. Every module on; screenshots: SHOT_DIR=<folder>.
const { test, expect } = require("@playwright/test");
const { eventsBackend, LIVE_ID } = require("./backends");
const { ntbHub, setFlag, bell, LONG_EN, LONG_AR, NO_BELL, shot } = require("./ntb-x");

const evRpc = () => Object.fromEntries(Object.entries(eventsBackend().rpc).filter(([k]) => k !== "jc_config_get" && k !== "jc_me_get"));

test("row 8 compact language button: a 30px circle like the ?, 44px tap area, ع / EN, named for the language it switches to — on app, Help, legal and account pages", async ({ page }) => {
  await ntbHub(page);
  for (const p of ["./", "events/", "home/", "help/", "legal/privacy/", "email/", "account/"]) {
    await page.goto(p);
    const b = page.locator("#langBtn");
    await expect(b, p).toHaveText("ع");
    const r = await b.boundingBox();
    // Zeeshan 2026-12-21: "the language button circle is too big" → the ?'s 30px circle; the tap area stays 44px
    expect([Math.round(r.width), Math.round(r.height)], p + " 30px circle").toEqual([30, 30]);
    const hits = await b.evaluate((n) => {
      const q = n.getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2;
      return [[cx, cy - 20], [cx, cy + 20]].map(([x, y]) => n.contains(document.elementFromPoint(x, y)));
    });
    expect(hits, p + " 44px tap area (20px above and below the centre still hit it)").toEqual([true, true]);
    expect(await b.evaluate((n) => getComputedStyle(n).borderRadius), p).toMatch(/50%|\d{3,}px/);
    // the letter's ink sits in the middle of the circle (Zeeshan 2026-12-21: ع "should float in the middle of the circle")
    const inkOff = await b.evaluate((n) => {
      const c = getComputedStyle(n), ctx = document.createElement("canvas").getContext("2d");
      ctx.font = c.fontWeight + " " + c.fontSize + " " + c.fontFamily;
      const m = ctx.measureText(n.textContent.trim()), L = parseFloat(c.lineHeight);
      const base = (L - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      const ink = base + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
      return ink - L / 2 + (parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) / 2;   // below the circle's centre, px
    });
    // Apple fonts (what iPhones draw): within 1px. CI's Linux fonts draw ع a little differently: within 2px (it was 2.4–2.9px low before the fix).
    expect(Math.abs(inkOff), p + " ع centred in the circle (px off)").toBeLessThanOrEqual(process.platform === "darwin" ? 1 : 2);
    await expect(b, p).toHaveAttribute("aria-label", "العربية");
  }
  // the other round / .lang controls are unchanged: the ? stays 30px, and a window's Close stays a pill (not a round 44px button)
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  const q = await page.locator("#jcHelpBtn").boundingBox();
  expect([Math.round(q.width), Math.round(q.height)]).toEqual([30, 30]);
  await setFlag(page);
  await page.goto("events/");
  await bell(page).click();
  const c = await page.locator("#ntbBellSheetClose").boundingBox();
  expect(c.width, "Close stays a pill").toBeGreaterThan(c.height + 8);
  await page.keyboard.press("Escape");
  await page.locator("#langBtn").click();                                          // still switches the language
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#langBtn")).toHaveText("EN");
  await expect(page.locator("#langBtn")).toHaveAttribute("aria-label", /English/);
});

for (const w of [320, 375, 393]) {
  for (const lang of ["en", "ar"]) {
    for (const long of [true, false]) {
      test(`row 9 header stays one row: ${w}px ${lang} ${long ? "long" : "short"} name — an event (back + ? + bell + language) and the Commons home`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 800 });
        const place = long ? { en: LONG_EN, ar: LONG_AR } : { en: "Jubail", ar: "الجبيل" };   // HDR-b: the place line is what grows long
        await ntbHub(page, { lang, place, rpc: evRpc() });
        await setFlag(page);

        // the event page: a back button, the name, ?, the bell, the language button
        await page.goto("events/?id=" + LIVE_ID);
        await expect(page.locator("#jcBackBtn")).toBeVisible();
        await expect(bell(page)).toBeVisible();
        const bar = page.locator(".topbar");
        const kids = await bar.locator("> *").evaluateAll((ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { id: n.id || n.className, l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
        const h = (await bar.boundingBox()).height;
        expect(h, "one row: the bar is as tall as its tallest control").toBeLessThanOrEqual(45);
        for (const k of kids) { expect(k.l, k.id + " left").toBeGreaterThanOrEqual(-0.5); expect(k.r, k.id + " right").toBeLessThanOrEqual(w + 0.5); }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        const cut = await page.locator(".topbar .lk-place").evaluate((n) => n.scrollWidth > n.clientWidth);
        expect(cut, "the place ends in … only when it doesn't fit").toBe(long);
        expect(await page.locator(".topbar .lk-brand").evaluate((n) => n.scrollWidth > n.clientWidth), "Commons is never cut").toBe(false);
        await shot(page, `header-${w}-${lang}-events${long ? "" : "-short"}`, bar);

        // the Commons home header: brand + ? + bell + language
        await page.goto("./");
        await expect(bell(page)).toBeVisible();
        const acts = await page.locator(".hdr-actions").evaluate((n) => { const r = n.getBoundingClientRect(); return { h: r.height, kids: [...n.children].map((c) => { const q = c.getBoundingClientRect(); return { id: c.id, l: q.left, r: q.right }; }) }; });
        expect(acts.h, "hub actions: one row").toBeLessThanOrEqual(45);
        for (const k of acts.kids) { expect(k.l, k.id + " left").toBeGreaterThanOrEqual(-0.5); expect(k.r, k.id + " right").toBeLessThanOrEqual(w + 0.5); }
        const brand = await page.locator("#brand").evaluate((n) => ({ h: n.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(n).lineHeight) || parseFloat(getComputedStyle(n).fontSize) * 1.3, cut: n.scrollWidth > n.clientWidth }));
        expect(brand.h, "Commons is one line").toBeLessThanOrEqual(brand.lh * 1.5);
        expect(brand.cut, "Commons is never cut").toBe(false);
        expect(await page.locator("header .lk-place").evaluate((n) => n.scrollWidth > n.clientWidth), "the place ends in … only when it doesn't fit").toBe(long);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await shot(page, `header-${w}-${lang}-hub${long ? "" : "-short"}`, page.locator("header"));
      });
    }
  }
}
