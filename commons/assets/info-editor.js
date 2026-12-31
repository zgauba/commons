/* The editor for pages residents read: the list (add, hide, move), one page's form, and the map for a Directions button.
   Moved from admin/info.js (CC-8b), where Organizer Tools → Community → Info Pages uses it.
   jcInfoEditor(o) says which pages these are; then the page's own screens call jcInfoEdList / jcInfoEdPage / jcInfoEdPin.
   o: { rpc: { list, save, hide, move }: the server's functions (the whole page every save; STALE when someone else saved
            since this one was opened),
        views: { list, edit, pin, out }: the page's names for these screens, and the one Back leads out to,
        show(name), at(): open a screen, and which one is open,
        may(): may this person write here? (the server decides; this only sends them back),
        denied(e): the server said NOT_ADMIN,
        off(): the line shown while residents can't see these pages, or "",
        title(), sub(), privacy(): the list's heading and line, and the line above the form,
        date(iso): a date as this page writes it,
        map: { html(), start(center or null), center() }: the page's pin map; center() is null without a map,
     and, for pages other than Info (Cats Protocols, CC-8c), none of which Info sets:
        words: { an Info word's key: the key to say instead },
        aud: { title, everyone, programme, need, ask }: word keys for "who can read this page" (page.audience: required, nothing
             chosen on a new page; ask, with {t} = the page, is asked before a programme page becomes everyone's),
        labels(p): a page's labels as HTML, instead of the list's own "Hidden",
        onList(list): the pages, each time they change here,
        already: { saved, taken }: word keys. Set: after an add with no answer, the next Save first asks for the list.
             The page is there as it was sent: nothing changed since = "saved" is said; changed = that page is updated.
             Another page has its name = "taken" is said. Never a second page, never someone else's written over }
   privacy() may be a list of lines: they are drawn as bullets. So is a help text with line breaks in it.
   Needs api.js, blocks.js, map.js, nav.js and rich.js; the words are strings/r6.js (adm_ci_…, cm_updated),
   frm.js (frm_ci), admin.js (adm_ad_retry), events.js (ev_cancel) and strings.js (rich_help, working).
   ci = { list | null, err, busy, ed }: ed is the open draft, kept as it is typed (a language switch or a row opening
   redraws the form from it, nothing typed is lost). The page clears ci to start afresh. */
var ci = null, ciO = null;
var CI_MAX_PAGES = 30, CI_MAX_ROWS = 40, CI_KINDS = ["call", "email", "dir", "link"];
var CI_FIELDS = ["title_en", "title_ar", "line_en", "line_ar", "body_en", "body_ar"];
var CI_REQ = '<span class="req" aria-hidden="true">*</span>';   /* needed before saving */
function jcInfoEditor(o){ ciO = o; }
/* a word that may be another one for these pages */
function ciWord(k){ return ciO.words && ciO.words[k] || k; }
/* a help text; one written as several lines is drawn as bullets (none of Info's is) */
function ciHelpHtml(k){
  var t = jcT(ciWord(k)).split("\n");
  return t.length > 1 ? '<ul class="help helplist">' + t.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>'
    : '<p class="help">' + esc(t[0]) + '</p>';
}
function ciListed(){ if (ciO.onList && ci && ci.list) ciO.onList(ci.list); }
/* something on the page was changed: from now on an app update shows its banner instead of reloading (update.js).
   Asked for by name, because a redraw writes what was typed as each box's own text, and then no box looks edited */
function ciTouch(){
  if (!ci || !ci.ed) return;
  ci.ed.touched = true;
  if (el("ciForm")) el("ciForm").setAttribute("data-no-autoreload", "");
}

