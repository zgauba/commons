/* admin/digest-health.js: the digest email in App Health, for the platform owner only (DIG-c3). health.dig = { d: jc_digest_health's answer | null }.
   Anything missing or odd in the answer is "couldn't check", never OK. The server says what is wrong (red); this file has the words. */
var DGH_ALARMS = { by_hand: "y", report: "y", reports: "y", bounces: "y", refused: "y", stuck: "y", run: "y", messages: "y", no_run: "y", codes: "y", code_report: "y", code_account: "y",
  codes_full: "y", code_lost: "y", count: "y", webhook: "y", ids: "y", readers: "y", check: "y", twice: "y", strangers: "y" };
var DGH_WHY = { key: "y", limit: "y", domain: "y", closed: "y" };
var DGH_HOLDS = { by_hand: "y", reports: "y", bounces: "y", refused: "y" };
var DGH_RED = { hold: "y", no_run: "y", run_open: "y", alarms: "y", codes: "y", watch: "y" };
var DGH_WEEK = ["sent", "failed", "bounced", "reported", "stopped", "confirmed"];

function dghOk(d){
  function n(x){ return Number.isSafeInteger(x) && x >= 0; }
  function t(x){ return typeof x === "string" && isFinite(Date.parse(x)); }
  function id(x){ return Number.isSafeInteger(x) && x > 0; }
  function flag(x){ return x === true || x === false; }
  function has(k){ return d[k] !== undefined; }                   /* null is an answer, missing is not */
  if (!hObj(d) || !t(d.generated_at) || !["hold", "last_run", "accepted_at"].every(has)) return false;
  var r = hObj(d.readers), w = hObj(d.week), c = hObj(d.codes), h = d.hold, l = d.last_run;
  return Array.isArray(d.red) && d.red.every(function(x){ return typeof x === "string"; }) &&
    (h === null || (!!hObj(h) && id(h.id) && flag(h.by_hand) && t(h.at))) &&
    Array.isArray(d.alarms) && d.alarms.every(function(a){ return !!hObj(a) && id(a.id) && typeof a.what === "string" && t(a.at); }) &&
    n(d.communities_on) && !!r && n(r.daily) && n(r.weekly) && n(d.blocked) &&
    (l === null || (!!hObj(l) && typeof l.day === "string" && /^\d{4}-\d\d-\d\d$/.test(l.day) && flag(l.over) && n(l.sent) && n(l.failed) && n(l.nothing))) &&
    !!w && DGH_WEEK.every(function(k){ return n(w[k]); }) &&
    !!c && n(c.today) && n(c.resend_today) && flag(c.full) && (c.over === null || typeof c.over === "string") &&
    (d.accepted_at === null || t(d.accepted_at));
}
/* the line in the list of checks */
function dghRow(){
  var d = health.dig && health.dig.d, row = { label: jcT("adm_dg_row"), st: "unknown", text: jcT("adm_h_unknown"), note: "" };
  if (!dghOk(d)) return row;
  /* what the answer shows by itself counts too, should "red" ever leave it out */
  var red = d.red.slice(); if (d.hold && !d.hold.by_hand && red.indexOf("hold") < 0) red.push("hold"); if (d.codes.over && red.indexOf("codes") < 0) red.push("codes");
  if (red.length) { row.st = "bad"; row.text = red.map(function(k){
    if (k === "hold" && d.hold && d.hold.by_hand) return jcT("adm_dg_red_hold_too");       /* by hand, and then a reason of Commons' own */
    return jcT(jcOwn(DGH_RED, k) ? "adm_dg_red_" + k : "adm_dg_red_other"); }).join(" "); }
  else if (d.hold) { row.st = "info"; row.text = jcT(d.communities_on ? "adm_dg_held" : "adm_dg_held_off"); }
  else if (!d.communities_on) { row.st = "info"; row.text = jcT("adm_dg_off"); }
  else { row.st = "ok"; row.text = jcT("adm_dg_ok"); }
  return row;
}
/* a stop for a reason of Commons' own stops the codes too (jc_private.digest_codes_stopped) */
function dghOwnHold(d){ return !!d.hold && (!d.hold.by_hand || d.red.indexOf("hold") >= 0); }
function dghCodesKey(d){ return d.codes.over ? "adm_dg_codes_over" : dghOwnHold(d) ? "adm_dg_codes_hold" : d.codes.full ? "adm_dg_codes_full" : "adm_dg_codes_rule"; }
function dghAlarm(a){
  if (a.what === "refused") return jcT("adm_dg_a_refused_" + (jcOwn(DGH_WHY, a.why) ? a.why : "unknown"));
  return jcT(jcOwn(DGH_ALARMS, a.what) ? "adm_dg_a_" + a.what : "adm_dg_a_other");
}
function dghHtml(){
  var d = health.dig && health.dig.d, html = '<h2 class="group">' + esc(jcT("adm_dg_title")) + '</h2>';
  if (!dghOk(d)) return html + '<p class="help" id="dghFailed">' + esc(jcT("adm_dg_failed")) + '</p>';
  var li = function(s){ return '<li>' + esc(s) + '</li>'; }, l = d.last_run, w = d.week;
  html += '<div class="jcstack" id="dgh">';
  if (d.alarms.length) html += '<h3 class="dghh">' + esc(jcT(d.hold ? "adm_dg_why" : "adm_dg_alarms")) + '</h3><ul class="helplist" id="dghAlarms">' +
    d.alarms.map(function(a){ return li(jcFmt("adm_dg_alarm", { a: dghAlarm(a), t: fmtDate(a.at) })); }).join("") + '</ul>';
  html += (d.hold ? '<button class="btn" type="button" id="dghResume">' + esc(jcT("adm_dg_resume")) + '</button>'
                  : '<button class="btn" type="button" id="dghStop">' + esc(jcT("adm_dg_stop")) + '</button>') +
    (d.codes.over ? '<button class="btn ghost" type="button" id="dghCodes">' + esc(jcT("adm_dg_codes_go")) + '</button>' : '') +
    (d.red.indexOf("alarms") >= 0 ? '<button class="btn ghost" type="button" id="dghSeen">' + esc(jcT("adm_dg_seen")) + '</button>' : '');
  html += '<h3 class="dghh">' + esc(jcT("adm_dg_numbers")) + '</h3><ul class="helplist" id="dghNumbers">' +
    li(jcFmt("adm_dg_on", { n: d.communities_on })) +
    li(jcFmt("adm_dg_readers", { d: d.readers.daily, w: d.readers.weekly })) +
    li(l ? jcFmt(l.over ? "adm_dg_run" : "adm_dg_run_open", { t: jcDayText(l.day), s: l.sent, f: l.failed, n: l.nothing }) : jcT("adm_dg_run_none")) +
    li(jcFmt("adm_dg_week", { s: w.sent, f: w.failed, b: w.bounced, r: w.reported })) +
    li(jcFmt("adm_dg_week_people", { c: w.confirmed, o: w.stopped })) +
    li(jcFmt("adm_dg_codes", { n: d.codes.today, r: d.codes.resend_today }) + " " + jcT(dghCodesKey(d))) +
    li(d.accepted_at ? jcFmt("adm_dg_accepted", { t: fmtDate(d.accepted_at) }) : jcT("adm_dg_accepted_none")) + '</ul>' +
    '<h3 class="dghh">' + esc(jcFmt("adm_dg_blocked", { n: d.blocked })) + '</h3><ul class="helplist" id="dghBlocked">' +
    ["adm_dg_blocked_what", "adm_dg_blocked_back", "adm_dg_blocked_1", "adm_dg_blocked_2", "adm_dg_blocked_3", "adm_dg_blocked_after"].map(function(k){ return li(jcT(k)); }).join("") + '</ul></div>';
  return html;
}
/* one write at a time, with the notices' own (H6). Whatever goes wrong, the state is read again: the write may have arrived */
function dghDo(ask, fn, args, done){
  if (resolving || !window.confirm(ask)) return;
  resolving = true;
  var h = health;
  /* they left and came back meanwhile: what is on the screen may be from before the write, so it is read again */
  function draw(){ if (health !== h) health = null; return Promise.resolve(current === "health" ? VIEWS.health() : null); }
  document.querySelectorAll("#dgh button").forEach(function(b){ b.disabled = true; });
  rpc(fn, args).then(function(d){
    h.dig = { d: d }; resolving = false; draw();
    if (current === "health" && health === h) { if (dghOk(d)) showOk(jcT(typeof done === "function" ? done(d) : done)); else showErr("UNKNOWN"); }
  }, function(err){
    return rpc("jc_digest_health").then(function(d){ h.dig = { d: d }; }, function(){ h.dig = { d: null }; }).then(function(){
      resolving = false; return draw();
    }).then(function(){                                            /* after the reading, or it would wipe the message */
      if (current === "lock") return;
      if (current !== "health") return jcSay("err", jcT("adm_dg_away"));      /* they went on: it names what failed */
      if (err && err.code === "CHANGED") jcSay("err", jcT("adm_dg_changed")); else fail(err || { code: "UNKNOWN" });
    });
  });
}
function dghWire(){
  var d = health.dig && health.dig.d;
  if (!dghOk(d)) return;
  var ids = d.alarms.map(function(a){ return a.id; });
  /* the question names what is open, so it can't be answered without seeing it */
  var first = d.alarms.filter(function(a){ return jcOwn(DGH_HOLDS, a.what); }), list = first.concat(d.alarms.filter(function(a){ return first.indexOf(a) < 0; }));   /* why it stopped is never among the "more" */
  function why(key){ return jcT(key) + (list.length ? "\n\n" + jcT("adm_dg_open") + "\n" + list.slice(0, 8).map(function(a){ return "\u2022 " + dghAlarm(a); }).join("\n") + (ids.length > 8 ? "\n" + jcFmt("adm_dg_more", { n: ids.length - 8 }) : "") : ""); }
  on("dghStop", function(){ dghDo(jcT("adm_dg_stop_q"), "jc_digest_pause", {}, "adm_dg_stopped"); });
  on("dghResume", function(){ dghDo(why("adm_dg_resume_q"), "jc_digest_resume", { p_hold: d.hold.id, p_seen: ids }, "adm_dg_resumed"); });
  on("dghCodes", function(){ dghDo(why("adm_dg_codes_q"), "jc_digest_codes_resume", { p_seen: ids }, function(x){ return dghOwnHold(x) ? "adm_dg_codes_gone_hold" : x.codes.full ? "adm_dg_codes_gone_full" : "adm_dg_codes_gone"; }); });
  on("dghSeen", function(){ dghDo(jcT("adm_dg_seen_q"), "jc_digest_alarms_seen", { p_seen: ids }, "adm_dg_seen_done"); });
}
Object.assign(LOG_KEYS, { digest_pause: "y", digest_resume: "y", digest_codes_resume: "y" });
