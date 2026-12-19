/* admin/courts.js: courts and the court day view. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- courts (R4b-1b; server S3 + R4a) ---------- */
function loadCourts(){
  if (ctLoading) return;
  ctLoading = true;
  Promise.all([rpc("jc_admin_facilities_list"), rpc("jc_admin_booking_rules")]).then(function(r){
    ctLoading = false;
    if (!isCourtsAdmin()) return;                     /* the right ended while it was on its way (review L2 / L4) */
    ct = { list: Array.isArray(r[0]) ? r[0].filter(hObj) : [], rules: hObj(r[1]) || {} };
    var note = ctNote; ctNote = null;
    var want = OPEN_COURT;
    OPEN_COURT = null;                                  /* once, wherever they are now: never a jump later (review L1) */
    if (want && current === "home" && admTab === "courts") {
      var oc = courtById(want);
      jcSetUrl("tab=courts");                /* Back returns to the courts list */
      if (oc && !oc.walk_on) { cd = { f: oc, date: cdToday(), slots: null, err: null, loading: false, form: null, draft: null }; return show("courtday"); }
      show("home");                                     /* a walk-on court has no day view: the list */
      if (!oc) ctMsg("NOT_FOUND");
      return;
    }
    if (current === "home" && admTab === "courts") {
      /* the list lands after the page: a message already on screen ("Done…", "Saved.") must survive the redraw */
      var m = el("msg"), keep = m && m.textContent ? { c: m.className, t: m.textContent } : null;
      show("home");
      if (note) ctMsg(note);
      else if (keep && el("msg")) { el("msg").className = keep.c; el("msg").textContent = keep.t; }
    }
  }, function(e){
    ctLoading = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    ct = { err: e.code || "UNKNOWN" };
    if (current === "home" && admTab === "courts") { show("home"); showErr(ct.err); }
  });
}
function courtStatus(f){ return f.status === "published" || f.status === "retired" ? f.status : "draft"; }
function courtRow(f){
  var st = courtStatus(f), n = f.upcoming || 0;
  var name = ar() && f.name_ar ? f.name_ar : f.name_en;
  var meta = [jcKindText(f.kind),
              f.village_key ? jcVillageName(cfg, f.village_key) : jcT("ct_village_all"),     /* NF-1 */
              "⁦" + hm(f.open_time) + "–" + hm(f.close_time) + "⁩",
              f.walk_on ? jcT("ct_walk_on_short") : jcFmt("ct_slot_n", { n: f.slot_minutes }) + " · " + jcFmt("ct_window_n", { n: f.window_days })];
  var acts = st === "retired" ? [] : (f.walk_on ? [] : [["day", "ct_act_day"]]).concat([["edit", "ct_act_edit"]])
    .concat(st === "draft" ? [["published", "ct_act_publish"]] : st === "published" ? [["draft", "ct_act_unpublish"]] : [])
    .concat([["retired", "ct_act_retire"]]);
  return '<li data-court="' + esc(f.id) + '" class="' + st + '"><b dir="auto">' + esc(name) + '</b>' +
    '<div class="ctchips"><span class="chip' + (st === "draft" ? ' draft' : '') + '">' + esc(jcT("ct_st_" + st)) + '</span>' +
    (f.lat == null && st !== "retired" ? '<span class="chip">' + esc(jcT("ct_no_pin")) + '</span>' : '') + '</div>' +
    '<div class="meta">' + esc(meta.join(" · ")) + '</div>' +
    (st !== "retired" && !f.walk_on ? '<div class="meta">' + esc(jcFmt("ct_upcoming", { n: n })) + '</div>' : '') +
    (acts.length ? '<div class="acts">' + acts.map(function(a){
      return '<button class="mini' + (a[0] === "retired" ? ' danger' : '') + '" type="button" data-ct="' + a[0] + '" data-id="' + esc(f.id) + '">' +
        esc(jcT(a[1])) + '</button>';
    }).join("") + '</div>' : '') + '</li>';
}
/* NF-3: Whole community first, then villages A–Z, then the court's name (in the page's language) — not the manual sort number */
function courtOrder(list){
  var vc = jcVillageCmp(cfg);
  function nm(f){ return (ar() && f.name_ar ? f.name_ar : f.name_en) || ""; }
  return list.slice().sort(function(a, b){ return vc(a.village_key || null, b.village_key || null) || nm(a).localeCompare(nm(b), jcLang()); });
}
function admCourtsHtml(){
  if (!ct) { loadCourts(); return '<p class="help">' + esc(jcT("working")) + '</p>'; }
  if (ct.err) return '<div class="row"><button class="btn ghost" type="button" id="ctRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
  var r = ct.rules;
  var live = courtOrder(ct.list.filter(function(f){ return courtStatus(f) !== "retired"; }));
  var gone = courtOrder(ct.list.filter(function(f){ return courtStatus(f) === "retired"; }));
  return '<div class="jcstack">' +                     /* the shared 12px stack: nothing touches (UI review #3) */
    (r.enabled === true ? '' : '<p class="notice" id="ctOff">' + esc(jcT("ct_module_off")) + '</p>') +
    '<p class="help" id="ctRules">' + esc(jcFmt("ct_rules", { d: r.per_home_per_day, a: r.per_home_active, k: r.retention_days || 90 })) + '</p>' +
    '<div class="row"><button class="btn" type="button" id="ctNew">' + esc(jcT("ct_new")) + '</button></div></div>' +
    '<h2 class="group">' + esc(jcT("ct_places")) + '</h2>' +
    (live.length ? '<ul class="sulist ctlist">' + live.map(courtRow).join("") + '</ul>' : '<p class="help">' + esc(jcT("ct_none")) + '</p>') +
    (gone.length ? '<h2 class="group">' + esc(jcT("ct_retired")) + '</h2><ul class="sulist ctlist">' + gone.map(courtRow).join("") + '</ul>' : '');
}
function courtById(id){ return ((ct && ct.list) || []).filter(function(f){ return f.id === id; })[0]; }
function wireCourts(){
  on("ctRetry", function(){ ct = null; show("home"); });
  on("ctNew", function(){ ctEd = { f: null, draft: null, pin: null }; show("court"); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-ct]"), function(b){
    b.addEventListener("click", function(){
      var f = courtById(b.dataset.id);
      if (!f) return showErr("NOT_FOUND");
      var to = b.dataset.ct;
      if (to === "edit") { ctEd = { f: f, draft: null, pin: null }; return show("court"); }
      if (to === "day") { cd = { f: f, date: cdToday(), slots: null, err: null, loading: false, form: null, draft: null }; return show("courtday"); }
      if (ctBusy) return;
      var name = ar() && f.name_ar ? f.name_ar : f.name_en, n = f.upcoming || 0;
      /* the server cancels every booking not yet over — a slot being played now too (security review L3) */
      var why = to === "draft" ? "ct_confirm_cancels_draft" : "ct_confirm_cancels_retire";
      var ask = to === "published" ? jcFmt("ct_confirm_publish", { c: name })
        : jcFmt(to === "draft" ? "ct_confirm_unpublish" : "ct_confirm_retire", { c: name }) +
          (f.walk_on || (n === 0 && courtStatus(f) !== "published") ? "" : " " + jcFmt(n > 0 ? why : why + "_now", { n: n }));
      if (!window.confirm(ask)) return;
      courtSetStatus(f.id, to, b);
    });
  });
}
/* one status change (list row or the "saved as a draft" message's Publish); b = the button that asked */
function courtSetStatus(id, to, b){
  ctBusy = true; b.disabled = true;
  rpc("jc_admin_facility_status", { p_facility: id, p_status: to }).then(function(list){
    ctBusy = false;
    if (ct && Array.isArray(list)) ct.list = list.filter(hObj);
    if (current !== "home") return;
    show("home");
    showOk(jcT(to === "published" ? "ct_done_publish" : to === "draft" ? "ct_done_unpublish" : "ct_done_retire"));
  }, function(e){
    ctBusy = false; b.disabled = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (e.code === "BAD_STATE" || e.code === "NOT_FOUND") { ct = null; ctNote = e.code; return show("home"); }
    ctMsg(e.code);
  });
}
/* Zee 2026-11-11: a draft save said only "Saved." and the court never showed up for residents — say it's a draft,
   and put Publish right there. err = the publish half of "Save and Publish" failed (the save itself landed). */
