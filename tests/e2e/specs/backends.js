// Shared stub backends for the events and organizer screens — used by the specs and by
// shots/ (the /shot screenshot harness), so both see the same fake data.
const { expect } = require("@playwright/test");
const { ok, raise, MEMBER, CONFIG } = require("./stub");

// ── Events (T5.1) ──
const LIVE_ID = "11111111-1111-4111-8111-111111111111";
const PAST_ID = "22222222-2222-4222-8222-222222222222";
const SCHEMA = { fields: {
  treats: { type: "enum", values: ["candy", "non_food", "both"], required: true },
  handout: { type: "enum", values: ["door", "self_serve"], required: true },
  pets_ok: { type: "bool" },
} };
const LIVE = { id: LIVE_ID, slug: "national-day-2026", title_en: "National Day Gathering", title_ar: "اليوم الوطني",
  description_en: "Flags up, doors open.", starts_at: "2026-12-02T14:00:00Z", status: "live", signups_open: true,
  features: {}, theme: {}, payload_schema: SCHEMA, safety: {} };
const PAST = { id: PAST_ID, slug: "halloween-2026", title_en: "Halloween 2026", starts_at: "2026-10-30T20:00:00Z",
  ends_at: "2026-10-31T19:59:00Z", status: "archived", signups_open: false, features: { giant_switch: true },
  payload_schema: { fields: { treats: { type: "enum", values: ["candy", "non_food", "both"], required: true } } } };
const ENTRIES = [
  { id: "e1", mine: false, village: "seef-al-jubail", type: "villa", building: null, number: "3", lat: 24.531, lng: 54.431,
    payload: { treats: "candy", handout: "door" }, note: "Ring twice" },
  { id: "e2", mine: false, village: "ain-al-maha", type: "townhouse", building: null, number: "40", lat: null, lng: null,
    payload: { treats: "both", handout: "self_serve" }, note: null },
];
const STATS = { homes: 124, done: 33, by_village: { "souk-al-jubail": 44, "ain-al-maha": 21, "seef-al-jubail": 26 },
  by_type: { villa: 96, townhouse: 28 }, payload: { treats: { candy: 102, both: 19, non_food: 3 } },
  legacy: { source: "hand-recorded" } };

// ── T5.2 PR 5a: pins + looks ──
// Halloween-parity pins: icon question (teal = allergy-friendly), ring question, done / reported homes.
const PIN_SCHEMA = { fields: {
  treats: { type: "enum", values: ["candy", "non_food", "both"], required: true, pin: "glyph",
    labels_en: { candy: "Candy only", non_food: "Non-food", both: "Both" },
    glyphs: { candy: "🍬", non_food: "🎃", both: "🍬🎃" }, allergy_friendly: ["non_food"] },
  entrance: { type: "enum", values: ["front", "garden", "both"], required: true, pin: "ring",
    labels_en: { front: "Front gate", garden: "Garden gate", both: "Both gates" }, ring_split: ["both"] },
} };
const home = (id, n, lat, payload, extra) => Object.assign({ id, mine: false, village: "seef-al-jubail", type: "villa",
  building: null, number: n, lat, lng: 54.431, payload, note: null, live_state: "active", supply_level: null, reported_out: false }, extra || {});
const PIN_ENTRIES = [
  home("a", "1", 24.521, { treats: "candy", entrance: "front" }),
  home("b", "2", 24.526, { treats: "non_food", entrance: "garden" }),
  home("c", "3", 24.531, { treats: "both", entrance: "both" }, { live_state: "done" }),
  home("d", "4", 24.536, { treats: "candy", entrance: "front" }, { reported_out: true }),
  home("m", "12", 24.541, { treats: "candy", entrance: "garden" }, { mine: true }),
  home("e", "5", 24.546, { treats: "both", entrance: "both" }),
];
function pinEvent(extra, entries) {
  return { event: Object.assign({}, LIVE, { kind: "homes", look: "halloween", payload_schema: PIN_SCHEMA,
    features: { giant_switch: true, crowd_reports: true } }, extra || {}), mine: null, stats: null, entries: entries || PIN_ENTRIES };
}
// Haq al Laila: nut-free is the allergy-friendly choice, so 🧡 shows teal
const HAQ_SCHEMA = { fields: {
  treats: { type: "enum", values: ["mix", "nut_free", "both"], required: true, pin: "glyph",
    labels_en: { mix: "Sweets & nuts", nut_free: "Nut-free", both: "Both" },
    glyphs: { mix: "🥜", nut_free: "🧡", both: "🥜🧡" }, allergy_friendly: ["nut_free"] },
  entrance: PIN_SCHEMA.fields.entrance,
} };
const HAQ_ENTRIES = PIN_ENTRIES.map((e, i) => Object.assign({}, e,
  { payload: Object.assign({}, e.payload, { treats: ["mix", "nut_free", "both", "nut_free", "mix", "both"][i] }) }));
const PINS_ID = "88888888-8888-4888-8888-888888888888";
const HAQ_ID = "99999999-9999-4999-8999-999999999999";
const PINS_EVENT = pinEvent({ id: PINS_ID, slug: "halloween-2027", title_en: "Halloween 2027" });
const HAQ_EVENT = pinEvent({ id: HAQ_ID, slug: "haq-al-laila-2027", title_en: "Haq al Laila", title_ar: "حق الليلة",
  look: "haq_al_laila", payload_schema: HAQ_SCHEMA }, HAQ_ENTRIES);

// ── R2b-2: holiday lights (a homes event, each decorated home a stop) with its safety box on ──
const LIGHTS_SCHEMA = { fields: {
  view: { type: "enum", values: ["street", "garden", "both"], required: true, pin: "ring",
    labels_en: { street: "The street", garden: "The garden", both: "Both" }, ring_split: ["both"] },
  lights: { type: "enum", values: ["warm", "colour", "music"], required: true, pin: "glyph",
    labels_en: { warm: "Warm white", colour: "Colourful", music: "Lights and music" },
    glyphs: { warm: "💡", colour: "🌈", music: "🎸" } },
} };
const LIGHTS_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LIGHTS_SAFETY = { phone: "+971 2 555 0100", meeting_en: "The clubhouse gate", meeting_ar: "بوابة النادي" };
const LIGHTS_ENTRIES = PIN_ENTRIES.map((e, i) => Object.assign({}, e, {
  payload: { view: ["street", "garden", "both", "street", "garden", "both"][i], lights: ["warm", "colour", "music", "warm", "music", "colour"][i] } }));
const LIGHTS_EVENT = pinEvent({ id: LIGHTS_ID, slug: "holiday-lights-2026", title_en: "Holiday Lights", title_ar: "أضواء الزينة",
  description_en: "Walk the lit streets — every pin is a decorated home.", description_ar: "تجوّلوا في الشوارع المضاءة — كل دبوس منزل مزيَّن.",
  look: "holiday_lights", payload_schema: LIGHTS_SCHEMA, features: { giant_switch: true, safety: true }, safety: LIGHTS_SAFETY }, LIGHTS_ENTRIES);

// ── T5.2 PR 5b: event day ──
// A treat night happening NOW (started 1 h ago, ends in 3 h), this home signed up, every feature on.
// Keeps state like the real RPCs: the switch + supply on this home's entry, reports (going "done"
// clears them), and the household's "we're not out". opts.startsIn moves the start (ms from now).
const DAY_ID = "66666666-6666-4666-8666-666666666666";
function dayBackend(opts = {}) {
  const now = Date.now(), startsIn = opts.startsIn != null ? opts.startsIn : -3600e3;
  const st = { live: "active", supply: opts.supply != null ? opts.supply : null, reportsOpen: opts.reportsOpen || 0, gets: 0,
    status: opts.status || "in", orgAdjusted: opts.orgAdjusted || null, orgWithdrawn: opts.orgWithdrawn || null,   // R2b-1
    others: PIN_ENTRIES.filter((e) => !e.mine).map((e) => Object.assign({}, e)) };
  const event = pinEvent(Object.assign({ id: DAY_ID, slug: "halloween-tonight", title_en: "Halloween Tonight",
    starts_at: new Date(now + startsIn).toISOString(), ends_at: new Date(now + startsIn + 4 * 3600e3).toISOString(),
    features: { giant_switch: true, supply: true, crowd_reports: true } }, opts.event || {})).event;
  const mineEntry = PIN_ENTRIES.find((e) => e.mine);
  const get = () => ({
    event, stats: null,
    mine: Object.assign({ id: "m", status: st.status, payload: mineEntry.payload, note: null, live_state: st.live, supply_level: st.supply,
            org_note: null, hidden: false, reports_locked_until: null, spot: null, reports_open: st.reportsOpen },
            // R2b-1 keys; opts.oldServer = a server from before R2b-1 (no keys at all)
            opts.oldServer ? {} : { org_adjusted_at: st.orgAdjusted, org_withdrawn_at: st.orgWithdrawn }),
    entries: st.others.concat(st.status === "in" ? [Object.assign({}, mineEntry, { live_state: st.live, supply_level: st.supply })] : []),
  });
  const feat = (k) => event.features[k] === true;
  return {
    st, event,
    rpc: Object.assign({
      // the reply is what the server held when the request ARRIVED; st.hold (a Promise) answers it late
      jc_event_get: async () => {
        st.gets++;
        const reply = st.getFails ? raise("UNKNOWN") : ok(get()), hold = st.hold;
        if (hold) await hold;
        return reply;
      },
      jc_entry_live_set: (a) => {
        if (a.p_state != null && !feat("giant_switch")) return raise("FEATURE_OFF");
        if (a.p_supply != null && !feat("supply")) return raise("FEATURE_OFF");
        if (a.p_state != null) st.live = a.p_state;
        if (a.p_supply != null) st.supply = a.p_supply;
        if (a.p_state === "done") st.reportsOpen = 0;
        st.orgAdjusted = null;                  // R2b-1: the household acted
        return ok(get());
      },
      // R2b-1: tap the pressed level again
      jc_entry_supply_clear: () => {
        if (!feat("supply")) return raise("FEATURE_OFF");
        st.supply = null; st.orgAdjusted = null;
        return ok(get());
      },
      jc_entry_reports_clear: () => { st.reportsOpen = 0; return ok(get()); },
      jc_entry_report: (a) => {
        if (a.p_entry === "m") return raise("OWN_ENTRY");
        const e = st.others.find((x) => x.id === a.p_entry);
        if (!e) return raise("NOT_FOUND");
        if (e.live_state === "done") return raise("ALREADY_DONE");
        if (opts.reportError) return raise(opts.reportError);
        return ok({ reported: true });
      },
    }, opts.rpc || {}),
  };
}

