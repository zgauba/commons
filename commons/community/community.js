/* The Community page (R6b): Map · Homes · Info. Plan: docs/plans/R6-plan.md; contract docs/plans/R6b-contract.md.
   Server (R6a, 20261214170000_r6a_community.sql):
   - jc_directory_list(): the homes of the caller's community that joined Commons — village, type, building, number and
     the pin (lat / lng, null when not set). Never a person: nothing about members comes back.
   - jc_info_pages(): the community team's Info pages, in their order (title, line, body, rows of buttons, recent).
   Both need the 'community' module on; off = this page asks the server nothing (the kill switch). The Borrow card
   (Zeeshan 2026-12-14) is a link to the Marketplace's Borrow tab, shown only while 'borrow' is on.
   PN (docs/plans/PN-contract.md): "I Have Their Parcel" on every home but mine → a window → jc_parcel_send / _undo. */

var state = null, cfg = null, current = null;
var ar = jcIsAr, on = jcOn, hObj = jcObj, finite = jcFinite;
var tab = "map";                      /* map · homes · info */
var homes = null, homesErr = null;    /* the directory, validated; or the error code */
var pages = null, pagesErr = null;    /* the Info pages; or the error code */
var pageId = null;                    /* the open Info page */
var q = "", village = "";             /* the Homes search and village filter ("" = all) */
var listSort = null;                  /* null: the kit decides (home pin → nearest home); "number" · "distance" */
var map = null, layer = "sat", markers = {}, openOnMap = null;
var full = jcMapFull(function(){ return map; }, null);
var CM_NUMBER_ZOOM = 18;              /* numbers show from here in (as Events: further out they pile up) */

function cmMsg(code){ jcShowErrFor("cm_err_", code); }
function draw(){ show(current); }
function dropMap(){ full.reset(); markers = {}; if (map) { var m = map; map = null; jcMapRemove(m); } }

/* ---------- data ---------- */
function isHome(h){
  return hObj(h) && typeof h.village === "string" && (typeof h.number === "string" || typeof h.number === "number");
}
function pinned(h){ return jcHasPos(h); }
function loadHomes(){
  homesErr = null;
  return rpc("jc_directory_list").then(function(d){
    homes = (Array.isArray(d) ? d : []).filter(isHome).map(function(h, i){
      return { i: i, village: h.village, type: h.type, building: h.building, number: String(h.number),
               lat: finite(h.lat) ? h.lat : null, lng: finite(h.lng) ? h.lng : null };
    });
  }, function(e){ homes = null; homesErr = (e && e.code) || "UNKNOWN"; });
}
function isPage(p){ return hObj(p) && typeof p.id === "string" && typeof p.title_en === "string"; }
function loadPages(){
  pagesErr = null;
  return rpc("jc_info_pages").then(function(d){
    pages = (Array.isArray(d) ? d : []).filter(isPage);
  }, function(e){ pages = null; pagesErr = (e && e.code) || "UNKNOWN"; });
}

/* ---------- pieces ---------- */
/* Arabic text, English when the Arabic is empty */
function loc(o, key){
  var a = o[key + "_ar"], e = o[key + "_en"];
  return ar() && typeof a === "string" && a.trim() ? a : (typeof e === "string" ? e : "");
}
function villageOf(key){ return ((cfg && cfg.villages) || []).filter(function(v){ return v && v.key === key; })[0] || null; }
function parentOf(key){ var v = villageOf(key); return v && typeof v.parent === "string" && v.parent ? v.parent : null; }
/* "206" on a villa or townhouse; an apartment keeps its building (as Events) */
function numberLabel(h){ return h.type === "apartment" ? jcHomeLabel(h) : h.number; }
/* Arabic-Indic and Persian digits → Latin, so "١٦" finds 16 */
function digits(s){
  return String(s).replace(/[٠-٩]/g, function(c){ return String(c.charCodeAt(0) - 0x0660); })
                  .replace(/[۰-۹]/g, function(c){ return String(c.charCodeAt(0) - 0x06F0); });
}
function matches(h){
  if (village && h.village !== village && parentOf(h.village) !== village) return false;
  return jcMatches(digits(q), [jcHomeLabel(h), h.number, h.building || ""]);
}
function distText(d){ return '<bdi dir="ltr">' + esc(jcFmt("sort_dist", { d: jcFmtDist(d) })) + '</bdi>'; }
function errHtml(id, code){
  return '<p class="notice" id="' + id + '">' + esc(jcErrTextFor("cm_err_", code)) + '</p>' +
    '<div class="acts"><button class="btn" type="button" id="' + id + 'Retry">' + esc(jcT("cm_retry")) + '</button></div>';
}
/* FRM-a: no homes yet. No home → Claim My Home (today's no-home button, jcNoHomeHtml's); a home with no pin → Pin My
   Home (My Home's pin screen, then back here); a pinned home → the line alone, its step is telling neighbours */
