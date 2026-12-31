/* admin/households.js: Households. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
function hhShape(d){
  if (!hObj(d) || !Array.isArray(d.homes) || !Array.isArray(d.pending)) return null;
  return { homes: d.homes.filter(function(h){ return hObj(h) && h.id; }).map(function(h){
             return Object.assign({}, h, { members: Array.isArray(h.members) ? h.members.filter(hObj) : [] });
           }),
           pending: d.pending.filter(function(p){ return hObj(p) && p.invite_id; }) };
}
function hhHome(id){ return ((hh && hh.data && hh.data.homes) || []).filter(function(h){ return h.id === id; })[0]; }
/* NF-3: villages A–Z (Arabic order in Arabic), then building and house number; only villages with homes, so a home in a
   village the config doesn't list still shows. OT-2: the search (number, building, village, member name) narrows it. */
function hhFields(h){
  return [jcHomeLabel(h), h.number, h.building, jcVillageName(cfg, h.village)].concat(h.members.map(function(m){ return m.name; }));
}
function hhListHtml(){
  var d = hh.data, q = (hh.q || "").trim();
  var homes = d.homes.filter(function(h){ return jcMatches(q, hhFields(h)); });
  var keys = [];
  homes.forEach(function(h){ if (keys.indexOf(h.village) < 0) keys.push(h.village); });
  keys.sort(jcVillageCmp(cfg));
  return keys.map(function(k){
    var hs = homes.filter(function(h){ return h.village === k; }).sort(jcHomeNumCmp);
    var pinned = hs.filter(function(h){ return h.lat != null; }).length;
    var people = hs.reduce(function(n, h){ return n + h.members.length; }, 0);
    return '<h2 class="group">' + esc(jcVillageName(cfg, k)) + '</h2>' +
      '<p class="help">' + esc(jcFmt("adm_hh_counts", { h: hhCount("homes", hs.length), p: pinned, m: hhCount("members", people) })) + '</p>' +
      '<ul class="sulist jcgrid">' + hs.map(homeCard).join("") + '</ul>';
  }).join("") || (q && d.homes.length ? '<p class="help" id="hhNone" role="status">' + esc(jcFmt("adm_hh_no_match", { q: q })) + '</p>'
    : jcEmptyHtml("hhNone", "frm_hh", { attrs: ' role="status"' }));
}
function hhCount(what, n){ return jcFmt(n === 1 ? "adm_hh_n_" + what + "_1" : "adm_hh_n_" + what, { n: n }); }   /* UI review G3: 1 home, 2 homes */
function hhLabel(h){ return jcHomeLabel(h) + " · " + jcVillageName(cfg, h.village); }
function loadHouseholds(){
  if (!hh) hh = { data: null, open: null, focus: null };
  var mine = hh;
  return rpc("jc_admin_homes_list").then(function(d){
    d = hhShape(d);
    if (!d) throw { code: "UNKNOWN" };
    if (hh !== mine) return;
    hh.data = d;
    if (current === "households") VIEWS.households();
  }).catch(function(err){ if (hh === mine && current === "households") fail(err && err.code ? err : { code: "UNKNOWN" }); });
}
/* the pin's own flags, in words (the card and the pin fix show the same ones) */
function pinFlags(h){
  var f = hObj(h.flags) || {}, flags = [];
  if (h.lat == null) flags.push(jcT("adm_hh_no_pin"));
  if (f.pin_far) flags.push(jcT("adm_hh_pin_far"));
  if (f.pin_near) flags.push(jcT("adm_hh_pin_near"));
  return flags;
}
function pinFlagged(h){ return !!h && pinFlags(h).length > 0; }
function homeCard(h){
  var flags = pinFlags(h);
  if (!h.members.length) flags.push(jcT("adm_hh_empty"));
  var open = hh.open && hh.open.id === h.id ? hh.open : null;
  function b(a, label, cls, m){
    return '<button class="mini' + (cls ? ' ' + cls : '') + '" type="button" data-hh="' + a + '" data-id="' + esc(h.id) + '"' +
      (m != null ? ' data-m="' + m + '"' : '') + '>' + esc(label) + '</button>';
  }
  /* a member is addressed by position in this list: no account id goes into the page */
  var members = h.members.length ? '<ul class="adminlist">' + h.members.map(function(m, i){
    /* SN-2: the masked email beside a chosen name, so lookalike names can be told apart (an unnamed member's name
       already is the masked email: shown once); Clear Name only when there is a name to clear */
    return '<li><span><span dir="auto">' + esc(m.name) + '</span>' +
      (m.named && m.email_masked ? '<small class="hhEmail" dir="ltr">' + esc(m.email_masked) + '</small>' : '') +
      '<small>' + esc(jcFmt("adm_hh_joined", { t: hDate(m.joined_at) })) + '</small></span>' +
      '<span class="acts">' + (m.named ? b("clearname", jcT("adm_hh_clearname"), "", i) : '') +
      b("remove", jcT("adm_hh_remove"), "danger", i) + '</span></li>';
  }).join("") + '</ul>' : '';
  var acts = '<div class="acts">' + b("edit", jcT("adm_hh_edit")) +
    b("pin", jcT(h.lat != null ? "adm_hh_pin_fix" : "adm_hh_pin_set")) + '</div>';   /* HH: no Hide / Show */
  var form = '';
  if (open && open.what === "edit") {
    var vs = ((cfg && cfg.villages) || []).filter(function(v){ return v.status === "delivered" || v.key === h.village; });
    form = '<form class="suform" data-form="edit" data-id="' + esc(h.id) + '" novalidate>' +
      '<label>' + esc(jcT("claim_village")) + '<select id="hhVillage" data-in>' + vs.map(function(v){
        return '<option value="' + esc(v.key) + '"' + (v.key === h.village ? ' selected' : '') + '>' + esc(jcVillageName(cfg, v.key)) + '</option>';
      }).join("") + '</select></label>' +
      '<label>' + esc(jcT("claim_type")) + '<select id="hhType" data-in>' + ["villa", "townhouse", "apartment"].map(function(t){
        return '<option value="' + t + '"' + (t === h.type ? ' selected' : '') + '>' + esc(jcT("type_" + t)) + '</option>';
      }).join("") + '</select></label>' +
      '<label id="hhBldWrap"' + (h.type === "apartment" ? '' : ' hidden') + '>' + esc(jcT("claim_building")) +
        '<input id="hhBuilding" type="text" maxlength="20" autocomplete="off" dir="auto" data-in></label>' +
      '<label>' + esc(jcT("adm_hh_number")) + '<input id="hhNumber" type="text" maxlength="12" autocomplete="off" dir="auto" data-in></label>' +
      '<div class="row"><button class="btn small" type="submit">' + esc(jcT("ed_save")) + '</button>' +
      '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  }
  if (open && open.what === "remove" && h.members[open.m]) {
    form = '<form class="suform" data-form="remove" data-id="' + esc(h.id) + '" novalidate>' +
      '<p class="help">' + esc(jcFmt("adm_hh_remove_q", { n: h.members[open.m].name, h: jcHomeLabel(h) })) + '</p>' +
      (h.members.length === 1 ? '<p class="help">' + esc(jcT("adm_hh_remove_last")) + '</p>' : '') +
      '<p class="help">' + esc(jcT("adm_hh_remove_code")) + '</p>' +
      '<label class="check"><input type="checkbox" id="hhDelete"> <span><b>' + esc(jcT("adm_hh_delete")) + '</b>' +
        '<small>' + esc(jcT("adm_hh_delete_help")) + '</small></span></label>' +
      '<div class="row"><button class="btn small danger" type="submit">' + esc(jcT("adm_hh_remove_go")) + '</button>' +
      '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  }
  return '<li data-home="' + esc(h.id) + '"><b>' + esc(jcHomeLabel(h)) + '</b>' +
    (flags.length ? '<div class="flags">' + flags.map(function(t){ return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' : '') +
    members + acts + form + '</li>';
}
/* every write returns the whole homes list → redraw, then say so. One write at a time: a second
   tap waits (review PR #63). A late answer keeps the data but never pulls the person off another
   screen. A list that changed under us (already decided, already in a home) is read again. */
function hhMsg(text){
  var m = el("msg"); if (!m) return;
  m.className = "msg err"; m.textContent = text;
  if (m.scrollIntoView) m.scrollIntoView({ block: "nearest" });
}
function hhWrite(name, args, okText){
  if (hhBusy) return;
  hhBusy = true;
  var from = current;
  function onErr(err){
    hhBusy = false;
    Array.prototype.forEach.call(document.querySelectorAll("#view button"), function(n){ n.disabled = false; });
    err = err && err.code ? err : { code: "UNKNOWN" };
    /* some resident-worded errors would mislead here ("ask one of them for an invite") */
    var k = "adm_hh_err_" + err.code;
    if (err.code === "NOT_ADMIN" || jcT(k) === k) return fail(err);
    if ((err.code === "NOT_FOUND" || err.code === "ALREADY_HAS_HOME") && hh && current === "households") {
      hh.data = null; hh.open = null;
      return loadHouseholds().then(function(){ if (current === "households") hhMsg(jcT(k)); });
    }
    hhMsg(jcT(k));
  }
  return rpc(name, args).then(function(d){
    d = hhShape(d);
    if (!d) return onErr({ code: "UNKNOWN" });
    hhBusy = false;
    if (!hh) return;
    hh.data = d;
    if (current !== from) return;
    hh.open = null;
    show("households");
    showOk(okText);
  }, onErr);
}
function wireHouseholds(root){
  Array.prototype.forEach.call(root.querySelectorAll("[data-inv]"), function(b){
    b.addEventListener("click", function(){
      if (hhBusy) return;
      var yes = b.dataset.yes === "1";
      Array.prototype.forEach.call(document.querySelectorAll('[data-inv="' + CSS.escape(b.dataset.inv) + '"]'), function(n){ n.disabled = true; });
      hhWrite("jc_admin_invite_decide", { p_invite: b.dataset.inv, p_approve: yes }, jcT(yes ? "adm_hh_approved" : "adm_hh_declined"));
    });
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-hh]"), function(b){
    b.addEventListener("click", function(){
      var h = hhHome(b.dataset.id), a = b.dataset.hh;
      if (!h || hhBusy) return;
      if (a === "pin") { hh.open = null; hhPin = { id: h.id }; return show("hhpin"); }
      if (a === "clearname") {                          /* SN-2: clear only, never edit; asked first, by name */
        var cm = h.members[Number(b.dataset.m)];
        if (!cm || !cm.user_id || !window.confirm(jcFmt("adm_hh_clearname_confirm", { n: cm.name }))) return;
        b.disabled = true;
        return hhWrite("jc_admin_member_name_clear", { p_user: cm.user_id }, jcT("adm_hh_name_cleared"));
      }
      if (a === "edit" || a === "remove") {
        var m = a === "remove" ? Number(b.dataset.m) : null;
        var same = hh.open && hh.open.id === h.id && hh.open.what === a && hh.open.m === m;
        hh.open = same ? null : { id: h.id, what: a, m: m };
        show("households");
        if (!same && a === "edit") {
          el("hhBuilding").value = el("hhBuilding").defaultValue = h.building || "";
          el("hhNumber").value = el("hhNumber").defaultValue = h.number || "";
          el("hhNumber").focus();
        }
        return;
      }
    });
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-cancel]"), function(b){
    b.addEventListener("click", function(){ if (hhBusy) return; hh.open = null; show("households"); });
  });
  var t = el("hhType");
  if (t) t.addEventListener("change", function(){ el("hhBldWrap").hidden = t.value !== "apartment"; });
  Array.prototype.forEach.call(root.querySelectorAll("[data-form]"), function(f){
    f.addEventListener("submit", function(ev){
      ev.preventDefault();
      var h = hhHome(f.dataset.id);
      if (!h || hhBusy) return;
      var go = f.querySelector('button[type="submit"]');
      if (f.dataset.form === "edit") {
        var type = el("hhType").value;
        go.disabled = true;
        return hhWrite("jc_admin_home_edit", { p_home: h.id, p_village: el("hhVillage").value, p_type: type,
          p_building: type === "apartment" ? el("hhBuilding").value.trim() : null, p_number: el("hhNumber").value.trim() },
          jcT("adm_hh_saved"));
      }
      var m = h.members[hh.open && hh.open.m];
      if (!m || !m.user_id) return;
      var del = el("hhDelete").checked;
      /* deleting the account can't be undone: asked twice, by name */
      if (del && !window.confirm(jcFmt("adm_hh_delete_confirm", { n: m.name }))) return;
      go.disabled = true;
      hhWrite("jc_admin_member_remove", { p_user: m.user_id, p_delete_account: del },
        jcFmt(del ? "adm_hh_removed_deleted" : "adm_hh_removed", { n: m.name }));
    });
  });
}

/* R2a (D2): the hourly job closes an event 24 h after its end */
