/* Landing — two modes:
   - signed out (or not yet a member): PLATFORM ENTRY (LV2) — Sign Up + Sign In, what Commons is, then
     "Join your community" with Join per community.
   - signed-in member: the community HUB (HV2c, Commons home v2: For You, Explore
     tiles, What You Can Do Here; the tab bar below).
   Config comes from each community's row (DB is the only source of truth); the
   defaults render instantly and are kept, with a visible notice, if the fetch fails. */

/* SHORTCUT (approved 2026-11-03): the picker's community list is written here, not
   fetched — there is no public "list communities" RPC yet, and listing must never
   show the `e2e` test community. Replace with an anon list RPC + a `listed` flag
   when a second community arrives (UC-I1: new community = config row, no code). */
var LISTED = ["jubail"];
/* A community named in the link (?community=e2e — the smoke-test community) gets a
   card for THIS visitor only; it is never listed publicly. */
if (LISTED.indexOf(jcCommunity()) === -1) LISTED.push(jcCommunity());

var DEFAULT_CFG = {
  name_en: "Jubail Commons", name_ar: "كومنز الجبيل",
  brand: { place: { en: "Jubail Island", ar: "جزيرة الجبيل" } },
  modules: { events:{enabled:false}, bookings:{enabled:false}, pets:{enabled:false} },
  broadcast: ""
};

var cfgs = {};          /* community id → loaded config */
var mode = null;        /* null (deciding) | "picker" | "hub" */
var hubCommunity = null;
var authStatus = "signed_out";
var configFailed = false;

function cfgFor(id){ return cfgs[id] || (id === "jubail" ? DEFAULT_CFG : { name_en: id, modules: {} }); }
function nameOf(cfg){ return jcLang() === "ar" ? (cfg.name_ar || cfg.name_en) : cfg.name_en; }

/* A stored session exists → wait for jcState before choosing a mode (no flash of
   the picker for residents). None → the picker renders immediately, no network. */
function hasStoredSession(){
  try {
    for (var i = 0; i < localStorage.length; i++) {
      if (/-auth-token$/.test(localStorage.key(i) || "")) return true;
    }
  } catch(e){}
  return false;
}

/* OVERRIDE GUARDRAIL (see tokens.css): a config row may re-skin brand tokens,
   but the four semantic signals are locked — a community that restyles a
   safety color breaks it for its residents. Drop, never trust. */
