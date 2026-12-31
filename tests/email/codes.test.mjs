// The email with the 6-digit code, and how it is sent (docs/plans/DIG-b3-contract.md rows 1 to 4, 6, 7, 10, 11, 17). Resend and the
// database are pretend ones; every address and code is made up. Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handle, refusal, API, TRIES, LAST_START_MS } from "../../supabase/commons/functions/jc-email-send/codes.ts";
import { codeEmail } from "../../supabase/commons/functions/jc-email-send/code-email.ts";
import { watched } from "./watch.mjs";

const KEY = "re_" + "an_invented_key", NONCE = "ab".repeat(24);
const ANA = { id: "11111111-1111-4111-8111-111111111111", address: "ana@home.test", code: "048213", lang: "en" };
const BOB = { id: "22222222-2222-4222-8222-222222222222", address: "bob+1@home.test", code: "771906", lang: "ar" };
const answer = (status, body = {}, headers = {}) => () => new Response(JSON.stringify(body), { status, headers });
const no = (status, name, message = "") => answer(status, { statusCode: status, name, message });
const FREE = no(404, "not_found", "Suppression not found"), SENT = answer(200, { id: "56761188-7520-42d8-8898-ff6fc54ce618" });
const LOST = () => { throw new TypeError("lost " + ANA.address); };

/* wishes: what the database hands out, once each. look / send: Resend's answers in turn, the last one again and again */
async function go({ wishes = [ANA], look = [FREE], send = [SENT], db = {}, headers = { "x-jc-cron": NONCE }, method = "POST", now, key = KEY } = {}) {
  const queue = [...wishes], web = [], waits = [], turn = { look: 0, send: 0 }, order = [];
  const w = watched((fn, args) => {
    order.push(fn);
    if (db[fn]) return db[fn](args);
    return Promise.resolve({ error: null, data: { jc_cron_nonce_use: true, jc_digest_key: key, jc_digest_code_done: true, jc_digest_refused: null, jc_digest_code_take: fn === "jc_digest_code_take" ? queue.shift() ?? null : null }[fn] });
  });
  const fetch = async (url, init) => {
    const what = url === API + "/emails" ? "send" : "look", list = what === "send" ? send : look;
    order.push(what);
    web.push({ what, url, method: init.method ?? "GET", headers: new Headers(init.headers), body: init.body, redirect: init.redirect, timed: init.signal instanceof AbortSignal });
    return list[Math.min(turn[what]++, list.length - 1)]();
  };
  const { res, said } = await w.run((log) => handle(new Request("https://x.test/functions/v1/jc-email-send", { method, headers }), { db: w.db, fetch, now, log, wait: async (ms) => { waits.push(ms); } }));
  const text = await res.text(), sends = web.filter((x) => x.what === "send"), looks = web.filter((x) => x.what === "look");
  // row 4, in every case here: no code, address, key or number in a log, the answer, a web address other than the look-up's, or a header other than the key's
  for (const s of [ANA.code, BOB.code, "home.test", KEY, NONCE]) assert.ok(!(said.join("\n") + text).includes(s), "said: " + s);
  for (const x of web) {
    assert.ok(!x.url.includes(KEY) && ![ANA, BOB].some((p) => x.url.includes(p.code)));
    assert.deepEqual([x.headers.get("authorization"), x.redirect, x.timed], ["Bearer " + KEY, "manual", true]);
    for (const [k, v] of x.headers) if (k !== "authorization") assert.doesNotMatch(v, /home\.test|048213|771906|invented/);
  }
  // row 7, in every case here: two kinds of call and no other, so nothing is ever unblocked
  assert.ok(web.every((x) => (x.what === "send" && x.method === "POST") || (x.method === "GET" && x.url.startsWith(API + "/suppressions/"))), JSON.stringify(web.map((x) => [x.method, x.url])));
  // what goes to the database carries no code, address or key back
  assert.doesNotMatch(JSON.stringify(w.calls), /home\.test|048213|771906|invented/);
  return { status: res.status, answer: JSON.parse(text), said, calls: w.calls, sends, looks, waits, order,
    done: w.calls.filter(([fn]) => fn === "jc_digest_code_done").map(([, a]) => a), refused: w.calls.filter(([fn]) => fn === "jc_digest_refused").map(([, a]) => a.p_why) };
}
const done = (p_result, p_today = null, w = ANA) => ({ p_id: w.id, p_result, p_today });

