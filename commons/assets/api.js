/* Jubail Commons — shared client. Load after assets/vendor/supabase-*.js and
   assets/strings.js. One Supabase client per page.

   CONTRACT — every RPC goes through rpc(), which rejects on BOTH failure shapes:
   - a PostgREST error: the message is the RAISE code (MODULE_OFF, NOT_MEMBER, …)
   - an HTTP 200 whose top-level body has an "error" key (T3: BAD_CODE, BAD_ADMIN
     return instead of raise so the failure counter commits) — still a failure.
   Callers never see a "successful" failure. (Nested "error" keys, e.g. inside
   jc_admin_report's cleanup jobs, are data.) */

var JC_URL = "https://qrpxfssdeeuzmsmlbtbu.supabase.co";
var JC_KEY = "sb_publishable_cQKcp9tzYzeyrIO0Hzz6ZQ_jaxoq7QU"; /* publishable by design */

/* ?community=<slug> selects another community for this tab (the e2e smoke-test
   community). Harmless by design: the server derives a resident's community from
   their membership, never from client input; this only picks which join code and
   config the screens ask for. */
function jcCommunity(){
  var q = new URLSearchParams(location.search).get("community");
  try {
    if (q && /^[a-z][a-z0-9-]{1,30}$/.test(q)) sessionStorage.setItem("jc_community", q);
    return sessionStorage.getItem("jc_community") || "jubail";
  } catch(e){ return (q && /^[a-z][a-z0-9-]{1,30}$/.test(q)) ? q : "jubail"; }
}
/* JWC (incident 2026-11-17): the chosen community outlives the tab, so a new tab or the saved app keeps a tester's
   ?community=e2e instead of falling back to Jubail. A link's ?community= always wins and replaces it. This later
   declaration replaces the one above (both are hoisted; the last wins); integration folds it in place
   (docs/plans/JWC-shared-changes.md A1). A tab opened before this change still has its sessionStorage choice. */
function jcCommunity(){
  var re = /^[a-z][a-z0-9-]{1,30}$/, q = new URLSearchParams(location.search).get("community");
  q = q && re.test(q) ? q : null;
  /* SMF: Help opened from the iPhone app shows that app's community; not stored, and only in Help */
  var app = !q && location.pathname.indexOf("/help/") >= 0 && window.jcFromApp ? jcFromApp(2) : "";
  if (app) return app;
  if (window.JC_MCO && JC_MCO.c) return JC_MCO.c;   /* MCO: two communities signed in: the one this page is in */
  try {
    if (q) localStorage.setItem("jc_community", q);
    var s = localStorage.getItem("jc_community");
    if (s && re.test(s)) return s;
    var t = sessionStorage.getItem("jc_community");
    return t && re.test(t) ? t : "jubail";
  } catch(e){ return q || "jubail"; }
}
/* code review M1 (2026-12-15): forget a remembered community the landing page couldn't load (a mistyped link), so the
   next visit falls back to the default instead of keeping a broken card. A link's ?community= still wins. */
function jcCommunityForget(){ try { localStorage.removeItem("jc_community"); } catch(e){} }
/* LV2: after sign-in the account's own community is this phone's community (a member of e2e who signed in from a
   Jubail link must not keep landing on Jubail's pages) */
function jcCommunityRemember(id){ try { if (id && /^[a-z][a-z0-9-]{1,30}$/.test(id)) localStorage.setItem("jc_community", id); } catch(e){} }

/* Header name. The real one comes from the community's config; until it loads, the last name this
   browser saw (pages used to flash "Jubail Commons" before e.g. "E2E Test Commons" — Zee 2026-11-05),
   else the neutral platform name. `id`, when known, keeps another community's saved name out. */
function jcCommunityName(cfg, id){
  jcLabelsSet(cfg, id);                     /* RM: the section names come from the same config, same moment */
  var n = cfg && cfg.name_en ? { id: id || null, en: cfg.name_en, ar: cfg.name_ar || "" } : null;
  try {
    if (n) localStorage.setItem("jc_name", JSON.stringify(n));
    else {
      n = JSON.parse(localStorage.getItem("jc_name") || "null");
      if (n && (typeof n.en !== "string" || (id && n.id && n.id !== id))) n = null;
    }
  } catch(e){}
  if (!n || !n.en) return jcT("platform_brand");
  return jcLang() === "ar" && n.ar ? n.ar : n.en;
}

/* RM — section names (renamable modules; docs/plans/RM-renamable-modules.md). A community admin may set a
   NAME (bar, tabs, Settings) and a TITLE (page heading, hub card) per module, EN + AR (jc_config_get 'labels',
   written by jc_admin_module_label_set). Nothing set = the built-in strings below. Like jcCommunityName: a
   loaded config replaces the cache; until one loads (or if it fails), the last names this browser saw for
   this community. Display text only — callers esc() it, and give its element dir="auto". */
var JC_MOD_NAME  = { events: "module_events", bookings: "module_bookings", pets: "feat_pets",   cats: "feat_cats",   community: "module_community", marketplace: "module_marketplace", borrow: "module_borrow" };
var JC_MOD_TITLE = { events: "ev_title",      bookings: "module_bookings", pets: "module_pets", cats: "module_cats", community: "module_community", marketplace: "module_marketplace", borrow: "module_borrow" };
var JC_LABELS;                              /* undefined = not read yet; null = none */
function jcLabelsSet(cfg, id){
  if (cfg && typeof cfg === "object" && Object.prototype.hasOwnProperty.call(cfg, "labels")) {
    var l = cfg.labels && typeof cfg.labels === "object" && !Array.isArray(cfg.labels) ? cfg.labels : {};
    JC_LABELS = { id: id || cfg.id || null, labels: l };
    try { localStorage.setItem("jc_labels", JSON.stringify(JC_LABELS)); } catch(e){}
    return;
  }
  if (JC_LABELS !== undefined && !(JC_LABELS && id && JC_LABELS.id && JC_LABELS.id !== id)) return;
  var c = null;
  try { c = JSON.parse(localStorage.getItem("jc_labels") || "null"); } catch(e){}
  if (!c || typeof c !== "object" || !c.labels || typeof c.labels !== "object" || (id && c.id && c.id !== id)) c = null;
  JC_LABELS = c;
}
/* one stored string, or null: the server caps names at 14/18 and titles at 40; anything odd is ignored */
function jcLabel(key, part){
  if (JC_LABELS === undefined) jcLabelsSet(null, null);
  var e = JC_LABELS && Object.prototype.hasOwnProperty.call(JC_LABELS.labels, key) ? JC_LABELS.labels[key] : null;
  var p = e && typeof e === "object" ? e[part] : null;
  var v = p && typeof p === "object" ? p[jcLang() === "ar" ? "ar" : "en"] : null;
  return typeof v === "string" && v.trim() && v.length <= 40 ? v : null;
}
function jcModName(key){ return jcLabel(key, "name") || jcT(JC_MOD_NAME[key] || key); }

/* B-1 — the kinds of bookable place: ONE list for the organizer picker and every label. Must match the DB's
   jc_facilities_kind_check (20261117100000_b1_football_kind). Football, never soccer. An unknown kind (a newer
   server) reads "Other", never a wrong sport. */
var JC_FAC_KINDS = ["tennis", "basketball", "football"];
function jcKindText(kind){ return jcT(JC_FAC_KINDS.indexOf(kind) >= 0 ? "ct_kind_" + kind : "ct_kind_other"); }
/* B-1 F1 — why a booking was cancelled, as one line in the reader's language. The server writes codes
   (20261117120000_b1_reason_codes): PLACE_RETIRED, PLACE_UNPUBLISHED, "BLOCKED: " + the organizer's reason.
   Older rows carry English sentences, worded the same way. Anything else is an organizer's own text, shown as typed. */
function jcCancelText(r){
  r = r == null ? "" : String(r);
  if (r === "PLACE_RETIRED" || r === "Court no longer available") return jcT("bk_cx_retired");
  if (r === "PLACE_UNPUBLISHED" || r === "Court temporarily unavailable") return jcT("bk_cx_unpublished");
  if (r === "Household left") return jcT("bk_cx_home_left");
  var m = /^(?:BLOCKED: |Court blocked: )([\s\S]*)$/.exec(r);
  if (m) return jcFmt("bk_cx_blocked", { r: m[1] });
  return jcFmt("bk_cancelled_by_org", { r: r });
}
function jcModTitle(key){ return jcLabel(key, "title") || jcLabel(key, "name") || jcT(JC_MOD_TITLE[key] || key); }

/* NTK: a tapped notification's link carries ?jcn=<mark>. Out of the address before anything reads it (the start page,
   the way back after sign-in), and kept for this tab until it is reported (jcOpenedMark). */
(function(){
  try {
    var q = new URLSearchParams(location.search), m = q.get("jcn");
    if (m === null) return;
    q.delete("jcn");
    history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q.toString() : "") + location.hash);
    sessionStorage.setItem("jc_opened", m.slice(0, 200));
  } catch(e){}
})();

/* Captured BEFORE createClient: the client consumes and clears auth parameters
   (?code=…, #error_code=…) as soon as it is created, so a page reading the URL
   afterwards would never know it was opened from a reset link. */
