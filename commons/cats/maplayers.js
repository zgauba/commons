/* IM-1 — the programme's Stations map grows layers (docs/plans/IM-incident-map.md; contract docs/plans/IM-1-contract.md).
   Pills Stations · Sightings (several at once: jcChipsHtml multi) and, while Sightings is on, the period 30 days ·
   90 days · 12 months · All. Sightings come from jc_cat_map_points (programme only; hidden ones never sent), fetched on a
   pill tap, never polled. A sighting without its own pin is drawn at its station; one with an area only isn't drawn and
   the count line says how many. Toggling changes the layers on the map in place: the view isn't refitted.
   Residents never see any of this (cats.js calls it for the programme only). Loaded before log.js and cats.js.
   IM-2 (docs/plans/IM-2-contract.md): a third pill, Colonies — sightings flagged "new colony" (always their own pin),
   drawn as a round pin with the headcount inside; Sightings then shows the sightings that aren't colonies.
   IM-4 (docs/plans/IM-4-contract.md): a fourth pill, Incidents — road incidents (jc_cat_incident_points), a "!" pin
   whose popup gives the outcome, cat or description, day and time. Residents get pills too, Stations · Incidents,
   Incidents off at start: their pins and a dated list under the map come from jc_cat_incidents_public (outcome and day
   only, pins rounded by the server). The period pills are shared. */

var MAP_LAYERS = ["stations", "sightings", "colonies", "incidents"], MAP_PERIODS = ["30", "90", "365", "all"];
var RES_LAYERS = ["stations", "incidents"];                       /* IM-4: residents (the sightings reads are programme-only) */
var mapOn = ["stations"], mapPeriod = "90";
var mp = null;                        /* the sightings: { period, loading } | { period, data } | { period, err } */
var mi = null;                        /* IM-4: the incidents, the same shape */
var stGroup = null, siGroup = null, incGroup = null;   /* the layers on the map drawn now (drawStations) */

function mapLayerOn(k){ return mapOn.indexOf(k) >= 0; }
function mapWantsPoints(){ return !!prog && (mapLayerOn("sightings") || mapLayerOn("colonies")); }   /* IM-2: either needs the fetch */
function mapWantsAny(){ return mapWantsPoints() || mapLayerOn("incidents"); }                      /* IM-4: the period applies */
function mapLayers(){ return prog ? MAP_LAYERS : RES_LAYERS; }
function isColony(p){ return p.new_colony === true; }
/* the points the pills turned on (IM-2): colonies under Colonies, the rest under Sightings */
function mapShown(){
  return mapPoints().filter(function(p){ return isColony(p) ? mapLayerOn("colonies") : mapLayerOn("sightings"); });
}
function mapReset(){ mp = null; mi = null; }   /* a new or hidden entry: fetch again next time (logReset) */
function mapPoints(){
  var d = mp && mp.period === mapPeriod && mp.data;
  return d ? (Array.isArray(d.points) ? d.points : []).filter(function(p){ return hObj(p) && typeof p.id === "string" && finite(p.lat) && finite(p.lng); }) : [];
}
function mapCountText(){
  var pts = mapWantsPoints(), inc = mapLayerOn("incidents");
  if ((pts && (!mp || mp.period !== mapPeriod || mp.loading)) || (inc && (!mi || mi.period !== mapPeriod || mi.loading))) return jcT("working");
  if ((pts && mp.err) || (inc && mi.err)) return "";              /* the message line says why */
  var parts = [], trunc = false;
  if (pts) {
    var d = mp.data, si = mapLayerOn("sightings"), co = mapLayerOn("colonies");
    var unplaced = si && finite(d.unplaced) ? d.unplaced : 0;    /* a colony always has its pin: only sightings lack one */
    var n = si ? mapPoints().filter(function(p){ return !isColony(p); }).length + unplaced : 0;
    var c = co ? mapPoints().filter(isColony).length : 0;
    if (!n && !c) parts.push(jcT(si && co ? "ca_m_none_both" : co ? "ca_m_none_col" : "ca_m_none"));
    else parts.push(si ? jcFmt(n === 1 ? "ca_m_n1" : "ca_m_n", { n: n }) : "", co ? jcFmt(c === 1 ? "ca_m_c1" : "ca_m_c", { n: c }) : "",
                    unplaced ? jcFmt("ca_m_unplaced", { n: unplaced }) : "");
    trunc = d.truncated === true;
  }
  if (inc) {                                                        /* IM-4 */
    var k = incPoints().length;
    parts.push(k ? jcFmt(k === 1 ? "ca_m_i1" : "ca_m_i", { n: k }) : jcT("ca_m_none_inc"));
    trunc = trunc || mi.data.truncated === true;
  }
  if (trunc) parts.push(jcT("ca_m_trunc"));
  return parts.filter(Boolean).join(" · ");
}
function mapCtlInner(){
  return '<p class="help" id="caMapHelp">' + esc(jcT("ca_m_help")) + '</p>' +
    jcChipsHtml({ id: "caLayers", prefix: "caLy_", label: jcT("ca_m_layers"), multi: true, current: mapOn,
      items: mapLayers().map(function(k){ return { key: k, text: jcT("ca_m_ly_" + k) }; }) }) +
    (mapWantsAny() ? jcChipsHtml({ id: "caPeriod", prefix: "caPd_", label: jcT("ca_m_period"), current: mapPeriod,
        items: MAP_PERIODS.map(function(k){ return { key: k, text: jcT("ca_m_pd_" + k) }; }) }) +
      '<p class="help" id="caMapCount" role="status">' + esc(mapCountText()) + '</p>' : '');
}
function mapCtlHtml(){ return '<div class="jcstack" id="caMapCtl">' + mapCtlInner() + '</div>'; }
function mapCtlWire(){
  jcChipsWire("caLayers", "caLy_", function(k){
    if (mapLayerOn(k)) mapOn = mapOn.filter(function(x){ return x !== k; }); else mapOn = mapOn.concat([k]);
    if (k === "incidents") { if (mapLayerOn(k) && (!mi || mi.period !== mapPeriod || mi.err)) incFetch(); }   /* IM-4 */
    else if (k !== "stations" && mapLayerOn(k) && (!mp || mp.period !== mapPeriod || mp.err)) mapFetch();
    mapApply();
  });
  jcChipsWire("caPeriod", "caPd_", function(k){
    if (k === mapPeriod) return;
    mapPeriod = k;
    if (mapWantsPoints()) mapFetch();
    if (mapLayerOn("incidents")) incFetch();                        /* IM-4 */
    mapApply();
  });
}
function mapFetch(){
  var p = mapPeriod, me = mp = { period: p, loading: true };
  rpc("jc_cat_map_points", { p_days: p === "all" ? null : Number(p) }).then(function(d){
    if (mp !== me) return;
    mp = { period: p, data: hObj(d) ? d : { points: [] } };
    mapApply(true);
  }, function(e){
    if (mp !== me) return;
    mp = { period: p, err: (e && e.code) || "UNKNOWN" };
    mapApply(true); caMsg(mp.err);
  });
}
/* the controls and both layers, on the map drawn now (no redraw of the page, no refit).
   late: a reply arrived — only the count line changes, so the pill that has focus stays (code review M1) */
