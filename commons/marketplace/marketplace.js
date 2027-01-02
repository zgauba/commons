/* Marketplace page (MK-b) — Buy & Sell (For sale + Free) between residents. Plan: docs/plans/MK-plan.md (decisions
   D1–D9, A1–A6, C1 by Zeeshan 2026-12-14); contract docs/plans/MK-b-contract.md; database MK-a.
   Views: list (tabs Buy & Sell · Mine) · listing (?listing=<uuid>) · edit (post / edit one of my listings) · off.
   Built from the Pets page's pieces (screens to match: Pets list, pet page, Edit pet).
   Server: jc_market_list, _get, _save, _still, _relist, _ended_dismiss, _close, _report, _photo_begin / _commit /
   _remove, _for_me.
   PRIVACY / SAFETY — this page renders what the server sends and nothing else:
   - every text a resident typed (title, description) goes through esc() or textContent, never as markup (MK-a
     security review);
   - a listing shows the poster's home label, never a name; the WhatsApp number arrives only while the listing is
     visible (jc_market_get) and is put in the button's href as an attribute, after a strict format check
     (jcWaChatHref); the disclosure sits under the number field that collects it;
   - listing photos are shown through signed URLs that live at most 5 minutes (TTL below; re-signed a minute early);
   - a report is anonymous to the poster; the note's hint asks for no name or number.
   MK-d: Borrow (borrow.js) — its own switch: the Buy & Sell tab shows while `marketplace` is on, Borrow while `borrow`
   is on, Mine while either is; the page, the heading and the bar button are named after the area shown. */

JC_PET_PHOTO_TTL = 300; JC_PET_PHOTO_EARLY = 60;          /* pet-photo.js: listing photos, signed for ≤ 5 minutes */
JC_PET_PHOTO_ICON = "marketplace";                        /* no photo here = this section's icon: cards, pages and the viewer (SMF) */

var params = new URLSearchParams(location.search);
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var LISTING = params.get("listing");
if (LISTING && !UUID.test(LISTING)) LISTING = null;

var state = null, cfg = null, current = null;
var TABS = ["sell", "borrow", "mine"];
/* MK-c: Reports for Marketplace / community admins (moderation.js); ?tab=reports is checked against the role at boot.
   MK-d: each area's tab only while its switch is on (D2) */
function tabs(){
  var t = (mkOn() ? ["sell"] : []).concat(bOn() ? ["borrow"] : []).concat(["mine"]);
  return canModerate() ? t.concat(["reports"]) : t;
}
function homeTab(){ return mkOn() ? "sell" : "borrow"; }
var tab = TABS.concat(["reports"]).indexOf(params.get("tab")) >= 0 ? params.get("tab") : "sell";
var CATS = ["furniture_home", "appliances", "electronics", "kids_baby", "toys_games", "sports_outdoors", "vehicles",
            "tools_garden", "building", "party_events", "clothing_books", "other"];
var CAT_HELP = ["vehicles", "appliances", "building"];   /* a short "what goes here" under these three (C1) */
var REASONS = ["banned", "scam", "offensive", "wrong_info", "other"];
var HOME_TYPES = ["villa", "townhouse", "apartment"];
var typeF = "all", catF = "all", mkQ = "";
/* the two lists (jc_market_list sell / borrow): items null = not read */
var LS = { sell: { items: null, err: null, loading: false, seq: 0 }, borrow: { items: null, err: null, loading: false, seq: 0 } };
var listTab = "sell";                                                       /* the list the filters belong to */
var mine = null, mineErr = null, mineLoading = false, mineSeq = 0;           /* Mine (jc_market_list mine: both kinds) */
var forMe = null;                                                           /* Mine's cards (jc_market_for_me, whole) */
var listing = null, listingId = null, listingErr = null, listingSeq = 0;     /* the open listing (jc_market_get) */
var sheet = null, report = null;     /* the listing page's report form: sheet "report", report { reason, note } */
var relist = null;                   /* Mine: the ended card being relisted { id, number } */
var form = null;                     /* edit: { id, isNew, kind, category, title, description, price, number, photos (saved paths), added (data URLs), shrinking } */
var mkBusy = false, shrinkSeq = 0;

/* ---------- helpers ---------- */
var msgBox = jcMsgBox, say = jcSay, showOk = jcShowOk, on = jcOn, each = jcEach, hObj = jcObj, setUrl = jcSetUrl;
function mkMsg(code){ jcShowErrFor("mk_err_", code); }
function hasHome(){ return !!(state && state.me && state.me.home); }
/* no config (its read failed): Buy & Sell as before MK-d; the server still decides (code review M1) */
function mkOn(){ return !cfg || jcModuleOn(cfg, "marketplace"); }
function bOn(){ return jcModuleOn(cfg, "borrow"); }
function moduleOn(){ return mkOn() || bOn(); }
/* the area the page is named after (heading, title, bar button): Borrow on its tab or when it is the only one on */
function areaKey(){ return current === "off" ? offKey : tab === "borrow" || !mkOn() ? "borrow" : "marketplace"; }
/* RB3-j: the area that is off. kind: the refused list's or listing's, when known. A refused link whose kind isn't known
   belongs to the area that isn't on; with both on or both off, to the tab's */
