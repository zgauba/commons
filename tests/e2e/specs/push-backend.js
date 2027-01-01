// WP-b — a stubbed push backend that mirrors WP-a's rules (jc_push_status / _subscribe / _unsubscribe) and NTF-a's jc_push_prefs_set_v2,
// plus a browser fake for Notification / navigator.serviceWorker / PushManager (the real worker stays blocked by
// playwright.config.js serviceWorkers: "block"). Lane-owned file (not backends.js, which is protected).
const { expect } = require("@playwright/test");
const { ok, raise, CONFIG, MEMBER } = require("./stub");

const KEY1 = Buffer.alloc(65, 4).toString("base64url");   // the community's public key (87 characters)
const KEY2 = Buffer.alloc(65, 7).toString("base64url");   // another key (a rotated or stale one)
const P256 = Buffer.alloc(65, 1).toString("base64url");
const AUTH = Buffer.alloc(16, 2).toString("base64url");
const EP1 = "https://fcm.googleapis.com/fcm/send/existing-device";
const EP2 = "https://fcm.googleapis.com/fcm/send/new-device";
const EVENT_KINDS = ["event_open", "event_changed", "event_starting"];   // what a resident may choose under Events
const ORDER = EVENT_KINDS.concat("event_todo", "booking_cancelled", "booking_soon", "pet_missing", "pet_seen", "pet_found", "parcel",
  "market_check", "market_ended", "borrow_request", "borrow_accepted", "borrow_declined", "borrow_due", "borrow_overdue", "borrow_check",
  "home_member", "cat_report", "cat_vet_due", "cat_incident", "cat_problem", "admin_pin", "admin_left", "admin_reports", "admin_moderation", "admin_full");

// NTK: the mark a notification's link carries (the contract's fixed example; only the server can check it)
const MARK = "20270105-pet_missing-000102030405060708090a0b0c0d0e0f-11171f745be3999a990fd508e1d0b6041f71816c0858b7125874260e65444dde";
const marked = (address, mark = MARK) => { const [a, hash] = address.split("#"); return a + (a.includes("?") ? "&" : "?") + "jcn=" + mark + (hash ? "#" + hash : ""); };
const openedRpc = { jc_push_opened: () => ({ status: 204, body: null }) };      // the same empty answer whatever the mark

// opts: key (null = no Vault key yet), endpoints (this account's devices on the server), kinds, me, events,
//       modules ([names]: exactly these are on; default: Events only),
//       rate (subscribe → RATE_LIMITED), testRate / testFail / testNoDevice (jc_push_test answers), prefsFail, hangUnsub, holdPrefs (a Promise the prefs save waits for)
function pushBackend(opts = {}) {
  const st = {
    key: opts.key === undefined ? KEY1 : opts.key,
    endpoints: (opts.endpoints || []).slice(),
    kinds: (opts.kinds || []).slice(),
    me: opts.me || MEMBER,
  };
  const on = opts.modules || (opts.events === false ? [] : ["events"]);
  const status = (ep) => ({ public_key: st.key, this_device: st.endpoints.includes(ep), devices: st.endpoints.length, kinds: st.kinds.slice() });
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: Object.fromEntries(["events", "bookings", "pets", "community", "marketplace", "borrow", "cats"].map((m) => [m, { enabled: on.includes(m) }])) })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_my_history: () => raise("MODULE_OFF"),
    jc_events_list: () => ok([]),
    jc_push_status: (a) => ok(status(a.p_endpoint)),
    ...openedRpc,
    jc_push_subscribe: (a) => {
      if (opts.rate) return raise("RATE_LIMITED");
      if (!st.endpoints.includes(a.p_endpoint)) st.endpoints.push(a.p_endpoint);
      return ok(status(a.p_endpoint));
    },
    jc_push_unsubscribe: (a) => {
      if (opts.hangUnsub) return new Promise(() => {});        // never answers
      if (opts.unsubFail) return { status: 503, body: { message: "upstream unavailable" } };   // → UNKNOWN in the app
      st.endpoints = st.endpoints.filter((e) => e !== a.p_endpoint);
      return ok(status(a.p_endpoint));
    },
    jc_push_test: () => {                                       // WP-c: queues a test; 5 / hour; needs a device
      if (opts.testRate) return raise("RATE_LIMITED");
      if (opts.testFail) return { status: 503, body: { message: "upstream unavailable" } };   // → UNKNOWN in the app
      if (opts.testNoDevice || !st.endpoints.length) return raise("NO_DEVICE");
      return ok({ queued: true, devices: st.endpoints.length });
    },
    jc_push_prefs_set_v2: async (a) => {                        // keeps a stored kind the page says it doesn't know
      if (opts.holdPrefs) await opts.holdPrefs;
      if (opts.prefsFail) return raise("NOT_ADMIN");
      st.kinds = ORDER.filter((k) => a.p_kinds.includes(k)).concat(st.kinds.filter((k) => !a.p_known.includes(k)));
      return ok({ devices: st.endpoints.length, kinds: st.kinds.slice() });
    },
  };
  return { st, rpc };
}

