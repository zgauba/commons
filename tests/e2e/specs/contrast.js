// DIM: every word inside `sel` can be read (4.5:1, 3:1 when large), in dark and in light. A place the scan can't judge fails too
const { expect } = require("@playwright/test");
const { AxeBuilder } = require("./axe");

// skip: things inside with a background of their own that the scan can't judge (a dropdown's arrow)
async function readable(page, sel, skip = []) {
  await expect(page.locator(sel).first()).toBeVisible();
  await page.locator(sel).first().evaluate((n) => n.scrollIntoView({ block: "center" }));       // not under the bottom bar
  const scan = new AxeBuilder({ page }).include(sel).withRules(["color-contrast"]);
  for (const x of skip) scan.exclude(sel + " " + x);
  const r = await scan.analyze();
  expect(r.violations.concat(r.incomplete).flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} ${((n.any[0] || {}).data || {}).contrastRatio}`))).toEqual([]);
  expect(r.passes.map((v) => v.id), "both modes were scanned").toEqual(["color-contrast", "in light: color-contrast"]);
}
module.exports = { readable };
