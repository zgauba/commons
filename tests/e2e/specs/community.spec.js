// R6b — The Community (Map · Homes · Info). Contract: docs/plans/R6b-contract.md (rows 1–8, 11).
// The server is stubbed as the live R6a functions answer (backends.js, R6 block).
const { test, expect } = require("@playwright/test");
const { stubBackend, askedSince, ok, raise, CONFIG, MEMBER, MEMBER_NO_PIN } = require("./stub");
const { signIn, tapWhenStill, communityBackend, CM_CONFIG, CM_HERE, CM_PAGE_BUS, CM_PAGE_CONTACTS } = require("./backends");

const withMods = (mods) => Object.assign({}, CM_CONFIG, { modules: Object.assign({}, CM_CONFIG.modules, mods) });
const DIRECTIONS = (lat, lng) => "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(lat + "," + lng) + "&travelmode=walking";
const NAMES = /a\*\*\*@example\.com|Sam|Vera|Cora/;      // anything that would be a person (stub MEMBER's masked email, test names)

async function open(page, opts = {}, tab, signedIn = false) {
  const b = communityBackend(opts);
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  if (!signedIn) await signIn(page);
  await page.goto("community/");
  await expect(page.locator("h1")).toHaveText("The Community");
  if (tab) await page.locator("#cmTab_" + tab).click();
  return { calls, st: b.st };
}
// module off: the page draws its off line, not the tabs (so open()'s h1 wait still holds)
async function openOff(page, config, signedIn) {
  const { calls } = await stubBackend(page, { rpc: communityBackend({ config }).rpc });
  if (!signedIn) await signIn(page);
  await page.goto("community/");
  await expect(page.locator("h1")).toHaveText("The Community");
  return { calls };
}
// the cards' home labels, top to bottom
const labels = (page) => page.locator("#cmList li[data-home] > b").allTextContents();

test("map: pins, popup, directions, no names", async ({ page }) => {
  await open(page);
  await expect(page.locator('[role="tab"]')).toHaveText(["Map", "Homes", "Info"]);
  await expect(page.locator("#cmTab_map")).toHaveAttribute("aria-selected", "true");          // Map first
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);              // 12 homes, 10 pinned
  await expect(page.locator("#cmMapNote")).toHaveText("Got a parcel for another home? Find it here and get directions. Shows homes that have joined Commons. Homes only: no names.");
  await expect(page.locator("#cmUnpinned")).toContainText("2 homes have no pin yet");
  await tapWhenStill(page, page.locator("#cmMap path.leaflet-interactive").nth(1));          // Villa 10, Ain Al Maha
  const pop = page.locator(".leaflet-popup");
  await expect(pop.locator("b").first()).toHaveText("Villa 10");
  await expect(pop).toContainText("Ain Al Maha");
  await expect(pop.locator("[data-dist]")).toHaveText(/^≈ ⁦\d+ m⁩ from your home$/);
  const dir = pop.locator("a", { hasText: "Directions" });
  await expect(dir).toHaveAttribute("href", DIRECTIONS(24.533, 54.435));
  await expect(dir).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator("main")).not.toContainText(NAMES);
  await page.locator("#cmSeeHomes").click();                                                  // the unpinned line → Homes
  await expect(page.locator("#cmTab_homes")).toHaveAttribute("aria-selected", "true");
});

// CM-PARCEL: the Map note and the Homes foot tell someone holding another home's parcel how to find it, EN and AR
test("parcel hint: Map note + Homes foot, EN / AR", async ({ page }) => {
  await open(page);
  await expect(page.locator("#cmMapNote")).toHaveText(/^Got a parcel for another home\? Find it here and get directions\./);
  await page.locator("#cmTab_homes").click();
  const foot = page.locator("#cmHomesFoot");
  await expect(foot).toHaveText("Got a parcel for another home? Search its number, then tap Directions. Can't find a home? It may not have joined Commons yet. Only homes are listed, never who lives there.");
  await page.locator("#langBtn").click();
  await expect(foot).toHaveText(/^وصلك طرد لمنزل آخر؟ ابحث برقمه، ثم اضغط الاتجاهات\./);
  await expect(foot).toContainText("ولا يظهر من يسكنها أبداً");
  await page.locator("#cmTab_map").click();
  await expect(page.locator("#cmMapNote")).toHaveText(/^وصلك طرد لمنزل آخر؟ ابحث عنه هنا واحصل على الاتجاهات\./);
});