function emptyHtml(){
  var h = state && state.me && state.me.home;
  if (!h) return jcEmptyHtml("cmEmpty", "frm_cm_claim", { b: "home_claim", btn: { id: "cmClaim", href: "../home/" } });
  return !h.pin_set_at ? jcEmptyHtml("cmEmpty", "frm_cm_pin", { b: "mh_pin_add", btn: { id: "cmPin", href: "../home/?view=pin&next=" + encodeURIComponent("../community/") } })
                       : jcEmptyHtml("cmEmpty", "frm_cm");
}

/* ---------- Map ---------- */
function mapHtml(){
  if (homesErr) return errHtml("cmErr", homesErr);
  if (!homes) return '<p class="help">' + esc(jcT("working")) + '</p>';
  if (!homes.length) return emptyHtml();
  var unpinned = homes.filter(function(h){ return !pinned(h); }).length;
  return (typeof L !== "undefined" ? jcMapHtml("cmMap", layer, { attrs: ' role="region" aria-label="' + esc(jcT("cm_map_label")) + '"',
      before: '<button type="button" class="lang" id="cmLabelsBtn" aria-haspopup="dialog">' + esc(jcT("ev_labels")) + '</button>' }) +
      jcKeySheetHtml("cmLabels") : '') +
    '<p class="help" id="cmMapNote">' + esc(jcT("cm_map_note")) + '</p>' +
    (unpinned ? '<p class="help" id="cmUnpinned">' + esc(unpinned === 1 ? jcT("cm_unpinned_1") : jcFmt("cm_unpinned", { n: unpinned })) +
      ' — <a href="#" id="cmSeeHomes">' + esc(jcT("cm_see_homes")) + '</a></p>' : '');
}
function popupHtml(h){
  var o = jcOrigin(), d = o ? jcDistOf(o, h) : null;
  return jcPopHtml({ head: esc(jcHomeLabel(h)), headAuto: true, lat: h.lat, lng: h.lng,
    acts: parcelBtn(h),
    body: '<div class="meta" dir="auto">' + esc(jcVillageName(cfg, h.village)) + '</div>' +
      (d !== null ? '<div class="meta" data-dist>' + esc(jcFmt(o.from === "here" ? "ev_dist_from_you" : "ev_dist_from_home",
        { d: "⁦" + jcFmtDist(d) + "⁩" })) + '</div>' : '') });
}
function drawMap(){
  if (typeof L === "undefined" || !el("cmMap")) return;
  var m = map = jcBigMap("cmMap", { cfg: cfg, layer: layer, onLayer: function(l){ layer = l; }, full: full });
  on("cmLabelsBtn", function(){
    jcKeySheet("cmLabels", '<ul class="bklist"><li><b>' + esc(jcT("cm_key_home")) + '</b><div class="meta">' + esc(jcT("cm_key_number")) + '</div></li></ul>');
  });
  jcFindMe(m, { alive: function(){ return map === m; }, onError: function(code){ full.set(false); cmMsg(code); } });
  jcMapPopups(m, null);
  var col = jcMapColors(), pts = [], group = L.layerGroup().addTo(m);
  homes.forEach(function(h){
    if (!pinned(h)) return;
    pts.push([h.lat, h.lng]);
    /* Leaflet sets string content as HTML: the number is escaped. The popup is built on open (distance stays current) */
    markers[h.i] = L.circleMarker([h.lat, h.lng], { radius: 9, weight: 3, color: col.ink, fillColor: col.accent, fillOpacity: .95 })
      .bindTooltip('<span dir="auto">' + esc(numberLabel(h)) + '</span>', { permanent: true, direction: "top", offset: [0, -10], className: "bklabel" })
      .bindPopup(function(){ return popupHtml(h); }, JC_POPUP).addTo(group);
  });
  var box = el("cmMap");
  function numbers(){
    if (map !== m || !box) return;
    var hide = m.getZoom() < CM_NUMBER_ZOOM;
    if (box.classList.contains("nolabels") === hide) return;
    box.classList.toggle("nolabels", hide);
    if (!hide) group.eachLayer(function(l){ var t = l.getTooltip(); if (t) t.update(); });   /* placed while hidden: 0×0 */
  }
  m.on("zoomend", numbers);
  var want = openOnMap !== null ? homes.filter(function(h){ return h.i === openOnMap; })[0] : null;
  openOnMap = null;
  if (want && markers[want.i]) { m.setView([want.lat, want.lng], CM_NUMBER_ZOOM, { animate: false }); numbers(); markers[want.i].openPopup(); }
  else { jcFitPins(m, pts, CM_NUMBER_ZOOM); numbers(); }
}