var RESERVED_TOKENS = ["--jc-info", "--jc-danger", "--jc-danger-ink", "--jc-warn", "--jc-good"];
function applyBrandTokens(tokens){
  if (!tokens || typeof tokens !== "object") return;
  Object.keys(tokens).forEach(function(k){
    if (!/^--jc-[a-z0-9-]+$/.test(k)) return;               /* --jc-* keys only */
    if (RESERVED_TOKENS.indexOf(k) !== -1) return;          /* locked semantics */
    var v = String(tokens[k]);
    if (!/^[#a-zA-Z0-9(),.%\s-]+$/.test(v) || v.length > 64) return; /* colors/sizes only — no url()/javascript: */
    document.documentElement.style.setProperty(k, v);
  });
}

/* Only "Finish joining" (not_member) shows here. Signed out: the page's own Sign Up + Sign In row
   says it; member: the My Home tab is the account page. No duplicates. */
function renderAuth(){
  var label = authStatus === "not_member" ? "nav_finish_join" : null;
  el("authLink").hidden = !label;
  if (label) el("authLink").textContent = jcT(label);
}

/* LV2 (docs/plans/LV2-contract.md): the signed-out page in the Commons home v2 look. One Sign Up + Sign In row (sign-in
   is per account, never per community, so it carries no ?community=); Sign Up only moves down to the community list,
   where each row offers Join. JWC: a community with no join code yet shows "Opens Soon" instead of Join. */
var jwcOpen = {}, jwcAsked = false;
function jwcReadOpen(){
  jwcAsked = true;
  LISTED.forEach(function(id){
    jcAnon("jc_join_open", { p_community: id }).then(function(open){
      if (typeof open !== "boolean") return;
      jwcOpen[id] = open;
      if (!open && mode === "picker") renderPicker();
    }, function(){});
  });
}
/* RBR: a community's front-door pictures (one per colour mode) and city, by community id. No entry = no picture strip, and the
   name in the other language where the city would be. */
var FRONT = {
  jubail: { dark: "assets/communities/jubail-dark.webp", light: "assets/communities/jubail-light.webp", city: { en: "Abu Dhabi", ar: "أبوظبي" } }
};
/* the card is headed by the place ("Jubail Island"), since the page already says Commons; else by the community's name */
function placeOf(cfg){ return jcPlaceName(cfg.brand && cfg.brand.place) || nameOf(cfg); }
/* the mode the page is really showing (tokens.css sets color-scheme with its colours), however it was switched on */
function frontPic(front){ return front[getComputedStyle(document.documentElement).colorScheme === "light" ? "light" : "dark"]; }
document.addEventListener("jc-theme", function(){
  Array.prototype.forEach.call(document.querySelectorAll(".community .cpic"), function(p){
    var src = frontPic(FRONT[p.closest(".community").dataset.community]);
    if (p.getAttribute("src") !== src) p.src = src;
  });
});
function communityRow(id){
  var cfg = cfgFor(id), q = "?community=" + encodeURIComponent(id), front = FRONT[id] || {};
  var sub = front.city ? front.city[jcLang() === "ar" ? "ar" : "en"] : jcLang() === "ar" ? cfg.name_en : cfg.name_ar;
  /* unknown (not read yet, or the read failed) = Join stays: never a false "opens soon" (the server still checks the code) */
  var closed = jwcOpen[id] === false;
  return '<li class="community" data-community="' + esc(id) + '">' +
    (front.dark ? '<img class="cpic" src="' + esc(frontPic(front)) + '" width="1290" height="310" alt="">' : '') +
    '<div class="names"><b dir="auto">' + esc(placeOf(cfg)) + '</b>' + (sub ? '<small dir="auto">' + esc(sub) + '</small>' : '') + '</div>' +
    (closed ? '<span class="chip jwcsoon">' + esc(jcT("jwc_opens_soon")) + '</span>'
            : '<a class="go ghost" href="account/' + q + '&amp;view=join">' + esc(jcT("community_join")) + '</a>') +
    (closed ? '<p class="help jwcnote">' + esc(jcT("jwc_opens_soon_note")) + '</p>' : '') +
    '</li>';
}
function renderPicker(){
  document.title = jcT("platform_brand");
  el("tagline").textContent = jcT("platform_lede");
  el("signUp").textContent = jcT("landing_signup");
  el("signIn").textContent = jcT("community_signin");
  el("featsTitle").textContent = jcT("fd_what");
  /* every module Commons has, as a compact list (RBR; pre-launch rule: show everything that is built); signed out,
     each one leads to Join Your Community. Same order as the hub's tiles (HDR, approved for the signed-out page in HDS) */
  el("feats").innerHTML = ["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"].map(function(k){
    var title = JC_STRINGS.en["feat_" + k] ? jcT("feat_" + k) : jcT("module_" + k);
    return '<li data-tile="' + k + '"><a href="#chooseTitle">' + jcIcon(k, 26) +
      '<span class="txt"><b dir="auto">' + esc(title) + '</b><small>' + esc(jcT("fd_" + k)) + '</small></span></a></li>';
  }).join("");
  el("chooseTitle").textContent = jcT("choose_community");
  el("communities").innerHTML = LISTED.map(communityRow).join("");
  el("yours").textContent = jcT("your_community");
  /* a remembered (not linked) community whose config couldn't be read: forget it for next time (JWC code review M1) */
  var c = jcCommunity();
  if (configFailed && c !== "jubail" && !cfgs[c] && !new URLSearchParams(location.search).get("community")) jcCommunityForget();
  if (!jwcAsked) jwcReadOpen();
}
/* Sign Up and the module tiles move down to Join Your Community (no #hash left in the address) */
function toJoin(ev){
  ev.preventDefault();
  el("chooseTitle").scrollIntoView({ behavior: "smooth", block: "start" });
}
el("signUp").addEventListener("click", toJoin);
el("feats").addEventListener("click", function(ev){ if (ev.target.closest("a")) toJoin(ev); });

var hubHome = null;      /* the member's home (jc_me_get) — for the home line */
var hubMe = null;        /* the member (jc_me_get): roles decide the For You read and its wording */
/* AG-1: roles given by email that this member hasn't acknowledged (jc_me_get new_roles); errors by role */
var newRoles = [], roleErr = {}, roleBusy = false;
function rolesFrom(me){
  return (me && Array.isArray(me.new_roles) ? me.new_roles : []).filter(function(s){ return typeof s === "string" && /^[a-z_]{1,20}$/.test(s); });
}
function roleNotesHtml(){
  return newRoles.map(function(s){
    var err = roleErr[s] ? (roleErr[s] === "LAST_ADMIN" ? jcT("hub_role_err_LAST_ADMIN") : jcErrText({ code: roleErr[s] })) : "";
    return '<div class="card rolenote" data-role="' + esc(s) + '">' +
      '<p class="rnmsg" dir="auto">' + esc(jcFmt("hub_role_new", { r: jcRoleName(s) })) + '</p>' +
      (err ? '<p class="rnerr" role="alert">' + esc(err) + '</p>' : '') +
      '<div class="acts row"><button class="go" type="button" data-rnok="' + esc(s) + '">' + esc(jcT("hub_role_ok")) + '</button>' +
      '<button class="go ghost" type="button" data-rnleave="' + esc(s) + '">' + esc(jcT("hub_role_leave")) + '</button></div></div>';
  }).join("");
}
function roleCall(s, name, args){
  if (roleBusy) return;
  roleBusy = true;
  Array.prototype.forEach.call(document.querySelectorAll("#roleNotes button"), function(x){ x.disabled = true; });
  rpc(name, args).then(function(me){
    roleBusy = false; delete roleErr[s];
    /* both answer jc_me_get: its list is the truth; an answer without one drops only this notice (code review M1) */
    newRoles = me && Array.isArray(me.new_roles) ? rolesFrom(me) : newRoles.filter(function(r){ return r !== s; });
    renderRoleNotes();
  }, function(e){
    roleBusy = false;
    var code = (e && e.code) || "UNKNOWN";
    roleErr[s] = code;                                  /* the code, worded at draw time: a language switch rewords it */
    renderRoleNotes();
  });
}
function renderRoleNotes(){
  var box = el("roleNotes");
  if (!box) return;
  box.innerHTML = roleNotesHtml();
  Array.prototype.forEach.call(box.querySelectorAll("[data-rnok]"), function(b){
    b.addEventListener("click", function(){ roleCall(b.dataset.rnok, "jc_admin_roles_seen", { p_scopes: [b.dataset.rnok] }); });
  });
  Array.prototype.forEach.call(box.querySelectorAll("[data-rnleave]"), function(b){
    b.addEventListener("click", function(){
      var s = b.dataset.rnleave;
      if (!window.confirm(jcFmt("hub_role_leave_confirm", { r: jcRoleName(s) }))) return;
      roleCall(s, "jc_admin_step_down", { p_scope: s });
    });
  });
}
/* HV2c — Commons home v2 (docs/plans/HV2-plan.md): For You · Explore · What You Can Do Here. */

/* Explore tiles (H2: a fixed line, no counts; A6: Marketplace and Borrow apart). Core modules that are off show a
   "Coming Soon" chip and aren't links (Q3); Cats, Marketplace and Borrow are hidden while off. */
function hubPath(key){ return key === "borrow" ? "marketplace/?tab=borrow" : key + "/"; }
function soonHtml(){ return '<span class="chip soon">' + esc(jcT("coming_soon")) + '</span>'; }   /* a section that is off: its tile and its row */
function tileInner(icon, name, line){
  return '<span class="row1">' + jcIcon(icon, 20) + '<b dir="auto">' + esc(name) + '</b></span><small>' + esc(jcT(line)) + '</small>';
}
function tileHtml(key, enabled){
  /* Cats: the bottom bar's name; "Community Cats" is too long beside its icon (RB3-b) */
  var inner = tileInner(key, key === "cats" ? jcModName(key) : jcModTitle(key), "hv2_tile_" + key) + (enabled ? '' : soonHtml());
  return '<li data-tile="' + esc(key) + '">' + (enabled ? '<a class="tile" href="' + esc(hubPath(key)) + '">' + inner + '</a>'
                                                       : '<div class="tile off">' + inner + '</div>') + '</li>';
}
/* What You Can Do Here (H4): one row per tile shown; Marketplace / Borrow in the positive copy (H7). A section that is
   off keeps its row and carries its tile's Coming Soon badge (HCR-08, Zeeshan 2026-12-25) */
function explainHtml(keys){
  return jcExplainHtml(keys.map(function(k){
    var on = fyOn(k);
    return { icon: k, b: jcT("hv2_x_" + k + "_b"), t: jcT("hv2_x_" + k), chipHtml: on ? "" : soonHtml(),
      attr: on ? { "data-x": k } : { "data-x": k, "class": "off" } };
  }), { foot: '<p class="foot">' + esc(jcT("hv2_x_foot")) + ' <a href="home/?tab=app#bar">' + esc(jcT("hv2_x_foot_link")) + '</a></p>' });
}

/* ---- For You (H5, H6, Q2): one jc_home_for_me read per hub draw from the network ---- */
var fy = { state: "idle", d: null, asked: false, seq: 0, more: false, day: "" };    /* state: idle | loading | ok | failed; seq: the newest read; more: the rest shown (FYM); day: the community date it was read on */
function fyOn(k){ var m = (cfgFor(hubCommunity).modules || {})[k]; return !!(m && m.enabled === true); }
function fyCatsRole(){
  var s = hubMe && Array.isArray(hubMe.admin_scopes) ? hubMe.admin_scopes : [];
  return s.indexOf("cats") >= 0 || s.indexOf("cats_vol") >= 0 || s.indexOf("community") >= 0;
}
/* nothing to ask about: every module the read covers is off (Cats counts only for someone with a Cats role). Only on the
   community's loaded config: on the fallback defaults (config failed) the server decides, never a false "nothing" */
function fyNeeded(){
  if (configFailed || !cfgs[hubCommunity]) return true;
  return ["pets", "events", "bookings", "marketplace", "borrow", "community"].some(fyOn) || (fyOn("cats") && fyCatsRole());
}
function loadForYou(keep){                              /* keep: the cards stay up while it reads, and beside the error if it fails */
  if (fy.asked) return;
  fy.asked = true;
  fy.day = jcTzToday(cfgFor(hubCommunity));
  if (!fyNeeded()) { fy.state = "ok"; fy.d = { v: 1 }; return; }
  if (!keep || !fy.d) { keep = false; fy.state = "loading"; }
  var my = ++fy.seq;                                   /* a re-read (Back, Try Again) supersedes an answer still on its way */
  rpc("jc_home_for_me").then(function(d){
    if (my !== fy.seq) return;
    fy.state = d && typeof d === "object" && !Array.isArray(d) ? "ok" : "failed";
    fy.d = fy.state === "ok" ? d : null;
    if (mode === "hub") renderForYou();
  }, function(){
    if (my !== fy.seq) return;
    fy.state = "failed"; if (!keep) fy.d = null;
    if (mode === "hub") renderForYou();
  });
}
function fyList(x){ return Array.isArray(x) ? x.filter(function(i){ return i && typeof i === "object"; }) : []; }
function fyStr(x){ return typeof x === "string" ? x : ""; }
function fyDay(iso, cfg){ var d = iso ? jcDateOf(iso, cfg) : ""; return jcIsDate(d) ? d : ""; }   /* no date, or not a date: "" */
/* an event card's muted line: the full date first, because its date tile is for the eye only */
function fyDated(day, line){ return [day ? jcDayText(day) : "", line].filter(Boolean).join(" · "); }
/* the cards, in tier order (missing → to-do → deadline → booking), coalesced within a kind, cut to 4 */
function forYouCards(d, failed){
  var cards = [], cfg = cfgFor(hubCommunity), today = jcTzToday(cfg), tomorrow = jcDateAdd(today, 1);
  var card = function(c){ cards.push(c); };
  if (inbOn(d)) inbCards(d, "pets", card, failed);
  /* missing tier: the community's missing pets, then the home's own pets seen out (today's Pets-card line) */
  var mi = inbOn(d) ? null : d.missing;
  if (mi && typeof mi === "object" && mi.n > 0 && !(mi.first && typeof mi.first === "object")) failed.push("missing_shape");
  if (mi && typeof mi === "object" && mi.n > 0 && mi.first && typeof mi.first === "object") {
    var f = mi.first, sp = JC_STRINGS.en["pt_sp_" + f.species] ? jcT("pt_sp_" + f.species) : "";
    card(mi.n === 1
      ? { cls: "missing", ic: "pets", k: "hv2_k_missing", t: fyStr(f.name), href: "pets/?pet=" + encodeURIComponent(fyStr(f.id)),
          m: [sp, f.note ? jcFmt("hv2_missing_note", { x: f.note }) : "", jcAgo(f.since)].filter(Boolean).join(" · ") }
      : { cls: "missing", ic: "pets", k: "hv2_k_missing", t: jcFmt("hv2_missing_n", { n: mi.n }), href: "pets/",
          m: jcFmt("hv2_missing_n_m", { x: fyStr(f.name) }) });
  }
  var out = inbOn(d) ? [] : fyList(d.seen_out).filter(function(x){ return typeof x.name === "string" && jcAgo(x.at); });
  if (out.length === 1) card({ cls: "seen", ic: "pets", k: "hv2_k_seen", t: jcFmt("hv2_seen_1", { n: out[0].name }), m: jcAgo(out[0].at),
                               href: "pets/?pet=" + encodeURIComponent(fyStr(out[0].id)) });
  else if (out.length > 1) card({ cls: "seen", ic: "pets", k: "hv2_k_seen", t: jcFmt("hv2_seen_n", { n: out.length }), href: "pets/",
                                  m: out.map(function(x){ return x.name; }).join(", ") });
  /* to-do tier: parcels (PN), stray reports (H3), then the Marketplace's (H6, Q2) */
  pnCards(d, card, failed);
  var cr = d.cat_reports;
  if (cr && typeof cr === "object" && cr.n > 0) {
    card({ cls: "todo", ic: "cats", k: "hv2_k_todo", t: cr.n === 1 ? jcT("hv2_reports_1") : jcFmt("hv2_reports_n", { n: cr.n }), href: "cats/?tab=reports",
           m: jcModTitle("cats") + (jcAgo(cr.oldest_at) ? " · " + jcFmt("hv2_reports_oldest", { t: jcAgo(cr.oldest_at) }) : "") });
  }
  inbTodo(d, card);
  var mk = d.market && typeof d.market === "object" ? d.market : null;
  if (mk) {
    var sell = mk.sell && typeof mk.sell === "object" ? mk.sell : {}, bo = mk.borrow && typeof mk.borrow === "object" ? mk.borrow : {};
    if (!Array.isArray(sell.checkin) || !Array.isArray(sell.ended) || !Array.isArray(bo.borrowed) || !Array.isArray(bo.to_answer) ||
        !Array.isArray(bo.still_lending)) failed.push("market_shape");               /* premortem #2: never a silent "nothing" */
    var ask = fyList(bo.to_answer);
    if (ask.length) card({ cls: "todo", ic: "borrow", k: "hv2_k_todo", href: "marketplace/?tab=mine", m: jcT("hv2_mk_ask_m"),
                           t: ask.length === 1 ? jcFmt("hv2_mk_ask_1", { t: fyStr(ask[0].title) }) : jcFmt("hv2_mk_ask_n", { n: ask.length }) });
    var look = fyList(sell.checkin).concat(fyList(sell.ended));
    if (look.length) card({ cls: "todo", ic: "marketplace", k: "hv2_k_todo", href: "marketplace/?tab=mine", m: jcT("hv2_mk_look_m"),
                            t: look.length === 1 ? jcFmt("hv2_mk_look_1", { t: fyStr(look[0].title) }) : jcFmt("hv2_mk_look_n", { n: look.length }) });
    var still = fyList(bo.still_lending);
    if (still.length) card({ cls: "todo", ic: "borrow", k: "hv2_k_todo", href: "marketplace/?tab=mine", m: jcT("hv2_mk_still_m"),
                             t: still.length === 1 ? jcFmt("hv2_mk_still_1", { t: fyStr(still[0].title) }) : jcFmt("hv2_mk_still_n", { n: still.length }) });
  }
  ahsCard(card);   /* AHS: install / turn on notifications, after the to-dos, before deadlines */
  /* deadline tier: overdue returns, returns due tomorrow (H6: 1 day before + overdue), then an event open for sign-up */
  if (mk) {
    var loans = fyList(mk.borrow && mk.borrow.borrowed).filter(function(x){ return x.overdue === true || (jcIsDate(x.return_by) && x.return_by <= tomorrow); });
    [true, false].forEach(function(over){
      var g = loans.filter(function(x){ return (x.overdue === true || x.return_by < today) === over; });
      if (!g.length) return;
      card({ cls: over ? "todo" : "", ic: "borrow", k: over ? "hv2_k_overdue" : "hv2_k_return", href: "marketplace/?tab=mine",
             t: g.length === 1 ? jcFmt("hv2_ret_1", { t: fyStr(g[0].title), h: jcHomeLabel(g[0].lender_home) || jcT("mk_b_someone") })
                               : jcFmt("hv2_ret_n", { n: g.length }),
             m: g.length === 1 && jcIsDate(g[0].return_by) ? jcFmt(over ? "hv2_was_due" : "hv2_due", { d: jcDayText(g[0].return_by) }) : "" });
    });
  }
  if (inbOn(d)) inbCards(d, "events", card, failed);
  var ev = inbOn(d) ? null : d.event;
  if (ev && typeof ev === "object" && ev.n > 0 && !(ev.first && typeof ev.first === "object")) failed.push("event_shape");
  if (ev && typeof ev === "object" && ev.n > 0 && ev.first && typeof ev.first === "object") {
    var e = ev.first, title = fyStr(jcLang() === "ar" && e.title_ar ? e.title_ar : e.title_en), day = fyDay(e.starts_at, cfg);
    card(ev.n === 1
      ? { cls: "", ic: "events", day: day, k: "hv2_k_event", t: title, m: fyDated(day, jcFmt("hv2_event_m", { h: jcHomeLabel(hubHome) })), href: "events/?id=" + encodeURIComponent(fyStr(e.id)) }
      : { cls: "", ic: "events", k: "hv2_k_event", t: jcFmt("hv2_event_n", { n: ev.n }), m: jcFmt("hv2_event_n_m", { t: title }), href: "events/" });
  }
  /* booking tier */
  var bk = d.booking;
  if (bk && typeof bk === "object" && bk.n === 1 && bk.starts_at) {
    var fac = fyStr(jcLang() === "ar" && bk.facility_ar ? bk.facility_ar : bk.facility);
    var bday = jcDateOf(bk.starts_at, cfg), at = jcClock(bk.starts_at, cfg);
    card({ cls: "", ic: "bookings", k: "hv2_k_booking", href: "bookings/?tab=mine", t: fac,
           m: jcFmt("hv2_booking_m", { d: bday === today ? jcT("hv2_today") : jcDayText(bday), t: bk.ends_at ? at + "–" + jcClock(bk.ends_at, cfg) : at }) });
  }
  return cards;   /* FYM: nothing dropped; forYouHtml shows 4 and a More button */
}
var FY_CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var FY_CHECK = '<svg class="ico" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var FY_SHOWN = 4;   /* the home shows this many For You cards; the rest sit behind Show N More (FYM) */
function forYouHtml(){
  if (fy.state === "idle" || fy.state === "loading") return '<p class="help" id="fyLoading">' + esc(jcT("hv2_fy_loading")) + '</p>';
  var failed = fy.state === "failed" ? ["read"] : (Array.isArray(fy.d.failed) ? fy.d.failed.slice() : []);
  var cards = fy.d ? forYouCards(fy.d, failed) : [];
  var fail = failed.length ? jcFailHtml("fyRetry", jcT("hv2_fy_fail"), ' role="alert"') : '';
  if (cards.length) {
    var extra = cards.length - FY_SHOWN;
    if (extra <= 0) fy.more = false;   /* a later, longer list starts folded again */
    var list = cards.map(function(c, i){
      var h = fyCardHtml(c);
      return i < FY_SHOWN || fy.more ? h : h.replace("<li", "<li hidden");
    }).join("");
    var btn = extra > 0 ? '<button class="btn ghost fymore" type="button" id="fyMore" aria-controls="fyList" aria-expanded="' + fy.more + '">' +
      esc(fy.more ? jcT("fym_less") : jcFmt("fym_more", { n: extra })) + '</button>' : '';
    return '<ul class="foryou" id="fyList">' + list + '</ul>' + btn + fail;
  }
  if (fail) return fail;
  return '<div class="fyempty" id="fyEmpty">' + FY_CHECK + '<div><b>' + esc(jcT("hv2_fy_empty_t")) + '</b><p>' +
    esc(fyEmptyLine()) + '</p></div></div>';
}
/* LGL: what can show up here, naming only the sections that are on */
function fyEmptyLine(){
  var on = ["events", "bookings", "pets"].filter(fyOn);
  if (fy.d && fy.d.cat_reports && typeof fy.d.cat_reports === "object") on.push("todo");
  if (fyOn("marketplace") || fyOn("borrow")) on.push("listings");
  if (!on.length) return jcT("hv2_fy_empty_none");
  if (on.length === 1 && on[0] === "events") return jcT("hv2_fy_empty_m");
  if (on.length === 1) on.push("other");
  return jcT("hv2_fy_open_" + on[0]) + on.slice(1).map(function(k, i, rest){
    return jcT(i === rest.length - 1 ? "hv2_fy_and" : "hv2_fy_sep") + jcT("hv2_fy_then_" + k);
  }).join("") + jcT("hv2_fy_end");
}
function renderForYou(){
  var box = el("foryou");
  if (!box) return;
  var keep = document.activeElement && document.activeElement.id === "fyMore";   /* any redraw keeps focus on the button */
  box.innerHTML = forYouHtml();
  box.setAttribute("aria-busy", String(fy.state === "loading"));
  var moreBtn = el("fyMore");
  if (moreBtn) {
    moreBtn.addEventListener("click", function(){ fy.more = !fy.more; moreBtn.focus(); renderForYou(); });
    if (keep) moreBtn.focus();
  }
  inbWire(box);
  var again = el("fyRetry");
  if (again) again.addEventListener("click", function(){
    again.disabled = true;                             /* and it stays off, the cards still up, until the answer */
    fy.asked = false;
    loadForYou(true);
    if (fy.state === "loading") renderForYou();
  });
}
/* Back to the hub from a card (bfcache): read again, so an answered card doesn't linger */
function fyAgain(keep){ fy.asked = false; loadForYou(keep); renderForYou(); }
window.addEventListener("pageshow", function(e){ if (e.persisted && mode === "hub") fyAgain(); });
/* The app opened again on a later day (it was left open): read again, so "Today" is never yesterday's (RB3-b) */
document.addEventListener("visibilitychange", function(){
  if (!document.hidden && mode === "hub" && fy.asked && fy.day !== jcTzToday(cfgFor(hubCommunity))) fyAgain(true);
});

function renderHub(){
  var cfg = cfgFor(hubCommunity), name = jcCommunityName(cfgs[hubCommunity], hubCommunity);
  document.title = name;
  /* the home line: "Villa 12 · Ain Al Maha" */
  el("tagline").textContent = hubHome ? [jcHomeLabel(hubHome), jcVillageName(cfgs[hubCommunity], hubHome.village)].filter(Boolean).join(" · ") : jcT("tagline");
  /* CC-1: Cats is a programme, not every community's: its tile shows only while it is switched on (no "coming soon").
     MK: Marketplace (Buy & Sell) and Borrow likewise show only while each is on (A6).
     HDR-c (docs/plans/HDR-contract.md row 7): this order, and organizers get an Organizer tile last. Organizer has no
     What You Can Do Here row (that list explains resident features). */
  var keys = ["events", "bookings"].concat(fyOn("marketplace") ? ["marketplace"] : []).concat(fyOn("borrow") ? ["borrow"] : [])
    .concat(["pets"]).concat(fyOn("cats") ? ["cats"] : []).concat(["community"]);
  var tiles = keys.map(function(k){ return tileHtml(k, fyOn(k)); }).join("");
  if (jcIsAdmin(hubMe)) {
    tiles += '<li data-tile="admin"><a class="tile" href="admin/">' + tileInner("tools", jcT("tab_admin"), "hv2_tile_admin") + '</a></li>';
  }
  el("fyTitle").textContent = jcT("hv2_fy");
  el("exploreTitle").textContent = jcT("hv2_explore");
  el("explainTitle").textContent = jcT("hv2_explain");
  el("tiles").innerHTML = tiles;
  el("explain").innerHTML = explainHtml(keys);
  loadForYou();
  renderForYou();
  jcTabBar("", "commons", cfg);
  renderRoleNotes();
  renderConsentNote();
  var b = (cfg.broadcast || "").trim();
  el("bcast").textContent = b ? "⚠️ " + b : "";
  el("bcast").style.display = b ? "block" : "none";
}

/* R3a start page: the path to open instead of the hub, or null. Only on the FIRST page of this
   visit (api.js JC_FIRST_PAGE) and only on the plain hub URL (?community= aside): any other link
   that lands here, a reload, a tap on Commons or a sign-in return always shows the hub. Before
   the hub paints (no flash); location.replace, so Back doesn't loop. A start page that isn't
   available now (module off, config failed) → the hub. */
function startPage(me){
  if (!JC_FIRST_PAGE || location.hash) return null;
  var extra = false;
  new URLSearchParams(location.search).forEach(function(v, k){ if (k !== "community") extra = true; });
  if (extra) return null;
  var start = jcShell(me, cfgs[hubCommunity]).start;    /* the loaded config only, never the defaults */
  return start === "commons" ? null : jcDest(start).path;
}

function render(){
  el("langBtn").textContent = jcT("toggle_label");
  /* the shared footer (api.js): Ideas & Feedback for members (T5.3), the credit; the Halloween 2026 link is gone (Zee 2026-11-14) */
  jcHelp(mode === "hub" ? "hub" : "start");   /* HLF: the ? (before the language button) and the footer Help go to this page's section */
  jcFooter("", mode === "picker" ? jcT("fd_run_by") : "");
  el("errbar").textContent = jcT("error_config");
  el("errbar").style.display = configFailed && mode ? "block" : "none";
  renderAuth();
  el("picker").hidden = mode !== "picker";
  el("hub").hidden = mode !== "hub";
  if (mode === "picker") renderPicker();
  if (mode === "hub") renderHub();
}

var cfgReads = {};    /* the settings reads still running, by community: a second ask waits for the first */
function loadConfig(id){
  if (cfgReads[id]) return cfgReads[id];
  return cfgReads[id] = jcAnon("jc_config_get", { p_community: id }).then(function(cfg){
    if (!cfg) throw new Error("empty");
    cfgs[id] = cfg;
  }).catch(function(){
    /* explicit failure state — never a silently blank page */
    configFailed = true;
  }).then(function(){ delete cfgReads[id]; });
}

function setMode(m){
  jcWaitDone();
  mode = m;
  document.body.classList.toggle("mode-picker", m === "picker");
  if (m === "hub") applyBrandTokens(cfgFor(hubCommunity).tokens);
  render();
}

/* AHS (docs/plans/AHS-contract.md row 5): the For You "turn on notifications" card. One card that adapts to this
   device: iPhone in Safari → Add Commons to your Home Screen (the three steps) → the install page; push off here →
   Turn on notifications → My Home → App; blocked → where to fix it; no push in this browser → open in Chrome /
   Safari. No Not Now (Zeeshan 2026-12-17): it leaves when done. Absent when on here, when the server has no push key,
   and when the status read fails (the card is advice; the Notifications section says its own error). Reads only:
   nothing here asks for permission or registers a worker. */
var ahs = { st: null, asked: false };          /* st: null (not read yet) | jc_push_status | "fail" */
function ahsRead(){
  if (ahs.asked) return;
  ahs.asked = true;
  (typeof jcPushStatusShared === "function" ? jcPushStatusShared : jcPushStatus)()   /* NTB2: the bell's read, shared */
    .then(function(st){ ahs.st = st && typeof st === "object" && !Array.isArray(st) ? st : "fail"; }, function(){ ahs.st = "fail"; })
    .then(function(){
      var box = el("foryou");
      if (box) box.setAttribute("data-ahs-read", ahs.st === "fail" ? "fail" : "ok");   /* the read has settled (tests wait on it) */
      if (mode === "hub") renderForYou();
    });
}
/* Back from My Home after turning them on (bfcache): read again, so a done card leaves */
window.addEventListener("pageshow", function(e){
  if (!e.persisted || mode !== "hub") return;
  ahs.asked = false; ahs.st = null;
  var box = el("foryou");
  if (box) box.removeAttribute("data-ahs-read");
  ahsRead();
});

/* INB (docs/plans/INB-contract.md rows 6–8): with a v2 jc_home_for_me answer, the News items come one card each from
   `news` (missing / found / seen out in the missing tier; sign-ups open / new time / starting soon in the deadline tier),
   each with a Seen ✕ button beside its link. Seen ✕ stores {kind, ref, stamp} on the server (jc_inbox_dismiss), so the
   card is gone on every device; it comes back, marked "Updated", only when its stamp moves on. To do cards never get one.
   A v1 answer (no `news`) draws today's cards with no button. */
var INB_PETS = ["pet_missing", "pet_found", "pet_seen"], INB_EVENTS = ["event_open", "event_changed", "event_starting"];
var inb = { gone: {}, busy: {}, err: {} };   /* by item key: the stamp dismissed here · a call on its way · the stamp a call failed for */
function inbOn(d){ return !!(d && typeof d === "object" && d.v >= 2 && Array.isArray(d.news)); }
function inbKey(x){ return x.kind + ":" + x.ref; }
function inbMs(t){ var n = Date.parse(t); return isNaN(n) ? null : n; }
/* dismissed on this page at or after this stamp (a re-read that left before the dismiss landed must not bring it back) */
function inbGone(x){ var g = inb.gone[inbKey(x)]; return g != null && inbMs(x.stamp) <= g; }
function inbCards(d, group, card, failed){
  var kinds = group === "pets" ? INB_PETS : INB_EVENTS, cfg = cfgFor(hubCommunity), bad = false;
  d.news.forEach(function(x){
    if (!x || typeof x !== "object" || kinds.indexOf(x.kind) < 0) return;
    if (typeof x.ref !== "string" || inbMs(x.stamp) === null) { bad = true; return; }   /* premortem #2: never a silent "nothing" */
    if (inbGone(x)) return;
    var c = { inb: { kind: x.kind, ref: x.ref, stamp: x.stamp }, cls: "" }, name = fyStr(x.name);
    if (group === "pets") {
      c.ic = "pets"; c.href = "pets/?pet=" + encodeURIComponent(x.ref);
      var sp = JC_STRINGS.en["pt_sp_" + x.species] ? jcT("pt_sp_" + x.species) : "";
      if (x.kind === "pet_missing") {
        c.cls = "missing"; c.k = "hv2_k_missing"; c.t = name;
        c.m = [sp, fyStr(x.note) ? jcFmt("hv2_missing_note", { x: fyStr(x.note) }) : "", jcAgo(x.since)].filter(Boolean).join(" · ");
      } else if (x.kind === "pet_found") {
        c.k = "inb_k_found"; c.t = jcFmt("inb_found_t", { n: name }); c.m = sp;
      } else {
        c.cls = "seen"; c.k = "hv2_k_seen"; c.t = jcFmt("hv2_seen_1", { n: name }); c.m = jcAgo(x.at);
      }
    } else {
      var title = fyStr(jcLang() === "ar" && x.title_ar ? x.title_ar : x.title_en);
      var day = fyDay(x.starts_at, cfg), at = day ? jcClock(x.starts_at, cfg) : "";
      c.ic = "events"; c.href = "events/?id=" + encodeURIComponent(x.ref);
      c.t = title; c.day = day;
      if (x.kind === "event_open") { c.k = "hv2_k_event"; c.m = fyDated(day, jcFmt("hv2_event_m", { h: jcHomeLabel(hubHome) })); }
      else if (x.kind === "event_changed") { c.k = "inb_k_changed"; c.m = at ? jcFmt("inb_changed_m", { d: jcDayText(day), a: at }) : ""; }
      else {
        c.k = "inb_k_starting";
        c.m = at ? fyDated(day, jcFmt(inbMs(x.starts_at) > Date.now() ? "inb_starting_m" : "inb_started_m", { a: at })) : "";
      }
    }
    if (x.back === true) c.k = "inb_k_updated";   /* it came back after a Seen ✕: the change is the news */
    c.title = [c.t, c.day ? jcDayText(c.day) : ""].filter(Boolean).join(" · ");   /* for the Seen button: two events can share a name */
    card(c);
  });
  if (bad) failed.push("news_shape");
}
/* Events organizer to-dos (the event_todo push's twin): a To do card, no Seen ✕; it leaves when the notices are resolved */
function inbTodo(d, card){
  var o = d.org_todo;
  if (!o || typeof o !== "object" || !(o.n > 0)) return;
  card({ cls: "todo", ic: "events", k: "hv2_k_todo", href: "admin/?tab=events", m: jcT("inb_org_m"),
         t: o.n === 1 ? jcT("inb_org_1") : jcFmt("inb_org_n", { n: o.n }) });
}
function inbSeenHtml(c){
  var x = c.inb, key = inbKey(x);
  return '<button class="btn ghost fyseen" type="button" data-inb="' + esc(key) + '"' + (inb.busy[key] ? ' disabled' : '') +
    ' aria-label="' + esc(jcFmt("inb_seen_aria", { t: c.title })) + '">' + esc(jcT("inb_seen")) + ' <span aria-hidden="true">✕</span></button>' +
    (inb.err[key] === x.stamp ? '<p class="fyseenerr" role="alert">' + esc(jcT("inb_seen_err")) + '</p>' : '');
}
function inbItem(key){
  var n = fy.d && Array.isArray(fy.d.news) ? fy.d.news : [];
  for (var i = 0; i < n.length; i++) if (n[i] && typeof n[i] === "object" && inbKey(n[i]) === key) return n[i];
  return null;
}
/* after the call settles: the next card's link (the list has reflowed), else the For You heading; on failure, the button.
   Only while focus is still in the list (or dropped to the page): a person who has moved on keeps their place. */
function inbFocus(next, key){
  var at = document.activeElement, list = el("fyList");
  if (at && at !== document.body && !(list && list.contains(at))) return;
  var b = key && Array.prototype.filter.call(document.querySelectorAll("#fyList button[data-inb]"), function(x){ return x.getAttribute("data-inb") === key; })[0];
  if (b) { b.focus(); return; }
  var a = next && Array.prototype.filter.call(document.querySelectorAll("#fyList > li:not([hidden]) > a.fy"), function(x){
    return x.getAttribute("href") === next; })[0];
  if (a) { a.focus(); return; }
  var h = el("fyTitle");
  if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
}
function inbWire(box){
  Array.prototype.forEach.call(box.querySelectorAll("button[data-inb]"), function(b){
    b.addEventListener("click", function(){
      var key = b.getAttribute("data-inb"), x = inbItem(key);
      if (!x || inb.busy[key]) return;
      var sib = b.closest("li").nextElementSibling, nx = sib && sib.querySelector("a.fy");
      var next = nx ? nx.getAttribute("href") : null;   /* by its link, not its place: another dismiss may land first */
      inb.busy[key] = true; delete inb.err[key];
      b.disabled = true;
      rpc("jc_inbox_dismiss", { p_items: [{ kind: x.kind, ref: x.ref, stamp: x.stamp }] }).then(function(){
        delete inb.busy[key];
        inb.gone[key] = Math.max(inbMs(x.stamp), inb.gone[key] || 0);
        if (mode === "hub") { renderForYou(); inbFocus(next, null); }
      }, function(){
        delete inb.busy[key];
        inb.err[key] = x.stamp;                               /* the card stays, with the error in it (this version only) */
        if (mode === "hub") { renderForYou(); inbFocus(next, key); }
      });
    });
  });
}


/* PN (docs/plans/PN-contract.md): one To do card per open parcel alert for this home, first among the to-dos. The card
   is not a link: Directions (the sender's home's pin; the server sends none when it is unset or in doubt), Message on
   WhatsApp (only when the sender added a number) and Got It are its own buttons. Got It clears it
   for the whole home (jc_parcel_got); no Seen ✕. */
var pn = { gone: {}, busy: {}, err: {} };   /* by alert id: cleared here · a call on its way · a call failed */
function pnCards(d, card, failed){
  var ps = d.parcels, cfg = cfgFor(hubCommunity);
  if (ps == null) return;                    /* section off, an older answer, or listed in failed by the server */
  if (!Array.isArray(ps)) { failed.push("parcels_shape"); return; }
  ps.forEach(function(p){
    if (!p || typeof p !== "object" || typeof p.id !== "string" || p.number == null) { failed.push("parcels_shape"); return; }
    if (pn.gone[p.id]) return;
    card({ pn: p, t: jcFmt("cm_fy_parcel_t", { h: jcHomeLabel(p) + " · " + jcVillageName(cfg, p.village) }), m: jcAgo(p.at) });
  });
}
function pnCardHtml(c){
  var p = c.pn, dir = jcFinite(p.lat) && jcFinite(p.lng), wa = jcWaChatHref(p.whatsapp);
  return '<li><div class="fy todo" data-parcel="' + esc(p.id) + '">' + fyBadge("community") +
    '<div class="txt"><span class="kicker">' + esc(jcT("hv2_k_todo")) + '</span><b dir="auto">' + esc(c.t) + '</b>' +
    (c.m ? '<span class="meta">' + esc(c.m) + '</span>' : '') + '</div>' +
    '<div class="acts row">' + (dir ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(jcDirectionsUrl(p.lat, p.lng)) + '">' + esc(jcT("ev_directions")) + '</a>' : '') +
      (wa ? '<a class="btn ghost" target="_blank" rel="noopener noreferrer" data-parcel-wa href="' + esc(wa) + '">' + esc(jcT("cm_fy_parcel_wa")) + '</a>' : '') +
      '<button class="btn ghost" type="button" data-parcel-got="' + esc(p.id) + '" aria-label="' + esc(jcFmt("cm_fy_parcel_got_aria", { t: c.t })) + '"' +
      (pn.busy[p.id] ? ' disabled' : '') + '>' + esc(jcT("cm_fy_parcel_got")) + '</button></div>' +
    (pn.err[p.id] ? '<p class="fyseenerr" role="alert">' + esc(jcT("cm_fy_parcel_err")) + '</p>' : '') + '</div></li>';
}
/* after Got It: the next card's first control, else the For You heading; after a failure, the button again */
function pnFocus(i, id){
  var list = el("fyList"), at = document.activeElement;
  if (at && at !== document.body && !(list && list.contains(at))) return;
  var li = list && list.children[i], next = id
    ? Array.prototype.filter.call(document.querySelectorAll("[data-parcel-got]"), function(b){ return b.getAttribute("data-parcel-got") === id; })[0]
    : li && !li.hidden && li.querySelector("a, button");
  if (!next) { next = el("fyTitle"); if (next) next.setAttribute("tabindex", "-1"); }
  if (next) next.focus();
}
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest("#fyList [data-parcel-got]");
  if (!b) return;
  var id = b.getAttribute("data-parcel-got"), i = Array.prototype.indexOf.call(el("fyList").children, b.closest("li"));
  if (pn.busy[id]) return;
  pn.busy[id] = true; delete pn.err[id];
  b.disabled = true;
  var gone = function(){ delete pn.busy[id]; pn.gone[id] = true; if (mode === "hub") { renderForYou(); pnFocus(i); } };
  rpc("jc_parcel_got", { p_id: id }).then(gone, function(x){
    if (x && x.code === "NOT_FOUND") return gone();      /* deleted meanwhile: there is nothing left to clear */
    delete pn.busy[id]; pn.err[id] = true;
    if (mode === "hub") { renderForYou(); pnFocus(i, id); }
  });
});
var pnFyCardHtml = fyCardHtml;
fyCardHtml = function(c){ return c.pn ? pnCardHtml(c) : pnFyCardHtml(c); };