test("row 1: each code goes to the address that came with it, in that person's language, once", async () => {
  const r = await go({ wishes: [ANA, BOB] });
  assert.deepEqual([r.status, r.answer, r.said], [200, { done: { sent: 2 } }, []]);
  assert.deepEqual(r.sends.map((x) => JSON.parse(x.body)), [codeEmail(ANA.address, ANA.code, "en"), codeEmail(BOB.address, BOB.code, "ar")]);
  for (const [i, mine, other] of [[0, ANA, BOB], [1, BOB, ANA]]) {
    const b = r.sends[i].body;
    assert.deepEqual([JSON.parse(b).to, b.includes(mine.code), b.includes(other.code), b.includes(other.address)], [[mine.address], true, false, false]);
  }
  assert.deepEqual(r.looks.map((x) => x.url), [API + "/suppressions/ana%40home.test", API + "/suppressions/bob%2B1%40home.test"]);
  assert.deepEqual(r.order.slice(2), ["jc_digest_code_take", "look", "send", "jc_digest_code_done", "jc_digest_code_take", "look", "send", "jc_digest_code_done", "jc_digest_code_take"]);
  assert.deepEqual(r.done, [done("sent"), done("sent", null, BOB)]);
});

test("row 2: two starts side by side make one send: only a wish that was handed out is sent", async () => {
  const wishes = [ANA], sends = [];                              // the database hands each wish out once (s92)
  const db = { rpc: async (fn) => ({ error: null, data: fn === "jc_digest_code_take" ? wishes.shift() ?? null : fn === "jc_digest_key" ? KEY : true }) };
  const fetch = async (url, init) => { if (init.method === "POST") sends.push(init.body); return url.endsWith("/emails") ? SENT() : FREE(); };
  const start = async () => (await handle(new Request("https://x.test/", { method: "POST", headers: { "x-jc-cron": NONCE } }), { db, fetch })).json();
  const both = await Promise.all([start(), start()]);
  assert.deepEqual([sends.length, both], [1, [{ done: { sent: 1 } }, { done: {} }]]);
});

test("row 3: a lost reply, a fault at Resend, 'same key in progress' or 'slower': the same email with the same key, 3 tries at most", async () => {
  const BUSY = no(409, "concurrent_idempotent_requests"), SLOW = no(429, "rate_limit_exceeded");
  for (const [name, bad] of Object.entries({ lost: LOST, 500: no(500, "internal_server_error"), 503: no(503, "service_unavailable"), "no JSON": () => new Response("<html>", { status: 502 }), busy: BUSY, slow: SLOW })) {
    for (const [send, times, end] of [[[bad, SENT], 2, "sent"], [[bad, bad, SENT], 3, "sent"], [[bad], TRIES, "failed"]]) {
      const r = await go({ send });
      assert.deepEqual([r.sends.length, r.done, r.status], [times, [done(end)], 200], name);
      assert.deepEqual([new Set(r.sends.map((x) => x.body)).size, [...new Set(r.sends.map((x) => x.headers.get("idempotency-key")))]], [1, ["code-" + ANA.id]], name);
      assert.deepEqual(r.waits, [1000, 2000].slice(0, times - 1));
    }
  }
  // Resend says how long to wait; never longer than 10 seconds
  assert.deepEqual((await go({ send: [answer(429, { name: "rate_limit_exceeded" }, { "retry-after": "4" }), answer(429, { name: "rate_limit_exceeded" }, { "retry-after": "3600" }), SENT] })).waits, [4000, 10000]);
  // an answer that won't change isn't asked for again
  for (const bad of [no(422, "validation_error"), no(409, "invalid_idempotent_request"), no(403, "validation_error"), no(429, "daily_quota_exceeded"), no(429, "monthly_quota_exceeded")]) assert.equal((await go({ send: [bad] })).sends.length, 1);
});