// The browser side. o: standalone (opened from the Home Screen), noApis, perm ("default" | "granted" | "denied"),
// answer (what the prompt returns), existing ({ endpoint, key }: a subscription already on this device).
// window.__push logs: seq (perm / register / subscribe in order), reg (register calls), sub (subscribe options),
// unsub / unreg counts.
async function fakePush(page, o = {}) {
  await page.addInitScript(({ o, P256, AUTH, EP2 }) => {
    const log = (window.__push = { seq: [], reg: [], sub: [], unsub: 0, unreg: 0, perm: 0 });
    if (o.standalone) Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    if (o.ua) Object.defineProperty(Navigator.prototype, "userAgent", { get: () => o.ua, configurable: true });
    if (o.noApis) {
      delete Navigator.prototype.serviceWorker;
      delete window.PushManager;
      delete window.Notification;
      return;
    }
    const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
    let perm = o.perm || (o.existing ? "granted" : "default");
    class FakeNotification {
      static get permission() { return perm; }
      static requestPermission() { log.perm++; log.seq.push("perm"); perm = o.answer || "granted"; return Promise.resolve(perm); }
    }
    Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true, writable: true });
    if (!("PushManager" in window)) window.PushManager = function () {};
    const state = { reg: null, sub: null };
    const makeSub = (endpoint, key) => ({
      endpoint,
      options: { applicationServerKey: key ? new Uint8Array(key).buffer : null },
      toJSON: () => ({ endpoint, keys: { p256dh: P256, auth: AUTH } }),
      unsubscribe() { log.unsub++; sessionStorage.setItem("__push_unsub", String(Number(sessionStorage.getItem("__push_unsub") || 0) + 1)); state.sub = null; return Promise.resolve(true); },
    });
    const reg = {
      pushManager: {
        getSubscription: () => Promise.resolve(state.sub),
        subscribe(opts) {
          log.seq.push("subscribe");
          log.sub.push({ userVisibleOnly: opts.userVisibleOnly, key: Array.from(new Uint8Array(opts.applicationServerKey)) });
          state.sub = makeSub(EP2, opts.applicationServerKey);
          return Promise.resolve(state.sub);
        },
      },
      unregister() { log.unreg++; state.reg = null; return Promise.resolve(true); },
    };
    if (o.existing) { state.reg = reg; state.sub = makeSub(o.existing.endpoint, bytes(o.existing.key)); }
    const sw = {
      register(url, opts) { log.seq.push("register"); log.reg.push({ url: String(url), opts }); state.reg = reg; return Promise.resolve(reg); },
      getRegistration() { return Promise.resolve(state.reg); },
      get ready() { return Promise.resolve(state.reg); },
    };
    Object.defineProperty(Navigator.prototype, "serviceWorker", { get: () => sw, configurable: true });
  }, { o, P256, AUTH, EP2 });
}
const pushLog = (page) => page.evaluate(() => window.__push);

// NTF-a: every group on the Notifications screen starts closed; open them all, as a person would
async function openGroups(page) {
  await expect(page.locator(".pushtog").first()).toBeVisible();
  for (const t of await page.locator(".pushtog").all()) if ((await t.getAttribute("aria-expanded")) === "false") await t.click();
}

module.exports = { MARK, marked, openedRpc, openGroups, ORDER, EVENT_KINDS, pushBackend, fakePush, pushLog, KEY1, KEY2, P256, AUTH, EP1, EP2 };
