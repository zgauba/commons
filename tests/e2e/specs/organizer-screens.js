// Organizer Tools screens, and the screens only some people see, for the every-screen button test (OLB, button-case.spec.js), rows as in theme-screens.js:
// name, path, signed in?, what must be on screen, the backend, what to press then.
const { ok, CONFIG } = require("./stub");
const B = require("./backends");
const T = require("./theme-fixtures");
const ALL_ON = Object.fromEntries(["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"].map((k) => [k, { enabled: true }]));
const cfg = { jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: ALL_ON })) };
const { press, placesAdmin } = require("./theme-screens");
const HOME = { village: "ain-al-maha", type: "townhouse", building: null, number: "1234" };
const day = (d) => new Date(Date.now() + d * 864e5).toISOString();

const court = (o) => Object.assign({ id: "c1", kind: "tennis", name_en: "Court 1", name_ar: null, location_note: null, lat: 24.5301, lng: 54.4312,
  status: "published", open_time: "07:00:00", close_time: "22:00:00", slot_minutes: 60, window_days: 7, sort: 0, walk_on: false, upcoming: 1 }, o);
const slots = (date) => ["booked", "free", "blocked", "free"].map((state, i) => ({ starts_at: `${date}T1${i + 4}:00:00Z`, ends_at: `${date}T1${i + 5}:00:00Z`, state,
  booking_id: state === "booked" ? "b1" : null, home: state === "booked" ? HOME : null, is_private: false, block_id: state === "blocked" ? "x1" : null, block_reason: state === "blocked" ? "Cleaning" : null }));
const courts = () => ({
  jc_admin_facilities_list: () => ok([court(), court({ id: "c2", name_en: "Court 2", status: "draft", upcoming: 0 })]),
  jc_admin_booking_rules: () => ok({ enabled: true, per_home_per_day: 1, per_home_active: 2, configured: {}, retention_days: 90, defaults: { window_days: 7, slot_minutes: 60 } }),
  jc_admin_facility_day: (a) => ok({ facility_id: "c1", date: a.p_date, slots: slots(a.p_date) }),
});
const pet = (n, o) => Object.assign({ id: B.petId(n), name: "Rex", kind: "owned", species: "dog", home: HOME, missing: false, photo_path: null, status: "active", mine: false,
  created_at: day(-9), updated_at: day(-9), sightings_7d: 2 }, o);
const pets = () => ({
  jc_admin_pets_list: () => ok([pet(1), pet(2, { name: "Luna", missing: true, missing_since: day(-1) }), pet(3, { name: "Old Tom", status: "archived" })]),
  jc_pets_group_get: () => ok({ link: "https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQr12" }),
  jc_pet_get: () => ok(pet(1, { sightings: [], care_log: null })),
});
const homes = () => ({ jc_admin_homes_list: () => ok({
  homes: [Object.assign({ id: "h7", lat: 24.53, lng: 54.43, pin_set_at: day(-9), flags: { pin_far: true }, created_at: day(-9),
    members: [{ user_id: "u1", name: "Alice", named: true, joined_at: day(-9), via: "claim" }] }, HOME)],
  pending: [{ invite_id: "i1", home_id: "h7", requester: "d•••@example.com", created_at: day(-1) }] }),
  jc_admin_log_list: () => ok([{ at: day(-1), action: "event_autoclose", target: { event_id: "e1" }, actor: null }]) });
const person = Object.assign({ user_id: "u-7", name: "Omar", granted_at: day(-9), last_used_at: day(-1), via: ["invite"], idle: false }, HOME);
const admins = () => ({ jc_module_admins_list: (a) => ok({ scope: a.p_scope, admins: [person], links: [{ id: "l1", created_at: day(-1), expires_at: day(1) }] }) });
const FB = [{ id: "f1", kind: "idea", body: "Benches", page: "home", read: false, created_at: day(-1), topic: null, volunteer: null, contact: { via: "both", email: "sam@example.com", whatsapp: "+971501234567" },
  community: { name_en: "Jubail Island" }, home: HOME }];
