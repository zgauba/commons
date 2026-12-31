/* admin/places.js: Organizer Tools → Community → Places (CMP-d, docs/plans/CMP-d-contract.md): the lists, what residents
   reported, open places nobody has checked lately, and Show Homes. Adding and editing: place-form.js; a file: place-import.js.
   Server (CMP-a, CMP-c): jc_admin_places_list, _place_check, _places_still_open, _place_remove, _community_homes_set;
   community admins only. A court or pitch comes in the same list with court = its Bookings id; its id is null until
   somebody has reported it or set its status. The name and the pin of a court are Bookings' own.
   pl = { data: { places, checks, stale } | null, err, busy, tab, q, review, ed, imp }: ed is place-form.js's draft, imp the
   file being looked at (place-import.js). Opening Places starts it afresh. */
Object.assign(LOG_KEYS, { place_save: "y", place_import: "y", place_remove: "y", place_still_open: "y", homes_set: "y" });
var PL_TABS = ["check", "all", "nopin"];

function plMay(){ return has("community"); }
function plName(p){ return ar() && typeof p.name_ar === "string" && p.name_ar.trim() ? p.name_ar : p.name_en; }
function plKey(p){ return p.court ? "c-" + p.court : "p-" + p.id; }
function plList(){ return (pl && pl.data && pl.data.places) || []; }
function plFind(key){ return plList().filter(function(p){ return plKey(p) === key; })[0] || null; }
function plById(id){ return id ? plList().filter(function(p){ return p.id === id; })[0] || null : null; }
/* only what can be drawn: a place has a name and one of our groups */
function plRead(d){
  d = hObj(d) || {};
  function rows(k){ return (Array.isArray(d[k]) ? d[k] : []).filter(function(x){ return x; }); }
  return { places: rows("places").filter(function(p){ return hObj(p) && typeof p.name_en === "string" && jcPlaceGroup(p.group); }),
           checks: rows("checks").filter(hObj), stale: rows("stale") };
}
function plChecks(){
  return (pl && pl.data ? pl.data.checks : []).map(function(c){ return { c: c, p: plById(c.place) }; }).filter(function(x){ return x.p; });
}
function plStale(){ return (pl && pl.data ? pl.data.stale : []).map(plById).filter(Boolean); }
/* the open places nobody checked lately are one thing to do, however many they are */
function plCount(){ return plChecks().length + (plStale().length ? 1 : 0); }
function plCountText(){ var n = plCount(); return n === 1 ? jcT("adm_pl_n_check_1") : n ? jcFmt("adm_pl_n_check", { n: n }) : jcT("adm_row_places_d"); }

/* ---------- the row on the Community tab: its count arrives after the page, like the Requests row ---------- */
function plRow(){ return setRow("plOpen", jcT("adm_pl_open"), plCountText(), !!plCount()); }
function plButton(){
  var b = el("plOpen"), d = b && b.querySelector("small");
  if (!d) return;
  d.textContent = plCountText();
  b.classList.toggle("hot", !!plCount());
}
function plHomeLoad(){
  if (!plMay()) return;
  rpc("jc_admin_places_list").then(function(d){
    if (pl || !plMay()) return;                         /* Places was opened meanwhile, and asks for itself */
    pl = { data: plRead(d) };
    plButton();
  }, function(){});
}
function plOpen(){ pl = null; show("places"); }

