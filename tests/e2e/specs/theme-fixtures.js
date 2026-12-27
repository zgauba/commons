// What the light and dark checks share (LGT-b): one event per look, and one page per map with every kind of pin on it.
const { ok, raise, CONFIG, MEMBER } = require("./stub");
const B = require("./backends");

const NIGHT = ["halloween", "haq_al_laila", "holiday_lights"], DAY = ["gathering", "market", "yard_sale", "plain"];
const LOOKS = NIGHT.concat(DAY);

// light mode as slice e will set it: on <html>, before the page draws. Until then no resident gets here
function goLight(page) {
  return page.addInitScript(() => {
    const set = () => document.documentElement && (document.documentElement.setAttribute("data-theme", "light"), true);
    if (!set()) new MutationObserver((_, o) => { if (set()) o.disconnect(); }).observe(document, { childList: true });
  });
}

const named = (look) => ({ look, slug: "look-" + look, title_en: "Look " + look.replace(/_/g, " "), title_ar: "فعالية " + look.replace(/_/g, " ") });
const events = (keys) => Object.assign({}, B.eventsBackend().rpc, keys);
// an event wearing `look`, with every pin state (homes, done, "they're out", the rings)
const lookPage = (look) => events({ jc_event_get: () => ok(B.pinEvent(named(look))) });
// the Events list: a card per look, open and past
const lookCards = () => events({ jc_events_list: () => ok(LOOKS.flatMap((l, i) => [
  Object.assign({}, B.LIVE, named(l), { id: "open-" + i, homes_in: 3 }),
  Object.assign({}, B.PAST, named(l), { id: "past-" + i, slug: "past-" + l, homes_in: 5 }),
])) });
// each look's card beside the "Coming soon" label, which wears the warning amber
const lookSoon = () => events({ jc_events_list: () => ok(LOOKS.slice(0, -1).flatMap((l, i) => [
  Object.assign({}, B.LIVE, named(l), { id: "open-" + i, homes_in: 3 }),
  Object.assign({}, B.LIVE, named(l), { id: "soon-" + i, slug: "soon-" + l, homes_in: 0, coming_soon: true, signups_open: false }),
])) });

const ID = (k, n) => k.repeat(8) + "-0000-4000-8000-00000000000" + n;
const AREA = ID("a", 1), S1 = ID("b", 1), S2 = ID("b", 2), CAT = ID("d", 1);
// the Cats map as the programme sees it: a station, one with a missing cat, a sighting, a colony, an incident
function catsMap() {
  const station = (id, code, lat) => ({ id, code, area_id: AREA, lat, lng: 54.4301, landmark: "Behind the souk", access_notes: null,
    private: false, located_at: "2026-11-18T08:00:00Z", archived: false, people: [], moves: [] });
  const cat = { id: CAT, code: "C-001", name: "Caramel", sex: "male", life_stage: "adult", coat: "Orange tabby", confirmed: true, story: null,
    status: "missing", ear_tip: "present", sterilised: "yes", area: "Souk", photos: [], old_id: null, area_id: AREA, station_id: S2, status_on: null,
    status_source: null, ear_side: null, sterilised_source: null, tnvr: "none", tnvr_on: null, tnvr_place: null, own_photos: [],
    merged_into: null, merged_at: null, merged_from: [], status_log: [] };
  const seen = (n, extra) => Object.assign({ id: ID("f", n), seen_at: "2026-12-06T08:00:00Z", lat: 24.531, lng: 54.432, placed: "pin",
    station_id: null, cat: null, description: "Grey tabby" }, extra);
  return {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: Object.assign({}, CONFIG.modules, { cats: { enabled: true } }) })),
    jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: ["cats"] })) : raise("NOT_SIGNED_IN")),
    jc_cat_places: () => ok({ areas: [{ id: AREA, name: "Souk" }], stations: [] }),
    jc_cat_programme: () => ok({ can_edit: true, areas: [{ id: AREA, name: "Souk", archived: false, stations: 2 }],
      stations: [station(S1, "S-001", 24.5301), station(S2, "S-002", 24.5401)], people: [] }),
    jc_cats_public: () => ok({ cats: [] }), jc_cat_register: () => ok({ can_edit: true, cats: [cat] }),
    jc_stray_reports_mine: () => ok([]), jc_cat_reports_list: () => ok([]),
    jc_cat_map_points: (a) => ok({ points: [seen(1), seen(2, { lat: 24.533, lng: 54.434, headcount: 6, new_colony: true })],
      truncated: false, unplaced: 0, days: a.p_days }),
    jc_cat_incident_points: (a) => ok({ points: [{ id: ID("e", 1), happened_at: "2026-12-05T18:30:00Z", lat: 24.536, lng: 54.437,
      outcome: "killed", cat: null, description: "Black cat" }], truncated: false, days: a.p_days }),
  };
}
async function catsLayers(page) {
  await page.locator("#caTab_stations").click();
  for (const k of ["sightings", "colonies", "incidents"]) await page.locator("#caLy_" + k).click();
}

// name, address, the map's box, how many pins, the backend, what to press first
const MAPS = [
  ["events-homes", "events/?id=" + B.LIVE_ID, "#map", 6, () => events({ jc_event_get: () => ok(B.pinEvent({ look: "plain" })) })],
  ["event-place", "events/?id=" + B.LIVE_ID, "#map", 1, () => events({ jc_event_get: () => ok({ event: Object.assign({}, B.LIVE,
    { kind: "venue", look: "plain", venue_name_en: "Central Park", venue_name_ar: "الحديقة المركزية", venue_lat: 24.531, venue_lng: 54.432,
      capacity: 10, spots: true, households_in: 7, places_left: 3 }), mine: null, stats: null, entries: [] }) })],
  ["bookings", "bookings/?tab=map", "#bkmap", 1, () => B.courtsBackend().rpc],
  ["pets", "pets/?pet=" + B.petId(3) + "&show=map", "#ptpmap", 1, () => B.petsBackend().rpc],
  ["cats", "cats/", "#caMap", 5, catsMap, catsLayers],
  ["community", "community/", "#cmMap", 10, () => B.communityBackend().rpc],
];
const PINS = ".leaflet-marker-icon .pin, path.leaflet-interactive";

module.exports = { NIGHT, DAY, LOOKS, goLight, lookPage, lookCards, lookSoon, catsMap, catsLayers, MAPS, PINS };
