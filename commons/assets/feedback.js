/* FBR (docs/plans/FBR-contract.md): the one feedback form, shown two ways.
   - Inline in My Home → App → Ideas & Feedback: jcFeedbackInline(o) returns the markup, jcFeedbackWire() after it is drawn.
   - In a window from every other entry point: jcFeedbackOpen({ reason, page, topics, topic }) (also EVL's way in).
   One draft per page (jcFb): the text, the reason, the kind, the organizer answer and the contact choice survive closing
   and reopening the window and a language switch; a send clears them. Contact is off by default, per message;
   jcFb.contact is the value sent (FCB): none, email, whatsapp or both.
   Needs api.js; blocks.js (jcWaPhone); map.js for the window (jcKeySheet). Never builds markup from typed text. */

var JC_FB_REASONS = ["idea", "problem", "place_request", "event_request", "info_suggest", "cats_volunteer", "help_question", "other"];
/* the section whose admins see a reason (the server fixes the same: jc_private.feedback_area); none = the owner only */
var JC_FB_AREA = { place_request: "bookings", event_request: "events", info_suggest: "community", cats_volunteer: "cats" };
var jcFb = { reason: "idea", text: "", contact: "none", wa: "", topic: "", vol: null, topics: null, page: null,
             cfg: undefined, email: "", busy: false, msg: null };

function jcFbKey(k){ return typeof k === "string" && /^[a-z0-9_]{1,40}$/.test(k); }
/* the reasons offered: a reason whose section is off is not listed (config not read: only the one asked for) */
function jcFbReasons(){
  return JC_FB_REASONS.filter(function(r){
    var a = JC_FB_AREA[r];
    if (!a) return true;
    return jcFb.cfg ? jcModuleOn(jcFb.cfg, a) : r === jcFb.reason;
  });
}
function jcFbMsg(cls, text){
  jcFb.msg = text ? { cls: cls, text: text } : null;
  var m = el("fbMsg");
  if (!m) return;
  m.className = "msg" + (text ? " " + cls : ""); m.textContent = text || "";
  if (text && m.scrollIntoView) m.scrollIntoView({ block: "nearest" });
}
/* contact (FCB): Email and WhatsApp each on or off; "none" = neither */
function jcFbHas(way){ return jcFb.contact === way || jcFb.contact === "both"; }
function jcFbPick(way){
  var mail = jcFbHas("email"), wa = jcFbHas("whatsapp");
  if (way === "none") mail = wa = false;
  else if (way === "email") mail = !mail;
  else wa = !wa;
  jcFb.contact = mail && wa ? "both" : mail ? "email" : wa ? "whatsapp" : "none";
}
function jcFbErr(code){ jcFbMsg("err", jcErrTextFor("fbr_err_", code === "EMPTY" ? "FB_EMPTY" : code)); }

