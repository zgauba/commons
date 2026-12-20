// MK-WA-b — the classifieds WhatsApp group: Marketplace → Reports → its own screen (Marketplace / community admins),
// and the share block on the poster's own open For Sale / Free listing. Contract: docs/plans/MK-WA-b-contract.md rows 1–4.
const { test, expect } = require("@playwright/test");
const { stubBackend, MEMBER } = require("./stub");
const { signIn } = require("./backends");
const { marketBackend, mkId: ID, MK_NOW: NOW, mkIso, MK_MY_HOME } = require("./market-backend");

test.use({ timezoneId: "Asia/Dubai" });

const GROUP = "https://chat.whatsapp.com/AbCdEfGhIjKlMnOp12";
const MY_NUMBER = "+971551112222";
const named = (calls, name) => calls.filter((c) => c.name === name);
const asAdmin = (scopes) => Object.assign({}, MEMBER, { admin_scopes: scopes });

const mine = (n, extra) => Object.assign({ id: ID(n), kind: "sale", category: "electronics", title: "Old TV", price: 300,
  village: "ain-al-maha", photos: [], created_at: mkIso(1), home: MK_MY_HOME, contact: MY_NUMBER, mine: true }, extra);
const someoneElses = { id: ID(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450,
  village: "seef-al-jubail", photos: [], created_at: mkIso(3),
  home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" }, contact: "+971501234567" };

async function open(page, b, opts = {}) {
  await page.clock.install({ time: NOW });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  // record what would be copied (or refuse, as iOS can), and keep WhatsApp links from navigating
  await page.addInitScript((failCopy) => {
    window.__copied = [];
    try { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (t) => {
      if (failCopy) return Promise.reject(new Error("denied"));
      window.__copied.push(t); return Promise.resolve();
    } } }); } catch (e) {}
    window.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[target="_blank"]'); if (a) e.preventDefault(); }, true);
  }, !!opts.failCopy);
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("marketplace/" + (opts.q || ""));
  return stub;
}
const pageLink = (page, id) => page.evaluate((i) => location.origin + location.pathname + "?listing=" + i, id);

/* ---------- row 1: the admin screen ---------- */
for (const scope of ["marketplace", "community"]) {
  test(`a ${scope} admin sets the classifieds group link from Reports, as Organizer Tools → Pets`, async ({ page }) => {
    const b = marketBackend({ me: asAdmin([scope]), queue: [] });
    const { calls } = await open(page, b, { q: "?tab=reports" });
    const row = page.locator("#wgOpen");
    await expect(row).toContainText("Classifieds WhatsApp group");
    await expect(row).toContainText("Not set yet: posters can only send a listing to one person at a time");
    await row.click();
    await expect(page.locator("h1")).toHaveText("Classifieds WhatsApp group");
    await expect(page.locator("h2.group")).toHaveText(["What it does", "How to get the link", "Who sees it"]);
    await expect(page.locator("#wgHow > li")).toHaveCount(5);
    await expect(page.locator("#wgHow > li").first()).toHaveText("Open WhatsApp and go to your community's classifieds group.");
    await expect(page.locator("#wgLinkClear")).toHaveCount(0);
    await expect(page.locator("#wgLinkTest")).toHaveCount(0);

    await page.locator("#wgLink").fill("  " + GROUP + "  ");
    await page.locator("#wgLinkSave").click();
    await expect(page.locator("#msg")).toHaveText("Group link saved.");
    expect(named(calls, "jc_admin_market_group_set").map((c) => c.args)).toEqual([{ p_link: GROUP }]);
    await expect(page.locator("#wgLinkTest")).toHaveAttribute("href", GROUP);
    await expect(page.locator("#wgLinkTest")).toHaveText("Test It: Open the Group");
    await expect(page.locator("#wgLinkClear")).toBeVisible();

    await page.locator("#jcBackBtn").click();
    await expect(page.locator("#mktab-reports")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#wgOpen")).toContainText("Set: posters can share For Sale and Free listings to it");
  });
}

test("the group screen checks the link before sending: not an invite link, or nothing to save", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: [] });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await page.locator("#wgOpen").click();
  await page.locator("#wgLink").fill("https://example.com/join/AbCdEfGhIjKlMnOp12");
  await page.locator("#wgLinkSave").click();
  await expect(page.locator("#msg")).toHaveText("That isn't a WhatsApp group invite link. It starts with https://chat.whatsapp.com/");
  await page.locator("#wgLink").fill("   ");
  await page.locator("#wgLinkSave").click();
  await expect(page.locator("#msg")).toHaveText("Paste the group's invite link first. To take the link away, use Remove Link.");
  expect(named(calls, "jc_admin_market_group_set")).toEqual([]);
});

