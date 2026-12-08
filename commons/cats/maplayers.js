/* IM-1 — the programme's Stations map grows layers (docs/plans/IM-incident-map.md; contract docs/plans/IM-1-contract.md).
   Pills Stations · Sightings (several at once: jcChipsHtml multi) and, while Sightings is on, the period 30 days ·
   90 days · 12 months · All. Sightings come from jc_cat_map_points (programme only; hidden ones never sent), fetched on a
   pill tap, never polled. A sighting without its own pin is drawn at its station; one with an area only isn't drawn and
   the count line says how many. Toggling changes the layers on the map in place: the view isn't refitted.
   Residents never see any of this (cats.js calls it for the programme only). Loaded before log.js and cats.js. */

var MAP_LAYERS = ["stations", "sightings"], MAP_PERIODS = ["30", "90", "365", "all"];
var mapOn = ["stations"], mapPeriod = "90";
var mp = null;                        /* the sightings: { period, loading } | { period, data } | { period, err } */
var stGroup = null, siGroup = null;   /* the two layers on the map drawn now (drawStations) */

function mapLayerOn(k){ return mapOn.indexOf(k) >= 0; }
function mapReset(){ mp = null; }     /* a new or hidden sighting: fetch again next time (logReset) */
function mapPoints(){
  var d = mp && mp.period === mapPeriod && mp.data;
  return d ? (Array.isArray(d.points) ? d.points : []).filter(function(p){ return hObj(p) && typeof p.id === "string" && finite(p.lat) && finite(p.lng); }) : [];
}
function mapCountText(){
  if (!mp || mp.period !== mapPeriod || mp.loading) return jcT("working");
  if (mp.err) return "";                                            /* the message line says why */
  var d = mp.data, unplaced = finite(d.unplaced) ? d.unplaced : 0, n = mapPoints().length + unplaced;
  if (!n) return jcT("ca_m_none");
  return [jcFmt(n === 1 ? "ca_m_n1" : "ca_m_n", { n: n }),
          unplaced ? jcFmt("ca_m_unplaced", { n: unplaced }) : "",
          d.truncated === true ? jcT("ca_m_trunc") : ""].filter(Boolean).join(" · ");
}
function mapCtlInner(){
  return '<p class="help" id="caMapHelp">' + esc(jcT("ca_m_help")) + '</p>' +
    jcChipsHtml({ id: "caLayers", prefix: "caLy_", label: jcT("ca_m_layers"), multi: true, current: mapOn,
      items: MAP_LAYERS.map(function(k){ return { key: k, text: jcT("ca_m_ly_" + k) }; }) }) +
    (mapLayerOn("sightings") ? jcChipsHtml({ id: "caPeriod", prefix: "caPd_", label: jcT("ca_m_period"), current: mapPeriod,
        items: MAP_PERIODS.map(function(k){ return { key: k, text: jcT("ca_m_pd_" + k) }; }) }) +
      '<p class="help" id="caMapCount" role="status">' + esc(mapCountText()) + '</p>' : '');
}
function mapCtlHtml(){ return '<div class="jcstack" id="caMapCtl">' + mapCtlInner() + '</div>'; }
function mapCtlWire(){
  jcChipsWire("caLayers", "caLy_", function(k){
    if (mapLayerOn(k)) mapOn = mapOn.filter(function(x){ return x !== k; }); else mapOn = mapOn.concat([k]);
    if (k === "sightings" && mapLayerOn(k) && (!mp || mp.period !== mapPeriod || mp.err)) mapFetch();
    mapApply();
  });
  jcChipsWire("caPeriod", "caPd_", function(k){
    if (k === mapPeriod) return;
    mapPeriod = k; mapFetch(); mapApply();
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
  var box = el("caMapCtl"), cnt = el("caMapCount");
  if (late && cnt) cnt.textContent = mapCountText();
  else if (box) { box.innerHTML = mapCtlInner(); mapCtlWire(); }
  if (!smap || !stGroup || !siGroup) return;
  siGroup.clearLayers();
  if (mapLayerOn("sightings")) mapPoints().forEach(function(p){ sightingPin(p).addTo(siGroup); });
  [[siGroup, "sightings"], [stGroup, "stations"]].forEach(function(x){      /* sightings first: the stations sit on top */
    if (mapLayerOn(x[1])) { if (!smap.hasLayer(x[0])) x[0].addTo(smap); } else if (smap.hasLayer(x[0])) smap.removeLayer(x[0]);
  });
  if (mapLayerOn("stations") && smap.hasLayer(stGroup)) stGroup.eachLayer(function(l){ if (l.bringToFront) l.bringToFront(); });
  /* UI review U2: sightings just arrived and some are off screen → widen to show every visible pin; never on a toggle,
     never when they are all in view already (the map doesn't jump) */
  var pts = mapPoints().map(function(p){ return [p.lat, p.lng]; });
  if (late && mapLayerOn("sightings") && pts.length) {
    var b = smap.getBounds();
    if (pts.some(function(q){ return !b.contains(q); })) {
      if (mapLayerOn("stations")) stationsOf(prog).filter(function(s){ return s.archived !== true; }).forEach(function(s){ pts.push([s.lat, s.lng]); });
      jcFitPins(smap, pts);
    }
  }
}
/* UI review U1: a sighting placed at a station sits under the station's dot, so the station's popup counts them */
function stationSightN(id){
  return mapLayerOn("sightings") ? mapPoints().filter(function(p){ return p.placed === "station" && p.station_id === id; }).length : 0;
}
/* a sighting: a small light dot (stations are big and green: size and fill differ, never colour alone); the popup
   names the cat or the description, the day, and the station it was placed at */
function sightingPin(p){
  var col = jcMapColors();
  var cat = hObj(p.cat) && typeof p.cat.id === "string" ? p.cat : null;
  var st = p.placed === "station" && prog ? stationsOf(prog).filter(function(s){ return s.id === p.station_id; })[0] : null;
  var head = cat ? [cat.code, cat.name].filter(Boolean).join(" · ") : (typeof p.description === "string" && p.description ? p.description : jcT("ca_s_unknown"));
  var body = '<div class="meta">' + esc(jcFmt("ca_m_seen", { d: dayOf(p.seen_at) })) + '</div>' +
    (st ? '<div class="meta" dir="auto">' + esc(jcFmt("ca_m_at_station", { s: stationTitle(st, true) })) + '</div>' : '');
  return L.circleMarker([p.lat, p.lng], { radius: 6, weight: 2, color: col.accent, fillColor: col.ink, fillOpacity: .95, className: "caSightPin" })
    .bindPopup(jcPopHtml({ head: esc(head), headAuto: true, body: body,
      acts: (st ? '' : jcMapLink(p.lat, p.lng, "mini")) +
        (cat ? '<button type="button" class="mini" data-popcat="' + esc(cat.id) + '" dir="auto">' + esc(jcT("ca_m_open_cat")) + '</button>' : '') }), JC_POPUP);
}
