/* Commons service worker (WP-b, docs/plans/WP-b-contract.md). It does two things only: show a push, and open the
   app when one is tapped. By rule it has no fetch listener, keeps no cache and loads no other script, so every page
   still comes from the network and update.js stays the only update mechanism (R3 Decision 5).
   Registered only by a Turn On tap on My Home → Account. Kill switch: replace this file's code with
   `self.registration.unregister();` (deleting the file is not enough: an installed worker survives a 404).
   Push data (agreed with WP-c): JSON { title, body, url, tag }; url is a same-origin path. */
"use strict";

function jcRoot() { return self.registration.scope; }

/* a same-origin page to open, else the app's root: never another site, never javascript: */
function jcSafeUrl(u) {
  if (typeof u !== "string" || !u) return jcRoot();
  try {
    var x = new URL(u, self.location.origin);
    return x.origin === self.location.origin && (x.protocol === "https:" || x.protocol === "http:") ? x.href : jcRoot();
  } catch (e) { return jcRoot(); }
}

function jcText(v, max) { return typeof v === "string" ? v.slice(0, max) : ""; }

/* the notification to show for a push: the payload's, or a generic one (every push must show something) */
function jcPushView(data) {
  var p = null;
  try { p = data ? data.json() : null; } catch (e) { p = null; }
  var title = p && typeof p === "object" ? jcText(p.title, 120) : "";
  if (!title) return { title: "Commons", options: { body: "", tag: "commons", icon: new URL("assets/app-icons/icon-192.png", jcRoot()).href, data: { url: jcRoot() } } };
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

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = jcSafeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    var open = null;
    for (var i = 0; i < list.length; i++) {
      if (new URL(list[i].url).origin === self.location.origin) { open = list[i]; break; }
    }
    if (!open) return self.clients.openWindow(target);
    return open.focus().then(function (c) {
      /* navigate() works only on a page this worker controls; otherwise open the page in a new window */
      return (c || open).navigate ? (c || open).navigate(target) : self.clients.openWindow(target);
    }).catch(function () { return self.clients.openWindow(target); });
  }));
});
