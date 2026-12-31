// What jc-email-send does after the codes (docs/plans/DIG-b4-contract.md): rows 3 to 5, 7, 8, 10. The morning's run joins with DIG-b4b.
// Resend and the database are pretend ones that remember; every address, id and code is made up. Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../../supabase/commons/functions/jc-email-send/codes.ts";
import { API } from "../../supabase/commons/functions/jc-email-send/resend.ts";
import { work, twice, runName, HOOK, EVENTS, READERS, LAST_CALL_MS, GAP_MS } from "../../supabase/commons/functions/jc-email-send/contacts.ts";
import { watched } from "./watch.mjs";

const KEY = "re_" + "an_invented_key", NONCE = "cd".repeat(24), T0 = Date.parse("2027-01-05T08:00:00Z"), iso = (ms) => new Date(ms).toISOString();
const ANA = { id: "11111111-1111-4111-8111-111111111111", address: "ana@home.test", code: "048213", lang: "en" };
const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers });
const no = (status, name, message = "") => json(status, { statusCode: status, name, message });
const contact = (i, more = {}) => ({ id: "c-" + i, email: `n${i}@home.test`, unsubscribed: false, created_at: "2027-01-01 08:00:00.1+00", ...more });
const many = (n) => Array.from({ length: n }, (_, i) => contact(i + 1));
const hook = (more = {}) => ({ id: "h1", status: "enabled", endpoint: HOOK, events: [...EVENTS], ...more });
const sent = (name, created_at = "2027-01-05 05:10:00.5+00") => ({ id: "b" + Math.random(), name, status: "sent", created_at });

