// Waits that replace fixed sleeps (TCL, 2026-12-22). Each one ends on an event, never on a timer, so it is as
// fast as the page and cannot pass "by luck" on a slow runner.
//
// NET_TRACKER is installed on every page by stubBackend (stub.js). It counts the page's fetch() requests from the
// call until the body has arrived. A clone of each response is read so a body the app never reads still ends the
// count; the app's own read finishes in the same task as the clone's, so a macrotask turn later its .then()
// chain has run.
const NET_TRACKER = () => {
  if (window.__jcNet) return;
  const net = (window.__jcNet = { pending: 0, waiters: [] });
  const done = () => {
    net.pending--;
    if (net.pending === 0) net.waiters.splice(0).forEach((w) => w());
  };
  const real = window.fetch.bind(window);
  window.fetch = function () {
    net.pending++;
    return real.apply(null, arguments).then(
      (res) => { res.clone().arrayBuffer().then(done, done); return res; },
      (e) => { done(); throw e; },
    );
  };
};

// settle(page): everything the page has started is finished.
//  1. A sentinel call goes through the app's own rpc(). supabase-js queues every call behind the same auth step,
//     in order, so any call a click or answer already started has reached fetch() before the sentinel returns
//     (the stub answers "__settle" itself and never records it).
//  2. Then every fetch the page started, the held-then-released one included, has its body.
//  3. Then one macrotask turn, so the app's .then() chains on those answers have run.
// { network: false } skips step 2: for a page with a request held on purpose (it would never finish).
async function settle(page, { network = true } = {}) {
  await page.evaluate(async (network) => {
    const turn = () => new Promise((r) => setTimeout(r, 0));
    await rpc("__settle").catch(() => {});
    if (network) {
      for (;;) {
        if (window.__jcNet.pending > 0) await new Promise((r) => window.__jcNet.waiters.push(r));
        await turn();
        if (window.__jcNet.pending === 0) break;
      }
    } else {
      await turn();
    }
  }, network);
}

// mapIdle(page): the Leaflet map named `name` is not panning or zooming. Waits two frames first (a popup's
// auto-pan starts in a frame after it opens), then, if an animation is running, for its moveend.
// It reads Leaflet private fields (_panAnim, _flyToFrame, _animatingZoom): recheck it when the vendored Leaflet changes.
async function mapIdle(page, name = "map") {
  await page.evaluate(async (name) => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    await frame(); await frame();
    const m = window[name];
    const busy = () => m._animatingZoom || (m._panAnim && m._panAnim._inProgress) || m._flyToFrame;
    while (busy()) await new Promise((r) => m.once("moveend", () => r()));
  }, name);
}

module.exports = { NET_TRACKER, settle, mapIdle };
