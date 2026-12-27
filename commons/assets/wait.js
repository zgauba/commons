/* BLK (docs/plans/BLK-contract.md): what a page shows while it checks who is signed in and has drawn nothing yet.
   A page starts with jcPageState() instead of jcState(): "Loading…" after half a second, Try Again after 10 seconds, and
   a clear message when Commons can't be reached. Load after api.js. */
var JC_WAIT_SHOW = 500, JC_WAIT_SLOW = 10000;   /* the sign-in library itself keeps retrying for about 30 s */
var jcWait = null;                              /* the wait on screen: { box, kind, timers, watch } */

/* the server failed (5xx) or never answered (0): it says nothing about whether the sign-in is good */
function jcUnreachable(e){
  var s = e && e.status;
  return s === 0 || (s >= 500 && s <= 599);
}

/* the "couldn't load" box with Try Again: the wait's, and For You's on the Commons home */
function jcFailHtml(id, text, attrs){
  return '<div class="fyfail"' + (attrs || '') + '><p>' + esc(text) + '</p>' +
    '<button class="btn ghost" type="button" id="' + esc(id) + '">' + esc(jcT("hv2_fy_retry")) + '</button></div>';
}
function jcWaitDraw(kind){
  if (!jcWait) return;
  jcWait.kind = kind;
  jcWait.box.innerHTML = kind === "loading" ? '<p class="help">' + esc(jcT("blk_loading")) + '</p>'
    : jcFailHtml("waitRetry", jcT("blk_" + kind));
  jcOn("waitRetry", jcWaitRetry);
}
/* a reload, not a second ask: the sign-in library remembers a failed renewal for a while and would repeat it */
function jcWaitRetry(){
  if (JC_FIRST_PAGE) { try { sessionStorage.removeItem("jc_seen"); } catch(e){} }   /* the start page still counts as not opened */
  location.reload();
}
function jcWaitStop(){
  jcWait.timers.forEach(clearTimeout);
  if (jcWait.watch) jcWait.watch.disconnect();
}
/* the page has something to show */
function jcWaitDone(){
  if (!jcWait) return;
  jcWaitStop();
  jcWait.box.remove();
  jcWait = null;
}
function jcWaitStart(){
  var view = el("view"), box = document.createElement("div");
  box.id = "wait";
  box.className = "jcwait";
  box.setAttribute("role", "status");          /* there from the start, so what is written into it later is read out */
  var at = view || el("picker");               /* the Commons home has no #view: it calls jcWaitDone itself (setMode) */
  at.parentNode.insertBefore(box, at);
  jcWait = { box: box, kind: null, watch: null, timers: [
    setTimeout(function(){ jcWaitDraw("loading"); }, JC_WAIT_SHOW),
    setTimeout(function(){ jcWaitDraw("slow"); }, JC_WAIT_SLOW) ] };
  if (view) {
    jcWait.watch = new MutationObserver(function(){ if (view.firstChild) jcWaitDone(); });
    jcWait.watch.observe(view, { childList: true });
  }
}
new MutationObserver(function(){ if (jcWait && jcWait.kind) jcWaitDraw(jcWait.kind); })
  .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
/* signed out meanwhile (another tab, or a renewal refused at last): "still signed in" is no longer true */
jcDb.auth.onAuthStateChange(function(ev){
  if (ev === "SIGNED_OUT" && jcWait && jcWait.kind === "fail") location.reload();
});

/* jcState() for a page's start-up. Unreachable: the message shows and the page goes no further, unless keep is set
   (Account): then it stays above what the page draws next, and the error is passed on. */
function jcPageState(keep){
  jcWaitStart();
  return jcState().catch(function(e){
    if (!jcUnreachable(e)) { jcWaitDone(); throw e; }
    jcWaitStop();
    jcWaitDraw("fail");
    if (keep) throw e;
    return new Promise(function(){});
  });
}
