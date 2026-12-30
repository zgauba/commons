// The script that sends the invented digests can't reach a resident (docs/plans/DIG-b1-contract.md rows 3, 12, 14).
// A pretend Resend stands in: nothing here leaves the machine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as d from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { READERS } from "./readers.mjs";
import { run, LIMIT, INBOXES, values } from "./send.mjs";

const TO = ["first@inbox.example", "second@inbox.example"];
const ENV = { RESEND_TEST_KEY: "re_pretend", DIGEST_TEST_TO: TO.join(","), DIGEST_TEST_IMAGES: "https://x-1.commons-app-cp6.pages.dev/assets/email/" };
function resend(o = {}) {
  const db = { contacts: {}, segments: {}, props: {}, broadcasts: {}, sent: [], calls: [], deleted: [] }; let n = 0;
  const id = (p) => `${p}_${++n}`, reply = (status, body) => ({ ok: status < 300, status, json: async () => body }), list = (a) => reply(200, { data: a, has_more: false });
  db.fetch = async (url, init) => {
    const u = new URL(url), [, a, b, c, e] = u.pathname.split("/"), m = init.method, body = init.body ? JSON.parse(init.body) : null;
    db.calls.push({ host: u.host, m, path: u.pathname, body }); assert.equal(init.redirect, "error");
    if (a === "domains") { const x = { id: "dom", name: "news.commons.ae", status: "verified", open_tracking: false, click_tracking: false, ...o.domain }; return b ? reply(200, x) : list([x]); }
    if (a === "contact-properties") { if (m === "GET") return list(Object.values(db.props)); if (m === "DELETE") { db.deleted.push(b); delete db.props[b]; return reply(200, {}); }
      if (Object.keys(db.props).length >= (o.maxProps ?? 99)) return reply(422, { name: "validation_error", message: "limit" }); const i = id("p"); db.props[i] = { id: i, key: body.key }; return reply(201, { id: i }); }
    if (a === "segments") { if (c === "contacts") return list(Object.values(db.contacts).filter((x) => x.segments.has(b)).concat(o.extra ? [{ id: "stranger" }] : []));
      if (m === "DELETE") { db.deleted.push(b); delete db.segments[b]; return reply(200, {}); } if (m === "GET") return list(Object.values(db.segments)); if (Object.keys(db.segments).length >= 3) return reply(422, { name: "validation_error", message: "the free plan has 3" }); const i = id("s"); db.segments[i] = { id: i, name: body.name }; return reply(201, { id: i }); }
    if (a === "contacts") { const by = decodeURIComponent(b ?? ""), one = Object.values(db.contacts).find((x) => x.id === by || x.email === by), typed = (p) => o.stale ? {} : Object.fromEntries(Object.entries(p).map(([k, value]) => [k, { value, type: "string" }]));
      if (m === "POST" && c === "segments") { one.segments.add(e); return reply(200, {}); }
      if (m === "POST") { if (o.lost) { const i = id("c"); db.contacts[i] = { id: i, email: body.email, segments: new Set(), unsubscribed: false, properties: {} }; o.lost = false; throw new Error("no answer"); } if (o.refuse) return reply(422, { name: "validation_error", message: `${body.email} is refused, key re_pretend` });
        const old = Object.values(db.contacts).find((x) => x.email === body.email), x = old ?? { id: id("c"), email: body.email, segments: new Set(), unsubscribed: o.unsubscribed ?? false };
        x.properties = typed(body.properties); body.segments.forEach((s) => x.segments.add(s.id)); db.contacts[x.id] = x; return reply(201, { id: x.id }); }
      if (c === "segments") { db.contacts[b].segments.delete(e); return reply(200, {}); } if (m === "DELETE") { db.deleted.push(b); delete db.contacts[b]; return reply(200, {}); }
      if (m === "PATCH") { for (const [k, v] of Object.entries(body.properties)) if (v !== "")   /* as the real one does */ one.properties[k] = { value: v, type: "string" }; return reply(200, {}); } return b ? (one ? reply(200, one) : reply(404, { message: "not found" })) : list(Object.values(db.contacts)); }
    if (a === "broadcasts") { if (c === "send") { const x = db.broadcasts[b]; if (o.sendFails) return reply(500, {}); x.status = o.stuck ? "queued" : "sent"; for (const k of Object.values(db.contacts)) if (k.segments.has(x.segment_id)) db.sent.push({ to: k.email, x, values: Object.fromEntries(Object.entries(k.properties).map(([p, v]) => [p, v.value])) }); return reply(200, {}); }
      if (m === "DELETE") { if (db.broadcasts[b].status !== "draft") return reply(422, { message: "sent" }); delete db.broadcasts[b]; return reply(200, {}); }
      if (m === "POST") { const i = id("b"); db.broadcasts[i] = { id: i, status: "draft", ...body }; return reply(201, { id: i }); } return b ? (db.broadcasts[b] ? reply(200, db.broadcasts[b]) : reply(404, { message: "not found" })) : list(Object.values(db.broadcasts)); }
    throw new Error("no such address " + u.pathname);
  };
  return db;
}
const kit = (db, env = {}) => { const file = join(mkdtempSync(join(tmpdir(), "dig-")), "count.json"), out = []; return { file, out, go: (step, more = {}) => run(step, { env: { ...ENV, ...env, ...more }, fetch: db.fetch, file, log: (s) => out.push(s), sleep: async () => {} }) }; };
const STEPS = ["setup", "round1", "round2", "round3", "round4", "inboxes"];

