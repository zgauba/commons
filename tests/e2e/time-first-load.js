// How long until the home shows something, on fresh Chromium loads? Two addresses, loaded in turn so both meet the same
// connection. The database host can't be reached from here on purpose: nothing is read, written or counted.
//   node time-first-load.js https://<preview>.pages.dev https://commons.ae
const { chromium, devices } = require("@playwright/test");
const LOADS = 5;

(async () => {
  const sites = process.argv.slice(2);
  if (!sites.length || !sites.every((s) => /^https:\/\//.test(s))) { console.error("usage: node time-first-load.js https://<address> [https://<another>]"); process.exit(2); }
  const browser = await chromium.launch({ args: ["--host-resolver-rules=MAP *.supabase.co ~NOTFOUND"] });
  const times = sites.map(() => []);
  for (let i = 0; i < LOADS; i++) {
    for (const [n, site] of sites.entries()) {
      const context = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
      const page = await context.newPage();
      await page.goto(site + "/", { waitUntil: "load", timeout: 30000 });
      times[n].push(await page.evaluate(() => [performance.getEntriesByName("first-contentful-paint")[0].startTime,
        performance.getEntriesByType("navigation")[0].loadEventEnd].map(Math.round)));
      await context.close();
    }
  }
  await browser.close();
  sites.forEach((site, n) => {
    ["first paint", "everything loaded"].forEach((what, k) => {
      const all = times[n].map((t) => t[k]), sorted = [...all].sort((a, b) => a - b);
      console.log(site + "  " + what + ", ms: " + all.join(", ") + "  middle " + sorted[LOADS >> 1] + "  slowest " + sorted[LOADS - 1]);
    });
  });
})();
