/* The Community page (R6b, CMP-b): Map · Homes · Places · Info. Plan: docs/plans/R6-plan.md; contract docs/plans/R6b-contract.md.
   Server (R6a, 20261214170000_r6a_community.sql):
   - jc_directory_list(): the homes of the caller's community that joined Commons — village, type, building, number and
     the pin (lat / lng, null when not set). Never a person: nothing about members comes back.
   - jc_info_pages(): the community team's Info pages, in their order (title, line, body, rows of buttons, recent).
   Both need the 'community' module on; off = this page asks the server nothing (the kill switch). The Borrow card
   (Zeeshan 2026-12-14) is a link to the Marketplace's Borrow tab, shown only while 'borrow' is on.
   CMP-b (docs/plans/CMP-plan.md, CMP-b-contract.md) — places on the same map, and their own tab:
   - jc_places_list(): the community's places (group, kind, names, note, status, pin or null).
   - jc_facilities_list(): Bookings' published courts and pitches, asked only while 'bookings' is on; never typed twice.
   Homes, places and courts load and fail apart. modules.community.homes === false: homes are off and never asked for.
   CMP-c (docs/plans/CMP-c-contract.md): "Report Status" on every place and court → a window → jc_place_report / jc_court_report.
   A court's status and counts come from jc_places_list too, in the row that names it (court = its Bookings id).
   PN (docs/plans/PN-contract.md): "I Have Their Parcel" on every home but mine → a window → jc_parcel_send / _undo. */

var state = null, cfg = null, current = null;
var ar = jcIsAr, on = jcOn, hObj = jcObj, finite = jcFinite;
var tab = "map";                      /* map · homes · places · info */
var homes = null, homesErr = null;    /* the directory, validated; or the error code */
var pages = null, pagesErr = null;    /* the Info pages; or the error code */
var places = null, placesErr = null;  /* the places as spots (below); or the error code */
var courts = null, courtsErr = null;  /* Bookings' courts as spots; [] while Bookings is off */
var courtRows = {}, placesLost = false;   /* what residents say about each court, by its Bookings id; the places list failed (until it loads) */
var pageId = null;                    /* the open Info page */
var q = "", village = "";             /* the search, shared by Homes and Places; the village filter ("" = all) */
var listSort = null;                  /* null: the kit decides (home pin → nearest home); "number" · "distance" */
var comingOpen = false;               /* Places: "Coming Soon (n)" was opened */
var map = null, layer = "sat", markers = {}, spotMarks = {}, homesLayer = null, spotsLayer = null;
var openOnMap = null;                 /* Show on Map: { home: i } or { spot: key }, for the next map drawn */
var forced = null;                    /* that pin: drawn even when Filters would hide it, until a filter is changed */
var moved = false;                    /* the map was touched: pins that load later no longer move it */
var full = jcMapFull(function(){ return map; }, null);
var CM_NUMBER_ZOOM = 18;              /* numbers show from here in (as Events: further out they pile up) */

function cmMsg(code){ jcShowErrFor("cm_err_", code); }
function draw(){ show(current); }
function dropMap(){ full.reset(); markers = {}; spotMarks = {}; homesLayer = spotsLayer = null; moved = false; if (map) { var m = map; map = null; jcMapRemove(m); } }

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
/* Show Homes off (jc_admin_places_homes_set): no key = on */
function homesOn(){ var c = cfg && cfg.modules && cfg.modules.community; return !(c && c.homes === false); }

/* A spot = a place or a court, in one shape for the map, the list and the search. */
function spotOf(x, grp, kind, more){
  return Object.assign({ key: "p-" + x.id, id: x.id, grp: grp, kind: kind, name_en: x.name_en, name_ar: x.name_ar,
    lat: finite(x.lat) ? x.lat : null, lng: finite(x.lng) ? x.lng : null }, more);
}
/* what residents say, from a row of jc_places_list or a report's answer. No row: not confirmed, never open */
var SAID = { open: "open", closed: "temp_closed", notopen: "not_open" };      /* the row's keys → the kind of report they count */
function factsOf(x){
  var said = {};
  Object.keys(SAID).forEach(function(k){
    var n = x ? x[k + "_count"] : 0, d = x && x[k + "_last"];
    if (finite(n) && n > 0) said[k] = { n: n, last: jcIsDate(d) ? d : null };
  });
  return { status: x ? jcPlaceStatus(x.status) : "unconfirmed", said: said,
           checked: x && jcIsDate(x.checked + "-01") ? x.checked : null };   /* "2026-05": the month it was last checked */
}
function joinCourts(){ (courts || []).forEach(function(s){ Object.assign(s, factsOf(courtRows[s.id])); }); }
function isSpot(x){ return hObj(x) && typeof x.id === "string" && typeof x.name_en === "string"; }
function loadPlaces(){
  placesErr = null;
  return rpc("jc_places_list").then(function(d){
    var rows = Array.isArray(d) ? d : [];
    courtRows = {}; placesLost = false;
    rows.forEach(function(x){ if (hObj(x) && typeof x.court === "string") courtRows[x.court] = x; });
    joinCourts();
    places = rows.filter(function(x){
      /* D8: a court's row (court = its Bookings id; null on an ordinary place) only gives the court its status: the court is
         drawn from Bookings, so that row would be a second pin */
      return isSpot(x) && jcPlaceGroup(x.group) && !x.court;
    }).map(function(x){
      return spotOf(x, x.group, jcPlaceGroup(x.group).kinds.indexOf(x.kind) >= 0 ? x.kind : "other",
        Object.assign({ note_en: x.note_en, note_ar: x.note_ar }, factsOf(x)));
    });
  }, function(e){ places = null; placesErr = (e && e.code) || "UNKNOWN"; courtRows = {}; placesLost = true; joinCourts(); });
}
function loadCourts(){
  courtsErr = null;
  if (!jcModuleOn(cfg, "bookings")) { courts = []; return Promise.resolve(); }
  return rpc("jc_facilities_list").then(function(d){
    courts = (Array.isArray(d) ? d : []).filter(isSpot).map(function(x){
      return spotOf(x, "sport", JC_FAC_KINDS.indexOf(x.kind) >= 0 ? x.kind : "other",
        { key: "c-" + x.id, court: true, walkOn: x.walk_on === true, note_en: x.location_note, note_ar: null });
    });
    joinCourts();
  }, function(e){
    var code = (e && e.code) || "UNKNOWN";
    if (code === "MODULE_OFF") { courts = []; return; }    /* switched off since the settings were read: nothing to load */
    courts = null; courtsErr = code;
  });
}
/* the courts wait for the places list, which knows their status; if it can't be loaded they show as not confirmed */
function spots(){ return (places || []).concat((places || placesLost) && courts || []); }
function spotsLoading(){ return (!places && !placesErr) || (!courts && !courtsErr); }
function anySpotPin(){ return spots().some(pinned); }
function spotName(s){ return (ar() && s.name_ar) || s.name_en; }
function spotNote(s){ return (ar() && s.note_ar) || s.note_en || ""; }