var offKey = "marketplace";
function goOff(kind){
  if (kind === "mine") {                    /* Mine is refused only with both off */
    kind = homeTab();
    if (kind === "sell" && bOn()) cfg.modules.borrow.enabled = false;
  }
  if (!kind) kind = cfg && mkOn() !== bOn() ? (mkOn() ? "borrow" : "sell") : tab;
  offKey = kind === "borrow" ? "borrow" : "marketplace";
  show("off"); paint();
}
/* what opens from Mine before it has loaded: my own listing's kind; anything else there is a thing I borrow or asked for */
function mineKind(id){
  if (tab !== "mine" || !mine) return null;
  var c = mine.filter(function(x){ return x.id === id; })[0];
  return c ? c.kind : "borrow";
}
function listsReset(){ LS.sell.items = null; LS.borrow.items = null; LS.sell.err = null; LS.borrow.err = null; }
function isCard(c){ return hObj(c) && typeof c.id === "string" && UUID.test(c.id) && typeof c.title === "string"; }
function listUrl(){ return tab === "sell" ? null : "tab=" + tab; }
function listingQuery(id){ return "listing=" + encodeURIComponent(id) + (tab === "sell" ? "" : "&tab=" + tab); }
function catText(k){ return jcT("mk_cat_" + (CATS.indexOf(k) >= 0 ? k : "other")); }
function money(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function priceText(c){ if (c.kind === "borrow") return bStatusText(c); return c.kind === "sale" && typeof c.price === "number" ? jcFmt("mk_price", { p: money(c.price) }) : jcT("mk_free"); }
function days(key, iso){
  var n = jcDaysSince(iso);
  if (n < 0) n = 0;                                   /* a phone clock a little behind the server's: "today" */
  return jcFmt(key + (n === 0 ? "_0" : n === 1 ? "_1" : "_n"), { n: n });
}
/* "Still available · confirmed 3 days ago" once the seller has answered a check-in, else "Listed 3 days ago" */
function freshText(c){ return c.last_confirmed_at ? days("mk_confirmed", c.last_confirmed_at) : c.listed_at ? days("mk_listed", c.listed_at) : ""; }
function villageText(v){ return typeof v === "string" && v ? jcVillageName(cfg, v) : ""; }
/* the poster's home: its type once the server sends it; never a guessed "Villa" */
function homeLabel(h){
  if (!hObj(h) || h.number == null) return "";
  return HOME_TYPES.indexOf(h.type) >= 0 ? jcHomeLabel(h) : jcFmt(h.building ? "pt_home_b" : "pt_home", { n: h.number, b: h.building });
}
function myHomeText(){
  var h = state && state.me && state.me.home;
  return h ? [jcHomeLabel(h), jcVillageName(cfg, h.village)].filter(Boolean).join(" · ") : "";
}
function photoHtml(path, size, cls, opt){ return jcPetPhotoHtml({ photo_path: path || null }, size, cls, opt); }
/* the number as the server takes it: international, and never +971 0… (MK-a review) */
function mkPhone(v){ var p = jcWaPhone(latin(v)); return p && !/^\+9710/.test(p) ? p : null; }
/* Arabic-Indic and Persian digits typed on an Arabic keyboard → 0–9 (review L4) */
function latin(v){ return String(v || "").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function(c){ return String(c.charCodeAt(0) & 15); }); }
function newId(){
  try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch(e){}
  var b = new Uint8Array(16); crypto.getRandomValues(b);
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  var h = Array.prototype.map.call(b, function(x){ return (x + 256).toString(16).slice(1); }).join("");
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
}

/* every write: one at a time; mkBusy always comes back down. kind: for a write with no form or listing open */
function mkWrite(b, call, done, fail, kind){
  if (mkBusy) return;
  mkBusy = true; if (b) b.disabled = true;
  var view = current;
  Promise.resolve().then(call).then(function(d){
    mkBusy = false;
    if (current !== view) return;
    return done(d);
  }).catch(function(e){
    mkBusy = false; if (b) b.disabled = false;
    if (current !== view) return;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "MODULE_OFF") return goOff(kind || (form || listing || {}).kind);
    if (fail && fail(code) === true) return;
    mkMsg(code);
  });
}

/* ---------- data ---------- */
function loadList(kind, then){
  var x = LS[kind], seq = ++x.seq;
  x.loading = true; x.err = null;
  rpc("jc_market_list", { p_kind: kind, p_mine: false }).then(function(d){
    if (seq !== x.seq) return;
    x.loading = false;
    x.items = Array.isArray(d) ? d.filter(isCard).filter(function(c){ return (c.kind === "borrow") === (kind === "borrow"); }) : [];
    if (current !== "list" || tab !== kind) return;
    show("list");
    if (then) then();
  }, function(e){
    if (seq !== x.seq) return;
    x.loading = false;
    if (e.code === "MODULE_OFF") return goOff(kind);
    x.err = e.code || "UNKNOWN";
    if (current === "list" && tab === kind) show("list");
  });
}
function loadMine(then){
  var seq = ++mineSeq;
  mineLoading = true; mineErr = null;
  /* both reads, then one draw (review M1: a late "for you" redraw wiped the message). An unreadable "for you" read
     leaves the cards out, never the list. */
  var cards = rpc("jc_market_for_me").then(function(d){ return hObj(d) ? d : null; }, function(){ return null; });
  Promise.all([rpc("jc_market_list", { p_kind: mkOn() ? "sell" : "borrow", p_mine: true }), cards]).then(function(r){
    if (seq !== mineSeq) return;
    mineLoading = false;
    mine = Array.isArray(r[0]) ? r[0].filter(isCard) : [];
    forMe = r[1] || {};
    if (current !== "list" || tab !== "mine") return;
    show("list");
    if (then) then();
  }, function(e){
    if (seq !== mineSeq) return;
    mineLoading = false;
    if (e.code === "MODULE_OFF") return goOff("mine");
    mineErr = e.code || "UNKNOWN";
    if (current === "list" && tab === "mine") show("list");
  });
}
function loadListing(id, then){
  var seq = ++listingSeq;
  listingId = id; listingErr = null;
  rpc("jc_market_get", { p_id: id }).then(function(d){
    if (seq !== listingSeq) return;
    if (!isCard(d)) { listingErr = "UNKNOWN"; if (current === "listing") draw(); return; }
    listing = d;
    if (current !== "listing") return;
    sheet = null; report = null; bAct = null;
    /* a bare ?listing= link to a Borrow item: the page is Borrow's (name, bar, Back) — code review L4 */
    if (d.kind === "borrow" && bOn() && tab !== "borrow" && tab !== "mine") { tab = "borrow"; setUrl(listingQuery(d.id)); paint(); }
    draw();
    if (then) then();
  }, function(e){
    if (seq !== listingSeq) return;
    var code = e.code || "UNKNOWN";
    if (code === "MODULE_OFF") return goOff(listing ? listing.kind : mineKind(id));
    if (current !== "listing") return;
    if (code === "NOT_FOUND") return backToList("NOT_FOUND");
    listingErr = code;
    draw();
  });
}
function openListing(id){
  listing = null; listingErr = null; sheet = null; report = null; bAct = null;
  setUrl(listingQuery(id));
  show("listing");
  loadListing(id);
}
/* back to the list, re-read; a message waits for the list to land, or the redraw would wipe it */
function backToList(code, okText){
  listing = null; sheet = null; report = null; bAct = null; listingSeq++; LISTING = null;
  if (tab === "reports" || tabs().indexOf(tab) < 0) tab = homeTab();   /* a listing is never opened from Reports */
  setUrl(listUrl());
  var then = code || okText ? function(){ if (code) mkMsg(code); else showOk(okText); } : null;
  listsReset(); mine = null; forMe = null; mineErr = null;
  if (tab === "mine") loadMine(then); else loadList(tab, then);  /* first: show() then sees a load in flight (review L1) */
  show("list");
}
function draw(){ var r = jcFocusKeep(); jcHelp(helpKey()); VIEWS[current](); r(); jcPetPhotoFill(); }   /* a tab, a loaded listing's kind */
/* HLF: this screen's Help section, for the ? and the footer Help link (a listing's kind is known once it has loaded) */
function helpKey(){
  if (current === "edit") return "mkpost";
  if (current === "listing") return (listing ? listing.kind === "borrow" : tab === "borrow") ? "borrow" : "marketplace";
  if (current === "list") return ({ sell: "marketplace", borrow: "borrow", mine: "mkmine", reports: "mkgroup" })[tab] || null;   /* Reports (admins): For organizers */
  if (current === "group") return "mkgroup";             /* Reports → the classifieds WhatsApp group (admins) */
  return null;
}
function show(name){
  current = name;
  var back = null;
  if (name === "listing") back = function(){ if (!mkBusy) backToList(); };
  if (name === "group") back = function(){ if (!mkBusy) show("list"); };
  if (name === "edit") back = function(){ if (mkBusy) return; var id = form && !form.isNew && form.id; form = null; if (id && listing) show("listing"); else show("list"); };
  jcBack(back, "back");
  jcHelp(helpKey());                       /* HLF: the ? and the footer Help go to this screen's section */
  var refocus = jcFocusKeep();
  VIEWS[name]();
  refocus();
  jcPetPhotoFill();
}

