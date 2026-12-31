/* Marketplace page — Reports tab (MK-c): moderation on the Marketplace page, for Marketplace admins (AG-1 role
   `marketplace`) and community admins only (plan MK-plan.md "Defaults accepted"; Marketplace admins never see
   Organizer Tools). Display only: every call is checked by the server (jc_assert_admin('marketplace')).
   Server: jc_admin_market_queue(p_show 'reported' | 'hidden'), _hide(p_id, p_reason), _unhide(p_id),
   _remove(p_id, p_reason), _dismiss(p_id) (MK-a).
   PRIVACY: the queue shows the poster's name, masked email and home (admins only, as on Organizer Tools' lists), the
   report count by reason and the reporters' notes; never who reported, never the poster's WhatsApp number (the server
   sends neither). Loaded before marketplace.js; uses its globals (state, cfg, current, mkBusy, mkWrite, draw…) at
   call time only. */

var RQ_SHOW = ["reported", "hidden"];
var rq = { show: "reported", lists: {}, seq: {}, act: null };   /* lists[show]: undefined = not read · null = reading · array · { err };
                                                                   seq[show]: one per filter, so switching filters never drops a read */

function canModerate(){
  var sc = (state && state.me && state.me.admin_scopes) || [];
  return sc.indexOf("marketplace") >= 0 || sc.indexOf("community") >= 0;
}
function rqMsg(code){ var t = jcT("mk_rq_err_" + code); jcSay("err", t !== "mk_rq_err_" + code ? t : jcErrTextFor("mk_err_", code)); }
/* read one filter's queue; then(err) runs after the redraw (err = the refusal code, or null) */
function rqLoad(which, then){
  var seq = rq.seq[which] = (rq.seq[which] || 0) + 1;
  rq.lists[which] = null;
  rpc("jc_admin_market_queue", { p_show: which }).then(function(d){
    if (seq !== rq.seq[which]) return;
    rq.lists[which] = Array.isArray(d) ? d.filter(isCard) : [];
    if (current === "list" && tab === "reports") { draw(); if (then) then(null); }
  }, function(e){
    if (seq !== rq.seq[which]) return;
    if (e.code === "MODULE_OFF") return goOff(homeTab());
    if (e.code === "NOT_ADMIN") { tab = homeTab(); setUrl(listUrl()); paint(); if (current === "list") show("list"); return; }
    rq.lists[which] = { err: e.code || "UNKNOWN" };
    if (current === "list" && tab === "reports") { draw(); if (then) then(rq.lists[which].err); else rqMsg(rq.lists[which].err); }
  });
}
/* forget every filter's queue (a write, or coming back to the tab): the shown one is read again now, the other on its chip */
function rqReset(){
  Object.keys(rq.seq).forEach(function(k){ rq.seq[k]++; });
  rq.lists = {}; rq.act = null;
}
function rqItem(id){ var l = rq.lists[rq.show]; return Array.isArray(l) ? l.filter(function(x){ return x.id === id; })[0] : null; }

