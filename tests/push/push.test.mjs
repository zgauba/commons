// WP-c sender tests (contract docs/plans/WP-c-contract.md rows 4, 5, 6). Run: (cd tests/push && npm ci && node --test)
// The function's own logic file (push.ts) runs here under Node (types stripped), with the pinned Web Push library,
// a fake database client and a local HTTP server standing in for the push services.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import * as lib from "@block65/webcrypto-web-push";
import * as push from "../../supabase/commons/functions/jc-push-send/push.ts";

const subtle = webcrypto.subtle;
const b64u = (b) => Buffer.from(b).toString("base64url");
const unb64u = (s) => new Uint8Array(Buffer.from(s.replace(/\s+/g, ""), "base64url"));
const UUID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

async function vapidPair() {
  const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await subtle.exportKey("jwk", kp.privateKey);
  return { subject: push.SUBJECT, publicKey: b64u(await subtle.exportKey("raw", kp.publicKey)), privateKey: jwk.d,
           verifyKey: kp.publicKey };
}
async function devicePair() {
  const kp = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const auth = webcrypto.getRandomValues(new Uint8Array(16));
  return { p256dh: b64u(await subtle.exportKey("raw", kp.publicKey)), auth: b64u(auth), privateKey: kp.privateKey,
           rawPublic: new Uint8Array(await subtle.exportKey("raw", kp.publicKey)), authBytes: auth };
}
async function hkdf(salt, ikm, info, len) {
  const key = await subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}
// RFC 8291 §3 receiver side, written independently of the library (Web Crypto HKDF, not the library's).
async function decrypt(body, dev) {
  const salt = body.slice(0, 16), idlen = body[20], asPublic = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await subtle.importKey("raw", asPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, dev.privateKey, 256));
  const keyInfo = new Uint8Array([...new TextEncoder().encode("WebPush: info\0"), ...dev.rawPublic, ...asPublic]);
  const ikm = await hkdf(dev.authBytes, ecdh, keyInfo, 32);
  const cek = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: nonce\0"), 12);
  const k = await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const padded = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, k, ct));
  const end = padded.lastIndexOf(2);
  assert.ok(padded.slice(end + 1).every((x) => x === 0), "padding after the delimiter is zeroes");
  return { text: new TextDecoder().decode(padded.slice(0, end)), recordSize: new DataView(body.buffer, body.byteOffset).getUint32(16),
           total: body.length };
}

// ---------- row 4: payloads ----------
test("payload: test row is exactly the agreed EN payload, Arabic twin by device language", () => {
  const it = [{ id: 1, kind: "test", ref: "", n: 1 }];
  assert.deepEqual(push.buildPayload(it, "en"), { title: "Commons", body: "Test notification: it works.", url: "/home/", tag: "test" });
  assert.deepEqual(push.buildPayload(it, "ar"), { title: "كومنز", body: "إشعار تجريبي: إنه يعمل.", url: "/home/", tag: "test" });
});