/* one world for several starts. known: the ids Commons has; unwanted: those among them to delete */
function world({ contacts = [], hooks = [hook()], sends = [], known = contacts.map((c) => c.id), unwanted = [], check = false, wishes = [], since } = {}) {
  const w = { at: { contacts: new Map(contacts.map((c) => [c.id, c])), hooks, sends }, db: { known: new Set(known), unwanted: new Set(unwanted), failed: new Set(), check, since, lease: null, until: 0, off: [], marked: [], alarms: [], refused: [], wishes: [...wishes], codes: [] },
    clock: T0, web: [], order: [], times: [], said: [] };
  const D = w.db, rpcs = {
    jc_cron_nonce_use: () => true, jc_digest_key: () => KEY, jc_digest_code_take: () => D.wishes.shift() ?? null, jc_digest_code_done: (a) => { D.codes.push(a.p_result); return true; },
    jc_digest_work_take: () => {
      const del = [...D.unwanted].some((i) => !D.failed.has(i));
      if (D.until > w.clock || (!del && !D.check)) return null;
      D.lease = "lease-" + w.order.length; D.until = w.clock + 180000;
      return { lease: D.lease, at: iso(w.clock), ...(D.since && { since: D.since }), ...(del && { delete: true }), ...(D.check && { check: true }) };
    },
    jc_digest_work_done: ({ p_lease }) => { const mine = p_lease === D.lease; if (mine) { D.lease = null; D.until = 0; } return mine; },
    jc_digest_contacts_due: ({ p_limit }) => [...D.unwanted].filter((i) => !D.failed.has(i)).slice(0, p_limit),
    jc_digest_contacts_done: ({ p_results }) => { for (const r of p_results) if (r.result === "failed") D.failed.add(r.id); else if (D.unwanted.delete(r.id)) D.known.delete(r.id); return p_results.length; },
    jc_digest_strangers: ({ p_ids }) => p_ids.filter((i) => !D.known.has(i)).length, jc_digest_unsubscribed: ({ p_ids }) => { D.marked.push(...p_ids); return p_ids.filter((i) => D.known.has(i)).length; },
    jc_digest_contacts_seen: ({ p_ids }) => { const n = p_ids.filter((i) => !D.known.has(i)); for (const i of n) { D.known.add(i); D.unwanted.add(i); } return n.length; },
    jc_digest_alarm: ({ p_what }) => { D.alarms.push(p_what); return null; }, jc_digest_refused: ({ p_why }) => { D.refused.push(p_why); return null; },
    jc_digest_checked: ({ p_at, p_unsubscribed, p_left }) => { D.check = false; D.left = p_left; D.since = p_at; D.off = p_unsubscribed; return p_unsubscribed.length; },
  };
  const page = (rows, q) => { const n = Number(q.get("limit")), i = q.has("after") ? rows.findIndex((r) => r.id === q.get("after")) + 1 : 0; return json(200, { object: "list", has_more: i + n < rows.length, data: rows.slice(i, i + n) }); };
  const resend = (method, url, init) => {
    const u = new URL(url), id = decodeURIComponent(u.pathname.split("/")[2] ?? "");
    if (u.pathname.startsWith("/suppressions/")) return no(404, "not_found");
    if (u.pathname === "/emails") { JSON.parse(init.body); return json(200, { id: "e1" }); }
    if (method === "DELETE") return w.at.contacts.delete(id) ? json(200, { object: "contact", contact: id, deleted: true }) : no(404, "not_found", "Contact not found");
    if (id) return w.at.contacts.has(id) ? json(200, { object: "contact", ...w.at.contacts.get(id) }) : no(404, "not_found", "Contact not found");
    return page({ "/contacts": [...w.at.contacts.values()], "/webhooks": w.at.hooks, "/broadcasts": w.at.sends }[u.pathname], u.searchParams);
  };
  /* faults: { n, how } for the nth call of this start, database and Resend counted together. how: "dies before" | "dies after" | "lost" | a function giving Resend's answer
     step: how long each call to Resend takes; web: another answer for some calls (path, how many times asked) */
  w.start = async ({ fault = {}, step = 10, web, db: other = {}, after = work } = {}) => {
    let n = 0, die, asked = new Map();
    const dead = new Promise((r) => { die = () => { r("dead"); return new Promise(() => {}); }; });
    const mine = { order: [], web: [], codes: [] };
    const doIt = async (name, real) => {
      const hit = ++n === fault.n;
      w.order.push(name); mine.order.push(name);
      if (hit && fault.how === "dies before") return die();
      if (hit && typeof fault.how === "function" && name.includes(" ")) return fault.how();
      const r = await real();
      if (hit && fault.how === "dies after") return die();
      if (hit && fault.how === "lost") throw new TypeError("lost " + ANA.address);
      return r;
    };
    const seen = watched((fn, args) => doIt(fn, async () => {
      const a = other[fn]?.(args) ?? { error: null, data: structuredClone(rpcs[fn](args ?? {})) ?? null };
      if (fn === "jc_digest_code_take" && a.data) mine.codes.push("code-" + a.data.id);
      return a;
    }));
    const fetch = (url, init) => {
      const method = init.method ?? "GET", path = new URL(url).pathname, k = method + path, times = (asked.get(k) ?? 0) + 1;
      asked.set(k, times); w.times.push(w.clock); w.clock += step;
      const x = { method, url, headers: new Headers(init.headers), body: init.body, late: mine.order.includes("jc_digest_work_take") }; w.web.push(x); mine.web.push(x);
      return doIt(`${method} ${path}`, () => web?.(path, times, new URL(url).searchParams, method) ?? resend(method, url, init));
    };
    const req = new Request("https://x.test/functions/v1/jc-email-send", { method: "POST", headers: { "x-jc-cron": NONCE } });
    let text = "";
    const { res, said } = await seen.run(async (log) => {
      const r = await Promise.race([dead, handle(req, { db: seen.db, fetch, log, now: () => w.clock, wait: async (ms) => { w.clock += ms; } }, after)]);
      if (r !== "dead") text = await r.text();
      return r;
    });
    w.said.push(...said);
    // in every start here: nothing readable is said, handed to the database or put in a web address, and no call to Resend changes a contact
    for (const s of ["home.test", KEY, NONCE, ANA.code]) assert.ok(!(said.join("\n") + text).includes(s), "said: " + s);
    assert.doesNotMatch(said.join("\n") + text, /\bc-/, "said: an id at Resend");
    assert.doesNotMatch(JSON.stringify(seen.calls), /home\.test|048213|invented/);
    for (const x of mine.web) {
      assert.equal(x.headers.get("authorization"), "Bearer " + KEY);
      const { pathname } = new URL(x.url);
      if (/^\/(suppressions\/|emails$)/.test(pathname)) {                       // only for a code this start was given, and never once the other work has begun
        assert.ok(!x.late && mine.codes.length, x.method + " " + pathname + " outside the codes");
        if (pathname === "/emails") assert.ok(mine.codes.includes(x.headers.get("idempotency-key")), "an email that isn't a code");
        continue;
      }
      assert.match(x.method + " " + x.url.slice(API.length), /^(GET \/(contacts|webhooks|broadcasts)\?limit=100(&after=[^&]+)?|(GET|DELETE) \/contacts\/c-[\w-]+)$/);
      assert.equal(x.body, undefined);
    }
    return { dead: res === "dead", status: res.status, answer: text && JSON.parse(text), said, calls: seen.calls, ...mine, n };
  };
  return w;
}
const say = (step) => ["jc-email-send: stopped at " + step];