const requests = () => ({ jc_admin_requests_list: () => ok({ open: 1, items: [{ id: "r1", kind: "event_request", body: "A market", topic: "market", volunteer: true, done: false,
  created_at: day(-1), contact: { via: "email", email: "sam@example.com" }, home: HOME }] }) });
const tools = (extra = {}, opts = {}) => () => Object.assign(B.eventsBackend().rpc,
  B.adminBackend(Object.assign({ scopes: ["community", "events"], owner: true, feedback: FB }, opts)).rpc, cfg, extra);
const COMMUNITY = "admin/?tab=community", EVENT = 'li[data-event="test-event"]';

const row = (name, url, ready, extra, ...sels) => ["organizer-" + name, url, true, ready, tools(extra), sels.length ? press(...sels) : null];
const ORGANIZER_SCREENS = [
  row("courts", "admin/?tab=courts", "[data-ct]", courts()),
  row("court-editor", "admin/?tab=courts", "[data-ct]", courts(), '[data-ct="edit"]'),
  row("court-draft", "admin/?tab=courts", "[data-ct]", courts(), "#ctNew"),
  row("court-day", "admin/?tab=courts", "[data-ct]", courts(), '[data-ct="day"]', "#cdNext", "[data-cdcancel]"),   // tomorrow: today's booking can't be cancelled once its hour has passed
  row("court-block", "admin/?tab=courts", "[data-ct]", courts(), '[data-ct="day"]', "#cdNext", "#cdBlock"),
  row("pets", "admin/?tab=pets", "[data-pamanage]", pets()),
  row("pet-manage", "admin/?tab=pets", "[data-pamanage]", pets(), "[data-pamanage]"),
  row("pets-group", "admin/?tab=pets", "#paGroupOpen", pets(), "#paGroupOpen"),
  row("households", COMMUNITY, "#hhOpen", homes(), "#hhOpen", '[data-hh="edit"]'),
  row("household-pin", COMMUNITY, "#hhOpen", homes(), "#hhOpen", '[data-hh="pin"]'),
  row("log", COMMUNITY, "#hhOpen", homes(), "#hhOpen", "#logOpen"),
  row("admins", COMMUNITY, "#adOpen", admins(), "#adOpen"),
  row("codes", COMMUNITY, "#codesOpen", {}, "#codesOpen"),
  row("requests", COMMUNITY, "#rqOpen", requests(), "#rqOpen"),
  row("names", COMMUNITY, "#mnOpen", {}, "#mnOpen"),
  row("name-editor", COMMUNITY, "#mnOpen", {}, "#mnOpen", '[data-mnpick="community"]'),
  row("modules", COMMUNITY, "#mdOpen", {}, "#mdOpen"),
  // CMP-d: Places (To Check, one place and a file are in theme-screens.js): every place, the pin, a court's status
  ...[["places-all", "#plTab-all"], ["place-pin", "#plAdd", "#plPinOpen"], ["place-court", "#plTab-all", '[data-plb="status"]']]
    .map(([name, ...sels]) => row(name, COMMUNITY, "#plOpen", placesAdmin(), "#plOpen", ...sels)),
  row("access", COMMUNITY, "#accessOpen", {}, "#accessOpen"),
  row("feedback", COMMUNITY, "#fbOpen", {}, "#fbOpen"),
  row("events-all", "admin/?tab=events", EVENT, {}, "#evShow-all"),
  row("event-editor", "admin/?tab=events", EVENT, {}, EVENT + ' [data-act="edit"]'),
  row("event-signups", "admin/?tab=events", EVENT, {}, EVENT + ' [data-act="signups"]', '[data-su="note"]'),
  ["organizer-event-supply", "admin/?tab=events", true, EVENT, tools({}, { liveFeatures: { giant_switch: true, supply: true }, liveStartsAt: day(0) }), press(EVENT + ' [data-act="signups"]', '[data-su="supply"]')],
  row("event-pin", "admin/?tab=events", EVENT, {}, EVENT + ' [data-act="signups"]', '[data-su="pin"]'),
  row("event-admins", "admin/?tab=events", EVENT, {}, EVENT + ' [data-act="admins"]'),
  row("event-close", "admin/?tab=events", EVENT, {}, EVENT + ' [data-act="close"]'),
];