test("payload: every kind, both languages, same-origin path, only title + fixed sentence", () => {
  const ev = { ref: UUID, n: 1, title_en: "Haq al Laila", title_ar: "حق الليلة",
               home_number: "V-117", display_name: "Sample Neighbour", households: 42 };   // must never leak
  const cases = [
    [{ ...ev, id: 1, kind: "event_open" }, "Sign-ups are open.", "التسجيل مفتوح الآن.", "/events/?id=" + UUID, "event_open:" + UUID],
    [{ ...ev, id: 2, kind: "event_changed" }, "The date or time has changed.", "تغيّر موعد الفعالية أو وقتها.", "/events/?id=" + UUID, "event_changed:" + UUID],
    [{ ...ev, id: 3, kind: "event_starting" }, "Starts in about 2 hours.", "تبدأ بعد ساعتين تقريبًا.", "/events/?id=" + UUID, "event_starting:" + UUID],
  ];
  for (const [item, en, ar, url, tag] of cases) {
    assert.deepEqual(push.buildPayload([item], "en"), { title: "Haq al Laila", body: en, url, tag });
    assert.deepEqual(push.buildPayload([item], "ar"), { title: "حق الليلة", body: ar, url, tag });
  }
  assert.deepEqual(push.buildPayload([{ id: 4, kind: "event_todo", ref: "", n: 1 }], "en"),
    { title: "Commons", body: "1 new organizer to-do", url: "/admin/?tab=events", tag: "event_todo" });
  assert.deepEqual(push.buildPayload([{ id: 4, kind: "event_todo", ref: "", n: 3 }], "ar").body, "مهام جديدة للمنظمين: 3");
  assert.deepEqual(push.buildPayload([{ id: 5, kind: "test", ref: "", n: 1 }, { id: 6, kind: "event_todo", ref: "", n: 3 }], "en"),
    { title: "Commons", body: "4 updates on Commons", url: "/home/", tag: "updates" });
  assert.equal(push.buildPayload([{ ...ev, id: 7, kind: "event_open", title_ar: null }], "ar").title, "Haq al Laila", "AR falls back to EN title");
  assert.equal(push.buildPayload([{ ...ev, id: 8, kind: "event_open", title_en: "x".repeat(200) }], "en").title.length, 80);
  // a bad ref never becomes a URL
  assert.equal(push.buildPayload([{ ...ev, id: 9, kind: "event_open", ref: "//evil.com" }], "en").url, "/home/");
  for (const lang of ["en", "ar"]) for (const it of [...cases.map((c) => c[0]), { id: 4, kind: "event_todo", ref: "", n: 2 }]) {
    const p = push.buildPayload([it], lang);
    assert.deepEqual(Object.keys(p).sort(), ["body", "tag", "title", "url"]);
    assert.match(p.url, /^\/(?!\/)/);
    const text = JSON.stringify(p);
    for (const leak of ["V-117", "Sample Neighbour", "42"]) assert.ok(!text.includes(leak), `${leak} leaked: ${text}`);
  }
});

// ---------- row 3/4: response classes ----------
test("classify: each push-service answer", () => {
  const want = { 201: "ok", 200: "ok", 404: "gone", 410: "gone", 413: "too_large", 429: "transient", 500: "transient",
                 503: "transient", 302: "fail", 301: "fail", 400: "fail", 401: "fail", 403: "fail" };
  for (const [s, r] of Object.entries(want)) assert.equal(push.classify(Number(s)), r, `status ${s}`);
  assert.equal(push.classify(null), "transient");
  assert.equal(push.personOutcome(["gone", "ok"]), "sent");
  assert.equal(push.personOutcome(["fail", "transient"]), "retry");
  assert.equal(push.personOutcome(["too_large", "gone"]), "too_large");
  assert.equal(push.personOutcome(["fail", "gone"]), "failed");
  assert.equal(push.personOutcome([]), "failed");
});

// ---------- fake push service ----------
function fakeService() {
  const seen = [];
  let redirectHits = 0;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const route = req.url.split("/")[1];
      if (route === "target") { redirectHits++; res.writeHead(201).end(); return; }
      seen.push({ route, headers: req.headers, body: new Uint8Array(Buffer.concat(chunks)) });
      if (route === "hang") return;                                   // never answers
      if (route === "302") { res.writeHead(302, { location: `http://127.0.0.1:${server.address().port}/target` }).end(); return; }
      if (route === "big") { res.writeHead(201); const t = setInterval(() => res.write("x".repeat(65536)), 5); res.on("close", () => clearInterval(t)); return; }
      res.writeHead(Number(route)).end("a body the sender must not read");
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({
    // the library only signs for https:// endpoints, so devices point at https://push.test/… and svc.fetch maps that
    // to this local server (the redirect's Location stays a plain local URL: following it would show up as a hit)
    url: (r) => `https://push.test/${r}`, seen, redirects: () => redirectHits,
    fetch: (u, init) => fetch(u.replace("https://push.test", `http://127.0.0.1:${server.address().port}`), init),
    close: () => { server.closeAllConnections(); server.close(); },
  })));
}
function fakeDb(answers) {
  const calls = [];
  return { calls, rpc: async (fn, args) => { calls.push({ fn, args }); const a = answers[fn]; return typeof a === "function" ? a(args) : a ?? { data: null, error: null }; } };
}
const cronReq = (headers = { "x-jc-cron": "a".repeat(48) }, method = "POST") => new Request("http://local/jc-push-send", { method, headers });

