// PIN — Back and the tabs stay at the top of a scrolled page (docs/plans/PIN-contract.md): one slim row, never two.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { SCREENS, drawScreen, press } = require("./theme-screens");
const T = require("./theme-fixtures");
const { AxeBuilder } = require("./axe");

const named = (n) => SCREENS.find((s) => s[0] === n);
const CATS = ["cats", "cats/", true, "#caTab_stations", T.catsMap, null];
const TABS = [["Events", named("event")], ["Bookings", named("bookings")], ["Marketplace", named("marketplace")], ["Borrow", named("borrow")],
  ["Pets", named("pets")], ["Community Cats", ["key-cats"].concat(CATS.slice(1))], ["The Community", named("community")],
  ["My Home", named("my-home")], ["Organizer Tools", named("organizer-banner")]];
// inner pages with tabs: the page, and a tab that isn't the chosen one
const INNER = [["a cat", named("cats-chip")], ["a pet", named("pet-missing-about")], ["an event", named("event")]];
const PLAIN = [["a settings screen", named("app-bar")], ["a form", named("cats-report")]];

// every page long enough to scroll its tabs away, whatever the made-up data
async function open(page, row, opts = {}) {
  await page.setViewportSize({ width: opts.width || 375, height: 667 });
  await drawScreen(page, expect, stubBackend, row, opts);
  await page.addStyleTag({ content: "#view{min-height:2400px}" });
}
const scroll = (page, y) => page.evaluate((y) => window.scrollTo(0, y), y);
const row = (page) => page.locator(".pinrow");
const box = (loc) => loc.evaluate((n) => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }; });
const startGap = (b, width, lang) => (lang === "ar" ? width - b.right : b.left);

for (const lang of ["en", "ar"]) {
  for (const [name, screen] of TABS) {
    test(`row 1: ${name}: only the tabs stay, and they still switch (${lang})`, async ({ page }) => {
      await open(page, screen, { lang });
      await scroll(page, 0);
      await expect(row(page)).not.toHaveClass(/stuck/);
      const natural = (await box(row(page))).top;
      await scroll(page, 900);
      await expect(row(page)).toHaveClass(/stuck/);
      const b = await box(row(page));
      expect(b.top).toBe(0);
      expect(b.height).toBeLessThanOrEqual(54);
      expect((await box(page.locator(".topbar"))).bottom).toBeLessThan(0);          // the logo row went
      await expect(page.locator("#jcPin:visible")).toHaveCount(0);                  // never two rows
      const other = page.locator('.pinrow [role="tab"][aria-selected="false"]').first(), id = await other.getAttribute("id");
      await other.click();
      await expect(page.locator("#" + id)).toHaveAttribute("aria-selected", "true");
      await expect(page.locator("#" + id)).toBeFocused();
      // the new tab opens at its top: its row where it starts in the page, not 900 px down
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(Math.ceil(natural) + 60);
    });
  }

  for (const [name, screen] of INNER) {
    test(`row 2: ${name}: Back leads the row, stays put and works (${lang})`, async ({ page }) => {
      await open(page, screen, { lang, width: 320 });
      const back = page.locator(".pinrow .pinback");
      await scroll(page, 0);
      await expect(back).toBeHidden();
      await scroll(page, 900);
      await expect(back).toBeVisible();
      const b = await box(back);
      expect(startGap(b, 320, lang)).toBeLessThan(20);
      expect(b.right - b.left).toBeGreaterThanOrEqual(44);
      // tabs too wide for the row: they move under it, Back doesn't; the scroll bar shows with Back too
      await page.addStyleTag({ content: ".pinrow .subtabs button{min-width:240px}" });
      await expect(page.locator(".tabscroll")).toBeVisible();
      await page.locator(".subtabs").evaluate((n, s) => { n.scrollLeft = s * 120; }, lang === "ar" ? -1 : 1);
      await expect.poll(() => page.locator(".subtabs").evaluate((n) => Math.abs(n.scrollLeft))).toBeGreaterThan(50);
      expect((await box(back)).left).toBe(b.left);
      const href = await page.locator("#jcBackBtn").evaluate((a) => (a.getAttribute("href") === "#" ? null : a.href));
      await back.click();
      if (href) await expect(page).toHaveURL(href);
      else {
        await expect(page.locator("#caTab_cats, #pttab-pets")).toBeVisible();
        expect(await page.evaluate(() => scrollY)).toBe(0);      // the page before opens at its top, as from the Back up there
      }
    });
  }

  for (const [name, screen] of PLAIN) {
    test(`row 3: ${name} without tabs: Back and its title, once the heading has gone (${lang})`, async ({ page }) => {
      await open(page, screen, { lang });
      const pin = page.locator("#jcPin"), title = (await page.locator("#view h1").first().textContent()).trim();
      await scroll(page, 0);
      await expect(pin).toBeHidden();
      await scroll(page, 900);
      await expect(pin).toBeVisible();
      await expect(pin.locator("b")).toHaveText(title);
      const b = await box(pin);
      expect(b.top).toBe(0);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeLessThanOrEqual(54);
      await scroll(page, 0);
      await expect(pin).toBeHidden();
      // a title too long for one line is cut, and the row keeps its height
      await page.locator("#view h1").first().evaluate((h) => { h.textContent = "A name far too long for one line of a small phone, ".repeat(3); });
      await scroll(page, 900);
      await expect(pin).toBeVisible();
      expect(await pin.locator("b").evaluate((n) => n.scrollWidth > n.clientWidth && getComputedStyle(n).textOverflow)).toBe("ellipsis");
      expect((await box(pin)).height).toBe(b.height);
      await pin.locator(".pinback").click();
      await expect(page.locator("#jcPin")).toBeHidden();
      await expect(page.locator('.pinrow [role="tab"]').first()).toBeVisible();      // back on the page with tabs
      expect(await page.evaluate(() => scrollY)).toBe(0);                            // at its top
    });
  }

  for (const [name, screen] of [TABS[8], TABS[5]]) {
    test(`row 4: ${name}: the bar under the tabs shows how much there is and where you are (${lang})`, async ({ page }) => {
      await open(page, screen, { lang });
      // more tabs than fit, whatever this person may see
      await page.addStyleTag({ content: ".subtabs button{min-width:130px}" });
      const bar = page.locator(".tabscroll"), thumb = bar.locator("i"), tabs = page.locator(".subtabs"), s = lang === "ar" ? -1 : 1;
      await expect(bar).toBeVisible();
      await tabs.evaluate((n) => { n.scrollLeft = 0; });
      const gap = async () => { const t = await box(thumb), b = await box(bar); return lang === "ar" ? b.right - t.right : t.left - b.left; };
      await expect.poll(gap).toBeLessThan(1);
      const off = async () => { const part = await tabs.evaluate((n) => n.clientWidth / n.scrollWidth), t = await box(thumb), b = await box(bar); return Math.abs((t.right - t.left) / (b.right - b.left) - part); };
      await expect.poll(off).toBeLessThan(0.02);      // the bar is redrawn a frame after the tabs widen
      await tabs.evaluate((n, s) => { n.scrollLeft = s * 9999; }, s);
      await expect.poll(async () => { const t = await box(thumb), b = await box(bar); return Math.abs(lang === "ar" ? t.left - b.left : b.right - t.right); }).toBeLessThan(2);
    });
  }
  test(`row 4: tabs that fit have no bar: My Home (${lang})`, async ({ page }) => {
    await open(page, named("my-home"), { lang });
    await expect(page.locator(".tabscroll")).toBeHidden();
  });
}

