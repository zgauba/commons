/* Bottom tab bar (wireframe v4.1 band 04; R3a: the resident chooses it, docs/plans/R3-app-shell.md).
   A REGISTRY of destinations; each is offered only while available, re-checked on EVERY render
   against the live config the page just loaded (a module flag is the compliance kill switch):
   - a module destination needs its flag on AND its page to exist (page: false = not built yet;
     bookings/ shipped in R4c, pets/ in R5b-1);
   - Organizer (key "admin") needs some admin role (any admin scope, an event, or owner). Display only:
     every admin RPC is still gated by the server.
   My Home is never stored and never filtered: it is always the last button. Everyone chooses up to 4 more
   (JC_BAR_MAX). Organizer is a normal, choosable button: an organizer's default bar includes it, and a bar they
   save may hide it (Zeeshan, 2026-12-21, docs/plans/HDR-contract.md rows 7–8). */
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
var JC_BAR_MAX = 4;                         /* chosen buttons, Organizer included; + My Home = 5 (44 px targets) */
function jcBarMax(){ return JC_BAR_MAX; }   /* the same for everyone (HDR-c); home.js Settings still calls it */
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
  if (d.key === "community") return jcLabel("community", "name") || jcT("nav_community");   /* OLB: "Community" on the button only */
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
   { v: 1, tabs: [key…], start: key, known: [key…], hdr: 1 }. Anything unexpected → null (= the default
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
           start: typeof s.start === "string" && jcDest(s.start) ? s.start : "commons",
           hdr: s.hdr === 1 };   /* saved by HDR-c's Settings: Organizer was a choice in that save */
}

/* What to draw now: { tabs: the chosen keys in order (≤ JC_BAR_MAX), start: a key available now, saved }.
   Organizer ("admin") is one of the choosable buttons (HDR-c, docs/plans/HDR-contract.md rows 7–8).
   No saved choice = Commons · live modules (today's bar); an organizer's default bar puts the modules they run
   first, after Commons (Zee, 2026-11-15; a community admin or the owner runs them all), then takes the first 3
   + Organizer.
   Saved: the chosen ones still available, plus any destination that became available since the save (not in
   `known`) while there is room, so a customised bar never hides a module switched on later; Organizer, like a
   module, joins by itself only if it wasn't available at the save. A saved Courts while Courts is off stays
   saved and comes back with the module.
   A bar saved before HDR-c (no `hdr: 1`) was saved when Organizer was forced in and never stored, so an
   organizer still gets Organizer there (last, before My Home). One saved with the marker obeys the choice:
   Organizer hidden stays hidden. */
function jcShell(me, cfg){
  var saved = jcShellSaved(me), cap = JC_BAR_MAX, org = jcIsAdmin(me);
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
}

/* root = relative path to the Commons root from the current page ("" or "../"). */
function jcTabBar(root, active, cfg){
  var items = jcShell(JC_ME, cfg).tabs.map(jcDest);   /* Organizer, when shown, is among the chosen (HDR-c) */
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
  /* Names that don't all fit on one line get smaller text (OLB). Measured, so it adapts to whatever font the phone
     has, and re-measured whenever the bar changes size (fonts loading, rotation, text zoom) (review M3). The page
     keeps clear of the bar's real height. */
  var cut = function(){                       /* to a fraction of a pixel: scrollWidth rounds, "…" doesn't */
    return Array.prototype.some.call(nav.querySelectorAll("a span"), function(s){
      var r = document.createRange(); r.selectNodeContents(s);
      return r.getBoundingClientRect().width > s.getBoundingClientRect().width + 0.05;
    });
  };
  var fit = function(){
    nav.classList.remove("tight");
    nav.style.removeProperty("--tab-size");
    if (nav.scrollWidth > nav.clientWidth) {
      nav.classList.add("tight");
      for (var px = 9.25; px >= 8 && cut(); px -= 0.25) nav.style.setProperty("--tab-size", px + "px");   /* a wide font */
    }
    document.body.style.paddingBottom = Math.max(nav.offsetHeight, 60) + "px";
  };
  fit();
  if (!nav.jcFit && window.ResizeObserver) { nav.jcFit = new ResizeObserver(fit); nav.jcFit.observe(nav); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);   /* a late font can be wider without resizing the bar */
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
  return '<div class="pinrow">' + jcPinBack() + '<div class="pintabs"><div class="subtabs" role="tablist" aria-label="' + esc(name) + '">' + keys.map(function(k){
    var on = k === selected;
    return '<button type="button" role="tab" id="' + esc(prefix + k) + '" aria-selected="' + on + '"' +
      ' aria-controls="' + esc(panelId) + '" tabindex="' + (on ? 0 : -1) + '">' + esc(labelOf(k)) + '</button>';
  }).join("") + '</div><span class="tabscroll" aria-hidden="true" hidden><i></i></span></div></div>';
}
/* A row wider than the screen (Organizer Tools, Cats: admin UI review G2): the selected tab scrolls fully into view,
   a fade marks each edge with more tabs past it (.more-start / .more-end, logical: mirrored in Arabic), and a thin bar
   under the row shows how much there is and where you are (PIN).
   Only the row scrolls, never the page. */
