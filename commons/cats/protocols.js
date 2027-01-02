/* Cats — Protocols (CC-8c; server 20261230160000_cc8a_cat_protocols): pages saying what to do in one situation, written by
   coordinators, each for everyone or for the programme only.
   Two read functions, never one filtered here: residents jc_cat_protocols_public, the programme jc_cat_protocols_programme.
   Asked for when first needed (the tab, or one of the three forms that link here), then kept until the page is closed:
   never saved on the phone.
   The list, a page and the editor are The Community's (assets/info-pages.js, assets/info-editor.js).
   Loaded before cats.js; uses its globals (state, prog, reg, cfg, current, tab, busy, map, show, draw). */
var pr = { pages: null, err: null, seq: 0, busy: false, resident: false, noWrite: false, refused: null };
/* resident: the server says no longer in the programme. noWrite: it refused a write or the editor's list. refused: the code to say on the tab, until another tab or a page is opened */
var prId = null;                      /* the open page */
var prFromCats = false;               /* the open page was opened by the button on the Cats tab: Back goes there */
var prFrom = null;                    /* the form the reader came from: { view, y } — its draft waits in report.js / log.js / incident.js */

function prProgramme(){ return inProgramme() && !pr.resident; }
function prCanWrite(){ return canEdit() && !pr.resident && !pr.noWrite; }
function prIsPage(p){ return hObj(p) && typeof p.id === "string" && typeof p.title_en === "string"; }
function prLoad(){
  if (pr.busy) return;
  pr.busy = true; pr.err = null;
  var seq = ++pr.seq;
  return rpc(prProgramme() ? "jc_cat_protocols_programme" : "jc_cat_protocols_public").then(function(d){
    if (seq !== pr.seq) return;
    pr.busy = false;
    pr.pages = (Array.isArray(d) ? d : []).filter(prIsPage);
    prArrived();
  }, function(e){
    if (seq !== pr.seq) return;
    pr.busy = false;
    if (e.code === "NOT_ADMIN" && prProgramme()) return prLostRole();
    if (e.code === "MODULE_OFF" && !prForm(current)) return show("off");
    pr.err = e.code || "UNKNOWN";
    prArrived();
  });
}
/* the role ended while the page was open: nothing of the programme's stays on these screens, and the residents' pages are
   asked for. A form being filled in is left alone: no screen changes under it (the server decides about it when it is sent).
   e: the refusal, said to someone who was writing. They may still be a volunteer: everything goes first, then the account is
   asked, and only its yes brings the programme's pages back (as the server gives them to a volunteer) */
function prLostRole(e){
  var form = prForm(current) || !!prFrom;
  pr.resident = true; pr.pages = null; pr.busy = !!e; pr.seq++; ci = null; prId = null;      /* busy: nothing is asked for before the account answered */
  if (e) pr.noWrite = true; else prLoad();
  if (!form) {
    prog = null; reg = null; places = null;
    state.me.admin_scopes = scopes().filter(function(s){ return ["cats", "cats_vol", "community"].indexOf(s) < 0; });
    if (current !== "home" || tab !== "cats") tab = "protocols";      /* RQT: on the Cats tab, its button asked: stay there */
    show("home");
  } else if (!prForm(current)) show("protocols");
  if (!e) { if (!form) load().then(function(){ if (current === "home") draw(); }); return; }
  rpc("jc_me_get").then(function(me){ return hObj(me) && Array.isArray(me.admin_scopes) && me.admin_scopes.indexOf("cats_vol") >= 0; }, function(){ return false; }).then(function(volunteer){
    pr.busy = false;
    if (volunteer) pr.resident = false;
    if (form) return prLoad();
    pr.refused = e.code;
    if (volunteer) state.me.admin_scopes = scopes().concat("cats_vol");
    return Promise.all([load(), prLoad()]).then(function(){ if (current === "home") draw(); });
  });
}
function prArrived(){
  if (prForm(current)) return prLineShow();             /* only the line: the form isn't redrawn under someone typing */
  if (current === "home" && tab === "cats") return prAskFill();      /* only the button: the search isn't redrawn either */
  if (current === "protocols" || (current === "home" && tab === "protocols")) draw();
}

