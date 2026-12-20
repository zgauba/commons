// Page help (2026-11-06): a "?" in the top bar. HLF (2026-12-20): it is a link straight to the page's Help section
// (docs/plans/HLF-contract.md), no pop-up; hlf-help.spec.js lands on each section in EN + AR.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok } = require("./stub");
const { eventsBackend, adminBackend, signIn, LIVE_ID } = require("./backends");

const helpHref = (page) => page.locator("#jcHelpBtn").getAttribute("href");

test("events list and an event page each link to their own Help section", async ({ page }) => {
  const eb = eventsBackend();
  await stubBackend(page, { rpc: eb.rpc });
  await signIn(page);
  await page.goto("events/");
  expect(await helpHref(page)).toMatch(/\/help\/events\/$/);
  await page.goto("events/?id=" + LIVE_ID);
  await expect(page.locator("#jcBackBtn")).toBeVisible();
  expect(await helpHref(page)).toMatch(/\/help\/events\/#map$/);
});

test("My Home links to the My Home Help section, in Arabic too", async ({ page }) => {
  const eb = eventsBackend();
  await stubBackend(page, { rpc: eb.rpc });
  await signIn(page);
  await page.goto("home/");
  expect(await helpHref(page)).toMatch(/\/help\/home\/#my-home$/);
  await page.locator("#langBtn").click();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("aria-label", "مساعدة");
  expect(await helpHref(page)).toMatch(/\/help\/home\/#my-home$/);
});

test("Organizer Tools links to the Organizers Help page; the lock screen to how someone gets access", async ({ page }) => {
  const ab = adminBackend();
  await stubBackend(page, { rpc: ab.rpc });
  await signIn(page);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();
  expect(await helpHref(page)).toMatch(/\/help\/organizers\/#get-access$/);
  await page.locator("#code").fill("COMMUNITY-1");
  await page.locator("#go").click();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/organizers\/$/);   // the ? is already there: wait for its new target
});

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

test("narrow phone (320 px): back arrow, name, '?' and language all stay on screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const eb = eventsBackend();
  await stubBackend(page, { rpc: eb.rpc });
  await signIn(page);
  await page.goto("events/?id=" + LIVE_ID);
  for (const sel of ["#jcBackBtn", "#jcHelpBtn", "#langBtn"]) {
    const b = await page.locator(sel).boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(320);
  }
});