/* ---------- Homes ---------- */
/* the village choices: every village that has a home (a sub-village's parent too), a sub-village under its parent */
function villageOptions(){
  var have = {};
  homes.forEach(function(h){ have[h.village] = true; var p = parentOf(h.village); if (p) have[p] = true; });
  var keys = Object.keys(have), cmp = jcVillageCmp(cfg), out = [];
  keys.filter(function(k){ return !parentOf(k) || !have[parentOf(k)]; }).sort(cmp).forEach(function(k){
    out.push({ key: k, sub: false });
    keys.filter(function(c){ return parentOf(c) === k; }).sort(cmp).forEach(function(c){ out.push({ key: c, sub: true }); });
  });
  return out;
}
function homesHtml(){
  if (homesErr) return errHtml("cmErr", homesErr);
  if (!homes) return '<p class="help">' + esc(jcT("working")) + '</p>';
  if (!homes.length) return emptyHtml();
  if (village && !villageOptions().some(function(o){ return o.key === village; })) village = "";
  return jcSearchHtml({ id: "cmQ", placeholder: jcT("cm_search"), value: q }) +
    '<label>' + esc(jcT("cm_village")) + '<select id="cmVillage">' +
      '<option value="">' + esc(jcT("cm_all_villages")) + '</option>' +
      villageOptions().map(function(o){
        return '<option value="' + esc(o.key) + '"' + (o.key === village ? ' selected' : '') + '>' +
          esc((o.sub ? "— " : "") + jcVillageName(cfg, o.key)) + '</option>';
      }).join("") + '</select></label>' +
    '<div id="cmSortBox">' + sortHtml() + '</div>' +
    '<div id="cmList"></div>' +
    '<p class="help" id="cmHomesFoot">' + esc(jcT("cm_homes_foot")) + '</p>';
}
function sortHtml(){ return jcSortChoiceHtml({ id: "cmSorted", house: "ev_sort_number", mode: listSort === "number" ? "house" : null, fallback: "ev_sorted_number" }); }
function homeCard(h, d){
  return '<li data-home="' + h.i + '"><b dir="auto">' + esc(jcHomeLabel(h)) + '</b>' +
    '<div class="meta" dir="auto">' + esc(jcVillageName(cfg, h.village)) + (d !== null ? ' · ' + distText(d) : '') + '</div>' +
    (pinned(h) ? '<div class="acts">' + jcDirLink(h.lat, h.lng) +
        '<button class="mini" type="button" data-showmap="' + h.i + '">' + esc(jcT("cm_show_map")) + '</button>' + parcelBtn(h) + '</div>'
      : '<div class="meta" data-nopin>' + esc(jcT("cm_no_pin")) + '</div>' + (isMine(h) ? '' : '<div class="acts">' + parcelBtn(h) + '</div>')) + '</li>';
}
/* only the list (and the count) is redrawn while typing or choosing a village: the field keeps its focus (design.md D9) */
function drawList(){
  var box = el("cmList");
  if (!box) return;
  var list = homes.filter(matches), needle = q.trim();
  if (!list.length) { box.innerHTML = '<p class="notice" id="cmNoMatch">' + esc(jcFmt("cm_no_match", { q: needle })) + '</p>'; return; }
  var org = jcSortMode({ house: true, mode: listSort === "number" ? "house" : null }) === "house" ? null : jcOrigin();
  var groups = {};
  list.forEach(function(h){ (groups[h.village] = groups[h.village] || []).push(h); });
  function dist(h){ return org ? jcDistOf(org, h) : null; }
  function nearest(v){ return Math.min.apply(null, groups[v].map(function(h){ var d = dist(h); return d === null ? Infinity : d; })); }
  /* By Number: villages A–Z, a sub-village right after its parent. Nearest: the village with the nearest home first */
  var order = villageOptions().map(function(o){ return o.key; });
  var keys = Object.keys(groups).sort(function(a, b){
    return (org ? nearest(a) - nearest(b) : 0) || order.indexOf(a) - order.indexOf(b);
  });
  box.innerHTML = (needle ? '<p class="help" id="cmCount">' + esc(list.length === 1 ? jcFmt("cm_match_1", { q: needle }) : jcFmt("cm_match", { n: list.length, q: needle })) + '</p>' : '') +
    keys.map(function(v){
      var hs = groups[v].slice().sort(jcHomeNumCmp);          /* number order first: ties and unpinned homes keep it */
      if (org) hs = jcNear(hs, org, function(h){ return h; });
      return '<h2 class="group" data-village="' + esc(v) + '">' + esc(jcVillageName(cfg, v)) + ' · ' + esc(hs.length) + '</h2>' +
        '<ul class="bklist">' + hs.map(function(h){ return homeCard(h, dist(h)); }).join("") + '</ul>';
    }).join("");
  Array.prototype.forEach.call(box.querySelectorAll("[data-showmap]"), function(b){
    b.addEventListener("click", function(){ openOnMap = Number(b.dataset.showmap); tab = "map"; draw(); try { window.scrollTo(0, 0); } catch(e){} });
  });
}
function wireHomes(){
  var input = el("cmQ"), sel = el("cmVillage");
  if (input) input.addEventListener("input", function(){ q = input.value; drawList(); });
  if (sel) sel.addEventListener("change", function(){ village = sel.value; drawList(); });
  wireSort();
  drawList();
}
function wireSort(){
  function again(){ var b = el("cmSortBox"); if (!b) return; b.innerHTML = sortHtml(); wireSort(); drawList(); }
  jcSortChoiceWire({ onHouse: function(){ listSort = "number"; again(); }, onNear: function(){ listSort = "distance"; again(); },
    onError: cmMsg, alive: function(){ return current === "home" && tab === "homes" && !!el("cmList"); } });
}