var JC_BACK_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* the chosen tab in sight, clear of the 32px fade (code review) */
function jcTabShow(row){
  var sel = row.querySelector('[aria-selected="true"]');
  if (!sel || row.scrollWidth <= row.clientWidth) return;
  var r = row.getBoundingClientRect(), b = sel.getBoundingClientRect(), pad = 36;
  if (b.left < r.left + pad) row.scrollLeft -= r.left + pad - b.left;
  else if (b.right > r.right - pad) row.scrollLeft += b.right - (r.right - pad);
}
function jcTabsOverflow(row){
  if (!row || !row.classList.contains("subtabs")) return;
  var ro = window.ResizeObserver ? new ResizeObserver(edges) : null, bar = row.parentNode.querySelector(".tabscroll");
  function edges(){
    if (!row.isConnected) { if (ro) ro.disconnect(); return; }   /* the row was redrawn: let this one go */
    var max = row.scrollWidth - row.clientWidth, pos = Math.abs(row.scrollLeft);   /* scrollLeft is ≤ 0 in right-to-left */
    row.classList.toggle("more-start", max > 1 && pos > 1);
    row.classList.toggle("more-end", max > 1 && pos < max - 1);
    if (!bar) return;
    bar.hidden = max <= 1;
    bar.firstChild.style.width = 100 * row.clientWidth / row.scrollWidth + "%";
    bar.firstChild.style.insetInlineStart = 100 * pos / row.scrollWidth + "%";
  }
  jcTabShow(row);
  edges();
  row.addEventListener("scroll", edges, { passive: true });
  if (ro) { ro.observe(row); for (var i = 0; i < row.children.length; i++) ro.observe(row.children[i]); }   /* wider tabs in the same row: larger text */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(edges);   /* a late font widens the tabs */
}
function jcTabPanel(prefix, selected, panelId){
  return 'id="' + esc(panelId) + '" role="tabpanel" aria-labelledby="' + esc(prefix + selected) + '"';
}
function jcTabsWire(prefix, keys, pick){
  jcTabsOverflow(el(prefix + keys[0]) && el(prefix + keys[0]).parentNode);
  function go(k){
    var stuck = document.querySelector(".pinrow.stuck");
    pick(k);                                       /* a click on the selected tab still redraws (as before) */
    if (stuck) jcPinTop();                         /* switched from far down a list: the new tab opens at its top */
    if (el(prefix + k)) el(prefix + k).focus({ preventScroll: !!stuck });   /* the row was redrawn: keyboard focus stays on the tab */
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
  jcPinUpdate();
}

/* PIN (Zeeshan 2027-01-01): one slim row stays at the top of a scrolled page, never two. With tabs it is the tab row itself
   (.pinrow, sticky), and Back joins it at the start while it is stuck; without tabs it is #jcPin: Back and the page's title,
   once the heading has scrolled away. The Back here only presses the one in the top bar, so it is for touch and mouse:
   the keyboard and screen readers keep meeting one Back. Help has its own sticky bar and is left alone. */
function jcPinBack(){
  return '<button type="button" class="pinback" tabindex="-1" aria-hidden="true" hidden>' + JC_BACK_ICON + '</button>';
}
/* the top of the tab row's own place in the page, just under the top edge */
function jcPinTop(){
  var row = document.querySelector(".pinrow");
  if (!row) return;
  row.style.position = "static";
  var y = row.getBoundingClientRect().top + window.scrollY;
  row.style.position = "";
  window.scrollTo(0, Math.max(0, Math.ceil(y)));
}
function jcPinUpdate(){
  var bar = document.querySelector(".topbar"), row = document.querySelector(".pinrow"), back = el("jcBackBtn"), pin = el("jcPin");
  if (!bar || getComputedStyle(bar).position === "sticky") return;   /* Help */
  var h1 = !row && back && document.querySelector("#view h1, main h1");
  document.documentElement.classList.toggle("haspin", !!(row || h1));   /* room above whatever the page jumps to */
  if (row) {
    var stuck = row.getBoundingClientRect().top <= (parseFloat(getComputedStyle(row).top) || 0) + 0.5;
    row.classList.toggle("stuck", stuck);
    var pb = row.querySelector(".pinback"), hide = !(stuck && back);
    if (pb.hidden !== hide) { pb.hidden = hide; if (!hide) jcTabShow(row.querySelector(".subtabs")); }   /* Back takes room from the tabs */
  }
  var show = !!h1 && h1.offsetParent !== null && h1.getBoundingClientRect().bottom <= 0;
  if (!show) { if (pin) pin.hidden = true; return; }
  if (!pin) {
    pin = document.createElement("div");
    pin.id = "jcPin";
    pin.setAttribute("aria-hidden", "true");
    pin.innerHTML = '<div>' + jcPinBack() + '<b dir="auto"></b></div>';
    pin.querySelector(".pinback").hidden = false;
    document.body.appendChild(pin);
  }
  pin.hidden = false;
  pin.querySelector("b").textContent = h1.textContent;
  pin.firstChild.style.width = document.querySelector("main").offsetWidth + "px";
}
(function(){
  var waiting = false, field = null;   /* field: the one being typed in */
  function soon(){
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(function(){
      waiting = false;
      if (field && !(field.isConnected && !field.disabled && field.getClientRects().length)) typed();   /* gone with its form: Safari fires no focusout */
      else jcPinUpdate();
    });
  }
  window.addEventListener("scroll", soon, { passive: true });
  window.addEventListener("resize", soon);
  if (window.ResizeObserver) new ResizeObserver(soon).observe(document.documentElement);   /* a redraw changes the page's height */
  document.addEventListener("click", function(e){
    var b = e.target.closest && e.target.closest(".pinback");
    if (!b || !el("jcBackBtn")) return;
    if (el("jcBackBtn").onclick) window.scrollTo(0, 0);   /* the view before is drawn in this page: it opens at its top, as from the Back up there */
    el("jcBackBtn").click();
  });
  /* a tap on it never takes the focus into something hidden from screen readers */
  document.addEventListener("mousedown", function(e){ if (e.target.closest && e.target.closest(".pinback")) e.preventDefault(); });
  /* typing with the on-screen keyboard open: the little room left is for the field */
  function typing(t){
    return !!t && !!t.matches && !t.disabled && t.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]):not([type=range])') &&
      window.matchMedia("(pointer:coarse)").matches;
  }
  /* it comes back just after the tap that left the field: in the middle of it, the row would slide under the finger and take the tap */
  function typed(){
    field = typing(document.activeElement) ? document.activeElement : null;
    document.documentElement.classList.toggle("typing", !!field);
    jcPinUpdate();
  }
  document.addEventListener("focusin", function(e){ if (typing(e.target)) typed(); });
  document.addEventListener("focusout", function(){ setTimeout(typed, 250); });
})();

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
  if (!target) { if (b) b.remove(); requestAnimationFrame(jcPinUpdate); return; }
  if (!b) {
    b = document.createElement("a");
    b.id = "jcBackBtn";
    b.className = "back";
    b.innerHTML = JC_BACK_ICON;
    bar.insertBefore(b, bar.firstChild);
  }
  requestAnimationFrame(jcPinUpdate);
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
    if (!Array.isArray(x)) return '<li dir="auto">' + jcStepHtml(jcT(x)) + '</li>';
    return '<li dir="auto">' + esc(jcT(x[0])) + '<ul>' + x[1].map(function(y){ return '<li dir="auto">' + jcStepHtml(jcT(y)) + '</li>'; }).join("") + '</ul></li>';
  }).join("") + '</ul>';
}

