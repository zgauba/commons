/* Account page: sign in · join (code → account → jc_join) · forgot · recover.
   UC-A1–A3. The join code is asked FIRST and held in memory only (never stored);
   jc_join checks it server-side after the account exists. A wrong code leaves a
   signed-in, not-yet-member account — retrying with the same account works (T3),
   and never-joined accounts are purged after 30 days (T4c). */

/* From api.js's pre-client capture — the client may already have cleared the URL.
   PKCE: a reset link returns as ?code=…; the client exchanges it only if this
   browser requested the reset. */
var HAS_CODE = /[?&]code=/.test(JC_URL_SEARCH);
var LINK_ERROR = /error_code=/.test(JC_URL_HASH + JC_URL_SEARCH);
/* PRL: Supabase's own failure, not the link's (its verify page sends both back in the address) */
var LINK_UNCHECKED = /[?&#](error=(server_error|temporarily_unavailable)|error_code=(unexpected_failure|request_timeout|over_request_rate_limit))(?=[&#]|$)/
  .test(JC_URL_SEARCH + JC_URL_HASH);
var recoverUser = null; /* PFG: the id of the person whose reset link opened Choose a New Password */
var params = new URLSearchParams(location.search);
var NEXT = jcSafeNext(params.get("next"));

var joinCode = "";      /* code step → account step; memory only */
var joinName = "";      /* the name typed on the account step (required, SN-2) → saved after jc_join; memory only */
var signinEmail = "";   /* sign-up → Sign In hand-off (email taken / confirm first); memory only, used once */
var handedEmail = "";   /* the email that hand-off was for: a different one signing in drops the typed name (shared phone) */
var state = null;       /* last jcState() */
var drawnFor = null;    /* RMV: who the signed-in join screen was drawn for: a promise of their user id, or null */
var joinAgreed = false; /* CNS: the join box was ticked on this page visit (memory only); the record is made before jc_join */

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

function field(id, labelKey, type, autocomplete, req){
  return '<label>' + (req ? reqText(labelKey) : esc(jcT(labelKey))) +
    '<input id="' + id + '" type="' + type + '" autocomplete="' + autocomplete + '" required></label>';
}
/* SGN (docs/plans/SGN-contract.md row 5): sign-up fields carry a * and the form one "*Required" line at its foot; the
   input's own `required` is what a screen reader announces, so the star is hidden from it */
/* one span: label is a flex column, so a bare star would sit on a line of its own */
function reqText(key){ return '<span>' + esc(jcT(key)) + '<span class="req" aria-hidden="true">*</span></span>'; }
function reqNote(){ return '<p class="help" id="reqNote">' + esc(jcT("sgn_required")) + '</p>'; }
function nameField(){
  return '<label>' + reqText("mh_name") +
    '<input id="dname" type="text" maxlength="40" autocomplete="nickname" dir="auto" required></label>';
}
/* SGN row 1: "Step 1 of 4" (an invitee's "home" step is the invite question, so 3) */
function stepTotal(){ return /\?invite=/.test(NEXT) ? 3 : 4; }
/* page helpers: the shared copies in assets/api.js (structural audit SA-1) */
var msgBox = jcMsgBox, showErr = jcShowErr, showOk = jcShowOk, busy = jcBusy, on = jcOn;
function linkBtn(id, key){ return '<button type="button" id="' + id + '">' + esc(jcT(key)) + '</button>'; }
function onSubmit(fn){ el("form").addEventListener("submit", function(ev){ ev.preventDefault(); fn(); }); }

/* MCO (docs/plans/MCO-contract.md): Sign out as a text link, or two that say what they end (jcMcoOutHtml) */
function outLinks(){ return jcMcoOutHtml(state.me, linkBtn("signOut", "acct_sign_out_link"), true); }
/* above the Sign In form: the community being added; or what was signed out, and which one still is signed in */
function mcoTop(){
  if (JC_MCO.mode === "add") return '<p class="who">' + esc(jcT("join_community")) + ' <b dir="auto">' + esc(jcMcoName(JC_MCO.add)) + '</b></p>' +
    (JC_MCO.from && JC_MCO.from.c ? '<p class="help">' + esc(jcFmt("mco_add_help", { c: jcMcoName(JC_MCO.from.c) })) + '</p>' : '');
  if (!JC_MCO.from || !JC_MCO.left) return '';
  return '<p class="notice" id="mcoLeft" role="status">' + esc(jcFmt("mco_left", { c: jcMcoName(JC_MCO.left), o: jcMcoName(JC_MCO.from.c) })) + '</p>' +
    '<button class="btn ghost" type="button" id="mcoOpen">' + esc(jcFmt("mco_open", { c: jcMcoName(JC_MCO.from.c) })) + '</button>';
}

/* ---------- views ---------- */
var VIEWS = {
  signin: function(){
    var top = mcoTop();
    el("view").innerHTML =
      '<h1>' + esc(jcT("acct_signin_title")) + '</h1>' + (top && '<div class="jcstack mcotop">' + top) +
      '<form class="panel" id="form" novalidate>' +
        field("email", "acct_email", "email", "email") +
        field("password", "acct_password", "password", "current-password") +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("acct_signin_btn")) + '</button>' +
      '</form>' + (top && '</div>') +
      '<div class="links">' + linkBtn("toForgot", "acct_forgot") +
        (JC_MCO.mode === "add" ? '<a id="mcoBack" href="../home/?tab=account">' + esc(jcT("acct_back")) + '</a>' : linkBtn("toJoin", "acct_join_prompt")) + '</div>';
    if (signinEmail) { el("email").value = handedEmail = signinEmail; signinEmail = ""; }
    on("toForgot", function(){ show("forgot"); });
    on("toJoin", function(){ show("code"); });
    on("mcoOpen", function(){ jcMcoGo(JC_MCO.from.c); });
    onSubmit(doSignIn);
  },

  code: function(){
    var signedIn = state && state.status === "not_member";
    drawnFor = signedIn ? sessionUser(state.email) : null;
    el("view").innerHTML =
      '<h1>' + esc(jcT("join_title")) + '</h1>' +
      '<div class="jcstack">' +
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
      '</form></div>' +
      '<div class="links">' +
        (signedIn ? linkBtn("signOut", "acct_sign_out_link") + linkBtn("toDelete", "acct_delete_link") : linkBtn("toSignin", "acct_have_account")) +
      '</div>';
    el("code").value = joinCode;
    on("toSignin", function(){ joinCode = ""; show("signin"); });   /* plain Sign In: the join is dropped (LV2 code review M1) */
    on("signOut", doSignOut);
    on("toDelete", toggleDelete);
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
      '<p class="sub" id="sgnStep">' + esc(jcFmt("sgn_step", { n: 1, t: stepTotal() })) + '</p>' + jcStepBar(1, stepTotal()) +
      '<form class="panel" id="form" novalidate>' +
        field("email", "acct_email", "email", "email", true) +
        field("password", "acct_password_new", "password", "new-password", true) +
        /* SN-2 (Zee 2026-12-09): the name is required, asked here (SGN: marked *, no explanation under it) */
        nameField() +
        /* CNS (ROADMAP R8 Legal pack): the required box; recorded with its version right before jc_join (doJoin).
           SGN: before the message line, so "tick the box" shows under the box */
        jcConsentBoxHtml("join", "../", joinAgreed) +
        msgBox() +
        /* EMAIL_TAKEN: the way to Sign In, right under the message that says to (C1) */
        '<div class="row" id="takenRow" hidden><button class="btn ghost" type="button" id="toSigninTaken">' +
          esc(jcT("acct_signin_btn")) + '</button></div>' +
        '<button class="btn" id="go" type="submit">' + esc(jcT("join_create_btn")) + '</button>' +
        reqNote() +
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
        nameField() +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("name_save")) + '</button>' +
        reqNote() +
      '</form>' +
      '<div class="links">' + outLinks() + '</div>';
    on("signOut", doSignOut);
    on("signOutAll", doSignOutAll);
    onSubmit(doSaveName);
  },

  /* RCN (docs/plans/RCN-contract.md): the documents changed. Owed (in force): Agree, Sign out or delete the account, and
     every other page sends them here (jcState). Upcoming (Review on the Commons home): Agree or Later. The name
     screen's layout; the join box is the sign-up's own. */
  consent: function(){
    var needed = jcConsentNeeded(state.me);
    el("view").innerHTML =
      '<h1>' + esc(jcT("rcn_title")) + '</h1>' +
      '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(state.email) + '</b></p>' +
      '<form class="panel" id="form" novalidate>' +
        '<p class="help" id="rcnNew">' + esc(jcT("rcn_new")) + '</p>' +   /* one general line for every version (Zeeshan 2026-12-24) */
        jcConsentBoxHtml("join", "../") +
        msgBox() +
        '<button class="btn" id="go" type="submit">' + esc(jcT("rcn_agree")) + '</button>' +
      '</form>' +
      '<div class="links">' + outLinks() +
        (needed ? '<a id="rcnDelete" href="../home/?tab=account">' + esc(jcT("rcn_delete")) + '</a>'
                : linkBtn("rcnLater", "rcn_later")) + '</div>';
    on("signOut", function(){ doSignOut("../"); });          /* signed out: the Commons home, as anywhere else */
    on("signOutAll", doSignOutAll);
    on("rcnLater", function(){ jcRcnPrompt(false); location.href = NEXT; });
    onSubmit(doAgree);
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

  member: function(){
    var home = state.me && state.me.home;
    el("view").innerHTML =
      '<div class="panel">' +
        '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(state.email) + '</b></p>' +
        (home ? '' : '<p class="help">' + esc(jcT("acct_no_home")) + '</p>') +
        '<a class="btn" href="' + esc(NEXT) + '">' + esc(jcT("acct_continue")) + '</a>' +
        jcMcoOutHtml(state.me, '<button class="btn ghost" type="button" id="signOut">' + esc(jcT("acct_sign_out")) + '</button>') +
      '</div>';
    on("signOut", doSignOut);
    on("signOutAll", doSignOutAll);
  }
};

