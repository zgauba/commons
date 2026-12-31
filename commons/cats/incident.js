/* Cats page — IM-4 road incidents in the app (server 20261208190000_im3_cat_incidents.sql, IM-3 #18; contract
   docs/plans/IM-4-contract.md). Loaded BEFORE maplayers.js, log.js and cats.js (definitions only, nothing runs at load)
   and uses their state and helpers at call time.
   - volunteers and coordinators log an incident on the one "Log activity" screen (kind "Road Incident"): the cat (from
     the register, or described), what happened (Injured · Killed · Near Miss), when, where (a pin, required), a note →
     jc_cat_incident_add. A coordinator's Killed with a register cat marks the cat Deceased on the server: the page asks
     first, naming the cat and the date (premortem #1);
   - an incident in the Activity lists (incItemHtml / incActs, used by log.js logItem): outcome in words, the cat or the
     description, Edited; coordinators get Edit (the same form, filled in → jc_cat_incident_edit with the changed fields
     only) and, on a volunteer's Killed entry, "Mark ⟨cat⟩ Deceased" (jc_cat_incident_mark_deceased).
   The maps (programme layer, residents' layer + list) are in maplayers.js. Every rule is the server's; the page only
   words it and stops the obvious mistakes before sending. */

var INC_OUT = ["injured", "killed", "near_miss"];
var INC_FROM = Date.parse("2024-01-01T00:00:00+04:00");   /* coordinators may date an incident back to here (IM-3 decision 4) */
/* code review M1: the register is read again only after the write landed, and the cat page redraws if it is showing */
function incRegReload(okKey){
  rpc("jc_cat_register").then(function(r){ reg = r; if (current === "cat") { draw(); jcShowOk(jcT(okKey)); } }, function(){});   /* the redraw clears the line: say it again */
}
var nd = null;   /* the incident form's draft: { id (edit) | null, orig, cat_id, desc, outcome, when, w (where.js), note, back } */

function incOutText(o){ return lab("ca_in_o_", INC_OUT, o); }
function incCatName(c){ return hObj(c) ? [c.code, c.name].filter(Boolean).join(" ") : ""; }
/* "YYYY-MM-DDTHH:MM" on this phone's clock, for datetime-local (the server stores the instant; toISOString sends it) */
function incLocal(t){
  var d = new Date(t), pad = function(n){ return ("0" + n).slice(-2); };
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
}

/* it: an Activity entry to edit (coordinators), or none for a new one */
function openIncident(back, it){
  var ed0 = hObj(it) && typeof it.id === "string";
  var t = ed0 && typeof it.happened_at === "string" ? Date.parse(it.happened_at) : Date.now();
  nd = { id: ed0 ? it.id : null, cat_id: ed0 && hObj(it.cat) ? it.cat.id : "", desc: ed0 && typeof it.description === "string" ? it.description : "",
         outcome: ed0 && INC_OUT.indexOf(it.outcome) >= 0 ? it.outcome : "", when: incLocal(isFinite(t) ? t : Date.now()),
         w: ed0 && finite(it.lat) && finite(it.lng) ? { lat: it.lat, lng: it.lng, picking: false } : { lat: null, lng: null, picking: false },
         note: ed0 && typeof it.note === "string" ? it.note : "", back: back || { to: "log" } };
  nd.orig = ed0 ? { cat_id: nd.cat_id, desc: nd.desc, outcome: nd.outcome, when: nd.when, lat: nd.w.lat, lng: nd.w.lng, note: nd.note } : null;
  prWant();                                              /* CC-8c: the line to Protocols */
  show("incident");
  try { window.scrollTo(0, 0); } catch(e){}
}
function incBack(){ var b = nd ? nd.back : null; nd = null; logBack(b || { to: "log" }); }
/* a server refusal: a coordinator's out-of-range date gets the coordinator's words (the 14-day message is a volunteer's) */
function incMsg(e){ var c = (e && e.code) || "UNKNOWN"; caMsg(c === "BAD_DATE" && canEditCats() ? "BAD_DATE_INC" : c === "NO_PIN" ? "NO_PIN_INC" : c); }