/* ---------- PN: I Have Their Parcel ---------- */
function isMine(h){
  var m = state && state.me && state.me.home;
  return !!m && m.village === h.village && m.type === h.type && (m.building || "") === (h.building || "") && String(m.number) === h.number;
}
function parcelBtn(h){
  return isMine(h) ? '' : '<button class="mini" type="button" data-parcel="' + h.i + '" aria-haspopup="dialog">' + esc(jcT("cm_parcel")) + '</button>';
}
function homeLine(h){ return jcHomeLabel(h) + " · " + jcVillageName(cfg, h.village); }
/* a typed WhatsApp number → "+<digits>" as the server keeps it, or null. Arabic digits and the invisible direction marks
   a copied contact carries are fine; +0… and +971 0… are not numbers a chat can open. */
function waNumber(v){
  var p = jcWaPhone(digits(v).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ""));
  return p && !/^\+(0|9710)/.test(p) ? p : null;
}
/* One window (nav.js ntbSheet: it sits above the full-screen map too): could you take it over → what they will see, and
   an optional WhatsApp number → Sent + Undo → Undone. Nothing is sent before Send Alert.
   If it is closed while a call is on its way, the answer is said on the page instead, so none is lost. */
function parcelOpen(h, opener){
  var mine = state.me.home, d = ntbSheet("cmParcel", jcFmt("cm_parcel_title", { h: homeLine(h) }), "ntb_bell_close", '<div id="cmParcelBody"></div>', opener);
  var body = el("cmParcelBody");
  function shut(){ if (d.close) d.close(); else d.remove(); }
  function noHome(){
    body.innerHTML = '<p id="cmParcelNoHome" tabindex="-1">' + esc(jcT("cm_parcel_nohome")) + '</p><div class="acts"><a class="btn" id="cmParcelClaim" href="../home/">' + esc(jcT("home_claim")) + '</a></div>';
    el("cmParcelNoHome").focus();
  }
  function say(cls, text){
    if (!d.isConnected) { full.set(false); jcSay(cls, text); return false; }
    body.innerHTML = '<p class="msg ' + cls + '" id="cmParcelMsg" role="' + (cls === "err" ? "alert" : "status") + '" tabindex="-1">' + esc(text) + '</p>';
    el("cmParcelMsg").focus();                          /* the button that had the focus is gone */
    return true;
  }
  function actions(html){ body.insertAdjacentHTML("beforeend", '<div class="acts">' + html + '</div>'); }
  function undoBtn(id){
    actions('<button class="btn ghost" type="button" id="cmParcelUndo">' + esc(jcT("cm_parcel_undo")) + '</button>');
    on("cmParcelUndo", function(){
      jcBusy("cmParcelUndo", true);
      var done = function(){ say("ok", jcT("cm_parcel_undone")); };
      rpc("jc_parcel_undo", { p_id: id }).then(done, function(e){
        var code = (e && e.code) || "UNKNOWN";
        if (code === "NOT_FOUND") return done();        /* already deleted: nothing is left to undo */
        if (say("err", jcErrTextFor("cm_err_", code))) undoBtn(id);
      });
    });
  }
  function takeOver(){
    var o = jcOrigin(), m = o ? jcDistOf(o, h) : null;
    body.innerHTML = '<p id="cmParcelOver">' + esc(m === null ? jcT("cm_parcel_over_nod")
      : jcFmt("cm_parcel_over", { h: jcHomeLabel(h), d: "\u2066" + jcFmtDist(m) + "\u2069" })) + '</p>';
    actions((jcHasPos(h) ? '<a class="btn" id="cmParcelDir" target="_blank" rel="noopener noreferrer" href="' + esc(jcDirectionsUrl(h.lat, h.lng)) + '">' +
        esc(jcT("ev_directions")) + '</a>' : '') +
      '<button class="btn ghost" type="button" id="cmParcelCant">' + esc(jcT("cm_parcel_cant")) + '</button>');
    on("cmParcelCant", function(){
      if (!mine) return noHome();
      ask("", "");
      el("cmParcelSays").focus();                       /* the button that had the focus is gone: read the new text */
    });
  }
  /* wa: what was typed (kept after a failure); err: why the last try failed, "" on the first */
  function ask(wa, err){
    body.innerHTML = '<form id="cmParcelForm" novalidate><p id="cmParcelSays" tabindex="-1">' + esc(jcFmt("cm_parcel_says", { h: homeLine(mine) })) + '</p>' +
      '<label>' + esc(jcT("cm_parcel_wa")) + '<input type="tel" id="cmParcelWa" inputmode="tel" autocomplete="tel" maxlength="40" dir="ltr" ' +
        'placeholder="+971 50 123 4567" aria-describedby="cmParcelWaHelp"></label>' +
      '<p class="help" id="cmParcelWaHelp">' + esc(jcT("cm_parcel_wa_help")) + '</p>' +
      (err ? '<p class="msg err" id="cmParcelMsg" role="alert" tabindex="-1">' + esc(err) + '</p>' : '') +
      '<div class="acts"><button class="btn" type="submit" id="cmParcelSend">' + esc(jcT("cm_parcel_send")) + '</button>' +
      '<button class="btn ghost" type="button" id="cmParcelCancel">' + esc(jcT("cm_parcel_cancel")) + '</button></div></form>';
    el("cmParcelWa").value = wa;
    on("cmParcelCancel", shut);
    el("cmParcelForm").addEventListener("submit", function(e){
      e.preventDefault();
      send(el("cmParcelWa").value);
    });
  }
  function badPhone(wa){
    ask(wa, jcT("cm_err_BAD_PHONE"));
    el("cmParcelWa").setAttribute("aria-invalid", "true");
    el("cmParcelWa").focus();
  }
  function send(typed){
    var wa = typed.trim() ? waNumber(typed) : null;
    if (typed.trim() && !wa) return badPhone(typed);
    jcBusy("cmParcelSend", true);
    el("cmParcelWa").disabled = el("cmParcelCancel").disabled = true;   /* too late to cancel; Undo comes next */
    rpc("jc_parcel_send", { p_village: h.village, p_type: h.type, p_building: h.building || null, p_number: h.number, p_whatsapp: wa }).then(function(r){
      if (say("ok", jcT("cm_parcel_sent")) && r && typeof r.id === "string") undoBtn(r.id);
    }, function(e){
      var code = (e && e.code) || "UNKNOWN", text = jcErrTextFor("cm_err_", code);
      if (!d.isConnected || ["PARCEL_LIMIT", "NOT_FOUND", "OWN_HOME", "MODULE_OFF"].indexOf(code) >= 0) return say("err", text);
      if (code === "NO_HOME") return noHome();
      if (code === "BAD_PHONE") return badPhone(typed);
      ask(typed, text);                                 /* worth another try, with the number still there */
      el("cmParcelMsg").focus();
    });
  }
  takeOver();
}
/* one listener for the cards and the map's popups (Leaflet can redraw an open popup, as jcMapPopups) */
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest("[data-parcel]"), h = b && (homes || []).filter(function(x){ return String(x.i) === b.dataset.parcel; })[0];
  if (h) parcelOpen(h, b);
});

