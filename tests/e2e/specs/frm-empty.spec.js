// FRM-a (docs/plans/FRM-a-contract.md rows 1–3, 5): the 13 resident first-run empty screens, one loop in English and
// Arabic. Each is drawn by jcEmptyHtml (p.help.jcempty with its old id), says what the screen is for and the first step
// naming its button by its exact label, and that button is one tap away and works (English taps every one; Arabic taps
// Book a Place and Add a Pet). No module sweep covered these screens, so this is the one new loop (TRIM rule).
// Stubbed backend, every module on. Screenshots (390 px, side by side with the reference) only with SHOT_DIR set.
const { test, expect } = require("@playwright/test");
const path = require("path");
const { stubBackend, ok, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const { signIn, eventsBackend, courtsBackend, petsBackend, communityBackend, adminBackend, HUB_ALL_ON, LIVE_ID, COURT_ID } = require("./backends");
const { marketBackend } = require("./market-backend");
const { loadStrings, ROOT } = require("./strings-load");
const { settle } = require("./settle");
const fs = require("fs");

const S = loadStrings();
const t = (lang, k) => S[lang][k];
const fill = (lang, key, b, tab) => t(lang, key).replace("{b}", b ? t(lang, b) : "").replace("{t}", tab ? t(lang, tab) : "");
const ALL_ON = Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: HUB_ALL_ON });
const setLang = (page, lang) => page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
const shot = (page, name) => (process.env.SHOT_DIR
  ? page.screenshot({ path: path.join(process.env.SHOT_DIR, name), fullPage: true }) : null);

// every backend answers with all modules on; `me` is the member the page reads
function on(rpc, me) {
  return Object.assign({}, rpc, { jc_config_get: () => ok(ALL_ON), jc_me_get: (a, c) => (c.signedIn ? ok(me || MEMBER) : rpc.jc_me_get(a, c)) });
}
const CATS_EMPTY = { jc_cat_places: () => ok({ areas: [], stations: [] }), jc_cats_public: () => ok({ cats: [] }),
                     jc_stray_reports_mine: () => ok([]) };
const market = () => marketBackend({ listings: [], borrow: true }).rpc;