// A server that keeps the home's entry like jc_event_signup does: payload + note REPLACED wholesale.
function eventsBackend(opts = {}) {
  const st = { mine: opts.mine || null, signupsOpen: opts.signupsOpen !== false };
  const day = dayBackend({ reportsOpen: 1 });
  const get = () => {
    const entries = ENTRIES.slice();
    if (st.mine && st.mine.status === "in") {
      entries.push({ id: "m", mine: true, village: "ain-al-maha", type: "villa", building: null, number: "12",
        lat: null, lng: null, payload: st.mine.payload, note: st.mine.note });
    }
    return { event: Object.assign({}, LIVE, { signups_open: st.signupsOpen }), mine: st.mine, stats: null, entries };
  };
  return {
    st,
    rpc: Object.assign({
      jc_events_list: () => ok([
        Object.assign({}, LIVE, { homes_in: 37, my_status: st.mine ? st.mine.status : null }),
        Object.assign({}, PAST, { homes_in: 124, my_status: "in" }),
      ]),
      jc_event_get: (a) => a.p_event === PAST_ID
        ? ok({ event: PAST, mine: null, stats: STATS, entries: null })
        : a.p_event === LIVE_ID ? ok(get())
        : a.p_event === PINS_ID ? ok(PINS_EVENT) : a.p_event === HAQ_ID ? ok(HAQ_EVENT)
        : a.p_event === LIGHTS_ID ? ok(LIGHTS_EVENT)                                   // R2b-2
        : a.p_event === DAY_ID ? day.rpc.jc_event_get() : raise("NOT_FOUND"),
      // event day (5b) — /shot can open events/?id=6666… and tap the switch
      jc_entry_live_set: (a) => day.rpc.jc_entry_live_set(a),
      jc_entry_reports_clear: (a) => day.rpc.jc_entry_reports_clear(a),
      jc_entry_report: (a) => day.rpc.jc_entry_report(a),
      jc_entry_supply_clear: (a) => day.rpc.jc_entry_supply_clear(a),
      jc_event_signup: (a) => {
        if (!st.signupsOpen) return raise("SIGNUPS_CLOSED");
        const p = Object.assign({}, a.p_payload); const note = p.note || null; delete p.note;
        st.mine = { id: "m", status: "in", payload: p, note };
        return ok(get());
      },
      jc_entry_withdraw: () => { st.mine = Object.assign({}, st.mine, { status: "withdrawn" }); return ok(get()); },
      jc_my_history: () => ok([{ event_id: PAST_ID, slug: "halloween-2026", title_en: "Halloween 2026",
        starts_at: "2026-10-30T20:00:00Z", event_status: "archived" }]),
      // My Home › Household › Invite (same shape as home.spec's homeBackend) — lets /shot reach the invite panel
      jc_invite_create: () => ok({ token: "TOKEN_abcdefghijklmnop", expires_at: "2026-11-06T10:00:00Z" }),
    }, opts.rpc || {}),
  };
}

// ── Organizer tools (T5.2) ──
const ADMIN_DRAFT_ID = "33333333-3333-4333-8333-333333333333";
const ADMIN_LIVE_ID = "44444444-4444-4444-8444-444444444444";
const ADMIN_PAST_ID = "55555555-5555-4555-8555-555555555555";
const ADMIN_MARKET_ID = "77777777-7777-4777-8777-777777777777";
// a one-place event with numbered spots (T5.2 3b) — pass as opts.extraEvents
const ADMIN_MARKET = { id: ADMIN_MARKET_ID, slug: "kids-market", title_en: "Kids Market", title_ar: null, description_en: null,
  description_ar: null, starts_at: "2026-11-20T12:00:00Z", ends_at: "2026-11-20T15:00:00Z", status: "live", signups_open: true,
  features: {}, theme: {}, safety: {}, kind: "venue", look: "market", venue_name_en: "Central Park", venue_name_ar: null,
  venue_lat: 24.531, venue_lng: 54.432, capacity: 30, spots: true, entries: 2,
  payload_schema: { fields: { selling: { type: "enum", values: ["toys_books", "food"], required: true,
    label_en: "What will you sell?", labels_en: { toys_books: "Toys & books", food: "Food & treats" } } } } };
// jc_admin_entries_list rows (T5.2 3b shape), per event
function adminEntries() {
  const base = { type: "villa", building: null, payload: {}, note: null, live_state: null, supply_level: null,
    hidden: false, org_note: null, spot: null, reports_open: 0, status: "in", event_lat: null, event_lng: null,
    created_at: "2026-11-04T08:00:00Z", updated_at: "2026-11-04T08:00:00Z" };
  return {
    [ADMIN_LIVE_ID]: [
      Object.assign({}, base, { id: "a1", home_id: "h-a1", village: "ain-al-maha", number: "12", home_lat: 24.5302, home_lng: 54.4322,
        payload: { treats: "candy" }, note: "=HYPERLINK(\"x\")", reports_open: 2 }),
      Object.assign({}, base, { id: "a2", home_id: "h-a2", village: "ain-al-maha", number: "14", home_lat: null, home_lng: null,
        payload: { treats: "candy" }, org_note: "Pin looks off" }),
      Object.assign({}, base, { id: "a3", home_id: "h-a3", village: "seef-al-jubail", type: "townhouse", number: "7",
        home_lat: 24.53, home_lng: 54.43, event_lat: 24.5311, event_lng: 54.4311, payload: { treats: "candy" }, note: " @SUM(1)" }),
      Object.assign({}, base, { id: "a4", home_id: "h-a4", village: "seef-al-jubail", number: "9", status: "withdrawn",
        home_lat: 24.53, home_lng: 54.43 }),
    ],
    [ADMIN_MARKET_ID]: [
      Object.assign({}, base, { id: "m1", home_id: "h-m1", village: "ain-al-maha", number: "3", home_lat: 24.53, home_lng: 54.43,
        payload: { selling: "food" }, spot: "A1" }),
      Object.assign({}, base, { id: "m2", home_id: "h-m2", village: "seef-al-jubail", number: "5", home_lat: 24.53, home_lng: 54.43,
        payload: { selling: "toys_books" } }),
    ],
    [ADMIN_PAST_ID]: [
      Object.assign({}, base, { id: "p1", home_id: "h-p1", village: "ain-al-maha", number: "1", home_lat: 24.53, home_lng: 54.43 }),
    ],
  };
}

// ── T5.2 PR 6: jc_admin_report, shaped like the live function (2026-11-05); minutes are relative to now ──
function healthReport(over = {}) {
  const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
  return Object.assign({
    generated_at: ago(0),
    snapshot: { last_at: ago(12), age_minutes: 12, stale: false },
    cron: { job_present: true, active: true, last_status: "succeeded", last_run_at: ago(12), last_failure: null },
    failures_since_baseline: { admin_codes: 3, join_codes: 7, baseline_at: "2026-11-04T00:00:00Z", scope: "all communities" },
    rate_limited_now: { admin_unlock: 0, join_pre_membership: 0 },
    state_changes_24h: { live_state: 14, report: 3, signup: 2 },
    notices_open: 2,
    traffic: { hits_24h: 412, counter_suspect: false },
    storage: { bytes: 3355443, limit_bytes: 1073741824, pct: 0.3, alert: false, scope: "whole project" },
    maintenance: {
      orphan_users: { last_at: ago(600), affected: 0, error: null, stale: false, never_run: false },
      photo_purge: { last_at: ago(580), affected: 2, error: null, stale: false, never_run: false },
    },
    push: { sent_24h: { test: 2, event_open: 3 }, gone_24h: 1, oldest_due_minutes: null, backlog: false,   // WP-c
            last_run_at: ago(5), last_run_failed: false, last_error: null },
  }, over);
}
// DIG-c3: jc_digest_health, as live on 2026-12-31: on hold by hand, on nowhere, nothing sent yet
function digestHealth(over = {}) {
  const at = new Date(Date.now() - 86400000).toISOString();
  return Object.assign({ generated_at: new Date().toISOString(), red: [], hold: { id: 4, by_hand: true, at }, alarms: [{ id: 4, what: "by_hand", why: null, at }], communities_on: 0,
    readers: { daily: 0, weekly: 0 }, last_run: null, week: { sent: 0, failed: 0, bounced: 0, reported: 0, stopped: 0, confirmed: 0 },
    codes: { today: 0, resend_today: 0, full: false, over: null }, accepted_at: null, blocked: 0 }, over);
}
const NOTICES = [
  { id: 11, kind: "departure", detail: { vacant: true, self_serve: true }, created_at: "2026-11-05T08:00:00Z",
    home: { id: "h7", village: "ain-al-maha", building: null, number: "7" } },
  { id: 12, kind: "pin_flag", detail: { user_id: "u-secret-123" }, created_at: "2026-11-04T08:00:00Z",
    home: { id: "h9", village: "seef-al-jubail", building: "B2", number: "304" } },
];

