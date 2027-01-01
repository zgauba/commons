/* DIG-c1 (docs/plans/DIG-c1-contract.md): My Home → App → Email Digest, and DIG-c2: its box in sign-up's last
   step, Stay in the loop (digLoopHtml): the same state, calls and sentences. Loaded before home.js and uses its
   helpers (me, cfg, on, appGo). The server decides everything (jc_digest_get): whether the digest exists here, which sections
   this person may have, the state (off, waiting for the code, on, or paused: bounced, reported, address).
   dig.draft = the choice while Off, kept on this page until it is saved; once saved every change goes to the server at once.
   dig.ask = wait or limit, the two answers to Email Me a Code that jc_digest_get never repeats; shown until the next news.
   dig.turn = counts the actions, so a read that began before one and answers after it is dropped. dig.typed = the code being typed,
   kept when a screen is drawn again. dig.box = sign-up's box is ticked.
   dig.ending = the last Turn Off, which Later waits for. */
var DIG_PAUSED = ["bounced", "reported", "address"];
var dig = { st: null, loading: null, busy: false, draft: null, ask: null, turn: 0, looks: 0, timer: null, typed: "", box: false, ending: null };

function digShown(){ var s = dig.st; return !!(s && (s.available === true || (s.state && s.state !== "off"))); }
function digScreen(){ return current === "myhome" && mhTab === "app" ? appScreen : null; }
function digOpen(){ return digScreen() === "digest" || current === "loop"; }
/* read on each opening of the App list or this screen, so a code asked for earlier is still being waited for */
function digLoad(text){
  if (dig.loading === dig.turn || dig.busy) return;   /* one read at a time; one that began before an action doesn't count */
  var turn = dig.turn;
  dig.loading = turn; dig.looks = 0;
  rpc("jc_digest_get").then(function(st){ return st || {}; }, function(){ return null; }).then(function(st){
    if (dig.loading === turn) dig.loading = null;
    if (dig.busy || turn !== dig.turn) return;
    if (st) dig.ask = null;
    dig.st = st || dig.st || {};
    if (digScreen() === "digest" && !digShown()) return appGo(null);   /* no digest here: as an unknown link */
    digPaint(false, text); digLook();
  });
}
/* its row in the App list, right after Notifications (Zeeshan 2027-01-01); none while the digest is off for the community */
function digRowPaint(){
  var push = el("appPush"), row = el("appDigest");
  if (!push) return;
  if (!digShown()) { if (row) row.closest("li").remove(); return; }
  if (row) return;
  push.closest("li").insertAdjacentHTML("afterend", jcSetRowHtml("appDigest", jcT("dig_title"), jcT("dig_row_d")));
  on("appDigest", function(){ appGo("digest"); });
}
/* what is chosen now: the draft while Off, else what the server holds */
function digChoice(){
  var s = dig.st, secs = s.sections || [];
  if (s.state !== "off") return { how: s.how, lang: s.lang, off: secs.filter(function(x){ return !x.on; }).map(function(x){ return x.key; }) };
  if (!dig.draft) return { how: "weekly", lang: jcLang(), off: [] };
  return { how: dig.draft.how, lang: dig.draft.lang || jcLang(), off: dig.draft.off.filter(function(k){ return secs.some(function(x){ return x.key === k; }); }) };
}
function digMail(){ return "\u2068" + (dig.st.email || "") + "\u2069"; }
function digCode(){ return dig.ask || dig.st.code || null; }
/* the sentence for each answer about the code (the server's list: jc_digest_code_ask, jc_private.digest_code_state) */
var DIG_CODE = { sending: "dig_code_sending", sent: "dig_code_sent", wait: "dig_code_wait", limit: "dig_code_limit", blocked: "dig_code_blocked",
  failed: "dig_code_failed" };
function digCodeText(c){
  if (c.state !== "morning") return jcT(DIG_CODE[c.state] || "dig_code_failed");
  var today = jcDateOf(new Date().toISOString(), cfg);
  return c.date === today ? jcT("dig_code_today") : c.date === jcDateAdd(today, 1) || !jcIsDate(c.date) ? jcT("dig_code_tomorrow")
    : jcFmt("dig_code_day", { d: jcDayText(c.date) });
}
/* 0 = Sunday; 4 January 2026 was one */
function digDay(n){ return jcDayText("2026-01-0" + (4 + n), { weekday: "long", day: undefined, month: undefined }); }
function digOnText(s){
  if (s.queued) return jcT("dig_queued");
  var day = s.how === "weekly" && s.day >= 0 && s.day <= 6;
  return jcFmt(s.how === "daily" ? "dig_on_daily" : day ? "dig_on_weekly" : "dig_on_week", { e: digMail(), d: day ? digDay(s.day) : "" }) +
    (s.how === "weekly" ? " " + jcT("dig_on_next") : "");
}