/* === ISI (install icons) additions === docs/plans/ISI-contract.md
   Small icons inside the install steps, one copy for every place the steps show (install.js, and the bell's window here).
   Our own line drawings in the bell's style, in the text's colour, hidden from screen readers: the words say it all.
   more = three dots upright (Chrome, Samsung), dots = three dots across (iPhone); app = the real Commons app icon. */
var JC_STEP_ICONS = {
  share: '<path d="M8.5 9.5H6v11h12v-11h-2.5M12 15V3.5M8.2 7.3L12 3.5l3.8 3.8"/>',
  lines: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
  more: '<g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></g>',
  add: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
  install: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 7v6.5M9.2 10.9l2.8 2.8 2.8-2.8M8.5 20.5h7"/>'
};
/* the app icon beside this file, whatever page asks */
var JC_APP_ICON = new URL("app-icons/icon-192.png", document.currentScript.src).href;
function jcStepIcon(k){
  return k === "app" ? '<img class="stepi stepapp" data-icon="app" src="' + esc(JC_APP_ICON) + '" alt="" width="24" height="24">'
    : '<svg class="stepi" data-icon="' + k + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false">' + JC_STEP_ICONS[k] + '</svg>';
}
/* one line of a step → safe HTML: **x** = bold; {share} = that icon, kept on one line with the word before it and the
   full stop or comma after it */