/* ---------- Info ---------- */
var CHEVRON = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function infoHtml(){
  var borrow = jcModuleOn(cfg, "borrow") ? '<li><a class="setrow" id="cmBorrow" href="../marketplace/?tab=borrow"><span><b>' + esc(jcT("cm_borrow_title")) +
    '</b><small>' + esc(jcT("cm_borrow_line")) + '</small></span>' + CHEVRON + '</a></li>' : '';
  var foot = '<p class="help" id="cmInfoFoot">' + esc(jcT("cm_info_foot")) + ' <a href="../home/#feedback" id="cmTellUs">' + esc(jcT("cm_tell_us")) + '</a></p>';
  if (pagesErr) return (borrow ? '<ul class="setrows" id="cmInfo">' + borrow + '</ul>' : '') + errHtml("cmInfoErr", pagesErr) + foot;
  if (!pages) return '<p class="help">' + esc(jcT("working")) + '</p>';
  var rows = pages.map(function(p){
    return '<li><button class="setrow" type="button" data-page="' + esc(p.id) + '"><span><b dir="auto"><span class="nm">' + esc(loc(p, "title")) + '</span>' +
      (p.recent === true ? ' <span class="chip" data-recent>' + esc(jcT("cm_updated")) + '</span>' : '') + '</b>' +
      (loc(p, "line") ? '<small dir="auto">' + esc(loc(p, "line")) + '</small>' : '') + '</span>' + CHEVRON + '</button></li>';
  }).join("");
  return (borrow || rows ? '<ul class="setrows" id="cmInfo">' + borrow + rows + '</ul>' : '') +
    (pages.length ? '' : jcEmptyHtml("cmInfoEmpty", "frm_cm_info", { b: "fbr_cm_suggest" })) +   /* FRM-a: names Suggest Info below */
    suggestHtml() + foot;
}
/* FBR: "Suggest Info" (under the pages, and under "Nothing here yet") and the "Tell us" line open the feedback window
   with Suggest Info picked; it reaches this community's admins. The link's href stays as the way in without scripts. */