/* What the map shows: the chips and Filters. Kept on this phone; a damaged value gives the starting set */
var VIS_KEY = "jc_cm_show";
function visStart(){ return { homes: true, places: true, coming: false, open: false, off: [] }; }
function visRead(){
  var v = null;
  try { v = JSON.parse(localStorage.getItem(VIS_KEY)); } catch(e){}
  var good = hObj(v) && ["homes", "places", "coming", "open"].every(function(k){ return typeof v[k] === "boolean"; }) &&
    Array.isArray(v.off) && v.off.every(function(k, i){ return jcPlaceGroup(k) && v.off.indexOf(k) === i; });
  return good ? v : visStart();
}
var vis = visRead();
function visSave(){ try { localStorage.setItem(VIS_KEY, JSON.stringify(vis)); } catch(e){} }
/* the status side of the filters: also what Filters counts */
function statusShown(s){ return s.status === "coming" ? vis.coming && !vis.open : !vis.open || s.status === "open"; }
function spotShown(s){
  if (forced && forced.spot === s.key) return true;
  return (s.status === "coming" || vis.places) && statusShown(s) && vis.off.indexOf(s.grp) < 0;
}
/* with no place on the map there are no chips, so a Homes chip left off can't hide the homes for good */
function homeShown(h){ return (forced && forced.home === h.i) || vis.homes || (!anySpotPin() && !spotsLoading()); }

function isPage(p){ return hObj(p) && typeof p.id === "string" && typeof p.title_en === "string"; }
function loadPages(){
  pagesErr = null;
  return rpc("jc_info_pages").then(function(d){
    pages = (Array.isArray(d) ? d : []).filter(isPage);
  }, function(e){ pages = null; pagesErr = (e && e.code) || "UNKNOWN"; });
}

