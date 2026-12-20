/* Account page: sign in · join (code → account → jc_join) · forgot · recover.
   UC-A1–A3. The join code is asked FIRST and held in memory only (never stored);
   jc_join checks it server-side after the account exists. A wrong code leaves a
   signed-in, not-yet-member account — retrying with the same account works (T3),
   and never-joined accounts are purged after 30 days (T4c). */

/* From api.js's pre-client capture — the client may already have cleared the URL.
   PKCE: a reset link returns as ?code=…; the client exchanges it only if this
   browser requested the reset, then announces PASSWORD_RECOVERY. */
var HAS_CODE = /[?&]code=/.test(JC_URL_SEARCH);
var LINK_ERROR = /error_code=/.test(JC_URL_HASH + JC_URL_SEARCH);
var RECOVERING = false;
var params = new URLSearchParams(location.search);
var NEXT = jcSafeNext(params.get("next"));

var joinCode = "";      /* code step → account step; memory only */
var joinName = "";      /* the name typed on the account step (required, SN-2) → saved after jc_join; memory only */
var signinEmail = "";   /* sign-up → Sign In hand-off (email taken / confirm first); memory only, used once */
var handedEmail = "";   /* the email that hand-off was for: a different one signing in drops the typed name (shared phone) */
var state = null;       /* last jcState() */
var joinAgreed = false; /* CNS: the join box was ticked on this page visit (memory only); the record is made before jc_join */
var justJoined = false; /* AHS: this page's own jc_join just worked → "Stay in the loop" once, then on; memory only */
var loop = { st: null, on: false, busy: false, unknown: false };   /* AHS: this device's jc_push_status; Turned on here */

/* Supabase Auth errors → our codes (err_* strings). Codes first, messages as a
   fallback for servers that predate error codes. */
function authCode(err){
  if (!err) return "UNKNOWN";
  var c = err.code || "", m = String(err.message || "");
  /* before the /password should be/ fallback: GoTrue's same_password message
     ("New password should be different…") would otherwise read as WEAK_PASSWORD */
  if (c === "same_password") return "SAME_PASSWORD";
  if (c === "session_not_found" || err.name === "AuthSessionMissingError") return "LINK_EXPIRED";
  if (c === "user_already_exists" || c === "email_exists" || /already registered/i.test(m)) return "EMAIL_TAKEN";
  if (c === "invalid_credentials" || /invalid login/i.test(m)) return "BAD_LOGIN";
  if (c === "weak_password" || /password should be/i.test(m)) return "WEAK_PASSWORD";
  if (c === "email_address_invalid" || /invalid.*email|email.*invalid/i.test(m)) return "BAD_EMAIL";
  if (c === "over_request_rate_limit" || c === "over_email_send_rate_limit" || err.status === 429) return "AUTH_LIMIT";
  if (c === "email_not_confirmed") return "EMAIL_CONFIRM_REQUIRED";
  if (err.name === "AuthRetryableFetchError" || err.status === 0 || /fetch/i.test(m)) return "NETWORK";
  return "UNKNOWN";
}

function field(id, labelKey, type, autocomplete){
  return '<label>' + esc(jcT(labelKey)) +
    '<input id="' + id + '" type="' + type + '" autocomplete="' + autocomplete + '" required></label>';
}
/* page helpers: the shared copies in assets/api.js (structural audit SA-1) */
var msgBox = jcMsgBox, showErr = jcShowErr, showOk = jcShowOk, busy = jcBusy, on = jcOn;
function linkBtn(id, key){ return '<button type="button" id="' + id + '">' + esc(jcT(key)) + '</button>'; }
function onSubmit(fn){ el("form").addEventListener("submit", function(ev){ ev.preventDefault(); fn(); }); }

