/* admin/info.js: R6c Info pages. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- R6c — The Community: Info pages (Organizer Tools → Community → Info) ----------
   Server (R6a): jc_admin_info_list / _save / _hide / _move. Pages are what residents see on The Community → Info:
   organisations only, never a resident's number or name (said on the screen).
   The screens themselves are the shared editor, assets/info-editor.js (CC-8b); here is what is Info's own. */
LOG_KEYS.info_save = "y"; LOG_KEYS.info_hide = "y";   /* the admin log names them (R6a actions) */
jcInfoEditor({
  rpc: { list: "jc_admin_info_list", save: "jc_admin_info_save", hide: "jc_admin_info_hide", move: "jc_admin_info_move" },
  views: { list: "infolist", edit: "infoedit", pin: "infopin", out: "home" },
  show: show,
  at: function(){ return current; },
  may: function(){ return has("community"); },
  denied: fail,
  off: function(){ return cfg && !jcModuleOn(cfg, "community") ? jcT("adm_ci_off") : ""; },
  title: function(){ return jcT("adm_ci_title"); },
  sub: function(){ return jcT("adm_ci_sub"); },
  privacy: function(){ return jcT("adm_ci_privacy"); },
  date: hDate,
  map: { html: pinMapHtml,
         start: function(center){ vmap = initPinMap(center); },
         center: function(){ return vmap ? centerOf(vmap) : null; } }
});
/* the screens' names in views.js */
function ciListView(){ jcInfoEdList(); }
function ciEditView(){ jcInfoEdPage(); }
function ciPinView(){ jcInfoEdPin(); }
