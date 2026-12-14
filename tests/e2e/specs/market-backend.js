// MK-b — a stubbed Marketplace backend (Buy & Sell) that mirrors MK-a's rules (jc_market_card / _get / _save …):
// members see a listing's home label and, only while it is visible, its number; the poster's own view adds state,
// check-in and expiry. Lane-owned file (not backends.js: an `Object.assign(module.exports, …)` inside backends.js's
// MK block runs before its shared `module.exports = { … }` line, which would replace it).
const { ok, raise, CONFIG, MEMBER } = require("./stub");

const NOW = Date.parse("2026-12-14T06:30:00Z");                // 10:30 in Dubai
const DAY = 864e5;
const iso = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString();
const mkId = (n) => "33333333-cccc-4ccc-8ccc-" + String(n).padStart(12, "0");
const V40 = { village: "seef-al-jubail", type: "villa", building: null, number: "40" };
const MY_HOME = { village: "ain-al-maha", type: "villa", building: null, number: "12" };
const CATS = ["furniture_home", "appliances", "electronics", "kids_baby", "toys_games", "sports_outdoors", "vehicles",
              "tools_garden", "building", "party_events", "clothing_books", "other"];

function marketBackend(opts = {}) {
  const st = {
    enabled: opts.enabled !== false,
    me: opts.me || MEMBER,
    n: 100,
    listings: (opts.listings || [
      { id: mkId(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450, village: "seef-al-jubail",
        photos: ["jubail/m/" + mkId(1) + "/a.jpg"], created_at: iso(3), home: V40, contact: "+971501234567",
        description: "Seats six. Pickup only." },
      { id: mkId(2), kind: "free", category: "kids_baby", title: "Baby stroller", price: null, village: "seef-al-jubail",
        photos: [], created_at: iso(20), last_confirmed_at: iso(2), home: V40, contact: "+971509876543" },
      { id: mkId(3), kind: "sale", category: "electronics", title: "Old TV", price: 300, village: "ain-al-maha",
        photos: [], created_at: iso(1), home: MY_HOME, contact: "+971551112222", mine: true },
    ]).map((l) => Object.assign({ state: "open", hidden: false, description: null, last_confirmed_at: null, photos: [],
      expires_at: new Date(Date.parse(l.created_at || iso(0)) + 90 * DAY).toISOString(), checkin_due: false, checkin_lapsed: false,
      reported_by_me: false, mine: false }, l)),
    forMe: opts.forMe || null,          // { checkin: [...], ended: [...] } — else none
  };
  const visible = (l) => l.state === "open" && !l.hidden && !l.checkin_lapsed && Date.parse(l.expires_at) > NOW;
  const card = (l) => {
    const c = { id: l.id, kind: l.kind, category: l.category, title: l.title, price: l.price, village: l.village,
      photo: l.photos[0] || null, listed_at: l.relisted_at || l.created_at, last_confirmed_at: l.last_confirmed_at, mine: l.mine };
    if (l.mine) Object.assign(c, { state: l.state, hidden: l.hidden, expires_at: l.expires_at, checkin_due: l.checkin_due,
      checkin_lapsed: l.checkin_lapsed });
    return c;
  };
  const get = (l) => Object.assign(card(l), { description: l.description, photos: l.photos.slice(), home: l.home,
    contact: visible(l) ? l.contact : null, reported_by_me: l.mine ? null : l.reported_by_me });
  const find = (id) => st.listings.find((l) => l.id === id);
  const off = () => (st.enabled ? null : raise("MODULE_OFF"));
  const phone = (p) => {
    let d = String(p || "").replace(/[\s().-]/g, "");
    if (/^00/.test(d)) d = "+" + d.slice(2);
    return /^\+[0-9]{8,15}$/.test(d) && !/^\+9710/.test(d) ? d : null;
  };
  st.queue = opts.queue || [];
  st.modFail = null;                                  // a code the next moderation write is refused with
  const modOk = () => (st.me.admin_scopes || []).some((x) => x === "marketplace" || x === "community");
  const modWrite = (a, needReason, f, openOnly = true) => {
    if (!modOk()) return raise("NOT_ADMIN");
    if (st.modFail) { const c = st.modFail; st.modFail = null; return raise(c); }
    if (needReason && !a.p_reason) return raise("REASON_REQUIRED");
    if (needReason && !["banned", "scam", "offensive", "wrong_info", "other"].includes(a.p_reason)) return raise("BAD_REASON");
    const x = st.queue.find((q) => q.id === a.p_id);
    if (!x) return raise("NOT_FOUND");
    if (openOnly && x.state !== "open") return raise("NOT_OPEN");
    const r = f(x);
    return r && r.status ? r : ok({ id: x.id });
  };
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai", labels: opts.labels,
      modules: { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: !!opts.pets }, marketplace: { enabled: st.enabled } } })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_market_list: (a) => {
      if (off()) return off();
      if (a.p_kind !== "sell") return raise("BAD_KIND");
      if (a.p_mine) return ok(st.listings.filter((l) => l.mine).map(card));
      if (!st.me.home) return raise("NO_HOME");
      return ok(st.listings.filter((l) => visible(l)).sort((x, y) => Date.parse(y.relisted_at || y.created_at) - Date.parse(x.relisted_at || x.created_at)).map(card));
    },
    jc_market_get: (a) => {
      if (off()) return off();
      const l = find(a.p_id);
      if (!l || (!l.mine && !visible(l))) return raise("NOT_FOUND");
      return ok(get(l));
    },
    jc_market_save: (a) => {
      if (off()) return off();
      if (!["sale", "free"].includes(a.p_kind)) return raise("BAD_KIND");
      if (!CATS.includes(a.p_category)) return raise("BAD_CATEGORY");
      if (!a.p_title || a.p_title.length < 3 || a.p_title.length > 60) return raise("BAD_TITLE");
      if ((a.p_kind === "sale") !== (a.p_price != null) || (a.p_price != null && !(a.p_price >= 1 && a.p_price <= 1000000))) return raise("BAD_PRICE");
      if (!a.p_contact) return raise("NUMBER_REQUIRED");
      const num = phone(a.p_contact);
      if (!num) return raise("BAD_NUMBER");
      const l = find(a.p_id);
      if (l) {
        if (!l.mine) return raise("NOT_FOUND");
        Object.assign(l, { kind: a.p_kind, category: a.p_category, title: a.p_title, description: a.p_description, price: a.p_price, contact: num });
        return ok(get(l));
      }
      if (!st.me.home) return raise("NO_HOME");
      const n = { id: a.p_id, kind: a.p_kind, category: a.p_category, title: a.p_title, description: a.p_description, price: a.p_price,
        village: st.me.home.village, photos: [], created_at: new Date(NOW + (st.n++) * 1000).toISOString(), home: MY_HOME, contact: num,
        mine: true, state: "open", hidden: false, last_confirmed_at: null, expires_at: new Date(NOW + 90 * DAY).toISOString(),
        checkin_due: false, checkin_lapsed: false, reported_by_me: false };
      st.listings.unshift(n);
      return ok(get(n));
    },
    jc_market_photo_begin: (a) => {
      if (off()) return off();
      const l = find(a.p_id);
      if (!l || !l.mine) return raise("NOT_FOUND");
      if (l.photos.length >= 4) return raise("TOO_MANY_PHOTOS");
      return ok({ bucket: "pet-photos", path: "jubail/m/" + l.id + "/p" + (st.n++) + "." + a.p_ext, expires_in_seconds: 900 });
    },
    jc_market_photo_commit: (a) => {
      const l = find(a.p_id);
      if (!l || !l.mine) return raise("NOT_FOUND");
      l.photos.push(a.p_path);
      return ok(get(l));
    },
    jc_market_photo_remove: (a) => {
      const l = st.listings.find((x) => x.mine && x.photos.includes(a.p_path));
      if (!l) return raise("NOT_FOUND");
      l.photos = l.photos.filter((p) => p !== a.p_path);
      return ok(get(l));
    },
    jc_market_still: (a) => {
      const l = find(a.p_id);
      if (!l || !l.mine) return raise("NOT_FOUND");
      Object.assign(l, { last_confirmed_at: new Date(NOW).toISOString(), checkin_due: false, checkin_lapsed: false });
      if (st.forMe) st.forMe.checkin = st.forMe.checkin.filter((x) => x.listing !== a.p_id);
      return ok(get(l));
    },
    jc_market_close: (a) => {
      const l = find(a.p_id);
      if (!l || !l.mine) return raise("NOT_FOUND");
      if (!["sold", "given", "closed"].includes(a.p_outcome)) return raise("BAD_OUTCOME");
      Object.assign(l, { state: a.p_outcome, contact: null });
      if (st.forMe) st.forMe.checkin = st.forMe.checkin.filter((x) => x.listing !== a.p_id);
      return ok({ id: l.id, state: a.p_outcome });
    },
    jc_market_relist: (a) => {
      if (!a.p_contact) return raise("NUMBER_REQUIRED");
      const num = phone(a.p_contact);
      if (!num) return raise("BAD_NUMBER");
      const l = find(a.p_id);
      if (!l || !l.mine) return raise("NOT_FOUND");
      Object.assign(l, { state: "open", contact: num, relisted_at: new Date(NOW).toISOString(), expires_at: new Date(NOW + 90 * DAY).toISOString() });
      if (st.forMe) st.forMe.ended = st.forMe.ended.filter((x) => x.listing !== a.p_id);
      return ok(get(l));
    },
    jc_market_ended_dismiss: (a) => {
      if (st.forMe) st.forMe.ended = st.forMe.ended.filter((x) => x.listing !== a.p_id);
      return ok({ id: a.p_id, dismissed: true });
    },
    jc_market_report: (a) => {
      if (off()) return off();
      const l = find(a.p_id);
      if (!l || !visible(l)) return raise("NOT_FOUND");
      if (l.mine) return raise("OWN_LISTING");
      l.reported_by_me = true;
      return ok({ id: l.id, reported: true });
    },
    // MK-c moderation: Marketplace admins + community admins (jc_assert_admin('marketplace'))
    jc_admin_market_queue: (a) => {
      if (!modOk()) return raise("NOT_ADMIN");
      if (!["reported", "hidden"].includes(a.p_show)) return raise("BAD_FILTER");
      return ok(st.queue.filter((x) => x.state === "open" && (a.p_show === "hidden" ? x.hidden : x.reports > 0)).map((x) => Object.assign({}, x)));
    },
    jc_admin_market_hide: (a) => modWrite(a, true, (x) => Object.assign(x, { hidden: true, hidden_reason: a.p_reason, reports: 0, reasons: {}, notes: [] })),
    jc_admin_market_remove: (a) => modWrite(a, true, (x) => Object.assign(x, { state: "removed", reports: 0 })),
    jc_admin_market_unhide: (a) => modWrite(a, false, (x) => { if (x.state !== "open" || !x.hidden) return raise("NOT_HIDDEN"); Object.assign(x, { hidden: false, hidden_reason: null, reports: 0, reasons: {}, notes: [] }); }, false),
    jc_admin_market_dismiss: (a) => modWrite(a, false, (x) => Object.assign(x, { reports: 0, reasons: {}, notes: [], hidden: x.hidden_reason === "reports" ? false : x.hidden,
      hidden_reason: x.hidden_reason === "reports" ? null : x.hidden_reason }), false),
    jc_market_for_me: () => ok({ sell: st.forMe || { checkin: [], ended: [] },
      borrow: { borrowed: [], to_answer: [], still_lending: [], lapsed_requests: [] } }),
  };
  return { st, rpc };
}

module.exports = { marketBackend, mkId, MK_NOW: NOW, mkIso: iso };