/* one listing in the queue: the Organizer list's dated card (jcEntriesHtml) with its actions under it */
function rqEntry(x){
  var reasons = hObj(x.reasons) ? Object.keys(x.reasons).filter(function(k){ return REASONS.indexOf(k) >= 0; })
    .map(function(k){ return jcT("mk_rr_" + k) + " " + x.reasons[k]; }) : [];
  var n = typeof x.reports === "number" ? x.reports : 0;
  var meta = (n ? jcFmt(n === 1 ? "mk_rq_reports_1" : "mk_rq_reports_n", { n: n }) : jcT("mk_rq_no_reports")) + (reasons.length ? " · " + reasons.join(" · ") : "");
  var p = hObj(x.poster) ? x.poster : {};
  var who = [typeof p.name === "string" && p.name ? p.name : "", typeof p.email_masked === "string" ? p.email_masked : "",
             [homeLabel(p.home), villageText(hObj(p.home) && p.home.village)].filter(Boolean).join(" · ")].filter(Boolean).join(" · ");
  var photos = Array.isArray(x.photos) ? x.photos.filter(function(s){ return typeof s === "string" && s; }) : [];
  var notes = Array.isArray(x.notes) ? x.notes.filter(function(s){ return typeof s === "string" && s; }) : [];
  var off = mkBusy ? ' disabled' : '', id = esc(x.id), hidden = x.hidden === true;
  var body = '<div class="mkrq">' + photoHtml(photos[0] || x.photo, 34, "tile", photos.length ? { view: photos } : null) +
    '<div class="mkrqtext"><b dir="auto">' + esc(x.title) + '</b>' +
    '<div class="meta">' + esc(priceText(x) + " · " + catText(x.category)) + '</div>' +
    (who ? '<div class="meta" dir="auto" data-rqwho>' + esc(jcFmt("mk_rq_posted_by", { w: who })) + '</div>' : '') + '</div></div>' +
    (x.description ? '<p class="desc" dir="auto">' + esc(x.description) + '</p>' : '') +
    (notes.length ? '<div class="mkrqnotes">' + notes.map(function(t){ return '<p dir="auto" data-rqnote>' + esc(jcFmt("mk_rq_note", { t: t })) + '</p>'; }).join("") + '</div>' : '') +
    (hidden ? '<p class="help" data-rqhidden>' + esc(jcT(x.hidden_reason === "reports" ? "mk_rq_hidden_auto" : "mk_rq_hidden_by_admin")) + '</p>' : '');
  if (rq.act && rq.act.id === x.id) {
    var a = rq.act;
    body += '<div class="panel" id="rqAct">' + jcPillsHtml({ id: "rqReason", legend: jcT(a.kind === "remove" ? "mk_rq_remove_why" : "mk_rq_hide_why"), pressed: a.reason,
        attr: "data-rqreason", idPrefix: "rqReason-", items: REASONS.map(function(k){ return { value: k, text: jcT("mk_rr_" + k) }; }) }) +
      (a.kind === "remove" ? '<p class="help">' + esc(jcT("mk_rq_remove_help")) + '</p>' : '<p class="help">' + esc(jcT("mk_rq_hide_help")) + '</p>') +
      '<div class="row"><button class="btn' + (a.kind === "remove" ? ' danger-fill' : '') + '" type="button" id="rqActGo"' + off + '>' + esc(jcT(a.kind === "remove" ? "mk_rq_remove" : "mk_rq_hide")) + '</button>' +
      '<button class="btn ghost" type="button" id="rqActKeep">' + esc(jcT("ct_cancel")) + '</button></div></div>';
  } else {
    body += '<div class="acts">' +           /* small actions inside a card: .mini in .acts (the Cats reports queue's) */
      (hidden ? '<button class="mini" type="button" data-rqunhide="' + id + '"' + off + '>' + esc(jcT("mk_rq_unhide")) + '</button>'
              : '<button class="mini" type="button" data-rqhide="' + id + '"' + off + '>' + esc(jcT("mk_rq_hide")) + '</button>') +
      (n ? '<button class="mini" type="button" data-rqkeep="' + id + '"' + off + '>' + esc(jcT("mk_rq_keep")) + '</button>' : '') +
      '<button class="mini danger" type="button" data-rqremove="' + id + '"' + off + '>' + esc(jcT("mk_rq_remove")) + '</button></div>';
  }
  return { liAttrs: 'data-rq="' + id + '"', meta: meta, bodyHtml: body };
}
/* MK-WA-b: the classifieds WhatsApp group link (jc_market_group_get; set by jc_admin_market_group_set, MK-WA-a). Read once
   per page, only where it is used: the Reports tab's row and screen, and the poster's own open For Sale / Free listing.
   wg.state: null = not read · "reading" · "ok" (link: string or null) · "err" (couldn't be read) */
var wg = { state: null, link: null, seq: 0 };
function wgLoad(){
  if (wg.state === "reading" || wg.state === "ok") return;
  var seq = ++wg.seq;
  wg.state = "reading";
  rpc("jc_market_group_get").then(function(d){
    if (seq !== wg.seq) return;
    wg.state = "ok"; wg.link = hObj(d) && typeof d.link === "string" && d.link ? d.link : null;
    wgRedraw();
  }, function(){
    if (seq !== wg.seq) return;
    wg.state = "err"; wg.link = null;
    wgRedraw();
  });
}
/* only what shows the link is redrawn, never the whole page: a full redraw would wipe the message just said (the
   "… is listed." after posting lands here; Pets' drawShare does the same) */