test("row 3: stopped at any step, nobody sends that code again", async () => {
  // the wish is handed out once; what a dead function leaves behind is the database's to end (s92). Here: no step repeats a take or a send
  const error = () => Promise.resolve({ data: null, error: { message: "secretly " + ANA.address } }), thrown = () => { throw new Error("secretly " + ANA.code); };
  for (const bad of [error, thrown]) {
    const atDone = await go({ db: { jc_digest_code_done: bad } });
    assert.deepEqual([atDone.sends.length, atDone.done.length, atDone.said], [1, 2, ["jc-email-send: a result could not be recorded"]]);
    const atTake = await go({ db: { jc_digest_code_take: bad } });
    assert.deepEqual([atTake.sends.length, atTake.status, atTake.said], [0, 500, ["jc-email-send: no wish could be taken"]]);
    const atKey = await go({ db: { jc_digest_key: bad } });
    assert.deepEqual([atKey.sends.length, atKey.calls.length, atKey.status, atKey.said], [0, 2, 500, ["jc-email-send: the key could not be read"]]);
  }
  // reporting works the second time: said once more, not sent once more
  let n = 0;
  const r = await go({ db: { jc_digest_code_done: () => (n++ ? Promise.resolve({ data: true, error: null }) : error()) } });
  assert.deepEqual([r.sends.length, r.done, r.said], [1, [done("sent"), done("sent")], []]);
  // a wish that can't be made into an email ends as failed, and the next one still goes
  const odd = await go({ wishes: [{ ...ANA, code: "12" }, BOB] });
  assert.deepEqual([odd.done, odd.sends.length, odd.said], [[done("failed"), done("sent", null, BOB)], 1, ["jc-email-send: a code was not sent"]]);
  // late in the run no new wish is taken
  let t = 0;
  const late = await go({ wishes: [ANA, BOB], now: () => (t += LAST_START_MS - 1) });
  assert.deepEqual(late.done, [done("sent")]);
});

test("row 6: Resend's own count comes back with each result; a full day, a full month and 'too many requests' are three things", async () => {
  const counted = (n, status = 200, body = {}) => answer(status, body, { "x-resend-daily-quota": n });
  for (const [n, want] of [["69", 69], ["0", 0], ["", null], ["many", null], ["-1", null], ["1.5", null]]) assert.deepEqual((await go({ send: [counted(n)] })).done, [done("sent", want)], n);
  assert.deepEqual((await go()).done, [done("sent", null)], "no count");
  assert.deepEqual((await go({ send: [counted("100", 429, { name: "daily_quota_exceeded" })] })).done, [done("full", 100)]);
  assert.deepEqual((await go({ send: [no(429, "monthly_quota_exceeded")] })).done, [done("failed")]);
  assert.deepEqual((await go({ send: [no(429, "rate_limit_exceeded")] })).done, [done("failed")]);
  assert.deepEqual((await go({ send: [counted("71", 500)] })).done, [done("failed", 71)]);
});

test("row 7: a blocked address gets nothing; without an answer nobody does", async () => {
  const blocked = await go({ look: [answer(200, { object: "suppression", email: ANA.address, origin: "bounce" }), FREE], wishes: [ANA, BOB] });
  assert.deepEqual([blocked.sends.map((x) => JSON.parse(x.body).to[0]), blocked.done, blocked.refused], [[BOB.address], [done("blocked"), done("sent", null, BOB)], []]);
  for (const [bad, looks] of [[LOST, 3], [no(500, "internal_server_error"), 3], [no(429, "rate_limit_exceeded"), 3], [no(422, "validation_error"), 1], [() => new Response(null, { status: 204 }), 1], [answer(302, {}, { location: "https://else.test/" }), 1]]) {
    const r = await go({ look: [bad] });
    assert.deepEqual([r.sends.length, r.looks.length, r.done], [0, looks, [done("failed")]]);
  }
  assert.equal((await go({ look: [LOST, no(503, ""), FREE] })).sends.length, 1, "the third look answers");
  // Resend itself says that the address is wrong
  for (const status of [400, 422]) assert.deepEqual((await go({ send: [no(status, "validation_error", "Invalid `to` field. The email address needs to follow the `email@example.com` format.")] })).done, [done("blocked")]);
});

