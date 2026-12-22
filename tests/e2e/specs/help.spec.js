// Page help (2026-11-06): a "?" in the top bar. HLF (2026-12-20): it is a link straight to the page's Help section
// (docs/plans/HLF-contract.md), no pop-up. Where each screen's ? goes: hlf-help.spec.js ("every app screen has the ?").
// TRIM (2026-12-22): this file keeps only the in-place language switch; the 320 px header is ntb-header.spec.js row 9.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok } = require("./stub");
const { eventsBackend, signIn, LIVE_ID } = require("./backends");

test("one '?' only, after a language switch and moving between pages of the app; label follows the language", async ({ page }) => {
  const eb = eventsBackend();
  await stubBackend(page, { rpc: eb.rpc });
  await signIn(page);
  await page.goto("events/?id=" + LIVE_ID);
  await page.locator("#langBtn").click();
  await expect(page.locator("#jcHelpBtn")).toHaveCount(1);
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("aria-label", "مساعدة");
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#jcHelpBtn")).toHaveCount(1);
});