// n: the contract's numbering · url (+ tabBtn: the tab to open) · rpc · id: the line's element · key / b / tab: its text · btn: the button it draws
// (null = the line names a button already on the screen, `named`) · tap(page): what the step opens
const STATES = [
  { n: 1, name: "events", url: "events/", rpc: () => Object.assign({}, eventsBackend().rpc, { jc_events_list: () => ok([]) }),
    id: "evNone", key: "frm_ev", b: "fbr_reason_event_request", named: "#evRequest",
    tap: async (page) => { await page.locator("#evRequest").click(); await expect(page.locator("#fbReason")).toHaveValue("event_request"); } },
  { n: 2, name: "bookings-places", url: "bookings/", rpc: () => Object.assign({}, courtsBackend().rpc, { jc_facilities_list: () => ok([]) }),
    id: "bkCourts", key: "frm_bk_places", b: "fbr_bk_request", named: "#bkRequest",
    tap: async (page) => { await page.locator("#bkRequest").click(); await expect(page.locator("#fbReason")).toHaveValue("place_request"); } },
  { n: 3, name: "bookings-mine", url: "bookings/?tab=mine", rpc: () => courtsBackend().rpc,
    id: "bkMine", key: "frm_bk_mine", b: "frm_bk_book", btn: "#bkBook",
    tap: async (page) => { await page.locator("#bkBook").click(); await expect(page.locator("#bktab-list")).toHaveAttribute("aria-selected", "true");
                           await expect(page.locator("#bkCourts li")).toHaveCount(2); } },
  { n: 4, name: "market-sell", url: "marketplace/", rpc: market, id: "mkList", key: "frm_mk_sell", b: "mk_post", btn: "#mkPost",
    tap: async (page) => { await page.locator("#mkPost").click(); await expect(page.locator("h1")).toHaveText(t("en", "mk_post")); } },
  { n: 5, name: "market-borrow", url: "marketplace/?tab=borrow", rpc: market, id: "mkList", key: "frm_mk_borrow", b: "mk_b_post", btn: "#mkPost",
    tap: async (page) => { await page.locator("#mkPost").click(); await expect(page.locator("h1")).toHaveText(t("en", "mk_b_post")); } },
  { n: 6, name: "market-mine", url: "marketplace/?tab=mine", rpc: market, id: "mkMine", key: "frm_mk_mine", b: "mk_post", named: "#mkPost",
    tap: async (page) => { await page.locator("#mkPost").click(); await expect(page.locator("h1")).toHaveText(t("en", "mk_post")); } },
  { n: 7, name: "pets-list", url: "pets/", rpc: () => petsBackend({ pets: [] }).rpc, id: "ptList", key: "frm_pt_list", b: "pt_add", btn: "#ptAddList",
    tap: async (page, lang) => { await page.locator("#ptAddList").click(); await expect(page.locator("h1")).toHaveText(t(lang, "pt_add")); } },
  { n: 8, name: "pets-mine", url: "pets/?tab=mine", rpc: () => petsBackend({ pets: [] }).rpc, id: "ptMine", key: "frm_pt_mine", b: "pt_add", named: "#ptAdd",
    tap: async (page) => { await page.locator("#ptAdd").click(); await expect(page.locator("h1")).toHaveText(t("en", "pt_add")); } },
  { n: 9, name: "cats-stations", url: "cats/", tabBtn: "#caTab_stations", rpc: () => CATS_EMPTY, id: "caNone", key: "frm_ca_stations", tab: "ca_tab_cats" },
  { n: 10, name: "community", url: "community/", rpc: () => communityBackend({ homes: [], me: MEMBER_NO_PIN }).rpc, me: MEMBER_NO_PIN,
    id: "cmEmpty", key: "frm_cm_pin", b: "mh_pin_add", btn: "#cmPin",
    tap: async (page) => { await expect(page.locator("#cmPin")).toHaveAttribute("href", "../home/?view=pin&next=..%2Fcommunity%2F");
                           await page.locator("#cmPin").click(); await expect(page).toHaveURL(/\/home\/\?view=pin/); } },
  { n: 11, name: "market-borrowed", url: "marketplace/?tab=mine", rpc: market, id: "mkBMine", key: "frm_mk_b_mine", b: "frm_b_see", btn: "#mkBSee",
    tap: async (page) => { await page.locator("#mkBSee").click(); await expect(page.locator("#mktab-borrow")).toHaveAttribute("aria-selected", "true");
                           await expect(page.locator("#mkList.jcempty")).toBeVisible(); } },
  { n: 12, name: "community-info", url: "community/", tabBtn: "#cmTab_info", rpc: () => communityBackend({ pages: [] }).rpc, id: "cmInfoEmpty",
    key: "frm_cm_info", b: "fbr_cm_suggest", named: "#cmSuggest",
    tap: async (page) => { await page.locator("#cmSuggest").click(); await expect(page.locator("#fbReason")).toHaveValue("info_suggest"); } },
  { n: 13, name: "cats-cats", url: "cats/", rpc: () => CATS_EMPTY, id: "caCatsNone", key: "frm_ca_cats", b: "ca_rp_cta", named: "#rpOpen",
    tap: async (page) => { await page.locator("#rpOpen").click(); await expect(page.locator("#rpOpen")).toHaveCount(0); } },
];

