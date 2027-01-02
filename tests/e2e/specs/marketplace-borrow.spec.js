// MK-d — Borrow resident screens. Contract: docs/plans/MK-d-contract.md (rows 2, 4, 5); plan docs/plans/MK-plan.md D1–D7,
// A3–A5. The stub (market-backend.js) mirrors MK-d: the borrower's home only to the lender, no number while Lent.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("./axe").AxeBuilder;
const { stubBackend, raise } = require("./stub");
const { signIn } = require("./backends");
const placeholder = require("./placeholder");
const { marketBackend: backend, mkId: ID, MK_NOW: NOW, mkIso: iso, MK_V40: V40 } = require("./market-backend");

test.use({ timezoneId: "Asia/Dubai" });

const named = (calls, name) => calls.filter((c) => c.name === name);
const lastCall = (calls, name) => named(calls, name).pop();
const LOAN = (n) => "44444444-dddd-4ddd-8ddd-" + String(n).padStart(12, "0");
const V7 = { village: "ain-al-maha", type: "villa", building: null, number: "7" };

const SELL = [
  { id: ID(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450, village: "seef-al-jubail",
    created_at: iso(3), home: V40, contact: "+971501234567" },
];
const BORROW = [
  { id: ID(11), kind: "borrow", category: "tools_garden", title: "Hedge trimmer", price: null, village: "seef-al-jubail",
    created_at: iso(2), home: V40, contact: "+971501234567", description: "Cordless, two batteries." },
  { id: ID(12), kind: "borrow", category: "party_events", title: "Party tent", price: null, village: "seef-al-jubail",
    created_at: iso(5), home: V40, contact: "+971509876543", loan: { id: LOAN(1) } },
  { id: ID(13), kind: "borrow", category: "kids_baby", title: "Kids bike", price: null, village: "ain-al-maha",
    created_at: iso(1), home: { village: "ain-al-maha", type: "villa", building: null, number: "12" }, contact: "+971551112222", mine: true,
    requests: [{ id: LOAN(2), home: V7, requested_at: iso(0.1) }] },
];
function both(opts = {}) {
  return backend(Object.assign({ borrow: true, listings: SELL.concat(BORROW).map((l) => Object.assign({}, l)) }, opts));
}

async function open(page, b, opts = {}) {
  await page.clock.install({ time: NOW });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  await page.addInitScript(() => {
    window.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[target="_blank"]'); if (a) e.preventDefault(); }, true);
  });
  const stub = await stubBackend(page, { rpc: b.rpc, storage: opts.storage });
  await signIn(page);
  if (opts.hub) return stub;
  await page.goto("marketplace/" + (opts.q || ""));
  return stub;
}
async function shot(page, name) {
  if (process.env.SHOT_DIR) await page.screenshot({ path: require("path").join(process.env.SHOT_DIR, name + ".png"), fullPage: true });
}

// a link to a listing whose area is off, the other area on
async function offLink(page, id, name, open, href, key) {
  await page.goto("marketplace/?listing=" + id);
  await expect(page.locator("#mkOff")).toBeVisible();
  await expect(page.locator("#view h1")).toHaveText(name);
  await expect(page).toHaveTitle(new RegExp("^" + name + " — "));
  await expect(page.locator(".jcplace a.setrow b")).toHaveText([open]);
  await expect(page.locator(".jcplace a.setrow")).toHaveAttribute("href", href);
  await expect(page.locator(`#tabbar a[data-tab="${key}"]`)).not.toHaveAttribute("aria-current", "page");
  await page.locator(".jcplace a.setrow").click();
  await expect(page.locator("#mkList li").first()).toBeVisible();
}

// ---------- the switch: tabs, bar, home card (contract row 4 bar destinations; row 2 Borrow off) ----------
test("both on: two bar buttons, tabs Buy & Sell · Borrow · My Listings; ?tab=borrow opens Borrow, named Borrow", async ({ page }) => {
  const b = both();
  const { calls } = await open(page, b, { q: "?tab=borrow" });
  await expect(page.locator('#tabbar a[data-tab="marketplace"]')).toHaveCount(1);
  await expect(page.locator('#tabbar a[data-tab="borrow"]')).toHaveAttribute("href", "../marketplace/?tab=borrow");
  await expect(page.locator('#tabbar a[data-tab="borrow"]')).toHaveAttribute("aria-current", "page");
  await expect(page.locator('[role="tab"]')).toHaveText(["Buy & Sell", "Borrow", "My Listings"]);
  await expect(page.locator("#mktab-borrow")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("h1")).toHaveText("Borrow");
  await expect(page).toHaveTitle(/^Borrow — /);
  await expect(page.locator("#mkList li")).toHaveCount(3);
  expect(lastCall(calls, "jc_market_list").args).toEqual({ p_kind: "borrow", p_mine: false });
  await page.locator("#mktab-sell").click();
  await expect(page.locator("h1")).toHaveText("Marketplace");
  await expect(page.locator('#tabbar a[data-tab="marketplace"]')).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#mkList li")).toHaveCount(1);
  await expect(page).toHaveURL(/marketplace\/$/);
});

test("only Borrow on: no Buy & Sell tab, the bar button and the home card are named Borrow, no Buy & Sell read", async ({ page }) => {
  const b = both({ enabled: false });
  const { calls } = await open(page, b);
  await expect(page.locator('[role="tab"]')).toHaveText(["Borrow", "My Listings"]);
  await expect(page.locator("h1")).toHaveText("Borrow");
  await expect(page.locator('#tabbar a[data-tab="borrow"] span')).toHaveText("Borrow");
  await expect(page.locator('#tabbar a[data-tab="marketplace"]')).toHaveCount(0);
  await expect(page.locator("#mkList li")).toHaveCount(3);
  expect(named(calls, "jc_market_list").filter((c) => c.args.p_kind === "sell" && !c.args.p_mine)).toEqual([]);
  await page.goto("./");
  const card = page.locator('#tiles [data-tile="borrow"]');                         // HV2c: module cards → Explore tiles
  await expect(card.locator("a.tile b")).toHaveText("Borrow");
  await expect(card.locator("a.tile")).toHaveAttribute("href", "marketplace/?tab=borrow");
  await expect(page.locator("#tiles a[href='marketplace/']")).toHaveCount(0);
  // RB3-j: an old link to something for sale: Marketplace is what's off, and Borrow is offered
  await offLink(page, ID(1), "Marketplace", "Borrow", "../marketplace/?tab=borrow", "borrow");
});

test("Borrow off: no Borrow tab, bar button or home card; ?tab=borrow falls back to Buy & Sell; no Borrow read", async ({ page }) => {
  const b = both({ borrow: false });
  const { calls } = await open(page, b, { q: "?tab=borrow" });
  await expect(page.locator('[role="tab"]')).toHaveText(["Buy & Sell", "My Listings"]);
  await expect(page.locator("#mktab-sell")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('#tabbar a[data-tab="borrow"]')).toHaveCount(0);
  await expect(page.locator("#mkList li")).toHaveCount(1);
  expect(named(calls, "jc_market_list").filter((c) => c.args.p_kind === "borrow")).toEqual([]);
  await page.goto("./");
  await expect(page.locator("#tiles b").first()).toBeVisible();
  await expect(page.locator("#tiles a[href='marketplace/?tab=borrow']")).toHaveCount(0);
  await offLink(page, ID(11), "Borrow", "Marketplace", "../marketplace/", "marketplace");
});

test("switched off while the page is open: the area the server refused is named, and gone from the bar; My Listings: both (RB3-j)", async ({ page }) => {
  const borrowOff = ["Borrow", ["Marketplace"], ["marketplace"]];
  for (const [tab, name, rows, bar, tap] of [["", "Marketplace", ["Borrow"], ["borrow"]], ["?tab=borrow", ...borrowOff], ["?tab=mine", "Marketplace", [], []],
    // on My Listings, Borrow off since it was drawn: a button on a card, my own Borrow item, a thing I borrowed (code review)
    ["?tab=mine", ...borrowOff, '[data-lend="still"]'], ["?tab=mine", ...borrowOff, `#mkMine [data-open="${ID(13)}"]`], ["?tab=mine", ...borrowOff, `#mkBMine [data-open="${ID(12)}"]`]]) {
    const b = both(tap ? { bForMe: B_FOR_ME, borrowing: BORROWING } : {}), list = b.rpc.jc_market_list;
    if (!tap) b.rpc.jc_market_list = (a) => (a.p_mine ? (tab === "?tab=mine" ? raise("MODULE_OFF") : list(a)) : raise("MODULE_OFF"));
    await stubBackend(page, { rpc: b.rpc });
    if (!tab) await signIn(page);
    await page.goto("marketplace/" + tab);
    if (tap) {
      await expect(page.locator(tap)).toBeVisible();
      b.st.borrow = false;
      await page.locator(tap).click();
    }
    await expect(page.locator("#mkOff"), tab).toBeVisible();
    await expect(page.locator("#view h1"), tap || tab).toHaveText(name);
    await expect(page, tab).toHaveTitle(new RegExp("^" + name + " — "));
    await expect(page.locator(".jcplace a.setrow b"), tab).toHaveText(rows);
    expect(await page.locator("#tabbar a").evaluateAll((l) => l.map((a) => a.dataset.tab).filter((k) => /^(marketplace|borrow)$/.test(k))), tab).toEqual(bar);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("both off: the switched-off screen, nothing asked of the server", async ({ page }) => {
  const b = both({ enabled: false, borrow: false });
  const { calls } = await open(page, b, { q: "?tab=borrow" });
  await expect(page.locator("#mkOff")).toBeVisible();
  expect(calls.filter((c) => /^jc_market/.test(c.name))).toEqual([]);
});

test("a renamed Borrow uses its own name on the tab bar, the heading and the home card", async ({ page }) => {
  const b = both({ labels: { borrow: { name: { en: "Lending Library", ar: "مكتبة الإعارة" } } } });
  await open(page, b, { q: "?tab=borrow" });
  await expect(page.locator("h1")).toHaveText("Lending Library");
  await expect(page.locator('#tabbar a[data-tab="borrow"] span')).toHaveText("Lending Library");
  await page.goto("./");
  await expect(page.locator('#tiles [data-tile="borrow"]').locator("a.tile b")).toHaveText("Lending Library");
});

// ---------- the Borrow tab (C1) ----------
test("Borrow tab: Available / Lent on each card, category chips only for used categories, title search", async ({ page }) => {
  await open(page, both(), { q: "?tab=borrow" });
  // RB3-e: rows as on Buy & Sell, the status as a label where the price stands: green Available, plain Lent
  await expect(page.locator(`#mkList.wide [data-listing="${ID(11)}"] .ptbody > *`)).toHaveText(["Hedge trimmer", "Available", "Tools & Garden · Seef Al Jubail", "Listed 2 days ago"]);
  await expect(page.locator(`[data-listing="${ID(11)}"] .chip`)).toHaveClass("chip good");
  await expect(page.locator(`[data-listing="${ID(12)}"] .chip`)).toHaveText("Lent");
  await expect(page.locator(`[data-listing="${ID(12)}"] .chip`)).toHaveClass("chip");
  await expect(page.locator("#mkType")).toHaveCount(0);                                   // no For Sale / Free on Borrow
  await expect(page.locator("#mkCats [data-chip]")).toHaveText(["All", "Kids & Baby 1", "Tools & Garden 1", "Party & Events 1"]);
  await expect(page.locator("#mkCat-all")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#mkCat-tools_garden").click();
  await expect(page.locator("#mkList li")).toHaveCount(1);
  await page.locator("#mkCat-all").click();
  await page.locator("#mkSearch").fill("tent");
  await expect(page.locator("#mkList li")).toHaveCount(1);
  await expect(page.locator("#mkList li b")).toHaveText("Party tent");
  await page.locator("#mkSearch").fill("zzz");
  await expect(page.locator("#mkList")).toHaveText("Nothing matches “zzz”.");
});

test("Borrow tab without a claimed home: the claim-your-home line, no list read", async ({ page }) => {
  const { MEMBER_NO_HOME } = require("./stub");
  const b = both({ me: MEMBER_NO_HOME });
  const { calls } = await open(page, b, { q: "?tab=borrow" });
  await expect(page.locator("#mkNoHome")).toBeVisible();
  expect(named(calls, "jc_market_list").filter((c) => !c.args.p_mine)).toEqual([]);
});

// ---------- posting (row 4) ----------
test("lend something: no price, 10 categories without Vehicles / Building, number required with its disclosure, banned line", async ({ page }) => {
  const b = both();
  const { calls } = await open(page, b, { q: "?tab=borrow" });
  await page.locator("#mkPost").click();
  await expect(page.locator("h1")).toHaveText("Lend Something");
  await expect(page.locator("#mkKind-borrow")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#mkPrice")).toHaveCount(0);
  await expect(page.locator("#mkCatPick [data-cat]")).toHaveCount(10);
  await expect(page.locator("#mkCatPick-vehicles")).toHaveCount(0);
  await expect(page.locator("#mkCatPick-building")).toHaveCount(0);
  await expect(page.locator("#mkNumberWho")).toContainText("see your number and can message you on WhatsApp");
  await expect(page.locator("#mkBanned")).toContainText("Not allowed: weapons");
  await expect(page.locator("#mkLife")).toHaveText("It stays up until you close it. Every 6 months we'll ask if you're still lending it.");
  await expect(page.locator("#mkPhotoPick")).toBeVisible();
  // For Sale picks a vehicle; switching to To Lend drops it (never sent as Borrow)
  await page.locator("#mkKind-sale").click();
  await expect(page.locator("#mkPrice")).toBeVisible();
  await page.locator("#mkCatPick-vehicles").click();
  await page.locator("#mkKind-borrow").click();
  await expect(page.locator('#mkCatPick [aria-pressed="true"]')).toHaveCount(0);
  await page.locator("#mkCatPick-tools_garden").click();
  await page.locator("#mkTitle").fill("Pressure washer");
  await page.locator("#mkSave").click();
  await expect(page.locator("#msg")).toHaveText("Add your WhatsApp number. That's how neighbours reach you.");
  expect(named(calls, "jc_market_save")).toEqual([]);
  await page.locator("#mkNumber").fill("050 123 4567");
  await page.locator("#mkNumber").fill("+971 50 123 4567");
  await page.locator("#mkSave").click();
  await expect(page.locator(".pthero h1")).toHaveText("Pressure washer");
  const save = lastCall(calls, "jc_market_save").args;
  expect(save).toMatchObject({ p_kind: "borrow", p_category: "tools_garden", p_price: null, p_contact: "+971501234567" });
  await expect(page.locator(".ptwho .chip.good")).toHaveText("Available");
  await expect(page.locator("#mkBLent")).toBeVisible();
});

// ---------- a neighbour: the handshake (rows 4, 5) ----------
test("I'm Borrowing This: the D6 line, then the home disclosure before anything is sent → Waiting for Villa 40 → Withdraw", async ({ page }) => {
  const b = both();
  const { calls } = await open(page, b, { q: "?listing=" + ID(11) + "&tab=borrow" });
  await expect(page.locator("#mkContact")).toHaveText("Message Villa 40 to arrange when to collect it.");
  await expect(page.locator("#mkWa")).toHaveAttribute("href", /^https:\/\/wa\.me\/971501234567/);
  await expect(page.locator(".ptwho .chip.good")).toHaveText("Available");
  await page.locator("#mkBAsk").click();
  await expect(page.locator("#mkBAskWho")).toHaveText("Villa 40 will see your home so they know who has it. It's deleted 30 days after it's returned.");
  expect(named(calls, "jc_market_borrow_request")).toEqual([]);                    // the disclosure first, nothing sent
  await page.locator("#mkBAskKeep").click();
  await expect(page.locator("#mkBAskWho")).toHaveCount(0);
  await page.locator("#mkBAsk").click();
  await page.locator("#mkBAskGo").click();
  await expect(page.locator("#mkBWaiting b")).toHaveText("Waiting for Villa 40");
  await expect(page.locator("#msg")).toHaveText("Sent. Villa 40 confirms it when you collect it.");
  const req = lastCall(calls, "jc_market_borrow_request").args;
  expect(req.p_id).toBe(ID(11));
  expect(req.p_loan_id).toMatch(/^[0-9a-f-]{36}$/);
  await page.locator("#mkBWithdraw").click();
  await expect(page.locator("#msg")).toHaveText("Request withdrawn.");
  await expect(page.locator("#mkBAsk")).toBeVisible();
  expect(lastCall(calls, "jc_market_borrow_withdraw").args).toEqual({ p_loan_id: req.p_loan_id });
});

test("a Lent item: says Lent, no WhatsApp button and no I'm Borrowing This (A5)", async ({ page }) => {
  await open(page, both(), { q: "?listing=" + ID(12) + "&tab=borrow" });
  await expect(page.locator("#mkBLentNow")).toHaveText("Lent right now. It shows Available again when it's back.");
  await expect(page.locator(".ptwho .chip")).toHaveText("Lent");
  await expect(page.locator(".ptwho .chip")).toHaveClass("chip");
  await expect(page.locator("#mkFacts dt")).toHaveText(["Category", "From", "Listed"]);
  await expect(page.locator("#mkWa")).toHaveCount(0);
  await expect(page.locator("#mkContact, #mkContactBox")).toHaveCount(0);
  await expect(page.locator("#mkBAsk")).toHaveCount(0);
});

test("refusals are said: Declined recently, Lent meanwhile (read again)", async ({ page }) => {
  const b = both();
  await open(page, b, { q: "?listing=" + ID(11) + "&tab=borrow" });
  b.st.bFail = "DECLINED_RECENTLY";
  await page.locator("#mkBAsk").click();
  await page.locator("#mkBAskGo").click();
  await expect(page.locator("#msg")).toHaveText("The lender can't lend it this time. You can ask again in a week.");
  b.st.listings.find((l) => l.id === ID(11)).loan = { id: LOAN(9) };
  await page.locator("#mkBAsk").click();
  await page.locator("#mkBAskGo").click();
  await expect(page.locator("#msg")).toHaveText("It's lent right now. Try again when it's back.");
  await expect(page.locator("#mkBLentNow")).toBeVisible();
});

// ---------- the lender ----------
test("lender: a request shows the asker's home only; Confirm with an optional return-by → Lent to Villa 7 → Returned → Available", async ({ page }) => {
  const b = both();
  const { calls } = await open(page, b, { q: "?listing=" + ID(13) + "&tab=mine" });
  await expect(page.locator(`#mkBReq-${LOAN(2)} b`)).toHaveText("Villa 7 wants to borrow it");
  await expect(page.locator("#mkWa")).toHaveCount(0);
  await page.locator(`[data-bconfirm="${LOAN(2)}"]`).click();
  await expect(page.locator("#mkBDate")).toHaveAttribute("min", "2026-12-14");
  await expect(page.locator("#mkBDate")).toHaveAttribute("max", "2027-03-14");
  await page.locator("#mkBDate").fill("2027-04-01");                                         // past +90 days
  await page.locator("#mkBConfirmGo").click();
  await expect(page.locator("#msg")).toHaveText("Pick a date from today up to 90 days ahead.");
  expect(named(calls, "jc_market_loan_decide")).toEqual([]);
  await page.locator("#mkBDate").fill("2026-12-20");
  await page.locator("#mkBConfirmGo").click();
  await expect(page.locator("#mkBLoan b")).toHaveText("Lent to Villa 7");
  await expect(page.locator("#mkBDue")).toHaveText("Due back Sun 20 Dec");
  await expect(page.locator("#msg")).toHaveText("Kids bike is lent to Villa 7.");
  expect(lastCall(calls, "jc_market_loan_decide").args).toEqual({ p_loan_id: LOAN(2), p_confirm: true, p_return_by: "2026-12-20" });
  await expect(page.locator("#mkBPause")).toHaveCount(0);                                   // never paused while it is out
  // change the date, then clear it (optional)
  await page.locator("#mkBChangeDate").click();
  await expect(page.locator("#mkBDate")).toHaveValue("2026-12-20");
  await page.locator("#mkBDate").fill("");
  await page.locator("#mkBDateGo").click();
  await expect(page.locator("#mkBDue")).toHaveText("No return date");
  expect(lastCall(calls, "jc_market_loan_return_by").args).toEqual({ p_loan_id: LOAN(2), p_return_by: null });
  page.on("dialog", (d) => d.accept());
  await page.locator("#mkBReturned").click();
  await expect(page.locator("#msg")).toHaveText("Kids bike is Available again.");
  await expect(page.locator(".ptwho .chip.good")).toHaveText("Available");
  await expect(page.locator("#mkBLent")).toBeVisible();
  expect(lastCall(calls, "jc_market_loan_returned").args).toEqual({ p_id: ID(13) });
});

test("lender: Decline asks first; Mark as Lent without a borrower; Pause / Lend Again", async ({ page }) => {
  const b = both();
  const { calls } = await open(page, b, { q: "?listing=" + ID(13) + "&tab=mine" });
  let asked = null;
  page.on("dialog", (d) => { asked = d.message(); d.accept(); });
  await page.locator(`[data-bdecline="${LOAN(2)}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Declined.");
  expect(asked).toBe("Decline Villa 7? They can ask again in a week.");
  expect(lastCall(calls, "jc_market_loan_decide").args).toEqual({ p_loan_id: LOAN(2), p_confirm: false, p_return_by: null });
  await expect(page.locator("#mkBReqs")).toHaveCount(0);
  await page.locator("#mkBPause").click();
  await expect(page.locator("#mkBPaused")).toContainText("Paused: hidden from Borrow");
  expect(lastCall(calls, "jc_market_lending_set").args).toEqual({ p_id: ID(13), p_state: "pause" });
  await page.locator("#mkBResume").click();
  await expect(page.locator("#msg")).toHaveText("Kids bike is back on Borrow.");
  await page.locator("#mkBLent").click();
  await expect(page.locator("#mkBDateHelp")).toContainText("No reminder is sent.");
  await page.locator("#mkBLentGo").click();
  await expect(page.locator("#mkBLoan b")).toHaveText("Lent");
  await expect(page.locator("#mkBDue")).toHaveText("No return date");
  expect(lastCall(calls, "jc_market_loan_lent").args).toEqual({ p_id: ID(13), p_return_by: null });
});

// ---------- Mine: cards and My Borrowed (A3, A4, D3, D5) ----------
const B_FOR_ME = {
  borrowed: [
    { listing: ID(12), loan: LOAN(1), title: "Party tent", lender_home: V40, return_by: "2026-12-15", overdue: false },
    { listing: ID(21), loan: LOAN(3), title: "Ladder", lender_home: V7, return_by: "2026-12-10", overdue: true },
  ],
  to_answer: [{ loan: LOAN(2), listing: ID(13), title: "Kids bike", home: V7, requested_at: iso(0.1) }],
  still_lending: [{ listing: ID(13), title: "Kids bike", due_at: iso(1), lapsed: false }],
  lapsed_requests: [{ loan: LOAN(4), listing: ID(11), title: "Hedge trimmer", lender_home: V40, state: "lapsed" }],
};
const BORROWING = {
  out: [{ listing: ID(12), loan: LOAN(1), title: "Party tent", lender_home: V40, return_by: "2026-12-15", overdue: false, since: iso(3) },
        { listing: ID(21), loan: LOAN(3), title: "Ladder", lender_home: V7, return_by: "2026-12-10", overdue: true, since: iso(9) }],
  waiting: [{ listing: ID(11), loan: LOAN(5), title: "Hedge trimmer", lender_home: V40, requested_at: iso(0.2) }],
};

test("Mine: Return-by card, amber Overdue card, a request to answer, Still lending this?, a request that ended; My Borrowed", async ({ page }) => {
  const b = both({ bForMe: JSON.parse(JSON.stringify(B_FOR_ME)), borrowing: BORROWING });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  const due = page.locator(`#mkBDueCard-${ID(12)}`), od = page.locator(`#mkBDueCard-${ID(21)}`);
  await expect(due.locator("b")).toHaveText("Return Party tent to Villa 40 by Tue 15 Dec");
  await expect(due).not.toHaveClass(/warn/);
  await expect(od.locator("b")).toHaveText("Overdue: return Ladder to Villa 7");
  await expect(od).toHaveClass(/warn/);
  await expect(od).toContainText("It was due back Thu 10 Dec.");
  await expect(page.locator(`#mkBAnswer-${ID(13)} b`)).toHaveText("Villa 7 wants to borrow Kids bike");
  await expect(page.locator(`#mkBStillCard-${ID(13)} b`)).toHaveText("Still lending Kids bike?");
  await expect(page.locator(`#mkBEnded-${LOAN(4)} b`)).toHaveText("Villa 40 didn't answer about Hedge trimmer");
  await expect(page.locator("#mkBMineHead")).toHaveText("My Borrowed");
  await expect(page.locator("#mkBMine li b")).toHaveText(["Party tent", "Ladder", "Hedge trimmer"]);
  await expect(page.locator("#mkBMine li").nth(0)).toContainText("From Villa 40");
  await expect(page.locator("#mkBMine li").nth(0)).toContainText("Return by Tue 15 Dec");
  await expect(page.locator("#mkBMine li").nth(1)).toContainText("Overdue since Thu 10 Dec");
  await expect(page.locator("#mkBMine.wide .seenout")).toHaveText(["Overdue since Thu 10 Dec"]);   // the one amber line
  await expect(page.locator("#mkBMine li").nth(2)).toContainText("Waiting for Villa 40");
  // my own Borrow item's line on its card
  await expect(page.locator(`#mkMine.wide [data-listing="${ID(13)}"] .chip.good`)).toHaveText("Available");
  await expect(page.locator(`#mkMine [data-listing="${ID(13)}"] .fresh`)).toHaveText("Listed 1 day ago");
  await page.locator(`#mkBStillCard-${ID(13)} [data-lend="still"]`).click();
  await expect(page.locator("#msg")).toHaveText("Thanks. Kids bike stays on Borrow.");
  expect(lastCall(calls, "jc_market_lending_set").args).toEqual({ p_id: ID(13), p_state: "still" });
  await expect(page.locator(`#mkBStillCard-${ID(13)}`)).toHaveCount(0);
  await page.locator(`[data-seen="${LOAN(4)}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Dismissed.");
  expect(lastCall(calls, "jc_market_request_seen").args).toEqual({ p_loan_id: LOAN(4) });
  await expect(page.locator(`#mkBEnded-${LOAN(4)}`)).toHaveCount(0);
  await page.locator(`#mkBAnswer-${ID(13)} [data-open]`).click();
  await expect(page.locator(`#mkBReq-${LOAN(2)}`)).toBeVisible();
});

test("Mine: every state of my own Borrow items is said once, amber only where I'm needed", async ({ page }) => {
  const mine = (n, title, more) => Object.assign({ id: ID(n), kind: "borrow", category: "other", title, price: null, village: null, created_at: iso(2),
    home: V7, contact: "+971551112222", mine: true }, more);
  await open(page, backend({ borrow: true, listings: [
    mine(31, "Ladder", { loan: { id: LOAN(1), home: V40 } }), mine(32, "Drill", { loan: { id: LOAN(2) } }), mine(33, "Tent", { paused: true }),
    mine(34, "Saw", { hidden: true }), mine(35, "Cot", { lending_lapsed: true }), mine(36, "Pump", { state: "closed" }), mine(37, "Bike", { state: "removed" }),
    mine(38, "Net", { hidden: true, loan: { id: LOAN(3), home: V40 } }),   // two at once: both are said
  ] }), { q: "?tab=mine" });
  await expect(page.locator("#mkMine li .ptbody")).toHaveText(["LadderLent to Villa 40Other", "DrillLentOther", "TentOtherPaused",
    "SawOtherHidden after a report or by an admin", "CotOtherHidden until you answer: still lending?", "PumpOtherClosed", "BikeOtherRemoved by an admin",
    "NetLent to Villa 40OtherHidden after a report or by an admin"]);
  await expect(page.locator("#mkMine .seenout")).toHaveText([/^Hidden after a report/, /^Hidden until you answer/, /^Hidden after a report/]);
});

test("Mine with nothing borrowed says so, and offers Lend Something", async ({ page }) => {
  await open(page, both(), { q: "?tab=mine" });
  await expect(page.locator("#mkBMine")).toHaveText("Things you borrow from neighbours show up here, with the return date if there is one. Tap See What's to Borrow to find something.");   // FRM-a
  await expect(page.locator("#mkPostB")).toHaveText("Lend Something");
});

test("Borrow off: Mine has no My Borrowed, no Borrow cards, no Lend Something", async ({ page }) => {
  const b = both({ borrow: false, bForMe: B_FOR_ME, borrowing: BORROWING });
  await open(page, b, { q: "?tab=mine" });
  await expect(page.locator("#mkMine")).toBeVisible();
  await expect(page.locator("#mkBMineHead")).toHaveCount(0);
  await expect(page.locator("[id^=mkBDueCard]")).toHaveCount(0);
  await expect(page.locator("#mkPostB")).toHaveCount(0);
});

test("Mine: Pause on an item that went out meanwhile → said, and Mine is read again (no dead card)", async ({ page }) => {
  const b = both({ bForMe: JSON.parse(JSON.stringify(B_FOR_ME)), borrowing: BORROWING });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await expect(page.locator(`#mkBStillCard-${ID(13)}`)).toBeVisible();
  b.st.listings.find((l) => l.id === ID(13)).loan = { id: LOAN(8) };
  const reads = named(calls, "jc_market_for_me").length;
  b.st.bForMe.still_lending = [];                                  // the server no longer lists it once re-read
  await page.locator(`#mkBStillCard-${ID(13)} [data-lend="pause"]`).click();
  await expect(page.locator("#msg")).toHaveText("It's lent right now. Mark it returned first.");
  await expect(page.locator(`#mkBStillCard-${ID(13)}`)).toHaveCount(0);
  expect(named(calls, "jc_market_for_me").length).toBe(reads + 1);
});

test("a bare ?listing= link to a Borrow item opens as Borrow (name, bar button, Back to the Borrow list)", async ({ page }) => {
  await open(page, both(), { q: "?listing=" + ID(11) });
  await expect(page.locator("#mkBAsk")).toBeVisible();
  await expect(page.locator('#tabbar a[data-tab="borrow"]')).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle(/^Borrow — /);
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#mktab-borrow")).toHaveAttribute("aria-selected", "true");
});

test("config unreadable: the page still opens on Buy & Sell (fails open; the server decides)", async ({ page }) => {
  const b = both();
  b.rpc.jc_config_get = () => raise("UNKNOWN");
  await open(page, b);
  await expect(page.locator("#mktab-sell")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#mkList li")).toHaveCount(1);
});

test("only Borrow on: a Marketplace admin still gets Reports and can hide a reported Borrow item", async ({ page }) => {
  const { MEMBER } = require("./stub");
  const b = both({ enabled: false, me: Object.assign({}, MEMBER, { admin_scopes: ["marketplace"] }),
    queue: [{ id: ID(11), kind: "borrow", category: "tools_garden", title: "Hedge trimmer", state: "open", hidden: false, reports: 3,
      reasons: { scam: 3 }, notes: [], poster: { name: "Sam", email: "s***@example.com", home: V40 } }] });
  const { calls } = await open(page, b, { q: "?tab=reports" });
  await expect(page.locator('[role="tab"]')).toHaveText(["Borrow", "My Listings", "Reports"]);
  await expect(page.locator("#mktab-reports")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#rqList")).toContainText("Hedge trimmer");
  expect(named(calls, "jc_admin_market_queue").length).toBeGreaterThan(0);
});

test("lost out to another neighbour: told \"lent to someone else\" and can ask again at once — no 7-day wait", async ({ page }) => {
  const listings = SELL.concat(BORROW).map((l) => Object.assign({}, l));
  listings.find((l) => l.id === ID(11)).my_request = { id: LOAN(6), state: "lent_elsewhere", requested_at: iso(2) };
  const b = backend({ borrow: true, listings, bForMe: { borrowed: [], to_answer: [], still_lending: [],
    lapsed_requests: [{ loan: LOAN(6), listing: ID(11), title: "Hedge trimmer", lender_home: V40, state: "lent_elsewhere" }] } });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await expect(page.locator(`#mkBEnded-${LOAN(6)} b`)).toHaveText("Villa 40 lent Hedge trimmer to someone else. Ask again when it's back.");
  await page.goto("marketplace/?listing=" + ID(11) + "&tab=borrow");
  await expect(page.locator("#mkBElsewhere")).toHaveText("Villa 40 lent it to someone else last time. You can ask again now.");
  await page.locator("#mkBAsk").click();
  await page.locator("#mkBAskGo").click();
  await expect(page.locator("#mkBWaiting b")).toHaveText("Waiting for Villa 40");
  expect(named(calls, "jc_market_borrow_request")).toHaveLength(1);
});

// ---------- the Commons home (HV2c, H6): the Borrow reminders moved into For You ----------
// MK's interim "5 Borrow items need a look" line inside the Borrow card is gone: the hub reads jc_home_for_me (whose
// `market` is jc_market_for_me's answer) and shows the Borrow cards in For You (home-v2.spec.js "Borrow reminders",
// "Marketplace: …"). Here: the hub never reads jc_market_for_me itself and draws no interim line.
test("the Commons home no longer reads jc_market_for_me or draws the interim Borrow line (For You has the cards)", async ({ page }) => {
  const b = both({ bForMe: B_FOR_ME, borrowing: BORROWING });
  const { calls } = await open(page, b, { hub: true });
  const before = named(calls, "jc_market_for_me").length;
  await page.goto("./");
  await expect(page.locator('#tiles [data-tile="borrow"]').locator("a.tile")).toBeVisible();
  await expect.poll(() => named(calls, "jc_home_for_me").length).toBeGreaterThan(0);
  await expect(page.locator("#hubMk-borrow, #hubMk-sell")).toHaveCount(0);
  expect(named(calls, "jc_market_for_me")).toHaveLength(before);
});

// ---------- Arabic + axe + screenshots (row 4) ----------
test("Arabic: Borrow tab, the contact line and the disclosure in Arabic, right to left", async ({ page }) => {
  await open(page, both(), { lang: "ar", q: "?listing=" + ID(11) + "&tab=borrow" });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkContact")).toHaveText("راسل فيلا 40 لتتفقا على موعد استلامه.");
  await page.locator("#mkBAsk").click();
  await expect(page.locator("#mkBAskWho")).toHaveText("سيرى فيلا 40 منزلك ليعرفوا من لديه الغرض. يُحذف بعد 30 يوماً من إعادته.");
  await page.locator("#jcBackBtn").click();
  await expect(page.locator('[role="tab"]')).toHaveText(["بيع وشراء", "استعارة", "إعلاناتي"]);
  await expect(page.locator("h1")).toHaveText("استعارة");
});

// SMF row 11: full screen, the icon of Borrow's own cards (the Marketplace one), never the paw
test("an item's photo opened full screen, when it can't be loaded, shows the icon its card shows", async ({ page }) => {
  const b = both({ listings: BORROW.map((l) => Object.assign({ photos: ["jubail/m/" + l.id + "/a.jpg"] }, l)) });
  await open(page, b, { q: "?tab=borrow", storage: { image: () => null } });
  const card = await placeholder(page.locator(`[data-open="${ID(11)}"] .ptph`));
  await page.locator(`[data-open="${ID(11)}"]`).click();
  await page.locator(".pthero [data-view]").click();
  expect([card, await placeholder(page.locator("#jcPhotoView .ptph.full"))]).toEqual(["marketplace", "marketplace"]);
  await shot(page, "photo-borrow");
});

for (const lang of ["en", "ar"]) {
  test(`axe + screenshots (${lang}): Borrow tab, an item, the request, the lender, the post form, Mine`, async ({ page }) => {
    const b = both({ bForMe: JSON.parse(JSON.stringify(B_FOR_ME)), borrowing: BORROWING });
    await open(page, b, { lang, q: "?tab=borrow" });
    const check = async (name) => {
      await shot(page, "mk-d-" + name + "-" + lang);
      const r = await new AxeBuilder({ page }).include("main").analyze();
      expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    };
    await expect(page.locator("#mkList li")).toHaveCount(3);
    await check("borrow");
    await page.locator(`[data-open="${ID(11)}"]`).click();
    await page.locator("#mkBAsk").click();
    await expect(page.locator("#mkBAskWho")).toBeVisible();
    await check("ask");
    await page.goto("marketplace/?listing=" + ID(12) + "&tab=borrow");
    await expect(page.locator("#mkBLentNow")).toBeVisible();
    await check("lent");
    await page.goto("marketplace/?listing=" + ID(13) + "&tab=mine");
    await page.locator(`[data-bconfirm="${LOAN(2)}"]`).click();
    await expect(page.locator("#mkBDate")).toBeVisible();
    await check("lender");
    await page.goto("marketplace/?tab=borrow");
    await page.locator("#mkPost").click();
    await expect(page.locator("#mkForm")).toBeVisible();
    await check("post");
    await page.goto("marketplace/?tab=mine");
    await expect(page.locator("#mkBMine")).toBeVisible();
    await check("mine");
  });
}
