// WP-b — commons/sw.js caches nothing and only shows pushes / opens the app (docs/plans/WP-b-contract.md row 6).
// Node only (no browser page): the worker runs in a vm with a fake `self`, registration and clients.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { stubBackend } = require("./stub");

const FILE = path.join(__dirname, "../../../commons/sw.js");
const ORIGIN = "https://commons.ae";

// win: how the open window behaves. answers = its page takes the jc-open message (assets/update.js); focus / navigate =
// "ok", "reject", "throw" or (navigate) "null"; opens: false = a new window is refused.
function load(windows = [], win = {}) {
  const src = fs.readFileSync(FILE, "utf8");
  const listeners = {}, shown = [], opened = [], navigated = [], focused = [], steps = [], asked = [];
  const waits = [];                                        // how long the worker is ready to wait
  let skips = 0;
  const clients = {
    matchAll: (o) => Promise.resolve(o && o.type === "window" ? windows.map((w) => Object.assign({
      postMessage(m, ports) { steps.push("message"); asked.push(m); if (win.answers) ports[0].postMessage(true); },
      focus() {
        steps.push("focus"); focused.push(w.url);
        if (win.focus === "throw") throw new Error("no focus()");
        return win.focus === "reject" ? Promise.reject(new Error("not allowed to focus")) : Promise.resolve(this);
      },
      navigate(u) {
        steps.push("navigate"); navigated.push(u);
        return win.navigate === "reject" ? Promise.reject(new TypeError("navigate failed")) : Promise.resolve(win.navigate === "null" ? null : this);
      },
    }, w)) : []),
    openWindow: (u) => { opened.push(u); return win.opens === false ? Promise.reject(new Error("not allowed to open a window")) : Promise.resolve(null); },
  };
  const self = {
    location: new URL(ORIGIN + "/sw.js"),
    registration: { scope: ORIGIN + "/", showNotification: (t, o) => { shown.push({ title: t, options: o }); return Promise.resolve(); } },
    clients,
    skipWaiting: () => { skips++; return Promise.resolve(); },
    addEventListener: (n, f) => { listeners[n] = f; },
  };
  class MessageChannel {
    constructor() { this.port1 = {}; this.port2 = { postMessage: (d) => queueMicrotask(() => this.port1.onmessage({ data: d })) }; }
  }
  const ctx = { self, URL, console, MessageChannel, setTimeout: (f, ms) => { waits.push(ms); setImmediate(f); } };   // no real wait: an answer still comes first
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  async function fire(name, ev) {
    const waits = [];
    listeners[name](Object.assign({ waitUntil: (p) => waits.push(p) }, ev));
    await Promise.all(waits);
  }
  const push = (data) => fire("push", { data });
  const click = (url) => fire("notificationclick", { notification: { data: { url }, close() {} } });
  return { src, listeners, shown, opened, navigated, focused, steps, asked, waits, skips: () => skips, push, click };
}
const json = (o) => ({ json: () => JSON.parse(typeof o === "string" ? o : JSON.stringify(o)) });

