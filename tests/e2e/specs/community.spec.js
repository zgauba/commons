// R6b — The Community (Map · Homes · Info). Contract: docs/plans/R6b-contract.md (rows 1–8, 11).
// The server is stubbed as the live R6a functions answer (backends.js, R6 block).
const { test, expect } = require("@playwright/test");
const { stubBackend, askedSince, ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const { signIn, tapWhenStill, communityBackend, CM_PAGES, CM_CONFIG, CM_HERE, CM_PAGE_BUS, CM_PAGE_CONTACTS,
  cmPlace, cmCourt, CM_PLACES, CM_COURTS, CM_PLACES_CONFIG } = require("./backends");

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
// marks one element on the page: a rebuilt one has lost the mark
const mark = (page, sel) => page.locator(sel).evaluate((n) => { n.dataset.same = "1"; });

test("map: pins, popup, directions, no names", async ({ page }) => {
  await open(page);
  await expect(page.locator('[role="tab"]')).toHaveText(["Map", "Homes", "Places", "Info"]);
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
  await expect(foot).toHaveText("Got a parcel for another home? Search its number, then tap Directions, or I Have Their Parcel if you can't take it over. Can't find a home? It may not have joined Commons yet. Only homes are listed, never who lives there.");
  await page.locator("#langBtn").click();
  await expect(foot).toHaveText(/^وصلك طرد لمنزل آخر؟ ابحث برقمه، ثم اضغط «الاتجاهات»، أو «لديّ طرد لهم»/);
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
  await expect(page.locator("#cmOther")).toHaveCount(0);                                      // no places here: nothing said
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

// CMP-b row 9: one search for homes and places, courts and pitches included
test("homes: search goes on in Places, and each tab says what the other has", async ({ page }) => {
  await open(page, { config: CM_PLACES_CONFIG, courts: CM_COURTS, places: CM_PLACES.concat(
    [cmPlace("transport", "bus_stop", 16, { name_en: "Stop 16 (sample)", name_ar: "موقف ١٦ (sample)" })]) }, "homes");
  const names = page.locator("#cmPlList li[data-spot] b"), q = page.locator("#cmQ"), other = page.locator("#cmOther");
  await q.fill("16");
  await expect(page.locator("#cmCount")).toHaveText('2 homes match "16"');
  await expect(other).toHaveText("1 place matches too — See Places");
  await page.locator("#cmOtherGo").click();
  await expect(page.locator("#cmTab_places")).toHaveAttribute("aria-selected", "true");
  await expect(q).toHaveValue("16");
  await expect(names).toHaveText(["Stop 16 (sample)"]);
  await expect(page.locator("#cmCount")).toHaveText('1 place matches "16"');
  await expect(other).toHaveText("2 homes match too — See Homes");
  await q.fill("١٦");                                                                        // Arabic digits, in both
  await expect(names).toHaveText(["Stop 16 (sample)"]);
  await expect(other).toHaveText("2 homes match too — See Homes");
  await expect(q).toBeFocused();
  // tennis (bookable), basketball (walk-on), football (no pin): each by its English and its Arabic name
  for (const [en, arName, full] of [["reed tennis", "تنس القصب", "Reed Tennis (sample)"], ["shell", "سلة الصدف", "Shell Basketball (sample)"], ["tide", "قدم المد", "Tide Football (sample)"]])
    for (const typed of [en, arName]) {
      await q.fill(typed);
      await expect(names).toHaveText([full]);
      await expect(other).toHaveCount(0);                                                      // no home matches
      await page.locator("#cmTab_homes").click();
      await expect(q).toHaveValue(typed);
      await expect(page.locator("#cmNoMatch")).toBeVisible();
      await expect(other).toHaveText("1 place matches too — See Places");                      // the court is counted
      await page.locator("#cmTab_places").click();
    }
  await q.fill("(sample)");                                                                   // 13 places + 3 courts
  await expect(page.locator("#cmCount")).toHaveText('16 places match "(sample)"');
  await expect(page.locator("#cmComing")).toHaveAttribute("open", "");                         // what was found is never behind a closed fold
  await page.locator("#cmTab_homes").click();
  await expect(other).toHaveText("16 places match too — See Places");
  await page.locator("#cmTab_places").click();
  await q.fill("zzz");
  await expect(page.locator("#cmNoMatch")).toHaveText('No place matches "zzz".');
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
  const EMPTY = "Homes show up here once they join Commons, and on the map once they set their pin. Tell your neighbours about Commons so theirs appear too.";   // FRM-a: the member's home is pinned → no button
  await open(page, { homes: [] });
  await expect(page.locator("#cmEmpty")).toHaveText(EMPTY);
  await expect(page.locator("#cmMap")).toHaveCount(0);
  await page.locator("#cmTab_homes").click();
  await expect(page.locator("#cmEmpty")).toHaveText(EMPTY);
  await expect(page.locator("#cmQ")).toHaveCount(0);
  // CMP-b row 7: the Places tab has its own empty line; no chips and no places' credit without places
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlEmpty")).toHaveText("Shops, parks, playgrounds and more show up here once the community team adds them.");
  await expect(page.locator("#cmQ, #cmOsm")).toHaveCount(0);
});

test("empty directory: no homes joined, places still show, on the map and in their tab", async ({ page }) => {
  await open(page, { homes: [], places: CM_PLACES });
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(9);                              // 12, less two coming soon and one without a pin
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(0);
  await expect(page.locator("#cmEmpty")).toContainText("Homes show up here once they join Commons");
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(12);
});

test("no places: the map is as before, whatever was chosen on this phone", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jc_cm_show", JSON.stringify({ homes: false, places: true, coming: false, open: false, off: [] })));
  await open(page);
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);              // no chips to bring them back with
  await expect(page.locator("#cmShow, #cmFiltersBtn")).toHaveCount(0);
  await expect(page.locator("#cmMap")).toHaveAttribute("aria-label", "Map of the homes that joined Commons");
  await page.locator("#cmLabelsBtn").click();
  await expect(page.locator("#cmLabels li")).toHaveCount(1);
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

// CMP-b row 7: one list failing never takes the others with it
test("load error + retry: homes fail, places show; Try Again adds the homes to the same map", async ({ page }) => {
  await open(page, { homesFail: "UNKNOWN", once: true, places: CM_PLACES });
  await expect(page.locator("#cmErr")).toHaveText("Couldn't load homes.");
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(9);
  await expect(page.locator("#cmPlErr, #cmCtErr")).toHaveCount(0);
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(12);
  await page.locator("#cmTab_homes").click();
  await expect(page.locator("#cmErr")).toHaveText("Couldn't load homes.");
  await page.locator("#cmTab_map").click();
  await mark(page, "#cmMap");
  await page.locator("#cmErrRetry").click();
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);
  await expect(page.locator("#cmMap[data-same]")).toHaveCount(1);
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(9);
  await expect(page.locator("#cmErr")).toHaveCount(0);
});

test("load error + retry: places fail, homes show; Try Again brings the places", async ({ page }) => {
  await open(page, { placesFail: "UNKNOWN", placesOnce: true, places: CM_PLACES });
  await expect(page.locator("#cmPlErr")).toHaveText("Couldn't load places.");
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);
  await expect(page.locator("#cmErr")).toHaveCount(0);
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlErr")).toHaveText("Couldn't load places.");
  await expect(page.locator("#cmPlEmpty")).toHaveCount(0);                                     // failed is not empty
  await page.locator("#cmPlErrRetry").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(12);
  await page.locator("#cmTab_map").click();
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(9);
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
  // CMP-b row 3: a place's name and note too; ids and kinds from the server never reach the markup raw
  const places = [cmPlace("shops", '"><b id="vx">', 1, { id: 'x"><b id="vx">', name_en: bad + " place", name_ar: bad + " place", note_en: bad, lat: 24.5312, lng: 54.4312 })];
  const courts = [cmCourt("tennis", 1, { id: 'y"><b id="vx">', name_en: bad + " court", name_ar: bad + " court", location_note: bad, lat: 24.5288, lng: 54.4288 })];
  const { calls } = await open(page, { config: CM_PLACES_CONFIG, homes, pages, places, courts });
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(2);
  for (const [what, books] of [["place", 0], ["court", 1]]) {
    await tapWhenStill(page, page.locator(`#cmMap .leaflet-marker-icon[title*=" ${what} "]`));
    await expect(page.locator(".leaflet-popup")).toHaveCount(1);                              // the one before has faded
    await expect(page.locator(".leaflet-popup .pop > b")).toHaveText(bad + " " + what);
    await expect(page.locator(".leaflet-popup .note")).toContainText("<img src=x");
    await expect(page.locator(".leaflet-popup [data-popopen]")).toHaveCount(books);
    await expect(page.locator("main img:not(.leaflet-tile), #vx")).toHaveCount(0);            // while the popup is there to look at
    // CMP-c: its name in the window's title, and markup typed as the note goes out word for word
    await page.locator(".leaflet-popup [data-report]").click();
    await expect(page.locator("#cmReport h2")).toHaveText("Report Status: \u2068" + bad + " " + what + "\u2069");
    await page.locator('[name="cmRpKind"][value="details"]').check();
    await page.locator("#cmReportNote").fill(bad);
    await page.locator("#cmReportSend").click();
    await expect(page.locator("#cmReportMsg")).toHaveText("Thanks. An organizer will check.");
    expect(calls.filter((c) => c.name === "jc_" + what + "_report").map((c) => c.args.p_note)).toEqual([bad]);
    await expect(page.locator("#cmReport img, #vx")).toHaveCount(0);
    await page.locator("#cmReportClose").click();
  }
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlList li b", { hasText: "<img src=x" })).toHaveCount(2);
  await expect(page.locator("#cmPlList li .note", { hasText: "<img src=x" })).toHaveCount(2);
  await expect(page.locator("#cmPlList [data-showspot]")).toHaveCount(2);
  await expect(page.locator("#cmPlList [data-book]")).toHaveCount(1);
  await expect(page.locator("main img, #vx")).toHaveCount(0);
  await page.locator("#cmTab_map").click();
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

// ---------- CMP-b (docs/plans/CMP-b-contract.md): places and courts on the map, Filters, the Places tab ----------
// typed here from the plan, not read from the app: a pin drawn in another colour fails
const GROUP_RGB = { shops: "rgb(183, 148, 244)", food: "rgb(193, 127, 58)", sport: "rgb(227, 240, 74)", parks: "rgb(155, 226, 45)",
  faith: "rgb(243, 223, 196)", schools: "rgb(240, 127, 208)", marina: "rgb(169, 205, 245)", transport: "rgb(163, 167, 184)" };
const GROUPS = Object.keys(GROUP_RGB);
const GROUP_NAMES = ["Shops & Services", "Food & Drink", "Sport & Fitness", "Parks & Play", "Faith & Community", "Schools & Nurseries", "Marina & Water", "Getting Around"];
const pinOf = (page, name) => page.locator(`#cmMap .leaflet-marker-icon[title^="${name} (sample)"] .pin`);
const placePins = (page) => page.locator("#cmMap .pin.place");
const homePins = (page) => page.locator("#cmMap path.leaflet-interactive");
// jc_place_kinds() as the database has it
function dbKinds() {
  const sql = require("fs").readFileSync(require("path").join(__dirname, "../../../supabase/commons/migrations/20261221130000_cmp_a_places.sql"), "utf8");
  return JSON.parse(sql.match(/function public\.jc_place_kinds\(\)[\s\S]*?select '(\{[\s\S]*?\})'::jsonb/)[1]);
}

test("places on the map: a pin per place, an icon per kind, the database's own groups and kinds, names in both languages", async ({ page }) => {
  const db = dbKinds();
  let n = 0;
  const places = GROUPS.flatMap((g) => db[g].map((k) => cmPlace(g, k, ++n, { name_en: `${g} ${k} (sample)` })));
  await open(page, { places });
  await expect(placePins(page)).toHaveCount(35);
  await expect(homePins(page)).toHaveCount(10);                                                // homes as before
  expect(await homePins(page).evaluateAll((ps) => [...new Set(ps.map((p) => p.getAttribute("fill")))])).toEqual(["#3e9b76"]);
  expect(await page.evaluate(() => Object.fromEntries(JC_PLACE_GROUPS.map((g) => [g.key, g.kinds])))).toEqual(db);
  for (const g of GROUPS) {
    const icons = [];
    for (const k of db[g]) icons.push(await pinOf(page, `${g} ${k}`).locator("path").getAttribute("d"));
    expect(icons.every((d) => d && d !== "undefined" && d.length > 20), g + ": every kind has an icon").toBe(true);
    expect(new Set(icons).size, g + ": no icon twice").toBe(icons.length);
  }
  for (const lang of ["en", "ar"]) {
    const texts = await page.evaluate((l) => JC_PLACE_GROUPS.flatMap((g) => ["cm_g_" + g.key].concat(g.kinds.map((k) => "cm_k_" + k)))
      .map((k) => [k, Object.prototype.hasOwnProperty.call(JC_STRINGS[l], k) ? JC_STRINGS[l][k] : ""]), lang);
    expect(texts.filter(([, v]) => !v).map(([k]) => k), lang).toEqual([]);
    if (lang === "ar") expect(texts.filter(([, v]) => !/[\u0600-\u06ff]/.test(v)).map(([k]) => k)).toEqual([]);
  }
});

for (const look of ["dark", "light"]) {
  test(`places on the map: each group's own colour is painted, open, closed and not confirmed (${look})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("jc_theme", l), look);
    let n = 0;
    await open(page, { places: GROUPS.flatMap((g) => ["open", "closed_now", "unconfirmed", "coming"].map((s) => cmPlace(g, "other", ++n, { name_en: `${g} ${s} (sample)`, status: s }))) });
    expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme") || "dark")).toBe(look);
    await page.locator("#cmShow_coming").click();
    await expect(placePins(page)).toHaveCount(32);
    const seen = {}, grey = new Set();
    for (const g of GROUPS) {
      const css = (s, prop) => pinOf(page, `${g} ${s}`).evaluate((e, p) => getComputedStyle(e)[p], prop);
      seen[g] = [await css("open", "backgroundColor"), await css("closed_now", "backgroundColor"), await css("unconfirmed", "borderTopColor")];
      expect(seen[g], g).toEqual([GROUP_RGB[g], GROUP_RGB[g], GROUP_RGB[g]]);
      expect(await css("unconfirmed", "backgroundColor"), g + ": outlined, not filled").not.toBe(GROUP_RGB[g]);
      grey.add(await css("coming", "borderTopColor"));
      expect(await css("coming", "borderTopStyle")).toBe("dashed");
    }
    expect(new Set(GROUPS.map((g) => seen[g][0])).size).toBe(8);
    expect([...grey]).toEqual(["rgb(154, 147, 132)"]);                                         // coming soon: one grey for all
  });
}

test("places on the map: status by shape and in words, the popup, Map Labels", async ({ page }) => {
  const S = { open: "Open", unconfirmed: "Not confirmed", coming: "Coming soon", closed_now: "Closed for now", burnt_down: "Not confirmed" };
  const places = Object.keys(S).map((s, i) => cmPlace("parks", "playground", i + 1, { name_en: `Play ${s} (sample)`, status: s, note_en: "Swings.\nShade <b>until</b> noon.", lat: 24.528 + i * 0.002, lng: 54.43 }));
  await open(page, { places });
  await page.locator("#cmShow_coming").click();
  await expect(placePins(page)).toHaveCount(5);
  const mark = (s) => pinOf(page, `Play ${s}`).evaluate((e) => { const a = getComputedStyle(e, "::after"); return { q: a.content, turned: a.transform !== "none", line: getComputedStyle(e).borderTopStyle, fill: getComputedStyle(e).backgroundColor }; });
  const FILL = GROUP_RGB.parks;
  expect(await mark("open")).toEqual({ q: "none", turned: false, line: "solid", fill: FILL });
  expect(await mark("unconfirmed")).toMatchObject({ q: '"?"', line: "solid" });
  expect((await mark("unconfirmed")).fill).not.toBe(FILL);
  expect(await mark("burnt_down")).toEqual(await mark("unconfirmed"));                         // unknown: never shown as open
  expect(await mark("closed_now")).toEqual({ q: '""', turned: true, line: "solid", fill: FILL });
  expect(await mark("coming")).toMatchObject({ q: "none", line: "dashed" });
  const pop = page.locator(".leaflet-popup");
  for (const s of Object.keys(S)) {
    await tapWhenStill(page, pinOf(page, `Play ${s}`));
    await expect(pop.locator(".pop > b")).toHaveText(`Play ${s} (sample)`);
    await expect(pop.locator("[data-status]")).toHaveText(S[s]);
    await expect(pop.locator(".meta").first()).toHaveText(/^Playground · ≈ /);
    await expect(pop.locator("[data-dist]")).toHaveText(/^≈ ⁦[\d.]+ k?m⁩ from your home$/);
    await expect(pop.locator(".note")).toHaveText("Swings.\nShade <b>until</b> noon.");
    await expect(pop.locator(".popacts a, .popacts button")).toHaveText(["Directions", "Report Status"]);
    await pop.locator(".leaflet-popup-close-button").click();
    await expect(pop).toHaveCount(0);
  }
  // a long name on a small phone: the popup and its × stay inside the map, in both languages
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ["en", "ar"]) {
    if (lang === "ar") await page.locator("#langBtn").click();
    await page.evaluate(() => { const s = places[0]; s.name_en = s.name_ar = "The Long Mangrove Boardwalk Park and Picnic Gardens (sample)"; showOnMap({ spot: s.key }); });
    await expect.poll(() => page.evaluate(() => {
      const m = document.getElementById("cmMap").getBoundingClientRect(), r = (q) => document.querySelector(q).getBoundingClientRect();
      const x = r(".leaflet-popup-close-button"), w = r(".leaflet-popup-content-wrapper"), b = document.createRange(); b.selectNodeContents(document.querySelector(".pop > b"));
      return [w.left >= m.left && w.right <= m.right && w.top >= m.top, [...b.getClientRects()].every((t) => t.right <= x.left || t.left >= x.right || t.top >= x.bottom || t.bottom <= x.top)];
    }), lang).toEqual([true, true]);
  }
  await page.locator("#langBtn").click();
  // the words on the list as well
  await page.locator("#cmTab_places").click();
  await page.locator("#cmComing > summary").click();
  for (const s of Object.keys(S)) await expect(page.locator("#cmPlList li[data-spot]", { hasText: s === "open" ? "Long Mangrove" : `Play ${s} (` }).locator("[data-status]")).toHaveText(S[s]);
  // row 6: Map Labels: Homes, the four statuses with their shapes, the eight groups with their colours; nothing under the map
  await page.locator("#cmTab_map").click();
  await page.locator("#cmLabelsBtn").click();
  await expect(page.locator("#cmKeyHomes li")).toHaveText(["HomesIts number shows when you zoom in close"]);
  await expect(page.locator("#cmKeyStatus li")).toHaveText(["Open", "Not confirmed", "Coming soon", "Closed for now"]);
  expect(await page.locator("#cmKeyStatus .pin").evaluateAll((ps) => ps.map((p) => p.className.replace("pin place ", "")))).toEqual(["open", "unconfirmed", "coming", "closed_now"]);
  await expect(page.locator("#cmKeyGroups li")).toHaveText(GROUP_NAMES);
  expect(await page.locator("#cmKeyGroups .pin").evaluateAll((ps) => ps.map((p) => getComputedStyle(p).backgroundColor))).toEqual(GROUPS.map((g) => GROUP_RGB[g]));
  await page.locator("#cmLabelsClose").click();
  await expect(page.locator("#view .legend:visible")).toHaveCount(0);
});

test("courts: Bookings' courts and pitches in Sport & Fitness, bookable or walk-on, with a pin or without", async ({ page }) => {
  const kinds = ["tennis", "basketball", "football"];
  const courts = kinds.flatMap((k, i) => [false, true].map((w, j) => cmCourt(k, i * 2 + j + 1, { name_en: `${k} ${w ? "walk" : "book"} (sample)`, walk_on: w })))
    .concat([cmCourt("tennis", 7, { name_en: "nopin book (sample)", lat: null, lng: null }), cmCourt("football", 8, { name_en: "nopin walk (sample)", walk_on: true, lat: null, lng: null }),
      cmCourt("tennis", 9, { name_en: "hidden (sample)", published: false })]);
  // row 11: CMP-c's rows. One for a court (court = its Bookings id) is not drawn; court: null is an ordinary place; again_on is ignored
  const places = [cmPlace("sport", "court", 1, { name_en: "tennis book (sample)", court: courts[0].id, again_on: "2027-01-20" }),
    cmPlace("sport", "pool", 2, { name_en: "Pool (sample)", court: null, again_on: "2027-01-20" })];
  const { calls } = await open(page, { config: CM_PLACES_CONFIG, courts, places });
  await expect(placePins(page)).toHaveCount(7);                                                // six courts and the pool
  const icons = [];
  for (const k of kinds) for (const w of ["book", "walk"]) {
    const pin = pinOf(page, `${k} ${w}`);
    await expect(pin).toHaveCount(1);
    expect(await pin.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(GROUP_RGB.sport);
    if (w === "book") icons.push(await pin.locator("path").getAttribute("d"));
    await tapWhenStill(page, pin);
    const pop = page.locator(".leaflet-popup");
    await expect(pop.locator("[data-kind]")).toHaveText(new RegExp("^" + { tennis: "Tennis", basketball: "Basketball", football: "Football" }[k] + "( · ≈ .*)?$"));
    await expect(pop.locator("[data-status]")).toHaveText("Open");
    await expect(pop.locator(".popacts a, .popacts button")).toHaveText((w === "book" ? ["Book This Court", "Directions"] : ["Directions"]).concat("Report Status"));
    await expect(pop.locator("[data-walkon]")).toHaveText(w === "walk" ? ["Walk-on: no booking needed."] : []);
    await pop.locator(".leaflet-popup-close-button").click();
    await expect(pop).toHaveCount(0);
  }
  expect(new Set(icons).size).toBe(3);                                                          // each sport its own
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlList h2")).toHaveText(["Sport & Fitness · 9"]);
  const card = (n) => page.locator("#cmPlList li[data-spot]", { hasText: n + " (sample)" });
  await expect(card("hidden")).toHaveCount(0);
  await expect(card("tennis book")).toHaveCount(1);
  for (const k of kinds) {
    await expect(card(k + " book").locator(".acts > *")).toHaveText(["Directions", "Show on Map", "Book This Court", "Report Status"]);
    await expect(card(k + " walk").locator(".acts > *")).toHaveText(["Directions", "Show on Map", "Report Status"]);
    await expect(card(k + " walk").locator("[data-walkon]")).toHaveText("Walk-on: no booking needed.");
  }
  await expect(card("nopin book").locator("[data-nopin]")).toHaveText("No pin yet");
  await expect(card("nopin book").locator(".acts > *")).toHaveText(["Book This Court", "Report Status"]);
  await expect(card("nopin walk").locator("[data-nopin]")).toHaveText("No pin yet");
  await expect(card("nopin walk").locator("[data-walkon]")).toHaveCount(1);
  await expect(card("nopin walk").locator(".acts > *")).toHaveText(["Report Status"]);
  expect(calls.filter((c) => c.name === "jc_facilities_list")).toHaveLength(1);
  // the button opens the court's own page in Bookings, from the list and from the map
  await card("nopin book").locator("[data-book]").click();
  await expect(page).toHaveURL(new RegExp("/bookings/\\?court=" + courts[6].id + "$"));
  await page.goto("community/");
  await tapWhenStill(page, pinOf(page, "football book"));
  await page.locator(".leaflet-popup [data-popopen]").click();
  await expect(page).toHaveURL(new RegExp("/bookings/\\?court=" + courts[4].id + "$"));
});

test("courts: Bookings off → none, and nothing said; a list that fails has its own line and Try Again", async ({ page }) => {
  const { calls } = await open(page, { config: CM_CONFIG, courts: CM_COURTS, places: CM_PLACES });
  await expect(placePins(page)).toHaveCount(9);
  await expect(page.locator("#cmLines .notice")).toHaveCount(0);
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(12);
  await expect(page.locator("#view .notice")).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_facilities_list")).toEqual([]);

  await open(page, { config: CM_PLACES_CONFIG, courts: CM_COURTS, courtsFail: "UNKNOWN", courtsOnce: true, places: CM_PLACES }, null, true);
  await expect(page.locator("#cmCtErr")).toHaveText("Couldn't load courts.");
  await expect(placePins(page)).toHaveCount(9);
  await expect(homePins(page)).toHaveCount(10);
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmCtErr")).toHaveText("Couldn't load courts.");
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(12);
  await page.locator("#cmCtErrRetry").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(15);
  await expect(page.locator("#cmCtErr")).toHaveCount(0);
  await page.locator("#cmTab_map").click();
  await expect(placePins(page)).toHaveCount(11);                                               // the tennis and the basketball court have pins
});

test("filters: chips, groups, Open Only, Reset; kept after a reload, a damaged value starts again", async ({ page }) => {
  const opts = { config: CM_PLACES_CONFIG, places: CM_PLACES, courts: CM_COURTS };
  await open(page, opts);
  const chip = (k) => page.locator("#cmShow_" + k), btn = page.locator("#cmFiltersBtn"), count = (h, p) => Promise.all([expect(homePins(page)).toHaveCount(h), expect(placePins(page)).toHaveCount(p)]);
  await expect(page.locator("#cmShow button")).toHaveText(["Homes", "Places", "Coming Soon"]);
  const pressed = async (...want) => { for (const [i, k] of ["homes", "places", "coming"].entries()) await expect(chip(k)).toHaveAttribute("aria-pressed", String(want[i])); };
  await pressed(true, true, false);
  await expect(btn).toHaveText("Filters");
  await count(10, 11);                                                                         // nine places and two courts with a pin
  await chip("coming").click(); await count(10, 12);
  await expect(chip("coming")).toBeFocused();
  await chip("homes").click(); await count(0, 12);
  await chip("places").click(); await count(0, 1);                                             // Coming Soon on its own
  await chip("places").click(); await chip("homes").click(); await chip("coming").click(); await count(10, 11);

  await btn.click();
  const box = page.locator("#cmFilters"), group = (g) => box.locator(`[data-group="${g}"]`);
  await expect(box.locator("h2")).toHaveText("Filters");
  await expect(box.locator("label:has([data-group]) > span:nth-of-type(2)")).toHaveText(GROUP_NAMES);
  expect(await box.locator("[data-count]").allTextContents()).toEqual(["2", "1", "3", "2", "1", "0", "1", "1"]);   // sport: the gym and two courts
  expect(await box.locator("label .pin").evaluateAll((ps) => ps.map((p) => getComputedStyle(p).backgroundColor))).toEqual(GROUPS.map((g) => GROUP_RGB[g]));
  await expect(box.locator("label .pin path")).toHaveCount(8);
  for (const g of GROUPS) await expect(group(g)).toBeChecked();
  await group("sport").click(); await count(10, 8);                                            // the courts go with their group
  await group("shops").click(); await count(10, 6);
  await box.locator("#cmFiltersShow").click();
  await expect(box).toBeHidden();
  await expect(btn).toHaveText("Filters · 2 Off");
  await expect(btn).toBeFocused();
  await btn.click();
  await expect(group("sport")).not.toBeChecked();
  await box.locator("#cmOpenOnly").click(); await count(10, 4);                                // not the café (closed) and the park (not confirmed)
  expect(await box.locator("[data-count]").allTextContents()).toEqual(["1", "0", "3", "1", "1", "0", "1", "1"]);
  await box.locator("#cmFiltersClose").click();
  await chip("coming").click(); await count(10, 4);                                            // Open Only leaves coming soon out
  await expect(btn).toHaveText("Filters · 2 Off · Open Only");

  await page.reload();
  await count(10, 4);
  await pressed(true, true, true);
  await expect(btn).toHaveText("Filters · 2 Off · Open Only");
  // Show on Map brings a pin the filters hide; the choices stay as they were
  await page.locator("#cmTab_places").click();
  await page.locator("#cmPlList li[data-spot]", { hasText: "Lagoon Gym" }).locator("[data-showspot]").click();
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("Lagoon Gym (sample)");
  await expect(btn).toHaveText("Filters · 2 Off · Open Only");
  await btn.click();
  await box.locator("#cmFiltersReset").click(); await count(10, 12);
  for (const g of GROUPS) await expect(group(g)).toBeChecked();
  await expect(box.locator("#cmOpenOnly")).not.toBeChecked();
  await box.locator("#cmFiltersClose").click();
  await expect(btn).toHaveText("Filters");

  for (const bad of ["{", "null", '{"homes":false}', '{"homes":false,"places":true,"coming":false,"open":false,"off":["nowhere"]}', '{"homes":"no","places":true,"coming":true,"open":false,"off":[]}']) {
    await page.evaluate((v) => localStorage.setItem("jc_cm_show", v), bad);
    await page.reload();
    await count(10, 11);
    await pressed(true, true, false);
  }
});

test("places tab: groups nearest first, words for each status, no pin last, Coming Soon closed at first", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5325, longitude: 54.4275 });                     // beside the courts
  await open(page, { config: CM_PLACES_CONFIG, places: CM_PLACES, courts: CM_COURTS }, "places");
  await expect(page.locator('[role="tab"]')).toHaveText(["Map", "Homes", "Places", "Info"]);
  const heads = page.locator("#cmPlList h2"), names = (g) => page.locator(`#cmPlList h2[data-group="${g}"] + ul li b`);
  await expect(heads).toHaveCount(7);                                                          // the only school is coming soon
  await expect(heads.first()).toHaveText("Parks & Play · 2");                                  // the playground is next to the member's home
  await expect(page.locator("#sortHome")).toHaveAttribute("aria-pressed", "true");
  await expect(names("parks")).toHaveText(["Dune Playground (sample)", /^The Long Mangrove/]);
  // sport: a tennis court, a walk-on basketball court, a football pitch without a pin, with the gym
  await expect(page.locator('#cmPlList h2[data-group="sport"]')).toHaveText("Sport & Fitness · 4");
  await expect(names("sport").last()).toHaveText("Tide Football (sample)");
  const sport = page.locator('#cmPlList h2[data-group="sport"] + ul li');
  await expect(sport.locator("[data-status]")).toHaveText(["Open", "Open", "Open", "Open"]);
  await expect(sport.last().locator("[data-nopin]")).toHaveText("No pin yet");
  await expect(sport.last().locator("[data-showspot]")).toHaveCount(0);
  await expect(page.locator("#cmPlList li", { hasText: "Shell Basketball" }).locator("[data-walkon]")).toHaveCount(1);
  await expect(names("transport")).toHaveText(["Bus Stop 1 (sample)", "Old Parking (sample)"]);   // no pin: last
  for (const [n, w] of [["Corner Market", "Open"], ["Garden Pharmacy", "Not confirmed"], ["Harbour Café", "Closed for now"]])
    await expect(page.locator("#cmPlList li", { hasText: n }).locator("[data-status]")).toHaveText(w);
  // coming soon: folded away, whatever the map's chip says
  const fold = page.locator("#cmComing");
  await expect(fold.locator("summary")).toHaveText("Coming Soon (2)");
  await expect(fold).not.toHaveAttribute("open", "");
  await expect(fold.locator("li").first()).toBeHidden();
  await fold.locator("summary").click();
  await expect(fold.locator("li b")).toHaveText(["Little Reeds Nursery (sample)", "Palm Kitchen (sample)"]);
  await expect(fold.locator("li").last().locator("[data-nopin]")).toHaveText("No pin yet");
  // Nearest Me: beside the courts
  await page.locator("#sortHere").click();
  await expect(heads.first()).toHaveText("Sport & Fitness · 4");
  await expect(names("sport").first()).toHaveText("Reed Tennis (sample)");
  await expect(names("sport").last()).toHaveText("Tide Football (sample)");
  await expect(fold).toHaveAttribute("open", "");                                              // stays as it was left
  // Show on Map; one without a pin is not on it
  await page.locator("#cmPlList li", { hasText: "East Mosque" }).locator("[data-showspot]").click();
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("East Mosque (sample)");
  await expect(pinOf(page, "Old Parking")).toHaveCount(0);
  await expect(pinOf(page, "Tide Football")).toHaveCount(0);
});

test("places tab: no home pin → by name, and says why; Arabic names in Arabic", async ({ page }) => {
  await open(page, { me: MEMBER_NO_PIN, places: CM_PLACES }, "places");
  await expect(page.locator("#sortHome")).toBeDisabled();
  await expect(page.locator("#cmPlSorted")).toHaveText("Sorted by: name. Pin your home on My Home to see the nearest first.");
  await expect(page.locator("#cmPlList h2")).toHaveText(["Shops & Services · 2", "Food & Drink · 1", "Sport & Fitness · 1", "Parks & Play · 2", "Faith & Community · 1", "Marina & Water · 1", "Getting Around · 2"]);
  await page.locator("#langBtn").click();
  await expect(page.locator("#cmPlList li b").first()).toHaveText("سوق الزاوية (sample)");
  await expect(page.locator("#cmPlList li", { hasText: "Old Parking" })).toHaveCount(1);       // no Arabic name: the English one
});

test("homes switched off: no Homes tab, chip, pins or parcel button, and the homes are never asked for", async ({ page }) => {
  const config = Object.assign({}, CM_PLACES_CONFIG, { modules: Object.assign({}, CM_PLACES_CONFIG.modules, { community: { enabled: true, homes: false } }) });
  const { calls } = await open(page, { config, places: CM_PLACES, courts: CM_COURTS });
  await expect(placePins(page)).toHaveCount(11);
  await expect(page.locator('[role="tab"]')).toHaveText(["Map", "Places", "Info"]);
  await expect(page.locator("#cmShow button")).toHaveText(["Places", "Coming Soon"]);
  await expect(homePins(page)).toHaveCount(0);
  await expect(page.locator("#cmMapNote")).toHaveText("Shops, parks, courts and more around the community. Tap a pin for details and directions.");
  await page.locator("#cmLabelsBtn").click();
  await expect(page.locator("#cmKeyStatus li")).toHaveCount(4);
  await expect(page.locator("#cmKeyHomes")).toHaveCount(0);
  await page.locator("#cmLabelsClose").click();
  await tapWhenStill(page, pinOf(page, "Dune Playground"));
  await expect(page.locator(".leaflet-popup")).toBeVisible();
  await expect(page.locator("[data-parcel]")).toHaveCount(0);
  await page.locator("#cmTab_places").click();
  await page.locator("#cmQ").fill("1");
  await expect(page.locator("#cmOther, [data-parcel]")).toHaveCount(0);
  await page.locator("#cmTab_info").click();
  await expect(page.locator("#cmInfo")).toBeVisible();
  expect(calls.filter((c) => c.name === "jc_directory_list")).toEqual([]);

  // and with no places yet: the places' empty line, not the homes'
  await open(page, { config, homes: [], courts: [] }, null, true);
  await expect(page.locator("#cmPlEmpty")).toBeVisible();
  await expect(page.locator("#cmEmpty, #cmMap")).toHaveCount(0);

  // places listed, none with a pin: the line says so and leads to them
  await open(page, { config, places: CM_PLACES.filter((p) => p.lat === null), courts: [] }, null, true);
  await expect(page.locator("#cmNoSpotPin")).toHaveText("No place has a pin yet — See Places");
  await expect(page.locator("#cmPlEmpty, #cmMap")).toHaveCount(0);
  await page.locator("#langBtn").click();
  await expect(page.locator("#cmNoSpotPin")).toHaveText("لم يحدد موقع أي مكان بعد — عرض الأماكن");
  await page.locator("#cmSeePlaces").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(2);
});

// the courts answer only when the test lets them
async function openHeld(page, tab) {
  let release;
  const gate = new Promise((r) => { release = r; });
  const b = communityBackend({ config: CM_PLACES_CONFIG, places: CM_PLACES, courts: CM_COURTS });
  await stubBackend(page, { rpc: Object.assign({}, b.rpc, { jc_facilities_list: async (a, c) => { await gate; return b.rpc.jc_facilities_list(a, c); } }) });
  await signIn(page);
  await page.goto("community/");
  await page.locator("#cmTab_" + tab).click();
  return release;
}

test("a list that arrives late adds its pins: the open popup, the place on the map and the zoom stay", async ({ page }) => {
  const release = await openHeld(page, "map");
  await expect(homePins(page)).toHaveCount(10);
  await expect(placePins(page)).toHaveCount(9);
  await mark(page, "#cmMap");
  await tapWhenStill(page, pinOf(page, "Dune Playground"));
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("Dune Playground (sample)");
  const view = () => page.evaluate(() => [map.getCenter().lat, map.getCenter().lng, map.getZoom()]);
  let last = null;                                                                            // Leaflet pans to fit the popup: let that end first
  await expect.poll(async () => { const v = String(await view()), still = v === last; last = v; return still; }, { intervals: [250] }).toBe(true);
  await page.evaluate(() => map.panBy([40, 30], { animate: false }));
  const before = await view();
  expect(String(before)).not.toBe(last);
  release();
  await expect(placePins(page)).toHaveCount(11);
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("Dune Playground (sample)");
  expect(await view()).toEqual(before);
  await expect(page.locator("#cmMap[data-same]")).toHaveCount(1);
});

test("a list that arrives late while Filters is open: the counts follow; the window, its focus and a choice made in it stay", async ({ page }) => {
  const release = await openHeld(page, "map");
  await expect(placePins(page)).toHaveCount(9);
  await page.locator("#cmFiltersBtn").click();
  const count = page.locator('#cmFilters [data-count="sport"]'), food = page.locator('#cmFilters [data-group="food"]');
  await expect(count).toHaveText("1");                                                        // the gym
  await food.press("Space");                                                                  // a click doesn't focus a checkbox in every browser
  await mark(page, '#cmFilters [data-group="food"]');
  release();
  await expect(count).toHaveText("3");                                                        // and the two courts with a pin
  await expect(page.locator('#cmFilters [data-group="food"][data-same]')).toBeFocused();
  await expect(food).not.toBeChecked();
  await expect(page.locator("#cmFilters")).toBeVisible();
  await expect(placePins(page)).toHaveCount(10);                                              // 9 + 2 courts, less the café
});

test("a list that arrives late on Places: working until then, never \"No place matches\"; the box being typed in stays", async ({ page }) => {
  const release = await openHeld(page, "places");
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(12);
  await expect(page.locator("#cmPlList > .help")).toHaveText("One moment…");
  await mark(page, "#cmQ");
  await page.locator("#cmQ").fill("Reed Tennis");
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(0);
  await expect(page.locator("#cmPlList")).toHaveText("One moment…");
  release();
  await expect(page.locator("#cmPlList li b")).toHaveText("Reed Tennis (sample)");
  await expect(page.locator("#cmQ[data-same]")).toBeFocused();
  await expect(page.locator("#cmQ")).toHaveValue("Reed Tennis");
  await expect(page.locator("#cmPlList")).not.toContainText("One moment…");
  await page.locator("#cmQ").fill("zzz");
  await expect(page.locator("#cmNoMatch")).toHaveText('No place matches "zzz".');
});

test("Find Me: the dot is drawn over a place pin, and the pin under it still opens", async ({ page, context }) => {
  const spot = CM_PLACES.find((p) => p.name_en.startsWith("Dune Playground"));
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: spot.lat, longitude: spot.lng });
  await open(page, { places: CM_PLACES });
  await expect(placePins(page)).toHaveCount(9);
  await page.locator("#locateBtn").click();
  const dot = page.locator(".leaflet-cmMe-pane path");
  await expect(dot).toHaveCount(1);
  const z = await page.evaluate(() => ["cmMe", "markerPane", "tooltipPane", "popupPane"].map((k) => Number(getComputedStyle(map.getPane(k)).zIndex)));
  expect(z[0]).toBeGreaterThan(z[1]);
  expect(z[0]).toBeLessThan(Math.min(z[2], z[3]));
  await tapWhenStill(page, dot);                                                             // the map has come to rest; this one opens nothing
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  const b = await dot.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);                              // a real tap, on the dot
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("Dune Playground (sample)");
});

// ---------- CMP-c (docs/plans/CMP-c-contract.md rows 9 to 15): Report Status, Drop a Pin, a court's status ----------
const RP_PLACES = ["open", "unconfirmed", "coming", "closed_now"].map((st, i) => cmPlace("parks", "park", i + 1, { name_en: `Park ${st} (sample)`, name_ar: `حديقة ${st} (sample)`, status: st, lat: 24.527 + i * 0.002, lng: 54.43 }))
  .concat(cmPlace("shops", "shop", 9, { name_en: "Nopin Shop (sample)", lat: null, lng: null }));
const rpCard = (page, name) => page.locator("#cmPlList li[data-spot]", { hasText: name });
const rpKind = (page, k) => page.locator(`#cmReport [name="cmRpKind"][value="${k}"]`);
const rpMsg = (page) => page.locator("#cmReportMsg");
const rpSent = (calls) => calls.filter((c) => /^jc_(place|court)_report$/.test(c.name));
// the pin step's map, 80 px to the right (one arrow key), once it has come to rest
async function rpNudge(page) {
  await page.locator("#cmReportMap").focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => page.locator("#cmReportMap .leaflet-map-pane").evaluate((n) => Math.round(new DOMMatrix(getComputedStyle(n).transform).m41))).toBe(-80);
}
const refuse = (code, details = null) => ({ status: 400, body: { code: "P0001", message: code, details, hint: null } });
async function rpOpen(page, opts, tab = "places") {
  const s = await open(page, Object.assign({ config: CM_PLACES_CONFIG, places: RP_PLACES, courts: CM_COURTS }, opts), tab);
  if (tab === "places") await page.locator("#cmComing > summary").click();
  return s;
}