test("Remove Link asks first, then sends an empty link", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["community"]), queue: [], group: GROUP });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await expect(page.locator("#wgOpen")).toContainText("Set: posters can share");
  await page.locator("#wgOpen").click();
  page.once("dialog", (d) => d.dismiss());
  await page.locator("#wgLinkClear").click();
  await expect(page.locator("#wgLinkClear")).toBeVisible();
  expect(named(calls, "jc_admin_market_group_set")).toEqual([]);
  page.once("dialog", (d) => { expect(d.message()).toContain("Send to Someone Else"); d.accept(); });
  await page.locator("#wgLinkClear").click();
  await expect(page.locator("#msg")).toHaveText("Group link removed.");
  expect(named(calls, "jc_admin_market_group_set").map((c) => c.args)).toEqual([{ p_link: "" }]);
  await expect(page.locator("#wgLinkClear")).toHaveCount(0);
});

test("a resident sees no Reports tab and no group row, and the group link isn't read on the lists", async ({ page }) => {
  const b = marketBackend({ group: GROUP });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await expect(page.locator('[role="tab"]')).toHaveText(["Buy & Sell", "My Listings"]);
  await expect(page.locator(".ptcard").first()).toBeVisible();
  await expect(page.locator("#wgOpen")).toHaveCount(0);
  expect(named(calls, "jc_market_group_get")).toEqual([]);
});

/* ---------- rows 2–3: the poster's share block ---------- */
test("my own open For Sale listing: the message, Tell the Classifieds Group (copy, then the group) and Send to Someone Else", async ({ page }) => {
  const b = marketBackend({ listings: [mine(3)], group: GROUP });
  await open(page, b, { q: "?listing=" + ID(3) });
  const text = "For sale: Old TV, AED 300. See it on Commons: " + await pageLink(page, ID(3));
  await expect(page.locator("#mkShareHead")).toHaveText("Share on WhatsApp");
  await expect(page.locator("#mkSWaText")).toHaveText(text);
  const g = page.locator("#mkSWaGroup");
  await expect(g).toHaveText("Tell the Classifieds Group");
  await expect(g).toHaveAttribute("href", GROUP);
  await expect(page.locator("#mkSWaAny")).toHaveText("Send to Someone Else");
  await expect(page.locator("#mkSWaAny")).toHaveAttribute("href", "https://wa.me/?text=" + encodeURIComponent(text));
  await expect(page.locator("#mkShare")).not.toContainText("551112222");
  expect(await page.locator("#mkSWaAny").getAttribute("href")).not.toContain("551112222");
  await g.click();
  await expect(page.locator("#msg")).toHaveText("Message copied. Paste it into the group.");
  expect(await page.evaluate(() => window.__copied)).toEqual([text]);
});

test("my own open Free listing: the Free message", async ({ page }) => {
  const b = marketBackend({ listings: [mine(5, { kind: "free", title: "Baby stroller", price: null, category: "kids_baby" })], group: GROUP });
  await open(page, b, { q: "?listing=" + ID(5) });
  await expect(page.locator("#mkSWaText")).toHaveText("Free: Baby stroller. See it on Commons: " + await pageLink(page, ID(5)));
  await expect(page.locator("#mkSWaGroup")).toBeVisible();
});

test("when copying fails, the poster is told to copy the message from the box", async ({ page }) => {
  const b = marketBackend({ listings: [mine(3)], group: GROUP });
  await open(page, b, { q: "?listing=" + ID(3), failCopy: true });
  await page.locator("#mkSWaGroup").click();
  await expect(page.locator("#msg")).toHaveText("Couldn't copy the message. Copy it from the box above.");
});

test("no group link set: the message and only Send to Someone Else", async ({ page }) => {
  const b = marketBackend({ listings: [mine(3)] });
  const { calls } = await open(page, b, { q: "?listing=" + ID(3) });
  await expect(page.locator("#mkSWaAny")).toBeVisible();
  await expect(page.locator("#mkSWaText")).toContainText("For sale: Old TV, AED 300.");
  expect(named(calls, "jc_market_group_get").length).toBe(1);
  await expect(page.locator("#mkSWaGroup")).toHaveCount(0);
});

test("no group link set, my own Free listing: the Free message and only Send to Someone Else", async ({ page }) => {
  const b = marketBackend({ listings: [mine(5, { kind: "free", title: "Baby stroller", price: null, category: "kids_baby" })] });
  await open(page, b, { q: "?listing=" + ID(5) });
  await expect(page.locator("#mkSWaAny")).toBeVisible();
  await expect(page.locator("#mkSWaText")).toHaveText("Free: Baby stroller. See it on Commons: " + await pageLink(page, ID(5)));
  await expect(page.locator("#mkSWaGroup")).toHaveCount(0);
});