function wgRedraw(){
  if (current === "group") return draw();
  var r = el("wgRows");
  if (current === "list" && tab === "reports" && r) { r.outerHTML = wgRowHtml(); return on("wgOpen", wgOpenTap); }
  if (current === "listing" && listing && shareOn(listing) && el("mkShare")) drawShare(listing);
}
function wgOpenTap(){ if (mkBusy) return; if (wg.state === "err") wg.state = null; show("group"); }
/* the link as the group screen takes it: undefined = couldn't be read */
function wgLink(){ return wg.state === "err" ? undefined : wg.link || ""; }
function wgRowHtml(){
  if (!mkOn()) return '';                    /* only For Sale / Free listings use it */
  if (wg.state === null) wgLoad();
  var d = wg.state === "err" ? "mk_wg_row_unread" : wg.state === "ok" ? (wg.link ? "mk_wg_row_set" : "mk_wg_row_none") : "working";
  return '<ul class="setrows" id="wgRows">' + jcSetRowHtml("wgOpen", jcT("mk_wg"), jcT(d), wg.state === "ok" && !wg.link) + '</ul>';
}
function wgOpt(){ return { id: "wg", link: wgLink(), unreadKey: "pa_group_unread", whatKey: "mk_wg_what", how1Key: "mk_wg_how_1", whoKey: "mk_wg_who" }; }
/* the group screen (VIEWS.group): Organizer Tools → Pets' group screen, from the shared block */
function groupView(){
  if (!canModerate() || !mkOn()) return show("list");
  var html = '<h1 dir="auto">' + esc(jcT("mk_wg")) + '</h1>' + msgBox();
  if (wg.state === null || wg.state === "reading") {
    el("view").innerHTML = html + '<p class="help" role="status">' + esc(jcT("working")) + '</p>';
    return wgLoad();
  }
  el("view").innerHTML = html + jcGroupLinkHtml(wgOpt());
  jcGroupLinkWire(wgOpt(), wgSave);
}
function wgSave(v, btn){
  if (mkBusy) return;
  var c = jcGroupLinkCheck(v, btn === "wgLinkSave", wg.state === "ok" && !!wg.link);
  if (!c) return;
  if (c.err) return jcShowErrFor("pa_err_", c.err);
  mkWrite(el(btn), function(){ return rpc("jc_admin_market_group_set", { p_link: c.v }); }, function(r){
    wg.seq++; wg.state = "ok"; wg.link = hObj(r) && typeof r.link === "string" && r.link ? r.link : null;
    draw(); showOk(jcT(c.v ? "pa_group_saved" : "pa_group_cleared"));
  }, function(code){
    if (code === "NOT_ADMIN") { tab = homeTab(); setUrl(listUrl()); paint(); show("list"); return true; }
    jcShowErrFor("pa_err_", code);
    return true;
  });
}

function reportsHtml(){
  var l = rq.lists[rq.show];
  if (l === undefined) { rqLoad(rq.show); l = null; }
  var chips = jcChipsHtml({ id: "rqShow", prefix: "rqShow-", label: jcT("mk_rq_filter"), current: rq.show,
    items: RQ_SHOW.map(function(k){ var x = rq.lists[k]; return { key: k, text: jcT("mk_rq_show_" + k), n: Array.isArray(x) ? x.length : null }; }) });
  var body;
  if (l === null) body = '<p class="help" role="status">' + esc(jcT("working")) + '</p>';
  else if (!Array.isArray(l)) body = '<div class="row"><button class="btn ghost" type="button" id="rqRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
  else if (!l.length) body = rq.show === "hidden" ? '<p class="help" id="rqNone" role="status">' + esc(jcT("mk_rq_none_hidden")) + '</p>'
    : jcEmptyHtml("rqNone", "frm_mk_rq", { attrs: ' role="status"' });
  else body = jcEntriesHtml({ id: "rqList", items: l.map(rqEntry) });
  return wgRowHtml() + '<p class="help" id="rqHelp">' + esc(jcT("mk_rq_help")) + '</p><div class="evtools">' + chips + '</div>' + body;
}
/* after a write: Buy & Sell is read again when next shown, the queue now; then the message is said (with the read's
   refusal if the queue couldn't be read) */
