// HLF (docs/plans/HLF-contract.md row 8): the clear (×) in the shared search box (api.js jcSearchHtml).
// Hidden while empty; shown with text; a tap clears the box, puts focus back in it and the list re-filters
// (rows back to the unfiltered count); 44px target; labelled. Used by each module's own spec, which owns its setup.
const { expect } = require("@playwright/test");

async function searchX(page, id, query, rows, label = "Clear search") {
  const box = page.locator("#" + id);
  const x = page.locator(`.jcsearch-x[data-clear="${id}"]`);
  await expect(box).toHaveValue("");
  await expect(x).toBeHidden();                                              // nothing to clear
  const full = await rows.count();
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

// HLF rows 1 + 5: on a screen reached by reach(page), the "?" is a link to help/<target> (no pop-up), the footer Help
// goes to the same place, and a tap lands on that Help page with the section on screen — in English, then Arabic.
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
async function helpLands(page, reach, target) {
  const id = target.includes("#") ? target.slice(target.indexOf("#") + 1) : null;
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await reach(page);
    const q = page.locator("#jcHelpBtn");
    await expect(q).toHaveAttribute("href", new RegExp("/help/" + reEsc(target) + "$"));
    await expect(q).toHaveAttribute("aria-label", lang === "ar" ? "مساعدة" : "Help");
    await expect(page.locator("#ftHelp")).toHaveAttribute("href", await q.getAttribute("href"));
    expect(await q.evaluate((a) => a.tagName)).toBe("A");
    await q.click();
    await expect(page).toHaveURL(new RegExp("/help/" + reEsc(target) + "$"));
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    await expect(page.locator(id ? "article.legal #" + id : "article.legal h1")).toBeVisible();
  }
}

module.exports = { searchX, helpLands };