// CM-PARCEL row 3 (HLF 2026-12-20: the help sheet is gone): the ? on The Community links to its Help page, EN and AR;
// the parcel help lives in that page's "parcels" section (hlp-help.spec.js checks the section ids)
test("help: the ? links to The Community Help page, EN / AR", async ({ page }) => {
  await open(page);
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/community\/$/);
  await page.locator("#langBtn").click();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("aria-label", "مساعدة");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/community\/$/);
});

test("homes: search, Arabic digits, match count, village, sub-village, sort, no pin", async ({ page }) => {
  await open(page, {}, "homes");
  // nearest the member's home by default (their village first, then by distance)
  await expect(page.locator("#cmList h2.group").first()).toHaveText("Ain Al Maha · 5");
  await expect(page.locator("#cmList li[data-home]")).toHaveCount(12);
  await expect(page.locator("#sortHome")).toHaveAttribute("aria-pressed", "true");
  expect((await labels(page)).slice(0, 4)).toEqual(["Villa 12", "Villa 9", "Villa 10", "Villa 16"]);
  await expect(page.locator("#cmList li[data-home]").first().locator(".meta").first()).toContainText("≈ 0 m");
  // By Number: 9 before 10 before 12 (numbers, not text), no distances
  await page.locator("#sortNum").click();
  await expect(page.locator("#sortNum")).toHaveAttribute("aria-pressed", "true");
  expect((await labels(page)).slice(0, 5)).toEqual(["Villa 9", "Villa 10", "Villa 12", "Villa 16", "Villa 30"]);
  await expect(page.locator("#cmList")).not.toContainText("≈");
  // the unpinned home: "No pin yet", no Directions / Show on Map
  const v30 = page.locator("#cmList li[data-home]", { hasText: "Villa 30" });
  await expect(v30.locator("[data-nopin]")).toHaveText("No pin yet");
  await expect(v30.locator("a, button")).toHaveCount(0);
  const v9 = page.locator("#cmList li[data-home]", { hasText: "Villa 9" });
  await expect(v9.locator("a", { hasText: "Directions" })).toHaveAttribute("href", DIRECTIONS(24.5304, 54.4324));
  await expect(v9.locator("button", { hasText: "Show on Map" })).toBeVisible();
  // search: "16" keeps the two Villa 16s, with the count; Arabic digits find the same
  await page.locator("#cmQ").fill("16");
  await expect(page.locator("#cmCount")).toHaveText('2 homes match "16"');
  expect(await labels(page)).toEqual(["Villa 16", "Villa 16"]);
  await page.locator("#cmQ").fill("١٦");
  expect(await labels(page)).toEqual(["Villa 16", "Villa 16"]);
  await expect(page.locator("#cmCount")).toHaveText('2 homes match "١٦"');
  await expect(page.locator("#cmQ")).toBeFocused();                                          // only the list was redrawn
  await page.locator("#cmQ").fill("");
  // the village dropdown: All + villages with homes, the sub-village under its parent
  await expect(page.locator("#cmVillage option")).toHaveText(["All villages", "Ain Al Maha", "Al Marfaa", "— Al Marsa", "Seef Al Jubail"]);
  await page.locator("#cmVillage").selectOption("seef-al-jubail");
  expect(await labels(page)).toEqual(["Townhouse 3", "Villa 16", "Villa 206"]);
  await page.locator("#cmVillage").selectOption("marfaa");                                   // the parent: its sub-village too
  await expect(page.locator("#cmList h2.group")).toHaveText(["Al Marfaa · 2", "Al Marsa · 2"]);
  await page.locator("#cmVillage").selectOption("marsa");
  await expect(page.locator("#cmList h2.group")).toHaveText(["Al Marsa · 2"]);
  await expect(page.locator("main")).not.toContainText(NAMES);
});

