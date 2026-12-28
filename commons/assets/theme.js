/* LGT (docs/plans/LGT-light-mode-plan.md): light or dark, decided in <head> before the first paint, on every page but the 404
   (which allows no scripts). Someone's pick is kept on the device; "phone" (nothing stored) follows the phone, also when
   it switches with the page open. Dark is what the styles draw by themselves; light is data-theme="light" on <html>.
   The switch: false = always dark and no setting anywhere (LGT-e turns it on). */
var JC_THEME_ON = false;
var jcThemeKept = null;   /* the pick, when this device can't store it: holds for this page */
var jcThemePhone = window.matchMedia("(prefers-color-scheme: light)");

function jcTheme(){
  var v = jcThemeKept;
  try { v = v || localStorage.getItem("jc_theme"); } catch(e){}
  return v === "light" || v === "dark" ? v : "phone";
}
function jcThemeApply(){
  if (!JC_THEME_ON) return;
  var t = jcTheme(), light = t === "light" || (t === "phone" && jcThemePhone.matches);
  var bar = document.querySelector('meta[name="theme-color"]');
  if (light) document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  /* the bar: the page's own --jc-bg, by hand because the styles aren't read yet. A night event's page stays dark (tokens.css) */
  var night = /^(halloween|haq_al_laila|holiday_lights)$/.test(document.documentElement.getAttribute("data-look") || "");
  if (bar) bar.content = light && !night ? "#fbf7ef" : "#141210";
}
function jcThemeSet(v){
  jcThemeKept = null;
  try { if (v === "phone") localStorage.removeItem("jc_theme"); else localStorage.setItem("jc_theme", v); } catch(e){ jcThemeKept = v; }
  jcThemeApply();
}

jcThemeApply();
if (jcThemePhone.addEventListener) jcThemePhone.addEventListener("change", jcThemeApply);
/* picked on another page: seen in an open tab, and when Back brings a page back as it was left */
window.addEventListener("storage", function(e){ if (e.key === "jc_theme" || e.key === null) jcThemeApply(); });
window.addEventListener("pageshow", function(e){ if (e.persisted) jcThemeApply(); });