test("row 5: a missing field, and keyboard focus moving up, land below the row", async ({ page }) => {
  await open(page, named("organizer-event"));
  await page.locator('[data-tpl="blank"]').click();
  await page.addStyleTag({ content: "#view{min-height:2400px}" });
  const clear = () => page.evaluate(() => {
    const a = document.activeElement.getBoundingClientRect(), p = [...document.querySelectorAll(".pinrow.stuck, #jcPin:not([hidden])")].filter((n) => n.offsetHeight);
    return a.height > 0 && a.top >= Math.max(0, ...p.map((n) => n.getBoundingClientRect().bottom)) - 1;
  });
  const fields = page.locator("#view input:visible, #view textarea:visible, #view select:visible");
  await scroll(page, 2400);
  await fields.last().focus();
  for (let i = 0; i < 12; i++) { await page.keyboard.press("Shift+Tab"); await expect.poll(clear, { message: "step " + i }).toBe(true); }   // Safari scrolls a moment after the focus moves
  // whatever a page scrolls to with no more said than "to the top" stops under the row
  await fields.nth(3).evaluate((n) => n.scrollIntoView({ block: "start" }));
  const pin = await box(page.locator("#jcPin"));
  expect((await box(fields.nth(3))).top).toBeGreaterThanOrEqual(pin.bottom);
});