function mapApply(late){
  var box = el("caMapCtl"), cnt = el("caMapCount"), ib = el("caIncBox");
  if (late && cnt) cnt.textContent = mapCountText();
  else if (box) { box.innerHTML = mapCtlInner(); mapCtlWire(); }
  if (ib) ib.innerHTML = incListHtml();                              /* IM-4: residents' list under the map */
  if (!smap || !stGroup || !siGroup || !incGroup) return;
  siGroup.clearLayers(); incGroup.clearLayers();
  mapShown().forEach(function(p){ (isColony(p) ? colonyPin(p) : sightingPin(p)).addTo(siGroup); });
  incShown().forEach(function(p){ incidentPin(p).addTo(incGroup); });
  [[siGroup, "points"], [incGroup, "incidents"], [stGroup, "stations"]].forEach(function(x){      /* points first: the stations sit on top */
    if (x[1] === "points" ? mapWantsPoints() : mapLayerOn(x[1])) { if (!smap.hasLayer(x[0])) x[0].addTo(smap); } else if (smap.hasLayer(x[0])) smap.removeLayer(x[0]);
  });
  if (mapLayerOn("stations") && smap.hasLayer(stGroup)) stGroup.eachLayer(function(l){ if (l.bringToFront) l.bringToFront(); });
  /* UI review U2: sightings just arrived and some are off screen → widen to show every visible pin; never on a toggle,
     never when they are all in view already (the map doesn't jump) */
  var pts = mapShown().concat(incShown()).map(function(p){ return [p.lat, p.lng]; });
  if (late && pts.length) {
    var b = smap.getBounds();
    if (pts.some(function(q){ return !b.contains(q); })) {
      if (mapLayerOn("stations")) stationsOf(prog || places).filter(function(s){ return s.archived !== true; }).forEach(function(s){ pts.push([s.lat, s.lng]); });
      jcFitPins(smap, pts);
    }
  }
}
/* UI review U1: a sighting placed at a station sits under the station's dot, so the station's popup counts them */
function stationSightN(id){
  return mapLayerOn("sightings") ? mapPoints().filter(function(p){ return !isColony(p) && p.placed === "station" && p.station_id === id; }).length : 0;
}
/* a sighting: a small light dot (stations are big and green: size and fill differ, never colour alone); the popup
   names the cat or the description, the day, and the station it was placed at */