function ciText(p, k){
  var a = p[k + "_ar"], e = p[k + "_en"];
  return jcIsAr() && typeof a === "string" && a.trim() ? a : (typeof e === "string" ? e : "");
}
function ciIsPage(p){ return jcObj(p) && typeof p.id === "string" && typeof p.title_en === "string"; }
function ciLoad(){
  ci = ci || {};
  ci.err = null;
  return rpc(ciO.rpc.list).then(function(d){
    if (!ci) return;                                   /* left Info Pages meanwhile */
    ci.list = (Array.isArray(d) ? d : []).filter(ciIsPage);
    ciListed();
    if (ciO.at() === ciO.views.list) jcInfoEdList();
  }, function(e){
    if (e.code === "NOT_ADMIN") { ci = null; return ciO.denied(e); }
    if (!ci) return;
    ci.err = e.code || "UNKNOWN";
    if (ciO.at() === ciO.views.list) jcInfoEdList();
  });
}
/* BAD_FIELDS carries the field's name in the Postgres error's detail (PostgREST: error.details) */
function ciErr(e){
  var f = e.code === "BAD_FIELDS" && jcObj(e.detail) && typeof e.detail.details === "string" ? e.detail.details : null;
  if (f === "audience" && ciO.aud) return jcSay("err", jcT(ciO.aud.need));
  if (f) {
    var k = /^(title|line|body)_(en|ar)$/.test(f) ? "adm_ci_" + f : f === "rows" ? "adm_ci_f_rows" : null;
    if (k) return jcSay("err", jcFmt("adm_ci_bad_field", { f: jcT(k) }));
  }
  jcShowErrFor("adm_ci_err_", e.code);
}

