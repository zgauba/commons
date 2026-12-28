/* admin/pets.js: Pets, Manage one pet, moderation. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- Pets (R5d-1; server S4 + R5a): the community's animals, A–Z; the pets WhatsApp group link ---------- */
function loadPets(){
  if (paLoading) return;
  paLoading = true;
  var seq = paSeq;
  /* the link is read the way residents read it (members only, never the public config). Unreadable (Pets off →
     MODULE_OFF; a code-only admin with no home; the network): link undefined + why, and Save never clears it blind */
  var linkErr = null;
  Promise.all([rpc("jc_admin_pets_list"), rpc("jc_pets_group_get").then(function(d){ return hObj(d) ? (d.link || null) : null; },
                                                                       function(e){ linkErr = (e && e.code) || "UNKNOWN"; return undefined; })]).then(function(r){
    paLoading = false;
    if (seq !== paSeq || !isPetsAdmin()) return;         /* the right ended while it was on its way (as Courts) */
    pa = { list: paClean(r[0]), link: r[1], linkErr: linkErr };
    if (OPEN_PET) {                                      /* once: never a jump later */
      var want = OPEN_PET, oc = petById(want);
      OPEN_PET = null; jcSetUrl("tab=pets");
      if (oc && pmCan(oc) && current === "home" && admTab === "pets") {   /* R5d-3a: straight to Manage */
        paShow = "all"; paQ = "";                        /* Back finds it: never hidden by a chip or a search */
        return pmOpen(oc);
      }
      paFocus = want;
    }
    if (current === "petadmin") return pmKeep();
    if (current === "petsgroup") VIEWS.petsgroup();
    if (current === "home" && admTab === "pets") {
      /* the list lands after the page: a message already on screen ("Done…") survives the redraw (as Courts) */
      var m = el("msg"), keep = m && m.textContent ? { c: m.className, t: m.textContent } : null;
      show("home");
      if (keep && el("msg") && !el("msg").textContent) { el("msg").className = keep.c; el("msg").textContent = keep.t; }
    }
  }, function(e){
    paLoading = false;
    if (seq !== paSeq) return;
    if (e.code === "NOT_ADMIN") return fail(e);
    paFocus = null;                                      /* a later Retry never jumps (review L4) */
    pa = { err: e.code || "UNKNOWN" };
    if (current === "home" && admTab === "pets") { show("home"); showErr(pa.err); }
    if (current === "petsgroup") { VIEWS.petsgroup(); showErr(pa.err); }
    if (current === "petadmin") show("petadmin");       /* Retry + why (review M1) */
  });
}
function petName(p){ return typeof p.name === "string" ? p.name : ""; }
/* well-formed rows of homes' pets only: CC-7c — a stray the server still sends (until CC-7d archives them) is dropped */
function paClean(list){
  return Array.isArray(list) ? list.filter(function(p){ return hObj(p) && typeof p.id === "string" && p.kind === "owned"; }) : [];
}
/* NF-3 order: the owners' villages A–Z (a home with no village first), then name */
function petGroups(list){
  var vc = jcVillageCmp(cfg), groups = {}, keys = [];
  list.forEach(function(p){
    var k = hObj(p.home) && p.home.village ? p.home.village : "";
    if (!groups[k]) { groups[k] = []; keys.push(k); }
    groups[k].push(p);
  });
  keys.sort(vc);
  return keys.map(function(k){
    return { key: k, list: groups[k].slice().sort(function(a, b){ return petName(a).localeCompare(petName(b), jcLang()); }) };
  });
}
var PA_SPECIES = ["cat", "dog", "bird", "rabbit", "other"];
function petRow(p){
  var sp = PA_SPECIES.indexOf(p.species) >= 0 ? p.species : "other";
  var where = hObj(p.home) && p.home.number != null ? jcHomeLabel(p.home) : "";
  var chips = (p.missing === true ? '<span class="chip miss">' + esc(jcT("pt_missing_chip")) + '</span>' : '') +
    (!p.photo_path ? '<span class="chip">' + esc(jcT("pa_no_photo")) + '</span>' : '') +
    (p.sightings_7d > 0 ? '<span class="chip">' + esc(jcFmt("pa_sightings_7d", { n: p.sightings_7d })) + '</span>' : '');
  return '<li data-pet="' + esc(p.id) + '"><b dir="auto">' + esc(petName(p)) + '</b>' +
    (chips ? '<div class="ctchips">' + chips + '</div>' : '') +
    '<div class="meta">' + esc(jcT("pt_sp_" + sp) + " · " + jcT("pt_kind_owned")) + '</div>' +
    (where ? '<div class="meta" dir="auto">' + esc(where) + '</div>' : '') +
    /* R5d-3a (Zee Q2): one way in — Manage (moderation, R5d-3b) */
    '<div class="acts">' + (pmCan(p)
      ? '<button class="btn ghost small" type="button" data-pamanage="' + esc(p.id) + '">' + esc(jcT("pa_manage")) + '</button>' : '') +
    '<a class="btn ghost small" href="../pets/?pet=' + encodeURIComponent(p.id) + '">' + esc(jcT("pa_view")) + '</a></div></li>';
}
/* OT-3 (Zee 2026-11-14): the group link is a settings row with its own screen in plain words; the pets get chips
   (All · Missing · Archived, with counts) and a search, as Events. CC-7c: Reported strays moved to the
   Cats page's Reports tab. */
