/* /help/install/ (AHS, docs/plans/AHS-contract.md row 1): only this phone's steps, with a choice row to see another
   phone's. Text only: the step drawings (HLP row 9) were removed on Zeeshan's word, 2026-12-19 ("remove the drawings
   within help"); the steps are bullets with sub-bullets (assets/install.js). */
var PHONES = ["iphone", "android", "samsung"];
var here = jcInstallPlatform();
var shown = here;                                   /* the phone whose steps are on screen */
var PILL = { iphone: "ahs_p_iphone", android: "ahs_p_android", samsung: "ahs_p_samsung" };

function render(){
  document.title = jcT("ahs_page_title");
  el("homeLink").textContent = jcT("platform_brand");
  el("langBtn").textContent = jcT("toggle_label");
  jcFooter("../../");
  jcHelpBack("../");
  el("view").innerHTML =
    jcHelpCrumbs([[JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"].title, "../"], [jcT("ahs_page_title"), ""]]) +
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
