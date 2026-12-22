/* The Help site (HLP, docs/plans/HLP-contract.md): renders /help/ (the index with search) and every guide page from
   the text in content*.js, in the reader's language. Static: no sign-in. The only network request is the anonymous
   jc_config_get, once, to hide the pages of a module the community has switched off; if it fails or takes more than
   3 seconds every page shows. <body data-help="index|<slug>" data-root="<path back to commons/>">. */
var SLUG = document.body.getAttribute("data-help");
var ROOT = document.body.getAttribute("data-root");
var CFG = null;                       /* the community's settings, or null (not read / failed): then everything shows */
var HASH = location.hash.replace("#", "");

function ui(k){ return JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"][k]; }
function lang(){ return jcLang() === "ar" ? "ar" : "en"; }
function pageDef(slug){ return JC_HELP.pages.filter(function(p){ return p.slug === slug; })[0]; }
function pageText(slug){ var t = JC_HELP.text[slug]; return t ? t[lang()] : null; }
function href(slug, id){ return ROOT + "help/" + slug + "/" + (id ? "#" + id : ""); }
function visible(p){
  if (!p.module || !CFG) return true;
  return p.module.some(function(m){ return jcModuleOn(CFG, m); });
}

/* the app's own name for a button / screen; "Report Seeing {n}" and "Waiting for you ({n})" lose their trailing count / name */
function nm(k){ return jcT(k).replace(/\s*\(?\{[a-z]\}\)?$/, ""); }

/* {{key}} → the app's own name for it, bold; [[slug]] / [[slug#id]] → a link to that page. Escaped first. */
function rich(t){
  return esc(t)
    .replace(/\{\{([a-z0-9_]+)\}\}/g, function(m, k){ return "<b>" + esc(nm(k)) + "</b>"; })
    .replace(/\[\[([a-z/-]+)(?:#([a-z-]+))?\]\]/g, function(m, s, id){
      var tx = pageText(s);
      return '<a href="' + esc(href(s, id)) + '">' + esc(tx ? tx.title : s) + "</a>";
    });
}
/* the same text without markup, for searching */
function plain(t){
  return String(t)
    .replace(/\{\{([a-z0-9_]+)\}\}/g, function(m, k){ return nm(k); })
    .replace(/\[\[([a-z/-]+)(?:#([a-z-]+))?\]\]/g, function(m, s){ var tx = pageText(s); return tx ? tx.title : s; });
}
/* a list item is a string or [text, [sub-bullets]] (content.js) */
function itemText(x){ return !Array.isArray(x) ? plain(x) : x[0] === "say" ? jcT(x[1]) : plain(x[0]) + " " + x[1].map(plain).join(" "); }
function blockText(b){
  if (typeof b === "string") return plain(b);
  if (b[0] === "say") return jcT(b[1]);
  return b[0] === "note" ? plain(b[1]) : b[1].map(itemText).join(" ");
}

/* key information starts with a plain circled "i" (Zeeshan 2026-12-19: "plain circled 'i'"), stroked in the accent;
   symmetric, so nothing to mirror in Arabic. Decorative: the words carry the meaning. */
var INFO_ICON = '<svg class="hlpinfo" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
  '<path d="M12 10.5v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="12" cy="7.3" r="1.25" fill="currentColor"/></svg>';
function item(x){
  if (!Array.isArray(x)) return "<li>" + rich(x) + "</li>";
  if (x[0] === "say") return "<li>" + esc(jcT(x[1])) + "</li>";
  return "<li>" + rich(x[0]) + '<ul class="legul legsub">' + x[1].map(function(y){ return "<li>" + rich(y) + "</li>"; }).join("") + "</ul></li>";
}
function block(b){
  if (typeof b === "string") return '<p class="legp">' + rich(b) + "</p>";
  if (b[0] === "say") return '<p class="legp">' + esc(jcT(b[1])) + "</p>";
  /* key information: body size and ink, in the app's panel (HLB UI review: it was the smallest, faintest line) */
  if (b[0] === "note") return '<div class="panel hlpnote">' + INFO_ICON + '<p class="legp">' + rich(b[1]) + "</p></div>";
  var tag = b[0] === "ol" ? "ol" : "ul";
  return "<" + tag + ' class="legul">' + b[1].map(item).join("") + "</" + tag + ">";
}
function section(s){
  var h = /^s-/.test(s.id) ? "h3" : "h2";
  return "<" + h + ' class="leg' + h + '" id="' + esc(s.id) + '">' + esc(plain(s.h)) + "</" + h + ">" + s.b.map(block).join("");
}

/* a page with 5 or more sections opens with a jump list to them (top-level sections only; ids unchanged) */
function onPage(tx){
  var top = tx.sections.filter(function(s){ return !/^s-/.test(s.id); });
  if (top.length < 5) return "";
  return '<nav class="hlpjump" id="onPage" aria-label="' + esc(ui("on_page")) + '"><p class="group-h" aria-hidden="true">' + esc(ui("on_page")) + "</p><ul>" +
    top.map(function(s){ return '<li><a href="#' + esc(s.id) + '">' + esc(plain(s.h)) + "</a></li>"; }).join("") + "</ul></nav>";
}
function rows(slugs){
  return '<ul class="setrows helprows">' + slugs.map(function(s){
    var tx = pageText(s);
    return "<li>" + '<a class="setrow" data-page="' + esc(s) + '" href="' + esc(href(s)) + '"><span><b>' + esc(tx.title) + "</b>" +
      "<small>" + esc(tx.lede) + "</small></span>" + JC_CHEVRON + "</a></li>";
  }).join("") + "</ul>";
}
function group(g, p){
  var list = JC_HELP.pages.filter(function(x){ return x.group === g && visible(x); }).map(function(x){ return x.slug; });
  return list.length ? '<h2 class="group">' + esc(ui("g_" + g)) + "</h2>" + rows(list) : "";
}

/* search over the text on the phone: every section of every page that is shown, plus the install page's title */
function search(q){
  var out = [];
  JC_HELP.pages.forEach(function(p){
    if (!visible(p)) return;
    var tx = pageText(p.slug);
    if (!tx) return;
    if (!tx.sections) {
      if (jcMatches(q, [tx.title, tx.lede])) out.push({ slug: p.slug, id: "", title: tx.title, sub: tx.lede });
      return;
    }
    tx.sections.forEach(function(s){
      if (jcMatches(q, [plain(s.h), s.b.map(blockText).join(" ")])) out.push({ slug: p.slug, id: s.id, title: plain(s.h), sub: tx.title });
    });
  });
  return out;
}
function resultsHtml(q){
  if (!q.trim()) return "";
  var r = search(q);
  if (!r.length) return '<p class="help" role="status" id="helpNone">' + esc(ui("none")) + "</p>" + jcFeedbackAskHtml("helpAskNone");   /* FBR */
  return '<h2 class="group">' + esc(ui("results")) + "</h2>" +
    '<ul class="setrows helprows" id="helpResults">' + r.map(function(x){
      return "<li>" + '<a class="setrow" href="' + esc(href(x.slug, x.id)) + '"><span><b>' + esc(x.title) + "</b><small>" + esc(x.sub) + "</small></span>" + JC_CHEVRON + "</a></li>";
    }).join("") + "</ul>";
}

function index(){
  var q = (el("helpQ") || {}).value || "";
  jcHelpBack(ROOT);                       /* the Help home: back to the app screen, else up to the Commons home */
  el("view").innerHTML =
    "<h1>" + esc(ui("title")) + "</h1>" +
    '<p class="sub">' + esc(ui("lede")) + "</p>" +
    jcSearchHtml({ id: "helpQ", placeholder: ui("search"), value: q }) +
    '<div id="helpFound">' + resultsHtml(q) + "</div>" +
    '<div id="helpTopics"' + (q.trim() ? " hidden" : "") + ">" + group("start") + group("sections") + group("organizers") + "</div>" +
    jcFeedbackAskHtml("helpAsk") +                                  /* FBR: every Help page ends with Ask Us */
    '<div class="legnav"><a class="btn ghost" id="toHome" href="' + ROOT + '">' + esc(ui("back_home")) + "</a></div>";
  el("helpQ").addEventListener("input", function(){
    var v = el("helpQ").value;
    el("helpFound").innerHTML = resultsHtml(v);
    el("helpTopics").hidden = !!v.trim();
    jcFeedbackAskWire("helpAskNone", "help");                   /* FBR */
    el("helpAsk").parentNode.hidden = !!el("helpAskNone");                 /* FBR: one Ask Us, next to "no results" */
  });
  jcFeedbackAskWire("helpAskNone", "help");
  el("helpAsk").parentNode.hidden = !!el("helpAskNone");
  jcFeedbackAskWire("helpAsk", "help");
}

function guide(){
  var p = pageDef(SLUG), tx = pageText(SLUG);
  var body;
  if (!visible(p)) {
    body = '<div class="panel"><h2 class="legh2" id="off">' + esc(ui("off_title")) + '</h2><p class="legp">' + esc(ui("off_text")) + "</p></div>";
  } else {
    body = onPage(tx) + tx.sections.map(section).join("");
  }
  var rel = (tx.related || []).filter(function(s){ return pageDef(s) && visible(pageDef(s)); });
  /* the way back: Help › (Organizers ›) this page, and the top-bar arrow to the page one level up */
  var parts = [[ui("title"), ROOT + "help/"]], up = ROOT + "help/";
  var parent = SLUG.indexOf("/") > 0 ? SLUG.split("/")[0] : null;
  if (parent && pageText(parent)) { parts.push([pageText(parent).crumb || pageText(parent).title, href(parent)]); up = href(parent); }
  parts.push([tx.crumb || tx.title, ""]);
  jcHelpBack(up);
  el("view").innerHTML = jcHelpCrumbs(parts) +
    '<article class="legal"><h1>' + esc(tx.title) + "</h1>" +
    (visible(p) ? '<p class="sub">' + esc(tx.lede) + "</p>" : "") + body + "</article>" +
    (visible(p) && rel.length ? '<h2 class="group">' + esc(ui("related")) + "</h2>" + rows(rel) : "") +
    jcFeedbackAskHtml("helpAsk") +                                  /* FBR: the question goes with this Help section */
    '<div class="legnav"><a class="btn ghost" id="toHome" href="' + ROOT + '">' + esc(ui("back_home")) + "</a></div>";
  jcFeedbackAskWire("helpAsk", "help/" + SLUG);
}

function render(){
  var tx = SLUG === "index" ? { title: ui("title") } : pageText(SLUG);
  document.title = tx.title + " — " + jcT("platform_brand");
  jcLockup(null, null);
  el("langBtn").textContent = jcT("toggle_label");
  jcFooter(ROOT);
  if (SLUG === "index") index(); else guide();
  jcHelpPin();
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  render();
});

/* the shared pages never ask; the index and the module pages ask once, and show everything if that fails */
function needsConfig(){
  if (SLUG === "index") return true;
  var p = pageDef(SLUG);
  return !!(p && p.module);
}
function start(){
  jcSetLang(jcLang());
  var done = false;
  function go(){
    if (done) return;
    done = true;
    el("view").removeAttribute("aria-busy");
    render();
    if (HASH && el(HASH)) el(HASH).scrollIntoView();
  }
  if (!needsConfig()) return go();
  el("view").setAttribute("aria-busy", "true");
  var timer = setTimeout(go, 3000);                 /* slow network: show everything */
  jcAnon("jc_config_get", { p_community: jcCommunity() }).then(function(c){ if (!done && jcObj(c)) CFG = c; }, function(){})
    .then(function(){ clearTimeout(timer); go(); });
}
start();