test("report status: on every place and court, on the map and in the list; which choices each has; nothing chosen, nothing sent", async ({ page }) => {
  const { calls } = await rpOpen(page);
  const ALL = ["open", "not_open", "temp_closed", "closed_good", "never", "details", "pin"], NOT_OPEN = ALL.filter((k) => k !== "not_open");
  const NAMES_OF = { open: "It's Open", not_open: "Not Open Yet", temp_closed: "Temporarily Closed", closed_good: "Closed for Good", never: "Never Opened, or Isn't Here", details: "Wrong Details", pin: "Pin in the Wrong Spot" };
  const win = page.locator("#cmReport"), rows = [["Park open", ALL], ["Park unconfirmed", NOT_OPEN], ["Park coming", NOT_OPEN], ["Park closed_now", NOT_OPEN], ["Nopin Shop", ALL],
    ["Reed Tennis", ALL], ["Shell Basketball", ALL], ["Tide Football", ALL]];
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(rows.length);
  for (const [name, kinds] of rows) {
    const card = rpCard(page, name), nopin = /Nopin|Football/.test(name);
    await expect(card.locator("[data-report]")).toHaveText(nopin ? ["Drop a Pin", "Report Status"] : ["Report Status"]);
    await expect(card.locator(".cmask")).toHaveCount(nopin ? 1 : 0);
    const btn = card.locator(".acts [data-report]");
    await btn.click();
    await expect(win.locator("h2")).toHaveText(`Report Status: ⁨${name} (sample)⁩`);
    expect(await win.locator("[name=cmRpKind]").evaluateAll((n) => n.map((x) => x.value)), name).toEqual(kinds);
    expect(await win.locator("label.check > span").evaluateAll((n) => n.map((x) => x.firstChild.data)), name).toEqual(kinds.map((k) => (k === "pin" && nopin ? "Drop a Pin" : NAMES_OF[k])));
    expect(await win.locator("label.check small").evaluateAll((n) => n.every((x) => x.textContent.trim().length > 10))).toBe(true);
    await expect(win.locator("[name=cmRpKind]:checked")).toHaveCount(0);
    await page.locator("#cmReportSend").click();
    await expect(rpMsg(page)).toHaveText("Choose an answer first.");
    await page.locator("#cmReportOther").click();
    await expect(win).toHaveCount(0);
    await expect(btn).toBeFocused();
  }
  await page.locator("#cmTab_map").click();
  await page.locator("#cmShow_coming").click();
  for (const [name] of rows.filter(([n]) => !/Nopin|Football/.test(n))) {
    await tapWhenStill(page, pinOf(page, name));
    await expect(page.locator(".leaflet-popup .pop > b")).toHaveText(name + " (sample)");
    await page.locator(".leaflet-popup [data-report]").click();
    await expect(win.locator("h2")).toContainText(name);
    await page.keyboard.press("Escape");
    await expect(win).toHaveCount(0);
    await expect(page.locator(".leaflet-popup [data-report]")).toBeFocused();
    await page.locator(".leaflet-popup-close-button").click();
    await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  }
  expect(rpSent(calls)).toEqual([]);
});

