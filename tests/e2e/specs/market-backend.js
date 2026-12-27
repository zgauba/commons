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
    group: opts.group || null,          // MK-WA: the classifieds group invite link
    groupFail: opts.groupFail || null,  // a refusal code for jc_market_group_get
    forMe: opts.forMe || null,          // { checkin: [...], ended: [...] } — else none
    // MK-d: Borrow — its own switch; borrow items carry lent / loan / requests (the lender's) / my_request (anyone else's)
    borrow: !!opts.borrow,
    bForMe: opts.bForMe || null,        // { borrowed, to_answer, still_lending, lapsed_requests } — else empty
    borrowing: opts.borrowing || null,  // { out, waiting } — else empty
  };
  const isB = (l) => l.kind === "borrow";
  const visible = (l) => l.state === "open" && !l.hidden && (isB(l) ? !l.paused && !l.lending_lapsed
    : !l.checkin_lapsed && Date.parse(l.expires_at) > NOW);
  const lent = (l) => isB(l) && !!l.loan;
  const card = (l) => {
    const c = { id: l.id, kind: l.kind, category: l.category, title: l.title, price: l.price, village: l.village,
      photo: l.photos[0] || null, listed_at: l.relisted_at || l.created_at, last_confirmed_at: l.last_confirmed_at, mine: l.mine };
    if (isB(l) && l.state === "open") c.lent = lent(l);
    if (l.mine) Object.assign(c, { state: l.state, hidden: l.hidden, expires_at: isB(l) ? undefined : l.expires_at,
      checkin_due: !isB(l) && l.checkin_due, checkin_lapsed: !isB(l) && l.checkin_lapsed });
    if (l.mine && isB(l)) Object.assign(c, { lending_due: !!l.lending_due, lending_lapsed: !!l.lending_lapsed, paused: !!l.paused,
      paused_why: l.paused ? (l.paused_why || "lender") : undefined, loan: l.loan ? Object.assign({}, l.loan) : undefined });
    return c;
  };
  const get = (l) => Object.assign(card(l), { description: l.description, photos: l.photos.slice(), home: l.home,
    contact: visible(l) && (l.mine || !lent(l)) ? l.contact : null, reported_by_me: l.mine ? null : l.reported_by_me },
    isB(l) && l.mine ? { requests: (l.requests || []).map((r) => Object.assign({}, r)) } : {},
    isB(l) && !l.mine ? { my_request: l.my_request ? Object.assign({}, l.my_request) : undefined } : {});
  // NTF-b2: read by someone it isn't on the board for: said so, and no photos
  const offBoard = (l) => !l.mine && (!visible(l) || !st.me.home);
  const flagOff = (kind) => (kind === "borrow" ? !st.borrow : !st.enabled);
  const bOff = () => (st.borrow ? null : raise("MODULE_OFF"));
  const today = new Date(NOW + 4 * 36e5).toISOString().slice(0, 10);          // Dubai
  const dayAdd = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
  const byOk = (d) => d == null || (d >= today && d <= dayAdd(today, 90));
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
      modules: { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: !!opts.pets }, marketplace: { enabled: st.enabled },
                 borrow: { enabled: st.borrow } } })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_market_list: (a) => {
      if (!["sell", "borrow"].includes(a.p_kind)) return raise("BAD_KIND");
      if (a.p_mine) {
        if (!st.enabled && !st.borrow) return raise("MODULE_OFF");
        return ok(st.listings.filter((l) => l.mine && !flagOff(l.kind)).map(card));
      }
      if (flagOff(a.p_kind === "borrow" ? "borrow" : "sale")) return raise("MODULE_OFF");
      if (!st.me.home) return raise("NO_HOME");
      return ok(st.listings.filter((l) => visible(l) && isB(l) === (a.p_kind === "borrow")).sort((x, y) => Date.parse(y.relisted_at || y.created_at) - Date.parse(x.relisted_at || x.created_at)).map(card));
    },
    jc_market_get: (a) => {
      const l = find(a.p_id);
      if (l ? flagOff(l.kind) : !st.enabled && !st.borrow) return raise("MODULE_OFF");
      // NTF-b2: whoever has the item, or got an answer in the last 7 days, can open it off the board; only the first without a home
      const mine = (l && isB(l) && l.state === "open" && !l.hidden && l.my_request && l.my_request.state) || "";
      if (!l || (!l.mine && !visible(l) && !["active", "declined", "lent_elsewhere"].includes(mine) && !l.answered)) return raise("NOT_FOUND");   // answered: before this request
      if (!l.mine && !st.me.home && mine !== "active") return raise("NO_HOME");
      return ok(offBoard(l) ? Object.assign(get(l), { off_board: true, photo: undefined, photos: [] }) : get(l));
    },
    jc_market_save: (a) => {
      if (!["sale", "free", "borrow"].includes(a.p_kind)) return raise("BAD_KIND");
      if (flagOff(a.p_kind)) return raise("MODULE_OFF");
      if (!CATS.includes(a.p_category) || (a.p_kind === "borrow" && ["vehicles", "building"].includes(a.p_category))) return raise("BAD_CATEGORY");
      if (!a.p_title || a.p_title.length < 3 || a.p_title.length > 60) return raise("BAD_TITLE");
      if ((a.p_kind === "sale") !== (a.p_price != null) || (a.p_price != null && !(a.p_price >= 1 && a.p_price <= 1000000))) return raise("BAD_PRICE");
      if (!a.p_contact) return raise("NUMBER_REQUIRED");
      const num = phone(a.p_contact);
      if (!num) return raise("BAD_NUMBER");
      const l = find(a.p_id);
      if (l) {
        if (!l.mine) return raise("NOT_FOUND");
        if (isB(l) !== (a.p_kind === "borrow")) return raise("BAD_KIND");
        Object.assign(l, { kind: a.p_kind, category: a.p_category, title: a.p_title, description: a.p_description, price: a.p_price, contact: num });
        return ok(get(l));
      }
      if (!st.me.home) return raise("NO_HOME");
      const n = { id: a.p_id, kind: a.p_kind, category: a.p_category, title: a.p_title, description: a.p_description, price: a.p_price,
        village: st.me.home.village, photos: [], created_at: new Date(NOW + (st.n++) * 1000).toISOString(), home: MY_HOME, contact: num,
        mine: true, state: "open", hidden: false, last_confirmed_at: null, expires_at: new Date(NOW + 90 * DAY).toISOString(),
        checkin_due: false, checkin_lapsed: false, reported_by_me: false };
      if (a.p_kind === "borrow") Object.assign(n, { requests: [], loan: null });
      st.listings.unshift(n);
      return ok(get(n));
    },
    jc_market_photo_begin: (a) => {
      const l = find(a.p_id);
      if (l ? flagOff(l.kind) : off()) return raise("MODULE_OFF");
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
      Object.assign(l, { state: a.p_outcome, contact: null, loan: null, requests: [] });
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
      const l = find(a.p_id);
      if (l ? flagOff(l.kind) : off()) return raise("MODULE_OFF");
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
    // MK-WA-a: the classifieds WhatsApp group link (members with Marketplace on; set by Marketplace / community admins)
    jc_market_group_get: () => {
      if (!st.enabled) return raise("MODULE_OFF");
      if (st.groupFail) return raise(st.groupFail);
      return ok({ link: st.group });
    },
    jc_admin_market_group_set: (a) => {
      if (!modOk()) return raise("NOT_ADMIN");
      const v = String(a.p_link == null ? "" : a.p_link).trim();
      if (v.length > 200 || (v && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{16,40}$/.test(v))) return raise("BAD_LINK");
      st.group = v || null;
      return ok({ link: st.group });
    },
    jc_market_for_me: () => ok({ sell: st.forMe || { checkin: [], ended: [] },
      borrow: st.borrow && st.bForMe ? st.bForMe : { borrowed: [], to_answer: [], still_lending: [], lapsed_requests: [] },
      borrowing: st.borrow && st.borrowing ? st.borrowing : { out: [], waiting: [] } }),
    // MK-d: Borrow
    jc_market_borrow_request: (a) => {
      if (bOff()) return bOff();
      if (!st.me.home) return raise("NO_HOME");
      const l = find(a.p_id);
      if (!l || !isB(l) || !visible(l)) return raise("NOT_FOUND");
      if (l.mine) return raise("OWN_LISTING");
      if (l.my_request && l.my_request.id === a.p_loan_id) return ok(get(l));
      if (lent(l)) return raise("NOT_AVAILABLE");
      if (st.bFail) { const c = st.bFail; st.bFail = null; return raise(c); }
      if (l.my_request && l.my_request.state === "declined") return raise("DECLINED_RECENTLY");   // lent_elsewhere: no wait ("No wait")
      l.my_request = { id: a.p_loan_id, state: "requested", requested_at: new Date(NOW).toISOString() };
      return ok(get(l));
    },
    jc_market_borrow_withdraw: (a) => {
      if (bOff()) return bOff();
      const l = st.listings.find((x) => x.my_request && x.my_request.id === a.p_loan_id);
      if (!l) return raise("NOT_FOUND");
      if (l.my_request.state !== "requested") return raise("NOT_WAITING");
      l.my_request = null;
      return ok({ id: a.p_loan_id, state: "withdrawn" });
    },
    jc_market_request_seen: (a) => {
      if (bOff()) return bOff();
      const f = st.bForMe;
      if (!f || !f.lapsed_requests.some((x) => x.loan === a.p_loan_id)) return raise("NOT_FOUND");
      f.lapsed_requests = f.lapsed_requests.filter((x) => x.loan !== a.p_loan_id);
      return ok({ id: a.p_loan_id, seen: true });
    },
    jc_market_loan_decide: (a) => {
      if (bOff()) return bOff();
      if (typeof a.p_confirm !== "boolean") return raise("BAD_VALUE");
      const l = st.listings.find((x) => x.mine && (x.requests || []).some((r) => r.id === a.p_loan_id));
      if (!l) return raise("NOT_FOUND");
      if (st.bFail) { const c = st.bFail; st.bFail = null; return raise(c); }
      const r = l.requests.find((x) => x.id === a.p_loan_id);
      if (!a.p_confirm) { l.requests = l.requests.filter((x) => x !== r); return ok(get(l)); }
      if (lent(l)) return raise("ALREADY_LENT");
      if (!byOk(a.p_return_by)) return raise("BAD_RETURN_BY");
      l.loan = { id: r.id, home: r.home, return_by: a.p_return_by || undefined, since: new Date(NOW).toISOString() };
      l.requests = [];
      return ok(get(l));
    },
    jc_market_loan_lent: (a) => {
      if (bOff()) return bOff();
      const l = find(a.p_id);
      if (!l || !l.mine || !isB(l)) return raise("NOT_FOUND");
      if (lent(l)) return raise("ALREADY_LENT");
      if (!byOk(a.p_return_by)) return raise("BAD_RETURN_BY");
      l.loan = { id: "44444444-dddd-4ddd-8ddd-" + String(st.n++).padStart(12, "0"), return_by: a.p_return_by || undefined, since: new Date(NOW).toISOString() };
      l.requests = [];
      return ok(get(l));
    },
    jc_market_loan_return_by: (a) => {
      if (bOff()) return bOff();
      const l = st.listings.find((x) => x.mine && x.loan && x.loan.id === a.p_loan_id);
      if (!l) return raise("NOT_FOUND");
      if (!byOk(a.p_return_by)) return raise("BAD_RETURN_BY");
      l.loan.return_by = a.p_return_by || undefined;
      return ok(get(l));
    },
    jc_market_loan_returned: (a) => {
      const l = find(a.p_id);
      if (!l || !l.mine || !isB(l)) return raise("NOT_FOUND");
      l.loan = null;
      return ok({ id: l.id, lent: false });
    },
    jc_market_lending_set: (a) => {
      if (bOff()) return bOff();
      const l = find(a.p_id);
      if (!l || !l.mine || !isB(l)) return raise("NOT_FOUND");
      if (!["still", "pause", "resume"].includes(a.p_state)) return raise("BAD_VALUE");
      if (a.p_state === "pause") { if (lent(l)) return raise("LENT"); l.paused = true; }
      else Object.assign(l, { paused: false, lending_due: false, lending_lapsed: false });
      if (st.bForMe) st.bForMe.still_lending = st.bForMe.still_lending.filter((x) => x.listing !== a.p_id);
      return ok(get(l));
    },
  };
  return { st, rpc };
}

module.exports = { marketBackend, mkId, MK_NOW: NOW, mkIso: iso, MK_V40: V40, MK_MY_HOME: MY_HOME };