function jcStepHtml(text){
  return esc(text)
    .replace(/(\S+?)(\*\*)? \{(share|lines|dots|more|add|install|app)\}([.,:،]?)/g, function(m, word, bold, k, end){
      var open = bold && word.indexOf("**") === 0;             /* the whole bold name is this one word */
      if (open) word = word.slice(2);
      return (bold && !open ? "**" : "") + '<span class="stepw">' + (bold ? "<b>" + word + "</b>" : word) + jcStepIcon(k) + end + '</span>';
    })
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}
/* === end ISI === */

/* A window (design §7): dialog.sheet with a head (title + Close) and a body; Close, Esc and a tap outside close it,
   and focus goes back to the control that opened it. The window's own .shut() closes it from inside (a Cancel button). */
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
  d.shut = shut;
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
  var link = reason === "off" ? { href: "home/?tab=app#notifications", k: "wp_turn_on" }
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
  '<circle cx="48" cy="48" r="9" style="fill:var(--jc-mark-dot)"></circle><g style="fill:var(--jc-mark-ring)">' +
  '<circle cx="82" cy="48" r="5.5"></circle><circle cx="72.04" cy="23.96" r="5.5"></circle>' +
  '<circle cx="48" cy="14" r="5.5"></circle><circle cx="23.96" cy="23.96" r="5.5"></circle>' +
  '<circle cx="14" cy="48" r="5.5"></circle><circle cx="23.96" cy="72.04" r="5.5"></circle>' +
  '<circle cx="48" cy="82" r="5.5"></circle><circle cx="72.04" cy="72.04" r="5.5"></circle></g></svg>';
/* RBR (docs/plans/RBR-contract.md row 3): the name as a drawing, one per language: outlines of Rubik 800 ("Commons") and
   Baloo Bhaijaan 2 800 («كومنز»), both SIL Open Font License 1.1 (docs/brand.md). No font file is loaded. */
