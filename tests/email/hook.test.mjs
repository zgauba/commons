// What Resend tells Commons (docs/plans/DIG-b2-contract.md rows 6, 7, 9, 12). Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { handle, read, signed, keyOf, BODY_MAX } from "../../supabase/commons/functions/jc-email-hook/hook.ts";
import { FROM } from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { codeEmail } from "../../supabase/commons/functions/jc-email-send/code-email.ts";
import { watched } from "./watch.mjs";

const key = (word) => "whsec_" + Buffer.from(word).toString("base64");             // made here, so no secret stands in the repo
const KEY = key("an invented key for the tests"), OTHER = key("another invented key"), NOW = Date.parse("2026-12-30T08:00:00Z"), T = NOW / 1000;
const sign = (body, { id = "msg_1", time = T, secret = KEY } = {}) =>
  "v1," + createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${time}.`).update(body).digest("base64");
const ANA = "ana@home.test", MAIL_ID = "56761188-7520-42d8-8898-ff6fc54ce618", AT = "2026-12-30T07:59:58.126Z";

// ---- the shapes in Resend's documentation (resend.com/docs/webhooks), read 2026-12-30 ----
const contact = (more = {}, top = {}) => ({ type: "contact.updated", created_at: AT, data: { id: "e169aa45-1ecf-4183-9955-b1499d5701d3", audience_id: "78261eea-8f8b-4381-83c6-79fa7120f1cf",
  segment_ids: ["78261eea-8f8b-4381-83c6-79fa7120f1cf"], created_at: "2026-11-01T10:00:00.000Z", updated_at: "2026-12-30T07:00:00.000Z", email: ANA, first_name: "", last_name: "", unsubscribed: true, ...more }, ...top });
const mail = (type, more = {}, top = {}) => ({ type, created_at: AT, data: { broadcast_id: "8b146471-e88e-4322-86af-016cd36fd216", created_at: "2026-12-30T04:00:00.000Z", email_id: MAIL_ID,
  message_id: "<111-222-333@email.example.com>", from: FROM, to: [ANA], subject: "Commons: 2 things today", ...more }, ...top });
const BOUNCE = { bounce: { message: "The recipient's address is on the suppression list.", subType: "Suppressed", type: "Permanent", diagnosticCode: ["smtp; 550 5.5.0"] } };
const bounced = (more, top) => mail("email.bounced", { ...BOUNCE, ...more }, top);
const suppressed = (more, top) => mail("email.suppressed", { suppressed: { message: "Resend has suppressed sending to this address.", type: "OnAccountSuppressionList" }, ...more }, top);
const complained = (more, top) => mail("email.complained", more, top);

const CODE = { broadcast_id: undefined, subject: "Your code for the Commons email", tags: Object.fromEntries(codeEmail(ANA, "123456", "en").tags.map((t) => [t.name, t.value])) };

const said = (what, id = MAIL_ID) => ["jc_digest_mail", { p_id: id, p_address: ANA, p_what: what, p_at: AT }];
const SECRET = ["jc_digest_hook_secret"], failed = (at) => ["jc_digest_hook_failed", { p_at: at }];

/* a database that knows the secret and records everything, unless `db` says otherwise */
async function hear(message, { db = {}, headers = {}, method = "POST", now = NOW, secret = KEY } = {}) {
  const text = typeof message === "string" ? message : JSON.stringify(message);
  const w = watched((fn, args) => Promise.resolve(db[fn] ? db[fn](args) : { error: null, data: { jc_digest_hook_secret: secret, jc_digest_mail: { changed: true, counted: true }, jc_digest_hook_failed: false }[fn] }));
  const all = { "svix-id": "msg_1", "svix-timestamp": String(T), "svix-signature": sign(text), ...headers };
  const h = new Headers(Object.entries(all).filter(([, v]) => v !== null));
  const { res, said: logged } = await w.run((log) => handle(new Request("https://x.test/functions/v1/jc-email-hook", { method, headers: h, body: method === "GET" ? undefined : text }), { db: w.db, now: () => now, log }));
  const answer = await res.text();
  // row 9, 5: never an address, an id or a database's words, in any case
  assert.doesNotMatch(logged.join() + answer, /home\.test|56761188|secretly|whsec_/);
  return { status: res.status, calls: w.calls, logged };
}

test("row 6: Svix's own published example is accepted, and not with one letter changed", async () => {
  // docs.svix.com/receiving/verifying-payloads/how-manual. The key is public, cut in two so no scanner takes it for ours
  const args = ["msg_loFOjxBNrRLzqYUf", "1731705121", "v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=", keyOf("whsec_" + "plJ3nmyCDGBKInavdOK15jsl")];
  const bytes = (s) => new TextEncoder().encode(s), body = '{"event_type":"ping","data":{"success":true}}';
  assert.equal(await signed(bytes(body), ...args), true);
  assert.equal(await signed(bytes(body.replace("ping", "pong")), ...args), false);
});

test("row 6: what isn't Resend's changes nothing", async () => {
  const body = JSON.stringify(contact()), good = sign(body);
  const cases = {
    "no signature": { headers: { "svix-signature": null } }, "no id": { headers: { "svix-id": null } }, "no time": { headers: { "svix-timestamp": null } },
    "an empty signature": { headers: { "svix-signature": "" } }, "a wrong one": { headers: { "svix-signature": "v1," + Buffer.alloc(32).toString("base64") } },
    "not base64": { headers: { "svix-signature": "v1,%%%" } }, "another version": { headers: { "svix-signature": good.replace("v1,", "v1a,") } }, "without its version": { headers: { "svix-signature": good.slice(3) } },
    "another message's": { headers: { "svix-signature": sign(JSON.stringify(complained())) } }, "another id": { headers: { "svix-id": "msg_2" } },
    "another time": { headers: { "svix-timestamp": String(T - 1) } }, "a time that is no number": { headers: { "svix-timestamp": "now", "svix-signature": sign(body, { time: "now" }) } },
    "another secret": { headers: { "svix-signature": sign(body, { secret: OTHER }) } },
    "over 5 minutes old": { now: NOW + 301e3 }, "over 5 minutes ahead": { now: NOW - 301e3 },
  };
  for (const [name, o] of Object.entries(cases)) {
    const r = await hear(body, o);
    assert.equal(r.status, 401, name);
    assert.ok(r.calls.every(([fn]) => fn === SECRET[0]), name + ": " + JSON.stringify(r.calls));
  }
  const changed = await hear(body.replace(ANA, "bob@home.test"), { headers: { "svix-signature": good } });
  assert.deepEqual([changed.status, changed.calls], [401, [SECRET]]);
  // these are refused before the text is read or the secret asked for
  for (const name of ["no signature", "no id", "no time", "an empty signature", "another version", "without its version", "a time that is no number", "over 5 minutes old", "over 5 minutes ahead"]) {
    let read = 0;
    const w = watched(() => { throw new Error("asked"); }), o = cases[name];
    const h = new Headers(Object.entries({ "svix-id": "msg_1", "svix-timestamp": String(T), "svix-signature": good, ...o.headers }).filter(([, v]) => v !== null));
    const req = new Request("https://x.test/", { method: "POST", headers: h, duplex: "half", body: new ReadableStream({ pull(c) { read++; c.enqueue(new TextEncoder().encode(body)); c.close(); } }, { highWaterMark: 0 }) });
    const { res } = await w.run((log) => handle(req, { db: w.db, now: () => o.now ?? NOW, log }));
    assert.deepEqual([res.status, read, w.calls], [401, 0, []], name);
  }
  const long = JSON.stringify(contact({ first_name: "x".repeat(BODY_MAX) }));
  assert.deepEqual([(await hear(long)).status, (await hear(long)).calls], [413, []]);
  assert.deepEqual([(await hear(body, { method: "GET" })).status, (await hear(body, { method: "GET" })).calls], [405, []]);
});

test("row 6: with no usable secret nothing is accepted, and it is an error and an alarm: Resend sends it again", async () => {
  for (const secret of [null, undefined, "", "  ", "whsec_", "whsec_%%", KEY.slice(6), 5]) {
    const r = await hear(contact(), { db: { jc_digest_hook_secret: () => ({ data: secret, error: null }) } });
    assert.deepEqual([r.status, r.calls, r.logged], [500, [SECRET, failed(null)], ["jc-email-hook: the secret is missing or not usable"]], String(secret));
  }
  // reading it fails: the same, also when the alarm fails too
  const unread = "jc-email-hook: the secret could not be read", noAlarm = "jc-email-hook: the alarm could not be written";
  const fails = [() => ({ data: null, error: { message: "secretly " + ANA } }), () => { throw new Error("secretly " + ANA); }];
  for (const jc_digest_hook_secret of fails) for (const jc_digest_hook_failed of [undefined, ...fails]) {
    const r = await hear(contact(), { db: { jc_digest_hook_secret, jc_digest_hook_failed } });
    assert.deepEqual([r.status, r.calls, r.logged], [500, [SECRET, failed(null)], jc_digest_hook_failed ? [unread, noAlarm] : [unread]]);
  }
  assert.equal((await hear(contact(), { secret: ` ${KEY}\n` })).status, 200);      // pasted with a space or a line end
});

test("row 6: accepted alone, or among several, up to 5 minutes either way, over the untouched text", async () => {
  const body = JSON.stringify(contact(), null, 1).replace("{", "{ "), good = sign(body);
  for (const o of [{}, { headers: { "svix-signature": sign(body, { secret: OTHER }) + " " + good } }, { headers: { "svix-signature": good + " " + sign(body, { secret: OTHER }) } },
    { headers: { "svix-signature": "v1a,xx " + good } }, { now: NOW + 300e3 }, { now: NOW - 300e3 }]) {
    const r = await hear(body, o);
    assert.deepEqual([r.status, r.calls, r.logged], [200, [SECRET, said("unsubscribed", null)], []]);
  }
});

test("row 7: each message does its one thing, with its own date and the email's id", async () => {
  for (const [m, call] of [[contact(), said("unsubscribed", null)], [bounced(), said("bounced")], [suppressed(), said("bounced")], [complained(), said("reported")],
    // DIG-b3 rows 8 and 9: a code email that came back is counted apart by its mark; one reported as spam too
    [bounced(CODE), said("code_bounced")], [suppressed(CODE), said("code_bounced")], [complained(CODE), said("code_reported")],
    [complained({ from: "digest@news.commons.ae" }), said("reported")], [complained({ from: "Commons <Digest@News.Commons.ae> " }), said("reported")]]) {
    const r = await hear(m);
    assert.deepEqual([r.status, r.calls, r.logged], [200, [SECRET, call], []], m.type);
  }
  // Resend also writes dates this way
  for (const [at, want] of [["2026-12-30 07:59:58.126+00", AT], ["2026-12-30T11:59:58.126+0400", AT], ["2026-12-30T11:59:58.126+04:00", AT], ["2026-12-30T07:59:58Z", "2026-12-30T07:59:58.000Z"], ["2026-12-30 07:59:58.126719+00:00", AT]]) {
    assert.equal(read(JSON.stringify(contact({}, { created_at: at }))).at, want, at);
  }
});

test("DIG-b3 row 8: without the right mark, or on a digest, it counts as a digest's", async () => {
  assert.deepEqual(CODE.tags, { kind: "code" });
  for (const more of [{ tags: undefined }, { tags: null }, { tags: {} }, { tags: { kind: "digest" } }, { tags: { kind: ["code"] } }, { tags: { Kind: "code" } }, { tags: "code" }, { tags: ["code"] }, { tags: [{ name: "kind", value: "code" }] },
    { broadcast_id: "8b146471-e88e-4322-86af-016cd36fd216" }]) for (const [f, what] of [[bounced, "bounced"], [suppressed, "bounced"], [complained, "reported"]]) {
    const r = await hear(f({ ...CODE, ...more }));
    assert.deepEqual([r.status, r.calls], [200, [SECRET, said(what)]], JSON.stringify(more));
  }
  // the mark opens nothing by itself: another sender's, and a full mailbox, still change nothing
  for (const m of [bounced({ ...CODE, from: "Commons <hello@commons.ae>" }), complained({ ...CODE, from: "Commons <hello@commons.ae>" }), bounced({ ...CODE, bounce: { ...BOUNCE.bounce, type: "Temporary" } })]) assert.deepEqual((await hear(m)).calls, [SECRET]);
});

test("row 7: these change nothing", async () => {
  const temporary = { bounce: { ...BOUNCE.bounce, type: "Temporary", subType: "MailboxFull" } };
  for (const m of [contact({ unsubscribed: false }), bounced(temporary), { type: "email.delivered", created_at: AT, data: {} }, { type: "email.sent" }, { type: "contact.deleted", data: contact().data }, { type: "something.new" },
    ...[bounced, suppressed, complained].flatMap((f) => ["Commons <hello@commons.ae>", "Commons <alerts@news.commons.ae>", "digest@news.commons.ae <x@else.test>", "digest@news.commons.ae.else.test", "xdigest@news.commons.ae"].map((from) => f({ from })))]) {
    const r = await hear(m);
    assert.deepEqual([r.status, r.calls, r.logged], [200, [SECRET], []], JSON.stringify(m).slice(0, 80));
  }
});

test("row 9: one that can't be read, or has no usable id, is an error and an alarm at once; nothing is recorded", async () => {
  const bad = { "no JSON": "{", "null": "null", "no type": "{}", "no data": { type: "contact.updated", created_at: AT }, "no address": contact({ email: undefined }), "no such address": contact({ email: "ana" }),
    "unsubscribed isn't said": contact({ unsubscribed: undefined }), "unsubscribed in words": contact({ unsubscribed: "true" }), "no date": contact({}, { created_at: undefined }), "a date without a zone": contact({}, { created_at: "2026-12-30T07:59:58" }),
    "no such date": contact({}, { created_at: "2026-13-45T07:59:58Z" }), "no bounce": bounced({ bounce: undefined }), "no sender": complained({ from: undefined }), "nobody": complained({ to: [] }), "two people": complained({ to: [ANA, "bob@home.test"] }), "not a list": complained({ to: ANA }) };
  for (const f of [bounced, suppressed, complained]) for (const [name, email_id] of Object.entries({ missing: undefined, empty: "", malformed: "a b", "an address": ANA, long: "x".repeat(201), number: 5 })) bad[f().type + ", id " + name] = f({ email_id });
  for (const [name, m] of Object.entries(bad)) {
    const r = await hear(m);
    assert.deepEqual([r.status, r.calls, r.logged.length], [500, [SECRET, failed(null)], 1], name);
  }
});

test("row 9: one the database didn't record is an error, and the alarm gets the message's own date", async () => {
  const error = { data: null, error: { message: "secretly " + ANA } };
  for (const m of [contact(), bounced(), suppressed(), complained()]) {
    for (const jc_digest_mail of [() => error, () => { throw new Error("secretly " + ANA); }, () => ({ data: { changed: true, counted: false }, error: null }), () => ({ data: null, error: null })]) {
      const r = await hear(m, { db: { jc_digest_mail } });
      assert.deepEqual([r.status, r.calls.map((c) => c[0]), r.calls[2], r.logged.length], [500, ["jc_digest_hook_secret", "jc_digest_mail", "jc_digest_hook_failed"], failed(AT), 1]);
    }
  }
  // the database is away altogether
  const away = await hear(complained(), { db: { jc_digest_mail: () => error, jc_digest_hook_failed: () => error } });
  assert.deepEqual([away.status, away.logged.length], [500, 2]);
  // nothing to change (nobody has that address, or the same message again) is not a failure
  const same = await hear(complained(), { db: { jc_digest_mail: () => ({ data: { changed: false, counted: true }, error: null }) } });
  assert.deepEqual([same.status, same.calls.length], [200, 2]);
});

test("row 12: it can send nothing, and it listens for the digest's own address", () => {
  const src = (f) => readFileSync(new URL("../../supabase/commons/functions/jc-email-hook/" + f, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(src("hook.ts"), /\bfetch\b|\bimport\b|XMLHttpRequest|WebSocket|resend\.com/i);
  assert.deepEqual([...src("index.ts").matchAll(/from "([^"]+)"/g)].map((m) => m[1]), ["npm:@supabase/supabase-js@2.121.0", "./hook.ts"]);
  assert.equal(/const OURS = "([^"]+)"/.exec(src("hook.ts"))[1], /<(.+)>/.exec(FROM)[1]);
});
