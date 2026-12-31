// R8F — the map is never blank: if one tile host can't be reached, the map switches to the other layer by itself,
// once (both down = offline: one switch, then it stays). The shared stub answers tiles with a 1×1 PNG (they load);
// each test makes a host fail with its own route, registered after stubBackend, which Playwright tries first.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { eventsBackend, adminBackend, petsBackend, signIn, LIVE_ID, PET_V40, communityBackend, placesBackend } = require("./backends");

const ESRI = /^https:\/\/server\.arcgisonline\.com\//, OSM = /^https:\/\/tile\.openstreetmap\.org\//;
const fail = (page, host) => page.route(host, (route) => route.abort());
// requests per tile host, counted from the start of the page
function counter(page) {
  const n = { esri: 0, osm: 0 };
  page.on("request", (r) => { if (ESRI.test(r.url())) n.esri++; else if (OSM.test(r.url())) n.osm++; });
  return n;
}
const loaded = (page, scope, host) => page.locator(`${scope} img.leaflet-tile-loaded[src^="https://${host}/"]`);

for (const [lang, sat, street] of [["en", "Satellite", "Street"], ["ar", "قمر صناعي", "شوارع"]]) {
  test(`Events map (${lang}): satellite refused → Street tiles, the button names Satellite`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: eventsBackend().rpc });
    await fail(page, ESRI);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await signIn(page);
    await page.goto("events/?id=" + LIVE_ID);
    await expect(loaded(page, "#map", "tile.openstreetmap.org").first()).toBeAttached();
    await expect(page.locator("#layerBtn")).toHaveText(sat);
    await expect(loaded(page, "#map", "server.arcgisonline.com")).toHaveCount(0);
    expect(errors).toEqual([]);                                                   // the switch runs after Leaflet's own step
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/events-map-sat-refused-${lang}.png` });
  });
}

test("Events map: satellite loads → nothing switches; the credit says Vantor, not Maxar", async ({ page }) => {
  await stubBackend(page, { rpc: eventsBackend().rpc });
  await signIn(page);
  await page.goto("events/?id=" + LIVE_ID);
  await expect(loaded(page, "#map", "server.arcgisonline.com").first()).toBeAttached();
  await expect(page.locator("#layerBtn")).toHaveText("Street");
  await expect(page.locator("#map .leaflet-control-attribution")).toContainText("Imagery © Esri, Vantor, Earthstar Geographics");
  await expect(page.locator("#map .leaflet-control-attribution")).not.toContainText("Maxar");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/events-map-normal-en.png` });
});

test("Events map: Street picked and refused → back to Satellite by itself, the button names Street", async ({ page }) => {
  await stubBackend(page, { rpc: eventsBackend().rpc });
  await fail(page, OSM);
  await signIn(page);
  await page.goto("events/?id=" + LIVE_ID);
  await expect(loaded(page, "#map", "server.arcgisonline.com").first()).toBeAttached();
  await page.locator("#layerBtn").click();                                       // the person picks Street
  await expect(page.locator("#layerBtn")).toHaveText("Street");                  // ...it fails, Satellite is back
  await expect(loaded(page, "#map", "server.arcgisonline.com").first()).toBeAttached();
});

test("Events map: both hosts refused (offline) → one switch, then it stays; the button still works", async ({ page }) => {
  await stubBackend(page, { rpc: eventsBackend().rpc });
  await fail(page, ESRI);
  await fail(page, OSM);
  const n = counter(page);
  const failed = { osm: 0 };
  page.on("requestfailed", (r) => { if (OSM.test(r.url())) failed.osm++; });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await page.goto("events/?id=" + LIVE_ID);
  await expect(page.locator("#layerBtn")).toHaveText("Satellite");               // switched to Street once
  // the Street batch has finished: every Street tile in the map has failed
  await expect.poll(async () => failed.osm > 0 && failed.osm >= await page.locator('#map img.leaflet-tile[src^="https://tile.openstreetmap.org/"]').count()).toBe(true);
  const esriAfter = n.esri;
  await expect(page.locator("#layerBtn")).toHaveText("Satellite");               // no second switch
  expect(n.esri).toBe(esriAfter);                                                // no request back to the first host
  expect(errors).toEqual([]);
  await page.locator("#layerBtn").click();                                       // the person's own tap still works
  await expect(page.locator("#layerBtn")).toHaveText("Street");
  await expect.poll(() => n.esri).toBeGreaterThan(esriAfter);
});