/* ---------- views ---------- */
var VIEWS = {
  signin: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("acct_signin_title")) + '</h1>' +
      '<form class="panel" id="form" novalidate>' +
        field("email", "acct_email", "email", "email") +
        field("password", "acct_password", "password", "current-password") +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("acct_signin_btn")) + '</button>' +
      '</form>' +
      '<div class="links">' + linkBtn("toForgot", "acct_forgot") + linkBtn("toJoin", "acct_join_prompt") + '</div>';
    if (signinEmail) { el("email").value = handedEmail = signinEmail; signinEmail = ""; }
    on("toForgot", function(){ show("forgot"); });
    on("toJoin", function(){ show("code"); });
    onSubmit(doSignIn);
  },

  code: function(){
    var signedIn = state && state.status === "not_member";
    el("view").innerHTML =
      '<h1>' + esc(jcT("join_title")) + '</h1>' +
      (signedIn ? '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(state.email) + '</b></p>' : '') +
      /* ?community= override (e2e smoke test): never let it be silent */
      (jcCommunity() !== "jubail" ? '<p class="who">' + esc(jcT("join_community")) + ' <b>' + esc(jcCommunity()) + '</b></p>' : '') +
      '<form class="panel" id="form" novalidate>' +
        '<label>' + esc(jcT("join_code_label")) +
          '<input id="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>' +
        '<p class="help">' + esc(jcT("join_code_help")) + '</p>' +
        /* CNS: signed in but not a member yet joins from here, so the required box is here too */
        (signedIn ? jcConsentBoxHtml("join", "../", joinAgreed) : '') +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("join_continue")) + '</button>' +
      '</form>' +
      '<div class="links">' +
        (signedIn ? linkBtn("signOut", "acct_sign_out_link") : linkBtn("toSignin", "acct_have_account")) +
      '</div>';
    el("code").value = joinCode;
    on("toSignin", function(){ joinCode = ""; show("signin"); });   /* plain Sign In: the join is dropped (LV2 code review M1) */
    on("signOut", doSignOut);
    if (signedIn) el("cnsJoin").addEventListener("change", function(){ joinAgreed = this.checked; });
    onSubmit(function(){
      joinCode = el("code").value.trim();
      if (!joinCode) return showErr("CODE_MISSING");
      if (signedIn && !joinAgreed) return showErr("CNS_JOIN_REQUIRED");
      if (signedIn) return doJoin("go");
      show("account");
    });
  },

  account: function(){
    if (!joinCode) return show("code");
    el("view").innerHTML =
      '<h1>' + esc(jcT("join_account_title")) + '</h1>' +
      '<form class="panel" id="form" novalidate>' +
        field("email", "acct_email", "email", "email") +
        field("password", "acct_password_new", "password", "new-password") +
        /* SN-2 (Zee 2026-12-09): the name is required, asked here; why and who sees it is said right under it */
        '<label>' + esc(jcT("mh_name")) +
          '<input id="dname" type="text" maxlength="40" autocomplete="nickname" dir="auto" required></label>' +
        '<p class="help" id="dnameHelp">' + esc(jcT("join_name_help")) + '</p>' +
        msgBox() +
        /* EMAIL_TAKEN: the way to Sign In, right under the message that says to (C1) */
        '<div class="row" id="takenRow" hidden><button class="btn ghost" type="button" id="toSigninTaken">' +
          esc(jcT("acct_signin_btn")) + '</button></div>' +
        /* CNS (ROADMAP R8 Legal pack): the required box; recorded with its version right before jc_join (doJoin) */
        jcConsentBoxHtml("join", "../", joinAgreed) +
        '<button class="btn" id="go" type="submit">' + esc(jcT("join_create_btn")) + '</button>' +
      '</form>' +
      '<div class="links">' + linkBtn("back", "acct_back") + '</div>';
    el("dname").value = joinName;
    el("cnsJoin").addEventListener("change", function(){ joinAgreed = this.checked; });
    on("back", function(){ joinName = el("dname").value; show("code"); });
    on("toSigninTaken", function(){ joinName = el("dname").value; signinEmail = val("email"); show("signin"); });
    onSubmit(doSignUp);
  },

  /* SN-2: a member who still owes a name (new sign-up whose save failed, joined while signed in, or an admin cleared
     it). Same panel as the account step; saving clears the server's mark, then on to where they were going. */
  name: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("name_title")) + '</h1>' +
      '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(state.email) + '</b></p>' +
      '<form class="panel" id="form" novalidate>' +
        '<label>' + esc(jcT("mh_name")) +
          '<input id="dname" type="text" maxlength="40" autocomplete="nickname" dir="auto" required></label>' +
        '<p class="help" id="dnameHelp">' + esc(jcT("join_name_help")) + '</p>' +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("name_save")) + '</button>' +
      '</form>' +
      '<div class="links">' + linkBtn("signOut", "acct_sign_out_link") + '</div>';
    on("signOut", doSignOut);
    onSubmit(doSaveName);
  },

  forgot: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("forgot_title")) + '</h1>' +
      /* R3a: the app saved to the Home Screen can't finish a reset — the emailed link opens in the
         browser, which doesn't hold this app's PKCE verifier (R3 premortem 6a) */
      (jcStandalone() ? '<p class="sub" id="standaloneNote">' + esc(jcT("forgot_standalone")) + '</p>' : '') +
      '<form class="panel" id="form" novalidate>' +
        field("email", "acct_email", "email", "email") +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("forgot_btn")) + '</button>' +
      '</form>' +
      '<div class="links">' + linkBtn("toSignin", "acct_back") + '</div>';
    on("toSignin", function(){ show("signin"); });
    onSubmit(doForgot);
  },

  recover: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("recover_title")) + '</h1>' +
      '<form class="panel" id="form" novalidate>' +
        field("password", "acct_password_new", "password", "new-password") +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("recover_btn")) + '</button>' +
      '</form>' +
      '<div class="links">' + linkBtn("toForgot", "recover_new_link") + '</div>';
    on("toForgot", function(){ show("forgot"); });
    onSubmit(doRecover);
  },

  /* LV2: signed in as a member of another community while joining this one (an email already in A, used to join B).
     Said plainly, with A's name, instead of a silent jump into A's hub or a bare ALREADY_MEMBER_ELSEWHERE. */
  elsewhere: function(){
    var c = elsewhereName();
    el("view").innerHTML =
      '<h1>' + esc(jcT("join_title")) + '</h1>' +
      '<div class="panel elsewhere">' +
        '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(state.email) + '</b></p>' +
        '<p class="emsg" id="elsewhereMsg" dir="auto">' + esc(jcFmt("elsewhere_msg", { c: c })) + '</p>' +
        '<p class="help">' + esc(jcT("elsewhere_sub")) + '</p>' +
        '<a class="btn" id="goHome" href="../">' + esc(jcFmt("elsewhere_go", { c: c })) + '</a>' +
        '<a class="btn ghost danger" id="toDelete" href="../home/?tab=account">' + esc(jcFmt("elsewhere_delete", { c: c })) + '</a>' +
        '<button class="btn ghost" type="button" id="otherEmail">' + esc(jcT("elsewhere_other")) + '</button>' +
      '</div>';
    /* leaving for A: this phone now remembers A, so new tabs and the saved app open A */
    ["goHome", "toDelete"].forEach(function(id){ on(id, function(){ jcCommunityRemember(state.me.community); }); });
    on("otherEmail", doSignOut);
  },

  /* AHS (docs/plans/AHS-contract.md row 4): optional, once, right after the account is made and joined, before the
     home claim. Why first; then by phone: iPhone in Safari → the Add to Home Screen steps (no Turn On: it can't work
     there); iPhone app, Android, desktop → Turn On (+ install steps, recommended); another Android browser or no push →
     open in Chrome / Safari first; blocked → where to fix it. Always Later. No email yet (waits for the daily digest). */
  loop: function(){
    var dev = jcPushState(), p = jcInstallPlatform(), body, foot;
    var recommended = function(){
      return (p === "app" ? "" : '<p class="help">' + esc(jcT("ahs_recommended")) + '</p>' + jcInstallStepsHtml(p, { ghost: true })) +
        jcInstallWaHtml(p) + (p === "app" ? "" : jcInstallLinkHtml("../"));
    };
    if (loop.on) {
      body = '<p class="status ok" id="loopState">' + esc(jcT("ahs_loop_on_ok")) + '</p>';
      foot = '<a class="btn" id="loopNext" href="' + esc(NEXT) + '">' + esc(jcT("ahs_loop_continue")) + '</a>';
    } else {
      foot = '<a class="btn ghost" id="loopLater" href="' + esc(NEXT) + '">' + esc(jcT("ahs_loop_later")) + '</a>';
      if (dev === "ios") body = jcInstallStepsHtml("iphone") + jcInstallWaHtml("iphone") + jcInstallLinkHtml("../");
      else if (dev === "unsupported" || p === "android_other")
        body = '<p class="help" id="loopState">' + esc(jcT("ahs_loop_unsupported")) + '</p>' + jcInstallWaHtml(p) + jcInstallLinkHtml("../");
      else if (dev === "denied")
        body = '<p class="status warn" id="loopState">' + esc(jcT(jcPushIos() ? "wp_denied_ios" : "wp_denied")) + '</p>' + recommended();
      /* the status or config read failed: still the step, minus Turn On (no key known to turn on with) */
      else if (loop.unknown) body = recommended();
      else body = '<button class="btn" type="button" id="loopOn">' + esc(jcT("wp_turn_on")) + '</button>' + recommended();
    }
    el("view").innerHTML =
      '<h1>' + esc(jcT("ahs_loop_title")) + '</h1>' +
      '<p class="sub">' + esc(jcT("ahs_loop_lede")) + '</p>' +
      '<div class="panel jcstack" id="loop">' +
        '<p class="help" id="loopWhy">' + esc(jcT("ahs_why")) + '</p>' + body + msgBox() + foot +
      '</div>';
    jcInstallWire();
    on("loopOn", doLoopOn);
    if (!loop.watch) { loop.watch = true; jcInstallOnChange(function(){ if (current === "loop" && !loop.busy) show("loop"); }); }
  },

  member: function(){
    var home = state.me && state.me.home;
    el("view").innerHTML =
      '<div class="panel">' +
        '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(state.email) + '</b></p>' +
        (home ? '' : '<p class="help">' + esc(jcT("acct_no_home")) + '</p>') +
        '<a class="btn" href="' + esc(NEXT) + '">' + esc(jcT("acct_continue")) + '</a>' +
        '<button class="btn ghost" type="button" id="signOut">' + esc(jcT("acct_sign_out")) + '</button>' +
      '</div>';
    on("signOut", doSignOut);
  }
};

