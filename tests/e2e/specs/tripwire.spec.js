// tripwire.js on its own (Node only, no browser page): a second tripwire on a free port, driven with raw sockets.
// The run's own tripwire (playwright.config.js) is on another port and never sees these.
const { test, expect } = require("@playwright/test");
const net = require("net");
const setup = require("../tripwire.js");

function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

// sends `text` to the tripwire; `reset` drops the connection the way a browser abandons a refused tunnel
function send(port, text, { reset = false } = {}) {
  return new Promise((resolve) => {
    let answer = "";
    const s = net.connect({ host: "127.0.0.1", port }, () => { s.write(text); if (reset) s.resetAndDestroy(); });
    s.on("data", (b) => { answer += b; });
    s.on("close", () => resolve(answer));
    s.on("error", () => {});
  });
}

// strict is always given, so these tests behave the same inside an audit run (TRIPWIRE_STRICT=1) as in a normal one.
// said: what this tripwire would have printed when its run ended (kept out of the real run's output)
async function start(strict) {
  const port = await freePort();
  const said = [];
  const stop = await setup({ projects: [{ use: { proxy: { server: "http://127.0.0.1:" + port } } }] }, { strict, say: (t) => said.push(t) });
  return { port, stop, said };
}

const TUNNEL = "CONNECT example.invalid:443 HTTP/1.1\r\nHost: example.invalid:443\r\n\r\n";
const PLAIN = "GET http://plain.invalid/x HTTP/1.1\r\nHost: plain.invalid\r\nConnection: close\r\n\r\n";

test("tripwire refuses a tunnel and a plain request, and a hit fails the run only in strict mode", { tag: "@nobrowser" }, async () => {
  const LIST = /2 request\(s\) tried to leave this machine[\s\S]*example\.invalid:443 {2}x1[\s\S]*plain\.invalid {2}x1/;
  for (const strict of [false, true]) {
    const { port, stop, said } = await start(strict);
    expect(await send(port, TUNNEL)).toMatch(/^HTTP\/1\.1 403 /);
    expect(await send(port, PLAIN)).toMatch(/^HTTP\/1\.1 403 /);
    if (strict) {
      await expect(stop()).rejects.toThrow(LIST);
      expect(said).toEqual([]);
    } else {
      await stop();                                  // the run is not failed…
      expect(said.join("")).toMatch(LIST);           // …and the list is printed
    }
  }
});

// A client that keeps its refused tunnel open must not keep the run from ending.
test("tripwire's teardown doesn't wait for a client that holds a refused tunnel open", { tag: "@nobrowser" }, async () => {
  const { port, stop } = await start(false);
  const held = net.connect({ host: "127.0.0.1", port });
  held.on("error", () => {});
  await new Promise((resolve) => held.once("connect", resolve));
  const refused = new Promise((resolve) => held.once("data", resolve));
  held.write(TUNNEL);
  await refused;                                     // answered 403; this side never closes
  await stop();
  held.destroy();
});

// Found 2026-12-23 on WebKit: a reset on a refused tunnel was an unheard socket error, and Node ended the whole run.
// Here that would end this worker, so reaching the last line is the check.
test("tripwire outlives a client that resets its connection, before or after asking", { tag: "@nobrowser" }, async () => {
  const { port, stop } = await start(false);
  await send(port, TUNNEL, { reset: true });
  await send(port, "not http\r\n\r\n", { reset: true });
  expect(await send(port, TUNNEL)).toMatch(/^HTTP\/1\.1 403 /);   // still answering
  await stop();
});

test("tripwire stays off for a config with no proxy (the smoke config tests the real site)", { tag: "@nobrowser" }, async () => {
  expect(await setup({ projects: [{ use: {} }] }, { strict: true })).toBeUndefined();
});
