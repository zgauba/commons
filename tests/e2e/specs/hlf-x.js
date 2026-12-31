// HLF (docs/plans/HLF-contract.md row 8): the clear (×) in the shared search box (api.js jcSearchHtml).
// Hidden while empty; shown with text; a tap clears the box, puts focus back in it and the list re-filters
// (rows back to the unfiltered count); 44px target; labelled. Used by each module's own spec, which owns its setup.
const { test, expect } = require("@playwright/test");

async function searchX(page, id, query, rows, label = "Clear search") {
  const box = page.locator("#" + id);
  const x = page.locator(`.jcsearch-x[data-clear="${id}"]`);
  await expect(box).toHaveValue("");
  await expect(x).toBeHidden();                                              // nothing to clear
  const full = await rows.count();
  // numbers run left to right in Arabic too, and Arabic text right to left in English: the room for the × stays on its side
  const xSide = (await page.locator("html").getAttribute("dir")) === "rtl" ? "paddingLeft" : "paddingRight";
  for (const typed of ["12", "قط"]) {
    await box.fill(typed);
    expect(await box.evaluate((n, side) => parseFloat(getComputedStyle(n)[side]), xSide), `${id}: "${typed}" keeps clear of the ×`).toBeGreaterThanOrEqual(44);
  }
  await box.fill(query);
  await expect.poll(() => rows.count(), id + ": the search narrows the list").toBeLessThan(full);
  await expect(x).toBeVisible();
  await expect(x).toHaveAttribute("aria-label", label);
  const b = await x.boundingBox();
  expect(b.width, id + " × width").toBeGreaterThanOrEqual(44);
  expect(b.height, id + " × height").toBeGreaterThanOrEqual(44);
  const xb = await box.boundingBox();                                        // inside the box, at its end side
  expect(b.y).toBeGreaterThanOrEqual(xb.y - 1);
  expect(b.y + b.height).toBeLessThanOrEqual(xb.y + xb.height + 1);
  const rtl = (await page.locator("html").getAttribute("dir")) === "rtl";
  if (rtl) expect(Math.abs(b.x - xb.x), id + " × on the left in Arabic").toBeLessThanOrEqual(2);
  else expect(Math.abs(b.x + b.width - (xb.x + xb.width)), id + " × on the right").toBeLessThanOrEqual(2);
  await x.click();
  await expect(page.locator("#" + id)).toHaveValue("");
  await expect(page.locator("#" + id)).toBeFocused();
  await expect(x).toBeHidden();
  await expect(rows).toHaveCount(full);                                      // the list's own filter ran again
}

// HLF rows 1b + 5: exactly one "?" on this screen, immediately before the language button (whichever header holds it),
// and the footer Help goes where the ? goes.
async function oneQ(page, what = "") {
  const q = page.locator("#jcHelpBtn");
  await expect(q, what + ": one ?").toHaveCount(1);
  expect(await q.evaluate((a) => a.nextElementSibling && a.nextElementSibling.id), what + ": the ? sits just before the language button").toBe("langBtn");
  await expect(page.locator("#ftHelp"), what + ": footer Help = ?").toHaveAttribute("href", await q.getAttribute("href"));
}

// HLF rows 1b + 5, HCR row 6: one screen of a sweep, as its own step. go() reaches the screen and waits until it shows; every
// page sets the "?" in the same task that draws the screen, so its target is then read once: a wrong one fails at once
// (polling it cost 5 s a screen, and the sweep ran out of time before its last screens). Soft: the next screens are still checked.
async function screenHelp(page, what, target, lang, go) {
  await test.step(what + " → " + target, async () => {
    await go();
    await expect.soft(page.locator("#jcHelpBtn"), what + ": one ?").toHaveCount(1);
    await expect.soft(page.locator("#ftHelp"), what + ": one footer Help").toHaveCount(1);
    const seen = await page.evaluate(() => {
      const q = document.getElementById("jcHelpBtn"), f = document.getElementById("ftHelp");
      const to = (a) => (a ? a.href.replace(/^.*\/help\//, "") : null);
      return { opens: to(q), footer: to(f), sameLink: !!q && !!f && q.href === f.href,
        before: q && q.nextElementSibling ? q.nextElementSibling.id : null, dir: document.documentElement.dir };
    });
    expect.soft(seen, what).toEqual({ opens: target, footer: target, sameLink: true, before: "langBtn", dir: lang === "ar" ? "rtl" : "ltr" });
  });
}

// HLF rows 1 + 5: on a screen reached by reach(page), the "?" is a link to help/<target> (no pop-up), the footer Help
// goes to the same place, and a tap opens that Help page in a new tab with the section on screen — in English, then Arabic.
// (opts.newTab is no longer needed: every tap opens a new tab.)
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
async function helpLands(page, reach, target, opts = {}) {
  const id = target.includes("#") ? target.slice(target.indexOf("#") + 1) : null;
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await reach(page);
    const q = page.locator("#jcHelpBtn");
    await expect(q).toHaveAttribute("href", new RegExp("/help/" + reEsc(target) + "$"));
    await oneQ(page, target + " " + lang);
    await expect(q).toHaveAttribute("aria-label", lang === "ar" ? "مساعدة" : "Help");
    await expect(page.locator("#ftHelp")).toHaveAttribute("href", await q.getAttribute("href"));
    expect(await q.evaluate((a) => a.tagName)).toBe("A");
    // Help always opens in its own tab (Zeeshan 2026-12-21); the app screen stays where it was. The new tab carries no
    // stubbed backend: check where it opened, then read the section in this (stubbed) tab.
    const appUrl = page.url();
    const [tab] = await Promise.all([page.context().waitForEvent("page"), q.click()]);
    await expect(tab).toHaveURL(new RegExp("/help/" + reEsc(target) + "$"));
    expect(await tab.evaluate(() => window.opener), "Help tab has no opener").toBeNull();
    await tab.close();
    expect(page.url(), "the app screen stays put").toBe(appUrl);
    await page.goto(await q.getAttribute("href"));
    await expect(page).toHaveURL(new RegExp("/help/" + reEsc(target) + "$"));
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    await expect(page.locator(id ? "article.legal #" + id : "article.legal h1")).toBeVisible();
  }
}

module.exports = { searchX, helpLands, oneQ, screenHelp };