function jcFbInner(){
  var f = jcFb, ev = f.reason === "event_request", area = JC_FB_AREA[f.reason], off = f.busy ? " disabled" : "";
  var home = JC_ME && JC_ME.home ? jcHomeLabel(JC_ME.home) : "";
  var reasons = jcFbReasons();
  if (reasons.indexOf(f.reason) < 0) f.reason = "idea";
  var disc = (home ? jcFmt("fbr_disc_home", { h: home }) : jcT("fbr_disc_nohome")) + " " +
    jcT(area ? "fbr_who_" + area : "fbr_who_owner") + (area && f.contact !== "none" ? " " + jcT("fbr_who_contact") : "");
  return '<form class="panel" id="fbForm" novalidate>' +
    '<label>' + esc(jcT("fbr_reason")) + '<select id="fbReason"' + off + '>' + reasons.map(function(r){
      return '<option value="' + r + '"' + (r === f.reason ? ' selected' : '') + '>' + esc(jcT("fbr_reason_" + r)) + '</option>';
    }).join("") + '</select></label>' +
    /* an event request opened with the kinds (EVL): the kinds + Something Else, nothing picked unless asked */
    (ev && f.topics ? '<label>' + esc(jcT("fbr_topic")) + '<select id="fbTopic"' + off + '><option value="">' + esc(jcT("fbr_topic_pick")) + '</option>' +
      f.topics.concat([{ key: "other", label: jcT("fbr_topic_other") }]).map(function(t){
        return '<option value="' + esc(t.key) + '"' + (t.key === f.topic ? ' selected' : '') + '>' + esc(t.label) + '</option>';
      }).join("") + '</select></label>' : '') +
    (ev ? '<fieldset id="fbVol"><legend>' + esc(jcT("fbr_vol_q")) + '</legend>' +
      '<label class="check"><input type="radio" name="fbVol" value="yes"' + (f.vol === true ? ' checked' : '') + off + '> <span>' + esc(jcT("fbr_vol_yes")) + '</span></label>' +
      '<label class="check"><input type="radio" name="fbVol" value="no"' + (f.vol === false ? ' checked' : '') + off + '> <span>' + esc(jcT("fbr_vol_no")) + '</span></label>' +
      '<p class="help" id="fbVolFollow"' + (f.vol === true ? '' : ' hidden') + '>' + esc(jcT("fbr_vol_follow")) + '</p></fieldset>' : '') +
    '<textarea id="fbBody" rows="4" maxlength="1000" dir="auto" aria-label="' + esc(jcT("fb_title")) + '" placeholder="' +
      esc(jcT("fbr_ph_" + f.reason)) + '"' + off + '></textarea>' +
    '<fieldset id="fbContact"><legend>' + esc(jcT("fbr_ask_contact")) + '</legend>' +
      '<div class="opts" role="group" aria-label="' + esc(jcT("fbr_ask_contact")) + '" aria-describedby="fbContactHelp">' + ["none", "email", "whatsapp"].map(function(c){
        return '<button type="button" data-fbcontact="' + c + '" aria-pressed="' + (c === "none" ? f.contact === c : jcFbHas(c)) + '"' + off + '>' + esc(jcT("fbr_contact_" + c)) + '</button>';
      }).join("") + '</div>' +
      '<p class="help" id="fbContactHelp">' + esc(jcT("fbr_ask_contact_help")) + '</p>' +
      (jcFbHas("email") ? '<p class="help" id="fbEmailLine">' + esc(jcFmt("fbr_contact_email_line", { e: "\u2068" + (f.email || "") + "\u2069" })) + '</p>' : '') +
      (jcFbHas("whatsapp") ? '<label>' + esc(jcT("fbr_wa_label")) +
        '<input type="tel" id="fbWa" inputmode="tel" autocomplete="tel" maxlength="24" dir="ltr" placeholder="+971 50 123 4567"' + off + '></label>' +
        '<p class="help" id="fbWaHelp">' + esc(jcT("fbr_wa_help")) + '</p>' : '') +
    '</fieldset>' +
    '<p class="help" id="fbDisc">' + esc(disc) + '</p>' +
    '<p class="msg' + (f.msg ? " " + f.msg.cls : "") + '" id="fbMsg" role="alert">' + esc(f.msg ? f.msg.text : "") + '</p>' +
    '<button class="btn" type="submit" id="fbSend"' + off + '>' + esc(jcT("fb_send")) + '</button></form>';
}
function jcFeedbackFormHtml(){ return '<div id="fbBox">' + jcFbInner() + '</div>'; }

/* redraw the form in place (a choice that shows or hides a part), keeping focus on the control that was used */
function jcFbRedraw(focusSel){
  var box = el("fbBox");
  if (!box) return;
  box.innerHTML = jcFbInner();
  jcFeedbackWire();
  var n = focusSel && box.querySelector(focusSel);
  if (n) n.focus();
}

