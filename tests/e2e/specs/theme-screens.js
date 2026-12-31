// Every section's screens, one row each, for the pictures (shots/theme-pics.spec.js) and the scan of each in dark and light
// (a11y.spec.js): LGT, docs/plans/LGT-light-mode-plan.md. Each draws from the suite's own stubs.
const { digestBackend, EVERY } = require("./digest-backend");
const { ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const B = require("./backends");
const T = require("./theme-fixtures");
const { marketBackend, mkId, mkIso, MK_V40 } = require("./market-backend");
const { metricsRpc } = require("./metrics-backend");
const { protocolsRpc, PROTOCOLS_CALM } = require("./protocols-backend");

const on = (keys) => Object.fromEntries(["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"]
  .map((k) => [k, { enabled: keys.includes(k) }]));
const config = (keys) => ({ jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: on(keys) })) });
// Marketplace and Borrow (RB3-e): a price with a photo, Free without one, a long name with a high price and no village;
// to borrow: available and lent; mine: one hidden, one lent to a neighbour, one waiting for my answer, one sold
const MK_FAR = "2099-01-01T00:00:00Z", MK_HOME = { home: MK_V40, village: "seef-al-jubail", contact: "+971501234567", created_at: mkIso(3) };
const MK_MINE = { mine: true, home: { village: "ain-al-maha", type: "villa", building: null, number: "12" }, village: "ain-al-maha", contact: "+971551112222", created_at: mkIso(2), expires_at: MK_FAR };
const MK_ROWS = [
  Object.assign({ id: mkId(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450, photos: ["jubail/m/1/a.jpg"], description: "Seats six. Pickup only." }, MK_HOME),
  Object.assign({ id: mkId(2), kind: "free", category: "kids_baby", title: "Baby stroller", price: null, last_confirmed_at: mkIso(1) }, MK_HOME),
  Object.assign({ id: mkId(3), kind: "sale", category: "building", title: "Interlocking garden paving stones, forty square metres", price: 1000000 }, MK_HOME, { village: null }),
  Object.assign({ id: mkId(4), kind: "borrow", category: "tools_garden", title: "Ladder, 3 m", price: null, description: "Folds flat." }, MK_HOME),
  Object.assign({ id: mkId(5), kind: "borrow", category: "party_events", title: "Party tent", price: null, loan: { id: mkId(50) } }, MK_HOME),
];
const MK_OWN = [
  Object.assign({ id: mkId(21), kind: "sale", category: "electronics", title: "Old TV", price: 300 }, MK_MINE),
  Object.assign({ id: mkId(22), kind: "free", category: "other", title: "Moving boxes", price: null, hidden: true }, MK_MINE),
  Object.assign({ id: mkId(23), kind: "sale", category: "toys_games", title: "Lego set", price: 80, state: "sold" }, MK_MINE),
  Object.assign({ id: mkId(24), kind: "borrow", category: "kids_baby", title: "Travel cot", price: null, loan: { id: mkId(51), home: MK_V40, return_by: "2026-12-20" } }, MK_MINE),
  Object.assign({ id: mkId(25), kind: "borrow", category: "tools_garden", title: "Drill", price: null, lending_lapsed: true }, MK_MINE),
  Object.assign({ id: mkId(26), kind: "borrow", category: "party_events", title: "Folding tables", price: null }, MK_MINE),
];
const MK_BORROWING = { out: [{ listing: mkId(5), loan: mkId(50), title: "Party tent", lender_home: MK_V40, return_by: "2026-12-15", overdue: false },
    { listing: mkId(6), loan: mkId(52), title: "Pressure washer", lender_home: MK_V40, return_by: "2026-12-10", overdue: true }],
  waiting: [{ listing: mkId(4), loan: mkId(53), title: "Ladder, 3 m", lender_home: MK_V40, requested_at: mkIso(0) }] };
// Pets (RB3-f): missing with a long name, a photo, a breed and labels; missing in Arabic letters with a building; at home with the most a card shows
const petCards = () => B.petsV2Backend({ extra: [
  { id: B.petId(7), kind: "owned", species: "dog", name: "Sir Barkington of Jubail the Third", breed: "Golden Retriever", home: B.PET_V40, missing: true, photo_path: "jubail/p/40.jpg",
    missing_since: "2026-11-10T15:00:00Z", last_seen_note: "Running along the mangrove boardwalk towards the bridge", good_to_know: ["no_feed", "ask_first", "escape"] },
  { id: B.petId(8), kind: "owned", species: "cat", name: "لولو", home: Object.assign({}, B.PET_MINE_HOME, { building: "B2" }), missing: true, missing_since: "2026-11-10T15:00:00Z" },
  { id: B.petId(9), kind: "owned", species: "dog", name: "Duke", breed: "Saluki", home: B.PET_V40, photo_path: "jubail/p/42.jpg", good_to_know: ["no_feed", "ask_first", "escape"],
    description: "Brown collar", sex: "male", sterilised: "yes", birth_year: 2022, size: "large" }] }).rpc;
const ALL = ["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"];
const cats = () => ({
  jc_cat_places: () => ok({ areas: [], stations: [] }), jc_stray_reports_mine: () => ok([]),
  jc_cats_public: () => ok({ cats: [
    { id: "dddddddd-0000-4000-8000-000000000001", code: "C-001", name: "Caramel", sex: "male", life_stage: "adult", coat: "Orange tabby",
      confirmed: true, story: "Very gentle.", status: "community", ear_tip: "present", sterilised: "yes", area: "Souk", photos: [] },
    { id: "dddddddd-0000-4000-8000-000000000002", code: "C-002", name: null, sex: "unknown", life_stage: "kitten", coat: "Black",
      confirmed: false, story: null, status: "missing", ear_tip: "unclear", sterilised: "unknown", area: "Seef", photos: [] }] }),
});
// CC-9: a chipped cat, and a station with the longest reference Security could have (40 characters)
const chipped = () => {
  const r = T.catsMap(), cats = r.jc_cat_register().body, prog = r.jc_cat_programme().body;
  return Object.assign(r, {
    jc_cat_register: () => ok(Object.assign({}, cats, { can_edit: true, cats: cats.cats.map((c) => Object.assign({}, c, { chip: "chipped", chip_number: "985141000123456" })) })),
    jc_cat_programme: () => ok(Object.assign({}, prog, { can_edit: true, stations: prog.stations.map((s, i) => Object.assign({}, s, { security_ref: i ? null : "GATE-HOUSE-NORTH-14/B-MARFAA-WEST-000001" })) })) });
};
const events = () => B.eventsBackend().rpc;
const admin = () => Object.assign(events(), B.adminBackend({ scopes: ["community", "events"] }).rpc, config(["events"]));

// Each row: name, path, signed in?, what must be on screen, the backend, what to press then, the whole page?
const SCREENS = [
  ["front-door", "", false, "#picker", () => ({}), null, true],
  ["home", "", true, "#tabbar", () => B.hubBackend({ modules: on(ALL) }).rpc],
  ["events", "events/", true, "#lists .evcard", () => Object.assign(events(), config(["events"]))],
  ["event", "events/?id=" + B.LIVE_ID + "&tab=list", true, '[role="tabpanel"]', () => Object.assign(events(), config(["events"]))],
  ["bookings", "bookings/", true, "#view .panel, #view .card, #view li", () => B.courtsBackend().rpc],
  ["court", "bookings/?court=" + B.COURT_ID, true, "#bkEarly, #bkSlots", () => B.courtsBackend().rpc],
  ["pets", "pets/", true, "[data-pet]", () => B.petsBackend().rpc],
  ["cats", "cats/", true, "#view", () => Object.assign(cats(), config(["cats"]))],
  ["marketplace", "marketplace/", true, "#view", () => marketBackend({ borrow: true, listings: [
    ...MK_ROWS, { id: mkId(9), kind: "sale", category: "furniture_home", title: "Garden chairs", price: 150, home: MK_V40, created_at: mkIso(1) }] }).rpc, null, true],
  ["community", "community/", true, "#view", () => B.communityBackend().rpc],
  ["my-home", "home/", true, '[role="tabpanel"]', () => Object.assign(events(), config(["events"]))],
  ["my-home-app", "home/?tab=app", true, "#appRows", () => Object.assign(events(), config(["events"]))],
  ["account", "account/", false, "#email", () => ({})],
  ["organizer", "admin/?tab=events", true, '[role="tabpanel"]', admin],
  ["help", "help/", false, "main", () => ({})],
  ...T.LOOKS.map((l) => ["look-" + l, "events/?id=" + B.LIVE_ID, true, "#map .pin", () => T.lookPage(l)]),
  ...T.LOOKS.map((l) => ["look-list-" + l, "events/?id=" + B.LIVE_ID + "&tab=list", true, "#groups li", () => T.lookPage(l)]),
  ["look-cards", "events/", true, "#lists .evcard", T.lookCards, null, true],
  ["look-cards-past", "events/", true, "#lists .evcard", T.lookCards, (page) => page.locator("#evPast summary").click(), true],
  ["look-warning", "events/", true, "#lists .evcard", T.lookSoon, null, true],
  ["key-events", "events/?id=" + B.LIVE_ID, true, "#map .pin", () => T.lookPage("plain"), (page) => page.locator("#labelsBtn").click()],
  ["key-cats", "cats/", true, "#caTab_stations", T.catsMap, async (page) => { await page.locator("#caTab_stations").click(); await page.locator("#caLabelsBtn").click(); }],
  ...T.MAPS.map(([n, url, box, , rpc, act]) => ["map-" + n, url, true, "#view", rpc, async (page) => {
    if (act) await act(page);
    await page.locator(box).evaluate((m) => m.scrollIntoView({ block: "center" }));
  }]),
  ["privacy", "legal/privacy/", false, "main", () => ({})],
];

const OFF_LABELS = { bookings: { name: { en: "Island Courts", ar: "ملاعب الجزيرة" }, title: { en: "Island Courts, Pitches and Meeting Rooms", ar: "ملاعب الجزيرة وقاعات الاجتماعات والأنشطة" } },
  pets: { name: { en: "Our Pets", ar: "حيواناتنا" }, title: { en: "Pets and Other Animals in Our Community", ar: "الحيوانات الأليفة لدى جميع سكان الحي كله" } } };
const press = (...sels) => async (page) => { for (const x of sels) await page.locator(x).first().click(); };
// CMP-d: Organizer Tools → Places, and a made-up file with ready, refused and developer rows
const placesAdmin = () => Object.fromEntries(Object.entries(B.placesAdminBackend().rpc).filter(([k]) => /^jc_admin_(place|court_status|community_homes)/.test(k)));
const PLACE_FILE = ["ref,name_en,group,kind,lat,lng,status,source", "s-001,Corner Market (sample),shops,supermarket,,,,", "n-1,Reed Kiosk (sample),shops,shop,24.531,54.431,open,developer",
  "n-2,Mud Fort (sample),shops,castle,,,,", ",Sand Café (sample),food,cafe,,,,", "n-3,Far Beach (sample),marina,beach,54.431,24.531,,"].join("\n");
const placeImport = async (page) => {
  await press("#plOpen", "#plImport")(page);
  await page.locator("#plFile").setInputFiles({ name: "places.csv", mimeType: "text/csv", buffer: Buffer.from(PLACE_FILE) });
  await page.locator("#plReadyRows summary").click();
};
const market = (opts) => () => marketBackend(Object.assign({ borrow: true, listings: MK_ROWS.concat(MK_OWN).map((l) => Object.assign({}, l)) }, opts)).rpc;
const noHome = (me) => () => ({ jc_me_get: (a, c) => (c.signedIn ? ok(me) : raise("NOT_SIGNED_IN")) });
// Sign-up (RB3-h2): a server with a push key, so Stay in the loop is a step (4 in all), and all of Jubail's villages, their long names too
const signUp = (me) => () => Object.assign(noHome(me)(), { jc_push_status: () => ok({ public_key: "BKey", this_device: false, devices: 0, kinds: [] }),
  jc_config_get: () => ok(Object.assign({}, CONFIG, { villages: B.H26_CONFIG.villages })), jc_home_pin_set: () => ok(MEMBER) });
// press, wait for what must come, then the page's end: a whole-page picture draws the bottom bar there, over nothing
const toEnd = (shows, ...sels) => async (page) => {
  await press(...sels)(page);
  await page.locator(shows).waitFor();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
};
const digest = (o) => () => Object.assign(events(), config(ALL), digestBackend(Object.assign({ keys: EVERY, email: "a•••@neighbourhood-association.example.com" }, o)).rpc);
const loopDigest = (o) => () => Object.assign(signUp(MEMBER_NO_PIN)(), digestBackend(Object.assign({ email: "a•••@neighbourhood-association.example.com" }, o)).rpc);
// My Home (RB3-h1): a long email; a full household with a long home, long names and two events; a home without a pin
const HOME_LONG = Object.assign({}, MEMBER.home, { type: "apartment", building: "Building 12", number: "1204", members: [
  { you: true, name: "Alexandria Montgomery-Fitzgerald", joined_at: "x" }, { you: false, name: "Mohammed Abdulrahman Al Mansoori", joined_at: "x" },
  { you: false, name: "ليلى", joined_at: "x" }, { you: false, name: "a***@example.com", joined_at: "x" }] });
const YEAR = [{ event_id: B.PAST_ID, title_en: "Halloween 2026", title_ar: null, starts_at: "2026-10-30T20:00:00Z" },
  { event_id: B.LIVE_ID, title_en: "The Jubail Island neighbourhood winter market and family picnic", title_ar: "سوق الشتاء ونزهة العائلات السنوية لسكان جزيرة الجبيل في حديقة الواجهة البحرية", starts_at: "2026-12-05T12:00:00Z" }];
const myHome = (me) => () => Object.assign(events(), config(["events", "pets"]), noHome(me)(), { jc_my_history: () => ok(YEAR) });
// a home without a pin opens on the pin screen, so its Household is only seen right after joining it by invite
const joinNoPin = () => {
  let me = MEMBER_NO_HOME;
  return Object.assign(myHome(MEMBER_NO_PIN)(), { jc_me_get: (a, c) => (c.signedIn ? ok(me) : raise("NOT_SIGNED_IN")),
    jc_invite_accept_v2: () => { me = MEMBER_NO_PIN; return ok({ status: "joined", me }); } });
};
const LONG_EMAIL = Object.assign({}, MEMBER, { account: { email: "alexandria.montgomery-fitzgerald.jubail@example-household.com", display_name: "Alexandria" } });
const protocols = () => Object.assign(T.catsMap(), protocolsRpc(["cats"], { pages: PROTOCOLS_CALM }).rpc);
const tools = () => Object.assign(events(), B.adminBackend({ scopes: ["community", "events"] }).rpc, config(["events", "bookings", "pets", "community"]));
// Organizer Tools' Events with all six states an event can have (RB3-i): draft, coming soon, open, paused, ended, closed; the paused one has a
// long name and place
const eventStates = () => {
  const ev = (n, slug, title_en, title_ar, more) => Object.assign({ id: `abababab-0000-4000-8000-00000000000${n}`, slug, title_en, title_ar, status: "live", signups_open: true,
    starts_at: "2099-03-0" + n + "T14:00:00Z", features: {}, payload_schema: { fields: {} }, entries: 3 }, more);
  const place = { kind: "venue", venue_lat: 24.531, venue_lng: 54.432 };
  return Object.assign(tools(), B.adminBackend({ scopes: ["community", "events"], extraEvents: [
    ev(1, "spring-fair", "Spring Fair", "معرض الربيع", { signups_open: false, coming_soon: true, entries: 0 }),
    ev(2, "long-name", "Neighbourhood Yard Sale and Children's Toy Exchange Morning", "سوق الحي للمقتنيات المستعملة وتبادل ألعاب الأطفال صباح السبت", Object.assign({ signups_open: false,
      venue_name_en: "The shaded lawn behind the community centre", venue_name_ar: "المساحة المظللة خلف المركز المجتمعي" }, place)),
    ev(3, "quiz", "Quiz Night", "ليلة المسابقات", { starts_at: "2026-11-05T14:00:00Z", ended: true, closes_at: "2026-11-08T09:00:00Z" }),
  ] }).rpc, config(["events", "bookings", "pets", "community"]));
};
// App Health with every icon it has: fine, needs a look, failed, couldn't check (LGT-c)
const appHealth = () => B.adminBackend({ scopes: ["community"], owner: true, report: Object.assign(B.healthReport(), {
  snapshot: { last_at: null, age_minutes: 300, stale: true }, storage: { bytes: "lots", limit_bytes: 1073741824 }, traffic: { hits_24h: 0, counter_suspect: true } }) }).rpc;
// DIG-c3: the digest in App Health at its longest: Commons stopped it, codes stopped, every kind of warning, big numbers; and as it is before the first digest
const digAt = new Date(Date.now() - 3 * 3600e3).toISOString();
const digHealth = (over) => B.adminBackend({ scopes: ["community"], owner: true, dig: B.digestHealth(over) }).rpc;
const digBad = () => digHealth({ red: ["hold", "no_run", "run_open", "alarms", "codes", "watch"], hold: { id: 1, by_hand: false, at: digAt }, communities_on: 12,
  alarms: ["bounces", "reports", "refused", "strangers", "check", "code_account", "code_report", "count", "webhook"].map((what, i) => ({ id: i + 1, what, why: what === "refused" ? "limit" : null, at: digAt })),
  readers: { daily: 412, weekly: 538 }, last_run: { day: "2026-12-30", over: false, sent: 811, failed: 104, nothing: 35 },
  week: { sent: 5677, failed: 104, bounced: 61, reported: 12, stopped: 48, confirmed: 197 }, codes: { today: 70, resend_today: 96, full: false, over: "codes" }, accepted_at: digAt, blocked: 14 });
// every kind of For You card: news with Seen, a parcel with all three buttons and one with only Got It, to-dos, the two first steps and the
// notifications card with Dismiss, a return due and one overdue, a booking today
const homeCards = () => {
  const day = B.hubDay(0), parcel = (n, more) => Object.assign({ id: `a1a1a1a1-0000-4000-8000-00000000000${n}`, at: B.hubAgo(n), village: "ain-al-maha",
    type: "villa", building: null, number: "9", lat: null, lng: null, whatsapp: null }, more);
  const b = B.inbBackend({ scopes: ["cats", "events"], orgTodo: { n: 2 }, forMe: Object.assign({}, B.HUB_FULL, {
    booking: Object.assign({}, B.HUB_FULL.booking, { starts_at: day + "T14:00:00Z", ends_at: day + "T15:00:00Z" }),
    parcels: [parcel(1, { lat: 24.5304, lng: 54.4324, whatsapp: "+971501234567" }), parcel(2, { number: "31" })] }) });
  return Object.assign({}, b.rpc, { jc_push_status: () => ok({ public_key: "BKey", this_device: false, devices: 0, kinds: [] }), jc_me_get: (a, c) => {
    const r = b.rpc.jc_me_get(a, c);
    return r.status === 200 ? ok(Object.assign({}, r.body, { home: Object.assign({}, r.body.home, { pin_set_at: null }), account: Object.assign({}, r.body.account, { joined_at: B.hubAgo(24) }) })) : r;
  } });
};
// Bookings (RB3-d): an organizer's cards with a walk-on place; a court's day with every kind of slot, three of them over, whatever the hour
const placeCards = () => Object.assign(B.courtsBackend().rpc, { jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: ["bookings"] })) : raise("NOT_SIGNED_IN")) });
const courtDay = (first, states) => () => Object.assign(B.courtsBackend().rpc, { jc_facility_day: () => {
  const hour = Math.floor(Date.now() / 36e5) * 36e5, home = { village: "seef-al-jubail", type: "villa", building: null, number: "40" };
  return ok({ slots: states.map((state, i) => ({ starts_at: new Date(hour + (first + i) * 36e5).toISOString(), ends_at: new Date(hour + (first + i + 1) * 36e5).toISOString(), state,
    booking_id: state === "mine" ? "bk-" + i : null, home: state === "booked" ? home : null, is_private: state === "mine" ? true : null, block_id: null, block_reason: state === "blocked" ? "Cleaning" : null })) });
} });
const DAY = ["free", "booked", "blocked", "booked", "free", "mine", "booked", "blocked", "free", "free"];
// forms, pop-up windows, empty screens and error messages (LGT-c)
const MORE = [
  ["home-for-you", "", true, "#fyList a.fy", () => B.hubBackend({ scopes: ["cats"], forMe: B.HUB_FULL }).rpc, null, true],
  // the Commons home with every kind of card, unfolded, and with none (RB3-b)
  ["home-cards", "", true, "#fyList [data-parcel]", homeCards, press("#fyMore"), true],
  ["home-quiet", "", true, "#fyEmpty", () => Object.assign(B.hubBackend({ scopes: ["bookings"] }).rpc, config(["events"])), null, true],
  ["join", "account/?view=join", false, "#code", () => ({})],
  ["sign-in-error", "account/", false, "#email", () => ({}), press("#go")],
  // sign-up (RB3-h2): its four steps, an apartment, an error, the invite question; then the same form for a home that is there already
  ["create-account", "account/?view=join", false, "#code", () => ({}), async (page) => { await page.locator("#code").fill("ABCD-EFGH-JK"); await toEnd("#dname", "#go")(page); }, true],
  ["your-home", "home/", true, "#form .villages", signUp(MEMBER_NO_HOME), toEnd("#go"), true],
  ["your-home-apartment", "home/", true, "#form .villages", signUp(MEMBER_NO_HOME), toEnd("#building", '[data-village="seef-al-jubail"]', '[data-type="apartment"]'), true],
  ["your-home-error", "home/", true, "#form .villages", signUp(MEMBER_NO_HOME), toEnd("#msg.err", "#go"), true],
  ["your-home-details", "home/", true, "#toEdit", signUp(MEMBER), toEnd("#back", "#toEdit"), true],
  ["set-pin", "home/?view=pin", true, ".pinmap .ring", signUp(MEMBER_NO_PIN), toEnd("#savePin"), true],
  ["invite-question", "home/?invite=TOKEN_abcdefghijklmnop", true, "#inviteYes", signUp(MEMBER_NO_HOME), toEnd("#inviteNo"), true],
  ["stay-in-the-loop", "home/?view=pin", true, "#savePin", signUp(MEMBER_NO_PIN), toEnd("#loop", "#savePin"), true],
  ["my-home-account", "home/?tab=account", true, '[role="tabpanel"]', () => Object.assign(events(), config(["events"]), noHome(LONG_EMAIL)()), null, true],
  ["my-home-full", "home/", true, "#history a", myHome(Object.assign({}, MEMBER, { home: HOME_LONG })), null, true],
  ["my-home-no-pin", "home/?invite=TOKEN_abcdefghijklmnop", true, "#inviteYes", joinNoPin, press("#cnsHome", "#inviteYes", "#view .status.warn"), true],
  ["app-notifications", "home/?tab=app#notifications", true, "#pushSec", () => Object.assign(events(), config(ALL)), null, true],
  // DIG-c1: the digest's settings, with every section and a long address
  // DIG-c2: the digest's box in Stay in the loop: not ticked, ticked, waiting for the code, on
  ["digest-loop-off", "home/?view=pin", true, "#savePin", loopDigest({}), toEnd("#digBox", "#savePin"), true],
  ["digest-loop-ticked", "home/?view=pin", true, "#savePin", loopDigest({}), toEnd("#digAsk", "#savePin", "#digBox"), true],
  ["digest-loop-code", "home/?view=pin", true, "#savePin", loopDigest({ state: "waiting", how: "weekly", lang: "en", code: { state: "sent" } }), toEnd("#digCode", "#savePin"), true],
  ["digest-loop-on", "home/?view=pin", true, "#savePin", loopDigest({ state: "on", how: "weekly", lang: "en", day: 3 }), toEnd("#digState", "#savePin"), true],
  ["digest-row", "home/?tab=app#notifications", true, "#appDigest", digest({}), null, true],
  ["digest-off", "home/?tab=app#digest", true, "#digWhen", digest({}), toEnd("#digAsk"), true],
  ["digest-code", "home/?tab=app#digest", true, "#digCode", digest({ state: "waiting", how: "weekly", lang: "en", code: { state: "sent" } }), toEnd("#digOff"), true],
  ["digest-on", "home/?tab=app#digest", true, "#digOff", digest({ state: "on", how: "weekly", lang: "en", day: 3, off: ["borrow"] }), toEnd("#digOff"), true],
  ["digest-paused", "home/?tab=app#digest", true, "#digOff", digest({ state: "bounced", how: "daily", lang: "ar", code: { state: "blocked" } }), toEnd("#digOff"), true],
  ["app-bar", "home/?tab=app#bar", true, "#shellSec", () => Object.assign(events(), config(ALL)), null, true],
  ["app-feedback", "home/?tab=app#feedback", true, "#fbForm", () => Object.assign(events(), config(ALL)), null, true],
  ["event-signup", "events/?id=" + B.LIVE_ID + "&tab=mine", true, "#body .btn", () => T.lookPage("plain"), null, true],
  ["event-day", "events/?id=" + B.DAY_ID + "&tab=mine", true, "#live", () => B.dayBackend().rpc, null, true],
  ["events-cards", "events/", true, "#lists .evcard", () => Object.assign(T.eventCards(), config(["events"])), press("#evPast summary"), true],   // every kind of card, all unfolded (RB3-c)
  ["events-empty", "events/", true, "#lists", () => Object.assign(events(), config(["events"]), { jc_events_list: () => ok([]) })],
  ["events-error", "events/", true, "#view", () => Object.assign(events(), config(["events"]), { jc_events_list: () => raise("UNKNOWN") })],
  ["booking-window", "bookings/?court=" + B.COURT_ID, true, "#bkEarly, #bkSlots", () => B.courtsBackend().rpc, press("#bkDays [data-day]:nth-child(2)", "[data-bkbook]")],   // tomorrow: after 21:00 today has no slot left to book
  ["bookings-cards", "bookings/", true, "#bkCourts li", placeCards, press("#bkWhy"), true],
  ["court-day", "bookings/?court=" + B.COURT_ID, true, "li.slot-mine", courtDay(-3, DAY), null, true],
  ["court-early", "bookings/?court=" + B.COURT_ID, true, "li.slot-mine", courtDay(-3, DAY), press("#bkEarlyLine", "#bkWhy"), true],
  ["court-over", "bookings/?court=" + B.COURT_ID, true, "#bkNone", courtDay(-5, ["free", "free", "mine", "booked"]), null, true],
  ["my-bookings", "bookings/?tab=mine", true, "#view", () => B.courtsBackend().rpc],
  ["pet-missing", "pets/?pet=" + B.petId(3), true, "#view h1", () => B.petsBackend().rpc, null, true],
  ["pets-cards", "pets/", true, "#ptMissing li", petCards, null, true],
  ["pets-mine", "pets/?tab=mine", true, "#ptMine li", petCards, null, true],
  ["pet-missing-about", "pets/?pet=" + B.petId(7) + "&show=about", true, "#ptFacts", petCards, null, true],
  ["pet-missing-new", "pets/?pet=" + B.petId(2), true, "#ptWaAny", () => B.petsBackend().rpc, null, true],
  ["pet-home", "pets/?pet=" + B.petId(9), true, "#ptFacts", petCards, null, true],
  ["pet-form", "pets/?tab=mine", true, "#ptAdd", () => B.petsBackend().rpc, press("#ptAdd"), true],
  ["cats-report", "cats/?report=1", true, "#rpNote", () => Object.assign(cats(), config(["cats"])), null, true],
  ["cats-add", "cats/", true, "#caAddCat", T.catsMap, press("#caAddCat"), true],
  ["cats-chip", "cats/", true, "[data-cat]", chipped, toEnd("#caHealth", "[data-cat]"), true],                 // CC-9
  ["cats-chip-edit", "cats/", true, "[data-cat]", chipped, toEnd("#caCChipNo", "[data-cat]", "#caEditCat"), true],
  ["cats-security-ref", "cats/", true, "#caTab_stations", chipped, toEnd("[data-secref]", "#caTab_stations"), true],
  ["cats-security-ref-edit", "cats/", true, "#caTab_stations", chipped, toEnd("#caSecRef", "#caTab_stations", "[data-edit]"), true],
  ["market-listing", "marketplace/?listing=" + mkId(1), true, "#mkWa", market(), null, true],
  ["market-post", "marketplace/", true, "#mkPost", market(), press("#mkPost"), true],
  ["market-empty", "marketplace/", true, "#view", market({ listings: [] })],
  ["borrow", "marketplace/?tab=borrow", true, "#mkList li", market(), null, true],
  ["market-mine", "marketplace/?tab=mine", true, "#mkMine li", market({ borrowing: MK_BORROWING }), null, true],
  ["market-free", "marketplace/?listing=" + mkId(2), true, "#mkWa", market(), null, true],
  ["market-own", "marketplace/?listing=" + mkId(21), true, "#mkOwner", market(), null, true],
  ["borrow-item", "marketplace/?listing=" + mkId(4) + "&tab=borrow", true, "#mkBAsk", market(), null, true],
  ["borrow-lent", "marketplace/?listing=" + mkId(5) + "&tab=borrow", true, "#mkBLentNow", market(), null, true],
  ["community-homes", "community/", true, "#cmTab_homes", () => B.communityBackend().rpc, press("#cmTab_homes")],
  ["community-info", "community/", true, "#cmTab_info", () => B.communityBackend().rpc, press("#cmTab_info", "#cmInfo .setrow")],
  ["community-empty", "community/", true, "#cmEmpty", () => B.communityBackend({ homes: [] }).rpc],
  ["community-error", "community/", true, "#cmErr", () => B.communityBackend({ homesFail: "UNKNOWN" }).rpc],
  // CMP-b: the Places tab with every status, courts and a long name; Filters with some off; Map Labels; the lines when lists fail
  ["community-places", "community/", true, "#cmTab_places", () => B.placesBackend().rpc, press("#cmTab_places", "#cmComing > summary"), true],
  ["community-places-search", "community/", true, "#cmTab_places", () => B.placesBackend().rpc, async (page) => { await page.locator("#cmTab_places").click(); await page.locator("#cmQ").fill("1"); }, true],
  ["community-places-empty", "community/", true, "#cmTab_places", () => B.communityBackend().rpc, press("#cmTab_places")],
  ["community-filters", "community/", true, "#cmFiltersBtn", () => B.placesBackend().rpc, press("#cmFiltersBtn", '[data-group="sport"]', "#cmOpenOnly")],
  ["community-labels", "community/", true, "#cmFiltersBtn", () => B.placesBackend().rpc, press("#cmLabelsBtn")],
  // CMP-c: Report Status on a place, its pin step, what the answer did; a court closed for now, with counts, that can still be booked
  ["community-report", "community/", true, "#cmTab_places", () => B.placesBackend().rpc, press("#cmTab_places", '[data-report^="p-"]')],
  ["community-report-pin", "community/", true, "#cmTab_places", () => B.placesBackend().rpc, press("#cmTab_places", '[data-report^="p-"]', '[name="cmRpKind"][value="pin"]', "#cmReportSend")],
  ["community-report-said", "community/", true, "#cmTab_places", () => B.placesBackend().rpc, press("#cmTab_places", '[data-report^="p-"]', '[name="cmRpKind"][value="temp_closed"]', "#cmReportSend")],
  ["community-counts", "community/", true, "#cmTab_places", () => B.placesBackend({ places: B.CM_REPORTED, courtRows: B.CM_COURT_ROWS }).rpc, press("#cmTab_places"), true],
  ["community-lists-fail", "community/", true, "#cmPlErr", () => B.placesBackend({ placesFail: "UNKNOWN", courtsFail: "UNKNOWN" }).rpc],
  ["organizer-event", "admin/?tab=events", true, "#newEv", tools, press("#newEv"), true],
  ["organizer-states", "admin/?tab=events&show=all", true, 'li[data-event="quiz"]', eventStates, null, true],
  // as the platform's owner sees it: with Platform Metrics
  ["organizer-community", "admin/?tab=community", true, "#metOpen", () => Object.assign(tools(), B.adminBackend({ scopes: ["community", "events"], owner: true }).rpc,
    config(["events", "bookings", "pets", "community"])), null, true],
  ["organizer-banner", "admin/?tab=banner", true, "#bannerText", tools],
  ["organizer-info", "admin/?tab=community", true, "#ciOpen", () => B.infoAdminBackend().rpc, press("#ciOpen", "[data-ciedit]"), true],
  ["organizer-places", "admin/?tab=community", true, "#plOpen", () => B.placesAdminBackend().rpc, press("#plOpen"), true],                              // CMP-d
  ["organizer-place", "admin/?tab=community", true, "#plOpen", () => B.placesAdminBackend().rpc, press("#plOpen", "#plTab-all", '[data-plb="edit"]'), true],
  ["organizer-place-import", "admin/?tab=community", true, "#plOpen", () => B.placesAdminBackend().rpc, placeImport, true],
  ["organizer-health", "admin/?tab=community", true, "#healthOpen", appHealth, press("#healthOpen", ".hrow.unknown"), true],
  ["organizer-health-digest", "admin/?tab=community", true, "#healthOpen", digBad, toEnd("#dghResume", "#healthOpen"), true],
  ["organizer-health-digest-held", "admin/?tab=community", true, "#healthOpen", () => digHealth(), toEnd("#dghResume", "#healthOpen"), true],
  ["metrics", "admin/metrics/", true, "#view", () => Object.assign(B.adminBackend({ owner: true, scopes: ["community"] }).rpc, metricsRpc().rpc), null, true],
  ["metrics-open", "admin/metrics/", true, "#metPen", () => Object.assign(B.adminBackend({ owner: true, scopes: ["community"] }).rpc, metricsRpc().rpc),
    press(...["Weeks", "Ret", "Funnel", "Src", "Mod"].map((k) => `#met${k} > summary`)), true],
  ["help-article", "help/events/", false, "main", () => config(ALL), null, true],
  ["terms", "legal/terms/", false, "main", () => ({})],
  // CC-8c: Protocols as a coordinator sees it (every label), a page with each button, the editor with a row open
  ["cats-protocols", "cats/?tab=protocols", true, "#caPro .setrow", protocols, null, true],
  ["cats-protocol", "cats/?tab=protocols", true, "#caPro .setrow", protocols, press("#caPro .setrow"), true],
  ["cats-protocols-edit", "cats/?tab=protocols", true, "#caPro .setrow", protocols, press("#caProEdit", "[data-ciedit]", "[data-rowedit]"), true],
  // RB3-j: a switched-off section under a 40-letter name, others open; everything off, as a community admin sees it
  ["off-section", "bookings/", true, "#bkOff", () => ({ jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: on(ALL.filter((k) => k !== "bookings")), labels: OFF_LABELS })) }), null, true],
  ["off-admin", "events/", true, "#offModules", () => Object.assign(B.adminBackend({ scopes: ["community"] }).rpc, config([])), null, true],
  // DIG-b2: the page speaks the link's language, not the phone's; the longest button on top
  ["email", (lang) => "email/#" + "0".repeat(32) + "-weekly-" + lang + "-daily", false, "#emAsk", () => ({})],
  ["email-dead", "email/", false, "#emDead", () => ({})],
];
const OWN_ME = /^(organizer|off-admin|metrics|home$|home-for-you|home-cards|home-quiet|events-cards|bookings-cards|key-cats|map-cats|cats-add|cats-chip|cats-security-ref|cats-protocol|your-home|set-pin|invite-question|stay-in-the-loop|digest-loop|my-home-(account|full|no-pin))/;

// draw one row: the stubs, the language, signed in or not, then whatever it presses
async function drawScreen(page, expect, stubBackend, row, { lang = "en", light = false } = {}) {
  const [name, url, member, ready, rpc, act] = row, r = rpc();
  if (!OWN_ME.test(name)) delete r.jc_me_get;                                      // the stub's plain member
  await stubBackend(page, { rpc: r });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  if (light) await T.goLight(page);
  if (member) await B.signIn(page);
  await page.goto(typeof url === "function" ? url(lang) : url);
  await expect(page.locator(ready).first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  if (act) await act(page);
  await page.waitForLoadState("networkidle");
}
module.exports = { SCREENS: SCREENS.concat(MORE), drawScreen, press, placesAdmin };