var JC_URL_HASH = location.hash;
var JC_URL_SEARCH = location.search;

/* R3a start page: true only on the first Commons page of this browser tab / app launch
   (sessionStorage is per tab and per launch). Set on every page, so a reload, a tap on
   Commons, a sign-in return or an auto-update reload is never "first". No storage → false
   (never redirect). */
var JC_FIRST_PAGE = (function(){
  try { var f = !sessionStorage.getItem("jc_seen"); sessionStorage.setItem("jc_seen", "1"); return f; }
  catch(e){ return false; }
})();
/* MET growth source: a link shared on WhatsApp carries ?s=wa; first touch only, read once at join (account.js). */
(function(){
  try { if (/[?&]s=wa(&|$)/.test(location.search) && !localStorage.getItem("jc_src")) localStorage.setItem("jc_src", "whatsapp"); } catch(e){}
})();
/* The last jc_me_get this page saw (jcState, or a write that returns it). The bar reads its
   saved choices from here, so its callers never pass them in. */
var JC_ME = null;
/* SN-2: the site root (where assets/ lives), from this script's own URL, so the shared routing step can send any page
   to account/ — the landing page is at the root, every module one level down. */
var JC_ROOT = (function(){
  try { return new URL("../", document.currentScript.src); } catch (e) { return null; }
})();

/* Running as the app saved to the Home Screen (R3b): iPhone (navigator.standalone) or a
   standalone display mode. */
function jcStandalone(){
  try { return navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches); }
  catch(e){ return false; }
}

/* === MCO (the super admin in several communities) additions === docs/plans/MCO-contract.md
   One sign-in per community, side by side in this browser. The first one keeps the library's own storage name, so for
   everyone else nothing changes and nothing new is stored. Another one is stored only after the server said that account
   is a super admin (jc_me_get is_owner), is noted in jc_mco with its user id, and is removed as soon as the server says
   otherwise. A page opens one sign-in and keeps it. No sign-in is ever put in an address, a log or an error. */
var JC_MCO_LIST = ["jubail", "e2e"];       /* what "Add a community" offers (shown to a super admin only) */
var JC_MCO_BASE = "sb-" + new URL(JC_URL).hostname.split(".")[0] + "-";
var JC_MCO_KEY = JC_MCO_BASE + "auth-token";             /* the library's own name: the original sign-in */
var JC_MCO_NEW = JC_MCO_BASE + "mco--new-auth-token";    /* a sign-in the server hasn't confirmed: page memory only */
var JC_MCO_NAMES = {};                     /* community id → { en, ar } read on this page */
var jcMcoMem = null, jcMcoTo = null;       /* the unconfirmed sign-in, and the storage name this page's sign-in moved to */
var jcMcoBase = null;                      /* the name the library was given, where jcMcoAuth stands between it and the browser */
/* this page's sign-in: key = its storage name; c = its community (null = never added a second one); mode = null, or
   "add" (adding JC_MCO.add) / "left" (this tab's community was signed out, another one is still signed in): then the
   page itself is signed out and `from` is the sign-in that stays; u = who it was when the page opened it */
var JC_MCO = jcMcoPick();

function jcMcoNoop(){}
function jcMcoRaw(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
function jcMcoDel(k){ try { if (localStorage.getItem(k) !== null) localStorage.removeItem(k); } catch(e){} }
function jcMcoTab(c){
  try {
    if (c) sessionStorage.setItem("jc_mco_tab", c);
    else if (c === null) sessionStorage.removeItem("jc_mco_tab");
    return sessionStorage.getItem("jc_mco_tab");
  } catch(e){ return null; }
}
function jcMcoSlug(c){ return typeof c === "string" && /^[a-z][a-z0-9-]{1,30}$/.test(c) ? c : null; }
function jcMcoAltKey(c){ return JC_MCO_BASE + "mco-" + c + "-auth-token"; }
/* the note: { main: { c, u }, alt: { community: user id }, last (switched to or signed in to), left (signed out of, the
   other one still in), push (whose notifications this device gets), names, ask } */
function jcMcoRead(){
  try {
    var r = JSON.parse(localStorage.getItem("jc_mco") || "null");
    if (!r || typeof r !== "object" || Array.isArray(r)) return null;
    ["alt", "names"].forEach(function(k){ if (!r[k] || typeof r[k] !== "object") r[k] = {}; });
    return r;
  } catch(e){ return null; }
}
function jcMcoSave(r){ try { localStorage.setItem("jc_mco", JSON.stringify(r)); } catch(e){} }
/* whose sign-in is stored under this name */
function jcMcoUid(key){
  try {
    var s = JSON.parse(localStorage.getItem(key) || "null");
    return s && s.access_token && s.user && typeof s.user.id === "string" ? s.user.id : null;
  } catch(e){ return null; }
}
/* the sign-ins this device may use: [{ c, key }], the original first. One that isn't in the note, or belongs to somebody
   else than the note says (a page from before this update signed them in), makes the note worthless: only the original */
function jcMcoHeld(){
  var r = jcMcoRead(), u0 = jcMcoUid(JC_MCO_KEY), out = [];
  if (!r || (u0 && !(r.main && r.main.u === u0))) return u0 ? [{ c: null, key: JC_MCO_KEY }] : [];
  if (u0) out.push({ c: r.main.c, key: JC_MCO_KEY });
  Object.keys(r.alt).forEach(function(c){
    if (jcMcoSlug(c) && r.alt[c] && jcMcoUid(jcMcoAltKey(c)) === r.alt[c]) out.push({ c: c, key: jcMcoAltKey(c) });
  });
  return out;
}
function jcMcoIn(held, c){ return c ? held.filter(function(h){ return h.c === c; })[0] : undefined; }
function jcMcoAsked(){ return jcMcoRaw(JC_MCO_NEW + "-code-verifier") !== null; }
/* which sign-in this page opens: ?community= if it is signed in here, this tab's choice, the last one used, the original.
   An address is for this tab only: it never changes the last one used */
function jcMcoPick(){
  var page = { key: JC_MCO_KEY, c: null, mode: null, add: null, from: null, left: null };
  try {
    var q = new URLSearchParams(location.search), account = jcOnAccountPage(), r = jcMcoRead(), held = jcMcoHeld();
    var tab = r && jcMcoSlug(jcMcoTab()), cur = jcMcoIn(held, q.get("community"));
    var stay = jcMcoIn(held, tab) || jcMcoIn(held, r && r.last) || held[0];
    var pending = function(mode, add){ page.key = JC_MCO_NEW; page.mode = mode; page.add = add; page.from = stay || null; return page; };
    if (account && q.has("code")) {          /* a reset link: the sign-in that asked for it finishes it */
      if (!jcMcoAsked()) return page;
      var ask = r && r.ask && jcMcoSlug(r.ask.add);
      return pending(ask ? "add" : "left", ask);
    }
    if (!held.length) return page;
    /* a new tab, or the app opened again, starts signed out too; also where the last one used ended on a page that
       couldn't note it (Help, a renewal refused in the background): it isn't one of the sign-ins any more */
    var left = tab || jcMcoSlug(r && r.left) || jcMcoSlug(r && r.last);
    if (!cur && left && held[0].c && !jcMcoIn(held, left)) { page.left = left; return pending("left", null); }
    cur = cur || stay;
    var add = account ? jcMcoSlug(q.get("add")) : null;
    if (add && !jcMcoIn(held, add)) { stay = cur; return pending("add", add); }
    page.key = cur.key; page.c = cur.c;
    page.u = jcMcoUid(cur.key);
    if (cur.c) jcMcoTab(cur.c);
  } catch(e){}
  return page;
}
/* Back to a page kept alive from before a switch: the tab is in that page's community again */
window.addEventListener("pageshow", function(e){ if (e.persisted && JC_MCO.c && jcMcoRead()) jcMcoTab(JC_MCO.c); });

/* the library's storage settings for this page. Nobody ever added a second one = the library's own, only the name is given.
   Not confirmed yet = the sign-in is kept in page memory. Else it is the browser's storage, but the page can move the
   sign-in to another name when somebody else signs in on it (jcMcoStore, jcMcoTakeOver). The reset link's own proof (the
   code verifier) always goes under JC_MCO_NEW, in the browser: the link opens in another tab */
function jcMcoAuth(){
  if (!JC_MCO.mode && !JC_MCO.c) return { storageKey: JC_MCO.key };
  var base = jcMcoBase = JC_MCO.mode ? JC_MCO_NEW : JC_MCO.key, asked = false;
  if (!JC_MCO.mode) jcMcoTo = base;
  var proof = function(k){ return k.indexOf(base) === 0 && /-code-verifier$/.test(k) ? (jcMcoApart() ? JC_MCO_NEW : JC_MCO_KEY) + k.slice(base.length) : null; };
  return { storageKey: base, storage: {
    getItem: function(k){ return k === base ? (jcMcoTo ? jcMcoRaw(jcMcoTo) : jcMcoMem) : proof(k) ? jcMcoRaw(proof(k)) : null; },
    setItem: function(k, v){
      if (k === base) { if (jcMcoTo) localStorage.setItem(jcMcoTo, v); else jcMcoMem = v; }
      else if (proof(k)) { asked = true; localStorage.setItem(proof(k), v); }
    },
    removeItem: function(k){
      if (k === base) { jcMcoMem = null; if (jcMcoTo) jcMcoDel(jcMcoTo); }
      else if (proof(k) && (JC_MCO.mode || asked)) jcMcoDel(proof(k));     /* signing out here leaves a link another page asked for */
    }
  } };
}
/* is this page's reset link kept apart from the original sign-in's? Until somebody else took the device over */
function jcMcoApart(){ return !!jcMcoBase && (!!JC_MCO.mode || !!JC_MCO.c); }
/* a second client, for the sign-in this page doesn't use: who it is (adding) and signing it out */
function jcMcoClient(key){
  return supabase.createClient(JC_URL, JC_KEY, {
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce", storageKey: key }
  });
}
function jcMcoWithin(work, ms){ return Promise.race([work, new Promise(function(done){ setTimeout(done, ms); })]); }

/* everything but the original sign-in goes. True = there was something of a second one */
function jcMcoDropOthers(){
  var gone = [];
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k === "jc_mco" || k.indexOf(JC_MCO_BASE + "mco-") === 0 || k.indexOf("jc_active_day:") === 0 ||
          (k.indexOf(JC_MCO_BASE) === 0 && /-auth-token$/.test(k) && k !== JC_MCO_KEY)) gone.push(k);
    }
  } catch(e){}
  gone.forEach(jcMcoDel);
  if (jcMcoTab()) jcMcoTab(null);
  return gone.length > 0;
}
function jcMcoForget(key){ ["", "-user", "-code-verifier"].forEach(function(x){ jcMcoDel(key + x); }); }
function jcMcoToken(raw){ try { return JSON.parse(raw).access_token || null; } catch(e){ return null; } }
/* the sign-ins the note vouches for (as stored), less this page's own: read before they are removed, to end them */
function jcMcoStored(){
  var r = jcMcoRead(), out = [], add = function(key, u){ if (key !== JC_MCO.key && u && jcMcoUid(key) === u) out.push(jcMcoRaw(key)); };
  if (r) { add(JC_MCO_KEY, r.main && r.main.u); Object.keys(r.alt).forEach(function(c){ if (jcMcoSlug(c)) add(jcMcoAltKey(c), r.alt[c]); }); }
  return out;
}
/* one request with a sign-in that is no longer stored; sent even if the page moves on */
function jcMcoSend(token, path, args){
  return fetch(JC_URL + path, { method: "POST", keepalive: true, body: JSON.stringify(args || {}),
    headers: { "apikey": JC_KEY, "Authorization": "Bearer " + token, "Content-Type": "application/json" } });
}
/* a removed sign-in's token, renewed first when it has run out (it lasts an hour): the server would refuse it otherwise.
   Never stored. null = it can't be renewed, so there is nothing to end it with */