function adminBackend(opts = {}) {
  const st = {
    scopes: opts.scopes || [],
    adminEvents: opts.adminEvents || [],      // T5.2 PR A: events this person runs (jc_me_get.admin_events)
    admins: opts.admins || [],                // community admin's view of one event's admins
    links: [],                                // open grant links: { id, token, event }
    entries: adminEntries(),                  // T5.2 PR 4: jc_admin_entries_list per event
    broadcast: opts.broadcast || "",
    owner: !!opts.owner,                      // T5.3: jc_me_get.is_owner — the feedback inbox
    feedback: opts.feedback || [],
    report: opts.report || healthReport(),     // T5.2 PR 6
    dig: opts.dig === undefined ? digestHealth() : opts.dig,      // DIG-c3
    notices: (opts.notices || NOTICES).map((n) => Object.assign({}, n)),
    events: [
      { id: ADMIN_DRAFT_ID, slug: "national-day-2026", title_en: "National Day", title_ar: null, description_en: null, description_ar: null,
        starts_at: opts.draftUndated ? null : "2026-12-02T14:00:00Z", ends_at: null, status: "draft", signups_open: true,
        features: {}, theme: {}, payload_schema: { fields: {} }, safety: {}, entries: 0 },   // R2a: publishing needs the date
      { id: ADMIN_LIVE_ID, slug: "test-event", title_en: opts.liveTitle || "Test Event", title_ar: null, description_en: "Practice", description_ar: null,
        starts_at: opts.liveStartsAt || "2026-11-04T04:40:00Z", ends_at: "2026-12-04T04:40:00Z", status: "live", signups_open: true,
        features: opts.liveFeatures || { giant_switch: true }, theme: {}, payload_schema: { fields: { treats: { type: "enum", values: ["candy"], required: true } } },
        safety: opts.liveSafety || {}, entries: 3, ...(opts.liveLook ? { look: opts.liveLook } : {}) },
      ...(opts.extraEvents || []),
      { id: ADMIN_PAST_ID, slug: "halloween-2026", title_en: "Halloween 2026", status: "archived", signups_open: false,
        starts_at: "2026-10-31T00:00:00Z", features: { giant_switch: true }, payload_schema: { fields: {} }, entries: 124 },
    ].map((e) => Object.assign({ kind: "homes", look: "plain", venue_name_en: null, venue_name_ar: null,   // as jc_admin_events_list (T5.2 3b)
      venue_lat: null, venue_lng: null, capacity: null, spots: false }, e)),
  };
  const admin = () => st.scopes.includes("events") || st.scopes.includes("community");
  const community = () => st.scopes.includes("community");
  // like jc_assert_event_admin: organizers any event; event admins only theirs (open events)
  const mine = (id) => st.adminEvents.includes(id) && (st.events.find((e) => e.id === id) || {}).status !== "archived";
  const guard = (fn) => (a) => (admin() ? fn(a) : raise("NOT_ADMIN"));
  const guardEv = (fn) => (a) => (admin() || mine(a.p_event) ? fn(a) : raise("NOT_ADMIN"));
  const visible = () => (admin() ? st.events : st.events.filter((e) => st.adminEvents.includes(e.id)));
  const adminsList = () => ok({ admins: st.admins, links: st.links.map((l) => ({ id: l.id, expires_at: "2026-11-07T10:00:00Z" })) });
  const find = (id) => st.events.find((e) => e.id === id);
  const fbList = () => ({ unread: st.feedback.filter((f) => !f.read).length,
    items: st.feedback.slice().sort((a, b) => (a.read - b.read) || (a.created_at < b.created_at ? 1 : -1)) });
  // an entry write: the entry's own event decides; returns that event's list (like the server)
  const entryWrite = (id, fn) => {
    const ev = Object.keys(st.entries).find((k) => st.entries[k].some((x) => x.id === id));
    if (!ev) return raise("NOT_FOUND");
    if (!(admin() || mine(ev))) return raise("NOT_ADMIN");
    if ((find(ev) || {}).status !== "live") return raise("EVENT_ARCHIVED");
    const x = st.entries[ev].find((o) => o.id === id);
    const err = fn(x, st.entries[ev]);
    return err ? raise(err) : ok(st.entries[ev]);
  };
  return {
    st,
    rpc: Object.assign({
      jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: st.scopes, admin_events: st.adminEvents, is_owner: st.owner })) : raise("NOT_SIGNED_IN")),
      // R5d-1 — Organizer Tools → Pets (jc_assert_admin('pets') = pets or community); specs override for animals
      jc_admin_pets_list: () => (st.scopes.includes("pets") || st.scopes.includes("community") ? ok([]) : raise("NOT_ADMIN")),
      jc_pets_group_get: () => ok({ link: null }),
      // T5.3 — the owner's inbox (as the server: unread first, then newest)
      jc_feedback_list: () => (st.owner ? ok(fbList()) : raise("NOT_OWNER")),
      jc_feedback_mark_read: (a) => {
        if (!st.owner) return raise("NOT_OWNER");
        const f = st.feedback.find((x) => x.id === a.p_id);
        if (!f) return raise("NOT_FOUND");
        f.read = a.p_read !== false;
        return ok(fbList());
      },
      jc_admin_unlock: (a) => {
        const map = { "COMMUNITY-1": ["community"] };   // RE-1: only the community admin code unlocks (events / Pets codes retired, RE-2)
        if (!map[a.p_code]) return ok({ error: "BAD_ADMIN" });   // T3: wrong code is a 200 with an error body
        st.scopes = map[a.p_code];
        return ok(st.scopes);
      },
      jc_admin_exit: () => { st.scopes = []; return ok(null); },
      // R4b-1b: the Courts tab (community or bookings); admin-courts.spec.js has the full courts backend
      jc_admin_facilities_list: () => (st.scopes.includes("community") || st.scopes.includes("bookings") ? ok([]) : raise("NOT_ADMIN")),
      jc_admin_booking_rules: () => (st.scopes.includes("community") || st.scopes.includes("bookings")
        ? ok({ enabled: false, per_home_per_day: 1, per_home_active: 2, configured: {}, retention_days: 90, defaults: { window_days: 7, slot_minutes: 60 } })
        : raise("NOT_ADMIN")),
      jc_admin_events_list: () => (admin() || st.adminEvents.length ? ok(visible()) : raise("NOT_ADMIN")),
      // create: organizers only; edit: organizers or that event's admins (jc_assert_event_admin)
      jc_admin_event_save: (a) => {
        if (a.p_event === null ? !admin() : !(admin() || mine(a.p_event))) return raise("NOT_ADMIN");
        if (a.p_event === null) {
          st.events.unshift(Object.assign({ id: "66666666-6666-4666-8666-666666666666", status: "draft", signups_open: true,
            features: {}, payload_schema: { fields: {} }, entries: 0 }, a.p_fields));
        } else Object.assign(find(a.p_event), a.p_fields);
        return ok(visible());
      },
      jc_admin_event_publish: guard((a) => {
        const e = find(a.p_event);
        if (e.kind === "venue" && !(e.venue_name_en && e.venue_lat != null)) return raise("NO_VENUE");   // as T5.2 3b
        e.status = "live"; return ok(st.events);
      }),
      jc_admin_event_signups: guardEv((a) => {
        const e = find(a.p_event);
        if (a.p_open && e.kind === "venue" && !(e.venue_name_en && e.venue_lat != null)) return raise("NO_VENUE");   // as T5.4
        e.signups_open = a.p_open; if (a.p_open) e.coming_soon = false;
        return ok(visible());
      }),
      // T5.4: draft → coming soon (live, sign-ups closed) — organizers only, no place needed
      jc_admin_event_announce: guard((a) => {
        const e = find(a.p_event);
        if (e.status !== "draft" && e.status !== "live") return raise("BAD_STATE");
        if (e.status === "live" && e.entries) return raise("HAS_SIGNUPS");   // T5.4b
        Object.assign(e, { status: "live", signups_open: false, coming_soon: true });
        return ok(st.events);
      }),
      jc_event_close: guardEv((a) => {
        const e = find(a.p_event);
        if (a.p_confirm !== e.slug) return raise("CONFIRM_REQUIRED");
        e.status = "archived"; return ok({ homes: e.entries });
      }),
      // T5.2 PR A — grant links (community admin) + accept (any member)
      jc_event_admin_link_create: (a) => {
        if (!community()) return raise("NOT_ADMIN");
        const token = "TOKEN_eventadmin_" + (st.links.length + 1) + "abcdef";
        st.links.push({ id: "link-" + (st.links.length + 1), token, event: a.p_event });
        return ok({ token, expires_at: "2026-11-07T10:00:00Z" });
      },
      jc_event_admins_list: () => (community() ? adminsList() : raise("NOT_ADMIN")),
      jc_event_admin_revoke: (a) => {
        if (!community()) return raise("NOT_ADMIN");
        if (a.p_user) st.admins = st.admins.filter((x) => x.user_id !== a.p_user);
        else st.links = st.links.filter((l) => l.id !== a.p_link);
        return adminsList();
      },
      jc_event_admin_accept: (a) => {
        const l = (opts.acceptable || []).includes(a.p_token) ? { event: ADMIN_LIVE_ID } : null;
        if (!l) return raise("BAD_LINK");
        opts.acceptable = opts.acceptable.filter((t) => t !== a.p_token);   // single use
        if (!st.adminEvents.includes(l.event)) st.adminEvents.push(l.event);
        const e = find(l.event);
        return ok({ event_id: e.id, title_en: e.title_en, title_ar: e.title_ar });
      },
      // T5.2 PR 4 — sign-ups tab (as jc_assert_event_admin: organizers, or that event's admins)
      jc_admin_entries_list: (a) => (admin() || mine(a.p_event) ? ok(st.entries[a.p_event] || []) : raise("NOT_ADMIN")),
      jc_admin_entry_moderate: (a) => entryWrite(a.p_entry, (x) => {
        if (a.p_hidden !== null) x.hidden = a.p_hidden;
        if (a.p_org_note !== null) x.org_note = a.p_org_note.trim() || null;
      }),
      jc_admin_entry_spot_set: (a) => entryWrite(a.p_entry, (x, list) => {
        const v = (a.p_spot || "").trim().toUpperCase() || null;
        if (v && !/^[A-Z0-9][A-Z0-9 -]{0,11}$/.test(v)) return "BAD_SPOT";
        if (v && list.some((o) => o !== x && o.status === "in" && o.spot === v)) return "SPOT_TAKEN";
        x.spot = v;
      }),
      jc_admin_entry_pin_set: (a) => entryWrite(a.p_entry, (x) => { x.event_lat = a.p_lat; x.event_lng = a.p_lng; x.org_adjusted_at = new Date().toISOString(); }),
      // R2b-1 — as the server: one of state / supply / clear; supply + clear together is BAD_SUPPLY; 'in' only
      jc_admin_entry_live_set: (a) => entryWrite(a.p_entry, (x) => {
        const clear = a.p_supply_clear === true, f = (find(Object.keys(st.entries).find((k) => st.entries[k].includes(x))) || {}).features || {};
        if (a.p_state == null && a.p_supply == null && !clear) return "BAD_STATE";
        if (a.p_supply != null && clear) return "BAD_SUPPLY";
        if (a.p_state != null && f.giant_switch !== true) return "FEATURE_OFF";
        if ((a.p_supply != null || clear) && f.supply !== true) return "FEATURE_OFF";
        if (x.status !== "in") return "NOT_FOUND";
        if (a.p_state != null) x.live_state = a.p_state;
        if (a.p_supply != null) x.supply_level = a.p_supply;
        if (clear) x.supply_level = null;
        x.org_adjusted_at = new Date().toISOString();
      }),
      jc_admin_entry_withdraw: (a) => entryWrite(a.p_entry, (x) => {
        if (x.status !== "in") return "NOT_FOUND";
        x.status = "withdrawn"; x.spot = null; x.reports_open = 0; x.org_withdrawn_at = new Date().toISOString();
      }),
      jc_admin_home_pin_set: (a) => {
        if (!admin() && !st.adminEvents.length) return raise("NOT_ADMIN");
        let from = null;
        Object.values(st.entries).flat().filter((x) => x.home_id === a.p_home).forEach((x) => {
          from = x.home_lat == null ? null : [x.home_lat, x.home_lng];
          x.home_lat = a.p_lat; x.home_lng = a.p_lng;
        });
        return ok({ home_id: a.p_home, lat: a.p_lat, lng: a.p_lng, from });
      },
      jc_admin_broadcast_set: (a) => {
        if (!admin() && !st.adminEvents.length) return raise("NOT_ADMIN");
        st.broadcast = (a.p_text || "").trim();
        return ok({ broadcast: st.broadcast });
      },
      // R2a (U3): organizers tie the banner to a live event — its close takes it down
      jc_admin_broadcast_set_event: (a) => {
        if (!admin()) return raise("NOT_ADMIN");
        if (a.p_event && !st.events.some((e) => e.id === a.p_event && e.status === "live")) return raise("NOT_FOUND");
        st.broadcast = (a.p_text || "").trim();
        st.broadcastEvent = st.broadcast ? a.p_event : null;
        return ok({ broadcast: st.broadcast });
      },
      // T5.2 PR 6 — community admins only (jc_assert_admin('community'))
      jc_admin_report: () => (community() ? ok(st.report) : raise("NOT_ADMIN")),
      jc_admin_notices_list: () => (community() ? ok(st.notices) : raise("NOT_ADMIN")),
      // DIG-c3: the platform owner only; an alarm not among p_seen, or another hold, refuses
      jc_digest_health: () => (st.owner ? ok(st.dig) : raise("NOT_OWNER")),
      jc_digest_pause: () => {
        if (!st.owner) return raise("NOT_OWNER");
        if (!st.dig.hold) { const h = digestHealth(); st.dig = Object.assign({}, st.dig, { hold: h.hold, alarms: h.alarms.concat(st.dig.alarms) }); }
        return ok(st.dig);
      },
      jc_digest_resume: (a) => {
        if (!st.owner) return raise("NOT_OWNER");
        if (!st.dig.hold || a.p_hold !== st.dig.hold.id || !st.dig.alarms.every((x) => a.p_seen.includes(x.id))) return raise("CHANGED");
        return ok(st.dig = Object.assign({}, st.dig, { hold: null, alarms: [], red: [] }));
      },
      jc_digest_alarms_seen: (a) => (st.owner ? ok(st.dig = Object.assign({}, st.dig, { red: st.dig.red.filter((r) => r !== "alarms" || st.dig.alarms.some((x) => x.what !== "by_hand" && !a.p_seen.includes(x.id))),
        alarms: st.dig.alarms.filter((x) => (st.dig.hold && x.id >= st.dig.hold.id && /^(by_hand|reports|bounces|refused)$/.test(x.what)) || !a.p_seen.includes(x.id)) })) : raise("NOT_OWNER")),
      jc_digest_codes_resume: (a) => {
        if (!st.owner) return raise("NOT_OWNER");
        if (!st.dig.alarms.every((x) => a.p_seen.includes(x.id))) return raise("CHANGED");
        if (!st.dig.codes.over) return ok(st.dig);
        const left = st.dig.alarms.filter((x) => !/^code(s|_report|_account)$/.test(x.what));
        return ok(st.dig = Object.assign({}, st.dig, { red: st.dig.red.filter((r) => r !== "codes" && (r !== "alarms" || left.some((x) => x.what !== "by_hand"))), codes: Object.assign({}, st.dig.codes, { over: null }), alarms: left }));
      },
      jc_admin_notice_resolve: (a) => {
        if (!community()) return raise("NOT_ADMIN");
        if (!st.notices.some((n) => n.id === a.p_id)) return raise("NOT_FOUND");
        st.notices = st.notices.filter((n) => n.id !== a.p_id);
        return ok(st.notices);
      },
      jc_admin_code_rotate: (a) => (st.scopes.includes("community")
        ? ok({ scope: a.p_scope, code: "NEWCODE" + a.p_scope.toUpperCase(), version: 2 }) : raise("NOT_ADMIN")),
    }, opts.rpc || {}),
  };
}