function courtDraftMsg(id, text, err){
  showOk(text);
  var m = el("msg"), f = courtById(id);
  if (!m) return;
  if (err) m.className = "msg err";
  if (!f || courtStatus(f) !== "draft") return;
  var b = document.createElement("button");
  b.type = "button"; b.className = "mini"; b.id = "ctMsgPub"; b.textContent = jcT("ct_act_publish");
  b.style.marginInlineStart = "10px";
  b.addEventListener("click", function(){ if (!ctBusy) courtSetStatus(id, "published", b); });
  m.appendChild(b);  if (m.scrollIntoView) m.scrollIntoView({ block: "nearest" });
}
function ctMsg(code){ jcShowErrFor("ct_err_", code); }
/* the form's starting values: the court as stored, or the server's defaults for a new one */
/* the court's village: Whole community, then the delivered villages (plus the court's own, if it is not delivered) */
function courtVillageOptions(sel){
  var vs = ((cfg && cfg.villages) || []).filter(function(x){ return x.status === "delivered" || x.key === sel; });
  return '<option value=""' + (sel ? '' : ' selected') + '>' + esc(jcT("ct_village_all")) + '</option>' + vs.map(function(x){
    return '<option value="' + esc(x.key) + '"' + (x.key === sel ? ' selected' : '') + '>' + esc(jcVillageName(cfg, x.key)) + '</option>';
  }).join("");
}
function courtValues(f){
  f = f || {};
  return { name_en: f.name_en || "", name_ar: f.name_ar || "", kind: f.kind || "", location_note: f.location_note || "",
           village_key: typeof f.village_key === "string" ? f.village_key : "",
           walk_on: f.walk_on === true, open_time: hm(f.open_time) || "07:00", close_time: hm(f.close_time) || "22:00",
           slot_minutes: f.slot_minutes || 60, window_days: f.window_days || 7 };
}
function courtForm(){
  var k = document.querySelector('input[name="ct_kind"]:checked');
  return { name_en: el("ct_name_en").value.trim(), name_ar: el("ct_name_ar").value.trim(), kind: k ? k.value : "",
           location_note: el("ct_note").value.trim(), walk_on: el("ct_walk_on").checked, village_key: el("ct_village").value,
           open_time: el("ct_open").value, close_time: el("ct_close").value,
           slot_minutes: parseInt(el("ct_slot").value, 10),
           window_days: el("ct_window").value.trim() === "" ? null : Number(el("ct_window").value) };
}
function drawCourtPin(){
  var n = el("ctPinState");
  if (n) n.textContent = jcT(ctEd.pin ? "ct_pin_set" : "ct_pin_unset");
}
function minutes(t){ var m = /^(\d\d):(\d\d)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }
/* Mirrors the table's checks (S3): name 1–60, whole-minute same-day hours with room for one slot, window 1–30.
   An edit sends ONLY what changed — an untouched grid never trips RULES_LOCKED. */