var current = "signin";
/* "?" help per step (D): sign-in, joining (code + account), password reset (forgot + new password), Stay in the loop,
   and the other steps (already a member, signed in elsewhere) → sign-in */
var HELP = { signin: "signin", code: "join", account: "join", name: "join", forgot: "reset", recover: "reset",
  loop: "loop", elsewhere: "signin", member: "signin" };   /* every step has the ? (Zeeshan 2026-12-20) */
function show(name){
  current = name; VIEWS[name]();
  paint();
  jcHelp(HELP[name] || null);
  /* the first empty field (Sign In with the email handed over → the password) */
  var f = Array.prototype.filter.call(document.querySelectorAll("#view input"), function(i){ return !i.value; })[0] ||
          document.querySelector("#view input");
  if (f) f.focus();
}

/* ---------- actions ---------- */
function val(id){ return el(id).value.trim(); }

function afterAuth(){
  return jcState().then(function(s){
    state = s;
    if (s.status === "member" && joinCode && elsewhere(s)) { joinCode = ""; show("elsewhere"); return; }
    if (s.status === "member") {
      joinCode = "";
      if (needsName(s)) { show("name"); return; }
      jcCommunityRemember(s.me && s.me.community);   /* LV2: signed in = their own community, on this phone from now on */
      if (justJoined) return loopOrNext();
      location.href = NEXT;
      return;
    }
    if (s.status === "not_member") { show("code"); return; }
    show("signin");
  });
}