test("the whole test: 8 emails to our two addresses, 4 to Resend's own, and not one more", async () => {
  const db = resend(), k = kit(db);
  for (const s of STEPS) assert.equal(await k.go(s), true, s);
  assert.equal(db.sent.length, 12);
  assert.deepEqual([...new Set(db.sent.map((x) => x.to))].sort(), [...TO, ...INBOXES].sort());
  assert.equal(db.sent.filter((x) => TO.includes(x.to)).length, LIMIT.own);
  for (const s of STEPS.slice(1)) await assert.rejects(k.go(s), /already gone|not sent/);         // a second time: refused
  assert.equal(db.sent.length, 12);
  for (const { x, values: v } of db.sent) {
    assert.equal(x.from, "Commons <digest@news.commons.ae>"); assert.equal(x.reply_to, "hello@commons.ae");
    assert.ok(Object.values(v).every((p) => Buffer.byteLength(p ?? "") <= 2048));
  }
  // nothing of the email before is left in the next: what was sent is exactly what was built
  for (const { x, values: v } of db.sent.filter((s) => TO.includes(s.to))) assert.deepEqual(Object.fromEntries(Object.entries(v).map(([k, p]) => [k, p ?? ""])), values(d.build(READERS[x.name.split("-")[2]], { images: ENV.DIGEST_TEST_IMAGES })), x.name);
  assert.ok(Object.values(db.contacts).filter((c) => TO.includes(c.email)).length === 2);
  assert.ok(db.calls.every((c) => c.host === "api.resend.com"));
  assert.deepEqual(db.segments, {});                                       // one list at a time, none left
  // Resend's own unsubscribe link: not in round 1, in both parts of everything after it
  for (const { x } of db.sent) for (const part of [x.html, x.text]) assert.equal(part.includes("{{{RESEND_UNSUBSCRIBE_URL}}}"), !x.name.startsWith("b1-round1-"), x.name);
  // neither the key nor an address is printed or kept
  for (const s of [k.out.join("\n"), readFileSync(k.file, "utf8")]) for (const x of [...TO, "re_pretend"]) assert.ok(!s.includes(x));
});