var current = "signin";
/* "?" help per step (D): sign-in (and already a member), the community code, your account (creating it, your name, already
   in another community), password reset (forgot + new password), Stay in the loop */
var HELP = { signin: "signin", code: "join", account: "account", name: "account", forgot: "reset", recover: "reset",
  loop: "loop", elsewhere: "account", member: "signin", consent: "terms" };   /* every step has the ? (Zeeshan 2026-12-20) */
function show(name){
  jcRcnPrompt(name === "consent");   /* RCN: <html data-jc-prompt="rcn"> only while the consent screen shows (FRM-c reads it) */
  if (name !== "signin") jcWaitDone();   /* BLK: "couldn't be reached" belongs above Sign In only */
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
      if (jcConsentNeeded(s.me)) { show("consent"); return; }   /* RCN: after the name (SN-2 first) */
      jcCommunityRemember(s.me && s.me.community);   /* LV2: signed in = their own community, on this phone from now on */
      location.href = NEXT;   /* SGN: a new sign-up goes on to Your Home (step 2); Stay in the loop is step 4, on My Home */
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
      return jcMcoTakeOver().then(function(){ return doJoin("go"); });   /* MCO: a new person: a super admin's sign-in left on this device goes now */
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
    .then(function(){ joinCode = ""; return saveJoinName(); })
    .then(function(){ return jcJoinSourceNote(NEXT); })   /* MET: how they found Commons, once, totals only; never fails the join */
    .then(function(){ return afterAuth(); })
    .catch(function(e){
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
      if (jcConsentNeeded(state && state.me)) return show("consent");   /* RCN: name first, then the terms */
      location.href = NEXT;
    })
    .catch(function(e){ busy("go", false); showErr(e.code || "UNKNOWN"); });
}

