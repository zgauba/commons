/* Platform Metrics — MET-b (contract docs/plans/MET-contract.md rows 9–11). The platform owner's numbers, read from
   jc_platform_metrics(): counts only, never a person. Laid out like App Health & Notices (page shell, h2.group labels,
   number boxes, dl.facts and ul.care rows, long sections folded). The server enforces who may read (jc_is_owner); this page only hides what it can't use.
   Every value is checked before it is drawn: a missing or odd number shows a dash, never a made-up zero. */

var state = null, cfg = null, data = null, loadErr = null, loading = false;

function num(x){ return jcFinite(x) ? x : null; }
function n0(x){ return num(x) === null ? "–" : String(x); }
/* "40.5%": isolated left-to-right so Arabic text doesn't flip it into "%40.5" */
function pct(x){ return num(x) === null ? "–" : "⁦" + (Math.round(x * 10) / 10) + "%⁩"; }
function share(a, b){ return num(a) !== null && num(b) !== null && b > 0 ? pct(100 * a / b) : "–"; }
function monthText(d){
  return jcIsDate(d) ? jcDayText(d, { weekday: undefined, day: undefined, month: "short", year: "numeric" }) : "?";
}
function arr(x){ return Array.isArray(x) ? x.filter(function(r){ return jcObj(r); }) : []; }
function row(nm, st, notes){
  return '<li><span class="nm" dir="auto">' + esc(nm) + '</span>' + (st ? '<span class="st">' + esc(st) + '</span>' : '') +
    (notes || []).map(function(t){ return '<span class="note" dir="auto">' + esc(t) + '</span>'; }).join("") + '</li>';
}
/* three boxes in a row (RB3-i): [name, number, a second line under the name] each */
function boxes(list, id){
  return '<dl class="numboxes" id="' + id + '">' + list.map(function(b){
    return '<div><dt>' + esc(b[0]) + (b[2] ? '<small>' + esc(b[2]) + '</small>' : '') + '</dt><dd>' + esc(b[1]) + '</dd></div>';
  }).join("") + '</dl>';
}
/* a long section behind its name: closed at first, and kept as the person left it when the screen is drawn again */
var opened = {};
function fold(id, name, html){ return jcFoldHtml(id, jcT(name), html, { cls: "metfold", open: opened[id] === true }); }
function care(rows){ return '<ul class="care">' + rows.join("") + '</ul>'; }

function load(){
  if (loading) return;
  loading = true; loadErr = null;
  draw();
  rpc("jc_platform_metrics").then(function(d){
    if (!jcObj(d) || !jcObj(d.total) || !Array.isArray(d.communities)) throw { code: "UNKNOWN" };
    data = d;
  }, function(e){ loadErr = e && e.code || "UNKNOWN"; data = null; }).then(function(){ loading = false; draw(); });
}

/* ---------- sections ---------- */
function commName(c){ return String(c.name_en || c.id || "?"); }
function commLabel(c){ return commName(c) + (c.excluded === true ? " (" + jcT("met_test") + ")" : ""); }

function penetration(d){
  var t = d.total, hm = jcObj(t) || {};
  var html = '<h2 class="group">' + esc(jcT("met_g_pen")) + '</h2>' +
    boxes([[jcT("met_pen_homes"), n0(hm.occupied), jcFmt("met_pen_of", { n: n0(hm.homes) })],
           [jcT("met_pen_pct"), pct(hm.penetration_pct)],
           [jcT("met_pen_accounts"), n0(hm.accounts)]], "metPen") +
    '<p class="help">' + esc(jcT("met_total_note")) + '</p>';
  return html + care(arr(d.communities).map(function(c){
    var h = jcObj(c.homes) || {};
    return row(commLabel(c), jcFmt("met_pen_row", { a: n0(h.occupied), b: n0(h.total), p: pct(h.penetration_pct) }),
               [jcFmt("met_pen_acc", { n: n0(c.accounts) })]);
  }));
}

