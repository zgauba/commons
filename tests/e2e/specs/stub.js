// Stub backend for the Commons Supabase project: PostgREST RPCs + Supabase Auth.
// Every request to the project host is intercepted; an RPC without a handler
// fails loudly (404 NO_STUB) so a test can never pass by silently hitting nothing.
// A request that escapes to any other host fails the test (see `escaped`).
// The route is on the browser context, so a tab the page opens (Help, a legal link) is answered here too.
// What still gets past a stub is refused by tripwire.js: a page nobody stubbed, and a request still waiting for
// its answer when its tab closes (Chromium lets that one go on to the network).
const { NET_TRACKER } = require("./settle.js");
const SB = "https://qrpxfssdeeuzmsmlbtbu.supabase.co";
const STUBBED = new WeakSet();   // every page stubBackend was called for
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "access-control-expose-headers": "*",
};
// a 1×1 transparent PNG for map tiles (R8F: an empty answer is a failed image, which makes the map switch layers)
const TILE_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=", "base64");

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

// Unsigned but well-formed JWT: the client only decodes it, the stub only compares it.
function fakeJwt(email) {
  const now = Math.floor(Date.now() / 1000);
  return [
    b64url({ alg: "HS256", typ: "JWT" }),
    b64url({ sub: "00000000-0000-4000-8000-000000000001", email, role: "authenticated",
             aud: "authenticated", iat: now, exp: now + 3600 }),
    "sig",
  ].join(".");
}

function user(email) {
  return { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated",
           email, app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-11-03T00:00:00Z" };
}

function session(email) {
  return { access_token: fakeJwt(email), token_type: "bearer", expires_in: 3600,
           expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "rt-" + email,
           user: user(email) };
}

// a real 1×1 PNG: what a signed photo URL answers with
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const ok = (body) => ({ status: 200, body });
const raise = (code) => ({ status: 400, body: { code: "P0001", message: code, details: null, hint: null } });

const MEMBER_NO_HOME = { community: "jubail", account: { email: "a@example.com", display_name: null }, home: null, admin_scopes: [], admin_events: [] };
// The pin is required (T5.2): a normal member's home is pinned. The unpinned variant
// exercises "no pin → pin screen → back".
const HOME_V12 = { id: "h1", village: "ain-al-maha", type: "villa", building: null, number: "12",
                   lat: 24.5302, lng: 54.4322, pin_set_at: "2026-11-03T10:00:00Z",
                   members: [{ you: true, name: "a***@example.com", joined_at: "2026-11-03T00:00:00Z" }] };
const HOME_V12_NO_PIN = Object.assign({}, HOME_V12, { lat: null, lng: null, pin_set_at: null });
const MEMBER = Object.assign({}, MEMBER_NO_HOME, { home: HOME_V12 });
const MEMBER_NO_PIN = Object.assign({}, MEMBER_NO_HOME, { home: HOME_V12_NO_PIN });

const CONFIG = {
  id: "jubail", name_en: "Jubail Commons", name_ar: "كومنز الجبيل",
  brand: { place: { en: "Jubail Island", ar: "جزيرة الجبيل" } },   // HDR-a (live): the header's place line
  modules: { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: false } },
  links: {}, broadcast: "",
  map: { lat: 24.53, lng: 54.43, zoom: 15 },
  villages: [
    { key: "ain-al-maha", en: "Ain Al Maha", ar: "عين المها", status: "delivered", delivery: null, parent: null },
    { key: "bada-al-jubail", en: "Bada Al Jubail", ar: null, status: "upcoming", delivery: "Late 2027", parent: null },
    { key: "seef-al-jubail", en: "Seef Al Jubail", ar: null, status: "delivered", delivery: null, parent: null },
  ],
};

const EVENTS_ON = Object.assign({}, CONFIG, { modules: Object.assign({}, CONFIG.modules, { events: { enabled: true } }) });

/**
 * stubBackend(page, { rpc: {name: (args, ctx) => {status, body}}, auth: {...overrides} })
 * ctx.signedIn — the request carried a user access token.
 * Returns { calls } — every intercepted request as { kind, name, args, signedIn }.
 */