/* ---------- the button on the Cats tab (RQT, Zeeshan 2027-01-02: "Found an injured cat?" at the top) ---------- */
/* the first page residents can read, by its own name: the coordinators choose it with the order in Edit Pages. Its space is
   kept while the pages are asked for; no such page, or they couldn't be loaded: no button */
function prFirst(){ return (pr.pages || []).filter(function(p){ return p.audience !== "programme" && p.hidden !== true; })[0]; }
function prAskBtn(){
  var p = prFirst(), wait = !pr.pages && !pr.err;
  if (!p && !wait) return "";
  return '<button class="btn wide' + (p ? '' : ' caProOff') + '" type="button" id="caProFirst" dir="auto">' + (p ? esc(jcInfoText(p, "title")) : '&nbsp;') + '</button>';
}
function prAskHtml(){ return '<div id="caProAsk">' + prAskBtn() + '</div>'; }
function prAskFill(){ var n = el("caProAsk"); if (n) { n.innerHTML = prAskBtn(); prAskWire(); } }
function prAskWire(){
  on("caProFirst", function(){
    var p = prFirst();
    if (!p || busy) return;
    prId = p.id; prFromCats = true; pr.refused = null; show("protocol"); prTop();
  });
}

/* ---------- the list ---------- */
/* CHT: a page Commons supplied (howto) says so instead of "Programme Only" */
function prLabels(p){
  var h = (p.audience === "programme" ? '<span class="chip" data-programme>' +
      esc(jcT(p.howto === true ? "ca_pr_howto" : "ca_pr_programme")) + '</span>' : '') +
    (p.hidden === true ? '<span class="chip" data-hidden>' + esc(jcT("ca_pr_hidden")) + '</span>' : '');
  return h ? '<span class="head">' + h + '</span>' : '';
}
function prListHtml(){
  if (pr.err) return '<p class="notice" id="caProErr">' + esc(jcErrTextFor("ca_err_", pr.err)) + '</p>' +
    '<div class="acts"><button class="btn" type="button" id="caProRetry">' + esc(jcT("cm_retry")) + '</button></div>';
  if (!pr.pages) return '<p class="help" id="caProWait">' + esc(jcT("working")) + '</p>';
  if (!pr.pages.length) return prCanWrite() ? jcEmptyHtml("caProNone", "frm_ca_protocols_prog", { b: "ca_pr_edit" }) : jcEmptyHtml("caProNone", "frm_ca_protocols");
  return '<ul class="setrows" id="caPro">' + jcInfoRowsHtml(pr.pages, prLabels) + '</ul>';
}
function prWireList(){
  if (!pr.pages && !pr.err) prLoad();
  on("caProRetry", function(){ prLoad(); draw(); });
  each("#caPro [data-page]", function(b){ prId = b.dataset.page; prFromCats = false; pr.refused = null; show("protocol"); prTop(); });
}
function prTop(){ try { window.scrollTo(0, 0); } catch(e){} }
function prTabHtml(){
  return (prCanWrite() && !pr.err ? '<div class="acts"><button class="btn ghost" type="button" id="caProEdit">' + esc(jcT("ca_pr_edit")) + '</button></div>' : '') + prListHtml();
}
function prWireTab(){
  prFrom = null;
  prWireList();
  if (pr.refused) caMsg(pr.refused);                    /* again on each redraw: the Reports count arrives later and redraws the tab */
  on("caProEdit", function(){ ci = null; show("proedit"); prTop(); });
}

/* ---------- from a form ---------- */
var PR_FORMS = ["report", "sighting", "incident"];
function prForm(view){ return PR_FORMS.indexOf(view) >= 0; }
/* a form opens: ask for the pages (again, if they couldn't be loaded) */
function prWant(){ if (!pr.pages) prLoad(); }
/* its line. The space is always there, so its arrival moves nothing; shown once there is a page this person can read */
function prLineHtml(){
  return '<p class="help' + (prAny() ? '' : ' caProOff') + '" id="caProLine">' + esc(jcT("ca_pr_line")) + ' <a href="#" id="caProOpen">' + esc(jcT("ca_pr_open")) + '</a></p>';
}
function prAny(){ return !!(pr.pages && pr.pages.length); }
function prLineShow(){ var n = el("caProLine"); if (n) n.classList.toggle("caProOff", !prAny()); }
function prWireLine(){
  on("caProOpen", function(e){
    e.preventDefault();
    if (busy) return;
    prFrom = { view: current, y: window.pageYOffset || 0 };
    show("protocols"); prTop();
  });
}
function prBackToForm(){
  var f = prFrom;
  prFrom = null;
  show(f.view);
  try { window.scrollTo(0, f.y); } catch(e){}
}
/* a form waits behind this screen, with no box on it for update.js to see: an app update shows its banner, never reloads */
function prHold(){ return prFrom ? '<span hidden data-no-autoreload></span>' : ''; }

