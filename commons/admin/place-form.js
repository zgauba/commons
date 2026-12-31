/* admin/place-form.js: Organizer Tools → Community → Places: one place's form (add and edit), its pin on the shared pin map, and
   a court's status (CMP-d). After places.js. Server: jc_admin_place_save (the whole place every save; STALE when someone else
   saved since it was opened), jc_admin_court_status_set.
   pl.ed = the open draft, kept as it is typed (a language switch or the pin map redraws the form from it):
   { id | null, seen, ref, f: { field: text }, pin { lat, lng } | null, was: { status, checked }, touched, busy, stale, lost },
   or for a court { court: its key in the list, status, busy }. */
var PL_FIELDS = { group: "adm_pl_f_group", kind: "adm_pl_f_kind", name_en: "adm_pl_f_name_en", name_ar: "adm_pl_f_name_ar",
  note_en: "adm_pl_f_note_en", note_ar: "adm_pl_f_note_ar", status: "adm_pl_f_status", source: "adm_pl_f_source",
  evidence: "adm_pl_f_evidence", checked_on: "adm_pl_f_checked" };
var PL_MAX = { name_en: 60, name_ar: 60, note_en: 200, note_ar: 200, evidence: 300, ref: 60 };
var PL_SOURCES = ["operator", "developer", "press", "resident", "site_visit"];

