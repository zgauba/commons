/* LGT (docs/plans/LGT-light-mode-plan.md): light or dark, decided in <head> before the first paint, on every page but the 404
   (which allows no scripts). Someone's pick is kept on the device; "phone" (nothing stored) follows the phone, also when
   it switches with the page open. Dark is what the styles draw by themselves; light is data-theme="light" on <html>.
   The switch, on since LGT-e. To turn light mode off for everyone, revert zgauba/commons#245: that also puts back the 404 page,
   Help and the tests, which this switch alone doesn't. */
var JC_THEME_ON = true;

/* SMF: the app saved to an iPhone hands Help to Safari, which has its own storage. So the address brings the app's look,
   language and community (api.js jcCarry: ?app=light.ar.jubail), for that tab only: read here, before the first paint, then
   taken out of the address. They win over what Safari kept, which stays as it was. A wrong value counts as none. */
var jcAppKept = null;     /* when this tab can't store it: holds for this page */
(function(){
  if (location.pathname.indexOf("/help/") < 0) return;
  var q = new URLSearchParams(location.search), v = q.get("app");
  if (v === null) return;
  q.delete("app");
  history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
  if (/^(light|dark)\.(en|ar)\.[a-z][a-z0-9-]{1,30}$/.test(v)) jcAppKeep(v);
})();
function jcAppKeep(v){ jcAppKept = null; try { sessionStorage.setItem("jc_app", v); } catch(e){ jcAppKept = v; } }
function jcAppParts(){
  var v = jcAppKept;
  try { v = v || sessionStorage.getItem("jc_app"); } catch(e){}
  return (v || "..").split(".");
}
/* i: 0 the look, 1 the language, 2 the community; "" = not handed over, or the person has picked their own since */
function jcFromApp(i){ return jcAppParts()[i] || ""; }
function jcFromAppEnd(i){ var p = jcAppParts(); if (p[i]) { p[i] = ""; jcAppKeep(p.join(".")); } }

var jcThemeKept = null;   /* the pick, when this device can't store it: holds for this page */
var jcThemePhone = window.matchMedia("(prefers-color-scheme: light)");

function jcTheme(){
  var v = jcFromApp(0) || jcThemeKept;
  try { v = v || localStorage.getItem("jc_theme"); } catch(e){}
  return v === "light" || v === "dark" ? v : "phone";
}
function jcThemeApply(){
  var t = JC_THEME_ON ? jcTheme() : "dark", light = t === "light" || (t === "phone" && jcThemePhone.matches);
  var bar = document.querySelector('meta[name="theme-color"]'), scheme = document.querySelector('meta[name="color-scheme"]');
  if (light) document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  /* the bar: the page's own --jc-bg, by hand because the styles aren't read yet. A night event's page stays dark (tokens.css) */
  var night = /^(halloween|haq_al_laila|holiday_lights)$/.test(document.documentElement.getAttribute("data-look") || "");
  if (bar) bar.content = light && !night ? "#fbf7ef" : "#141210";
  if (scheme) scheme.content = light && !night ? "light" : "dark";   /* what the browser paints before the styles arrive */
  document.dispatchEvent(new Event("jc-theme"));                     /* for what a style can't change: a picture, a marked button */
}
function jcThemeSet(v){
  jcFromAppEnd(0);
  jcThemeKept = null;
  try { if (v === "phone") localStorage.removeItem("jc_theme"); else localStorage.setItem("jc_theme", v); } catch(e){ jcThemeKept = v; }
  jcThemeApply();
}

jcThemeApply();
if (jcThemePhone.addEventListener) jcThemePhone.addEventListener("change", jcThemeApply);
/* picked on another page: seen in an open tab, and when Back brings a page back as it was left */
window.addEventListener("storage", function(e){ if (e.key === "jc_theme" || e.key === null) jcThemeApply(); });
window.addEventListener("pageshow", function(e){ if (e.persisted) jcThemeApply(); });
