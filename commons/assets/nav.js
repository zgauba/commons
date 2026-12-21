/* Bottom tab bar (wireframe v4.1 band 04; R3a: the resident chooses it, docs/plans/R3-app-shell.md).
   A REGISTRY of destinations; each is offered only while available, re-checked on EVERY render
   against the live config the page just loaded (a module flag is the compliance kill switch):
   - a module destination needs its flag on AND its page to exist (page: false = not built yet;
     bookings/ shipped in R4c, pets/ in R5b-1);
   - Organizer Tools needs some admin role (any admin scope, an event, or owner). Display only:
     every admin RPC is still gated by the server.
   My Home is never stored and never filtered: it is always the last button. Organizer Tools is never
   chosen either: for an organizer it is always the button before My Home, so they choose 3, not 4
   (Zee, 2026-11-14). */
var JC_DEST = [
  { key: "commons",   path: "",           icon: "mark",      label: "tab_home",         auto: true },
  { key: "events",    path: "events/",    icon: "events",    label: "module_events",    auto: true, module: "events",   page: true },
  { key: "bookings",  path: "bookings/",  icon: "bookings",  label: "module_bookings",  auto: true, module: "bookings", page: true },
  { key: "pets",      path: "pets/",      icon: "pets",      label: "feat_pets",        auto: true, module: "pets",     page: true },
  { key: "cats",      path: "cats/",      icon: "cats",      label: "feat_cats",        auto: true, module: "cats",     page: true },   /* CC-1 */
  { key: "community", path: "community/", icon: "community", label: "module_community", auto: true, module: "community", page: true },   /* R6 */
  { key: "marketplace", path: "marketplace/", icon: "marketplace", label: "module_marketplace", auto: true, module: "marketplace", page: true },
  { key: "borrow", path: "marketplace/?tab=borrow", icon: "borrow", label: "module_borrow", auto: true, module: "borrow", page: true },   /* MK-d */
  { key: "admin",     path: "admin/",     icon: "tools",     label: "tab_admin",        admin: true }
];
var JC_HOME_DEST = { key: "home", path: "home/", icon: "house", label: "tab_my_home" };
var JC_BAR_MAX = 4;                         /* chosen buttons; + My Home = 5 (44 px targets) */
function jcBarMax(me){ return jcIsAdmin(me) ? JC_BAR_MAX - 1 : JC_BAR_MAX; }   /* organizers: + Organizer Tools */
/* Does this organizer run this module? (default bar order only — display, never a permission) */
function jcRuns(me, key){
  me = me || {};
  var sc = Array.isArray(me.admin_scopes) ? me.admin_scopes : [];
  return sc.indexOf(key) >= 0 || (key === "events" && Array.isArray(me.admin_events) && me.admin_events.length > 0);
}

function jcDest(key){
  if (key === "home") return JC_HOME_DEST;
  for (var i = 0; i < JC_DEST.length; i++) if (JC_DEST[i].key === key) return JC_DEST[i];
  return null;
}
/* A destination's label: a module (and The Community) shows the community's own section name (RM). */
function jcDestLabel(d){
  return Object.prototype.hasOwnProperty.call(JC_MOD_NAME, d.key) ? jcModName(d.key) : jcT(d.label);   /* RM-ok */
}
/* Cats roles (CC-1: coordinators 'cats', volunteers 'cats_vol') work on the Cats page only: they never show
   Organizer Tools (plan CC Step 2 item 2). Marketplace admins (AG-1) likewise moderate Buy & Sell and Borrow on the
   Marketplace page's Reports tab (MK). Display only — the server gates every call. */
var JC_NOT_ORGANIZER = ["cats", "cats_vol", "marketplace"];
/* A role's name ("Pets admins", "Cats coordinators"): a renamed section shows its own name (RM). Shared by the
   Admins screen and the new-role notice on the Commons home (AG-1). */
function jcRoleName(s){
  if (s === "cats" || s === "cats_vol") return jcFmt("adm_ad_scope_" + s, { m: jcModName("cats") });
  return s === "bookings" || s === "pets" || s === "marketplace" ? jcFmt("adm_ad_scope_mod", { m: jcModName(s) }) : jcT("adm_ad_scope_" + s);   /* RM-ok */
}
function jcIsAdmin(me){
  me = me || {};
  return (Array.isArray(me.admin_scopes) && me.admin_scopes.some(function(s){ return JC_NOT_ORGANIZER.indexOf(s) < 0; })) ||
         (Array.isArray(me.admin_events) && me.admin_events.length > 0) || me.is_owner === true;
}
function jcDestOk(key, me, cfg){
  var d = jcDest(key);
  if (!d) return false;
  if (key === "home") return true;
  if (d.admin) return jcIsAdmin(me);
  if (d.page === false) return false;
  if (d.module) {
    var mods = (cfg && cfg.modules) || {};
    var m = Object.prototype.hasOwnProperty.call(mods, d.module) ? mods[d.module] : null;
    return !!(m && m.enabled === true);
  }
  return true;
}