test("report status: each choice sends what it says, for a place and for a court; a pin goes through the picker and moves nothing", async ({ page }) => {
  const { calls } = await rpOpen(page);
  const row = (name) => (name === "Reed Tennis" ? ["jc_court_report", { p_facility: CM_COURTS[0].id }] : ["jc_place_report", { p_place: RP_PLACES[0].id }]);
  for (const name of ["Park open", "Reed Tennis"]) for (const kind of ["open", "not_open", "temp_closed", "closed_good", "never", "details", "pin"]) {
    const [fn, id] = row(name), before = calls.length;
    await rpCard(page, name).locator(".acts [data-report]").click();
    await rpKind(page, kind).check();
    await expect(page.locator("#cmReportNote")).toBeVisible({ visible: kind === "details" });
    if (kind === "details") {
      await expect(page.locator("#cmReportNote")).toHaveAttribute("maxlength", "200");
      await page.locator("#cmReportNote").fill("  \u200fOpens at 8 now (sample) ");
    }
    if (kind === "pin") {
      await expect(page.locator("#cmReportSend")).toHaveText("Choose the Spot");
      await page.locator("#cmReportSend").click();
      expect(rpSent(calls.slice(before))).toEqual([]);                                        // only the map so far
      await expect(page.locator("#cmReportFirst")).toHaveText("An organizer checks it first. The pin stays where it is until then.");
      await expect(page.locator("#cmReportMap .leaflet-map-pane")).toBeAttached();
      await expect(page.locator("#layerBtn, #locateBtn, #cmRpLayer, #cmRpLocate")).toHaveCount(2);   // the list has no map: the picker's own two
      await page.locator("#cmReportSend").click();
      await expect(rpMsg(page)).toHaveText("Move the map to the right spot first, then send.");
      await expect(rpMsg(page)).toBeFocused();
      expect(rpSent(calls.slice(before))).toEqual([]);
      await rpNudge(page);
      await expect(rpMsg(page)).toBeHidden();
    }
    await page.locator("#cmReportSend").click();
    await expect(rpMsg(page)).toHaveText(/^Thanks\. /);
    const [c, ...more] = rpSent(calls.slice(before));
    expect(more).toEqual([]);
    expect(c.name).toBe(fn);
    const { p_lat, p_lng, ...rest } = c.args;
    expect(rest, kind).toEqual(Object.assign({}, id, { p_kind: kind, p_note: kind === "details" ? "Opens at 8 now (sample)" : null }));
    const at = name === "Park open" ? RP_PLACES[0] : CM_COURTS[0];
    if (kind === "pin") { expect(p_lat).toBeCloseTo(at.lat, 4); expect(p_lng).toBeCloseTo(at.lng + 80 * 360 / (256 * 2 ** 18), 4); }
    else expect([p_lat, p_lng]).toEqual([null, null]);
    await page.locator("#cmReportClose").click();
  }
  await page.evaluate(() => { const was = jcPinPicker; window.jcPinPicker = function () { return (window.picker = was.apply(this, arguments)); }; });
  // no pin: "Know where it is?" goes straight to the picker, on a place and on a court; an organizer first, so still no pin
  for (const [name, fn] of [["Nopin Shop", "jc_place_report"], ["Tide Football", "jc_court_report"]]) {
    const before = calls.length, card = rpCard(page, name);
    await expect(card.locator(".cmask .meta")).toHaveText("Know where it is?");
    await card.locator("[data-pin]").click();
    await expect(page.locator("#cmReport h2")).toHaveText(`Drop a Pin: ⁨${name} (sample)⁩`);
    await expect(page.locator("#cmReportFirst")).toHaveText("An organizer checks it first. The pin appears after that.");
    await page.locator("#cmReportSend").click();
    await expect(rpMsg(page)).toHaveText("Move the map to the right spot first, then send.");
    await page.evaluate(() => { window.pickedAt = picker.getCenter(); });
    for (const how of ["wheel", "double tap", "pinch"]) {                                        // zooming chooses nothing, wherever the finger is
      const was = await page.evaluate(() => picker.getZoom());
      await page.evaluate((how) => {
        const box = document.getElementById("cmReportMap"), b = box.getBoundingClientRect(), at = { clientX: b.left + 50, clientY: b.top + 90, bubbles: true, cancelable: true };
        const touch = (type, gap) => box.dispatchEvent(Object.assign(new Event(type, at), { touches: gap ? [0, gap].map((d) => ({ clientX: at.clientX + d, clientY: at.clientY, target: box })) : [] }));
        if (how === "wheel") box.dispatchEvent(new WheelEvent("wheel", Object.assign({ deltaY: 240 }, at)));
        else if (how === "double tap") box.dispatchEvent(new MouseEvent("dblclick", at));
        else { touch("touchstart", 40); touch("touchmove", 100); requestAnimationFrame(() => touch("touchend")); }
      }, how);
      await expect.poll(() => page.evaluate(() => picker.getZoom()), how).not.toBe(was);
      await expect.poll(() => page.evaluate(() => Number.isInteger(picker.getZoom()) && !picker._animatingZoom), how).toBe(true);
      expect(await page.evaluate(() => picker.project(picker.getCenter()).distanceTo(picker.project(window.pickedAt))), how + " keeps the spot").toBeLessThan(2);
      await page.locator("#cmReportSend").click();
      await expect(rpMsg(page), how).toHaveText("Move the map to the right spot first, then send.");
    }
    if (name === "Nopin Shop") await rpNudge(page);
    else {                                                                                       // Find Me chooses a spot as well
      await page.context().grantPermissions(["geolocation"]);
      await page.context().setGeolocation({ latitude: 24.5301, longitude: 54.4312 });
      await page.locator("#cmRpLocate").click();
      await expect(rpMsg(page)).toBeHidden();
    }
    await page.locator("#cmReportSend").click();
    await expect(rpMsg(page)).toHaveText("Thanks. An organizer will check the spot. The map stays as it is until then.");
    const [c] = rpSent(calls.slice(before));
    expect([c.name, c.args.p_kind, typeof c.args.p_lat, typeof c.args.p_lng]).toEqual([fn, "pin", "number", "number"]);
    await page.locator("#cmReportClose").click();
    await expect(card.locator("[data-nopin]")).toBeVisible();
    await expect(card.locator("[data-pin]")).toBeFocused();                                    // the button it came from, though the card was drawn again
  }
  await page.locator("#cmTab_map").click();
  await expect(placePins(page)).toHaveCount(5);                                                // three parks and two courts: Coming Soon is off, nothing new
  // the pin step over the big map: every button's id is there once, and the picker's Street changes the picker
  await tapWhenStill(page, pinOf(page, "Park open"));
  await page.locator(".leaflet-popup [data-report]").click();
  await rpKind(page, "pin").check();
  await page.locator("#cmReportSend").click();
  await expect(page.locator("#cmReportMap .leaflet-map-pane")).toBeAttached();
  expect(await page.evaluate(() => [...document.querySelectorAll("[id]")].map((n) => n.id).filter((id, i, all) => all.indexOf(id) !== i))).toEqual([]);
  await page.locator("#cmRpLayer").click();
  await expect(page.locator("#cmRpLayer")).toHaveText("Satellite");
  await expect(page.locator("#layerBtn")).toHaveText("Street");
});

