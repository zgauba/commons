/* /legal/privacy/ and /legal/terms/ (LEG, docs/plans/LEG-contract.md): renders the text in content-*.js in the
   reader's language. Static: no sign-in, no Supabase call. <body data-doc="privacy|terms"> says which one. */
var DOC = document.body.getAttribute("data-doc");
var OTHER = DOC === "privacy" ? "terms" : "privacy";

/* **bold**, {{terms}} / {{privacy}} links, email addresses: always on escaped text */
function inline(t){
  return esc(t)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\{\{(terms|privacy)\}\}/g, function(m, k){
      return '<a href="../' + k + '/">' + esc(jcT(k === "terms" ? "leg_terms_title" : "leg_privacy_title")) + "</a>";
    })
    .replace(/([a-z0-9.]+@commons\.ae)/g, '<a href="mailto:$1">$1</a>');
}

/* a row with an empty first cell continues the card above it (section 5: several things one group sees) */
function table(heads, rows){
  var cards = [];
  rows.forEach(function(r){
    if (!r[0] && cards.length) { cards[cards.length - 1].push(r); } else { cards.push([r]); }
  });
  return '<div class="legtable">' + cards.map(function(card){
    var out = card[0][0] ? '<p class="legkey">' + inline(card[0][0]) + "</p>" : "";
    card.forEach(function(r){
      for (var i = 1; i < r.length; i++) {
        out += '<p class="legcell">' + (heads.length > 2 ? '<span class="leglabel">' + esc(heads[i]) + ": </span>" : "") + inline(r[i]) + "</p>";
      }
    });
    return '<div class="legrow panel">' + out + "</div>";
  }).join("") + "</div>";
}

function block(b){
  var k = b[0];
  if (k === "h1") return "<h1>" + inline(b[1]) + "</h1>";
  if (k === "h2" || k === "h3") return "<" + k + ' class="leg' + k + '">' + inline(b[1]) + "</" + k + ">";
  if (k === "p") return '<p class="legp">' + inline(b[1]) + "</p>";
  if (k === "ul") return '<ul class="legul">' + b[1].map(function(x){ return "<li>" + inline(x) + "</li>"; }).join("") + "</ul>";
  if (k === "t") return table(b[1], b[2]);
  return "";
}

function render(){
  var lang = jcLang();
  document.title = jcT("leg_" + DOC + "_title") + " — " + jcT("platform_brand");
  el("homeLink").textContent = jcT("platform_brand");
  el("langBtn").textContent = jcT("toggle_label");
  jcFooter("../../");
  el("view").innerHTML =
    '<article class="legal">' + JC_LEGAL[DOC][lang === "ar" ? "ar" : "en"].map(block).join("") + "</article>" +
    '<div class="legnav"><a class="btn ghost" id="legOther" href="../' + OTHER + '/">' + esc(jcT("leg_" + OTHER + "_title")) + "</a>" +
    '<a class="btn ghost" id="toHome" href="../../">' + esc(jcT("leg_back")) + "</a></div>";
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  render();
});
jcSetLang(jcLang());
render();
