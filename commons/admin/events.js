/* admin/events.js: event editor, kind + venue, sign-ups, banner, questions, save, loadHome. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
function openEditor(ev){
  closing = null;
  if (!ev) return show("templates");        /* a new event starts from a template (2c) */
  ed = { ev: ev, qs: fromSchema(ev.payload_schema), locked: ev.entries > 0, slugTouched: true,
         kind: ev.kind || "homes", look: ev.look || "plain",
         venue: ev.venue_lat != null ? { lat: ev.venue_lat, lng: ev.venue_lng } : null };
  show("editor");
}

/* ---------- kind + venue (T5.2 2c) ---------- */
function kindNow(){ var r = document.querySelector('input[name="kind"]:checked'); return r ? r.value : ed.kind; }
function syncKind(){
  var venue = kindNow() === "venue";
  el("venueBox").hidden = !venue;
  if (venue && !vmap) initVenueMap();       /* Leaflet needs a visible box to size itself */
  else if (venue) vmap.invalidateSize();    /* shown again: the box may have changed size meanwhile */
}
function drawVenueState(){
  var n = el("venueState");
  if (n) n.textContent = ed.venue ? jcT("ed_venue_set") : jcT("ed_venue_unset");
}
/* Same pin drop as a home: pan the map until the place is under the ring, then
   "The place is here". Nothing is taken from the map until that tap. */