test("the limit holds across runs, also when a send broke off, and when the count can't be read", async () => {
  const db = resend(), k = kit(db);
  writeFileSync(k.file, JSON.stringify({ own: 7, resend: 4, done: [], contacts: {}, made: [], segments: [], properties: [], broadcasts: [] }));
  await assert.rejects(k.go("round1"), /9 of 8 emails: not sent/);
  await assert.rejects(k.go("inboxes"), /8 of 4 emails: not sent/);
  writeFileSync(k.file, "{");
  await assert.rejects(k.go("round1"), /can't be read/);
  assert.equal(db.sent.length, 0);
  const broken = resend({ sendFails: true }), b = kit(broken);
  await assert.rejects(b.go("round1"));
  assert.equal(JSON.parse(readFileSync(b.file, "utf8")).own, 1);          // counted, because it may have gone
  await assert.rejects(b.go("round1"));                                   // the second reader's turn; the first is never tried again
  await assert.rejects(b.go("round1"), /already gone/);
  assert.equal(JSON.parse(readFileSync(b.file, "utf8")).own, 2);
  assert.equal(Object.values(broken.broadcasts).length, 2);
  assert.equal(await b.go("clean"), true);                                // the unsent drafts go too
  assert.deepEqual([broken.broadcasts, broken.segments, broken.contacts], [{}, {}, {}]);
});

test("it refuses other addresses, more or fewer of them, a missing key and pictures from elsewhere", async () => {
  const db = resend(), k = kit(db);
  for (const DIGEST_TEST_TO of ["", TO[0], [...TO, "third@inbox.example"].join(), `${TO[0]},${TO[0].toUpperCase()}`, `${TO[0]},hello@commons.ae`, `${TO[0]},not-an-address`]) await assert.rejects(k.go("round1", { DIGEST_TEST_TO }), /two addresses/);
  await assert.rejects(k.go("round1", { RESEND_TEST_KEY: "" }), /KEY is missing/);
  for (const DIGEST_TEST_IMAGES of ["", "https://evil.example/assets/email/", "https://evil.pages.dev/assets/email/", "https://evil-commons-app-cp6.pages.dev/assets/email/", "https://evil-commons.ae.example/assets/email/", "http://commons.ae/assets/email/"]) await assert.rejects(k.go("round1", { DIGEST_TEST_IMAGES }), /IMAGES/);
  assert.equal(db.calls.length, 0);
});

test("nothing goes out when the domain isn't verified, tracking is on, a stranger is on the list, or the person unsubscribed", async () => {
  for (const domain of [{ status: "pending" }, { open_tracking: true }, { click_tracking: true }, { name: "other.example" }, { open_tracking: undefined }]) {
    const db = resend({ domain }), k = kit(db);
    for (const s of STEPS) await assert.rejects(k.go(s), /isn't ready/);
    assert.equal(await k.go("look"), false);
    assert.ok(db.calls.every((c) => c.m === "GET"));
  }
  const crowd = resend({ extra: true });
  await assert.rejects(kit(crowd).go("round1"), /holds 2, not 1: not sent/);
  const left = resend({ unsubscribed: true });
  await kit(left).go("round1");
  assert.equal(crowd.sent.length + left.sent.length, 0);
  assert.ok(!left.calls.some((c) => c.body && "unsubscribed" in c.body));      // never signed up again by us
});

test("a contact that was there before us is never changed, used or deleted", async () => {
  for (const [who, step] of [[TO[0], "round1"], [INBOXES[1], "inboxes"]]) {
    const db = resend(), k = kit(db); db.contacts.old = { id: "old", email: who, segments: new Set(), unsubscribed: false, properties: {} };
    await assert.rejects(k.go(step), (e) => /before this test/.test(e.message) && !e.message.includes("inbox.example"));
    await k.go("clean");
    assert.deepEqual(db.contacts.old, { id: "old", email: who, segments: new Set(), unsubscribed: false, properties: {} });
    assert.equal(db.sent.length, 0);
  }
});

test("a step that broke off before Send can be run again", async () => {
  const o = { stale: true }, db = resend(o), k = kit(db);
  await assert.rejects(k.go("round1"), /aren't the ones just written: not sent/);
  assert.equal(db.sent.length, 0);
  o.stale = false;
  assert.equal(await k.go("round1"), true);
  assert.deepEqual(db.sent.map((x) => x.to), TO);
});

test("a contact whose making got no answer is still ours: used on the next run, deleted by clean", async () => {
  const db = resend({ lost: true }), k = kit(db);
  await assert.rejects(k.go("round1"), /no answer/);
  assert.equal(await k.go("round1"), true);
  assert.deepEqual(db.sent.map((x) => x.to), TO);
  assert.equal(await k.go("clean"), true);
  assert.deepEqual(db.contacts, {});
});

test("addresses mistyped at setup can still be corrected: nothing has gone to them", async () => {
  const db = resend(), k = kit(db);
  await k.go("setup", { DIGEST_TEST_TO: `${TO[0]},typo@inbox.example` });
  assert.equal(await k.go("round1"), true);
  assert.deepEqual(db.sent.map((x) => x.to), TO);
});

test("a list is never deleted under an email that is still going out", async () => {
  const o = { stuck: true }, db = resend(o), k = kit(db);
  assert.equal(await k.go("round1"), false);
  for (const s of ["round1", "round2", "clean"]) await assert.rejects(k.go(s), /still queued/);
  assert.equal(Object.keys(db.segments).length, 1);
  assert.equal(db.sent.length, 1);
});

test("two runs at once: the second is refused; other addresses than the first run's too", async () => {
  const db = resend(), k = kit(db);
  writeFileSync(k.file + ".lock", "");
  await assert.rejects(k.go("round1"), /another run is going/);
  assert.ok(existsSync(k.file + ".lock"));                                 // the other run's lock stays
  unlinkSync(k.file + ".lock");
  await k.go("round1");
  assert.ok(!existsSync(k.file + ".lock"));
  await assert.rejects(k.go("round2", { DIGEST_TEST_TO: `${TO[0]},third@inbox.example` }), /not the two addresses/);
  assert.equal(db.sent.length, 2);
});

test("an error from Resend never shows an address or the key", async () => {
  await assert.rejects(kit(resend({ refuse: true })).go("round1"), (e) => /refused/.test(e.message) && !e.message.includes("inbox.example") && !e.message.includes("re_pretend"));
});

test("clean deletes what the script made and nothing else; look and state only read", async () => {
  const db = resend(), k = kit(db);
  db.segments.theirs = { id: "theirs", name: "General" }; db.props.theirs2 = { id: "theirs2", key: "company" }; db.contacts.theirs3 = { id: "theirs3", email: "x@y.example", segments: new Set() };
  for (const s of STEPS) await k.go(s);
  let n = db.calls.length; await k.go("look"); await k.go("state");
  assert.ok(db.calls.slice(n).every((c) => c.m === "GET"));
  assert.equal(await k.go("clean"), true);
  assert.deepEqual([Object.keys(db.segments), Object.keys(db.props), Object.keys(db.contacts)], [["theirs"], ["theirs2"], ["theirs3"]]);
});

test("setup says how many values fit, if not all do", async () => {
  await assert.rejects(kit(resend({ maxProps: 20 })).go("setup"), /only 20 values fit/);
  assert.equal(Object.keys(values(null)).length, 31);
});

test("it has no way into the Commons database, and CI never runs it", () => {
  const src = readFileSync(new URL("./send.mjs", import.meta.url), "utf8");
  assert.deepEqual([...new Set([...src.matchAll(/https:\/\/([\w.-]+)/g)].map((m) => m[1]))].sort(), ["api.resend.com"]);
  assert.ok(!/supabase\.co|SUPABASE|createClient|jc_digest_run/.test(src));
  // `node --test` starts every file whose name looks like a test: the script's name must not
  assert.ok(!/(^|[-_.])test\.mjs$|^test-/.test("send.mjs") && existsSync(new URL("./send.mjs", import.meta.url)));
});