/* the list: every page, hidden ones too, in residents' order; one call per action */
function jcInfoEdList(){
  if (!ciO.may()) return ciO.show(ciO.views.out);
  jcBack(function(){ ci = null; ciO.show(ciO.views.out); });
  ci = ci || {};
  var html = '<h1>' + esc(ciO.title()) + '</h1><p class="sub">' + esc(ciO.sub()) + '</p>' +
    (ciO.off() ? '<p class="notice" id="ciOff">' + esc(ciO.off()) + '</p>' : '') + jcMsgBox();
  if (!ci.list) {
    el("view").innerHTML = html + (ci.err ? '<div class="row"><button class="btn ghost" type="button" id="ciRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                          : '<p class="help">' + esc(jcT("working")) + '</p>');
    jcOn("ciRetry", function(){ ci.err = null; jcInfoEdList(); });
    if (ci.err) jcShowErr(ci.err); else ciLoad();
    return;
  }
  var full = ci.list.length >= CI_MAX_PAGES, n = ci.list.length;
  el("view").innerHTML = html + (n ? '' : '<div class="jcstack">') +   /* first run: Add a Page and the empty line share the 12px stack */
    '<div class="row"><button class="btn" type="button" id="ciAdd"' + (full || ci.busy ? ' disabled' : '') + '>' + esc(jcT("adm_ci_add")) + '</button></div>' +
    (full ? '<p class="help" id="ciFull">' + esc(jcFmt("adm_ci_full", { n: CI_MAX_PAGES })) + '</p>' : '') +
    (n ? '<ul class="bklist ci-pages" id="ciList">' + ci.list.map(function(p, i){
      var off = ci.busy ? ' disabled' : '';
      return '<li data-ci="' + esc(p.id) + '"><div class="head"><b dir="auto">' + esc(ciText(p, "title")) + '</b>' +
          (ciO.labels ? ciO.labels(p) : p.hidden ? ' <span class="chip" data-hidden>' + esc(jcT("adm_ci_hidden")) + '</span>' : '') +
          (p.recent === true ? ' <span class="chip" data-recent>' + esc(jcT("cm_updated")) + '</span>' : '') + '</div>' +
        (ciText(p, "line") ? '<div class="meta" dir="auto">' + esc(ciText(p, "line")) + '</div>' : '') +
        '<div class="meta">' + esc(jcFmt("adm_ci_saved", { d: ciO.date(p.updated_at) })) + '</div>' +
        '<div class="acts"><button class="mini" type="button" data-ciedit="' + esc(p.id) + '"' + off + '>' + esc(jcT("adm_ci_edit")) + '</button>' +
          (i > 0 ? '<button class="mini" type="button" data-ciup="' + esc(p.id) + '"' + off + '>' + esc(jcT("adm_ci_up")) + '</button>' : '') +
          (i < n - 1 ? '<button class="mini" type="button" data-cidown="' + esc(p.id) + '"' + off + '>' + esc(jcT("adm_ci_down")) + '</button>' : '') +
          '<button class="mini" type="button" data-cihide="' + esc(p.id) + '"' + off + '>' + esc(jcT(p.hidden ? "adm_ci_show" : "adm_ci_hide")) + '</button></div></li>';
    }).join("") + '</ul>' : jcEmptyHtml("ciNone", ciWord("frm_ci"), { b: "adm_ci_add" }) + '</div>');
  jcOn("ciAdd", function(){ ciOpen(null); });
  function each(sel, fn){ Array.prototype.forEach.call(document.querySelectorAll(sel), function(b){ b.addEventListener("click", function(){ fn(b); }); }); }
  each("[data-ciedit]", function(b){ ciOpen(b.dataset.ciedit); });
  each("[data-ciup]", function(b){ ciMove(b.dataset.ciup, true); });
  each("[data-cidown]", function(b){ ciMove(b.dataset.cidown, false); });
  each("[data-cihide]", function(b){ ciHide(b.dataset.cihide, false); });
}
function ciFind(id){ return (ci && ci.list || []).filter(function(p){ return p.id === id; })[0] || null; }
function ciAct(name, args, done){
  if (ci.busy) return;
  var mine = ci;                                       /* Back clears ci: a late answer then changes nothing */
  ci.busy = true; jcInfoEdList();
  rpc(name, args).then(function(d){
    if (ci !== mine) return;
    ci.busy = false;
    var say = done(d);                                 /* the list first, then its line (a redraw clears the line) */
    ciListed();
    if (ciO.at() !== ciO.views.list) return;
    jcInfoEdList();
    if (say) jcShowOk(say);
  }, function(e){
    if (ci !== mine) return;
    ci.busy = false;
    if (e.code === "NOT_ADMIN") { ci = null; return ciO.denied(e); }
    if (ciO.at() !== ciO.views.list) return;
    jcInfoEdList(); ciErr(e);
  });
}
function ciMove(id, up){
  ciAct(ciO.rpc.move, { p_id: id, p_up: up }, function(d){ ci.list = (Array.isArray(d) ? d : []).filter(ciIsPage); });
}
function ciHide(id, fromEditor){
  var p = ciFind(id);
  if (!p || ci.busy) return;
  var hide = !p.hidden;
  if (hide && !window.confirm(jcFmt(ciWord("adm_ci_hide_q"), { t: ciText(p, "title") }))) return;
  if (fromEditor) { ci.ed = null; ciO.show(ciO.views.list); }   /* the danger zone: back to the list, which shows the call's result */
  ciAct(ciO.rpc.hide, { p_id: id, p_hidden: hide }, function(d){
    if (ciIsPage(d)) ci.list = ci.list.map(function(x){ return x.id === d.id ? d : x; });
    return jcT(ciWord(hide ? "adm_ci_now_hidden" : "adm_ci_now_shown"));
  });
}

/* ---------- the editor ---------- */
/* a stored row → the draft's shape: { name_en, name_ar, line_en, line_ar, btns: [slot 1, slot 2] }, each slot {k, v}
   (v: text, or {lat, lng}) or null. Slots stay where they are on screen; only the payload drops the empty ones. */
function ciRowDraft(r){
  var d = { name_en: "", name_ar: "", line_en: "", line_ar: "", btns: [null, null] };
  if (!jcObj(r)) return d;
  ["name_en", "name_ar", "line_en", "line_ar"].forEach(function(k){ if (typeof r[k] === "string") d[k] = r[k]; });
  var n = 0;
  (Array.isArray(r.btns) ? r.btns : []).slice(0, 2).forEach(function(b){
    if (!jcObj(b) || CI_KINDS.indexOf(b.k) < 0) return;
    d.btns[n++] = ({ k: b.k, v: b.k === "dir" ? (jcObj(b.v) && jcHasPos(b.v) ? { lat: b.v.lat, lng: b.v.lng } : null) : (typeof b.v === "string" ? b.v : "") });
  });
  return d;
}
/* what a draft starts from: a stored page, or null for a new one */
function ciDraft(p){
  var d = { f: {}, rows: p && Array.isArray(p.rows) ? p.rows.map(ciRowDraft) : [] };
  CI_FIELDS.forEach(function(k){ d.f[k] = p && typeof p[k] === "string" ? p[k] : ""; });
  if (ciO.aud) d.aud = p && (p.audience === "everyone" || p.audience === "programme") ? p.audience : null;
  return d;
}
function ciOpen(id){
  var p = id ? ciFind(id) : null;
  if (id && !p) return;
  ci.ed = Object.assign(ciDraft(p), { id: p ? p.id : null, seen: p ? p.updated_at : null, open: null, mark: false, busy: false, stale: false,
            hidden: !!(p && p.hidden), touched: false });
  ci.ed.audWas = ci.ed.aud;
  ciO.show(ciO.views.edit);
  try { window.scrollTo(0, 0); } catch(e){}
}
function ciInput(id, label, val, max, dir, req){
  return '<label>' + (req ? '<span>' + esc(label) + CI_REQ + '</span>' : esc(label)) +
    '<input type="text" id="' + id + '" maxlength="' + max + '" dir="' + dir + '" autocomplete="off"' + (req ? ' aria-required="true"' : '') +
    ' value="' + esc(val) + '"></label>';
}
function ciBtnSummaryHtml(b){
  var what = jcT("adm_ci_k_" + b.k);
  if (b.k === "dir") return esc(what + " · " + jcT(b.v ? "adm_ci_pin_set" : "adm_ci_pin_none"));
  return esc(what) + (b.v ? ' · <bdi dir="ltr">' + esc(b.v) + '</bdi>' : "");   /* SMF: a number, address or link reads left to right in Arabic too */
}
function ciRowHtml(r, i){
  var ed = ci.ed, open = ed.open === i, n = ed.rows.length;
  var head = '<div class="head"><b dir="auto">' + esc(r.name_en || jcT("adm_ci_row_new")) + '</b></div>' +
    (r.line_en ? '<div class="meta" dir="auto">' + esc(r.line_en) + '</div>' : '') +
    r.btns.filter(Boolean).map(function(b){ return '<div class="meta" dir="auto">' + esc(jcT("adm_ci_btn_line")).replace("{b}", function(){ return ciBtnSummaryHtml(b); }) + '</div>'; }).join("");
  if (!open) return '<li data-cirow="' + i + '">' + head + '<div class="acts">' +
    '<button class="mini" type="button" data-rowedit="' + i + '">' + esc(jcT("adm_ci_edit")) + '</button>' +
    (i > 0 ? '<button class="mini" type="button" data-rowup="' + i + '">' + esc(jcT("adm_ci_up")) + '</button>' : '') +
    '<button class="mini danger" type="button" data-rowdel="' + i + '">' + esc(jcT("adm_ci_remove")) + '</button></div></li>';
  var slots = [0, 1].map(function(j){
    var b = r.btns[j] || { k: "", v: "" };
    return '<fieldset class="cibtn" data-slot="' + j + '"><legend id="ciBtnL' + j + '">' + esc(jcFmt("adm_ci_btn_n", { n: j + 1 })) + '</legend>' +
      '<select id="ciK' + j + '" aria-labelledby="ciBtnL' + j + '"><option value="">' + esc(jcT("adm_ci_k_none")) + '</option>' +
        CI_KINDS.map(function(k){ return '<option value="' + k + '"' + (b.k === k ? ' selected' : '') + '>' + esc(jcT("adm_ci_k_" + k)) + '</option>'; }).join("") + '</select>' +
      '<div data-for="text"' + (b.k && b.k !== "dir" ? '' : ' hidden') + '>' +
        ciInput("ciV" + j, jcT(b.k === "call" ? "adm_ci_v_call" : b.k === "email" ? "adm_ci_v_email" : "adm_ci_v_link"), b.k !== "dir" && typeof b.v === "string" ? b.v : "", b.k === "link" ? 300 : b.k === "email" ? 120 : 40, "ltr", true) + '</div>' +
      '<div data-for="dir"' + (b.k === "dir" ? '' : ' hidden') + '><p class="help" id="ciPinState' + j + '">' + esc(jcT(b.k === "dir" && b.v ? "adm_ci_pin_set" : "adm_ci_pin_none")) + '</p>' +
        '<button class="btn ghost small" type="button" data-cipin="' + j + '">' + esc(jcT("adm_ci_pin_open")) + '</button></div>' +
    '</fieldset>';
  }).join("");
  return '<li data-cirow="' + i + '" class="open">' +
    ciInput("ciRn_en", jcT("adm_ci_name_en"), r.name_en, 60, "ltr", true) +
    ciInput("ciRn_ar", jcT("adm_ci_name_ar"), r.name_ar, 60, "rtl") +
    ciInput("ciRl_en", jcT("adm_ci_rline_en"), r.line_en, 100, "ltr") +
    ciInput("ciRl_ar", jcT("adm_ci_rline_ar"), r.line_ar, 100, "rtl") + slots +
    '<div class="acts"><button class="btn ghost small" type="button" id="ciRowDone">' + esc(jcT("adm_ci_row_done")) + '</button>' +
      (i > 0 ? '<button class="mini" type="button" data-rowup="' + i + '">' + esc(jcT("adm_ci_up")) + '</button>' : '') +
      '<button class="mini danger" type="button" data-rowdel="' + i + '">' + esc(jcT("adm_ci_remove")) + '</button></div></li>';
}
/* what is on screen → the draft (every input event: a redraw never loses typing) */
function ciRead(){
  var ed = ci && ci.ed;
  if (!ed) return;
  CI_FIELDS.forEach(function(k){ var n = el("ci_" + k); if (n) ed.f[k] = n.value; });
  if (el("ciMark")) ed.mark = el("ciMark").checked;
  if (ciO.aud) { var who = document.querySelector('input[name="ciAud"]:checked'); ed.aud = who ? who.value : null; }
  var r = ed.open !== null ? ed.rows[ed.open] : null;
  if (!r || !el("ciRn_en")) return;
  r.name_en = el("ciRn_en").value; r.name_ar = el("ciRn_ar").value; r.line_en = el("ciRl_en").value; r.line_ar = el("ciRl_ar").value;
  r.btns = [0, 1].map(function(j){
    var k = el("ciK" + j).value, old = r.btns[j] || {};
    if (!k) return null;
    return { k: k, v: k === "dir" ? (old.k === "dir" ? old.v : null) : (old.k === "dir" ? "" : el("ciV" + j).value) };
  });
}
function ciPrivacyHtml(){
  var t = ciO.privacy();
  return Array.isArray(t) ? '<div class="notice" id="ciPrivacy"><ul class="helplist">' + t.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul></div>'
    : '<p class="notice" id="ciPrivacy">' + esc(t) + '</p>';
}
/* who can read this page: neither is chosen until someone does */
function ciAudHtml(ed){
  if (!ciO.aud) return "";
  return '<fieldset id="ciAud"><legend>' + esc(jcT(ciO.aud.title)) + CI_REQ + '</legend>' + ["everyone", "programme"].map(function(k){
    return '<label class="check"><input type="radio" name="ciAud" value="' + k + '"' + (ed.aud === k ? ' checked' : '') + '> <span>' + esc(jcT(ciO.aud[k])) + '</span></label>';
  }).join("") + '</fieldset>';
}
/* Back and Cancel. After a save with no answer the list may be out of date (an add looks unsaved, a page still looks Programme
   Only): it is asked for again */
function ciLeave(){
  var ed = ci && ci.ed;
  if (!ed || ed.busy) return;
  ci.ed = null;
  if (ed.lost) ci.list = null;
  ciO.show(ciO.views.list);
}
function jcInfoEdPage(){
  var ed = ci && ci.ed;
  if (!ed || !ciO.may()) return ciO.show(ci ? ciO.views.list : ciO.views.out);
  jcBack(ciLeave);
  var full = ed.rows.length >= CI_MAX_ROWS, f = ed.f;
  el("view").innerHTML =
    '<h1 dir="auto">' + esc(ed.id ? jcFmt("adm_ci_edit_t", { t: f.title_en || jcT("adm_ci_new") }) : jcT("adm_ci_new")) + '</h1>' +
    (ed.id ? '<p class="sub" id="ciLast">' + esc(jcFmt(ciWord(ed.hidden ? "adm_ci_last_hidden" : "adm_ci_last"), { d: ciO.date(ed.seen) })) + '</p>' : '') +
    '<form class="panel" id="ciForm" novalidate' + (ed.touched ? ' data-no-autoreload' : '') + '>' +
      ciPrivacyHtml() + ciAudHtml(ed) +
      ciInput("ci_title_en", jcT("adm_ci_title_en"), f.title_en, 60, "ltr", true) +
      ciInput("ci_title_ar", jcT("adm_ci_title_ar"), f.title_ar, 60, "rtl") +
      ciInput("ci_line_en", jcT("adm_ci_line_en"), f.line_en, 100, "ltr") +
      ciInput("ci_line_ar", jcT("adm_ci_line_ar"), f.line_ar, 100, "rtl") +
      '<label>' + esc(jcT("adm_ci_body_en")) + '<textarea id="ci_body_en" maxlength="4000" dir="ltr"></textarea></label>' +
      '<div class="richpreview" id="ciPrevEn" dir="ltr" hidden></div>' +
      '<label>' + esc(jcT("adm_ci_body_ar")) + '<textarea id="ci_body_ar" maxlength="4000" dir="rtl"></textarea></label>' +
      '<div class="richpreview" id="ciPrevAr" dir="rtl" hidden></div>' +
      ciHelpHtml("rich_help") +
      '<fieldset><legend>' + esc(jcT("adm_ci_rows")) + '</legend>' + ciHelpHtml("adm_ci_rows_help") +
        (ed.rows.length ? '<ul class="bklist" id="ciRows">' + ed.rows.map(ciRowHtml).join("") + '</ul>' : '') +
        '<button class="btn ghost" type="button" id="ciRowAdd"' + (full ? ' disabled' : '') + '>' + esc(jcT("adm_ci_row_add")) + '</button>' +
        (full ? '<p class="help">' + esc(jcFmt("adm_ci_rows_full", { n: CI_MAX_ROWS })) + '</p>' : '') +
      '</fieldset>' +
      '<label class="check"><input type="checkbox" id="ciMark" value="1"' + (ed.mark ? ' checked' : '') + '> <span>' + esc(jcT(ciWord("adm_ci_mark"))) + '</span></label>' +
      jcMsgBox() +
      (ed.stale ? '<div class="row"><button class="btn ghost" type="button" id="ciReload">' + esc(jcT("adm_ci_reload")) + '</button></div>' : '') +
      '<button class="btn" id="ciSave" type="submit"' + (ed.busy ? ' disabled' : '') + '>' + esc(jcT("adm_ci_save")) + '</button>' +
      '<button class="btn ghost" id="ciCancel" type="button">' + esc(jcT("ev_cancel")) + '</button>' +
    '</form>' +
    (ed.id ? '<div class="panel danger-zone" id="ciDanger"><p class="help">' + esc(jcT(ciWord(ed.hidden ? "adm_ci_dz_hidden" : "adm_ci_dz"))) + '</p>' +
      '<button class="btn ghost' + (ed.hidden ? '' : ' danger') + '" type="button" id="ciHidePage"' + (ed.busy ? ' disabled' : '') + '>' +
      esc(jcT(ed.hidden ? "adm_ci_show_page" : "adm_ci_hide_page")) + '</button></div>' : '');
  /* bodies through .value (and defaultValue: update.js's "mid-form" check sees real edits only) */
  ["body_en", "body_ar"].forEach(function(k){ el("ci_" + k).value = f[k]; el("ci_" + k).defaultValue = f[k]; });
  jcRichToolbar(el("ci_body_en"), el("ciPrevEn"));
  jcRichToolbar(el("ci_body_ar"), el("ciPrevAr"));
  var form = el("ciForm");
  form.addEventListener("input", function(){ ciRead(); ciTouch(); });
  form.addEventListener("change", function(e){
    ciRead(); ciTouch();
    var t = e.target;
    if (t && /^ciK[01]$/.test(t.id)) {                 /* the button's kind: only its own part changes (design.md D9) */
      var box = t.closest("fieldset");
      box.querySelector('[data-for="text"]').hidden = !t.value || t.value === "dir";
      box.querySelector('[data-for="dir"]').hidden = t.value !== "dir";
      var lab = box.querySelector('[data-for="text"] label > span');
      if (lab) lab.firstChild.textContent = jcT(t.value === "call" ? "adm_ci_v_call" : t.value === "email" ? "adm_ci_v_email" : "adm_ci_v_link");
      var inp = box.querySelector('[data-for="text"] input');
      if (inp) inp.maxLength = t.value === "link" ? 300 : t.value === "email" ? 120 : 40;
    }
  });
  form.addEventListener("submit", function(e){ e.preventDefault(); ciSave(); });
  jcOn("ciCancel", ciLeave);
  jcOn("ciHidePage", function(){ if (ed.busy) return; ciRead(); ciHide(ed.id, true); });
  jcOn("ciReload", function(){ ci.ed = null; ci.list = null; ciO.show(ciO.views.list); });
  jcOn("ciRowAdd", function(){ ciRead(); if (ed.rows.length >= CI_MAX_ROWS) return; ciTouch(); ed.rows.push(ciRowDraft(null)); ed.open = ed.rows.length - 1; jcInfoEdPage(); if (el("ciRn_en")) el("ciRn_en").focus(); });
  jcOn("ciRowDone", function(){ ciRead(); ed.open = null; jcInfoEdPage(); });
  function each(sel, fn){ Array.prototype.forEach.call(document.querySelectorAll(sel), function(b){ b.addEventListener("click", function(){ ciRead(); fn(Number(b.dataset[Object.keys(b.dataset)[0]])); }); }); }
  each("[data-rowedit]", function(i){ ed.open = i; jcInfoEdPage(); if (el("ciRn_en")) el("ciRn_en").focus(); });
  each("[data-rowup]", function(i){
    ciTouch();
    var r = ed.rows.splice(i, 1)[0]; ed.rows.splice(i - 1, 0, r);
    if (ed.open === i) ed.open = i - 1; else if (ed.open === i - 1) ed.open = i;
    jcInfoEdPage();
  });
  each("[data-rowdel]", function(i){
    if (!window.confirm(jcFmt("adm_ci_remove_q", { t: ed.rows[i].name_en || jcT("adm_ci_row_new") }))) return;
    ciTouch();
    ed.rows.splice(i, 1);
    ed.open = ed.open === i ? null : ed.open !== null && ed.open > i ? ed.open - 1 : ed.open;
    jcInfoEdPage();
  });
  each("[data-cipin]", function(j){ ed.pin = { row: ed.open, slot: j }; ciO.show(ciO.views.pin); });
}
/* Directions: set the spot on the shared pin map (as a court's or an event's place) */
function jcInfoEdPin(){
  var ed = ci && ci.ed;
  if (!ed || !ed.pin) return ciO.show(ed ? ciO.views.edit : ciO.views.list);
  var r = ed.rows[ed.pin.row], b = r && r.btns[ed.pin.slot];
  jcBack(function(){ ed.pin = null; ciO.show(ciO.views.edit); });
  el("view").innerHTML = '<h1 dir="auto">' + esc(jcFmt("adm_ci_pin_t", { t: (r && r.name_en) || jcT("adm_ci_row_new") })) + '</h1>' +
    '<div class="panel" data-no-autoreload><p class="help">' + esc(jcT(ciWord("adm_ci_pin_help"))) + '</p>' + ciO.map.html() + jcMsgBox() +
    '<button class="btn" type="button" id="ciPinUse">' + esc(jcT("adm_ci_pin_use")) + '</button>' +
    '<button class="btn ghost" type="button" id="ciPinCancel">' + esc(jcT("ev_cancel")) + '</button></div>';
  ciO.map.start(b && b.k === "dir" && b.v ? [b.v.lat, b.v.lng] : null);
  jcOn("ciPinCancel", function(){ ed.pin = null; ciO.show(ciO.views.edit); });
  jcOn("ciPinUse", function(){
    var c = r && ciO.map.center();
    if (!c) return;                                    /* no map (it didn't load) = no new spot */
    ciTouch();
    r.btns[ed.pin.slot] = { k: "dir", v: { lat: c.lat, lng: c.lng } };
    ed.pin = null; ciO.show(ciO.views.edit);
  });
}
/* the whole page, every save (the server clears what isn't sent) */
function ciPayload(ed){
  var page = {};
  if (ciO.aud) page.audience = ed.aud;
  CI_FIELDS.forEach(function(k){ page[k] = ed.f[k].trim(); });
  page.rows = ed.rows.map(function(r){
    var o = { name_en: r.name_en.trim() };
    ["name_ar", "line_en", "line_ar"].forEach(function(k){ if (r[k].trim()) o[k] = r[k].trim(); });
    var btns = r.btns.filter(function(b){ return !b ? false : b.k === "dir" ? !!b.v : typeof b.v === "string" && b.v.trim(); })
      .map(function(b){ return { k: b.k, v: b.k === "dir" ? { lat: b.v.lat, lng: b.v.lng } : b.v.trim() }; });
    if (btns.length) o.btns = btns;
    return o;
  });
  return page;
}
/* what the server would refuse anyway, said before the call, naming the box */
function ciCheck(ed){
  if (ciO.aud && !ed.aud) return { aud: true, k: ciO.aud.need };
  if (!ed.f.title_en.trim()) return { f: "ci_title_en", k: "adm_ci_need_title" };
  for (var i = 0; i < ed.rows.length; i++) {
    var r = ed.rows[i];
    if (!r.name_en.trim()) return { row: i, f: "ciRn_en", k: "adm_ci_need_name" };
    for (var j = 0; j < r.btns.length; j++) {
      var b = r.btns[j];
      if (!b) continue;
      if (b.k === "dir" ? !b.v : !(typeof b.v === "string" && b.v.trim())) return { row: i, f: b.k === "dir" ? null : "ciV" + j, k: b.k === "dir" ? "adm_ci_need_pin" : "adm_ci_need_value" };
    }
  }
  return null;
}
/* a programme page about to become everyone's is asked about first */
function ciAskAll(ed){
  return !ciO.aud || ed.audWas !== "programme" || ed.aud !== "everyone" || window.confirm(jcFmt(ciO.aud.ask, { t: ciText(ed.f, "title").trim() || ed.f.title_en }));
}
function ciSave(){
  var ed = ci && ci.ed;
  if (!ed || ed.busy) return;
  ciRead();
  var bad = ciCheck(ed);
  if (bad) {
    if (bad.row !== undefined) ed.open = bad.row;
    jcInfoEdPage();
    jcSay("err", jcT(bad.k));
    var at = bad.aud ? document.querySelector('input[name="ciAud"]') : bad.f && el(bad.f);
    if (at) at.focus();
    return;
  }
  if (!ciAskAll(ed)) return;
  ed.busy = true; ed.stale = false; jcInfoEdPage();
  if (!ed.unsure) return ciSend(ed);
  /* the last add had no answer: is that page there? No list = nothing is sent */
  rpc(ciO.rpc.list).then(function(d){
    if (!ci || ci.ed !== ed) return;
    ci.list = (Array.isArray(d) ? d : []).filter(ciIsPage);
    ciListed();
    var was = ed.unsure, fresh = ci.list.filter(function(p){ return was.ids.indexOf(p.id) < 0; });
    var mine = fresh.filter(function(p){ return JSON.stringify(ciPayload(ciDraft(p))) === was.page; })[0], say = null;
    if (mine) {
      if (JSON.stringify(ciPayload(ed)) === was.page && !!ed.mark === was.mark) say = ciO.already.saved;
      else {                                           /* saved, then changed here: from now on an edit of that page */
        ed.id = mine.id; ed.seen = mine.updated_at; ed.hidden = !!mine.hidden; ed.audWas = mine.audience; ed.unsure = null;
        if (ciAskAll(ed)) return ciSend(ed);
      }
    } else {
      /* the name sent counts too, once: it may be that page, changed by someone since. Said, a new name is a new page */
      if (!fresh.some(function(p){ return p.title_en === ed.f.title_en.trim() || (!was.told && p.title_en === was.title); })) { ed.unsure = null; return ciSend(ed); }
      was.told = true; say = ciO.already.taken;
    }
    ed.busy = false;
    if (ciO.at() !== ciO.views.edit) return;
    jcInfoEdPage();
    if (say) jcSay("err", jcT(say));
  }, function(e){ ciFailed(ed, e); });
}
function ciFailed(ed, e){
  if (!ci || ci.ed !== ed) return;
  ed.busy = false;
  if (e.code === "NOT_ADMIN") { ci = null; return ciO.denied(e); }
  ed.stale = e.code === "STALE";
  if (ciO.at() !== ciO.views.edit) return;
  jcInfoEdPage();
  ciErr(e);
}
function ciSend(ed){
  var page = ciPayload(ed), mark = !!ed.mark;
  rpc(ciO.rpc.save, { p_id: ed.id, p_page: page, p_seen: ed.seen, p_mark: mark }).then(function(p){
    if (!ci || ci.ed !== ed) return;
    ci.ed = null;
    if (ciIsPage(p) && ci.list) ci.list = ci.list.some(function(x){ return x.id === p.id; })
      ? ci.list.map(function(x){ return x.id === p.id ? p : x; }) : ci.list.concat([p]);
    else ci.list = null;
    ciListed();
    if (ciO.at() !== ciO.views.edit) return;
    ciO.show(ciO.views.list);
    jcShowOk(jcT("adm_ci_saved_ok"));
  }, function(e){
    /* no answer, or not one of the server's own: it may still have gone through */
    if (ciO.already && (e.code === "NETWORK" || e.code === "UNKNOWN")) {
      ed.lost = true;
      if (!ed.id) ed.unsure = { ids: (ci && ci.list || []).map(function(p){ return p.id; }), page: JSON.stringify(page), title: page.title_en, mark: mark };
    }
    ciFailed(ed, e);
  });
}