/* ---------- loading and writing ---------- */
function plLoad(){
  var mine = pl;
  mine.err = null;
  return rpc("jc_admin_places_list").then(function(d){ if (pl === mine) mine.data = plRead(d); }, function(e){
    if (pl !== mine) return;
    if (e.code === "NOT_ADMIN") return fail(e);
    mine.data = null; mine.err = e.code || "UNKNOWN";
  });
}
/* after a write: the list as the server has it now, then the line that says what happened */
function plRefresh(text, cls){
  var mine = pl;
  mine.busy = true;
  if (current === "places") VIEWS.places();
  return plLoad().then(function(){
    if (pl !== mine) return;
    mine.busy = false;
    if (current !== "places") return;
    VIEWS.places();
    if (text) jcSay(cls || "ok", text);
  });
}
/* one call from the lists. ok(d): the line to say after it */
function plCall(name, args, ok){
  if (!pl || pl.busy) return;
  var mine = pl;
  mine.busy = true;
  VIEWS.places();
  rpc(name, args).then(function(d){ if (pl === mine) return plRefresh(ok(d)); }, function(e){
    if (pl !== mine) return;
    mine.busy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (e.code === "NOT_FOUND") return plRefresh(jcT("adm_pl_err_NOT_FOUND"), "err");   /* another admin was first */
    if (current !== "places") return;
    VIEWS.places();
    plErr(e);
  });
}
function plErrText(e){
  var f = e.code === "BAD_FIELDS" && hObj(e.detail) && typeof e.detail.details === "string" ? e.detail.details : null;
  if (f === "pin" || f === "ref") return jcT("adm_pl_err_" + f);
  if (f && jcOwn(PL_FIELDS, f)) return jcFmt("adm_ci_bad_field", { f: jcT(PL_FIELDS[f]) });
  return jcErrTextFor("adm_pl_err_", e.code);
}
function plErr(e){ jcSay("err", plErrText(e)); }
function plRemove(p){
  if (!p || pl.busy || !window.confirm(jcFmt("adm_pl_remove_q", { p: plName(p) }))) return;
  if (current !== "places") { pl.ed = null; show("places"); }
  plCall("jc_admin_place_remove", { p_id: p.id }, function(){ return jcFmt("adm_pl_removed", { p: plName(p) }); });
}

/* ---------- the pieces of a card ---------- */
function plPinHtml(p){ return jcPlacePinCopy(p.group, jcOwn(JC_PLACE_ICONS, p.kind) ? p.kind : "other", jcPlaceStatus(p.status)); }
function plStatusChip(p){
  var s = jcPlaceStatus(p.status);
  return '<span class="chip' + (s === "open" ? ' good' : s === "closed_now" ? ' warn' : '') + '" data-status="' + s + '">' + esc(jcPlaceStatusText(s)) + '</span>';
}
/* grouped: under its group's name, which is then not said again */
function plHeadHtml(p, grouped){
  return '<div class="plhead">' + plPinHtml(p) + '<div><b dir="auto">' + esc(plName(p)) + '</b><div class="meta">' +
    esc((grouped ? "" : jcPlaceGroupText(p.group) + " · ") + jcPlaceKindText(p.kind)) + '</div></div></div>' +
    '<div class="head">' + plStatusChip(p) + (jcHasPos(p) ? '' : '<span class="chip" data-nopin>' + esc(jcT("cm_no_pin")) + '</span>') + '</div>';
}
/* a small button on a card: what = which one (data-plb), arg = what it is about */
function plBtn(what, label, arg, danger){
  return '<button class="mini' + (danger ? ' danger' : '') + '" type="button" data-plb="' + what + '" data-arg="' + esc(arg) + '"' + (pl.busy ? ' disabled' : '') + '>' + esc(jcT(label)) + '</button>';
}
/* a place is edited here, a court in Bookings */
function plEditBtns(p){
  return p.court ? plBtn("status", "adm_pl_set_status", plKey(p)) + plBtn("bookings", "adm_pl_to_bookings", plKey(p)) : plBtn("edit", "adm_ci_edit", plKey(p));
}
function plRowHtml(p){
  return '<li data-pl="' + esc(plKey(p)) + '">' + plHeadHtml(p, true) + '<div class="acts">' + plEditBtns(p) + '</div></li>';
}
/* under each group's name, groups in the map's order, names A to Z */
function plGroupsHtml(list){
  return JC_PLACE_GROUPS.map(function(g){
    var own = list.filter(function(p){ return p.group === g.key; }).sort(function(a, b){ return plName(a).localeCompare(plName(b), jcLang()); });
    return own.length ? '<h2 class="group">' + esc(jcPlaceGroupText(g.key)) + '</h2><ul class="bklist" data-plgroup="' + g.key + '">' + own.map(plRowHtml).join("") + '</ul>' : '';
  }).join("");
}

