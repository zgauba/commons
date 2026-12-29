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
  expect((await more(page).boundingBox()).width).toBe((await page.locator("#fyList").boundingBox()).width);   // RB3-b: across the full width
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

// ---------- FRM-d (docs/plans/FRM-d-contract.md rows 1–5, 7): the "Start Here" cards ----------
// "See What's On" in an account's first 14 days with Events on (done = tapped); "Put Your Home on the Map" while the home
// has no pin (done = pinned). Each has a Dismiss beside its link; done / dismissed kept on this phone only.
const { ok, raise, MEMBER, MEMBER_NO_PIN } = require("./stub");
const DAY = 864e5;
const ago = (d) => new Date(Date.now() - d * DAY).toISOString();
const joined = (me, at) => Object.assign({}, me, { account: Object.assign({}, me.account, { joined_at: at }) });
const meIs = (me) => ({ jc_me_get: (a, c) => (c.signedIn ? ok(me) : raise("NOT_SIGNED_IN")) });
const NEW = joined(MEMBER, ago(3));
const NEW_NO_PIN = joined(MEMBER_NO_PIN, ago(3));
const startCards = (page) => page.locator("#fyList a.fy[data-frmd]");
const evCard = (page) => page.locator('#fyList a.fy[data-frmd="events"]');
const pinCard = (page) => page.locator('#fyList a.fy[data-frmd="pin"]');
const dismissOf = (page, k) => page.locator(`#fyList li > button[data-frmd-x="${k}"]`);
const TXT = {
  en: { k: "Start Here", ev: "See What's On", evm: "Events coming up, and how your home signs up.", pin: "Put Your Home on the Map", x: "Dismiss" },
  ar: { k: "ابدأ من هنا", ev: "اكتشف ما يجري", evm: "الفعاليات القادمة، وكيف يسجّل منزلك فيها.", pin: "ضع منزلك على الخريطة", x: "تجاهل" },
};