function paGroupRow(){
  var d = pa.link === undefined ? "pa_row_unread" : pa.link ? "pa_row_set" : "pa_row_none";
  return '<ul class="setrows" id="paGroupRows">' + setRow("paGroupOpen", jcT("pa_group"), jcT(d), !pa.link) + '</ul>';
}
function paFields(p){
  var h = hObj(p.home) ? p.home : null;
  return [petName(p), h && h.number != null ? jcHomeLabel(h) : "", h && h.village ? jcVillageName(cfg, h.village) : ""];
}
function paParts(){
  var live = pa.list.filter(function(p){ return p.status === "active"; });
  var all = {
    all: live,
    missing: live.filter(function(p){ return p.missing === true; }),
    archived: pa.list.filter(function(p){ return p.status !== "active"; })
  };
  var q = paQ.trim(), m = {};
  PA_SHOWS.forEach(function(k){ m[k] = all[k].filter(function(p){ return jcMatches(q, paFields(p)); }); });
  var list = m[paShow], html;
  if (!list.length) html = !q && paShow === "all" ? jcEmptyHtml("paNone", "frm_pa", { attrs: ' role="status"' })
    : '<p class="help" id="paNone" role="status">' + esc(q ? jcFmt("pa_no_match", { q: q }) : jcT("pa_none_" + paShow)) + '</p>';
  /* archived: names; Restore for 30 days (soft archive), names only after. The reason is in the admin log. */
  else if (paShow === "archived") html = '<ul class="sulist jcgrid" id="paArchived">' + list.slice().sort(function(a, b){
      return petName(a).localeCompare(petName(b), jcLang()); }).map(paArchRow).join("") + '</ul>';
  else html = petGroups(list).map(function(g){
      return '<h2 class="group">' + esc(g.key ? jcVillageName(cfg, g.key) : jcT("pa_no_village")) + ' · ' + esc(g.list.length) + '</h2>' +
        '<ul class="sulist jcgrid" id="paList-' + esc(g.key || "none") + '">' + g.list.map(petRow).join("") + '</ul>';
    }).join("");
  return {
    chips: jcChipsHtml({ id: "paChips", prefix: "paShow-", label: jcT("pa_filter"), current: paShow,
                         items: PA_SHOWS.map(function(k){ return { key: k, text: jcT("pa_show_" + k), n: m[k].length }; }) }),
    list: html
  };
}
function admPetsHtml(){
  if (!pa) { loadPets(); return '<p class="help">' + esc(jcT("working")) + '</p>'; }
  if (pa.err) return '<div class="row"><button class="btn ghost" type="button" id="paRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
  if (paFocus) { paShow = "all"; paQ = ""; }               /* the animal asked for is never hidden by a chip or a search */
  var p = paParts();
  return (jcModuleOn(cfg, "pets") ? '' : '<p class="notice" id="paOff">' + esc(jcT("pa_module_off")) + '</p>') +
    paGroupRow() +
    '<div class="evtools"><div id="paChipsBox">' + p.chips + '</div>' +
    jcSearchHtml({ id: "paSearch", placeholder: jcT("pa_search"), value: paQ }) + '</div>' +
    '<div id="paListBox">' + p.list + '</div>';
}
/* soft archive: whole days left to restore (the server's restorable_until is null once it can't be) */
function paDaysLeft(p, now){
  var t = Date.parse(p && p.restorable_until), ms = t - (now || Date.now());
  return isFinite(t) && ms > 0 ? Math.ceil(ms / 864e5) : 0;
}
function paArchRow(p){
  var left = paDaysLeft(p);
  return '<li data-pet="' + esc(p.id) + '"><span dir="auto">' + esc(petName(p)) + '</span>' + (!left ? '' :
    '<div class="meta">' + esc(left === 1 ? jcT("pa_restore_left_1") : jcFmt("pa_restore_left", { d: left })) + '</div>' +
    '<div class="acts"><button class="mini" type="button" id="paRestore-' + esc(p.id) + '" data-parestore="' + esc(p.id) + '"' +
      (paBusy ? ' disabled' : '') + '>' + esc(jcT("pa_restore")) + '</button></div>') + '</li>';
}
function paRestore(id, btn){
  var f = petById(id);
  if (!f || paBusy || f.status === "active" || !paDaysLeft(f)) return;
  var n = petName(f);
  if (!window.confirm(jcFmt("pa_restore_q_owned", { n: n }))) return;
  paBusy = true; busy(btn, true);
  rpc("jc_admin_pet_restore", { p_pet: id }).then(function(list){
    paBusy = false;
    if (Array.isArray(list) && pa && !pa.err) pa.list = paClean(list);
    else pa = null;
    if (current !== "home" || admTab !== "pets") return;
    show("home");
    showOk(jcFmt("pa_restored", { n: n }));
  }, function(e){
    paBusy = false;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (current !== "home" || admTab !== "pets") return;
    if (code === "NOT_FOUND" || code === "RESTORE_EXPIRED") pa = null;    /* the row changed: read the list again */
    show("home");
    jcShowErrFor("pa_err_", code);
  });
}
function wirePaChips(){
  jcChipsWire("paChips", "paShow-", function(k){
    if (PA_SHOWS.indexOf(k) < 0) return;
    paShow = k; jcSetUrl("tab=pets&show=" + k); show("home");
  });
}
function wirePets(){
  on("paRetry", function(){ pa = null; show("home"); });
  on("paGroupOpen", function(){ show("petsgroup"); });
  /* one listener on the box: the search redraws the rows inside it */
  if (el("paListBox")) el("paListBox").addEventListener("click", function(e){
    var r = e.target.closest && e.target.closest("[data-parestore]");
    if (r) return paRestore(r.dataset.parestore, r.id);
    var b = e.target.closest && e.target.closest("[data-pamanage]");
    var f = b && petById(b.dataset.pamanage);
    if (f) pmOpen(f);
  });
  if (!el("paChips")) return;
  wirePaChips();
  var s = el("paSearch");
  if (s) s.addEventListener("input", function(){
    paQ = s.value;                                         /* only the chips and the list redraw: the box keeps focus */
    var p = paParts();
    el("paChipsBox").innerHTML = p.chips;
    el("paListBox").innerHTML = p.list;
    wirePaChips();
  });
  if (paFocus && current === "home" && admTab === "pets" && pa && pa.list) {   /* from an animal's Admin button: that animal, once */
    var id = paFocus; paFocus = null;
    var li = document.querySelector('#view [data-pet="' + CSS.escape(id) + '"]');
    if (li) {
      li.classList.add("focus"); li.setAttribute("tabindex", "-1");
      if (li.scrollIntoView) li.scrollIntoView({ block: "center" });
      li.focus({ preventScroll: true });                 /* keyboard / screen reader land on it too (review L) */
    }
    else jcShowErrFor("pa_err_", "NOT_FOUND");
  }
}
function petsLinkSave(v, btn){
  if (paBusy) return;
  v = String(v || "").trim();
  /* an empty Save never clears blind (both reviews M1): the link unreadable or none set → ask for one; a link set →
     the same question as Remove */
  if (!v && btn === "paLinkSave") {
    if (!pa || pa.err || !pa.link) return jcShowErrFor("pa_err_", "NEED_LINK");
    if (!window.confirm(jcT("pa_group_clear_q"))) return;
  }
  /* the server's rule, said before sending; BAD_LINK has its own words here (the shared one means an invite link) */
  if (v && !jcWaGroupOk(v)) return jcShowErrFor("pa_err_", "BAD_LINK");
  paBusy = true; busy(btn, true);
  rpc("jc_admin_pets_group_set", { p_link: v }).then(function(r){
    paBusy = false;
    if (pa && !pa.err) pa.link = hObj(r) && typeof r.link === "string" ? r.link : null;
    if (current === "petsgroup") { show("petsgroup"); showOk(jcT(v ? "pa_group_saved" : "pa_group_cleared")); }
  }, function(e){
    paBusy = false; busy(btn, false);
    if (e.code === "NOT_ADMIN") return fail(e);
    jcShowErrFor("pa_err_", e.code);
  });
}