function suggestHtml(){ return '<div class="row"><button class="btn ghost" type="button" id="cmSuggest">' + esc(jcT("fbr_cm_suggest")) + '</button></div>'; }
function suggestOpen(e){ if (e) e.preventDefault(); jcFeedbackOpen({ reason: "info_suggest", page: "community/info", cfg: cfg }); }
function wireInfo(){
  Array.prototype.forEach.call(document.querySelectorAll("[data-page]"), function(b){
    b.addEventListener("click", function(){ pageId = b.dataset.page; show("page"); try { window.scrollTo(0, 0); } catch(e){} });
  });
  on("cmInfoErrRetry", function(){ pages = null; pagesErr = null; draw(); loadPages().then(redrawIf("info")); });
  on("cmSuggest", suggestOpen);
  on("cmTellUs", suggestOpen);
}
/* a row's buttons: each href is set through the DOM from a checked value, never from typed HTML */
function rowButton(b){
  if (!hObj(b) || typeof b.k !== "string") return null;
  var a = document.createElement("a");
  a.className = "btn ghost";
  if (b.k === "call" && typeof b.v === "string") {
    var n = b.v.replace(/[^0-9+]/g, "");
    if (!/[0-9]/.test(n)) return null;
    a.href = "tel:" + n; a.textContent = jcT("cm_call");
  } else if (b.k === "email" && typeof b.v === "string" && b.v.indexOf("@") > 0) {
    var mail = jcMailHref(b.v);
    if (!mail) { var t = document.createElement("span"); t.className = "meta"; t.dir = "ltr"; t.textContent = b.v; return t; }
    a.href = mail; a.textContent = jcT("cm_email");
  } else if (b.k === "dir" && hObj(b.v) && jcHasPos(b.v)) {
    a.href = jcDirectionsUrl(b.v.lat, b.v.lng); a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = jcT("ev_directions");
  } else if (b.k === "link" && typeof b.v === "string" && /^https:\/\/[^\s]+$/i.test(b.v)) {
    a.href = b.v; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = jcT("cm_link");
  } else return null;
  a.dataset.btn = b.k;
  return a;
}
function pageHtml(p){
  var when = typeof p.updated_at === "string" && isFinite(Date.parse(p.updated_at))
    ? jcFmt("cm_updated_on", { d: jcDayText(jcDateOf(p.updated_at, cfg), { weekday: undefined }) }) : "";
  var rows = (Array.isArray(p.rows) ? p.rows : []).filter(function(r){ return hObj(r) && typeof r.name_en === "string"; });
  return '<h1 dir="auto" id="cmPageTitle">' + esc(loc(p, "title")) + '</h1>' +
    (when ? '<p class="help" id="cmPageWhen">' + esc(when) + '</p>' : '') +
    (loc(p, "body") ? '<div class="desc" dir="auto" id="cmPageBody">' + jcRich(loc(p, "body")) + '</div>' : '') +
    (rows.length ? '<ul class="bklist" id="cmRows">' + rows.map(function(r, i){
      return '<li data-row="' + i + '"><b dir="auto">' + esc(loc(r, "name")) + '</b>' +
        (loc(r, "line") ? '<div class="meta" dir="auto">' + esc(loc(r, "line")) + '</div>' : '') + '<div class="acts"></div></li>';
    }).join("") + '</ul>' : '');
}
function fillRows(p){
  var rows = (Array.isArray(p.rows) ? p.rows : []).filter(function(r){ return hObj(r) && typeof r.name_en === "string"; });
  rows.forEach(function(r, i){
    var li = document.querySelector('#cmRows [data-row="' + i + '"] .acts');
    if (!li) return;
    (Array.isArray(r.btns) ? r.btns : []).forEach(function(b){ var a = rowButton(b); if (a) li.appendChild(a); });
    if (!li.children.length) li.remove();
  });
}