for (const [lang, sat] of [["en", "Satellite"], ["ar", "قمر صناعي"]]) test(`organizer venue pin (${lang}): satellite refused → Street tiles, the button names Satellite`, async ({ page }) => {
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await stubBackend(page, { rpc: adminBackend({ scopes: ["community"] }).rpc });
  await fail(page, ESRI);
  await signIn(page);
  await page.goto("admin/?show=all");
  await page.locator("#newEv").click();
  await page.locator('[data-tpl="market"]').click();
  await expect(page.locator("#venueBox")).toBeVisible();
  await expect(loaded(page, "#vmap", "tile.openstreetmap.org").first()).toBeAttached();
  await expect(page.locator("#layerBtn")).toHaveText(sat);
});

test("Pets sighting's small still map: satellite refused → Street tiles", async ({ page }) => {
  const id = "22222222-bbbb-4bbb-8bbb-0000000000d1";
  const b = petsBackend({ extra: [{ id, kind: "owned", species: "dog", name: "Bolt", home: PET_V40, missing: true,
    missing_since: "2026-11-07T10:00:00Z", sightings: [
      { id: 61, note: "Running past the school", lat: 24.531, lng: 54.432, seen_at: "2026-11-11T06:10:00Z", by_me: false }] }] });
  await page.clock.install({ time: Date.parse("2026-11-11T06:30:00Z") });
  await stubBackend(page, { rpc: b.rpc, storage: b.storage });
  await fail(page, ESRI);
  await signIn(page);
  await page.goto("pets/?pet=" + id);
  await page.locator("#ptpg-sightings").click();
  const mini = page.locator("#ptSightings .ptmini").first();
  await expect(mini).toHaveClass(/leaflet-container/);
  await expect(loaded(page, "#ptSightings .ptmini", "tile.openstreetmap.org").first()).toBeAttached();
  await expect(mini.locator("a")).toHaveCount(0);                                // still no link inside (one role="img")
});

// CMP-b row 14: some places come from OpenStreetMap, so its credit stands whenever places are drawn, once, on both layers
test("The Community: OpenStreetMap is credited once while places are drawn, on both layers, and covers no map button at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await stubBackend(page, { rpc: placesBackend().rpc });
  await signIn(page);
  await page.goto("community/");
  const credit = page.locator("#cmMap .leaflet-control-attribution");
  const times = async () => (await credit.textContent()).split("© OpenStreetMap contributors").length - 1;
  const clear = () => page.evaluate(() => {
    const c = document.querySelector("#cmMap .leaflet-control-attribution").getBoundingClientRect(), wrap = document.querySelector(".evmapwrap");
    return [...wrap.querySelectorAll("button, .leaflet-control-zoom a")].filter((b) => b.checkVisibility()).filter((b) => {
      const r = b.getBoundingClientRect(); return r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top; }).map((b) => b.id || b.className);
  });
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(11);
  for (const lang of ["en", "ar"]) {
    if (lang === "ar") { await page.locator("#langBtn").click(); await expect(page.locator("#cmMap .pin.place")).toHaveCount(11); }
    for (const layer of ["Imagery", null]) {                                      // satellite, then street
      if (layer) await expect(credit).toContainText(layer); else { await page.locator("#layerBtn").click(); await expect(credit).not.toContainText("Imagery"); }
      expect(await times(), lang).toBe(1);
      expect(await clear(), `${lang}: under the credit`).toEqual([]);
    }
    await page.locator("#fullBtn").click();
    expect(await clear(), `${lang}, full screen`).toEqual([]);
    await page.locator("#fullBtn").click();
    await page.locator("#layerBtn").click();
  }
  // no place drawn → the satellite's own credit alone
  await page.locator("#cmShow_places").click();
  await expect(page.locator("#cmMap .pin.place")).toHaveCount(0);
  expect(await times()).toBe(0);
  // the Places tab ends with the same words, linked
  await page.locator("#cmTab_places").click();
  const link = page.locator('[role="tabpanel"] a').last();
  await expect(link).toHaveText("© OpenStreetMap contributors");
  await expect(link).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("The Community without places: the map's credit is as before", async ({ page }) => {
  await stubBackend(page, { rpc: communityBackend().rpc });
  await signIn(page);
  await page.goto("community/");
  await expect(page.locator("#cmMap path.leaflet-interactive")).toHaveCount(10);
  await expect(page.locator("#cmMap .leaflet-control-attribution")).not.toContainText("OpenStreetMap");
});