async function signIn(page, opts = {}) {
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/(home\/)?$/);   // no home yet: the hub may have gone on to My Home before this looks
  // the hub settles first: either its member view is drawn, or (no home yet) it has gone on to My Home. A goto before
  // that races the hub's own location.replace ("navigation interrupted" — the WebKit flake, 2026-11-13).
  // opts.settle === false: a test that holds the config on purpose (the hub can't settle until it's released)
  if (opts.settle === false) return;
  await expect(async () => {
    if (/\/commons\/home\/$/.test(page.url())) return;
    await expect(page.locator("#hub")).toBeVisible({ timeout: 250 });
  }).toPass({ timeout: 10000 });
}

// ── Pets (R5b-1 / R5c) — moved from pets.spec.js so /shot can show Pets screens too ──
const PET_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const PET_GROUP = "https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQr12";
const petId = (n) => "22222222-bbbb-4bbb-8bbb-00000000000" + n;
const PET_MY_HOME = "h1";                                      // stub.js MEMBER: Villa 12 · Ain Al Maha
const PET_V40 = { id: "h40", village: "seef-al-jubail", building: null, number: "40" };
const PET_MINE_HOME = { id: PET_MY_HOME, village: "ain-al-maha", building: null, number: "12" };
const PET_V41 = { id: "h41", village: "seef-al-jubail", building: null, number: "41" };

// a map pin moves while Leaflet animates: tap it once it has stood still (Courts, a pet's Map tab)
async function tapWhenStill(page, loc) {
  let last = null;
  await expect.poll(async () => {
    const b = await loc.boundingBox();
    const k = b && Math.round(b.x) + "," + Math.round(b.y);
    const still = k !== null && k === last;
    last = k;
    return still;
  }, { intervals: [250], timeout: 10000 }).toBe(true);
  await loc.dispatchEvent("click");
}