function plEdit(p){
  if (!pl || pl.busy) return;
  var f = {};
  Object.keys(PL_FIELDS).forEach(function(k){ f[k] = p && typeof p[k] === "string" ? p[k] : ""; });
  f.status = p ? jcPlaceStatus(p.status) : "unconfirmed";
  f.checked_on = p && p.checked_at ? jcDateOf(p.checked_at, cfg) : "";
  pl.ed = { id: p ? p.id : null, seen: p ? p.updated_at : null, ref: p && p.ref || null, f: f,
            pin: jcHasPos(p) ? { lat: p.lat, lng: p.lng } : null, was: { status: f.status, checked: f.checked_on } };
  show("placeedit");
  try { window.scrollTo(0, 0); } catch(e){}
}
function plTouch(){ pl.ed.touched = true; if (el("plForm")) el("plForm").setAttribute("data-no-autoreload", ""); }
/* what is on screen → the draft */
function plFormRead(){
  var f = pl.ed.f, s = document.querySelector('input[name="plStatus"]:checked');
  Object.keys(PL_FIELDS).forEach(function(k){ var n = el("pl_" + k); if (n) f[k] = n.value; });
  if (s) f.status = s.value;
}
/* Back, Cancel. After a save with no answer the list may be out of date: it is asked for again */
function plLeave(){
  if (!pl.ed || pl.ed.busy) return;
  if (pl.ed.lost) pl.data = null;
  pl.ed = null; show("places");
}
/* it was removed meanwhile: the list as it is now, and a line that says so */
function plGone(){ pl.ed = null; show("places"); plRefresh(jcT("adm_pl_err_NOT_FOUND"), "err"); }
function plOptions(list, cur, text){
  return '<option value="">' + esc(jcT("adm_pl_choose")) + '</option>' + list.map(function(k){
    return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(text(k)) + '</option>'; }).join("");
}
function plKindOptions(f){ var g = jcPlaceGroup(f.group); return plOptions(g ? g.kinds : [], f.kind, jcPlaceKindText); }
function plSourceText(k){ return jcT("adm_pl_s_" + k); }
function plStatusHtml(list, cur){
  return '<fieldset id="plStatusBox"><legend>' + esc(jcT("adm_pl_f_status")) + '</legend>' + list.map(function(s){
    return '<label class="check"><input type="radio" name="plStatus" value="' + s + '"' + (cur === s ? ' checked' : '') + '> <span>' + esc(jcPlaceStatusText(s)) + '</span></label>';
  }).join("") + '</fieldset>';
}
function plArea(k, f, dir){
  return '<label>' + esc(jcT(PL_FIELDS[k])) + '<textarea id="pl_' + k + '" maxlength="' + PL_MAX[k] + '" dir="' + dir + '"></textarea></label>';
}
/* a developer's listing says what is planned, not what is there: a new one waits for somebody to confirm it */
function plDevText(ed){ return !ed.id && ed.f.source === "developer" ? jcT(ed.f.status === "open" ? "adm_pl_dev_open" : "adm_pl_dev") : ""; }
function plFormState(){
  var ed = pl.ed, t = plDevText(ed), d = el("plDev");
  d.textContent = t; d.hidden = !t;
  el("plPinState").textContent = jcT(ed.pin ? "adm_pl_pin_set" : "adm_pl_pin_none");
  el("plPinDrop").hidden = !ed.pin;
}
VIEWS.placeedit = function(){
  var ed = pl && pl.ed;
  if (!ed || ed.court || !plMay()) return show(plMay() ? "places" : "home");
  jcBack(plLeave);
  var f = ed.f, off = ed.busy ? ' disabled' : '';
  el("view").innerHTML = '<h1 dir="auto">' + esc(ed.id ? jcFmt("adm_ci_edit_t", { t: f.name_en }) : jcT("adm_pl_new")) + '</h1>' +
    '<form class="panel" id="plForm" novalidate' + (ed.touched ? ' data-no-autoreload' : '') + '>' +
      ciInput("pl_name_en", jcT("adm_pl_f_name_en"), f.name_en, 60, "ltr", true) + ciInput("pl_name_ar", jcT("adm_pl_f_name_ar"), f.name_ar, 60, "rtl") +
      '<label><span>' + esc(jcT("adm_pl_f_group")) + REQ + '</span><select id="pl_group" aria-required="true">' +
        plOptions(JC_PLACE_GROUPS.map(function(g){ return g.key; }), f.group, jcPlaceGroupText) + '</select></label>' +
      '<label><span>' + esc(jcT("adm_pl_f_kind")) + REQ + '</span><select id="pl_kind" aria-required="true">' + plKindOptions(f) + '</select></label>' +
      plArea("note_en", f, "ltr") + plArea("note_ar", f, "rtl") + '<p class="help">' + esc(jcT("adm_pl_note_help")) + '</p>' +
      '<fieldset><legend>' + esc(jcT("adm_pl_f_pin")) + '</legend><p class="help" id="plPinState"></p><div class="row">' +
        '<button class="btn ghost small" type="button" id="plPinOpen"' + off + '>' + esc(jcT("adm_pl_pin_open")) + '</button>' +
        '<button class="btn ghost small" type="button" id="plPinDrop"' + off + '>' + esc(jcT("adm_pl_pin_drop")) + '</button></div></fieldset>' +
      plStatusHtml(JC_PLACE_STATUSES, f.status) +
      '<fieldset id="plAdminOnly"><legend>' + esc(jcT("adm_pl_only")) + '</legend><p class="help">' + esc(jcT("adm_pl_only_d")) + '</p>' +
        '<label>' + esc(jcT("adm_pl_f_source")) + '<select id="pl_source">' + plOptions(PL_SOURCES, f.source, plSourceText) + '</select></label>' +
        plArea("evidence", f, "auto") +
        '<label>' + esc(jcT("adm_pl_f_checked")) + '<input type="date" id="pl_checked_on" max="' + jcTzToday(cfg) + '" value="' + esc(f.checked_on) + '"></label></fieldset>' +
      '<p class="notice" id="plDev" role="status" hidden></p>' + msgBox() +
      (ed.stale ? '<div class="row"><button class="btn ghost" type="button" id="plReload">' + esc(jcT("adm_ci_reload")) + '</button></div>' : '') +
      '<button class="btn" id="plSave" type="submit"' + off + '>' + esc(jcT("adm_ci_save")) + '</button>' +
      '<button class="btn ghost" id="plCancel" type="button"' + off + '>' + esc(jcT("ev_cancel")) + '</button>' +
    '</form>' +
    (ed.id ? '<div class="panel danger-zone"><p class="help">' + esc(jcT("adm_pl_dz")) + '</p>' +
      '<button class="btn ghost danger" type="button" id="plRemovePlace"' + off + '>' + esc(jcT("adm_pl_remove")) + '</button></div>' : '');
  ["note_en", "note_ar", "evidence"].forEach(function(k){ el("pl_" + k).value = el("pl_" + k).defaultValue = f[k]; });
  plFormState();
  var form = el("plForm");
  form.addEventListener("input", function(){ plFormRead(); plTouch(); });
  form.addEventListener("change", function(e){
    if (e.target.id === "pl_group") { f.group = e.target.value; f.kind = ""; el("pl_kind").innerHTML = plKindOptions(f); }
    plFormRead(); plTouch(); plFormState();
  });
  form.addEventListener("submit", function(e){ e.preventDefault(); plSave(); });
  on("plPinOpen", function(){ show("placepin"); });
  on("plPinDrop", function(){ ed.pin = null; plTouch(); plFormState(); el("plPinOpen").focus(); });
  on("plCancel", plLeave);
  on("plReload", function(){ pl.ed = null; pl.data = null; show("places"); });
  on("plRemovePlace", function(){ if (!ed.busy) plRemove(plById(ed.id)); });
};
VIEWS.placepin = function(){
  var ed = pl && pl.ed;
  if (!ed || ed.court) return show("places");
  function out(){ show("placeedit"); if (el("plPinOpen")) el("plPinOpen").focus(); }
  jcBack(out);
  el("view").innerHTML = '<h1 dir="auto">' + esc(jcFmt("adm_pl_pin_t", { p: ed.f.name_en || jcT("adm_pl_new") })) + '</h1>' +
    '<div class="panel" data-no-autoreload><p class="help">' + esc(jcT("adm_pl_pin_help")) + '</p><p class="help" id="plNoGoogle">' + esc(jcT("adm_pl_no_google")) + '</p>' +
    pinMapHtml() + msgBox() + '<button class="btn" type="button" id="plPinUse">' + esc(jcT("adm_ci_pin_use")) + '</button>' +
    '<button class="btn ghost" type="button" id="plPinCancel">' + esc(jcT("ev_cancel")) + '</button></div>';
  vmap = initPinMap(ed.pin ? [ed.pin.lat, ed.pin.lng] : null);
  on("plPinCancel", out);
  on("plPinUse", function(){ if (!vmap) return; ed.pin = centerOf(vmap); ed.touched = true; out(); });
};
function plNeed(k){
  jcSay("err", jcFmt("adm_pl_need", { f: jcT(PL_FIELDS[k]) }));
  el("pl_" + k).focus();
}
function plSave(){
  var ed = pl.ed, f = ed.f, o = {};
  if (ed.busy) return;
  plFormRead();
  Object.keys(PL_FIELDS).forEach(function(k){
    var v = f[k].replace(JC_INFO_REFUSED, "").trim();
    if (v && (k !== "checked_on" || v !== ed.was.checked)) o[k] = v;   /* the date only when it was changed: the server keeps the time of a check */
  });
  var miss = ["name_en", "group", "kind"].filter(function(k){ return !o[k]; })[0];
  if (miss) return plNeed(miss);
  if (ed.pin) { o.lat = ed.pin.lat; o.lng = ed.pin.lng; }
  if (ed.ref) o.ref = ed.ref;                          /* a later import finds the place by it */
  ed.busy = true; ed.stale = false;
  show("placeedit");
  var mine = pl;
  rpc("jc_admin_place_save", { p_id: ed.id, p_place: o, p_seen: ed.seen }).then(function(d){
    if (pl !== mine || pl.ed !== ed) return;
    pl.ed = null;
    show("places");
    plRefresh(jcT(hObj(d) && o.status === "open" && d.status === "unconfirmed" ? "adm_pl_saved_unconfirmed" : "adm_pl_saved"));
  }, function(e){
    if (pl !== mine || pl.ed !== ed) return;
    ed.busy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (e.code === "NOT_FOUND") return plGone();
    ed.stale = e.code === "STALE";
    var lost = e.code === "NETWORK" || e.code === "UNKNOWN";
    if (lost) ed.lost = true;
    if (current === "placepin") return;
    show("placeedit");
    if (lost && !ed.id) return jcSay("err", jcT("adm_pl_unsure"));   /* a second Save could add it twice */
    plErr(e);
  });
}