function activeUsers(d){
  var a = arr(d.total.active).filter(function(r){ return jcIsDate(r.day); }).sort(function(x, y){ return x.day < y.day ? -1 : 1; });
  var html = '<h2 class="group">' + esc(jcT("met_g_active")) + '</h2>';
  if (!a.length) return html + '<p class="help" id="metActiveNone">' + esc(jcT("met_none")) + '</p>';
  var last = a[a.length - 1];
  html += boxes([[jcT("met_act_day"), n0(last.dau)], [jcT("met_act_week"), n0(last.wau)],
                 [jcT("met_act_month"), n0(last.mau)]], "metActive") +
    '<p class="help">' + esc(jcFmt("met_act_asof", { d: jcDayText(last.day) })) + '</p>';
  var weeks = [];
  for (var i = a.length - 1; i >= 0 && weeks.length < 12; i -= 7) weeks.push(a[i]);
  return html + fold("metWeeks", "met_act_weeks",
    care(weeks.map(function(r){ return row(jcDayText(r.day), jcFmt("met_act_week_row", { w: n0(r.wau), m: n0(r.mau) })); })));
}

function retention(d){
  var byMonth = {};
  arr(d.total.cohorts).forEach(function(r){
    if (!jcIsDate(r.month) || !Number.isInteger(r.month_n)) return;
    (byMonth[r.month] = byMonth[r.month] || {})[r.month_n] = r;
  });
  var months = Object.keys(byMonth).sort();
  var html = '<p class="help">' + esc(jcT("met_ret_help")) + '</p>';
  if (!months.length) return html + '<p class="help" id="metRetNone">' + esc(jcT("met_ret_none")) + '</p>';
  return html + care(months.map(function(m){
    var cells = byMonth[m], size = cells[0] ? num(cells[0].size) : null;
    var notes = [1, 3, 6].map(function(k){
      return jcFmt("met_ret_cell", { k: k, v: cells[k] ? share(cells[k].active, num(cells[k].size) !== null ? cells[k].size : size) : "–" });
    });
    return row(jcFmt("met_ret_name", { m: monthText(m), n: n0(size) }), "", notes);
  }));
}

function funnel(d){
  var f = arr(d.total.funnel).filter(function(r){ return jcIsDate(r.month); }).sort(function(x, y){ return x.month < y.month ? -1 : 1; });
  var html = '<p class="help">' + esc(jcT("met_f_help")) + '</p>';
  if (!f.length) return html + '<p class="help" id="metFunnelNone">' + esc(jcT("met_none")) + '</p>';
  return html + care(f.map(function(r){
    var inst = num(r.installed_views), br = num(r.browser_views);
    return row(monthText(r.month), "", [
      jcT("met_f_landing") + ": " + n0(r.landing_views), jcT("met_f_signups") + ": " + n0(r.signups),
      jcT("met_f_homes") + ": " + n0(r.homes_claimed), jcT("met_f_acted") + ": " + n0(r.acted_7d),
      jcT("met_f_push") + ": " + n0(r.push_on),
      jcT("met_f_installed") + ": " + (inst !== null && br !== null ? share(inst, inst + br) : "–")]);
  }));
}

function sources(d){
  var s = jcObj(d.total.sources) || {};
  var html = '<p class="help">' + esc(jcT("met_s_help")) + '</p>' +
    jcFactsHtml([[jcT("met_s_invite"), n0(num(s.invite) === null ? 0 : s.invite)],
                 [jcT("met_s_whatsapp"), n0(num(s.whatsapp) === null ? 0 : s.whatsapp)],
                 [jcT("met_s_direct"), n0(num(s.direct) === null ? 0 : s.direct)]], "metSources");
  var viaInvite = arr(d.communities).filter(function(c){ return c.excluded !== true; })
    .reduce(function(sum, c){ return sum + (num(c.homes_via_invite) || 0); }, 0);
  return html + '<p class="help">' + esc(jcFmt("met_s_invite_homes", { n: viaInvite })) + '</p>';
}

