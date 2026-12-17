// R8F — the map is never blank: if one tile host can't be reached, the map switches to the other layer by itself,
// once (both down = offline: one switch, then it stays). The shared stub answers tiles with a 1×1 PNG (they load);
// each test makes a host fail with its own route, registered after stubBackend, which Playwright tries first.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { eventsBackend, adminBackend, petsBackend, signIn, LIVE_ID, PET_V40 } = require("./backends");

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
