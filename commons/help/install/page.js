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
   choosable. nav.js is loaded by this page's index.html (code review M1: a script tag, not a loader, so the page never
   draws blank). */
function tabKeys(){ return PHONES.indexOf(here) >= 0 ? PHONES : ["here"].concat(PHONES); }
function render(){
  var U = JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"];
  var keys = tabKeys(), sel = PHONES.indexOf(shown) >= 0 ? shown : "here", p = sel === "here" ? here : sel;
  document.title = jcT("ahs_page_title");
  jcLockup(null, null);
  el("langBtn").textContent = jcT("toggle_label");
  jcFooter("../../");
  jcHelpBack("../");                       /* as every Help page: back to the app screen, else up to the Help home */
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
    jcFeedbackAskHtml("helpAsk") +                                  /* FBR: every Help page ends with Ask Us */
    '<a class="btn ghost" id="toHome" href="../../">' + esc(jcT("ahs_back_home")) + '</a>';
  jcFeedbackAskWire("helpAsk", "help/install");
  jcHelpPin();
  jcInstallWire();
  jcTabsWire("ph-", keys, function(k){ shown = k === "here" ? here : k; render(); });
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  render();
});
jcInstallOnChange(render);
jcSetLang(jcLang());
render();
