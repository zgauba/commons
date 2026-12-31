/* The reader for pages like The Community → Info: the list's rows, one page, and its rows' buttons.
   Moved from community/community.js (CC-8b). A page: { id, title / line / body (_en, _ar), rows, updated_at, recent },
   as jc_info_pages() answers. The caller draws the list around the rows (ul.setrows), opens a tapped [data-page] and
   sets Back. Needs api.js, map.js and rich.js. */
/* Arabic text, English when the Arabic is empty */
function jcInfoText(o, key){
  var a = o[key + "_ar"], e = o[key + "_en"];
  return jcIsAr() && typeof a === "string" && a.trim() ? a : (typeof e === "string" ? e : "");
}

var JC_INFO_CHEVRON = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* the list's rows: name, "Updated" for a week, one line.
   labels(p): more labels as HTML, on a line of their own under the name (Cats Protocols), or none */
function jcInfoRowsHtml(pages, labels){
  return pages.map(function(p){
    return '<li><button class="setrow" type="button" data-page="' + esc(p.id) + '"><span><b dir="auto"><span class="nm">' + esc(jcInfoText(p, "title")) + '</span>' +
      (p.recent === true ? ' <span class="chip" data-recent>' + esc(jcT("cm_updated")) + '</span>' : '') + '</b>' + (labels ? labels(p) : '') +
      (jcInfoText(p, "line") ? '<small dir="auto">' + esc(jcInfoText(p, "line")) + '</small>' : '') + '</span>' + JC_INFO_CHEVRON + '</button></li>';
  }).join("");
}
/* the server's own rule for a link (jc_info_rows_check): what it would refuse is never made a link here either */
var JC_INFO_LINK = /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[A-Za-z0-9._~!$&()*+,;=:@%\/?#-]*)?$/;
/* a row's buttons: each href is set through the DOM from a checked value, never from typed HTML */
function jcInfoButton(b){
  if (!jcObj(b) || typeof b.k !== "string") return null;
  var a = document.createElement("a");
  a.className = "btn ghost";
  if (b.k === "call" && typeof b.v === "string") {
    var n = b.v.replace(/[^0-9+]/g, "");
    if (!/[0-9]/.test(n)) return null;
    a.href = "tel:" + n; a.textContent = jcT("cm_call");
  } else if (b.k === "email" && typeof b.v === "string" && b.v.indexOf("@") > 0) {
    var mail = jcMailHref(b.v);
    if (!mail) { var t = document.createElement("span"); t.className = "meta"; t.dir = "ltr"; t.textContent = b.v; return t; }
    a.href = mail; a.textContent = jcT("cm_email");
  } else if (b.k === "dir" && jcObj(b.v) && jcHasPos(b.v)) {
    a.href = jcDirectionsUrl(b.v.lat, b.v.lng); a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = jcT("ev_directions");
  } else if (b.k === "link" && typeof b.v === "string" && b.v.length <= 300 && JC_INFO_LINK.test(b.v)) {
    a.href = b.v; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.textContent = jcT(/^https:\/\/wa\.me\//i.test(b.v) ? "fbr_contact_whatsapp" : "cm_link");   /* the whole host name: wa.me.example.com is no WhatsApp */
  } else return null;
  a.dataset.btn = b.k;
  return a;
}
/* a page (labels: as in the list): its name, when it was last changed (whenKey: the line it is said with, {d} = the day), its text, its rows */
function jcInfoPageHtml(p, whenKey, cfg, labels){
  var when = typeof p.updated_at === "string" && isFinite(Date.parse(p.updated_at))
    ? jcFmt(whenKey, { d: jcDayText(jcDateOf(p.updated_at, cfg), { weekday: undefined }) }) : "";
  var rows = (Array.isArray(p.rows) ? p.rows : []).filter(function(r){ return jcObj(r) && typeof r.name_en === "string"; });
  return '<h1 dir="auto" id="cmPageTitle">' + esc(jcInfoText(p, "title")) + '</h1>' + (labels ? labels(p) : '') +
    (when ? '<p class="help" id="cmPageWhen">' + esc(when) + '</p>' : '') +
    (jcInfoText(p, "body") ? '<div class="desc" dir="auto" id="cmPageBody">' + jcRich(jcInfoText(p, "body")) + '</div>' : '') +
    (rows.length ? '<ul class="bklist" id="cmRows">' + rows.map(function(r, i){
      return '<li data-row="' + i + '"><b dir="auto">' + esc(jcInfoText(r, "name")) + '</b>' +
        (jcInfoText(r, "line") ? '<div class="meta" dir="auto">' + esc(jcInfoText(r, "line")) + '</div>' : '') + '<div class="acts"></div></li>';
    }).join("") + '</ul>' : '');
}
/* call it once jcInfoPageHtml is on the page: puts each row's buttons in */
function jcInfoFillRows(p){
  var rows = (Array.isArray(p.rows) ? p.rows : []).filter(function(r){ return jcObj(r) && typeof r.name_en === "string"; });
  rows.forEach(function(r, i){
    var li = document.querySelector('#cmRows [data-row="' + i + '"] .acts');
    if (!li) return;
    (Array.isArray(r.btns) ? r.btns : []).forEach(function(b){ var a = jcInfoButton(b); if (a) li.appendChild(a); });
    if (!li.children.length) li.remove();
  });
}
