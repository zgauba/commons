// HLP row 12 — the footer and the "?" panels reach the Help site (docs/plans/HLP-shared-changes.md S1–S3).
// Applied at integration with the shared changes; runs in the normal suite after that.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, CONFIG } = require("./stub");
// every module on, so no Help page hides its sections
const MODS = ["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"];
const ALL_ON = Object.assign({}, CONFIG, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: true }])) });

const KEYS = ["events", "event", "home", "signin", "join", "reset", "courts", "court", "pets", "pet", "cats", "community", "admin"];

test("footer: a Help link on a module page and on a Help page, EN and AR, reaching /help/", async ({ page }) => {
  for (const [lang, url, label] of [["en", "events/", "Help"], ["ar", "pets/", "المساعدة"], ["en", "help/getting-started/", "Help"]]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
    await page.goto(url);
    await expect(page.locator("#ftHelp")).toHaveText(label);
    await page.locator("#ftHelp").click();
    await expect(page).toHaveURL(/help\/$/);
    await expect(page.locator("h1")).toBeVisible();
  }
});

test("each of the 13 \"?\" panels has a More Help link that reaches its Help page and section", async ({ page, request }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("events/");
  const targets = [];
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => jcSetLang(l), lang);
    for (const key of KEYS) {
      await page.evaluate((k) => jcHelpOpen(k), key);
      const a = page.locator("#jcHelpMore");
      await expect(a, key).toHaveText(lang === "ar" ? "مزيد من المساعدة" : "More Help");
      const href = await a.evaluate((x) => x.href);
      const u = new URL(href);
      expect((await request.get(u.origin + u.pathname)).status(), key).toBe(200);
      if (u.hash) targets.push([lang, key, u.pathname.replace(/.*\/help\//, "help/") + u.hash]);
      await page.evaluate(() => document.getElementById("jcHelp").close());
    }
  }
  // each section link opens its own page with that section on it (an id on another page does not count)
  for (const [lang, key, target] of targets) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto(target);
    await expect(page.locator(target.slice(target.indexOf("#"))), lang + " " + key + " " + target).toBeVisible();
  }
});