for (const lang of ["en", "ar"]) {
  for (const s of STATES) {
    test(`${lang} #${s.n} ${s.name}: one shared line says what it's for and names its first step; the step works`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await setLang(page, lang);
      await stubBackend(page, { rpc: on(s.rpc(), s.me) });
      await signIn(page);
      await page.goto(s.url);
      if (s.tabBtn) await page.locator(s.tabBtn).click();
      const line = page.locator("#" + s.id);
      await expect(line).toHaveText(fill(lang, s.key, s.b, s.tab));
      await expect(line).toHaveClass(/\bhelp\b.*\bjcempty\b|\bjcempty\b.*\bhelp\b/);
      expect(await line.evaluate((n) => n.tagName)).toBe("P");
      if (s.b) await expect(line).toContainText(t(lang, s.b));                             // row 2: the label, exactly
      if (s.btn) {                                                                        // row 1: the button in a .row under it
        const b = page.locator(".row > " + s.btn);
        await expect(b).toHaveText(t(lang, s.b));
        await expect(b).toHaveClass(/\bbtn\b/);
        expect(await line.evaluate((n, sel) => n.nextElementSibling && n.nextElementSibling.matches(".row") &&
          !!n.nextElementSibling.querySelector(sel), s.btn)).toBe(true);
        await expect(b).toHaveCount(1);                                                   // never a second copy
        const lb = await line.boundingBox(), bb = await b.boundingBox();                  // row 5: nothing touches (reference: 12px)
        expect(Math.round(bb.y - (lb.y + lb.height))).toBe(12);
      }
      if (s.named) await expect(page.locator(s.named)).toHaveText(t(lang, s.b));          // row 3: the named button is on the screen
      if (s.named) await expect(page.locator(s.named)).toHaveCount(1);                    // never a second copy
      await shot(page, `frm-${String(s.n).padStart(2, "0")}-${s.name}-${lang}.png`);
      if (s.tap && (lang === "en" || s.n === 3 || s.n === 7)) await s.tap(page, lang);
    });
  }
}

// row 3: nobody's step fails — no home → the Claim My Home screen, never a new button; a pinned home → no button (its step is telling neighbours)
test("no home on the Pets list: the Claim My Home screen, no Add a Pet", async ({ page }) => {
  await stubBackend(page, { rpc: on(petsBackend({ pets: [], me: MEMBER_NO_HOME }).rpc, MEMBER_NO_HOME) });
  await signIn(page);
  await page.goto("pets/");
  await expect(page.locator("#ptNoHome")).toHaveText(t("en", "pt_no_home"));
  await expect(page.locator("#ptNoHome + .row > a.btn")).toHaveAttribute("href", "../home/");
  await expect(page.locator("#ptAddList")).toHaveCount(0);
});

test("no home on Marketplace → My Listings: the Claim My Home screen only, no line naming a Post button, no See What's to Borrow", async ({ page }) => {
  await stubBackend(page, { rpc: on(marketBackend({ listings: [], borrow: true, me: MEMBER_NO_HOME }).rpc, MEMBER_NO_HOME) });
  await signIn(page);
  await page.goto("marketplace/?tab=mine");
  await expect(page.locator("#mkNoHome")).toHaveText(t("en", "mk_no_home"));
  await expect(page.locator("#mkMine")).toHaveCount(0);
  await expect(page.locator("#mkPost")).toHaveCount(0);
  await expect(page.locator("#mkBSee")).toHaveCount(0);
  await expect(page.locator("#mkBMineHead")).toHaveCount(0);
});

test("no home on The Community: the line names Claim My Home, and its button goes to My Home", async ({ page }) => {
  await stubBackend(page, { rpc: on(communityBackend({ homes: [], me: MEMBER_NO_HOME }).rpc, MEMBER_NO_HOME) });
  await signIn(page);
  await page.goto("community/");
  await expect(page.locator("#cmEmpty")).toHaveText(fill("en", "frm_cm_claim", "home_claim"));
  await expect(page.locator("#cmEmpty + .row > a#cmClaim.btn")).toHaveAttribute("href", "../home/");
  await expect(page.locator("#cmPin")).toHaveCount(0);
});

test("a member whose home is pinned: The Community's empty line alone, no Pin My Home", async ({ page }) => {
  await stubBackend(page, { rpc: on(communityBackend({ homes: [] }).rpc, MEMBER) });
  await signIn(page);
  await page.goto("community/");
  await expect(page.locator("#cmEmpty")).toHaveText(t("en", "frm_cm"));
  await expect(page.locator("#cmPin")).toHaveCount(0);
  await expect(page.locator("#cmClaim")).toHaveCount(0);
});

