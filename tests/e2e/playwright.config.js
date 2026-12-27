// Serves the repo root as-is (Pages has no build either) and runs against stubs —
// no test ever reaches the real Supabase project (see specs/stub.js).
const { defineConfig, devices } = require("@playwright/test");
const { port, webServer, baseURL } = require("./port.js");   // per checkout, see port.js
const { proxyFor } = require("./tripwire.js");

module.exports = defineConfig({
  testDir: "specs",
  fullyParallel: true,
  // Local runs: 2 workers (~1.7 GB; the default 5 took ~3 GB, and parallel sessions' runs locked this 16 GB Mac, VGL
  // 2026-12-23). CI (GitHub sets CI=true) keeps Playwright's default; the workflow's --workers flag overrides either.
  workers: process.env.CI ? undefined : 2,
  retries: 0,
  reporter: "list",
  // Anything a test sends beyond localhost goes to the tripwire, which refuses it and lists it when the run ends (tripwire.js).
  globalSetup: require.resolve("./tripwire.js"),
  use: {
    baseURL: baseURL(port),
    serviceWorkers: "block",
    // Playwright's default phone is set to light. Commons is about to follow the phone (docs/plans/LGT-light-mode-plan.md, row 0):
    // unpinned, the whole suite would move to light and dark would go untested. Tests for light set colorScheme themselves.
    colorScheme: "dark",
    proxy: proxyFor(port),
  },
  projects: [
    { name: "mobile", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    // Same iPhone viewport/UA on the real iOS engine (WebKit). Three shipped bugs were iPhone-Safari-only
    // and passed the Chromium project (Known Gap 17). Bare `npx playwright test` runs BOTH projects (needs webkit installed); `npm test` = Chromium only. Run on its own: `npx playwright test --project=webkit`.
    // Tests tagged @nobrowser never open a page (source and string checks): same result on every engine, so once, here not (TCL-b).
    { name: "webkit", grepInvert: /@nobrowser/, use: { ...devices["iPhone 13"], trace: "retain-on-failure" } },
  ],
  webServer: webServer(port),
});
