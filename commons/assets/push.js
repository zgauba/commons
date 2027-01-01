/* Web push on this device (WP-b, docs/plans/WP-b-contract.md). Loaded by My Home (the Notifications section and the
   sign-up's last step, "Stay in the loop": SGN), the account page (its Sign Out), the Commons home (the AHS For You
   card: reads only) and the install page (device checks only). Needs api.js (rpc, jcErr, jcStandalone, jcLang).
   Rules: permission is asked and the worker registered ONLY inside jcPushTurnOn, which runs from the Turn On tap
   (Safari refuses a prompt that isn't a tap); nothing else here ever registers a worker. */
var JC_PUSH_SW = "../sw.js";       /* both pages sit one folder below the site root; scope = the root */
function jcPushNoop(){}
/* NTB: the "notifications are off" bell (nav.js) re-reads after Turn On / Turn Off, with no reload */
function jcPushChanged(st){ jcMcoPushSeen(st); try { window.dispatchEvent(new Event("jc-push-changed")); } catch(e){} return st; }

/* iPhone / iPad (iPadOS reports a Mac browser; a Mac with a touch screen is an iPad) */
function jcPushIos(){
  var ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
function jcPushApis(){ return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
/* this device, in the order the screen explains it: "ios" (Safari, not from the Home Screen) · "unsupported" ·
   "denied" · "ok" */
function jcPushState(){
  if (jcPushIos() && !jcStandalone()) return "ios";
  if (!jcPushApis()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

function jcPushKeyBytes(b64){
  var s = String(b64).replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  var bin = atob(s), out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
/* was this subscription made with this public key? (unknown → yes: never churn a working subscription) */
function jcPushSameKey(sub, key){
  var k = sub.options && sub.options.applicationServerKey;
  if (!k) return true;
  var a = new Uint8Array(k), b = jcPushKeyBytes(key);
  if (a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function jcPushArgs(sub){
  var j = sub.toJSON(), k = j.keys || {}, strip = function(s){ return String(s || "").replace(/=+$/, ""); };
  return { p_endpoint: j.endpoint, p_p256dh: strip(k.p256dh), p_auth: strip(k.auth), p_lang: jcLang() === "ar" ? "ar" : "en" };
}

/* the registration already on this device, or null (looks only; never registers) */
function jcPushReg(){
  if (!jcPushApis()) return Promise.resolve(null);
  return Promise.resolve(navigator.serviceWorker.getRegistration("../"))
    .then(function(r){ return r && r.pushManager ? r : null; }, function(){ return null; });
}
/* this device's subscription, or null */
function jcPushSub(){
  return jcPushReg().then(function(r){ return r ? r.pushManager.getSubscription() : null; }).catch(function(){ return null; });
}
/* jc_push_status for this device (its endpoint, or none): read only, never asks or registers */
function jcPushStatus(){
  return jcPushSub().then(function(sub){ return rpc("jc_push_status", { p_endpoint: sub ? sub.endpoint : null }); })
    .then(function(st){ if (st && st.this_device) jcMcoPushSeen(st); return st; });
}
/* MCO: a super admin signed in to two communities, and this device's notifications belong to the other one: its id. Then
   nothing here may send the subscription again: only a tap on Turn On moves it. null for everyone else */
function jcPushElsewhere(st, me){
  var others = st && !st.this_device ? jcMcoOthers(me) : [], r = others.length ? jcMcoRead() : null;
  if (!r || r.push === JC_MCO.c) return Promise.resolve(null);
  return jcPushSub().then(function(sub){ return !sub ? null : others.indexOf(r.push) >= 0 ? r.push : others[0]; });
}
/* the subscription for this key: the existing one, or a new one (an old key's is dropped first) */
function jcPushEnsure(reg, key){
  return reg.pushManager.getSubscription().then(function(sub){
    if (sub && jcPushSameKey(sub, key)) return sub;
    return (sub ? sub.unsubscribe().catch(jcPushNoop) : Promise.resolve()).then(function(){
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: jcPushKeyBytes(key) });
    });
  });
}

/* Turn On (call straight from the tap): permission → worker → subscription → jc_push_subscribe → status.
   Refusal at the prompt → PUSH_DENIED / PUSH_DISMISSED, nothing sent. */
function jcPushTurnOn(key){
  var asked = Notification.requestPermission();        /* first thing in the tap */
  return Promise.resolve(asked).then(function(p){
    if (p !== "granted") throw jcErr(p === "denied" ? "PUSH_DENIED" : "PUSH_DISMISSED");
    return navigator.serviceWorker.register(JC_PUSH_SW, { updateViaCache: "none" });
  }).then(function(){ return navigator.serviceWorker.ready; })
    .then(function(reg){ return jcPushEnsure(reg, key); })
    .then(function(sub){ return rpc("jc_push_subscribe", jcPushArgs(sub)); })
    .then(jcPushChanged);
}

/* WPG: one row per module, kinds in the order the server stores them. A new module's kinds slot in here, plus each
   kind's name and "when" line in strings/wp.js (wp_kind_*, wp_when_*). `org` = organizer kind (shown to community
   admins and that module's admins only; `roles` = the scopes, when they aren't just the module's own). `title` = a group
   that is not a section (NTF-c): always there, with this string as its name; `needs` = a kind in it that is sent only
   while one of these sections is on (the server's rule: jc_private.push_section_on); `role` = only for this one of the module's
   roles, and community admins (CVP: coordinators, not volunteers). Shared by My Home and the sign-up step (AHS). */
var JC_PUSH_MODULES = [
  { key: "events", icon: "events", kinds: [{ k: "event_open" }, { k: "event_changed" }, { k: "event_starting" }, { k: "event_todo", org: true }] },
  { key: "bookings", icon: "bookings", kinds: [{ k: "booking_cancelled" }, { k: "booking_soon" }] },
  { key: "pets", icon: "pets", kinds: [{ k: "pet_missing" }, { k: "pet_seen" }, { k: "pet_found" }] },
  { key: "community", icon: "community", kinds: [{ k: "parcel" }] },
  { key: "marketplace", icon: "marketplace", kinds: [{ k: "market_check" }, { k: "market_ended" }] },
  { key: "borrow", icon: "borrow", kinds: [{ k: "borrow_request" }, { k: "borrow_accepted" }, { k: "borrow_declined" }, { k: "borrow_due" }, { k: "borrow_overdue" }, { k: "borrow_check" }] },
  { key: "home", icon: "house", title: "wp_mod_home", kinds: [{ k: "home_member" }] },
  { key: "cats", icon: "cats", roles: ["cats", "cats_vol"], kinds: [{ k: "cat_report", org: true }, { k: "cat_vet_due", org: true }, { k: "cat_incident", org: true }, { k: "cat_problem", org: true, role: "cats" }] },
  { key: "admins", icon: "tools", title: "mh_organizer", kinds: [{ k: "admin_pin", org: true }, { k: "admin_left", org: true }, { k: "admin_reports", org: true, needs: ["marketplace", "borrow"] }, { k: "admin_moderation", org: true }, { k: "admin_full", org: true }] }
];
/* may this person choose the module's organizer kinds? The server's rule (jc_private.push_role_covers) */
function jcPushOrg(m, me){
  var sc = (me && me.admin_scopes) || [];
  return sc.indexOf("community") >= 0 || (m.roles || [m.key]).some(function(r){ return sc.indexOf(r) >= 0; });
}
/* may they choose this kind? One rule for what is shown and for what a save may send: the server refuses a whole save
   that holds an organizer kind they can't have (x = the kind's line in its module m) */
function jcPushMay(m, x, me){
  var sc = (me && me.admin_scopes) || [];
  return !x.org || (jcPushOrg(m, me) && (!x.role || sc.indexOf(x.role) >= 0 || sc.indexOf("community") >= 0));
}
/* the groups this person may see, by name: a module that is on for the community, with the kinds they may choose */
function jcPushGroups(cfg, me){
  return JC_PUSH_MODULES.filter(function(m){ return m.title || jcModuleOn(cfg, m.key); }).map(function(m){
    return { key: m.key, name: m.title ? jcT(m.title) : jcModName(m.key), icon: m.icon, kinds: m.kinds.filter(function(x){
      return jcPushMay(m, x, me) && (!x.needs || x.needs.some(function(n){ return jcModuleOn(cfg, n); })); }).map(function(x){ return x.k; }) };
  }).filter(function(g){ return g.kinds.length; });
}
function jcPushKindList(cfg, me){ return [].concat.apply([], jcPushGroups(cfg, me).map(function(g){ return g.kinds; })); }
/* every kind this page's code knows, organizer kinds and switched-off modules included */
function jcPushAllKinds(){ return [].concat.apply([], JC_PUSH_MODULES.map(function(m){ return m.kinds.map(function(x){ return x.k; }); })); }
/* NTF-a: the one way to save the choice. The server keeps a stored kind this page doesn't know (p_known), so a page
   left open from before a new kind came can't switch it off. Resolves to { devices, kinds } as stored. */
function jcPushPrefsSave(kinds){ return rpc("jc_push_prefs_set_v2", { p_kinds: kinds, p_known: jcPushAllKinds() }); }

/* Turn On from a tap, then the first device of an account that never chose kinds gets every kind it may have, On
   (Zeeshan 2026-12-16: "once I click turn on notifications, all of the other notifications should default to on"); a
   person who chose before, or whose other device is already on, keeps their choice. Decided on the server's answer to
   this subscribe (this device is then the only one), never on a page-load state: another phone may have chosen since
   (WP-b review M1). Resolves { st, kindsFailed }; a refused prompt or failed subscribe rejects as jcPushTurnOn does. */
function jcPushTurnOnFirst(key, kinds){
  return jcPushTurnOn(key).then(function(st){
    var first = st && st.devices === 1 && !(st.kinds || []).length;
    if (!first || !kinds.length) return { st: st, kindsFailed: false };
    return jcPushPrefsSave(kinds).then(function(r){
      st.kinds = (r && r.kinds) || kinds; st.devices = r && r.devices;
      return { st: st, kindsFailed: false };
    }, function(){ return { st: st, kindsFailed: true }; });
  });
}

/* Re-sync (once per My Home load): a device that already has a subscription sends it again, re-made first if the
   key changed. A device without one is left alone: no worker, no prompt. Resolves to the new status or null. */
function jcPushResync(key){
  if (!key || jcPushState() !== "ok" || Notification.permission !== "granted") return Promise.resolve(null);
  return jcPushReg().then(function(reg){
    if (!reg) return null;
    return reg.pushManager.getSubscription().then(function(sub){
      if (!sub) return null;
      return jcPushEnsure(reg, key).then(function(s){ return rpc("jc_push_subscribe", jcPushArgs(s)); });
    });
  });
}

/* Turn Off on This Device: the server row first (an error leaves everything as it was), then the browser's
   subscription and the worker. Resolves to the status, or null when this device had no subscription. */
function jcPushTurnOff(){
  return jcPushReg().then(function(reg){
    if (!reg) return null;
    return reg.pushManager.getSubscription().then(function(sub){
      return (sub ? rpc("jc_push_unsubscribe", { p_endpoint: sub.endpoint }) : Promise.resolve(null)).then(function(st){
        return (sub ? sub.unsubscribe().catch(jcPushNoop) : Promise.resolve())
          .then(function(){ return reg.unregister().catch(jcPushNoop); })
          .then(function(){ return jcPushChanged(st); });
      });
    });
  });
}

/* Before Sign Out: this device stops getting this person's pushes (server row + browser subscription, side by
   side). Never blocks sign-out: always resolves, at the latest after 3 seconds. */
/* MCO: with a second community signed in, signing out of one ends them only if they are that one's (the server says;
   no answer = the last it said, and if it never did, they end); every = signing out of all, so whichever has them */
function jcPushForget(every){
  var held = jcMcoUsed() ? jcMcoHeld() : [], work = jcPushSub().then(function(sub){
    if (!sub) return;
    var end = function(asks){
      return Promise.all(asks.map(function(ask){ return Promise.resolve(ask("jc_push_unsubscribe", { p_endpoint: sub.endpoint })).catch(jcPushNoop); })
        .concat(Promise.resolve().then(function(){ return sub.unsubscribe(); }).catch(jcPushNoop)));
    };
    if (held.length < 2) return end([rpc]);
    if (every) return end(held.map(function(h){
      if (h.key === JC_MCO.key) return rpc;
      return function(name, args){ return jcMcoClient(h.key).rpc(name, args); };
    }));
    var note = jcMcoRead(), noted = !note || !note.push || note.push === JC_MCO.c;
    return jcMcoWithin(jcPushStatus().then(function(st){ return !!(st && st.this_device); }, function(){ return noted; }), 1500)
      .then(function(mine){ if (mine === undefined ? noted : mine) return end([rpc]); });
  }).catch(jcPushNoop);
  return Promise.race([work, new Promise(function(r){ setTimeout(r, 3000); })]);
}
