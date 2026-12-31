/* admin/admins.js: admins at every level, invite, accept. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- admins at every level (R4b-1a; server R4a-2 / R4a-3) ---------- */
function adShape(d){
  d = hObj(d) || {};
  return {
    admins: (Array.isArray(d.admins) ? d.admins : []).filter(hObj).map(function(a){
      return Object.assign({}, a, { via: Array.isArray(a.via) ? a.via : [] });
    }),
    links: (Array.isArray(d.links) ? d.links : []).filter(hObj)
  };
}
/* every level's list in one go. keep: the links on screen survive the reload (a NOT_FOUND re-read);
   then() runs after the redraw, so a message it draws survives */
function loadAdmins(then, keep){
  adErr = null;
  var list = adScopes();
  return Promise.all(list.map(function(s){ return rpc("jc_module_admins_list", { p_scope: s }); })).then(function(r){
    if (current !== "admins") return;
    ad = {};
    list.forEach(function(s, i){ ad[s] = adShape(r[i]); });
    adLinks = keep || {}; if (!keep) adSent = {}; VIEWS.admins();
    if (then) then();
  }, function(e){
    if (current !== "admins") return;
    if (e.code === "NOT_ADMIN") return fail(e);
    adErr = e.code || "UNKNOWN"; VIEWS.admins();           /* never a "Working…" that stays (code review L1) */
  });
}
function adMsg(code){ jcShowErrFor("adm_ad_err_", code); }
function adScopeHtml(s){
  var d = ad[s];
  var rows = d.admins.map(function(a){
    var home = a.number ? jcHomeLabel(a) : "";
    var chips = [a.via.indexOf("invite") >= 0 ? jcT("adm_ad_via_invite") : null,
                 a.via.indexOf("code") >= 0 ? jcT("adm_ad_via_code") : null,
                 a.idle === true ? jcT("adm_ad_idle") : null].filter(Boolean);
    return '<li data-admin="' + esc(a.user_id) + '"><span><b dir="auto">' + esc(a.name) + '</b>' +
      (a.email_masked && a.email_masked !== a.name ? '<small class="adEmail" dir="ltr">' + esc(a.email_masked) + '</small>' : '') +
      (home ? '<small>' + esc(home) + '</small>' : '') +
      (chips.length ? '<small class="chips">' + chips.map(function(t){ return '<span class="chip">' + esc(t) + '</span>'; }).join("") + '</small>' : '') +
      '</span><button class="mini danger" type="button" data-adrm="' + s + '" data-user="' + esc(a.user_id) +
      '" data-name="' + esc(a.name) + '">' + esc(jcT("adm_admins_remove")) + '</button></li>';
  }).concat(d.links.map(function(l){
    return '<li><span><small>' + esc(jcFmt("adm_admins_pending", { d: hDate(l.expires_at) })) + '</small></span>' +
      '<button class="mini" type="button" data-adcancel="' + s + '" data-link="' + esc(l.id) + '">' +
      esc(jcT("adm_admins_cancel_link")) + '</button></li>';
  }));
  var url = jcOwn(adLinks, s);
  return '<h2 class="group">' + esc(adScopeName(s)) + '</h2>' +
    '<div class="panel adminsbox" data-scope="' + s + '"><p class="help">' + esc(jcT("adm_ad_can_" + s)) + '</p>' +
    (rows.length ? '<ul class="adminlist">' + rows.join("") + '</ul>' : jcEmptyHtml("adNone_" + s, "frm_ad", { b: "adm_ad_make" })) +
    (url
      ? '<div class="codebox" role="status"><span>' + esc(jcT(s === "community" ? "adm_ad_link_help_community" : "adm_ad_link_help")) + '</span>' +
        '<b class="linkbox" data-adurl="' + s + '">' + esc(url) + '</b>' +
        '<button class="btn ghost small" type="button" data-adcopy="' + s + '">' + esc(jcT("adm_copy")) + '</button>' +
        (navigator.share ? '<button class="btn ghost small" type="button" data-adshare="' + s + '">' + esc(jcT("mh_share")) + '</button>' : '') +
        /* Zee 2026-11-17: Done closes the link so another can be made */
        '<button class="btn small" type="button" data-addone="' + s + '">' + esc(jcT("adm_done")) + '</button>' +
        '</div>'
      : '<button class="btn small" type="button" data-admake="' + s + '">' + esc(jcT("adm_ad_make")) + '</button>') +
    '</div>';
}
/* AG-1: find a member by their exact email, tick the roles to give. Every role, always (MK, Cats off or on). */
function adFindHtml(){
  var m = adFind.m, held = m ? m.roles : [];
  var anyNew = Object.keys(adFind.pick).some(function(s){ return adFind.pick[s] && held.indexOf(s) < 0; });
  return '<div class="group-h" role="heading" aria-level="2" id="adAddHead">' + esc(jcT("adm_ad_add_title")) + '</div>' +
    '<form class="panel" id="adFindForm" novalidate data-no-autoreload>' +
      '<p class="help">' + esc(jcT("adm_ad_add_help")) + '</p>' +
      '<label><span>' + esc(jcT("adm_ad_add_email")) + '</span><input id="adFindEmail" type="email" maxlength="320" ' +
        'autocomplete="off" autocapitalize="none" spellcheck="false" dir="ltr" value="' + esc(adFind.q) + '"></label>' +
      '<div class="row"><button class="btn" type="submit" id="adFindGo">' + esc(jcT("adm_ad_add_find")) + '</button></div>' +
    '</form>' +
    (m ? '<div class="panel" id="adFound" data-user="' + esc(m.user_id) + '">' +
      '<p><b dir="auto">' + esc(m.name) + '</b>' +
        (m.email_masked && m.email_masked !== m.name ? ' <small class="adEmail" dir="ltr">' + esc(m.email_masked) + '</small>' : '') +
        (m.number ? '<br><small>' + esc(jcHomeLabel(m)) + '</small>' : '') + '</p>' +
      '<p class="help">' + esc(jcT("adm_ad_add_roles")) + '</p>' +
      adScopes().map(function(s){
        var has = held.indexOf(s) >= 0;
        return '<label class="check"><input type="checkbox" data-adpick="' + s + '"' + (has || adFind.pick[s] ? ' checked' : '') +
          (has ? ' disabled' : '') + '> <span>' + esc(adScopeName(s)) + '</span></label>';
      }).join("") +
      '<div class="row"><button class="btn" type="button" id="adGive"' + (anyNew ? '' : ' disabled') + '>' +
        esc(jcT("adm_ad_add_give")) + '</button></div></div>' : '');
}
function adFindShape(d){
  d = hObj(d);
  if (!d || typeof d.user_id !== "string") return null;
  return Object.assign({}, d, { name: typeof d.name === "string" ? d.name : "",
    roles: (Array.isArray(d.roles) ? d.roles : []).filter(function(s){ return typeof s === "string"; }) });
}
function wireAdminsView(){
  function draw(okText){
    if (current !== "admins") return;
    VIEWS.admins();                                   /* not show(): the links on screen stay (review M1) */
    if (okText) showOk(okText);
  }
  /* every write: one at a time; adBusy always comes back down, even on a malformed answer (review M2) */
  function write(b, call, done){
    if (adBusy) return;
    adBusy = true; b.disabled = true;
    call().then(function(d){ adBusy = false; return done(d); }).catch(function(e){
      adBusy = false; b.disabled = false;
      if (current !== "admins") return;
      if (e && e.code === "NOT_ADMIN") return fail(e);
      if (e && e.code === "NOT_FOUND") { ad = null; return loadAdmins(function(){ adMsg("NOT_FOUND"); }, adLinks); }
      adMsg((e && e.code) || "UNKNOWN");
    });
  }
  each("[data-admake]", function(b){
    var s = b.dataset.admake;
    write(b, function(){
      return rpc("jc_module_admin_link_create", { p_scope: s }).then(function(r){
        if (!r || typeof r.token !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(r.token)) throw { code: "UNKNOWN" };
        /* shown even if the list refresh fails: the token can never be shown again */
        adLinks[s] = location.origin + location.pathname + "#admininvite=" + r.token; adSent[s] = false;
        return rpc("jc_module_admins_list", { p_scope: s }).then(function(d){ if (ad) ad[s] = adShape(d); }, function(){});
      });
    }, function(){ draw(); });
  });
  each("[data-adcopy]", function(b){
    var url = jcOwn(adLinks, b.dataset.adcopy);
    (navigator.clipboard && url ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(function(){ b.textContent = jcT("adm_copied"); adSent[b.dataset.adcopy] = true; }, function(){ showErr("COPY_FAILED"); });
  });
  each("[data-adshare]", function(b){
    var url = jcOwn(adLinks, b.dataset.adshare);
    if (url) navigator.share({ url: url }).then(function(){ adSent[b.dataset.adshare] = true; }, function(){});
  });
  each("[data-addone]", function(b){
    var s = b.dataset.addone;
    if (!adSent[s] && !window.confirm(jcT("adm_done_confirm"))) return;
    delete adLinks[s]; delete adSent[s];
    draw();
  });
  each("[data-adrm]", function(b){
    var s = b.dataset.adrm;
    if (adBusy) return;
    var ask = s === "community" ? jcFmt("adm_ad_remove_confirm_community", { n: b.dataset.name })
                                : jcFmt("adm_ad_remove_confirm", { n: b.dataset.name, r: adScopeName(s) });
    if (!window.confirm(ask)) return;
    write(b, function(){
      return rpc("jc_module_admin_revoke", { p_scope: s, p_user: b.dataset.user, p_link: null }).then(function(d){
        if (ad) ad[s] = adShape(d);
        if (s !== "community") return "removed";
        /* maybe they removed themselves (allowed while another community admin remains): re-read who this is */
        return rpc("jc_me_get").then(function(me){
          scopes = me.admin_scopes || []; adminEvents = me.admin_events || []; owner = !!me.is_owner;
          return has("community") ? "reload" : "self";
        }, function(){ return "removed"; });
      });
    }, function(what){
      if (current !== "admins") return;
      /* a community admin's removal also cancelled every link they made, at every level: re-read them all */
      if (what === "reload") { ad = null; return loadAdmins(function(){ showOk(jcT("adm_admins_removed")); }, adLinks); }
      if (what !== "self") return draw(jcT("adm_admins_removed"));
      ad = null; hh = null; hlog = null; health = null; fb = null; ct = null; ctEd = null; cd = null; pl = null;   /* nothing of theirs stays cached (security L5) */
      if (!canEnter()) { events = []; show("lock"); return showOk(jcT("adm_ad_self_removed")); }
      return loadHome().then(function(){ showOk(jcT("adm_ad_self_removed")); });
    });
  });
  each("[data-adcancel]", function(b){
    var s = b.dataset.adcancel;
    write(b, function(){
      return rpc("jc_module_admin_revoke", { p_scope: s, p_user: null, p_link: b.dataset.link });
    }, function(d){ if (ad) ad[s] = adShape(d); draw(); });
  });
  on("adRetry", function(){ ad = null; adErr = null; VIEWS.admins(); });
  /* AG-1 Add an Admin: its own errors (a miss is "no member", never the list-changed reload) */
  function addCall(b, call, done){
    if (adBusy) return;
    adBusy = true; b.disabled = true;                    /* no double lookup while one is in flight (DB review M2) */
    call().then(function(d){ adBusy = false; return done(d); }).catch(function(e){
      adBusy = false; b.disabled = false;
      if (current !== "admins") return;
      var code = (e && e.code) || "UNKNOWN";
      if (code === "NOT_ADMIN") return fail(e);
      adMsg(code === "NOT_FOUND" ? "FIND_NOT_FOUND" : code);
    });
  }
  function giveState(){
    var g = el("adGive"), m = adFind.m;
    if (g) g.disabled = !(m && adScopes().some(function(s){ return adFind.pick[s] && m.roles.indexOf(s) < 0; }));
  }
  var ff = el("adFindForm");
  if (ff) ff.addEventListener("submit", function(ev){
    ev.preventDefault();
    adFind.q = el("adFindEmail").value.trim();
    if (!adFind.q) return adMsg("FIND_NOT_FOUND");
    addCall(el("adFindGo"), function(){ return rpc("jc_admin_member_find", { p_email: adFind.q }); }, function(d){
      adFind.m = adFindShape(d); adFind.pick = {};
      draw();
      if (!adFind.m) adMsg("UNKNOWN");
    });
  });
  each("[data-adpick]", function(c){ adFind.pick[c.dataset.adpick] = c.checked; giveState(); }, "change");
  on("adGive", function(){
    var b = el("adGive"), m = adFind.m;
    var list = m ? adScopes().filter(function(s){ return adFind.pick[s] && m.roles.indexOf(s) < 0; }) : [];
    if (!list.length) return;
    addCall(b, function(){
      return rpc("jc_admin_roles_give", { p_user: m.user_id, p_scopes: list });
    }, function(){
      var name = m.name;
      adFind = { q: "", m: null, pick: {} };
      ad = null; return loadAdmins(function(){ showOk(jcFmt("adm_ad_add_done", { n: name })); }, adLinks);
    });
  });
}

/* The invite's landing (R4b-1a): ask first, accept once (server-checked). The link names no level (anyone could
   edit that — security review M1): the question says so, and the answer names the level the server granted.
   A link that's used / expired / cancelled, or a role already held, ends the question — the invite is forgotten. */
function inviteView(){
  current = "invite";
  el("view").innerHTML =
    '<h1>' + esc(jcT("inv_title")) + '</h1>' +
    '<div class="panel"><p>' + esc(jcT("inv_body")) + '</p>' +
      '<ul class="acclist"><li>' + esc(jcT("inv_level")) + '</li>' +
        '<li>' + esc(jcT("inv_see")) + '</li><li>' + esc(jcT("inv_ends")) + '</li></ul>' +
      msgBox() +
      (INVITE.dead ? '' : '<button class="btn" type="button" id="invYes">' + esc(jcT("acc_yes")) + '</button>') +
      '<button class="btn ghost" type="button" id="invNo">' + esc(jcT(INVITE.dead ? "acct_back" : "acc_no")) + '</button></div>';
  on("invNo", function(){
    INVITE = null; inviteForget();
    if (canEnter()) loadHome(); else location.href = "../";
  });
  on("invYes", function(){
    var inv = INVITE;
    busy("invYes", true);
    if (el("invNo")) el("invNo").disabled = true;            /* no "No Thanks" while the answer is on its way (review L2) */
    rpc("jc_module_admin_accept", { p_token: inv.token }).then(function(res){
      INVITE = null; inviteForget();
      var role = jcOwn(INVITE_ROLES, res && res.scope) ? res.scope : null;
      var done = role ? jcFmt("inv_done", { r: adScopeName(role) }) : jcT("inv_done_any");
      return rpc("jc_me_get").then(function(me){
        scopes = me.admin_scopes || []; adminEvents = me.admin_events || []; owner = !!me.is_owner;
        if (canEnter()) return loadHome().then(function(){ showOk(done); });
        /* a level with no screens here — the Cats roles (CC-1) work on the Cats page: say it worked, and the way there */
        current = "invited";
        var cats = role === "cats" || role === "cats_vol";
        el("view").innerHTML = '<h1>' + esc(jcT("inv_title")) + '</h1>' + msgBox() +
          '<p><a class="btn' + (cats ? '' : ' ghost') + '" id="invGo" href="' + (cats ? '../cats/' : '../') + '">' +
          esc(jcT(cats ? "inv_go_cats" : "acct_back")) + '</a></p>';
        showOk(done);
      }, function(){ location.replace(location.pathname); });   /* accepted; a fresh load reads the new role */
    }, function(e){
      busy("invYes", false);
      if (el("invNo")) el("invNo").disabled = false;
      if (e.code === "BAD_LINK" || e.code === "ALREADY_ADMIN") { inv.dead = e.code; inviteForget(); return inviteView(); }
      showErr(e.code);
    });
  });
  if (INVITE.dead) showErr(INVITE.dead);
}

/* The grant link's landing: say what the role is, ask, then accept (single use, server-checked). */
function acceptView(token){
  current = "accept";
  jcSetUrl(null);   /* single use: drop it from the URL */
  el("view").innerHTML =
    '<h1>' + esc(jcT("acc_title")) + '</h1>' +
    '<div class="panel"><p>' + esc(jcT("acc_body")) + '</p>' +
      '<ul class="acclist"><li>' + esc(jcT("acc_can")) + '</li><li>' + esc(jcT("acc_see")) + '</li><li>' + esc(jcT("acc_ends")) + '</li></ul>' +
      msgBox() +
      '<button class="btn" type="button" id="accYes">' + esc(jcT("acc_yes")) + '</button>' +
      '<button class="btn ghost" type="button" id="accNo">' + esc(jcT("acc_no")) + '</button></div>';
  on("accNo", function(){ grantForget(); if (canEnter()) loadHome(); else location.href = "../"; });
  on("accYes", function(){
    busy("accYes", true);
    rpc("jc_event_admin_accept", { p_token: token }).then(function(r){
      grantForget();
      if (adminEvents.indexOf(r.event_id) < 0) adminEvents.push(r.event_id);
      OPEN_EVENT = null;
      return loadHome().then(function(){
        showOk(jcFmt("acc_done", { t: ar() && r.title_ar ? r.title_ar : r.title_en }));
      });
    }, function(err){
      busy("accYes", false); accErr = err.code; showErr(err.code);
      /* used / expired / cancelled: not asked again on the next visit (the question stays for a language switch) */
      if (err.code === "BAD_LINK") { try { sessionStorage.removeItem(GRANT_KEY); } catch(e){} }
    });
  });
  if (accErr) showErr(accErr);
}

