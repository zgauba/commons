// Every accessibility scan goes through here (LGT-c): the same chain as @axe-core/playwright, but analyze() scans the screen as
// it is (dark) and then once more in light, so a screen scanned in one mode is always scanned in both. What it finds in light
// comes back in the same lists, its id marked "in light: …".
const { expect } = require("@playwright/test");
const Axe = require("@axe-core/playwright").default;

// light as slice e will switch it on. Colour transitions off, or the scan could read a half-changed colour
async function setLight(page, on, was = null) {
  await page.evaluate(([on, was]) => {
    const d = document.documentElement;
    if (on) {
      const s = document.createElement("style"); s.id = "axeStill"; s.textContent = "*,*::before,*::after{transition:none!important}";
      document.head.append(s); d.setAttribute("data-theme", "light");
    } else { was === null ? d.removeAttribute("data-theme") : d.setAttribute("data-theme", was); document.getElementById("axeStill").remove(); }
  }, [on, was]);
}

class AxeBuilder extends Axe {
  constructor(opts) { super(opts); this.jcPage = opts.page; }
  async analyze() {
    const page = this.jcPage, dark = await super.analyze();
    const was = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    if (was === "light") return dark;                                                // the test chose light itself: already scanned
    await setLight(page, true);
    try {
      // the light colours really are on the page (a night event's page keeps its dark ones on purpose)
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--jc-bg").trim()
        + (/^(halloween|haq_al_laila|holiday_lights)$/.test(document.documentElement.dataset.look || "") ? " night" : ""))).toMatch(/^#fbf7ef$| night$/);
      const light = await super.analyze();
      const both = (k) => dark[k].concat(light[k].map((v) => Object.assign({}, v, { id: "in light: " + v.id })));
      return Object.assign({}, dark, { violations: both("violations"), incomplete: both("incomplete"), passes: both("passes") });
    } finally { await setLight(page, false, was); }
  }
}

// what a screen may not have, in either mode: a serious or critical finding
async function scan(page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}
module.exports = { AxeBuilder, scan, setLight };