test("row 10: when Resend refuses us it is said why, and no further code goes; any other error is that one person's", async () => {
  const REFUSALS = [
    [400, "validation_error", "API key is invalid", "key"], [401, "missing_api_key", "Missing API key in the authorization header", "key"], [401, "restricted_api_key", "This API key is restricted to only send emails", "key"], [401, "", "", "key"],
    [403, "restricted_api_key", "", "key"], [403, "invalid_permission", "", "key"], [403, "suspended_api_key", "This API key is suspended", "closed"],
    [403, "validation_error", "Your team has 1200 contacts, above your plan's limit", "limit"], [403, "validation_error", "You have reached your contacts quota.", "limit"], [403, "validation_error", "The news.commons.ae domain is not verified. Please, add and verify your domain", "domain"],
    [403, "validation_error", "You can only send testing emails to your own email address (x@home.test)", "domain"], [403, "something_new", "", "unknown"], [403, "something_new", "no words we know", "unknown"],
  ];
  for (const [status, name, message, why] of REFUSALS) for (const at of ["look", "send"]) {
    const r = await go({ wishes: [ANA, BOB], [at]: [no(status, name, message)] });
    assert.deepEqual([r.refused, r.done, r.sends.length, r.answer], [[why], [done("refused")], at === "send" ? 1 : 0, { done: { refused: 1 } }], `${status} ${name} ${at}`);
    assert.ok(r.order.indexOf("jc_digest_refused") < r.order.indexOf("jc_digest_code_done"), "the hold comes first");
  }
  const OTHERS = [[400, "validation_error", ""], [400, "invalid_idempotency_key", ""], [404, "not_found", ""], [405, "method_not_allowed", ""], [409, "invalid_idempotent_request", ""], [422, "missing_required_field", ""], [422, "invalid_from_address", ""], [422, "invalid_parameter", ""],
    [429, "daily_quota_exceeded", ""], [429, "monthly_quota_exceeded", ""], [429, "rate_limit_exceeded", ""], [500, "internal_server_error", ""], [503, "service_unavailable", ""]];
  for (const [status, name, message] of OTHERS) {
    assert.equal(refusal({ status, name, message }), null, name);
    const r = await go({ wishes: [ANA, BOB], send: [no(status, name, message)] });
    assert.deepEqual([r.refused, r.done.length], [[], 2], name);
  }
  // a 403 that isn't Resend's (a page from something in between): that one person's failure, with an alarm, and nobody is held
  for (const page of [() => new Response("<html>domain blocked</html>", { status: 403 }), () => new Response(null, { status: 403 }), answer(403, { message: "Your domain is blocked" }), answer(403, "no"), answer(403, null)]) for (const at of ["look", "send"]) {
    const r = await go({ wishes: [ANA, BOB], [at]: [page] });
    assert.deepEqual([r.refused, r.done], [[], [done("failed"), done("failed", null, BOB)]], at);
  }
  // the refusal can't be written: tried twice, said, reported as failed so that an alarm is, and still no further code
  const r = await go({ wishes: [ANA, BOB], send: [no(401, "")], db: { jc_digest_refused: () => { throw new Error("secretly " + KEY); } } });
  assert.deepEqual([r.refused.length, r.done, r.said], [2, [done("failed")], ["jc-email-send: a refusal could not be recorded"]]);
});

test("row 17: without the single-use number nothing is touched; an old or used one stops at the gate; without a key nothing is taken", async () => {
  for (const o of [{ headers: {} }, { headers: { "x-jc-cron": "" } }, { headers: { "x-jc-cron": NONCE.slice(2) } }, { headers: { "x-jc-cron": NONCE.toUpperCase() } }, { method: "GET" }]) {
    const r = await go(o);
    assert.deepEqual([r.status, r.order], [403, []]);
  }
  for (const data of [false, null, "true"]) {                                                                          // old, used, never made: the database says no
    const r = await go({ db: { jc_cron_nonce_use: () => Promise.resolve({ data, error: null }) } });
    assert.deepEqual([r.status, r.calls], [403, [["jc_cron_nonce_use", { p_nonce: NONCE, p_job: "email_send" }]]]);
  }
  const away = await go({ db: { jc_cron_nonce_use: () => { throw new Error("secretly"); } } });
  assert.deepEqual([away.status, away.order], [500, ["jc_cron_nonce_use"]]);
  for (const key of [null, undefined, "", " \n"]) {
    const r = await go({ db: { jc_digest_key: () => Promise.resolve({ data: key, error: null }) } });
    assert.deepEqual([r.status, r.order, r.answer], [200, ["jc_cron_nonce_use", "jc_digest_key"], { done: {} }]);
  }
  assert.equal((await go({ key: KEY + "\n" })).sends.length, 1, "pasted with a line end");
});

