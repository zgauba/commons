/* community/report.js: Report Status (CMP-c), the lines under a place's status and the window that sends a report.
   Moved from community.js (CMP-d). Plain script, loaded before community.js, whose places, map and list it draws again. */
/* key and pin: another name for the same window ("Still Open?"), or straight to its pin step ("Drop a Pin") */
function reportBtn(s, key, pin){
  return '<button class="mini" type="button" data-report="' + esc(s.key) + '" data-as="' + (key || "cm_rp") + '"' + (pin ? ' data-pin' : '') + ' aria-haspopup="dialog">' + esc(jcT(key || "cm_rp")) + '</button>';
}
/* the button that opened a place's window, once its card or popup was drawn again: the one of the same sort, else its Report Status */
function reportAgain(key, as){
  var all = Array.prototype.filter.call(document.querySelectorAll("[data-report]"), function(b){ return b.dataset.report === key; });
  return all.filter(function(b){ return b.dataset.as === as; })[0] || all[all.length - 1];
}
/* jcFocusKeep finds a button by its id; these have none */
function focusKeep(){
  var a = document.activeElement, was = a && a.dataset, keep = jcFocusKeep();
  return function(){
    var to = was && was.report && !a.isConnected && reportAgain(was.report, was.as);
    if (to) to.focus({ preventScroll: true });
    keep();
  };
}
/* a question or a fact in words, with its button beside it */
function askHtml(key, btn, vals){ return '<div class="cmask"><span class="meta">' + esc(jcFmt(key, vals)) + '</span>' + btn + '</div>'; }
/* Open, and last checked more than 6 months ago. Only the month is known, so the month exactly 6 back doesn't count yet */
function isStale(s){
  if (s.status !== "open" || !s.checked) return false;
  var now = jcTzToday(cfg).split("-"), was = s.checked.split("-");
  return (now[0] - was[0]) * 12 + (now[1] - was[1]) > 6;
}
/* under the status: how many homes say what, with the latest date and never who; "Still Open?"; a closed court can still be booked */
function saidHtml(s){
  return Object.keys(SAID).filter(function(k){ return s.said[k]; }).map(function(k){
      var x = s.said[k], text = x.n === 1 ? jcT("cm_said_" + k + "_1") : jcFmt("cm_said_" + k, { n: x.n });
      return '<div class="meta" data-said="' + k + '">' + esc(text + (x.last ? " · " + jcDayText(x.last, { weekday: undefined }).replace(/ /g, "\u00a0") : "")) + '</div>';
    }).join("") +
    (isStale(s) ? askHtml("cm_checked", reportBtn(s, "cm_still"), { m: jcDayText(s.checked + "-15", { weekday: undefined, day: undefined, month: "long", year: "numeric" }) }) : '') +
    (s.court && !s.walkOn && s.status === "closed_now" ? '<div class="meta" data-canbook>' + esc(jcT("cm_can_book")) + '</div>' : '');
}
/* the choices: [kind, its name, what happens next]. "Not Open Yet" only on one marked Open: anywhere else it would change nothing */
function reportKinds(s){
  var open = s.status === "open", pin = pinned(s);
  return [["open", "open", open ? "open_already" : "open"]]
    .concat(open ? [["not_open", "not_open", "not_open"]] : [])
    .concat([["temp_closed", "temp_closed", s.status === "closed_now" ? "temp_closed_already" : s.status === "coming" ? "temp_closed_coming" : "temp_closed"],
      ["closed_good", "closed_good", "decides"], ["never", "never", "decides"], ["details", "details", "details"],
      pin ? ["pin", "pin", "pin"] : ["pin", "drop", "drop"]]);
}
/* what the answer did, in words. x: the place as it is now */
function reportSaid(kind, outcome, x){
  if (outcome === "to_check") return kind === "pin" ? "to_check_pin" : "to_check";
  if (["opened", "closed", "unconfirmed", "checked"].indexOf(outcome) >= 0) return outcome;
  if (kind === "open") return "one_more_open";
  if (kind === "temp_closed") return x.status === "closed_now" ? "already_closed" : x.status === "coming" ? "one_more_check" : "one_more_closed";
  return x.status === "open" ? "one_more_unconfirmed" : x.status === "unconfirmed" ? "already_unconfirmed" : "counted";   /* not_open */
}
/* A report's answer brings the place as it is now: its card, its pin and an open popup follow */
function reportShown(s, row){
  if (s.court) courtRows[s.id] = row;
  Object.assign(s, factsOf(row));
  if (current !== "home") return;
  if (tab === "map" && map) {
    drawChips(); drawCounts(); syncPins();
  }
  else if (tab === "places" && el("cmPlList")) {
    var keep = focusKeep();
    drawPlaces();
    keep();
  }
}
/* One window, as the parcel's (ntbSheet): what did you find → for a pin, where → what your answer did. Nothing is sent before Send
   Report, and a refusal leaves what was chosen, typed and pointed at. Closed while sending: the answer is said on the page. */