/* ---------- views ---------- */
/* one listing per row (the shared photo card, .wide); the whole row opens the listing */
function card(c, owner){
  return jcCardHtml({ liAttrs: 'data-listing="' + esc(c.id) + '"', btnAttrs: 'data-open="' + esc(c.id) + '"',
    photoHtml: photoHtml(c.photo, 34, "tile"), name: c.title, linesHtml: [
      leadHtml(c, owner) && '<span class="head">' + leadHtml(c, owner) + '</span>',
      jcMetaHtml([catText(c.category), villageText(c.village)].filter(Boolean).join(" · "), "kind"),
      owner ? stateLineHtml(c) : jcMetaHtml(freshText(c), "fresh") ] });
}
/* under the name, on a row and on the listing's page: the price in bold, or a label (Free; Borrow's status) */
function leadHtml(c, owner){
  if (c.kind === "borrow") return bLabelHtml(c, owner);
  return c.kind === "sale" && typeof c.price === "number" ? '<span class="price">' + esc(priceText(c)) + '</span>' : labelHtml(priceText(c), "good");
}
function labelHtml(text, cls){ return '<span class="chip' + (cls ? " " + cls : "") + '">' + esc(text) + '</span>'; }
/* who to message, then the button, in one box; the link is set as an attribute by the page */
function contactHtml(l, text){
  return jcWaChatHref(l.contact) ? '<div class="panel" id="mkContactBox"><p id="mkContact">' + esc(text) + '</p>' +
    '<div class="row"><a class="btn" id="mkWa" target="_blank" rel="noopener noreferrer">' + esc(jcT("mk_wa")) + '</a></div></div>' : '';
}
/* Mine: where my listing stands */
function stateLineHtml(c){
  if (c.kind === "borrow" && (!c.state || c.state === "open")) return bStateLineHtml(c);
  if (c.state && c.state !== "open") return jcMetaHtml(jcT("mk_st_" + (["sold", "given", "closed", "expired", "removed"].indexOf(c.state) >= 0 ? c.state : "closed")), "state");
  if (c.expires_at && Date.parse(c.expires_at) <= Date.now()) return jcMetaHtml(jcT("mk_st_expired"), "state");
  if (c.hidden === true) return jcMetaHtml(jcT("mk_st_hidden"), "state seenout");
  if (c.checkin_lapsed === true) return jcMetaHtml(jcT("mk_st_lapsed"), "state seenout");
  return jcMetaHtml(freshText(c), "fresh");
}
function typeOk(c){ return tab === "borrow" || typeF === "all" || c.kind === typeF; }