test("row 5: deletes by id what Commons lists, 100 at most, and says how each went", async () => {
  const w = world({ contacts: many(130), unwanted: many(120).map((c) => c.id) }), r = await w.start();
  assert.deepEqual([r.status, r.answer, r.said], [200, { done: {}, work: { deleted: 100 } }, []]);
  assert.deepEqual([w.at.contacts.size, w.db.unwanted.size, w.db.known.size, w.db.lease], [30, 20, 30, null]);
  assert.deepEqual(r.web.slice(0, 4).map((x) => x.method + x.url.slice(-4)), ["GET/c-1", "DELETE/c-1", "GET/c-2", "DELETE/c-2"]);
  await w.start();
  assert.deepEqual([[...w.at.contacts.keys()], w.db.unwanted.size], [many(130).slice(120).map((c) => c.id), 0]);
  assert.deepEqual((await w.start()).web, [], "nothing more to do");
});

test("row 5: only a clear 'deleted' or 'not found' takes a contact off the list, and none is deleted that couldn't be looked at", async () => {
  const GONE = () => no(404, "not_found", "Contact not found");
  for (const [name, bad, want, times] of [
    ["gone already", GONE, "not_found", 1], ["a 404 that isn't Resend's", () => new Response("<html>", { status: 404 }), "failed", 1], ["200 without 'deleted'", () => json(200, { object: "contact" }), "failed", 1],
    ["a page", () => new Response("<html>", { status: 200 }), "failed", 1], ["a fault", () => no(500, "internal_server_error"), "failed", 3], ["no answer", () => { throw new TypeError("lost " + ANA.address); }, "failed", 3],
    ["too fast", () => no(429, "rate_limit_exceeded"), "failed", 3], ["locked", () => no(409, "resource_locked"), "failed", 3], ["in use", () => no(409, "resource_in_use"), "failed", 1], ["not Resend's 403", () => new Response("no", { status: 403 }), "failed", 1]]) {
   for (const at of ["GET", "DELETE"]) {
    const w = world({ contacts: many(2), unwanted: ["c-1", "c-2"] }), r = await w.start({ web: (path, _t, _q, method) => (path === "/contacts/c-1" && method === at ? bad() : undefined) });
    assert.deepEqual(r.calls.find(([fn]) => fn === "jc_digest_contacts_done")[1].p_results, [{ id: "c-1", result: want }, { id: "c-2", result: "deleted" }], name);
    assert.deepEqual([r.web.filter((x) => x.url.endsWith("c-1") && x.method === at).length, r.web.some((x) => x.url.endsWith("c-1") && x.method !== at), w.db.unwanted.has("c-1"), w.db.refused, w.db.lease], [times, at === "DELETE", want === "failed", [], null], at + " " + name);
  }}
  // locked, then not any more
  const w = world({ contacts: many(1), unwanted: ["c-1"] });
  await w.start({ web: (_p, times) => (times === 1 ? no(409, "resource_locked") : undefined) });
  assert.equal(w.at.contacts.size, 0);
});

test("row 5: an unsubscribe pressed at Resend is passed on before the contact is deleted, and not deleted if that fails", async () => {
  const make = () => world({ contacts: [contact(1), contact(2, { unsubscribed: true })], unwanted: ["c-1", "c-2"] }), w = make(), r = await w.start();
  assert.deepEqual([w.db.marked, w.at.contacts.size, r.said], [["c-2"], 0, []]);
  assert.ok(r.order.indexOf("jc_digest_unsubscribed") < r.order.indexOf("DELETE /contacts/c-2"));
  const bad = make(), b = await bad.start({ db: { jc_digest_unsubscribed: () => ({ data: null, error: {} }) } });
  assert.deepEqual([[...bad.at.contacts.keys()], [...bad.db.unwanted], b.said], [["c-2"], ["c-2"], ["jc-email-send: an unsubscribe could not be passed on"]]);
});

