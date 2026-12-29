// One picture per main screen, English and Arabic, against the suite's stubs (LGT, docs/plans/LGT-light-mode-plan.md).
//   THEME_OUT   absolute folder for the pictures (required)
//   THEME_BASE  an earlier folder: each picture must match its namesake there pixel for pixel
//   THEME_LIGHT set to 1: every picture in light
//   THEME_WIDTH the phone's width in px (390 when not set)
// Run: THEME_OUT=/tmp/after THEME_BASE=/tmp/before npx playwright test --config=playwright.theme.config.js
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("../specs/stub");
const B = require("../specs/backends");
const { SCREENS, drawScreen } = require("../specs/theme-screens");

const OUT = process.env.THEME_OUT, BASE = process.env.THEME_BASE;

for (const lang of ["en", "ar"]) for (const row of SCREENS) {
  const [name, , , , , , whole] = row;
  test(name + " " + lang, async ({ page }) => {
    expect(OUT && path.isAbsolute(OUT), "THEME_OUT must be an absolute folder").toBe(true);
    if (process.env.THEME_WIDTH) await page.setViewportSize({ width: +process.env.THEME_WIDTH, height: 664 });
    await drawScreen(page, expect, stubBackend, row, { lang, light: !!process.env.THEME_LIGHT });
    // the two texts that change from run to run: the test server's port in a shared link, and the time on event day and App Health
    await page.evaluate((day) => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode, link = n.data.replace(/localhost:\d+/g, "commons.ae"), t = day ? link.replace(/\d\d:\d\d/g, "12:00") : link;
        if (t !== n.data) n.data = t;                                                // writing the same text again redraws it, a few pixels off
      }
    }, ["event-day", "organizer-health"].includes(name));
    const file = name + "-" + lang + ".png";
    fs.mkdirSync(OUT, { recursive: true });
    const shot = await page.screenshot({ path: path.join(OUT, file), animations: "disabled", caret: "hide", fullPage: !!whole });
    if (BASE) expect(shot.equals(fs.readFileSync(path.join(BASE, file))), file + " differs from " + BASE).toBe(true);
  });
}

// the event-day switch pressed to "done": the one dark colour LGT-a changes, so it's never compared, only looked at
for (const lang of ["en", "ar"]) test("done-button " + lang, async ({ page }) => {
  await stubBackend(page, { rpc: B.dayBackend().rpc });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await B.signIn(page);
  await page.goto("events/?id=" + B.DAY_ID + "&tab=mine");
  await page.locator("#live [data-live=done]").click();
  await expect(page.locator("#live [data-live=done]")).toHaveAttribute("aria-pressed", "true");
  fs.mkdirSync(OUT, { recursive: true });
  await page.locator("#live .tog").screenshot({ path: path.join(OUT, "done-button-" + lang + ".png"), animations: "disabled" });
});