test("handler: answers 201/404/410/413/429/500/302/hang/big are classified, the 302 is never followed, headers as agreed", async () => {
  const svc = await fakeService();
  const vapid = await vapidPair();
  const routes = ["201", "404", "410", "413", "429", "500", "302", "hang", "big"];
  const people = [];
  for (const [i, r] of routes.entries()) {
    const d = await devicePair();
    people.push({ items: [{ id: 100 + i, kind: "test", ref: "", n: 1 }],
                  devices: [{ id: `00000000-0000-4000-8000-0000000000${10 + i}`, endpoint: svc.url(r), p256dh: d.p256dh, auth: d.auth, lang: "en" }],
                  _dev: d });
  }
  const db = fakeDb({
    jc_cron_nonce_use: { data: true, error: null },
    jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey }, error: null },
    jc_push_claim: { data: people.map(({ _dev, ...p }) => p), error: null },
    jc_push_done: (a) => ({ data: { ok: true }, error: null }),
  });
  const started = Date.now();
  const res = await push.handle(cronReq(), { db, lib, fetch: svc.fetch, timeoutMs: 400 });
  assert.ok(Date.now() - started < 5000, "a hang or an endless body does not hold the run");
  svc.close();
  const done = db.calls.find((c) => c.fn === "jc_push_done").args.p_results;
  const byId = Object.fromEntries(done.devices.map((d) => [d.id, d]));
  const want = ["ok", "gone", "gone", "too_large", "transient", "transient", "fail", "transient", "ok"];
  routes.forEach((r, i) => assert.equal(byId[`00000000-0000-4000-8000-0000000000${10 + i}`].result, want[i], `route ${r}`));
  assert.equal(byId["00000000-0000-4000-8000-000000000016"].status, 302);
  assert.equal(svc.redirects(), 0, "the redirect target received a request");
  const outcome = Object.fromEntries(done.rows.map((r) => [r.id, r.outcome]));
  assert.deepEqual(routes.map((_, i) => outcome[100 + i]), ["sent", "failed", "failed", "too_large", "retry", "retry", "failed", "retry", "sent"]);
  // sends run in parallel: the first error is whichever non-ok, non-gone answer came back first
  assert.ok(["http 413", "http 429", "http 500", "redirect 302", "timeout"].includes(done.error), done.error);
  assert.equal(res.status, 500);
  for (const s of svc.seen) {
    assert.ok(Number(s.headers.ttl) > 0 && Number(s.headers.ttl) <= 43200, "TTL ≤ 12 h");
    assert.equal(s.headers.urgency, "normal");
    assert.equal(s.headers["content-encoding"], "aes128gcm");
    assert.match(s.headers.authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  }
  // the 201 device decrypts to the agreed payload
  const first = svc.seen.find((s) => s.route === "201");
  const plain = await decrypt(first.body, people[0]._dev);
  assert.deepEqual(JSON.parse(plain.text), { title: "Commons", body: "Test notification: it works.", url: "/home/", tag: "test" });
});

// ---------- row 6: gate + early failures ----------
test("gate: no / malformed nonce or GET → 403 with no database call; a refused nonce → 403 and nothing claimed", async () => {
  for (const req of [cronReq({}), cronReq({ "x-jc-cron": "nope" }), cronReq({ "x-jc-cron": "A".repeat(48) }),
                     cronReq({ "x-jc-cron": "a".repeat(49) }), cronReq(undefined, "GET")]) {
    const db = fakeDb({});
    const res = await push.handle(req, { db, lib, fetch });
    assert.equal(res.status, 403);
    assert.equal(db.calls.length, 0);
  }
  const db = fakeDb({ jc_cron_nonce_use: { data: false, error: null } });
  assert.equal((await push.handle(cronReq(), { db, lib, fetch })).status, 403);
  assert.deepEqual(db.calls.map((c) => c.fn), ["jc_cron_nonce_use"]);
  assert.deepEqual(db.calls[0].args, { p_nonce: "a".repeat(48), p_job: "push_send" });
  const dbErr = fakeDb({ jc_cron_nonce_use: { data: null, error: { message: "boom" } } });
  assert.equal((await push.handle(cronReq(), { db: dbErr, lib, fetch })).status, 500);
  assert.deepEqual(dbErr.calls.map((c) => c.fn), ["jc_cron_nonce_use"]);
});