test("homes: no home pin → Nearest Home is off and says why", async ({ page }) => {
  await open(page, { me: MEMBER_NO_PIN }, "homes");
  await expect(page.locator("#sortHome")).toBeDisabled();
  await expect(page.locator("#cmSorted")).toHaveText("Sorted by: house number. Pin your home on My Home to see the nearest first.");
  await expect(page.locator("#sortNum")).toHaveAttribute("aria-pressed", "true");
  expect((await labels(page)).slice(0, 3)).toEqual(["Villa 9", "Villa 10", "Villa 12"]);
});

test("nearest me: located / denied / unavailable", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(CM_HERE);                                                     // beside Al Marfaa
  await open(page, {}, "homes");
  const homeOrder = await labels(page);
  expect(homeOrder[0]).toBe("Villa 12");
  await page.locator("#sortHere").click();
  await expect(page.locator("#sortHere")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#cmList h2.group").first()).toHaveText("Al Marfaa · 2");
  expect((await labels(page)).slice(0, 2)).toEqual(["Villa 5", "Villa 7"]);
  expect(await labels(page)).not.toEqual(homeOrder);
  await expect(page.locator("#cmList li[data-home]").first().locator(".meta").first()).toContainText(/≈ \d+ m/);

  // denied: the message, the order stays
  await page.locator("#sortNum").click();
  const numOrder = await labels(page);
  await page.evaluate(() => { jcHere = null; navigator.geolocation.getCurrentPosition = (ok, bad) => bad({ code: 1 }); });
  await page.locator("#sortHere").click();
  await expect(page.locator("#msg")).toContainText("Location is off for this site");
  expect(await labels(page)).toEqual(numOrder);
  // unavailable
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => bad({ code: 2 }); });
  await page.locator("#sortHere").click();
  await expect(page.locator("#msg")).toContainText("Couldn't find your location");
  expect(await labels(page)).toEqual(numOrder);
});

test("show on map opens the popup", async ({ page }) => {
  await open(page, {}, "homes");
  await page.locator("#cmList li[data-home]", { hasText: "Villa 206" }).locator("button", { hasText: "Show on Map" }).click();
  await expect(page.locator("#cmTab_map")).toHaveAttribute("aria-selected", "true");
  const pop = page.locator(".leaflet-popup");
  await expect(pop.locator("b").first()).toHaveText("Villa 206");
  await expect(pop).toContainText("Seef Al Jubail");
});

test("empty directory", async ({ page }) => {
  const EMPTY = "Homes show up here once they join Commons and set their pin. Tell your neighbours about Commons so theirs appear too.";   // FRM-a: the member's home is pinned → no button
  await open(page, { homes: [] });
  await expect(page.locator("#cmEmpty")).toHaveText(EMPTY);
  await expect(page.locator("#cmMap")).toHaveCount(0);
  await page.locator("#cmTab_homes").click();
  await expect(page.locator("#cmEmpty")).toHaveText(EMPTY);
  await expect(page.locator("#cmQ")).toHaveCount(0);
});

test("no match", async ({ page }) => {
  await open(page, {}, "homes");
  await page.locator("#cmQ").fill("999");
  await expect(page.locator("#cmNoMatch")).toHaveText('No home matches "999". Can\'t find a home? It may not have joined Commons yet.');
  await expect(page.locator("#cmList li")).toHaveCount(0);
});

test("load error + retry", async ({ page }) => {
  const { calls, st } = await open(page, { homesFail: "UNKNOWN", once: true });
  await expect(page.locator("#cmErr")).toBeVisible();
  await expect(page.locator("#cmMap")).toHaveCount(0);
  expect(st.homesCalls).toBe(1);
  await page.locator("#cmErrRetry").click();
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);
  expect(calls.filter((c) => c.name === "jc_directory_list").length).toBe(2);
});

