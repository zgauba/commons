/* admin/rows.js: event row actions, close / rotate, home pin saves. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
function closesAt(e){
  return e.closes_at || (e.ends_effective ? new Date(Date.parse(e.ends_effective) + 864e5).toISOString() : null);
}
/* R2a (D-M4): a start with no end means "sign-ups stop 6 h after the start, it closes a day later" — say so */
function noEndWarn(start, end){ return start && !end ? "\n\n" + jcT("adm_no_end_warn") : ""; }

/* R1.1 — the pin fix. The write answers with the pin (not the homes list): the list is read again,
   then Households shows the result. Undo puts the old spot back — a home with no pin before has none
   to put back. A refused spot (BAD_PIN: outside the community) keeps the map open. hhBusy stays on
   until the list is read again: a tap in between would be thrown away by the redraw. */
function hhReread(then){
  return rpc("jc_admin_homes_list").then(function(d){
    d = hhShape(d);
    if (d && hh) { hh.data = d; hh.open = null; }
  }, function(){}).then(function(){             /* the pin DID move: say so even if the re-read fails */
    hhBusy = false;
    if (current !== "hhpin" && current !== "households") return;   /* never pull them off another screen */
    hhPin = null; show("households"); then();
  });
}
function hhAfterPin(text, undo){ return hhReread(function(){ okUndo(text, undo); }); }
/* Undo is on Households (no map): undo=true words a refused old spot for that, other failures plainly */
function hhPinErr(err, undo){
  err = err && err.code ? err : { code: "UNKNOWN" };
  var k = "adm_hh_err_" + err.code;
  if (err.code === "NOT_FOUND" && hh) return hhReread(function(){ hhMsg(jcT(k)); });   /* the home went away */
  hhBusy = false;
  Array.prototype.forEach.call(document.querySelectorAll("#view button"), function(n){ n.disabled = false; });
  if (err.code === "NOT_ADMIN") return fail(err);
  if (undo) return hhMsg(jcT(err.code === "BAD_PIN" ? "adm_hh_pin_undo_bad" : "err_UNKNOWN"));
  if (jcT(k) === k) return fail(err);
  hhMsg(jcT(k));
}
function hhPinSave(){
  var h = hhHome(hhPin && hhPin.id);
  if (!h || hhBusy) return;
  if (!vmap) return hhMsg(jcT("adm_hh_pin_nomap"));          /* no map (Leaflet didn't load) = no new spot */
  var p = centerOf(vmap), label = jcHomeLabel(h), id = h.id;
  if (!window.confirm(jcFmt("adm_hh_pin_confirm", { h: label }))) return;
  hhBusy = true;
  ["hhPinGo", "hhPinCancel"].forEach(function(b){ if (el(b)) el(b).disabled = true; });
  rpc("jc_admin_home_pin_set", { p_home: id, p_lat: p.lat, p_lng: p.lng }).then(function(r){
    var from = r && Array.isArray(r.from) && r.from.length === 2 ? r.from : null;
    var undo = from ? function(){
      if (hhBusy) return false;                  /* okUndo keeps the button live */
      hhBusy = true;
      rpc("jc_admin_home_pin_set", { p_home: id, p_lat: from[0], p_lng: from[1] }).then(function(){
        return hhAfterPin(jcT("adm_undone"), null);
      }, function(err){ hhPinErr(err, true); });
    } : null;
    return hhAfterPin(jcFmt(from ? "adm_hh_pin_ok" : "adm_hh_pin_ok_new", { h: label }), undo);
  }, function(err){ hhPinErr(err, false); });
}

function eventRow(e){
  /* RB3-i: the status is labels, [text key, .chip colour] each; what a status means for residents, or when an ended
     event closes, stays in words at the start of the line */
  var labels, meaning = null;
  if (e.status === "draft") labels = [["adm_status_draft", " draft"]];
  else if (e.status === "archived") labels = [["adm_status_archived", ""]];
  else if (e.ended === true) { labels = [["evl_st_ended", ""]]; meaning = jcFmt("evl_st_closes", { t: fmtDate(closesAt(e)) }); }   /* R2a (D2) */
  else if (e.coming_soon) { labels = [["coming_soon", " warn"]]; meaning = jcT("evl_st_soon_d"); }                                /* T5.4 */
  else labels = [["evl_st_live", " good"], e.signups_open ? ["evl_st_open", ""] : ["evl_st_paused", " warn"]];
  var place = e.kind === "venue"                                     /* T5.2 2c */
    ? (e.venue_name_en ? jcFmt("adm_at", { v: ar() && e.venue_name_ar ? e.venue_name_ar : e.venue_name_en }) : jcT("adm_no_venue"))
    : null;
  var line = [meaning, place, fmtDate(e.starts_at),
              jcFmt(e.kind === "venue" ? "adm_households" : "adm_homes", { n: e.entries || 0 })].filter(Boolean).join(" · ");
  var acts = "";
  function btn(a, label, ghost, danger){
    return '<button class="btn' + (ghost ? ' ghost' : '') + (danger ? ' danger' : '') + ' small" type="button" data-act="' + a + '" data-id="' + esc(e.id) + '">' + esc(label) + '</button>';
  }
  if (e.status === "draft") acts = btn("edit", jcT("adm_edit"), true) +
    /* T5.4: two ways out of a draft — on the list as "coming soon" (title only), or open for sign-ups */
    (isOrganizer() ? btn("announce", jcT("adm_announce"), true) + btn("publish", jcT("adm_publish_open"))
                   : '<span class="help">' + esc(jcT("adm_publish_note")) + '</span>');
  if (e.status === "live") {
    acts = btn("edit", jcT("adm_edit"), true) +
      btn(e.signups_open ? "pause" : "open", jcT(e.signups_open ? "adm_pause_signups" : "adm_open_signups"), true) +
      btn("close", jcT("adm_close"), true, true) +           /* UI review #6: red outline, as Not a stray */
      /* T5.4b: back to coming soon — organizers, while nobody has signed up (the server checks too) */
      (isOrganizer() && !e.coming_soon && !e.entries ? btn("announce", jcT("adm_back_to_soon"), true) : '');   /* E8: the title opens it */
  }
  if (e.status === "archived") acts = '<a class="btn ghost small" href="../events/?id=' + esc(e.id) + '">' + esc(jcT("adm_numbers")) + '</a>';
  if (e.status !== "draft") acts = btn("signups", jcT("adm_signups"), true) + acts;      /* T5.2 PR 4 */
  if (e.status !== "archived" && has("community")) acts += btn("admins", jcT("adm_admins"), true);
  return '<li data-event="' + esc(e.slug) + '"><div><b>' + (e.status === "live"
      ? '<a class="evtitle-link" href="../events/?id=' + esc(e.id) + '">' + esc(title(e)) + '</a>' : esc(title(e))) + '</b>' +
    '<small>' + esc(line) + '</small><div class="evstate">' + labels.map(function(l){
      return '<span class="chip' + l[1] + '">' + esc(jcT(l[0])) + '</span>';
    }).join("") + '</div></div>' +
    '<div class="acts">' + acts + '</div>' +
    (closing === e.id
      ? '<form class="closeform" id="closeForm" novalidate><p class="help">' + esc(jcFmt("adm_close_help", { slug: e.slug })) + '</p>' +
        '<input id="closeSlug" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="' + esc(e.slug) + '">' +
        '<button class="btn danger" id="closeGo" type="submit">' + esc(jcT("adm_close_go")) + '</button></form>'
      : '') +
    (admining === e.id ? adminsPanel(e) : '') + '</li>';
}

