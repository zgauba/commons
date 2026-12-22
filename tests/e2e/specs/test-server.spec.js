// WKF — the test web server answers a WebKit-sized burst of connections at once (docs/plans/WKF-contract.md row 2).
// Node only (no browser page). WebKit opens one connection per script, ~35 per page, and two workers can load pages
// together. With `python3 -m http.server` (listen queue 5) the connections past the queue were dropped and retried
// by TCP a second or more later, so pages lost their last scripts for seconds (account:455, ahs-foryou:51, ...).
// Each fetch here must finish well under TCP's first retry (1 s): a drop-and-retry shows as >= 1 s.
const { test, expect } = require("@playwright/test");
test.skip(({ browserName }) => browserName !== "chromium", "pure Node checks: run once, not per browser");   // TCL: no page, same result on every engine
const net = require("net");

const BURST = 80;           // two WebKit page loads at the same moment, with room to spare
const PATH = "/commons/assets/strings.js";

function fetchOnce(port) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let bytes = 0;
    const s = net.connect({ host: "127.0.0.1", port });
    s.setTimeout(15000, () => s.destroy(new Error("no answer in 15 s")));
    s.on("connect", () => s.write("GET " + PATH + " HTTP/1.1\r\nHost: localhost\r\n\r\n"));
    s.on("data", (b) => { bytes += b.length; });
    s.on("close", () => resolve({ ms: Date.now() - t0, ok: bytes > 0 && !s.errored, error: s.errored ? s.errored.message : null }));
    s.on("error", () => {});
  });
}

test("the test server answers 80 connections opened at once, each in under a second", async ({ baseURL }) => {
  const port = Number(new URL(baseURL).port);
  const results = await Promise.all(Array.from({ length: BURST }, () => fetchOnce(port)));
  const failed = results.filter((r) => !r.ok);
  const slow = results.filter((r) => r.ok && r.ms >= 900).map((r) => r.ms);
  expect(failed.map((r) => r.error)).toEqual([]);
  expect(slow, "fetches that took >= 900 ms (dropped connection, retried by TCP)").toEqual([]);
});