/* ---------- To Check ---------- */
var PL_SAID = { temp_closed: "cm_said_closed", not_open: "cm_said_notopen", closed_good: "adm_pl_said_gone", never: "adm_pl_said_never", details: "adm_pl_said_details", pin: "adm_pl_said_pin" };
function plSaidText(c, p){
  var k = c.kind === "pin" && !jcHasPos(p) ? "adm_pl_said_drop" : PL_SAID[c.kind], n = c.homes || 1;
  return (n === 1 ? jcT(k + "_1") : jcFmt(k, { n: n })) + (jcIsDate(c.last) ? " · " + jcDayText(c.last, { weekday: undefined }).replace(/ /g, "\u00a0") : "");
}
function plCheckHtml(x, i){
  var p = x.p, k = x.c.kind, edit = p.court ? plBtn("bookings", "adm_pl_to_bookings", plKey(p)) : plBtn("edit", "adm_ci_edit", plKey(p));
  var acts = k === "temp_closed" ? plBtn("keep_closed", "adm_pl_keep_closed", i) + plBtn("reopen", "adm_pl_reopen", i) + edit
    : k === "not_open" ? plBtn("keep", "adm_pl_keep_unconfirmed", i) + plBtn("reopen", "adm_pl_mark_open", i) + edit
    : k === "pin" ? plBtn("use_pin", "adm_pl_use_pin", i) + plBtn("keep_pin", jcHasPos(p) ? "adm_pl_keep_pin" : "adm_pl_dismiss", i) + plBtn("both", jcHasPos(p) ? "adm_pl_both" : "adm_pl_see_spot", i) + (p.court ? edit : '')
    : k === "details" ? edit + plBtn("dismiss", "adm_pl_dismiss", i)
    : (p.court ? edit : plBtn("remove", "adm_pl_remove", plKey(p), true)) + plBtn("keep", "adm_pl_keep_it", i) + (p.court ? '' : edit);
  return '<li data-plcheck="' + esc(k) + '" data-pl="' + esc(plKey(p)) + '">' + plHeadHtml(p) + '<div data-said>' + esc(plSaidText(x.c, p)) + '</div>' +
    (typeof x.c.note === "string" && x.c.note.trim() ? '<div class="meta note" dir="auto" data-note>' + esc(x.c.note) + '</div>' : '') +
    '<div class="acts">' + acts + '</div></li>';
}
function plStaleHtml(list){
  if (!list.length) return '';
  return '<li id="plStale"><b>' + esc(list.length === 1 ? jcT("adm_pl_stale_1") : jcFmt("adm_pl_stale", { n: list.length })) + '</b>' +
    '<div class="meta">' + esc(jcT("adm_pl_stale_d")) + '</div><div class="acts">' + plBtn("allopen", "adm_pl_all_open", "") +
    (pl.review ? '' : plBtn("review", "adm_pl_review", "")) + '</div></li>' +
    (pl.review ? list.map(function(p){
      return '<li data-plstale="' + esc(plKey(p)) + '">' + plHeadHtml(p) +
        (/^\d{4}-\d\d$/.test(p.checked || "") ? '<div class="meta">' + esc(jcFmt("cm_checked", { m: jcDayText(p.checked + "-15", { weekday: undefined, day: undefined, month: "long", year: "numeric" }) })) + '</div>' : '') +
        '<div class="acts">' + plBtn("stillopen", "adm_pl_still_open", p.id) + plEditBtns(p) + '</div></li>';
    }).join("") : '');
}
function plMark(ids){
  plCall("jc_admin_places_still_open", { p_ids: ids }, function(d){
    var n = hObj(d) && d.marked;
    return n === 1 ? jcT("adm_pl_marked_1") : jcFmt("adm_pl_marked", { n: n || 0 });
  });
}
var PL_DID = { keep_closed: "adm_pl_did_keep_closed", keep: "adm_pl_did_keep", reopen: "adm_pl_did_reopen", use_pin: "adm_pl_did_use_pin", keep_pin: "adm_pl_did_keep", dismiss: "adm_pl_did_keep" };
function plAct(b){
  var what = b.dataset.plb, arg = b.dataset.arg, p = plFind(arg), x = plChecks()[Number(arg)];
  if (!pl || pl.busy) return;
  if (what === "edit") return plEdit(p);
  if (what === "status") return plCourt(p);
  if (what === "bookings") { admTab = "courts"; jcSetUrl("tab=courts"); return show("home"); }
  if (what === "remove") return plRemove(p);
  if (what === "allopen") return plMark(plStale().map(function(s){ return s.id; }));
  if (what === "stillopen") return plMark([arg]);
  if (what === "review") {
    pl.review = true; plDraw();
    var first = document.querySelector("[data-plstale] button");   /* the button that had the focus is gone */
    if (first) first.focus();
    return;
  }
  if (!x) return;
  if (what === "both") return plBoth(x, b);
  plCall("jc_admin_place_check", { p_place: x.c.place, p_action: what, p_report: x.c.report }, function(){
    if (what === "use_pin" && x.p.court) ct = null;     /* the pin is Bookings' own: its list asks again */
    return jcFmt(PL_DID[what], { p: plName(x.p) });
  });
}
/* a map to look at, not to choose on: pts = [{ lat, lng, p: a place, label (stays on the pin) }]. Returns the map */
function plPinsMapHtml(id){
  return '<div class="pinmap vpin"><div class="map" id="' + id + '"></div><div class="layers"><button type="button" class="lang" id="' + id + 'Layer">' + esc(jcT("pin_street")) + '</button></div></div>';
}
function plPinsMap(id, pts){
  if (typeof L === "undefined" || !el(id)) return null;
  var from = jcPinStart(cfg, null), m = L.map(id, { zoomControl: true }).setView(from.center, from.zoom);
  jcMapLayers(m, id + "Layer", "sat");
  pts.forEach(function(x){
    var k = L.marker([x.lat, x.lng], { icon: jcPlacePin(x.p.group, jcOwn(JC_PLACE_ICONS, x.p.kind) ? x.p.kind : "other", jcPlaceStatus(x.p.status)), title: plName(x.p), alt: plName(x.p), keyboard: false }).addTo(m);
    if (x.label) k.bindTooltip(esc(x.label), { permanent: true, direction: "top", offset: [0, -16], className: "bklabel" });   /* Leaflet draws a string as HTML */
  });
  /* clear of the buttons and the credit in the corners; a label stands above its pin */
  if (pts.length > 1) m.fitBounds(pts.map(function(x){ return [x.lat, x.lng]; }), { paddingTopLeft: [48, pts[0].label ? 92 : 60], paddingBottomRight: [48, 62], maxZoom: 18, animate: false });
  else jcFitPins(m, pts.map(function(x){ return [x.lat, x.lng]; }));
  jcMapOsmCredit(m, pts.length > 0);
  return m;
}
function plBoth(x, opener){
  var c = x.c, p = x.p, pts = jcHasPos(p) ? [{ lat: p.lat, lng: p.lng, p: p, label: jcT("adm_pl_pin_now") }] : [];
  if (jcHasPos(c)) pts.push({ lat: c.lat, lng: c.lng, p: p, label: jcT("adm_pl_pin_new") });
  var d = ntbSheet("plBoth", "\u2068" + plName(p) + "\u2069", "ntb_bell_close",
    (pts.length > 1 ? '<p class="help" id="plApart">' + esc(jcFmt("adm_pl_apart", { d: "\u2066" + jcFmtDist(jcDist(p, c)) + "\u2069" })) + '</p>' : '') + plPinsMapHtml("plBothMap"), opener);
  var m = plPinsMap("plBothMap", pts);
  d.addEventListener("close", function(){ jcMapRemove(m); });
}