function petsBackend(opts = {}) {
  const st = {
    enabled: opts.enabled !== false,
    me: opts.me || MEMBER,
    admin: !!opts.admin,
    group: opts.group === undefined ? PET_GROUP : opts.group,
    pets: (opts.pets || [
      { id: petId(1), kind: "owned", species: "dog", name: "Rex", home: PET_V40, missing: false },
      { id: petId(2), kind: "owned", species: "cat", name: "Luna", home: PET_V40, missing: true, missing_since: "2026-11-10T15:00:00Z",
        last_seen_note: "Near the beach park", sightings: [] },
      // CC-7c: Ginger is a neighbour's missing cat (was a stray) — the pet page's sightings / pin map / share tests use her
      { id: petId(3), kind: "owned", species: "cat", name: "Ginger", home: PET_V41, missing: true, missing_since: "2026-11-08T00:00:00Z",
        last_seen_note: "Behind the mosque",
        sightings: [{ id: 7, note: "By the bins", lat: 24.531, lng: 54.432, seen_at: "2026-11-10T18:00:00Z", by_me: false },
                    { id: 8, note: null, lat: null, lng: null, seen_at: "2026-11-09T18:00:00Z", by_me: true },
                    // older than 24 h: the nightly job erased the reporter, so by_me is NULL (reporter = me → null), not false
                    { id: 9, note: "Sleeping in the shade", lat: null, lng: null, seen_at: "2026-11-08T12:00:00Z", by_me: null }] },
      // strays the server still sends until CC-7d archives them: the Pets page must never show them (CC-7c)
      { id: petId(4), kind: "stray", species: "dog", name: "Sandy", care_state: "known_fine", territory: "The marina" },
      { id: petId(5), kind: "stray", species: "cat", name: "Biscuit", care_state: "rehomed" },
      { id: petId(6), kind: "owned", species: "cat", name: "Mochi", home: PET_MINE_HOME, missing: false, wanderer: true },
    ].concat(opts.extra || [])).map((p) => Object.assign({ description: null, wanderer: false, microchipped: false, missing: false,
      missing_since: null, last_seen_note: null, care_state: null, photo_path: null, territory: null, territory_lat: null, territory_lng: null,
      care: p.kind === "stray" ? {} : null, care_log: [], sightings: [], status: "active" }, p)),
  };
  let n = 0;
  const homeOf = (p) => p.home;
  const card = (p) => {
    const h = homeOf(p), mine = !!(st.me.home && h && h.id === PET_MY_HOME);
    return { id: p.id, kind: p.kind, species: p.species, name: p.name, description: p.description, wanderer: p.wanderer,
      microchipped: p.microchipped, missing: p.missing, missing_since: p.missing_since, last_seen_note: p.last_seen_note,
      care_state: p.care_state, photo_path: p.photo_path, mine,
      missing_by_team: mine ? !!p.missing_by_team : null,                    // only the household learns the team marked it
      home: h && !h.noHome ? { village: h.village, type: h.type, building: h.building, number: h.number } : null,   // type: R5b-1b server (absent = older server)
      territory: p.territory, territory_lat: p.territory_lat, territory_lng: p.territory_lng, care: p.kind === "stray" ? p.care : null,
      // R5b-2b-0: the server decides who gets these (jc_pet_sight_from); a test sets them per pet as that viewer would get them
      last_seen: p.last_seen || null, last_seen_at: p.last_seen_at || null };
  };
  const find = (id) => st.pets.find((p) => p.id === id && p.status === "active");
  const off = () => (st.enabled ? null : raise("MODULE_OFF"));
  // st.hold[name] = a Promise: that RPC answers only once it resolves (a slow network, on demand)
  st.hold = {};
  const held = (name, f) => (a, c) => (st.hold[name] ? st.hold[name].then(() => f(a, c)) : f(a, c));
  const manage = (id) => { const p = find(id); return p && p.kind === "owned" && card(p).mine ? p : null; };
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", labels: opts.labels,
      // opts.cats: the Cats page is on (CC-7c: the Pets tab then links to its stray-cat report)
      modules: { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: st.enabled }, cats: { enabled: !!opts.cats } } })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_pets_list: (a) => off() || (a.p_filter !== "all" ? raise("BAD_FILTER")
      // the server orders missing → nearest the viewer's home pin → name; opts.serverOrder = keep the fixture order (as "nearest")
      : ok(st.pets.filter((p) => p.status === "active").sort((x, y) => (y.missing - x.missing) || (opts.serverOrder ? 0 : x.name.localeCompare(y.name))).map(card))),
    jc_pets_alerts: () => off() || ok(opts.alerts || { missing: st.pets.filter((p) => p.status === "active" && p.missing).map((p) => ({ id: p.id, name: p.name })), seen_out: [] }),
    jc_pet_get: (a) => {
      if (off()) return off();
      if (opts.getError) return raise(opts.getError);
      const p = find(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      const c = card(p);
      // jc_pet_sight_from: strays / the household / Pets admin see all; others see a missing pet's from missing_since − 24 h
      const see = p.kind === "stray" || c.mine || st.admin;
      const since = p.missing && p.missing_since ? Date.parse(p.missing_since) - 864e5 : null;
      const sightings = see ? p.sightings : since !== null ? p.sightings.filter((x) => Date.parse(x.seen_at) >= since) : null;
      return ok(Object.assign(c, { sightings, care_log: p.kind === "stray" ? p.care_log : null }));
    },
    jc_pet_save: (a) => {
      if (off()) return off();
      if (!st.me.home) return raise("NO_HOME");
      const f = a.p_fields;
      if (a.p_pet === null) {
        n += 1;
        const p = { id: "33333333-cccc-4ccc-8ccc-00000000000" + n, kind: "owned", home: PET_MINE_HOME, missing: false, missing_since: null, last_seen_note: null, care_state: null,
          photo_path: null, territory: null, territory_lat: null, territory_lng: null, care: null, care_log: [], sightings: [],
          status: "active", description: null, wanderer: false, microchipped: false };
        Object.assign(p, f);
        st.pets.push(p);
        return ok(card(p));
      }
      const p = manage(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      Object.assign(p, f);
      return ok(card(p));
    },
    jc_pet_archive: (a) => { const p = manage(a.p_pet); if (!p) return raise("NOT_FOUND"); p.status = "archived"; return ok({ pet_id: p.id, archived: true }); },
    jc_pet_missing_set: (a) => {
      const p = manage(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      p.missing = a.p_missing;
      p.missing_since = a.p_missing ? (p.missing_since || "2026-11-11T06:00:00Z") : null;
      p.last_seen_note = a.p_missing ? a.p_note : null;
      p.missing_by_team = false;                                             // a household write is theirs
      return ok(card(p));
    },
    // Pets admins mark a neighbour's pet missing / found (jc_assert_admin('pets'); owned + active only)
    jc_admin_pet_missing_set: (a) => {
      const sc = st.me.admin_scopes || [];
      if (!sc.includes("pets") && !sc.includes("community")) return raise("NOT_ADMIN");
      const p = find(a.p_pet);
      if (!p || p.kind !== "owned" || p.status === "archived") return raise("NOT_FOUND");
      (st.adminMissing = st.adminMissing || []).push(a);
      p.missing = a.p_missing;
      p.missing_since = a.p_missing ? (p.missing_since || "2026-11-11T06:00:00Z") : null;
      p.last_seen_note = a.p_missing ? a.p_note : null;
      p.missing_by_team = a.p_missing;
      return ok(card(p));
    },
    jc_pet_sighting_add: (a) => {
      if (opts.sightError) return raise(opts.sightError);
      const p = find(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      // open: missing, a stray not rehomed, or (R5b-2b-0) an owned pet out on its own that isn't a wanderer
      if (!(p.missing || (p.kind === "stray" && p.care_state !== "rehomed") || (p.kind === "owned" && !p.wanderer))) return raise("SIGHTINGS_CLOSED");
      if ((a.p_lat === null) !== (a.p_lng === null)) return raise("BAD_FIELDS");
      p.sightings.unshift({ id: 100, note: a.p_note, lat: a.p_lat, lng: a.p_lng, seen_at: "2026-11-11T06:30:00Z", by_me: true });
      return ok({ pet_id: p.id, logged: true });
    },
    jc_pets_group_get: () => off() || ok({ link: st.group }),
    // R5c: the server picks the path; commit only once that exact object arrived (jc_pet_photo_begin / _commit)
    jc_pet_photo_begin: (a) => {
      if (off()) return off();
      if (opts.beginError) return raise(opts.beginError);
      if (!["jpg", "png", "webp"].includes(a.p_ext)) return raise("BAD_FIELDS");
      const p = manage(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      n += 1;
      p.pending = "jubail/" + p.id + "/r" + n + "." + a.p_ext;
      return ok({ bucket: "pet-photos", path: p.pending, expires_in_seconds: 900 });
    },
    jc_pet_photo_remove: (a) => {                                       // R5c-2
      if (off()) return off();
      const p = manage(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      if (!p.photo_path) return raise("NO_PHOTO");
      p.photo_path = null;
      return ok(card(p));
    },
    jc_pet_photo_commit: (a) => {
      const p = manage(a.p_pet);
      if (!p) return raise("NOT_FOUND");
      if (!p.pending) return raise("NO_PENDING_PHOTO");
      if (!st.objects[p.pending]) return raise("PHOTO_MISSING");
      p.photo_path = p.pending; p.pending = null;
      return ok(card(p));
    },
  };
  for (const k of ["jc_pets_list", "jc_pet_save", "jc_pet_get", "jc_pet_missing_set"]) rpc[k] = held(k, rpc[k]);
  st.objects = {};
  const storage = {
    // write-once at the pending path only (storage policy pet_photo_can_write)
    upload: (a) => {
      if (opts.uploadFail) return { status: 500, body: { statusCode: "500", error: "internal", message: "boom" } };
      if (a.bucket !== "pet-photos" || !st.pets.some((p) => p.pending === a.path) || st.objects[a.path])
        return { status: 403, body: { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" } };
      st.objects[a.path] = a;
      return ok({ Key: "pet-photos/" + a.path, Id: "obj" });
    },
    // readable only while it is a pet's current photo (pet_photo_can_read); opts.broken = paths that fail to load
    image: (path) => (st.pets.some((p) => p.photo_path === path) && !(opts.broken || []).includes(path) ? PET_PNG : null),
  };
  return { st, rpc, storage };
}
// /shot bookings/ (Courts UI review 2026-11-25): a small Courts stub — two courts (one walk-on), every slot of a day free.
// The full Courts backend, with bookings, blocks and refusals, stays in courts.spec.js.
const COURT_ID = "11111111-aaaa-4aaa-8aaa-000000000001";
function courtsBackend(opts = {}) {
  const me = opts.me || MEMBER;
  const courts = [
    { id: COURT_ID, kind: "tennis", name_en: "Court 1", name_ar: "ملعب 1", location_note: "By the beach park", village_key: null,
      lat: 24.5301, lng: 54.4312, open_time: "07:00:00", close_time: "22:00:00", slot_minutes: 60, window_days: 7, walk_on: false },
    { id: "11111111-aaaa-4aaa-8aaa-000000000002", kind: "basketball", name_en: "Hoops", name_ar: null, location_note: null, village_key: null,
      lat: null, lng: null, open_time: "07:00:00", close_time: "22:00:00", slot_minutes: 60, window_days: 7, walk_on: true }];
  const day = (date) => Array.from({ length: 15 }, (_, i) => {
    const s = new Date(Date.parse(date + "T00:00:00Z") + (i + 3) * 3600e3);          // 07:00 Dubai = 03:00Z
    return { starts_at: s.toISOString(), ends_at: new Date(+s + 3600e3).toISOString(), state: "free",
      booking_id: null, home: null, is_private: null, block_id: null, block_reason: null };
  });
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai",
      modules: { events: { enabled: true }, bookings: { enabled: true }, pets: { enabled: false } } })),
    jc_facilities_list: () => ok(courts.map((c) => Object.assign({}, c))),
    jc_my_bookings: () => ok([]),
    jc_my_bookings_past: () => ok([]),
    jc_facility_day: (a) => (me.home ? ok({ slots: day(a.p_date) }) : raise("NO_HOME")),
  };
  return { rpc };
}
// PV2b: petsBackend plus the profile v2 keys the live jc_pet_card sends (PV2a). Saves still go through petsBackend's
// jc_pet_save (Object.assign of p_fields), so whatever was saved comes back on the next read.
const PV2_DEFAULTS = { breed: null, sex: "unknown", sterilised: "unknown", birth_year: null, birth_month: null, birth_day: null,
  size: null, prompts: [], good_to_know: [], personality: [] };
function petsV2Backend(opts = {}) {
  const b = petsBackend(opts);
  const v2 = (c) => {
    const p = c && b.st.pets.find((x) => x.id === c.id);
    if (!p) return c;
    const out = Object.assign({}, c);
    for (const k of Object.keys(PV2_DEFAULTS)) out[k] = p[k] === undefined ? PV2_DEFAULTS[k] : p[k];
    if (!["dog", "cat"].includes(p.species)) out.size = null;               // the server clears size for other species
    return out;
  };
  const wrap = (name) => {
    const f = b.rpc[name];
    const add = (r) => (r.status !== 200 ? r : { status: r.status, body: Array.isArray(r.body) ? r.body.map(v2) : v2(r.body) });
    b.rpc[name] = (a, c) => { const r = f(a, c); return r && typeof r.then === "function" ? r.then(add) : add(r); };
  };
  ["jc_pets_list", "jc_pet_get", "jc_pet_save"].forEach(wrap);
  return b;
}

// R6b: The Community (Map · Homes · Info). The stub answers as the live R6a functions do: jc_directory_list() = the
// joined homes (village, type, building, number, lat / lng or null; never a person), jc_info_pages() = the Info pages.
// Both raise MODULE_OFF while 'community' is off. The member (stub MEMBER) lives in Villa 12, Ain Al Maha (24.5302, 54.4322).
const CM_CONFIG = Object.assign({}, CONFIG, {
  modules: Object.assign({}, CONFIG.modules, { community: { enabled: true } }),
  villages: [
    { key: "ain-al-maha", en: "Ain Al Maha", ar: "عين المها", status: "delivered", delivery: null, parent: null },
    { key: "seef-al-jubail", en: "Seef Al Jubail", ar: "سيف الجبيل", status: "delivered", delivery: null, parent: null },
    { key: "marfaa", en: "Al Marfaa", ar: "المرفأ", status: "delivered", delivery: null, parent: null },
    { key: "marsa", en: "Al Marsa", ar: "المرسى", status: "delivered", delivery: null, parent: "marfaa" },
  ],
});
const cmHome = (village, number, lat, lng, type = "villa", building = null) => ({ village, type, building, number, lat, lng });
// 12 homes, 10 pinned. "16" is in exactly two labels (Villa 16 in Ain Al Maha and in Seef). Nearest the member's home:
// Ain Al Maha; nearest the test's phone position (CM_HERE, beside Al Marfaa): Al Marfaa / Al Marsa.
const CM_HOMES = [
  cmHome("ain-al-maha", "12", 24.5302, 54.4322),
  cmHome("ain-al-maha", "10", 24.5330, 54.4350),
  cmHome("ain-al-maha", "9", 24.5304, 54.4324),
  cmHome("ain-al-maha", "16", 24.5360, 54.4390),
  cmHome("ain-al-maha", "30", null, null),
  cmHome("seef-al-jubail", "206", 24.5410, 54.4410),
  cmHome("seef-al-jubail", "16", 24.5400, 54.4400),
  cmHome("seef-al-jubail", "3", null, null, "townhouse"),
  cmHome("marfaa", "7", 24.5205, 54.4205),
  cmHome("marfaa", "5", 24.5200, 54.4200),
  cmHome("marsa", "1", 24.5212, 54.4212),
  cmHome("marsa", "4", 24.5214, 54.4214, "apartment", "B2"),
];
const CM_HERE = { latitude: 24.5199, longitude: 54.4199 };
const CM_PAGE_BUS = "cccccccc-6666-4666-8666-000000000001", CM_PAGE_CONTACTS = "cccccccc-6666-4666-8666-000000000002";
const CM_PAGES = [
  { id: CM_PAGE_BUS, title_en: "Buses", title_ar: "الحافلات", line_en: "Island shuttle times", line_ar: "مواعيد حافلة الجزيرة",
    body_en: "**Route 1** every 30 minutes.\n<img src=x onerror=\"window.xssHit=1\"><script>window.xssHit=2</script>",
    body_ar: "**الخط 1** كل 30 دقيقة.",
    rows: [{ name_en: "Timetable", name_ar: "الجدول", btns: [{ k: "link", v: "https://example.com/timetable" }] },
           { name_en: "Main stop", line_en: "By the souk", btns: [{ k: "dir", v: { lat: 24.5301, lng: 54.4301 } }] }],
    updated_at: "2026-11-12T09:00:00Z", recent: true },
  { id: CM_PAGE_CONTACTS, title_en: "Useful contacts", title_ar: "", line_en: "Organisations only", line_ar: "",
    body_en: "Organisations only, never a resident's personal number.", body_ar: "",
    rows: [{ name_en: "Community office", line_en: "Sun–Thu", btns: [{ k: "call", v: "+971 2 000 0000" }, { k: "email", v: "office@example.com" }] },
           { name_en: "Not a link", btns: [{ k: "link", v: "javascript:window.xssHit=3" }, { k: "script", v: "x" }] }],
    updated_at: "2026-12-01T09:00:00Z", recent: false },
];
// opts: { config, homes, pages, homesFail (code; once: true → only the first call fails), pagesFail, me }
function communityBackend(opts = {}) {
  const config = opts.config || CM_CONFIG;
  const st = { homesCalls: 0 };
  const on = () => !!(config.modules && config.modules.community && config.modules.community.enabled === true);
  const rpc = {
    jc_config_get: () => ok(config),
    jc_me_get: (a, ctx) => (ctx.signedIn ? ok(opts.me || MEMBER) : raise("NOT_SIGNED_IN")),
    jc_directory_list: () => {
      st.homesCalls++;
      if (!on()) return raise("MODULE_OFF");
      if (opts.homesFail && (!opts.once || st.homesCalls === 1)) return raise(opts.homesFail);
      return ok(opts.homes || CM_HOMES);
    },
    jc_info_pages: () => {
      if (!on()) return raise("MODULE_OFF");
      if (opts.pagesFail) return raise(opts.pagesFail);
      return ok(opts.pages || CM_PAGES);
    },
    /* === CMP-b additions: places and courts, each failing on its own (places / courts: rows; …Fail: code; …Once: the
       first call only). Courts as the live jc_facilities_list answers: published ones, MODULE_OFF while Bookings is off === */
    jc_places_list: () => {
      st.placesCalls = (st.placesCalls || 0) + 1;
      if (!on()) return raise("MODULE_OFF");
      if (opts.placesFail && (!opts.placesOnce || st.placesCalls === 1)) return raise(opts.placesFail);
      return ok(opts.places || []);
    },
    /* only where a test gives courts: other specs mix this backend with courtsBackend, whose courts must stay */
    ...(opts.courts || opts.courtsFail) && { jc_facilities_list: () => {
      st.courtsCalls = (st.courtsCalls || 0) + 1;
      if (!(config.modules && config.modules.bookings && config.modules.bookings.enabled === true)) return raise("MODULE_OFF");
      if (opts.courtsFail && (!opts.courtsOnce || st.courtsCalls === 1)) return raise(opts.courtsFail);
      return ok((opts.courts || []).filter((c) => c.published !== false).map((c) => { const r = Object.assign({}, c); delete r.published; return r; }));
    } },
    /* === end CMP-b === */
  };
  /* === CMP-c additions: the list as c1 answers it, a row for every court too (courtRows: what differs, by the court's id),
     and a report on either. st.report(row, args) says what comes back; nothing given = one more home, nothing changed === */
  const today = new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 10);          // Dubai's date
  const facts = { status: "open", checked: null, open_count: 0, open_last: null, closed_count: 0, closed_last: null, notopen_count: 0, notopen_last: null, court: null, again_on: null };
  const bookingsOn = () => !!(config.modules && config.modules.bookings && config.modules.bookings.enabled === true);
  const courtRow = (c) => Object.assign({ id: null, group: "sport", kind: c.kind, name_en: c.name_en, name_ar: c.name_ar || null, note_en: c.location_note || null, note_ar: null,
    lat: c.lat, lng: c.lng }, facts, { court: c.id }, (opts.courtRows || {})[c.id]);
  const placeRows = () => {
    const rows = (opts.places || []).map((p) => (p && typeof p === "object" ? Object.assign({}, facts, p) : p));
    const own = bookingsOn() ? (opts.courts || []).filter((c) => c.published !== false && !rows.some((r) => r && r.court === c.id)) : [];
    return rows.concat(own.map(courtRow));
  };
  const listed = rpc.jc_places_list;
  rpc.jc_places_list = () => { const r = listed(); return r.status === 200 ? ok(placeRows()) : r; };
  const report = (a, row) => {
    if (!row) return raise("NOT_FOUND");
    if (st.report) return st.report(row, a);
    const k = { open: "open", temp_closed: "closed", not_open: "notopen" }[a.p_kind];
    return ok({ outcome: k ? "counted" : "to_check", place: Object.assign({}, row, k && { [k + "_count"]: row[k + "_count"] + 1, [k + "_last"]: today }) });
  };
  rpc.jc_place_report = (a) => report(a, placeRows().find((r) => r.id === a.p_place && !r.court));
  rpc.jc_court_report = (a) => report(a, placeRows().find((r) => r.court && r.court === a.p_facility));
  /* === end CMP-c === */
  return { rpc, st };
}

// R6c: Organizer Tools → Community → Info (the editor). The stub answers as the live R6a admin functions do:
// jc_admin_info_list() = every page (hidden too) in order; _save(p_id, p_page, p_seen, p_mark) replaces the whole page
// and raises STALE unless p_seen = updated_at; _hide(p_id, p_hidden) = the page; _move(p_id, p_up) = the list.
// CI_SAMPLE copies the e2e community's live sample pages (the emergency numbers are as typed there, not verified).
const CI_P1 = "dddddddd-6666-4666-8666-000000000001", CI_P2 = "dddddddd-6666-4666-8666-000000000002", CI_P3 = "dddddddd-6666-4666-8666-000000000003";
const ciPage = (o) => Object.assign({ title_ar: "", line_en: "", line_ar: "", body_en: "", body_ar: "", rows: [], hidden: false,
  recent: false, marked_at: null, created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z" }, o);
const CI_SAMPLE = [
  ciPage({ id: CI_P1, sort: 1, title_en: "Emergency numbers", title_ar: "أرقام الطوارئ", line_en: "Police, ambulance and fire",
    rows: [{ name_en: "Police", name_ar: "الشرطة", btns: [{ k: "call", v: "999" }] },
           { name_en: "Ambulance", name_ar: "الإسعاف", btns: [{ k: "call", v: "998" }] },
           { name_en: "Civil Defence (fire)", name_ar: "الدفاع المدني", btns: [{ k: "call", v: "997" }] }],
    updated_at: "2026-12-15T06:00:00.123456Z", recent: true, marked_at: "2026-12-15T06:00:00Z" }),
  ciPage({ id: CI_P2, sort: 2, title_en: "Getting around (sample)", line_en: "Sample page",
    body_en: "**Sample** text: the shuttle stops by the community centre.", body_ar: "**نص** تجريبي: تتوقف الحافلة عند مركز المجتمع.",
    rows: [{ name_en: "Community centre (sample)", line_en: "Sample pin", btns: [{ k: "dir", v: { lat: 24.552, lng: 54.49 } }] }],
    updated_at: "2026-12-15T06:00:01Z" }),
  ciPage({ id: CI_P3, sort: 3, title_en: "Useful links (sample)", line_en: "Sample page", hidden: true,
    rows: [{ name_en: "Commons", btns: [{ k: "link", v: "https://commons.ae" }] },
           { name_en: "Email the organisers (sample)", btns: [{ k: "email", v: "organisers@example.com" }] }],
    updated_at: "2026-12-15T06:00:02Z" }),
];
// opts: { scopes, pages, modules (config modules), listFail (code; once), saveFail (code, every save) , log }
function infoAdminBackend(opts = {}) {
  const ab = adminBackend({ scopes: opts.scopes || ["community"] });
  const st = Object.assign(ab.st, { pages: JSON.parse(JSON.stringify(opts.pages || CI_SAMPLE)), listCalls: 0, saveFail: opts.saveFail || null,
    log: opts.log || [], clock: Date.parse("2026-12-15T10:00:00Z"), modules: opts.modules || CM_CONFIG.modules });
  const community = () => st.scopes.includes("community");
  const tick = () => new Date(st.clock += 60000).toISOString();
  const rpc = Object.assign({}, ab.rpc, {
    jc_config_get: () => ok(Object.assign({}, CM_CONFIG, { modules: st.modules })),
    jc_admin_homes_list: () => ok({ homes: [], pending: [] }),
    jc_admin_log_list: () => ok(st.log),
    jc_admin_info_list: () => {
      st.listCalls++;
      if (!community()) return raise("NOT_ADMIN");
      if (opts.listFail && (!opts.once || st.listCalls === 1)) return raise(opts.listFail);
      return ok(st.pages);
    },
    jc_admin_info_save: (a) => {
      if (!community()) return raise("NOT_ADMIN");
      if (st.saveFail) { const r = raise(st.saveFail); r.body.details = st.saveDetail || null; return r; }
      const now = tick();
      const fields = {};
      ["title_en", "title_ar", "line_en", "line_ar", "body_en", "body_ar"].forEach((k) => { fields[k] = a.p_page[k] || ""; });
      fields.rows = a.p_page.rows || [];
      if (a.p_id == null) {
        if (st.pages.length >= 30) return raise("TOO_MANY");
        const p = ciPage(Object.assign({ id: "dddddddd-6666-4666-8666-0000000001" + String(st.pages.length).padStart(2, "0"),
          sort: st.pages.length + 1, created_at: now, updated_at: now, recent: !!a.p_mark }, fields));
        st.pages.push(p);
        st.log.unshift({ at: now, actor: "Zee", action: "info_save", target: { page: p.id } });
        return ok(p);
      }
      const p = st.pages.find((x) => x.id === a.p_id);
      if (!p) return raise("NOT_FOUND");
      if (Date.parse(a.p_seen) !== Date.parse(p.updated_at)) return raise("STALE");
      Object.assign(p, fields, { updated_at: now }, a.p_mark ? { recent: true, marked_at: now } : {});
      st.log.unshift({ at: now, actor: "Zee", action: "info_save", target: { page: p.id } });
      return ok(p);
    },
    jc_admin_info_hide: (a) => {
      if (!community()) return raise("NOT_ADMIN");
      const p = st.pages.find((x) => x.id === a.p_id);
      if (!p) return raise("NOT_FOUND");
      p.hidden = a.p_hidden; p.updated_at = tick();
      if (a.p_hidden) st.log.unshift({ at: p.updated_at, actor: "Zee", action: "info_hide", target: { page: p.id } });
      return ok(p);
    },
    jc_admin_info_move: (a) => {
      if (!community()) return raise("NOT_ADMIN");
      const i = st.pages.findIndex((x) => x.id === a.p_id);
      if (i < 0) return raise("NOT_FOUND");
      const j = a.p_up ? i - 1 : i + 1;
      if (j >= 0 && j < st.pages.length) { const t = st.pages[i]; st.pages[i] = st.pages[j]; st.pages[j] = t; }
      st.pages.forEach((p, n) => { p.sort = n + 1; });
      return ok(st.pages);
    },
  });
  return { st, rpc };
}

/* HV2c (Commons home v2): the hub's jc_home_for_me fixtures */
// hubBackend({ modules, scopes, forMe, fail }) answers as the live jc_home_for_me (HV2a) does: a section is null while its
// module is off; cat_reports only for a Cats coordinator / volunteer / community admin with Cats on. forMe: the answer's
// sections (merged over an all-empty answer), or a function (call number) → answer; fail: the read answers 500.
const HUB_PET = "22222222-cccc-4ccc-8ccc-000000000001", HUB_PET2 = "22222222-cccc-4ccc-8ccc-000000000002";
const HUB_EVENT = "99999999-cccc-4ccc-8ccc-000000000001", HUB_BOOKING = "11111111-cccc-4ccc-8ccc-000000000001";
const HUB_ALL_ON = { events: { enabled: true }, bookings: { enabled: true }, pets: { enabled: true }, cats: { enabled: true },
  marketplace: { enabled: true }, borrow: { enabled: true }, community: { enabled: true } };
// a community date (Asia/Dubai, as the server's v_today) n days from today, "YYYY-MM-DD"
function hubDay(n) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(Date.now() + n * 864e5)).forEach((x) => { p[x.type] = x.value; });
  return p.year + "-" + p.month + "-" + p.day;
}
const hubAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const HUB_HOME40 = { village: "seef-al-jubail", type: "villa", building: null, number: "40" };
function hubMarket(over = {}) {
  return { sell: Object.assign({ checkin: [], ended: [] }, over.sell || {}),
    borrow: Object.assign({ borrowed: [], to_answer: [], still_lending: [], lapsed_requests: [] }, over.borrow || {}),
    borrowing: { out: [], waiting: [] } };
}
// one card of every kind
const HUB_FULL = {
  missing: { n: 1, first: { id: HUB_PET, name: "Biscuit", species: "cat", since: hubAgo(2), note: "Near the souk" } },
  seen_out: [{ id: HUB_PET2, name: "Mochi", at: hubAgo(1) }],
  cat_reports: { n: 3, oldest_at: hubAgo(30) },
  event: { n: 1, first: { id: HUB_EVENT, title_en: "Haq al Laila", title_ar: "حق الليلة", starts_at: hubDay(5) + "T15:00:00Z" } },
  booking: { n: 1, id: HUB_BOOKING, facility: "Football pitch 2", facility_ar: "ملعب كرة القدم 2",
             starts_at: hubDay(1) + "T14:00:00Z", ends_at: hubDay(1) + "T15:00:00Z" },
  market: hubMarket({
    sell: { checkin: [{ listing: "l1", title: "Sofa", kind: "sale", due_at: hubAgo(24), lapsed: false }],
            ended: [{ listing: "l2", title: "Cot", kind: "free", ended_at: hubAgo(48) }] },
    borrow: { borrowed: [{ listing: "l3", loan: "o3", title: "Drill", lender_home: HUB_HOME40, return_by: hubDay(1), overdue: false },
                         { listing: "l4", loan: "o4", title: "Ladder", lender_home: HUB_HOME40, return_by: hubDay(-2), overdue: true }],
              to_answer: [{ loan: "o5", listing: "l5", title: "Tent", home: HUB_HOME40, requested_at: hubAgo(3) }],
              still_lending: [{ listing: "l6", title: "Pressure washer", due_at: hubAgo(24), lapsed: false }] } }),
};
function hubBackend(opts = {}) {
  const modules = opts.modules || HUB_ALL_ON, scopes = opts.scopes || [];
  const on = (k) => !!(modules[k] && modules[k].enabled === true);
  let n = 0;
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules }, opts.config || {})),
    jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: scopes, admin_events: [] })) : raise("NOT_SIGNED_IN")),
    jc_home_for_me: (a, c) => {
      if (!c.signedIn) return raise("NOT_SIGNED_IN");
      n += 1;
      if (typeof opts.fail === "function" ? opts.fail(n) : opts.fail) return { status: 500, body: { message: "boom" } };
      const f = (typeof opts.forMe === "function" ? opts.forMe(n) : opts.forMe) || {};
      const has = (k) => Object.prototype.hasOwnProperty.call(f, k);
      const role = scopes.some((s) => ["cats", "cats_vol", "community"].includes(s));
      return ok({ v: 1,
        missing: on("pets") ? (has("missing") ? f.missing : { n: 0, first: null }) : null,
        seen_out: on("pets") ? (has("seen_out") ? f.seen_out : []) : null,
        cat_reports: on("cats") && role ? (has("cat_reports") ? f.cat_reports : { n: 0, oldest_at: null }) : null,
        event: on("events") ? (has("event") ? f.event : { n: 0, first: null }) : null,
        booking: on("bookings") ? (has("booking") ? f.booking : { n: 0 }) : null,
        market: on("marketplace") || on("borrow") ? (has("market") ? f.market : hubMarket()) : null,
        parcels: on("community") ? (has("parcels") ? f.parcels : []) : null,                         // PN
        failed: has("failed") ? f.failed : [] });
    },
  };
  return { rpc };
}
module.exports = { tapWhenStill, petsBackend, courtsBackend, COURT_ID, PET_GROUP, petId, PET_MY_HOME, PET_V40, PET_MINE_HOME, PET_PNG, eventsBackend, adminBackend, signIn, LIVE_ID, PAST_ID, SCHEMA, LIVE, PAST, ENTRIES, STATS,
  PIN_SCHEMA, home, pinEvent, PINS_ID, HAQ_ID, DAY_ID, LIGHTS_ID, LIGHTS_EVENT, LIGHTS_SAFETY, dayBackend, healthReport, digestHealth, NOTICES,
  ADMIN_DRAFT_ID, ADMIN_LIVE_ID, ADMIN_PAST_ID, ADMIN_MARKET_ID, ADMIN_MARKET,
  petsV2Backend, PV2_DEFAULTS,                                                                    // PV2
  communityBackend, CM_CONFIG, CM_HOMES, CM_HERE, CM_PAGES, CM_PAGE_BUS, CM_PAGE_CONTACTS, infoAdminBackend, CI_SAMPLE, CI_P1, CI_P2, CI_P3,   // R6
  hubBackend, hubDay, hubAgo, hubMarket, HUB_FULL, HUB_ALL_ON, HUB_PET, HUB_PET2, HUB_EVENT, HUB_HOME40 };                      // HV2