var JC_WORDMARK = {
  en: { vb: "41 -710 4939 720",
    d: "M364 10Q269 10 198 -19Q127 -49 87 -109Q46 -169 42 -261Q41 -302 41 -349Q41 -396 42 -439Q46 -529 88 -589Q129 -650 200 -680Q272 -710 364 -710Q430 -710 487 -694Q545 -679 590 -648Q635 -616 661 -570Q687 -524 688 -462Q688 -452 682 -446Q675 -440 666 -440H497Q482 -440 475 -446Q468 -452 463 -467Q450 -510 425 -525Q400 -540 364 -540Q320 -540 294 -516Q268 -493 266 -434Q262 -352 266 -266Q268 -207 294 -184Q320 -160 364 -160Q400 -160 425 -176Q451 -192 463 -233Q467 -249 475 -254Q482 -260 497 -260H666Q675 -260 682 -254Q688 -248 688 -238Q687 -176 661 -130Q635 -84 590 -52Q545 -21 487 -6Q430 10 364 10ZM1023 10Q935 10 875 -16Q814 -42 782 -92Q750 -143 746 -214Q745 -235 745 -260Q745 -285 746 -306Q750 -378 784 -428Q818 -478 879 -504Q939 -530 1023 -530Q1107 -530 1168 -504Q1228 -478 1262 -428Q1296 -378 1300 -306Q1302 -285 1302 -260Q1302 -235 1300 -214Q1296 -143 1264 -92Q1232 -42 1172 -16Q1111 10 1023 10ZM1023 -131Q1060 -131 1074 -153Q1088 -175 1090 -219Q1091 -234 1091 -260Q1091 -286 1090 -301Q1088 -344 1074 -367Q1060 -389 1023 -389Q987 -389 973 -367Q959 -344 956 -301Q955 -286 955 -260Q955 -234 956 -219Q959 -175 973 -153Q987 -131 1023 -131ZM1406 0Q1395 0 1387 -8Q1380 -15 1380 -26V-494Q1380 -505 1387 -512Q1395 -520 1406 -520H1543Q1554 -520 1562 -512Q1569 -505 1569 -494V-461Q1588 -485 1624 -507Q1660 -528 1709 -530Q1826 -533 1867 -446Q1890 -482 1933 -506Q1975 -530 2023 -530Q2075 -530 2116 -507Q2158 -483 2183 -435Q2208 -386 2208 -308V-26Q2208 -15 2200 -8Q2193 0 2182 0H2036Q2025 0 2017 -8Q2010 -15 2010 -26V-302Q2010 -328 2002 -343Q1994 -359 1982 -366Q1969 -374 1952 -374Q1936 -374 1923 -366Q1910 -359 1903 -343Q1895 -328 1895 -302V-26Q1895 -15 1887 -8Q1880 0 1869 0H1723Q1712 0 1704 -8Q1697 -15 1697 -26V-302Q1697 -328 1689 -343Q1681 -359 1668 -366Q1656 -374 1639 -374Q1623 -374 1610 -366Q1597 -358 1589 -343Q1581 -328 1581 -302V-26Q1581 -15 1574 -8Q1566 0 1555 0ZM2325 0Q2314 0 2306 -8Q2299 -15 2299 -26V-494Q2299 -505 2306 -512Q2314 -520 2325 -520H2462Q2473 -520 2480 -512Q2488 -505 2488 -494V-461Q2507 -485 2543 -507Q2579 -528 2628 -530Q2745 -533 2786 -446Q2809 -482 2852 -506Q2894 -530 2942 -530Q2994 -530 3036 -507Q3077 -483 3102 -435Q3127 -386 3127 -308V-26Q3127 -15 3119 -8Q3112 0 3101 0H2955Q2944 0 2936 -8Q2929 -15 2929 -26V-302Q2929 -328 2921 -343Q2913 -359 2901 -366Q2888 -374 2871 -374Q2855 -374 2842 -366Q2829 -359 2822 -343Q2814 -328 2814 -302V-26Q2814 -15 2806 -8Q2799 0 2788 0H2642Q2631 0 2623 -8Q2616 -15 2616 -26V-302Q2616 -328 2608 -343Q2600 -359 2587 -366Q2575 -374 2558 -374Q2542 -374 2529 -366Q2516 -358 2508 -343Q2500 -328 2500 -302V-26Q2500 -15 2493 -8Q2485 0 2474 0ZM3479 10Q3391 10 3331 -16Q3270 -42 3238 -92Q3206 -143 3202 -214Q3201 -235 3201 -260Q3201 -285 3202 -306Q3206 -378 3240 -428Q3274 -478 3335 -504Q3395 -530 3479 -530Q3563 -530 3624 -504Q3684 -478 3718 -428Q3752 -378 3756 -306Q3758 -285 3758 -260Q3758 -235 3756 -214Q3752 -143 3720 -92Q3688 -42 3628 -16Q3567 10 3479 10ZM3479 -131Q3516 -131 3530 -153Q3544 -175 3546 -219Q3547 -234 3547 -260Q3547 -286 3546 -301Q3544 -344 3530 -367Q3516 -389 3479 -389Q3443 -389 3429 -367Q3415 -344 3412 -301Q3411 -286 3411 -260Q3411 -234 3412 -219Q3415 -175 3429 -153Q3443 -131 3479 -131ZM3862 0Q3851 0 3843 -8Q3836 -15 3836 -26V-494Q3836 -505 3843 -512Q3851 -520 3862 -520H4007Q4018 -520 4026 -512Q4033 -505 4033 -494V-458Q4059 -488 4102 -509Q4145 -530 4200 -530Q4254 -530 4298 -505Q4342 -480 4369 -430Q4396 -380 4396 -304V-26Q4396 -15 4388 -8Q4380 0 4369 0H4211Q4200 0 4193 -8Q4185 -15 4185 -26V-297Q4185 -334 4167 -354Q4149 -374 4116 -374Q4083 -374 4064 -354Q4045 -334 4045 -297V-26Q4045 -15 4038 -8Q4030 0 4019 0ZM4715 10Q4647 10 4599 -4Q4551 -19 4520 -41Q4490 -63 4476 -86Q4462 -110 4461 -128Q4460 -139 4467 -146Q4475 -154 4484 -154H4628Q4630 -154 4632 -153Q4634 -153 4636 -151Q4649 -147 4661 -138Q4672 -129 4687 -122Q4701 -115 4721 -115Q4738 -115 4752 -122Q4765 -130 4765 -144Q4765 -156 4758 -165Q4750 -174 4726 -183Q4702 -191 4649 -201Q4600 -211 4560 -231Q4519 -250 4495 -283Q4472 -316 4472 -364Q4472 -405 4499 -443Q4526 -481 4580 -506Q4633 -530 4711 -530Q4770 -530 4816 -516Q4861 -502 4893 -481Q4924 -460 4941 -436Q4957 -412 4958 -393Q4959 -382 4952 -375Q4945 -367 4936 -367H4805Q4802 -367 4798 -368Q4795 -368 4793 -370Q4779 -373 4768 -381Q4756 -390 4743 -398Q4730 -405 4710 -405Q4693 -405 4682 -397Q4672 -389 4672 -376Q4672 -365 4679 -356Q4686 -347 4711 -339Q4736 -331 4790 -322Q4860 -311 4902 -286Q4944 -260 4962 -226Q4980 -192 4980 -158Q4980 -107 4949 -69Q4918 -31 4859 -10Q4800 10 4715 10Z" },
  ar: { vb: "-43 -674 2442 927",
    d: "M239 -58Q237 -89 226 -132Q215 -175 199 -224Q183 -272 164 -318Q178 -333 201 -344Q224 -356 255 -356Q299 -356 324 -332Q348 -308 363 -247Q374 -202 381 -158Q388 -113 390 -53Q382 43 344 112Q307 180 248 216Q188 253 114 253Q43 253 0 226Q-43 198 -43 131Q-43 108 -34 86Q-24 64 -11 51Q13 65 37 74Q61 82 86 82Q154 82 192 47Q231 12 239 -58ZM446 0Q393 0 361 -38Q329 -75 296 -161L365 -233Q376 -191 400 -181Q424 -171 456 -171H462V0ZM462 0V-171Q472 -155 477 -134Q482 -113 482 -86Q482 -59 477 -37Q472 -15 462 0ZM233 -426Q196 -426 174 -448Q152 -470 152 -507Q152 -544 174 -566Q196 -588 233 -588Q270 -588 292 -566Q313 -544 313 -507Q313 -470 292 -448Q270 -426 233 -426ZM446 0V-171H472Q504 -171 531 -184Q558 -198 559 -244L563 -366Q578 -371 594 -374Q610 -378 632 -378Q661 -378 684 -363Q707 -348 709 -308L713 -244Q716 -198 742 -184Q769 -171 801 -171H823V0H799Q764 0 728 -10Q692 -21 666 -44Q639 -68 631 -107L641 -108Q637 -68 610 -44Q584 -21 548 -10Q512 0 479 0ZM823 0V-171Q833 -155 838 -134Q843 -113 843 -86Q843 -59 838 -37Q833 -15 823 0ZM628 -448Q591 -448 569 -470Q547 -492 547 -529Q547 -566 569 -588Q591 -610 628 -610Q665 -610 686 -588Q708 -566 708 -529Q708 -492 686 -470Q665 -448 628 -448ZM807 0V-171H824Q850 -171 867 -183Q884 -195 895 -212Q906 -230 914 -245Q943 -300 976 -344Q1009 -387 1051 -412Q1093 -437 1147 -437Q1207 -437 1256 -406Q1304 -376 1332 -320Q1361 -265 1361 -192Q1361 -105 1310 -53Q1258 -1 1168 -1Q1123 -1 1082 -13Q1041 -25 1009 -46Q977 -67 961 -92H989Q970 -55 928 -28Q885 0 830 0ZM1159 -160Q1186 -160 1200 -174Q1214 -187 1214 -207Q1214 -223 1206 -238Q1199 -254 1185 -264Q1171 -273 1149 -273Q1117 -273 1094 -250Q1072 -228 1057 -198Q1076 -179 1104 -170Q1132 -160 1159 -160ZM1805 0V-171H1933V0ZM1647 -435Q1710 -435 1763 -402Q1816 -369 1848 -298Q1880 -227 1880 -114L1743 -6Q1733 -6 1715 -6Q1697 -6 1681 -6Q1565 -6 1500 -62Q1436 -117 1436 -218Q1436 -288 1465 -336Q1494 -384 1542 -410Q1591 -435 1647 -435ZM1644 -287Q1618 -287 1602 -271Q1585 -255 1585 -229Q1585 -195 1609 -178Q1633 -162 1676 -162Q1688 -162 1700 -162Q1712 -162 1723 -162Q1723 -233 1698 -260Q1674 -287 1644 -287ZM1580 253Q1510 253 1464 224Q1418 195 1418 127Q1418 107 1428 86Q1437 64 1450 51Q1474 65 1502 74Q1529 82 1557 82Q1637 82 1682 40Q1728 -3 1730 -88L1880 -114Q1880 2 1840 84Q1801 166 1734 210Q1666 253 1580 253ZM1933 0V-171Q1943 -155 1948 -134Q1953 -113 1953 -86Q1953 -59 1948 -37Q1943 -15 1933 0ZM2275 -197Q2275 -145 2246 -108Q2217 -70 2170 -46Q2122 -23 2065 -12Q2008 0 1951 0H1917V-171H1950Q1998 -171 2032 -178Q2067 -185 2086 -195Q2104 -205 2104 -213Q2104 -221 2094 -236Q2084 -252 2068 -272Q2052 -292 2032 -312Q2013 -333 1993 -352Q1973 -371 1956 -385Q1951 -402 1948 -421Q1945 -440 1945 -466Q1945 -489 1947 -502Q1949 -515 1954 -534L2258 -662Q2269 -667 2286 -670Q2303 -674 2317 -674Q2349 -674 2366 -656Q2384 -639 2392 -611Q2399 -583 2399 -550L2082 -420L2093 -458Q2115 -446 2140 -424Q2165 -402 2189 -374Q2213 -347 2232 -316Q2252 -286 2264 -255Q2275 -224 2275 -197Z" }
};
/* the drawing is hidden from screen readers; the name stays in the page as text for them. Uses nothing from another file:
   the first draw runs while this file loads, before the page's other scripts (HDS2) */