/* ---------- Show Homes ---------- */
function plHomesOn(){ var c = hObj(cfg && cfg.modules && cfg.modules.community); return !(c && c.homes === false); }
function plHomes(){
  if (!pl || pl.busy) return;
  var mine = pl, turnOn = !plHomesOn();
  if (!window.confirm(jcT(turnOn ? "adm_pl_homes_on_q" : "adm_pl_homes_off_q"))) return;
  mine.busy = true; VIEWS.places();
  rpc("jc_admin_community_homes_set", { p_on: turnOn }).then(function(mods){
    if (hObj(mods)) cfg = Object.assign({}, cfg, { modules: mods });
    if (pl !== mine) return;
    mine.busy = false;
    if (current !== "places") return;
    VIEWS.places();
    showOk(jcT(turnOn ? "adm_pl_homes_now_on" : "adm_pl_homes_now_off"));
  }, function(e){
    if (pl !== mine) return;
    mine.busy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (current !== "places") return;
    VIEWS.places(); plErr(e);
  });
}

/* ---------- the screen ---------- */
function plParts(){
  function hit(p){ return jcMatches(pl.q || "", [p.name_en, p.name_ar]); }
  var all = plList().filter(hit), pinless = all.filter(function(p){ return !jcHasPos(p); });
  var checks = plChecks().map(function(x, i){ return { x: x, i: i }; }).filter(function(o){ return hit(o.x.p); }), stale = plStale().filter(hit);
  var n = { check: checks.length + (stale.length ? 1 : 0), all: all.length, nopin: pinless.length }, tab = pl.tab;
  var list = tab === "check" ? (n.check ? '<ul class="bklist" id="plChecks">' + checks.map(function(o){ return plCheckHtml(o.x, o.i); }).join("") + plStaleHtml(stale) + '</ul>' : '')
    : plGroupsHtml(tab === "all" ? all : pinless);
  return { chips: jcChipsHtml({ id: "plChips", prefix: "plTab-", label: jcT("adm_pl_filter"), current: tab,
                                items: PL_TABS.map(function(k){ return { key: k, text: jcT("adm_pl_t_" + k), n: n[k] }; }) }),
           list: list || '<p class="help" id="plNoMatch" role="status">' + esc((pl.q || "").trim() ? jcFmt("adm_pl_no_match", { q: pl.q.trim() }) : jcT("adm_pl_none_" + tab)) + '</p>' };
}
/* the chips and the list only: the search box keeps the cursor */
function plDraw(){
  var o = plParts();
  el("plChipsBox").innerHTML = o.chips;
  el("plList").innerHTML = o.list;
  jcChipsWire("plChips", "plTab-", function(k){ pl.tab = k; plDraw(); });
  each("#plList [data-plb]", plAct);
}
VIEWS.places = function(){
  if (!plMay()) return show("home");
  jcBack(function(){ show("home"); }, "back");
  pl = pl || {};
  var off = pl.busy ? ' disabled' : '';
  var top = '<h1>' + esc(jcT("adm_pl_open")) + '</h1><p class="sub">' + esc(jcT("adm_pl_sub")) + '</p>' +
    (cfg && !jcModuleOn(cfg, "community") ? '<p class="notice" id="plOff">' + esc(jcT("adm_pl_off")) + '</p>' : '') + msgBox();
  if (!pl.data) {
    el("view").innerHTML = top + (pl.err ? '<div class="row"><button class="btn ghost" type="button" id="plRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                         : '<p class="help">' + esc(jcT("working")) + '</p>');
    on("plRetry", function(){ pl.err = null; VIEWS.places(); });
    if (pl.err) return showErr(pl.err);
    if (!pl.busy) plLoad().then(function(){ if (current === "places") VIEWS.places(); });
    return;
  }
  if (PL_TABS.indexOf(pl.tab) < 0) pl.tab = plCount() ? "check" : "all";
  el("view").innerHTML = top + '<div class="jcstack"><div class="row"><button class="btn" type="button" id="plAdd"' + off + '>' + esc(jcT("adm_pl_add")) + '</button>' +
      '<button class="btn ghost" type="button" id="plImport"' + off + '>' + esc(jcT("adm_pl_import")) + '</button></div>' +
    '<ul class="setrows">' + setRow("plHomes", jcT("adm_pl_homes"), jcT(plHomesOn() ? "adm_pl_homes_on_d" : "adm_pl_homes_off_d")) + '</ul>' +
    (plList().length ? '<div id="plChipsBox"></div>' + jcSearchHtml({ id: "plSearch", placeholder: jcT("adm_pl_search"), value: pl.q || "" }) + '<div id="plList"></div>'
                     : jcEmptyHtml("plNone", "frm_pl", { b: "adm_pl_add", t: "adm_pl_import" })) + '</div>';
  if (plList().length) {
    plDraw();
    el("plSearch").addEventListener("input", function(){ pl.q = el("plSearch").value; plDraw(); });
  }
  on("plAdd", function(){ plEdit(null); });
  on("plImport", function(){ pl.imp = null; show("placeimport"); });
  on("plHomes", plHomes);
};