// inbBackend({ ...hubBackend opts, news, orgTodo, st, dismiss }) answers jc_home_for_me as v 2 (INB-a, live 2026-12-18): the v1
// keys from hubBackend unchanged, plus `news` (items not dismissed at or after their stamp; back = an older dismissal exists)
// and `org_todo`. jc_inbox_dismiss keeps the server's state in `st` (pass one st to two browser contexts: one person, two
// devices). news: an array or a function (call number) → array; dismiss(args, n): an answer to return instead, or a Promise
// that holds the call (resolving to nothing lets it go on); holdRead(n): a Promise that holds read n's (already built) answer.
const INB_EV2 = "99999999-cccc-4ccc-8ccc-000000000002", INB_EV3 = "99999999-cccc-4ccc-8ccc-000000000003";
const inbStamp = (iso) => iso.replace("Z", "+00:00");                       // as Postgres renders a timestamptz in jsonb
let inbFixed = null;                                                        // built once per run: stamps must not move between reads
function inbNews() {
  if (inbFixed) return inbFixed.map((x) => Object.assign({}, x));
  const missingSince = inbStamp(hubAgo(2)), seenAt = inbStamp(hubAgo(1));
  const soon = inbStamp(new Date(Math.ceil(Date.now() / 36e5) * 36e5 + 36e5).toISOString().replace(".000", ""));   // the next hour + 1

  inbFixed = [
    { kind: "pet_missing", ref: HUB_PET, stamp: missingSince, name: "Biscuit", species: "cat", since: missingSince, note: "Near the souk" },
    { kind: "pet_seen", ref: HUB_PET2, stamp: seenAt, name: "Mochi", at: seenAt },
    { kind: "event_starting", ref: INB_EV3, stamp: soon, title_en: "Movie Night", title_ar: "ليلة السينما", starts_at: soon, ends_at: null },
    { kind: "event_open", ref: HUB_EVENT, stamp: "1970-01-01T00:00:00+00:00", title_en: "Haq al Laila", title_ar: "حق الليلة",
      starts_at: hubDay(5) + "T15:00:00+00:00", ends_at: null },
    { kind: "event_changed", ref: INB_EV2, stamp: inbStamp(hubAgo(5)), title_en: "Beach Clean-up", title_ar: "تنظيف الشاطئ",
      starts_at: hubDay(8) + "T05:00:00+00:00", ends_at: null },
  ];
  return inbNews();
}
function inbBackend(opts = {}) {
  const st = opts.st || { seen: {} };
  const key = (x) => x.kind + ":" + x.ref;
  const base = hubBackend(Object.assign({ forMe: HUB_FULL }, opts));
  let reads = 0, dismisses = 0;
  const rpc = Object.assign({}, base.rpc, {
    jc_home_for_me: async (a, c) => {
      const r = base.rpc.jc_home_for_me(a, c);
      if (r.status !== 200) return r;
      const n = ++reads;
      const items = (typeof opts.news === "function" ? opts.news(n) : opts.news) || inbNews();
      const news = items.filter((x) => !(st.seen[key(x)] >= Date.parse(x.stamp)))
        .map((x) => Object.assign({ back: st.seen[key(x)] != null }, x));
      const res = ok(Object.assign({}, r.body, { v: 2, news, org_todo: opts.orgTodo === undefined ? null : opts.orgTodo }));
      if (opts.holdRead) await opts.holdRead(n);                       // answered as of now, delivered when the test says
      return res;
    },
    jc_inbox_dismiss: async (a, c) => {
      if (!c.signedIn) return raise("NOT_SIGNED_IN");
      dismisses += 1;
      if (opts.dismiss) { const r = await opts.dismiss(a, dismisses); if (r) return r; }   // may hold the call (a Promise)
      const items = a.p_items;
      if (!Array.isArray(items) || !items.length) return raise("BAD_FIELDS");
      if (items.length > 50) return raise("TOO_MANY");
      items.forEach((x) => { const k = key(x); st.seen[k] = Math.max(st.seen[k] || 0, Date.parse(x.stamp)); });
      return ok({ ok: true, n: items.length });
    },
  });
  return { st, rpc };
}
Object.assign(module.exports, { inbBackend, inbNews, inbStamp, INB_EV2, INB_EV3 });


