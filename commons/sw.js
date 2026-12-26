/* Commons service worker (WP-b, docs/plans/WP-b-contract.md). It does two things only: show a push, and open the
   app when one is tapped. By rule it has no fetch listener, keeps no cache and loads no other script, so every page
   still comes from the network and update.js stays the only update mechanism (R3 Decision 5).
   Registered only by a Turn On tap on My Home → Account. Kill switch: replace this file's code with
   `self.registration.unregister();` (deleting the file is not enough: an installed worker survives a 404).
   NTAP (2026-12-26): iPhone can ignore focus().navigate() when the app is already open in the background, so the open
   page is asked first and moves itself (assets/update.js); navigate() is the fallback when it doesn't answer.
   skipWaiting: a new version of this file takes over at once. It keeps no cache, so no page can end up with files of
   two versions, and an app that is never fully closed would otherwise keep the old one.
   Push data (agreed with WP-c): JSON { title, body, url, tag }; url is a same-origin path. */
"use strict";

self.skipWaiting();

function jcRoot() { return self.registration.scope; }

/* a same-origin page to open, else null: never another site, never javascript: */
function jcSafeUrl(u) {
  if (typeof u !== "string" || !u) return null;
  try {
    var x = new URL(u, self.location.origin);
    return x.origin === self.location.origin && (x.protocol === "https:" || x.protocol === "http:") ? x.href : null;
  } catch (e) { return null; }
}

function jcText(v, max) { return typeof v === "string" ? v.slice(0, max) : ""; }

/* the notification to show for a push: the payload's, or a generic one (every push must show something) */
function jcPushView(data) {
  var p = null;
  try { p = data ? data.json() : null; } catch (e) { p = null; }
  var title = p && typeof p === "object" ? jcText(p.title, 120) : "";
  if (!title) return { title: "Commons", options: { body: "", tag: "commons", icon: new URL("assets/app-icons/icon-192.png", jcRoot()).href, data: { url: null } } };
  return { title: title, options: {
    body: jcText(p.body, 400),
    tag: jcText(p.tag, 120) || "commons",
    icon: new URL("assets/app-icons/icon-192.png", jcRoot()).href,
    data: { url: jcSafeUrl(p.url) }
  } };
}

self.addEventListener("push", function (event) {
  var v = jcPushView(event.data);
  event.waitUntil(self.registration.showNotification(v.title, v.options));
});

/* ask an open page to go there itself: true once it answers, false if it hasn't in half a second (an old page without the
   listener, or one the phone has frozen; a frozen one may still get the message when it wakes, and ignores it if `at` is
   too long ago). Short, because the browser allows openWindow() only for a moment after the tap. */
var JC_ASK_MS = 500;
function jcAsk(win, target) {
  return new Promise(function (done) {
    setTimeout(function () { done(false); }, JC_ASK_MS);
    try {
      var ch = new MessageChannel();
      ch.port1.onmessage = function () { done(true); };
      win.postMessage({ type: "jc-open", url: target, at: Date.now() }, [ch.port2]);
    } catch (e) { done(false); }
  });
}

/* each step on its own: one that fails never stops the next */
function jcGo(win, target) {
  var asked = jcAsk(win, target);              /* before focus(): on iPhone focus() can fail and take the rest with it */
  return new Promise(function (done) { done(win.focus()); }).then(function (c) {
    return asked.then(function (ok) {
      if (ok) return;
      /* navigate() works only on a page this worker controls; otherwise open the page in a new window */
      return new Promise(function (done) { done((c || win).navigate(target)); })
        .then(function (moved) { if (!moved) throw new Error("not moved"); })
        .catch(function () { return self.clients.openWindow(target); });
    });
  }, function () {
    /* not brought forward: whatever that page does, nobody sees it, so a new window; refused too → at least move the page */
    return self.clients.openWindow(target).catch(function () {
      return asked.then(function (ok) { if (!ok) return win.navigate(target); });
    });
  });
}

/* nowhere to go (no link, or a refused one): bring the open page forward and leave it where it is */
function jcShow(win) {
  return new Promise(function (done) { done(win.focus()); }).catch(function () { return self.clients.openWindow(jcRoot()); });
}

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = jcSafeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (new URL(list[i].url).origin === self.location.origin) return target ? jcGo(list[i], target) : jcShow(list[i]);
    }
    return self.clients.openWindow(target || jcRoot());
  }));
});