test("early failures still end in jc_push_done with the first error", async () => {
  const base = { jc_cron_nonce_use: { data: true, error: null }, jc_push_done: { data: {}, error: null } };
  // keys missing: nothing claimed
  let db = fakeDb({ ...base, jc_push_vapid: { data: { public_key: null, private_key: null }, error: null } });
  let res = await push.handle(cronReq(), { db, lib, fetch });
  assert.deepEqual(db.calls.map((c) => c.fn), ["jc_cron_nonce_use", "jc_push_vapid", "jc_push_done"]);
  assert.deepEqual(db.calls[2].args.p_results, { rows: [], devices: [], error: "VAPID_KEY_MISSING" });
  assert.equal(res.status, 500);
  // claim fails
  const vapid = await vapidPair();
  const keys = { jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey }, error: null } };
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: null, error: { message: "deadlock" } } });
  await push.handle(cronReq(), { db, lib, fetch });
  assert.equal(db.calls.at(-1).fn, "jc_push_done");
  assert.equal(db.calls.at(-1).args.p_results.error, "claim: deadlock");
  // the library throws: the device is not held against, the row is retried, the error is logged
  const person = { items: [{ id: 7, kind: "test", ref: "", n: 1 }],
                   devices: [{ id: "00000000-0000-4000-8000-000000000001", endpoint: "https://fcm.googleapis.com/x", p256dh: "x", auth: "y", lang: "en" }] };
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [person], error: null } });
  const broken = { ...lib, encryptNotification: async () => { throw new Error("bad point"); } };
  let fetched = 0;
  await push.handle(cronReq(), { db, lib: broken, fetch: async () => { fetched++; return new Response(null, { status: 201 }); } });
  const r = db.calls.at(-1).args.p_results;
  assert.equal(fetched, 0);
  assert.equal(r.error, "build: bad point");
  assert.deepEqual(r.rows, [{ id: 7, outcome: "retry" }]);
  assert.deepEqual(r.devices, [{ id: "00000000-0000-4000-8000-000000000001", result: "transient", status: null }]);
  // signing fails for an origin (a bad key): every device of that origin is handled, no unhandled rejection escapes
  const two = { items: [{ id: 8, kind: "test", ref: "", n: 1 }], devices: [
    { id: "00000000-0000-4000-8000-000000000002", endpoint: "https://fcm.googleapis.com/a", p256dh: "x", auth: "y", lang: "en" },
    { id: "00000000-0000-4000-8000-000000000003", endpoint: "https://fcm.googleapis.com/b", p256dh: "x", auth: "y", lang: "en" }] };
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [two], error: null } });
  const badSign = { ...lib, vapidHeaders: async () => { throw new Error("bad key"); } };
  await push.handle(cronReq(), { db, lib: badSign, fetch: async () => new Response(null, { status: 201 }) });
  assert.equal(db.calls.at(-1).args.p_results.error, "build: bad key");
  assert.deepEqual(db.calls.at(-1).args.p_results.devices.map((d) => d.result), ["transient", "transient"]);
  // past the time budget: people are released, not sent
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [person], error: null } });
  let t = 0;
  await push.handle(cronReq(), { db, lib, fetch, now: () => (t += 100000), budgetMs: 90000 });
  assert.deepEqual(db.calls.at(-1).args.p_results.rows, [{ id: 7, outcome: "release" }]);
  // done itself fails → 500 naming it
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [], error: null }, jc_push_done: { data: null, error: { message: "x" } } });
  res = await push.handle(cronReq(), { db, lib, fetch });
  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, "done: x");
});