// The live Jubail row after migration 20261217120000 (shape and numbers as queried 2026-12-17; labels as admin.js
// HALLOWEEN), with no Commons sign-ups: jc_events_list / jc_event_get answer as the server does for it.
const H26_ID = "26262626-2626-4262-8262-262626262626";
const H26_SCHEMA = { fields: {
  treats: { type: "enum", values: ["candy", "non_food", "both"], required: true, pin: "glyph",
    label_en: "What will you hand out?", label_ar: "ماذا ستوزّع؟",
    labels_en: { candy: "Candy only", non_food: "Non-food treats only (allergy-friendly)", both: "Both — candy and non-food" },
    labels_ar: { candy: "حلوى فقط", non_food: "هدايا غير غذائية فقط (مناسبة لمن لديهم حساسية)", both: "الاثنان — حلوى وهدايا غير غذائية" },
    glyphs: { candy: "🍬", non_food: "🎃", both: "🍬🎃" }, allergy_friendly: ["non_food"] },
  handout: { type: "enum", values: ["door", "self_serve"], required: true,
    label_en: "On the night, treats are…", label_ar: "في تلك الليلة، توزَّع الحلوى…",
    labels_en: { door: "Handed out in person", self_serve: "Self-serve — left out for visitors" },
    labels_ar: { door: "باليد", self_serve: "خدمة ذاتية — تُترك للزوار" } },
  entrance: { type: "enum", values: ["front", "garden", "both"], required: true, pin: "ring",
    label_en: "Kids should come to…", label_ar: "على الأطفال القدوم إلى…",
    labels_en: { front: "Front gate", garden: "Garden gate (park side)", both: "Both gates" },
    labels_ar: { front: "البوابة الأمامية", garden: "بوابة الحديقة (جهة المنتزه)", both: "البوابتان" },
    ring_split: ["both"] },
} };
const H26_EVENT = { id: H26_ID, slug: "halloween-2026", title_en: "Halloween 2026", title_ar: "الهالوين 2026",
  description_en: null, description_ar: null, starts_at: "2026-10-30T20:00:00Z", ends_at: "2026-10-31T19:59:00Z",
  status: "archived", signups_open: false, coming_soon: false, ended: true, ends_effective: "2026-10-31T19:59:00Z",
  features: { giant_switch: true }, theme: {}, safety: {}, kind: "homes", look: "halloween", venue_name_en: null,
  venue_name_ar: null, venue_lat: null, venue_lng: null, capacity: null, spots: false, households_in: 0,
  places_left: null, payload_schema: H26_SCHEMA };
const H26_STATS = { homes: 124, done: 33, supply: {},
  by_village: { "souk-al-jubail": 44, "nad-al-dhabi": 31, "seef-al-jubail": 26, "ain-al-maha": 21, "marfaa-al-jubail": 2,
                "bada-al-jubail": 0 },
  by_type: { villa: 96, townhouse: 28, apartment: 0 },
  payload: { treats: { candy: 102, both: 19, non_food: 3 }, handout: { door: 86, self_serve: 38 },
             entrance: { front: 111, garden: 8, both: 5 } },
  legacy: { entries_total: 127, removed: 3, peak_snapshot_homes: 128, signup_window: ["2026-10-04", "2026-10-31"],
            non_food_offered: 22, source: "SignalPost jh_ tables, recorded in docs/halloween-2026-final.md",
            traffic: { unique_visitors: 355, map_loads: 4947, peak_hour: "17:00", peak_visitors: 175 } } };
// Jubail's villages as live (names from jc_villages, 2026-12-17), with Events on as at launch (live: off until then)
const H26_CONFIG = Object.assign({}, CONFIG, { modules: Object.assign({}, CONFIG.modules, { events: { enabled: true } }), villages: [
  { key: "ain-al-maha", en: "Ain Al Maha", ar: "عين المها", status: "delivered", delivery: null, parent: null },
  { key: "bada-al-jubail", en: "Bada Al Jubail", ar: "بدع الجبيل", status: "upcoming", delivery: "Late 2027", parent: null },
  { key: "marfaa-al-jubail", en: "Marfaa Al Jubail", ar: "مرفأ الجبيل", status: "delivered", delivery: null, parent: null },
  { key: "marsa-al-jubail", en: "Marsa Al Jubail", ar: "مرسى الجبيل", status: "delivered", delivery: null, parent: "marfaa-al-jubail" },
  { key: "nad-al-dhabi", en: "Nad Al Dhabi", ar: "ند الظبي", status: "delivered", delivery: null, parent: null },
  { key: "seef-al-jubail", en: "Seef Al Jubail", ar: "سيف الجبيل", status: "delivered", delivery: null, parent: null },
  { key: "souk-al-jubail", en: "Souk Al Jubail", ar: "سوق الجبيل", status: "delivered", delivery: null, parent: null },
] });
function h26Backend() {
  return { rpc: {
    jc_config_get: () => ok(H26_CONFIG),
    jc_events_list: () => ok([Object.assign({}, H26_EVENT, { homes_in: 124, households_in: null, full: false, my_status: null })]),
    jc_event_get: (a) => (a.p_event === H26_ID ? ok({ event: H26_EVENT, mine: null, stats: H26_STATS, entries: null })
                                               : raise("NOT_FOUND")),
  } };
}
Object.assign(module.exports, { h26Backend, H26_ID, H26_EVENT, H26_STATS, H26_CONFIG });