/* ---------- R5d-3a: Manage one pet (reads jc_pet_get; CC-7c: the strays' care record + log left with them) ---------- */
function pmCan(p){ return !!p && p.status === "active"; }   /* R5d-3b: every active pet (moderation) */
function pmOpen(f){
  if (!isPetsAdmin() || !pmCan(f)) return;
  pv = { id: f.id, detail: null, err: null, loading: false, busy: false, arch: false, why: "", hidden: null, hiddenOpen: false };
  admTab = "pets";
  show("petadmin");
  try { window.scrollTo(0, 0); } catch(e){}
}
/* Back: the list as it was (chip, search), that animal's row in view */
function pmLeave(){
  if (pv && pv.busy) return;
  var id = pv && pv.id;
  pv = null; admTab = "pets";
  show("home");
  var li = id && document.querySelector('#view [data-pet="' + CSS.escape(id) + '"]');
  if (li) { li.setAttribute("tabindex", "-1"); if (li.scrollIntoView) li.scrollIntoView({ block: "center" }); li.focus({ preventScroll: true }); }
}
function pmGone(){
  pv = null; pa = null; admTab = "pets";
  jcSetUrl("tab=pets");
  show("home");
  jcShowErrFor("pa_err_", "NOT_FOUND");                 /* archived or gone meanwhile */
}
/* a redraw after an answer lands: a message already on screen ("Saved.") stays */
function pmKeep(){
  if (current !== "petadmin") return;
  var m = el("msg"), keep = m && m.textContent ? { c: m.className, t: m.textContent } : null;
  /* jcFocusKeep never puts focus back in a text field (it moves to the h1): a phone's keyboard would close mid-word
     (review M2) — so the field being typed in gets focus and its caret back here */
  var a = document.activeElement, typing = a && a.id === "pmWhy" ? a.id : null;
  var sel = typing ? [a.selectionStart, a.selectionEnd] : null;
  show("petadmin");
  var n = el("msg");
  /* a success message stays even if the pet can't be read again just now: the write did land (review L3) */
  if (keep && n && (!n.textContent || / ok/.test(" " + keep.c))) { n.className = keep.c; n.textContent = keep.t; }
  var f = typing && el(typing);
  if (f) { f.focus({ preventScroll: true }); if (sel) try { f.setSelectionRange(sel[0], sel[1]); } catch(e){} }
}
function pmLoad(){
  var me = pv, seq = me.seq = (me.seq || 0) + 1;
  me.loading = true;
  rpc("jc_pet_get", { p_pet: me.id }).then(function(d){
    if (pv !== me || seq !== me.seq) return;             /* an older read (before a log add) never wins (review M3) */
    me.loading = false;
    me.detail = hObj(d) || {}; me.err = null;
    pmKeep();
    pmLoadHidden(me, seq);
  }, function(e){
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (pv !== me || seq !== me.seq) return;
    me.loading = false;
    if (code === "NOT_FOUND") return current === "petadmin" ? pmGone() : null;
    me.err = code;                                       /* MODULE_OFF → the "once Pets is on" notice (Zee Q1 = A) */
    pmKeep();
  });
}
/* soft archive: hidden sightings, read after the pet (a failed read just leaves the section out) */
function pmLoadHidden(me, seq){
  rpc("jc_admin_pet_hidden_sightings", { p_pet: me.id }).then(function(h){
    if (pv !== me || seq !== me.seq) return;
    me.hidden = Array.isArray(h) ? h.filter(function(s){ return hObj(s) && Number.isSafeInteger(s.id); }) : [];
    pmKeep();
  }, function(e){
    if (e && e.code === "NOT_ADMIN") return fail(e);
    /* a failed read keeps what was shown (or leaves the section out if nothing was) */
  });
}
/* one write at a time; NOT_FOUND = archived meanwhile → the list; anything else stays on the form */
function pmWrite(btn, call, done){
  var me = pv;
  if (!me || me.busy) return;
  me.busy = true; busy(btn, true);
  call().then(function(r){
    me.busy = false;
    if (pv !== me) return;
    done(r, me);
  }, function(e){
    me.busy = false;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (pv !== me || current !== "petadmin") return;
    if (code === "NOT_FOUND") return pmGone();
    show("petadmin");
    jcShowErrFor("pm_err_", code);
  });
}

