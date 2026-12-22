// FYM — For You: nothing dropped, a More button (docs/plans/FYM-contract.md). Replaces HV2 H5's cut at 4:
// the home shows the first 4 cards in priority order; the rest sit behind "Show N More".
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { signIn, hubBackend, HUB_FULL } = require("./backends");

async function hub(page, opts = {}) {
  const b = hubBackend(opts);
  const stub = await stubBackend(page, { rpc: Object.assign(b.rpc, opts.rpc || {}) });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  // For You is drawn after its read, then once more when the push-status read settles: wait for that last draw
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  return stub;
}
const all = (page) => page.locator("#fyList a.fy");
const shown = (page) => page.locator("#fyList a.fy:visible");
const more = (page) => page.locator("#fyMore");
const shot = async (page, name) => {   // the viewport with the button in view (the fixed tab bar covers an element shot)
  await page.locator("#fyMore").evaluate((b) => b.scrollIntoView({ block: "center" }));
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/" + name + ".png" });   // pictures only when asked (SHOT_DIR=…/docs/qa/fym)
};
// HUB_FULL with Cats scope: every kind present. Order (HV2 H5): missing, seen out, to-dos, deadlines, booking.
const FULL = { scopes: ["cats"], forMe: HUB_FULL };

test("FYM row 1: more than 4 cards → 4 shown, Show N More reveals the rest in order, Show Less folds them", async ({ page }) => {
  await hub(page, FULL);
  const n = await all(page).count();
  expect(n).toBeGreaterThan(4);                              // nothing dropped: every card is on the page
  await expect(shown(page)).toHaveCount(4);
  await expect(shown(page).locator("b")).toHaveText(["Biscuit", "Mochi was seen out", "3 stray reports waiting", "A neighbour asked to borrow your Tent"]);
  await expect(more(page)).toHaveText(`Show ${n - 4} More`);
  await expect(more(page)).toHaveAttribute("aria-expanded", "false");
  await expect(more(page)).toHaveAttribute("aria-controls", "fyList");
  await expect(more(page)).toHaveClass(/\bbtn\b/);
  await expect(more(page)).toHaveClass(/\bghost\b/);
  await shot(page, "en-folded");
  const order = await all(page).locator("b").allTextContents();
  await more(page).click();
  await expect(shown(page)).toHaveCount(n);
  expect(await shown(page).locator("b").allTextContents()).toEqual(order);
  await expect(more(page)).toHaveText("Show Less");
  await expect(more(page)).toHaveAttribute("aria-expanded", "true");
  await expect(more(page)).toBeFocused();
  await shot(page, "en-open");
  await more(page).click();
  await expect(shown(page)).toHaveCount(4);
  await expect(more(page)).toHaveText(`Show ${n - 4} More`);
});

test("FYM row 2: exactly 4 cards → all shown, no button", async ({ page }) => {
  await hub(page, { scopes: ["cats"], forMe: { missing: HUB_FULL.missing, cat_reports: HUB_FULL.cat_reports, event: HUB_FULL.event, booking: HUB_FULL.booking } });
  await expect(shown(page)).toHaveCount(4);
  await expect(all(page)).toHaveCount(4);
  await expect(more(page)).toHaveCount(0);
});

test("FYM row 3: expanded stays expanded after a language switch; a reload starts folded", async ({ page }) => {
  await hub(page, FULL);
  const n = await all(page).count();
  await more(page).click();
  await expect(shown(page)).toHaveCount(n);
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(shown(page)).toHaveCount(n);
  await expect(more(page)).toHaveAttribute("aria-expanded", "true");
  await page.reload();
  await expect(page.locator("#hub")).toBeVisible();
  await expect(shown(page)).toHaveCount(4);
  await expect(more(page)).toHaveAttribute("aria-expanded", "false");
});

test("FYM row 3: expanded stays expanded after a Try Again re-read", async ({ page }) => {
  let reads = 0;
  const b = hubBackend(FULL);
  const base = b.rpc.jc_home_for_me;
  await hub(page, Object.assign({}, FULL, { rpc: { jc_home_for_me: (a, ctx) => {
    reads++;
    const r = base(a, ctx);
    if (reads === 1) r.body = Object.assign({}, r.body, { failed: ["pets"] });   // first read: one part failed
    return r;
  } } }));
  const n = await all(page).count();
  await more(page).click();
  await page.locator("#fyRetry").click();
  await expect(page.locator(".fyfail")).toHaveCount(0);
  await expect(more(page)).toHaveAttribute("aria-expanded", "true");
  await expect(shown(page)).toHaveCount(await all(page).count());
  expect(await all(page).count()).toBeGreaterThanOrEqual(n);
});

test("FYM row 4: Arabic + RTL — the button reads the Arabic string with the number, cards in the same order", async ({ page }) => {
  await hub(page, Object.assign({ lang: "ar" }, FULL));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const n = await all(page).count();
  await expect(shown(page)).toHaveCount(4);
  await expect(more(page)).toHaveText(`عرض ${n - 4} أخرى`);
  await shot(page, "ar-folded");
  await more(page).click();
  await expect(more(page)).toHaveText("عرض أقل");
  await expect(shown(page)).toHaveCount(n);
});
