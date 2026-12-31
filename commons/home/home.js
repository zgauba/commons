/* My Home page — UC-B1 claim a home, pin drop, UC-B2 household invites, UC-H1
   leave / delete account. Views: waiting · claim · edit · pin · myhome · notice.
   Routing: signed out → account page (sign in / join) and back here; signed in
   but not a member → the join code step; member without a home → claim,
   or, while an admin still has to approve them, the home they asked for (WFA);
   ?invite=<token> → accept the invite; ?view=pin → the pin drop.
   The pin is REQUIRED (T5.2 plan Q4): a home without one always lands on the pin
   screen, which has no "skip". ?view=pin&next=<event tab> returns there once saved. */

var params = new URLSearchParams(location.search);
var INVITE = params.get("invite");
if (INVITE && !/^[A-Za-z0-9_-]{16,64}$/.test(INVITE)) INVITE = null;
var VIEW = params.get("view");
var MH_TABS = ["household", "app", "account"];   /* MH3: the old Home tab is part of Household; ?tab=home falls back to it */
/* MHA: the App tab is a list of rows; notifications, the bar and feedback each open their own screen, named by the
   address's #fragment. A fragment opens its screen whatever ?tab= says, so links made before the move (the Account tab's
   old #fragments, home/#feedback) still land there; it stays in the address, so a reload keeps the screen. */