function initVenueMap(){
  vmap = initPinMap(ed.venue ? [ed.venue.lat, ed.venue.lng] : null);
  if (!vmap) return;
  on("setVenue", function(){
    var p = vmap.getCenter();
    ed.venue = { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
    drawVenueState();
  });
}

/* The markup initPinMap wires up: map + ring, Streets / Satellite, Find me (pins are set on the map only — Zee 2026-11-12) */
function pinMapHtml(){
  return jcPinPickerHtml("vmap", "vpin");
}
/* The pin-drop map in #vmap (venue pin, court pin, pin move): Streets / Satellite, Find me.
   center = [lat, lng] or null for the community's own view. */
function initPinMap(center){
  if (typeof L === "undefined") return null;
  var from = jcPinStart(cfg, center, 18);
  var m = jcPinPicker("vmap", { center: from.center, zoom: from.zoom, locateZoom: 18, onError: showErr,
    alive: function(){ return vmap === m; } });
  return m;
}
function centerOf(m){
  var p = m.getCenter();
  return { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
}

/* ---------- sign-ups (T5.2 PR 4) ---------- */
function openSignups(e){
  closing = null; admining = null; adminsData = null;
  su = { ev: e, list: null, open: null, failed: null };
  show("signups");
  rpc("jc_admin_entries_list", { p_event: e.id }).then(function(list){
    if (!su || su.ev.id !== e.id) return;
    su.list = list || []; show("signups");
  }, function(err){
    if (err.code === "NOT_ADMIN" || !su || su.ev.id !== e.id) return fail(err);
    su.failed = err.code; show("signups");          /* not "Working…" forever: say why, offer Retry */
  });
}
function refreshList(id){
  return rpc("jc_admin_entries_list", { p_event: id }).then(function(list){
    if (su && su.ev.id === id) su.list = list || [];
  });
}
function leaveSignups(){ su = null; pm = null; show("home"); }

function fieldsOf(e){ return ((e && e.payload_schema) || {}).fields || {}; }
function answerText(spec, v){
  if (typeof v === "boolean") return jcT(v ? "ev_yes" : "ev_no");
  return (spec && (jcOwn(spec["labels_" + jcLang()], v) || jcOwn(spec.labels_en, v))) || String(v);
}
function questionText(k, spec){ return (spec && (spec["label_" + jcLang()] || spec.label_en)) || k; }
/* [question, answer] for every answer, short answers included, then the household's note — the shared label → value
   list, as the household sees it on My Sign-Up (UI review E5) */
function answersOf(x){
  var fields = fieldsOf(su.ev);
  var rows = Object.keys(x.payload || {}).map(function(k){ return [questionText(k, fields[k]), answerText(fields[k], x.payload[k])]; });
  if (x.note) rows.push([jcT("ev_note_h"), x.note]);
  return rows;
}

/* R2b-1: event-night actions on one sign-up. Treat nights say "out of treats" (as the household's own switch). */
var TREAT_LOOKS = { halloween: true, haq_al_laila: true };
function treatK(e, k){ return TREAT_LOOKS[e.look] === true ? k + "_treats" : k; }
function evFeat(e, k){ return !!(e && e.features && e.features[k] === true); }
/* the switch + supply: from 2 h before the start (when the household gets its own) until the close —
   organizers may still correct the night after it ends (Zee, 2026-11-06) */
function nightOn(e){ return e.status === "live" && !!e.starts_at && Date.now() >= Date.parse(e.starts_at) - 2 * 3600e3; }
var SU_LEVELS = [3, 2, 1, 0];       /* Plenty · Some left · Running low · Almost out — the household's order */

function entryCard(x, ro){
  var e = su.ev, venue = e.kind === "venue";
  var flags = [];
  if (x.live_state === "done") flags.push(jcT(TREAT_LOOKS[e.look] === true ? "ev_out_treats" : "ev_pin_done"));
  else if (evFeat(e, "supply") && SU_LEVELS.indexOf(x.supply_level) >= 0) flags.push(jcFmt("ev_supply_line", { s: jcT("ev_supply_" + x.supply_level) }));
  if (x.org_adjusted_at) flags.push(jcT("adm_su_adjusted"));
  if (x.hidden) flags.push(jcT("adm_su_hidden"));
  if (x.spot) flags.push(jcFmt("adm_su_spot", { s: x.spot }));
  if (!venue) flags.push(jcT(x.event_lat != null ? "adm_su_event_pin" : x.home_lat != null ? "adm_su_home_pin" : "adm_su_no_pin"));
  if (x.reports_open) flags.push(jcFmt("adm_su_reports", { n: x.reports_open }));
  var open = su.open && su.open.id === x.id ? su.open.what : null;
  function b(a, label, cls){
    return '<button class="mini' + (cls ? ' ' + cls : '') + '" type="button" data-su="' + a + '" data-id="' + esc(x.id) + '">' + esc(label) + '</button>';
  }
  var night = !venue && nightOn(e), done = x.live_state === "done";
  var acts = ro ? '' : '<div class="acts">' +
    /* R2b-1: the household's switch and supply, set for them (a no-show, a mistake) */
    (night && evFeat(e, "giant_switch")
      ? (done ? b("open", jcT(treatK(e, "adm_su_mark_open"))) : b("done", jcT(treatK(e, "adm_su_mark_done")))) : '') +
    (night && evFeat(e, "supply") && !done ? b("supply", jcT("adm_su_supply")) : '') +
    b("note", jcT(x.org_note ? "adm_su_note_edit" : "adm_su_note")) +
    (x.hidden ? b("show", jcT("adm_su_restore")) : b("hide", jcT("adm_su_hide"), "danger")) +
    (venue ? '' : b("pin", jcT("adm_su_move_pin"))) +
    (venue && e.spots ? b("spot", jcT(x.spot ? "adm_su_spot_change" : "adm_su_spot_set")) : '') +
    b("withdraw", jcT("adm_su_withdraw"), "danger") + '</div>';
  var form = '';
  /* R2b-1: the four levels, the current one pressed, and Clear */
  if (open === "supply") form = '<div class="suform" data-supply-panel data-id="' + esc(x.id) + '">' +
    '<p class="help">' + esc(jcFmt("adm_su_supply_label", { h: jcHomeLabel(x) })) + '</p>' +
    '<div class="seg4" role="group" aria-label="' + esc(jcFmt("adm_su_supply_label", { h: jcHomeLabel(x) })) + '">' + SU_LEVELS.map(function(n){
      return '<button type="button" class="mini" data-level="' + n + '" aria-pressed="' + (x.supply_level === n) + '">' + esc(jcT("ev_supply_" + n)) + '</button>';
    }).join("") + '</div>' +
    '<div class="row">' + (SU_LEVELS.indexOf(x.supply_level) >= 0 ? '<button class="btn ghost small" type="button" data-supclear>' + esc(jcT("adm_su_supply_clear")) + '</button>' : '') +
    '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></div>';
  if (open === "note") form = '<form class="suform" data-form="note" data-id="' + esc(x.id) + '" novalidate>' +
    '<label>' + esc(jcT("adm_su_note_label")) + '<textarea maxlength="280" dir="auto" data-in></textarea></label>' +
    '<p class="help">' + esc(jcT("adm_su_note_help")) + '</p>' +
    '<div class="row"><button class="btn small" type="submit">' + esc(jcT("ed_save")) + '</button>' +
    (x.org_note ? '<button class="btn ghost small" type="button" data-clear>' + esc(jcT("adm_su_note_clear")) + '</button>' : '') +
    '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  if (open === "spot") form = '<form class="suform" data-form="spot" data-id="' + esc(x.id) + '" novalidate>' +
    '<label>' + esc(jcT("adm_su_spot_label")) + '<input type="text" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" dir="ltr" data-in></label>' +
    '<div class="row"><button class="btn small" type="submit">' + esc(jcT("ed_save")) + '</button>' +
    (x.spot ? '<button class="btn ghost small" type="button" data-clear>' + esc(jcT("adm_su_spot_clear")) + '</button>' : '') +
    '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  /* everything residents typed is escaped */
  return '<li class="' + (x.hidden ? 'hidden' : '') + '" data-entry="' + esc(x.id) + '"><b>' + esc(jcHomeLabel(x)) + '</b>' +
    (flags.length ? '<div class="flags">' + flags.map(function(f){ return '<span>' + esc(f) + '</span>'; }).join("") + '</div>' : '') +
    (answersOf(x).length ? jcFactsHtml(answersOf(x)) : '') +          /* typed text: dd dir="auto" in the kit */
    (x.org_note ? '<div class="orgnote"><small>' + esc(jcT("adm_su_note_label")) + '</small><span dir="auto">' + esc(x.org_note) + '</span></div>' : '') +
    acts + form + '</li>';
}

function byEntry(id){ return ((su && su.list) || []).filter(function(x){ return x.id === id; })[0]; }
/* a write that returns the whole list (moderate / spot / event pin) → redraw, then say so.
   One at a time across every card (code review L6): a second tap while one is in flight is ignored
   (returns false = "not started", which keeps an Undo button usable). */
var suBusy = false;
function suWrite(name, args, okText, undo){
  if (suBusy) return false;
  suBusy = true;
  var id = su.ev.id, from = screenKey();
  return rpc(name, args).finally(function(){ suBusy = false; }).then(function(list){
    if (!su || su.ev.id !== id) return;
    su.list = list || [];
    if (screenKey() !== from) return;       /* a late answer: keep the data, don't pull them off another screen (review) */
    su.open = null; pm = null;
    show("signups");
    okUndo(okText, undo);
  }, suFail);
}
function screenKey(){ return current + (pm ? ":" + pm.x.id : ""); }
/* any failed write: buttons usable again (a re-render would drop what was typed), then say why */
function suFail(err){
  Array.prototype.forEach.call(document.querySelectorAll("#view button"), function(n){ n.disabled = false; });
  /* R2b-1 (db review L3): the sign-up changed meanwhile (a double tap, another organizer, the household) —
     re-read the list and say so, instead of a bare "not available" over a stale card */
  if (err && err.code === "NOT_FOUND" && su && current === "signups") {
    var id = su.ev.id;
    return refreshList(id).then(null, function(){}).then(function(){
      if (!su || su.ev.id !== id || current !== "signups") return;
      su.open = null; show("signups");
      var m = el("msg");
      if (m) { m.className = "msg err"; m.textContent = jcT("adm_su_err_NOT_FOUND"); }
    });
  }
  fail(err);
}
/* the ok message, with an Undo button when the change can be put back */
function okUndo(text, undo){
  showOk(text);
  if (!undo) return;
  var u = document.createElement("button");
  u.type = "button"; u.className = "mini"; u.id = "undo"; u.textContent = jcT("adm_undo");
  u.style.marginInlineStart = "10px";
  u.addEventListener("click", function(){ u.disabled = true; if (undo() === false) u.disabled = false; });   /* false = not started */
  el("msg").appendChild(u);
}

function wireEntries(){
  Array.prototype.forEach.call(document.querySelectorAll("[data-su]"), function(b){
    b.addEventListener("click", function(){
      var x = byEntry(b.dataset.id), a = b.dataset.su;
      if (!x) return;
      if (a === "note" || a === "spot" || a === "supply") {
        su.open = su.open && su.open.id === x.id && su.open.what === a ? null : { id: x.id, what: a };
        show("signups");
        var f = document.querySelector('[data-form] [data-in]');
        if (f) { f.value = f.defaultValue = (a === "note" ? x.org_note : x.spot) || ""; f.focus(); }
        return;
      }
      if (a === "pin") { pm = { x: x }; return show("pinmove"); }
      if (suBusy) return;                     /* another card's write is still in flight */
      var h = jcHomeLabel(x);
      /* R2b-1: no Undo for a removal — the confirm names the home; before the end the household can sign up again */
      if (a === "withdraw") {
        if (!window.confirm(jcFmt("adm_su_withdraw_confirm", { h: h }))) return;
        b.disabled = true;
        return suWrite("jc_admin_entry_withdraw", { p_entry: x.id }, jcFmt("adm_su_withdrawn_ok", { h: h }));
      }
      if (a === "done" || a === "open") {
        b.disabled = true;
        return suWrite("jc_admin_entry_live_set", { p_entry: x.id, p_state: a === "done" ? "done" : "active", p_supply: null, p_supply_clear: false },
          jcFmt(treatK(su.ev, a === "done" ? "adm_su_done_ok" : "adm_su_open_ok"), { h: h }));
      }
      b.disabled = true;
      var hide = a === "hide";
      suWrite("jc_admin_entry_moderate", { p_entry: x.id, p_hidden: hide, p_org_note: null },
        jcFmt(hide ? "adm_su_hidden_ok" : "adm_su_restored_ok", { h: jcHomeLabel(x) }),
        function(){ suWrite("jc_admin_entry_moderate", { p_entry: x.id, p_hidden: !hide, p_org_note: null }, jcT("adm_undone")); });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-supply-panel]"), function(p){
    var x = byEntry(p.dataset.id);
    if (!x) return;
    var h = jcHomeLabel(x);
    function send(level){
      if (suBusy) return;
      Array.prototype.forEach.call(p.querySelectorAll("button"), function(n){ n.disabled = true; });
      suWrite("jc_admin_entry_live_set", { p_entry: x.id, p_state: null, p_supply: level, p_supply_clear: level === null },
        level === null ? jcFmt("adm_su_supply_cleared", { h: h }) : jcFmt("adm_su_supply_ok", { h: h, s: jcT("ev_supply_" + level) }));
    }
    Array.prototype.forEach.call(p.querySelectorAll("[data-level]"), function(n){
      n.addEventListener("click", function(){
        if (n.getAttribute("aria-pressed") === "true") return;   /* already that level: Clear Supply removes it */
        send(Number(n.dataset.level));
      });
    });
    var clr = p.querySelector("[data-supclear]");
    if (clr) clr.addEventListener("click", function(){ send(null); });
    p.querySelector("[data-cancel]").addEventListener("click", function(){ su.open = null; show("signups"); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-form]"), function(f){
    var x = byEntry(f.dataset.id), what = f.dataset.form, inp = f.querySelector("[data-in]");
    function send(v){
      if (suBusy) return;
      Array.prototype.forEach.call(f.querySelectorAll("button"), function(n){ n.disabled = true; });
      what === "note"
        ? suWrite("jc_admin_entry_moderate", { p_entry: x.id, p_hidden: null, p_org_note: v },
                  jcFmt(v ? "adm_su_note_ok" : "adm_su_note_cleared", { h: jcHomeLabel(x) }))
        : suWrite("jc_admin_entry_spot_set", { p_entry: x.id, p_spot: v },
                  v ? jcFmt("adm_su_spot_ok", { h: jcHomeLabel(x), s: v.toUpperCase() }) : jcFmt("adm_su_spot_cleared", { h: jcHomeLabel(x) }));
    }
    f.addEventListener("submit", function(e2){
      e2.preventDefault();
      var v = inp.value.trim();
      if (what === "spot" && v && !/^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/.test(v)) return showErr("BAD_SPOT");
      if (what === "note" && v.length > 280) return showErr("BAD_NOTE");
      send(v);
    });
    var clr = f.querySelector("[data-clear]");
    if (clr) clr.addEventListener("click", function(){ send(""); });
    f.querySelector("[data-cancel]").addEventListener("click", function(){ su.open = null; show("signups"); });
  });
}

/* Pin move (plan Q2): "home" = the home's own pin, everywhere (jc_admin_home_pin_set);
   "event" = this event only (jc_admin_entry_pin_set); "reset" = drop the event-only pin.
   The confirm names the home (premortem #1); Undo puts the old spot back. */
function movePin(how){
  var x = pm.x, h = jcHomeLabel(x);
  if (how !== "reset" && !vmap) return showErr("BAD_PIN");      /* no map (Leaflet didn't load) = no new spot */
  var p = how === "reset" ? null : centerOf(vmap);
  if (!window.confirm(jcFmt("adm_pm_confirm_" + how, { h: h }))) return;
  ["pmHome", "pmEvent", "pmReset"].forEach(function(id){ if (el(id)) el(id).disabled = true; });
  if (how === "home") {
    var id = su.ev.id;
    return rpc("jc_admin_home_pin_set", { p_home: x.home_id, p_lat: p.lat, p_lng: p.lng }).then(function(r){
      var from = r && r.from;
      var undo = from ? function(){
        rpc("jc_admin_home_pin_set", { p_home: x.home_id, p_lat: from[0], p_lng: from[1] }).then(function(){
          return refreshList(id).then(null, function(){});        /* put back either way; the list may lag */
        }).then(function(){
          if (!su || su.ev.id !== id) return;
          show("signups"); showOk(jcT("adm_undone"));
        }, suFail);
      } : null;
      var text = jcFmt(x.event_lat != null ? "adm_pm_home_ok_shadowed" : "adm_pm_home_ok", { h: h });
      /* the pin DID move: say so even if the list refresh fails (review) */
      return refreshList(id).then(null, function(){}).then(function(){
        if (!su || su.ev.id !== id) return;
        pm = null; show("signups"); okUndo(text, undo);
      });
    }, suFail);
  }
  var was = x.event_lat != null ? { lat: x.event_lat, lng: x.event_lng } : null;
  suWrite("jc_admin_entry_pin_set", { p_entry: x.id, p_lat: p ? p.lat : null, p_lng: p ? p.lng : null },
    jcFmt(how === "reset" ? "adm_pm_reset_ok" : "adm_pm_event_ok", { h: h }),
    function(){
      suWrite("jc_admin_entry_pin_set", { p_entry: x.id, p_lat: was ? was.lat : null, p_lng: was ? was.lng : null }, jcT("adm_undone"));
    });
}

/* CSV, built on this phone from what the screen already has (plan Q1) — nothing stored.
   Cells a spreadsheet would read as a formula get a leading ' (resident-typed text). */
function csvCell(v){
  var s = v == null ? "" : String(v);
  /* numbers come from the server (a negative longitude stays a number); text — including
     text that starts with whitespace — is defused (security review PR 4) */
  if (typeof v !== "number" && /^[\s=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function downloadCsv(){
  var e = su.ev, fields = fieldsOf(e), keys = Object.keys(fields);
  var head = [jcT("csv_village"), jcT("csv_home"), jcT("csv_status"), jcT("csv_hidden")]
    .concat(e.spots ? [jcT("csv_spot")] : [])
    .concat(e.kind === "venue" ? [] : [jcT("csv_pin"), jcT("csv_lat"), jcT("csv_lng")])
    .concat(keys.map(function(k){ return questionText(k, fields[k]); }))
    .concat([jcT("csv_note"), jcT("csv_org_note"), jcT("csv_reports"), jcT("csv_signed_up"), jcT("csv_updated"),
             jcT("csv_org_adjusted"), jcT("csv_org_withdrawn")]);                                     /* R2b-1 */
  var rows = su.list.map(function(x){
    var evPin = x.event_lat != null;
    return [jcVillageName(cfg, x.village), jcHomeLabel(x), jcT("csv_st_" + x.status) === "csv_st_" + x.status ? x.status : jcT("csv_st_" + x.status),
            x.hidden ? jcT("ev_yes") : ""]
      .concat(e.spots ? [x.spot || ""] : [])
      .concat(e.kind === "venue" ? [] : [jcT(evPin ? "csv_pin_event" : x.home_lat != null ? "csv_pin_home" : "csv_pin_none"),
        evPin ? x.event_lat : x.home_lat, evPin ? x.event_lng : x.home_lng])
      .concat(keys.map(function(k){ var p = x.payload || {}; return k in p ? answerText(fields[k], p[k]) : ""; }))
      .concat([x.note || "", x.org_note || "", x.reports_open || 0, x.created_at || "", x.updated_at || "",
               x.org_adjusted_at || "", x.org_withdrawn_at || ""]);
  });
  /* BOM: Excel reads the file as UTF-8 (Arabic village names, notes) */
  var text = "﻿" + [head].concat(rows).map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
  var url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  var a = document.createElement("a");
  a.href = url; a.download = e.slug + "-signups.csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 10000);
}

/* ---------- the banner (T5.2 PR 4) ---------- */
/* R2a (U3): an organizer can tie the banner to a live event — closing that event takes it down */
function tieEvents(){ return events.filter(function(e){ return e.status === "live"; }); }
function bannerTieHtml(){
  if (!isOrganizer() || !tieEvents().length) return '';
  return '<label class="tie">' + esc(jcT("adm_banner_tie")) + '<select id="bannerEvent">' +
    '<option value="">' + esc(jcT("adm_banner_tie_none")) + '</option>' +
    tieEvents().map(function(e){
      return '<option value="' + esc(e.id) + '">' + esc(ar() && e.title_ar ? e.title_ar : e.title_en) + '</option>';
    }).join("") + '</select></label>';
}
function wireBanner(){
  var f = el("bannerForm");
  if (!f) return;
  var t = el("bannerText");
  t.value = t.defaultValue = (cfg && cfg.broadcast) || "";
  if (bannerDraft !== null) { t.value = bannerDraft; bannerDraft = null; }   /* typed before a tab switch */
  function post(text){
    if (text && !window.confirm(jcT("adm_banner_confirm"))) return;
    busy(text ? "bannerSave" : "bannerClear", true);
    var tie = text && el("bannerEvent") ? el("bannerEvent").value : "";
    (tie ? rpc("jc_admin_broadcast_set_event", { p_text: text, p_event: tie })
         : rpc("jc_admin_broadcast_set", { p_text: text })).then(function(r){
      cfg = Object.assign({}, cfg || {}, { broadcast: (r && r.broadcast) || "" });
      paint(); show("home");
      showOk(jcT(!cfg.broadcast ? "adm_banner_cleared" : tie ? "adm_banner_posted_tied" : "adm_banner_posted"));
    }, function(err){ busy(text ? "bannerSave" : "bannerClear", false); fail(err); });
  }
  f.addEventListener("submit", function(e){
    e.preventDefault();
    var v = t.value.trim();
    if (!v) return showErr("BANNER_EMPTY");
    if (v.length > 280) return showErr("TOO_LONG");
    post(v);
  });
  on("bannerClear", function(){ post(""); });
}

/* ---------- questions: schema <-> editable list ---------- */
function newChoice(){ return { value: null, en: "", ar: "", glyph: "", allergy: false, split: false }; }
function fromSchema(schema){
  var fields = (schema && schema.fields) || {};
  return Object.keys(fields).map(function(k){
    var f = fields[k] || {};
    var len = f.labels_en || {}, lar = f.labels_ar || {}, gl = f.glyphs || {};
    return {
      key: k, label_en: f.label_en || "", label_ar: f.label_ar || "",
      type: f.type === "bool" || f.type === "text" ? f.type : "enum",
      required: !!f.required, pin: f.pin === "ring" || f.pin === "glyph" ? f.pin : "", max: f.max,
      choices: (f.values || []).map(function(v){ return { value: v, en: jcOwn(len, v) || "", ar: jcOwn(lar, v) || "", glyph: jcOwn(gl, v) || "",
        allergy: Array.isArray(f.allergy_friendly) && f.allergy_friendly.indexOf(v) >= 0,
        split: Array.isArray(f.ring_split) && f.ring_split.indexOf(v) >= 0 }; })
    };
  });
}
/* "Kids should come to…" → "kids_should_come_to"; server rule: ^[a-z][a-z0-9_]{0,30}$, never "note" */
function keyFrom(text, taken, fallback, max){
  var k = String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+/, "").replace(/_+$/, "").slice(0, max).replace(/_+$/, "");
  if (!k || k === "note") k = fallback;
  var base = k, n = 2;
  while (taken.indexOf(k) >= 0) { k = base.slice(0, max - 3) + "_" + n; n++; }
  return k;
}
/* The list as the server stores it. Keys are kept once given (answers point at them);
   new questions / choices get one from their English wording. Returns {schema} or {err}. */
function toSchema(qs){
  if (qs.length > 12) return { err: "Q_TOO_MANY" };
  var fields = {}, keys = qs.map(function(q){ return q.key; }).filter(Boolean);
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i], en = q.label_en.trim();
    if (!en) return { err: "Q_LABEL" };
    if (!q.key) { q.key = keyFrom(en, keys, "q" + (i + 1), 31); keys.push(q.key); }
    var f = { type: q.type };
    if (q.required) f.required = true;
    f.label_en = en;
    if (q.label_ar.trim()) f.label_ar = q.label_ar.trim();
    if (q.type === "text" && q.max) f.max = q.max;
    if (q.type === "enum") {
      /* blank rows are ignored; a row with anything typed must have English wording */
      var cs = q.choices.filter(function(c){ return c.value || (c.en + c.ar + c.glyph).trim(); });
      if (cs.length < 2) return { err: "Q_CHOICES" };
      if (cs.length > 20) return { err: "Q_CHOICES_MAX" };
      var vals = cs.map(function(c){ return c.value; }).filter(Boolean);
      var len = {}, lar = {}, gl = {}, af = [], rs = [], anyAr = false, anyGl = false;
      for (var j = 0; j < cs.length; j++) {
        var c = cs[j];
        if (!c.en.trim()) return { err: "Q_CHOICE_LABEL" };
        if (!c.value) { c.value = keyFrom(c.en, vals, "choice_" + (j + 1), 40); vals.push(c.value); }
        len[c.value] = c.en.trim();
        if (c.ar.trim()) { lar[c.value] = c.ar.trim(); anyAr = true; }
        if (q.pin === "glyph" && c.glyph.trim()) { gl[c.value] = c.glyph.trim(); anyGl = true; }
        if (q.pin === "glyph" && c.allergy) af.push(c.value);   /* PR 5a: its icon shows teal on the map */
        if (q.pin === "ring" && c.split) rs.push(c.value);      /* 5a.1: "both" = a split ring */
      }
      f.values = cs.map(function(c){ return c.value; });
      f.labels_en = len;
      if (anyAr) f.labels_ar = lar;
      if (q.pin) f.pin = q.pin;
      if (anyGl) f.glyphs = gl;
      if (af.length) f.allergy_friendly = af;
      if (rs.length) f.ring_split = rs;
    }
    fields[q.key] = f;
  }
  var schema = { fields: fields };
  /* the server caps the stored questions at 8 KB of Postgres's jsonb text, which writes
     ": " and ", " — count those spaces too, or a wordy set passes here and fails there */
  if (pgJsonBytes(schema) > 8192) return { err: "Q_TOO_BIG" };
  return { schema: schema };
}

function pgJsonBytes(v){
  var t = JSON.stringify(v).replace(/"(?:[^"\\]|\\.)*"|([:,])/g, function(m, sep){ return sep ? sep + " " : m; });
  return new TextEncoder().encode(t).length;
}

function drawQuestions(){ return ed.locked ? drawPreview() : drawBuilder(); }

/* Editable cards. Typing updates ed.qs in place (no re-render, so focus stays); adding,
   removing, moving or changing a type re-renders from ed.qs. */
function drawBuilder(){
  var host = el("qs");
  if (!ed.qs.length) { host.innerHTML = '<p class="help">' + esc(jcT("ed_q_none")) + '</p>'; return; }
  host.innerHTML = ed.qs.map(function(q, i){
    var types = ["enum", "bool", "text"].map(function(t){
      return '<option value="' + t + '"' + (q.type === t ? ' selected' : '') + '>' + esc(jcT("ed_q_t_" + t)) + '</option>';
    }).join("");
    var pins = ["", "ring", "glyph"].map(function(p){
      return '<option value="' + p + '"' + (q.pin === p ? ' selected' : '') + '>' + esc(jcT("ed_q_pin_" + (p || "none"))) + '</option>';
    }).join("");
    return '<div class="qcard" data-q="' + i + '">' +
      '<div class="qhead"><b>' + esc(jcFmt("ed_q_n", { n: i + 1 })) + '</b><span>' +
        (i > 0 ? '<button type="button" class="mini" data-qact="up" aria-label="' + esc(jcT("ed_q_up")) + '">↑</button>' : '') +
        (i < ed.qs.length - 1 ? '<button type="button" class="mini" data-qact="down" aria-label="' + esc(jcT("ed_q_down")) + '">↓</button>' : '') +
        '<button type="button" class="mini danger" data-qact="del">' + esc(jcT("ed_q_remove")) + '</button></span></div>' +
      '<label>' + esc(jcT("ed_q_label_en")) + '<input type="text" maxlength="200" data-q-label="en" dir="ltr"></label>' +
      '<label>' + esc(jcT("ed_q_label_ar")) + '<input type="text" maxlength="200" dir="rtl" data-q-label="ar"></label>' +
      '<div class="qrow"><label>' + esc(jcT("ed_q_type")) + '<select data-q-type>' + types + '</select></label>' +
        '<label class="check"><input type="checkbox" data-q-req' + (q.required ? ' checked' : '') + '> <span>' + esc(jcT("ed_q_req")) + '</span></label></div>' +
      (q.type === "enum"
        ? '<label>' + esc(jcT("ed_q_pin")) + '<select data-q-pin>' + pins + '</select></label>' +
          '<div class="choices"><span class="clabel">' + esc(jcT("ed_q_choices")) + '</span>' + q.choices.map(function(c, j){
            return '<div class="choice" data-c="' + j + '">' +
              (q.pin === "glyph" ? '<input type="text" class="glyph" maxlength="8" data-c-f="glyph" aria-label="' + esc(jcT("ed_q_glyph_in")) + '">' : '') +
              '<input type="text" maxlength="40" data-c-f="en" dir="ltr" placeholder="' + esc(jcT("ed_q_choice_en")) + '" aria-label="' + esc(jcT("ed_q_choice_en")) + '">' +
              '<input type="text" maxlength="40" dir="rtl" data-c-f="ar" placeholder="' + esc(jcT("ed_q_choice_ar")) + '" aria-label="' + esc(jcT("ed_q_choice_ar")) + '">' +
              (q.pin === "glyph" ? '<label class="check allergy" title="' + esc(jcT("ed_q_allergy")) + '"><input type="checkbox" data-c-allergy' +
                (c.allergy ? ' checked' : '') + ' aria-label="' + esc(jcT("ed_q_allergy")) + '"><span class="tealdot" aria-hidden="true"></span></label>' : '') +
              (q.pin === "ring" ? '<label class="check allergy" title="' + esc(jcT("ed_q_split")) + '"><input type="checkbox" data-c-split' +
                (c.split ? ' checked' : '') + ' aria-label="' + esc(jcT("ed_q_split")) + '"><span class="splitdot" aria-hidden="true"></span></label>' : '') +
              '<button type="button" class="mini" data-cact="del" aria-label="' + esc(jcT("ed_q_remove_choice")) + '">✕</button></div>';
          }).join("") +
          (q.pin === "glyph" ? '<p class="help">' + esc(jcT("ed_q_allergy_help")) + '</p>' : '') +
          (q.pin === "ring" ? '<p class="help">' + esc(jcT("ed_q_split_help")) + '</p>' : '') +
          '<button type="button" class="btn ghost small" data-qact="addc">' + esc(jcT("ed_q_add_choice")) + '</button></div>'
        : '') +
    '</div>';
  }).join("");
  /* values via .value / defaultValue — never through HTML */
  Array.prototype.forEach.call(host.querySelectorAll(".qcard"), function(card){
    var q = ed.qs[+card.dataset.q];
    var lab = card.querySelectorAll("[data-q-label]");
    lab[0].value = lab[0].defaultValue = q.label_en;
    lab[1].value = lab[1].defaultValue = q.label_ar;
    lab[0].addEventListener("input", function(){ q.label_en = lab[0].value; });
    lab[1].addEventListener("input", function(){ q.label_ar = lab[1].value; });
    card.querySelector("[data-q-req]").addEventListener("change", function(e){ q.required = e.target.checked; });
    card.querySelector("[data-q-type]").addEventListener("change", function(e){
      q.type = e.target.value;
      if (q.type !== "enum") q.pin = "";
      if (q.type === "enum" && q.choices.length < 2) while (q.choices.length < 2) q.choices.push(newChoice());
      drawBuilder();
    });
    var pin = card.querySelector("[data-q-pin]");
    if (pin) pin.addEventListener("change", function(){
      /* one question drives the ring, one the icon */
      var moved = false;
      if (pin.value) ed.qs.forEach(function(o){ if (o !== q && o.pin === pin.value) { o.pin = ""; moved = true; } });
      q.pin = pin.value;
      drawBuilder();
      if (moved) showOk(jcFmt("ed_q_pin_moved", { s: jcT("ed_q_pin_" + q.pin), n: ed.qs.indexOf(q) + 1 }));
    });
    Array.prototype.forEach.call(card.querySelectorAll(".choice"), function(row){
      var c = q.choices[+row.dataset.c];
      Array.prototype.forEach.call(row.querySelectorAll("[data-c-f]"), function(inp){
        inp.value = inp.defaultValue = c[inp.dataset.cF] || "";
        inp.addEventListener("input", function(){ c[inp.dataset.cF] = inp.value; });
      });
      var al = row.querySelector("[data-c-allergy]");
      if (al) al.addEventListener("change", function(){ c.allergy = al.checked; });
      var sp = row.querySelector("[data-c-split]");
      if (sp) sp.addEventListener("change", function(){ c.split = sp.checked; });
      row.querySelector('[data-cact="del"]').addEventListener("click", function(){
        q.choices.splice(+row.dataset.c, 1); drawBuilder();
      });
    });
    Array.prototype.forEach.call(card.querySelectorAll("[data-qact]"), function(b){
      b.addEventListener("click", function(){
        var i = +card.dataset.q, a = b.dataset.qact;
        if (a === "del") ed.qs.splice(i, 1);
        if (a === "up") ed.qs.splice(i - 1, 0, ed.qs.splice(i, 1)[0]);
        if (a === "down") ed.qs.splice(i + 1, 0, ed.qs.splice(i, 1)[0]);
        if (a === "addc") {
          if (q.choices.length >= 20) return showErr("Q_CHOICES_MAX");
          q.choices.push(newChoice());
        }
        drawBuilder();
      });
    });
  });
}

/* read-only: the questions as residents will see them (labels from the schema) */
function drawPreview(){
  var fields = ((ed.ev && ed.ev.payload_schema) || {}).fields || {};
  var keys = Object.keys(fields);
  el("qs").innerHTML = keys.length ? '<ol class="qlist">' + keys.map(function(k){
    var f = fields[k] || {};
    var lab = (ar() && f.label_ar) || f.label_en || k;
    var vals = f.type === "bool" ? [jcT("ev_yes"), jcT("ev_no")]
      : (f.values || []).map(function(v){
          var g = jcOwn(f.glyphs, v);
          return (g ? g + " " : "") + ((ar() && jcOwn(f.labels_ar, v)) || jcOwn(f.labels_en, v) || v);
        });
    var notes = [];
    if (f.required) notes.push(jcT("ed_q_required"));
    if (f.pin === "ring") notes.push(jcT("ed_q_ring"));
    if (f.pin === "glyph") notes.push(jcT("ed_q_glyph"));
    if (f.pin === "glyph" && Array.isArray(f.allergy_friendly) && f.allergy_friendly.length) notes.push(jcT("ed_q_allergy_note"));
    return '<li><b>' + esc(lab) + '</b>' + (notes.length ? ' <small>(' + esc(notes.join(" · ")) + ')</small>' : '') +
      (vals.length ? '<div class="qvals">' + vals.map(function(v){ return '<span>' + esc(v) + '</span>'; }).join("") + '</div>' : '') + '</li>';
  }).join("") + '</ol>' : '<p class="help">' + esc(jcT("ed_q_none")) + '</p>';
}

/* What publishing (or opening sign-ups) still needs — the server's rule, said up front (Zee,
   2026-11-05: it saved, and only Publish said something was missing). Draft saves stay allowed. */
function missingForPublish(){
  var miss = [];
  if (kindNow() === "venue") {
    if (!el("venue_name_en").value.trim()) miss.push({ id: "venue_name_en", label: jcT("ed_venue_name_en") });
    if (!ed.venue) miss.push({ id: "venuePinHelp", label: jcT("ed_venue_pin_label") });
  }
  return miss;
}
function markMissing(miss){
  Array.prototype.forEach.call(document.querySelectorAll("#form .missing"), function(n){ n.classList.remove("missing"); n.removeAttribute("aria-invalid"); });
  miss.forEach(function(m){ var n = el(m.id); if (n) { n.classList.add("missing"); n.setAttribute("aria-invalid", "true"); } });
}

/* R2b-2: the safety box as the server stores it: { v: {phone, meeting_en, meeting_ar} (blank = undefined) } or
   { err, at }. Arabic-Indic numerals become 0-9 and whitespace runs one space; the phone rule is the server's. */
function safetyFields(){
  function one(id){ var t = el(id).value.replace(/\s+/g, " ").trim(); return t === "" ? undefined : t; }
  /* a pasted number often carries invisible direction marks, dashes, brackets or dots: marks go, the
     separators become spaces (code review L1) — the server's rule itself is unchanged */
  var phone = one("safety_phone");
  if (phone) phone = phone.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "").replace(/[-().]/g, " ")
                          .replace(/\s+/g, " ").trim() || undefined;
  if (phone) phone = phone.replace(/[\u0660-\u0669]/g, function(d){ return String(d.charCodeAt(0) - 0x660); })
                          .replace(/[\u06F0-\u06F9]/g, function(d){ return String(d.charCodeAt(0) - 0x6F0); });
  var v = { phone: phone, meeting_en: one("safety_meeting_en"), meeting_ar: one("safety_meeting_ar") };
  if (phone && typeof jcSafetyPhoneOk === "function" && !jcSafetyPhoneOk(phone)) return { err: "BAD_PHONE", at: "safety_phone" };
  if (el("f_safety").checked && !v.phone && !v.meeting_en && !v.meeting_ar) return { err: "SAFETY_EMPTY", at: "safety_phone" };
  return { v: v };
}

/* Only what changed goes to the server (premortem #1); a new event sends what's filled. */
function saveEvent(){
  var ev = ed.ev, orig = ev || {};
  var draft = !ev || ev.status === "draft";
  var f = {};
  var title_en = el("title_en").value.trim();
  markMissing(title_en ? [] : [{ id: "title_en" }]);
  if (!title_en) { el("title_en").focus(); return showErr("TITLE_REQUIRED"); }
  var miss = missingForPublish();
  var missText = miss.map(function(m){ return m.label; }).join(", ");
  markMissing(miss);
  if (miss.length) {
    if (draft || orig.coming_soon) {
      /* a draft (or a coming-soon event, T5.4) may be saved half-done — but never silently */
      if (!window.confirm(jcFmt(orig.coming_soon ? "ed_missing_confirm_soon" : "ed_missing_confirm", { list: missText }))) { el(miss[0].id).scrollIntoView({ block: "center" }); return showErr("MISSING_FOR_PUBLISH"); }
    } else {
      el(miss[0].id).scrollIntoView({ block: "center" });
      return showErr("NO_VENUE");                     /* a live event can't lose its place (server says so too) */
    }
  }
  /* R2a (F2): an open homes event keeps its date (drafts may save without one; Publish asks) */
  if (!draft && !orig.coming_soon && kindNow() !== "venue" && !el("starts_at").value) {
    markMissing([{ id: "starts_at" }]); el("starts_at").scrollIntoView({ block: "center" });
    return showErr("NO_DATE");
  }
  var slug = el("slug").value.trim();
  if (draft && !/^[a-z][a-z0-9-]{1,40}$/.test(slug)) return showErr("BAD_SLUG");
  function text(k){ var v = el(k).value.trim(); return v === "" ? null : v; }
  function put(k, v){
    var was = orig[k] === undefined || orig[k] === "" ? null : orig[k];
    if (!ev ? v !== null : JSON.stringify(v) !== JSON.stringify(was)) f[k] = v;
  }
  put("title_en", title_en);
  put("title_ar", text("title_ar"));
  if (draft) put("slug", slug);
  put("description_en", text("description_en"));
  put("description_ar", text("description_ar"));
  ["starts_at", "ends_at"].forEach(function(k){
    var v = fromLocalInput(el(k).value);
    var was = orig[k] ? new Date(orig[k]).toISOString() : null;
    if (!ev ? v !== null : v !== was) f[k] = v;
  });
  var s = fromLocalInput(el("starts_at").value), en = fromLocalInput(el("ends_at").value);
  /* <=, not <: picking a start moves an empty / earlier end onto it (followStart), so an untouched end equals the start (review M2) */
  if (s && en && new Date(en) <= new Date(s)) return showErr("BAD_DATES");
  /* features: the three switches, keeping any other flag an event already carries */
  var feats = Object.assign({}, orig.features || {});
  FEATURES.forEach(function(k){ if (el("f_" + k).checked) feats[k] = true; else delete feats[k]; });
  /* R2b-2: the safety box — its switch rides in features, its text in safety (the server checks + tidies both) */
  if (el("f_safety").checked) feats.safety = true; else delete feats.safety;
  if (JSON.stringify(feats) !== JSON.stringify(orig.features || {})) f.features = feats;
  var sf = safetyFields();
  if (sf.err) { el(sf.at).scrollIntoView({ block: "center" }); el(sf.at).focus(); return showErr(sf.err); }
  var sfWas = orig.safety || {};
  if (JSON.stringify(sf.v) !== JSON.stringify({ phone: sfWas.phone, meeting_en: sfWas.meeting_en, meeting_ar: sfWas.meeting_ar })) {
    f.safety = JSON.parse(JSON.stringify(sf.v));      /* blank (undefined) keys drop out */
  }
  /* T5.2 2c: kind + look; venue settings only for a one-place event (the server refuses
     them on a homes event, and switching to homes clears them there) */
  var kind = kindNow(), look = el("look").value;
  if (ev) {
    if (kind !== (orig.kind || "homes")) f.kind = kind;
    if (look !== (orig.look || "plain")) f.look = look;
  }
  else { if (kind !== "homes") f.kind = kind; if (look !== "plain") f.look = look; }   /* defaults aren't sent */
  if (kind === "venue") {
    put("venue_name_en", text("venue_name_en"));
    put("venue_name_ar", text("venue_name_ar"));
    put("venue_lat", ed.venue ? ed.venue.lat : null);
    put("venue_lng", ed.venue ? ed.venue.lng : null);
    if (el("capacity").validity.badInput) return showErr("BAD_CAPACITY");   /* "abc" reads as "" — not "no limit" */
    var capRaw = el("capacity").value.trim(), cap = null;
    if (capRaw) {
      cap = Number(capRaw);
      if (!(Number.isInteger(cap) && cap >= 1 && cap <= 5000)) return showErr("BAD_CAPACITY");
    }
    put("capacity", cap);
    var spots = el("spots").checked;
    if (ev ? spots !== !!orig.spots : spots) f.spots = spots;
  }
  /* compare in one canonical shape, so reopening and saving an untouched event sends nothing */
  if (!ed.locked) {
    var built = toSchema(ed.qs);
    if (built.err) return showErr(built.err);
    var was = toSchema(fromSchema(orig.payload_schema)).schema || { fields: {} };
    if (JSON.stringify(built.schema) !== JSON.stringify(was)) f.payload_schema = built.schema;
  }
  if (ev && !Object.keys(f).length) return showOk(jcT("adm_nothing"));
  /* R2a (D-M4): an open event whose dates change to "start, no end" */
  if (!draft && !orig.coming_soon && ("starts_at" in f || "ends_at" in f) && s && !en
      && !window.confirm(jcT("adm_no_end_warn"))) return;
  busy("save", true);
  var had = events.map(function(x){ return x.id; });
  rpc("jc_admin_event_save", { p_event: ev ? ev.id : null, p_fields: f }).then(function(list){
    events = list; ed = null;
    evFollow(ev ? ev.id : (list.filter(function(x){ return had.indexOf(x.id) < 0; })[0] || {}).id);
    show("home");
    showOk(miss.length ? jcFmt(orig.coming_soon ? "adm_saved_soon_missing" : "adm_saved_draft_missing", { list: missText })
      : jcT(draft ? "adm_saved_draft" : "adm_saved"));
  }, function(err){ busy("save", false); fail(err); });
}

function fbButton(){
  var b = el("fbOpen");
  if (!b || !fb) return;
  /* the row's second line only (OT-2 review): its title and chevron stay */
  var d = b.querySelector("small");
  if (d) d.textContent = fb.unread ? jcFmt("adm_fb_unread", { n: fb.unread }) : jcT("adm_row_fb_d");
  b.classList.toggle("hot", !!fb.unread);
}
/* FBR: the Requests row's open count, updated in place like the Feedback row */
function rqButton(){
  var b = el("rqOpen");
  if (!b || !rq) return;
  var d = b.querySelector("small");
  if (d) d.textContent = rq.open ? jcFmt("fbr_rq_open", { n: rq.open }) : jcT("fbr_rq_row_d");
  b.classList.toggle("hot", !!rq.open);
}
function rqLoad(){
  if (!isAreaAdmin()) return;
  rpc("jc_feedback_area_list").then(function(d){ rq = jcObj(d) && Array.isArray(d.items) ? d : null; rqButton(); }, function(){});
}
/* the home view, or Requests / Admins / App Health / Households / Modules once when the page was opened for it (?open=requests, admins, health, households, modules) */
function homeView(){
  if (OPEN_REQUESTS && isAreaAdmin()) { OPEN_REQUESTS = false; return show("requests"); }
  if (OPEN_ADMINS && has("community")) { OPEN_ADMINS = false; ad = null; adFind = { q: "", m: null, pick: {} }; return show("admins"); }
  if (OPEN_HEALTH && has("community")) { OPEN_HEALTH = false; return show("health"); }
  if (OPEN_HOUSEHOLDS && has("community")) { OPEN_HOUSEHOLDS = false; hh = null; return show("households"); }
  if (OPEN_MODULES && has("community")) { OPEN_MODULES = false; return show("modules"); }
  show("home");
}
function loadHome(){
  /* the count arrives after the page: update the button only — a redraw would wipe drafts (review) */
  if (owner) rpc("jc_feedback_list").then(function(d){ fb = d; fbButton(); }, function(){});
  rqLoad();                                                                      /* FBR */
  plHomeLoad();                                                                  /* CMP-d */
  return rpc("jc_admin_events_list").then(function(list){
    events = list;
    var ev = OPEN_EVENT && events.filter(function(x){ return x.id === OPEN_EVENT; })[0];
    OPEN_EVENT = null;                      /* once: Cancel / Save return to the list */
    if (ev) openEditor(ev); else homeView();
  },
    function(e){
      /* owner without an organizer code; a courts-only (R4b-1a) or pets-only (R5d-1) admin — no events list for any */
      if (e.code === "NOT_ADMIN" && (owner || has("bookings") || has("pets") || has("cats"))) { events = []; return homeView(); }
      if (e.code === "NOT_ADMIN") { scopes = []; adminEvents = []; show("lock"); showErr(e.code); } else { show("lock"); showErr(e.code); } });
}

/* MK-c: the four moderation actions in the log, in words (strings/mk.js) */
Object.assign(LOG_KEYS, { market_hide: "y", market_unhide: "y", market_remove: "y", market_dismiss: "y" });