function saveCourt(publish){
  var v = courtForm(), f = ctEd.f;
  if (!v.name_en) return ctMsg("NO_NAME");
  if (!v.kind) return ctMsg("NO_KIND");
  var o = minutes(v.open_time), c = minutes(v.close_time);
  var was = courtValues(f), fields = {};
  if (v.walk_on) {
    /* slot + days ahead are hidden for a walk-on court (review M2): keep what's stored, but the table still needs
       the hours to hold one slot — a short day takes the shortest slot instead of failing on a field nobody sees */
    if (o == null || c == null || c - o < 30) return ctMsg("BAD_HOURS_WALK");
    if (!(Number.isInteger(v.window_days) && v.window_days >= 1 && v.window_days <= 30)) v.window_days = was.window_days;
    if (c - o < v.slot_minutes) v.slot_minutes = 30;
  } else {
    if (o == null || c == null || c - o < v.slot_minutes) return ctMsg("BAD_HOURS");
    if (!(Number.isInteger(v.window_days) && v.window_days >= 1 && v.window_days <= 30)) return ctMsg("BAD_WINDOW");
  }
  ["name_en", "name_ar", "kind", "village_key", "location_note", "walk_on", "open_time", "close_time", "slot_minutes", "window_days"].forEach(function(k){
    if (!f || v[k] !== was[k]) fields[k] = v[k];
  });
  var pinWas = f && f.lat != null ? f.lat + "," + f.lng : null, pinNow = ctEd.pin ? ctEd.pin.lat + "," + ctEd.pin.lng : null;
  if (ctEd.pin && (!f || pinNow !== pinWas)) { fields.lat = ctEd.pin.lat; fields.lng = ctEd.pin.lng; }
  var draftNow = !f || courtStatus(f) === "draft";
  function back(){
    ctEd = null; admTab = "courts";
    jcSetUrl("tab=courts");
    show("home");
    try { window.scrollTo(0, 0); } catch(e){}    /* review M1: the form is long — the message must not land above the screen */
  }
  function saved(id){ return draftNow ? courtDraftMsg(id, jcT("ct_saved_draft")) : showOk(jcT("ct_saved")); }
  var unchanged = f && !Object.keys(fields).length;
  if (unchanged && !publish) { back(); return saved(f.id); }
  if (ctEd.saving) return;                        /* review L4: a redraw (language switch) re-enables the buttons */
  var mine = ctEd;
  mine.saving = true;
  ["ctSave", "ctSavePub"].forEach(function(b){ busy(b, true); });
  function here(){ return current === "court" && ctEd === mine; }
  function onList(){ return current === "home" && admTab === "courts"; }
  var known = ((ct && ct.list) || []).map(function(x){ return x.id; });     /* to find the new court's id in the reply */
  var save = unchanged ? Promise.resolve(null) : rpc("jc_admin_facility_save", { p_facility: f ? f.id : null, p_fields: fields });
  save.then(function(list){
    /* the save landed: the list is right even if they already left the editor (review M1) */
    if (list !== null) { if (ct && Array.isArray(list)) ct.list = list.filter(hObj); else ct = null; }
    var fresh = ((ct && ct.list) || []).filter(function(x){ return known.indexOf(x.id) < 0; });
    if (fresh.length > 1) fresh = fresh.filter(function(x){ return x.name_en === v.name_en; });    /* another admin added one too */
    var id = f ? f.id : fresh.length === 1 ? fresh[0].id : null;
    if (!publish) {
      if (here()) { back(); saved(id); } else if (onList()) show("home");
      return;
    }
    if (!id) {                                    /* review M2: never a silent downgrade to a draft */
      if (here()) back(); else if (onList()) show("home"); else return;
      var m = el("msg"); if (m) { m.className = "msg err"; m.textContent = jcT("ct_pub_lost"); }
      return;
    }
    /* review L3: Publish was asked for — it goes ahead even if they've left the editor meanwhile */
    rpc("jc_admin_facility_status", { p_facility: id, p_status: "published" }).then(function(l2){
      if (ct && Array.isArray(l2)) ct.list = l2.filter(hObj);
      if (here()) back(); else if (onList()) show("home"); else return;
      showOk(jcT("ct_done_publish"));
    }, function(e){
      if (e.code === "NOT_ADMIN") return fail(e);
      if (here()) back(); else if (onList()) show("home"); else return;
      courtDraftMsg(id, jcFmt("ct_pub_failed", { why: ctErrText(e.code) }), true);
    });
  }, function(e){
    mine.saving = false;
    ["ctSave", "ctSavePub"].forEach(function(b){ busy(b, false); });
    if (e.code === "NOT_ADMIN") return fail(e);
    if (here()) ctMsg(e.code);
  });
}
function ctErrText(code){ return jcErrTextFor("ct_err_", code); }