function jcWordmark(host){
  var lang = typeof jcLang === "function" && jcLang() === "ar" ? "ar" : "en", w = JC_WORDMARK[lang];
  host.innerHTML = '<svg class="lk-word lk-word-' + lang + '" viewBox="' + w.vb + '" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + w.d + '"></path></svg>' +
    '<span class="sr-only"></span>';
  host.lastChild.textContent = typeof jcT === "function" ? jcT("platform_brand") : "Commons";
}
var JC_PLACE_KEY = "jc_place";

/* a community's place name ({en, ar}, its config's brand.place) in this page's language; Arabic falls back to English; none = "" */
function jcPlaceName(pl){
  if (!pl || typeof pl.en !== "string" || !pl.en) return "";
  return typeof jcLang === "function" && jcLang() === "ar" && typeof pl.ar === "string" && pl.ar ? pl.ar : pl.en;
}
/* The place line under "Commons". A config that loaded is the truth (and is remembered, per community); with none
   (still loading, the read failed, Help reads no config) the last place this browser saw for this community; none
   known = "". `id` null = the community this phone is on. */
function jcLockupPlace(cfg, id){
  id = id || (typeof jcCommunity === "function" ? jcCommunity() : "");
  var p = null;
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
  return jcPlaceName(p);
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
  jcWordmark(host.querySelector(".lk-brand"));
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