// Long words people type: an organizer's answers (up to 40 letters), cats' names
const LONG = { fields: { treats: { type: "enum", values: ["mix", "none"], required: true, pin: "glyph", glyphs: { mix: "🍬", none: "🥕" },
  labels_en: { mix: "Wholemeal dates WITH ALMONDS AND WALNUTS", none: "Fruit" }, labels_ar: { mix: "شوكولاتة تحتوي على مكسرات وحليب وقمح", none: "فاكهة" } } } };
const longCats = () => {
  const r = T.catsMap(), cat = r.jc_cat_register().body.cats[0];
  return Object.assign(r, { jc_cat_register: () => ok({ can_edit: true, cats: ["Sir Fluffington the Third", "Marmaladeandtoast", "Caramel"].map((name, i) =>
    Object.assign({}, cat, { id: cat.id.slice(0, -1) + (i + 1), code: "C-00" + (i + 1), name, status: "on_site" })) }) });
};
const LONG_PET = "Sir Fluffington the Third of Marfaa West";       // 40 letters, the most a pet's name can have
const longNames = { community: { name: { en: "Neighbourhoods", ar: "ملاعب الجبيل الأول" } }, cats: { name: { en: "Sportsfacility", ar: "فعاليات جبيل كلها" } } };
const RARE_SCREENS = [
  row("pet-archive", "admin/?tab=pets", "[data-pamanage]", { ...pets(), jc_admin_pets_list: () => ok([pet(1, { name: LONG_PET })]), jc_pet_get: () => ok(pet(1, { name: LONG_PET, sightings: [], care_log: null })) }, "[data-pamanage]", "#pmArchOpen"),
  row("names-long", COMMUNITY, "#mnOpen", { jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: ALL_ON, labels: longNames })) }, "#mnOpen"),
  ["help-results", "help/", false, "#helpQ", () => cfg, async (page) => {           // every heading of every Help page
    await page.evaluate(() => { window.jcMatches = () => true; });
    await page.locator("#helpQ").fill("a");
    const all = await page.evaluate(() => JC_HELP.pages.reduce((n, p) => n + ((pageText(p.slug) || {}).sections || [1]).length, 0));
    await page.locator("#helpResults li").nth(all - 1).waitFor();
  }],
  ["event-day-reports", "events/?id=" + B.DAY_ID + "&tab=mine", true, ".alertacts", () => B.dayBackend({ reportsOpen: 1, event: { look: "plain" } }).rpc, null],
  ["event-signup-long", "events/?id=" + B.LIVE_ID + "&tab=mine", true, "#toSignup",
    () => Object.assign(B.eventsBackend().rpc, { jc_event_get: () => ok(B.pinEvent({ payload_schema: LONG }, [])) }), press("#toSignup", ".opts [data-field]")],
  ["cats-add-visit", "cats/", true, "#caTab_stations", longCats, press("#caTab_stations", "[data-visit]", ".caPick")],
  ["update-bar", "events/", true, "#tabbar", () => B.eventsBackend().rpc, async (page) => { await page.evaluate(() => jcAppOutdated({ code: "APP_OUTDATED" })); await page.locator("#jcUpdate").waitFor(); }],
];
module.exports = { ORGANIZER_SCREENS: ORGANIZER_SCREENS.concat(RARE_SCREENS) };