function jcMcoFresh(raw){
  var s = JSON.parse(raw);
  if (!s) return Promise.resolve(null);      /* another tab removed it first */
  if (s.expires_at * 1000 > Date.now() + 10000) return Promise.resolve(s.access_token);
  return jcMcoSend(JC_KEY, "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token })
    .then(function(res){ return res.ok ? res.json() : null; }).then(function(n){ return n && n.access_token || null; }).catch(jcMcoNoop);
}
/* removed sign-ins (as they were stored) end on the server too: this session only, never the account's other ones. And
   this device's notifications, if they were theirs or nobody can say whose: asked with `ask`'s token, they stay when the
   answer to "are they yours?" is `keep`. Best effort: resolves whatever happens, at the latest after 3 s */
function jcMcoEnd(gone, ask, keep){
  var each = function(path, args){
    return Promise.all(fresh.map(function(f){ return f.then(function(t){ if (t) jcMcoSend(t, path, args).catch(jcMcoNoop); }); }));
  };
  var fresh = gone.map(jcMcoFresh), ended = each("/auth/v1/logout?scope=local"), sw = navigator.serviceWorker;
  if (!sw || !sw.getRegistration) return jcMcoWithin(ended, 3000);
  return jcMcoWithin(Promise.all([ended, Promise.resolve().then(function(){ return sw.getRegistration(JC_ROOT.href); }).then(function(reg){
    return reg && reg.pushManager ? reg.pushManager.getSubscription() : null;
  }).then(function(sub){
    if (!sub) return;
    var to = { p_endpoint: sub.endpoint };
    return jcMcoWithin(jcMcoSend(ask, "/rest/v1/rpc/jc_push_status", to).then(function(res){ return res.ok ? res.json() : null; }).catch(jcMcoNoop), 1500).then(function(st){
      if (st && st.this_device === keep) return;
      return Promise.all([sub.unsubscribe(), each("/rest/v1/rpc/jc_push_unsubscribe", to)]);
    });
  }).catch(jcMcoNoop)]), 3000);
}
function jcMcoKeep(key, c, raw){
  if (raw !== null) localStorage.setItem(key, raw);
  jcMcoTo = key; jcMcoMem = null;
  JC_MCO = { key: key, c: c, mode: null, add: null, from: null, left: null, u: jcMcoUid(key) };
}
/* did somebody else sign in on this page than the one it opened with? (Sign In showed there because Commons couldn't be
   reached, or the sign-in had ended). No note any more: another tab's person took the device over meanwhile; then it is
   anyone but the one this page opened with, whose own sign-in must not come back */
function jcMcoOther(){
  var here = jcMcoHere(), r = jcMcoRead(), u = JC_MCO.mode ? null : jcMcoUid(JC_MCO.key);
  if (!u) return false;
  if (!here) return JC_MCO.key !== JC_MCO_KEY && u !== JC_MCO.u;
  return u !== (JC_MCO.key === JC_MCO_KEY ? r.main && r.main.u : r.alt[JC_MCO.c]);
}
/* somebody who isn't a super admin (or is, on a device another tab's person took over) signed in or signed up here: only their own sign-in stays, under the usual name.
   What is stored changes at once; resolves when the other sign-ins and their notifications are ended (jcMcoEnd) */
function jcMcoTakeOver(){
  var raw = JC_MCO.mode === "left" ? jcMcoMem : jcMcoOther() ? jcMcoRaw(JC_MCO.key) : null;
  if (raw === null) return Promise.resolve();
  var gone = jcMcoStored();
  jcMcoDropOthers();
  jcMcoForget(JC_MCO_KEY);
  jcMcoDel("jc_active_day");
  jcMcoKeep(JC_MCO_KEY, null, raw);
  return jcMcoEnd(gone, jcMcoToken(raw), true);
}
/* a confirmed super admin sign-in is stored: in its community's place, else the original one's if free, else its own */
function jcMcoStore(c){
  var r = jcMcoRead() || { alt: {}, names: {} }, raw = jcMcoMem;
  if (!JC_MCO.mode) {                        /* another account of theirs, signed in where one of theirs was stored */
    raw = jcMcoRaw(JC_MCO.key);
    if (JC_MCO.key === JC_MCO_KEY) delete r.main; else delete r.alt[JC_MCO.c];
    jcMcoForget(JC_MCO.key);
    jcMcoSave(r);
  }
  if (JC_MCO.mode === "add") jcMcoMain(r);
  var had = jcMcoIn(jcMcoHeld(), c), key = had ? had.key : jcMcoUid(JC_MCO_KEY) ? jcMcoAltKey(c) : JC_MCO_KEY;
  jcMcoKeep(key, c, raw);
  if (key === JC_MCO_KEY) r.main = { c: c, u: jcMcoUid(key) }; else r.alt[c] = jcMcoUid(key);
  delete r.ask; delete r.left;
  r.last = c;
  Object.assign(r.names, JC_MCO_NAMES);
  jcMcoSave(r);
  jcMcoTab(c);
  jcCommunityRemember(c);
}
/* the note's line for the original sign-in, written the first time a second one is added */
function jcMcoMain(r){
  if (JC_MCO.from && JC_MCO.from.key === JC_MCO_KEY) r.main = { c: JC_MCO.from.c, u: jcMcoUid(JC_MCO_KEY) };
}
/* adding: the sign-in already here, asked who it is with its own client. Its jc_me_get if it is a super admin, else null */
var jcMcoFromAsk = null;
function jcMcoFrom(){
  if (!JC_MCO.from) return Promise.resolve(null);
  if (!jcMcoFromAsk) jcMcoFromAsk = Promise.resolve(jcMcoClient(JC_MCO.from.key).rpc("jc_me_get")).then(function(res){
    if (res.error) {
      var e = jcErr(jcCode(res.error.message));
      e.status = res.status;
      if (e.code === "NOT_MEMBER" || e.code === "NOT_SIGNED_IN") return null;
      throw e;
    }
    if (!res.data || res.data.is_owner !== true) return null;
    JC_MCO.from.c = res.data.community;
    return res.data;
  }).catch(function(e){ jcMcoFromAsk = null; throw e; });
  return jcMcoFromAsk;
}
/* nothing of the attempt is kept: only this new session ends ("local"), never the account's other ones */
function jcMcoRefuse(code){
  return jcMcoWithin(jcDb.auth.signOut({ scope: "local" }).catch(jcMcoNoop), 3000).then(function(){ jcMcoMem = null; throw jcErr(code); });
}
/* jcState passes every jc_me_get answer through here first */
function jcMcoSeen(me){
  var owner = !!me && me.is_owner === true, c = me && me.community;
  if (JC_MCO.mode === "add") return jcMcoFrom().then(function(from){
    if (from && owner && c === JC_MCO.add) { jcMcoStore(c); return me; }
    return jcMcoRefuse(c && c !== JC_MCO.add ? "MCO_ELSEWHERE" : "MCO_NOT_SUPER");
  });
  if (JC_MCO.mode === "left" || jcMcoOther()) {
    if (owner && jcMcoRead()) { jcMcoStore(c); return me; }
    return jcMcoTakeOver().then(function(){ return me; });
  }
  if (JC_MCO.key !== JC_MCO_KEY && (!owner || c !== JC_MCO.c)) return jcMcoEndSecond();
  if (owner && jcMcoHere()) return me;
  var gone = jcMcoStored(), own = jcMcoToken(jcMcoRaw(JC_MCO_KEY));
  JC_MCO.c = null;
  return jcMcoDropOthers() ? jcMcoEnd(gone, own, true).then(function(){ return me; }) : me;
}
/* the same for "not a member": certainly not a super admin. Where it is one of his own two sign-ins, that account was
   deleted or removed from its community: only that one goes (the server says NOT_MEMBER for a deleted account as long as
   its token works, NOT_SIGNED_IN after). Any other failure says nothing about who this is; if it is somebody else than
   before, the next tab must not open the super admin's other one */
function jcMcoUnseen(e){
  var gone = e.code === "NOT_SIGNED_IN" || (e.code === "NOT_MEMBER" && jcMcoHeld().length > 1);
  if (jcMcoOther()) { if (e.code !== "NOT_MEMBER") { jcMcoLeft(false); throw e; } }
  else if (gone && !JC_MCO.mode && jcMcoHere()) { jcMcoForget(JC_MCO.key); return jcMcoGone(null); }
  if (e.code !== "NOT_MEMBER") throw e;
  return Promise.resolve(jcMcoSeen(null)).then(function(){ throw e; });
}
/* note that this page's community was signed out while another one stays; done = it isn't one of the sign-ins any more */
function jcMcoLeft(done){
  var r = jcMcoRead();
  if (!r) return;
  if (done) { if (JC_MCO.key === JC_MCO_KEY) delete r.main; else delete r.alt[JC_MCO.c]; }
  r.left = JC_MCO.c;
  jcMcoSave(r);
}
/* jcState found nobody signed in. Where this page opened one of two sign-ins, that one has ended by itself (the server
   refused to renew it, or another tab signed it out): load again, and the page is the "signed out of one" one, tied to
   neither. It can't loop: a sign-in that isn't stored is never opened. Anywhere else: `s`, as it always was */
function jcMcoGone(s){
  if (JC_MCO.mode || !jcMcoHere() || jcMcoUid(JC_MCO.key)) return s;
  jcMcoLeft(true);
  location.reload();
  return new Promise(jcMcoNoop);
}
/* the server no longer calls this second account a super admin: it goes; with no other one here it becomes the ordinary one */
function jcMcoEndSecond(){
  var end = Promise.resolve();
  if (jcMcoUid(JC_MCO_KEY)) {
    var r = jcMcoRead(), own = jcMcoRaw(JC_MCO.key);
    jcMcoForget(JC_MCO.key);
    if (r) { delete r.alt[JC_MCO.c]; if (r.last === JC_MCO.c) delete r.last; jcMcoSave(r); }
    jcMcoTab(null);
    end = jcMcoEnd([own], jcMcoToken(own), false);
  } else {
    try { localStorage.setItem(JC_MCO_KEY, localStorage.getItem(JC_MCO.key)); } catch(e){}
    jcMcoDropOthers();
  }
  return end.then(function(){
    location.replace(JC_ROOT.href);
    return new Promise(jcMcoNoop);           /* the page never renders behind the redirect */
  });
}

/* this page's community, null where no second sign-in was ever added. Looked up again each time: a page that was already
   open learns it here when another tab adds the second one */
function jcMcoHere(){
  if (!JC_MCO.c && !JC_MCO.mode && jcMcoRead()) {
    var h = jcMcoHeld()[0];
    if (h && h.c && h.key === JC_MCO.key) { JC_MCO.c = h.c; jcMcoTab(h.c); }
  }
  return jcMcoRead() ? JC_MCO.c : null;
}

/* ---- for the screens ---- */
/* the other communities this super admin is signed in to on this device; [] for anyone else */
function jcMcoOthers(me){
  if (!me || me.is_owner !== true || !jcMcoHere()) return [];
  return jcMcoHeld().filter(function(h){ return h.c && h.key !== JC_MCO.key; }).map(function(h){ return h.c; });
}
function jcMcoName(c){
  var r = jcMcoRead(), n = JC_MCO_NAMES[c] || (r && r.names[c]);
  return n && typeof n.en === "string" && n.en ? (jcLang() === "ar" && n.ar ? String(n.ar) : n.en) : c;
}
/* read the communities' names from their configs (never fails; a name that can't be read stays the id) */
function jcMcoNames(ids){
  return Promise.all(ids.filter(function(c){ return c && !JC_MCO_NAMES[c]; }).map(function(c){
    return jcAnon("jc_config_get", { p_community: c }).then(function(cfg){
      if (cfg && cfg.name_en) JC_MCO_NAMES[c] = { en: cfg.name_en, ar: cfg.name_ar || "" };
    }, jcMcoNoop);
  })).then(function(){
    var r = jcMcoRead(), was = r && JSON.stringify(r.names);
    if (r && JSON.stringify(Object.assign(r.names, JC_MCO_NAMES)) !== was) jcMcoSave(r);
  });
}
/* open Commons in another community this device is signed in to */
function jcMcoGo(c){
  var r = jcMcoRead();
  if (r) { r.last = c; delete r.left; jcMcoSave(r); }
  jcMcoTab(c);
  jcCommunityRemember(c);
  location.href = JC_ROOT.href;
}
/* Sign Out: `one` (the page's own button) as it is, or two that say what they end. link = the account page's text links */
function jcMcoOutHtml(me, one, link){
  if (!jcMcoOthers(me).length) return one;
  var c = { c: jcMcoName(JC_MCO.c) };
  return link ? '<button type="button" id="signOut">' + esc(jcFmt("mco_out_one_link", c)) + '</button><button type="button" id="signOutAll">' + esc(jcT("mco_out_both_link")) + '</button>'
    : '<button class="btn ghost typed" type="button" id="signOut">' + esc(jcFmt("mco_out_one", c)) + '</button><button class="btn ghost" type="button" id="signOutAll">' + esc(jcT("mco_out_both")) + '</button>';
}
/* does Sign Out go through jcMcoLeave? Only where a second sign-in was added */
function jcMcoUsed(){ return !!jcMcoHere(); }
/* Sign out of this community, or of every one, then on: to the account page, which names the one still signed in; or
   where Sign Out goes today. What is stored is removed whatever the server answers (3 s at most) */
function jcMcoLeave(all, to){
  var held = jcMcoHeld(), out = held.filter(function(h){ return all || h.key === JC_MCO.key; }), none = out.length === held.length;
  return jcPushForget(none).then(function(){
    return jcMcoWithin(Promise.all(out.map(function(h){
      return (h.key === JC_MCO.key ? jcDb : jcMcoClient(h.key)).auth.signOut().catch(jcMcoNoop);
    })), 3000);
  }).then(function(){
    out.forEach(function(h){ jcMcoForget(h.key); jcMcoDel(h.key === JC_MCO_KEY ? "jc_active_day" : "jc_active_day:" + h.c); });
    try { sessionStorage.removeItem("jc_admin_invite"); sessionStorage.removeItem("jc_event_grant"); } catch(e){}
    if (none) { jcMcoDropOthers(); location.href = typeof to === "string" ? to : jcOnAccountPage() ? "./" : JC_ROOT.href; return; }
    var r = jcMcoRead();
    if (r && r.push === JC_MCO.c) { delete r.push; jcMcoSave(r); }
    jcMcoLeft(true);
    jcMcoTab(JC_MCO.c);                      /* this tab stays with the community it left, signed out */
    location.href = new URL("account/", JC_ROOT).href;
  });
}
/* a password reset is asked for: one at a time per device (as today), and note which form asked */
function jcMcoAsk(){
  if (!jcMcoApart()) { if (jcMcoAsked()) jcMcoForget(JC_MCO_NEW); return; }
  var r = jcMcoRead() || { alt: {}, names: {} };
  if (JC_MCO.mode === "add") jcMcoMain(r);
  r.ask = { add: JC_MCO.add };
  Object.assign(r.names, JC_MCO_NAMES);
  jcMcoSave(r);
  jcMcoDel(JC_MCO_KEY + "-code-verifier");
}
/* whose notifications this device gets, noted from a server answer about this device (push.js) */
function jcMcoPushSeen(st){
  var r = st && jcMcoHere() ? jcMcoRead() : null;
  if (!r || (st.this_device ? r.push === JC_MCO.c : r.push !== JC_MCO.c)) return;
  if (st.this_device) r.push = JC_MCO.c; else delete r.push;
  jcMcoSave(r);
}
/* MET: "active today" is noted per sign-in; the original keeps today's name */
function jcMcoDayKey(){ return JC_MCO.key === JC_MCO_KEY ? "jc_active_day" : "jc_active_day:" + (JC_MCO.c || ""); }
/* === end MCO === */

/* flowType 'pkce' (PR #18 review): the default implicit flow adopts ANY session
   handed to it in a URL fragment — a crafted link could silently swap a resident's
   session for an attacker's (login CSRF). PKCE only exchanges a ?code= when THIS
   browser holds the matching verifier, i.e. it requested the email itself.
   Cost: a reset link must be opened in the browser that asked for it. */
var jcDb = supabase.createClient(JC_URL, JC_KEY, {
  auth: Object.assign({ persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }, jcMcoAuth())   /* MCO: which sign-in */
});
/* R4b-1a (security review L3): an admin invite / event grant (EAL) kept for this tab (admin.js) never outlives
   the session that opened it — on a shared phone the next person must not be asked to accept it */
jcDb.auth.onAuthStateChange(function(ev){
  if (ev === "SIGNED_OUT") { try { sessionStorage.removeItem("jc_admin_invite"); sessionStorage.removeItem("jc_event_grant"); } catch(e){} }
});

function el(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
/* EML: a data-built "mailto:" href, or "" when the address could add a recipient or a field (%2C is a comma to the
   mail app). "" = show the address as text. Set it as an attribute or escape it. */
function jcMailHref(a){
  return typeof a === "string" && /^[^\s@%,;?&#<>"]+@[^\s@%,;?&#<>"]+$/.test(a) ? "mailto:" + a : "";
}

/* ---------- page helpers (structural audit SA-1, 2026-11-13): one copy of what every page script repeated.
   Here, not nav.js, because Account loads api.js but not nav.js. ---------- */
/* the one message line under a screen's title; jcSay shows it and brings it into view — the write that
   failed (or worked) may be far down a long list (reviews M3 / PR 4) */
function jcMsgBox(){ return '<p class="msg" id="msg" role="alert"></p>'; }
function jcSay(cls, text){
  var m = el("msg"); if (!m) return;
  m.className = "msg " + cls; m.textContent = text;
  if (m.scrollIntoView) m.scrollIntoView({ block: "nearest" });
}
function jcShowOk(text){ jcSay("ok", text); }
function jcShowErr(code){ jcSay("err", jcErrText({ code: code })); }
/* a module's own wording for an error code (prefix "pt_err_", "bk_err_", …), else the shared one */
function jcErrTextFor(prefix, code){ var t = jcT(prefix + code); return t === prefix + code ? jcErrText({ code: code }) : t; }
function jcShowErrFor(prefix, code){ jcSay("err", jcErrTextFor(prefix, code)); }
/* a button while its write is in flight: "Working…" and disabled; its own label back after */
function jcBusy(id, on){
  var b = el(id);
  if (!b) return;
  if (on) { b.dataset.label = b.textContent; b.textContent = jcT("working"); b.disabled = true; }
  else { b.textContent = b.dataset.label || b.textContent; b.disabled = false; }
}
function jcOn(id, fn){ var n = el(id); if (n) n.addEventListener("click", fn); }
/* A first-run empty screen (FRM-a, Zeeshan 2026-12-23): one line saying what the screen is for and the first step,
   then (where the screen has none already) that step's button, the same look as jcNoHomeHtml (p.help + .row › .btn).
   key = the frm.js line; its {b} is filled with the button's label (o.b, a string key) so the text names it exactly,
   and {t} with o.t (a string key). o.btn = { id | href, label (key; default o.b), ghost } draws the button;
   o.attrs = extra attributes on the line (role="status" where the list it stands in for had one). */
function jcEmptyHtml(id, key, o){
  o = o || {};
  var text = jcFmt(key, { b: o.b ? jcT(o.b) : "", t: o.t ? jcT(o.t) : "" });
  var html = '<p class="help jcempty" id="' + esc(id) + '"' + (o.attrs || '') + '>' + esc(text) + '</p>';
  var b = o.btn;
  if (!b) return html;
  var cls = 'btn' + (b.ghost ? ' ghost' : ''), label = esc(jcT(b.label || o.b));
  /* its own .jcstack: the 12px gap of the reference holds even inside a wrapper that isn't a stack (#ptListBox, #bkMineBox) */
  return '<div class="jcstack">' + html + '<div class="row">' + (b.href
    ? '<a class="' + cls + '" id="' + esc(b.id) + '" href="' + esc(b.href) + '">' + label + '</a>'
    : '<button class="' + cls + '" type="button" id="' + esc(b.id) + '">' + label + '</button>') + '</div></div>';
}
/* No home yet (UI review E4): the module's sentence + one filled Claim My Home button, the same in Events, Courts, Pets */
function jcNoHomeHtml(id, key){
  return jcEmptyHtml(id, key, { b: "home_claim", btn: { id: id + "Claim", href: "../home/" } });
}
function jcEach(sel, fn, ev){
  Array.prototype.forEach.call(document.querySelectorAll(sel), function(b){ b.addEventListener(ev || "click", function(){ fn(b); }); });
}
/* the address bar without a reload: q = the query without "?" (null / "" = the bare page) */
function jcSetUrl(q){ try { history.replaceState(null, "", q ? "?" + q : location.pathname); } catch(e){} }
/* a pets WhatsApp group invite link, as the server accepts it (R5a): the one check for Pets, Organizer Tools' save and
   its Test It link — a stored value that fails it is never put in an href (OT-3 review) */
function jcWaGroupOk(l){ return typeof l === "string" && /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{16,40}$/.test(l); }
function jcObj(x){ return x && typeof x === "object" && !Array.isArray(x) ? x : null; }
function jcFinite(n){ return typeof n === "number" && isFinite(n); }
function jcHasPos(x){ return !!x && jcFinite(x.lat) && jcFinite(x.lng); }
function jcIsAr(){ return jcLang() === "ar"; }
/* the per-community module flag (also the kill switch): on only when the config says so */
function jcModuleOn(cfg, name){ var m = cfg && cfg.modules && cfg.modules[name]; return !!(m && m.enabled === true); }
/* "18:00:00" → "18:00" */
function jcHM(t){ return typeof t === "string" ? t.slice(0, 5) : ""; }

function jcErr(code, detail){
  var e = new Error(code);
  e.code = code;
  e.detail = detail;
  return e;
}

/* Server codes are UPPER_SNAKE; anything else (network failure, JWT trouble,
   a Postgres message) is surfaced as NETWORK/UNKNOWN with the raw text kept. */
function jcCode(msg){
  msg = String(msg || "");
  if (/^[A-Z][A-Z0-9_]+$/.test(msg)) return msg;
  if (/fetch|network|load failed/i.test(msg)) return "NETWORK";
  return "UNKNOWN";
}

function rpc(name, args){
  return jcDb.rpc(name, args || {}).then(function(res){
    if (res.error) {
      var e = jcErr(jcCode(res.error.message), res.error);
      e.status = res.status;                            /* BLK: 0 = no answer, 5xx = the server failed (jcUnreachable) */
      throw e;
    }
    var d = res.data;
    if (d && typeof d === "object" && !Array.isArray(d) && d.error != null) {
      throw jcErr(jcCode(d.error), d);
    }
    return d;
  });
}

/* Human copy for an error: err_<CODE> from the strings dictionary, else generic. */
function jcErrText(e){
  var code = (e && e.code) || "UNKNOWN";
  var t = jcT("err_" + code);
  return t === "err_" + code ? jcT("err_UNKNOWN") : t;
}

/* Who is this device? Routing for every page:
   signed_out → account page; not_member → join code; member → me (home may be null). */
function jcState(){
  return jcDb.auth.getSession().then(function(r){
    var session = r.data && r.data.session;
    /* BLK: the renewal failed on the server's side or never got there: the saved sign-in is kept, so this isn't signed out */
    if (!session && r.error && r.error.name === "AuthRetryableFetchError") {
      var un = jcErr("NETWORK", r.error);
      un.status = r.error.status;
      throw un;
    }
    if (!session) return jcMcoGone({ status: "signed_out" });   /* MCO */
    var email = session.user && session.user.email;
    return rpc("jc_me_get").then(jcMcoSeen, jcMcoUnseen).then(function(me){   /* MCO: a second sign-in only for a super admin */
      JC_ME = me;
      jcActiveMark();                                   /* MET: once per device per Dubai day, fire-and-forget */
      jcOpenedMark();                                   /* NTK: a tapped notification, fire-and-forget */
      /* SN-2: a member who still owes a name (new sign-up, a failed save, or an admin cleared it) gives one before
         using any page; the account page hosts that screen and handles the flag itself. Old accounts are never marked. */
      if (me && me.account && me.account.name_needed === true && !jcOnAccountPage() && jcGoNameScreen()) {
        return new Promise(function(){});           /* the page never renders behind the redirect */
      }
      if (jcConsentNeeded(me) && !jcConsentExempt() && jcGoConsentScreen()) { return new Promise(function(){}); }
      return { status: "member", email: email, me: me };
    }, function(e){
      if (e.code === "NOT_MEMBER") return { status: "not_member", email: email };
      if (e.code === "NOT_SIGNED_IN") return { status: "signed_out" };
      throw e;
    });
  });
}

/* SN-2: the account page (it shows the name screen itself) and the hop there, with the way back as ?next=. */
function jcOnAccountPage(){
  var a = JC_ROOT ? JC_ROOT.pathname + "account" : null;     /* /account, /account/, /account/index.html */
  return !!a && location.pathname.indexOf(a) === 0 && /^(\/|$)/.test(location.pathname.slice(a.length));
}
function jcGoNameScreen(){
  if (!JC_ROOT) return false;                         /* no root (api.js loaded async): never stall the page */
  var here = location.pathname.indexOf(JC_ROOT.pathname) === 0 ? location.pathname.slice(JC_ROOT.pathname.length) : "";
  /* the page with its query when that's an allowed way back (a pet, an event tab), else the page itself */
  var next = jcSafeNext("../" + here + jcHereSearch());
  if (next === "../" && here) next = jcSafeNext("../" + here);
  location.replace(new URL("account/?view=name&next=" + encodeURIComponent(next), JC_ROOT).href);
  return true;
}

/* MCO-c: this page's query without the community a digest's link names. It is chosen by now (jcCommunity, jcMcoPick), and
   the list below knows the pages, not the name: with it, a pet's link would come back to the Pets page only */
function jcHereSearch(){
  var q = new URLSearchParams(location.search);
  if (!q.has("community")) return location.search;
  q.delete("community");
  return q.toString() ? "?" + q.toString() : "";
}
/* Post-sign-in / post-pin destination: relative Commons paths only (never an open
   redirect). Two queries are allowed: a household invite token, so an invitee who must
   first sign in or join lands back on the invite (T5.0b); and an event + tab, so a
   resident sent to pin their home lands back on the event's sign-up (T5.2). */
function jcSafeNext(next){
  return (typeof next === "string" &&
          (/^\.\.?\/[a-z0-9\/_-]*(\?invite=[A-Za-z0-9_-]{16,64})?$/.test(next) ||
           /* T5.2: back to an event's tab after pinning the home */
           /^\.\.\/events\/\?id=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}&tab=(map|list|mine)$/.test(next) ||
           /* R5b-1: a shared pet link (WhatsApp) opened before signing in / joining lands on that pet */
           /^\.\.\/pets\/\?pet=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(next) ||
           /* LSI: the listing a Marketplace or Borrow notification opens */
           /^\.\.\/marketplace\/\?listing=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(next) ||
           /* CC-7: the Cats page's report form / Reports queue links (incl. the old admin/?open=reports) survive sign-in;
              NTF-c, CVP: and the tabs and the cat a notification opens */
           /^\.\.\/cats\/\?(report=1|tab=(reports|cats|protocols|log(&kind=(incident|problem))?)|cat=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(next) ||
           /* NTF-c: where the organizers' notifications lead */
           /^\.\.\/(admin\/\?open=(health|households)|marketplace\/\?tab=reports)$/.test(next)))
         ? next : "../";
}

/* A string stored under key k in an admin-authored map, or null. Own keys only: a choice
   stored as "constructor" must never read Object's built-ins (PR #27 review). */
function jcOwn(m, k){
  return m && typeof m === "object" && Object.prototype.hasOwnProperty.call(m, k) && typeof m[k] === "string" ? m[k] : null;
}

/* R2b-2: an event's security number — the server's rule (jc_admin_event_save): an optional leading +, then
   numerals with single spaces, 3–15 numerals, ≤ 24 characters. The event page links it (tel:) only if it passes. */
function jcSafetyPhoneOk(p){
  return typeof p === "string" && p.length <= 24 && /^\+?[0-9]( ?[0-9])*$/.test(p) &&
         p.replace(/[^0-9]/g, "").length >= 3 && p.replace(/[^0-9]/g, "").length <= 15;
}

/* "Villa 12" / "Townhouse 7" / "Apt 304, B2" — from a jc_me_get home object. */
function jcHomeLabel(h){
  if (!h) return "";
  var key = h.type === "apartment" ? "home_apartment" : h.type === "townhouse" ? "home_townhouse" : "home_villa";
  return jcFmt(key, { n: h.number, b: h.building });
}

/* Community-time dates (R4b-2 / R4c). A court's day is a date in the COMMUNITY's zone (cfg.tz), never the phone's:
   a resident abroad, or an admin with a travelling phone, must see the community's today and its clock times. */
function jcTz(cfg){ return (cfg && typeof cfg.tz === "string" && cfg.tz) || "Asia/Dubai"; }
function jcTzToday(cfg){ return jcDateOf(new Date().toISOString(), cfg); }   /* jcDateOf is hoisted (below) */
/* calendar arithmetic on "YYYY-MM-DD" (no zone involved) */
function jcDateAdd(d, n){ var t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function jcIsDate(d){ return typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + "T00:00:00Z")) && jcDateAdd(d, 0) === d; }
function jcLocale(){ return jcLang() === "ar" ? "ar-AE-u-nu-latn" : "en-GB"; }
/* "Tue 10 Nov" for a community date */
function jcDayText(d, opts){
  return new Date(d + "T12:00:00Z").toLocaleDateString(jcLocale(), Object.assign({ weekday: "short", day: "numeric", month: "short" }, opts || {}, { timeZone: "UTC" }));
}
/* "12 min ago" / "3 h ago" / "2 days ago"; "" for a bad or future time. now: ms (a page's own clock), else Date.now() */
/* whole days since a timestamp, rounded down; -1 when it's missing, unreadable or in the future (care v2) */
function jcDaysSince(iso, now){
  var t = Date.parse(iso), d = (now || Date.now()) - t;
  return isFinite(t) && d >= 0 ? Math.floor(d / 864e5) : -1;
}
function jcAgo(iso, now){
  var t = Date.parse(iso);
  if (!isFinite(t)) return "";
  var m = Math.round(((now || Date.now()) - t) / 60000);
  if (m < -5) return "";
  m = Math.max(0, m);
  return m < 60 ? jcFmt("adm_h_min", { n: m }) : m < 2880 ? jcFmt("adm_h_hours", { n: Math.round(m / 60) }) : jcFmt("adm_h_days", { n: Math.round(m / 1440) });
}
/* Take a Leaflet map down safely. Leaflet 1.9.4 leaves a 250 ms "zoom finished" timer running after
   remove(); a tab switch inside that window threw "_leaflet_pos" of undefined (the flaky map tests,
   and a real phone tapping fast). Clearing the animating flag makes that late timer a no-op. */
function jcMapRemove(m){
  if (!m) return;
  try { m.stop(); } catch(e){}
  m._animatingZoom = false;
  m.remove();
}
/* "18:00" for an instant, on the community's clock */
function jcClock(iso, cfg){ return new Date(iso).toLocaleTimeString(jcLocale(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: jcTz(cfg) }); }
/* the community date an instant falls on */
function jcDateOf(iso, cfg){
  try {
    var p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: jcTz(cfg), year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date(iso)).forEach(function(x){ p[x.type] = x.value; });
    return p.year + "-" + p.month + "-" + p.day;
  } catch(e){ return String(iso).slice(0, 10); }
}

/* Village display name from a jc_config_get config (falls back to the key). */
function jcVillageName(cfg, key){
  var v = ((cfg && cfg.villages) || []).filter(function(x){ return x.key === key; })[0];
  if (!v) return key || "";
  return (jcLang() === "ar" && v.ar) ? v.ar : v.en;
}
/* NF-3: villages A–Z by their shown name, in the page's language (Arabic order in Arabic); null / "" (Whole community)
   first. A compare for .sort on village keys. */
function jcVillageCmp(cfg){
  return function(a, b){
    if (!a || !b) return (!!a) - (!!b);
    return jcVillageName(cfg, a).localeCompare(jcVillageName(cfg, b), jcLang());
  };
}
/* house-number order: building, then the number's digits numerically (9 before 10), then the rest */
function jcHomeNumCmp(a, b){
  var ba = String(a.building || ""), bb = String(b.building || "");
  if (ba !== bb) return ba.localeCompare(bb, "en", { numeric: true });
  return String(a.number).localeCompare(String(b.number), "en", { numeric: true, sensitivity: "base" });
}

/* Anon-only RPCs (jc_config_get, jc_hit_v2) skip the auth client on purpose: a broken
   stored session must never take down the public landing or silence the counter. */
function jcAnon(name, args, keepalive){
  return fetch(JC_URL + "/rest/v1/rpc/" + name, {
    method: "POST", keepalive: !!keepalive,
    headers: { "apikey": JC_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args || {})
  }).then(function(r){
    if (!r.ok) throw jcErr("NETWORK", "HTTP " + r.status);
    return r.text().then(function(t){ return t ? JSON.parse(t) : null; });  /* void RPCs: 204 / empty */
  });
}

/* First-party visit counter: page × hour totals only — no cookies, no IPs.
   Fire-and-forget: a failed count must never affect the page. A counter that
   stops is caught by the admin report (accounts > 0 but no hits in 24 h). */
function jcHit(page){
  try { jcAnon("jc_hit_v2", { p_community: jcCommunity(), p_page: page, p_installed: jcStandalone() }, true).catch(function(){}); } catch(e){}
}

/* MET (Option A, Zeeshan 2026-12-17): "this account was active today": the date only, once per device per
   Asia/Dubai day, never awaited. A failed call leaves the day unstored, so the next page load tries once more. */
var jcActiveAsked = false;                 /* a page that reads its state twice still asks once */
function jcActiveMark(){
  try {
    if (jcActiveAsked) return;
    var day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
    if (localStorage.getItem(jcMcoDayKey()) === day) return;
    jcActiveAsked = true;
    rpc("jc_active_mark").then(function(){ try { localStorage.setItem(jcMcoDayKey(), day); } catch(e){} }, function(){});
  } catch(e){}
}
/* NTK: "a notification was opened": its mark, never who. Never awaited; the mark is forgotten once the call succeeds, so
   after a failure the next page in this tab tries again. Not from the account page: it is only the way to the
   notification's page, and leaving it before the answer would send the mark twice. */
var jcOpenedAsked = false;
function jcOpenedMark(){
  try {
    var m = sessionStorage.getItem("jc_opened");
    if (!m || jcOpenedAsked || jcOnAccountPage()) return;
    jcOpenedAsked = true;
    rpc("jc_push_opened", { p_mark: m }).then(function(){
      try { if (sessionStorage.getItem("jc_opened") === m) sessionStorage.removeItem("jc_opened"); } catch(e){}
    }, function(){});
  } catch(e){}
}
/* A signed-out device forgets the day, so the next account to sign in on it is counted (security review L1). */
try { jcDb.auth.onAuthStateChange(function(ev){ if (ev === "SIGNED_OUT") { try { localStorage.removeItem(jcMcoDayKey()); } catch(e){} } }); } catch(e){}

/* MET: how this person found Commons, sent once right after a successful join: "invite" when a household invite is
   waiting in the way back (next), "whatsapp" when this browser first arrived by a ?s=wa link, else "direct". Totals
   only. Resolves either way: it must never hold up or fail the join. */
function jcJoinSourceNote(next){
  var src = /[?&]invite=/.test(next || "") ? "invite" : "direct";
  try {
    if (src === "direct" && localStorage.getItem("jc_src") === "whatsapp") src = "whatsapp";
    localStorage.removeItem("jc_src");
  } catch(e){}
  /* Waited for so the note is sent before the page moves on, but never more than 3 s: a stalled network must not
     keep the join button busy (code review M1). A throw or a failure resolves too. */
  var note;
  try { note = rpc("jc_join_source_note", { p_source: src }).then(function(){}, function(){}); }
  catch(e){ return Promise.resolve(); }
  return Promise.race([note, new Promise(function(done){ setTimeout(done, 3000); })]);
}

/* The footer, the same on every Commons page (Zee 2026-11-14; was on the Commons home only): Ideas & Feedback for
   members, then the credit. root: the path to commons/ ("" on the home page, "../" elsewhere). Safe to call on every
   paint (language switch, sign-in): it updates in place. A full map on screen hides it (app.css).
   lead: a line above the credit, only the signed-out front door passes one (RBR). */
function jcFooter(root, lead){
  var f = el("jcFooter");
  if (!f) {
    f = document.createElement("footer");
    f.id = "jcFooter"; f.className = "jcfoot";
    var m = document.querySelector("main");
    if (m && m.parentNode) m.parentNode.insertBefore(f, m.nextSibling); else document.body.appendChild(f);
  }
  f.innerHTML = (JC_ME ? '<div class="fb"><a id="fbLink" href="' + root + 'home/?tab=app#feedback">' + esc(jcT("fb_link")) + '</a></div>' : '') +
    /* LEG (docs/plans/LEG-shared-changes.md L1): the Privacy Policy and Terms of Use, one tap from every page */
    '<div class="legal-links"><a id="ftPrivacy" href="' + root + 'legal/privacy/">' + esc(jcT("leg_privacy_title")) + '</a> · ' +
      '<a id="ftTerms" href="' + root + 'legal/terms/">' + esc(jcT("leg_terms_title")) + '</a> · ' +
      /* HLP S1: the Help site, one tap from every page; HLF: the section for this screen (jcHelpFooter) */
      '<a id="ftHelp" data-help-link href="' + esc(jcHelpUrl(JC_HELP_KEY)) + '">' + esc(jcT("hlp_help")) + '</a></div>' +
    (lead ? '<div id="ftLead">' + esc(lead) + '</div>' : '') +
    '<div id="credit">' + esc(jcT("credit_before")) +
    /* own tab: Commons stays open (Zee) */
    '<a href="https://zeeshangauba.com/" target="_blank" rel="noopener">' + esc(jcT("credit_name")) + '</a>' + esc(jcT("credit_after")) + '</div>';
}

/* ---------- HLF (docs/plans/HLF-contract.md): Help entry points ----------
   One map for the "?" (nav.js jcHelp) and the footer Help link: screen key → Help page and section (paths under help/).
   Every app screen has a "?" (Zeeshan 2026-12-20); the footer Help link goes to the same place. */
var JC_HELP_PAGE = { events: "events/", event: "events/#map", courts: "bookings/", court: "bookings/#book",
  pets: "pets/", pet: "pets/#report-seeing", petedit: "pets/#add-pet", cats: "cats/", community: "community/",
  marketplace: "marketplace/#buy-sell", borrow: "marketplace/#borrow", mkmine: "marketplace/#my-listings", mkpost: "marketplace/#post-listing",
  home: "home/#my-home", homeapp: "home/#app", claim: "getting-started/#claim-home", pin: "getting-started/#pin-home", hub: "home/#commons-home", start: "getting-started/",
  signin: "getting-started/#sign-in", join: "getting-started/#code", reset: "getting-started/#forgot-password", admin: "organizers/",
  account: "getting-started/#account", invite: "home/#household",
  adminlock: "organizers/#get-access", catreport: "cats/#report-stray", catvol: "cats/#volunteers", catcoord: "cats/#coordinators",
  cminfo: "community/#info", loop: "notifications/#turn-on", catpub: "cats/#what", mkgroup: "marketplace/#organizers",
  /* Organizer Tools: each screen opens its own section (admin/core.js admHelpKey) */
  orgevents: "organizers/events/", orgnew: "organizers/events/#new-event", orgsignups: "organizers/events/#sign-ups",
  orgcommunity: "organizers/community/", orgadmins: "organizers/community/#admins", orghomes: "organizers/community/#households",
  orgcodes: "organizers/community/#codes", orgbanner: "organizers/community/#announcement", orghealth: "organizers/community/#health",
  orgnames: "organizers/community/#section-names", orgmodules: "organizers/community/#modules", orginfo: "organizers/community/#info-pages",
  orgplaces: "organizers/community/#places", orgrequests: "organizers/community/#requests", orgfeedback: "organizers/community/#feedback",
  orglog: "organizers/community/#admin-log" };
var JC_HELP_KEY = null;                    /* this screen's key; null = the Help index */
function jcHelpPath(key){ return key && Object.prototype.hasOwnProperty.call(JC_HELP_PAGE, key) ? JC_HELP_PAGE[key] : ""; }
/* the Help URL for a key, from wherever this page sits (found from this script's own address) */
function jcHelpUrl(key){
  var s = document.querySelector('script[src*="assets/api.js"]');
  var base = s ? s.src.replace(/assets\/api\.js.*$/, "") : new URL("../", location.href).href;
  return base + "help/" + jcHelpPath(key);
}
/* the footer Help link follows the screen (the "?" sets it too) */
function jcHelpFooter(key){
  JC_HELP_KEY = key || null;
  var f = el("ftHelp");
  if (f) f.href = jcHelpUrl(JC_HELP_KEY);
}
/* at the tap: Help always opens in its own tab, so the app screen stays as it was (Zeeshan 2026-12-21: "The help button
   and footer link should open in a different window/tab"; replaces 2026-12-19's same-tab-unless-typed). Inside Help
   itself a link stays in Help's tab. In the app saved to the Home Screen, a new tab is the most a page can ask for:
   Android hands it to the browser (or a browser view); iPhone keeps commons.ae pages inside the app (no documented way out). */
document.addEventListener("click", function(e){
  var a = e.target && e.target.closest && e.target.closest("a[data-help-link]");
  if (!a) return;
  if (location.pathname.indexOf("/help/") >= 0) { a.removeAttribute("target"); a.removeAttribute("rel"); return; }
  /* the app saved to an iPhone / iPad Home Screen keeps commons.ae pages inside the app: hand Help to Safari instead
     (Zeeshan 2026-12-21, the Activity Playbook method). x-safari-https:// is undocumented (works since iOS 17); no
     fallback timer (iOS doesn't reliably report going to the background, so a fallback opened a second copy). If an
     iOS update breaks it, the tap does nothing: delete this branch and Help opens inside the app again. */
  if (jcIosSafariHandoff() && /^https?:/.test(a.href)) { e.preventDefault(); jcOpenInSafari("x-safari-" + jcCarry(a.href)); return; }
  a.target = "_blank"; a.rel = "noopener";
}, true);
function jcOpenInSafari(url){ location.href = url; }          /* its own function so a test can see the address */
/* SMF: Safari doesn't share this app's storage, so the look on screen, the language and the community go along in the address
   (theme.js reads them and takes them out again). Nothing about the person. */
function jcCarry(href){
  var u = new URL(href);
  u.searchParams.set("app", [document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark", jcLang() === "ar" ? "ar" : "en", jcCommunity()].join("."));
  return u.href;
}
function jcIosSafariHandoff(){
  var m = /(?:iPhone|iPad|iPod).*? OS (\d+)_/.exec(navigator.userAgent || "");
  return !!m && parseInt(m[1], 10) >= 17 && jcStandalone();
}

/* ---------- OT-1: filter chips + search, one copy for Pets and Organizer Tools (docs/plans/OT-organizer-tools-ia.md) ---------- */
/* One choice at a time, with an optional count. o: { id (the row), prefix (each button's id = prefix + key), label (the
   row's name for screen readers), items: [{ key, text, n }], current }.
   IM-1: o.multi = several at once (map layers): current is then an array of the keys turned on, and each tap toggles
   one (the page keeps the array; onPick(key) as below).
   o.legend: true = the label is shown (fieldset + legend) instead of read out only; use it when a screen has two rows. */
function jcChipsHtml(o){
  var pills = o.items.map(function(it){
    var pressed = o.multi ? (o.current || []).indexOf(it.key) >= 0 : it.key === o.current;
    return '<button type="button" id="' + esc(o.prefix + it.key) + '" data-chip="' + esc(it.key) + '" aria-pressed="' + pressed + '">' +
      esc(it.text) + (it.n != null ? ' <span class="n">' + esc(it.n) + '</span>' : '') + '</button>';
  }).join("");
  /* o.legend: the label shows above the row, as on choice pills, for a screen with two filter rows (MK, 2026-12-15) */
  if (o.legend) return '<fieldset id="' + esc(o.id) + '"><legend>' + esc(o.label) + '</legend><div class="filters">' + pills + '</div></fieldset>';
  return '<div class="filters" id="' + esc(o.id) + '" role="group" aria-label="' + esc(o.label) + '">' + pills + '</div>';
}
/* onPick(key) on a tap; the page redraws and puts focus back on the chosen chip (prefix + key) */
function jcChipsWire(id, prefix, onPick){
  var g = el(id);
  if (!g) return;
  Array.prototype.forEach.call(g.querySelectorAll("[data-chip]"), function(b){
    b.addEventListener("click", function(){
      var k = b.dataset.chip;
      onPick(k);
      var f = el(prefix + k); if (f) f.focus();
    });
  });
}
/* the search box over a list (searches the list already on the phone; nothing is sent). o: { id, placeholder, value }
   HLF (HLB §4): a clear (×) at the end side, hidden while the box is empty (app.css, :placeholder-shown) */
function jcSearchHtml(o){
  return '<label class="field jcsearch"><input type="text" inputmode="search" enterkeyhint="search" id="' + esc(o.id) + '" placeholder="' +
    esc(o.placeholder) + '" aria-label="' + esc(o.placeholder) + '" autocomplete="off" dir="auto" value="' + esc(o.value || "") + '">' +
    '<button type="button" class="jcsearch-x" data-clear="' + esc(o.id) + '" aria-label="' + esc(jcT("search_clear")) + '">' +
    '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" ' +
    'stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></label>';
}
/* one wire for every box: clear, let the page's own input listener re-filter, focus back in the box */
document.addEventListener("click", function(e){
  var b = e.target && e.target.closest && e.target.closest(".jcsearch-x");
  if (!b) return;
  e.preventDefault();
  var id = b.dataset.clear, q = el(id);
  if (!q) return;
  q.value = "";
  q.dispatchEvent(new Event("input", { bubbles: true }));
  q = el(id);                              /* a page may have redrawn the box */
  if (q) q.focus();
});
/* lower case, no Latin accents, no Arabic short vowels / tatweel: "Café" finds "cafe", "مُحمد" finds "محمد" */
function jcNorm(s){
  s = String(s == null ? "" : s).toLowerCase();
  if (s.normalize) s = s.normalize("NFKD");
  return s.replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "");
}
/* every word of the search is in one of the fields */
function jcMatches(q, fields){
  var words = jcNorm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  var hay = fields.map(jcNorm).join(" \u0001 ");
  return words.every(function(w){ return hay.indexOf(w) >= 0; });
}


/* The version of the documents the boxes stand for: the last change members are asked to agree to (B5: Privacy Policy
   1.1 of 23 Dec + Terms 1.0 of 18 Dec; LGH: Privacy Policy 1.2 + Terms 1.1 of 1 Jan 2027). A wording correction moves a page's "Last updated" date but not this (TAP,
   25 Dec 2026; docs/plans/RCN-contract.md). A bump: the jc_legal_versions row (migration) is
   applied first, with a later `published` date; this constant must be live on commons.ae before that `published`
   date (docs/plans/B5-consent-contract.md). */
var JC_CNS_VERSION = "2027-01-01";
/* kind "join" | "home_location": recorded right before the step's own call; the step stops if this rejects */
function jcConsentRecord(kind){ return rpc("jc_consent_record", { p_kind: kind, p_version: JC_CNS_VERSION }); }
/* the required box (shared label.check); root = path back to the site root, for the join box's two links */
function jcConsentBoxHtml(kind, root, checked){
  var text = kind === "join"
    ? esc(jcT("cns_join_before")) +
      '<a href="' + root + 'legal/privacy/" target="_blank" rel="noopener">' + esc(jcT("leg_privacy_title")) + '</a>' +
      esc(jcT("cns_join_mid")) +
      '<a href="' + root + 'legal/terms/" target="_blank" rel="noopener">' + esc(jcT("leg_terms_title")) + '</a>'
    : esc(jcT("cns_home_ack"));
  var id = kind === "join" ? "cnsJoin" : "cnsHome";
  return '<label class="check cns"><input type="checkbox" id="' + id + '" required' + (checked ? ' checked' : '') + '> <span>' + text + '</span></label>';
}

/* docs/plans/RCN-contract.md. jc_me_get's consent key (RCN-a): { needed, version, upcoming: { version, published } | null }.
   needed = the member doesn't hold the join documents in force: every page sends them to account/?view=consent until
   they agree (Zeeshan 2026-12-23: blocked), except the pages that are their way out or what they're asked to read. */
function jcConsentOf(me){ return jcObj(me && me.consent); }
function jcConsentNeeded(me){ var c = jcConsentOf(me); return !!c && c.needed === true; }
/* a listed version not in force yet (announced on the Commons home, never required) */
function jcConsentUpcoming(me){
  var c = jcConsentOf(me), u = c && jcObj(c.upcoming);
  return u && jcIsDate(u.version) && jcIsDate(u.published) ? u : null;
}
/* the site-relative path of this page ("events/", "home/", "" = the Commons home) */
function jcRcnHere(){
  return JC_ROOT && location.pathname.indexOf(JC_ROOT.pathname) === 0 ? location.pathname.slice(JC_ROOT.pathname.length) : "";
}
/* open while it's owed: the account page (it hosts the screen and Sign Out), My Home › Account (Delete Account), the
   legal pages and Help */
function jcConsentExempt(){
  if (jcOnAccountPage()) return true;
  var here = jcRcnHere();
  if (/^(legal|help)(\/|$)/.test(here)) return true;
  var q = new URLSearchParams(location.search);       /* never an invite: accepting one while owed is not a way out */
  return /^home(\/(index\.html)?)?$/.test(here) && q.get("tab") === "account" && !q.has("invite");
}
/* the prompt is open: FRM-c reads this to draw no module intro and mark nothing seen (agreed with FRM-c 2026-12-23) */
function jcRcnPrompt(on){
  var h = document.documentElement;
  if (on) h.setAttribute("data-jc-prompt", "rcn");
  else if (h.getAttribute("data-jc-prompt") === "rcn") h.removeAttribute("data-jc-prompt");
}
/* the hop, with the way back as ?next= (the same allow-list as the name screen's) */
function jcGoConsentScreen(){
  if (!JC_ROOT) return false;                         /* no root (api.js loaded async): never stall the page */
  jcRcnPrompt(true);
  var here = jcRcnHere();
  var next = jcSafeNext("../" + here + jcHereSearch());
  if (next === "../" && here) next = jcSafeNext("../" + here);
  location.replace(new URL("account/?view=consent&next=" + encodeURIComponent(next), JC_ROOT).href);
  return true;
}
/* the consent screen's "?" and footer Help link */
JC_HELP_PAGE.terms = "getting-started/#terms-change";

/* Step bar (RB3-h2, design.md "Step bar"): one part per sign-up step under the "Step 2 of 4" line, filled up to and
   including step n of t. Hidden from screen readers: the line says the same. The account page and My Home draw it. */
function jcStepBar(n, t){
  for (var i = 1, parts = ""; i <= t; i++) parts += i <= n ? '<i class="on"></i>' : '<i></i>';
  return '<div class="stepbar" aria-hidden="true">' + parts + '</div>';
}