// ---------- row 5: RFC 8291 vector, round trip, VAPID ----------
test("RFC 8291 §5: the library produces the published message byte for byte", async (t) => {
  const A = {
    asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    uaPublic: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    salt: "DGv6ra1nlYgDCS1FRnbzlw", auth: "BTBZMqHH6r4Tts7J_aSIgg",
    plaintext: "When I grow up, I want to be a watermelon",
    result: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
  };
  const pub = unb64u(A.asPublic);
  const jwk = { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: A.asPrivate };
  const privateKey = await subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  const publicKey = await subtle.importKey("raw", pub, { name: "ECDH", namedCurve: "P-256" }, true, []);
  t.mock.method(globalThis.crypto, "getRandomValues", (a) => { a.set(unb64u(A.salt)); return a; });
  t.mock.method(globalThis.crypto.subtle, "generateKey", async () => ({ privateKey, publicKey }));
  const out = await lib.encryptNotification({ keys: { p256dh: A.uaPublic, auth: A.auth } }, new TextEncoder().encode(A.plaintext), { pad: false });
  assert.equal(b64u(out), A.result);
});

test("round trip: a padded push built the way the function builds it decrypts to the exact payload", async () => {
  const vapid = await vapidPair();
  const d = await devicePair();
  const payload = push.buildPayload([{ id: 1, kind: "event_open", ref: UUID, n: 1, title_en: "Haq al Laila", title_ar: "حق الليلة" }], "ar");
  const req = await push.buildRequest(lib, { id: "x", endpoint: "https://web.push.apple.com/abc", p256dh: d.p256dh, auth: d.auth, lang: "ar" }, payload, vapid);
  const plain = await decrypt(req.body, d);
  assert.deepEqual(JSON.parse(plain.text), payload);
  assert.equal(plain.recordSize, 4096);
  assert.ok(plain.total <= 4096, `whole message ${plain.total} bytes fits the 4096 every push service must accept`);
  // padded: a short and a long title give the same size on the wire
  const other = await push.buildRequest(lib, { id: "x", endpoint: "https://web.push.apple.com/abc", p256dh: d.p256dh, auth: d.auth, lang: "en" },
                                        push.buildPayload([{ id: 1, kind: "test", ref: "", n: 1 }], "en"), vapid);
  assert.equal(other.body.length, req.body.length);
});

test("VAPID: the token verifies with the public key, audience = push service origin, expires within 24 h, one per origin", async () => {
  const vapid = await vapidPair();
  const d = await devicePair();
  const cache = new Map();
  let signed = 0;
  const counting = { ...lib, vapidHeaders: (...a) => { signed++; return lib.vapidHeaders(...a); } };
  const dev = (e) => ({ id: "x", endpoint: e, p256dh: d.p256dh, auth: d.auth, lang: "en" });
  const p = push.buildPayload([{ id: 1, kind: "test", ref: "", n: 1 }], "en");
  const r1 = await push.buildRequest(counting, dev("https://fcm.googleapis.com/fcm/send/a"), p, vapid, cache);
  await push.buildRequest(counting, dev("https://fcm.googleapis.com/fcm/send/b"), p, vapid, cache);
  await push.buildRequest(counting, dev("https://web.push.apple.com/c"), p, vapid, cache);
  assert.equal(signed, 2, "one signature per push-service origin");
  const [, jwt, k] = r1.headers.authorization.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, vapid.publicKey);
  const [h, c, s] = jwt.split(".");
  assert.ok(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, vapid.verifyKey, unb64u(s), new TextEncoder().encode(`${h}.${c}`)));
  const claims = JSON.parse(Buffer.from(c, "base64url"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.sub, "https://commons.ae");
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp <= Date.now() / 1000 + 24 * 3600);
});

test("the library tested is the version the function imports", () => {
  const index = readFileSync(new URL("../../supabase/commons/functions/jc-push-send/index.ts", import.meta.url), "utf8");
  const pinned = index.match(/npm:@block65\/webcrypto-web-push@([\d.]+)"/)[1];
  const installed = JSON.parse(readFileSync(new URL("./node_modules/@block65/webcrypto-web-push/package.json", import.meta.url), "utf8")).version;
  const declared = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).dependencies["@block65/webcrypto-web-push"];
  assert.equal(pinned, "2.0.0");
  assert.equal(installed, pinned);
  assert.equal(declared, pinned);
});
