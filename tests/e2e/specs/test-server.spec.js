// WKF — the test web server answers a WebKit-sized burst of connections at once (docs/plans/WKF-contract.md row 2).
// Node only (no browser page). WebKit opens one connection per script, ~35 per page, and two workers can load pages
// together. With `python3 -m http.server` (listen queue 5) the connections past the queue were dropped and retried
// by TCP a second or more later, so pages lost their last scripts for seconds (account:455, ahs-foryou:51, ...).
// Each fetch here must finish well under TCP's first retry (1 s): a drop-and-retry shows as >= 1 s.
const { test, expect } = require("@playwright/test");
const http = require("http");
const net = require("net");

const BURST = 80;           // two WebKit page loads at the same moment, with room to spare
const PATH = "/commons/assets/strings.js";
const SMALL = "/commons/assets/strings/met.js";

function fetchOnce(port) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let bytes = 0;
    const s = net.connect({ host: "127.0.0.1", port });
    s.setTimeout(15000, () => s.destroy(new Error("no answer in 15 s")));
    s.on("connect", () => s.write("GET " + PATH + " HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n"));
    s.on("data", (b) => { bytes += b.length; });
    s.on("close", () => resolve({ ms: Date.now() - t0, ok: bytes > 0 && !s.errored, error: s.errored ? s.errored.message : null }));
    s.on("error", () => {});
  });
}

test("the test server answers 80 connections opened at once, each in under a second", { tag: "@nobrowser" }, async ({ baseURL }) => {
  const port = Number(new URL(baseURL).port);
  const results = await Promise.all(Array.from({ length: BURST }, () => fetchOnce(port)));
  const failed = results.filter((r) => !r.ok);
  const slow = results.filter((r) => r.ok && r.ms >= 900).map((r) => r.ms);
  expect(failed.map((r) => r.error)).toEqual([]);
  expect(slow, "fetches that took >= 900 ms (dropped connection, retried by TCP)").toEqual([]);
});

// A closed connection keeps its port for 30 s on a Mac, and a long run used them all up (serve.py, "Connections stay open").
test("the test server keeps a connection open: files, a page and a redirect all come over the same one", { tag: "@nobrowser" }, async ({ baseURL }) => {
  const port = Number(new URL(baseURL).port);
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const ports = new Set();
  const get = (path) => new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path, agent, timeout: 5000 }, (res) => {
      ports.add(req.socket.localPort);
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("timeout", () => req.destroy(new Error("no answer in 5 s: " + path)));
    req.on("error", reject);
  });
  const codes = [];
  for (const path of [PATH, "/commons/help", "/commons/help/", PATH]) codes.push(await get(path));
  // 50 small files one after the other: a 40 ms wait on each would take 2 s, without it they take a few hundredths
  const t0 = Date.now();
  for (let i = 0; i < 50; i++) await get(SMALL);
  const ms = Date.now() - t0;
  agent.destroy();
  expect(ms, "50 small files over one connection, in ms").toBeLessThan(1000);
  expect(codes).toEqual([200, 301, 200, 200]);
  expect(ports.size, "connections used").toBe(1);
});