function reportOpen(s, opener, pinFirst){
  var name = "\u2068" + spotName(s) + "\u2069";
  var d = ntbSheet("cmReport", jcFmt(pinFirst ? "cm_rp_drop_title" : "cm_rp_title", { p: name }), "ntb_bell_close", '<div id="cmReportBody" data-no-autoreload></div>', opener);
  var body = el("cmReportBody"), kind = pinFirst ? "pin" : null, note = "", view = null, chosen = false, pm = null, sending = false;   /* chosen: the map was moved, by hand or Find Me */
  var PICK = { layer: "cmRpLayer", locate: "cmRpLocate" };
  function dropPm(){ if (pm) { var m = pm; pm = null; jcMapRemove(m); } }
  d.addEventListener("close", function(){
    dropPm();
    if (opener.isConnected) return;                     /* ntbSheet gave it the focus */
    var to = reportAgain(s.key, opener.dataset.as) || el("cmTab_" + tab);   /* the card or popup was drawn again */
    if (to) to.focus();
  });
  function shut(){ if (d.close) d.close(); else d.remove(); }
  function noHome(){
    dropPm();
    body.innerHTML = '<p id="cmReportNoHome" tabindex="-1">' + esc(jcT("cm_rp_nohome")) + '</p><div class="acts"><a class="btn" id="cmReportClaim" href="../home/">' + esc(jcT("home_claim")) + '</a></div>';
    el("cmReportNoHome").focus();
  }
  function oops(text){                                  /* the form stays as it is: only the line comes */
    var m = el("cmReportMsg");
    m.className = "msg err"; m.textContent = text;
    m.focus();
  }
  function formHtml(inner, send, other){
    return '<form id="cmReportForm" class="jcstack" novalidate>' + inner + '<p class="msg" id="cmReportMsg" role="alert" tabindex="-1"></p>' +
      '<div class="acts"><button class="btn" type="submit" id="cmReportSend">' + esc(jcT(send)) + '</button>' +
      '<button class="btn ghost" type="button" id="cmReportOther">' + esc(jcT(other)) + '</button></div></form>';
  }
  function onSubmit(fn){ el("cmReportForm").addEventListener("submit", function(e){ e.preventDefault(); fn(); }); }
  function choose(){
    dropPm();
    body.innerHTML = formHtml('<fieldset class="cmrp"><legend>' + esc(jcT("cm_rp_ask")) + '</legend>' +
      reportKinds(s).map(function(c){
        return '<label class="check"><input type="radio" name="cmRpKind" value="' + c[0] + '"' + (c[0] === kind ? ' checked' : '') + '><span>' +
          esc(jcT("cm_rp_" + c[1])) + '<small>' + esc(jcT("cm_rp_next_" + c[2])) + '</small></span></label>';
      }).join("") + '</fieldset>' +
      '<label id="cmReportNoteBox"' + (kind === "details" ? '' : ' hidden') + '>' + esc(jcT("cm_rp_note")) +
        '<textarea id="cmReportNote" maxlength="200" dir="auto" aria-describedby="cmReportNoteHelp"></textarea>' +
        '<small class="lblsub" id="cmReportNoteHelp">' + esc(jcT("cm_rp_note_help")) + '</small></label>' +
      '<p class="help">' + esc(jcT("cm_rp_see")) + '</p>', kind === "pin" ? "cm_rp_spot" : "cm_rp_send", "cm_parcel_cancel");
    var radios = Array.prototype.slice.call(body.querySelectorAll('[name="cmRpKind"]')), area = el("cmReportNote");
    area.value = note;
    area.addEventListener("input", function(){ note = area.value; });
    radios.forEach(function(r){
      r.addEventListener("change", function(){
        kind = r.value;
        el("cmReportNoteBox").hidden = kind !== "details";
        el("cmReportSend").textContent = jcT(kind === "pin" ? "cm_rp_spot" : "cm_rp_send");
        el("cmReportMsg").className = "msg";
      });
    });
    on("cmReportOther", shut);
    onSubmit(function(){
      if (!kind) return oops(jcT("cm_rp_pick"));
      if (kind === "pin") return point();
      send(null);
    });
  }
  function point(){
    var c = (cfg && cfg.map) || {}, had = pinned(s);
    body.innerHTML = formHtml('<p id="cmReportPoint" tabindex="-1">' + esc(jcT("cm_rp_point")) + '</p>' +
      jcPinPickerHtml("cmReportMap", "", "", PICK) + '<p class="help" id="cmReportFirst">' + esc(jcT(had ? "cm_rp_first_pin" : "cm_rp_first_drop")) + '</p>',
      "cm_rp_send", pinFirst ? "cm_parcel_cancel" : "cm_rp_back");
    var at = view || (had ? { c: [s.lat, s.lng], z: 18 } : { c: [c.lat || JC_MAP_HOME.lat, c.lng || JC_MAP_HOME.lng], z: Math.max(c.zoom || 15, 16) });
    var m = pm = jcPinPicker("cmReportMap", { center: at.c, zoom: at.z, locateZoom: 19, ids: PICK, alive: function(){ return pm === m; },
      onError: function(code){ if (pm === m) oops(jcErrTextFor("cm_err_", code)); }, onBusy: function(b){ jcBusy(PICK.locate, b); } });
    /* zooming, wherever the fingers or the mouse are, or the window changing size, chooses nothing */
    Object.assign(m.options, { touchZoom: "center", scrollWheelZoom: "center", doubleClickZoom: "center" });
    var start = m.getCenter();
    m.on("move", function(e){
      if (e.pinch) start = m.getCenter();   /* each pinch may round the centre by half a pixel */
      if (chosen || m.project(m.getCenter()).distanceTo(m.project(start)) <= 2) return;
      chosen = true;
      el("cmReportMsg").className = "msg";
    });
    m.on("moveend", function(){ var p = m.getCenter(); view = { c: [p.lat, p.lng], z: m.getZoom() }; });
    on("cmReportOther", pinFirst ? shut : function(){ choose(); body.querySelector("[name=cmRpKind]:checked").focus(); });
    onSubmit(function(){
      if (!chosen) return oops(jcT("cm_rp_move"));
      var p = m.getCenter();
      send([p.lat, p.lng]);
    });
    el("cmReportPoint").focus();
  }
  function hold(is){
    sending = is;
    jcBusy("cmReportSend", is);
    Array.prototype.forEach.call(body.querySelectorAll("input, textarea, #cmReportOther"), function(n){ n.disabled = is; });
  }
  function send(at){
    if (sending) return;
    if (!(state.me && state.me.home)) return noHome();
    /* the marks a copied text can carry and the server refuses */
    var text = kind === "details" ? note.replace(/[\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "").trim() : "";
    var args = { p_kind: kind, p_note: text || null, p_lat: at ? at[0] : null, p_lng: at ? at[1] : null }, sent = kind;
    el("cmReportMsg").className = "msg";
    hold(true);
    rpc(s.court ? "jc_court_report" : "jc_place_report", Object.assign(s.court ? { p_facility: s.id } : { p_place: s.id }, args)).then(function(r){
      var row = hObj(r && r.place);
      if (row) reportShown(s, row);
      var said = jcT("cm_rp_did_" + reportSaid(sent, r && r.outcome, s));
      if (!d.isConnected) { full.set(false); return jcSay("ok", said); }
      dropPm();
      body.innerHTML = '<p class="msg ok" id="cmReportMsg" role="status" tabindex="-1">' + esc(said) + '</p>';
      el("cmReportMsg").focus();
    }, function(e){
      var code = (e && e.code) || "UNKNOWN", why = jcObj(e && e.detail) && e.detail.details;
      if (jcObj(e && e.detail) && e.detail.code === "42501") code = "NOT_SIGNED_IN";   /* the session ended: these RPCs are closed to anyone signed out */
      var said = code === "RATE_LIMITED" && jcIsDate(why) ? jcFmt("cm_rp_err_limit", { d: jcDayText(why) })
        : code === "BAD_FIELDS" && why === "pin" ? jcT("cm_rp_err_far") : jcErrTextFor("cm_rp_err_", code);
      if (!d.isConnected) { full.set(false); return jcSay("err", said); }
      hold(false);
      if (code === "NO_HOME") return noHome();
      oops(said);
    });
  }
  if (!(state.me && state.me.home)) noHome();
  else if (pinFirst) point();
  else choose();
}
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest("[data-report]"), s = b && spots().filter(function(x){ return x.key === b.dataset.report; })[0];
  if (s) reportOpen(s, b, "pin" in b.dataset);
});