// ---------- row 11: the words ----------
const TEXT = {
  en: ["Your code for the Commons email", `Commons

Use this code to turn on the email from Commons. Type it on the screen where you asked for it.

048213

It works for 24 hours, once.
If you didn't ask for this, ignore this email.

Reply to this email to reach a person.
Commons · Jubail Island, Abu Dhabi · hello@commons.ae
`],
  ar: ["رمزك لبريد كومنز", `كومنز

استخدم هذا الرمز لتفعيل بريد كومنز. اكتبه في الشاشة التي طلبته منها.

048213

يعمل لمدة 24 ساعة، ولمرة واحدة.
إن لم تطلب هذا الرمز، فتجاهل هذه الرسالة.

رُدّ على هذه الرسالة للتواصل مع شخص حقيقي.
كومنز · جزيرة الجبيل، أبوظبي · hello@commons.ae
`],
};
test("row 11: the code email, exact, in both languages; the code is not in the subject", () => {
  for (const [lang, [subject, text]] of Object.entries(TEXT)) {
    const e = codeEmail(ANA.address, ANA.code, lang);
    assert.deepEqual({ ...e, html: "" }, { from: "Commons <digest@news.commons.ae>", to: [ANA.address], reply_to: "hello@commons.ae", subject, html: "", text, tags: [{ name: "kind", value: "code" }] });
    // the picture version says the same words, in the same order, and nothing more
    const words = e.html.replace(/<!--.*?-->|<head>.*?<\/head>/gs, "").replace(/<img[^>]*alt="([^"]*)"[^>]*>/g, " $1 ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const head = { en: "Your code", ar: "رمزك" }[lang];
    assert.equal(words, text.replace(/\s+/g, " ").trim().replace(/^(\S+) /, `$1 ${head} `));
    assert.match(e.html, new RegExp(`<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">`));
    assert.match(e.html, /<td class="card ink" dir="ltr"[^>]*>048213<\/td>/);
    assert.doesNotMatch(e.html, /<a |<script|href=|home\.test/);                                                   // no link, so none of the reader's either
    assert.deepEqual([...e.html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]), ["ring", lang === "ar" ? "wordmark-ar" : "wordmark-en"].map((f) => `https://commons.ae/assets/email/${f}.png`));
  }
  for (const bad of [["12345", "en"], ["1234567", "en"], ["<b>123", "en"], ["048213", "fr"], ["048213", "constructor"]]) assert.throws(() => codeEmail(ANA.address, ...bad), (e) => !e.message.includes(bad[0]));
});

test("row 11: it looks like the digest: every colour in it is one of the digest's", () => {
  const src = (f) => readFileSync(new URL("../../supabase/commons/functions/jc-email-send/" + f, import.meta.url), "utf8");
  const colours = (f) => new Set(src(f).match(/#[0-9A-F]{6}\b/g)), digest = colours("digest.ts");
  assert.deepEqual([...colours("code-email.ts")].filter((c) => !digest.has(c)), []);
});

test("row 17: the function holds no key, takes the exact library version, and imports nothing else", () => {
  const src = (f) => readFileSync(new URL("../../supabase/commons/functions/jc-email-send/" + f, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  const from = (f) => [...src(f).matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([from("index.ts"), from("codes.ts"), from("code-email.ts"), from("resend.ts"), from("contacts.ts"), from("run.ts")], [["npm:@supabase/supabase-js@2.121.0", "./codes.ts", "./contacts.ts", "./run.ts"], ["./code-email.ts", "./digest.ts", "./resend.ts", "./resend.ts"], ["./digest.ts"], [], ["./resend.ts", "./resend.ts"], ["./contacts.ts", "./digest.ts", "./resend.ts"]]);
  assert.ok(src("index.ts").includes("(deps, key, start) => work(deps, key, start, run)"), "the morning's run is called");
  for (const f of ["index.ts", "codes.ts", "code-email.ts", "resend.ts", "contacts.ts", "run.ts"]) assert.doesNotMatch(src(f), /re_[A-Za-z0-9]{8}|console\.(log|info|warn)/);
});