// row 5: the reference screen (Pets → My Pets, no home) in both languages, for the side-by-side pictures
for (const lang of ["en", "ar"]) {
  test(`${lang} reference: Pets → My Pets with no home`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setLang(page, lang);
    await stubBackend(page, { rpc: on(petsBackend({ pets: [], me: MEMBER_NO_HOME }).rpc, MEMBER_NO_HOME) });
    await signIn(page);
    await page.goto("pets/?tab=mine");
    await expect(page.locator("#ptNoHome")).toHaveText(t(lang, "pt_no_home"));
    await shot(page, `frm-00-reference-${lang}.png`);
  });
}

// ---------- FRM-c (docs/plans/FRM-c-contract.md rows 1–6, 7, 8): the one-time module intro ----------
// One loop over the 7 main screens × EN + AR with empty phone storage ({ intro: true } turns the stub's "all seen" off).
const TITLE = { events: "ev_title", bookings: "module_bookings", marketplace: "module_marketplace", borrow: "module_borrow",
  pets: "module_pets", cats: "module_cats", community: "module_community" };
// rows: the {b} / {t} string keys each row names (the module's own words, as blocks.js JC_INTRO); help: the contract's Help target
const INTRO = [
  { key: "events", url: "events/", rpc: () => eventsBackend().rpc, rows: [{ t: "ev_tab_signup" }, {}, { b: "fbr_reason_event_request" }], help: "events/" },
  { key: "bookings", url: "bookings/", rpc: () => courtsBackend().rpc, rows: [{}, { b: "bk_see_times" }, { t: "bk_tab_mine" }], help: "bookings/" },
  { key: "marketplace", url: "marketplace/", rpc: market, rows: [{}, { b: "mk_wa" }, { b: "mk_post" }], help: "marketplace/#buy-sell" },
  { key: "borrow", url: "marketplace/?tab=borrow", rpc: market, rows: [{}, { b: "mk_b_ask" }, { b: "mk_b_post" }], help: "marketplace/#borrow" },
  { key: "pets", url: "pets/", rpc: () => petsBackend().rpc, rows: [{}, { t: "pt_tab_mine", b: "pt_add" }, { b: "pt_miss" }], help: "pets/" },
  { key: "cats", url: "cats/", rpc: () => CATS_EMPTY, rows: [{}, { t: "ca_tab_stations" }, { b: "ca_rp_cta" }], help: "cats/#what" },
  { key: "community", url: "community/", rpc: () => communityBackend().rpc, rows: [{ t: "cm_tab_map" }, { t: "cm_tab_homes" }, { t: "cm_tab_info" }], help: "community/" },
];
const fmt = (lang, key, v) => t(lang, key).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
const introKeys = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("jc_intro_")));
const helpSectionExists = (target) => {                       // the Help section the link lands on is in the Help content
  const id = target.includes("#") ? target.split("#")[1] : null;
  const src = fs.readdirSync(path.join(ROOT, "help")).filter((f) => /^content.*\.js$/.test(f))
    .map((f) => fs.readFileSync(path.join(ROOT, "help", f), "utf8")).join("\n");
  return id === null || src.includes('id: "' + id + '"');
};
const openIntro = async (page, lang, m, extra = {}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setLang(page, lang);
  const b = await stubBackend(page, { rpc: on(m.rpc()), intro: true });
  await signIn(page);
  await page.goto(m.url);
  await expect(page.locator("#jcIntro_" + m.key)).toBeVisible();
  return b;
};