test("row 29: one unsubscribe that can't be passed on doesn't block the others: that contact stays and is reported as failed, the rest and the check go on", async () => {
  const ids = many(5).map((c) => c.id);
  for (const bad of [["c-1"], ["c-3"], ["c-5"], ids]) for (const how of [() => ({ data: null, error: {} }), () => { throw new Error("secretly " + ANA.address); }]) {
    const w = world({ contacts: many(5).map((c) => ({ ...c, unsubscribed: true })), unwanted: ids, check: true }), good = ids.filter((i) => !bad.includes(i));
    const r = await w.start({ db: { jc_digest_unsubscribed: ({ p_ids }) => (bad.includes(p_ids[0]) ? how() : undefined) } });
    assert.deepEqual([[...w.at.contacts.keys()], [...w.db.unwanted], w.db.marked, w.db.check, w.db.lease], [bad, bad, good, false, null], bad.join());
    assert.deepEqual(r.calls.find(([fn]) => fn === "jc_digest_contacts_done")[1].p_results, ids.map((id) => ({ id, result: bad.includes(id) ? "failed" : "deleted" })));
    assert.ok([...w.at.contacts.values()].every((c) => c.unsubscribed), "the mark is still at Resend");
    assert.deepEqual([r.calls.filter(([fn, a]) => fn === "jc_digest_unsubscribed" && a.p_ids[0] === bad[0]).length, r.answer.work.deleted, r.said.length, r.web.some((x) => x.method === "DELETE" && x.url.endsWith(bad[0]))], [2, good.length, bad.length, false]);
    w.db.failed.clear(); await w.start(); assert.equal(w.at.contacts.size, 0, "tried again after its ten minutes");
  }
  // only that call is passed over: a refusal still ends the start
  const w = world({ contacts: many(3), unwanted: ids.slice(0, 3) }), r = await w.start({ web: (p) => (p === "/contacts/c-2" ? no(401, "") : undefined) });
  assert.deepEqual([w.db.refused, w.db.unwanted.size, r.web.length], [["key"], 2, 3]);
});

test("row 7: far more strangers than Commons knows: none is deleted and the owner is told; a few lost ones are cleaned up", async () => {
  for (const [n, known, brake] of [[20, 0, false], [21, 0, true], [50, 25, false], [51, 25, true], [250, 125, false], [3, 1, false]]) {
    const contacts = many(n), w = world({ contacts: [...contacts.slice(0, -1), contact(n, { unsubscribed: true })], known: contacts.slice(n - known).map((c) => c.id), check: true }), r = await w.start();
    assert.deepEqual([w.db.alarms, w.db.unwanted.size, r.calls.some(([fn]) => fn === "jc_digest_contacts_seen"), w.db.check, w.db.left, w.db.off, r.said], [brake ? ["strangers"] : [], brake ? 0 : n - known, !brake, false, brake ? n - known : 0, ["c-" + n], []], `${n}, ${known} known`);
    assert.equal(r.answer.work[brake ? "left" : "strangers"], n - known);
  }
});

test("rows 3, 5, 7: cut off at any call, or its answer lost: the next starts finish, nobody wanted is touched, and each is told at most once a start", async () => {
  const make = () => world({ contacts: [...many(5), contact(9, { unsubscribed: true })], known: ["c-1", "c-2", "c-3", "c-9"], unwanted: ["c-1", "c-2"], check: true, wishes: [ANA] });
  const calls = (await make().start()).n;
  assert.ok(calls >= 14, "the loop covers " + calls);
  for (const how of ["dies before", "dies after", "lost"]) for (let n = 1; n <= calls; n++) {
    const w = make(), first = await w.start({ fault: { n, how } }), at = `${how} ${n} ${first.order[n - 1]}`;
    if (how !== "lost") {
      assert.equal(first.dead, true, at);
      // while the lease of the dead start runs, nobody else deletes or compares
      if (w.db.lease) { w.clock = w.db.until - 1; const idle = await w.start(); assert.deepEqual(idle.web.filter((x) => !/suppressions|emails/.test(x.url)), [], at); }
    }
    w.clock = Math.max(w.clock, w.db.until);
    for (let i = 0; i < 6; i++) { w.db.failed.clear(); await w.start(); }
    assert.deepEqual([[...w.at.contacts.keys()], [...w.db.known].sort(), w.db.unwanted.size, w.db.check, w.db.off, w.db.lease], [["c-3", "c-9"], ["c-3", "c-9"], 0, false, ["c-9"], null], at);
    assert.deepEqual(w.db.alarms, [], at);
  }
});