function rqDone(okText){
  rqReset(); listsReset();
  rqLoad(rq.show, function(err){
    if (!err) return showOk(okText);
    var t = jcT("mk_rq_err_" + err);
    jcSay("err", okText + " " + (t !== "mk_rq_err_" + err ? t : jcErrTextFor("mk_err_", err)));
  });
  draw();
}
/* a refused write: said in words, the buttons usable again; a refusal that means the queue moved (another admin acted,
   the poster closed it) reads the queue again */
var RQ_MOVED = ["NOT_OPEN", "NOT_FOUND", "NOT_HIDDEN"];
function rqFail(code){
  if (code === "NOT_ADMIN") { tab = homeTab(); setUrl(listUrl()); paint(); show("list"); return true; }
  if (RQ_MOVED.indexOf(code) >= 0) {
    rqReset(); listsReset();
    rqLoad(rq.show, function(){ rqMsg(code); });
    draw(); rqMsg(code);
    return true;
  }
  rq.act = null; draw(); rqMsg(code);
  return true;
}
function wireReports(){
  on("wgOpen", wgOpenTap);
  jcChipsWire("rqShow", "rqShow-", function(k){ if (mkBusy || RQ_SHOW.indexOf(k) < 0) return; rq.show = k; rq.act = null; draw(); });
  on("rqRetry", function(){ rq.lists[rq.show] = undefined; draw(); });
  each("[data-rqhide]", function(b){ if (mkBusy) return; rq.act = { id: b.dataset.rqhide, kind: "hide", reason: null }; draw(); var f = el("rqReason-banned"); if (f) f.focus(); });
  each("[data-rqremove]", function(b){ if (mkBusy) return; rq.act = { id: b.dataset.rqremove, kind: "remove", reason: null }; draw(); var f = el("rqReason-banned"); if (f) f.focus(); });
  on("rqActKeep", function(){ var id = rq.act && rq.act.id; rq.act = null; draw(); var b = document.querySelector('[data-rq="' + id + '"] [data-rqremove]'); if (b) b.focus(); });
  each("[data-rqreason]", function(b){
    if (REASONS.indexOf(b.dataset.rqreason) < 0 || !rq.act) return;
    rq.act.reason = b.dataset.rqreason;
    Array.prototype.forEach.call(document.querySelectorAll("[data-rqreason]"), function(x){ x.setAttribute("aria-pressed", String(x === b)); });
  });
  on("rqActGo", function(){
    var a = rq.act, x = a && rqItem(a.id);
    if (!a || !x) return;
    if (!a.reason) return rqMsg("REASON_REQUIRED");
    if (a.kind === "remove" && !window.confirm(jcFmt("mk_rq_remove_q", { t: x.title }))) return;
    mkWrite(el("rqActGo"), function(){
      return rpc(a.kind === "remove" ? "jc_admin_market_remove" : "jc_admin_market_hide", { p_id: a.id, p_reason: a.reason });
    }, function(){ rqDone(jcFmt(a.kind === "remove" ? "mk_rq_removed" : "mk_rq_hidden", { t: x.title })); }, rqFail);
  });
  each("[data-rqunhide]", function(b){
    var x = rqItem(b.dataset.rqunhide);
    if (!x) return;
    mkWrite(b, function(){ return rpc("jc_admin_market_unhide", { p_id: x.id }); }, function(){ rqDone(jcFmt("mk_rq_unhidden", { t: x.title })); }, rqFail);
  });
  each("[data-rqkeep]", function(b){
    var x = rqItem(b.dataset.rqkeep);
    if (!x) return;
    mkWrite(b, function(){ return rpc("jc_admin_market_dismiss", { p_id: x.id }); }, function(){ rqDone(jcFmt("mk_rq_kept", { t: x.title })); }, rqFail);
  });
}