/* The saved choices, strictly read (prefs is stored JSON: never trusted, never rendered —
   only matched against the registry). Shape: account.prefs.shell =
   { v: 1, tabs: [key…], start: key, known: [key…] }. Anything unexpected → null (= the default
   bar). Unknown keys inside tabs/known are dropped one by one (a newer client may know more). */
function jcShellSaved(me){
  var p = me && me.account && me.account.prefs;
  if (!p || typeof p !== "object" || Array.isArray(p) || !Object.prototype.hasOwnProperty.call(p, "shell")) return null;
  var s = p.shell;
  if (!s || typeof s !== "object" || Array.isArray(s) || s.v !== 1) return null;
  function keys(a){
    if (!Array.isArray(a) || a.length > 12) return null;
    var out = [];
    a.forEach(function(k){ if (typeof k === "string" && k !== "home" && jcDest(k) && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  var tabs = keys(s.tabs);
  if (!tabs) return null;
  return { tabs: tabs, known: keys(s.known) || [],
           start: typeof s.start === "string" && jcDest(s.start) ? s.start : "commons" };
}

/* What to draw now: { tabs: the chosen keys in order (≤ jcBarMax), start: a key available now, saved }.
   Organizer Tools is never among them (jcTabBar adds it for organizers). An organizer's default bar puts
   the modules they run first, after Commons (Zee, 2026-11-15); a community admin or the owner runs them all.
   No saved choice = Commons · live modules (today's bar). Saved: the chosen ones still available,
   plus any destination that became available since the save (not in `known`) while there is room,
   so a customised bar never hides a module switched on later. A saved Courts while Courts is off
   stays saved and comes back with the module. */
function jcShell(me, cfg){
  var saved = jcShellSaved(me);
  var ok = function(k){ return jcDestOk(k, me, cfg); };
  var tabs;
  if (!saved) {
    tabs = JC_DEST.filter(function(d){ return d.auto && ok(d.key); }).map(function(d){ return d.key; });
    var sc = (me && Array.isArray(me.admin_scopes)) ? me.admin_scopes : [];
    if (jcIsAdmin(me) && !(me && me.is_owner === true) && sc.indexOf("community") < 0) {
      var rank = function(k){ return k === "commons" ? 0 : jcRuns(me, k) ? 1 : 2; };
      tabs = tabs.map(function(k, i){ return { k: k, i: i }; })
        .sort(function(a, b){ return rank(a.k) - rank(b.k) || a.i - b.i; }).map(function(x){ return x.k; });
    }
  } else {
    tabs = saved.tabs.filter(function(k){ return k !== "admin" && ok(k); });
    JC_DEST.forEach(function(d){
      if (d.auto && ok(d.key) && saved.known.indexOf(d.key) < 0 && tabs.indexOf(d.key) < 0) tabs.push(d.key);
    });
  }
  return { tabs: tabs.slice(0, jcBarMax(me)), start: saved && ok(saved.start) ? saved.start : "commons", saved: saved };
}

/* root = relative path to the Commons root from the current page ("" or "../"). */
function jcTabBar(root, active, cfg){
  var items = jcShell(JC_ME, cfg).tabs.map(jcDest);
  if (jcIsAdmin(JC_ME)) items.push(jcDest("admin"));   /* organizers: always the button before My Home */
  items.push(JC_HOME_DEST);                  /* outside every filter: the bar is never empty */

  var nav = el("tabbar");
  if (!nav) {
    nav = document.createElement("nav");
    nav.id = "tabbar";
    nav.className = "tabbar";
    document.body.appendChild(nav);
    document.body.classList.add("has-tabbar");
  }
  nav.setAttribute("aria-label", jcT("tab_bar_label"));   /* not "Commons": that is its first button (P2) */
  nav.innerHTML = items.map(function(it){
    return '<a href="' + esc((root + it.path) || "./") + '" data-tab="' + esc(it.key) + '"' +
      (it.key === active ? ' aria-current="page"' : '') + '>' +
      jcIcon(it.icon, 20) + '<span dir="auto">' + esc(jcDestLabel(it)) + '</span></a>';
  }).join("");
  /* RM: a renamed section may take two lines — the page keeps clear of the bar's real height, re-measured
     whenever the bar changes size (fonts loading, rotation, text zoom) (review M3) */
  /* A label that still needs a third line (a wide font, e.g. some Arabic fonts) gets smaller text instead of
     being cut off (CI WebKit, 2026-11-11). Measured, so it adapts to whatever font the phone has. */
  var fit = function(){
    Array.prototype.forEach.call(nav.querySelectorAll("a span"), function(s){
      s.classList.remove("tight");
      if (s.scrollHeight > s.clientHeight + 1) s.classList.add("tight");
    });
    document.body.style.paddingBottom = Math.max(nav.offsetHeight, 60) + "px";
  };
  fit();
  if (!nav.jcFit && window.ResizeObserver) { nav.jcFit = new ResizeObserver(fit); nav.jcFit.observe(nav); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);   /* a late font can need a 3rd line without resizing the bar */
  jcBanner(cfg);
  var back = el("jcBackBtn");                 /* language switch: the back label follows (review) */
  if (back) back.setAttribute("aria-label", jcT(back.dataset.key));
}

/* Sub-tab rows (R3c, WAI-ARIA tabs): event Map · List · Sign-Up, My Home, Organizer Tools.
   jcTabsHtml → the row; the page wraps its content in jcTabPanel(...) and calls jcTabsWire after
   setting innerHTML. Selecting a tab re-renders the page (pick), then focus goes back to the new
   selected tab. Keys: ←/→ (mirrored in right-to-left), Home/End; selection follows focus. One tab
   is in the Tab order (roving tabindex). prefix + key = each tab's id. */
function jcTabsHtml(prefix, keys, selected, labelOf, name, panelId){
  return '<div class="subtabs" role="tablist" aria-label="' + esc(name) + '">' + keys.map(function(k){
    var on = k === selected;
    return '<button type="button" role="tab" id="' + esc(prefix + k) + '" aria-selected="' + on + '"' +
      ' aria-controls="' + esc(panelId) + '" tabindex="' + (on ? 0 : -1) + '">' + esc(labelOf(k)) + '</button>';
  }).join("") + '</div>';
}
/* A row wider than the screen (Organizer Tools, Cats: admin UI review G2): the selected tab scrolls fully into view,
   and a fade marks each edge with more tabs past it (.more-start / .more-end, logical: mirrored in Arabic).
   Only the row scrolls, never the page. */
function jcTabsOverflow(row){
  if (!row || !row.classList.contains("subtabs")) return;
  var ro = window.ResizeObserver ? new ResizeObserver(edges) : null;
  function edges(){
    if (!row.isConnected) { if (ro) ro.disconnect(); return; }   /* the row was redrawn: let this one go */
    var max = row.scrollWidth - row.clientWidth, pos = Math.abs(row.scrollLeft);   /* scrollLeft is ≤ 0 in right-to-left */
    row.classList.toggle("more-start", max > 1 && pos > 1);
    row.classList.toggle("more-end", max > 1 && pos < max - 1);
  }
  var sel = row.querySelector('[aria-selected="true"]');
  if (sel && row.scrollWidth > row.clientWidth) {
    var r = row.getBoundingClientRect(), b = sel.getBoundingClientRect(), pad = 36;   /* clear of the 32px fade (code review) */
    if (b.left < r.left + pad) row.scrollLeft -= r.left + pad - b.left;
    else if (b.right > r.right - pad) row.scrollLeft += b.right - (r.right - pad);
  }
  edges();
  row.addEventListener("scroll", edges, { passive: true });
  if (ro) ro.observe(row);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(edges);   /* a late font widens the tabs */
}
function jcTabPanel(prefix, selected, panelId){
  return 'id="' + esc(panelId) + '" role="tabpanel" aria-labelledby="' + esc(prefix + selected) + '"';
}
function jcTabsWire(prefix, keys, pick){
  jcTabsOverflow(el(prefix + keys[0]) && el(prefix + keys[0]).parentNode);
  function go(k){
    pick(k);                                       /* a click on the selected tab still redraws (as before) */
    if (el(prefix + k)) el(prefix + k).focus();   /* the row was redrawn: keyboard focus stays on the tab */
  }
  keys.forEach(function(k, i){
    var b = el(prefix + k);
    if (!b) return;
    b.addEventListener("click", function(){ go(k); });
    b.addEventListener("keydown", function(e){
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;   /* Alt/Cmd+← is the browser's Back */
      var rtl = document.documentElement.getAttribute("dir") === "rtl";
      var n = keys.length, j = null;
      if (e.key === "ArrowRight") j = rtl ? i - 1 : i + 1;
      else if (e.key === "ArrowLeft") j = rtl ? i + 1 : i - 1;
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = n - 1;
      if (j === null) return;
      e.preventDefault();
      j = (j + n) % n;
      if (j !== i) go(keys[j]);
    });
  });
}

/* P5 (R3c): a whole-view redraw (innerHTML) drops keyboard / screen-reader focus to <body>.
   var done = jcFocusKeep(); …redraw…; done(): if nothing in the new view took focus, put it back on
   the same control (by id) when it still exists, else on the selected tab or the view's heading.
   Does nothing when focus wasn't in use (a page load, a tap in Safari long ago). */
var jcFocusLast = null;
document.addEventListener("focusin", function(e){
  if (e.target && e.target !== document.body) jcFocusLast = { id: e.target.id || null, t: Date.now() };
});
/* a tap on blank space means "I left that control": don't pull focus back on the next redraw (review L2) */
document.addEventListener("pointerdown", function(e){
  if (!(e.target && e.target.closest && e.target.closest("button, a, input, textarea, select, summary, [tabindex]"))) jcFocusLast = null;
}, true);
function jcFocusKeep(){
  var a = document.activeElement;
  var had = a && a !== document.body ? { id: a.id || null }
          : jcFocusLast && Date.now() - jcFocusLast.t < 20000 ? jcFocusLast : null;
  return function(){
    var now = document.activeElement;
    if (!had || (now && now !== document.body && document.contains(now))) return;
    var t = had.id && el(had.id);
    if (!t || t.disabled || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !t.offsetParent)
      t = document.querySelector('#view [role="tab"][aria-selected="true"]') || document.querySelector("#view h1, #view h2");
    if (!t) return;
    if (!/^(A|BUTTON)$/.test(t.tagName) && !t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
    try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); }
  };
}

/* The organizers' banner (jc_admin_broadcast_set) on every member page (T5.2 PR 4).
   The hub draws its own #bcast; other pages get one at the top of <main>. */
function jcBanner(cfg){
  if (el("bcast")) return;
  var b = ((cfg && cfg.broadcast) || "").trim();
  var box = el("jcBanner");
  if (!b) { if (box) box.remove(); return; }
  if (!box) {
    var main = document.querySelector("main");
    if (!main) return;
    box = document.createElement("div");
    box.id = "jcBanner";
    box.className = "bcast";
    box.setAttribute("role", "status");
    box.setAttribute("dir", "auto");     /* the banner may be English or Arabic */
    main.insertBefore(box, main.firstChild);
  }
  box.textContent = "⚠️ " + b;
}

/* Back, in the top bar left of the logo (Zee, 2026-11-04 — replaces "‹ Events" lines).
   target = a URL, a function, or null to remove it; labelKey = a strings key (default "back").
   Flipped for right-to-left. */
function jcBack(target, labelKey){
  var bar = document.querySelector(".topbar");
  if (!bar) return;
  var b = el("jcBackBtn");
  if (!target) { if (b) b.remove(); return; }
  if (!b) {
    b = document.createElement("a");
    b.id = "jcBackBtn";
    b.className = "back";
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    bar.insertBefore(b, bar.firstChild);
  }
  b.dataset.key = labelKey || "back";
  b.setAttribute("aria-label", jcT(b.dataset.key));
  if (typeof target === "function") {
    b.href = "#";
    b.onclick = function(e){ e.preventDefault(); target(); };
  } else { b.href = target; b.onclick = null; }
}

/* "?" help in the top bar, next to the language button (Zee, 2026-11-06). HLF (Zeeshan 2026-12-19, "? goes to the
   section"): a link straight to this screen's Help section (api.js JC_HELP_PAGE), no pop-up; the footer Help link goes to
   the same place. Always opens in its own tab; from the iPhone Home Screen app on iOS 17+, in Safari (api.js). key = null: no "?".
   Every app screen has one (Zeeshan 2026-12-20), always just before the language button, in whichever header holds it
   (a screen's .topbar, or the Commons home's .hdr-actions). */
function jcHelp(key){
  jcHelpFooter(key);
  var lb0 = el("langBtn"), bar = lb0 ? lb0.parentNode : document.querySelector(".topbar");
  if (!bar) return;
  var b = el("jcHelpBtn");
  if (!key) { if (b) b.remove(); return; }
  if (!b) {
    b = document.createElement("a");
    b.id = "jcHelpBtn"; b.className = "lang help-btn"; b.textContent = "?";
    b.setAttribute("data-help-link", "");
    bar.insertBefore(b, el("langBtn"));
    /* pages can switch language without re-rendering (a half-filled form): keep the label current (R4) */
    var lb = el("langBtn");
    if (lb) lb.addEventListener("click", function(){ setTimeout(function(){ b.setAttribute("aria-label", jcT("help")); }, 0); });
  }
  b.href = jcHelpUrl(key);
  b.setAttribute("aria-label", jcT("help"));
}

/* === HDR-c start === docs/plans/HDR-contract.md rows 7–8 (Zeeshan 2026-12-21)
   Organizer is a choosable bottom-bar button. These definitions REPLACE the ones above (the same names, assigned
   again): the originals are to be deleted at integration (docs/plans/HDR-shared-changes.md). They sit before the NTB
   block so its jcTabBar wrapper wraps this version.
   - Everyone chooses up to 4 buttons; only My Home is always in the bar.
   - No saved bar: an organizer's default bar is the first 3 destinations + Organizer, as before.
   - A bar saved by HDR-c's Settings carries `hdr: 1` in prefs.shell. One without it was saved when Organizer
     was forced in and never stored, so an organizer still gets Organizer (last, before My Home).
   - A saved bar written with the marker obeys the choice: Organizer hidden stays hidden. Organizer, like a module,
     joins a saved bar by itself only if it wasn't available at the save (not in `known`). */
jcBarMax = function(){ return JC_BAR_MAX; };
var hdrcSavedCore = jcShellSaved;
jcShellSaved = function(me){
  var s = hdrcSavedCore(me);
  if (s) s.hdr = me.account.prefs.shell.hdr === 1;
  return s;
};
jcShell = function(me, cfg){
  var saved = jcShellSaved(me), cap = jcBarMax(me), org = jcIsAdmin(me);
  var ok = function(k){ return jcDestOk(k, me, cfg); };
  var tabs;
  if (!saved) {
    tabs = JC_DEST.filter(function(d){ return d.auto && ok(d.key); }).map(function(d){ return d.key; });
    var sc = (me && Array.isArray(me.admin_scopes)) ? me.admin_scopes : [];
    if (org && !(me && me.is_owner === true) && sc.indexOf("community") < 0) {
      var rank = function(k){ return k === "commons" ? 0 : jcRuns(me, k) ? 1 : 2; };
      tabs = tabs.map(function(k, i){ return { k: k, i: i }; })
        .sort(function(a, b){ return rank(a.k) - rank(b.k) || a.i - b.i; }).map(function(x){ return x.k; });
    }
    if (org) tabs = tabs.slice(0, cap - 1).concat("admin");
  } else {
    var legacy = org && !saved.hdr;
    tabs = saved.tabs.filter(function(k){ return !(legacy && k === "admin") && ok(k); });
    JC_DEST.forEach(function(d){
      if ((d.auto || d.admin) && ok(d.key) && saved.known.indexOf(d.key) < 0 && tabs.indexOf(d.key) < 0) tabs.push(d.key);
    });
    if (legacy) tabs = tabs.filter(function(k){ return k !== "admin"; }).slice(0, cap - 1).concat("admin");   /* the known rule may have added it already */
  }
  return { tabs: tabs.slice(0, cap), start: saved && ok(saved.start) ? saved.start : "commons", saved: saved };
};
jcTabBar = function(root, active, cfg){
  var items = jcShell(JC_ME, cfg).tabs.map(jcDest);
  items.push(JC_HOME_DEST);
  var nav = el("tabbar");
  if (!nav) {
    nav = document.createElement("nav");
    nav.id = "tabbar";
    nav.className = "tabbar";
    document.body.appendChild(nav);
    document.body.classList.add("has-tabbar");
  }
  nav.setAttribute("aria-label", jcT("tab_bar_label"));
  nav.innerHTML = items.map(function(it){
    return '<a href="' + esc((root + it.path) || "./") + '" data-tab="' + esc(it.key) + '"' +
      (it.key === active ? ' aria-current="page"' : '') + '>' +
      jcIcon(it.icon, 20) + '<span dir="auto">' + esc(jcDestLabel(it)) + '</span></a>';
  }).join("");
  var fit = function(){
    Array.prototype.forEach.call(nav.querySelectorAll("a span"), function(s){
      s.classList.remove("tight");
      if (s.scrollHeight > s.clientHeight + 1) s.classList.add("tight");
    });
    document.body.style.paddingBottom = Math.max(nav.offsetHeight, 60) + "px";
  };
  fit();
  if (!nav.jcFit && window.ResizeObserver) { nav.jcFit = new ResizeObserver(fit); nav.jcFit.observe(nav); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  jcBanner(cfg);
  var back = el("jcBackBtn");
  if (back) back.setAttribute("aria-label", jcT(back.dataset.key));
};
/* === HDR-c end === */

/* === NTB (notifications-off bell) additions === docs/plans/NTB-contract.md
   The bell: notifications off on this phone → a red crossed bell in the top bar before the ? and language buttons,
   on every page that draws the tab bar, with the Commons home's card or without it (NTB2, docs/plans/NTB2-contract.md).
   It opens a window that names the reason and links to its steps. Cost: one shared status read per page view
   (jcPushStatusShared). Reads only: never asks for permission, never registers. */
var NTB = { root: "", reason: null, started: false, mem: false, token: 0 };
var NTB_FLAG = "jc_ntb_card_off";
function ntbDismissed(){
  if (NTB.mem) return true;
  try { return localStorage.getItem(NTB_FLAG) === "1"; } catch (e) { return false; }
}
function ntbSetDismissed(){
  NTB.mem = true;                                   /* a browser that refuses storage still honours it until the page closes */
  try { localStorage.setItem(NTB_FLAG, "1"); } catch (e) {}
}
/* the plain circled "i" (same glyph as Help's INFO_ICON), decorative */
var NTB_INFO = '<svg class="ntbinfo" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
  '<path d="M12 10.5v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="12" cy="7.3" r="1.25" fill="currentColor"/></svg>';
var NTB_BELL = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M6.5 16.5h11l-1.4-1.9V10.4a4.1 4.1 0 0 0-8.2 0v4.2z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>' +
  '<path d="M10.2 19.2a2 2 0 0 0 3.6 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' +
  '<path d="M4.2 4.2l15.6 15.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
function ntbNote(text){ return '<p class="ntbnote">' + NTB_INFO + '<span dir="auto">' + esc(text) + '</span></p>'; }
function ntbSteps(reason){
  var ios = typeof jcPushIos === "function" && jcPushIos();
  var list = reason === "ios" || reason === "iosw" ? [["ntb_ios_1", ["ntb_ios_1a", "ntb_ios_1b"]], "ntb_ios_2", ["ntb_ios_3", ["ntb_ios_3a"]], "ahs_already", "ahs_wa_ios"]
    : reason === "denied" ? [ios ? "ntb_denied_1_ios" : "ntb_denied_1", "ntb_denied_2", "ntb_denied_3"]
    : reason === "unsupported" ? ["ntb_unsup_1", "ntb_unsup_2"]
    : ["ntb_off_1", "ntb_off_2"];
  return '<ul class="ntbsteps">' + list.map(function(x){
    if (!Array.isArray(x)) return '<li dir="auto">' + esc(jcT(x)) + '</li>';
    return '<li dir="auto">' + esc(jcT(x[0])) + '<ul>' + x[1].map(function(y){ return '<li dir="auto">' + esc(jcT(y)) + '</li>'; }).join("") + '</ul></li>';
  }).join("") + '</ul>';
}

/* A window (design §7): dialog.sheet with a head (title + Close) and a body; Close, Esc and a tap outside close it,
   and focus goes back to the control that opened it. */
function ntbSheet(id, title, closeKey, html, opener){
  var old = document.getElementById(id);
  if (old) old.remove();
  var d = document.createElement("dialog");
  d.className = "sheet"; d.id = id;
  d.setAttribute("aria-label", title);
  d.innerHTML = '<div class="sheethead"><h2>' + esc(title) + '</h2><button type="button" class="lang" id="' + id + 'Close">' +
    esc(jcT(closeKey)) + '</button></div>' + html;
  document.body.appendChild(d);
  var shut = function(){ if (d.close) d.close(); else d.removeAttribute("open"); };
  document.getElementById(id + "Close").addEventListener("click", shut);
  d.addEventListener("click", function(e){
    if (e.target !== d) return;
    var r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut();
  });
  d.addEventListener("close", function(){
    d.remove();
    if (opener && opener.isConnected) opener.focus();
  });
  if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  return d;
}

/* why notifications are off on this phone: "ios" | "unsupported" | "denied" | "off", or null (on, or can't tell) */
var ntbPushLoad = null;
function ntbPushReady(root){
  if (typeof jcPushState === "function") return Promise.resolve();
  if (!ntbPushLoad) ntbPushLoad = new Promise(function(done){
    var s = document.createElement("script");
    s.src = root + "assets/push.js";
    s.onload = s.onerror = function(){ done(); };
    document.head.appendChild(s);
  });
  return ntbPushLoad;
}
/* NTB2 (code review H1): one jc_push_status read per page view, shared by the bell and the Commons home's card.
   Forgotten when the state can have changed (Turn On / Turn Off, back from bfcache); these listeners are registered
   before landing.js's and the bell's own, so the next read is fresh. A failed read is not kept. */
var ntbSt = null;
function jcPushStatusShared(){
  if (!ntbSt) { var p = ntbSt = jcPushStatus(); p.catch(function(){ if (ntbSt === p) ntbSt = null; }); }   /* an old failed read never wipes a newer one */
  return ntbSt;
}
window.addEventListener("jc-push-changed", function(){ ntbSt = null; });
window.addEventListener("pageshow", function(e){ if (e.persisted) ntbSt = null; });
function ntbReason(root){
  return ntbPushReady(root).then(function(){
    if (typeof jcPushState !== "function") return null;
    var s = jcPushState();
    if (s === "ios") return jcPushStatusShared().then(function(st){   /* NTB2: the account already gets notifications somewhere */
      return st && typeof st === "object" && st.devices > 0 ? "iosw" : "ios";
    }, function(){ return "ios"; });
    if (s !== "ok") return s;
    return jcPushSub().then(function(sub){
      if (!sub) return "off";
      return jcPushStatusShared().then(function(st){
        if (!st || typeof st !== "object" || Array.isArray(st)) return null;   /* a failed read shows nothing: advice only */
        return st.this_device ? null : "off";
      }, function(){ return null; });
    });
  }).catch(function(){ return null; });
}

/* order: bell · ? · language (Zeeshan 2026-12-21), so when the bell goes away the ? and language stay where they were */
function ntbSeat(){
  var b = document.getElementById("ntbBell"), lb = document.getElementById("langBtn");
  if (!b || !lb || !lb.parentNode) return;
  var q = document.getElementById("jcHelpBtn"), at = q && q.parentNode === lb.parentNode ? q : lb;
  if (at.previousElementSibling !== b) lb.parentNode.insertBefore(b, at);
}
function ntbDraw(){
  var lb = document.getElementById("langBtn"), b = document.getElementById("ntbBell");
  if (!lb || !NTB.reason) { if (b) b.remove(); return; }          /* NTB2: shown with the card too, not only after Dismiss */
  if (!b) {
    b = document.createElement("button");
    b.type = "button"; b.id = "ntbBell"; b.className = "ntbbell";
    b.setAttribute("aria-haspopup", "dialog");
    b.innerHTML = NTB_BELL;
    b.addEventListener("click", ntbOpenBell);
    if (!lb.ntbLang) {                                           /* once per page, however often the bell is redrawn */
      lb.ntbLang = true;
      lb.addEventListener("click", function(){ setTimeout(function(){ var x = document.getElementById("ntbBell"); if (x) x.setAttribute("aria-label", jcT("ntb_bell_name")); }, 0); });
    }
  }
  b.setAttribute("aria-label", jcT("ntb_bell_name"));
  if (!b.parentNode) lb.parentNode.insertBefore(b, lb);
  ntbSeat();                                                     /* now in the page: move it before the ? */
  if (!lb.parentNode.ntbWatch && window.MutationObserver) {      /* the ? is drawn by another call: keep the bell right before it */
    lb.parentNode.ntbWatch = new MutationObserver(ntbSeat);
    lb.parentNode.ntbWatch.observe(lb.parentNode, { childList: true });
  }
}
function ntbRefresh(){
  var mine = ++NTB.token;
  return ntbReason(NTB.root).then(function(r){
    if (mine !== NTB.token) return;                              /* a newer read took over */
    NTB.reason = r; ntbDraw();
  });
}
function ntbWhy(reason){
  if (reason === "iosw") return jcT("ntb_info_iosw");
  return jcT(reason === "denied" ? (typeof jcPushIos === "function" && jcPushIos() ? "ntb_why_denied_ios" : "ntb_why_denied") : "ntb_why_" + reason);
}
function ntbOpenBell(){
  var reason = NTB.reason;
  if (!reason) return;
  var link = reason === "off" ? { href: "home/?tab=account#notifications", k: "wp_turn_on" }
    : reason === "denied" ? { href: "help/notifications/#blocked", k: "ntb_link_unblock" }
    : { href: "help/install/", k: "ntb_link_steps" };
  ntbSheet("ntbBellSheet", jcT("ntb_bell_title"), "ntb_bell_close",
    ntbNote(ntbWhy(reason)) + ntbSteps(reason) +
    '<div class="acts"><a class="btn" href="' + esc(NTB.root + link.href) + '">' + esc(jcT(link.k)) + '</a></div>',
    document.getElementById("ntbBell"));
}

/* the tab bar is drawn exactly on the signed-in pages: start (or redraw) the bell from there */
var ntbTabBarCore = jcTabBar;
jcTabBar = function(root, active, cfg){
  var out = ntbTabBarCore(root, active, cfg);
  NTB.root = root || "";
  if (!NTB.started) { NTB.started = true; ntbRefresh(); } else ntbDraw();
  return out;
};
window.addEventListener("jc-push-changed", function(){ if (NTB.started) ntbRefresh(); });   /* push.js: after Turn On / Turn Off */
window.addEventListener("pageshow", function(e){ if (e.persisted && NTB.started) ntbRefresh(); });
/* === end NTB === */
// HDR-b start — header lockup (docs/plans/HDR-contract.md rows 3–5). Everything HDR-b adds to this file is in this block.
/* The Commons mark, cropped to its dots (viewBox 8.5 8.5 79 79): the one copy of the ring that every page's top bar and the
   Commons home draw. Pages hold an empty `.lockup` element; jcLockup fills it. */
var JC_RING = '<svg class="lk-ring" width="36" height="36" viewBox="8.5 8.5 79 79" aria-hidden="true" focusable="false">' +
  '<circle cx="48" cy="48" r="9" fill="#6FCF8F"></circle><g fill="#3E9B76">' +
  '<circle cx="82" cy="48" r="5.5"></circle><circle cx="72.04" cy="23.96" r="5.5"></circle>' +
  '<circle cx="48" cy="14" r="5.5"></circle><circle cx="23.96" cy="23.96" r="5.5"></circle>' +
  '<circle cx="14" cy="48" r="5.5"></circle><circle cx="23.96" cy="72.04" r="5.5"></circle>' +
  '<circle cx="48" cy="82" r="5.5"></circle><circle cx="72.04" cy="72.04" r="5.5"></circle></g></svg>';
var JC_PLACE_KEY = "jc_place";

/* The place line under "Commons". A config that loaded is the truth (and is remembered, per community); with none
   (still loading, the read failed, Help reads no config) the last place this browser saw for this community; none
   known = "". `id` null = the community this phone is on. */
function jcLockupPlace(cfg, id){
  id = id || (typeof jcCommunity === "function" ? jcCommunity() : "");
  var lang = typeof jcLang === "function" && jcLang() === "ar" ? "ar" : "en", p = null;
  try {
    if (cfg) {
      var pl = cfg.brand && cfg.brand.place;
      if (pl && typeof pl.en === "string" && pl.en) {
        p = { id: id, en: pl.en, ar: typeof pl.ar === "string" ? pl.ar : "" };
        localStorage.setItem(JC_PLACE_KEY, JSON.stringify(p));
      } else {
        var old = JSON.parse(localStorage.getItem(JC_PLACE_KEY) || "null");
        if (old && old.id === id) localStorage.removeItem(JC_PLACE_KEY);
      }
    } else {
      var c = JSON.parse(localStorage.getItem(JC_PLACE_KEY) || "null");
      if (c && typeof c.en === "string" && c.en && c.id === id) p = c;
    }
  } catch (e) {}
  return p ? (lang === "ar" && p.ar ? p.ar : p.en) : "";
}

/* The place starts at 13 px and shrinks to an 11 px floor; past that CSS ends it in "…" (never a second line) */
function jcLockupFit(host){
  var pl = host && host.querySelector(".lk-place");
  if (!pl || !pl.textContent) return;
  var px = 13;
  pl.style.fontSize = px + "px";
  while (px > 11 && pl.scrollWidth > pl.clientWidth) { px--; pl.style.fontSize = px + "px"; }
}

/* Draw the lockup. cfg = this page's community config (or null), id = its community, opts.platform = "Commons" alone
   (the sign-in screens). The place is written with textContent: it comes from the database, never markup. */
function jcLockup(cfg, id, opts){
  var host = document.querySelector(".lockup");
  if (!host) return;
  var home = host.getAttribute("data-lockup") === "h1";
  if (!host.querySelector(".lk-name")) {
    host.innerHTML = JC_RING + '<span class="lk-name"><' + (home ? 'h1 id="brand"' : 'span') + ' class="lk-brand"></' + (home ? 'h1' : 'span') +
      '><span class="lk-place"></span></span>';
    if (typeof ResizeObserver === "function") new ResizeObserver(function(){ jcLockupFit(host); }).observe(host.querySelector(".lk-name"));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ jcLockupFit(host); });
  }
  host.querySelector(".lk-brand").textContent = typeof jcT === "function" ? jcT("platform_brand") : "Commons";
  var place = opts && opts.platform ? "" : jcLockupPlace(cfg, id), pl = host.querySelector(".lk-place");
  pl.textContent = place;
  pl.hidden = !place;
  host.removeAttribute("data-first");
  jcLockupFit(host);
}
/* Built as soon as this file loads, so a page's own script finds the Commons home's h1 (#brand); redrawn once the page is
   ready if the page has not drawn it itself (Help, legal, a read still pending): then the remembered place shows */
(function(){
  var host = document.querySelector(".lockup");
  if (!host) return;
  jcLockup(null, null);
  host.setAttribute("data-first", "");
  document.addEventListener("DOMContentLoaded", function(){
    if (host.hasAttribute("data-first")) jcLockup(null, null);
  });
})();

/* A module page's main heading: the module's icon (20 px, accent green, hidden from screen readers) before its title */
function jcModHead(key, title){
  return '<h1 class="modh" dir="auto">' + jcIcon(key, 20).replace('class="ico"', 'class="ico hdico"') + esc(title) + '</h1>';
}
// HDR-b end
