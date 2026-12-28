// Every accessibility scan goes through here (LGT-c): the same chain as @axe-core/playwright, but analyze() scans the screen as
// it is (dark) and then once more in light, so a screen scanned in one mode is always scanned in both. What it finds in light
// comes back in the same `violations`, its id marked "in light: …".
const { expect } = require("@playwright/test");
const Axe = require("@axe-core/playwright").default;

// light as slice e will switch it on. Colour transitions off, or the scan could read a half-changed colour
async function setLight(page, on) {
  await page.evaluate((on) => {
    const d = document.documentElement;
    if (on) {
      const s = document.createElement("style"); s.id = "axeStill"; s.textContent = "*,*::before,*::after{transition:none!important}";
      document.head.append(s); d.setAttribute("data-theme", "light");
    } else { d.removeAttribute("data-theme"); document.getElementById("axeStill").remove(); }
  }, on);
}

class AxeBuilder extends Axe {
  constructor(opts) { super(opts); this.jcPage = opts.page; }
  async analyze() {
    const page = this.jcPage, dark = await super.analyze();
    if (await page.evaluate(() => document.documentElement.hasAttribute("data-theme"))) return dark;      // the test chose the mode itself
    await setLight(page, true);
    try {
      // the light colours really are on the page (a night event's page keeps its dark ones on purpose)
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--jc-bg").trim()
        + (/^(halloween|haq_al_laila|holiday_lights)$/.test(document.documentElement.dataset.look || "") ? " night" : ""))).toMatch(/^#fbf7ef$| night$/);
      const light = await super.analyze();
      return Object.assign({}, dark, { violations: dark.violations.concat(light.violations.map((v) => Object.assign({}, v, { id: "in light: " + v.id }))) });
    } finally { await setLight(page, false); }
  }
}
module.exports = { AxeBuilder, setLight };