/* === CMP-b (places on The Community map) additions === */
// Made-up places and courts round the test community's made-up centre (24.53, 54.43). Every name says "(sample)".
const cmPlace = (group, kind, n, o = {}) => Object.assign({ id: "dddddddd-7777-4777-8777-" + String(n).padStart(12, "0"), group, kind,
  name_en: `Place ${n} (sample)`, name_ar: `مكان ${n} (sample)`, note_en: null, note_ar: null, lat: 24.524 + ((n * 3) % 7) * 0.0018, lng: 54.424 + ((n * 5) % 11) * 0.0014,
  status: "open", checked: "2026-12-20", open_count: 0, open_last: null, closed_count: 0, closed_last: null, again_on: null }, o);
const cmCourt = (kind, n, o = {}) => Object.assign({ id: "eeeeeeee-7777-4777-8777-" + String(n).padStart(12, "0"), kind,
  name_en: `Court ${n} (sample)`, name_ar: `ملعب ${n} (sample)`, location_note: null, village_key: null, lat: 24.5325 + n * 0.0004, lng: 54.4275,
  open_time: "06:00:00", close_time: "22:00:00", slot_minutes: 60, window_days: 7, walk_on: false }, o);
// a few of each: four statuses, a place with no pin, a long name; the sports court of each kind, one walk-on, one with no pin
const CM_PLACES = [
  cmPlace("shops", "supermarket", 1, { name_en: "Corner Market (sample)", name_ar: "سوق الزاوية (sample)", note_en: "Open late on weekends.", note_ar: "مفتوح لوقت متأخر في نهاية الأسبوع." }),
  cmPlace("shops", "pharmacy", 2, { name_en: "Garden Pharmacy (sample)", name_ar: "صيدلية الحديقة (sample)", status: "unconfirmed" }),
  cmPlace("food", "cafe", 3, { name_en: "Harbour Café (sample)", name_ar: "مقهى الميناء (sample)", status: "closed_now" }),
  cmPlace("sport", "gym", 4, { name_en: "Lagoon Gym (sample)", name_ar: "نادي البحيرة (sample)" }),
  cmPlace("parks", "playground", 5, { name_en: "Dune Playground (sample)", name_ar: "ألعاب الكثبان (sample)", lat: 24.5303, lng: 54.4326 }),
  cmPlace("parks", "park", 6, { name_en: "The Long Mangrove Boardwalk Park and Picnic Gardens (sample)", name_ar: "حديقة ممشى القرم الطويل وحدائق النزهات العائلية (sample)", status: "unconfirmed" }),
  cmPlace("faith", "mosque", 7, { name_en: "East Mosque (sample)", name_ar: "المسجد الشرقي (sample)" }),
  cmPlace("schools", "nursery", 8, { name_en: "Little Reeds Nursery (sample)", name_ar: "حضانة القصب الصغير (sample)", status: "coming" }),
  cmPlace("marina", "beach", 9, { name_en: "South Beach (sample)", name_ar: "الشاطئ الجنوبي (sample)" }),
  cmPlace("transport", "bus_stop", 10, { name_en: "Bus Stop 1 (sample)", name_ar: "موقف حافلات ١ (sample)" }),
  cmPlace("transport", "parking", 11, { name_en: "Old Parking (sample)", name_ar: null, lat: null, lng: null }),
  cmPlace("food", "restaurant", 12, { name_en: "Palm Kitchen (sample)", name_ar: "مطبخ النخيل (sample)", status: "coming", lat: null, lng: null }),
];
const CM_COURTS = [
  cmCourt("tennis", 1, { name_en: "Reed Tennis (sample)", name_ar: "تنس القصب (sample)", location_note: "Behind the park" }),
  cmCourt("basketball", 2, { name_en: "Shell Basketball (sample)", name_ar: "سلة الصدف (sample)", walk_on: true }),
  cmCourt("football", 3, { name_en: "Tide Football (sample)", name_ar: "قدم المد (sample)", lat: null, lng: null }),
];
const CM_PLACES_CONFIG = Object.assign({}, CM_CONFIG, { modules: Object.assign({}, CM_CONFIG.modules, { bookings: { enabled: true } }) });
const placesBackend = (opts = {}) => communityBackend(Object.assign({ config: CM_PLACES_CONFIG, places: CM_PLACES, courts: CM_COURTS }, opts));
Object.assign(module.exports, { cmPlace, cmCourt, CM_PLACES, CM_COURTS, CM_PLACES_CONFIG, placesBackend });
/* === end CMP-b === */

/* === CMP-c (Report Status) additions === */
// as CM_PLACES, with what homes said: counts of 1 and 2, one last checked long ago; the tennis court closed for now, the football pitch not confirmed
const CM_SAID = { 1: { open_count: 2, open_last: "2026-12-20", closed_count: 1, closed_last: "2026-12-18" }, 3: { closed_count: 2, closed_last: "2026-12-12", open_count: 1, open_last: "2026-12-14" },
  4: { checked: "2026-02", notopen_count: 1, notopen_last: "2026-12-10" }, 11: { checked: "2026-03" } };
const CM_REPORTED = CM_PLACES.map((p, i) => Object.assign({}, p, CM_SAID[i + 1]));
const CM_COURT_ROWS = { [CM_COURTS[0].id]: { id: "dddddddd-7777-4777-8777-000000000101", status: "closed_now", closed_count: 2, closed_last: "2026-12-19" },
  [CM_COURTS[2].id]: { id: "dddddddd-7777-4777-8777-000000000102", status: "unconfirmed", notopen_count: 2, notopen_last: "2026-12-17" } };
Object.assign(module.exports, { CM_REPORTED, CM_COURT_ROWS });
/* === end CMP-c === */

/* === CMP-d (places in Organizer Tools) additions === */
// The admin list as jc_admin_places_list answers it: CM_REPORTED with the admin's own fields, the courts, what is to check and what is old
const PA_ADMIN = { source: null, evidence: null, ref: null, court: null, status_at: "2026-12-20T08:00:00.123456+00:00", checked_at: "2026-12-20T08:00:00+00:00",
  created_at: "2026-12-01T08:00:00+00:00", updated_at: "2026-12-20T08:00:00.123456+00:00" };
const paId = (n) => "dddddddd-7777-4777-8777-" + String(n).padStart(12, "0"), paReport = (n) => "ffffffff-7777-4777-8777-" + String(n).padStart(12, "0");
const paCheck = (n, kind, o = {}) => Object.assign({ place: paId(n), kind, report: paReport(n), homes: 1, last: "2026-12-28", note: null, lat: null, lng: null }, o);
const PA_CHECKS = [
  paCheck(3, "temp_closed", { homes: 2 }), paCheck(2, "not_open", { homes: 2 }), paCheck(9, "closed_good"), paCheck(10, "never"),
  paCheck(1, "details", { note: "It moved next door. <b>New name</b>" }), paCheck(5, "pin", { lat: 24.5312, lng: 54.4341 }), paCheck(11, "pin", { lat: 24.5282, lng: 54.4301 }),
  paCheck(101, "temp_closed", { homes: 3 }), paCheck(102, "pin", { lat: 24.5341, lng: 54.4262 }),
];
const paPlaces = () => CM_REPORTED.map((p, i) => Object.assign({}, PA_ADMIN, p, i === 0 ? { source: "operator", evidence: "Sign on the door", ref: "s-001" } : i === 5 ? { source: "developer", ref: "s-006" } : {}))
  .concat(CM_COURTS.map((c) => Object.assign({}, PA_ADMIN, { id: null, court: c.id, group: "sport", kind: c.kind, name_en: c.name_en, name_ar: c.name_ar, note_en: null, note_ar: null,
    lat: c.lat, lng: c.lng, status: "open", checked: null, checked_at: null }, CM_COURT_ROWS[c.id])));
const PA_FIELDS = ["group", "kind", "name_en", "name_ar", "note_en", "note_ar", "lat", "lng", "status", "source", "evidence", "ref"];
// opts: places, checks, stale (ids), log; st.fail = { <rpc>: a reply or a function of the call } answers in its place, st.hold[<rpc>] = a promise to wait for
function placesAdminBackend(opts = {}) {
  const ab = infoAdminBackend({ scopes: opts.scopes, log: opts.log, modules: CM_PLACES_CONFIG.modules });
  const st = Object.assign(ab.st, { places: opts.places || paPlaces(), checks: opts.checks || PA_CHECKS.slice(), stale: opts.stale || [paId(4), paId(7)], fail: {}, hold: {}, n: 200 });
  const now = () => new Date(st.clock += 60000).toISOString(), at = (id) => st.places.find((p) => p.id === id);
  const write = (p, f, all) => { if (all) PA_FIELDS.forEach((k) => { p[k] = f[k] === undefined ? null : f[k]; }); else Object.assign(p, f); p.status = p.status || "unconfirmed"; p.updated_at = now(); return p; };
  const add = (f) => { st.n += 1; const p = write(Object.assign({}, cmPlace("shops", "shop", st.n), PA_ADMIN, { id: paId(st.n) }), f, true); if (p.source === "developer" && p.status === "open") p.status = "unconfirmed"; st.places.push(p); return p; };
  const own = {
    jc_admin_places_list: () => ok({ places: st.places, checks: st.checks, stale: st.stale }),
    jc_admin_place_save: (a) => {
      if (!a.p_id) return ok(add(a.p_place));
      const p = at(a.p_id);
      return !p ? raise("NOT_FOUND") : Date.parse(a.p_seen) !== Date.parse(p.updated_at) ? raise("STALE") : ok(write(p, a.p_place, true));
    },
    jc_admin_places_import: (a) => {
      let added = 0;
      a.p_rows.forEach((r) => { const p = r.ref && st.places.find((x) => x.ref === r.ref); if (p) { const was = p.status; write(p, r); if (p.source === "developer" && r.status === "open") p.status = was; } else { add(r); added += 1; } });
      return ok({ added, updated: a.p_rows.length - added });
    },
    jc_admin_place_remove: (a) => { if (!at(a.p_id)) return raise("NOT_FOUND"); st.places = st.places.filter((p) => p.id !== a.p_id); st.checks = st.checks.filter((c) => c.place !== a.p_id); return ok({ removed: true }); },
    jc_admin_place_check: (a) => {
      if (!st.checks.some((c) => c.place === a.p_place && c.report === a.p_report)) return raise("NOT_FOUND");
      st.checks = st.checks.filter((c) => c.report !== a.p_report || c.place !== a.p_place);
      const p = at(a.p_place);
      if (a.p_action === "reopen") p.status = "open";
      return ok(p);
    },
    jc_admin_places_still_open: (a) => { st.stale = st.stale.filter((x) => !a.p_ids.includes(x)); return ok({ marked: a.p_ids.length }); },
    jc_admin_court_status_set: (a) => { const p = st.places.find((x) => x.court === a.p_facility); p.status = a.p_status; return ok(p); },
    jc_admin_community_homes_set: (a) => { st.modules = Object.assign({}, st.modules, { community: Object.assign({}, st.modules.community, { homes: a.p_on }) }); return ok(st.modules); },
  };
  const guarded = {};
  for (const [name, fn] of Object.entries(own)) guarded[name] = async (a, ctx) => {
    if (st.hold[name]) await st.hold[name];
    if (!st.scopes.includes("community")) return raise("NOT_ADMIN");
    const f = st.fail[name];
    return f ? (typeof f === "function" ? f(a) || fn(a, ctx) : f) : fn(a, ctx);
  };
  return { st, rpc: Object.assign({}, ab.rpc, guarded) };
}
Object.assign(module.exports, { paId, paReport, paCheck, PA_CHECKS, paPlaces, placesAdminBackend });
/* === end CMP-d === */