function sightingPin(p){
  var col = jcMapColors();
  var cat = hObj(p.cat) && typeof p.cat.id === "string" ? p.cat : null;
  var st = p.placed === "station" && prog ? stationsOf(prog).filter(function(s){ return s.id === p.station_id; })[0] : null;
  var head = cat ? [cat.code, cat.name].filter(Boolean).join(" · ") : (typeof p.description === "string" && p.description ? p.description : jcT("ca_s_unknown"));
  var body = '<div class="meta">' + esc(jcFmt("ca_m_seen", { d: dayOf(p.seen_at) })) + '</div>' +
    (headN(p) ? '<div class="meta">' + esc(headText(p.headcount)) + '</div>' : '') +
    (st ? '<div class="meta" dir="auto">' + esc(jcFmt("ca_m_at_station", { s: stationTitle(st, true) })) + '</div>' : '');
  return L.circleMarker([p.lat, p.lng], { radius: 6, weight: 2, color: col.accent, fillColor: col.ink, fillOpacity: .95, className: "caSightPin" })
    .bindPopup(jcPopHtml({ head: esc(head), headAuto: true, body: body,
      acts: (st ? '' : jcMapLink(p.lat, p.lng, "mini")) +
        (cat ? '<button type="button" class="mini" data-popcat="' + esc(cat.id) + '" dir="auto">' + esc(jcT("ca_m_open_cat")) + '</button>' : '') }), JC_POPUP);
}
/* IM-2: the headcount, when there is one (a whole number 1–200 from the server; anything else is ignored) */
function headN(p){ return typeof p.headcount === "number" && p.headcount >= 1 && p.headcount <= 200 && p.headcount % 1 === 0 ? p.headcount : 0; }
function headText(n){ return n === 1 ? jcT("ca_l_headcount_1") : jcFmt("ca_l_headcount", { n: n }); }
/* IM-2: a new colony — a round pin with the headcount inside (bigger than a sighting dot, a number in it: never colour
   alone); the popup says "New colony · 6 cats", what was written about it and the day */
function colonyPin(p){
  var n = headN(p), cat = hObj(p.cat) && typeof p.cat.id === "string" ? p.cat : null;
  var desc = typeof p.description === "string" && p.description ? p.description : "";
  var body = (desc ? '<div dir="auto">' + esc(desc) + '</div>' : '') +
    (cat ? '<div class="meta" dir="auto">' + esc([cat.code, cat.name].filter(Boolean).join(" · ")) + '</div>' : '') +
    '<div class="meta">' + esc(jcFmt("ca_m_seen", { d: dayOf(p.seen_at) })) + '</div>';
  return L.marker([p.lat, p.lng], { icon: jcGlyphPin({ inner: n ? String(n) : "", cls: " caColony", size: 28 }), keyboard: true,
      title: n ? jcFmt("ca_m_colony", { n: n }) : jcT("ca_s_colony") })
    .bindPopup(jcPopHtml({ head: esc(n ? jcFmt("ca_m_colony", { n: n }) : jcT("ca_s_colony")), body: body,
      acts: jcMapLink(p.lat, p.lng, "mini") +
        (cat ? '<button type="button" class="mini" data-popcat="' + esc(cat.id) + '" dir="auto">' + esc(jcT("ca_m_open_cat")) + '</button>' : '') }), JC_POPUP);
}

/* ---------- IM-4: road incidents ---------- */
/* the programme gets points (jc_cat_incident_points); residents get items (jc_cat_incidents_public: lat, lng, day,
   outcome only). Same filter: an entry without a usable pin is never drawn */
function incPoints(){
  var d = mi && mi.period === mapPeriod && mi.data;
  var list = d ? (prog ? d.points : d.items) : null;
  return (Array.isArray(list) ? list : []).filter(function(p){ return hObj(p) && finite(p.lat) && finite(p.lng); });
}
function incShown(){ return mapLayerOn("incidents") ? incPoints() : []; }
function incFetch(){
  var p = mapPeriod, me = mi = { period: p, loading: true };
  rpc(prog ? "jc_cat_incident_points" : "jc_cat_incidents_public", { p_days: p === "all" ? null : Number(p) }).then(function(d){
    if (mi !== me) return;
    mi = { period: p, data: hObj(d) ? d : {} };
    mapApply(true);
  }, function(e){
    if (mi !== me) return;
    mi = { period: p, err: (e && e.code) || "UNKNOWN" };
    mapApply(true); caMsg(mi.err);
  });
}
/* the day an incident happened: residents get the day itself, the programme the instant (day + time) */
function incDay(p){ return typeof p.day === "string" ? dateText(p.day) : typeof p.happened_at === "string" ? dayOf(p.happened_at) : ""; }
/* one shape for every incident ("!" in a pin: never the sighting dot or the numbered colony pin); the outcome is in
   words in the popup and the pin's title, never shape or colour alone */