function jcFeedbackWire(){
  var form = el("fbForm");
  if (!form) return;
  var t = el("fbBody");
  t.value = jcFb.text;
  t.addEventListener("input", function(){ jcFb.text = t.value; });
  el("fbReason").addEventListener("change", function(){
    jcFb.reason = this.value;
    if (jcFb.reason !== "event_request") { jcFb.vol = null; jcFb.topic = ""; }
    jcFbMsg(null);
    jcFbRedraw("#fbReason");
  });
  if (el("fbTopic")) el("fbTopic").addEventListener("change", function(){ jcFb.topic = this.value; });
  Array.prototype.forEach.call(form.querySelectorAll('input[name="fbVol"]'), function(r){
    r.addEventListener("change", function(){
      jcFb.vol = r.value === "yes";
      el("fbVolFollow").hidden = jcFb.vol !== true;
    });
  });
  Array.prototype.forEach.call(form.querySelectorAll("[data-fbcontact]"), function(b){
    b.addEventListener("click", function(){
      var way = b.dataset.fbcontact;
      jcFbPick(way);
      jcFbRedraw(way === "whatsapp" && jcFbHas(way) ? "#fbWa" : '[data-fbcontact="' + way + '"]');
    });
  });
  if (el("fbWa")) { el("fbWa").value = jcFb.wa; el("fbWa").addEventListener("input", function(){ jcFb.wa = el("fbWa").value; }); }
  form.addEventListener("submit", function(e){ e.preventDefault(); jcFbSend(); });
}

/* checks in the order the form reads, then one call; nothing is sent while anything is missing */
function jcFbSend(){
  var f = jcFb;
  if (f.busy) return;
  var ev = f.reason === "event_request", body = f.text.trim();
  if (ev && f.topics && !f.topic) return jcFbErr("TOPIC_REQUIRED");
  if (ev && f.vol === null) return jcFbErr("VOLUNTEER_REQUIRED");
  if (!body) return jcFbErr("FB_EMPTY");
  if (ev && f.vol === true && f.contact === "none") return jcFbErr("CONTACT_REQUIRED");
  var wa = null;
  if (jcFbHas("whatsapp") && !(wa = jcWaPhone(f.wa))) return jcFbErr("BAD_PHONE");
  var args = { p_kind: f.reason, p_body: body, p_page: f.page, p_contact: f.contact === "none" ? null : f.contact };
  if (wa) args.p_whatsapp = wa;
  if (ev) { args.p_topic = f.topics ? f.topic : "other"; args.p_volunteer = f.vol; }   /* no kinds offered: Something Else */
  var sent = f.text;
  f.busy = true; f.msg = null;
  jcFbRedraw();
  rpc("jc_feedback_send_v2", args).then(function(){
    f.busy = false;
    if (f.text === sent) f.text = "";            /* keep anything typed while sending */
    f.topic = ""; f.vol = null; f.contact = "none"; f.wa = "";   /* the next message asks again */
    f.msg = { cls: "ok", text: jcT("fb_sent") };
    jcFbRedraw("#fbMsg");
    window.dispatchEvent(new Event("jc-feedback-settled"));   /* My Home: the draft changed, maybe with the form closed */
  }, function(err){
    f.busy = false;
    f.msg = { cls: "err", text: jcErrTextFor("fbr_err_", err.code === "EMPTY" ? "FB_EMPTY" : err.code) };
    jcFbRedraw("#fbSend");
    window.dispatchEvent(new Event("jc-feedback-settled"));
  });
}

/* My Home: the form inline. o: { cfg, page, email } */
function jcFeedbackInline(o){
  o = o || {};
  if (o.cfg !== undefined) jcFb.cfg = o.cfg;
  if (o.email) jcFb.email = o.email;
  jcFb.page = o.page || null;
  return jcFeedbackFormHtml();
}