test.describe("sw.js (web push worker)", () => {
  test("no fetch listener, no caches, no importScripts; only push + notificationclick", { tag: "@nobrowser" }, () => {
    const w = load();
    const code = w.src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");   // comments may describe the rule
    expect(code).not.toMatch(/["']fetch["']/);
    expect(code).not.toMatch(/\bonfetch\b/);
    expect(code).not.toMatch(/\bcaches\b/);
    expect(code).not.toMatch(/\bimportScripts\b/);
    expect(Object.keys(w.listeners).sort()).toEqual(["notificationclick", "push"]);
  });

  test("a push shows its title, body, tag and the app icon, keeping the url for the tap", { tag: "@nobrowser" }, async () => {
    const w = load();
    await w.push(json({ title: "Haq al Laila", body: "Sign-ups are open.", url: "/events/?id=42", tag: "event_open:42" }));
    expect(w.shown).toEqual([{ title: "Haq al Laila", options: { body: "Sign-ups are open.", tag: "event_open:42",
      icon: ORIGIN + "/assets/app-icons/icon-192.png", data: { url: ORIGIN + "/events/?id=42" } } }]);
  });

  test("a push in Apple's format shows the same on a device that leaves it to the worker", { tag: "@nobrowser" }, async () => {
    const w = load(), plain = { title: "Luna is missing", body: "Tap to help.", url: "/pets/?pet=42", tag: "pet_missing:42" };
    await w.push(json(plain));
    await w.push(json({ ...plain, web_push: 8030, notification: { title: plain.title, body: plain.body, tag: plain.tag,
      navigate: "https://commons.ae/pets/?pet=42", icon: "https://commons.ae/assets/app-icons/icon-192.png", lang: "en", dir: "ltr" } }));
    expect(w.shown[1]).toEqual(w.shown[0]);
    expect(w.shown[1].options.data.url).toBe(ORIGIN + "/pets/?pet=42");
  });

  for (const [name, data] of [["no data", null], ["not JSON", json("not json {")], ["JSON without a title", json({ body: "x" })], ["a JSON string", json('"hi"')]]) {
    test(`a push with ${name} shows a generic Commons notification`, { tag: "@nobrowser" }, async () => {
      const w = load();
      await w.push(data);
      expect(w.shown).toHaveLength(1);
      expect(w.shown[0].title).toBe("Commons");
      expect(w.shown[0].options.icon).toBe(ORIGIN + "/assets/app-icons/icon-192.png");
      expect(w.shown[0].options.data.url).toBe(null);     // nowhere in particular: the tap decides
    });
  }

  test("a push whose url is another site doesn't keep it", { tag: "@nobrowser" }, async () => {
    const w = load();
    await w.push(json({ title: "T", body: "B", url: "https://evil.example/x", tag: "t" }));
    expect(w.shown[0].options.data.url).toBe(null);
  });

  test("tap with no Commons window open: opens the url", { tag: "@nobrowser" }, async () => {
    const w = load([{ url: "https://other.example/" }]);
    await w.click(ORIGIN + "/events/?id=42");
    expect(w.opened).toEqual([ORIGIN + "/events/?id=42"]);
    expect(w.navigated).toEqual([]);
  });

  test("a new version of the worker takes over at once", { tag: "@nobrowser" }, () => {
    expect(load().skips()).toBe(1);
  });

  test("tap with a Commons window open: asks its page first, then focuses; a page that answers is left to go there itself", { tag: "@nobrowser" }, async () => {
    const w = load([{ url: ORIGIN + "/home/" }], { answers: true });
    await w.click("/events/?id=42");
    expect(w.asked).toEqual([{ type: "jc-open", url: ORIGIN + "/events/?id=42", at: expect.any(Number) }]);
    expect(Math.abs(Date.now() - w.asked[0].at)).toBeLessThan(10000);   // the time of the tap, for the page's age check
    expect(w.waits).toEqual([500]);                       // short: openWindow() is allowed only for a moment after a tap
    expect(w.steps).toEqual(["message", "focus"]);        // no navigate(): one navigation, not two
    expect(w.opened).toEqual([]);
  });

  for (const focus of ["reject", "throw"]) {
    for (const answers of [true, false]) {
      const url = ORIGIN + "/pets/?pet=1", who = answers ? "answers" : "doesn't answer";
      test(`focus() fails (${focus}), the page ${who}: it was asked already, and a new window shows the url`, { tag: "@nobrowser" }, async () => {
        const w = load([{ url: ORIGIN + "/" }], { answers, focus });
        await w.click("/pets/?pet=1");
        expect(w.steps).toEqual(["message", "focus"]);
        expect(w.opened).toEqual([url]);
      });
      test(`focus() fails (${focus}) and so does a new window, the page ${who}: the page is still moved, once`, { tag: "@nobrowser" }, async () => {
        const w = load([{ url: ORIGIN + "/" }], { answers, focus, opens: false });
        await w.click("/pets/?pet=1");
        expect(w.navigated).toEqual(answers ? [] : [url]);   // one that answered moves itself
      });
    }
  }

  for (const navigate of ["reject", "null"]) {
    test(`no answer and navigate() doesn't move the page (${navigate}): opens the url`, { tag: "@nobrowser" }, async () => {
      const w = load([{ url: ORIGIN + "/" }], { navigate });
      await w.click("/pets/?pet=1");
      expect(w.steps).toEqual(["message", "focus", "navigate"]);
      expect(w.opened).toEqual([ORIGIN + "/pets/?pet=1"]);
    });
  }

  test("tap with a Commons window open whose page doesn't answer: focuses it and takes it to the url", { tag: "@nobrowser" }, async () => {
    const w = load([{ url: ORIGIN + "/home/" }]);
    await w.click("/events/?id=42");
    expect(w.focused).toEqual([ORIGIN + "/home/"]);
    expect(w.navigated).toEqual([ORIGIN + "/events/?id=42"]);
    expect(w.opened).toEqual([]);
  });

  for (const bad of ["https://evil.example/x", "//evil.example/x", "javascript:alert(1)", "data:text/html,hi"]) {
    test(`tap refuses a url that isn't same-origin (${bad}): opens the app root`, { tag: "@nobrowser" }, async () => {
      const w = load();
      await w.click(bad);
      expect(w.opened).toEqual([ORIGIN + "/"]);
    });
  }

  // the whole way, push then tap, with a page open: it comes forward and stays where it is
  for (const bad of ["https://evil.example/x", "javascript:alert(1)", "data:text/html,hi", "http://[", undefined]) {
    test(`a refused or missing link (${bad}) moves no open page`, { tag: "@nobrowser" }, async () => {
      const w = load([{ url: ORIGIN + "/events/?id=1" }], { answers: true });
      await w.push(json({ title: "T", body: "B", url: bad, tag: "t" }));
      await w.click(w.shown[0].options.data.url);
      await w.click(bad);
      expect(w.steps).toEqual(["focus", "focus"]);       // never asked, never navigated
      expect(w.opened).toEqual([]);
    });
  }

  test("a refused link when the page can't be brought forward: opens the app root", { tag: "@nobrowser" }, async () => {
    const w = load([{ url: ORIGIN + "/events/?id=1" }], { answers: true, focus: "reject" });
    await w.click("https://evil.example/x");
    expect(w.steps).toEqual(["focus"]);
    expect(w.opened).toEqual([ORIGIN + "/"]);
  });

  test("the homepage is a real link: an open page is taken there", { tag: "@nobrowser" }, async () => {
    const w = load([{ url: ORIGIN + "/events/?id=1" }], { answers: true });
    await w.click(ORIGIN + "/");
    expect(w.asked.map((m) => m.url)).toEqual([ORIGIN + "/"]);
  });
});

// The real worker and a real page, in a real browser. Chromium only (Playwright drives no other engine's workers), hence
// the tag, which keeps it out of the WebKit run. A test can't tap a notification, so it calls the tap's own function;
// without a tap the browser refuses focus(), which is the iPhone case.
test.describe("worker and page together", () => {
  test.use({ serviceWorkers: "allow" });
  test("the open page goes to the notification's page, once, though focus() is refused", { tag: "@nobrowser" }, async ({ page, context }) => {
    await stubBackend(page);
    await page.goto("account/");
    const started = context.waitForEvent("serviceworker");
    await page.evaluate(() => navigator.serviceWorker.register("../sw.js").then(() => navigator.serviceWorker.ready).then(() => true));
    const worker = await started;
    const before = await page.evaluate(() => history.length);
    const target = new URL("../help/", page.url()).href;
    let loads = 0;
    page.on("load", () => { loads++; });
    await worker.evaluate(async (url) => {
      // count navigate() calls, and note when the worker's wait for an answer is over
      const go = WindowClient.prototype.navigate, later = self.setTimeout;
      self.seen = { navigate: 0, waited: false };
      WindowClient.prototype.navigate = function (u) { self.seen.navigate++; return go.call(this, u); };
      self.setTimeout = (f, ms) => later(() => { f(); self.seen.waited = true; }, ms);
      const [c] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      self.done = jcGo(c, url);
    }, target);
    await page.waitForURL(target);
    await expect.poll(() => worker.evaluate(() => self.seen.waited)).toBe(true);
    await worker.evaluate(() => self.done);
    expect(await worker.evaluate(() => self.seen.navigate)).toBe(0);
    expect(await page.evaluate(() => history.length)).toBe(before + 1);
    expect(loads).toBe(1);
  });
});
