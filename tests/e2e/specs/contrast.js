// DIM: every word inside `sel` can be read (4.5:1, 3:1 when large), in dark and in light. A place the scan can't judge fails too
const { expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

// skip: things inside with a background of their own that the scan can't judge (a dropdown's arrow)
async function readable(page, sel, skip = []) {
  await expect(page.locator(sel).first()).toBeVisible();
  await page.locator(sel).first().evaluate((n) => n.scrollIntoView({ block: "center" }));       // not under the bottom bar
  for (const mode of ["light", "dark"]) {
    await page.evaluate((m) => { const d = document.documentElement; if (m === "light") d.setAttribute("data-theme", m); else d.removeAttribute("data-theme"); }, mode);
    const scan = new AxeBuilder({ page }).include(sel).withRules(["color-contrast"]);
    for (const x of skip) scan.exclude(sel + " " + x);
    const r = await scan.analyze();
    const found = r.violations.concat(r.incomplete).flatMap((v) => v.nodes.map((n) => `${mode}: ${n.target.join(" ")} ${((n.any[0] || {}).data || {}).contrastRatio}`));
    expect(found).toEqual([]);
    expect(r.passes.flatMap((v) => v.nodes).length, mode + ": nothing was scanned").toBeGreaterThan(0);
  }
}
module.exports = { readable };