function digPick(name, legend, list, now, pre){
  return '<fieldset><legend>' + esc(jcT(legend)) + '</legend><div class="opts">' + list.map(function(v){
    return '<button type="button" id="dig-' + name + '-' + v + '" data-dig="' + name + '" data-v="' + v + '" aria-pressed="' + (v === now) + '"' +
      (name === "lang" ? ' lang="' + v + '"' : '') + (dig.busy ? ' disabled' : '') + '>' + esc(jcT(pre + v)) + '</button>';
  }).join("") + '</div></fieldset>';
}
function digChoicesHtml(c){
  return digPick("how", "dig_how", ["daily", "weekly"], c.how, "dig_how_") + digPick("lang", "dig_lang", ["en", "ar"], c.lang, "dig_lang_") +
    '<fieldset><legend>' + esc(jcT("dig_in")) + '</legend><ul class="shellrows">' + (dig.st.sections || []).map(function(x){
      var yes = c.off.indexOf(x.key) < 0, name = jcT("dig_s_" + x.key);
      return '<li><div class="nm"><span>' + esc(name) + '</span></div><button type="button" class="sw" role="switch" id="dig-sec-' + esc(x.key) + '" data-dig="sec" data-v="' + esc(x.key) +
        '" aria-checked="' + yes + '" aria-label="' + esc(name) + '"' + (dig.busy ? ' disabled' : '') + '>' + esc(jcT(yes ? "wp_sw_on" : "wp_sw_off")) + '</button></li>';
    }).join("") + '</ul></fieldset>';
}
function digBtn(id, key, ghost){ return '<button class="btn' + (ghost ? ' ghost' : '') + '" type="button" id="' + id + '"' + (dig.busy ? ' disabled' : '') + '>' + esc(jcT(key)) + '</button>'; }
function digWhenHtml(){
  return '<ul class="helplist" id="digWhen">' + ["daily", "weekly", "hours", "none", "urgent"].map(function(k){ return '<li>' + esc(jcT("dig_when_" + k)) + '</li>'; }).join("") + '</ul>';
}
/* the code: what became of it, its box, and the button that asks for one */
function digAct(){
  var code = dig.st.state !== "off" && digCode(), box = !!code && ["sending", "sent", "wait", "limit"].indexOf(code.state) >= 0, act = "";
  if (code) act = '<p class="status' + (["blocked", "failed", "limit"].indexOf(code.state) >= 0 ? ' warn' : '') + '" id="digCodeSay">' + esc(digCodeText(code)) + '</p>';
  else if (DIG_PAUSED.indexOf(dig.st.state) < 0) act = '<p class="help" id="digCodeSay">' + esc(jcFmt("dig_code_why", { e: digMail() })) + '</p>';
  if (box) act += '<label>' + esc(jcT("dig_code_l")) + '<input type="text" id="digCode" inputmode="numeric" autocomplete="one-time-code" maxlength="20" dir="ltr"></label>' +
    digBtn("digOk", "dig_code_ok");
  return act + digBtn("digAsk", box ? "dig_code_new" : "dig_code_btn", box);
}
function digHtml(){
  var s = dig.st, body, p = function(cls, id, text){ return '<p class="' + cls + '" id="' + id + '">' + esc(text) + '</p>'; };
  if (!s) body = p("help", "digState", jcT("dig_loading"));
  else if (s.available !== true) body = p("help", "digState", jcT(s.state === "off" ? "dig_is_off" : "dig_gone"));
  else {
    var code = digCode(), paused = DIG_PAUSED.indexOf(s.state) >= 0;
    body = "";
    if (s.state === "on") body = p("status " + (s.queued ? "warn" : "ok"), "digState", digOnText(s));
    else {
      if (paused) body = p("status warn", "digState", jcFmt("dig_" + s.state, { e: digMail() }));
      else body = p("status", "digState", jcT("dig_intro")) + (code && s.state !== "off" ? "" : digWhenHtml());   /* a code was asked for: its box comes first */
    }
    /* Off: choose first, then the code. Waiting or paused: the code first, the choices under it */
    var act = s.state === "on" ? "" : digAct();
    body += s.state === "off" ? digChoicesHtml(digChoice()) + act : act + digChoicesHtml(digChoice());
  }
  return '<div class="section" id="digSec"><div class="panel">' + body + '<p class="msg" id="digMsg" role="alert"></p>' +
    (s && s.state && s.state !== "off" ? '<div class="row">' + digBtn("digOff", "dig_off", true) + '</div>' : '') + '</div></div>';
}
/* sign-up: nothing while the community has no digest. Not ticked, and nothing is asked or saved until Email Me a Code */
function digLoopHtml(){
  var s = dig.st;
  if (!s || s.available !== true) return '<div id="digSec" hidden></div>';
  var off = s.state === "off", on = s.state === "on", code = !off && digCode(), h = "";
  if (on) h = '<p class="status ' + (s.queued ? "warn" : "ok") + '" id="digState">' + esc(digOnText(s)) + '</p>';
  else if (!off) h = (DIG_PAUSED.indexOf(s.state) >= 0 ? '<p class="status warn" id="digState">' + esc(jcFmt("dig_" + s.state, { e: digMail() })) + '</p>' : "") + digAct();
  else if (dig.box) h = digWhenHtml() + digChoicesHtml(digChoice()) + digAct();
  return '<div class="section jcstack" id="digSec"><label class="check"><input type="checkbox" id="digBox" aria-describedby="digBoxHelp"' + (dig.box || !off ? ' checked' : '') +
    (dig.busy ? ' disabled' : '') + '> <span>' + esc(jcT("dig_loop_box")) + '</span></label><p class="help" id="digBoxHelp">' + esc(jcT("dig_intro")) + '</p>' + h +
    (dig.box || !off ? '<p class="help" id="digLater">' + esc(jcT(code && !on && ["blocked", "failed"].indexOf(code.state) < 0 ? "dig_loop_later" : "dig_loop_change")) + '</p>' : "") + '<p class="msg" id="digMsg" role="alert"></p></div>';
}
function digLoopPaint(){
  if (el("loopLater")) el("loopLater").textContent = jcT(dig.st && dig.st.available === true && dig.st.state === "on" ? "ahs_loop_continue" : "ahs_loop_later");
}
function digPaint(ok, text, focusSel){
  digRowPaint();
  var sec = el("digSec");
  if (!sec) return;
  var at = document.activeElement;
  if (!focusSel && at && at.id && sec.contains(at)) focusSel = "#" + at.id;
  sec.outerHTML = current === "loop" ? digLoopHtml() : digHtml();
  digWire();
  var m = text && el("digMsg");
  if (m) { m.className = "msg " + (ok ? "ok" : "err"); m.textContent = text; }
  else if (text && current === "loop") jcSay(ok ? "ok" : "err", text);   /* switched off meanwhile: the box is gone, the step says so */
  var f = focusSel && (document.querySelector(focusSel) || el("digState"));
  if (f) { if (f.id === "digState") f.tabIndex = -1; f.focus(); }
}
/* while the code is on its way: look every 3 seconds, for 3 minutes at most, only while the screen is open */
function digLook(){
  clearTimeout(dig.timer);
  var c = dig.st && dig.st.state !== "off" && dig.st.code;
  if (!c || c.state !== "sending" || !digOpen() || dig.looks >= 60) return;
  dig.timer = setTimeout(function(){
    dig.looks++;
    if (dig.busy || !digOpen()) return digLook();
    var turn = dig.turn;
    rpc("jc_digest_get").then(function(st){
      if (dig.busy || turn !== dig.turn || !st) return;
      dig.st = st;
      if ((st.code || {}).state !== c.state) { dig.ask = null; digPaint(); }
    }, function(){}).then(function(){ digLook(); });
  }, 3000);
}