/* RCN: this page records its own version only when it is the one asked for; otherwise it is out of date (the update
   banner), never a record of the wrong version and never a loop */
function doAgree(){
  if (!el("cnsJoin").checked) return showErr("CNS_JOIN_REQUIRED");
  var c = jcConsentOf(state && state.me);
  if (!c || c.version !== JC_CNS_VERSION) {
    if (!(window.jcAppOutdated && window.jcAppOutdated({ code: "CONSENT_REQUIRED" }))) showErr("BAD_VERSION");
    return;
  }
  busy("go", true);
  jcConsentRecord("join")
    .then(function(){ jcRcnPrompt(false); location.href = NEXT; })
    .catch(function(e){
      busy("go", false);
      if (window.jcAppOutdated && window.jcAppOutdated(e)) return;
      showErr(e.code || "UNKNOWN");
    });
}

function doForgot(){
  busy("go", true);
  jcMcoAsk();                           /* MCO: which sign-in the emailed link is for */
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
  /* PFG: all tabs share one session and updateUser changes whoever holds it now, which may no longer be the person
     whose link opened this form */
  jcDb.auth.getSession()
    .then(function(r){
      var s = r.data && r.data.session, code = authCode(r.error);
      if (!s && (code === "NETWORK" || code === "AUTH_LIMIT")) throw jcErr(code, r.error);
      if (!s || !recoverUser || s.user.id !== recoverUser) {
        show("forgot");
        showErr(s ? "LINK_OTHER_PERSON" : "LINK_EXPIRED");
        return;
      }
      return jcDb.auth.updateUser({ password: pw }).then(function(u){
        if (u.error) throw jcErr(authCode(u.error), u.error);
        return afterAuth();
      });
    })
    .catch(function(e){ busy("go", false); showErr(e.code || "UNKNOWN"); });
}