test("info list, recent, page, buttons, escaping, AR fallback, empty, tell us", async ({ page }) => {
  await open(page, {}, "info");
  const rows = page.locator("#cmInfo .setrow");
  await expect(rows).toHaveCount(2);                                         // borrow is off in CM_CONFIG
  await expect(rows.nth(0).locator("b")).toContainText("Buses");
  await expect(rows.nth(0).locator("small")).toHaveText("Island shuttle times");
  await expect(rows.nth(0).locator("[data-recent]")).toHaveText("Updated");
  await expect(rows.nth(1).locator("b")).toHaveText("Useful contacts");
  await expect(rows.nth(1).locator("[data-recent]")).toHaveCount(0);
  const tell = page.locator("#cmInfoFoot");
  await expect(tell).toHaveText("Kept up to date by the community team. Something out of date? Tell us");
  await expect(tell.locator("a")).toHaveAttribute("href", "../home/#feedback");

  await rows.nth(0).click();                                                 // Buses
  await expect(page.locator("#cmPageTitle")).toHaveText("Buses");
  await expect(page.locator("#cmPageWhen")).toHaveText("Updated 12 Nov by the community team");
  await expect(page.locator("#cmPageBody strong")).toHaveText("Route 1");
  await expect(page.locator("#cmPageBody")).toContainText("<img src=x onerror=");  // shown as text
  await expect(page.locator("#cmPageBody")).toContainText("<script>");
  await expect(page.locator("#cmPageBody img, #cmPageBody script")).toHaveCount(0);
  expect(await page.evaluate(() => window.xssHit)).toBeUndefined();
  const link = page.locator('#cmRows a[data-btn="link"]');
  await expect(link).toHaveText("Open Link");
  await expect(link).toHaveAttribute("href", "https://example.com/timetable");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator('#cmRows a[data-btn="dir"]')).toHaveAttribute("href", DIRECTIONS(24.5301, 54.4301));
  await page.locator("#jcBackBtn").click();                                  // back to the Info list
  await expect(page.locator("#cmTab_info")).toHaveAttribute("aria-selected", "true");

  await page.locator("#cmInfo .setrow").nth(1).click();                      // Contacts
  await expect(page.locator('#cmRows a[data-btn="call"]')).toHaveAttribute("href", "tel:+97120000000");
  await expect(page.locator('#cmRows a[data-btn="call"]')).toHaveText("Call");
  await expect(page.locator('#cmRows a[data-btn="email"]')).toHaveAttribute("href", "mailto:office@example.com");
  // a javascript: link and an unknown kind are never drawn; the row keeps its name
  await expect(page.locator('#cmRows li[data-row="1"]')).toContainText("Not a link");
  await expect(page.locator('#cmRows li[data-row="1"] a')).toHaveCount(0);
  await expect(page.locator('#cmRows a[href^="javascript"]')).toHaveCount(0);

  // Arabic: the AR text; EN where AR is empty
  await page.locator("#langBtn").click();
  await expect(page.locator("#cmPageTitle")).toHaveText("Useful contacts");
  await expect(page.locator('#cmRows a[data-btn="call"]')).toHaveText("اتصال");
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#cmInfo .setrow").nth(0).locator("b")).toContainText("الحافلات");
  await expect(page.locator("#cmInfo .setrow").nth(1).locator("b")).toHaveText("Useful contacts");
  await page.locator("#cmInfo .setrow").nth(0).click();
  await expect(page.locator("#cmPageBody strong")).toHaveText("الخط 1");
});

test("info: no pages → the empty line", async ({ page }) => {
  await open(page, { pages: [] }, "info");
  await expect(page.locator("#cmInfoEmpty")).toHaveText("Useful community pages, like bus times and contacts, show up here. Tap Suggest Info to tell the community team what to add.");   // FRM-a
  await expect(page.locator("#cmInfo")).toHaveCount(0);
  await expect(page.locator("#cmInfoFoot a")).toHaveAttribute("href", "../home/#feedback");
});