function incidentView(){
  if (!nd || !reg || !prog) { nd = null; return show("home"); }
  takeMap();
  jcBack(incBack);
  var n = nd, off = busy ? ' disabled' : '', coord = canEditCats();
  var live = catsList(reg).filter(function(c){ return !merged(c) || c.id === n.cat_id; });
  el("view").innerHTML = '<h1>' + esc(jcT(n.id ? "ca_in_edit_h" : "ca_l_log")) + '</h1>' + prLineHtml() + msgBox() +
    '<form class="panel" id="caIncForm" novalidate>' + (n.id ? '' : kindHtml("incident", off)) +
    '<label>' + esc(jcT("ca_s_cat")) + '<select id="caICat"' + off + '><option value="">' + esc(jcT("ca_s_unknown")) + '</option>' +
      live.map(function(c){ return '<option value="' + esc(c.id) + '"' + (c.id === n.cat_id ? ' selected' : '') + '>' + esc([c.code, c.name].filter(Boolean).join(" · ")) + '</option>'; }).join("") + '</select></label>' +
    '<div class="jcstack" id="caIDescBox"' + (n.cat_id ? ' hidden' : '') + '><label>' + esc(jcT("ca_s_desc")) +
      '<input type="text" id="caIDesc" maxlength="200" dir="auto" autocomplete="off" aria-describedby="caIDescHelp"' + off + '></label>' +
      '<p class="help" id="caIDescHelp">' + esc(jcT("ca_s_desc_help")) + '</p></div>' +
    jcPillsHtml({ id: "caIOut", legend: jcT("ca_in_out"), attr: "data-iout", idPrefix: "caIOut_", pressed: n.outcome, off: off,
      items: INC_OUT.map(function(k){ return { value: k, text: jcT("ca_in_o_" + k) }; }) }) +
    '<label>' + esc(jcT("ca_s_when")) + '<input type="datetime-local" id="caIWhen" min="' + esc(coord ? "2024-01-01T00:00" : incLocal(Date.now() - 14 * 864e5)) +
      '" value="' + esc(n.when) + '"' + off + '></label>' +
    '<fieldset id="caIWhere"><legend>' + esc(jcT("ca_where")) + '</legend>' + jcWhereHtml(n.w, "caIW", off, { required: true }) + '</fieldset>' +
    '<p class="help" id="caIPlaceHelp">' + esc(jcT("ca_in_place_help")) + '</p>' +
    '<label>' + esc(jcT("ca_v_note")) + '<textarea id="caINote" maxlength="500" dir="auto"' + off + '></textarea></label>' +
    '<button class="btn" type="submit" id="caISave"' + (busy || n.w.picking ? ' disabled' : '') + '>' + esc(jcT("ct_save")) + '</button></form>';
  prWireLine();
  if (!n.id) wireKind("incident", function(){ return ""; }, n.back);
  el("caICat").addEventListener("change", function(){ n.cat_id = el("caICat").value; el("caIDescBox").hidden = !!n.cat_id; });
  var dsc = el("caIDesc");
  dsc.value = n.desc; dsc.addEventListener("input", function(){ n.desc = dsc.value; });
  each("[data-iout]", function(b){
    n.outcome = b.dataset.iout;
    Array.prototype.forEach.call(document.querySelectorAll("[data-iout]"), function(x){ x.setAttribute("aria-pressed", x.dataset.iout === n.outcome ? "true" : "false"); });
  });
  el("caIWhen").addEventListener("change", function(){ n.when = el("caIWhen").value; });
  el("caINote").value = n.note; el("caINote").addEventListener("input", function(){ n.note = el("caINote").value; });
  var c = (cfg && cfg.map) || {};
  jcWhereWire(n.w, "caIW", { draw: draw, alive: function(){ return current === "incident" && nd === n; },
    center: [c.lat || 24.53, c.lng || 54.43], zoom: c.zoom || 16, onError: caMsg, setMap: function(m){ map = m; } });
  el("caIncForm").addEventListener("submit", function(e){
    e.preventDefault();
    if (busy || n.w.picking) return;
    if (!n.cat_id && !n.desc.trim()) { caMsg("NO_CAT"); el("caIDesc").focus(); return; }
    if (INC_OUT.indexOf(n.outcome) < 0) { caMsg("BAD_OUTCOME"); el("caIOut_injured").focus(); return; }
    var t = Date.parse(n.when);
    var low = coord ? INC_FROM : Date.now() - 14 * 864e5;
    if (!isFinite(t) || t > Date.now() + 300000 || t < low) { caMsg(coord ? "BAD_DATE_INC" : "BAD_DATE"); el("caIWhen").focus(); return; }
    if (n.w.lat == null) { caMsg("NO_PIN_INC"); var pa = el("caIWAdd"); (pa || el("caIWhere")).focus(); return; }
    var f = { happened_at: new Date(t).toISOString(), lat: n.w.lat, lng: n.w.lng, outcome: n.outcome, note: n.note.trim() || null };
    if (n.cat_id) f.cat_id = n.cat_id; else f.description = n.desc.trim();
    var cat = n.cat_id ? catFind(reg, n.cat_id) : null;
    if (n.id) return incSaveEdit(n, f, t);
    /* plan decision 1: a coordinator's Killed with a register cat marks it Deceased on the server: ask first */
    var marks = coord && n.outcome === "killed" && cat && cat.status !== "deceased";
    if (marks && !window.confirm(jcFmt("ca_in_mark_q", { c: incCatName(cat), d: dayOf(new Date(t).toISOString()) }))) return;
    busy = true; draw();
    rpc("jc_cat_incident_add", { p_fields: f }).then(function(){
      busy = false; logReset();
      incBack(); jcShowOk(jcT("ca_in_saved"));
      if (marks) incRegReload("ca_in_saved");                                                          /* the cat page shows Deceased */
    }, function(err){ busy = false; draw(); incMsg(err); });
  });
}
/* Edit (coordinators): only the fields that changed are sent; nothing changed → back to the list, nothing sent */
function incSaveEdit(n, f, t){
  var o = n.orig, d = {};
  if (n.outcome !== o.outcome) d.outcome = f.outcome;
  if (n.cat_id !== o.cat_id || (!n.cat_id && n.desc.trim() !== o.desc)) {
    if (n.cat_id) { d.cat_id = n.cat_id; if (o.desc) d.description = null; }        /* code review L2: no stale description */
    else { if (o.cat_id) d.cat_id = null; d.description = f.description; }
  }
  if (n.when !== o.when) d.happened_at = f.happened_at;
  if (n.w.lat !== o.lat || n.w.lng !== o.lng) { d.lat = f.lat; d.lng = f.lng; }
  if ((n.note.trim() || "") !== (o.note || "")) d.note = f.note;
  if (!Object.keys(d).length) return incBack();
  busy = true; draw();
  rpc("jc_cat_incident_edit", { p_id: n.id, p_fields: d }).then(function(){
    busy = false; logReset(); incBack(); jcShowOk(jcT("ca_in_updated"));
  }, function(err){ busy = false; draw(); incMsg(err); });
}