function doSignOut(to){
  joinName = ""; joinCode = ""; handedEmail = ""; signinEmail = ""; otherCfg = null; joinAgreed = false;   /* a shared phone: never carry one person's typed name or code into the next account */
  if (jcMcoUsed()) return jcMcoLeave(false, to);   /* MCO: a second community was added on this device */
  /* WP-b: this device stops getting this person's pushes first (assets/push.js; never blocks: 3 s at most) */
  jcPushForget().then(function(){ return jcDb.auth.signOut(); }).then(function(){
    if (typeof to === "string") { location.href = to; return; }   /* RCN: the consent screen's Sign out → the Commons home */
    state = { status: "signed_out" }; show("signin");
  });
}

function doSignOutAll(){ jcMcoLeave(true); }
/* MCO: Add a community (My Home → Account). The form is drawn only once the server says the account already signed in here
   is a super admin; anyone else gets the ordinary page */
function openAdd(){
  jcWaitStart();
  Promise.all([jcMcoFrom(), jcMcoNames([JC_MCO.add])]).then(function(r){
    if (!r[0]) return location.replace("./");
    return jcMcoNames([JC_MCO.from.c]).then(function(){ show("signin"); });
  }).catch(function(){ jcWaitStop(); jcWaitDraw("fail"); });
}

/* RMV: someone signed in but not a member (never finished joining, or removed by an admin) has no My Home to delete the
   account from. The box is drawn on the tap: this is also a new resident's first screen. My Home's question and word. */
function toggleDelete(){
  var box = el("delBox");
  el("toDelete").setAttribute("aria-expanded", String(!box));
  if (box) return box.remove();
  el("view").insertAdjacentHTML("beforeend", '<div class="panel danger-zone" id="delBox">' +
    '<p class="help">' + esc(jcT("acct_delete_help")) + '</p>' +
    '<label>' + esc(jcT("mh_delete_label")) +
      '<input id="delConfirm" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' +
    '<p class="msg" id="delMsg" role="alert"></p>' +
    '<button class="btn ghost danger" type="button" id="delete">' + esc(jcT("mh_delete_btn")) + '</button></div>');
  on("delete", doDelete);
  el("delConfirm").focus();
}
function delErr(code){ var m = el("delMsg"); if (m) { m.className = "msg err"; m.textContent = jcErrText({ code: code }); } }
/* the signed-in user's id; null when signed out, or when it is no longer the person with this email */
function sessionUser(email){
  return jcDb.auth.getSession().then(function(r){
    var s = r.data && r.data.session;
    return s && (!email || s.user.email === email) ? s.user.id : null;
  }, function(){ return null; });
}
/* All tabs share one session: by now it may be somebody else's, or this person may have joined in another tab. Then
   nothing is deleted and the page is drawn again for whoever is signed in. */