test("row 3: two starts at once: one does the work, the other nothing but codes", async () => {
  const w = world({ contacts: many(3), unwanted: ["c-1"], check: true }), alone = world({ contacts: many(3), unwanted: ["c-1"], check: true });
  const one = await alone.start();
  let second;
  const first = await w.start({ web: (path) => {                             // the second begins in the middle of the first one's first call
    if (path !== "/contacts/c-1" || second) return;
    w.db.wishes.push(ANA);
    second = w.start();
    return second.then(() => undefined) && undefined;
  } });
  const other = await second;
  assert.deepEqual([first.web.length, first.answer], [one.web.length, one.answer]);
  assert.deepEqual([other.answer, w.db.codes, other.web.map((x) => new URL(x.url).pathname.split("/")[1])], [{ done: { sent: 1 }, work: {} }, ["sent"], ["suppressions", "emails"]]);
  assert.equal(w.db.lease, null);
  // the lease was given, but the answer didn't arrive: not asked again, said, and it runs out by itself
  const lost = world({ contacts: many(3), unwanted: ["c-1"] }), r = await lost.start({ fault: { n: 4, how: "lost" } });
  assert.deepEqual([r.order.at(-1), r.order.filter((o) => o === "jc_digest_work_take").length, r.said, r.web.length], ["jc_digest_work_take", 1, say("the lease"), 0]);
});

test("row 4: the code goes first, whatever becomes of the rest", async () => {
  const base = { contacts: many(2), unwanted: ["c-1"], check: true, wishes: [ANA] };
  const ok = await world(base).start();
  assert.deepEqual([ok.answer.done, ok.said], [{ sent: 1 }, []]);
  assert.ok(ok.order.indexOf("jc_digest_work_take") > ok.order.lastIndexOf("jc_digest_code_take") && ok.order.lastIndexOf("jc_digest_code_take") > ok.order.indexOf("jc_digest_code_done"));
  const broken = () => { throw new Error("secretly " + ANA.address); };
  for (const [fn, step] of [["jc_digest_work_take", "the lease"], ["jc_digest_contacts_due", "deletions"], ["jc_digest_contacts_done", "deletions"], ["jc_digest_strangers", "the comparison"], ["jc_digest_contacts_seen", "the comparison"], ["jc_digest_checked", "the comparison"]]) {
    // thrown, and given back, as the library does it
    for (const how of [broken, () => ({ data: null, error: { message: "secretly " + ANA.address } })]) {
      const w = world(base), r = await w.start({ db: { [fn]: how } });
      assert.deepEqual([w.db.codes, r.status, r.answer.done, r.said, w.db.lease, w.db.check], [["sent"], 200, { sent: 1 }, say(step), null, true], fn);
    }
    if (fn === "jc_digest_work_take") continue;                                  // never asked twice, see row 3
    let n = 0;
    const once = world(base), real = await world(base).start(), r = await once.start({ db: { [fn]: () => (n++ ? undefined : { data: null, error: {} }) } });
    assert.deepEqual([r.said, r.answer, n, once.db.check], [[], real.answer, 2, false], fn + " fails once");
  }
  const w = world(base), r = await w.start({ after: broken });
  assert.deepEqual([w.db.codes, r.status, r.said], [["sent"], 500, ["jc-email-send: the work after the codes broke off"]]);
  // refused with the code already: no further call
  const no401 = world(base), x = await no401.start({ web: (path) => (path === "/emails" ? no(401, "") : undefined) });
  assert.deepEqual([no401.db.refused, x.order.includes("jc_digest_work_take"), no401.at.contacts.size], [["key"], false, 2]);
  // the codes took all the time: the check isn't spent on a start that can't do it
  const late = world(base), y = await late.start({ step: 51000 });
  assert.deepEqual([late.db.codes, y.order.includes("jc_digest_work_take"), late.db.check, y.said], [["sent"], false, true, []]);
});