/* ---------- court day view (R4b-2; server S3 + R4a / R4a-2) ---------- */
/* Days are community-time dates (jc_admin_facility_day takes a date in cfg.tz) and every time shown is in cfg.tz,
   never the phone's zone. A block's ends come from the slots the server returned, so no time arithmetic here. */
var CD_AHEAD = 90;     /* Zee 2026-11-09: today → 90 days ahead; past days hidden */
var CD_SPAN = 30;      /* a multi-day block ends at most 30 days after its first day (server: ≤ 31 days) */
var CD_PRESETS = ["maintenance", "event", "official", "other"];
/* the shared community-time helpers live in api.js (R4c reuses them) */
function cdToday(){ return jcTzToday(cfg); }
function cdAdd(d, n){ return jcDateAdd(d, n); }
function cdIsDate(d){ return jcIsDate(d); }
function cdDayText(d){ return jcDayText(d); }
function cdTime(iso){ return jcClock(iso, cfg); }
function cdOver(s){ return Date.parse(s.ends_at) <= Date.now(); }
function cdBooked(s){ return (s.state === "booked" || s.state === "mine") && !!s.booking_id; }
function cdSlots(d){
  return hObj(d) && Array.isArray(d.slots) ? d.slots.filter(function(s){
    return hObj(s) && typeof s.starts_at === "string" && typeof s.ends_at === "string" && !isNaN(Date.parse(s.starts_at)) && !isNaN(Date.parse(s.ends_at));
  }) : null;
}
/* then() runs after the redraw, so a message it draws survives */
function loadDay(then){
  var mine = cd, seq = ++cdSeq;
  mine.slots = null; mine.err = null; mine.loading = true;
  if (current === "courtday") cdDraw();                /* the old day's forms go at once (review M1) */
  rpc("jc_admin_facility_day", { p_facility: mine.f.id, p_date: mine.date }).then(function(d){
    if (cd !== mine || seq !== cdSeq) return;
    mine.loading = false;
    if (!isCourtsAdmin()) { cd = null; return; }               /* the right ended on the way (review L3) */
    if (current !== "courtday") return;
    var s = cdSlots(d);
    if (s) mine.slots = s; else mine.err = "UNKNOWN";
    cdDraw();
    if (then && s) then();
  }, function(e){
    if (cd !== mine || seq !== cdSeq) return;
    mine.loading = false;
    if (current !== "courtday") return;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (e.code === "NOT_FOUND") { cd = null; ct = null; ctNote = "NOT_FOUND"; admTab = "courts"; return show("home"); }
    mine.err = e.code || "UNKNOWN"; cdDraw();
  });
}
/* an in-place redraw keeps focus where it was (review L1) */
function cdDraw(){ var r = jcFocusKeep(); VIEWS.courtday(); r(); }
function cdMsg(code){ jcShowErrFor("cd_err_", code); }
/* one block's run of slots is one row */
function cdRows(slots){
  var out = [];
  slots.forEach(function(s, i){
    var last = out[out.length - 1];
    if (s.state === "blocked" && s.block_id && last && last.state === "blocked" && last.block_id === s.block_id) { last.ends_at = s.ends_at; return; }
    out.push(Object.assign({}, s, { i: i }));
  });
  return out;
}
function cdRowHtml(r){
  var st = r.state === "mine" ? "booked" : r.state === "free" || r.state === "booked" || r.state === "blocked" ? r.state : "past";
  var over = cdOver(r);
  var h = '<li data-slot="' + r.i + '" class="slot slot-' + st + ' cd-' + st + '"><div class="cdhead"><b class="cdtime">⁦' + esc(cdTime(r.starts_at) + "–" + cdTime(r.ends_at)) + '⁩</b>' +
    '<span class="chip slotchip">' + esc(jcT("cd_st_" + st)) + '</span>' +
    (st === "booked" && r.is_private === true ? '<span class="chip">' + esc(jcT("cd_private")) + '</span>' : '') + '</div>';
  if (st === "booked") {
    var hm_ = hObj(r.home);
    var who = hm_ ? [jcHomeLabel(hm_), hm_.village ? jcVillageName(cfg, hm_.village) : ""].filter(Boolean).join(" · ") : "";
    if (who) h += '<div class="meta" dir="auto">' + esc(who) + '</div>';
    if (!over && r.booking_id) {
      if (cd.form && cd.form.kind === "cancel" && cd.form.id === r.booking_id) {
        h += '<div class="cdform"><label>' + esc(jcT("cd_cancel_reason")) +
          '<input id="cdCancelWhy" type="text" maxlength="200" dir="auto" autocomplete="off"></label>' +
          '<div class="acts"><button class="mini danger" type="button" id="cdCancelGo">' + esc(jcT("cd_cancel_go")) + '</button>' +
          '<button class="mini" type="button" id="cdCancelKeep">' + esc(jcT("cd_keep")) + '</button></div></div>';
      } else {
        h += '<div class="acts"><button class="mini danger" type="button" data-cdcancel="' + esc(r.booking_id) + '" aria-label="' +
          esc(jcT("cd_cancel") + " " + cdTime(r.starts_at)) + '">' + esc(jcT("cd_cancel")) + '</button></div>';
      }
    }
  }
  if (st === "blocked") {
    if (r.block_reason) h += '<div class="meta" dir="auto">' + esc(r.block_reason) + '</div>';
    if (r.block_id) h += '<div class="acts"><button class="mini" type="button" data-cdunblock="' + esc(r.block_id) + '" aria-label="' +
      esc(jcT("cd_remove") + " " + cdTime(r.starts_at)) + '">' + esc(jcT("cd_remove")) + '</button></div>';
  }
  return h + '</li>';
}
function cdBlockHtml(open){
  return '<form class="panel" id="cdBlockForm" novalidate data-no-autoreload>' +
    '<h2 class="group">' + esc(jcT("cd_block")) + '</h2>' +
    '<label>' + esc(jcT("cd_from")) + '<select id="cdFrom">' + open.map(function(s){
      return '<option value="' + s.i + '">' + esc(cdTime(s.starts_at)) + '</option>'; }).join("") + '</select></label>' +
    '<fieldset><legend>' + esc(jcT("cd_until")) + '</legend>' +
      '<label class="check"><input type="radio" name="cdUntil" value="day" checked> <span>' + esc(jcT("cd_until_day")) + '</span></label>' +
      '<label class="check"><input type="radio" name="cdUntil" value="days"> <span>' + esc(jcT("cd_until_days")) + '</span></label>' +
    '</fieldset>' +
    '<label id="cdToWrap">' + esc(jcT("cd_to")) + '<select id="cdTo">' + open.map(function(s){
      return '<option value="' + s.i + '">' + esc(cdTime(s.ends_at)) + '</option>'; }).join("") + '</select></label>' +
    '<label id="cdLastWrap">' + esc(jcT("cd_last")) + '<input id="cdLast" type="date" min="' + cdAdd(cd.date, 1) + '" max="' + cdAdd(cd.date, CD_SPAN) + '"></label>' +
    '<p class="help" id="cdLastHelp">' + esc(jcT("cd_last_help")) + '</p>' +
    '<div class="row"><button class="btn ghost small" type="button" id="cdWhole">' + esc(jcT("cd_whole")) + '</button></div>' +
    '<div class="ctchips" role="group" aria-label="' + esc(jcT("cd_presets")) + '">' + CD_PRESETS.map(function(k){
      return '<button class="mini" type="button" data-cdpre="' + k + '">' + esc(jcT("cd_pre_" + k)) + '</button>'; }).join("") + '</div>' +
    '<label>' + esc(jcT("cd_reason")) + '<input id="cdWhy" type="text" maxlength="185" dir="auto" autocomplete="off"></label>' +
    '<p class="help">' + esc(jcT("cd_reason_help")) + '</p>' +
    '<div class="row"><button class="btn" type="submit" id="cdBlockGo">' + esc(jcT("cd_block_go")) + '</button>' +
    '<button class="btn ghost" type="button" id="cdBlockKeep">' + esc(jcT("ct_cancel")) + '</button></div></form>';
}
/* what's typed in an open form, kept across a language switch */
function cdDraft(){
  if (!cd || !cd.form) return null;
  var d = {};
  ["cdFrom", "cdTo", "cdLast", "cdWhy", "cdCancelWhy"].forEach(function(id){ var n = el(id); if (n) d[id] = n.value; });
  var u = document.querySelector('input[name="cdUntil"]:checked');
  if (u) d.until = u.value;
  return d;
}
function cdWire(){
  var today = cdToday();
  function go(d){ if (cdBusy || !cdIsDate(d) || d < today || d > cdAdd(today, CD_AHEAD)) return false; cd.date = d; cd.form = null; loadDay(); return true; }
  on("cdPrev", function(){ go(cdAdd(cd.date, -1)); });
  on("cdNext", function(){ go(cdAdd(cd.date, 1)); });
  var di = el("cdDate");
  if (di) di.addEventListener("change", function(){ if (!go(di.value)) di.value = cd.date; });
  /* a mouse click on the invisible picker lands on a date part, not the calendar: open the calendar (a tap on iOS already does) */
  if (di && di.showPicker) di.addEventListener("click", function(){ if (!(window.matchMedia && matchMedia("(pointer: coarse)").matches)) try { di.showPicker(); } catch(e){} });
  on("cdRetry", function(){ loadDay(); });
  on("cdBlock", function(){ if (cdBusy || !cd.slots) return; cd.form = { kind: "block" }; VIEWS.courtday(); var n = el("cdFrom"); if (n) n.focus(); });
  on("cdBlockKeep", function(){ cd.form = null; cdDraw(); if (el("cdBlock")) el("cdBlock").focus(); });
  on("cdCancelKeep", function(){ var id = cd.form && cd.form.id; cd.form = null; cdDraw();
    var b = id && document.querySelector('[data-cdcancel="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (b) b.focus(); });
  each("[data-cdcancel]", function(b){
    if (cdBusy) return;
    cd.form = { kind: "cancel", id: b.dataset.cdcancel }; VIEWS.courtday();
    var n = el("cdCancelWhy"); if (n) n.focus();
  });
  on("cdCancelGo", function(){
    var b = el("cdCancelGo"), why = el("cdCancelWhy").value.trim(), id = cd.form && cd.form.id;
    if (!id || !cd.slots || cdBusy) return;            /* a day reload on its way (review M1) */
    if (why.length < 3) return cdMsg("REASON");
    cdWrite(b, function(){
      return rpc("jc_admin_booking_cancel", { p_booking: id, p_reason: why }).then(function(list){
        if (ct && Array.isArray(list)) ct.list = list.filter(hObj);    /* the counts are right even if they left */
        return true;
      });
    }, function(){ cd.form = null; loadDay(function(){ showOk(jcT("cd_done_cancel")); }); });
  });
  each("[data-cdunblock]", function(b){
    if (!window.confirm(jcT("cd_confirm_remove"))) return;
    var id = b.dataset.cdunblock;
    cdWrite(b, function(){ return rpc("jc_admin_block_remove", { p_block: id }); },
      function(){ loadDay(function(){ showOk(jcT("cd_done_remove")); }); });
  });
  var form = el("cdBlockForm");
  if (!form) return;
  function syncUntil(){
    var days = document.querySelector('input[name="cdUntil"]:checked').value === "days";
    el("cdToWrap").hidden = days; el("cdLastWrap").hidden = !days; el("cdLastHelp").hidden = !days;
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name="cdUntil"]'), function(n){ n.addEventListener("change", syncUntil); });
  syncUntil();
  followStart(el("cdFrom"), el("cdTo"), true);
  Array.prototype.forEach.call(document.querySelectorAll('input[name="cdUntil"]'), function(n){
    n.addEventListener("change", function(){ if (n.value === "days" && !el("cdLast").value) el("cdLast").value = cdAdd(cd.date, 1); });
  });
  on("cdWhole", function(){
    var f = el("cdFrom"), t = el("cdTo");
    f.selectedIndex = 0; t.selectedIndex = t.options.length - 1;
    document.querySelector('input[name="cdUntil"][value="day"]').checked = true; syncUntil();
  });
  each("[data-cdpre]", function(b){
    var w = el("cdWhy");
    w.value = b.dataset.cdpre === "other" ? "" : jcT("cd_pre_" + b.dataset.cdpre);
    w.focus();
  });
  form.addEventListener("submit", function(e){ e.preventDefault(); cdBlockSubmit(); });
}
function cdBlockSubmit(){
  if (!cd || !cd.slots || cdBusy) return;            /* a day reload / a write on its way (review M1 / L4) */
  var why = el("cdWhy").value.trim();
  if (why.length < 3) return cdMsg("REASON");
  var a = cd.slots[+el("cdFrom").value];
  if (!a) return cdMsg("RANGE");
  var name = ar() && cd.f.name_ar ? cd.f.name_ar : cd.f.name_en;
  var days = document.querySelector('input[name="cdUntil"]:checked').value === "days";
  var b = el("cdBlockGo");
  if (!days) {
    var zi = +el("cdTo").value, z = cd.slots[zi];
    if (!z || zi < +el("cdFrom").value) return cdMsg("RANGE");
    var n = cd.slots.slice(+el("cdFrom").value, zi + 1).filter(function(s){ return cdBooked(s) && !cdOver(s); }).length;
    var ask = jcFmt("cd_confirm_block", { c: name, r: "⁦" + cdDayText(cd.date) + " " + cdTime(a.starts_at) + "–" + cdTime(z.ends_at) + "⁩" }) +
      (n > 0 ? " " + jcFmt("cd_confirm_block_n", { n: n }) : "");
    if (!window.confirm(ask)) return;
    return cdBlockSend(b, a.starts_at, z.ends_at, why);
  }
  var last = el("cdLast").value;
  if (!cdIsDate(last) || last <= cd.date || last > cdAdd(cd.date, CD_SPAN)) return cdMsg("RANGE_DAYS");
  /* the end is the last slot of that day, as the server lays it out (community time, its own hours) */
  cdWrite(b, function(){
    return rpc("jc_admin_facility_day", { p_facility: cd.f.id, p_date: last }).then(function(d){
      var s = cdSlots(d);
      if (!s || !s.length) throw jcErr("NO_SLOTS");
      return s[s.length - 1].ends_at;
    });
  }, function(end){
    var ask = jcFmt("cd_confirm_block", { c: name, r: "⁦" + cdDayText(cd.date) + " " + cdTime(a.starts_at) + " – " + cdDayText(last) + " " + cdTime(end) + "⁩" }) +
      " " + jcT("cd_confirm_block_days");
    if (!window.confirm(ask)) { if (el("cdBlockGo")) el("cdBlockGo").disabled = false; return; }
    cdBlockSend(el("cdBlockGo"), a.starts_at, end, why);
  });
}
function cdBlockSend(b, from, to, why){
  cdWrite(b, function(){
    return rpc("jc_admin_block_create", { p_facility: cd.f.id, p_starts: from, p_ends: to, p_reason: why }).then(function(r){
      loadCourts();                                /* upcoming counts changed: re-read now (never null a list that may be on screen) */
      return hObj(r) || {};
    });
  }, function(r){
    var n = typeof r.bookings_cancelled === "number" ? r.bookings_cancelled : 0;
    cd.form = null;
    loadDay(function(){ showOk(n > 0 ? jcFmt("cd_done_block", { n: n }) : jcT("cd_done_block_0")); });
  });
}
/* every write: one at a time; cdBusy always comes back down; an answer after leaving changes nothing on screen */
function cdWrite(b, call, done){
  if (cdBusy) return;
  var mine = cd;
  cdBusy = true; if (b) b.disabled = true;
  Promise.resolve().then(call).then(function(d){
    cdBusy = false;
    if (cd !== mine || current !== "courtday") return;
    return done(d);
  }).catch(function(e){
    cdBusy = false; if (b) b.disabled = false;
    if (cd !== mine || current !== "courtday") return;
    if (e && e.code === "NOT_ADMIN") return fail(e);
    if (e && e.code === "NOT_FOUND") { cd.form = null; return loadDay(function(){ cdMsg("NOT_FOUND"); }); }
    cdMsg((e && e.code) || "UNKNOWN");
  });
}