function appHash(h){ var m = /^#(bar|notifications|digest|feedback|theme)$/.exec(h); return m && (m[1] !== "theme" || JC_THEME_ON) ? m[1] : null; }
var appScreen = appHash(location.hash);   /* null = the list */
if (appScreen) {
  params.set("tab", "app");
  try { history.replaceState(null, "", "?" + params.toString() + location.hash); } catch(e){}
}
var mhTab = MH_TABS.indexOf(params.get("tab")) >= 0 ? params.get("tab") : "household";
if (params.get("tab") === "home") { params.delete("tab"); try { history.replaceState(null, "", (params.toString() ? "?" + params.toString() : location.pathname) + location.hash); } catch(e){} }   /* MH3: drop the retired key from the address */
var draftName = null;   /* display name typed but not saved, kept while switching tabs */
var NEXT = params.get("next");
if (NEXT && jcSafeNext(NEXT) !== NEXT) NEXT = null;   /* only our own pages, never off-site */

var state = null;       /* jcState() result; state.me = jc_me_get */
var drawnFor = null;    /* RMV: the user id this page was opened for (ifStillThem) */
var cfg = null;         /* the member's community config (villages, map) */
var current = null;
var map = null;         /* live Leaflet map while the pin view is open */
var claimSel = { village: null, type: null };
var waiting = [];       /* WFA: the homes this person asked to join and an admin hasn't answered yet (jc_home_waiting) */
var homeAgreed = false; /* CNS: the home-location box ticked on this page visit (survives a language re-render) */
/* SGN (docs/plans/SGN-contract.md): sign-up is Create Your Account (1, account page) → Your Home (2) → Pin (3) →
   Stay in the loop (4, last). An invitee's home step is the invite question (3 steps). Step 4 is skipped only when
   this device already gets this account's notifications or the server has no push key; that is read once, BEFORE the
   first of these screens is drawn, so the counter never promises a step that won't come. Page memory only. */
var onboard = { planned: false, invite: false, skip: false };
var loop = { st: null, on: false, busy: false, unknown: false, after: null, watch: false };   /* step 4's state */

/* ---------- small UI helpers ---------- */
/* page helpers: the shared copies in assets/api.js (structural audit SA-1) */
var msgBox = jcMsgBox, showErr = jcShowErr, showOk = jcShowOk, busy = jcBusy, on = jcOn;
function me(){ return (state && state.me) || {}; }
function home(){ return me().home; }
/* the signed-in user's id; null when signed out, or when it is no longer the person with this email */
function sessionUser(email){
  return jcDb.auth.getSession().then(function(r){
    var s = r.data && r.data.session;
    if (!s && r.error && r.error.name === "AuthRetryableFetchError") throw jcErr("NETWORK", r.error);
    return s && (!email || s.user.email === email) ? s.user.id : null;
  });
}
/* for what can't be taken back (Leave This Home, Delete Account): act() only while the signed-in person is still the one
   this page was opened for. All tabs share one session: somebody else's by now → nothing is sent, and the page opens
   again for them */
function ifStillThem(act){
  return sessionUser().then(function(id){ return id && id === drawnFor ? act() : location.reload(); });
}
/* One page stays one person's: every new answer about "me" goes through here. All tabs share one session, so an answer
   can be about somebody who signed in in another tab since: then the page opens again for them instead of turning into
   theirs, which would leave their name over a Delete checked against the first person. false = the page is on its way out */
function setMe(m){
  if (emailOf(m) !== emailOf(me())) { location.reload(); return false; }
  state.me = m;
  return true;
}
function emailOf(m){ return (m && m.account && m.account.email) || ""; }
function homeTitle(){ return jcHomeLabel(home()); }
function backTo(rel){ return encodeURIComponent(rel); }

var keepCenter = null;   /* pin view: map position survives a re-render (language toggle) */
function show(name, arg){
  if (map) { keepCenter = name === "pin" ? map.getCenter() : null; jcMapRemove(map); map = null; }
  else keepCenter = null;
  current = name;
  jcHelp(helpKey());
  var refocus = jcFocusKeep();
  jcBack(name === "myhome" && mhTab === "app" && appScreen ? function(){ appGo(appScreen === "digest" ? "notifications" : null); }   /* DIG-c1: one deeper */
    : name === "claim" && waiting.length ? function(){ goTop("waiting"); } : null, "back");
  VIEWS[name](arg);
  holdReload();
  refocus();
}

/* another screen, read from its top; the focus goes to its heading */
function goTop(name){
  show(name);
  window.scrollTo(0, 0);
  var t = document.querySelector("#view h1");
  t.tabIndex = -1;
  t.focus();
}

/* MHA: open one of the App tab's screens, or its list (null). linked: from a link rather than its row, so the feedback
   link starts in the message box. replaceState, like the tabs: the phone's own back leaves My Home. */
var APP_ROW = { notifications: "appPush", digest: "appDigest", bar: "appBar", theme: "appTheme", feedback: "appFb" };
function appGo(screen, linked){
  var from = appScreen;
  if (el("dname")) draftName = el("dname").value;   /* a link tapped on Account: as in the tab switch */
  mhTab = "app"; appScreen = screen; pushOpen = {};
  jcSetUrl("tab=app" + (screen ? "#" + screen : ""));
  show("myhome");
  window.scrollTo(0, 0);
  var t = !screen || (from === "digest" && el("appDigest")) ? el(APP_ROW[from]) : linked && screen === "feedback" ? el("fbBody") : document.querySelector("#view h1");
  if (!t) return;
  if (t.tagName === "H1") t.tabIndex = -1;
  t.focus();
}
/* a link to one of the screens from any My Home tab (the footer's Ideas & Feedback, the red bell's window) loads nothing,
   so nothing unsaved is lost; an invite or ?view= link still loads: only the start-up code reads those */
function appLand(screen){
  if (current !== "myhome" || (jcConsentNeeded(me()) && jcGoConsentScreen())) return;
  if (el("ntbBellSheet")) el("ntbBellSheet").remove();
  appGo(screen, true);
}
document.addEventListener("click", function(e){
  var a = e.target.closest && e.target.closest("a[href]");
  if (!a || current !== "myhome" || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (a.origin + a.pathname !== location.origin + location.pathname || !appHash(a.hash)) return;
  var q = new URLSearchParams(a.search);
  if (q.has("invite") || q.has("view")) return;
  e.preventDefault();
  appLand(appHash(a.hash));
});
window.addEventListener("hashchange", function(){
  if (appHash(location.hash)) appLand(appHash(location.hash));
  else if (!location.hash && current === "myhome" && mhTab === "app" && appScreen) appGo(null);
});
/* an unsaved bar or a half-written message whose screen is closed still stops the auto-update's reload (update.js);
   while its own screen is open, #shellSec's mark or the filled text box does */
function holdReload(){
  var held = (!el("shellSec") && shellDirty()) || (!el("fbForm") && jcFb.text.trim() !== "");
  if (held) el("view").setAttribute("data-no-autoreload", ""); else el("view").removeAttribute("data-no-autoreload");
}
window.addEventListener("jc-feedback-settled", holdReload);   /* Send, then Back before the reply */

/* HLF: the "?" (and footer Help) per screen: claiming / editing the home and the pin have their own Help sections */
function helpKey(){ return current === "claim" || current === "edit" ? "claim" : current === "pin" ? "pin" : current === "loop" ? "loop"
  : current === "invite" || current === "notice" || current === "waiting" ? "invite"   /* HCR-44: the invite's question, and its answer */
  : current === "myhome" && mhTab === "app" ? "homeapp" : "home"; }   /* APP: the App tab has its own Help section */   /* SGN: Stay in the loop (step 4) lives here now */

/* Re-render the current view in the other language without losing typed input. */
function rerender(){
  var vals = {};
  Array.prototype.forEach.call(document.querySelectorAll("#view input[id]"), function(i){ vals[i.id] = i.value; });
  show(current);
  Object.keys(vals).forEach(function(id){ if (el(id)) el(id).value = vals[id]; });
}

/* ---------- views ---------- */
var VIEWS = {
  claim: function(){ claimForm(false); },

  /* WFA: asked to join a full home and not answered yet: that home (My Home's own card), instead of an empty form. Asked
     for more than one: a card each, one button under them. */
  waiting: function(){
    var one = waiting.length === 1;
    var act = '<p class="help">' + esc(jcT(one ? "mh_wait_ends_1" : "mh_wait_ends")) + '</p>' +
      '<div class="row"><button class="btn ghost" type="button" id="claimOther">' + esc(jcT("mh_wait_btn")) + '</button></div>';
    el("view").innerHTML = '<h1>' + esc(jcT("claim_title")) + '</h1>' + waiting.map(function(h, i){
      return '<div class="panel' + (i ? ' section' : '') + '" data-waiting>' +
        '<div class="homehead">' + jcIcon("house", 34) +
          '<div class="homeline"><div><b dir="auto">' + esc(jcHomeLabel(h)) + '</b><span>' + esc(jcVillageName(cfg, h.village)) + '</span></div>' +
          '<p class="chip warn">' + esc(jcT("mh_wait_label")) + '</p></div></div>' +
        '<p>' + esc(jcT("mh_wait_text")) + '</p>' + (one ? act : '') + '</div>';
    }).join("") + (one ? '' : '<div class="panel section">' + act + '</div>');
    on("claimOther", function(){ goTop("claim"); });
  },
  edit: function(){ claimForm(true); },

  pin: function(){
    var h = home() || {};
    el("view").innerHTML =
      '<h1>' + esc(jcT("pin_title")) + '</h1>' +
      (h.pin_set_at ? '' : obStep("sgn_step_pin", 3)) +
      '<p class="sub">' + esc(jcT("pin_help")) + '</p>' +
      jcPinPickerHtml("map", "", " data-no-autoreload") +
      '<p class="help" style="margin-top:8px">' + esc(jcT("pin_privacy")) + '</p>' +
      msgBox() +
      '<div class="row section"><button class="btn" id="savePin" type="button">' + esc(jcT("pin_save")) + '</button>' +
        /* changing an existing pin can be abandoned; a first pin can't be skipped */
        (h.pin_set_at ? '<button class="btn ghost" id="cancelPin" type="button">' + esc(jcT("pin_cancel")) + '</button>' : '') +
      '</div>';
    var from = jcPinStart(cfg, keepCenter ? [keepCenter.lat, keepCenter.lng] : h.lat != null ? [h.lat, h.lng] : null, 19);
    /* "Find me" only moves the map — never sent or stored; the resident confirms the spot under the ring */
    var pm = map = jcPinPicker("map", { center: from.center, zoom: from.zoom, locateZoom: 19, onError: showErr,
      onBusy: function(b){ busy("locateBtn", b); }, alive: function(){ return map === pm; } });
    on("cancelPin", function(){ if (NEXT) location.href = NEXT; else show("myhome"); });
    on("savePin", function(){
      var p = map.getCenter();
      busy("savePin", true);
      rpc("jc_home_pin_set", { p_lat: p.lat, p_lng: p.lng }).then(function(m){
        if (!setMe(m)) return;
        var after = function(){
          if (NEXT) { location.href = NEXT; return; }   /* back to the event's sign-up */
          show("myhome");   /* its label already says "On the map" — no second flash (H3) */
        };
        /* SGN: a first pin ends the claim → step 4, then on. FRM-d row 10: sign-up ends on the Commons home (its Start
           Here cards), not My Home; a ?next= still wins */
        if (!h.pin_set_at) return obFinish(function(){ location.href = NEXT || "../"; });
        after();
      }, function(e){ busy("savePin", false); showErr(e.code); });
    });
  },

  /* Sub-menu (Zee, T5.2 polish): Home · Household · Account · App (APP, Zeeshan 2026-12-20) instead of one long
     scroll. The tab survives re-renders (save, language) and lives in ?tab=. */
  myhome: function(){
    var h = home() || {}, m = me(), members = h.members || [];   /* RCN: no home yet → only the Account tab is drawn */
    var acct = m.account || {};
    var body;
    if (mhTab === "household") {
      body =
        '<div class="panel">' +
          '<div class="homehead">' + jcIcon("house", 34) +
            '<div class="homeline"><div><b>' + esc(homeTitle()) + '</b><span>' + esc(jcVillageName(cfg, h.village)) + '</span></div>' +
            (h.pin_set_at ? '<p class="chip good">' + esc(jcT("mh_pin_set")) + '</p>' : '') + '</div></div>' +
          (h.pin_set_at ? '' : '<p class="status warn">' + esc(jcT("mh_pin_missing")) + '</p>') +
          '<div class="row">' +
            '<button class="btn ghost" type="button" id="toPin">' + esc(jcT(h.pin_set_at ? "mh_pin_btn" : "mh_pin_add")) + '</button>' +
            (members.length <= 1 ? '<button class="btn ghost" type="button" id="toEdit">' + esc(jcT("mh_fix")) + '</button>' : '') +
          '</div>' +
          /* R5b-1 (Zee Q7): the home's pets, one tap from My Home — only while Pets is open here */
          (jcDestOk("pets", m, cfg) ? '<div class="row"><a class="btn ghost" id="toPets" href="../pets/?tab=mine">' +
            jcIcon("pets", 18) + '<span dir="auto">' + esc(jcT("mh_my_pets")) + '</span>'  + '</a></div>' : '') +
        '</div>' +
        '<div class="section"><h2>' + esc(jcT("mh_lives")) + '</h2><div class="panel">' +
          '<ul class="members">' + members.map(function(x){
            return '<li><span>' + esc(x.name) + '</span>' + (x.you ? '<span class="tag">' + esc(jcT("mh_you")) + '</span>' : '') + '</li>';
          }).join("") + '</ul>' +
          '<div id="inviteOut"></div>' +
          '<button class="btn" type="button" id="invite">' + esc(jcT("mh_invite")) + '</button>' +
        '</div></div>' +
        '<div class="section" id="historySec" hidden><h2>' + esc(jcT("mh_history")) + '</h2><div id="history"></div></div>';
    } else if (mhTab === "app") {
      /* MHA (Zeeshan 2026-12-26): rows, as Organizer Tools → Community. Organizer Tools for organizers only; anyone else
         gets a quiet link under the list, so a newly given code still has a way in (Zee, 2026-11-06). The same rule as
         Organizer Tools' own door (admin.js canEnter): any admin role. */
      var organizer = jcIsAdmin(m);
      body = '<ul class="setrows" id="appRows">' +
          (organizer ? jcSetRowHtml("toAdmin", jcT("mh_organizer"), jcT("mha_org_d")) : '') +
          jcSetRowHtml(APP_ROW.notifications, jcT("wp_title"), jcT("mha_push_d")) +
          jcSetRowHtml(APP_ROW.bar, jcT("mha_bar"), jcT("mha_bar_d")) +
          (JC_THEME_ON ? jcSetRowHtml(APP_ROW.theme, jcT("mha_theme"), jcT("mha_theme_d")) : '') +
          jcSetRowHtml(APP_ROW.feedback, jcT("fb_title"), jcT("mha_fb_d")) + '</ul>' +
        (organizer ? '' : '<p class="help orglink"><a id="toAdmin" href="../admin/">' + esc(jcT("mh_have_code")) + '</a></p>');
    } else if (mhTab === "account") {
      body =
        /* who you are + Sign Out together, like the Account page; the name form is its own box so
           Sign Out never reads as a step of saving the name (Home UI review H2, 2026-11-25) */
        '<div class="panel signline">' +
          '<p class="who">' + esc(jcT("acct_signed_in_as")) + ' <b>' + esc(acct.email || state.email || "") + '</b></p>' +
          mcoOutHtml() +
        '</div>' + mcoHtml() +
        '<div class="panel section">' +
          '<label>' + esc(jcT("mh_name")) +
            '<input id="dname" type="text" maxlength="40" autocomplete="nickname" dir="auto" required></label>' +
          '<p class="help">' + esc(jcT("mh_name_help")) + '</p>' +
          '<button class="btn ghost" type="button" id="saveName">' + esc(jcT("mh_save")) + '</button>' +
        '</div>' +
        /* two danger zones: the delete text + DELETE box belong to Delete only, never read as Leave's (H1) */
        '<div class="section"><h2>' + esc(jcT("mh_leaving")) + '</h2>' +
          '<div class="panel danger-zone">' +
            '<button class="btn ghost danger" type="button" id="leave">' + esc(jcT("mh_leave")) + '</button>' +
          '</div>' +
          '<div class="panel danger-zone">' +
            '<p class="help">' + esc(jcT("mh_delete_help")) + '</p>' +
            '<label>' + esc(jcT("mh_delete_label")) +
              '<input id="delConfirm" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' +
            '<button class="btn ghost danger" type="button" id="delete">' + esc(jcT("mh_delete_btn")) + '</button>' +
          '</div>' +
        '</div>';
    }
    var screen = mhTab === "app" ? appScreen : null;
    var head = function(k){ return '<h1>' + esc(jcT(k)) + '</h1>' + msgBox(); };
    if (screen) el("view").innerHTML =
      screen === "notifications" ? head("wp_title") + pushHtml() + '<div class="section" id="digRow"></div>'
      : screen === "digest" ? head("dig_title") + digHtml()
      : screen === "bar" ? head("mha_bar") + shellHtml()
      : screen === "theme" ? head("mha_theme") + themeHtml()
      /* T5.3 feedback, FBR: the shared form (assets/feedback.js): the reason, contact permission, who reads it */
      : '<div id="fbSec">' + head("fb_title") + '<div class="section">' +
          jcFeedbackInline({ cfg: cfg, page: "home", email: acct.email || state.email || "" }) + '</div></div>';
    else el("view").innerHTML =
      '<h1 class="sr-only">' + esc(jcT("mh_title")) + '</h1>' +     /* the screen's name for screen readers */
      jcTabsHtml("mh-", MH_TABS, mhTab, function(t){ return jcT("mh_tab_" + t); }, jcT("mh_title"), "mhPanel") +
      msgBox() + '<div ' + jcTabPanel("mh-", mhTab, "mhPanel") + '>' + body + '</div>';
    if (!screen) jcTabsWire("mh-", MH_TABS, function(t){
      /* RCN: owed terms leave only Account open here (its Delete Account); another tab is the consent screen */
      if (t !== "account" && jcConsentNeeded(state && state.me) && jcGoConsentScreen()) return;
      if (el("dname")) draftName = el("dname").value;   /* an unsaved name survives a tab switch */
      mhTab = t; appScreen = null;
      jcSetUrl(t === "household" ? null : "tab=" + t);
      show("myhome");
    });

    /* defaultValue too: a prefilled field is not "being typed in" (update.js busy()) */
    if (el("dname")) {
      el("dname").value = el("dname").defaultValue = acct.display_name || "";
      if (draftName !== null) { el("dname").value = draftName; draftName = null; }
    }
    if (el("history")) loadHistory();
    on("toPin", function(){ show("pin"); });
    on("toEdit", function(){ show("edit"); });
    on("invite", doInvite);
    on("saveName", function(){
      if (!el("dname").value.trim()) return showErr("NAME_MISSING");   /* SN-2: required (the server refuses it too) */
      busy("saveName", true);
      rpc("jc_display_name_set", { p_name: el("dname").value }).then(function(m2){
        if (!setMe(m2)) return;
        show("myhome"); showOk(jcT("mh_saved"));
      }, function(e){ busy("saveName", false); showErr(e.code); });
    });
    if (organizer) on("toAdmin", function(){ location.href = "../admin/"; });
    Object.keys(APP_ROW).forEach(function(k){ on(APP_ROW[k], function(){ appGo(k); }); });
    jcFeedbackWire();   /* the draft lives in assets/feedback.js: it survives Back, a tab and a language switch */
    themeWire();
    wireShell();
    wirePush();
    pushLoad();
    if (screen === "notifications") dig.typed = "";   /* the code screen was left */
    if (screen === "notifications" || screen === "digest") { digRowPaint(); digWire(); digLoad(); }
    /* WP-b: this device stops getting this person's pushes first (never blocks: 3 s at most) */
    on("signOut", function(){
      busy("signOut", true);
      if (jcMcoUsed()) { if (el("signOutAll")) el("signOutAll").disabled = true; return jcMcoLeave(false); }
      jcPushForget().then(function(){ return jcDb.auth.signOut(); })
        .then(function(){ location.href = "../"; }, function(){ busy("signOut", false); showErr("NETWORK"); });
    });
    on("signOutAll", function(){ busy("signOutAll", true); el("signOut").disabled = true; jcMcoLeave(true); });
    mcoWire();
    on("leave", function(){
      if (!window.confirm(jcFmt("mh_leave_confirm", { h: homeTitle() }))) return;
      busy("leave", true);
      ifStillThem(function(){
        return rpc("jc_home_leave").then(function(m2){
          if (!setMe(m2)) return;
          onboard.planned = false;
          return obPlan(null).then(function(){ show("claim"); });
        });
      }).catch(function(e){ busy("leave", false); showErr(e.code); });
    });
    /* both delete buttons wait together: a second word must never race the first */
    var delLock = function(locked){ ["delete", "delAnyway"].forEach(function(id){ if (el(id)) el(id).disabled = locked; }); };
    var deleteAccount = function(btn, word, fail){
      busy(btn, true); delLock(true);
      ifStillThem(function(){
        return rpc("jc_account_delete", { p_confirm: word })
          .then(function(){ return jcMcoUsed() ? jcMcoLeave(false).then(function(){ return new Promise(function(){}); }) : jcPushForget(); })   /* WP-b: the server rows went with the account; drop the browser's too */
          .then(function(){ return jcDb.auth.signOut().catch(function(){}); })
          .then(function(){ location.href = "../"; });
      }).catch(function(e){ busy(btn, false); delLock(false); fail(e.code); });
    };
    /* LAD: the last community admin is warned in the panel, and may still delete with a second confirm word */
    var warnLastAdmin = function(){
      if (!el("delete")) return;
      el("msg").className = "msg";
      el("msg").textContent = "";
      if (el("delAnyway")) return el("delAnyway").scrollIntoView({ block: "center" });
      el("delete").parentNode.insertAdjacentHTML("beforeend",
        '<p class="help" id="delLastAdmin" role="alert">' + esc(jcT("hub_role_err_LAST_ADMIN")) + '</p>' +
        '<a class="btn ghost" id="delAdmins" href="../admin/?open=admins">' + esc(jcT("mh_delete_admins")) + '</a>' +
        '<p class="help">' + esc(jcT("mh_delete_no_admin")) + '</p>' +
        '<button class="btn ghost danger" type="button" id="delAnyway">' + esc(jcT("mh_delete_anyway")) + '</button>');
      on("delAnyway", function(){ deleteAccount("delAnyway", "DELETE_LAST_ADMIN", showErr); });
      el("delAnyway").scrollIntoView({ block: "center" });   /* clear of the bottom bar */
    };
    on("delete", function(){
      if (el("delConfirm").value.trim() !== "DELETE") return showErr("CONFIRM_REQUIRED");
      deleteAccount("delete", "DELETE", function(code){ if (code === "LAST_ADMIN") warnLastAdmin(); else showErr(code); });
    });
  },

  /* SGN step 4 (moved here from the account page; AHS contract row 4 content): optional, once, after the first pin.
     Why first; then by phone: iPhone in Safari → the Add to Home Screen steps (no Turn On: it can't work there);
     iPhone app, Android, desktop → Turn On (+ install steps, recommended); another Android browser or no push → open
     in Chrome / Safari first; blocked → where to fix it. Always Later. No "See the steps" link: the steps are here. */
  loop: function(){
    var dev = jcPushState(), p = jcInstallPlatform(), body, foot;
    var recommended = function(){
      return (p === "app" ? "" : '<p class="help">' + esc(jcT("ahs_recommended")) + '</p>' + jcInstallStepsHtml(p, { ghost: true })) +
        jcInstallWaHtml(p);
    };
    if (loop.on) {
      body = '<p class="status ok" id="loopState">' + esc(jcT("ahs_loop_on_ok")) + '</p>';
      foot = '<button class="btn" type="button" id="loopNext">' + esc(jcT("ahs_loop_continue")) + '</button>';
    } else {
      foot = '<button class="btn ghost" type="button" id="loopLater">' + esc(jcT("ahs_loop_later")) + '</button>';
      if (dev === "ios") body = jcInstallStepsHtml("iphone") + jcInstallWaHtml("iphone");
      else if (dev === "unsupported" || p === "android_other")
        body = '<p class="help" id="loopState">' + esc(jcT("ahs_loop_unsupported")) + '</p>' + jcInstallWaHtml(p);
      else if (dev === "denied")
        body = '<p class="status warn" id="loopState">' + esc(jcT(jcPushIos() ? "wp_denied_ios" : "wp_denied")) + '</p>' + recommended();
      /* the status or config read failed: still the step, minus Turn On (no key known to turn on with) */
      else if (loop.unknown) body = recommended();
      else body = '<button class="btn" type="button" id="loopOn">' + esc(jcT("wp_turn_on")) + '</button>' + recommended();
    }
    /* what Turn On switches on: the sections that are on here, by their own names (NTF-a) */
    var covers = jcPushGroups(cfg, me()).map(function(g){ return g.name; }).join(jcT("ahs_loop_sep"));
    el("view").innerHTML =
      '<h1>' + esc(jcT("ahs_loop_title")) + '</h1>' +
      obStep("sgn_step", obTotal()) +
      '<p class="sub">' + esc(jcT("ahs_loop_lede") + (covers ? " " + jcT("ahs_loop_covers").replace("{m}", function(){ return covers; }) : "")) + '</p>' +
      '<div class="panel jcstack" id="loop">' +
        '<p class="help" id="loopWhy">' + esc(jcT("ahs_why")) + '</p>' + body + msgBox() + digLoopHtml() + foot +   /* DIG-c2 */
      '</div>' + themeHtml();
    themeWire();
    jcInstallWire();
    on("loopOn", doLoopOn);
    on("loopLater", obLeave);
    on("loopNext", obLeave);
    digWire();
    if (loop.read && dig.st && dig.st.state) digLook(); else { loop.read = true; digLoad(); }   /* once per visit: drawn again, it keeps what it says */
    if (!loop.watch) { loop.watch = true; jcInstallOnChange(function(){
      if (current !== "loop" || loop.busy) return;
      var at = document.activeElement, id = at && el("digSec").contains(at) && at.id;   /* DIG-c2: someone may be typing the code */
      show("loop");
      if (id && el(id)) el(id).focus();
    }); }
  },

  /* one-off outcome screens (invite pending / invite error) */
  notice: function(arg){
    el("view").innerHTML =
      '<div class="panel">' + msgBox() +
        '<a class="btn" href="' + (home() ? "./" : "../") + '">' + esc(jcT(home() ? "mh_title" : "acct_continue")) + '</a></div>';
    if (arg.code) showErr(arg.code); else showOk(arg.text);
  }
};

/* ---------- MCO: My communities (docs/plans/MCO-contract.md), for a super admin only ---------- */
function mcoName(c){ return cfg && c === me().community && cfg.name_en ? (jcIsAr() && cfg.name_ar ? cfg.name_ar : cfg.name_en) : jcMcoName(c); }
/* Sign Out; with two communities signed in, two buttons under the email that say what they end */
function mcoOutHtml(){
  var one = '<button class="btn ghost" type="button" id="signOut">' + esc(jcT("acct_sign_out")) + '</button>', html = jcMcoOutHtml(me(), one);
  return html === one ? one : '<div class="row">' + html + '</div>';
}
/* the community this page is in, the others signed in on this device, then the ones that can be added */
function mcoLists(){
  var here = me().community, others = jcMcoOthers(me());
  return { here: here, others: others, add: JC_MCO_LIST.filter(function(c){ return c !== here && others.indexOf(c) < 0; }) };
}
function mcoHtml(){
  if (me().is_owner !== true) return "";
  var l = mcoLists();
  return '<div class="section" id="mcoSec"><h2>' + esc(jcT("mco_title")) + '</h2><ul class="setrows">' +
    '<li><div class="setrow mcohere" aria-current="true"><span><b dir="auto">' + esc(mcoName(l.here)) + '</b></span>' +
      '<p class="chip good">' + esc(jcT("mco_here")) + '</p></div></li>' +
    l.others.map(function(c){ return jcSetRowHtml("mcoGo-" + c, mcoName(c), jcT("mco_switch")); }).join("") +
    l.add.map(function(c){ return jcSetRowHtml("mcoAdd-" + c, jcT("mco_add"), mcoName(c)); }).join("") + '</ul></div>';
}
function mcoWire(){
  if (!el("mcoSec")) return;
  var l = mcoLists();
  l.others.forEach(function(c){ on("mcoGo-" + c, function(){ jcMcoGo(c); }); });
  document.querySelectorAll('#mcoSec [id^="mcoGo-"] b, #mcoSec [id^="mcoAdd-"] small').forEach(function(n){ n.dir = "auto"; });   /* names typed by an admin */
  l.add.forEach(function(c){ on("mcoAdd-" + c, function(){ location.href = "../account/?add=" + encodeURIComponent(c); }); });
  jcMcoNames([l.here].concat(l.others, l.add)).then(function(){
    l.others.forEach(function(c){ var name = document.querySelector("#mcoGo-" + c + " b"); if (name) name.textContent = mcoName(c); });
    l.add.forEach(function(c){ var s = document.querySelector("#mcoAdd-" + c + " small"); if (s) s.textContent = mcoName(c); });
  });
}

/* LGT-d: Light · Dark · Match Phone, on its own App screen and under the last sign-up step. Nothing if JC_THEME_ON is false */
function themeHtml(){
  if (!JC_THEME_ON) return "";
  return '<div class="panel section" id="themeSec"><fieldset><legend>' + esc(jcT("mha_theme_l")) + '</legend><div class="opts">' +
    ["light", "dark", "phone"].map(function(t){
      return '<button type="button" data-pick="' + t + '" aria-pressed="' + (jcTheme() === t) + '">' + esc(jcT("mha_pick_" + t)) + '</button>';
    }).join("") + '</div></fieldset><p class="help">' + esc(jcT("mha_theme_help")) + '</p></div>';
}
function themeWire(){
  Array.prototype.forEach.call(document.querySelectorAll("#themeSec [data-pick]"), function(b){
    b.addEventListener("click", function(){ jcThemeSet(b.dataset.pick); });
  });
}
document.addEventListener("jc-theme", function(){   /* a tap here, or a pick made in another open tab */
  Array.prototype.forEach.call(document.querySelectorAll("#themeSec [data-pick]"), function(b){
    b.setAttribute("aria-pressed", String(b.dataset.pick === jcTheme()));
  });
});

function claimForm(editing){
  var h = home() || {};
  if (editing) claimSel = { village: h.village, type: h.type };
  var villages = (cfg && cfg.villages) || [];
  el("view").innerHTML =
    '<h1>' + esc(jcT(editing ? "edit_title" : "claim_title")) + '</h1>' +
    (editing ? '' : obStep("sgn_step_claim", 2)) +
    '<form class="panel" id="form" novalidate>' +
      '<fieldset><legend>' + esc(jcT("claim_village")) + '</legend><div class="villages">' +
        villages.map(function(v){
          var name = jcLang() === "ar" && v.ar ? v.ar : v.en;
          var other = jcLang() === "ar" ? v.en : v.ar;
          var open = v.status === "delivered";
          return '<button type="button" class="choice" data-village="' + esc(v.key) + '"' +
            (open ? '' : ' disabled') + ' aria-pressed="' + (claimSel.village === v.key) + '"><b>' + esc(name) + '</b>' +
            '<small>' + esc(open ? (other || "") : jcFmt("claim_upcoming", { d: v.delivery || "" })) + '</small></button>';
        }).join("") +
      '</div>' +
      /* FBR: a village missing from the list goes to the person who runs Commons as Something's Wrong (sign-up only) */
      (editing ? '' : '<button class="btn quiet" type="button" id="villageMissing">' + esc(jcT("fbr_village_missing")) + '</button>') +
      '</fieldset>' +
      jcPillsHtml({ legend: jcT("claim_type"), attr: "data-type", pressed: claimSel.type,
        items: ["villa", "townhouse", "apartment"].map(function(t){ return { value: t, text: jcT("type_" + t) }; }) }) +
      '<label id="bldWrap"' + (claimSel.type === "apartment" ? '' : ' hidden') + '>' + esc(jcT("claim_building")) +
        '<input id="building" type="text" maxlength="20" autocomplete="off"></label>' +
      '<label><span id="numLabel">' + esc(jcT(claimSel.type === "apartment" ? "claim_number_apt" : "claim_number")) + '</span>' +
        '<input id="number" type="text" inputmode="text" maxlength="12" autocomplete="off" required></label>' +
      /* CNS (ROADMAP R8 Legal pack): claiming puts the home on the map, so the acknowledgement is required; not on edit */
      (editing ? '' : jcConsentBoxHtml("home_location", "../", homeAgreed)) +
      msgBox() +
      /* editing: Save + Cancel side by side, like Pin Your Home (H4) */
      (editing ? '<div class="row">' : '') +
      '<button class="btn" id="go" type="submit">' + esc(jcT(editing ? "edit_save" : "claim_continue")) + '</button>' +
      (editing ? '<button class="btn ghost" id="back" type="button">' + esc(jcT("pin_cancel")) + '</button></div>' : '') +
    '</form>';
  if (editing) {
    el("building").value = el("building").defaultValue = h.building || "";
    el("number").value = el("number").defaultValue = h.number || "";
  }
  /* no villages = the community config didn't load: say so, never an empty form */
  if (!villages.length) showErr("NETWORK");
  on("back", function(){ show("myhome"); });
  on("villageMissing", function(){ jcFeedbackOpen({ reason: "problem", page: "signup/village", cfg: cfg, text: jcT("fbr_village_text") }); });   /* FBR */
  if (!editing) el("cnsHome").addEventListener("change", function(){ homeAgreed = this.checked; });

  Array.prototype.forEach.call(document.querySelectorAll("[data-village]"), function(b){
    b.addEventListener("click", function(){
      claimSel.village = b.dataset.village;
      Array.prototype.forEach.call(document.querySelectorAll("[data-village]"), function(x){
        x.setAttribute("aria-pressed", String(x === b));
      });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-type]"), function(b){
    b.addEventListener("click", function(){
      claimSel.type = b.dataset.type;
      Array.prototype.forEach.call(document.querySelectorAll("[data-type]"), function(x){
        x.setAttribute("aria-pressed", String(x === b));
      });
      el("bldWrap").hidden = claimSel.type !== "apartment";
      el("numLabel").textContent = jcT(claimSel.type === "apartment" ? "claim_number_apt" : "claim_number");
    });
  });

  el("form").addEventListener("submit", function(ev){
    ev.preventDefault();
    if (!claimSel.village) return showErr("BAD_VILLAGE");
    if (!claimSel.type) return showErr("BAD_HOME_TYPE");
    if (!editing && !homeAgreed) return showErr("CNS_HOME_REQUIRED");
    busy("go", true);
    /* CNS: the acknowledgement is recorded first; if that fails, no claim */
    (editing ? Promise.resolve() : jcConsentRecord("home_location")).then(function(){
      return rpc(editing ? "jc_home_edit" : "jc_home_claim_v2", {   /* CGT: the gated claim */
        p_village: claimSel.village, p_type: claimSel.type,
        p_building: claimSel.type === "apartment" ? el("building").value : null,
        p_number: el("number").value
      });
    }).then(function(m){
      if (!setMe(m)) return;
      waiting = [];                       /* a home of their own ends their requests */
      show(editing ? "myhome" : "pin");
    }, function(e){
      if (window.jcAppOutdated && window.jcAppOutdated(e)) return busy("go", false);
      var fail = function(code){ busy("go", false); showErr(code); };
      if (e.code === "ALREADY_HAS_HOME" && !editing) return approvedMeanwhile(fail);
      fail(e.code);
    });
  });
}

/* "Our year" (UC-C3): events this home joined. Needs the Events module — while it
   is off (MODULE_OFF) the section simply stays hidden. */
function loadHistory(){
  rpc("jc_my_history").then(function(rows){
    if (current !== "myhome" || !el("history")) return;
    el("history").innerHTML = rows.length
      ? '<ul class="setrows">' + rows.map(function(r){
          var t = jcLang() === "ar" && r.title_ar ? r.title_ar : r.title_en, d = r.starts_at ? jcDateOf(r.starts_at, cfg) : "";
          return jcSetRowHtml("", t, jcIsDate(d) ? jcDayText(d, { weekday: undefined, year: "numeric" }) : "", false,
            "../events/?id=" + r.event_id);
        }).join("") + '</ul>'
      : '<div class="panel"><p class="help">' + esc(jcT("mh_history_none")) + '</p></div>';
    el("historySec").hidden = false;
  }, function(){ /* module off or offline: nothing to show */ });
}

/* ---------- R3a: bottom bar + start page (App tab, its own screen) ----------
   The draft lives here, not in the DOM: the switches are buttons, so unsaved choices must survive a
   tab switch and a language toggle by hand (like draftName). While unsaved, the section carries
   data-no-autoreload, so an update shows the banner instead of reloading. */
var shellDraft = null;   /* { order: [keys], on: [keys], start: key } */
function shellOffered(m){ return JC_DEST.filter(function(d){ return jcDestOk(d.key, m, cfg); }).map(function(d){ return d.key; }); }
/* the rows you choose from: every offered button, Organizer included for organizers (HDR-c) */
function shellChoices(m){ return shellOffered(m); }
function shellFromSaved(){
  var sh = jcShell(me(), cfg), order = sh.tabs.slice();
  shellChoices(me()).forEach(function(k){ if (order.indexOf(k) < 0) order.push(k); });
  /* a saved start page that's unavailable right now is kept (it comes back with its module) */
  return { order: order, on: sh.tabs.slice(), start: sh.saved ? sh.saved.start : "commons" };
}
function shellPicked(d){ return { tabs: d.order.filter(function(k){ return d.on.indexOf(k) >= 0; }), start: d.start }; }
function shellDirty(){ return !!shellDraft && JSON.stringify(shellPicked(shellDraft)) !== JSON.stringify(shellPicked(shellFromSaved())); }
function shellLi(k, i, d){
  var dest = jcDest(k), name = jcDestLabel(dest), on = d.on.indexOf(k) >= 0;
  return '<li data-dest="' + esc(k) + '"><span class="nm">' + jcIcon(dest.icon, 20) + '<span dir="auto">' + esc(name) + '</span></span>' +
    '<span class="acts"><button type="button" class="sw" role="switch" data-act="toggle" aria-checked="' + on + '" aria-label="' +
      esc(jcFmt("set_show", { x: name })) + '"' + (!on && d.on.length >= jcBarMax(me()) ? ' disabled' : '') + '>' +
      esc(jcT(on ? "set_on" : "set_off")) + '</button>' +
    '<button type="button" class="mv" data-act="up" aria-label="' + esc(jcFmt("set_up", { x: name })) + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
    '<button type="button" class="mv" data-act="down" aria-label="' + esc(jcFmt("set_down", { x: name })) + '"' + (i === d.order.length - 1 ? ' disabled' : '') + '>↓</button></span></li>';
}
function shellHtml(){
  if (!shellDraft) shellDraft = shellFromSaved();
  var d = shellDraft, starts = shellOffered(me()).concat("home");
  var checked = jcDestOk(d.start, me(), cfg) ? d.start : "commons";
  return '<div class="section" id="shellSec"' + (shellDirty() ? ' data-no-autoreload' : '') + '>' +
    '<div class="panel"><p class="help">' + esc(jcFmt("set_help", { n: jcBarMax(me()) })) + '</p>' +
      '<ol class="shellrows">' + d.order.map(function(k, i){ return shellLi(k, i, d); }).join("") +
        '<li class="fixed"><span class="nm">' + jcIcon("house", 20) + '<span>' + esc(jcT("tab_my_home")) + '</span></span>' +
          '<span class="help">' + esc(jcT("set_home_fixed")) + '</span></li></ol>' +
      (d.on.length >= jcBarMax(me()) ? '<p class="help" id="shellFull">' + esc(jcT("set_full")) + '</p>' : '') +
      '<fieldset class="starts"><legend>' + esc(jcT("set_start")) + '</legend>' + starts.map(function(k){
        return '<label class="radio"><input type="radio" name="startPage" id="start-' + esc(k) + '" value="' + esc(k) + '"' +
          (k === checked ? ' checked' : '') + '><span dir="auto">' + esc(jcDestLabel(jcDest(k))) + '</span></label>';
      }).join("") + '</fieldset>' +
      '<p class="help">' + esc(jcT("set_start_help")) + '</p>' +
      '<p class="msg" id="shellMsg" role="alert"></p>' +
      '<button class="btn" type="button" id="saveShell">' + esc(jcT("set_save")) + '</button>' +
      '<details class="install" id="install"><summary>' + esc(jcT("inst_title")) + '</summary><ul class="helplist">' +
        ["inst_iphone", "inst_android", "inst_signin", "inst_reset"].map(function(k){ return '<li>' + jcInstallItem(k) + '</li>'; }).join("") +
      '</ul></details>' +
    '</div></div>';
}
function shellMsg(ok, text){ var m = el("shellMsg"); if (m) { m.className = "msg " + (ok ? "ok" : "err"); m.textContent = text; } }
function wireShell(){
  var sec = el("shellSec");
  if (!sec) return;
  sec.addEventListener("click", function(e){
    var b = e.target.closest ? e.target.closest("button[data-act]") : null;
    if (!b || b.disabled) return;
    var d = shellDraft, k = b.closest("li").dataset.dest, act = b.dataset.act, i = d.order.indexOf(k), j;
    if (act === "toggle") {
      j = d.on.indexOf(k);
      if (j >= 0) d.on.splice(j, 1); else if (d.on.length < jcBarMax(me())) d.on.push(k);
    } else {
      j = act === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= d.order.length) return;
      d.order[i] = d.order[j]; d.order[j] = k;
    }
    var open = el("install") && el("install").open;
    sec.outerHTML = shellHtml();             /* only this section: typed text elsewhere is untouched */
    if (open) el("install").open = true;
    wireShell();
    var again = document.querySelector('#shellSec li[data-dest="' + k + '"] [data-act="' + act + '"]');
    if (again && again.disabled) again = document.querySelector('#shellSec li[data-dest="' + k + '"] [data-act="toggle"]');
    if (again) again.focus();                /* keyboard and screen-reader users stay on the row */
  });
  Array.prototype.forEach.call(sec.querySelectorAll('input[name="startPage"]'), function(r){
    /* click as well as change: a saved start page that's switched off shows Commons checked, and
       tapping the already-checked Commons fires no change — it must still clear it (review) */
    var pick = function(){
      shellDraft.start = r.value;
      if (shellDirty()) sec.setAttribute("data-no-autoreload", ""); else sec.removeAttribute("data-no-autoreload");
    };
    r.addEventListener("change", pick);
    r.addEventListener("click", pick);
  });
  on("saveShell", saveShell);
}
/* jc_prefs_set replaces the WHOLE prefs object: read it fresh, change only `shell`, keep every
   other key as it is (premortem #1). Saved choices that aren't offered right now (a module
   switched off) stay saved and come back with the module (R4 C3). */
function saveShell(){
  var d = shellDraft;
  busy("saveShell", true);
  rpc("jc_me_get").then(function(fresh){
    var prefs = fresh && fresh.account && fresh.account.prefs, next = {};
    if (prefs && typeof prefs === "object" && !Array.isArray(prefs)) Object.keys(prefs).forEach(function(k){
      if (k !== "__proto__") next[k] = prefs[k];        /* an own "__proto__" key would re-prototype `next` (security review) */
    });
    var old = jcShellSaved(fresh), offered = shellOffered(fresh), tabs = shellPicked(d).tabs, known = offered.slice();
    if (old) {
      /* back in its old place, so a full bar doesn't push it off the end when it returns (review) */
      old.tabs.forEach(function(k, i){ if (k !== "admin" && offered.indexOf(k) < 0 && tabs.indexOf(k) < 0) tabs.splice(Math.min(i, tabs.length), 0, k); });
      old.known.forEach(function(k){ if (known.indexOf(k) < 0) known.push(k); });
    }
    /* a role that changed while Settings was open: never save more than the bar can show (review LOW-1);
       switched-off buttons kept in place above still count, as before */
    var cap = jcBarMax(fresh) + tabs.filter(function(k){ return offered.indexOf(k) < 0; }).length;
    tabs = tabs.slice(0, cap);
    next.shell = { v: 1, tabs: tabs, start: d.start, known: known, hdr: 1 };   /* hdr: Organizer is a choice in this save (nav.js HDR-c) */
    return rpc("jc_prefs_set", { p_prefs: next });
  }).then(function(m){
    if (!setMe(m)) return;
    JC_ME = m;
    shellDraft = null;
    paint();                                  /* the bar, redrawn from what was saved */
    holdReload();
    var sec = el("shellSec");
    if (!sec) return;
    sec.outerHTML = shellHtml();              /* only this section: the reader keeps their place (review) */
    wireShell();
    shellMsg(true, jcT("set_saved"));
    el("saveShell").focus();
  }, function(e){ busy("saveShell", false); shellMsg(false, jcErrText(e)); });
}

/* ---------- WP-b: Notifications (App tab, its own screen) ----------
   pushSt = jc_push_status for this device ({ public_key, this_device, devices, kinds }), read once per page load
   (pushLoad), which also re-syncs an existing subscription. The section redraws on its own (pushPaint), so a
   half-edited bottom bar or typed name elsewhere is untouched. Same panel and switch rows as #shellSec. */
/* the module → kinds table and the first-Turn-On rule live in assets/push.js (shared with the sign-up step, AHS) */
var PUSH_MODULES = JC_PUSH_MODULES;
var pushSt = null, pushLoading = null, pushBusy = false;
function pushLoad(){
  if (pushLoading) return pushLoading;
  pushLoading = jcPushStatus().then(function(st){
    pushSt = st || {};
    return jcPushElsewhere(pushSt, me()).then(function(c){
      pushSt.elsewhere = c;
      if (c) return;                          /* MCO: they are the other community's; opening this page never moves them */
      /* a re-sync that fails (RATE_LIMITED, offline) is silent: the next visit tries again */
      return jcPushResync(pushSt.public_key).then(function(st2){ if (st2) { pushSt = st2; jcMcoPushSeen(st2); } }, function(){});
    });
  }, function(){ pushSt = { error: true }; }).then(pushPaint);
  return pushLoading;
}
function pushGroups(){ return jcPushGroups(cfg, me()); }
function pushKindList(){ return jcPushKindList(cfg, me()); }
/* AHS: beside Turn On, this browser's install steps (recommended, not required); nothing inside the Home Screen app */
function pushInstallHtml(){
  var p = jcInstallPlatform();
  if (p === "app" || p === "iphone") return "";
  return '<div class="ahsrec" id="pushInstall">' + (p === "android_other" ? "" : '<p class="help">' + esc(jcT("ahs_recommended")) + '</p>') +
    jcInstallStepsHtml(p, { ghost: true }) + jcInstallWaHtml(p) + jcInstallLinkHtml("../", p !== "android_other") + '</div>';
}
var pushInstallWatch = false;
/* a module's group is an accordion: the groups the person opened, kept through every redraw and a language switch;
   a fresh visit to the screen (appGo, or a page load) starts with all closed. Never stored. */
var pushOpen = {};
/* "3 notifications": Arabic has its own word for one, two, 3 to 10, and more */
function pushCountText(n){ return jcFmt(n === 1 ? "wp_n_1" : n === 2 ? "wp_n_2" : n <= 10 ? "wp_n_few" : "wp_n_many", { n: n }); }
/* one group: the heading (opens and closes it) with the module's switch beside it, then each kind's name with when it is
   sent. on = the kinds switched on, or null = no switches (only to read) */
function pushGroupHtml(g, on){
  var title = g.name, open = !!pushOpen[g.key], total = g.kinds.length;
  var have = on ? g.kinds.filter(function(k){ return on.indexOf(k) >= 0; }).length : 0, all = have === total;
  var count = !on ? pushCountText(total) : all ? jcT("wp_count_all") : have ? jcFmt("wp_count_some", { n: have, t: total }) : jcT("wp_count_none");
  function sw(attr, key, yes, label, desc){
    return !on ? "" : '<button type="button" class="sw" role="switch" data-' + attr + '="' + key + '" aria-checked="' + yes +
      '" aria-describedby="' + desc + '" aria-label="' + esc(label) + '"' + (pushBusy ? ' disabled' : '') + '>' +
      esc(jcT(yes ? "wp_sw_on" : "wp_sw_off")) + '</button>';
  }
  return '<div class="shellrows pushgroup" data-mod="' + g.key + '"><div class="modhead"><h2 class="nm pushhead">' +
    '<button type="button" class="pushtog" id="pushTog-' + g.key + '" aria-expanded="' + open + '" aria-controls="pushList-' + g.key + '">' +
      jcIcon(g.icon, 20) + '<span class="pushtitle"><span class="pushmod">' + esc(title) + '</span> ' +
      '<span class="help pushcount" id="pushCount-' + g.key + '">' + esc(count) + '</span></span>' + JC_CHEVRON + '</button></h2>' +
    sw("mod", g.key, all, jcT("wp_mod_all").replace("{m}", title), "pushCount-" + g.key) + '</div>' +
    '<ol class="shellrows" id="pushList-' + g.key + '"' + (open ? '' : ' hidden') + '>' + g.kinds.map(function(k){
      var name = jcT("wp_kind_" + k);
      return '<li class="pushkind" data-kind="' + k + '"><div class="nm"><div><div class="pushname">' + esc(name) + '</div>' +
        '<p class="help pushwhen" id="pushWhen-' + k + '">' + esc(jcT("wp_when_" + k)) + '</p></div></div>' +
        sw("kind", k, !!on && on.indexOf(k) >= 0, name, "pushWhen-" + k) + '</li>';
    }).join("") + '</ol></div>';
}
function pushHtml(){
  var dev = jcPushState(), s = pushSt, here = !!(s && s.this_device && dev === "ok"), body = "";
  var say = function(cls, k){ return '<p class="' + cls + '" id="pushState">' + esc(jcT(k)) + '</p>'; };
  /* AHS: iPhone in Safari → Step 1 Add to Home Screen → Step 2 open from the icon and sign in → Step 3 Turn On (no
     button here: it can't work in Safari); Android / desktop → Turn On now, installing recommended beside it */
  if (dev === "ios") {
    body = say("help", "wp_ios") + jcInstallStepsHtml("iphone") + '<p class="help">' + esc(jcT("ahs_already")) + '</p>' +
      jcInstallWaHtml("iphone") + jcInstallLinkHtml("../", true);
  } else if (dev === "unsupported") body = say("help", "wp_unsupported");
  else if (dev === "denied") body = say("status warn", jcPushIos() ? "wp_denied_ios" : "wp_denied");
  else if (!s) body = say("help", "wp_checking");
  else if (s.error) body = say("status warn", "wp_load_err");
  else if (!s.public_key) body = say("help", "wp_soon");
  else if (here) body = say("status ok", "wp_on_here");
  else body = (s.elsewhere ? '<p class="help" id="pushState">' + esc(jcFmt("mco_push_other", { c: mcoName(s.elsewhere), d: mcoName(me().community) })) + '</p>'
      : say("help", "wp_off_here")) +
    '<button class="btn" type="button" id="pushOn"' + (pushBusy ? ' disabled' : '') + '>' + esc(jcT("wp_turn_on")) + '</button>' + pushInstallHtml();
  /* NTF-a: what is sent and when. With a device on: switches. Before that (also on iPhone Safari, blocked, unsupported):
     the same list to read, under the way to turn it on. Not while checking (it would flash before the switches) or
     before the community has a key (nothing is sent yet). */
  var live = !!(s && !s.error && s.devices > 0), groups = live || (s && (s.error || s.public_key)) ? pushGroups() : [];
  if (groups.length) body += '<p class="help" id="pushQuiet">' + esc(jcT("wp_quiet")) + '</p>' +
    '<div id="' + (live ? "pushKinds" : "pushInfo") + '">' + groups.map(function(g){ return pushGroupHtml(g, live ? s.kinds || [] : null); }).join("") + '</div>';
  /* WP-c: Send Me a Test (jc_push_test queues a test for this person's devices; the sender runs every minute) */
  if (here) body += '<div class="row"><button class="btn ghost" type="button" id="pushTest"' + (pushBusy ? ' disabled' : '') + '>' + esc(jcT("wp_test")) + '</button>' +
    '<button class="btn ghost" type="button" id="pushOff"' + (pushBusy ? ' disabled' : '') + '>' + esc(jcT("wp_turn_off")) + '</button></div>';
  return '<div class="section" id="pushSec"><div class="panel">' + body +
    '<p class="msg" id="pushMsg" role="alert"></p></div></div>';
}
function pushPaint(ok, text, focusSel){
  var sec = el("pushSec");
  if (!sec) return;
  /* a heading pressed meanwhile (they work during a save) keeps the focus */
  var at = document.activeElement;
  if (at && at.classList.contains("pushtog") && sec.contains(at)) focusSel = "#" + at.id;
  sec.outerHTML = pushHtml();
  wirePush();
  if (text) { var m = el("pushMsg"); m.className = "msg " + (ok ? "ok" : "err"); m.textContent = text; }
  var f = focusSel && (document.querySelector(focusSel) || el("pushState"));
  if (f) { if (f.id === "pushState") f.tabIndex = -1; f.focus(); }
}
/* a failed Turn On / Turn Off: say why (fallback = that action's own sentence); focus goes back to the button,
   else to the state line (review: focus was dropped to the page) */
function pushFail(fallback){
  return function(e){
    pushBusy = false;
    var c = e && e.code;
    pushPaint(false, c === "RATE_LIMITED" ? jcT("wp_rate") : c === "PUSH_DISMISSED" ? jcT("wp_dismissed")
      : c === "PUSH_DENIED" ? "" : c && c !== "UNKNOWN" && c !== "NETWORK" ? jcErrText(e) : jcT(fallback),
      el("pushOn") || el("pushOff") ? "#pushOn, #pushOff" : "#pushState");
  };
}
function wirePush(){
  jcInstallWire();
  if (!pushInstallWatch) { pushInstallWatch = true; jcInstallOnChange(function(){ if (!pushBusy) pushPaint(); }); }
  on("pushOn", function(){
    if (pushBusy) return;
    /* first device of an account that never chose kinds → every kind it may have, On (jcPushTurnOnFirst, push.js) */
    var go = jcPushTurnOnFirst(pushSt.public_key, pushKindList());   /* asks for permission now, inside the tap */
    pushBusy = true; busy("pushOn", true);
    go.then(function(r){
      pushBusy = false; pushSt = r.st;
      if (r.kindsFailed) pushPaint(false, jcT("wp_on_kinds_fail"), "#pushKinds .pushtog");
      else pushPaint(true, jcT("wp_on_ok"), "#pushKinds .pushtog");
    }, pushFail("wp_on_fail"));
  });
  on("pushTest", function(){
    if (pushBusy) return;
    pushBusy = true; busy("pushTest", true);
    rpc("jc_push_test", {}).then(function(){ pushBusy = false; pushPaint(true, jcT("wp_test_ok"), "#pushTest"); }, function(e){
      pushBusy = false;
      var c = e && e.code;
      pushPaint(false, c === "RATE_LIMITED" ? jcT("wp_rate") : c === "NO_DEVICE" ? jcT("wp_test_no_device") : jcT("wp_test_fail"), "#pushTest");
    });
  });
  on("pushOff", function(){
    if (pushBusy) return;
    pushBusy = true; busy("pushOff", true);
    jcPushTurnOff().then(function(st){ return st || rpc("jc_push_status", { p_endpoint: null }); })
      .then(function(st){ pushBusy = false; pushSt = st; pushPaint(true, jcT("wp_off_ok"), "#pushOn"); }, pushFail("wp_off_fail"));
  });
  var groups = el("pushKinds") || el("pushInfo");
  /* a heading: only shows or hides its own list (changed in place, so a message and the focus stay) */
  if (groups) groups.addEventListener("click", function(e){
    var t = e.target.closest ? e.target.closest(".pushtog") : null;
    if (!t) return;
    var open = t.getAttribute("aria-expanded") !== "true", mod = t.id.slice("pushTog-".length);
    pushOpen[mod] = open;
    t.setAttribute("aria-expanded", String(open));
    el("pushList-" + mod).hidden = !open;
    t.focus();                           /* Safari doesn't focus a tapped button: pushPaint reads it */
  });
  var list = el("pushKinds");
  if (list) list.addEventListener("click", function(e){
    var b = e.target.closest ? e.target.closest("button[data-kind], button[data-mod]") : null;
    if (!b || b.disabled || pushBusy) return;
    /* an organizer kind this person can no longer choose (demoted since) is dropped: the server refuses the whole save
       with it. A section that is only switched off keeps its choices. */
    var cur = (pushSt.kinds || []).filter(function(k){
      var m = PUSH_MODULES.filter(function(x){ return x.kinds.some(function(y){ return y.k === k && y.org; }); })[0];
      return !m || jcPushOrg(m, me());
    }), sel;
    if (b.dataset.mod) {                 /* a module's heading: all of its kinds on, or (when all are on) all off */
      var g = pushGroups().filter(function(x){ return x.key === b.dataset.mod; })[0];
      if (!g) return;
      var allOn = g.kinds.every(function(k){ return cur.indexOf(k) >= 0; });
      cur = cur.filter(function(k){ return g.kinds.indexOf(k) < 0; });
      if (!allOn) cur = cur.concat(g.kinds);
      sel = '#pushKinds button[data-mod="' + g.key + '"]';
    } else {
      var k = b.dataset.kind, i = cur.indexOf(k);
      if (i >= 0) cur.splice(i, 1); else cur.push(k);
      sel = '#pushKinds button[data-kind="' + k + '"]';
    }
    var next = jcPushAllKinds().filter(function(x){ return cur.indexOf(x) >= 0; });
    pushBusy = true;
    Array.prototype.forEach.call(list.querySelectorAll(".sw"), function(x){ x.disabled = true; });
    jcPushPrefsSave(next).then(function(r){
      pushBusy = false;
      pushSt.kinds = r.kinds || next; pushSt.devices = r.devices;
      pushPaint(true, jcT("wp_saved"), sel);
    }, function(err){ pushBusy = false; pushPaint(false, jcErrText(err), sel); });
  });
}

function doInvite(){
  busy("invite", true);
  rpc("jc_invite_create").then(function(r){
    busy("invite", false);
    var link = location.origin + location.pathname + "?invite=" + encodeURIComponent(r.token);
    var when = new Date(r.expires_at).toLocaleString(jcLang() === "ar" ? "ar-AE-u-nu-latn" : "en-GB",
                                                     { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    el("inviteOut").innerHTML =
      '<p class="help">' + esc(jcFmt("mh_invite_help", { d: when })) + '</p>' +
      '<p class="invitebox" id="inviteLink">' + esc(link) + '</p>' +
      '<div class="row"><button class="btn ghost" type="button" id="copyLink">' + esc(jcT("mh_copy")) + '</button>' +
        (navigator.share ? '<button class="btn ghost" type="button" id="shareLink">' + esc(jcT("mh_share")) + '</button>' : '') +
        '<button class="btn" type="button" id="doneInvite">' + esc(jcT("adm_done")) + '</button>' +
      '</div>';
    var sent = false;
    on("copyLink", function(){
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject())
        .then(function(){ el("copyLink").textContent = jcT("mh_copied"); sent = true; }, function(){});
    });
    on("shareLink", function(){ navigator.share({ title: homeTitle(), url: link }).then(function(){ sent = true; }, function(){}); });
    on("doneInvite", function(){
      if (!sent && !window.confirm(jcT("adm_done_confirm"))) return;
      el("inviteOut").innerHTML = "";
    });
  }, function(e){ busy("invite", false); showErr(e.code); });
}

/* Ask before joining (security review PR #21): one tap on a link must never pull
   someone into a household. The server reveals the home only on accept, so the
   question is generic. */
function acceptInvite(){
  var token = INVITE;
  INVITE = null;
  jcSetUrl(null);  /* single use: drop it from the URL */
  current = "invite";
  jcHelp(helpKey());
  el("view").innerHTML =
    '<h1>' + esc(jcT("invite_title")) + '</h1>' +
    (onboard.invite ? obStep("sgn_step", 2) : '') +       /* SGN: an invitee's "home" step */
    '<div class="panel"><p class="sub">' + esc(jcT("invite_ask")) + '</p>' +
      jcConsentBoxHtml("home_location", "../", homeAgreed) + msgBox() +
      '<button class="btn" type="button" id="inviteYes">' + esc(jcT("invite_yes")) + '</button>' +
      '<button class="btn ghost" type="button" id="inviteNo">' + esc(jcT("invite_no")) + '</button></div>';
  on("inviteNo", function(){ onboard.invite = false; show(home() ? "myhome" : noHomeView()); });   /* SGN: now the 4-step path */
  el("cnsHome").addEventListener("change", function(){ homeAgreed = this.checked; });
  /* CNS: joining a home puts you on the map too: the same required acknowledgement, recorded before the accept */
  on("inviteYes", function(){
    if (!homeAgreed) return showErr("CNS_HOME_REQUIRED");
    busy("inviteYes", true);
    jcConsentRecord("home_location").then(function(){ return doAccept(token); },
                                          function(e){ busy("inviteYes", false); showErr(e.code); });
  });
}

function joined(m){
  if (!setMe(m)) return;
  waiting = [];
  var after = function(){
    mhTab = "household";
    jcSetUrl("tab=household");
    show("myhome");
    showOk(jcFmt("invite_joined", { h: homeTitle() }));
  };
  if (onboard.invite) return obFinish(after);   /* SGN: had no home before → step 4 last, then the household */
  after();
}
/* SMF, WFA: "you already belong to a home" on a page that opened without one: an admin approved them a moment ago, and
   "leave it first" would be wrong. Read the account again and show the home, or the pin step when nobody has put it on
   the map yet; fail(code) when that can't be done. */
function approvedMeanwhile(fail){
  return rpc("jc_me_get").then(function(m){
    if (!m || !m.home) return fail("UNKNOWN");
    if (m.home.pin_set_at) return joined(m);
    if (!setMe(m)) return;
    waiting = [];
    onboard.invite = false;   /* an invitee's three steps have no pin step */
    show("pin");
  }, function(e){ fail(e.code); });
}

function doAccept(token){
  return rpc("jc_invite_accept_v2", { p_token: token }).then(function(r){   /* CGT: the gated accept */
    if (r && r.status === "joined") return joined(r.me);
    show("notice", { text: jcT("invite_pending") });
  }, function(e){
    /* CGT: out of date → stay on the invite with the banner on top, and put the token back on the URL so the reload
       the banner does comes back to this same question (it is single use only once answered) */
    if (window.jcAppOutdated && window.jcAppOutdated(e)) { busy("inviteYes", false); jcSetUrl("invite=" + encodeURIComponent(token)); return; }
    var fail = function(code){ show("notice", { code: code }); };
    if (e.code === "ALREADY_HAS_HOME" && !home()) return approvedMeanwhile(fail);
    fail(e.code);
  });
}

/* ---------- SGN: the sign-up steps on this page ---------- */
function obTotal(){ return (onboard.invite ? 3 : 4) - (onboard.skip ? 1 : 0); }
function obStep(key, n){ return '<p class="sub" id="sgnStep">' + esc(jcFmt(key, { n: n, t: obTotal() })) + '</p>' + jcStepBar(n, obTotal()); }
/* a read that hangs never holds the first screen: after 4 s it counts as unreadable, null (code review M1) */
function orNull(read){ return Promise.race([read, new Promise(function(r){ setTimeout(function(){ r(null); }, 4000); })]); }
/* this device's push status, once, before the first onboarding screen (cfgRead: the config read in flight, or null =
   use cfg). Never fails: an unreadable status still shows step 4, without Turn On (AHS row 4). */
function obPlan(cfgRead){
  if (onboard.planned) return Promise.resolve();
  var read = jcPushStatus().then(function(s){ return s && typeof s === "object" && !Array.isArray(s) ? s : null; }, function(){ return null; });
  return Promise.all([orNull(read), cfgRead || cfg]).then(function(r){
    var s = r[0];
    onboard.planned = true;
    onboard.skip = !!(s && (!s.public_key || (s.this_device && jcPushState() === "ok")));
    /* no config = no kinds to switch on: Turn On would look done with every kind off (AHS code review M2) */
    loop.unknown = !s || !r[1];
    loop.st = loop.unknown ? null : s;
  }).catch(function(){ onboard.planned = false; });
}
/* the end of the home step: step 4 unless it is skipped (or the plan never read), then `after` */
function obFinish(after){
  if (!onboard.planned || onboard.skip) return after();
  loop.after = after; loop.on = false; loop.read = false;
  show("loop");
}
/* Later or Continue. A digest being turned off is waited for (4 s at most): leaving would cut it short, and the
   email would stay on. If it fails, the step stays and says so; the next press leaves */
function obLeave(e){
  if (!dig.busy || !dig.ending) return obDone();
  var b = e.currentTarget;
  b.disabled = true;
  orNull(dig.ending.then(function(){ return true; }, function(){ return false; })).then(function(ok){
    if (ok === false) b.disabled = false; else obDone();
  });
}
function obDone(){ var f = loop.after; loop.after = null; if (f) f(); else show("myhome"); }
/* Turn On from step 4: the same first-device rule as the Notifications section (jcPushTurnOnFirst) */
function doLoopOn(){
  if (loop.busy || !loop.st) return;
  var go = jcPushTurnOnFirst(loop.st.public_key, jcPushKindList(cfg, me()));   /* the prompt, inside the tap */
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

/* ---------- WFA: waiting for an admin's approval ---------- */
/* asked only for someone without a home. null = couldn't be read (also while the server doesn't have it yet) */
function readWaiting(){
  return orNull(rpc("jc_home_waiting").then(function(l){
    return Array.isArray(l) ? l.filter(function(h){ return h && h.number; }) : null;
  }, function(){ return null; }));
}
function noHomeView(){ return waiting.length ? "waiting" : "claim"; }
/* back in front with the card showing: approved → the home, declined → the form. Unreadable: the card stays */
var waitChecking = false;
function waitCheck(){
  if (current !== "waiting" || waitChecking) return;
  waitChecking = true;
  Promise.all([rpc("jc_me_get"), readWaiting()]).then(function(r){
    waitChecking = false;
    if (current !== "waiting") return;
    if (r[0] && !setMe(r[0])) return;   /* before the list: it may be somebody else's too */
    if (r[0] && r[0].home) return joined(r[0]);
    if (!r[1] || JSON.stringify(r[1]) === JSON.stringify(waiting)) return;
    waiting = r[1];
    show(noHomeView());
  }, function(){ waitChecking = false; });
}
document.addEventListener("visibilitychange", function(){ if (!document.hidden) waitCheck(); });
window.addEventListener("pageshow", function(e){ if (e.persisted) waitCheck(); });

/* ---------- boot ---------- */
function paint(){
  jcFooter("../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  jcLockup(cfg, state && state.me && state.me.community);
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcT("mh_title") + " — " + name;
  if (state && state.status === "member") jcTabBar("../", "home", cfg);
  jcHelp(helpKey());
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(jcLang() === "ar" ? "en" : "ar");
  paint();
  if (current && current !== "notice" && current !== "invite") rerender();
});

jcSetLang(jcLang());
paint();
jcHit("home");
jcPageState().then(function(s){
  state = s;
  var back = INVITE ? "../home/?invite=" + INVITE : "../home/";
  if (s.status === "signed_out") {
    /* invitees are usually new: start them at Join; everyone else at Sign in */
    location.replace("../account/?" + (INVITE ? "view=join&" : "") + "next=" + backTo(back));
    return;
  }
  if (s.status === "not_member") {
    location.replace("../account/?view=join&next=" + backTo(back));
    return;
  }
  sessionUser(s.email).then(function(id){ drawnFor = id; }, function(){});
  onboard.invite = !!INVITE && !home();
  var onboarding = !home() || !home().pin_set_at;   /* claim, first pin, or an invitee's first home: counter + step 4 */
  var cfgRead = jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; });
  return Promise.all([cfgRead, onboarding ? obPlan(cfgRead) : null, home() ? [] : readWaiting()]).then(function(r){
    cfg = r[0];
    waiting = r[2] || [];
    paint();
    if (INVITE) return acceptInvite();
    /* RCN: owed terms and sent here to delete the account: the Account tab, even before a home is claimed or pinned */
    if (mhTab === "account" && jcConsentNeeded(s.me)) return show("myhome");
    if (!home()) return show(noHomeView());
    show(VIEW === "pin" || !home().pin_set_at ? "pin" : "myhome");
    if (el("fbBody")) el("fbBody").focus();   /* the feedback link lands in the message box */
  });
}, function(e){
  el("view").innerHTML = '<div class="panel">' + msgBox() + '</div>';
  showErr(e.code || "UNKNOWN");
});