test("module off: message, no RPC", async ({ page }) => {
  let signedIn = false;
  for (const config of [withMods({ community: { enabled: false } }), CONFIG]) {   // off, and no 'community' key at all
    const { calls } = await openOff(page, config, signedIn);
    signedIn = true;
    await expect(page.locator("#cmOff")).toHaveText("The Community isn't switched on here yet.");
    expect(calls.filter((c) => c.name === "jc_directory_list" || c.name === "jc_info_pages")).toEqual([]);
    expect(calls.some((c) => c.name === "jc_hit_v2" && c.args.p_page === "community")).toBe(false);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("bar + hub card follow the switch", async ({ page }) => {
  // on: the hub's tile links to the page and the bar offers The Community (HV2c: module cards → Explore tiles)
  await stubBackend(page, { rpc: communityBackend().rpc });
  await signIn(page);
  const card = page.locator('#tiles [data-tile="community"]');
  await expect(card.locator("a.tile b")).toHaveText("The Community");
  await expect(card.locator("a.tile")).toHaveAttribute("href", "community/");
  await expect(page.locator('#tabbar [data-tab="community"]')).toHaveCount(1);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  // off: "Coming Soon", no bar button
  await stubBackend(page, { rpc: communityBackend({ config: withMods({ community: { enabled: false } }) }).rpc });
  await page.goto("./");
  await expect(page.locator("#hub")).toBeVisible();
  const off = page.locator('#tiles [data-tile="community"]');
  await expect(off.locator(".tile.off .chip")).toHaveText("Coming Soon");
  await expect(off.locator("a")).toHaveCount(0);
  await expect(page.locator('#tabbar [data-tab="community"]')).toHaveCount(0);
});

test("borrow card: on / off / key missing", async ({ page }) => {
  // on: first row, a link to the Marketplace's Borrow tab; tapping it asks the server nothing
  const { calls } = await open(page, { config: withMods({ borrow: { enabled: true } }) }, "info");
  const rows = page.locator("#cmInfo .setrow");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveAttribute("id", "cmBorrow");
  await expect(rows.nth(0).locator("b")).toHaveText("Borrow from Neighbours");
  await expect(rows.nth(0)).toHaveAttribute("href", "../marketplace/?tab=borrow");
  const before = calls.length;
  await page.route("**/marketplace/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>market</p>" }));
  await rows.nth(0).click();
  await expect(page).toHaveURL(/\/marketplace\/\?tab=borrow$/);
  const asked = askedSince(calls, before);
  expect(asked.names).toEqual([]);
  expect(asked.bell).toBeLessThanOrEqual(1);                               // the bell's one read may land late
  await page.unrouteAll({ behavior: "ignoreErrors" });
  // off, and key missing: no card, the pages unchanged
  for (const config of [withMods({ borrow: { enabled: false } }), CM_CONFIG]) {
    await open(page, { config }, "info", true);
    await expect(page.locator("#cmBorrow")).toHaveCount(0);
    await expect(page.locator("#cmInfo .setrow b")).toHaveText([/Buses/, "Useful contacts"]);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("signed out / not a member redirect", async ({ page }) => {
  await stubBackend(page, { rpc: communityBackend().rpc });
  await page.goto("community/");
  await expect(page).toHaveURL(/\/account\/\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("../community/");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const nm = communityBackend().rpc;
  nm.jc_me_get = (a, ctx) => raise(ctx.signedIn ? "NOT_MEMBER" : "NOT_SIGNED_IN");          // signed in, no community yet
  await stubBackend(page, { rpc: nm });
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page.locator(".who")).toContainText("a@example.com");                         // signed in, no community yet
  await page.goto("community/");
  await expect(page).toHaveURL(/\/account\/\?view=join&next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("../community/");
});

test("hub card wording EN / AR", async ({ page }) => {
  await stubBackend(page, { rpc: communityBackend().rpc });
  await signIn(page);
  // HV2c: the hub's tile carries a fixed line (H2), in the approved "Find a home in the community…" wording (#57; Zeeshan 2026-12-20)
  const card = page.locator('#tiles [data-tile="community"]');
  await expect(card.locator("small")).toHaveText("Find a home in the community, get directions");
  await expect(page.locator("#hub")).not.toContainText("Find any home");
  await page.locator("#langBtn").click();
  await expect(card.locator("small")).toHaveText("اعثر على منزل في المجتمع واحصل على الاتجاهات");
});

// axe on each tab and an Info page, EN and AR (the a11y spec's rule: no serious or critical issue)
for (const lang of ["en", "ar"]) {
  test(`axe ${lang}: Map, Homes, Info and an Info page`, async ({ page }) => {
    const AxeBuilder = require("@axe-core/playwright").default;
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: communityBackend().rpc });
    await signIn(page);
    await page.goto("community/");
    await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);
    const check = async (where) => {
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${where} ${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    };
    await check("map");
    await page.locator("#cmTab_homes").click();
    await expect(page.locator("#cmList li[data-home]")).toHaveCount(12);
    await check("homes");
    await page.locator("#cmTab_info").click();
    await expect(page.locator("#cmInfo .setrow")).toHaveCount(2);
    await check("info");
    await page.locator("#cmInfo .setrow").nth(1).click();
    await expect(page.locator('#cmRows a[data-btn="call"]')).toBeVisible();
    await check("page");
  });
}

test("escaping: a hostile home number or village never becomes markup (map, popup, homes)", async ({ page }) => {
  const bad = '<img src=x onerror="window.xssHit=1">';
  const homes = [{ village: '<b id="vx">v</b>', type: "villa", building: null, number: bad, lat: 24.53, lng: 54.43 }];
  const pages = [{ id: "p1", title_en: "Contacts", rows: [{ name_en: "Desk", btns: [{ k: "call", v: "+" }, { k: "email", v: "a@b.com?bcc=x@y.com" }] },
    { name_en: "Comma", btns: [{ k: "email", v: "a%2Cb@example.com" }] }],
    updated_at: "2026-12-01T09:00:00Z", recent: false }];
  await open(page, { homes, pages });
  await tapWhenStill(page, page.locator("#cmMap path.leaflet-interactive").first());
  await expect(page.locator(".leaflet-popup")).toContainText("<img src=x");
  await page.locator("#cmTab_homes").click();
  await expect(page.locator("#cmList li[data-home] > b")).toContainText("<img src=x");
  await expect(page.locator("main img, #vx")).toHaveCount(0);
  expect(await page.evaluate(() => window.xssHit)).toBeUndefined();
  // a "+"-only phone and a mailto with extra fields are not drawn as buttons
  await page.locator("#cmTab_info").click();
  await page.locator("#cmInfo .setrow").first().click();
  await expect(page.locator("#cmRows a")).toHaveCount(0);
  // EML: the refused address is still there to read
  await expect(page.locator('#cmRows li[data-row="1"] .acts')).toHaveText("a%2Cb@example.com");
  if (process.env.SHOT_DIR) await page.screenshot({ path: require("path").join(process.env.SHOT_DIR, "info-row-odd-email-en.png"), fullPage: true });
});

// HLF row 8: the search × (tests/e2e/specs/hlf-x.js)
test("HLF: search × on cmQ (The Community, homes)", async ({ page }) => {
  const { searchX } = require("./hlf-x");
  await open(page, {}, "homes");
  await expect(page.locator("#cmList li[data-home]")).toHaveCount(12);
  await searchX(page, "cmQ", "16", page.locator("#cmList li[data-home]"));
  await page.locator("#langBtn").click();                                    // row 8: the Arabic label too
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await searchX(page, "cmQ", "16", page.locator("#cmList li[data-home]"), "مسح البحث");
});