for (const lang of ["en", "ar"]) {
  test(`FRM-d rows 1, 7: a new member sees one See What's On card (kicker, title, line, events/ link, Dismiss beside it), ${lang}`, async ({ page }) => {
    await hub(page, { lang, rpc: meIs(NEW) });
    if (lang === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(startCards(page)).toHaveCount(1);                              // pinned home: no pin card at any age
    await expect(pinCard(page)).toHaveCount(0);
    const c = evCard(page);
    await expect(c.locator(".kicker")).toHaveText(TXT[lang].k);
    await expect(c.locator("b")).toHaveText(TXT[lang].ev);
    await expect(c.locator(".meta")).toHaveText(TXT[lang].evm);
    await expect(c).toHaveAttribute("href", "events/");
    await expect(c.locator(".chev")).toHaveCount(1);
    await expect(dismissOf(page, "events")).toHaveText(TXT[lang].x);
    await expect(dismissOf(page, "events")).toHaveClass(/\bfyseen\b/);
    await expect(page.locator("#fyList a.fy button")).toHaveCount(0);           // never inside the link
    await expect(page.locator("#fyList li.fynews")).toHaveCount(1);
    if (process.env.SHOT_DIR) await c.locator("xpath=..").screenshot({ path: `${process.env.SHOT_DIR}/start-${lang}.png` });
  });
}

test("FRM-d row 2: an unpinned home shows Put Your Home on the Map; saving the pin lands on the Commons home and the card is gone", async ({ page }) => {
  const st = { me: MEMBER_NO_PIN };
  await hub(page, { rpc: {
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_home_pin_set: (a) => { st.me = Object.assign({}, st.me, { home: Object.assign({}, st.me.home, { lat: a.p_lat, lng: a.p_lng, pin_set_at: "2026-12-23T10:00:00Z" }) }); return ok(st.me); },
  } });
  await expect(startCards(page)).toHaveCount(1);                                // no joined_at: no See What's On
  await expect(pinCard(page).locator(".kicker")).toHaveText("Start Here");
  await expect(pinCard(page).locator("b")).toHaveText("Put Your Home on the Map");
  await expect(pinCard(page)).toHaveAttribute("href", "home/?view=pin&next=..%2F");
  await expect(dismissOf(page, "pin")).toHaveCount(1);
  await pinCard(page).click();
  await expect(page.locator("#savePin")).toBeVisible();
  await page.locator("#savePin").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#hub")).toBeVisible();
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  await expect(pinCard(page)).toHaveCount(0);
});

test("FRM-d row 3: tapping See What's On is done: Back and a reload show no card", async ({ page }) => {
  await hub(page, { rpc: meIs(NEW) });
  await evCard(page).click();
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await page.goBack();
  await expect(page.locator("#hub")).toBeVisible();
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  await expect(evCard(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  await expect(evCard(page)).toHaveCount(0);
});

test("FRM-d row 3: Dismiss removes the card at once with no request, focus moves on (next card, then the heading), a reload keeps it gone", async ({ page }) => {
  const stub = await hub(page, { rpc: meIs(NEW_NO_PIN) });
  await expect(startCards(page)).toHaveCount(2);
  const before = stub.calls.length;
  await dismissOf(page, "pin").click();
  await expect(pinCard(page)).toHaveCount(0);
  await expect(evCard(page)).toBeFocused();                                     // the next card's link
  await dismissOf(page, "events").click();
  await expect(startCards(page)).toHaveCount(0);
  await expect(page.locator("#fyTitle")).toBeFocused();                         // none left: the For You heading, never the page top
  expect(stub.calls.length).toBe(before);                                       // no network request
  await page.reload();
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  await expect(startCards(page)).toHaveCount(0);
});

test("FRM-d row 3: a browser that refuses storage still keeps a dismissed card gone on the page", async ({ page }) => {
  await page.addInitScript(() => {
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function(k){ if (k === "jc_frmd_gone") throw new Error("SecurityError"); return get.call(this, k); };
    Storage.prototype.setItem = function(k, v){ if (k === "jc_frmd_gone") throw new Error("SecurityError"); return set.call(this, k, v); };
  });
  await hub(page, { rpc: meIs(NEW) });
  await expect(evCard(page)).toHaveCount(1);
  await dismissOf(page, "events").click();
  await expect(evCard(page)).toHaveCount(0);
  await page.locator("#langBtn").click();                                       // a redraw: still gone
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(evCard(page)).toHaveCount(0);
});

for (const [what, me, modules] of [
  ["joined 15 days ago", joined(MEMBER, ago(15)), null],
  ["no joined_at", MEMBER, null],
  ["joined_at not a date", joined(MEMBER, "not a date"), null],
  ["Events off", NEW, Object.assign({}, require("./backends").HUB_ALL_ON, { events: { enabled: false } })],
]) {
  test(`FRM-d row 4: no See What's On card when ${what}`, async ({ page }) => {
    await hub(page, Object.assign({ rpc: meIs(me) }, modules ? { modules } : {}));
    await expect(page.locator("#foryou")).not.toHaveAttribute("aria-busy", "true");
    await expect(evCard(page)).toHaveCount(0);
    await expect(startCards(page)).toHaveCount(0);
  });
}

test("FRM-d row 5: Start Here cards sit after the to-dos and before the notifications card, and count toward the first 4", async ({ page }) => {
  await hub(page, Object.assign({}, FULL, { rpc: Object.assign(meIs(Object.assign({}, NEW_NO_PIN, { admin_scopes: ["cats"] })), {
    jc_push_status: () => ok({ public_key: "BKey", this_device: false, devices: 0, kinds: [] }),
  }) }));
  const cards = all(page);
  const n = await cards.count();
  const kinds = await cards.evaluateAll((as) => as.map((a) => a.getAttribute("data-frmd") || (a.classList.contains("ahs") ? "ntb" : a.classList.contains("todo") ? "todo" : "other")));
  const pin = kinds.indexOf("pin");
  expect(pin, kinds.join()).toBeGreaterThan(0);
  expect(kinds[pin - 1], kinds.join()).toBe("todo");                            // right after the last to-do
  const hrefs = await cards.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs.slice(0, pin).filter((h) => /^(events\/\?id=|bookings\/)/.test(h)), "no deadline or booking before them").toEqual([]);
  expect(kinds[pin + 1]).toBe("events");                                        // pin first, then See What's On
  expect(kinds[pin + 2]).toBe("ntb");                                           // then the notifications card
  await expect(shown(page)).toHaveCount(4);
  await expect(more(page)).toHaveText(`Show ${n - 4} More`);                    // they count toward the 4 like any card
});
