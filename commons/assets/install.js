/* AHS (docs/plans/AHS-contract.md): "Add to Home Screen" steps for this phone, one copy for the install page
   (/help/install/), the sign-up "Stay in the loop" step and My Home's Notifications section.
   Needs strings (strings/ahs.js), api.js (esc, jcStandalone) and push.js (jcPushIos).
   WhatsApp's own browser is not detected (it reports itself as Safari / Chrome): the "Opened from WhatsApp?" line
   always shows instead. */

/* Chrome's install offer (beforeinstallprompt: manifest + engagement; it may never come). Kept so our own Install
   button can open it; the ⋮ menu steps always show beside the button, never instead of it. */
var jcInstallEvt = null, jcInstallSeen = [];
window.addEventListener("beforeinstallprompt", function(e){
  e.preventDefault();
  jcInstallEvt = e;
  jcInstallSeen.forEach(function(fn){ try { fn(); } catch (x) {} });
});
window.addEventListener("appinstalled", function(){ jcInstallEvt = null; jcInstallSeen.forEach(function(fn){ try { fn(); } catch (x) {} }); });
/* fn runs when Chrome offers install (or it is done): the page redraws its steps */
function jcInstallOnChange(fn){ jcInstallSeen.push(fn); }

/* this phone: "app" (opened from the Home Screen) · "iphone" · "samsung" · "android" (Chrome) · "android_other" ·
   "desktop". iPad counts as iPhone (same Share steps; jcPushIos already treats a touch Mac as an iPad). */
function jcInstallPlatform(){
  if (jcStandalone()) return "app";
  if (jcPushIos()) return "iphone";
  var ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) {
    if (/SamsungBrowser/i.test(ua)) return "samsung";
    /* Chrome itself, not a WebView (; wv)) or a browser that wraps Chrome's engine under its own name */
    if (/Chrome\//.test(ua) && !/; wv\)|EdgA|OPR\/|Firefox|YaBrowser|UCBrowser|MiuiBrowser|HuaweiBrowser/i.test(ua)) return "android";
    return "android_other";
  }
  return "desktop";
}
function jcInstallBold(k){ return esc(jcT(k)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }
/* "Opened from WhatsApp? …" for this phone ("" where WhatsApp's browser can't be the one reading) */
function jcInstallWa(p){
  if (p === "iphone") return jcT("ahs_wa_ios");
  if (p === "android" || p === "samsung" || p === "android_other") return jcT("ahs_wa_android");
  return "";
}
function jcInstallWaHtml(p){ var t = jcInstallWa(p); return t ? '<p class="help ahswa">' + esc(t) + '</p>' : ''; }

/* The steps. o.turnOn: add the "Turn On Notifications" line where the button isn't on the same screen (install page).
   iPhone: always the three numbered steps (Turn On only at step 3, and never as a button here). */
function jcInstallStepsHtml(p, o){
  o = o || {};
  if (p === "iphone") {
    return '<ol class="helplist ahssteps" data-p="iphone">' + [1, 2, 3].map(function(n){
      return '<li data-step="' + n + '"><span class="ahsn">' + esc(jcT("ahs_step" + n)) + '</span> ' + jcInstallBold("ahs_ios_" + n) + '</li>';
    }).join("") + '</ol>';
  }
  var lines = [];
  if (p === "app") lines.push(esc(jcT("ahs_app")));
  if (p === "android") lines.push(jcInstallBold("ahs_chrome"));
  if (p === "samsung") lines.push(jcInstallBold("ahs_samsung"));
  if (p === "android_other") lines.push(jcInstallBold("ahs_android_other"));
  if (p === "desktop") lines.push(jcInstallBold("ahs_desktop"));
  if (o.turnOn && p !== "android_other") lines.push(jcInstallBold(p === "app" ? "ahs_ios_3" : "ahs_turn_on_here"));
  var btn = (p === "android" || p === "desktop") && jcInstallEvt
    ? '<div class="row"><button class="btn' + (o.ghost ? ' ghost' : '') + '" type="button" id="ahsInstall">' + esc(jcT("ahs_install_btn")) + '</button></div>' : '';
  return btn + '<ul class="helplist ahssteps" data-p="' + esc(p) + '">' + lines.map(function(l){ return '<li>' + l + '</li>'; }).join("") + '</ul>';
}
/* after innerHTML: the Install button opens Chrome's own prompt (once; Chrome then forgets the offer) */
function jcInstallWire(){
  var b = el("ahsInstall");
  if (!b || !jcInstallEvt) return;
  b.addEventListener("click", function(){
    var e = jcInstallEvt;
    if (!e) return;
    jcInstallEvt = null;
    b.disabled = true;
    Promise.resolve(e.prompt()).catch(function(){}).then(function(){
      jcInstallSeen.forEach(function(fn){ try { fn(); } catch (x) {} });
    });
  });
}
/* the link to the install page, from any page (root = the path to commons/) */
function jcInstallLinkHtml(root){
  return '<p class="help ahslink"><a href="' + esc(root) + 'help/install/">' + esc(jcT("ahs_see_steps")) + '</a></p>';
}
