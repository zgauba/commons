/* admin/modules.js: modules on / off. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- AM-1b — modules on / off ---------- */
var MD_KEYS = ["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"];   /* the switchable sections (AM-1a jc_admin_module_set; MK; R6 adds community) */
var mdBusy = false;
function mdSwitch(k){
  if (mdBusy || MD_KEYS.indexOf(k) < 0) return;
  var turnOn = !jcModuleOn(cfg, k), name = jcModName(k);
  if (!window.confirm(jcFmt(turnOn ? "adm_md_on_q" : "adm_md_off_q", { m: name }))) return;
  mdBusy = true;
  Array.prototype.forEach.call(document.querySelectorAll("[data-mdpick]"), function(b){ b.disabled = true; });
  rpc("jc_admin_module_set", { p_module: k, p_on: turnOn }).then(function(mods){
    mdBusy = false;
    cfg = Object.assign({}, cfg, { modules: hObj(mods) || {} });
    paint();                                  /* the bar shows / hides the section at once */
    if (current !== "modules") return;        /* left the screen meanwhile: never draw over another */
    VIEWS.modules();
    showOk(jcFmt(turnOn ? "adm_md_now_on" : "adm_md_now_off", { m: name }));
  }, function(e){
    mdBusy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (current !== "modules") return;
    VIEWS.modules();
    jcShowErrFor("adm_md_err_", e.code);
  });
}

var LOG_KEYS = { home_edit: "y", home_pin_set: "y", home_suppress: "y" /* old rows (HH removed the action) */, member_remove: "y", member_name_clear: "y", invite_approve: "y",
  invite_decline: "y", code_rotate: "y", broadcast_set: "y", notice_resolve: "y", event_save: "y", event_publish: "y",
  event_signups: "y", event_announce: "y", event_close: "y", event_autoclose: "y", entry_moderate: "y", entry_pin_set: "y",
  entry_spot_set: "y", event_admin_link: "y", event_admin_accept: "y", event_admin_revoke: "y",
  broadcast_tie: "y",
  /* R4b-2: courts + per-module admins (R4a / R4a-2) */
  facility_save: "y", facility_status: "y", block_create: "y", block_remove: "y", booking_cancel: "y",
  module_admin_link: "y", module_admin_accept: "y", module_admin_revoke: "y",
  /* RM */
  module_label_set: "y",
  /* AM-1 */
  module_set: "y",
  /* R5d-1: Pets (S4 + R5a). stray_save / pet_care_* stay: the admin log keeps their old rows after CC-7c */
  stray_save: "y", pet_care_set: "y", pet_care_add: "y", pet_archive: "y", sighting_hide: "y", pets_group_set: "y",
  /* soft archive */
  pet_restore: "y", sighting_unhide: "y",
  /* CC-2: Cats areas + stations (content never logged) */
  cat_area_save: "y", cat_station_save: "y", cat_protocol_save: "y", cat_protocol_hide: "y",
  /* CC-6: records and courts loaded by script, not from a screen */
  cat_import: "y", cat_import_undo: "y", facility_import: "y",
  /* CMP-c: what an organizer did with a neighbour's report, and a court's status set by hand */
  place_check: "y", court_status: "y",
  /* every action the database logs has a name here (admin.spec.js reads the migrations) */
  admin_unlock: "y", admin_roles_give: "y", admin_step_down: "y", entry_live_set: "y", entry_withdraw: "y",
  booking_name_clear: "y", pet_missing: "y", market_group_set: "y", stray_report_close: "y", cat_save: "y",
  cat_photo: "y", cat_merge: "y", cat_unmerge: "y", cat_report_close: "y", cat_sighting_link: "y",
  cat_log_hide: "y", cat_problem_solve: "y", cat_incident_edit: "y", cat_vet_add: "y",
  /* LAD */
  admin_account_delete: "y" };
/* the homes list, well-formed rows only (a null row would throw while drawing) */