var VIEWS = {
  off: function(){
    jcSectionOff(offKey, "mkOff", cfg, state && state.me, paint);
  },

  list: function(){
    var html = jcModHead(areaKey(), jcModTitle(areaKey())) + (tab === "sell" || tab === "borrow" ? jcIntroHtml(areaKey()) : "") +
      jcTabsHtml("mktab-", tabs(), tab, function(t){ return jcT("mk_tab_" + t); }, jcModName(areaKey()), "mkBody") + msgBox();
    function wireTabs(){
      jcTabsWire("mktab-", tabs(), function(t){
        if (mkBusy) return;
        if (t === "reports" && tab !== "reports") rqReset();
        tab = t; relist = null; rq.act = null; setUrl(listUrl()); paint(); show("list");
      });
    }
    function panel(body){ return html + '<div ' + jcTabPanel("mktab-", tab, "mkBody") + '>' + body + '</div>'; }
    if (tab === "reports") {
      el("view").innerHTML = panel(reportsHtml());
      wireTabs();
      return wireReports();
    }
    var err = tab === "mine" ? mineErr : LS[tab].err;
    if (tab !== "mine" && !hasHome()) {
      el("view").innerHTML = panel(jcNoHomeHtml("mkNoHome", "mk_no_home"));
      return wireTabs();
    }
    if (err) {
      el("view").innerHTML = panel('<div class="row"><button class="btn ghost" type="button" id="mkRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>');
      mkMsg(err); wireTabs();
      return on("mkRetry", function(){ if (tab === "mine") loadMine(); else loadList(tab); show("list"); });
    }
    var data = tab === "mine" ? mine : LS[tab].items;
    if (!data) {
      el("view").innerHTML = panel('<p class="help" role="status">' + esc(jcT("working")) + '</p>');
      wireTabs();
      if (tab === "mine" ? !mineLoading : !LS[tab].loading) { if (tab === "mine") loadMine(); else loadList(tab); }
      return;
    }
    if (tab !== "mine" && listTab !== tab) { listTab = tab; catF = "all"; mkQ = ""; typeF = "all"; }   /* each list its own filters */
    el("view").innerHTML = panel(tab === "mine" ? mineHtml() : sellHtml());
    wireTabs();
    each("[data-open]", function(b){ openListing(b.dataset.open); });
    on("mkPost", function(){ startPost(tab === "borrow" ? "borrow" : "sale"); });
    on("mkPostB", function(){ startPost("borrow"); });
    if (tab === "mine") return wireMine();
    each("[data-type]", function(b){ if (["all", "sale", "free"].indexOf(b.dataset.type) < 0) return; typeF = b.dataset.type; show("list"); });
    jcChipsWire("mkCats", "mkCat-", function(k){ if (k !== "all" && CATS.indexOf(k) < 0) return; catF = k; show("list"); });
    var sb = el("mkSearch");
    if (sb) sb.addEventListener("input", function(){
      mkQ = sb.value;                                    /* only the list redraws: the box keeps focus */
      el("mkListBox").innerHTML = sellListHtml();   /* the open tab's list (sell or borrow) */
      each("#mkListBox [data-open]", function(b){ openListing(b.dataset.open); });
      jcPetPhotoFill();
    });
  },

  listing: function(){
    /* LSI: no home yet (somebody who has just joined): claim it, then back to this listing (jcSafeNext) */
    if (listingErr === "NO_HOME") {
      el("view").innerHTML = jcEmptyHtml("mkNoHome", "mk_no_home", { b: "home_claim", btn: { id: "mkNoHomeClaim",
        href: "../home/?next=" + encodeURIComponent("../marketplace/?listing=" + String(listingId).toLowerCase()) } });
      return;
    }
    if (listingErr) {
      el("view").innerHTML = msgBox() + '<div class="row"><button class="btn ghost" type="button" id="mkGetRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
      mkMsg(listingErr);
      return on("mkGetRetry", function(){ if (listingId) { listingErr = null; loadListing(listingId); draw(); } });
    }
    if (!listing) { el("view").innerHTML = msgBox() + '<p class="help" role="status">' + esc(jcT("working")) + '</p>'; return; }
    var l = listing, own = l.mine === true, open = !l.state || l.state === "open", lend = l.kind === "borrow";
    var photos = Array.isArray(l.photos) ? l.photos.filter(function(p){ return typeof p === "string" && p; }) : [];
    var h = jcHeroHtml({ photoHtml: photoHtml(photos[0] || l.photo, 34, "tile", photos.length ? { view: photos } : null), name: l.title,
      chipsHtml: leadHtml(l) + (own && !open ? labelHtml(jcT("mk_st_" + l.state)) : '') });
    h += msgBox();
    var b = '';
    if (l.description) b += '<p class="desc" dir="auto" id="mkDesc">' + esc(l.description) + '</p>';
    var from = [homeLabel(l.home), villageText(l.village || (hObj(l.home) && l.home.village))].filter(Boolean).join(" · ");
    var facts = [[jcT("mk_f_category"), catText(l.category)]];
    if (from) facts.push([jcT("mk_f_from"), from]);
    if (freshText(l) && l.off_board !== true) facts.push([jcT("mk_f_listed"), freshText(l)]);
    b += jcFactsHtml(facts, "mkFacts");
    if (own) b += lend ? bOwnerHtml(l) : ownerHtml(l) + (shareOn(l) ? shareHtml(l) : '');
    else if (lend) b += bVisitorHtml(l) + (l.off_board === true ? '' : reportHtml(l));   /* NTF-b2: off the board, a report is refused */
    else {
      /* D6 (positive copy): who to message, then the button. The link is set as an attribute below. */
      var home = homeLabel(l.home);
      b += contactHtml(l, jcFmt(l.kind === "free" ? "mk_contact_free" : "mk_contact", { h: home || jcT("mk_f_from") })) + reportHtml(l);
    }
    el("view").innerHTML = h + '<div id="mkPage" class="jcstack">' + b + '</div>';
    var wa = el("mkWa");
    if (wa) wa.setAttribute("href", jcWaChatHref(l.contact, jcFmt("mk_wa_text", { t: l.title })));
    if (shareOn(l)) { wireShare(l); wgLoad(); }
    wireListing();
    if (lend) wireBorrowListing(l);
  },

  group: function(){ groupView(); }       /* MK-WA-b: Reports → Classifieds WhatsApp group (moderation.js) */
};

/* MK-WA-b: the poster shares their own open For Sale / Free listing — the shared WhatsApp share block (blocks.js), as a
   missing pet's on Pets. Never on Borrow, someone else's listing, or one neighbours can't open (ended, expired, hidden,
   waiting for the check-in): the link in the message would lead nowhere. The message carries the title, the price and
   the listing's Commons page, never the poster's number. */
function shareOn(l){
  return mkOn() && l.mine === true && (!l.state || l.state === "open") && l.hidden !== true && l.checkin_lapsed !== true &&
    !(l.expires_at && Date.parse(l.expires_at) <= Date.now()) &&
    (l.kind === "free" || (l.kind === "sale" && typeof l.price === "number"));
}
function shareText(l){
  var u = location.origin + location.pathname + "?listing=" + encodeURIComponent(l.id);
  return l.kind === "sale" ? jcFmt("mk_wg_text_sale", { t: l.title, p: money(l.price), u: u }) : jcFmt("mk_wg_text_free", { t: l.title, u: u });
}
function wgShare(l){
  return { id: "mkS", text: shareText(l), group: wg.state === "ok" && jcWaGroupOk(wg.link) ? wg.link : null,
           groupKey: "mk_wg_group", anyKey: "pt_wa_any", groupHelpKey: "pt_wa_group_help" };
}
function shareBodyHtml(l){ return '<h2 class="group" id="mkShareHead">' + esc(jcT("pt_share")) + '</h2>' + jcWaShareHtml(wgShare(l)); }
function shareHtml(l){ return '<section class="jcstack" id="mkShare" aria-labelledby="mkShareHead">' + shareBodyHtml(l) + '</section>'; }
function wireShare(l){ jcWaShareWire(wgShare(l), function(){ showOk(jcT("pt_wa_copied")); }, function(){ say("err", jcT("pt_wa_copy_failed")); }); }
/* the group link arrived: the share block alone is drawn again */
function drawShare(l){ el("mkShare").innerHTML = shareBodyHtml(l); wireShare(l); }