async function stubBackend(page, opts = {}) {
  if (process.env.SWEEP_LIGHT === "1") await require("./theme-fixtures").goLight(page);   // a sweep in light (playwright.sweep.config.js)
  await page.addInitScript(NET_TRACKER);           // settle.js: lets a test wait for the page's requests to finish
  // every module intro counts as seen, so existing specs see today's screens; { intro: true } turns that off (FRM-c's own tests)
  if (opts.intro !== true) {
    await page.addInitScript(() => {
      try { ["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"].forEach((k) => localStorage.setItem("jc_intro_" + k, "1")); } catch (e) {}
    });
  }
  const calls = [];
  const escaped = [];
  const rpcHandlers = Object.assign({
    // a server that answers for Events has it switched on: with it off the Events page asks for nothing (RB3-j)
    jc_config_get: () => ok(opts.rpc && (opts.rpc.jc_events_list || opts.rpc.jc_event_get) ? EVENTS_ON : CONFIG),
    jc_hit: () => ({ status: 204, body: null }),
    jc_hit_v2: () => ({ status: 204, body: null }),
    jc_active_mark: () => ({ status: 204, body: null }),
    jc_join_source_note: () => ({ status: 204, body: null }),
    jc_consent_record: () => ({ status: 204, body: null }),   // CNS: join tick box + home acknowledgement record first
    jc_me_get: (args, ctx) => (ctx.signedIn ? ok(MEMBER) : raise("NOT_SIGNED_IN")),
    // HV2c: the hub's one For You read; an empty answer unless a spec gives its own
    jc_home_for_me: (args, ctx) => (ctx.signedIn ? ok({ v: 1, failed: [] }) : raise("NOT_SIGNED_IN")),
    jc_push_status: () => ok({ public_key: null, this_device: false, devices: 0, kinds: [] }),   // AHS: no push key, so no For You card or sign-up step
    jc_digest_get: () => ok({ available: false, state: "off" }),    // DIG-c1: off in every community, so My Home shows nothing of it
    // JWC: the landing card's "is this community taking joins" read; open unless a spec says otherwise
    jc_join_open: () => ok(true),
  }, opts.rpc || {});
  const authHandlers = Object.assign({
    signup: (b) => ok(session(b.email)),
    password: (b) => (b.password === "correct-horse" ? ok(session(b.email))
      : { status: 400, body: { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" } }),
    recover: () => ok({}),
    getUser: (email) => ok(user(email || "a@example.com")),
    putUser: (b, email) => ok(user(email || "a@example.com")),
    logout: () => ({ status: 204, body: null }),
  }, opts.auth || {});

  let signs = 0;                                    // each signing hands out a new token (like the real thing)
  // Whose request is it? The route is on the context because page.route doesn't cover a tab the page opens. Each stub
  // answers its own page plus the tabs opened from it; another stubbed page in the same context keeps its own stub.
  // A page with no stub and no stubbed opener (rel=noopener, or context.newPage() with no stubBackend) is answered by
  // the newest stub in the context (the newest route is asked first), so its calls land in that stub's `calls`.
  STUBBED.add(page);
  const mine = async (req) => {
    try {
      const p = req.frame().page();
      if (p === page) return true;
      if (STUBBED.has(p)) return false;
      for (let o = await p.opener(); o; o = await o.opener()) {
        if (o === page) return true;
        if (STUBBED.has(o)) return false;
      }
    } catch (e) { /* no frame or page to ask: answer it here, never the network */ }
    return true;
  };
  await page.context().route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, async (route) => {
    const req = route.request();
    if (!(await mine(req))) return route.fallback();
    // map tiles (Esri / OSM): a 1×1 transparent PNG, never fetched, not counted as escapes
    if (/^https:\/\/(server\.arcgisonline\.com|tile\.openstreetmap\.org)\//.test(req.url())) {
      return route.fulfill({ status: 200, contentType: "image/png", body: TILE_PNG });
    }
    if (!req.url().startsWith(SB)) {
      escaped.push(req.url());
      return route.abort();
    }
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(req.url());
    const authz = req.headers()["authorization"] || "";
    const token = authz.replace(/^Bearer\s+/i, "");
    const signedIn = token.split(".").length === 3;
    const tokenEmail = signedIn ? JSON.parse(Buffer.from(token.split(".")[1], "base64url")).email : null;
    let args = {};
    try { args = req.postDataJSON() || {}; } catch (e) { args = {}; }

    let res;
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const name = url.pathname.split("/").pop();
      if (name === "__settle") return route.fulfill({ status: 204, headers: CORS });   // settle.js's sentinel: never recorded
      calls.push({ kind: "rpc", name, args, signedIn });
      const h = rpcHandlers[name];
      res = h ? await h(args, { signedIn }) : { status: 404, body: { message: "NO_STUB " + name } };   // a handler may answer late (a Promise)
    } else if (url.pathname === "/auth/v1/signup") {
      calls.push({ kind: "auth", name: "signup", args, signedIn });
      res = authHandlers.signup(args);
    } else if (url.pathname === "/auth/v1/token") {
      const grant = url.searchParams.get("grant_type");
      calls.push({ kind: "auth", name: "token:" + grant, args, signedIn });
      res = grant === "password" ? authHandlers.password(args) : ok(session(tokenEmail || "a@example.com"));
    } else if (url.pathname === "/auth/v1/recover") {
      calls.push({ kind: "auth", name: "recover", args, signedIn, redirect: url.searchParams.get("redirect_to") });
      res = authHandlers.recover(args);
    } else if (url.pathname === "/auth/v1/user") {
      calls.push({ kind: "auth", name: req.method() === "PUT" ? "putUser" : "getUser", args, signedIn });
      res = req.method() === "PUT" ? authHandlers.putUser(args, tokenEmail) : authHandlers.getUser(tokenEmail);
    } else if (url.pathname === "/auth/v1/logout") {
      calls.push({ kind: "auth", name: "logout", args, signedIn });
      res = authHandlers.logout();
    } else if (url.pathname.startsWith("/storage/v1/")) {
      // Storage (R5c pet photos): sign → signed URLs; GET a signed URL → an image; POST an object → an upload.
      // opts.storage.{sign, image, upload} override the defaults (a backend mirrors the bucket rules there).
      const rest = url.pathname.slice("/storage/v1".length), sh = opts.storage || {};
      let m;
      if (req.method() === "POST" && (m = rest.match(/^\/object\/sign\/([^/]+)$/))) {
        calls.push({ kind: "storage", name: "sign", args, signedIn });
        res = sh.sign ? await sh.sign(m[1], args, { signedIn })
          : ok((args.paths || []).map((p) => ({ path: p, signedURL: "/object/sign/" + m[1] + "/" + p + "?token=t" + (++signs), error: null })));
      } else if (req.method() === "GET" && (m = rest.match(/^\/object\/sign\/([^/]+)\/(.+)$/))) {
        const path = decodeURIComponent(m[2]);
        calls.push({ kind: "storage", name: "image", args: { bucket: m[1], path }, signedIn });
        const img = sh.image ? sh.image(path) : PNG;
        return route.fulfill(img ? { status: 200, headers: Object.assign({ "content-type": "image/png" }, CORS), body: img }
                                 : { status: 400, headers: CORS, body: "" });
      } else if (req.method() === "POST" && (m = rest.match(/^\/object\/([^/]+)\/(.+)$/))) {
        const buf = req.postDataBuffer() || Buffer.alloc(0);
        const a = { bucket: m[1], path: decodeURIComponent(m[2]), size: buf.length, type: req.headers()["content-type"],
                    upsert: req.headers()["x-upsert"], jpeg: buf[0] === 0xff && buf[1] === 0xd8, buf };
        calls.push({ kind: "storage", name: "upload", args: a, signedIn });
        res = sh.upload ? await sh.upload(a, { signedIn }) : ok({ Key: m[1] + "/" + a.path, Id: "obj-1" });
      } else {
        calls.push({ kind: "unknown", name: url.pathname, args, signedIn });
        res = { status: 404, body: { message: "NO_STUB " + url.pathname } };
      }
    } else {
      calls.push({ kind: "unknown", name: url.pathname, args, signedIn });
      res = { status: 404, body: { message: "NO_STUB " + url.pathname } };
    }
    return route.fulfill({
      status: res.status,
      headers: Object.assign({ "content-type": "application/json" }, CORS),
      body: res.body == null ? "" : JSON.stringify(res.body),
    });
  });
  return { calls, escaped };
}



/**
 * askedSince(calls, from) — the RPC names the page sent after calls[from], without the bell's status read.
 * The notifications bell (nav.js NTB) reads jc_push_status once per page view, after push.js has loaded on its own,
 * so it can land after any "the page is ready" check (CI run 50819247774: it was the 16th of 15).
 * bell = how many of those reads fell in the window: a page view makes at most one, so a window that must ask the
 * server nothing expects names [] and bell <= 1 — a search that asked jc_push_status per keystroke still fails.
 * other = everything else the page sent (auth, storage, unstubbed paths) as "kind:name"; the bell sends none of it.
 */
function askedSince(calls, from) {
  const rpcs = calls.slice(from).filter((c) => c.kind === "rpc");
  return {
    names: rpcs.filter((c) => c.name !== "jc_push_status").map((c) => c.name),
    bell: rpcs.filter((c) => c.name === "jc_push_status").length,
    other: calls.slice(from).filter((c) => c.kind !== "rpc").map((c) => c.kind + ":" + c.name),
  };
}

module.exports = { CORS, stubBackend, askedSince, ok, raise, session, fakeJwt, CONFIG, MEMBER_NO_HOME, MEMBER, MEMBER_NO_PIN, HOME_V12, HOME_V12_NO_PIN, EVENTS_ON };