test("report status: what the answer did, in words; the card, the pin and the popup follow at once", async ({ page }) => {
  const { st } = await rpOpen(page);
  const D = "2026-12-20", MORE = { open: { open_count: 1, open_last: D }, temp_closed: { closed_count: 1, closed_last: D }, not_open: { notopen_count: 1, notopen_last: D } };
  const TWO = { open: { open_count: 2, open_last: D }, temp_closed: { closed_count: 2, closed_last: D }, not_open: { notopen_count: 2, notopen_last: D } };
  const cases = [
    ["Park unconfirmed", "open", "counted", MORE.open, "Thanks. When one more home says so, it shows as Open.", "Not confirmed", ["1 home says it's open · 20 Dec"]],
    ["Park unconfirmed", "open", "opened", { status: "open", ...TWO.open }, "Thanks. It now shows as Open.", "Open", ["2 homes say it's open · 20 Dec"]],
    ["Park unconfirmed", "temp_closed", "counted", MORE.temp_closed, "Thanks. When one more home says so, it shows as Closed for now.", "Not confirmed", ["1 home says it's temporarily closed · 20 Dec"]],
    ["Park open", "open", "checked", MORE.open, "Thanks. It already shows as Open, and now it's marked as checked.", "Open", ["1 home says it's open · 20 Dec"]],
    ["Park open", "temp_closed", "closed", { status: "closed_now", ...TWO.temp_closed }, "Thanks. It now shows as Closed for now, and an organizer will check.", "Closed for now", ["2 homes say it's temporarily closed · 20 Dec"]],
    ["Park open", "not_open", "counted", MORE.not_open, "Thanks. When one more home says so, it shows as Not confirmed.", "Open", ["1 home says it's not open yet · 20 Dec"]],
    ["Park open", "not_open", "unconfirmed", { status: "unconfirmed", ...TWO.not_open }, "Thanks. It now shows as Not confirmed, and an organizer will check.", "Not confirmed", ["2 homes say it's not open yet · 20 Dec"]],
    // somebody else changed it since the page was loaded
    ["Park open", "not_open", "counted", { status: "unconfirmed", ...MORE.not_open }, "Thanks. It already shows as Not confirmed, and your answer is counted.", "Not confirmed", ["1 home says it's not open yet · 20 Dec"]],
    ["Park open", "not_open", "counted", { status: "closed_now", ...MORE.not_open }, "Thanks. Your answer is counted.", "Closed for now", ["1 home says it's not open yet · 20 Dec"]],
    ["Park closed_now", "temp_closed", "counted", MORE.temp_closed, "Thanks. It already shows as Closed for now, and your answer is counted.", "Closed for now", ["1 home says it's temporarily closed · 20 Dec"]],
    ["Park coming", "temp_closed", "counted", MORE.temp_closed, "Thanks. When one more home says so, an organizer will check.", "Coming soon", ["1 home says it's temporarily closed · 20 Dec"]],
    ["Park coming", "temp_closed", "to_check", TWO.temp_closed, "Thanks. An organizer will check.", "Coming soon", ["2 homes say it's temporarily closed · 20 Dec"]],
    ["Reed Tennis", "never", "to_check", {}, "Thanks. An organizer will check.", "Open", []],
    ["Reed Tennis", "temp_closed", "closed", { status: "closed_now", ...TWO.temp_closed }, "Thanks. It now shows as Closed for now, and an organizer will check.", "Closed for now", ["2 homes say it's temporarily closed · 20 Dec"]],
  ];
  for (const [name, kind, outcome, now, words, status, said] of cases) {
    await page.reload();                                                                       // each from the start
    await page.locator("#cmTab_places").click();
    await page.locator("#cmComing > summary").click();
    st.report = (row) => ok({ outcome, place: Object.assign({}, row, now) });
    await rpCard(page, name).locator(".acts [data-report]").click();
    await rpKind(page, kind).check();
    await page.locator("#cmReportSend").click();
    await expect(rpMsg(page), words).toHaveText(words);
    await expect(rpMsg(page)).toBeFocused();
    await expect(rpMsg(page)).toHaveAttribute("role", "status");
    await expect(page.locator("#cmReport")).not.toContainText("30 days");
    await page.locator("#cmReportClose").click();
    await expect(rpCard(page, name).locator("[data-status]")).toHaveText(status);
    await expect(rpCard(page, name).locator("[data-said]")).toHaveText(said);
    await expect(rpCard(page, name).locator(".acts [data-report]")).toBeFocused();             // the card was drawn again
  }
  // on the map: the pin's shape and its name, and the popup that is still open
  await page.reload();
  st.report = (row) => ok({ outcome: "closed", place: Object.assign({}, row, { status: "closed_now", ...TWO.temp_closed }) });
  await tapWhenStill(page, pinOf(page, "Park open"));
  await page.locator(".leaflet-popup [data-report]").click();
  await rpKind(page, "temp_closed").check();
  await page.locator("#cmReportSend").click();
  await expect(rpMsg(page)).toHaveText(/It now shows as Closed for now/);
  await page.locator("#cmReportClose").click();
  await expect(pinOf(page, "Park open")).toHaveClass(/closed_now/);
  await expect(page.locator('#cmMap .leaflet-marker-icon[title="Park open (sample) · Closed for now"]')).toHaveCount(1);
  await expect(page.locator(".leaflet-popup [data-status]")).toHaveText("Closed for now");
  await expect(page.locator(".leaflet-popup [data-said]")).toHaveText(["2 homes say it's temporarily closed · 20 Dec"]);
  await expect(page.locator(".leaflet-popup [data-report]")).toBeFocused();
});

