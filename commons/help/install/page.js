/* /help/install/ (AHS, docs/plans/AHS-contract.md row 1): only this phone's steps, with a choice row to see another
   phone's. Text only for now (Zeeshan 2026-12-17: illustrations come in a later PR); no image slots. */
var PHONES = ["iphone", "android", "samsung"];
var here = jcInstallPlatform();
var shown = here;                                   /* the phone whose steps are on screen */
var PILL = { iphone: "ahs_p_iphone", android: "ahs_p_android", samsung: "ahs_p_samsung" };

/* The step pictures (HLP row 9; Zeeshan 2026-12-19 "Drawings now"): schematic drawings, not screenshots. Only the
   tapped controls carry words (in the page language); the other rows are plain bars, so no browser menu is invented.
   Where each control sits is in docs/qa/hlp/install-pictures-research.md (data-source names the line). */
function pictureHtml(p){
  var U = JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"], ar = jcLang() === "ar";
  var x = ar ? 276 : 24, anchor = "start";             /* in a right-to-left page "start" is the right edge */
  function t(y, key, bold){ return '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" class="hlpfigt' + (bold ? ' hot' : '') + '">' + esc(U[key]) + '</text>'; }
  function bar(y, w){ return '<rect x="' + (ar ? 276 - w : 24) + '" y="' + y + '" width="' + w + '" height="8" rx="4" class="hlpfigbar"/>'; }
  var btn = ar ? 30 : 270;
  var body, src;
  if (p === "iphone") {
    src = "iphone-share-bottom-toolbar";
    body = bar(30, 110) + bar(52, 80) +
      '<rect x="12" y="70" width="276" height="30" rx="8" class="hlpfighot"/>' + t(90, "pic_a2hs_ios", true) +
      '<circle cx="150" cy="128" r="14" class="hlpfighot"/><path d="M150 134v-12m-5 4l5-5 5 5M144 124h-2v10h16v-10h-2" class="hlpfigico"/>';
  } else if (p === "android") {
    src = "chrome-more-menu-add-to-home-screen";
    body = '<circle cx="' + btn + '" cy="20" r="13" class="hlpfighot"/><circle cx="' + btn + '" cy="13" r="2" class="hlpfigdot"/><circle cx="' + btn + '" cy="20" r="2" class="hlpfigdot"/><circle cx="' + btn + '" cy="27" r="2" class="hlpfigdot"/>' +
      bar(48, 100) + bar(70, 70) +
      '<rect x="12" y="84" width="276" height="44" rx="8" class="hlpfighot"/>' + t(103, "pic_a2hs_android", true) + t(120, "pic_install_app", true) + bar(138, 90);
  } else {
    src = "samsung-hamburger-bottom-right-add-page-to-home-screen";
    body = bar(18, 110) + '<rect x="12" y="34" width="276" height="26" rx="8" class="hlpfighot"/>' + t(51, "pic_add_to", true) +
      '<rect x="12" y="64" width="276" height="26" rx="8" class="hlpfighot"/>' + t(81, "pic_home", true) + bar(104, 90) +
      '<circle cx="' + btn + '" cy="132" r="13" class="hlpfighot"/><path d="M' + (btn - 6) + ' 127h12M' + (btn - 6) + ' 132h12M' + (btn - 6) + ' 137h12" class="hlpfigico"/>';
  }
  return '<figure class="hlpfig"><svg viewBox="0 0 300 150" role="img" aria-label="' + esc(U["pic_" + p]) + '" data-source="' + src + '">' + body + '</svg>' +
    '<figcaption class="help">' + esc(U.pic_note) + '</figcaption></figure>';
}

function render(){
  document.title = jcT("ahs_page_title");
  el("homeLink").textContent = jcT("platform_brand");
  el("langBtn").textContent = jcT("toggle_label");
  jcFooter("../../");
  el("view").innerHTML =
    '<h1>' + esc(jcT("ahs_page_title")) + '</h1>' +
    '<p class="sub">' + esc(jcT("ahs_page_lede")) + '</p>' +
    '<fieldset class="ahsfor"><legend>' + esc(jcT("ahs_for")) + '</legend><div class="opts" id="phones">' +
      PHONES.map(function(k){
        return '<button type="button" data-phone="' + k + '" aria-pressed="' + (shown === k) + '">' + esc(jcT(PILL[k])) + '</button>';
      }).join("") + '</div></fieldset>' +
    '<div class="panel" id="steps" data-p="' + esc(shown) + '">' +
      jcInstallWaHtml(shown) +
      (shown === "iphone" ? '<p class="help ahswa">' + esc(jcT("ahs_other_ios")) + '</p>' : '') +
      jcInstallStepsHtml(shown, { turnOn: true }) +
      (shown === "iphone" || shown === "android" || shown === "samsung" ? pictureHtml(shown) : '') +
      (shown === "iphone" ? '<p class="help">' + esc(jcT("ahs_already")) + '</p>' : '') +
    '</div>' +
    '<a class="btn ghost" id="helpAll" href="../">' + esc(JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"].all_help) + '</a>' +
    '<a class="btn ghost" id="toHome" href="../../">' + esc(jcT("ahs_back_home")) + '</a>';
  jcInstallWire();
  Array.prototype.forEach.call(document.querySelectorAll("#phones button"), function(b){
    b.addEventListener("click", function(){
      shown = b.dataset.phone;
      render();
      var f = document.querySelector('#phones button[data-phone="' + shown + '"]');
      if (f) f.focus();
    });
  });
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  render();
});
jcInstallOnChange(render);
jcSetLang(jcLang());
render();
