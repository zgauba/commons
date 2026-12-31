// R6b — The Community (Map · Homes · Info). Contract: docs/plans/R6b-contract.md (rows 1–8, 11).
// The server is stubbed as the live R6a functions answer (backends.js, R6 block).
const { test, expect } = require("@playwright/test");
const { stubBackend, askedSince, ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const { signIn, tapWhenStill, communityBackend, CM_PAGES, CM_CONFIG, CM_HERE, CM_PAGE_BUS, CM_PAGE_CONTACTS } = require("./backends");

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
  await expect(v30.locator("a, button")).toHaveText(["I Have Their Parcel"]);                // PN: a parcel needs no pin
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

for (const [lang, title, word] of [["en", "Shuttle buses, school runs and the ferry to the city", "Updated"], ["ar", "حافلات الجزيرة ونقل المدارس والعبّارة إلى المدينة والمواعيد", "محدّث"]])
  test(`a long Info title ends in "…" on one line and never hides Updated (OLB, ${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await open(page, { pages: [Object.assign({}, CM_PAGES[0], { title_en: title, title_ar: title })] }, "info");
    if (lang === "ar") await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("#cmInfo [data-recent]")).toHaveText(word);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      const at = await page.locator("#cmInfo .setrow").evaluate((row) => {
        const chip = row.querySelector("[data-recent]"), c = chip.getBoundingClientRect(), b = row.querySelector("b").getBoundingClientRect(), n = row.querySelector("b > .nm");
        return { inside: c.left >= b.left - 0.5 && c.right <= b.right + 0.5, whole: chip.scrollWidth <= chip.clientWidth, oneLine: b.height < 30, shortened: n.scrollWidth > n.clientWidth,
          sideways: document.documentElement.scrollWidth > innerWidth };
      });
      expect(at, `${width}px`).toEqual({ inside: true, whole: true, oneLine: true, shortened: true, sideways: false });
    }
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
  expect(await page.evaluate(() => jcInfoButton({ k: "link", v: "https://wa.me/971000000000" }).textContent)).toBe("WhatsApp");   // CC-8c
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
    await expect(page.locator("#cmOff")).toHaveText("This section isn't open in your community right now.");
    expect(calls.filter((c) => c.name === "jc_directory_list" || c.name === "jc_info_pages")).toEqual([]);
    expect(calls.some((c) => c.name === "jc_hit_v2" && c.args.p_page === "community")).toBe(false);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("The Community: settings that can't be read are not \"switched off\": Try Again, and nothing asked (RB3-j)", async ({ page }) => {
  let down = true;
  const { calls } = await stubBackend(page, { rpc: Object.assign(communityBackend().rpc, { jc_config_get: () => (down ? raise("NETWORK_X") : ok(withMods({ community: { enabled: true } }))) }) });
  await signIn(page);
  await page.goto("community/");
  await expect(page.locator(".fyfail p")).toHaveText("Commons couldn't be reached. You're still signed in.");
  await expect(page.locator("#view h1")).toHaveText("The Community");
  await expect(page.locator("#cmOff")).toHaveCount(0);
  expect(calls.filter((c) => /jc_directory_list|jc_info_pages/.test(c.name))).toEqual([]);
  down = false;
  await page.locator("#cmRetry").click();
  await expect(page.locator("#view [role=tabpanel]")).toBeVisible();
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
  // RB3-b: the tile's line is short; the approved "Find a home in the community…" wording (#57; Zeeshan 2026-12-20) is in full below
  const card = page.locator('#tiles [data-tile="community"]');
  await expect(card.locator("small")).toHaveText("Homes and directions");
  await expect(page.locator('#explain li[data-x="community"]')).toContainText("Find a home in the community and get directions");
  await expect(page.locator("#hub")).not.toContainText("Find any home");
  await page.locator("#langBtn").click();
  await expect(card.locator("small")).toHaveText("المنازل والاتجاهات");
  await expect(page.locator('#explain li[data-x="community"]')).toContainText("اعثر على منزل في المجتمع واحصل على الاتجاهات");
});

// axe on each tab and an Info page, EN and AR (the a11y spec's rule: no serious or critical issue)
for (const lang of ["en", "ar"]) {
  test(`axe ${lang}: Map, Homes, Info and an Info page`, async ({ page }) => {
    const AxeBuilder = require("./axe").AxeBuilder;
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

// ---------- PN (docs/plans/PN-contract.md rows 1, 2, 5, 7, 9, 16, 17): I Have Their Parcel ----------
const PN = {
  en: { btn: "I Have Their Parcel", title: "Parcel for Villa 10 · Ain Al Maha", says: "They'll see that your home, Villa 12 · Ain Al Maha, has a parcel for them. Your name isn't shared. Your WhatsApp number is shared only if you add it.",
    over: "Could you take it over yourself? Villa 10 is about \u2066420 m\u2069 away.", overNod: "Could you take it over yourself?", dir: "Directions", cant: "I Can't, Alert Them",
    wa: "Your WhatsApp number (optional)", waHelp: "Only that home sees it, so they can message you. It's deleted when they tap Got It or you tap Undo, otherwise after 7 days.",
    badWa: "Add the country code to your WhatsApp number, for example +971 50 123 4567.",
    send: "Send Alert", cancel: "Cancel", sent: "Sent. They'll see it when they open Commons.", undo: "Undo", undone: /^Undone\. The card is gone from their Commons\./,
    limit: /^Your home has sent 5 parcel alerts in 24 hours/, gone: /^We couldn't find that home\./, own: "That's your own home.", off: "The Community isn't switched on here yet.",
    nohome: "Add your home first, so they know where their parcel is.", claim: "Claim My Home" },
  ar: { btn: "لديّ طرد لهم", title: "طرد إلى فيلا 10 · عين المها", says: "سيرون أن في منزلك، فيلا 12 · عين المها، طرداً لهم. لا يُشارَك اسمك، ولا يُشارَك رقم واتساب الخاص بك إلا إذا أضفته.",
    over: "هل يمكنك إيصاله بنفسك؟ يبعد فيلا 10 نحو \u2066420 m\u2069.", overNod: "هل يمكنك إيصاله بنفسك؟", dir: "الاتجاهات", cant: "لا يمكنني، أرسل تنبيهاً",
    wa: "رقم واتساب الخاص بك (اختياري)", waHelp: "لا يراه إلا ذلك المنزل، ليتمكنوا من مراسلتك. ويُحذف عندما يضغطون «حسناً» أو تضغط «تراجع»، وإلا فبعد 7 أيام.",
    badWa: "أضف رمز الدولة إلى رقم واتساب، مثل \u2066+971 50 123 4567\u2069.",
    send: "إرسال التنبيه", cancel: "إلغاء", sent: "أُرسل. سيرونه عندما يفتحون كومنز.", undo: "تراجع", undone: /^تم التراجع\./,
    limit: /^أرسل منزلك 5 تنبيهات طرود/, gone: /^تعذّر العثور على هذا المنزل\./, own: "هذا منزلك أنت.", off: "قسم المجتمع غير مفعّل هنا بعد.",
    nohome: "أضف منزلك أولاً ليعرفوا أين طردهم.", claim: "سجّل منزلي" },
};
const PARCEL_ID = "a1a1a1a1-0000-4000-8000-000000000009";
// the community page with the parcel functions; send / undo: what the server answers (may change between taps)
async function openParcel(page, lang, me, tab) {
  const b = communityBackend({ me });
  const srv = { send: () => ok({ ok: true, id: PARCEL_ID }), undo: () => ok({ ok: true }) };
  const { calls } = await stubBackend(page, { rpc: Object.assign(b.rpc, { jc_parcel_send: () => srv.send(), jc_parcel_undo: () => srv.undo() }) });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await signIn(page);
  await page.goto("community/");
  await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  if (tab) await page.locator("#cmTab_" + tab).click();
  const named = (n) => calls.filter((c) => c.name === n).map((c) => c.args);
  return { srv, sent: () => named("jc_parcel_send"), undone: () => named("jc_parcel_undo") };
}
const pnCard = (page, i) => page.locator(`#cmList li[data-home="${i}"]`);          // CM_HOMES order: 0 = my home, 1 = Villa 10, 4 = Villa 30 (no pin)

for (const lang of ["en", "ar"]) {
  const w = PN[lang];
  test(`parcel: the card's button → the window says what is shared; Cancel sends nothing; Send → Sent + Undo → Undone (${lang})`, async ({ page }) => {
    const s = await openParcel(page, lang, undefined, "homes");
    await expect(page.locator("#cmList li[data-home]")).toHaveCount(12);
    await expect(page.locator("#cmList [data-parcel]")).toHaveCount(11);             // every home but mine, pinned or not
    await expect(pnCard(page, 0).locator("[data-parcel]")).toHaveCount(0);
    await expect(pnCard(page, 4).locator("[data-parcel]")).toHaveText(w.btn);
    const btn = pnCard(page, 1).locator("[data-parcel]"), win = page.locator("#cmParcel");
    await btn.click();
    await expect(win.locator("h2")).toHaveText(w.title);
    await page.locator("#cmParcelCant").click();
    await expect(page.locator("#cmParcelSays")).toHaveText(w.says);
    await expect(page.locator("#cmParcelSays")).toBeFocused();
    await expect(win.locator(".acts button")).toHaveText([w.send, w.cancel]);
    await page.locator("#cmParcelCancel").click();
    await expect(win).toHaveCount(0);
    await expect(btn).toBeFocused();
    expect(s.sent()).toEqual([]);
    await btn.click();
    await page.locator("#cmParcelCant").click();
    await page.locator("#cmParcelSend").click();
    await expect(page.locator("#cmParcelMsg")).toHaveText(w.sent);
    await expect(page.locator("#cmParcelMsg")).toHaveClass(/ok/);
    expect(s.sent()).toEqual([{ p_village: "ain-al-maha", p_type: "villa", p_building: null, p_number: "10", p_whatsapp: null }]);
    s.srv.undo = () => ({ status: 503, body: { message: "upstream unavailable" } });   // a failed Undo says so and can be tried again
    await page.locator("#cmParcelUndo").click();
    await expect(page.locator("#cmParcelMsg")).toHaveClass(/err/);
    s.srv.undo = () => ok({ ok: true });
    await expect(page.locator("#cmParcelUndo")).toHaveText(w.undo);
    await page.locator("#cmParcelUndo").click();
    await expect(page.locator("#cmParcelMsg")).toHaveText(w.undone);
    await expect(page.locator("#cmParcelUndo")).toHaveCount(0);
    expect(s.undone()).toEqual([{ p_id: PARCEL_ID }, { p_id: PARCEL_ID }]);
  });

  test(`parcel: each refusal in plain words (${lang})`, async ({ page }) => {
    const s = await openParcel(page, lang, undefined, "homes");
    for (const [code, text] of [["PARCEL_LIMIT", w.limit], ["NOT_FOUND", w.gone], ["OWN_HOME", w.own], ["MODULE_OFF", w.off]]) {
      s.srv.send = () => raise(code);
      await pnCard(page, 1).locator("[data-parcel]").click();
      await page.locator("#cmParcelCant").click();
      await page.locator("#cmParcelSend").click();
      await expect(page.locator("#cmParcelMsg"), code).toHaveText(text);
      await expect(page.locator("#cmParcel .acts"), code).toHaveCount(0);
      await page.locator("#cmParcelClose").click();
      await expect(page.locator("#cmParcel")).toHaveCount(0);
    }
    s.srv.send = () => raise("NO_HOME");                                             // left the home on another phone
    await pnCard(page, 1).locator("[data-parcel]").click();
    await page.locator("#cmParcelCant").click();
    await page.locator("#cmParcelSend").click();
    await expect(page.locator("#cmParcelNoHome")).toHaveText(w.nohome);
  });

  test(`parcel: no home → the same suggestion, then add one first, with the way there; nothing is sent (${lang})`, async ({ page }) => {
    const s = await openParcel(page, lang, MEMBER_NO_HOME, "homes");
    await expect(page.locator("#cmList [data-parcel]")).toHaveCount(12);
    await pnCard(page, 1).locator("[data-parcel]").click();
    await expect(page.locator("#cmParcelOver")).toHaveText(w.overNod);
    await page.locator("#cmParcelCant").click();
    await expect(page.locator("#cmParcelNoHome")).toHaveText(w.nohome);
    await expect(page.locator("#cmParcelClaim")).toHaveText(w.claim);
    await expect(page.locator("#cmParcelSend")).toHaveCount(0);
    expect(s.sent()).toEqual([]);
    await page.locator("#cmParcelClaim").click();
    await expect(page).toHaveURL(/\/home\/$/);
  });

  test(`parcel: from a map pin, not on my own; the window fits 320 px (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const s = await openParcel(page, lang, undefined, "homes");
    const pop = page.locator(".leaflet-popup");
    await pnCard(page, 0).locator("[data-showmap]").click();
    await expect(pop.locator(".popacts a")).toBeVisible();
    await expect(pop.locator("[data-parcel]")).toHaveCount(0);
    await page.locator("#cmTab_homes").click();
    await pnCard(page, 1).locator("[data-showmap]").click();
    await tapWhenStill(page, pop.locator("[data-parcel]"));
    await expect(page.locator("#cmParcel h2")).toHaveText(w.title);
    const fits = async () => {
      const box = await page.locator("#cmParcel").boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      expect(await page.locator("#cmParcel").evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    };
    await fits();
    await page.locator("#cmParcelCant").click();
    await fits();
    await page.locator("#cmParcelSend").click();
    await expect(page.locator("#cmParcelMsg")).toHaveText(w.sent);
    expect(s.sent()).toHaveLength(1);
  });

  test(`parcel: first "could you take it over": Directions and the distance when known; nothing is sent (${lang})`, async ({ page }) => {
    const s = await openParcel(page, lang, undefined, "homes");
    const acts = page.locator("#cmParcel .acts .btn"), dir = page.locator("#cmParcelDir");
    await pnCard(page, 1).locator("[data-parcel]").click();
    await expect(page.locator("#cmParcelOver")).toHaveText(w.over);
    await expect(acts).toHaveText([w.dir, w.cant]);
    await expect(dir).not.toHaveClass(/ghost/);
    await expect(page.locator("#cmParcelCant")).toHaveClass(/ghost/);
    await expect(dir).toHaveAttribute("target", "_blank");
    await expect(dir).toHaveAttribute("rel", "noopener noreferrer");
    const list = await pnCard(page, 1).locator('a[href*="google.com/maps"]').getAttribute("href");
    await expect(dir).toHaveAttribute("href", list);                                 // the same link as the home's own card
    await page.locator("#cmParcelClose").click();
    await expect(page.locator("#cmParcel")).toHaveCount(0);
    await pnCard(page, 4).locator("[data-parcel]").click();                          // no pin: neither
    await expect(page.locator("#cmParcelOver")).toHaveText(w.overNod);
    await expect(acts).toHaveText([w.cant]);
    expect(s.sent()).toEqual([]);
  });

  test(`parcel: a pin but no known distance → Directions without a distance (${lang})`, async ({ page }) => {
    const s = await openParcel(page, lang, MEMBER_NO_PIN, "homes");
    await pnCard(page, 1).locator("[data-parcel]").click();
    await expect(page.locator("#cmParcelOver")).toHaveText(w.overNod);
    await expect(page.locator("#cmParcel .acts .btn")).toHaveText([w.dir, w.cant]);
    expect(s.sent()).toEqual([]);
  });

  test(`parcel: the optional WhatsApp number: empty at first, a bad one is refused before sending, a good one goes out (${lang})`, async ({ page }) => {
    const s = await openParcel(page, lang, undefined, "homes");
    const wa = page.locator("#cmParcelWa"), msg = page.locator("#cmParcelMsg");
    const open = async () => { await pnCard(page, 1).locator("[data-parcel]").click(); await page.locator("#cmParcelCant").click(); };
    await open();
    await expect(page.getByLabel(w.wa)).toHaveValue("");
    await expect(page.locator("#cmParcelWaHelp")).toHaveText(w.waHelp);
    for (const bad of ["050 123 4567", "+971 050 123 4567", "+0501234567", "call me"]) {
      await wa.fill(bad);
      await page.locator("#cmParcelSend").click();
      await expect(msg, bad).toHaveText(w.badWa);
      await expect(wa, bad).toHaveValue(bad);
      await expect(wa, bad).toBeFocused();
    }
    expect(s.sent()).toEqual([]);
    s.srv.send = () => ({ status: 503, body: { message: "upstream unavailable" } });   // a failed send keeps the number
    await wa.fill("+٩٧١ ٥٠ ١٢٣ ٤٥٦٧");
    await wa.press("Enter");
    await expect(msg).toBeFocused();
    await expect(msg).toHaveClass(/err/);
    await expect(wa).toHaveValue("+٩٧١ ٥٠ ١٢٣ ٤٥٦٧");
    s.srv.send = () => raise("BAD_PHONE");                                            // the server's own refusal reads the same
    await page.locator("#cmParcelSend").click();
    await expect(msg).toHaveText(w.badWa);
    s.srv.send = () => ok({ ok: true, id: PARCEL_ID });
    await page.locator("#cmParcelSend").click();
    await expect(msg).toHaveText(w.sent);
    expect(s.sent().map((a) => a.p_whatsapp)).toEqual(["+971501234567", "+971501234567", "+971501234567"]);
    await page.locator("#cmParcelClose").click();
    await open();
    await expect(wa).toHaveValue("");                                                // typed each time, never remembered
  });
}

test("parcel: the window closed while sending → the answer is said on the page", async ({ page }) => {
  let release;
  const hold = new Promise((r) => (release = r));
  const s = await openParcel(page, "en", undefined, "homes");
  s.srv.send = async () => { await hold; return raise("PARCEL_LIMIT"); };
  await pnCard(page, 1).locator("[data-parcel]").click();
  await page.locator("#cmParcelCant").click();
  await page.locator("#cmParcelSend").click();
  await expect(page.locator("#cmParcelSend")).toBeDisabled();
  await expect(page.locator("#cmParcelCancel")).toBeDisabled();                       // it could no longer cancel anything
  await page.locator("#cmParcelClose").click();
  await expect(page.locator("#cmParcel")).toHaveCount(0);
  release();
  await expect(page.locator("#msg")).toHaveText(PN.en.limit);
});
