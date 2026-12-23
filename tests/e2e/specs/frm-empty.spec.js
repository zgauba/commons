// FRM-a (docs/plans/FRM-a-contract.md rows 1–3, 5): the 13 resident first-run empty screens, one loop in English and
// Arabic. Each is drawn by jcEmptyHtml (p.help.jcempty with its old id), says what the screen is for and the first step
// naming its button by its exact label, and that button is one tap away and works (English taps every one; Arabic taps
// Book a Place and Add a Pet). No module sweep covered these screens, so this is the one new loop (TRIM rule).
// Stubbed backend, every module on. Screenshots (390 px, side by side with the reference) only with SHOT_DIR set.
const { test, expect } = require("@playwright/test");
const path = require("path");
const { stubBackend, ok, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const { signIn, eventsBackend, courtsBackend, petsBackend, communityBackend, HUB_ALL_ON } = require("./backends");
const { marketBackend } = require("./market-backend");
const { loadStrings } = require("./strings-load");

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