/* the open list tab: Buy & Sell (type pills) or Borrow (MK-d: no type, Available / Lent on each card) */
function sellHtml(){
  var items = LS[tab].items, lend = tab === "borrow";
  var typed = items.filter(typeOk);
  /* category chips: only categories with a listing (of the chosen type); "All" first, by default (C1) */
  var used = CATS.filter(function(k){ return typed.some(function(c){ return c.category === k; }); });
  if (catF !== "all" && used.indexOf(catF) < 0) catF = "all";
  /* FRM-a: nothing listed → the Post button sits under the empty line instead (sellListHtml), never twice */
  return (items.length ? '<div class="row"><button class="btn" type="button" id="mkPost">' + esc(jcT(lend ? "mk_b_post" : "mk_post")) + '</button></div>' : '') +
    (items.length && !lend ? jcPillsHtml({ id: "mkType", legend: jcT("mk_type"), pressed: typeF, attr: "data-type", idPrefix: "mkType-",
      items: ["all", "sale", "free"].map(function(k){ return { value: k, text: jcT("mk_type_" + k) }; }) }) : '') +
    (used.length ? jcChipsHtml({ id: "mkCats", prefix: "mkCat-", label: jcT("mk_cats_label"), legend: true, current: catF,
      items: [{ key: "all", text: jcT("mk_cat_all") }].concat(used.map(function(k){
        return { key: k, text: catText(k), n: typed.filter(function(c){ return c.category === k; }).length };
      })) }) : '') +
    (items.length ? jcSearchHtml({ id: "mkSearch", placeholder: jcT("mk_search"), value: mkQ }) : '') +
    '<div id="mkListBox">' + sellListHtml() + '</div>';
}
function sellListHtml(){
  var items = LS[tab].items;
  var shown = items.filter(function(c){ return typeOk(c) && (catF === "all" || c.category === catF); });
  var found = shown.filter(function(c){ return jcMatches(mkQ, [c.title]); });
  if (found.length) return '<ul class="ptgrid wide" id="mkList">' + found.map(function(c){ return card(c, false); }).join("") + '</ul>';
  /* FRM-a: nothing listed at all → what the tab is for + its Post button under it (#mkPost, moved here from the top) */
  if (!items.length) return jcEmptyHtml("mkList", tab === "borrow" ? "frm_mk_borrow" : "frm_mk_sell",
                                        { b: tab === "borrow" ? "mk_b_post" : "mk_post", btn: { id: "mkPost" }, attrs: ' role="status"' });
  return '<p class="help" id="mkList" role="status">' + esc(mkQ.trim() && shown.length ? jcFmt("mk_no_match", { q: mkQ.trim() })
                                                       : jcT("mk_none_filter")) + '</p>';
}