/* ---------- R5d-3b: moderation on Manage — hide a sighting, archive with a reason (server S4) ---------- */
/* care v2 (Zee Q1): sightings from the last 7 days in their own section at the top of Manage; older ones stay below */
function pmSights(){
  var list = pv.detail && Array.isArray(pv.detail.sightings) ? pv.detail.sightings.filter(function(s){ return hObj(s) && Number.isSafeInteger(s.id); }) : null;
  if (!list) return null;
  var fresh = function(s){ var d = jcDaysSince(s.seen_at); return d >= 0 && d < 7; };
  return { recent: list.filter(fresh), older: list.filter(function(s){ return !fresh(s); }) };
}
function pmSightNewHtml(live, off){
  var g = live ? pmSights() : null;
  if (!g || !g.recent.length) return '';
  return '<h2 class="group" id="pmSightNewH">' + esc(jcT("pm_sight_new")) + '</h2><p class="help">' + esc(jcT("pm_hide_help")) + '</p>' +
    '<ul class="sulist" id="pmSightNew">' + g.recent.map(function(s){ return pmSightLi(s, off); }).join("") + '</ul>';
}
function pmSightHtml(live, off){
  var h = '<h2 class="group">' + esc(jcT("pt_sightings")) + '</h2>';
  if (!live) return h + '<p class="help" id="pmSightOff">' + esc(jcT("pm_sight_off")) + '</p>';
  var g = pmSights();
  if (!g) return h + (pv.err ? '' : '<p class="help">' + esc(jcT("working")) + '</p>');
  if (!g.older.length) return g.recent.length ? '' : h + '<p class="help" id="pmSightNone">' + esc(jcT("pt_sightings_none")) + '</p>';
  return h + (g.recent.length ? '' : '<p class="help">' + esc(jcT("pm_hide_help")) + '</p>') +
    '<ul class="sulist" id="pmSight">' + g.older.map(function(s){ return pmSightLi(s, off); }).join("") + '</ul>';
}
function pmHiddenHtml(live, off){
  var list = live && pv.hidden;
  if (!list || !list.length) return '';
  return '<button class="btn ghost" type="button" id="pmHiddenToggle" aria-expanded="' + pv.hiddenOpen + '" aria-controls="pmHidden">' +
      esc(jcFmt("pm_hidden_n", { n: list.length })) + '</button>' +
    (!pv.hiddenOpen ? '' : '<p class="help">' + esc(jcT("pm_unhide_help")) + '</p>' +
      '<ul class="sulist" id="pmHidden">' + list.map(function(s){ return pmSightLi(s, off, true); }).join("") + '</ul>');
}
function pmSightLi(s, off, hidden){
  var pos = jcFinite(s.lat) && jcFinite(s.lng);
  return '<li data-sighting="' + esc(String(s.id)) + '"><div class="meta">' + esc(hDate(s.seen_at)) + '</div>' +
    (s.note ? '<div dir="auto">' + esc(s.note) + '</div>' : '') +
    '<div class="acts">' + (pos ? jcMapLink(s.lat, s.lng, "btn ghost small") : '') +
    (hidden ? '<button class="mini" type="button" id="pmUnhide-' + esc(String(s.id)) + '" data-pmunhide="' + esc(String(s.id)) + '"' + off + '>' +
      esc(jcT("pm_unhide")) + '</button>'
    : '<button class="mini danger" type="button" id="pmHide-' + esc(String(s.id)) + '" data-pmhide="' + esc(String(s.id)) + '"' + off + '>' +
      esc(jcT("pm_hide")) + '</button>') + '</div></li>';
}
function pmArchiveHtml(f, home, off){
  var n = petName(f);
  var help = jcFmt("pm_arch_help_owned", { n: n, h: home || jcT("pm_arch_a_home") });
  if (!pv.arch) return '<div class="panel danger-zone" id="pmArch"><p class="help">' + esc(help) + '</p>' +
    '<button class="btn ghost danger" type="button" id="pmArchOpen"' + off + '>' + esc(jcFmt("pm_arch_open", { n: n })) + '</button></div>';
  return '<div class="panel danger-zone" id="pmArch"><p class="help"><b>' + esc(help) + '</b></p>' +
    '<label>' + esc(jcT("pm_why")) + '<input id="pmWhy" type="text" maxlength="200" dir="auto" autocomplete="off"></label>' +
    '<p class="help">' + esc(jcT("pm_why_help")) + '</p>' +
    '<div class="row"><button class="btn danger-fill typed" type="button" id="pmArchGo"' + off + '>' + esc(jcFmt("pm_arch_go", { n: n })) + '</button>' +
    '<button class="btn ghost" type="button" id="pmArchKeep">' + esc(jcT("pm_arch_keep")) + '</button></div></div>';
}
function pmHide(id, btn){
  if (!pv || pv.busy || !Number.isSafeInteger(id)) return;
  if (!window.confirm(jcT("pm_hide_q"))) return;
  pmSightAct("jc_admin_sighting_hide", id, btn, "pm_hidden");
}
/* soft archive: no confirm — showing it again is the undo, and Hide is one tap away */
function pmUnhide(id, btn){
  if (!pv || pv.busy || !Number.isSafeInteger(id)) return;
  pmSightAct("jc_admin_sighting_unhide", id, btn, "pm_unhidden");
}
function pmSightAct(fn, id, btn, okKey){
  function gone(me){
    me.detail = null; me.err = null; me.loading = false; me.hidden = null;   /* read the sightings (and hidden ones) again */
    show("petadmin");
    showOk(jcT(okKey));
  }
  var me0 = pv;
  me0.busy = true; busy(btn, true);
  rpc(fn, { p_sighting: id }).then(function(){
    me0.busy = false;
    if (pv === me0 && current === "petadmin") gone(me0);
  }, function(e){
    me0.busy = false;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (pv !== me0 || current !== "petadmin") return;
    if (code === "NOT_FOUND") return gone(me0);           /* already done (another tap, another organizer) */
    show("petadmin");
    jcShowErrFor("pm_err_", code);
  });
}
/* the typed reason is the confirm (as a court booking's cancel); it goes to the admin log, never to residents */
function pmArchive(f, home){
  var why = (pv && pv.why || "").trim(), n = petName(f);
  if (why.length < 3) { jcShowErrFor("pm_err_", "REASON_REQUIRED"); if (el("pmWhy")) el("pmWhy").focus(); return; }
  pmWrite("pmArchGo", function(){ return rpc("jc_admin_pet_archive", { p_pet: f.id, p_reason: why }); }, function(list){
    pv = null; admTab = "pets";
    if (Array.isArray(list) && pa && !pa.err) pa.list = paClean(list);
    else pa = null;
    jcSetUrl("tab=pets");
    show("home");
    try { window.scrollTo(0, 0); } catch(e){}
    showOk(jcFmt("pm_archived", { n: n }));
  });
}

/* the pet with this id in the Pets list, or null */
function petById(id){ return ((pa && pa.list) || []).filter(function(p){ return p.id === id; })[0] || null; }