/* ---------- views ---------- */
function redrawIf(t){ return function(){ if (current === "home" && tab === t) draw(); }; }
var TABS = ["map", "homes", "info"];
var VIEWS = {
  off: function(){
    jcBack(null);
    el("view").innerHTML = jcModHead("community", jcModTitle("community")) + '<p class="notice" id="cmOff">' + esc(jcT("cm_off")) + '</p>';
  },
  home: function(){
    jcBack(null);
    dropMap();
    document.body.classList.remove("mapfull");
    var body = tab === "map" ? mapHtml() : tab === "homes" ? homesHtml() : infoHtml();
    el("view").innerHTML = jcModHead("community", jcModTitle("community")) + jcMsgBox() + jcIntroHtml("community") +
      jcTabsHtml("cmTab_", TABS, tab, function(k){ return jcT("cm_tab_" + k); }, jcModTitle("community"), "cmPanel") +
      '<div ' + jcTabPanel("cmTab_", tab, "cmPanel") + '><div class="jcstack">' + body + '</div></div>';
    jcTabsWire("cmTab_", TABS, function(k){ tab = k; draw(); });
    on("cmErrRetry", function(){ homes = null; homesErr = null; draw(); loadHomes().then(function(){ if (current === "home" && tab !== "info") draw(); }); });
    if (tab === "map") {
      on("cmSeeHomes", function(e){ e.preventDefault(); tab = "homes"; draw(); });
      if (homes && homes.length) drawMap();
    } else if (tab === "homes") { if (homes && homes.length) wireHomes(); }
    else wireInfo();
  },
  page: function(){
    dropMap();
    var p = (pages || []).filter(function(x){ return x.id === pageId; })[0];
    if (!p) { current = "home"; tab = "info"; return show("home"); }
    jcBack(function(){ tab = "info"; show("home"); }, "cm_back_info");
    el("view").innerHTML = pageHtml(p) + jcMsgBox();
    fillRows(p);
  }
};
function show(name){
  current = name;
  jcHelp(name === "home" ? "community" : name === "page" ? "cminfo" : null);   /* off: no ? */
  VIEWS[name]();
}

/* ---------- boot ---------- */
function paint(){
  jcFooter("../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  jcLockup(cfg, state && state.me && state.me.community);
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcModTitle("community") + " — " + name;
  if (state && state.status === "member") jcTabBar("../", "community", cfg);
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(ar() ? "en" : "ar");
  paint();
  if (current) show(current);
});

jcSetLang(jcLang());
paint();
jcPageState().then(function(s){
  state = s;
  var back = "../community/";   /* jcSafeNext */
  if (s.status === "signed_out") { location.replace("../account/?next=" + encodeURIComponent(back)); return; }
  if (s.status === "not_member") { location.replace("../account/?view=join&next=" + encodeURIComponent(back)); return; }
  return jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; }).then(function(c){
    cfg = c;
    paint();
    if (!cfg || !jcModuleOn(cfg, "community")) return show("off");   /* the kill switch: nothing asked of the server */
    jcHit("community");
    show("home");
    return Promise.all([loadHomes().then(function(){ if (current === "home" && tab !== "info") draw(); }),
                        loadPages().then(redrawIf("info"))]);
  });
}, function(e){
  el("view").innerHTML = jcMsgBox();
  cmMsg((e && e.code) || "UNKNOWN");
});