/* signed in and a member (the Help pages don't ask on load), the account email and the community's sections */
function jcFbReady(){
  var who = JC_ME ? Promise.resolve({ status: "member", me: JC_ME }) : jcState();
  return who.then(function(s){
    if (!s || s.status !== "member") return s || { status: "signed_out" };
    var mail = jcFb.email ? null : jcDb.auth.getSession().then(function(r){
      var u = r && r.data && r.data.session && r.data.session.user;
      jcFb.email = (u && u.email) || "";
    }, function(){});
    var conf = jcFb.cfg !== undefined ? null : jcAnon("jc_config_get", { p_community: s.me.community }).then(function(c){
      jcFb.cfg = jcObj(c);
    }, function(){ jcFb.cfg = null; });
    return Promise.all([mail, conf]).then(function(){ return s; });
  });
}

function jcFbWin(){
  var d = el("fbWin");
  if (d) return d;
  document.body.insertAdjacentHTML("beforeend", jcKeySheetHtml("fbWin"));
  d = el("fbWin");
  /* closed: the draft stays in jcFb; the markup goes, so no second #fbForm is ever on the page */
  /* the close event comes a moment later: a window reopened meanwhile keeps its new form */
  d.addEventListener("close", function(){ if (d.open) return; d.innerHTML = ""; jcFb.msg = null; });
  return d;
}

/* the shared request interface (FBR contract): { reason, page, topics: [{key,label}], topic, cfg, text } */
function jcFeedbackOpen(o){
  o = o || {};
  var reason = JC_FB_REASONS.indexOf(o.reason) >= 0 ? o.reason : "idea";
  if (reason !== jcFb.reason && reason !== "event_request") { jcFb.vol = null; jcFb.topic = ""; }
  jcFb.reason = reason;
  jcFb.page = typeof o.page === "string" && o.page ? o.page.slice(0, 60) : null;
  jcFb.topics = reason === "event_request" && Array.isArray(o.topics)
    ? o.topics.filter(function(t){ return t && jcFbKey(t.key) && t.key !== "other" && typeof t.label === "string"; }) : null;
  if (jcFb.topics) {
    var keys = jcFb.topics.map(function(t){ return t.key; }).concat(["other"]);
    jcFb.topic = jcFbKey(o.topic) && keys.indexOf(o.topic) >= 0 ? o.topic : "";
  }
  if (o.cfg !== undefined && o.cfg !== null) jcFb.cfg = o.cfg;
  if (typeof o.text === "string" && !jcFb.text.trim()) jcFb.text = o.text;
  jcFb.msg = null;
  var d = jcFbWin();
  return jcFbReady().then(function(s){
    if (d.open) return;                                    /* a second tap while it was opening */
    if (s.status !== "member") {
      var here = JC_ROOT && location.pathname.indexOf(JC_ROOT.pathname) === 0 ? location.pathname.slice(JC_ROOT.pathname.length) : "";
      var url = JC_ROOT ? new URL((s.status === "not_member" ? "account/?view=join&next=" : "account/?next=") +
                                  encodeURIComponent(jcSafeNext("../" + here)), JC_ROOT).href : "../account/";
      jcKeySheet("fbWin", '<p class="help" id="fbSignInHelp">' + esc(jcT("fbr_signin_help")) + '</p>' +
        '<div class="row"><a class="btn" id="fbSignIn" href="' + esc(url) + '">' + esc(jcT("fbr_signin")) + '</a></div>', "fbr_signin_title");
      return;
    }
    jcKeySheet("fbWin", jcFeedbackFormHtml(), "fbr_window_title");
    jcFeedbackWire();
    el("fbBody").focus();
  }, function(e){
    jcKeySheet("fbWin", '<p class="msg err" role="alert">' + esc(jcErrText(e)) + '</p>', "fbr_window_title");
  });
}

/* Help: "Didn't Find Your Answer? Ask Us" at the foot of every Help page and on a search with no results.
   page: the Help section it was asked from ("help/bookings"), stored with the question. */
function jcFeedbackAskHtml(id){
  return '<div class="row fbask"><button class="btn ghost" type="button" id="' + id + '">' + esc(jcT("fbr_help_ask")) + '</button></div>';
}
function jcFeedbackAskWire(id, page){
  var b = el(id);
  if (b) b.addEventListener("click", function(){ jcFeedbackOpen({ reason: "help_question", page: page }); });
}
