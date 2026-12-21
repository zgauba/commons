// HLP row 12 — the footer reaches the Help site (docs/plans/HLP-shared-changes.md S1–S3).
// Applied at integration with the shared changes; runs in the normal suite after that.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, CONFIG } = require("./stub");
// every module on, so no Help page hides its sections
const MODS = ["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"];
const ALL_ON = Object.assign({}, CONFIG, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: true }])) });

// HLF (2026-12-20): on a module page the link goes to that screen's Help section (signed out here: the sign-in screen's;
// hlf-help.spec.js checks each); on a Help page, /help/
test("footer: a Help link on a module page and on a Help page, EN and AR, reaching the Help site", async ({ page }) => {
  for (const [lang, url, label, to] of [["en", "events/", "Help", /\/help\/getting-started\/#sign-in$/], ["ar", "pets/", "المساعدة", /\/help\/getting-started\/#sign-in$/], ["en", "help/getting-started/", "Help", /help\/$/]]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
    await page.goto(url);
    await expect(page.locator("#ftHelp")).toHaveText(label);
    if (url.startsWith("help/")) await page.locator("#ftHelp").click();   // inside Help: same tab
    else {                                                                  // from the app: its own tab (Zeeshan 2026-12-21)
      const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator("#ftHelp").click()]);
      await expect(tab).toHaveURL(to);
      await tab.close();
      await page.goto(await page.locator("#ftHelp").getAttribute("href"));
    }
    await expect(page).toHaveURL(to);
    await expect(page.locator("h1")).toBeVisible();
  }
});

// The "?" panels and their More Help links are gone (HLF, 2026-12-20): hlf-help.spec.js "every map entry reaches a real page
// and section" replaces the 13-panel test.