for (const lang of ["en", "ar"]) {
  for (const m of INTRO) {
    test(`${lang} intro ${m.key}: one box under the heading with option B's parts; Got It hides it for good, and only this module's`, async ({ page }) => {
      const { calls } = await openIntro(page, lang, m);
      const box = page.locator("#jcIntro_" + m.key), name = t(lang, TITLE[m.key]);
      // row 1: first thing under the heading, a labelled region, heading + 3 rows + Help link + Got It
      await expect(page.locator("#view > #jcIntro_" + m.key)).toHaveCount(1);
      // first thing after the heading and its (empty) message box
      expect(await page.locator("#view > h1.modh").evaluate((h) => { let n = h.nextElementSibling; if (n && n.id === "msg") n = n.nextElementSibling;
        return n ? n.id : null; })).toBe("jcIntro_" + m.key);
      await expect(box).toHaveClass(/\bexplain\b.*\bintro\b|\bintro\b.*\bexplain\b/);
      expect(await box.evaluate((n) => n.tagName)).toBe("SECTION");
      await expect(box.locator("h2")).toHaveText(fmt(lang, "frm_in_h", { m: name }));
      await expect(box).toHaveAttribute("aria-labelledby", await box.locator("h2").getAttribute("id"));
      await expect(box.locator("li")).toHaveCount(3);
      await expect(box.locator("a[data-intro-help]")).toHaveCount(1);
      await expect(box.locator("button[data-intro-done]")).toHaveCount(1);
      if (lang === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      // row 6: each row says what it says, names its button by the exact label (both languages)
      for (let i = 0; i < 3; i++) {
        const r = m.rows[i], v = { b: r.b ? t(lang, r.b) : "", t: r.t ? t(lang, r.t) : "" }, n = `frm_in_${m.key}_${i + 1}`;
        await expect(box.locator("li").nth(i)).toHaveText(t(lang, n + "b") + " " + fmt(lang, n + "t", v));
        await expect(box.locator("li").nth(i).locator("svg.ico")).toHaveCount(1);
      }
      const link = box.locator("a[data-intro-help]");
      await expect(link).toHaveText(fmt(lang, "frm_in_help", { m: name }));
      expect((await link.getAttribute("href")).endsWith("/help/" + m.help)).toBe(true);
      expect(await link.getAttribute("target")).toBeNull();                      // same tab
      expect(helpSectionExists(m.help)).toBe(true);
      // row 8: a real button, ghost (never a chip), in a .row, at least 44 px tall, named by its text
      const ok_ = box.locator("button[data-intro-done]");
      await expect(ok_).toHaveClass(/\bbtn\b.*\bghost\b/);
      await expect(ok_).toHaveText(t(lang, "frm_in_ok"));
      expect(await ok_.evaluate((b) => b.parentElement.classList.contains("row"))).toBe(true);
      expect((await ok_.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await shot(page, `frmc-${m.key}-${lang}.png`);
      // row 2: Got It sends no request, removes the box at once, focus goes to the heading, the flag is this module's only
      await settle(page);
      const before = calls.length;
      await ok_.click();
      await expect(box).toHaveCount(0);
      expect(await page.evaluate(() => document.activeElement.matches("h1.modh"))).toBe(true);
      await settle(page);
      expect(calls.length).toBe(before);
      expect(await introKeys(page)).toEqual(["jc_intro_" + m.key]);
      await page.reload();
      await expect(page.locator("#view h1.modh")).toBeVisible();
      await settle(page);
      await expect(page.locator(".intro")).toHaveCount(0);
      await page.goto("home/"); await page.goto(m.url);
      await expect(page.locator("#view h1.modh")).toBeVisible();
      await expect(page.locator(".intro")).toHaveCount(0);
      // another module's first visit still shows its intro
      const other = INTRO.find((o) => o.key !== m.key && o.url.split("?")[0] !== m.url.split("?")[0]);
      await page.goto(other.url);
      await expect(page.locator("#jcIntro_" + other.key)).toBeVisible();
    });
  }
}

test("intro not dismissed comes back; Got It survives sign-out and sign-in; empty storage shows it again", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubBackend(page, { rpc: on(eventsBackend().rpc), intro: true });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#jcIntro_events")).toBeVisible();
  await page.goto("home/");                                                          // row 3: left without Got It
  await page.goto("events/");
  await expect(page.locator("#jcIntro_events")).toBeVisible();
  expect(await introKeys(page)).toEqual([]);                                         // drawing marks nothing
  await page.locator("[data-intro-done]").click();
  await page.goto("account/");
  await page.locator("#signOut").click();
  await expect(page.locator("h1")).toHaveText("Sign In");
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#view h1.modh")).toBeVisible();
  await settle(page);
  await expect(page.locator(".intro")).toHaveCount(0);
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("jc_intro_")).forEach((k) => localStorage.removeItem(k)));   // a phone with no intro flags (the sign-in stays)
  await page.goto("events/");
  await expect(page.locator("#jcIntro_events")).toBeVisible();
});