test("row 7: the whole list, in pages of 100; what Commons doesn't know goes on the list to delete, who unsubscribed is passed on", async () => {
  for (const [n, pages] of [[0, 1], [100, 1], [101, 2], [250, 3]]) {
    const contacts = many(n); if (n) contacts[n - 1].unsubscribed = true;
    const w = world({ contacts, known: contacts.slice(1).map((c) => c.id), check: true }), r = await w.start();
    assert.deepEqual([r.web.filter((x) => x.url.includes("/contacts")).length, r.answer.work, [...w.db.unwanted], w.db.off, w.db.check, r.said],
      [pages, { strangers: n ? 1 : 0, unsubscribed: n ? 1 : 0 }, n ? ["c-1"] : [], n ? ["c-" + n] : [], false, []], String(n));
    assert.equal(r.calls.find(([fn]) => fn === "jc_digest_contacts_seen")[1].p_ids.length, n);
    assert.equal(w.db.since, iso(T0), "the moment the database gave, from before the list was read");
  }
});

test("row 7: a list that breaks off is thrown away: nothing is compared, nobody turned off, and it doesn't count as done", async () => {
  const odd = { "500": () => no(500, ""), lost: () => { throw new TypeError("lost"); }, "no list": () => json(200, { object: "list", has_more: false }), "not said whether more": () => json(200, { data: [] }), "a page": () => new Response("<html>", { status: 200 }),
    "422": () => no(422, "validation_error"), "nonsense in it": () => json(200, { has_more: false, data: [null] }), "more, but no id to go on from": () => json(200, { has_more: true, data: [{ email: "x@home.test" }] }), "more, but empty": () => json(200, { has_more: true, data: [] }) };
  for (const [path, page, step] of [["/contacts", 1, "contacts"], ["/contacts", 2, "contacts"], ["/webhooks", 1, "webhooks"], ["/broadcasts", 1, "Broadcasts"]]) for (const [name, bad] of Object.entries(odd)) {
    const w = world({ contacts: many(150), known: [], check: true, hooks: [] });
    const r = await w.start({ web: (p, _t, q) => (p === path && q.has("after") === (page === 2) ? bad() : undefined) });
    assert.deepEqual([r.said, w.db.check, w.db.known.size, w.db.alarms, w.db.lease], [say("the list of " + step), true, 0, [], null], `${path} ${page} ${name}`);
  }
  // the same page again and again ends too
  const w = world({ contacts: many(150), check: true }), r = await w.start({ web: (p) => (p === "/contacts" ? json(200, { has_more: true, data: [contact(7)] }) : undefined) });
  assert.deepEqual([r.said, r.web.length], [say("the list of contacts"), 2]);
  let k = 0;
  const endless = await world({ check: true }).start({ step: 1, web: (p) => (p === "/contacts" ? json(200, { has_more: true, data: [contact("e" + k++)] }) : undefined) });
  assert.deepEqual([endless.said, endless.web.length], [say("the list of contacts"), 60]);
});

test("rows 7 and 8: two Broadcasts of one run and language, the later one new: the owner is told", async () => {
  const a = runName(12, "en"), OLD = "2027-01-01 05:00:00+00", since = "2027-01-04T08:00:00+00:00";
  for (const [name, sends, want, from = since] of [
    ["two with one name", [sent(a), sent(a)], true], ["the second one new", [sent(a, OLD), sent(a)], true], ["two old ones", [sent(a, OLD), sent(a, OLD)], false], ["two old ones, never looked before", [sent(a, OLD), sent(a, OLD)], true, null],
    ["two in Arabic", [sent(runName(12, "ar")), sent(runName(12, "ar"))], true], ["two languages", [sent(a), sent(runName(12, "ar"))], false], ["two runs", [sent(a), sent(runName(13, "en"))], false], ["two alike that aren't ours", [sent("Announcements"), sent("Announcements")], false],
    ["not quite ours", [sent(a + " (copy)"), sent(a + " (copy)")], false], ["no names", [sent(null), sent(null), sent(undefined)], false], ["a date we can't read", [sent(a, OLD), sent(a, "soon")], true], ["none", [], false]]) {
    const w = world({ sends, check: true, since: from }); await w.start();
    assert.deepEqual([w.db.alarms, w.db.check], [want ? ["twice"] : [], false], name);
  }
  assert.equal(twice([sent(a, "2027-01-04 08:00:00+00"), sent(a, "2027-01-04 08:00:00+00")], since), false, "made just before the last look began");
  // far down the list
  const w = world({ sends: [sent(a), ...Array.from({ length: 150 }, (_, i) => sent(runName(100 + i, "en"))), sent(a)], check: true, since });
  await w.start(); assert.deepEqual(w.db.alarms, ["twice"]);
});

