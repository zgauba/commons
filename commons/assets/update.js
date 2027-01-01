/* Auto-update (ported from the Halloween site's proven pattern). Every 2 minutes,
   and whenever the tab comes back into view, fingerprint what this page is made of:
   the page's HTML (by content — Cloudflare sends no ETag for it) + the ETag of each
   same-origin script/stylesheet (vendor files are versioned by filename, skipped).
   A changed fingerprint = a new deploy:
   - a failed check is skipped, and a change must be seen on two polls in a row,
     so a host hiccup never reloads anyone onto an error page;
   - nothing in progress → reload, so residents always run the current version;
   - mid-form, or on a screen marked [data-no-autoreload] (the pin map) → a tappable
     "new version ready" banner instead; never yank someone out of what they're doing.
   Static-host requests only (Cloudflare Pages) — never the database. */
(function(){
  var INTERVAL = window.JC_UPDATE_MS || 120000;
  var base = null, checking = false, ready = false;
  var candidate = null;   /* a changed fingerprint seen once — confirmed by the next poll */

  function hash(t){ var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return h; }

  function assets(){
    var urls = [];
    Array.prototype.forEach.call(document.querySelectorAll("script[src], link[rel=stylesheet][href]"), function(n){
      var u = new URL(n.getAttribute("src") || n.getAttribute("href"), location.href);
      if (u.origin === location.origin && u.pathname.indexOf("/vendor/") === -1) urls.push(u.pathname);
    });
    return urls;
  }

  function fingerprint(){
    var parts = [fetch(location.pathname, { cache: "no-store" })
      .then(function(r){ if (!r.ok) throw new Error("page " + r.status); return r.text(); })
      .then(function(t){ return "html:" + hash(t); })];
    assets().forEach(function(u){
      parts.push(fetch(u, { method: "HEAD", cache: "no-store" }).then(function(r){
        /* a host hiccup (429/5xx, a 404 mid-swap) is not a deploy: skip this round */
        if (!r.ok) throw new Error(u + " " + r.status);
        return u + ":" + (r.headers.get("etag") || r.headers.get("last-modified") || "");
      }));
    });
    return Promise.all(parts).then(function(a){ return a.join("|"); });
  }

  /* something a page change would throw away */
  function halfDone(){
    if (document.querySelector("[data-no-autoreload]")) return true;
    var a = document.activeElement;
    if (a && a.tagName === "SELECT") return true;
    return Array.prototype.some.call(document.querySelectorAll("input, textarea"), function(i){
      return i.type !== "hidden" && i.type !== "button" && i.value && i.value !== i.defaultValue;
    });
  }
  /* a reload nobody asked for also waits for a field that is only focused */
  function busy(){
    var a = document.activeElement;
    return halfDone() || !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName));
  }

  function banner(){
    if (document.getElementById("jcUpdate") || document.getElementById("jcOpen")) return;
    bar("jcUpdate", typeof jcT === "function" ? jcT("update_ready") : "A new version is ready. Tap to refresh.",
        function(){ location.reload(); });
  }
  function bar(id, text, go){
    var b = document.createElement("button");
    b.id = id;
    b.type = "button";
    /* a button's label is one line (OLB): the first sentence is the label, the rest a smaller line under it */
    var cut = text.indexOf(". ") + 1, rest = document.createElement("small");
    b.textContent = cut ? text.slice(0, cut) + " " : text;
    rest.textContent = cut ? text.slice(cut + 1) : "";
    rest.style.cssText = "display:block;white-space:normal;font-weight:400;font-size:13px";
    b.appendChild(rest);
    b.style.cssText = "position:fixed;inset-inline:12px;top:12px;z-index:2000;padding:12px 14px;border-radius:12px;" +
      "border:1px solid var(--jc-accent);background:var(--jc-surface);color:var(--jc-ink);font:inherit;font-size:14px;font-weight:700;cursor:pointer";
    b.addEventListener("click", go);
    document.body.appendChild(b);
  }

  var leaving = false;    /* on the way to a tapped notification's page: a reload now would cancel that */
  /* NTK: the address without a notification's mark */
  function bare(url){ var u = new URL(url); u.searchParams.delete("jcn"); return u.href; }
  function leave(url){
    leaving = true; setTimeout(function(){ leaving = false; }, 30000);   /* never left (offline): updates resume */
    /* already on that page: the mark alone makes the address a new one, which must not add a step to Back */
    if (bare(url) !== url && bare(url) === bare(location.href)) location.replace(url); else location.assign(url);
  }
  window.addEventListener("pageshow", function(e){        /* back here with Back, page kept alive: that notification is done with */
    if (!e.persisted) return;
    leaving = false;
    var o = document.getElementById("jcOpen"); if (o) o.remove();
  });

  function apply(){ if (!ready || leaving || document.getElementById("jcOpen")) return; if (busy()) banner(); else location.reload(); }

  /* CGT: the server says this page is out of date (an old RPC answered APP_OUTDATED, or the page's consent version is
     no longer the current one: CONSENT_REQUIRED). Same banner as a deploy; never a generic error. true = handled. */
  window.jcAppOutdated = function(e){
    if (!e || (e.code !== "APP_OUTDATED" && e.code !== "CONSENT_REQUIRED")) return false;
    banner();
    return true;
  };

  function check(){
    if (checking || document.hidden || ready) { if (ready) apply(); return; }
    checking = true;
    fingerprint().then(function(fp){
      if (base === null) { base = fp; return; }
      if (fp === base) { candidate = null; return; }
      /* two consecutive polls must agree on the new fingerprint (security review PR #21) */
      if (fp !== candidate) { candidate = fp; return; }
      ready = true; apply();
    }).catch(function(){ /* offline or host hiccup — try again next round */ })
      .then(function(){ checking = false; });
  }

  /* NTAP: a notification was tapped while this page was open. sw.js asks the page to go there itself, because iPhone can
     ignore the worker's own navigate(). Answered = the page takes it. Already there → loads again, so it shows what the
     notification is about. Something half done → a banner to tap instead; the newest tap wins. A page that was frozen may
     get the message long after the tap: too old = ignored, never moved out of the blue. */
  var TAP_MAX_MS = 30000;
  function openTapped(e){
    var d = e.data, u;
    if (!d || d.type !== "jc-open" || typeof d.url !== "string") return;
    if (typeof d.at !== "number" || Date.now() - d.at > TAP_MAX_MS) return;
    try { u = new URL(d.url, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    if (e.ports && e.ports[0]) e.ports[0].postMessage(true);
    if (!halfDone()) { leave(u.href); return; }
    ["jcUpdate", "jcOpen"].forEach(function(id){ var o = document.getElementById(id); if (o) o.remove(); });
    bar("jcOpen", typeof jcT === "function" ? jcT("open_ready") : "Tap to open your notification. Anything unsaved here will be lost.",
        function(){ leave(u.href); });
  }
  if ("serviceWorker" in navigator && navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener("message", openTapped);
    if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages();   /* one that came while the page was loading */
  }

  setTimeout(check, Math.min(5000, INTERVAL));
  setInterval(check, INTERVAL);
  document.addEventListener("visibilitychange", function(){ if (!document.hidden) check(); });
})();