test("row 5: map buttons pass under the row; a full-screen map and a window cover it", async ({ page }) => {
  const places = named("community-filters").slice(); places[5] = null;
  await open(page, places);
  const on = (sel) => page.evaluate((sel) => !!document.elementFromPoint(innerWidth / 2, 12).closest(sel), sel);
  const btn = page.locator(".mapbtns button, .mapfull, .leaflet-control").first();
  await btn.waitFor();
  await btn.evaluate((n) => window.scrollTo(0, n.getBoundingClientRect().top + window.scrollY - 10));
  await expect(row(page)).toHaveClass(/stuck/);
  expect(await on(".pinrow")).toBe(true);
  const over = await btn.evaluate((n) => { const r = n.getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, 20).closest(".pinrow"); });
  expect(over).toBe(true);
  await page.evaluate(() => document.querySelector(".evmapwrap").classList.add("full"));
  expect(await on(".evmapwrap")).toBe(true);
  await page.evaluate(() => document.querySelector(".evmapwrap").classList.remove("full"));
  await page.locator("#cmFiltersBtn").click();
  expect(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, 12).closest("dialog") || !document.elementFromPoint(innerWidth / 2, 12).closest(".pinrow"))).toBe(true);
});

test("row 6: typing on a touch screen: no row is stuck, nothing moves, and it comes back", async ({ page }) => {
  await open(page, named("community-homes"));
  const field = page.locator("#view input[type=text]:visible, #view input[type=search]:visible").first();
  await field.evaluate((n) => { n.style.marginTop = "500px"; });
  await field.evaluate((n) => window.scrollTo(0, n.getBoundingClientRect().top + window.scrollY - 200));
  await expect(row(page)).toHaveClass(/stuck/);
  const before = (await box(field)).top, y = await page.evaluate(() => scrollY);
  await field.evaluate((n) => n.focus({ preventScroll: true }));
  await expect.poll(async () => (await box(row(page))).bottom).toBeLessThan(0);
  expect((await box(field)).top).toBe(before);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await field.evaluate((n) => n.blur());
  await expect.poll(async () => (await box(row(page))).top).toBe(0);
  expect((await box(field)).top).toBe(before);
});

test("row 6: a tap near the top that ends the typing reaches its button: the row comes back only after it", async ({ page }) => {
  await open(page, named("market-post"));
  const field = page.locator("#mkTitle");
  await scroll(page, 900);
  await expect(page.locator("#jcPin")).toBeVisible();
  await field.evaluate((n) => {
    n.focus({ preventScroll: true });
    const b = document.createElement("button"); b.type = "button"; b.id = "under"; b.textContent = "Under";
    b.style.cssText = "position:fixed;top:4px;left:120px;z-index:900;height:40px;width:120px"; b.onclick = () => { b.dataset.hit = "1"; };
    document.body.append(b);
  });
  await expect(page.locator("#jcPin")).toBeHidden();
  await page.mouse.move(180, 24); await page.mouse.down();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));   // a finger stays down for some frames
  await page.mouse.up();
  await expect(page.locator("#under")).toHaveAttribute("data-hit", "1");
  await expect(page.locator("#jcPin")).toBeVisible();
});

test("row 6: a field that is gone with its form doesn't keep the row away", async ({ page }) => {
  await open(page, named("community-homes"));
  await scroll(page, 900);
  // Safari says nothing when a focused field is removed
  await page.evaluate(() => { window.addEventListener("focusout", (e) => e.stopImmediatePropagation(), true); const i = document.createElement("input"); i.id = "gone"; document.querySelector("#view").append(i); i.focus({ preventScroll: true }); });
  await expect(page.locator("html")).toHaveClass(/typing/);
  await page.evaluate(() => document.getElementById("gone").remove());
  await scroll(page, 800);
  await expect(page.locator("html")).not.toHaveClass(/typing/);
  await expect(row(page)).toHaveClass(/stuck/);
});

test("row 2: the chosen tab stays in sight when Back takes its room", async ({ page }) => {
  await open(page, named("cats-chip"), { width: 320 });
  await page.addStyleTag({ content: ".pinrow .subtabs button{min-width:170px}" });
  const last = page.locator('.pinrow [role="tab"]').last();
  await last.click();
  await expect(last).toHaveAttribute("aria-selected", "true");
  await scroll(page, 900);
  await expect(page.locator(".pinrow .pinback")).toBeVisible();
  const t = await box(last), s = await box(page.locator(".subtabs"));
  expect(t.right).toBeLessThanOrEqual(s.right + 1);
});

for (const [name, screen] of [["tabs", named("community-homes")], ["Back and tabs", named("cats-chip")], ["Back and a title", named("app-bar")]]) {
  test(`row 7: ${name} stuck: one Back and one of each tab for the keyboard and screen readers`, async ({ page }) => {
    await open(page, screen);
    await scroll(page, 900);
    await expect(page.locator(".pinrow.stuck, #jcPin:visible")).toHaveCount(1);
    for (const b of await page.locator(".pinback").all()) expect(await b.evaluate((n) => n.tabIndex === -1 && !!n.closest('[aria-hidden="true"]'))).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target).join(" "))).toEqual([]);
  });
}