test("Marketplace and Borrow: two intros on one page, never both; My Listings none; Got It on one leaves the other", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubBackend(page, { rpc: on(market()), intro: true });
  await signIn(page);
  await page.goto("marketplace/");
  await expect(page.locator(".intro")).toHaveCount(1);
  await expect(page.locator("#jcIntro_marketplace")).toBeVisible();
  await page.locator("#mktab-borrow").click();
  await expect(page.locator("#jcIntro_borrow")).toBeVisible();
  await expect(page.locator(".intro")).toHaveCount(1);
  await page.locator("#jcIntro_borrow [data-intro-done]").click();
  await page.locator("#mktab-sell").click();
  await expect(page.locator("#jcIntro_marketplace")).toBeVisible();
  await page.locator("#mktab-mine").click();
  await expect(page.locator("#mkMine, #mkNoHome").first()).toBeVisible();
  await expect(page.locator(".intro")).toHaveCount(0);
  await page.goto("marketplace/?tab=borrow");                                        // the Borrow tile's link
  await expect(page.locator("#view h1.modh")).toBeVisible();
  await expect(page.locator(".intro")).toHaveCount(0);                               // Borrow's Got It stays done
  expect(await introKeys(page)).toEqual(["jc_intro_borrow"]);
});

test("where the intro never shows: signed out, detail and form screens, Organizer Tools, the Commons home, My Home; no flag written", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubBackend(page, { rpc: on(Object.assign({}, eventsBackend().rpc, courtsBackend().rpc, adminBackend({ scopes: ["community"] }).rpc)), intro: true });
  await page.goto("events/");                                                        // signed out: sent to sign-in
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator(".intro")).toHaveCount(0);
  await signIn(page);
  for (const url of ["events/?id=" + LIVE_ID, "bookings/?court=" + COURT_ID, "marketplace/?tab=mine", "admin/", "home/", ""]) {
    await page.goto(url);
    await settle(page);
    await expect(page.locator("#view, main").first()).toBeVisible();
    await expect(page.locator(".intro"), url).toHaveCount(0);
  }
  expect(await introKeys(page)).toEqual([]);
});

test("a re-consent prompt open (<html data-jc-prompt>): no intro and no flag; the next visit after it shows the intro", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const set = () => { try { if (localStorage.getItem("__rcn") && document.documentElement) document.documentElement.setAttribute("data-jc-prompt", "rcn"); } catch (e) {} };
    set(); new MutationObserver(set).observe(document, { childList: true, subtree: true }); document.addEventListener("DOMContentLoaded", set);
  });
  await stubBackend(page, { rpc: on(eventsBackend().rpc), intro: true });
  await signIn(page);
  await page.evaluate(() => localStorage.setItem("__rcn", "1"));
  await page.goto("events/");
  await expect(page.locator("html")).toHaveAttribute("data-jc-prompt", "rcn");
  await expect(page.locator("#view h1.modh")).toBeVisible();
  await settle(page);
  await expect(page.locator(".intro")).toHaveCount(0);
  expect(await introKeys(page)).toEqual([]);
  await page.evaluate(() => localStorage.removeItem("__rcn"));                       // the prompt is done
  await page.goto("events/");
  await expect(page.locator("#jcIntro_events")).toBeVisible();
});

test("language switch with the intro open redraws it in the other language; storage refused: Got It still hides it for this page's life and writes no flag", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubBackend(page, { rpc: on(eventsBackend().rpc), intro: true });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#jcIntro_events h2")).toHaveText(fmt("en", "frm_in_h", { m: t("en", "ev_title") }));
  await page.locator("#langBtn").click();
  await expect(page.locator("#jcIntro_events h2")).toHaveText(fmt("ar", "frm_in_h", { m: t("ar", "ev_title") }));
  await page.locator("#langBtn").click();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("refused"); }; });
  await page.locator("[data-intro-done]").click();
  await expect(page.locator(".intro")).toHaveCount(0);
  await page.locator("#langBtn").click();                                              // a redraw: still hidden (in-memory flag)
  await expect(page.locator("#view h1.modh")).toBeVisible();
  await expect(page.locator(".intro")).toHaveCount(0);
  expect(await introKeys(page)).toEqual([]);
});