/* ---------- a court's status: its name and pin are Bookings' own ---------- */
function plCourt(p){ if (!p) return; pl.ed = { court: plKey(p), status: jcPlaceStatus(p.status) }; show("placecourt"); }
VIEWS.placecourt = function(){
  var ed = pl && pl.ed, p = ed && ed.court && plFind(ed.court);
  if (!p) { if (pl) pl.ed = null; return show(plMay() ? "places" : "home"); }
  jcBack(plLeave);
  var off = ed.busy ? ' disabled' : '';
  el("view").innerHTML = '<h1 dir="auto">' + esc(jcFmt("adm_pl_court_t", { p: jcSpotName(p) })) + '</h1>' +
    '<form class="panel" id="plCourtForm"' + (ed.touched ? ' data-no-autoreload' : '') + '><p class="help">' + esc(jcT("adm_pl_court_d")) + '</p>' +
    plStatusHtml(["open", "unconfirmed", "closed_now"], ed.status) + '<p class="help">' + esc(jcT("cm_can_book")) + '</p>' + msgBox() +
    '<button class="btn" type="submit" id="plCourtSave"' + off + '>' + esc(jcT("adm_ci_save")) + '</button>' +
    '<button class="btn ghost" type="button" id="plCourtCancel"' + off + '>' + esc(jcT("ev_cancel")) + '</button></form>';
  el("plCourtForm").addEventListener("change", function(e){ ed.status = e.target.value; ed.touched = true; el("plCourtForm").setAttribute("data-no-autoreload", ""); });
  on("plCourtCancel", plLeave);
  el("plCourtForm").addEventListener("submit", function(e){
    e.preventDefault();
    if (ed.busy) return;
    var mine = pl;
    ed.busy = true; show("placecourt");
    rpc("jc_admin_court_status_set", { p_facility: p.court, p_status: ed.status }).then(function(){
      if (pl !== mine || pl.ed !== ed) return;
      pl.ed = null; show("places");
      plRefresh(jcFmt("adm_pl_court_saved", { p: jcSpotName(p), s: jcPlaceStatusText(ed.status) }));
    }, function(x){
      if (pl !== mine || pl.ed !== ed) return;
      ed.busy = false;
      if (x.code === "NOT_ADMIN") return fail(x);
      if (x.code === "NOT_FOUND") return plGone();
      show("placecourt"); plErr(x);
    });
  });
};
