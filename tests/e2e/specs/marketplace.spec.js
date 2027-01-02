// MK-b — Marketplace (Buy & Sell) resident screens. Contract: docs/plans/MK-b-contract.md; plan docs/plans/MK-plan.md.
// The stub (market-backend.js) mirrors MK-a: a home label, never a name; the number only while a listing is visible.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("./axe").AxeBuilder;
const { stubBackend, MEMBER_NO_HOME, ok } = require("./stub");
const { signIn } = require("./backends");
const { marketBackend: backend, mkId: ID, MK_NOW: NOW } = require("./market-backend");
const placeholder = require("./placeholder");

test.use({ timezoneId: "Asia/Dubai" });

const named = (calls, name) => calls.filter((c) => c.name === name);
const lastCall = (calls, name) => named(calls, name).pop();

async function open(page, b, opts = {}) {
  await page.clock.install({ time: NOW });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  // keep WhatsApp links from navigating (no request may leave the stubs)
  await page.addInitScript(() => {
    window.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[target="_blank"]'); if (a) e.preventDefault(); }, true);
  });
  const stub = await stubBackend(page, { rpc: b.rpc, storage: opts.storage });
  await signIn(page);
  if (opts.hub) return stub;
  await page.goto("marketplace/" + (opts.q || ""));
  return stub;
}
async function bigJpeg(page, label) {
  const b64 = await page.evaluate((t) => {
    const c = document.createElement("canvas"); c.width = 1600; c.height = 1200;
    const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 1600, 1200);
    gr.addColorStop(0, "#4b7bc5"); gr.addColorStop(1, "#5a2d3d");
    g.fillStyle = gr; g.fillRect(0, 0, 1600, 1200);
    g.fillStyle = "#fff"; g.font = "200px sans-serif"; g.fillText(t, 400, 700);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  }, label);
  return { name: "IMG_" + label + ".jpg", mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") };
}

test("off: the switched-off screen, no Marketplace RPC, no bar button, no home card", async ({ page }) => {
  const b = backend({ enabled: false });
  const { calls } = await open(page, b);
  await expect(page.locator("#mkOff")).toHaveText("This section isn't open in your community right now.");
  expect(calls.filter((c) => /^jc_market/.test(c.name))).toEqual([]);
  await expect(page.locator('#tabbar a[data-tab="marketplace"]')).toHaveCount(0);
  await page.goto("./");
  await expect(page.locator("#tiles b").first()).toBeVisible();
  await expect(page.locator("#tiles b")).not.toContainText(["Marketplace"]);
  await expect(page.locator("#tiles a[href='marketplace/']")).toHaveCount(0);
  expect(named(calls, "jc_market_for_me")).toEqual([]);
});

test("on: a bar button, a home card, the Buy & Sell tab; a renamed section shows its own name", async ({ page }) => {
  const b = backend({ labels: { marketplace: { name: { en: "Souq", ar: "سوق الجزيرة" } } } });
  await open(page, b);
  await expect(page.locator('#tabbar a[data-tab="marketplace"] span')).toHaveText("Souq");
  await expect(page.locator("h1")).toHaveText("Souq");
  await expect(page).toHaveTitle(/^Souq — /);
  await expect(page.locator('[role="tab"]')).toHaveText(["Buy & Sell", "My Listings"]);
  await expect(page.locator("#mktab-sell")).toHaveAttribute("aria-selected", "true");
  await page.goto("./");
  const cardEl = page.locator('#tiles [data-tile="marketplace"]');                       // HV2c: module cards → Explore tiles
  await expect(cardEl.locator("a.tile b")).toHaveText("Souq");
  await expect(cardEl.locator("a.tile")).toHaveAttribute("href", "marketplace/");
});

test("on, not renamed: Marketplace in the bar, the heading and the home card", async ({ page }) => {
  await open(page, backend());
  await expect(page.locator("h1")).toHaveText("Marketplace");
  await expect(page.locator('#tabbar a[data-tab="marketplace"] span')).toHaveText("Marketplace");
  await page.goto("./");
  await expect(page.locator('#tiles [data-tile="marketplace"]').locator("a.tile b")).toHaveText("Marketplace");
});

