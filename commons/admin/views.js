/* admin/views.js: the VIEWS object (one literal, kept whole). Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- views ---------- */
var VIEWS = {
  lock: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("adm_title")) + '</h1><p class="sub">' + esc(jcT("adm_lock_help")) + '</p>' +
      '<form class="panel" id="form" novalidate><label>' + esc(jcT("adm_code")) +
        '<input id="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' +
        msgBox() + '<button class="btn" id="go" type="submit">' + esc(jcT("adm_unlock")) + '</button>' +
        (addingCode && canEnter() ? '<button class="btn ghost" id="back" type="button">' + esc(jcT("acct_back")) + '</button>' : '') +
      '</form>';
    on("back", function(){ addingCode = false; show("access"); });
    el("form").addEventListener("submit", function(ev){
      ev.preventDefault();
      var code = el("code").value.trim();
      if (!code) return showErr("BAD_ADMIN");
      busy("go", true);
      /* wrong code = HTTP 200 + {error: BAD_ADMIN}; rpc() rejects it (T3 contract) */
      rpc("jc_admin_unlock", { p_code: code }).then(function(s){
        scopes = s || [];
        if (!canEnter()) { busy("go", false); return showErr("NOT_ORGANIZER"); }
        addingCode = false;
        loadHome();
      }, function(e){ busy("go", false); showErr(e.code); });
    });
  },

  /* OT-3: the pets WhatsApp group, in plain words — what it does, how to get the link, who sees it (members only,
     never the public config — R5a W1) */
  petsgroup: function(){
    if (!isPetsAdmin()) return show("home");
    var html = '<h1>' + esc(jcT("pa_group")) + '</h1>' + msgBox();
    if (!pa || pa.err) {
      el("view").innerHTML = html + (pa ? '<div class="row"><button class="btn ghost" type="button" id="paRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                        : '<p class="help">' + esc(jcT("working")) + '</p>');
      on("paRetry", function(){ pa = null; show("petsgroup"); });
      if (!pa) loadPets(); else showErr(pa.err);         /* reopened after a failure: say why, not just Retry */
      return;
    }
    var link = typeof pa.link === "string" ? pa.link : "";
    el("view").innerHTML = html +
      '<h2 class="group">' + esc(jcT("pa_wa_what_h")) + '</h2><p class="desc">' + esc(jcT("pa_wa_what")) + '</p>' +
      '<h2 class="group">' + esc(jcT("pa_wa_how_h")) + '</h2><ol class="helplist" id="paHow">' +
        [1, 2, 3, 4, 5].map(function(i){ return '<li>' + esc(jcT("pa_wa_how_" + i)) + '</li>'; }).join("") + '</ol>' +
        '<p class="help">' + esc(jcT("pa_wa_how_admin")) + '</p>' +
      '<h2 class="group">' + esc(jcT("pa_wa_who_h")) + '</h2><p class="desc">' + esc(jcT("pa_wa_who")) + '</p>' +
      '<div class="panel" id="paGroup"><label class="field"><span>' + esc(jcT("pa_group_link")) + '</span>' +
        '<input type="text" id="paLink" inputmode="url" autocomplete="off" maxlength="200" dir="ltr" ' +
        'placeholder="https://chat.whatsapp.com/…" value="' + esc(link) + '"></label>' +
        (pa.link === undefined ? '<p class="help">' + esc(jcT(pa.linkErr === "MODULE_OFF" ? "pa_group_unknown" : "pa_group_unread")) + '</p>' : '') +
        '<div class="row"><button class="btn" type="button" id="paLinkSave">' + esc(jcT("pa_group_save")) + '</button>' +
        (link ? '<button class="btn ghost" type="button" id="paLinkClear">' + esc(jcT("pa_group_clear")) + '</button>' : '') + '</div>' +
        (jcWaGroupOk(link) ? '<a class="btn ghost" id="paLinkTest" target="_blank" rel="noopener noreferrer">' + esc(jcT("pa_wa_test")) + '</a>' : '') +
      '</div>';
    var t = el("paLinkTest");
    if (t) t.setAttribute("href", link);                  /* an attribute, never markup (as the residents' button) */
    on("paLinkSave", function(){ petsLinkSave(el("paLink").value, "paLinkSave"); });
    on("paLinkClear", function(){ if (window.confirm(jcT("pa_group_clear_q"))) petsLinkSave("", "paLinkClear"); });
  },

  /* R5d-3a/3b — Manage one pet: recent sightings, hide / show again, archive with a reason (CC-7c: strays' care left) */
  petadmin: function(){
    if (!pv || !isPetsAdmin()) { pv = null; return show("home"); }
    if (!pa || pa.err) {
      el("view").innerHTML = msgBox() + (pa ? '<div class="row"><button class="btn ghost" type="button" id="pmListRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                            : '<p class="help">' + esc(jcT("working")) + '</p>');
      on("pmListRetry", function(){ pa = null; show("petadmin"); });
      if (!pa) loadPets(); else showErr(pa.err);
      return;
    }
    var f = petById(pv.id);
    if (!f || !pmCan(f)) return pmGone();
    var live = jcModuleOn(cfg, "pets") && pv.err !== "MODULE_OFF", busyOff = pv.busy ? ' disabled' : '';
    if (live && !pv.detail && !pv.err && !pv.loading) pmLoad();
    var sp = PA_SPECIES.indexOf(f.species) >= 0 ? f.species : "other";
    var home = hObj(f.home) && f.home.number != null ? jcHomeLabel(f.home) : "";
    var html = '<h1 dir="auto">' + esc(petName(f)) + '</h1>' +
      '<p class="sub">' + esc(jcT("pt_sp_" + sp) + " · " + jcT("pt_kind_owned")) +
        (home ? ' · <span dir="auto">' + esc(home) + '</span>' : '') + '</p>' +
      msgBox() +
      '<div class="row"><a class="btn ghost" href="../pets/?pet=' + encodeURIComponent(f.id) + '">' + esc(jcT("pm_view")) + '</a></div>' +
      (live ? '' : '<p class="notice" id="pmOff">' + esc(jcT("pm_off_owned")) + '</p>') +
      pmSightNewHtml(live, busyOff) +
      /* the pet couldn't be read just now: say why (below) and offer to read it again */
      (live && pv.err ? '<div class="row"><button class="btn ghost" type="button" id="pmRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>' : '');
    html +=pmSightHtml(live, busyOff) + pmHiddenHtml(live, busyOff) + pmArchiveHtml(f, home, busyOff);
    el("view").innerHTML = html;
    if (el("pmWhy")) el("pmWhy").value = pv.why;
    if (pv.err && pv.err !== "MODULE_OFF") showErr(pv.err);
    if (el("pmWhy")) el("pmWhy").addEventListener("input", function(){ pv.why = el("pmWhy").value; });
    each("[data-pmhide]", function(b){ pmHide(Number(b.dataset.pmhide), b.id); });
    each("[data-pmunhide]", function(b){ pmUnhide(Number(b.dataset.pmunhide), b.id); });
    on("pmHiddenToggle", function(){ pv.hiddenOpen = !pv.hiddenOpen; show("petadmin"); if (el("pmHiddenToggle")) el("pmHiddenToggle").focus(); });
    on("pmArchOpen", function(){ if (pv.busy) return; pv.arch = true; show("petadmin"); el("pmWhy").focus(); });
    on("pmArchKeep", function(){ pv.arch = false; pv.why = ""; show("petadmin"); if (el("pmArchOpen")) el("pmArchOpen").focus(); });
    on("pmArchGo", function(){ pmArchive(f, home); });
    on("pmRetry", function(){ pv.err = null; pv.detail = null; show("petadmin"); });
  },

  codes: function(){
    if (!has("community")) return show("home");
    el("view").innerHTML = '<h1>' + esc(jcT("adm_codes")) + '</h1>' + msgBox() + admCodesHtml();
    Array.prototype.forEach.call(document.querySelectorAll("[data-rotate]"), function(b){
      b.addEventListener("click", function(){ rotate(b.dataset.rotate, b); });
    });
    on("copyCode", function(){
      (navigator.clipboard ? navigator.clipboard.writeText(newCode.code) : Promise.reject())
        .then(function(){ el("copyCode").textContent = jcT("adm_copied"); },
              function(){ showErr("COPY_FAILED"); });   /* never let them think it copied */
    });
  },

  /* lock = drop CODE unlocks; event-admin grants are named and stay (a community admin removes them) */
  access: function(){
    el("view").innerHTML = '<h1>' + esc(jcT("adm_access")) + '</h1>' + msgBox() +
      '<p class="sub">' + esc(scopes.length ? jcFmt("adm_scopes", { s: scopes.map(scopeName).join(" · ") }) : jcT("adm_access_none")) + '</p>' +
      '<div class="panel"><button class="btn ghost" type="button" id="addCode">' + esc(jcT("adm_add_code")) + '</button>' +
      (scopes.length ? '<button class="btn ghost" type="button" id="exit">' + esc(jcT("adm_exit")) + '</button>' +
        '<p class="help">' + esc(jcT("adm_exit_help")) + '</p>' : '') + '</div>';
    on("addCode", function(){ addingCode = true; show("lock"); });
    on("exit", function(){
      busy("exit", true);
      rpc("jc_admin_exit").then(function(){
        scopes = []; admining = null; adminsData = null; ct = null; ctEd = null; cd = null; pa = null;   /* nothing of the code's stays cached */
        if (isEventAdmin() || owner) return loadHome();   /* still runs their own events / reads feedback */
        events = []; show("lock");
      }, function(e){ busy("exit", false); fail(e); });
    });
  },

  home: function(){
    /* T5.2 (Zee, 2026-11-06): a sub-menu like My Home — Events · Courts · Pets · Community · Banner (Banner last, Zee 2026-11-14) */
    var tabs = adminTabs();
    if (tabs.indexOf(admTab) < 0) admTab = tabs[0];
    var html =
      '<h1>' + esc(jcT("adm_title")) + '</h1>' +
      '<p class="sub">' + esc(scopes.length
        ? jcFmt("adm_scopes", { s: scopes.map(scopeName).join(" · ") })
        : isEventAdmin() ? jcT("adm_event_admin_sub") : jcT("adm_owner_sub")) + '</p>' +
      (tabs.length > 1 ? jcTabsHtml("atab-", tabs, admTab, admTabLabel, jcT("adm_title"), "admPanel") : '') +
      msgBox();
    var panel = ADM_TABS.filter(function(x){ return x.key === admTab; })[0].html();
    html += tabs.length > 1 ? '<div ' + jcTabPanel("atab-", admTab, "admPanel") + '>' + panel + '</div>' : panel;
    el("view").innerHTML = html;
    /* the tab row scrolls sideways when it can't fit (OT-1): keep the chosen tab in view */
    var at = el("atab-" + admTab);
    if (at && at.parentNode && at.parentNode.scrollWidth > at.parentNode.clientWidth) {
      var row = at.parentNode, r = at.getBoundingClientRect(), rr = row.getBoundingClientRect();
      if (r.left < rr.left || r.right > rr.right) row.scrollLeft += r.left < rr.left ? r.left - rr.left - 16 : r.right - rr.right + 16;
    }
    jcTabsWire("atab-", tabs, function(t){
      if (el("bannerText")) bannerDraft = el("bannerText").value;   /* a half-typed banner survives a tab switch */
      admTab = t;
      jcSetUrl("tab=" + t);
      show("home");
    });

    on("newEv", function(){ openEditor(null); });
    on("fbOpen", function(){ show("feedback"); });
    on("rqOpen", function(){ rq = null; show("requests"); });                    /* FBR */
    on("metOpen", function(){ location.href = "metrics/"; });                                 /* MET */
    on("healthOpen", function(){ health = null; show("health"); });
    on("hhOpen", function(){ hh = null; show("households"); });
    on("mnOpen", function(){ mnDraft = null; mnSec = null; show("names"); });
    on("mdOpen", function(){ show("modules"); });
    on("ciOpen", function(){ ci = null; show("infolist"); });   /* R6 */
    on("plOpen", plOpen);                                                        /* CMP-d */
    on("adOpen", function(){ ad = null; adFind = { q: "", m: null, pick: {} }; show("admins"); });   /* no old lookup on a new visit (review M2) */
    on("codesOpen", function(){ show("codes"); });
    on("accessOpen", function(){ show("access"); });
    wireEvRows(document);
    if (admTab === "events") wireEvTools();
    wireAdmins();
    wireBanner();
    wireCourts();
    wirePets();
    var closeForm = el("closeForm");
    if (closeForm) closeForm.addEventListener("submit", function(e2){ e2.preventDefault(); closeEvent(); });
  },

  templates: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("tpl_title")) + '</h1><p class="sub">' + esc(jcT("tpl_sub")) + '</p>' +
      '<div class="tpls">' + TEMPLATES.map(function(t){
        return '<button class="tpl" type="button" data-tpl="' + t.id + '"><b>' + esc(jcT("tpl_" + t.id)) + '</b>' +
          '<small>' + esc(jcT("tpl_" + t.id + "_help")) + '</small></button>';
      }).join("") + '</div>' +
      '<button class="btn ghost" id="cancel" type="button">' + esc(jcT("ev_cancel")) + '</button>';
    Array.prototype.forEach.call(document.querySelectorAll("[data-tpl]"), function(b){
      b.addEventListener("click", function(){
        var t = TEMPLATES.filter(function(x){ return x.id === b.dataset.tpl; })[0];
        ed = { ev: null, qs: fromSchema(t.schema), locked: false, slugTouched: false,
               kind: t.kind, look: t.look, venue: null, tpl: t };
        show("editor");
      });
    });
    on("cancel", function(){ show("home"); });
  },

  editor: function(){
    var ev = ed.ev || {};
    var draft = !ed.ev || ev.status === "draft";
    var schemaLocked = ed.locked;
    el("view").innerHTML =
      '<h1>' + esc(jcT(ed.ev ? "ed_edit" : "ed_new")) + '</h1>' +
      '<form class="panel" id="form" novalidate data-no-autoreload>' +
        '<p class="help">' + REQ + ' ' + esc(jcT("ed_req_note")) + '</p>' +
        '<label><span>' + esc(jcT("ed_title_en")) + REQ + '</span><input id="title_en" type="text" maxlength="120" required aria-required="true" dir="ltr"></label>' +
        '<label>' + esc(jcT("ed_title_ar")) + '<input id="title_ar" type="text" maxlength="120" dir="rtl"></label>' +
        '<label>' + esc(jcT("ed_slug")) + '<input id="slug" type="text" maxlength="41" autocapitalize="none" spellcheck="false"' +
          (draft ? '' : ' disabled') + '></label>' +
        '<p class="help">' + esc(jcT("ed_slug_help")) + '</p>' +
        /* formatting toolbar + preview (rich.js) — the text stays plain, markers only */
        '<label>' + esc(jcT("ed_desc_en")) + '<textarea id="description_en" maxlength="2000" dir="ltr"></textarea></label>' +
        '<div class="richpreview" id="prev_en" dir="ltr" hidden></div>' +
        '<label>' + esc(jcT("ed_desc_ar")) + '<textarea id="description_ar" maxlength="2000" dir="rtl"></textarea></label>' +
        '<div class="richpreview" id="prev_ar" dir="rtl" hidden></div>' +
        '<p class="help">' + esc(jcT("rich_help")) + '</p>' +
        '<div class="dates"><label>' + esc(jcT("ed_starts")) + '<input id="starts_at" type="datetime-local"></label>' +
          '<label>' + esc(jcT("ed_ends")) + '<input id="ends_at" type="datetime-local"></label></div>' +
        '<p class="help">' + esc(jcT("ed_time_help")) + '</p>' +
        /* T5.2 2c: what a sign-up means (fixed once anyone signs up) + the look */
        '<fieldset><legend>' + esc(jcT("ed_kind")) + '</legend>' +
          ["homes", "venue"].map(function(k){
            return '<label class="check"><input type="radio" name="kind" value="' + k + '"' +
              (ed.kind === k ? ' checked' : '') + (ed.locked ? ' disabled' : '') + '> <span><b>' +
              esc(jcT("ed_kind_" + k)) + '</b><small>' + esc(jcT("ed_kind_" + k + "_help")) + '</small></span></label>';
          }).join("") +
          (ed.locked ? '<p class="help">' + esc(jcT("ed_kind_locked")) + '</p>' : '') +
          /* a look this page doesn't know yet stays selected, so saving never rewrites it */
          '<label>' + esc(jcT("ed_look")) + '<select id="look">' + LOOKS.concat(LOOKS.indexOf(ed.look) < 0 ? [ed.look] : []).map(function(l){
            return '<option value="' + l + '"' + (ed.look === l ? ' selected' : '') + '>' + esc(jcT("look_" + l) === "look_" + l ? l : jcT("look_" + l)) + '</option>';
          }).join("") + '</select></label>' +
        '</fieldset>' +
        '<fieldset id="venueBox" hidden><legend>' + esc(jcT("ed_venue")) + '</legend>' +
          '<p class="notice">' + esc(jcT("ed_jicm")) + '</p>' +
          '<label><span>' + esc(jcT("ed_venue_name_en")) + REQ + '</span><input id="venue_name_en" type="text" maxlength="120" aria-required="true" dir="ltr"></label>' +
          '<label>' + esc(jcT("ed_venue_name_ar")) + '<input id="venue_name_ar" type="text" maxlength="120" dir="rtl"></label>' +
          '<p class="help" id="venuePinHelp">' + esc(jcT("ed_venue_pin_label")) + REQ + ' ' + esc(jcT("ed_venue_pin_help")) + '</p>' +
          pinMapHtml() +
          '<div class="row"><button type="button" class="btn ghost" id="setVenue">' + esc(jcT("ed_venue_here")) + '</button></div>' +
          '<p class="help" id="venueState" role="status"></p>' +
          '<label>' + esc(jcT("ed_capacity")) + '<input id="capacity" type="number" inputmode="numeric" min="1" max="5000" step="1"></label>' +
          '<p class="help">' + esc(jcT("ed_capacity_help")) + '</p>' +
          '<label class="check"><input type="checkbox" id="spots"> <span>' + esc(jcT("ed_spots")) + '</span></label>' +
          '<p class="help">' + esc(jcT("ed_spots_help")) + '</p>' +
        '</fieldset>' +
        '<fieldset><legend>' + esc(jcT("ed_features")) + '</legend>' + FEATURES.map(function(f){
          return '<label class="check"><input type="checkbox" id="f_' + f + '"> <span>' + esc(jcT("ed_f_" + f)) + '</span></label>';
        }).join("") + '</fieldset>' +
        /* R2b-2: the event's safety box — the community's security line + the lost-child meeting point */
        '<fieldset id="safetyBox"><legend>' + esc(jcT("ed_safety")) + '</legend>' +
          '<label class="check"><input type="checkbox" id="f_safety"> <span>' + esc(jcT("ed_safety_on")) + '</span></label>' +
          '<label>' + esc(jcT("ed_safety_phone")) + '<input id="safety_phone" type="tel" inputmode="tel" maxlength="24" autocomplete="off" dir="ltr"></label>' +
          '<p class="help">' + esc(jcT("ed_safety_phone_help")) + '</p>' +
          '<label>' + esc(jcT("ed_safety_meet_en")) + '<input id="safety_meeting_en" type="text" maxlength="200" dir="ltr"></label>' +
          '<label>' + esc(jcT("ed_safety_meet_ar")) + '<input id="safety_meeting_ar" type="text" maxlength="200" dir="rtl"></label>' +
          '<p class="help">' + esc(jcT("ed_safety_help")) + '</p>' +
        '</fieldset>' +
        '<fieldset><legend>' + esc(jcT("ed_questions")) + '</legend><div id="qs"></div>' +
          (schemaLocked ? '<p class="help">' + esc(jcT("ed_q_locked")) + '</p>'
            : '<p class="help">' + esc(jcT("ed_q_privacy")) + '</p>' +
              '<button class="btn ghost" type="button" id="addQ">' + esc(jcT("ed_q_add")) + '</button>' +
              '<div class="row"><button class="btn ghost small" type="button" id="useHalloween">' + esc(jcT("ed_q_halloween")) + '</button>' +
              '<button class="btn ghost small" type="button" id="clearQs">' + esc(jcT("ed_q_clear")) + '</button></div>') +
        '</fieldset>' +
        msgBox() +
        '<button class="btn" id="save" type="submit">' + esc(jcT("ed_save")) + '</button>' +
        '<button class="btn ghost" id="cancel" type="button">' + esc(jcT("ev_cancel")) + '</button>' +
      '</form>';
    /* prefill; defaultValue too, so update.js's "mid-form" check sees real edits only */
    ["title_en", "title_ar", "slug", "description_en", "description_ar"].forEach(function(k){
      el(k).value = el(k).defaultValue = ev[k] || "";
    });
    jcRichToolbar(el("description_en"), el("prev_en"));
    jcRichToolbar(el("description_ar"), el("prev_ar"));
    el("starts_at").value = el("starts_at").defaultValue = toLocalInput(ev.starts_at);
    el("ends_at").value = el("ends_at").defaultValue = toLocalInput(ev.ends_at);
    followStart(el("starts_at"), el("ends_at"));
    var feats0 = ed.ev ? ev.features : ed.tpl && ed.tpl.features;      /* a template pre-sets switches */
    FEATURES.forEach(function(f){ el("f_" + f).checked = !!(feats0 && feats0[f]); });
    el("f_safety").checked = el("f_safety").defaultChecked = !!(ed.ev && ev.features && ev.features.safety === true);
    var sf0 = (ed.ev && ev.safety) || {};
    [["safety_phone", "phone"], ["safety_meeting_en", "meeting_en"], ["safety_meeting_ar", "meeting_ar"]].forEach(function(p){
      el(p[0]).value = el(p[0]).defaultValue = typeof sf0[p[1]] === "string" ? sf0[p[1]] : "";
    });
    ["venue_name_en", "venue_name_ar"].forEach(function(k){ el(k).value = el(k).defaultValue = ev[k] || ""; });
    el("capacity").value = el("capacity").defaultValue = ev.capacity != null ? String(ev.capacity) : "";
    el("spots").checked = el("spots").defaultChecked = ed.ev ? !!ev.spots : !!(ed.tpl && ed.tpl.spots);
    drawVenueState();
    Array.prototype.forEach.call(document.querySelectorAll('input[name="kind"]'), function(r){
      r.addEventListener("change", syncKind);
    });
    syncKind();
    drawQuestions();

    el("title_en").addEventListener("input", function(){
      if (draft && !ed.slugTouched) el("slug").value = slugify(el("title_en").value);
    });
    el("slug").addEventListener("input", function(){ ed.slugTouched = true; });
    on("useHalloween", function(){
      if (ed.qs.length && !window.confirm(jcT("ed_q_replace_confirm"))) return;
      ed.qs = fromSchema(HALLOWEEN);
      FEATURES.forEach(function(k){ el("f_" + k).checked = TREAT_NIGHT[k] === true; });
      drawQuestions();
    });
    on("clearQs", function(){
      if (ed.qs.length && !window.confirm(jcT("ed_q_clear_confirm"))) return;
      ed.qs = []; drawQuestions();
    });
    on("addQ", function(){
      if (ed.qs.length >= 12) return showErr("Q_TOO_MANY");
      ed.qs.push({ key: null, label_en: "", label_ar: "", type: "enum", required: false, pin: "",
                   choices: [newChoice(), newChoice()] });
      drawQuestions();
      var inputs = document.querySelectorAll("#qs [data-q-label]");
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    on("cancel", function(){ ed = null; show("home"); });
    el("form").addEventListener("submit", function(e2){ e2.preventDefault(); saveEvent(); });
  },

  /* T5.2 PR 4 — one event's sign-ups, by village. A closed event is read-only (the server's
     5-day window decides how long it can be read at all). */
  signups: function(){
    var e = su.ev, venue = e.kind === "venue", ro = e.status !== "live";
    var head = '<h1>' + esc(title(e)) + '</h1>';
    if (!su.list) {
      el("view").innerHTML = head + msgBox() + (su.failed
        ? '<button class="btn" type="button" id="suRetry">' + esc(jcT("adm_retry")) + '</button>'
        : '<p class="help">' + esc(jcT("working")) + '</p>');
      on("suRetry", function(){ openSignups(su.ev); });
      if (su.failed) showErr(su.failed);
      return;
    }
    var ins = su.list.filter(function(x){ return x.status === "in"; });
    var hidden = ins.filter(function(x){ return x.hidden; }).length;
    var line = [jcFmt(venue ? "adm_households" : "adm_homes", { n: ins.length }),
                e.capacity ? jcFmt("adm_su_cap", { c: e.capacity }) : null,
                hidden ? jcFmt("adm_su_hidden_n", { n: hidden }) : null].filter(Boolean).join(" · ");
    var groups = {};
    ins.forEach(function(x){ (groups[x.village] = groups[x.village] || []).push(x); });   /* server order: building, number */
    var villages = Object.keys(groups).sort(jcVillageCmp(cfg));
    el("view").innerHTML = head + '<p class="sub">' + esc(line) + '</p>' +
      (ro ? '<p class="notice">' + esc(jcT("adm_su_readonly")) + '</p>' : '') +
      msgBox() + (ins.length ? '' : '<div class="jcstack">') +   /* first run: the CSV panel and the empty line share the 12px stack */
      '<div class="panel"><button class="btn ghost" type="button" id="csv"' + (su.list.length ? '' : ' disabled') + '>' +
        esc(jcT("adm_csv")) + '</button><p class="help">' + esc(jcT("adm_csv_help")) + '</p></div>' +
      (ins.length ? villages.map(function(v){
        return '<h2 class="group">' + esc(jcVillageName(cfg, v)) + ' · ' + esc(groups[v].length) + '</h2>' +
          '<ul class="sulist jcgrid">' + groups[v].map(function(x){ return entryCard(x, ro); }).join("") + '</ul>';
      }).join("") : jcEmptyHtml("suNone", "frm_su") + '</div>');
    on("csv", downloadCsv);
    wireEntries();
  },

  /* FBR — Requests: what residents asked this person's sections for (Bookings, Events, The Community, Cats), open first.
     Contact only for named admins: the server leaves it out and sets contact_hidden for a shared-code admin (M2). */
  requests: function(){
    var html = '<h1>' + esc(jcT("fbr_rq_title")) + '</h1>' + msgBox();
    if (!isAreaAdmin()) return show("home");
    if (!rq) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return rpc("jc_feedback_area_list").then(function(d){ rq = d; if (current === "requests") VIEWS.requests(); }, fail);
    }
    var items = Array.isArray(rq.items) ? rq.items : [];
    html += '<p class="sub">' + esc(jcFmt("fbr_rq_open", { n: rq.open || 0 })) + '</p>' +
      (items.length ? '<ul class="fblist" id="rqList">' + items.map(function(f){
        return '<li class="' + (f.done ? 'read' : '') + '" data-rqitem="' + esc(f.id) + '"><div class="fbhead"><span class="fbkind">' + esc(fbReasonName(f.kind)) + '</span>' +
          (f.done ? '<span class="chip">' + esc(jcT("fbr_rq_done_tag")) + '</span>' : '') +
          '<small>' + esc([f.home || jcT("adm_fb_no_home"), fmtDate(f.created_at)].filter(Boolean).join(" · ")) + '</small></div>' +
          '<p class="fbbody" dir="auto">' + esc(f.body) + '</p>' +
          (f.page ? '<small class="fbpage" dir="ltr">' + esc(f.page) + '</small>' : '') +
          fbExtrasHtml(f, true) +
          '<button class="mini" type="button" data-rq="' + esc(f.id) + '" data-done="' + (f.done ? '0' : '1') + '">' +
            esc(jcT(f.done ? "fbr_rq_undone" : "fbr_rq_done")) + '</button></li>';
      }).join("") + '</ul>' : jcEmptyHtml("rqNone", "frm_rq"));
    el("view").innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll("[data-rq]"), function(b){
      b.addEventListener("click", function(){
        b.disabled = true;
        rpc("jc_feedback_area_done", { p_id: b.dataset.rq, p_done: b.dataset.done === "1" }).then(function(d){
          rq = d; if (current === "requests") VIEWS.requests();
        }, function(err){ b.disabled = false; fail(err); });
      });
    });
  },

  /* T5.3 — feedback inbox (platform owner only; the server refuses anyone else) */
  feedback: function(){
    var html = '<h1>' + esc(jcT("adm_fb_title")) + '</h1>' + msgBox();
    if (!fb) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return rpc("jc_feedback_list").then(function(d){ fb = d; if (current === "feedback") VIEWS.feedback(); }, fail);
    }
    html += '<p class="sub">' + esc(jcFmt("adm_fb_unread", { n: fb.unread })) + '</p>' +
      (fb.items.length ? '<ul class="fblist">' + fb.items.map(function(f){
        return '<li class="' + (f.read ? 'read' : '') + '"><div class="fbhead"><span class="fbkind">' + esc(fbReasonName(f.kind)) + '</span>' +
          '<small>' + esc([f.home || jcT("adm_fb_no_home"), f.community_name, fmtDate(f.created_at)].filter(Boolean).join(" · ")) + '</small></div>' +
          '<p class="fbbody" dir="auto">' + esc(f.body) + '</p>' +
          (f.page ? '<small class="fbpage" dir="ltr">' + esc(f.page) + '</small>' : '') +
          fbExtrasHtml(f, false) +                                               /* FBR: kind, organizer answer, contact */
          '<button class="mini" type="button" data-fb="' + esc(f.id) + '" data-read="' + (f.read ? '0' : '1') + '">' +
            esc(jcT(f.read ? "adm_fb_mark_unread" : "adm_fb_mark_read")) + '</button></li>';
      }).join("") + '</ul>' : jcEmptyHtml("fbNone", "frm_fb"));
    el("view").innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll("[data-fb]"), function(b){
      b.addEventListener("click", function(){
        b.disabled = true;
        rpc("jc_feedback_mark_read", { p_id: b.dataset.fb, p_read: b.dataset.read === "1" }).then(function(d){
          fb = d; if (current === "feedback") VIEWS.feedback();
        }, function(err){ b.disabled = false; fail(err); });
      });
    });
  },

  /* T5.2 PR 6 — App health: jc_admin_report in plain words, then the open notices.
     Every check starts as "couldn't check": a missing or unexpected value never shows ✅. */
  health: function(){
    var html = '<h1>' + esc(jcT("adm_h_title")) + '</h1>' + msgBox();
    if (!health) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return loadHealth();
    }
    var rows = health.report ? healthChecks(health.report) : [];
    if (rows.length && owner) rows.push(dghRow());   /* DIG-c3 */
    var issues = rows.filter(function(r){ return r.st === "bad" || r.st === "warn" || r.st === "unknown"; }).length +
      (health.noticesErr ? 1 : 0);   /* notices that didn't load are unchecked, not fine (H3) */
    var when = health.report && isFinite(Date.parse(health.report.generated_at)) ? fmtDate(health.report.generated_at) : fmtDate(health.at.toISOString());
    html += health.reportErr
      ? '<p class="hsum bad" role="status">' + esc(jcT("adm_h_failed")) + ' ' + esc(jcErrText({ code: health.reportErr })) + '</p>'
      : '<p class="hsum ' + (issues ? 'warn' : 'ok') + '" role="status">' + esc(issues ? jcFmt(issues === 1 ? "adm_h_issues_1" : "adm_h_issues", { n: issues }) : jcT("adm_h_all_good")) + '</p>';
    html += '<p class="sub">' + esc(jcFmt("adm_h_checked", { t: when })) + '</p>' +
      '<div class="row"><button class="btn ghost" type="button" id="healthRefresh">' + esc(jcT("adm_h_again")) + '</button></div>';
    if (rows.length) html += '<ul class="hlist">' + rows.map(function(r){
      return '<li class="hrow ' + r.st + '"><span class="hic" role="img" aria-label="' + esc(jcT("adm_h_st_" + r.st)) + '">' + HEALTH_ICON[r.st] + '</span>' +
        '<div><b>' + esc(r.label) + '</b><span>' + esc(r.text) + '</span>' +
        (r.note ? '<small dir="auto">' + esc(r.note) + '</small>' : '') + '</div></li>';
    }).join("") + '</ul>';
    if (owner) html += dghHtml();
    /* notices: departures (rotate the code?), pins far from their village, invites over the cap */
    var ns = health.notices;
    html += '<h2 class="group">' + esc(jcFmt("adm_h_notices", { n: ns ? ns.length : "?" })) + '</h2>' +
      (health.noticesErr ? '<p class="help">' + esc(jcT("adm_h_notices_failed")) + ' ' + esc(jcErrText({ code: health.noticesErr })) + '</p>'
       : !ns.length ? '<p class="help">' + esc(jcT("adm_h_notices_none")) + '</p>'
       : '<ul class="fblist">' + ns.map(function(n){
          return '<li class="read"><div class="fbhead"><span class="fbkind" dir="auto">' + esc(noticeHead(n)) + '</span>' +
            '<small>' + esc(fmtDate(n.created_at)) + '</small></div>' +
            '<p class="fbbody">' + esc(noticeBody(n)) + '</p>' +
            '<div class="acts">' +
            (hObj(n.home) && n.home.id ? '<button class="mini" type="button" data-nhome="' + esc(n.home.id) + '">' + esc(jcT("adm_hh_open_home")) + '</button>' : '') +
            '<button class="mini" type="button" data-notice="' + esc(n.id) + '">' + esc(jcT("adm_h_resolve")) + '</button></div></li>';
        }).join("") + '</ul>');
    el("view").innerHTML = html;
    if (owner) dghWire();
    on("healthRefresh", function(){ if (resolving) return; health = null; VIEWS.health(); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-nhome]"), function(b){
      b.addEventListener("click", function(){ hh = { data: null, open: null, focus: b.dataset.nhome }; show("households"); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-notice]"), function(b){
      b.addEventListener("click", function(){
        if (resolving) return;               /* one at a time: answers can't arrive out of order (H6) */
        resolving = true; b.disabled = true;
        var h = health;                      /* "Check Again" can't pull it out from under us (H5) */
        rpc("jc_admin_notice_resolve", { p_id: Number(b.dataset.notice) }).then(function(d){
          if (!Array.isArray(d)) throw { code: "UNKNOWN" };
          h.notices = d.filter(function(n){ return hObj(n) && Number.isSafeInteger(n.id); });
          if (current === "health" && health === h) { VIEWS.health(); showOk(jcT("adm_h_resolved")); }
        }).catch(function(err){
          b.disabled = false;
          if (err && err.code === "NOT_FOUND" && current === "health") {   /* already resolved elsewhere: reload */
            health = null; VIEWS.health(); return;
          }
          fail(err);
        }).finally(function(){ resolving = false; });
      });
    });
  },

  /* R1 — Households (community admins): invites over a household's limit, then every home by
     village with its members. Names are what the server sends (display name or masked email). */
  /* R4b-1a — admins at every level: named people, one-time invite links, one-tap Remove (community admins only;
     the server enforces it) */
  /* AM-1b — Modules (community admins; the server enforces it): each section On or Off in words, the community's
     own section names; tap → the usual confirm (what residents will see; nothing is deleted) → one call, then the
     bar and this list follow at once. A section with no entry in the community's settings is Off. */
  modules: function(){
    var html = '<h1>' + esc(jcT("adm_md_title")) + '</h1><p class="sub">' + esc(jcT("adm_md_sub")) + '</p>' + msgBox();
    if (!cfg) { el("view").innerHTML = html; el("msg").className = "msg err"; el("msg").textContent = jcT("error_config"); return; }
    el("view").innerHTML = html + '<ul class="mnlist">' + MD_KEYS.map(function(k){
      return '<li><button type="button" data-mdpick="' + k + '"' + (mdBusy ? ' disabled' : '') + '>' + jcIcon(k, 22) +
        '<span class="nm" dir="auto">' + esc(jcModName(k)) + '</span>' +
        '<span class="cur">' + esc(jcT(jcModuleOn(cfg, k) ? "adm_md_on" : "adm_md_off")) + '</span>' +
        '<span class="chev" aria-hidden="true">›</span></button></li>';
    }).join("") + '</ul>';
    Array.prototype.forEach.call(document.querySelectorAll("[data-mdpick]"), function(b){
      b.addEventListener("click", function(){ mdSwitch(b.dataset.mdpick); });
    });
  },

  /* RM — Section Names (community admins; the server enforces it): per module a name (EN + AR, or neither)
     and an optional title. Saving one section never touches another; empty boxes = the usual name. */
  names: function(){
    var html = '<h1>' + esc(jcT("adm_mn_title")) + '</h1><p class="sub">' + esc(jcT("adm_mn_sub")) + '</p>' + msgBox();
    if (!cfg) { el("view").innerHTML = html; el("msg").className = "msg err"; el("msg").textContent = jcT("error_config"); return; }
    /* first a short list of sections (Zee 2026-11-11: one long scroll was hard to use); tap one → only its boxes */
    if (!mnSec) {
      el("view").innerHTML = html + '<ul class="mnlist">' + mnKeys().map(function(k){
        var st = mnStored(k), cur = jcModName(k), usual = jcT(JC_MOD_NAME[k]);   /* RM-ok: the built-in name, shown beside the current one */
        return '<li><button type="button" data-mnpick="' + k + '">' + jcIcon(k, 22) +
          '<span class="nm">' + esc(usual) + '</span>' +
          '<span class="cur" dir="auto">' + esc(st.name_en ? cur : jcT("adm_mn_usual")) + '</span>' +
          '<span class="chev" aria-hidden="true">›</span></button></li>';
      }).join("") + '</ul>';
      Array.prototype.forEach.call(document.querySelectorAll("[data-mnpick]"), function(b){
        b.addEventListener("click", function(){
          if (mnKeys().indexOf(b.dataset.mnpick) < 0) return;
          mnSec = b.dataset.mnpick; mnDraft = null; show("names");
        });
      });
      return;
    }
    var d = mnDraft || {};
    el("view").innerHTML = html + [mnSec].map(function(k){
      var st = mnStored(k), v = Object.prototype.hasOwnProperty.call(d, k) && hObj(d[k]) ? d[k] : st, set = !!(st.name_en || st.title_en || st.title_ar);
      return '<form class="panel mnform" data-mn="' + k + '" novalidate>' +
        '<h2 class="group">' + jcIcon(k, 20) + ' ' + esc(jcT(JC_MOD_NAME[k])) + '</h2>' +
        MN_FIELDS.map(function(f){
          var val = String(v[f.k] || "");
          return '<label>' + esc(jcT("adm_mn_" + f.k)) +
            '<input type="text" data-f="' + f.k + '" maxlength="' + f.max + '" dir="' + f.dir + '" lang="' + (f.dir === "rtl" ? "ar" : "en") +
              '" autocomplete="off" spellcheck="false" value="' + esc(val) + '">' +
            '<small class="help" data-count="' + f.k + '">' + esc(jcFmt("adm_mn_count", { n: val.length, m: f.max })) + '</small></label>';
        }).join("") +
        '<p class="help">' + esc(jcT("adm_mn_hint")) + '</p>' +
        '<div class="row"><button class="btn" type="submit"' + (mnBusy ? ' disabled' : '') + '>' + esc(jcT("adm_mn_save")) + '</button>' +
        (set ? '<button class="btn ghost" type="button" data-mnreset="' + k + '"' + (mnBusy ? ' disabled' : '') + '>' + esc(jcT("adm_mn_reset")) + '</button>' : '') +
        '</div></form>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("[data-mn]"), function(form){
      var k = form.dataset.mn;
      Array.prototype.forEach.call(form.querySelectorAll("[data-f]"), function(inp){
        inp.addEventListener("input", function(){
          var f = MN_FIELDS.filter(function(x){ return x.k === inp.dataset.f; })[0];
          form.querySelector('[data-count="' + f.k + '"]').textContent = jcFmt("adm_mn_count", { n: inp.value.length, m: f.max });
        });
      });
      form.addEventListener("submit", function(ev){ ev.preventDefault(); mnSave(k, mnRead()[k], form); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-mnreset]"), function(b){
      b.addEventListener("click", function(){
        mnSave(b.dataset.mnreset, { name_en: "", name_ar: "", title_en: "", title_ar: "" }, b.form);
      });
    });
  },

  admins: function(){
    var html = '<h1>' + esc(jcT("adm_ad_title")) + '</h1><p class="sub">' + esc(jcT("adm_ad_sub")) + '</p>' + msgBox();
    if (adErr) {
      el("view").innerHTML = html + '<div class="row"><button class="btn ghost" type="button" id="adRetry">' +
        esc(jcT("adm_ad_retry")) + '</button></div>';
      showErr(adErr);
      return wireAdminsView();
    }
    if (!ad) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return loadAdmins();
    }
    /* code unlocks are ephemeral (R4a-3 review D3): the durable floor is two people added by invite */
    var invited = ad.community.admins.filter(function(a){ return a.via.indexOf("invite") >= 0; }).length;
    if (invited < 2) html += '<div class="panel adwarn" id="adWarn" role="note">' + esc(jcT("adm_ad_warn_two")) + '</div>';
    el("view").innerHTML = html + adFindHtml() + adScopes().filter(adShown).map(adScopeHtml).join("");
    wireAdminsView();
  },

  /* R4b-1b — add / edit one court */
  court: function(){
    var f = ctEd.f, locked = !!(f && f.upcoming > 0);
    var v = ctEd.draft || courtValues(f);
    var pub = !!(f && courtStatus(f) === "published");      /* Zee 2026-11-11: say where it stands, and that Publish is a step */
    el("view").innerHTML =
      '<h1>' + esc(jcT(f ? "ct_edit" : "ct_new")) + '</h1>' +
      '<p class="' + (pub ? 'notice' : 'notice draftnote') + '" id="ctStateNote">' + esc(jcT(pub ? "ct_ed_published" : f ? "ct_ed_draft" : "ct_ed_new")) + '</p>' +
      '<form class="panel" id="ctForm" novalidate data-no-autoreload>' +
        '<p class="help">' + REQ + ' ' + esc(jcT("ct_req_note")) + '</p>' +
        '<label><span>' + esc(jcT("ct_name_en")) + REQ + '</span><input id="ct_name_en" type="text" maxlength="60" required aria-required="true" dir="ltr"></label>' +
        '<label>' + esc(jcT("ct_name_ar")) + '<input id="ct_name_ar" type="text" maxlength="60" dir="rtl"></label>' +
        '<fieldset id="ctKind"><legend>' + esc(jcT("ct_kind")) + REQ + '</legend>' +
          JC_FAC_KINDS.map(function(k){
            return '<label class="check"><input type="radio" name="ct_kind" value="' + k + '"> <span>' + esc(jcT("ct_kind_" + k)) + '</span></label>';
          }).join("") + '</fieldset>' +
        /* NF-1: where the court is — never who may book it */
        '<label>' + esc(jcT("ct_village")) + '<select id="ct_village">' + courtVillageOptions(v.village_key) + '</select></label>' +
        '<p class="help">' + esc(jcT("ct_village_help")) + '</p>' +
        '<label>' + esc(jcT("ct_note")) + '<textarea id="ct_note" maxlength="200" dir="auto"></textarea></label>' +
        '<p class="help">' + esc(jcT("ct_note_help")) + '</p>' +
        '<fieldset><legend>' + esc(jcT("ct_pin")) + '</legend>' +
          '<p class="help">' + esc(jcT("ct_pin_help")) + '</p>' + pinMapHtml() +
          '<div class="row"><button type="button" class="btn ghost" id="ctPinHere">' + esc(jcT("ct_pin_here")) + '</button></div>' +
          '<p class="help" id="ctPinState" role="status"></p></fieldset>' +
        '<fieldset><legend>' + esc(jcT("ct_hours")) + '</legend>' +
          (locked ? '<p class="notice" id="ctLocked">' + esc(jcFmt("ct_locked", { n: f.upcoming })) + '</p>' : '') +
          '<label class="check"><input type="checkbox" id="ct_walk_on"' + (locked && !v.walk_on ? ' disabled' : '') + '> <span>' +
            esc(jcT("ct_walk_on")) + '</span></label>' +
          '<p class="help">' + esc(jcT("ct_walk_on_help")) + '</p>' +
          '<span class="row"><label>' + esc(jcT("ct_open")) + '<input id="ct_open" type="time" step="60"' + (locked ? ' disabled' : '') + '></label>' +
          '<label>' + esc(jcT("ct_close")) + '<input id="ct_close" type="time" step="60"' + (locked ? ' disabled' : '') + '></label></span>' +
          '<div id="ctGrid"><label>' + esc(jcT("ct_slot")) + '<select id="ct_slot"' + (locked ? ' disabled' : '') + '>' +
            [30, 45, 60, 90, 120].map(function(m){ return '<option value="' + m + '">' + esc(jcFmt("ct_slot_n", { n: m })) + '</option>'; }).join("") +
          '</select></label>' +
          '<label>' + esc(jcT("ct_window")) + '<input id="ct_window" type="number" inputmode="numeric" min="1" max="30" step="1"></label>' +
          '<p class="help">' + esc(jcT("ct_window_help")) + '</p></div></fieldset>' +
        msgBox() +
        (pub
          ? '<div class="row"><button class="btn" id="ctSave" type="submit">' + esc(jcT("ct_save")) + '</button>'
          /* Enter = the draft save (the form's only submit button); publishing is always a tap on its own button */
          : '<div class="row"><button class="btn" id="ctSavePub" type="button">' + esc(jcT("ct_save_publish")) + '</button>' +
            '<button class="btn ghost" id="ctSave" type="submit">' + esc(jcT("ct_save_draft")) + '</button>') +
        '<button class="btn ghost" id="ctCancel" type="button">' + esc(jcT("ct_cancel")) + '</button></div>' +
      '</form>';
    el("ct_name_en").value = v.name_en; el("ct_name_ar").value = v.name_ar; el("ct_note").value = v.location_note;
    var kr = JC_FAC_KINDS.indexOf(v.kind) >= 0 ? document.querySelector('input[name="ct_kind"][value="' + v.kind + '"]') : null;
    if (kr) kr.checked = true;
    el("ct_walk_on").checked = v.walk_on; el("ct_open").value = v.open_time; el("ct_close").value = v.close_time;
    el("ct_slot").value = String(v.slot_minutes); el("ct_window").value = v.window_days == null ? "" : String(v.window_days);
    if (!ctEd.draft) ctEd.pin = f && f.lat != null ? { lat: f.lat, lng: f.lng } : null;
    ctEd.draft = null;
    function syncWalk(){ el("ctGrid").hidden = el("ct_walk_on").checked; }
    el("ct_walk_on").addEventListener("change", syncWalk); syncWalk();
    drawCourtPin();
    vmap = initPinMap(ctEd.pin ? [ctEd.pin.lat, ctEd.pin.lng] : null);
    on("ctPinHere", function(){ if (vmap) { ctEd.pin = centerOf(vmap); drawCourtPin(); } });
    on("ctCancel", function(){ ctEd = null; show("home"); });
    el("ctForm").addEventListener("submit", function(e){ e.preventDefault(); saveCourt(false); });
    on("ctSavePub", function(){ saveCourt(true); });
  },

  /* R4b-2 — one court, one day */
  courtday: function(){
    if (!cd) return show("home");
    var name = ar() && cd.f.name_ar ? cd.f.name_ar : cd.f.name_en, today = cdToday(), max = cdAdd(today, CD_AHEAD);
    var html = '<h1 dir="auto">' + esc(name) + '</h1>' +
      '<p class="help">' + esc(jcT("cd_help")) + '</p>' +
      '<div class="cdbar"><button class="btn ghost small cdstep" type="button" id="cdPrev" aria-label="' + esc(jcT("cd_prev")) + '"' + (cd.date <= today ? ' disabled' : '') + '><span aria-hidden="true">‹</span></button>' +
      '<label class="cddate"><span class="cdpill" id="cdDay" aria-hidden="true">' + esc(cdDayText(cd.date)) + '</span><span class="sr-only">' + esc(jcT("cd_date")) + '</span>' +
      '<input id="cdDate" type="date" min="' + today + '" max="' + max + '" value="' + esc(cd.date) + '"></label>' +
      '<button class="btn ghost small cdstep" type="button" id="cdNext" aria-label="' + esc(jcT("cd_next")) + '"' + (cd.date >= max ? ' disabled' : '') + '><span aria-hidden="true">›</span></button></div>' +
      msgBox();
    if (cd.err) {
      el("view").innerHTML = html + '<div class="row"><button class="btn ghost" type="button" id="cdRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
      showErr(cd.err);
      return cdWire();
    }
    if (!cd.slots) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      cdWire();
      if (!cd.loading) loadDay();
      return;
    }
    var open = cd.slots.map(function(s, i){ return Object.assign({ i: i }, s); }).filter(function(s){ return !cdOver(s); });
    if (cd.form && cd.form.kind === "block" && !open.length) cd.form = null;
    html += (cd.form && cd.form.kind === "block" ? cdBlockHtml(open)
             : open.length ? '<div class="row"><button class="btn" type="button" id="cdBlock">' + esc(jcT("cd_block")) + '</button></div>' : '') +
      (cd.slots.length ? '<ul class="sulist cdlist">' + cdRows(cd.slots).map(cdRowHtml).join("") + '</ul>'
                       : '<p class="help">' + esc(jcT("cd_none")) + '</p>');
    el("view").innerHTML = html;
    var dr = cd.draft; cd.draft = null;
    if (dr) {
      ["cdFrom", "cdTo", "cdLast", "cdWhy", "cdCancelWhy"].forEach(function(id){ if (el(id) && dr[id] != null) el(id).value = dr[id]; });
      var u = dr.until && document.querySelector('input[name="cdUntil"][value="' + (dr.until === "days" ? "days" : "day") + '"]');
      if (u) u.checked = true;
    }
    cdWire();
  },

  households: function(){
    var html = '<h1>' + esc(jcT("adm_hh_title")) + '</h1>' + msgBox();
    if (!hh || !hh.data) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return loadHouseholds();
    }
    var d = hh.data;
    /* nobody waiting: Admin Log and what follows (the search, or the first run's empty line) share the 12px stack */
    var hhStack = !d.pending.length;
    html += '<p class="sub">' + esc(jcFmt("adm_hh_sub", { h: hhCount("homes", d.homes.length), m: hhCount("members", d.homes.reduce(function(n, h){ return n + h.members.length; }, 0)) })) + '</p>' +
      (hhStack ? '<div class="jcstack">' : '') +
      '<div class="row"><button class="btn ghost" type="button" id="logOpen">' + esc(jcT("adm_log_open")) + '</button></div>';
    if (d.pending.length) html += '<h2 class="group">' + esc(jcFmt("adm_hh_pending", { n: d.pending.length })) + '</h2>' +
      '<p class="help">' + esc(jcT("adm_hh_pending_help")) + '</p>' +
      '<ul class="sulist">' + d.pending.map(function(p){
        var h = hhHome(p.home_id);
        return '<li data-invite="' + esc(p.invite_id) + '"><b dir="auto">' + esc(p.requester) + '</b>' +
          (p.email_masked && p.email_masked !== p.requester ? ' <small class="hhEmail" dir="ltr">' + esc(p.email_masked) + '</small>' : '') +
          '<div class="meta">' + esc(jcFmt("adm_hh_wants", { h: h ? hhLabel(h) : jcT("adm_h_no_home"), t: hDate(p.created_at) })) + '</div>' +
          '<div class="acts"><button class="mini" type="button" data-inv="' + esc(p.invite_id) + '" data-yes="1">' + esc(jcT("adm_hh_approve")) + '</button>' +
          '<button class="mini danger" type="button" data-inv="' + esc(p.invite_id) + '" data-yes="0">' + esc(jcT("adm_hh_decline")) + '</button></div></li>';
      }).join("") + '</ul>';
    if (d.homes.length) html += jcSearchHtml({ id: "hhSearch", placeholder: jcT("adm_hh_search"), value: hh.q || "" }) + (hhStack ? '</div>' : '');
    html += '<div id="hhListBox">' + hhListHtml() + '</div>' + (hhStack && !d.homes.length ? '</div>' : '');
    el("view").innerHTML = html;
    on("logOpen", function(){ hlog = null; show("adminlog"); });
    wireHouseholds(document);
    /* OT-2: the search redraws only the homes, so the box keeps focus and what's typed */
    var hs = el("hhSearch");
    if (hs) hs.addEventListener("input", function(){
      hh.q = hs.value;
      hh.open = null;                                   /* a half-open edit would come back empty: close it */
      el("hhListBox").innerHTML = hhListHtml();
      wireHouseholds(el("hhListBox"));
    });
    if (hh.focus) {                          /* opened from a notice: that home, once */
      var li = document.querySelector('[data-home="' + CSS.escape(hh.focus) + '"]');
      hh.focus = null;
      if (li) {
        li.classList.add("focus");
        if (li.scrollIntoView) li.scrollIntoView({ block: "center" });
        /* a pin notice lands one tap from the fix (R1.1) */
        var pb = li.querySelector('[data-hh="pin"]');
        if (pb && pinFlagged(hhHome(li.dataset.home))) pb.focus();
      }
      else showErr("HOME_GONE");
    }
  },

  /* R1.1 — fix a home's own pin from Households (the sign-ups pin move's map, ring and confirm) */
  hhpin: function(){
    var h = hhHome(hhPin && hhPin.id);
    if (!h) { hhPin = null; return show("households"); }
    var flags = pinFlags(h);
    el("view").innerHTML =
      '<h1>' + esc(jcT(h.lat != null ? "adm_hh_pin_fix" : "adm_hh_pin_set")) + '</h1>' +
      '<p class="sub">' + esc(hhLabel(h)) + '</p>' +
      '<div class="panel"><p class="help">' + esc(jcT(h.lat != null ? "adm_pm_now_home" : "adm_pm_now_none")) + ' ' +
        esc(jcT("adm_hh_pin_help")) + '</p>' +
        (flags.length ? '<div class="flags">' + flags.map(function(t){ return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' : '') +
        pinMapHtml() +
        msgBox() +
        '<button class="btn" type="button" id="hhPinGo">' + esc(jcT("adm_hh_pin_go")) + '</button>' +
        '<button class="btn ghost" type="button" id="hhPinCancel">' + esc(jcT("ev_cancel")) + '</button>' +
      '</div>';
    vmap = initPinMap(h.lat != null && h.lng != null ? [h.lat, h.lng] : null);
    on("hhPinGo", hhPinSave);
    on("hhPinCancel", function(){ if (hhBusy) return; hhPin = null; show("households"); });
    if (hhBusy) ["hhPinGo", "hhPinCancel"].forEach(function(b){ el(b).disabled = true; });   /* redrawn mid-save (language) */
  },

  /* R1 — the admin log: who did what, newest 100. The stored target holds ids: only a home
     label is ever drawn from it. No actor = a scheduled job (R2a's auto-close). */
  adminlog: function(){
    var html = '<h1>' + esc(jcT("adm_log_title")) + '</h1>' + msgBox();
    if (!hlog) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return rpc("jc_admin_log_list").then(function(d){
        hlog = Array.isArray(d) ? d.filter(hObj) : [];
        if (current === "adminlog") VIEWS.adminlog();
      }, fail);
    }
    html += '<p class="sub">' + esc(jcT("adm_log_sub")) + '</p>' +
      (hlog.length ? '<ul class="fblist">' + hlog.map(function(l){
        var t = hObj(l.target) || {}, h = typeof t.home_id === "string" ? hhHome(t.home_id) : null;
        var what = l.action === "module_set" && MD_KEYS.indexOf(t.module) >= 0 && typeof t.on === "boolean"
          ? jcFmt(t.on ? "adm_log_module_set_on" : "adm_log_module_set_off", { m: jcModName(t.module) })   /* AM-1b */
          : l.action === "admin_account_delete" && t.last_admin === true ? jcT("adm_log_admin_account_delete_last")   /* LAD */
          : l.action === "place_check" && t.action === "use_pin" ? jcT("adm_log_place_check_pin")   /* CMP-c: it moved a court's pin in Bookings */
          : jcOwn(LOG_KEYS, l.action) ? jcT("adm_log_" + l.action) : jcFmt("adm_log_other", { k: String(l.action) });
        /* LAD: a deleted account has no name left, and it was a person, never the scheduled job */
        var who = typeof l.actor === "string" && l.actor ? l.actor : l.action === "admin_account_delete" ? "" : jcT("adm_log_auto");
        return '<li class="read"><div class="fbhead"><span class="fbkind">' + esc(what) + '</span>' +
          '<small>' + esc(hDate(l.at)) + '</small></div>' +
          '<p class="fbbody" dir="auto">' + esc([who, h ? hhLabel(h) : ""].filter(Boolean).join(" · ")) + '</p></li>';
      }).join("") + '</ul>' : jcEmptyHtml("logNone", "frm_log"));
    el("view").innerHTML = html;
  },

  /* T5.2 PR 4 — move one sign-up's pin: the home's own pin (everywhere) or this event only */
  pinmove: function(){
    var x = pm.x;
    var where = x.event_lat != null ? "adm_pm_now_event" : x.home_lat != null ? "adm_pm_now_home" : "adm_pm_now_none";
    el("view").innerHTML =
      '<h1>' + esc(jcT("adm_pm_title")) + '</h1>' +
      '<p class="sub">' + esc(jcHomeLabel(x) + " · " + jcVillageName(cfg, x.village)) + '</p>' +
      '<div class="panel"><p class="help">' + esc(jcT(where)) + ' ' + esc(jcT("adm_pm_help")) + '</p>' +
        pinMapHtml() +
        msgBox() +
        '<button class="btn" type="button" id="pmHome">' + esc(jcT("adm_pm_home")) + '</button>' +
        '<button class="btn ghost" type="button" id="pmEvent">' + esc(jcT("adm_pm_event")) + '</button>' +
        (x.event_lat != null ? '<button class="btn ghost" type="button" id="pmReset">' + esc(jcT("adm_pm_reset")) + '</button>' : '') +
      '</div>';
    var lat = x.event_lat != null ? x.event_lat : x.home_lat, lng = x.event_lat != null ? x.event_lng : x.home_lng;
    vmap = initPinMap(lat != null ? [lat, lng] : null);
    on("pmHome", function(){ movePin("home"); });
    on("pmEvent", function(){ movePin("event"); });
    on("pmReset", function(){ movePin("reset"); });
  },
  /* R6c — The Community → Info pages (community admins; the server enforces it): the list, the page editor, the pin
     picker for a row's Directions button. Plan docs/plans/R6-plan.md; contract docs/plans/R6c-contract.md. */
  infolist: function(){ ciListView(); },
  infoedit: function(){ ciEditView(); },
  infopin: function(){ ciPinView(); },
};


/* ---------- FBR: one feedback item's extra lines (Requests and the owner's inbox) ---------- */
function fbReasonName(kind){
  var k = "fbr_reason_" + kind, t = jcT(k);
  return t === k ? jcT("fb_kind_" + kind) : t;
}
/* an event request's kind: the organizer template's own name ("Market"), Something Else, else the key as sent */
function fbTopicName(topic){
  if (topic === "other") return jcT("fbr_topic_other");
  var k = "tpl_" + topic, t = jcT(k);
  return t === k ? topic : t;
}
/* the kind, the organizer answer and the contact the sender chose: one link per detail given (FCB: email, WhatsApp or
   both; both arrive as via "email" plus the number, so the details decide, not via). requests: a request (no contact → say so) */
function fbExtrasHtml(f, requests){
  var out = "";
  if (typeof f.topic === "string" && f.topic) out += '<small class="fbpage">' + esc(jcFmt("fbr_rq_kind", { k: fbTopicName(f.topic) })) + '</small>';
  if (f.volunteer === true || f.volunteer === false) out += '<small class="fbpage">' + esc(jcT(f.volunteer ? "fbr_rq_vol_yes" : "fbr_rq_vol_no")) + '</small>';
  var c = jcObj(f.contact) || {}, a = "";
  if (typeof c.email === "string" && c.email) {
    var mail = jcMailHref(c.email), label = esc(jcFmt("fbr_rq_email", { e: c.email }));
    a += mail ? '<a class="mini fbcontact" dir="ltr" href="' + esc(mail) + '">' + label + '</a>'
      : '<small class="fbpage fbcontact" dir="ltr">' + label + '</small>';
  }
  if (jcWaChatHref(c.whatsapp)) {
    a += '<a class="mini fbcontact" dir="ltr" target="_blank" rel="noopener noreferrer" href="' + esc(jcWaChatHref(c.whatsapp)) + '">' +
      esc(jcFmt("fbr_rq_wa", { n: c.whatsapp })) + '</a>';
  }
  if (a) out += a;
  else if (f.contact_hidden === true) out += '<small class="fbpage fbcontact">' + esc(jcT("fbr_rq_hidden")) + '</small>';
  else if (requests) out += '<small class="fbpage fbcontact">' + esc(jcT("fbr_rq_no_contact")) + '</small>';
  return out;
}