/* one line per module, from the latest hourly snapshot; a module the server doesn't know yet is left out */
var MODULE_LINES = [
  ["events", "met_m_events", function(m){ return { n: n0(m.live_events), e: n0(m.entries_in) }; }],
  ["bookings", "met_m_bookings", function(m){ return { u: n0(m.upcoming), c: n0(m.created_24h) }; }],
  ["pets", "met_m_pets", function(m){ return { o: n0(m.owned), m: n0(m.missing) }; }],
  ["cats", "met_m_cats", function(m){ return { c: n0(m.cats), v: n0(m.visits_7d) }; }],
  ["market", "met_m_market", function(m){ return { s: n0(m.open_sale), f: n0(m.open_free), b: n0(m.open_borrow), n: n0(m.created_24h) }; }],
  ["borrow", "met_m_borrow", function(m){ return { r: n0(m.requested), a: n0(m.active), t: n0(m.returned_7d) }; }],
  ["community", "met_m_community", function(m){ return { p: n0(m.pages), u: n0(m.updated_7d) }; }],
  ["push", "met_m_push", function(m){ return { d: n0(m.devices), a: n0(m.accounts_on) }; }],
  ["invites", "met_m_invites", function(m){ return { o: n0(m.open), c: n0(m.created_24h), u: n0(m.used_24h) }; }]
];
function modules(d){
  var html = '<p class="help">' + esc(jcT("met_m_help")) + '</p>';
  return html + care(arr(d.communities).map(function(c){
    var mods = jcObj(c.modules) || {};
    var lines = MODULE_LINES.filter(function(l){ return jcObj(mods[l[0]]); }).map(function(l){
      var m = mods[l[0]];
      return m.enabled === false ? jcT("met_mn_" + l[0]) + ": " + jcT("met_m_off") : jcFmt(l[1], l[2](m));
    });
    return row(commLabel(c), "", lines.length ? lines : [jcT("met_none")]);
  }));
}

/* ---------- page ---------- */
function draw(){
  var html = '<h1>' + esc(jcT("met_title")) + '</h1>' + jcMsgBox();
  if (!state) { el("view").innerHTML = html + '<p class="help">' + esc(jcT("met_working")) + '</p>'; return; }
  if (state.status !== "member" || !state.me.is_owner) {
    el("view").innerHTML = html + '<p class="hsum bad" id="metDenied" role="status">' + esc(jcT("met_not_allowed")) + '</p>';
    return;
  }
  html += '<p class="sub">' + esc(jcT("met_sub")) + '</p>';
  if (loading && !data) { el("view").innerHTML = html + '<p class="help">' + esc(jcT("met_working")) + '</p>'; return; }
  if (loadErr) {
    el("view").innerHTML = html + '<p class="hsum bad" id="metFailed" role="status">' + esc(jcT("met_failed")) + ' ' +
      esc(jcErrText({ code: loadErr })) + '</p><div class="row"><button class="btn ghost" type="button" id="metRefresh">' + esc(jcT("met_refresh")) + '</button></div>';
    jcOn("metRefresh", load);
    return;
  }
  var gen = "?";
  try {
    if (isFinite(Date.parse(data.generated_at))) gen = new Date(data.generated_at).toLocaleString(jcLocale(),
      { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: (cfg && cfg.tz) || "Asia/Dubai" });
  } catch(e){}   /* an odd time zone from the config must not blank the screen */
  html += '<p class="sub">' + esc(jcFmt("met_updated", { t: gen })) + '</p>' +
    '<div class="row"><button class="btn ghost" type="button" id="metRefresh">' + esc(jcT("met_refresh")) + '</button></div>' +
    penetration(data) + activeUsers(data) + fold("metRet", "met_g_ret", retention(data)) + fold("metFunnel", "met_g_funnel", funnel(data)) +
    fold("metSrc", "met_g_src", sources(data)) + fold("metMod", "met_g_mod", modules(data));
  el("view").innerHTML = html;
  jcOn("metRefresh", load);
  Array.prototype.forEach.call(document.querySelectorAll("#view .metfold"), function(d){
    d.addEventListener("toggle", function(){ opened[d.id] = d.open; });
  });
}

function paint(){
  jcHelp("admin");                          /* HLF: Organizer Tools' ? and footer Help (Zeeshan 2026-12-20: every screen) */
  jcFooter("../../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  jcLockup(cfg, state && state.me && state.me.community);
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcT("met_title") + " — " + name;
  jcBack("../?tab=community", "back");
  if (state && state.status === "member") jcTabBar("../../", "admin", cfg);
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  paint();
  if (el("view").firstChild) draw();
});

jcSetLang(jcLang());
paint();
jcPageState().then(function(s){
  state = s;
  var back = "../admin/metrics/";   /* relative to account/ */
  if (s.status === "signed_out") { location.replace("../../account/?next=" + encodeURIComponent(back)); return; }
  if (s.status === "not_member") { location.replace("../../account/?view=join&next=" + encodeURIComponent(back)); return; }
  return jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; }).then(function(c){
    cfg = c;
    paint();
    if (s.me.is_owner) load(); else draw();
  });
}, function(e){
  draw();
  jcShowErr(e.code || "UNKNOWN");
});