test("posting: one-tap category among 12, price for sale only, 2 photos, the number required with its disclosure", async ({ page }) => {
  const b = backend();
  const { calls } = await open(page, b);
  await page.locator("#mkPost").click();
  await expect(page.locator("h1")).toHaveText("Post a Listing");
  const grid = page.locator("#mkCatPick [data-cat]");
  await expect(grid).toHaveCount(12);
  await expect(page.locator("#mkCatPick-vehicles")).toContainText("Vehicles");
  await expect(page.locator("#mkCatPick-vehicles")).toContainText("Cars");
  await expect(page.locator("#mkCatPick-appliances")).toContainText("Appliances");
  await expect(page.locator("#mkCatPick-appliances")).toContainText("Larger Appliances");
  await expect(page.locator("#mkCatPick-building")).toContainText("Building & Renovation");
  await expect(page.locator("#mkCatPick-building")).toContainText("Countertops");
  await expect(page.locator("#mkCatPick-building")).toContainText("Bricks");
  await expect(page.locator("#mkNumberWho")).toHaveText("Members of Jubail Commons who open this listing see your number and can message you on WhatsApp. Commons deletes it when the listing closes or expires. Anyone who already messaged you keeps it in their WhatsApp.");
  await expect(page.locator("#mkBanned")).toHaveText("Not allowed: weapons, medicines, alcohol, tobacco, live animals, counterfeit or stolen goods, anything illegal in the UAE, and business services.");
  await expect(page.locator("body")).not.toContainText("isn't part of the deal");

  // Free: no price field; For sale: the price field
  await page.locator("#mkKind-free").click();
  await expect(page.locator("#mkPrice")).toHaveCount(0);
  await page.locator("#mkKind-sale").click();
  await expect(page.locator("#mkPrice")).toBeVisible();

  await page.locator("#mkCatPick-vehicles").click();
  await expect(page.locator("#mkCatPick-vehicles")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#mkTitle").fill("Nissan Patrol 2019");
  await page.locator("#mkPrice").fill("85,000");
  await page.locator("#mkPhotoIn").setInputFiles(await bigJpeg(page, "A"));
  await expect(page.locator(".mkphoto img")).toHaveCount(1);
  await page.locator("#mkPhotoIn").setInputFiles(await bigJpeg(page, "B"));
  await expect(page.locator(".mkphoto img")).toHaveCount(2);

  // no number: the form says it's needed and sends nothing
  await page.locator("#mkSave").click();
  await expect(page.locator("#msg")).toHaveText("Add your WhatsApp number. That's how neighbours reach you.");
  await expect(page.locator("#mkNumber")).toBeFocused();
  expect(named(calls, "jc_market_save")).toEqual([]);
  // a wrong one: said, nothing sent
  await page.locator("#mkNumber").fill("050 123 4567");
  await page.locator("#mkSave").click();
  await expect(page.locator("#msg")).toHaveText("Enter the number with its country code, like +971 50 123 4567.");
  expect(named(calls, "jc_market_save")).toEqual([]);

  await page.locator("#mkNumber").fill("+971 50 765 4321");
  await page.locator("#mkSave").click();
  await expect(page.locator("#msg")).toContainText("Nissan Patrol 2019 is listed.");
  const save = lastCall(calls, "jc_market_save").args;
  expect(save).toMatchObject({ p_kind: "sale", p_category: "vehicles", p_title: "Nissan Patrol 2019", p_price: 85000,
    p_description: null, p_contact: "+971507654321" });
  expect(save.p_id).toMatch(/^[0-9a-f-]{36}$/);
  const ups = named(calls, "upload");
  expect(ups).toHaveLength(2);
  for (const u of ups) { expect(u.args.bucket).toBe("pet-photos"); expect(u.args.jpeg).toBe(true); expect(u.args.path).toContain("jubail/m/" + save.p_id + "/"); }
  expect(named(calls, "jc_market_photo_commit")).toHaveLength(2);

  // back on Buy & Sell: first, with its photo, title, price and village
  await page.locator("#jcBackBtn").click();
  const first = page.locator("#mkList li").first();
  await expect(first.locator("b")).toHaveText("Nissan Patrol 2019");
  await expect(first).toContainText("AED 85,000");
  await expect(first).toContainText("Ain Al Maha");
  await expect(first.locator(".ptph img")).toHaveCount(1);
});

test("posting: Appliances and Building & Renovation are each accepted on save", async ({ page }) => {
  const b = backend();
  const { calls } = await open(page, b);
  for (const [cat, kind, title] of [["appliances", "free", "Washing machine"], ["building", "sale", "Granite countertops"]]) {
    await page.locator("#mkPost").click();
    await page.locator("#mkKind-" + kind).click();
    await page.locator("#mkCatPick-" + cat).click();
    await page.locator("#mkTitle").fill(title);
    if (kind === "sale") await page.locator("#mkPrice").fill("1200");
    await page.locator("#mkNumber").fill("00971501234567");
    await page.locator("#mkSave").click();
    await expect(page.locator("#msg")).toContainText(title + " is listed.");
    expect(lastCall(calls, "jc_market_save").args).toMatchObject({ p_category: cat, p_kind: kind, p_price: kind === "sale" ? 1200 : null, p_contact: "+971501234567" });
    await page.locator("#jcBackBtn").click();
    await expect(page.locator("#mkList li").first().locator("b")).toHaveText(title);
  }
});

test("LSI: a listing's link without a home: Claim My Home, then that listing", async ({ page }) => {
  const b = backend({ me: MEMBER_NO_HOME });
  const home = (h) => { b.st.me = Object.assign({}, b.st.me, { home: h }); return ok(b.st.me); };
  b.rpc.jc_home_claim_v2 = (a) => home({ id: "h9", village: a.p_village, type: a.p_type, building: a.p_building, number: a.p_number,
    lat: null, lng: null, pin_set_at: null, members: [{ you: true, name: "a***@example.com", joined_at: "2026-11-03T00:00:00Z" }] });
  b.rpc.jc_home_pin_set = (a) => home(Object.assign({}, b.st.me.home, { lat: a.p_lat, lng: a.p_lng, pin_set_at: "2026-11-03T10:00:00Z" }));
  await open(page, b, { q: "?listing=" + ID(1) });
  await expect(page.locator("#mkNoHome")).toHaveText("Claim your home first to see and post listings.");
  await expect(page.locator("#mkGetRetry")).toHaveCount(0);
  await page.locator("#mkNoHomeClaim").click();
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("12");
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
  await page.locator("#savePin").click();
  await expect(page).toHaveURL(new RegExp("/commons/marketplace/\\?listing=" + ID(1) + "$"));
  await expect(page.locator("#view h1")).toContainText("Oak dining table");
});

test("no home: Claim My Home instead of the board and the Post button", async ({ page }) => {
  const b = backend({ me: MEMBER_NO_HOME });
  const { calls } = await open(page, b);
  await expect(page.locator("#mkNoHome")).toHaveText("Claim your home first to see and post listings.");
  await expect(page.locator("#mkBody a.btn[href='../home/']")).toHaveText("Claim My Home");
  await expect(page.locator("#mkPost")).toHaveCount(0);
  expect(named(calls, "jc_market_list")).toEqual([]);
});

test("browsing: For Sale · Free, category chips only where there's a listing, title search, freshness lines", async ({ page }) => {
  const b = backend();
  const { calls } = await open(page, b);
  await expect(page.locator("#mkType button")).toHaveText(["All", "For Sale", "Free"]);
  expect(lastCall(calls, "jc_market_list").args).toEqual({ p_kind: "sell", p_mine: false });
  await expect(page.locator("#mkType-all")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#mkList b")).toHaveText(["Old TV", "Oak dining table", "Baby stroller"]);
  // chips: All + the three used categories, nothing else
  await expect(page.locator("#mkCats [data-chip]")).toHaveText(["All", "Furniture & Home 1", "Electronics 1", "Kids & Baby 1"]);
  await expect(page.locator("#mkCat-all")).toHaveAttribute("aria-pressed", "true");
  // two rows, each with its own visible label, so two pressed "All"s read as two filters (Zeeshan 2026-12-15)
  await expect(page.locator("#mkType > legend")).toHaveText("Type");
  await expect(page.locator("#mkCats > legend")).toHaveText("Category");
  await expect(page.locator("#mkCats > legend")).toBeVisible();
  await expect(page.getByRole("group", { name: "Category" }).locator("[data-chip]")).toHaveCount(4);
  // freshness
  const oak = page.locator(`[data-listing="${ID(1)}"]`);
  await expect(oak).toContainText("Listed 3 days ago");
  // RB3-e: name, price in bold, category and village, freshness; one listing per row, a 104 px photo beside the text
  await expect(oak.locator(".ptbody > *")).toHaveText(["Oak dining table", "AED 450", "Furniture & Home · Seef Al Jubail", "Listed 3 days ago"]);
  await expect(oak.locator(".price")).toHaveCSS("font-weight", "700");
  const rows = await page.locator("#mkList li").evaluateAll((all) => all.map((li) => {
    const [r, p, t] = [li, li.querySelector(".ptph"), li.querySelector(".ptbody")].map((x) => x.getBoundingClientRect());
    return { x: Math.round(r.x), photo: Math.round(p.width), beside: t.left >= p.right && t.top < p.bottom };
  }));
  expect(rows).toEqual(Array(3).fill({ x: rows[0].x, photo: 104, beside: true }));
  await expect(page.locator(`[data-listing="${ID(2)}"]`)).toContainText("Still available · confirmed 2 days ago");
  // free: the green label where a price stands, never a price
  await expect(page.locator(`[data-listing="${ID(2)}"] .chip.good`)).toHaveText("Free");
  await expect(page.locator(`[data-listing="${ID(2)}"] .price`)).toHaveCount(0);
  // type
  await page.locator("#mkType-free").click();
  await expect(page.locator("#mkList b")).toHaveText(["Baby stroller"]);
  await expect(page.locator("#mkCats [data-chip]")).toHaveText(["All", "Kids & Baby 1"]);
  await page.locator("#mkType-sale").click();
  await expect(page.locator("#mkList b")).toHaveText(["Old TV", "Oak dining table"]);
  // category
  await page.locator("#mkCat-electronics").click();
  await expect(page.locator("#mkList b")).toHaveText(["Old TV"]);
  await page.locator("#mkCat-all").click();
  // search (titles)
  await page.locator("#mkSearch").fill("oak");
  await expect(page.locator("#mkList b")).toHaveText(["Oak dining table"]);
  await expect(page.locator("#mkSearch")).toBeFocused();
  await page.locator("#mkSearch").fill("piano");
  await expect(page.locator("#mkList")).toHaveText("Nothing matches “piano”.");
  // no village: no stray dot; a tap on the row's text opens the listing too
  b.st.listings[0].village = null;
  await page.reload();
  await expect(oak.locator(".kind")).toHaveText("Furniture & Home");
  await oak.locator(".fresh").click();
  await expect(page.locator("h1")).toHaveText("Oak dining table");
});

test("a listing's page: who to message above an exact WhatsApp link; Report with the reason and the hint", async ({ page, browserName }) => {
  const b = backend();
  const { calls } = await open(page, b);
  await page.locator(`[data-open="${ID(1)}"]`).click();
  await expect(page).toHaveURL(new RegExp("listing=" + ID(1)));
  await expect(page.locator("h1")).toHaveText("Oak dining table");
  await expect(page.locator("#mkDesc")).toHaveText("Seats six. Pickup only.");
  // RB3-e: the price in bold under the name; no Price row saying it again
  await expect(page.locator(".ptwho .price")).toHaveText("AED 450");
  await expect(page.locator(".ptwho .price")).toHaveCSS("font-weight", "700");
  await expect(page.locator("#mkFacts dt")).toHaveText(["Category", "From", "Listed"]);
  await expect(page.locator("#mkFacts dd")).toHaveText(["Furniture & Home", "Villa 40 · Seef Al Jubail", "Listed 3 days ago"]);
  await expect(page.locator("#mkContact")).toHaveText("Message Villa 40 directly to agree the price and pickup.");
  const href = "https://wa.me/971501234567?text=" + encodeURIComponent("Hi, about your listing on Commons: Oak dining table");
  await expect(page.locator("#mkWa")).toHaveAttribute("href", href);
  await expect(page.locator("#mkWa")).toHaveAttribute("rel", "noopener noreferrer");
  // the contact line sits above the button
  const [cy, wy] = await Promise.all([page.locator("#mkContact").boundingBox(), page.locator("#mkWa").boundingBox()]);
  expect(cy.y).toBeLessThan(wy.y);
  await expect(page.locator("#mkContactBox > #mkContact + .row > #mkWa")).toBeVisible();   // together in one box
  // Report: a quiet button at the end of the page, 44 px, no fill and no box, reached by keyboard
  const rep = page.locator("#mkReport");
  await expect(page.locator("#mkPage > :last-child #mkReport")).toHaveCount(1);
  expect((await rep.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(rep).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(rep).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(rep).toHaveCSS("text-decoration-line", "underline");
  await page.locator("#mkWa").focus();
  await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");
  await expect(rep).toBeFocused();
  await expect(page.locator("#mkOwner")).toHaveCount(0);
  await expect(page.locator("#mkEdit")).toHaveCount(0);

  await page.locator("#mkReport").click();
  await expect(page.locator("#mkReportHint")).toHaveText("Don't put a name or a phone number in the note.");
  await page.locator("#mkReportGo").click();
  await expect(page.locator("#msg")).toHaveText("Pick what's wrong with it.");
  expect(named(calls, "jc_market_report")).toEqual([]);
  await page.locator("#mkReason-scam").click();
  await page.locator("#mkReportNote").fill("Asked for a deposit by bank transfer");
  await page.locator("#mkReportGo").click();
  await expect(page.locator("#msg")).toHaveText("Thanks. A Marketplace admin will look at it.");
  expect(lastCall(calls, "jc_market_report").args).toEqual({ p_id: ID(1), p_reason: "scam", p_note: "Asked for a deposit by bank transfer" });
  await expect(page.locator("#mkReported")).toHaveText("You've reported this listing. Thanks.");
});

test("Villa 12 example: the contact line names the poster's home; the poster sees Edit / Mark Sold / Mark Closed, never Report", async ({ page }) => {
  const b = backend({ listings: [
    { id: ID(5), kind: "sale", category: "toys_games", title: "Lego set", price: 80, village: "ain-al-maha", created_at: "2026-12-10T08:00:00Z",
      home: { village: "ain-al-maha", type: "villa", building: null, number: "12" }, contact: "+971501112233" },
    { id: ID(6), kind: "free", category: "other", title: "Moving boxes", price: null, village: "ain-al-maha", created_at: "2026-12-12T08:00:00Z",
      home: { village: "ain-al-maha", type: "villa", building: null, number: "12" }, contact: "+971551112222", mine: true },
    { id: ID(7), kind: "free", category: "other", title: "Plant pots", price: null, village: "ain-al-maha", created_at: "2026-12-12T08:00:00Z",
      home: { village: "ain-al-maha", type: "villa", building: null, number: "12" }, contact: "+971501112233" },
  ] });
  const { calls } = await open(page, b, { q: "?listing=" + ID(5) });
  await expect(page.locator("#mkContact")).toHaveText("Message Villa 12 directly to agree the price and pickup.");
  await page.goto("marketplace/?listing=" + ID(7));
  await expect(page.locator("#mkContact")).toHaveText("Message Villa 12 directly to agree the pickup.");   // free: no price to agree

  page.on("dialog", (d) => d.accept());
  await page.goto("marketplace/?listing=" + ID(6));
  await expect(page.locator("h1")).toHaveText("Moving boxes");
  await expect(page.locator("#mkEdit")).toHaveText("Edit Listing");
  await expect(page.locator("#mkMark")).toHaveText("Mark Given");
  await expect(page.locator("#mkMarkClosed")).toHaveText("Mark Closed");
  await expect(page.locator("#mkReport")).toHaveCount(0);
  await expect(page.locator("#mkWa, #mkContactBox")).toHaveCount(0);
  await expect(page.locator(".ptwho .chip.good")).toHaveText("Free");
  await page.locator("#mkMark").click();
  await expect(page.locator("#mktab-mine")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#msg")).toHaveText("Moving boxes is closed. Your number is deleted.");
  // read the call only once its answer has been drawn: right after the click the request may not be out yet (flaked in CI on #63)
  expect(lastCall(calls, "jc_market_close").args).toEqual({ p_id: ID(6), p_outcome: "given" });
  await expect(page.locator(`[data-listing="${ID(6)}"]`)).toContainText("Given away");
});

test("the poster's own For sale listing: Mark Sold; Edit keeps the values and saves", async ({ page }) => {
  const b = backend();
  const { calls } = await open(page, b, { q: "?listing=" + ID(3) });
  await expect(page.locator("#mkMark")).toHaveText("Mark Sold");
  await page.locator("#mkEdit").click();
  await expect(page.locator("#mkTitle")).toHaveValue("Old TV");
  await expect(page.locator("#mkPrice")).toHaveValue("300");
  await expect(page.locator("#mkNumber")).toHaveValue("+971551112222");
  await expect(page.locator("#mkCatPick-electronics")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#mkPrice").fill("250");
  await page.locator("#mkSave").click();
  await expect(page.locator("#msg")).toHaveText("Old TV is saved.");
  expect(lastCall(calls, "jc_market_save").args).toMatchObject({ p_id: ID(3), p_price: 250, p_category: "electronics", p_contact: "+971551112222" });
});

test("Mine: check-in cards, a lapsed one says it's hidden, an ended one with Relist (asks the number) / Dismiss, Expired line", async ({ page }) => {
  const b = backend({
    listings: [
      { id: ID(11), kind: "sale", category: "furniture_home", title: "Sofa", price: 900, village: "ain-al-maha", created_at: "2026-11-28T08:00:00Z",
        home: { village: "ain-al-maha", type: "villa", number: "12" }, contact: "+971501234567", mine: true, checkin_due: true },
      { id: ID(12), kind: "free", category: "kids_baby", title: "Cot", price: null, village: "ain-al-maha", created_at: "2026-11-20T08:00:00Z",
        home: { village: "ain-al-maha", type: "villa", number: "12" }, contact: "+971501234567", mine: true, checkin_due: true, checkin_lapsed: true },
      { id: ID(13), kind: "sale", category: "other", title: "Bike rack", price: 50, village: "ain-al-maha", created_at: "2026-09-10T08:00:00Z",
        home: { village: "ain-al-maha", type: "villa", number: "12" }, contact: null, mine: true, state: "expired" },
    ],
    forMe: {
      checkin: [{ listing: ID(11), title: "Sofa", kind: "sale", due_at: "2026-12-13T08:00:00Z", lapsed: false },
                { listing: ID(12), title: "Cot", kind: "free", due_at: "2026-12-05T08:00:00Z", lapsed: true }],
      ended: [{ listing: ID(13), title: "Bike rack", kind: "sale", ended_at: "2026-12-09T08:00:00Z" }],
    },
  });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await expect(page.locator("#mkMine.wide li")).toHaveCount(3);
  expect(lastCall(calls, "jc_market_list").args).toEqual({ p_kind: "sell", p_mine: true });
  const sofa = page.locator(`#mkCheck-${ID(11)}`), cot = page.locator(`#mkCheck-${ID(12)}`), rack = page.locator(`#mkEnded-${ID(13)}`);
  await expect(sofa.locator("b")).toHaveText("Is Sofa still for sale?");
  await expect(sofa.locator("button")).toHaveText(["Still Available", "Mark Sold"]);
  await expect(sofa.locator(".help")).toHaveCount(0);
  await expect(cot.locator("b")).toHaveText("Is Cot still available?");
  await expect(cot.locator("button")).toHaveText(["Still Available", "Mark Given"]);
  await expect(page.locator(`#mkLapsed-${ID(12)}`)).toHaveText("It's hidden from Buy & Sell until you answer.");
  await expect(rack.locator("b")).toHaveText("Your listing Bike rack has ended");
  await expect(rack.locator("button")).toHaveText(["Relist", "Dismiss"]);
  await expect(page.locator(`#mkMine [data-listing="${ID(13)}"]`)).toContainText("Expired");
  await expect(page.locator(`#mkMine [data-listing="${ID(12)}"]`)).toContainText("Hidden until you answer");

  // Still Available
  await sofa.locator("[data-still]").click();
  await expect(page.locator("#msg")).toHaveText("Thanks. Sofa stays listed.");
  expect(lastCall(calls, "jc_market_still").args).toEqual({ p_id: ID(11) });
  await expect(page.locator(`#mkCheck-${ID(11)}`)).toHaveCount(0);

  // Relist asks for the number; nothing sent without it
  await page.locator(`#mkEnded-${ID(13)} [data-relist]`).click();
  await expect(page.locator("#mkRelistNumber")).toBeFocused();
  await expect(page.locator("#mkRelistWho")).toContainText("Commons deletes it when the listing closes or expires.");
  await page.locator("#mkRelistGo").click();
  await expect(page.locator("#msg")).toHaveText("Add your WhatsApp number. That's how neighbours reach you.");
  expect(named(calls, "jc_market_relist")).toEqual([]);
  await page.locator("#mkRelistNumber").fill("+971 55 000 1111");
  await page.locator("#mkRelistGo").click();
  await expect(page.locator("#msg")).toHaveText("Bike rack is listed again for 90 days.");
  expect(lastCall(calls, "jc_market_relist").args).toEqual({ p_id: ID(13), p_contact: "+971550001111" });
});

test("Mine: every state of my own sales is said once, amber only where I'm needed", async ({ page }) => {
  const mine = (n, title, more) => Object.assign({ id: ID(n), kind: "sale", category: "other", title, price: 50, village: null, created_at: "2026-12-12T08:00:00Z",
    home: { village: "ain-al-maha", type: "villa", number: "12" }, contact: null, mine: true }, more);
  await open(page, backend({ listings: [
    mine(31, "Sofa", { state: "sold" }), mine(32, "Cot", { kind: "free", price: null, state: "given" }), mine(33, "Lamp", { state: "closed" }),
    mine(34, "Rug", { state: "expired" }), mine(35, "Knife", { state: "removed" }), mine(36, "Desk", { hidden: true }), mine(37, "Chair", { checkin_lapsed: true }),
  ] }), { q: "?tab=mine" });
  await expect(page.locator("#mkMine li .ptbody")).toHaveText([
    "SofaAED 50OtherSold", "CotFreeOtherGiven away", "LampAED 50OtherClosed", "RugAED 50OtherExpired", "KnifeAED 50OtherRemoved by an admin",
    "DeskAED 50OtherHidden after a report or by an admin", "ChairAED 50OtherHidden until you answer: still available?"]);
  await expect(page.locator("#mkMine .seenout")).toHaveText([/^Hidden after a report/, /^Hidden until you answer/]);
});

test("Mine: a slow \"for you\" read never wipes the success message (review M1)", async ({ page }) => {
  const b = backend({ forMe: { checkin: [{ listing: ID(3), title: "Old TV", kind: "sale", due_at: "2026-12-13T08:00:00Z", lapsed: false }], ended: [] } });
  const fast = b.rpc.jc_market_for_me;
  let slow = false;
  b.rpc.jc_market_for_me = () => (slow ? new Promise((res) => setTimeout(() => res(fast()), 600)) : fast());
  await open(page, b, { q: "?tab=mine" });
  slow = true;
  await page.locator(`#mkCheck-${ID(3)} [data-still]`).click();
  await expect(page.locator("#msg")).toHaveText("Thanks. Old TV stays listed.");
  await expect(page.locator(`#mkCheck-${ID(3)}`)).toHaveCount(0);
  await expect(page.locator("#msg")).toHaveText("Thanks. Old TV stays listed.");
});

test("drafts survive a language switch: the post form, the report, the relist number; Arabic digits accepted", async ({ page }) => {
  const b = backend();
  const { calls } = await open(page, b);
  await page.locator("#mkPost").click();
  await page.locator("#mkCatPick-toys_games").click();
  await page.locator("#mkTitle").fill("Board games");
  await page.locator("#mkPrice").fill("٨٥");
  await page.locator("#mkNumber").fill("+٩٧١ ٥٠ ١٢٣ ٤٥٦٧");
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkTitle")).toHaveValue("Board games");
  await expect(page.locator("#mkCatPick-toys_games")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#langBtn").click();
  await page.locator("#mkSave").click();
  await expect(page.locator("#msg")).toHaveText("Board games is listed.");
  expect(lastCall(calls, "jc_market_save").args).toMatchObject({ p_price: 85, p_contact: "+971501234567", p_category: "toys_games" });

  await page.goto("marketplace/?listing=" + ID(1));
  await page.locator("#mkReport").click();
  await page.locator("#mkReason-offensive").click();
  await page.locator("#mkReportNote").fill("Rude words");
  await page.locator("#langBtn").click();
  await expect(page.locator("#mkReportNote")).toHaveValue("Rude words");
  await expect(page.locator("#mkReason-offensive")).toHaveAttribute("aria-pressed", "true");
});

test("Mine: Dismiss an ended card", async ({ page }) => {
  const b = backend({ listings: [
    { id: ID(13), kind: "free", category: "other", title: "Old curtains", price: null, village: "ain-al-maha", created_at: "2026-09-10T08:00:00Z",
      home: { village: "ain-al-maha", type: "villa", number: "12" }, contact: null, mine: true, state: "expired" }],
    forMe: { checkin: [], ended: [{ listing: ID(13), title: "Old curtains", kind: "free", ended_at: "2026-12-09T08:00:00Z" }] } });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await page.locator(`#mkEnded-${ID(13)} [data-dismiss]`).click();
  await expect(page.locator("#msg")).toHaveText("Dismissed.");
  expect(lastCall(calls, "jc_market_ended_dismiss").args).toEqual({ p_id: ID(13) });
  await expect(page.locator("#mkCards")).toHaveCount(0);
});

// SMF row 11: the viewer used to draw the paw
test("a listing's page: its photo opened full screen shows the section's icon while it loads and when it can't be loaded", async ({ page }) => {
  let release;
  const held = new Promise((r) => { release = r; });
  await open(page, backend(), { storage: {
    sign: async (bucket, a) => { await held; return { status: 200, body: a.paths.map((p) => ({ path: p, signedURL: "/object/sign/" + bucket + "/" + p + "?token=t", error: null })) }; },
    image: () => null } });
  await page.locator(`[data-open="${ID(1)}"]`).click();
  const hero = page.locator(".pthero .ptph"), full = page.locator("#jcPhotoView .ptph.full");
  expect(await placeholder(hero)).toBe("marketplace");
  await page.locator(".pthero [data-view]").click();
  expect(await placeholder(full), "while it loads").toBe("marketplace");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/photo-buy-sell.png" });
  const asked = page.waitForResponse((r) => /\/object\/sign\/.+token=/.test(r.url()) && r.status() === 400);
  release();
  await asked;
  await expect(page.locator(".ptph img"), "the photo can't be loaded").toHaveCount(0);
  expect(await placeholder(full), "not loaded").toBe("marketplace");
});

test("safe display: HTML in a title or description shows as text and runs nothing; photos signed for ≤ 5 minutes", async ({ page }) => {
  const evil = '<img src=x onerror="window.__pwned=1">';
  const b = backend({ listings: [
    { id: ID(21), kind: "sale", category: "other", title: "Lamp " + evil, price: 20, village: "seef-al-jubail", created_at: "2026-12-12T08:00:00Z",
      home: { village: "seef-al-jubail", type: "villa", number: "40" }, contact: "+971501234567",
      description: "<script>window.__pwned=2</script><b>bold</b> " + evil, photos: ["jubail/m/" + ID(21) + "/a.jpg", "jubail/m/" + ID(21) + "/b.jpg"] }] });
  let dialogs = 0;
  page.on("dialog", (d) => { dialogs++; d.dismiss(); });
  const { calls } = await open(page, b);
  const cardEl = page.locator(`[data-listing="${ID(21)}"]`);
  await expect(cardEl.locator("b")).toHaveText("Lamp " + evil);
  await expect(cardEl.locator('img[src="x"]')).toHaveCount(0);
  await expect(cardEl.locator(".ptph img")).toHaveCount(1);              // the signed photo only
  await cardEl.locator("button").click();
  await expect(page.locator("h1")).toHaveText("Lamp " + evil);
  await expect(page.locator("#mkDesc")).toHaveText("<script>window.__pwned=2</script><b>bold</b> " + evil);
  await expect(page.locator("#mkDesc b, #mkDesc script, #mkDesc img")).toHaveCount(0);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(dialogs).toBe(0);
  // the WhatsApp message carries the title as text, encoded
  await expect(page.locator("#mkWa")).toHaveAttribute("href", "https://wa.me/971501234567?text=" + encodeURIComponent("Hi, about your listing on Commons: Lamp " + evil));
  const signs = named(calls, "sign");
  expect(signs.length).toBeGreaterThan(0);
  for (const s of signs) expect(s.args.expiresIn).toBeLessThanOrEqual(300);
});

test("axe: Buy & Sell, a listing, the post form, Mine — no serious violations", async ({ page }) => {
  const b = backend({ forMe: { checkin: [{ listing: ID(3), title: "Old TV", kind: "sale", due_at: "2026-12-13T08:00:00Z", lapsed: false }], ended: [] } });
  await open(page, b);
  const check = async () => {
    const r = await new AxeBuilder({ page }).include("main").analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  };
  await expect(page.locator("#mkList li")).toHaveCount(3);
  await check();
  await page.locator(`[data-open="${ID(1)}"]`).click();
  await expect(page.locator("#mkWa")).toBeVisible();
  await page.locator("#mkReport").click();
  await check();
  await page.goto("marketplace/");
  await page.locator("#mkPost").click();
  await check();
  await page.goto("marketplace/?tab=mine");
  await expect(page.locator("#mkCards")).toBeVisible();
  await check();
});

test("Arabic: the page, tabs, categories and the contact line in Arabic, right to left", async ({ page }) => {
  const b = backend();
  await open(page, b, { lang: "ar", q: "?listing=" + ID(1) });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkContact")).toHaveText("راسل فيلا 40 مباشرة للاتفاق على السعر والاستلام.");
  await page.locator("#jcBackBtn").click();
  await expect(page.locator('[role="tab"]')).toHaveText(["بيع وشراء", "إعلاناتي"]);
  await expect(page.locator("h1")).toHaveText("السوق");
});

// HLF row 8: the search × (tests/e2e/specs/hlf-x.js)
test("HLF: search × on mkSearch (Marketplace)", async ({ page }) => {
  const { searchX } = require("./hlf-x");
  await open(page, backend());
  await expect(page.locator("#mkList b").first()).toBeVisible();
  await searchX(page, "mkSearch", "oak", page.locator("#mkList b"));
  await page.locator("#langBtn").click();                                    // row 8: the Arabic label too
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await searchX(page, "mkSearch", "oak", page.locator("#mkList b"), "مسح البحث");
});
