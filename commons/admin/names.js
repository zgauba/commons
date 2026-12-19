/* admin/names.js: section names, admin-log words. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- Households (R1) ---------- */
/* admin-log actions in words; anything else shows its own name */
/* ---------- RM — section names ---------- */
/* The built-in role / tab / scope words name a module: show the community's own section name instead.
   Not 'community' — there it means the community-admin role, not The Community section. */
function scopeName(s){ return s === "events" || s === "bookings" || s === "pets" || s === "marketplace" ? jcModName(s) : jcT("scope_" + s); }   /* RM-ok */
function adScopeName(s){ return jcRoleName(s); }   /* nav.js: shared with the Commons home's new-role notice */
function admTabLabel(t){ return t === "events" ? jcModName("events") : t === "courts" ? jcModName("bookings") : t === "pets" ? jcModName("pets") : jcT("adm_tab_" + t); }   /* RM-ok */
var MN_KEYS = ["events", "bookings", "pets", "community"];
/* CC-1: Cats can be renamed while it is switched on; MK: so can Marketplace and Borrow */
function mnKeys(){
  var k = ["events", "bookings", "pets"].concat(["cats", "marketplace", "borrow"].filter(function(m){ return jcModuleOn(cfg, m); }));
  return k.length === 3 ? MN_KEYS : k.concat(["community"]);
}
var MN_FIELDS = [{ k: "name_en", max: 14, dir: "ltr" }, { k: "name_ar", max: 18, dir: "rtl" },
                 { k: "title_en", max: 40, dir: "ltr" }, { k: "title_ar", max: 40, dir: "rtl" }];
var mnDraft = null;       /* { <module>: {name_en, …} } typed, not saved — survives a language switch */
var mnBusy = false;
var mnSec = null;         /* the section open in the editor; null = the list of sections */
/* Back: from a section's boxes to the list (not while a save is in flight), from the list to Organizer Tools */
function mnBack(){
  if (!mnSec) return show("home");
  if (mnBusy) return;
  mnSec = null; mnDraft = null; show("names");
}
function mnStored(k){
  var l = cfg && hObj(cfg.labels), e = (l && Object.prototype.hasOwnProperty.call(l, k) && hObj(l[k])) || {}, n = hObj(e.name) || {}, t = hObj(e.title) || {};
  return { name_en: n.en || "", name_ar: n.ar || "", title_en: t.en || "", title_ar: t.ar || "" };
}
function mnRead(){
  var d = {};
  Array.prototype.forEach.call(document.querySelectorAll("[data-mn]"), function(form){
    var v = {};
    Array.prototype.forEach.call(form.querySelectorAll("[data-f]"), function(inp){ v[inp.dataset.f] = inp.value; });
    d[form.dataset.mn] = v;
  });
  return d;
}
function mnSave(k, v, form){
  if (mnBusy) return;
  mnBusy = true;
  Array.prototype.forEach.call(form.querySelectorAll("button"), function(b){ b.disabled = true; });
  mnDraft = mnRead();
  rpc("jc_admin_module_label_set", { p_module: k, p_name_en: v.name_en, p_name_ar: v.name_ar,
                                     p_title_en: v.title_en, p_title_ar: v.title_ar }).then(function(labels){
    mnBusy = false;
    cfg = Object.assign({}, cfg, { labels: hObj(labels) || {} });
    if (mnDraft) delete mnDraft[k];
    paint();                                  /* the bar and this page's title follow at once */
    if (current !== "names") return;          /* left the screen while saving: never draw it over another (review M1) */
    VIEWS.names();
    showOk(jcFmt("adm_mn_saved", { m: jcModName(k) }));
  }, function(e){
    mnBusy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (current !== "names") return;
    VIEWS.names();
    jcShowErrFor("adm_mn_err_", e.code);
  });
}

