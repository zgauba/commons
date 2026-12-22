// WP-b — commons/sw.js caches nothing and only shows pushes / opens the app (docs/plans/WP-b-contract.md row 6).
// Node only (no browser page): the worker runs in a vm with a fake `self`, registration and clients.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const FILE = path.join(__dirname, "../../../commons/sw.js");
const ORIGIN = "https://commons.ae";

function load(windows = []) {
  const src = fs.readFileSync(FILE, "utf8");
  const listeners = {}, shown = [], opened = [], navigated = [], focused = [];
  const clients = {
    matchAll: (o) => Promise.resolve(o && o.type === "window" ? windows.map((w) => Object.assign({
      focus() { focused.push(w.url); return Promise.resolve(this); },
      navigate(u) { navigated.push(u); return Promise.resolve(this); },
    }, w)) : []),
    openWindow: (u) => { opened.push(u); return Promise.resolve(null); },
  };
  const self = {
    location: new URL(ORIGIN + "/sw.js"),
    registration: { scope: ORIGIN + "/", showNotification: (t, o) => { shown.push({ title: t, options: o }); return Promise.resolve(); } },
    clients,
    addEventListener: (n, f) => { listeners[n] = f; },
  };
  const ctx = { self, URL, console };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  async function fire(name, ev) {
    const waits = [];
    listeners[name](Object.assign({ waitUntil: (p) => waits.push(p) }, ev));
    await Promise.all(waits);
  }
  const push = (data) => fire("push", { data });
  const click = (url) => fire("notificationclick", { notification: { data: { url }, close() {} } });
  return { src, listeners, shown, opened, navigated, focused, push, click };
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

  for (const [name, data] of [["no data", null], ["not JSON", json("not json {")], ["JSON without a title", json({ body: "x" })], ["a JSON string", json('"hi"')]]) {
    test(`a push with ${name} shows a generic Commons notification`, { tag: "@nobrowser" }, async () => {
      const w = load();
      await w.push(data);
      expect(w.shown).toHaveLength(1);
      expect(w.shown[0].title).toBe("Commons");
      expect(w.shown[0].options.icon).toBe(ORIGIN + "/assets/app-icons/icon-192.png");
      expect(w.shown[0].options.data.url).toBe(ORIGIN + "/");
    });
  }

  test("a push whose url is another site keeps the app root instead", { tag: "@nobrowser" }, async () => {
    const w = load();
    await w.push(json({ title: "T", body: "B", url: "https://evil.example/x", tag: "t" }));
    expect(w.shown[0].options.data.url).toBe(ORIGIN + "/");
  });

  test("tap with no Commons window open: opens the url", { tag: "@nobrowser" }, async () => {
    const w = load([{ url: "https://other.example/" }]);
    await w.click(ORIGIN + "/events/?id=42");
    expect(w.opened).toEqual([ORIGIN + "/events/?id=42"]);
    expect(w.navigated).toEqual([]);
  });

  test("tap with a Commons window open: focuses it and takes it to the url", { tag: "@nobrowser" }, async () => {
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
});