/* ---------- pieces ---------- */
function villageOf(key){ return ((cfg && cfg.villages) || []).filter(function(v){ return v && v.key === key; })[0] || null; }
function parentOf(key){ var v = villageOf(key); return v && typeof v.parent === "string" && v.parent ? v.parent : null; }
/* "206" on a villa or townhouse; an apartment keeps its building (as Events) */
function numberLabel(h){ return h.type === "apartment" ? jcHomeLabel(h) : h.number; }
/* Arabic-Indic and Persian digits → Latin, so "١٦" finds 16 */
function digits(s){
  return String(s).replace(/[٠-٩]/g, function(c){ return String(c.charCodeAt(0) - 0x0660); })
                  .replace(/[۰-۹]/g, function(c){ return String(c.charCodeAt(0) - 0x06F0); });
}
function spotMatches(s){ return jcMatches(digits(q), [digits(s.name_en), digits(s.name_ar || "")]); }
function matches(h){
  if (village && h.village !== village && parentOf(h.village) !== village) return false;
  return jcMatches(digits(q), [jcHomeLabel(h), h.number, h.building || ""]);
}
function distText(d){ return '<bdi dir="ltr">' + esc(jcFmt("sort_dist", { d: jcFmtDist(d) })) + '</bdi>'; }
/* key: what couldn't be loaded, in words (homes, places, courts); a switched-off module keeps its own text */
function errHtml(id, code, key){
  return '<p class="notice" id="' + id + '">' + esc(key && code !== "MODULE_OFF" ? jcT(key) : jcErrTextFor("cm_err_", code)) + '</p>' +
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

function homesErrHtml(){ return errHtml("cmErr", homesErr, "cm_load_homes"); }
function spotErrsHtml(){
  return (placesErr ? errHtml("cmPlErr", placesErr, "cm_load_places") : '') + (courtsErr ? errHtml("cmCtErr", courtsErr, "cm_load_courts") : '');
}
function workingHtml(){ return '<p class="help">' + esc(jcT("working")) + '</p>'; }
function placesEmptyHtml(){ return jcEmptyHtml("cmPlEmpty", "frm_cm_places"); }
/* what is still loading: homes, places or courts */
function waiting(){ return (homesOn() && !homes && !homesErr) || spotsLoading(); }

/* ---------- Map ---------- */
/* a map as soon as there is something to put on it; the lines under it say what is missing */
function mapWanted(){ return !!(homes && homes.length) || anySpotPin(); }
function mapHtml(){
  return '<div id="cmChips"></div>' +
    (mapWanted() && typeof L !== "undefined" ? jcMapHtml("cmMap", layer, { attrs: ' role="region" aria-label="' + esc(mapLabel()) + '"',
      before: '<button type="button" class="lang" id="cmLabelsBtn" aria-haspopup="dialog">' + esc(jcT("ev_labels")) + '</button>' }) +
      jcKeySheetHtml("cmLabels") + jcKeySheetHtml("cmFilters") : '') +
    '<div class="jcstack" id="cmLines">' + linesHtml() + '</div>';
}
function mapLabel(){ return jcT(anySpotPin() ? "cm_map_label_places" : "cm_map_label"); }
function linesHtml(){
  var errs = (homesErr ? homesErrHtml() : '') + spotErrsHtml();
  if (!mapWanted()) return errs + (waiting() ? workingHtml() : homes ? emptyHtml() : errs ? '' : spots().length ? noSpotPinHtml() : placesEmptyHtml());
  var unpinned = (homes || []).filter(function(h){ return !pinned(h); }).length, withHomes = !!(homes && homes.length);
  return errs + '<p class="help" id="cmMapNote">' + esc(jcT(!anySpotPin() ? "cm_map_note" : withHomes ? "cm_map_note_both" : "cm_map_note_places")) + '</p>' +
    (homes && !homes.length ? emptyHtml() : '') +
    (unpinned ? '<p class="help" id="cmUnpinned">' + esc(unpinned === 1 ? jcT("cm_unpinned_1") : jcFmt("cm_unpinned", { n: unpinned })) +
      ' — <a href="#" id="cmSeeHomes">' + esc(jcT("cm_see_homes")) + '</a></p>' : '');
}
/* homes switched off, and places or courts listed but none of them on the map yet */
function noSpotPinHtml(){ return '<p class="help" id="cmNoSpotPin">' + esc(jcT("cm_places_unpinned")) + ' — <a href="#" id="cmSeePlaces">' + esc(jcT("cm_see_places")) + '</a></p>'; }
function wireLines(){
  wireRetry();
  on("cmSeePlaces", function(e){ e.preventDefault(); tab = "places"; draw(); });
  on("cmSeeHomes", function(e){ e.preventDefault(); tab = "homes"; draw(); });
}
/* each list has its own Try Again */
function wireRetry(){
  on("cmErrRetry", function(){ homes = null; homesErr = null; arrived(); loadHomes().then(arrived); });
  on("cmPlErrRetry", function(){ places = null; placesErr = null; arrived(); loadPlaces().then(arrived); });
  on("cmCtErrRetry", function(){ courts = null; courtsErr = null; arrived(); loadCourts().then(arrived); });
}
/* A list has loaded or failed. A map or a list already on the screen is added to, never rebuilt: an open popup, a moved
   map and the text being typed stay */
function arrived(){
  if (current !== "home" || tab === "info") return;
  var keep = focusKeep();
  if (tab === "map" && map && mapWanted()) {
    el("cmMap").setAttribute("aria-label", mapLabel());
    el("cmLines").innerHTML = linesHtml();
    wireLines(); drawChips(); drawCounts(); syncPins();
    if (!moved) fitMap();
  }
  else if (tab === "homes" && el("cmList") && homes) drawList();
  else if (tab === "places" && el("cmPlList") && spots().length) drawPlaces();
  else draw();
  keep();
}

/* ---------- chips and Filters ---------- */
function filtersText(){
  return [jcT("cm_filters")].concat(vis.off.length ? [jcFmt("cm_filters_off", { n: vis.off.length })] : [], vis.open ? [jcT("cm_open_only")] : []).join(" · ");
}
function chipKeys(){ return (homesOn() ? ["homes"] : []).concat(["places", "coming"]); }
function drawChips(){
  var box = el("cmChips");
  if (!box) return;
  if (!anySpotPin()) { box.innerHTML = ""; return; }
  if (!el("cmFiltersBtn")) {
    box.innerHTML = '<div class="acts">' + jcChipsHtml({ id: "cmShow", prefix: "cmShow_", label: jcT("cm_chips_label"), multi: true,
        items: chipKeys().map(function(k){ return { key: k, text: jcT("cm_show_" + k) }; }), current: [] }) +
      '<button type="button" class="mini" id="cmFiltersBtn" aria-haspopup="dialog">' + esc(jcT("cm_filters")) + '</button></div>';
    jcChipsWire("cmShow", "cmShow_", function(k){ vis[k] = !vis[k]; visChanged(); });
    on("cmFiltersBtn", openFilters);
  }
  chipKeys().forEach(function(k){ el("cmShow_" + k).setAttribute("aria-pressed", String(vis[k])); });
  el("cmFiltersBtn").textContent = filtersText();
}
function visChanged(){ forced = null; visSave(); drawChips(); syncPins(); }
/* how many pins each group has under the choices beside it (Coming Soon, Open Only) */
function groupCount(g){ return spots().filter(function(s){ return s.grp === g && pinned(s) && statusShown(s); }).length; }
/* the counts in the open Filters window; nothing while it has never been opened */
function drawCounts(){ Array.prototype.forEach.call(document.querySelectorAll("#cmFilters [data-count]"), function(n){ n.textContent = groupCount(n.dataset.count); }); }
function openFilters(){
  jcKeySheet("cmFilters", '<p class="help">' + esc(jcT("cm_filters_help")) + '</p><div class="cmgroups">' +
    JC_PLACE_GROUPS.map(function(g){
      return '<label class="check"><input type="checkbox" data-group="' + g.key + '">' + jcPlacePinCopy(g.key, g.icon, "open") +
        '<span>' + esc(jcPlaceGroupText(g.key)) + '</span><span class="n" data-count="' + g.key + '"></span></label>';
    }).join("") + '<label class="check"><input type="checkbox" id="cmOpenOnly"><span>' + esc(jcT("cm_open_only")) +
      '<small>' + esc(jcT("cm_open_only_help")) + '</small></span></label></div>' +
    '<div class="acts"><button class="btn" type="button" id="cmFiltersShow">' + esc(jcT("cm_show_map")) + '</button>' +
    '<button class="btn ghost" type="button" id="cmFiltersReset">' + esc(jcT("cm_reset")) + '</button></div>', "cm_filters");
  var d = el("cmFilters"), boxes = Array.prototype.slice.call(d.querySelectorAll("[data-group]"));
  function fill(){
    boxes.forEach(function(b){ b.checked = vis.off.indexOf(b.dataset.group) < 0; });
    el("cmOpenOnly").checked = vis.open;
    drawCounts();
  }
  boxes.forEach(function(b){
    b.addEventListener("change", function(){
      vis.off = boxes.filter(function(x){ return !x.checked; }).map(function(x){ return x.dataset.group; });
      visChanged();
    });
  });
  el("cmOpenOnly").addEventListener("change", function(){ vis.open = this.checked; visChanged(); fill(); });
  on("cmFiltersReset", function(){ vis.open = false; vis.off = []; visChanged(); fill(); });
  on("cmFiltersShow", function(){ jcKeySheetClose(d); });
  fill();
}
function openLabels(){
  var home = '<li><b>' + esc(jcT("cm_key_home")) + '</b><div class="meta">' + esc(jcT("cm_key_number")) + '</div></li>';
  if (!anySpotPin()) return jcKeySheet("cmLabels", '<ul class="bklist">' + home + '</ul>');
  function row(pin, text, small){ return '<li>' + pin + '<span>' + esc(text) + (small ? '<small class="lblsub">' + esc(small) + '</small>' : '') + '</span></li>'; }
  jcKeySheet("cmLabels", '<div class="legend">' +
    (homesOn() ? '<ul class="cmkey" id="cmKeyHomes">' + row('<span class="plpin home" aria-hidden="true"><span class="pin"></span></span>', jcT("cm_key_homes"), jcT("cm_key_number")) + '</ul>' : '') +
    '<h3>' + esc(jcT("cm_key_status")) + '</h3><ul class="cmkey two" id="cmKeyStatus">' +
      JC_PLACE_STATUSES.map(function(k){ return row(jcPlacePinCopy("parks", "park", k), jcPlaceStatusText(k)); }).join("") + '</ul>' +
    '<h3>' + esc(jcT("cm_key_groups")) + '</h3><ul class="cmkey two" id="cmKeyGroups">' +
      JC_PLACE_GROUPS.map(function(g){ return row(jcPlacePinCopy(g.key, g.icon, "open"), jcPlaceGroupText(g.key)); }).join("") + '</ul>' +
    '<p class="help">' + esc(jcT("cm_key_icon")) + '</p></div>');
}

/* ---------- pins and popups ---------- */
function popDistText(pos){
  var o = jcOrigin(), d = o ? jcDistOf(o, pos) : null;
  return d === null ? '' : jcFmt(o.from === "here" ? "ev_dist_from_you" : "ev_dist_from_home", { d: "\u2066" + jcFmtDist(d) + "\u2069" });
}
function popDistHtml(pos){ var t = popDistText(pos); return t && '<div class="meta" data-dist>' + esc(t) + '</div>'; }
function popupHtml(h){
  return jcPopHtml({ head: esc(jcHomeLabel(h)), headAuto: true, lat: h.lat, lng: h.lng, acts: parcelBtn(h),
    body: '<div class="meta" dir="auto">' + esc(jcVillageName(cfg, h.village)) + '</div>' + popDistHtml(h) });
}
function statusChip(s){
  var cls = s.status === "open" ? " good" : s.status === "closed_now" ? " warn" : "";
  return '<span class="chip' + cls + '" data-status="' + s.status + '">' + esc(jcPlaceStatusText(s.status)) + '</span>';
}
function walkOnHtml(s){ return s.walkOn ? '<div class="meta" data-walkon>' + esc(jcT("bk_walk_on")) + '</div>' : ''; }
function groupKind(s){ return jcPlaceGroupText(s.grp) + " · " + jcPlaceKindText(s.kind); }
function courtUrl(id){ return "../bookings/?court=" + encodeURIComponent(id); }
/* the status first, right under the name: on a small phone the rest may need a scroll */
function spotPopupHtml(s){
  var note = spotNote(s), dist = popDistText(s);
  return jcPopHtml({ head: esc(spotName(s)), headAuto: true, lat: s.lat, lng: s.lng,
    open: s.court && !s.walkOn ? { id: s.id, label: jcT("cm_book") } : null, acts: reportBtn(s),
    body: '<div>' + statusChip(s) + '</div><div class="meta" data-kind>' + esc(s.kind === "other" ? groupKind(s) : jcPlaceKindText(s.kind)) +
        (dist && ' · <span data-dist>' + esc(dist) + '</span>') + '</div>' + saidHtml(s) + walkOnHtml(s) +
      (note ? '<div class="note" dir="auto">' + esc(note) + '</div>' : '') });
}
/* the kit's popup, narrower on a small phone: with a long name its × was outside the map (the box adds 44px, the edges 24).
   A place's can be taller than that map as well: it goes closer to the top (the buttons there are hidden meanwhile) and scrolls inside */
function popOpts(tall){
  return Object.assign({}, JC_POPUP, { maxWidth: Math.max(JC_POPUP.minWidth, Math.min(JC_POPUP.maxWidth, map.getSize().x - 70)) },
    tall ? { maxHeight: Math.max(160, map.getSize().y - 78), autoPanPaddingTopLeft: [12, 8] } : {});
}
/* a tall popup scrolled to its end: nothing more to point at */
function popEnd(b){
  if (b.classList && b.classList.contains("leaflet-popup-content")) b.classList.toggle("end", b.scrollTop + b.clientHeight >= b.scrollHeight - 2);
}
function drawMap(){
  if (typeof L === "undefined" || !el("cmMap")) return;
  /* (heard on the way down: a scroll doesn't bubble) */
  el("cmMap").addEventListener("scroll", function(e){ popEnd(e.target); }, true);
  var m = map = jcBigMap("cmMap", { cfg: cfg, layer: layer, onLayer: function(l){ layer = l; }, full: full });
  on("cmLabelsBtn", openLabels);
  function touched(){ if (map === m) moved = true; }
  ["pointerdown", "wheel", "keydown"].forEach(function(t){ m.getContainer().addEventListener(t, touched, { passive: true }); });
  m.createPane("cmMe").style.zIndex = 620;               /* over the place pins (600), under the numbers (650) and popups (700) */
  jcFindMe(m, { pane: "cmMe", alive: function(){ return map === m; }, onPos: touched, onError: function(code){ full.set(false); cmMsg(code); } });
  jcMapPopups(m, function(id){ location.href = courtUrl(id); }, { open: function(pe){
    touched();
    popEnd(popBox(pe.popup));   /* Leaflet keeps the element: opened again, it starts at the top */
  } });
  homesLayer = L.layerGroup().addTo(m);
  spotsLayer = L.layerGroup().addTo(m);
  m.on("zoomend", numbers);
  /* a turned phone, or out of Full Screen: the name and the status stay in sight */
  m.on("resize", function(){ Object.keys(spotMarks).forEach(function(k){ popFresh(spotMarks[k], true); }); });
  syncPins();
  var want = openOnMap && (openOnMap.spot ? spotMarks[openOnMap.spot] : markers[openOnMap.home]);
  openOnMap = null;
  if (want) { m.setView(want.getLatLng(), CM_NUMBER_ZOOM, { animate: false }); numbers(); want.openPopup(); }
  else fitMap();
}
function homeMark(h){
  var col = jcMapColors();
  /* Leaflet sets string content as HTML: the number is escaped. The popup is built on open (distance stays current) */
  return L.circleMarker([h.lat, h.lng], { radius: 9, weight: 3, color: col.ink, fillColor: col.accent, fillOpacity: .95 })
    .bindTooltip('<span dir="auto">' + esc(numberLabel(h)) + '</span>', { permanent: true, direction: "top", offset: [0, -10], className: "bklabel" })
    .bindPopup(function(){ return popupHtml(h); }, popOpts());
}
function spotMark(s){
  var m = L.marker([s.lat, s.lng], { icon: jcPlacePin(s.grp, s.kind, s.status), title: spotTitle(s) })
    .bindPopup(function(){
      Object.assign(m.getPopup().options, popOpts(true));   /* the map's size now, not when the pin was made: a turned phone */
      return spotPopupHtml(s);
    }, popOpts(true));
  m.cmFacts = spotFacts(s);
  return m;
}
function spotTitle(s){ return spotName(s) + " · " + jcPlaceStatusText(s.status); }
function spotFacts(s){ return JSON.stringify([s.status, s.said, s.checked]); }
/* a pin already on the map follows its place, and so does its popup, which stays open */
function spotMarkFresh(m, s){
  if (m.cmFacts === spotFacts(s)) return;
  m.cmFacts = spotFacts(s);
  m.options.title = spotTitle(s);
  m.setIcon(jcPlacePin(s.grp, s.kind, s.status));
  if (m.getElement()) m.getElement().title = m.options.title;   /* Leaflet keeps the element, and with it the old name */
  popFresh(m);
}
function popBox(p){ return p.getElement().querySelector(".leaflet-popup-content"); }
/* an open popup, built again for what is known and for the map's size now */
function popFresh(m, top){
  if (!m.isPopupOpen()) return;
  var p = m.getPopup(), keep = focusKeep();
  p.update();
  if (top) popBox(p).scrollTop = 0;
  popEnd(popBox(p));
  keep();
}
/* the pins the choices ask for: the missing ones added, the others taken off, the rest left alone (an open popup stays) */
function syncPins(){
  if (!map) return;
  function sync(items, marks, keyOf, group, shown, make, fresh){
    items.forEach(function(x){
      var k = keyOf(x), want = pinned(x) && shown(x);
      if (want && !marks[k]) marks[k] = make(x).addTo(group);
      else if (!want && marks[k]) { group.removeLayer(marks[k]); delete marks[k]; }
      else if (want && fresh) fresh(marks[k], x);
    });
  }
  sync(homes || [], markers, function(h){ return h.i; }, homesLayer, homeShown, homeMark);
  sync(spots(), spotMarks, function(s){ return s.key; }, spotsLayer, spotShown, spotMark, spotMarkFresh);
  jcMapOsmCredit(map, Object.keys(spotMarks).length > 0);
  numbers();
}
function fitMap(){
  var pts = [homesLayer, spotsLayer].reduce(function(a, g){ return a.concat(g.getLayers()); }, [])
    .map(function(l){ var p = l.getLatLng(); return [p.lat, p.lng]; });
  jcFitPins(map, pts, CM_NUMBER_ZOOM);
  numbers();
}
/* the house numbers, from CM_NUMBER_ZOOM in */
function numbers(){
  var box = el("cmMap");
  if (!map || !box) return;
  var hide = map.getZoom() < CM_NUMBER_ZOOM;
  if (box.classList.contains("nolabels") === hide) return;
  box.classList.toggle("nolabels", hide);
  if (!hide) homesLayer.eachLayer(function(l){ var t = l.getTooltip(); if (t) t.update(); });   /* placed while hidden: 0×0 */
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
  if (homesErr) return homesErrHtml();
  if (!homes) return workingHtml();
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
  if (!list.length) { box.innerHTML = '<p class="notice" id="cmNoMatch">' + esc(jcFmt("cm_no_match", { q: needle })) + '</p>' + otherHtml("places"); wireOther(); return; }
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
  box.innerHTML = (needle ? '<p class="help" id="cmCount">' + esc(list.length === 1 ? jcFmt("cm_match_1", { q: needle }) : jcFmt("cm_match", { n: list.length, q: needle })) + '</p>' : '') + otherHtml("places") +
    keys.map(function(v){
      var hs = groups[v].slice().sort(jcHomeNumCmp);          /* number order first: ties and unpinned homes keep it */
      if (org) hs = jcNear(hs, org, function(h){ return h; });
      return '<h2 class="group" data-village="' + esc(v) + '">' + esc(jcVillageName(cfg, v)) + ' · ' + esc(hs.length) + '</h2>' +
        '<ul class="bklist">' + hs.map(function(h){ return homeCard(h, dist(h)); }).join("") + '</ul>';
    }).join("");
  wireOther();
  Array.prototype.forEach.call(box.querySelectorAll("[data-showmap]"), function(b){
    b.addEventListener("click", function(){ showOnMap({ home: Number(b.dataset.showmap) }); });
  });
}
function showOnMap(what){ openOnMap = what; tab = "map"; draw(); try { window.scrollTo(0, 0); } catch(e){} }
/* one search for both tabs: under this tab's count, how many the other one has (homes: in the village picked there) */
function otherHtml(k){
  if (!q.trim()) return '';
  var n = k === "places" ? spots().filter(spotMatches).length : (homes || []).filter(matches).length;
  if (!n) return '';
  return '<p class="help" id="cmOther">' + esc(n === 1 ? jcT("cm_other_" + k + "_1") : jcFmt("cm_other_" + k, { n: n })) +
    ' — <a href="#" id="cmOtherGo" data-tab="' + k + '">' + esc(jcT("cm_see_" + k)) + '</a></p>';
}
function wireOther(){
  on("cmOtherGo", function(e){ e.preventDefault(); tab = e.currentTarget.dataset.tab; draw(); el("cmTab_" + tab).focus(); });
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

/* ---------- Places (CMP-b): as Homes, one heading per group ---------- */
function placesHtml(){
  var errs = spotErrsHtml();
  if (!spots().length) return errs + (spotsLoading() ? workingHtml() : errs ? '' : placesEmptyHtml());
  return '<div class="jcstack" id="cmPlErrs">' + errs + '</div>' +
    jcSearchHtml({ id: "cmQ", placeholder: jcT("cm_search_places"), value: q }) +
    '<div id="cmPlSortBox">' + placesSortHtml() + '</div>' +
    '<div id="cmPlList"></div>' +
    '<p class="help" id="cmOsm"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" dir="ltr">© OpenStreetMap contributors</a></p>';
}
function placesSortHtml(){ return jcSortChoiceHtml({ id: "cmPlSorted", fallback: "sort_name" }); }
function spotCard(s, d, full){
  var note = spotNote(s), pin = pinned(s), book = s.court && !s.walkOn;
  return '<li data-spot="' + esc(s.key) + '"><div class="plhead">' + jcPlacePinCopy(s.grp, s.kind, s.status) + '<div><b dir="auto">' + esc(spotName(s)) + '</b>' +
      '<div class="meta">' + esc(full ? groupKind(s) : jcPlaceKindText(s.kind)) + (d !== null ? ' · ' + distText(d) : '') + '</div></div></div>' +
    '<div>' + statusChip(s) + '</div>' + saidHtml(s) + walkOnHtml(s) +
    (note ? '<div class="meta note" dir="auto">' + esc(note) + '</div>' : '') +
    (pin ? '' : '<div class="meta" data-nopin>' + esc(jcT("cm_no_pin")) + '</div>' + askHtml("cm_rp_know", reportBtn(s, "cm_rp_drop", true))) +
    '<div class="acts">' + (pin ? jcDirLink(s.lat, s.lng) +
        '<button class="mini" type="button" data-showspot="' + esc(s.key) + '">' + esc(jcT("cm_show_map")) + '</button>' : '') +
      (book ? '<button class="mini" type="button" data-book="' + esc(s.id) + '">' + esc(jcT("cm_book")) + '</button>' : '') + reportBtn(s) + '</div></li>';
}
/* nearest first, no pin last; with nowhere to measure from: by name, no pin last */
function spotSort(list, org){
  var by = list.slice().sort(function(a, b){ return (pinned(b) - pinned(a)) || spotName(a).localeCompare(spotName(b), jcLang(), { numeric: true }); });
  return org ? jcNear(by, org, function(s){ return s; }) : by;
}
function drawPlaces(){
  var box = el("cmPlList");
  if (!box) return;
  if (el("cmPlErrs")) { el("cmPlErrs").innerHTML = spotErrsHtml(); wireRetry(); }
  var needle = q.trim(), list = spots().filter(spotMatches), org = jcOrigin();
  var working = spotsLoading() ? workingHtml() : '';     /* places or courts still to come: "no match" isn't known yet */
  if (!list.length) { box.innerHTML = (working || '<p class="notice" id="cmNoMatch">' + esc(jcFmt("cm_no_match_places", { q: needle })) + '</p>') + otherHtml("homes"); wireOther(); return; }
  function dist(s){ return org ? jcDistOf(org, s) : null; }
  function nearest(l){ var d = dist(l[0]); return d === null ? Infinity : d; }
  function cards(l, full){ return '<ul class="bklist">' + l.map(function(s){ return spotCard(s, dist(s), full); }).join("") + '</ul>'; }
  var coming = spotSort(list.filter(function(s){ return s.status === "coming"; }), org);
  var groups = JC_PLACE_GROUPS.map(function(g, i){
    return { key: g.key, i: i, list: spotSort(list.filter(function(s){ return s.grp === g.key && s.status !== "coming"; }), org) };
  }).filter(function(g){ return g.list.length; });
  if (org) groups.sort(function(a, b){ var x = nearest(a.list), y = nearest(b.list); return x === y ? a.i - b.i : x - y; });   /* as Homes: the nearest group first */
  box.innerHTML = working + (needle ? '<p class="help" id="cmCount">' + esc(jcFmt(list.length === 1 ? "cm_match_places_1" : "cm_match_places", { n: list.length, q: needle })) + '</p>' : '') + otherHtml("homes") +
    groups.map(function(g){
      return '<h2 class="group" data-group="' + g.key + '">' + esc(jcPlaceGroupText(g.key)) + ' · ' + esc(g.list.length) + '</h2>' + cards(g.list);
    }).join("") +
    (coming.length ? jcFoldHtml("cmComing", jcFmt("cm_coming_n", { n: coming.length }), cards(coming, true), { open: comingOpen || !!needle }) : '');
  var fold = el("cmComing");
  if (fold) fold.addEventListener("toggle", function(){ if (!q.trim()) comingOpen = fold.open; });   /* a search opens it by itself */
  wireOther();
  Array.prototype.forEach.call(box.querySelectorAll("[data-showspot]"), function(b){
    b.addEventListener("click", function(){ showOnMap({ spot: b.dataset.showspot }); });
  });
  Array.prototype.forEach.call(box.querySelectorAll("[data-book]"), function(b){
    b.addEventListener("click", function(){ location.href = courtUrl(b.dataset.book); });
  });
}
function wirePlaces(){
  var input = el("cmQ");
  if (input) input.addEventListener("input", function(){ q = input.value; drawPlaces(); });
  wirePlacesSort();
  drawPlaces();
}
function wirePlacesSort(){
  jcSortChoiceWire({ onNear: function(){ var b = el("cmPlSortBox"); if (!b) return; b.innerHTML = placesSortHtml(); wirePlacesSort(); drawPlaces(); },
    onError: cmMsg, alive: function(){ return current === "home" && tab === "places" && !!el("cmPlList"); } });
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

/* ---------- CMP-c: Report Status ---------- */
/* key and pin: another name for the same window ("Still Open?"), or straight to its pin step ("Drop a Pin") */
function reportBtn(s, key, pin){
  return '<button class="mini" type="button" data-report="' + esc(s.key) + '" data-as="' + (key || "cm_rp") + '"' + (pin ? ' data-pin' : '') + ' aria-haspopup="dialog">' + esc(jcT(key || "cm_rp")) + '</button>';
}
/* the button that opened a place's window, once its card or popup was drawn again: the one of the same sort, else its Report Status */
function reportAgain(key, as){
  var all = Array.prototype.filter.call(document.querySelectorAll("[data-report]"), function(b){ return b.dataset.report === key; });
  return all.filter(function(b){ return b.dataset.as === as; })[0] || all[all.length - 1];
}
/* jcFocusKeep finds a button by its id; these have none */
function focusKeep(){
  var a = document.activeElement, was = a && a.dataset, keep = jcFocusKeep();
  return function(){
    var to = was && was.report && !a.isConnected && reportAgain(was.report, was.as);
    if (to) to.focus({ preventScroll: true });
    keep();
  };
}
/* a question or a fact in words, with its button beside it */
function askHtml(key, btn, vals){ return '<div class="cmask"><span class="meta">' + esc(jcFmt(key, vals)) + '</span>' + btn + '</div>'; }
/* Open, and last checked more than 6 months ago. Only the month is known, so the month exactly 6 back doesn't count yet */
function isStale(s){
  if (s.status !== "open" || !s.checked) return false;
  var now = jcTzToday(cfg).split("-"), was = s.checked.split("-");
  return (now[0] - was[0]) * 12 + (now[1] - was[1]) > 6;
}
/* under the status: how many homes say what, with the latest date and never who; "Still Open?"; a closed court can still be booked */
function saidHtml(s){
  return Object.keys(SAID).filter(function(k){ return s.said[k]; }).map(function(k){
      var x = s.said[k], text = x.n === 1 ? jcT("cm_said_" + k + "_1") : jcFmt("cm_said_" + k, { n: x.n });
      return '<div class="meta" data-said="' + k + '">' + esc(text + (x.last ? " · " + jcDayText(x.last, { weekday: undefined }).replace(/ /g, "\u00a0") : "")) + '</div>';
    }).join("") +
    (isStale(s) ? askHtml("cm_checked", reportBtn(s, "cm_still"), { m: jcDayText(s.checked + "-15", { weekday: undefined, day: undefined, month: "long", year: "numeric" }) }) : '') +
    (s.court && !s.walkOn && s.status === "closed_now" ? '<div class="meta" data-canbook>' + esc(jcT("cm_can_book")) + '</div>' : '');
}
/* the choices: [kind, its name, what happens next]. "Not Open Yet" only on one marked Open: anywhere else it would change nothing */
function reportKinds(s){
  var open = s.status === "open", pin = pinned(s);
  return [["open", "open", open ? "open_already" : "open"]]
    .concat(open ? [["not_open", "not_open", "not_open"]] : [])
    .concat([["temp_closed", "temp_closed", s.status === "closed_now" ? "temp_closed_already" : s.status === "coming" ? "temp_closed_coming" : "temp_closed"],
      ["closed_good", "closed_good", "decides"], ["never", "never", "decides"], ["details", "details", "details"],
      pin ? ["pin", "pin", "pin"] : ["pin", "drop", "drop"]]);
}
/* what the answer did, in words. x: the place as it is now */
function reportSaid(kind, outcome, x){
  if (outcome === "to_check") return kind === "pin" ? "to_check_pin" : "to_check";
  if (["opened", "closed", "unconfirmed", "checked"].indexOf(outcome) >= 0) return outcome;
  if (kind === "open") return "one_more_open";
  if (kind === "temp_closed") return x.status === "closed_now" ? "already_closed" : x.status === "coming" ? "one_more_check" : "one_more_closed";
  return x.status === "open" ? "one_more_unconfirmed" : x.status === "unconfirmed" ? "already_unconfirmed" : "counted";   /* not_open */
}
/* A report's answer brings the place as it is now: its card, its pin and an open popup follow */
function reportShown(s, row){
  if (s.court) courtRows[s.id] = row;
  Object.assign(s, factsOf(row));
  if (current !== "home") return;
  if (tab === "map" && map) {
    drawChips(); drawCounts(); syncPins();
  }
  else if (tab === "places" && el("cmPlList")) {
    var keep = focusKeep();
    drawPlaces();
    keep();
  }
}
/* One window, as the parcel's (ntbSheet): what did you find → for a pin, where → what your answer did. Nothing is sent before Send
   Report, and a refusal leaves what was chosen, typed and pointed at. Closed while sending: the answer is said on the page. */
function reportOpen(s, opener, pinFirst){
  var name = "\u2068" + spotName(s) + "\u2069";
  var d = ntbSheet("cmReport", jcFmt(pinFirst ? "cm_rp_drop_title" : "cm_rp_title", { p: name }), "ntb_bell_close", '<div id="cmReportBody" data-no-autoreload></div>', opener);
  var body = el("cmReportBody"), kind = pinFirst ? "pin" : null, note = "", view = null, chosen = false, pm = null, sending = false;   /* chosen: the map was moved, by hand or Find Me */
  var PICK = { layer: "cmRpLayer", locate: "cmRpLocate" };
  function dropPm(){ if (pm) { var m = pm; pm = null; jcMapRemove(m); } }
  d.addEventListener("close", function(){
    dropPm();
    if (opener.isConnected) return;                     /* ntbSheet gave it the focus */
    var to = reportAgain(s.key, opener.dataset.as) || el("cmTab_" + tab);   /* the card or popup was drawn again */
    if (to) to.focus();
  });
  function shut(){ if (d.close) d.close(); else d.remove(); }
  function noHome(){
    dropPm();
    body.innerHTML = '<p id="cmReportNoHome" tabindex="-1">' + esc(jcT("cm_rp_nohome")) + '</p><div class="acts"><a class="btn" id="cmReportClaim" href="../home/">' + esc(jcT("home_claim")) + '</a></div>';
    el("cmReportNoHome").focus();
  }
  function oops(text){                                  /* the form stays as it is: only the line comes */
    var m = el("cmReportMsg");
    m.className = "msg err"; m.textContent = text;
    m.focus();
  }
  function formHtml(inner, send, other){
    return '<form id="cmReportForm" class="jcstack" novalidate>' + inner + '<p class="msg" id="cmReportMsg" role="alert" tabindex="-1"></p>' +
      '<div class="acts"><button class="btn" type="submit" id="cmReportSend">' + esc(jcT(send)) + '</button>' +
      '<button class="btn ghost" type="button" id="cmReportOther">' + esc(jcT(other)) + '</button></div></form>';
  }
  function onSubmit(fn){ el("cmReportForm").addEventListener("submit", function(e){ e.preventDefault(); fn(); }); }
  function choose(){
    dropPm();
    body.innerHTML = formHtml('<fieldset class="cmrp"><legend>' + esc(jcT("cm_rp_ask")) + '</legend>' +
      reportKinds(s).map(function(c){
        return '<label class="check"><input type="radio" name="cmRpKind" value="' + c[0] + '"' + (c[0] === kind ? ' checked' : '') + '><span>' +
          esc(jcT("cm_rp_" + c[1])) + '<small>' + esc(jcT("cm_rp_next_" + c[2])) + '</small></span></label>';
      }).join("") + '</fieldset>' +
      '<label id="cmReportNoteBox"' + (kind === "details" ? '' : ' hidden') + '>' + esc(jcT("cm_rp_note")) +
        '<textarea id="cmReportNote" maxlength="200" dir="auto" aria-describedby="cmReportNoteHelp"></textarea>' +
        '<small class="lblsub" id="cmReportNoteHelp">' + esc(jcT("cm_rp_note_help")) + '</small></label>' +
      '<p class="help">' + esc(jcT("cm_rp_see")) + '</p>', kind === "pin" ? "cm_rp_spot" : "cm_rp_send", "cm_parcel_cancel");
    var radios = Array.prototype.slice.call(body.querySelectorAll('[name="cmRpKind"]')), area = el("cmReportNote");
    area.value = note;
    area.addEventListener("input", function(){ note = area.value; });
    radios.forEach(function(r){
      r.addEventListener("change", function(){
        kind = r.value;
        el("cmReportNoteBox").hidden = kind !== "details";
        el("cmReportSend").textContent = jcT(kind === "pin" ? "cm_rp_spot" : "cm_rp_send");
        el("cmReportMsg").className = "msg";
      });
    });
    on("cmReportOther", shut);
    onSubmit(function(){
      if (!kind) return oops(jcT("cm_rp_pick"));
      if (kind === "pin") return point();
      send(null);
    });
  }
  function point(){
    var c = (cfg && cfg.map) || {}, had = pinned(s);
    body.innerHTML = formHtml('<p id="cmReportPoint" tabindex="-1">' + esc(jcT("cm_rp_point")) + '</p>' +
      jcPinPickerHtml("cmReportMap", "", "", PICK) + '<p class="help" id="cmReportFirst">' + esc(jcT(had ? "cm_rp_first_pin" : "cm_rp_first_drop")) + '</p>',
      "cm_rp_send", pinFirst ? "cm_parcel_cancel" : "cm_rp_back");
    var at = view || (had ? { c: [s.lat, s.lng], z: 18 } : { c: [c.lat || JC_MAP_HOME.lat, c.lng || JC_MAP_HOME.lng], z: Math.max(c.zoom || 15, 16) });
    var m = pm = jcPinPicker("cmReportMap", { center: at.c, zoom: at.z, locateZoom: 19, ids: PICK, alive: function(){ return pm === m; },
      onError: function(code){ if (pm === m) oops(jcErrTextFor("cm_err_", code)); }, onBusy: function(b){ jcBusy(PICK.locate, b); } });
    /* zooming, wherever the fingers or the mouse are, or the window changing size, chooses nothing */
    Object.assign(m.options, { touchZoom: "center", scrollWheelZoom: "center", doubleClickZoom: "center" });
    var start = m.getCenter();
    m.on("move", function(e){
      if (e.pinch) start = m.getCenter();   /* each pinch may round the centre by half a pixel */
      if (chosen || m.project(m.getCenter()).distanceTo(m.project(start)) <= 2) return;
      chosen = true;
      el("cmReportMsg").className = "msg";
    });
    m.on("moveend", function(){ var p = m.getCenter(); view = { c: [p.lat, p.lng], z: m.getZoom() }; });
    on("cmReportOther", pinFirst ? shut : function(){ choose(); body.querySelector("[name=cmRpKind]:checked").focus(); });
    onSubmit(function(){
      if (!chosen) return oops(jcT("cm_rp_move"));
      var p = m.getCenter();
      send([p.lat, p.lng]);
    });
    el("cmReportPoint").focus();
  }
  function hold(is){
    sending = is;
    jcBusy("cmReportSend", is);
    Array.prototype.forEach.call(body.querySelectorAll("input, textarea, #cmReportOther"), function(n){ n.disabled = is; });
  }
  function send(at){
    if (sending) return;
    if (!(state.me && state.me.home)) return noHome();
    /* the marks a copied text can carry and the server refuses */
    var text = kind === "details" ? note.replace(/[\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "").trim() : "";
    var args = { p_kind: kind, p_note: text || null, p_lat: at ? at[0] : null, p_lng: at ? at[1] : null }, sent = kind;
    el("cmReportMsg").className = "msg";
    hold(true);
    rpc(s.court ? "jc_court_report" : "jc_place_report", Object.assign(s.court ? { p_facility: s.id } : { p_place: s.id }, args)).then(function(r){
      var row = hObj(r && r.place);
      if (row) reportShown(s, row);
      var said = jcT("cm_rp_did_" + reportSaid(sent, r && r.outcome, s));
      if (!d.isConnected) { full.set(false); return jcSay("ok", said); }
      dropPm();
      body.innerHTML = '<p class="msg ok" id="cmReportMsg" role="status" tabindex="-1">' + esc(said) + '</p>';
      el("cmReportMsg").focus();
    }, function(e){
      var code = (e && e.code) || "UNKNOWN", why = jcObj(e && e.detail) && e.detail.details;
      if (jcObj(e && e.detail) && e.detail.code === "42501") code = "NOT_SIGNED_IN";   /* the session ended: these RPCs are closed to anyone signed out */
      var said = code === "RATE_LIMITED" && jcIsDate(why) ? jcFmt("cm_rp_err_limit", { d: jcDayText(why) })
        : code === "BAD_FIELDS" && why === "pin" ? jcT("cm_rp_err_far") : jcErrTextFor("cm_rp_err_", code);
      if (!d.isConnected) { full.set(false); return jcSay("err", said); }
      hold(false);
      if (code === "NO_HOME") return noHome();
      oops(said);
    });
  }
  if (!(state.me && state.me.home)) noHome();
  else if (pinFirst) point();
  else choose();
}
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest("[data-report]"), s = b && spots().filter(function(x){ return x.key === b.dataset.report; })[0];
  if (s) reportOpen(s, b, "pin" in b.dataset);
});

/* ---------- Info (the rows, a page and its buttons: assets/info-pages.js) ---------- */
function infoHtml(){
  var borrow = jcModuleOn(cfg, "borrow") ? '<li><a class="setrow" id="cmBorrow" href="../marketplace/?tab=borrow"><span><b>' + esc(jcT("cm_borrow_title")) +
    '</b><small>' + esc(jcT("cm_borrow_line")) + '</small></span>' + JC_INFO_CHEVRON + '</a></li>' : '';
  var foot = '<p class="help" id="cmInfoFoot">' + esc(jcT("cm_info_foot")) + ' <a href="../home/#feedback" id="cmTellUs">' + esc(jcT("cm_tell_us")) + '</a></p>';
  if (pagesErr) return (borrow ? '<ul class="setrows" id="cmInfo">' + borrow + '</ul>' : '') + errHtml("cmInfoErr", pagesErr) + foot;
  if (!pages) return '<p class="help">' + esc(jcT("working")) + '</p>';
  return (borrow || pages.length ? '<ul class="setrows" id="cmInfo">' + borrow + jcInfoRowsHtml(pages) + '</ul>' : '') +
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

/* ---------- views ---------- */
function redrawIf(t){ return function(){ if (current === "home" && tab === t) draw(); }; }
function tabs(){ return homesOn() ? ["map", "homes", "places", "info"] : ["map", "places", "info"]; }
var VIEWS = {
  off: function(){
    jcBack(null);
    jcSectionOff("community", "cmOff", cfg, state && state.me, paint);
  },
  fail: function(){                            /* the settings can't be read: not the same as switched off (RB3-j) */
    jcBack(null);
    el("view").innerHTML = jcModHead("community", jcModTitle("community")) + jcFailHtml("cmRetry", jcT("blk_fail"));
    on("cmRetry", jcWaitRetry);
  },
  home: function(){
    jcBack(null);
    dropMap();
    document.body.classList.remove("mapfull");
    forced = tab === "map" ? openOnMap : null;
    var body = tab === "map" ? mapHtml() : tab === "homes" ? homesHtml() : tab === "places" ? placesHtml() : infoHtml();
    el("view").innerHTML = jcModHead("community", jcModTitle("community")) + jcMsgBox() + jcIntroHtml("community") +
      jcTabsHtml("cmTab_", tabs(), tab, function(k){ return jcT("cm_tab_" + k); }, jcModTitle("community"), "cmPanel") +
      '<div ' + jcTabPanel("cmTab_", tab, "cmPanel") + '><div class="jcstack">' + body + '</div></div>';
    jcTabsWire("cmTab_", tabs(), function(k){ tab = k; draw(); });
    if (tab === "map") { wireLines(); drawChips(); if (mapWanted()) drawMap(); }
    else if (tab === "homes") { wireRetry(); if (homes && homes.length) wireHomes(); }
    else if (tab === "places") { wireRetry(); if (spots().length) wirePlaces(); }
    else wireInfo();
  },
  page: function(){
    dropMap();
    var p = (pages || []).filter(function(x){ return x.id === pageId; })[0];
    if (!p) { current = "home"; tab = "info"; return show("home"); }
    jcBack(function(){ tab = "info"; show("home"); }, "cm_back_info");
    el("view").innerHTML = jcInfoPageHtml(p, "cm_updated_on", cfg) + jcMsgBox();
    jcInfoFillRows(p);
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
    if (!cfg) return show("fail");
    if (!jcModuleOn(cfg, "community")) return show("off");   /* the kill switch: nothing asked of the server */
    jcHit("community");
    show("home");
    return Promise.all([homesOn() ? loadHomes().then(arrived) : null, loadPlaces().then(arrived), loadCourts().then(arrived),
                        loadPages().then(redrawIf("info"))]);
  });
}, function(e){
  el("view").innerHTML = jcMsgBox();
  cmMsg((e && e.code) || "UNKNOWN");
});
