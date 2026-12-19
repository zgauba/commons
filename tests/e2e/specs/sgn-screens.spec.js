// SGN contract row 8: the five sign-up screens at phone size, EN + AR, written to this test's output folder
// (test-results/…/sgn-<screen>-<lang>.png) so anyone can re-take and look at them; never overflow sideways.
const { test, expect } = require("@playwright/test");
const { sgnBackend, toAccountStep, createAccount, claimHome, savePin } = require("./sgn-flow");

async function snap(page, name) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide, name + " scrolls sideways").toBe(false);
  await page.screenshot({ path: test.info().outputPath(name + ".png"), fullPage: true });
}

for (const lang of ["en", "ar"]) {
  test(`row 8 (${lang}): account, unticked error, Your Home, Pin, Stay in the loop`, async ({ page }) => {
    await sgnBackend(page, {}, {}, lang === "ar" ? "ar" : undefined);
    await toAccountStep(page);
    await snap(page, `sgn-step1-account-${lang}`);
    await page.locator("#go").click();                                   // box unticked
    await expect(page.locator("#msg")).toBeVisible();
    await snap(page, `sgn-step1-error-${lang}`);
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect(page.locator("#sgnStep")).toHaveText(/2/);
    await snap(page, `sgn-step2-home-${lang}`);
    await claimHome(page);
    await expect(page.locator("#savePin")).toBeVisible();
    await snap(page, `sgn-step3-pin-${lang}`);
    await savePin(page);
    await expect(page.locator("#loop")).toBeVisible();
    await snap(page, `sgn-step4-loop-${lang}`);
  });
}