test("report status: refused in plain words with everything kept, a double tap, closed while sending, by keyboard, no home", async ({ page, browserName }) => {
  const { calls, st } = await rpOpen(page);
  const win = page.locator("#cmReport"), send = page.locator("#cmReportSend");
  await rpCard(page, "Park open").locator(".acts [data-report]").click();
  await rpKind(page, "details").check();
  await page.locator("#cmReportNote").fill("Wrong hours (sample)");
  for (const [answer, words] of [
    [() => refuse("RATE_LIMITED", "2026-12-21"), "Your home has sent 20 reports in 24 hours, which is the most it can send. You can report again on Mon 21 Dec."],
    [() => refuse("RATE_LIMITED"), "Your home has sent 20 reports in 24 hours, which is the most it can send. Try again tomorrow."],
    [() => refuse("NOT_FOUND"), "This one isn't listed any more. Reload the page to see what is."],
    [() => refuse("MODULE_OFF"), "Reports are switched off here right now."],
    [() => refuse("NOT_SIGNED_IN"), "You're signed out. Reload the page, sign in and send it again."],
    [() => refuse("BAD_FIELDS", "note"), "Something in the report isn't right. Check it and try again."],
    [() => ({ status: 401, body: { code: "42501", message: "permission denied for function jc_place_report", details: null, hint: null } }),   // the session really ended
      "You're signed out. Reload the page, sign in and send it again."]]) {
    st.report = answer;
    await send.click();
    await expect(rpMsg(page)).toHaveText(words);
    await expect(rpMsg(page)).toBeFocused();
    await expect(send).toBeInViewport({ ratio: 1 });                                            // the button to try again is in sight too
    await expect(rpKind(page, "details")).toBeChecked();
    await expect(page.locator("#cmReportNote")).toHaveValue("Wrong hours (sample)");
    await expect(page.locator("#cmReportNote")).toBeEnabled();
  }
  await page.route("**/rpc/jc_place_report", (r) => r.abort());                                // no connection
  await send.click();
  await expect(rpMsg(page)).toHaveClass(/err/);
  await expect(rpMsg(page)).toHaveText(/connection|internet|offline/i);
  await expect(page.locator("#cmReportNote")).toHaveValue("Wrong hours (sample)");
  await page.unroute("**/rpc/jc_place_report");
  // a pin too far away: the map stays where it was pointed; Back keeps the choice and the note
  await rpKind(page, "pin").check();
  await send.click();
  await rpNudge(page);
  st.report = () => refuse("BAD_FIELDS", "pin");
  await page.evaluate(() => { document.getElementById("cmReportMap").dataset.same = "1"; });
  await send.click();
  await expect(rpMsg(page)).toHaveText("That spot is too far from the community. Move the map closer and try again.");
  await expect(page.locator('#cmReportMap[data-same="1"]')).toHaveCount(1);
  await page.locator("#cmReportOther").click();
  await expect(rpKind(page, "pin")).toBeChecked();
  await expect(rpKind(page, "pin")).toBeFocused();
  await rpKind(page, "details").check();
  await expect(page.locator("#cmReportNote")).toHaveValue("Wrong hours (sample)");
  await win.locator("#cmReportClose").click();

  // a double tap sends once; closed while sending: the page says the answer
  let release;
  const hold = new Promise((r) => (release = r)), before = calls.length;
  st.report = async (row) => { await hold; return ok({ outcome: "opened", place: Object.assign({}, row, { status: "open" }) }); };
  await rpCard(page, "Park unconfirmed").locator(".acts [data-report]").click();
  await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab"); await page.keyboard.press("Space");                        // by keyboard: the first choice, then Send
  await expect(rpKind(page, "open")).toBeChecked();
  await page.evaluate(() => { const f = document.getElementById("cmReportForm"); f.requestSubmit(); f.requestSubmit(); });
  await expect(send).toBeDisabled();
  await expect(page.locator("#cmReportOther")).toBeDisabled();
  await win.locator("#cmReportClose").click();
  await expect(win).toHaveCount(0);
  const back = rpCard(page, "Park unconfirmed").locator(".acts [data-report]");
  await expect(back).toBeFocused();
  release();
  await expect(page.locator("#msg")).toHaveText("Thanks. It now shows as Open.");
  await expect(rpCard(page, "Park unconfirmed").locator("[data-status]")).toHaveText("Open");
  await expect(back).toBeFocused();                                                            // the card was drawn again under it
  expect(rpSent(calls.slice(before))).toHaveLength(1);

  for (const tap of [".acts [data-report]", "[data-pin]"]) {
    const s = await open(page, { config: CM_PLACES_CONFIG, places: RP_PLACES, me: MEMBER_NO_HOME }, "places", true);
    await rpCard(page, "Nopin Shop").locator(tap).click();
    await expect(page.locator("#cmReportNoHome")).toHaveText("Add your home first: reports are counted by home.");
    await expect(page.locator("#cmReportSend")).toHaveCount(0);
    await page.locator("#cmReportClaim").click();
    await expect(page).toHaveURL(/\/home\/$/);
    expect(rpSent(s.calls)).toEqual([]);
  }
});