function incidentPin(p){
  var out = incOutText(p.outcome) || jcT("ca_l_incident");
  var body;
  if (prog) {
    var cat = hObj(p.cat) && typeof p.cat.id === "string" ? p.cat : null;
    var who = cat ? [cat.code, cat.name].filter(Boolean).join(" · ") : typeof p.description === "string" ? p.description : "";
    body = (who ? '<div dir="auto">' + esc(who) + '</div>' : '') +
      '<div class="meta">' + esc(incDay(p) + (typeof p.happened_at === "string" ? " " + jcClock(p.happened_at, cfg) : "")) + '</div>';
    return L.marker([p.lat, p.lng], { icon: jcGlyphPin({ inner: "!", cls: " caInc", size: 26 }), keyboard: true, title: out })
      .bindPopup(jcPopHtml({ head: esc(out), body: body, acts: jcMapLink(p.lat, p.lng, "mini") +
        (cat ? '<button type="button" class="mini" data-popcat="' + esc(cat.id) + '" dir="auto">' + esc(jcT("ca_m_open_cat")) + '</button>' : '') }), JC_POPUP);
  }
  body = '<div class="meta">' + esc(incDay(p)) + '</div>';                         /* residents: the day, nothing else */
  return L.marker([p.lat, p.lng], { icon: jcGlyphPin({ inner: "!", cls: " caInc", size: 26 }), keyboard: true, title: out })
    .bindPopup(jcPopHtml({ head: esc(out), body: body }), JC_POPUP);
}
/* residents: the incidents in the period under the map, newest first as the server sends them ("the map is never the
   only way", design §6), as record rows like a cat's status history (design.md "Record rows"): outcome, then the day.
   Empty, loading or failed: nothing here (the count line / message say it) */
function incListHtml(){
  if (prog || !mapLayerOn("incidents") || !mi || mi.period !== mapPeriod || mi.loading || mi.err) return "";
  var pts = incPoints();
  if (!pts.length) return "";
  return '<h2 class="group">' + esc(jcT("ca_m_inc_list")) + '</h2><ul class="care" id="caIncList">' + pts.map(function(p){
    return '<li><span class="nm" data-iout-row>' + esc(incOutText(p.outcome)) + '</span><span class="st">' + esc(incDay(p)) + '</span></li>';
  }).join("") + '</ul>';
}


/* ---------- the map key ("Map Labels", the Events key window: jcKeySheet) ----------
   One chip per kind of mark the viewer's map can show, under its layer's name (the programme: stations, a station with
   a missing cat, sightings, colonies, incidents; residents: stations and incidents), each with a small copy of the mark. */
function mapKeyHtml(){
  function chip(sw, key){ return '<span class="chip"><span class="caKeySw" aria-hidden="true">' + sw + '</span><span>' + esc(jcT(key)) + '</span></span>'; }
  var marks = {
    stations: [chip('<span class="caKeyDot"></span>', "ca_k_station")].concat(prog ? [chip('<span class="caKeyDot caKeyMiss"></span>', "ca_k_station_missing")] : []),
    sightings: [chip('<span class="caKeySi"></span>', "ca_k_sighting")],
    colonies: [chip('<span class="pin caColony">3</span>', "ca_k_colony")],
    incidents: [chip('<span class="pin caInc">!</span>', "ca_k_incident")]
  };
  /* a heading per layer, named as its pill (the Events key's heading-per-row) */
  return '<div class="legend" id="caKey">' + mapLayers().map(function(k){
    return '<h3>' + esc(jcT("ca_m_ly_" + k)) + '</h3><div class="row">' + marks[k].join("") + '</div>';
  }).join("") + '</div>';
}
function mapKeyBtnHtml(){ return '<button type="button" class="lang" id="caLabelsBtn" aria-haspopup="dialog">' + esc(jcT("ev_labels")) + '</button>'; }
function mapKeyWire(){
  var b = el("caLabelsBtn");
  if (b) b.addEventListener("click", function(){ jcKeySheet("caLabels", mapKeyHtml()); });
}
