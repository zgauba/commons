/* /help/install/ (AHS, docs/plans/AHS-contract.md row 1): only this phone's steps, with a choice row to see another
   phone's. Text only: the step drawings (HLP row 9) were removed on Zeeshan's word, 2026-12-19 ("remove the drawings
   within help"); the steps are bullets with sub-bullets (assets/install.js). */
var PHONES = ["iphone", "android", "samsung"];
var here = jcInstallPlatform();
var shown = here;                                   /* whose steps are on screen: a phone, or "here" (this device) */
var PILL = { iphone: "ahs_p_iphone", android: "ahs_p_android", samsung: "ahs_p_samsung", here: "ahs_p_here" };
/* the choice is the app's own tab row (nav.js jcTabsHtml / jcTabsWire; HLB UI review 2026-12-19: buttons never look
   like chips). The detected phone is selected; on anything else (the Home Screen app, a computer, another Android
   browser) a "This device" tab comes first and is selected, so a tab is always selected and all three phones stay
   choosable. nav.js isn't in this page's index.html, so it is loaded here, once, before the first draw. */
function tabKeys(){ return PHONES.indexOf(here) >= 0 ? PHONES : ["here"].concat(PHONES); }
function render(){
  var U = JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"];
  var keys = tabKeys(), sel = PHONES.indexOf(shown) >= 0 ? shown : "here", p = sel === "here" ? here : sel;
  document.title = jcT("ahs_page_title");
  el("homeLink").textContent = jcT("platform_brand");
  el("langBtn").textContent = jcT("toggle_label");
  jcFooter("../../");
  jcHelpBack("../");
  el("view").innerHTML =
    jcHelpCrumbs([[U.title, "../"], [U.install_crumb, ""]]) +
    '<h1>' + esc(jcT("ahs_page_title")) + '</h1>' +
    '<p class="sub">' + esc(jcT("ahs_page_lede")) + '</p>' +
    jcTabsHtml("ph-", keys, sel, function(k){ return jcT(PILL[k]); }, jcT("ahs_for"), "steps") +
    '<div class="panel" ' + jcTabPanel("ph-", sel, "steps") + ' data-p="' + esc(p) + '">' +
      jcInstallWaHtml(p) +
      (p === "iphone" ? '<p class="help ahswa">' + esc(jcT("ahs_other_ios")) + '</p>' : '') +
      jcInstallStepsHtml(p, { turnOn: true }) +
      (p === "iphone" ? '<p class="help">' + esc(jcT("ahs_already")) + '</p>' : '') +
    '</div>' +
    '<a class="btn ghost" id="toHome" href="../../">' + esc(jcT("ahs_back_home")) + '</a>';
  jcInstallWire();
  jcTabsWire("ph-", keys, function(k){ shown = k === "here" ? here : k; render(); });
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  if (window.jcTabsHtml) render();
});
jcInstallOnChange(function(){ if (window.jcTabsHtml) render(); });
jcSetLang(jcLang());
(function(){
  var sc = document.createElement("script");
  sc.src = "../../assets/nav.js";
  sc.onload = render;
  sc.onerror = function(){ el("view").textContent = jcT("ahs_page_lede"); };
  document.head.appendChild(sc);
})();