/* one call at a time: every button waits, then the screen is drawn from the answer. fail(e) = that action's own sentence, or "" */
function digDo(call, done, fail, focusSel){
  if (dig.busy) return;
  dig.busy = true; dig.turn++; clearTimeout(dig.timer);
  Array.prototype.forEach.call(document.querySelectorAll("#digSec button, #digBox"), function(b){ b.disabled = true; });
  call().then(function(r){
    dig.busy = false;
    done(r);
  }, function(e){
    dig.busy = false;
    var gone = e && e.code === "DIGEST_OFF", text = gone ? jcT("dig_is_off") : (fail && fail(e)) || jcErrText(e);
    digPaint(false, text, focusSel);
    if (gone) digLoad(text);             /* turned off meanwhile, for the community or on another device */
  }).then(function(){ digLook(); });
}
function digSave(c){
  var known = (dig.st.sections || []).map(function(x){ return x.key; });
  return rpc("jc_digest_save", { p_how: c.how, p_lang: c.lang, p_unticked: c.off, p_known: known });
}
function digSet(name, v){
  if (dig.busy) return;
  var c = digChoice(), n = { how: c.how, lang: c.lang, off: c.off.slice() }, sel = "#dig-" + name + "-" + v, isOff = dig.st.state === "off";
  if (name === "sec") {
    var i = n.off.indexOf(v);
    if (i >= 0) n.off.splice(i, 1); else n.off.push(v);
    if (n.off.length >= (dig.st.sections || []).length) return digPaint(false, jcT(isOff ? "dig_last_new" : "dig_last"), sel);
  } else if (n[name] === v) return;
  else n[name] = v;
  if (isOff) {
    if (name !== "lang") n.lang = dig.draft && dig.draft.lang;   /* the app's language, until one is chosen here */
    dig.draft = n;
    return digPaint(true, "", sel);
  }
  digDo(function(){ return digSave(n); }, function(st){ dig.st = st; digPaint(true, jcT("wp_saved"), sel); }, null, sel);
}
function digAsk(){
  digDo(function(){
    /* Off: the choice is saved first; it stays on the screen if that fails */
    return (dig.st.state === "off" ? digSave(digChoice()).then(function(st){ dig.st = st; dig.draft = null; }) : Promise.resolve())
      .then(function(){ return rpc("jc_digest_code_ask"); });
  }, function(r){
    dig.looks = 0;
    if (r.state === "wait" || r.state === "limit") dig.ask = r; else { dig.st.code = r; dig.ask = null; dig.typed = ""; }
    digPaint(true, "", el("digCode") || ["sending", "sent"].indexOf(r.state) >= 0 ? "#digCode, #digAsk" : "#digAsk");
  }, null, "#digAsk");
}
function digConfirm(){
  /* spaces out; Arabic and Persian digits as ordinary ones */
  var code = el("digCode").value.replace(/[^0-9\u0660-\u0669\u06f0-\u06f9]/g, "").replace(/[^0-9]/g, function(d){ return String(d.charCodeAt(0) & 15); });
  if (code.length !== 6) return digPaint(false, jcT("dig_code_none"), "#digCode");
  digDo(function(){ return rpc("jc_digest_confirm", { p_code: code }); }, function(st){
    dig.st = st; dig.ask = null;
    dig.typed = "";
    digPaint(true, jcT("dig_on_ok"), "#digState");
  }, function(e){
    var left = e && e.detail && e.detail.left;
    return e && (e.code === "CODE_OVER" || (e.code === "BAD_CODE" && !(left > 0))) ? jcT("dig_code_over")
      : e && e.code === "BAD_CODE" ? (left === 1 ? jcT("dig_code_bad_1") : jcFmt("dig_code_bad_n", { n: left })) : "";
  }, "#digCode");
}
function digWire(){
  on("digAsk", digAsk);
  on("digOk", digConfirm);
  if (current === "loop") digLoopPaint();
  if (el("digBox")) el("digBox").addEventListener("change", function(){
    if (dig.st.state !== "off") return digTurnOff("#digBox");
    dig.box = el("digBox").checked;
    digPaint(true, "", "#digBox");
  });
  on("digOff", function(){ digTurnOff("#digOff"); });
  if (el("digCode")) {
    el("digCode").value = dig.typed;   /* set here, not in the HTML: the cursor then stands after it */
    el("digCode").addEventListener("input", function(){ dig.typed = el("digCode").value; });
    el("digCode").addEventListener("keydown", function(e){ if (e.key === "Enter") { e.preventDefault(); digConfirm(); } });
  }
  Array.prototype.forEach.call(document.querySelectorAll("#digSec [data-dig]"), function(b){
    b.addEventListener("click", function(){ digSet(b.dataset.dig, b.dataset.v); });
  });
}
function digTurnOff(focusSel){
  digDo(function(){ return (dig.ending = rpc("jc_digest_off")); }, function(st){
    dig.st = st; dig.ask = null; dig.draft = null; dig.typed = ""; dig.box = false;
    digPaint(true, jcT("dig_off_ok"), current === "loop" ? "#digBox" : "#digState");
  }, null, focusSel);
}
