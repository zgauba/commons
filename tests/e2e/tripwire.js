// Tripwire: nothing a test run sends can reach the real Commons project, or anything else outside this machine.
// Every browser and every `request` fixture sends what isn't localhost through this proxy (use.proxy in
// playwright.config.js). The proxy answers nothing: it refuses the connection, remembers the host and the time, and
// the run ends with the list. A stubbed page's requests never get here: stub.js answers them inside the browser.
//
// Why (2026-12-22): every run, here and in CI, was calling the real project and adding page views to its visit counts.
// Nothing noticed, because a real answer and a refused one both let those tests pass. Three ways out were found:
//   1. a page opened with no stubBackend(page) at all (6 landing tests): fixed in those tests
//   2. a tab the page opens, which page.route doesn't cover (the Help tab, 5 tests): stub.js routes on the context now
//   3. a request still waiting for the stub's answer when its tab closes or its test ends: Chromium then sends it on
//      (300 of 300 when a tab closes as the page-view count is sent; about 1 full run in 5 has one). No test code can
//      stop that one, so the refusal here is the fix for it.
// Because of 3, a hit doesn't fail the run: it would fail at random. The run prints the list instead.
// TRIPWIRE_STRICT=1 makes any hit fail the run: use it to audit (a page with no stub shows as several hits in every
// run; way 3 is a single hit in some runs). To find the test: the times below against the list reporter's output, or
// run the spec files one at a time.
const http = require("http");

const HOST = "127.0.0.1";

// the tripwire's port for a run whose test server is on `port`: its own, so the suite and a sweep can run together
function tripPort(port) {
  return port + 10000 <= 65535 ? port + 10000 : port - 10000;
}

function proxyFor(port) {
  return { server: "http://" + HOST + ":" + tripPort(port), bypass: "localhost,127.0.0.1" };
}

// hits: [{ host, at }] — the time is there to match a hit to the test that was running (the list reporter prints each
// test as it starts; the json reporter has every test's start and duration)
function report(hits) {
  const byHost = {};
  for (const h of hits) (byHost[h.host] = byHost[h.host] || []).push(new Date(h.at).toISOString().slice(11, 23));
  return "tripwire: " + hits.length + " request(s) tried to leave this machine during the run (all refused):\n" +
    Object.keys(byHost).sort().map((h) => "  " + h + "  x" + byHost[h].length + "  at " + byHost[h].slice(0, 12).join(", ") +
      (byHost[h].length > 12 ? ", …" : "") + " UTC").join("\n") +
    "\nSeveral hits in every run = a page with no stubBackend(page). One hit in some runs = a tab closed mid-request." +
    "\nSee tests/e2e/tripwire.js.";
}

// Playwright's globalSetup: starts the proxy in the runner's own process; what it returns runs after the last test.
// Playwright passes only `config`. tripwire.spec.js passes the rest, so it never depends on (or changes) the run's own
// TRIPWIRE_STRICT: `strict` = a hit fails the run; `say` = where the list goes when it doesn't.
async function setup(config, { strict = process.env.TRIPWIRE_STRICT === "1", say = console.log } = {}) {
  const use = (config.projects[0] || {}).use || {};
  if (!use.proxy) return undefined;                 // a config that turned the proxy off (smoke: it tests the real site)
  const port = Number(new URL(use.proxy.server).port);
  const hits = [];
  const tunnels = new Set();                        // refused tunnel sockets: the http server no longer tracks these
  const server = http.createServer((req, res) => {  // plain http://host/path
    let host = req.headers.host || req.url;
    try { host = new URL(req.url).host; } catch (e) { /* not an absolute URL: keep the Host header */ }
    hits.push({ host, at: Date.now() });
    res.writeHead(403);
    res.end("refused by tests/e2e/tripwire.js");
  });
  server.on("connect", (req, socket) => {           // https://host: the browser asks for a tunnel to host:443
    hits.push({ host: req.url, at: Date.now() });
    // a browser that drops the refused tunnel resets the socket; unheard, that error ends the whole run (Node exits)
    socket.on("error", () => {});
    tunnels.add(socket);
    socket.on("close", () => tunnels.delete(socket));
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
  });
  server.on("clientError", (e, socket) => socket.destroy());   // same, for a connection that breaks before its request
  await new Promise((resolve, reject) => {
    server.once("error", (e) => reject(new Error("tripwire: can't listen on port " + port + " (" + e.code + "): another run of this checkout holds it")));
    server.listen(port, HOST, resolve);
  });
  return async () => {
    for (const socket of tunnels) socket.destroy(); // a client still holding a refused tunnel open would keep close() waiting
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    if (!hits.length) return;
    if (strict) throw new Error(report(hits));
    say("\n" + report(hits));
  };
}

module.exports = setup;
Object.assign(module.exports, { proxyFor, tripPort, report });
