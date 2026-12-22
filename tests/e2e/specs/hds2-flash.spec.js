// HDS2 (docs/plans/HDS2-contract.md, Zeeshan 2026-12-22: "we need to fix the brief flash"): on first load the signed-out
// home must not show the HDR-b header before the stacked logo. landing.js is held in a route, so the page stays in the
// in-between state (nav.js has drawn the lockup, #picker is still hidden) that a first paint can show.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");

async function holdLanding(page) {
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route(/\/assets\/landing\.js(\?|$)/, async (route) => { await gate; await route.continue(); });
  return () => release();
}

function header(page) {
  return page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const r = (n) => { const b = n.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height, c: (b.left + b.right) / 2 }; };
    return {
      header: r(q("main > header")), ring: r(q(".lockup .lk-ring")), brand: r(q(".lockup .lk-brand")), lang: r(q("#langBtn")),
      brandSize: getComputedStyle(q(".lockup .lk-brand")).fontSize, tagline: q("#tagline").textContent,
      pickerHidden: q("#picker").hidden, hubHidden: q("#hub").hidden,
    };
  });
}

for (const lang of ["en", "ar"]) {
  test(`HDS2 row 1 no stored session: the header is already the stacked hero before landing.js decides (375px, ${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await stubBackend(page);
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const release = await holdLanding(page);
    await page.goto("./", { waitUntil: "commit" });
    await expect(page.locator(".lockup .lk-ring")).toBeAttached();   // nav.js has drawn the lockup
    const m = await header(page);
    const where = `375px ${lang} before landing.js`;
    expect(m.pickerHidden && m.hubHidden, where + " nothing decided yet").toBe(true);
    expect(m.tagline, where + " tagline empty until the signed-out line is set").toBe("");
    expect.soft([m.ring.w, m.ring.h], where + " ring 88 × 88").toEqual([88, 88]);
    expect.soft(Math.abs(m.ring.c - m.header.c), where + " ring centred").toBeLessThanOrEqual(1);
    expect.soft(m.brandSize, where + " Commons 44px").toBe("44px");
    expect.soft(m.brand.t, where + " Commons under the ring").toBeGreaterThanOrEqual(m.ring.b);
    expect.soft(m.lang.b, where + " language button above the ring").toBeLessThanOrEqual(m.ring.t);
    if (process.env.SHOT_DIR && lang === "en") await page.screenshot({ path: `${process.env.SHOT_DIR}/hds2-${process.env.SHOT_TAG || "after"}-375-en.png` });
    release();
    await expect(page.locator("#picker")).toBeVisible();
    const after = await header(page);
    expect([after.ring.w, Math.abs(after.ring.c - after.header.c) <= 1], " still the hero once the picker shows").toEqual([88, true]);
  });
}

test("HDS2 row 2 stored session: the HDR-b header while landing.js is held and once the hub shows (375px, en)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await stubBackend(page);
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => /-auth-token$/.test(k)))).toBe(true);
  await page.waitForURL((u) => !u.pathname.includes("/account/"));   // signing in sends the page home itself; a goto racing it is interrupted
  const release = await holdLanding(page);
  await page.goto("./", { waitUntil: "commit" });
  await expect(page.locator(".lockup .lk-ring")).toBeAttached();
  const m = await header(page);
  expect(m.pickerHidden && m.hubHidden, "nothing decided yet").toBe(true);
  expect(await page.evaluate(() => document.documentElement.classList.contains("jc-so")), "no signed-out mark").toBe(false);
  expect([m.ring.w, m.ring.h], "HDR-b ring while held").toEqual([36, 36]);
  release();
  await expect(page.locator("#hub")).toBeVisible();
  const after = await header(page);
  expect([after.ring.w, after.ring.h], "HDR-b ring on the hub").toEqual([36, 36]);
});