function doSignIn(){
  /* the display name typed at sign-up belongs to the email it was handed over with — never to someone else's account */
  if (handedEmail && val("email").toLowerCase() !== handedEmail.toLowerCase()) joinName = "";
  busy("go", true);
  jcDb.auth.signInWithPassword({ email: val("email"), password: el("password").value })
    .then(function(r){
      if (r.error) throw jcErr(authCode(r.error), r.error);
      handedEmail = "";                /* kept across failed tries, so a retry with another email still drops the name */
      return afterAuth();
    })
    .catch(function(e){ busy("go", false); showErr(e.code || "UNKNOWN"); });
}

function doSignUp(){
  var pw = el("password").value, email = val("email");
  el("takenRow").hidden = true;      /* only the latest attempt's answer decides whether Sign In is offered */
  joinName = el("dname").value.trim();
  if (!joinName) return showErr("NAME_MISSING");          /* SN-2: required; no account is made without it */
  if (pw.length < 8) return showErr("WEAK_PASSWORD");
  if (!joinAgreed) return showErr("CNS_JOIN_REQUIRED");   /* CNS: no account is made without the box ticked */
  busy("go", true);
  jcDb.auth.signUp({ email: email, password: pw })
    .then(function(r){
      if (r.error) throw jcErr(authCode(r.error), r.error);
      /* Email confirmation is OFF by decision (manifest, Auth layer). No session
         here means the dashboard drifted — say so instead of failing silently. */
      if (!r.data || !r.data.session) throw jcErr("EMAIL_CONFIRM_REQUIRED");
      return doJoin("go");
    })
    .catch(function(e){
      /* confirm-first (drift): not an error — Sign In, email filled, the next step said in green (C3) */
      if (e.code === "EMAIL_CONFIRM_REQUIRED") { signinEmail = email; show("signin"); return showOk(jcT("err_EMAIL_CONFIRM_REQUIRED")); }
      busy("go", false); showErr(e.code || "UNKNOWN");
      if (el("takenRow")) el("takenRow").hidden = e.code !== "EMAIL_TAKEN";
    });
}