const NOT_SHOWN = [
  { t: "someone else's listing", l: someoneElses, id: ID(1) },
  { t: "my own Borrow listing", l: mine(6, { kind: "borrow", category: "tools_garden", title: "Hedge trimmer", price: null }), id: ID(6), borrow: true },
  { t: "my own sold listing", l: mine(3, { state: "sold" }), id: ID(3) },
  { t: "my own given listing", l: mine(5, { kind: "free", price: null, state: "given" }), id: ID(5) },
  { t: "my own closed listing", l: mine(3, { state: "closed" }), id: ID(3) },
  { t: "my own expired listing", l: mine(3, { state: "expired" }), id: ID(3) },
  { t: "my own open listing past its end date", l: mine(3, { expires_at: mkIso(1) }), id: ID(3) },
  { t: "my own listing hidden by an admin", l: mine(3, { hidden: true }), id: ID(3) },
  { t: "my own listing waiting for my still-available answer", l: mine(3, { checkin_lapsed: true }), id: ID(3) },
];
for (const c of NOT_SHOWN) {
  test(`no share section, and the group link isn't read: ${c.t}`, async ({ page }) => {
    const b = marketBackend({ listings: [c.l], group: GROUP, borrow: !!c.borrow });
    const { calls } = await open(page, b, { q: "?listing=" + c.id });
    await expect(page.locator("#mkFacts")).toBeVisible();
    await expect(page.locator("#mkShare")).toHaveCount(0);
    expect(named(calls, "jc_market_group_get")).toEqual([]);
  });
}

/* ---------- row 4: Arabic ---------- */
test("Arabic: the share block and its two messages read right to left", async ({ page }) => {
  const b = marketBackend({ listings: [mine(3), mine(5, { kind: "free", title: "Baby stroller", price: null, category: "kids_baby" })], group: GROUP });
  await open(page, b, { q: "?listing=" + ID(3), lang: "ar" });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkSWaText")).toHaveText("للبيع: Old TV، 300 درهم. شاهده على Commons: " + await pageLink(page, ID(3)));
  await expect(page.locator("#mkSWaGroup")).toHaveText("أخبر مجموعة الإعلانات المبوّبة");
  await page.goto("marketplace/?listing=" + ID(5));
  await expect(page.locator("#mkSWaText")).toHaveText("مجاناً: Baby stroller. شاهده على Commons: " + await pageLink(page, ID(5)));
});

test("Arabic: the admin group screen", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: [] });
  await open(page, b, { q: "?tab=reports", lang: "ar" });
  await expect(page.locator("#wgOpen")).toContainText("مجموعة واتساب للإعلانات المبوّبة");
  await page.locator("#wgOpen").click();
  await expect(page.locator("h1")).toHaveText("مجموعة واتساب للإعلانات المبوّبة");
  await expect(page.locator("#wgHow > li").first()).toHaveText("افتح واتساب وانتقل إلى مجموعة الإعلانات المبوّبة في مجتمعك.");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

/* ---------- code review M1: the error paths ---------- */
test("the link can't be read: the row and the screen say so, and Save still works", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: [], groupFail: "UNKNOWN" });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await expect(page.locator("#wgOpen")).toContainText("The current link couldn't be read just now");
  b.st.groupFail = null;                       // reopening the screen tries the read again
  b.st.group = GROUP;
  await page.locator("#wgOpen").click();
  await expect(page.locator("#wgLink")).toHaveValue(GROUP);
  expect(named(calls, "jc_market_group_get").length).toBe(2);
});

test("the link can't be read on my listing: only Send to Someone Else, and the page stays usable", async ({ page }) => {
  const b = marketBackend({ listings: [mine(3)], group: GROUP, groupFail: "UNKNOWN" });
  await open(page, b, { q: "?listing=" + ID(3) });
  await expect(page.locator("#mkSWaAny")).toBeVisible();
  await expect(page.locator("#mkSWaGroup")).toHaveCount(0);
  await expect(page.locator("#mkEdit")).toBeVisible();
});

test("an admin whose role was taken away meanwhile: Save is refused and the page goes back to Buy & Sell", async ({ page }) => {
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: [] });
  await open(page, b, { q: "?tab=reports" });
  await page.locator("#wgOpen").click();
  b.st.me = MEMBER;
  await page.locator("#wgLink").fill(GROUP);
  await page.locator("#wgLinkSave").click();
  await expect(page.locator("#mktab-sell")).toHaveAttribute("aria-selected", "true");
  expect(b.st.group).toBe(null);
});

// HLF (Zeeshan 2026-12-20: every app screen has the ?): the group screen → Marketplace Help, For organizers
test("HLF: the ? on the classifieds group screen lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: [] });
  await open(page, b, { q: "?tab=reports" });
  await helpLands(page, async (p) => {
    await p.goto("marketplace/?tab=reports"); await p.locator("#wgOpen").click();
    await expect(p.locator("h1")).toHaveText(/./);
    await expect(p.locator("#wgHow")).toBeVisible();
  }, "marketplace/#organizers");
});

test("HLF: the ? on the Marketplace Reports tab lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  const b = marketBackend({ me: asAdmin(["marketplace"]), queue: [] });
  await open(page, b, { q: "?tab=reports" });
  await helpLands(page, async (p) => {
    await p.goto("marketplace/?tab=reports"); await expect(p.locator("#wgOpen")).toBeVisible();
  }, "marketplace/#organizers");
});
