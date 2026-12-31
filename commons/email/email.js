/* /email/ (DIG-b2, docs/plans/DIG-b2-contract.md): what the links under the digest open. Opening it calls nothing, not even
   the visit count: mail programs open links by themselves. Only a press does.
   The address ends in #<reader's code>-<stop|weekly|lang>-<en|ar>-<daily|weekly>, built by jc-email-send/digest.ts.
   The code stays after the "#", so no server sees it; it is sent only in the body of a press and kept nowhere. */
var LINK = /^#([0-9a-f]{32})-(stop|weekly|lang)-(en|ar)-(daily|weekly)$/;
var WAIT_MS = 15000;
var link, pageLang, state;                  /* state: ask, busy, failed, dead, or done_… */
var appLang = jcLang;

/* this page speaks the email's language and must not change the app's: every shared piece asks here, nothing is stored */
jcLang = function(){ return pageLang || appLang(); };

function word(k){ return JC_EMAIL[jcLang() === "ar" ? "ar" : "en"][k]; }

/* what can be pressed, the tapped link's own first */
function choices(){
  var other = link.lang === "ar" ? "en" : "ar";
  var all = link.how === "daily" ? ["stop", "weekly", other] : ["stop", other];
  var first = link.what === "lang" ? other : link.what;
  return all.indexOf(first) < 0 ? all : [first].concat(all.filter(function(a){ return a !== first; }));
}
function button(a, i){
  var to = JC_EMAIL.to[a];
  return '<button type="button" class="btn wide' + (i ? " ghost" : "") + '" data-do="' + a + '"' + (to ? ' lang="' + a + '"' : "") + ">" + esc(to || word(a)) + "</button>";
}
function buttons(){ return Array.prototype.slice.call(document.querySelectorAll("#view [data-do]")); }

function render(){
  var ar = jcLang() === "ar", b = el("langBtn"), line, body = "";
  document.documentElement.setAttribute("lang", ar ? "ar" : "en");
  document.documentElement.setAttribute("dir", ar ? "rtl" : "ltr");
  document.title = word("title") + " — " + jcT("platform_brand");
  b.textContent = jcT("toggle_label");
  b.setAttribute("lang", ar ? "en" : "ar");
  b.setAttribute("aria-label", jcT("lang_switch_name"));
  jcLockup(null, null);
  jcFooter("../");
  if (state === "dead") {
    line = '<p id="emDead">' + esc(word("dead")).replace("hello@commons.ae", '<a href="mailto:hello@commons.ae">hello@commons.ae</a>') + "</p>";
  } else if (/^done_/.test(state)) {
    line = '<p class="msg ok" id="emDone" tabindex="-1">' + esc(word(state)) + "</p>";
  } else {
    var c = choices();
    line = '<p id="emAsk">' + esc(word("ask_" + c[0])) + "</p>";
    body = (state === "failed" ? '<p class="msg err" id="emFailed">' + esc(word("failed")) + "</p>" : "") + c.map(button).join("");
  }
  /* nothing left to press: the way on */
  if (!body) body = '<a class="btn ghost wide" id="emHome" href="../">' + esc(jcT("ahs_back_home")) + "</a>";
  el("view").innerHTML = jcPlaceHtml({ iconHtml: JC_RING, headHtml: "<h1>" + esc(word("title")) + "</h1>", lineHtml: line, bodyHtml: body });
  buttons().forEach(function(x){ x.disabled = state === "busy"; });
}

function openLink(){
  var m = LINK.exec(location.hash);
  link = m && { code: m[1], what: m[2], lang: m[3], how: m[4] };
  var was = !link && history.state && history.state.emailDone;      /* a reload after a press: the same result again */
  if (!was || !/^(stop|weekly|en|ar)$/.test(was.action)) was = null;
  pageLang = link ? link.lang : was ? (was.lang === "ar" ? "ar" : "en") : "";
  state = link ? "ask" : was ? "done_" + was.action : "dead";
  render();
}

/* → true: done. false: the link no longer works. Anything else is thrown */
function send(code, action){
  var stop = new AbortController(), t = setTimeout(function(){ stop.abort(); }, WAIT_MS);
  return fetch(JC_URL + "/functions/v1/jc-email-link", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code, action: action }),
    credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", signal: stop.signal
  }).then(function(r){
    if (!r.ok) throw new Error("status");
    return r.json();
  }).then(function(d){
    if (!d || typeof d.ok !== "boolean") throw new Error("answer");
    return d.ok;
  }).finally(function(){ clearTimeout(t); });
}

el("view").addEventListener("click", function(e){
  var b = e.target.closest("[data-do]"), mine = link;
  if (!b || state === "busy") return;
  var action = b.getAttribute("data-do");
  state = "busy";
  el("view").setAttribute("data-no-autoreload", "");         /* update.js: from here on a reload would lose the answer */
  buttons().forEach(function(x){ x.disabled = true; });
  send(link.code, action).then(function(ok){
    if (mine !== link) return;                               /* another link was opened in this tab meanwhile */
    state = ok ? "done_" + action : "dead";
    if (ok && JC_EMAIL.to[action]) pageLang = action;
    /* used: out of the address bar. Not sooner: a reload before the press must work. What was done stays with this one
       entry in the tab's history, without the code */
    history.replaceState(ok ? { emailDone: { action: action, lang: jcLang() } } : null, "", location.pathname);
    render();
    if (ok) el("emDone").focus();
  }, function(){
    if (mine !== link) return;
    state = "failed";
    render();
    document.querySelector('[data-do="' + action + '"]').focus();
  });
});
el("langBtn").addEventListener("click", function(){
  pageLang = jcLang() === "ar" ? "en" : "ar";
  render();
});
window.addEventListener("hashchange", openLink);
openLink();