/* The name typed at sign-up, saved once the account is a member (jc_display_name_set needs one). A failed save never
   blocks joining: the server's name_needed mark stays, so afterAuth shows the name screen (SN-2). */
function saveJoinName(){
  var n = joinName; joinName = "";
  if (!n) return Promise.resolve();
  return rpc("jc_display_name_set", { p_name: n }).catch(function(){});
}

/* jc_join: BAD_CODE comes back as HTTP 200 + {"error"} — rpc() rejects it. */
function doJoin(btnId){
  busy(btnId, true);
  /* CNS: the consent record first; if it fails, no jc_join (a member is never made without one) */
  return jcConsentRecord("join")
    .then(function(){ return rpc("jc_join_v2", { p_community: jcCommunity(), p_code: joinCode }); })   /* CGT: the gated join */
    .then(function(){ joinCode = ""; justJoined = true; return saveJoinName(); })
    .then(function(){ return jcJoinSourceNote(NEXT); })   /* MET: how they found Commons, once, totals only; never fails the join */
    .then(function(){ return afterAuth(); })
    .catch(function(e){
      justJoined = false;                               /* a later sign-in in this page is not a new sign-up (code review L2) */
      return jcState().catch(function(){ return state; }).then(function(s){
        state = s || state;
        if (e.code === "ALREADY_MEMBER_ELSEWHERE" && elsewhere(state)) { joinCode = ""; busy(btnId, false); show("elsewhere"); return; }
        if (current !== "code") show("code");
        busy(btnId, false);
        if (window.jcAppOutdated && window.jcAppOutdated(e)) return;   /* CGT: out of date → the update banner */
        showErr(e.code || "UNKNOWN");
      });
    });
}

/* SN-2: the server's mark, read from jc_me_get */
function needsName(s){ return !!(s && s.me && s.me.account && s.me.account.name_needed === true); }