/* ---------- screens ---------- */
var PR_VIEWS = {
  /* the list, opened from a form: no tabs and no editing here, so the one way out is back to the form */
  protocols: function(){
    if (!prFrom) { tab = "protocols"; return show("home"); }
    jcBack(prBackToForm, "ca_pr_back_form");
    el("view").innerHTML = prHold() + '<h1>' + esc(jcT("ca_tab_protocols")) + '</h1>' + msgBox() + prListHtml();
    prWireList();
  },
  protocol: function(){
    var p = (pr.pages || []).filter(function(x){ return x.id === prId; })[0];
    function out(){ prId = null; if (!prFrom) tab = prFromCats ? "cats" : "protocols"; prFromCats = false; show(prFrom ? "protocols" : "home"); }
    if (!p) return out();
    jcBack(out, prFromCats ? "ca_rp_back" : "ca_pr_back");
    el("view").innerHTML = prHold() + jcInfoPageHtml(p, "ca_pr_updated", cfg, prLabels) + msgBox();
    jcInfoFillRows(p);
  },
  proedit: function(){ jcInfoEdList(); },
  proform: function(){ jcInfoEdPage(); },
  propin: function(){ jcInfoEdPin(); }
};
jcInfoEditor({
  rpc: { list: "jc_cat_protocols_programme", save: "jc_cat_protocol_save", hide: "jc_cat_protocol_hide", move: "jc_cat_protocol_move" },
  views: { list: "proedit", edit: "proform", pin: "propin", out: "home" },
  show: function(name){ show(name); },
  at: function(){ return current; },
  may: prCanWrite,
  denied: prLostRole,
  off: function(){ return ""; },
  title: function(){ return jcT("ca_tab_protocols"); },
  sub: function(){ return jcT("ca_pr_sub"); },
  privacy: function(){ return [jcT("ca_pr_note_1"), jcT("ca_pr_note_2"), jcT("ca_pr_note_3")]; },
  date: function(iso){ return dayOf(iso); },
  labels: prLabels,
  onList: function(list){ pr.seq++; pr.busy = false; pr.err = null; pr.pages = list; },     /* the reader shows what was just saved */
  already: { saved: "ca_pr_already", taken: "ca_pr_taken" },
  aud: { title: "ca_pr_who", everyone: "ca_pr_who_all", programme: "ca_pr_who_prog", need: "ca_pr_who_need", ask: "ca_pr_who_ask" },
  words: { frm_ci: "frm_ca_protocols_prog", adm_ci_mark: "ca_pw_mark", adm_ci_last: "ca_pw_last", adm_ci_last_hidden: "ca_pw_last_hidden",
    adm_ci_hide_q: "ca_pw_hide_q", adm_ci_now_hidden: "ca_pw_now_hidden", adm_ci_now_shown: "ca_pw_now_shown",
    adm_ci_dz: "ca_pw_dz", adm_ci_dz_hidden: "ca_pw_dz_hidden", adm_ci_pin_help: "ca_pw_pin_help",
    adm_ci_rows_help: "ca_pw_rows_help", rich_help: "ca_pw_rich_help" },
  map: { html: function(){ return jcPinPickerHtml("caProMap"); },
         start: function(at){
           if (typeof L === "undefined") return;
           var c = (cfg && cfg.map) || {}, m = map = jcPinPicker("caProMap", { center: at || [c.lat || 24.53, c.lng || 54.43], zoom: at ? 18 : c.zoom || 16,
             locateZoom: 18, onError: caMsg, alive: function(){ return map === m; } });
         },
         center: function(){
           if (!map) return null;
           var p = map.getCenter();
           return { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
         } }
});