/* ---------- one entry in the Activity / cat lists (log.js logItem calls these) ---------- */
function incItemHtml(it, hid){
  var h = [], chips = hid + (incOutText(it.outcome) ? '<span class="chip" data-iout-chip>' + esc(incOutText(it.outcome)) + '</span>' : '') +
    (it.edited === true ? '<span class="chip" data-iedited>' + esc(jcT("ca_in_edited")) + '</span>' : '');
  h.push('<div class="head">' + chips + (hObj(it.cat) && typeof it.cat.id === "string" ? catLinks([it.cat]) : '') + '</div>');
  if (!hObj(it.cat) && typeof it.description === "string" && it.description) h.push('<div dir="auto">' + esc(it.description) + '</div>');
  return h;
}
/* coordinators: Edit on every incident; "Mark ⟨cat⟩ Deceased" where the server says it would change the cat */
function incActs(it, off){
  var a = [];
  if (it.can_edit === true) a.push('<button class="mini" type="button" data-iedit="' + esc(it.id) + '"' + off + '>' + esc(jcT("ca_in_edit")) + '</button>');
  if (it.can_mark_deceased === true && hObj(it.cat))
    a.push('<button class="mini" type="button" data-imark="' + esc(it.id) + '"' + off + '>' + esc(jcFmt("ca_in_mark", { c: incCatName(it.cat) })) + '</button>');
  return a;
}
/* items: the list's entries (to find the one tapped); back: where Edit returns */
function incWire(root, items, back){
  function find(id){ return items.filter(function(x){ return x.kind === "incident" && x.id === id; })[0] || null; }
  Array.prototype.forEach.call(root.querySelectorAll("[data-iedit]"), function(b){
    b.addEventListener("click", function(){ var it = find(b.dataset.iedit); if (it) openIncident(back, it); });
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-imark]"), function(b){
    b.addEventListener("click", function(){
      var it = find(b.dataset.imark);
      if (!it || busy || !window.confirm(jcFmt("ca_in_mark_q", { c: incCatName(it.cat), d: dayOf(it.happened_at) }))) return;
      logWrite("jc_cat_incident_mark_deceased", { p_id: it.id }, "ca_in_marked_ok", b, function(){ incRegReload("ca_in_marked_ok"); });
    });
  });
}