/* LV2: a member of another community than the one this page is joining (jc_me_get names theirs) */
function elsewhere(s){ return !!(s && s.status === "member" && s.me && s.me.community && s.me.community !== jcCommunity()); }
var otherCfg = null;                                  /* A's config, for its name; read once per screen */
function elsewhereName(){
  var id = state.me.community;
  if (otherCfg && otherCfg.id === id) return jcLang() === "ar" && otherCfg.name_ar ? otherCfg.name_ar : (otherCfg.name_en || id);
  jcAnon("jc_config_get", { p_community: id }).then(function(cfg){
    if (!cfg || current !== "elsewhere") return;
    otherCfg = Object.assign({}, cfg, { id: id });   /* our id wins: a differing cfg.id must never re-read forever */
    show("elsewhere");
  }, function(){});
  return id;                                         /* until A's config answers: its id, never a blank */
}

function doSaveName(){
  var n = val("dname");
  if (!n) return showErr("NAME_MISSING");
  busy("go", true);
  rpc("jc_display_name_set", { p_name: n })
    .then(function(){
      jcCommunityRemember(state && state.me && state.me.community);
      if (justJoined) return loopOrNext();
      location.href = NEXT;
    })
    .catch(function(e){ busy("go", false); showErr(e.code || "UNKNOWN"); });
}

/* AHS: after a new join, "Stay in the loop" unless there's nothing to offer: this device already on, or the server has
   no push key yet (contract row 4: only those two). A failed status or config read still shows the step, without
   Turn On (loop.unknown). Never strands the person: every path ends on the step or the home claim. Shown once. */
function loopOrNext(){
  justJoined = false;
  el("view").innerHTML = '<p class="sub">' + esc(jcT("working")) + '</p>';
  var cfg = communityCfg ? Promise.resolve(communityCfg)
    : jcAnon("jc_config_get", { p_community: jcCommunity() }).then(function(c){ if (c) communityCfg = c; return c; }, function(){ return null; });
  var st = jcPushStatus().then(function(s){ return s && typeof s === "object" && !Array.isArray(s) ? s : null; }, function(){ return null; });
  return Promise.all([st, cfg]).then(function(r){
    var s = r[0];
    if (s && (!s.public_key || (s.this_device && jcPushState() === "ok"))) { location.href = NEXT; return; }
    /* no status, or no config (no kinds to switch on: Turn On would look done with every kind off, code review M2) */
    loop.unknown = !s || !r[1];
    loop.st = loop.unknown ? null : s; loop.on = false;
    show("loop");
  }).catch(function(){ location.href = NEXT; });   /* a draw error: never stranded on "Working…" (code review M3) */
}
/* Turn On from the step: the same first-device rule as My Home (jcPushTurnOnFirst: every kind this person may have) */
function doLoopOn(){
  if (loop.busy || !loop.st) return;
  var go = jcPushTurnOnFirst(loop.st.public_key, jcPushKindList(communityCfg, state && state.me));   /* the prompt, inside the tap */
  loop.busy = true; busy("loopOn", true);
  go.then(function(r){
    loop.busy = false; loop.on = true; loop.st = r.st;
    show("loop");
    if (r.kindsFailed) jcSay("err", jcT("wp_on_kinds_fail"));
  }, function(e){
    loop.busy = false;
    var c = e && e.code;
    if (c === "PUSH_DENIED") return show("loop");            /* now blocked: the step says where to fix it */
    busy("loopOn", false);
    jcSay("err", jcT(c === "PUSH_DISMISSED" ? "wp_dismissed" : c === "RATE_LIMITED" ? "wp_rate" : "wp_on_fail"));
  });
}

function doForgot(){
  busy("go", true);
  /* Same answer whether or not the email has an account (UC-A2: don't leak). */
  jcDb.auth.resetPasswordForEmail(val("email"), { redirectTo: location.origin + location.pathname })
    .then(function(r){
      busy("go", false);
      if (r.error && authCode(r.error) === "AUTH_LIMIT") return showErr("AUTH_LIMIT");
      if (r.error && authCode(r.error) === "NETWORK") return showErr("NETWORK");
      showOk(jcT("forgot_sent"));
    });
}