/* docs/plans/FRM-d-contract.md rows 1–5. Two For You "Start Here" cards, right after the to-dos and before the notifications card: "Put Your Home on the Map"
   while the home has no pin (any account age; done = the server's pin_set_at), and "See What's On" in the account's
   first 14 days with Events on (done = tapped). Each has a Dismiss beside its link (the NTB3 / INB place). Done and
   dismissed are kept on this phone only (one storage key, no call); a browser that refuses storage keeps them in
   memory until the page closes. Hooked in by wrapping ahsCard and fyCardHtml (HDR-b's pattern), so no existing line
   changes. */
var FRMD_KEY = "jc_frmd_gone", FRMD_DAYS = 14, frmdMem = {};
function frmdRead(){
  try { var v = JSON.parse(localStorage.getItem(FRMD_KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  catch (e) { return {}; }
}
function frmdGone(k){ return frmdMem[k] === true || frmdRead()[k] === true; }
function frmdSetGone(k){
  frmdMem[k] = true;
  try { var v = frmdRead(); v[k] = true; localStorage.setItem(FRMD_KEY, JSON.stringify(v)); } catch (e) {}
}
/* joined in the last 14 days, on this phone's clock; a missing or bad date is never "new" (fail closed) */
function frmdNew(){
  var a = hubMe && hubMe.account, t = a && typeof a.joined_at === "string" ? Date.parse(a.joined_at) : NaN;
  if (isNaN(t)) return false;
  var age = Date.now() - t;
  return age > -864e5 && age <= FRMD_DAYS * 864e5;
}
function frmdCards(card){
  if (hubHome && typeof hubHome === "object" && !hubHome.pin_set_at && !frmdGone("pin")) {
    card({ frmd: "pin", cls: "todo", ic: "house", k: "frmd_k", t: jcT("frmd_pin_t"), m: jcT("frmd_pin_m"),
           href: "home/?view=pin&next=" + encodeURIComponent("../") });
  }
  if (fyOn("events") && frmdNew() && !frmdGone("events")) {
    card({ frmd: "events", cls: "todo", ic: "events", k: "frmd_k", t: jcT("frmd_ev_t"), m: jcT("frmd_ev_m"), href: "events/" });
  }
}
var frmdAhsCard = ahsCard;
ahsCard = function(card){ frmdCards(card); frmdAhsCard(card); };
var frmdFyCardHtml = fyCardHtml;
fyCardHtml = function(c){
  var h = frmdFyCardHtml(c);
  if (!c.frmd) return h;
  var x = '<button class="btn ghost fyseen" type="button" data-frmd-x="' + esc(c.frmd) + '" aria-label="' +
    esc(jcFmt("frmd_dismiss_aria", { t: c.t })) + '">' + esc(jcT("frmd_dismiss")) + '</button>';
  return h.replace(/^<li><a /, '<li class="fynews"><a data-frmd="' + esc(c.frmd) + '" ').replace(/<\/li>$/, function(){ return x + '</li>'; });
};
document.addEventListener("click", function(e){
  var t = e.target.closest && e.target.closest("#fyList a[data-frmd], #fyList button[data-frmd-x]");
  if (!t) return;
  if (t.tagName === "A") {                            /* followed: See What's On is done; the pin is done only once saved */
    if (t.getAttribute("data-frmd") === "events") frmdSetGone("events");
    return;
  }
  var sib = t.closest("li").nextElementSibling, nx = sib && sib.querySelector("a.fy");
  var next = nx ? nx.getAttribute("href") : null;
  frmdSetGone(t.getAttribute("data-frmd-x"));
  if (mode === "hub") { renderForYou(); inbFocus(next, null); }   /* no call: the next card's link, else the For You heading */
});

/* A new version of the Privacy Policy + Terms is listed but not in force yet: one note on the Commons home (the AG-1
   role note's look), until the member agrees or the version takes effect (then the consent screen takes over).
   No dismiss: Terms §17 says they are asked to accept. Never a For You card. */
function renderConsentNote(){
  var box = el("rcnNote");
  if (!box) return;
  var u = hubMe && !jcConsentNeeded(hubMe) ? jcConsentUpcoming(hubMe) : null;
  box.innerHTML = u ? '<div class="card rolenote" id="rcnCard">' +
    '<p class="rnmsg" dir="auto">' + esc(jcFmt("rcn_upcoming", { d: jcDayText(u.published, { weekday: undefined, month: "long", year: "numeric" }) })) + '</p>' +
    '<div class="acts row"><a class="go" id="rcnReview" href="account/?view=consent&amp;next=..%2F">' + esc(jcT("rcn_review")) + '</a></div></div>' : "";
  box.hidden = !u;
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  render();
});

jcSetLang(jcLang());
if (!hasStoredSession()) setMode("picker"); else render();
var listedLoaded = Promise.all(LISTED.map(loadConfig));
listedLoaded.then(function(){ if (mode === "picker") render(); });
jcHit("landing");
(mode ? jcState() : jcPageState()).then(function(s){
  authStatus = s.status;
  if (s.status === "member" && s.me && s.me.community) {
    /* onboarding isn't finished until the home is claimed (wireframe band 02) */
    if (!s.me.home) { location.replace("home/"); return; }
    hubCommunity = s.me.community;
    hubHome = s.me.home;
    hubMe = s.me;
    newRoles = rolesFrom(s.me);
    var joined = !!cfgReads[hubCommunity];    /* a read this one only joined and that fails gets its own second try */
    return (cfgs[hubCommunity] ? Promise.resolve() : loadConfig(hubCommunity))
      .then(function(){ if (joined && !cfgs[hubCommunity]) return loadConfig(hubCommunity); })
      .then(function(){
        /* AG-1: a role just given by email is said here first: this visit skips the start page */
        var go = newRoles.length ? null : startPage(s.me);
        if (go) { location.replace(go); return; }
        setMode("hub");
      });
  }
  return listedLoaded.then(function(){ setMode("picker"); });
}, function(){
  /* can't tell who this is (network) — the public entry is always safe to show */
  listedLoaded.then(function(){ setMode("picker"); });
});


/* === NTB (notifications-off bell) additions === docs/plans/NTB-contract.md rows 1–4
   The For You notifications card becomes bullets under a key line, with a Dismiss button of its own (beside the link,
   as the News cards' Seen ✕). Dismiss → a warning window first → "Dismiss Anyway" keeps it gone on this phone
   (nav.js ntbSetDismissed: this browser's storage only, no call); the bell stays (NTB2: it shows with the card too). The short card
   (NTB3: kicker, title, one key line, Dismiss; the steps stay in the bell's window and on Help) is ahsCard + fyCardHtml below. */
function ahsCard(card){
  if (ntbDismissed()) return;                        /* dismissed on this phone: no card, no read */
  ahsRead();
  var st = ahs.st;
  if (!st || st === "fail" || !st.public_key) return;
  var dev = jcPushState(), c = { cls: "todo ahs", ic: "mark", k: "hv2_k_todo" };
  if (dev === "ios") { c.ntb = st.devices > 0 ? "iosw" : "ios"; c.t = jcT(c.ntb === "iosw" ? "ntb_iosw_t" : "ahs_fy_install_t"); c.href = "help/install/"; }
  else if (dev === "unsupported") { c.ntb = "unsupported"; c.t = jcT("ahs_fy_open_t"); c.href = "help/install/"; }
  else if (dev === "denied") { c.ntb = "denied"; c.t = jcT("ahs_fy_blocked_t"); c.href = "help/notifications/#blocked"; }
  else if (!st.this_device) { c.ntb = "off"; c.t = jcT("ahs_fy_on_t"); c.href = "home/?tab=app#notifications"; }
  else return;
  card(c);
}
function fyBadge(ic){ return '<span class="jctile fybadge">' + jcIcon(ic, 26) + '</span>'; }
function fyCardHtml(c){
  return '<li' + (c.inb || c.ntb ? ' class="fynews"' : '') + '><a class="fy' + (c.cls ? " " + c.cls : "") + '" href="' + esc(c.href) + '">' +
    (c.day ? jcDateTileHtml(c.day) : fyBadge(c.ic)) +
    '<span class="txt"><span class="kicker">' + esc(jcT(c.k)) + '</span><b dir="auto">' + esc(c.t) + '</b>' +
    (c.ntb ? '<div class="meta ntbbody">' + ntbNote(jcT("ntb_info_" + c.ntb)) + '</div>'
           : c.m ? '<span class="meta" dir="auto">' + esc(c.m) + '</span>' : '') +
    '</span>' + FY_CHEV + '</a>' + (c.inb ? inbSeenHtml(c) : c.ntb ? ntbDismissHtml(c.ntb) : '') + '</li>';
}
function ntbDismissHtml(reason){
  return '<button class="btn ghost fyseen" type="button" id="ntbDismiss" data-reason="' + esc(reason) + '" aria-label="' +
    esc(jcT("ntb_dismiss_aria")) + '">' + esc(jcT("ntb_dismiss")) + '</button>';
}
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest("#ntbDismiss");
  if (!b) return;
  var reason = b.getAttribute("data-reason");
  var d = ntbSheet("ntbWarnSheet", jcT("ntb_warn_title"), "ntb_bell_close",
    ntbNote(jcT("ntb_info_" + reason)) +
    '<ul class="ntbsteps"><li dir="auto">' + esc(jcT("ntb_warn_bell")) + '</li></ul>' +
    '<div class="acts"><button type="button" class="btn" id="ntbKeep">' + esc(jcT("ntb_warn_keep")) + '</button>' +
    '<button type="button" class="btn ghost" id="ntbGo">' + esc(jcT("ntb_warn_go")) + '</button></div>', b);
  document.getElementById("ntbKeep").addEventListener("click", function(){ d.close ? d.close() : d.removeAttribute("open"); });
  document.getElementById("ntbGo").addEventListener("click", function(){
    ntbSetDismissed();
    NTB.token++; NTB.reason = reason; ntbDraw();    /* the reason is already known: no new read, no request */
    if (d.close) d.close(); else d.removeAttribute("open");
    if (mode === "hub") renderForYou();
    var next = document.getElementById("ntbBell") || document.getElementById("foryou");   /* the Dismiss button is gone: focus moves on, never to the page top */
    if (next) { if (!/^(A|BUTTON)$/.test(next.tagName)) next.setAttribute("tabindex", "-1"); next.focus(); }
  });
});
/* === end NTB === */

// HDR-b start — the Commons home's header lockup (docs/plans/HDR-contract.md row 3). Added after the originals so none
// of their lines change: each wraps a render, then draws the shared lockup (since RBR the only thing that fills the h1).
var hdrRenderPicker = renderPicker;
renderPicker = function(){
  hdrRenderPicker();
  jcLockup(null, null, { platform: true });                      /* signed out: "Commons" alone */
};
var hdrRenderHub = renderHub;
renderHub = function(){
  hdrRenderHub();
  jcLockup(cfgs[hubCommunity], hubCommunity);
};
// HDR-b end