function act(a, id, b){
  var e = byId(id);
  if (!e) return;
  if (a === "edit") return openEditor(e);
  if (a === "signups") return openSignups(e);
  if (a === "admins") return toggleAdmins(id);
  if (a === "close") { closing = closing === id ? null : id; admining = null; adminsData = null; show("home"); if (el("closeSlug")) el("closeSlug").focus(); return; }
  if ((a === "publish" || a === "open") && e.kind === "venue" && (!e.venue_name_en || e.venue_lat == null)) {
    /* say what's missing before asking the server (which refuses with NO_VENUE anyway) */
    var miss = [!e.venue_name_en ? jcT("ed_venue_name_en") : null, e.venue_lat == null ? jcT("ed_venue_pin_label") : null].filter(Boolean);
    var m = el("msg"); m.className = "msg err";
    m.textContent = jcFmt(a === "open" ? "adm_open_missing" : "adm_publish_missing", { list: miss.join(", ") });
    return m.scrollIntoView({ block: "nearest" });
  }
  /* R2a (F2): a homes event needs its date to go live (opening a coming-soon one is its publish) */
  if ((a === "publish" || (a === "open" && e.coming_soon)) && e.kind !== "venue" && !e.starts_at) {
    var md = el("msg"); md.className = "msg err";
    md.textContent = jcFmt(a === "open" ? "adm_open_missing" : "adm_publish_missing", { list: jcT("ed_starts") });
    return md.scrollIntoView({ block: "nearest" });
  }
  if (a === "publish" && !window.confirm(jcFmt("adm_publish_confirm", { t: title(e) }) + noEndWarn(e.starts_at, e.ends_at))) return;
  if (a === "open" && e.coming_soon && e.starts_at && !e.ends_at && !window.confirm(jcT("adm_no_end_warn"))) return;
  if (a === "announce" && !window.confirm(jcFmt(e.status === "live" ? "adm_back_soon_confirm" : "adm_announce_confirm", { t: title(e) }))) return;
  var call = a === "publish" ? rpc("jc_admin_event_publish", { p_event: id })
    : a === "announce" ? rpc("jc_admin_event_announce", { p_event: id })
    : rpc("jc_admin_event_signups", { p_event: id, p_open: a === "open" });
  b.disabled = true;
  call.then(function(list){
    events = list; evFollow(id); show("home");
    showOk(jcT(a === "publish" ? "adm_published" : a === "announce" ? "adm_announced" : a === "open" ? "adm_opened" : "adm_paused"));
  }, function(err){ b.disabled = false; fail(err); });
}

function closeEvent(){
  var e = byId(closing);
  if (!e) return;
  if (el("closeSlug").value.trim() !== e.slug) return showErr("CLOSE_CONFIRM");
  busy("closeGo", true);
  rpc("jc_event_close", { p_event: e.id, p_confirm: e.slug }).then(function(snap){
    closing = null;
    return rpc("jc_admin_events_list").then(function(list){
      events = list; evFollow(e.id); show("home");
      showOk(jcFmt("adm_closed_ok", { n: (snap && snap.homes) || 0 }));
    });
  }, function(err){ busy("closeGo", false); fail(err); });
}

function rotate(scope, b){
  if (!window.confirm(jcT(scope === "join" ? "adm_rotate_confirm_join" : "adm_rotate_confirm"))) return;
  b.disabled = true;
  rpc("jc_admin_code_rotate", { p_scope: scope }).then(function(r){
    current = "codes";
    newCode = { scope: r.scope, code: r.code };   /* drawn once; the next show() drops it */
    VIEWS.codes();
  }, function(err){ b.disabled = false; fail(err); });
}