/* Mine: the "needs a look" cards (D9, A2) on top, then my listings, then Post */
function mineHtml(){
  var f = hObj(forMe) && hObj(forMe.sell) ? forMe.sell : { checkin: [], ended: [] };
  var ci = (Array.isArray(f.checkin) ? f.checkin : []).filter(function(x){ return hObj(x) && typeof x.listing === "string" && UUID.test(x.listing); });
  var en = (Array.isArray(f.ended) ? f.ended : []).filter(function(x){ return hObj(x) && typeof x.listing === "string" && UUID.test(x.listing); });
  var cards = (mkOn() ? ci.map(checkinHtml).concat(en.map(endedHtml)) : []).concat(bOn() ? bCardsHtml() : []);
  return (cards.length ? '<h2 class="group" id="mkCardsHead">' + esc(jcT("mk_mine_cards")) + '</h2><div class="jcstack" id="mkCards">' + cards.join("") + '</div>' : '') +
    (bOn() && hasHome() ? bMineHtml() : '') +   /* FRM-a: no home → the Claim My Home screen only, no new button */
    (mine.length ? '<h2 class="group">' + esc(jcT("mk_mine_list")) + '</h2><ul class="ptgrid wide" id="mkMine">' + mine.map(function(c){ return card(c, true); }).join("") + '</ul>'
                 /* FRM-a: names the Post button below; no home → the Claim My Home screen below says the first step */
                 : hasHome() ? jcEmptyHtml("mkMine", "frm_mk_mine", { b: mkOn() ? "mk_post" : "mk_b_post" }) : '') +
    (hasHome() ? '<div class="row">' + (mkOn() ? '<button class="btn" type="button" id="mkPost">' + esc(jcT("mk_post")) + '</button>' : '') +
                   (bOn() ? '<button class="btn' + (mkOn() ? ' ghost' : '') + '" type="button" id="mkPostB">' + esc(jcT("mk_b_post")) + '</button>' : '') + '</div>'
               : jcNoHomeHtml("mkNoHome", "mk_no_home"));
}
function checkinHtml(x){
  var free = x.kind === "free";
  return '<div class="notice warn" id="mkCheck-' + esc(x.listing) + '"><b dir="auto">' + esc(jcFmt(free ? "mk_checkin_free" : "mk_checkin_sale", { t: x.title })) + '</b>' +
    (x.lapsed === true ? '<p class="help" id="mkLapsed-' + esc(x.listing) + '">' + esc(jcT("mk_checkin_lapsed")) + '</p>' : '') +
    '<div class="acts"><button class="btn" type="button" data-still="' + esc(x.listing) + '"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_still")) + '</button>' +
    '<button class="btn ghost" type="button" data-close="' + esc(x.listing) + '" data-outcome="' + (free ? "given" : "sold") + '"' + (mkBusy ? ' disabled' : '') + '>' +
    esc(jcT(free ? "mk_mark_given" : "mk_mark_sold")) + '</button></div></div>';
}
function endedHtml(x){
  var r = relist && relist.id === x.listing;
  return '<div class="notice warn" id="mkEnded-' + esc(x.listing) + '"><b dir="auto">' + esc(jcFmt("mk_ended", { t: x.title })) + '</b>' +
    '<p class="help">' + esc(jcT("mk_ended_help")) + '</p>' +
    (r ? '<label>' + esc(jcT("mk_relist_number")) + '<input type="tel" id="mkRelistNumber" autocomplete="tel" dir="ltr" maxlength="24"></label>' +
         '<p class="help" id="mkRelistWho">' + esc(jcFmt("mk_number_disclosure", { c: jcCommunityName(cfg, state.me.community) })) + '</p>' +
         '<div class="acts"><button class="btn" type="button" id="mkRelistGo"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_relist_go")) + '</button>' +
         '<button class="btn ghost" type="button" id="mkRelistKeep">' + esc(jcT("ct_cancel")) + '</button></div>'
       : '<div class="acts"><button class="btn" type="button" data-relist="' + esc(x.listing) + '"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_relist")) + '</button>' +
         '<button class="btn ghost" type="button" data-dismiss="' + esc(x.listing) + '"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_dismiss")) + '</button></div>') +
    '</div>';
}
function cardTitle(id){
  var f = hObj(forMe) && hObj(forMe.sell) ? forMe.sell : {}, all = [].concat(Array.isArray(f.checkin) ? f.checkin : [], Array.isArray(f.ended) ? f.ended : [], bCardItems());
  var x = all.filter(function(y){ return hObj(y) && y.listing === id; })[0];
  return x ? x.title : "";
}
function afterMine(okText){
  mine = null; forMe = null; listsReset(); relist = null;
  if (tab !== "mine") return showOk(okText);           /* switched tabs while it was sent: still said (review L2) */
  loadMine(function(){ showOk(okText); }); show("list");
}
function wireMine(){
  each("[data-still]", function(b){
    var id = b.dataset.still, t = cardTitle(id);
    mkWrite(b, function(){ return rpc("jc_market_still", { p_id: id }); }, function(){ afterMine(jcFmt("mk_still_done", { t: t })); });
  });
  each("[data-close]", function(b){
    var id = b.dataset.close, oc = b.dataset.outcome, t = cardTitle(id);
    if (["sold", "given"].indexOf(oc) < 0) return;
    if (!window.confirm(jcFmt("mk_close_q_" + oc, { t: t }))) return;
    mkWrite(b, function(){ return rpc("jc_market_close", { p_id: id, p_outcome: oc }); }, function(){ afterMine(jcFmt("mk_closed_done", { t: t })); });
  });
  each("[data-relist]", function(b){
    if (mkBusy) return;
    relist = { id: b.dataset.relist, number: "" }; draw();
    var n = el("mkRelistNumber"); if (n) n.focus();
  });
  var rn = el("mkRelistNumber");
  if (rn) { rn.value = relist.number; rn.addEventListener("input", function(){ relist.number = rn.value; }); }
  on("mkRelistKeep", function(){ var id = relist && relist.id; relist = null; draw(); var b = document.querySelector('[data-relist="' + id + '"]'); if (b) b.focus(); });
  on("mkRelistGo", function(){
    var r = relist, raw = (el("mkRelistNumber").value || "").trim(), t = cardTitle(r.id);
    if (!raw) { mkMsg("NUMBER_REQUIRED"); el("mkRelistNumber").focus(); return; }
    var num = mkPhone(raw);
    if (!num) { mkMsg("BAD_NUMBER"); el("mkRelistNumber").focus(); return; }
    mkWrite(el("mkRelistGo"), function(){ return rpc("jc_market_relist", { p_id: r.id, p_contact: num }); },
      function(){ afterMine(jcFmt("mk_relisted", { t: t })); });
  });
  each("[data-dismiss]", function(b){
    var id = b.dataset.dismiss;
    mkWrite(b, function(){ return rpc("jc_market_ended_dismiss", { p_id: id }); }, function(){ afterMine(jcT("mk_dismissed")); });
  });
  wireBorrowMine();
}

/* the poster's panel on their own listing: Edit, Mark Sold (Given) / Mark Closed — never Report */
function ownerHtml(l){
  var open = !l.state || l.state === "open";
  if (!open) return '';
  var free = l.kind === "free";
  return '<h2 class="group">' + esc(jcT("mk_yours")) + '</h2><div class="acts" id="mkOwner">' +
    (l.checkin_due === true ? '<button class="btn" type="button" id="mkStill"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_still")) + '</button>' : '') +
    '<button class="btn ghost" type="button" id="mkEdit">' + esc(jcT("mk_edit")) + '</button>' +
    '<button class="btn ghost" type="button" id="mkMark" data-outcome="' + (free ? "given" : "sold") + '"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT(free ? "mk_mark_given" : "mk_mark_sold")) + '</button>' +
    '<button class="btn ghost danger" type="button" id="mkMarkClosed"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_mark_closed")) + '</button></div>';
}
function reportHtml(l){
  if (l.reported_by_me === true) return '<p class="help" id="mkReported">' + esc(jcT("mk_reported_already")) + '</p>';
  if (sheet !== "report") return '<div class="acts"><button class="btn quiet" type="button" id="mkReport">' + esc(jcT("mk_report")) + '</button></div>';
  var r = report || { reason: null, note: "" };
  return '<div class="panel" id="mkReportForm"><b>' + esc(jcT("mk_report")) + '</b>' +
    jcPillsHtml({ id: "mkReason", legend: jcT("mk_report_reason"), pressed: r.reason, attr: "data-reason", idPrefix: "mkReason-",
      items: REASONS.map(function(k){ return { value: k, text: jcT("mk_rr_" + k) }; }) }) +
    '<label>' + esc(jcT("mk_report_note")) + '<textarea id="mkReportNote" maxlength="280" dir="auto"></textarea></label>' +
    '<p class="help" id="mkReportHint">' + esc(jcT("mk_report_hint")) + '</p>' +
    '<p class="help" id="mkReportWho">' + esc(jcT("mk_report_who")) + '</p>' +
    '<div class="acts"><button class="btn" type="button" id="mkReportGo"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_report_go")) + '</button>' +
    '<button class="btn ghost" type="button" id="mkReportKeep">' + esc(jcT("ct_cancel")) + '</button></div></div>';
}
function wireListing(){
  var l = listing;
  on("mkEdit", function(){
    form = { id: l.id, isNew: false, kind: l.kind, category: l.category, title: l.title, description: l.description || "",
             price: l.price != null ? String(l.price) : "", number: typeof l.contact === "string" ? l.contact : "",
             photos: Array.isArray(l.photos) ? l.photos.slice() : [], added: [], shrinking: null };
    show("edit");
  });
  function closeAs(oc, b){
    if (!window.confirm(jcFmt("mk_close_q_" + oc + (l.kind === "borrow" ? "_b" : ""), { t: l.title }))) return;
    mkWrite(b, function(){ return rpc("jc_market_close", { p_id: l.id, p_outcome: oc }); }, function(){
      tab = "mine"; backToList(null, jcFmt("mk_closed_done", { t: l.title }));
    });
  }
  on("mkMark", function(){ var b = el("mkMark"), oc = b.dataset.outcome; if (oc === "sold" || oc === "given") closeAs(oc, b); });
  on("mkMarkClosed", function(){ closeAs("closed", el("mkMarkClosed")); });
  on("mkStill", function(){
    mkWrite(el("mkStill"), function(){ return rpc("jc_market_still", { p_id: l.id }); }, function(){
      loadListing(l.id, function(){ showOk(jcFmt("mk_still_done", { t: l.title })); });
    });
  });
  on("mkReport", function(){ sheet = "report"; report = { reason: null, note: "" }; draw(); var f = el("mkReason-banned"); if (f) f.focus(); });
  on("mkReportKeep", function(){ sheet = null; report = null; draw(); var b = el("mkReport"); if (b) b.focus(); });
  var rn = el("mkReportNote");
  if (rn) { rn.value = report.note; rn.addEventListener("input", function(){ report.note = rn.value; }); }
  each("[data-reason]", function(b){
    if (REASONS.indexOf(b.dataset.reason) < 0) return;
    report.reason = b.dataset.reason;
    Array.prototype.forEach.call(document.querySelectorAll("[data-reason]"), function(x){ x.setAttribute("aria-pressed", String(x === b)); });
  });
  on("mkReportGo", function(){
    var r = report;
    if (!r.reason) return mkMsg("REASON_EMPTY");
    var note = (r.note || "").trim();
    mkWrite(el("mkReportGo"), function(){ return rpc("jc_market_report", { p_id: l.id, p_reason: r.reason, p_note: note || null }); }, function(){
      sheet = null; report = null; l.reported_by_me = true; draw(); showOk(jcT("mk_reported"));
    }, function(code){ if (code === "NOT_FOUND") { backToList("NOT_FOUND"); return true; } return false; });
  });
}

/* ---------- post / edit ---------- */
function startPost(kind){
  if (!hasHome()) return mkMsg("NO_HOME");
  form = { id: newId(), isNew: true, kind: kind === "borrow" ? "borrow" : "sale", category: null, title: "", description: "", price: "", number: "", photos: [], added: [], shrinking: null };
  show("edit");
}
/* listing photos: the server picks the path (jc_market_photo_begin), the poster uploads, the server checks and adds it */
/* the categories a kind can use (C1: never Vehicles / Building for Borrow; the server says so too) */
function catsFor(kind){ return kind === "borrow" ? CATS.filter(function(k){ return k !== "vehicles" && k !== "building"; }) : CATS; }
function mkPhotoUpload(id, dataUrl){
  return rpc("jc_market_photo_begin", { p_id: id, p_ext: "jpg" }).then(function(b){
    if (!hObj(b) || typeof b.path !== "string") throw jcErr("UNKNOWN");
    var bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), buf = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return jcDb.storage.from("pet-photos").upload(b.path, buf.buffer, { contentType: "image/jpeg", upsert: false }).then(function(r){
      if (!r || r.error) throw jcErr("PHOTO_UPLOAD_FAILED");
      return rpc("jc_market_photo_commit", { p_id: id, p_path: b.path });
    });
  });
}
VIEWS.edit = function(){
  if (!form) return show("list");
  var f = form, n = f.photos.length + f.added.length, sale = f.kind === "sale", lend = f.kind === "borrow";
  var comm = jcCommunityName(cfg, state && state.me && state.me.community);
  /* MK-d: a new item can be any kind whose switch is on; a saved one keeps its area (Borrow never turns into Buy & Sell) */
  var kinds = (f.isNew ? (mkOn() ? ["sale", "free"] : []).concat(bOn() ? ["borrow"] : []) : lend ? [] : ["sale", "free"]);
  el("view").innerHTML = '<h1 dir="auto">' + esc(f.isNew ? jcT(lend ? "mk_b_post" : "mk_post") : jcFmt("mk_edit_title", { t: f.title || "" })) + '</h1>' + msgBox() +
    '<form class="panel" id="mkForm" novalidate>' +
    (kinds.length > 1 ? jcPillsHtml({ id: "mkKind", legend: jcT("mk_kind"), pressed: f.kind, attr: "data-kind", idPrefix: "mkKind-",
      items: kinds.map(function(k){ return { value: k, text: jcT("mk_kind_" + k) }; }) }) : '') +
    /* 12 categories: a tap-to-pick grid (too many for one row of pills), one tap (C1); Borrow: no Vehicles / Building */
    '<fieldset id="mkCatBox"><legend>' + esc(jcT("mk_category")) + '</legend><div class="opts mkcats" id="mkCatPick">' + catsFor(f.kind).map(function(k){
      return '<button type="button" id="mkCatPick-' + k + '" data-cat="' + k + '" aria-pressed="' + (f.category === k) + '">' + esc(catText(k)) +
        (CAT_HELP.indexOf(k) >= 0 ? '<small>' + esc(jcT("mk_cat_help_" + k)) + '</small>' : '') + '</button>';
    }).join("") + '</div></fieldset>' +
    '<label>' + esc(jcT("mk_title")) + '<input type="text" id="mkTitle" maxlength="60" dir="auto" autocomplete="off" required></label>' +
    (sale ? '<label id="mkPriceBox">' + esc(jcT("mk_price_in")) + '<input type="text" id="mkPrice" inputmode="numeric" maxlength="9" dir="ltr" autocomplete="off"></label>' : '') +
    '<label>' + esc(jcT("mk_desc")) + '<textarea id="mkDescIn" maxlength="500" dir="auto"></textarea></label>' +
    '<fieldset id="mkPhotoBox"><legend>' + esc(jcT("mk_photos")) + '</legend><div class="ptphotoedit mkphotos">' +
      f.photos.map(function(p, i){
        return '<div class="mkphoto">' + photoHtml(p, 44, "big") + '<button class="btn ghost danger" type="button" data-rmphoto="' + i + '"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_photo_remove")) + '</button></div>';
      }).join("") +
      f.added.map(function(u, i){
        return '<div class="mkphoto"><span class="ptph big has"><img alt="" src="' + esc(u) + '"></span><button class="btn ghost" type="button" data-dropphoto="' + i + '"' + (mkBusy ? ' disabled' : '') + '>' + esc(jcT("mk_photo_drop")) + '</button></div>';
      }).join("") +
      (n < 4 ? '<input type="file" id="mkPhotoIn" class="sr-only" accept="image/*"' + (mkBusy ? ' disabled' : '') + '>' +
               '<div class="row"><label class="btn ghost" id="mkPhotoPick" for="mkPhotoIn">' + esc(jcT("mk_photo_add")) + '</label></div>' : '') +
      '</div><p class="help" id="mkPhotoHelp" role="status">' + esc(f.shrinking ? jcT("working") : jcT("mk_photo_help")) + '</p>' +
      '<p class="help" id="mkPhotoRule">' + esc(jcT("leg_photo_rule")) + '</p></fieldset>' +
    '<label>' + esc(jcT("mk_number")) + '<input type="tel" id="mkNumber" autocomplete="tel" dir="ltr" maxlength="24" required aria-describedby="mkNumberWho"></label>' +
    '<p class="help" id="mkNumberWho">' + esc(jcFmt("mk_number_disclosure", { c: comm })) + '</p>' +
    '<p class="notice" id="mkBanned">' + esc(jcT("mk_banned")) + '</p>' +
    '<p class="help" id="mkShownWith">' + esc(jcFmt("mk_shown_with", { h: myHomeText() })) + '</p>' +
    (f.isNew ? '<p class="help" id="mkLife">' + esc(jcT(lend ? "mk_b_life" : "mk_life")) + '</p>' : '') +
    '<button class="btn" type="submit" id="mkSave"' + (mkBusy || f.shrinking ? ' disabled' : '') + '>' + esc(jcT(f.isNew ? "mk_post_go" : "mk_save_go")) + '</button></form>';
  /* values, not markup */
  el("mkTitle").value = f.title; el("mkDescIn").value = f.description; el("mkNumber").value = f.number;
  if (el("mkPrice")) el("mkPrice").value = f.price;
  el("mkTitle").addEventListener("input", function(){ f.title = el("mkTitle").value; });
  el("mkDescIn").addEventListener("input", function(){ f.description = el("mkDescIn").value; });
  el("mkNumber").addEventListener("input", function(){ f.number = el("mkNumber").value; });
  if (el("mkPrice")) el("mkPrice").addEventListener("input", function(){ f.price = el("mkPrice").value; });
  each("[data-kind]", function(b){
    if (kinds.indexOf(b.dataset.kind) < 0) return;
    f.kind = b.dataset.kind;
    if (catsFor(f.kind).indexOf(f.category) < 0) f.category = null;
    draw(); var k = el("mkKind-" + f.kind); if (k) k.focus();
  });
  each("[data-cat]", function(b){
    if (catsFor(f.kind).indexOf(b.dataset.cat) < 0) return;
    f.category = b.dataset.cat;
    Array.prototype.forEach.call(document.querySelectorAll("[data-cat]"), function(x){ x.setAttribute("aria-pressed", String(x === b)); });
  });
  each("[data-dropphoto]", function(b){ if (mkBusy) return; f.added.splice(+b.dataset.dropphoto, 1); draw(); });
  each("[data-rmphoto]", function(b){
    var path = f.photos[+b.dataset.rmphoto];
    if (!path || !window.confirm(jcFmt("mk_photo_remove_q", { t: f.title }))) return;
    mkWrite(b, function(){ return rpc("jc_market_photo_remove", { p_path: path }); }, function(d){
      f.photos = isCard(d) && Array.isArray(d.photos) ? d.photos.slice() : f.photos.filter(function(p){ return p !== path; });
      if (listing && listing.id === f.id && isCard(d)) listing = d;
      draw();
    });
  });
  var pin = el("mkPhotoIn");
  if (pin) pin.addEventListener("change", function(){
    var file = pin.files && pin.files[0];
    if (!file || mkBusy) return;
    var my = ++shrinkSeq;
    f.shrinking = my;
    el("mkPhotoHelp").textContent = jcT("working");
    if (el("mkSave")) el("mkSave").disabled = true;
    jcPetPhotoShrink(file).then(function(url){
      if (f.shrinking !== my) return;
      f.shrinking = null;
      if (form !== f) return;
      if (f.photos.length + f.added.length < 4) f.added.push(url);
      if (current === "edit") { draw(); var p = el("mkPhotoIn") || el("mkSave"); if (p) p.focus(); }
    }, function(e){
      if (f.shrinking !== my) return;
      f.shrinking = null;
      if (form !== f || current !== "edit") return;
      draw();
      mkMsg(e.code || "PHOTO_UNREADABLE");
    });
  });
  el("mkForm").addEventListener("submit", function(e){
    e.preventDefault();
    if (f.shrinking) return;
    var title = f.title.replace(/\s+/g, " ").trim();
    if (!f.category || catsFor(f.kind).indexOf(f.category) < 0) { mkMsg("BAD_CATEGORY"); el("mkCatPick-" + CATS[0]).focus(); return; }
    if (title.length < 3 || title.length > 60) { mkMsg("BAD_TITLE"); el("mkTitle").focus(); return; }
    var price = null;
    if (f.kind === "sale") {
      var p = latin(f.price).replace(/[\s,\u066C]/g, "");
      price = /^[0-9]{1,7}$/.test(p) ? parseInt(p, 10) : NaN;
      if (!(price >= 1 && price <= 1000000)) { mkMsg("BAD_PRICE"); el("mkPrice").focus(); return; }
    }
    var raw = f.number.trim();
    if (!raw) { mkMsg("NUMBER_REQUIRED"); el("mkNumber").focus(); return; }       /* nothing is sent without it (A1) */
    var num = mkPhone(raw);
    if (!num) { mkMsg("BAD_NUMBER"); el("mkNumber").focus(); return; }
    var added = f.added.slice(), id = f.id, isNew = f.isNew;
    mkWrite(el("mkSave"), function(){
      return rpc("jc_market_save", { p_id: id, p_kind: f.kind, p_category: f.category, p_title: title,
                                     p_description: f.description.trim() || null, p_price: price, p_contact: num }).then(function(){
        /* the listing is saved either way: a photo that fails is said plainly, never loses the rest */
        var chain = Promise.resolve(), photoErr = null;
        added.forEach(function(u){
          chain = chain.then(function(){ if (!photoErr) return mkPhotoUpload(id, u).catch(function(e){ photoErr = (e && e.code) || "UNKNOWN"; }); });
        });
        return chain.then(function(){ return photoErr; });
      });
    }, function(photoErr){
      form = null; listsReset(); mine = null; forMe = null;
      listing = null; setUrl(listingQuery(id));
      show("listing");
      loadListing(id, function(){
        if (!photoErr) return showOk(jcFmt(isNew ? "mk_posted" : "mk_saved", { t: title }));
        say("err", jcFmt("mk_photo_failed", { t: title, why: jcErrTextFor("mk_err_", photoErr) }));
      });
    }, function(code){
      if (code === "NOT_FOUND" || code === "NOT_OPEN") { form = null; backToList(code); return true; }
      return false;
    });
  });
};

/* ---------- boot ---------- */
function paint(){
  jcFooter("../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  jcLockup(cfg, state && state.me && state.me.community);
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcModTitle(cfg || current === "off" ? areaKey() : "marketplace") + " — " + name;
  if (state && state.status === "member") jcTabBar("../", cfg || current === "off" ? areaKey() : "marketplace", cfg);
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcIsAr() ? "en" : "ar");
  paint();
  if (current) show(current);              /* drafts (form / report / relist) live in state, so they survive */
});

jcSetLang(jcLang());
paint();
jcPageState().then(function(s){
  state = s;
  var back = "../marketplace/" + (LISTING ? "?listing=" + LISTING.toLowerCase() : tab !== "sell" ? "?tab=" + tab : "");
  if (s.status === "signed_out") { location.replace("../account/?next=" + encodeURIComponent(back)); return; }
  if (s.status === "not_member") { location.replace("../account/?view=join&next=" + encodeURIComponent(back)); return; }
  return jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; }).then(function(c){
    cfg = c;
    paint();
    if (cfg && !moduleOn()) return goOff();   /* the kill switch: nothing asked of the server */
    jcHit("marketplace");
    if (LISTING) { current = "listing"; openListing(LISTING); return; }
    current = "list";
    if (tabs().indexOf(tab) < 0) { tab = homeTab(); setUrl(listUrl()); paint(); }   /* a tab whose switch is off, or Reports without the role */
    show("list");
  });
}, function(e){
  el("view").innerHTML = msgBox();
  mkMsg(e.code || "UNKNOWN");
});