test("row 8: Resend's messages off, missing or not all four; an id we can't read; 800 contacts", async () => {
  for (const [name, hooks, want] of [["fine", [hook()], []], ["one more event", [hook({ events: ["email.sent", ...EVENTS] })], []], ["beside another", [hook({ endpoint: "https://else.test/", status: "disabled" }), hook()], []],
    ["none", [], ["webhook"]], ["off", [hook({ status: "disabled" })], ["webhook"]], ["elsewhere", [hook({ endpoint: "https://else.test/" })], ["webhook"]], ["no events", [hook({ events: null })], ["webhook"]],
    ...EVENTS.map((e) => ["without " + e, [hook({ events: EVENTS.filter((x) => x !== e) })], ["webhook"]])]) {
    const w = world({ hooks, check: true }); await w.start();
    assert.deepEqual([w.db.alarms, w.db.check], [want, false], name);
  }
  for (const id of ["a b", "", "x".repeat(101), "<c>", null, undefined, 7]) {
    const w = world({ contacts: [contact(1), contact(2)], known: ["c-1"], check: true });
    const r = await w.start({ web: (p) => (p === "/contacts" ? json(200, { has_more: false, data: [contact(1), { ...contact(3, { unsubscribed: true }), id }, contact(2)] }) : undefined) });
    assert.deepEqual([w.db.alarms, [...w.db.unwanted], w.db.off, r.calls.find(([fn]) => fn === "jc_digest_contacts_seen")[1].p_ids], [["ids"], ["c-2"], [], ["c-1", "c-2"]], String(id));
  }
  for (const [n, want] of [[READERS - 1, []], [READERS, ["readers"]]]) { const w = world({ contacts: many(n), check: true }); await w.start(); assert.deepEqual(w.db.alarms, want, String(n)); }
});

test("row 10: refused in any call: said why, no further call to Resend, what was done still counts, and the lease goes back", async () => {
  const make = () => world({ contacts: many(150), known: many(150).map((c) => c.id), unwanted: ["c-1", "c-2"], check: true }), clean = await make().start(), web = clean.order.flatMap((o, i) => (o.includes(" ") ? [i + 1] : []));
  assert.equal(web.length, 8);                                                            // two contacts looked at and deleted, two pages, webhooks, Broadcasts
  for (const [status, name, message, why] of [[401, "", "", "key"], [400, "validation_error", "API key is invalid", "key"], [403, "validation_error", "Your team has 1,200 contacts, above your plan's limit of 1,000. Broadcasts can't be sent until you're back under the limit.", "limit"]]) for (const [i, n] of web.entries()) {
    const w = make(), r = await w.start({ fault: { n, how: () => no(status, name, message) } });
    assert.deepEqual([w.db.refused, r.web.length, w.db.lease, r.status, r.said, w.db.check], [[why], i + 1, null, 200, [], true], `${message} at ${i}`);
    assert.equal(w.db.unwanted.size, [2, 2, 1, 1][i] ?? 0);
  }
  const w = make(), r = await w.start({ web: () => no(401, ""), db: { jc_digest_refused: () => { throw new Error("secretly " + KEY); } } });
  assert.deepEqual([r.said, w.db.lease], [["jc-email-send: a refusal could not be recorded"], null]);
  // refused at the second contact, and what was done can't be reported: the refusal is said all the same
  const both = make(); await both.start({ fault: { n: web[2], how: () => no(401, "") }, db: { jc_digest_contacts_done: () => ({ data: null, error: {} }) } });
  assert.deepEqual([both.db.refused, both.db.lease], [["key"], null]);
});

test("rows 3 and 5: at most 8 calls a second, none after 100 seconds, and what was done by then is reported", async () => {
  const w = world({ contacts: many(100), unwanted: many(100).map((c) => c.id) });
  await w.start({ step: 1 });
  assert.equal(w.times.length, 200);
  for (let i = 1; i < w.times.length; i++) assert.ok(w.times[i] - w.times[i - 1] >= GAP_MS);
  const slow = world({ contacts: many(100), unwanted: many(100).map((c) => c.id), check: true }), r = await slow.start({ step: 7000 });
  assert.ok(slow.times.every((t) => t - T0 < LAST_CALL_MS));
  assert.deepEqual([slow.at.contacts.size, slow.db.unwanted.size, slow.db.lease, slow.db.check, r.said], [93, 93, null, true, say("deletions")]);
});