test("counts and still open: how many homes and when, never who; \"Still Open?\" after 6 months, on a place and on a court", async ({ page }) => {
  const now = new Date(Date.now() + 4 * 36e5), ago = (n) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
  const month = (n) => new Date(ago(n) + "-15T12:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const at = (n, o) => cmPlace("parks", "park", n, Object.assign({ name_en: `Lot ${n} (sample)` }, o));
  const places = [at(1), at(2, { open_count: 1, open_last: "2026-03-12" }), at(3, { status: "unconfirmed", open_count: 1, open_last: "2026-03-12", closed_count: 2, closed_last: "2026-03-14", notopen_count: 1, notopen_last: "2026-03-15" }),
    at(4, { checked: ago(5) }), at(5, { checked: ago(7) }), at(6, { checked: ago(6) }), at(7, { checked: ago(7), status: "closed_now" }), at(8, { checked: null }), at(9, { open_count: -2, closed_count: "x", closed_last: "soon", checked: "2026" })];
  const { calls } = await open(page, { config: CM_PLACES_CONFIG, places, courts: CM_COURTS, courtRows: { [CM_COURTS[0].id]: { checked: ago(5) }, [CM_COURTS[1].id]: { checked: ago(7) } } }, "places");
  const said = (name) => rpCard(page, name).locator("[data-said]"), still = (name) => rpCard(page, name).locator(".cmask", { hasText: "Last checked" });
  await expect(said("Lot 1")).toHaveCount(0);
  await expect(said("Lot 2")).toHaveText(["1 home says it's open · 12 Mar"]);
  await expect(said("Lot 3")).toHaveText(["1 home says it's open · 12 Mar", "2 homes say it's temporarily closed · 14 Mar", "1 home says it's not open yet · 15 Mar"]);
  await expect(said("Lot 9")).toHaveCount(0);                                                  // nothing drawn from a damaged row
  for (const n of ["Lot 4", "Lot 6", "Lot 7", "Lot 8", "Lot 9", "Reed Tennis", "Tide Football"]) await expect(still(n), n).toHaveCount(0);
  for (const n of ["Lot 5", "Shell Basketball"]) {
    await expect(still(n).locator(".meta")).toHaveText("Last checked: " + month(7));
    await expect(rpCard(page, n).locator("[data-status]")).toHaveText("Open");
    await still(n).locator("button").click();
    await expect(page.locator("#cmReport h2")).toContainText("Report Status: ");
    await page.locator("#cmReportClose").click();
    await expect(still(n).locator("button")).toBeFocused();
  }
  await expect(still("Lot 5").locator("button")).toHaveText("Still Open?");
  await rpCard(page, "Lot 3").locator("[data-showspot]").click();
  await expect(page.locator(".leaflet-popup [data-said]")).toHaveCount(3);
  await page.locator("#cmTab_places").click();
  await rpCard(page, "Lot 5").locator("[data-showspot]").click();
  await expect(page.locator(".leaflet-popup .cmask button")).toHaveText("Still Open?");
  expect(rpSent(calls)).toEqual([]);
});

test("a court's status: what residents said, on the map, in the list and with Open Only; it can still be booked; not known is never Open", async ({ page }) => {
  const [tennis, basket, pitch] = CM_COURTS;
  const courtRows = { [tennis.id]: { status: "closed_now", closed_count: 2, closed_last: "2026-12-19" }, [basket.id]: { status: "closed_now" }, [pitch.id]: { status: "unconfirmed" } };
  const opts = { config: CM_PLACES_CONFIG, places: CM_PLACES, courts: CM_COURTS, courtRows };
  await open(page, opts);
  await expect(placePins(page)).toHaveCount(11);
  await expect(pinOf(page, "Reed Tennis")).toHaveClass(/closed_now/);
  await tapWhenStill(page, pinOf(page, "Reed Tennis"));
  const pop = page.locator(".leaflet-popup"), BOOK = "Bookings stay open unless an organizer closes them.";
  await expect(pop.locator("[data-status]")).toHaveText("Closed for now");
  await expect(pop.locator("[data-canbook]")).toHaveText(BOOK);
  await expect(pop.locator(".popacts > *")).toHaveText(["Book This Court", "Directions", "Report Status"]);
  // the popup is built again when the map changes size: the keyboard's place on Book This Court stays
  await pop.locator("[data-popopen]").evaluate((b) => { b.focus(); b.dataset.old = "1"; });
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(pop.locator("[data-popopen]:not([data-old])")).toBeFocused();
  await page.locator("#cmFiltersBtn").click();
  await page.locator("#cmOpenOnly").check();
  await expect(page.locator('#cmFilters [data-count="sport"]')).toHaveText("1");               // the gym
  await page.locator("#cmFiltersShow").click();
  await expect(pinOf(page, "Reed Tennis")).toHaveCount(0);
  await page.locator("#cmTab_places").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(15);                       // still once each
  await expect(rpCard(page, "Reed Tennis").locator("[data-status]")).toHaveText("Closed for now");
  await expect(rpCard(page, "Reed Tennis").locator("[data-canbook]")).toHaveText(BOOK);
  await expect(rpCard(page, "Reed Tennis").locator("[data-book]")).toBeVisible();
  await expect(rpCard(page, "Shell Basketball").locator("[data-canbook]")).toHaveCount(0);     // walk-on: there is nothing to book
  await expect(rpCard(page, "Tide Football").locator("[data-status]")).toHaveText("Not confirmed");

  await open(page, Object.assign({ placesFail: "UNKNOWN", placesOnce: true }, opts), "places", true);
  await expect(page.locator("#cmPlErr")).toHaveText("Couldn't load places.");
  await expect(page.locator("#cmPlList [data-status]")).toHaveText(["Not confirmed", "Not confirmed", "Not confirmed"]);
  await page.locator("#cmPlErrRetry").click();
  await expect(page.locator("#cmPlList li[data-spot]")).toHaveCount(15);
  await expect(rpCard(page, "Reed Tennis").locator("[data-status]")).toHaveText("Closed for now");

  await page.locator("#cmTab_map").click();
  await page.locator("#cmFiltersBtn").click();
  await page.locator("#cmFiltersReset").click();                                               // Open Only is remembered
  await page.locator("#cmFiltersShow").click();
  // the same on the map, with a court's popup open: it follows its pin
  await open(page, Object.assign({ placesFail: "UNKNOWN", placesOnce: true }, opts), "map", true);
  await tapWhenStill(page, pinOf(page, "Reed Tennis"));
  await expect(pop.locator("[data-status]")).toHaveText("Not confirmed");
  await page.locator("#cmPlErrRetry").click();
  await expect(pinOf(page, "Reed Tennis")).toHaveClass(/closed_now/);
  await expect(pop.locator("[data-status]")).toHaveText("Closed for now");
  await expect(pop.locator("[data-canbook]")).toHaveText(BOOK);
});

for (const lang of ["en", "ar"]) test(`report status: small phones: the window fits or scrolls, buttons on one line, Send Report can be reached (${lang})`, async ({ page }) => {
  const long = "The Long Mangrove Boardwalk Park and Picnic Gardens (sample)";
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const b = communityBackend({ config: CM_PLACES_CONFIG, places: [cmPlace("parks", "park", 1, { name_en: long, name_ar: long, checked: "2025-01", open_count: 2, open_last: "2026-12-12", closed_count: 1, closed_last: "2026-12-12", notopen_count: 1, notopen_last: "2026-12-13", note_en: "Shaded. ".repeat(20) })],
    courts: [cmCourt("tennis", 1, { name_en: long, name_ar: long, location_note: "Behind the park" })], courtRows: { [cmCourt("tennis", 1).id]: { status: "closed_now", closed_count: 2, closed_last: "2026-12-19" } } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("community/");
  const win = page.locator("#cmReport");
  const good = async (what, sel) => {
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    expect(await page.evaluate((q) => {
      const box = document.querySelector(q), r = box.getBoundingClientRect(), out = [];
      if (r.left < 0 || r.right > innerWidth || (box.tagName === "DIALOG" && (r.top < 0 || r.bottom > innerHeight + 0.5))) out.push("off the screen");
      if (box.scrollWidth > box.clientWidth + 1) out.push("scrolls sideways");
      for (const n of box.querySelectorAll("button, a.btn, a.mini")) if (n.offsetParent) { const t = document.createRange(); t.selectNodeContents(n); if (new Set([...t.getClientRects()].map((x) => Math.round(x.top))).size > 1) out.push(n.textContent + " on two lines"); }
      return out;
    }, sel), what).toEqual([]);
  };
  /* an open popup: inside the map, and before anything is scrolled the name, the whole status and Report Status are in sight;
     where there is more, the text fades out and scrolls clear of the buttons */
  const inSight = (what) => expect.poll(() => page.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect(), box = document.querySelector(".leaflet-popup-content"), b = box.getBoundingClientRect();
    const m = r("#cmMap"), w = r(".leaflet-popup-content-wrapper"), acts = r(".leaflet-popup .popacts"), chip = r(".leaflet-popup [data-status]"), send = r(".leaflet-popup .popacts [data-report]");
    const more = box.scrollHeight > box.clientHeight + 1, fade = more ? parseFloat(getComputedStyle(document.querySelector(".leaflet-popup .popacts"), "::before").height) || 0 : 0;
    const out = [], name = r(".leaflet-popup .pop > b");
    if (w.top < m.top || w.left < m.left || w.right > m.right) out.push("popup outside the map");
    if (box.scrollTop !== 0) out.push("already scrolled");
    if (name.top < b.top || name.bottom > chip.top) out.push("name cut");
    if (chip.top < b.top || chip.bottom > Math.min(acts.top - fade, b.bottom) + 0.5) out.push("status cut by " + Math.round(chip.bottom - acts.top + fade));
    if (send.top < b.top || send.bottom > b.bottom + 0.5) out.push("Report Status out of sight");
    const arrow = getComputedStyle(document.querySelector(".leaflet-popup .popacts"), "::after");
    if (more !== (arrow.content.includes("\u2193") && arrow.visibility === "visible") || (more && !fade)) out.push("more to read and the arrow don't agree");
    if (more && (document.dir === "rtl" ? send.left - acts.left : acts.right - send.right) < parseFloat(arrow.width) + 4) out.push("the arrow touches Report Status");
    if (more) {
      box.scrollTop = box.scrollHeight;
      if (r(".leaflet-popup .note").bottom > r(".leaflet-popup .popacts").top - fade + 0.5) out.push("the end stays under the fade");
      box.scrollTop = 0;
    }
    return out;
  }), what).toEqual([]);
  for (const width of [320, 345, 360, 390]) {
    await page.setViewportSize({ width, height: 568 });
    await page.locator("#cmTab_map").click();
    // the court's popup, then the place's
    for (const key of ["c-", "p-"]) {
      await page.evaluate((k) => showOnMap({ spot: spots().find((s) => s.key.startsWith(k)).key }), key);
      await expect(page.locator(".leaflet-popup")).toHaveCount(1);
      await expect(page.locator(".leaflet-popup .meta").first()).toHaveText(key === "c-" ? /Tennis|تنس/ : /Park|حديقة/);
      await inSight(width + " popup " + key);
      if (await page.locator(".leaflet-popup-content").evaluate((b) => { b.scrollTop = b.scrollHeight; return b.scrollTop > 0; })) {
        await expect(page.locator(".leaflet-popup-content"), "at the end, no arrow").toHaveClass(/\bend\b/);
        await page.locator(".leaflet-popup-close-button").click();                               // closed there and opened again: from the top
        await expect(page.locator(".leaflet-popup")).toHaveCount(0);
        await page.evaluate((k) => spotMarks[Object.keys(spotMarks).find((x) => x.startsWith(k))].openPopup(), key);
        await expect(page.locator(".leaflet-popup-content"), "opened again, the arrow is back").not.toHaveClass(/\bend\b/);
        await inSight(width + " popup again " + key);
      }
    }
    await page.locator(".leaflet-popup .popacts [data-report]").click();
    await good(width + " choices", "#cmReport");
    await rpKind(page, "details").check();
    await good(width + " note", "#cmReport");
    await rpKind(page, "pin").check();
    await page.locator("#cmReportSend").click();
    await good(width + " pin", "#cmReport");
    await rpNudge(page);
    expect(await page.evaluate(() => document.getElementById("cmRpLocate").getBoundingClientRect().top - document.querySelector("#cmReport .ring").getBoundingClientRect().bottom), width + " Find Me clear of the ring").toBeGreaterThanOrEqual(12);
    await page.locator("#cmReportSend").scrollIntoViewIfNeeded();
    await expect(page.locator("#cmReportSend")).toBeInViewport({ ratio: 1 });
    await page.locator("#cmReportSend").click();
    await expect(rpMsg(page)).toHaveClass(/ok/);
    await good(width + " answer", "#cmReport");
    await page.locator("#cmReportClose").click();
    await expect(win).toHaveCount(0);
    await page.locator("#cmTab_places").click();
    await good(width + " card", "#cmPlList li");
  }
  // the screen gets lower after the pins were made (a turned phone): the popup goes by the map as it is now
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#cmTab_map").click();
  await expect(placePins(page)).toHaveCount(2);
  const high = await page.locator("#cmMap").evaluate((n) => n.clientHeight);
  await page.setViewportSize({ width: 390, height: 568 });
  await expect.poll(() => page.locator("#cmMap").evaluate((n) => n.clientHeight)).toBeLessThan(high - 60);
  await tapWhenStill(page, page.locator("#cmMap .leaflet-marker-icon.leaflet-interactive").last());
  await expect.poll(() => page.evaluate(() => document.querySelector(".leaflet-popup-content").clientHeight <= document.getElementById("cmMap").clientHeight - 78)).toBe(true);
  // the map gets lower under an open popup: out of Full Screen, then a turned phone
  await page.locator(".leaflet-popup-close-button").click();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator("#fullBtn").click();
  await expect.poll(() => page.locator("#cmMap").evaluate((n) => n.clientHeight)).toBe(568);
  await page.evaluate(() => spotMarks[Object.keys(spotMarks).find((x) => x.startsWith("p-"))].openPopup());
  await inSight("full screen");
  await page.locator("#fullBtn").click();   // not Escape: with the focus on the map Leaflet closes the popup too
  await expect.poll(() => page.evaluate(() => map.getSize().y)).toBeLessThan(330);
  await inSight("out of Full Screen");
  await page.setViewportSize({ width: 320, height: 844 });
  await expect.poll(() => page.evaluate(() => map.getSize().y)).toBeGreaterThan(330);
  await inSight("a higher screen");
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => page.evaluate(() => map.getSize().y)).toBeLessThan(330);
  await inSight("a lower screen");
  await page.setViewportSize({ width: 740, height: 360 });   // on its side: the map's floor is the kit's 260, so all of it fits between the bars
  await expect.poll(() => page.locator("#cmMap").evaluate((n) => n.offsetHeight), "the map on a phone on its side").toBeLessThanOrEqual(262);
});