function doDelete(){
  if (val("delConfirm") !== "DELETE") return delErr("CONFIRM_REQUIRED");
  var lock = function(locked){ busy("delete", locked); if (el("toDelete")) el("toDelete").disabled = locked; };
  lock(true);
  jcState()
    .then(function(s){
      return s.status === "not_member" && Promise.all([drawnFor, sessionUser()]).then(function(ids){ return !!ids[0] && ids[0] === ids[1]; });
    })
    .then(function(same){
      if (!same) return routeNormally();
      return rpc("jc_account_delete", { p_confirm: "DELETE" })
        .then(function(){ return jcPushForget(); })
        .then(function(){ return jcDb.auth.signOut().catch(function(){}); })
        .then(function(){ location.href = "../"; });
    })
    .catch(function(e){ lock(false); delErr(e.code || "UNKNOWN"); });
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
  jcLockup(PLATFORM_VIEWS[current] ? null : communityCfg, jcCommunity(), { platform: !!PLATFORM_VIEWS[current] });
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
  if (el("view").firstChild) show(current);
});

function routeNormally(){
  return jcPageState(true).then(function(s){
    state = s;
    if (s.status === "member" && params.get("view") === "join" && elsewhere(s)) return show("elsewhere");   /* same as afterAuth: said before the name screen */
    if (s.status === "member") {
      if (needsName(s)) return show("name");
      /* RCN: owed → the screen whatever ?view says; ?view=consent with an upcoming version → the screen with Later;
         nothing to agree to (agreed in another tab) → on to where they were going */
      if (jcConsentNeeded(s.me) || (params.get("view") === "consent" && jcConsentUpcoming(s.me))) return show("consent");
      if (params.get("view") === "consent") return location.replace(NEXT);
      return show("member");
    }
    if (s.status === "not_member") return show("code");
    show(params.get("view") === "join" ? "code" : "signin");
  }, function(e){
    state = { status: "signed_out" };
    show("signin");
    if (!jcUnreachable(e)) showErr(e.code || "UNKNOWN");   /* unreachable: the message is already above the form (wait.js) */
  });
}

/* A reset link: let the client finish the code exchange (getSession awaits its
   init). The only ?code= Commons ever issues is a password reset (no magic links,
   no OAuth), so an accepted code + session = recovery — decided here, not by waiting for the
   client's PASSWORD_RECOVERY notice, whose timing varies (it lost the race under
   load: flaky in tests, a stuck screen on a slow phone) and which reaches every open tab
   (PFG: another person's tab must not turn into this person's password form). If magic links or OAuth
   are ever added, this must learn the redirect type. No session ⇒ the link was
   expired, reused, or opened in another browser (no PKCE verifier there), unless
   the exchange itself failed: initialize() hands back the client's own start-up
   result, which says why. No Try Again: the client drops the verifier either way. */
function linkUnchecked(e){
  /* AuthUnknownError: an answer that isn't the sign-in server's (a proxy's error page) */
  return !!e && (jcUnreachable(e) || e.name === "AuthUnknownError" || authCode(e) === "AUTH_LIMIT");
}
function routeFromLink(){
  el("view").innerHTML = '<p class="sub">' + esc(jcT("working")) + '</p>';
  return Promise.all([jcDb.auth.getSession(), jcDb.auth.initialize()]).then(function(both){
    var r = both[0], started = both[1];
    /* the client takes ?code= out of the address only once the exchange worked; without that, a session
       here belongs to whoever was signed in already, and this form would change their password */
    var accepted = !started.error && !/[?&]code=/.test(location.search);
    jcSetUrl(null);
    if (accepted && r.data && r.data.session) {
      recoverUser = r.data.session.user.id;
      show("recover");
      return;
    }
    show("forgot");
    showErr(linkUnchecked(started.error) ? "LINK_UNCHECKED" : "LINK_EXPIRED");
  });
}

jcSetLang(jcLang());
paint();
if (LINK_ERROR) {
  LINK_ERROR = false;
  show("forgot");
  showErr(LINK_UNCHECKED ? "LINK_UNCHECKED" : "LINK_EXPIRED");
} else if (HAS_CODE) {
  routeFromLink();
} else if (JC_MCO.mode === "add") {
  openAdd();
} else {
  routeNormally();
}