function doRecover(){
  var pw = el("password").value;
  if (pw.length < 8) return showErr("WEAK_PASSWORD");
  busy("go", true);
  jcDb.auth.updateUser({ password: pw })
    .then(function(r){
      if (r.error) throw jcErr(authCode(r.error), r.error);
      RECOVERING = false;
      return afterAuth();
    })
    .catch(function(e){ busy("go", false); showErr(e.code || "UNKNOWN"); });
}

function doSignOut(){
  joinName = ""; joinCode = ""; handedEmail = ""; signinEmail = ""; otherCfg = null; joinAgreed = false;   /* a shared phone: never carry one person's typed name or code into the next account */
  /* WP-b: this device stops getting this person's pushes first (assets/push.js; never blocks: 3 s at most) */
  jcPushForget().then(function(){ return jcDb.auth.signOut(); }).then(function(){ state = { status: "signed_out" }; show("signin"); });
}

/* ---------- boot ---------- */
/* Header = the chosen community's name from its config (jcCommunityName: last seen, else "Commons"
   until it loads); the link goes back to the platform entry. */
var communityCfg = null;
/* LV2: sign-in is per account, so the Sign In and password screens are headed "Commons"; joining keeps the community */
var PLATFORM_VIEWS = { signin: 1, forgot: 1, recover: 1 };
function paint(){
  jcFooter("../");
  var name = PLATFORM_VIEWS[current] ? jcT("platform_brand") : jcCommunityName(communityCfg, jcCommunity());
  el("homeLink").textContent = name;
  el("langBtn").textContent = jcT("toggle_label");
  document.title = name;
}
jcAnon("jc_config_get", { p_community: jcCommunity() })
  .then(function(cfg){ if (cfg) { communityCfg = cfg; paint(); } })
  .catch(function(){});

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  paint();
  /* re-render the current view; typed values are lost only on the toggle itself */
  show(current);
});

/* The client may announce recovery more than once (exchange + post-init notify);
   re-rendering would wipe a half-typed password. */
jcDb.auth.onAuthStateChange(function(event){
  if (event === "PASSWORD_RECOVERY") {
    RECOVERING = true;
    if (current !== "recover") show("recover");
  }
});

function routeNormally(){
  return jcState().then(function(s){
    state = s;
    if (s.status === "member" && params.get("view") === "join" && elsewhere(s)) return show("elsewhere");   /* same as afterAuth: said before the name screen */
    if (s.status === "member") return show(needsName(s) ? "name" : "member");
    if (s.status === "not_member") return show("code");
    show(params.get("view") === "join" ? "code" : "signin");
  }, function(e){
    state = { status: "signed_out" };
    show("signin");
    showErr(e.code || "UNKNOWN");
  });
}

/* A reset link: let the client finish the code exchange (getSession awaits its
   init). The only ?code= Commons ever issues is a password reset (no magic links,
   no OAuth), so code + session = recovery — decided here, not by waiting for the
   client's PASSWORD_RECOVERY notice, whose timing varies (it lost the race under
   load: flaky in tests, a stuck screen on a slow phone). If magic links or OAuth
   are ever added, this must learn the redirect type. No session ⇒ the link was
   expired, reused, or opened in another browser (no PKCE verifier there). */
function routeFromLink(){
  el("view").innerHTML = '<p class="sub">' + esc(jcT("working")) + '</p>';
  return jcDb.auth.getSession().then(function(r){
    jcSetUrl(null);
    if (r.data && r.data.session) {
      RECOVERING = true;
      if (current !== "recover") show("recover");
      return;
    }
    show("forgot");
    showErr("LINK_EXPIRED");
  });
}

jcSetLang(jcLang());
paint();
if (LINK_ERROR) {
  LINK_ERROR = false;
  show("forgot");
  showErr("LINK_EXPIRED");
} else if (HAS_CODE) {
  routeFromLink();
} else {
  routeNormally();
}
