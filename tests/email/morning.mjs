// A pretend Resend that remembers, for one whole morning (docs/plans/DIG-b4-contract.md rows 14 to 23), and a pretend Commons database that keeps the rules of
// jc_digest_run_* (DIG-a4) and the contact list (DIG-a3, DIG-b4a). tests/sql/probes/digb4_morning.mjs uses the same Resend with the real database: that keeps
// the pretend one honest. Every address, id, code and title is made up.
import assert from "node:assert/strict";
import { handle } from "../../supabase/commons/functions/jc-email-send/codes.ts";
import { EVENTS, HOOK, work } from "../../supabase/commons/functions/jc-email-send/contacts.ts";
import { build } from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { API, GAP_MS, LAST_CALL_MS } from "../../supabase/commons/functions/jc-email-send/resend.ts";
import { KEYS, run, valuesOf } from "../../supabase/commons/functions/jc-email-send/run.ts";
import { watched } from "./watch.mjs";

export const KEY = "re_" + "an_invented_key", NONCE = "cd".repeat(24), T0 = Date.parse("2027-01-12T05:10:00Z"), DAY = "2027-01-12";
export const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers });
export const no = (status, name, message = "") => json(status, { statusCode: status, name, message });
const stamp = (ms) => new Date(ms).toISOString().replace("T", " ").replace("Z", "+00");
export const hasText = (c) => KEYS.some((k) => c.properties[k]);

/* ---------- Resend, as DIG-b1 saw it ----------
   o.clock(): the time. What Resend's pages don't say, so both ways are played: at.early = a Broadcast goes to those who were on its list when the draft was made, not when Send
   was pressed; at.tied = a list that a draft uses can't be deleted */
export function resend(o) {
  const at = { contacts: new Map(), segments: new Map([["s-own", { id: "s-own", name: "General", members: new Set() }]]), values: new Set(KEYS), sends: new Map(), mails: [], ids: new Map(), pressed: [], undeletable: new Set(), stuck: false, early: false, tied: false, twice: false };
  let n = 0;
  const gone = (what) => no(404, "not_found", what + " not found");
  const find = (x) => at.contacts.get(x) ?? [...at.contacts.values()].find((c) => c.email === x);
  // the same address gets the same id again (seen in DIG-b1)
  at.idOf = (email) => { if (!at.ids.has(email)) at.ids.set(email, "c-" + (at.ids.size + 1)); return at.ids.get(email); };
  at.put = (email, more = {}, props = {}) => { const id = at.idOf(email), c = { id, email, first_name: null, last_name: null, created_at: stamp(o.clock()), unsubscribed: false, properties: { ...props }, ...more }; at.contacts.set(id, c); return c; };
  at.segment = (name) => { const id = "s-" + ++n; at.segments.set(id, { id, name, created_at: stamp(o.clock()), members: new Set() }); return at.segments.get(id); };
  at.send = (name, status, more = {}) => { const id = "b-" + ++n; at.sends.set(id, { id, name, status, created_at: stamp(o.clock()), members: [], ...more }); return at.sends.get(id); };
  // the values are read when an email goes out, not when Send is pressed: 5 seconds later here
  const deliver = (b, some = b.members) => { for (const id of some) { const c = at.contacts.get(id); if (c && !c.unsubscribed) at.mails.push({ to: c.email, send: b.name, subject: c.properties.jc_subject ?? "", values: Object.fromEntries(KEYS.map((k) => [k, c.properties[k] ?? ""])), html: b.html, day: b.day }); } };
  at.tick = () => { for (const b of at.sends.values()) if (["queued", "sending"].includes(b.status) && !at.stuck && o.clock() - b.at >= 5000) { deliver(b); b.status = "sent"; } };
  const page = (rows, q) => {
    assert.equal(q.get("limit"), "100", "always asked for");
    const i = q.has("after") ? rows.findIndex((r) => r.id === q.get("after")) + 1 : 0;
    return json(200, { object: "list", has_more: i + 100 < rows.length, data: rows.slice(i, i + 100) });
  };
  const short = ({ properties: _p, ...c }) => c, set = (c, props, make) => { for (const [k, v] of Object.entries(props ?? {})) { if (!at.values.has(k)) return false; if (v === null) delete c.properties[k]; else if (v !== "" || make) c.properties[k] = v; } return true; };
  at.answer = (method, url, init) => {
    at.tick();
    const u = new URL(url), [, what, one, sub, two] = u.pathname.split("/").map(decodeURIComponent), body = init.body ? JSON.parse(init.body) : undefined, is = `${method} ${what}${one ? "/x" : ""}${sub ? "/" + sub : ""}${two ? "/x" : ""}`;
    const c = what === "contacts" && one ? find(one) : null, s = what === "segments" ? at.segments.get(one) : at.segments.get(two), b = what === "broadcasts" ? at.sends.get(one) : null;
    if (what === "suppressions") return gone("Suppression");
    if (what === "emails") return json(200, { id: "e1" });
    switch (is) {
      case "GET contacts": return page([...at.contacts.values()].map(short), u.searchParams);
      case "GET contacts/x": return c ? json(200, { object: "contact", ...c, properties: Object.fromEntries(Object.entries(c.properties).map(([k, value]) => [k, { value, type: "string" }])) }) : gone("Contact");
      case "POST contacts": {
        const there = find(body.email);
        if (there) return json(200, { object: "contact", id: there.id });
        if (Object.keys(body.properties).some((k) => !at.values.has(k)) || body.segments.some((x) => !at.segments.has(x.id))) return no(422, "validation_error");
        const x = at.put(body.email, { last_name: body.last_name ?? null }); set(x, body.properties, true);
        for (const y of body.segments) at.segments.get(y.id).members.add(x.id);
        return json(201, { object: "contact", id: x.id });
      }
      case "PATCH contacts/x": if (!c) return gone("Contact"); if ("last_name" in body) c.last_name = body.last_name; return set(c, body.properties) ? json(200, { object: "contact", id: c.id }) : no(422, "validation_error");
      case "DELETE contacts/x": if (!c) return gone("Contact"); if (at.undeletable.has(c.id)) return no(500, "internal_server_error"); at.contacts.delete(c.id); for (const x of at.segments.values()) x.members.delete(c.id); return json(200, { object: "contact", contact: c.id, deleted: true });
      case "POST contacts/x/segments/x": if (!c || !s) return gone("Contact"); s.members.add(c.id); return json(200, { id: s.id });
      case "DELETE contacts/x/segments/x": if (!c || !s) return gone("Contact"); s.members.delete(c.id); return json(200, { object: "contact_segment", id: c.id, deleted: true });
      case "GET segments": return page([...at.segments.values()].map(({ members: _m, ...x }) => x), u.searchParams);
      case "POST segments": return at.segments.size >= 3 ? no(403, "validation_error", "Your plan includes 3 segments") : json(201, { object: "segment", ...at.segment(body.name), members: undefined });
      case "DELETE segments/x": if (at.tied && [...at.sends.values()].some((x) => x.segment === one && x.status === "draft")) return no(422, "validation_error"); return at.segments.delete(one) ? json(200, { object: "segment", id: one, deleted: true }) : gone("Segment");
      case "GET segments/x/contacts": return s ? page([...s.members].map((x) => short(at.contacts.get(x))), u.searchParams) : gone("Segment");
      case "GET contact-properties": return page([...at.values].map((key) => ({ id: "p-" + key, key, type: "string" })), u.searchParams);
      case "POST contact-properties": at.values.add(body.key); return json(201, { object: "contact_property", id: "p-" + body.key });
      case "GET broadcasts": return page([...at.sends.values()].map(({ id, name, status, created_at }) => ({ id, name, status, created_at })), u.searchParams);
      case "GET webhooks": return page([{ id: "h1", status: "enabled", endpoint: HOOK, events: [...EVENTS] }], u.searchParams);
      case "POST broadcasts": at.twice ||= [...at.sends.values()].some((x) => x.name === body.name); return at.segments.has(body.segment_id) ? json(201, { id: at.send(body.name, "draft", { members: [...at.segments.get(body.segment_id).members], segment: body.segment_id, html: body.html, text: body.text, subject: body.subject, from: body.from }).id }) : no(422, "validation_error");
      case "POST broadcasts/x/send":
        if (!b) return gone("Broadcast");
        at.pressed.push(b.name);
        if (b.status !== "draft") return no(422, "validation_error", "Broadcast already sent");
        Object.assign(b, { status: "queued", at: o.clock(), members: at.early ? b.members : [...at.segments.get(b.segment)?.members ?? []] }); return json(200, { id: b.id });
      case "POST broadcasts/x/cancel": if (b?.status === "scheduled") { b.status = "draft"; return json(200, { object: "broadcast", id: b.id }); }
        // "sending" and "paused" are in no page of Resend's: one that can't be cancelled, and one that can
        if (!["queued", "paused"].includes(b?.status)) return no(422, "validation_error"); deliver(b, b.members.slice(0, 1)); b.status = "canceled"; return json(200, { object: "broadcast", id: b.id });      // one had already gone
      case "DELETE broadcasts/x": if (!b) return gone("Broadcast"); if (!["draft", "scheduled"].includes(b.status)) return no(422, "validation_error"); at.sends.delete(one); return json(200, { object: "broadcast", id: one, deleted: true });
    }
    throw new Error("the pretend Resend doesn't know " + is);
  };
  return at;
}

/* ---------- readers ---------- */
const uid = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
export const person = (i, more = {}) => ({ id: uid(i), address: `n${i}@home.test`, how: i % 3 ? "daily" : "weekly", lang: i % 4 ? "en" : "ar", code: String(i).padStart(32, "a"), on: true, contact: null,
  comm: "a", sections: [{ key: "marketplace", lines: Array.from({ length: 1 + (i % 5) }, (_, k) => ({ kind: "market_ended", ref: uid(1000 + i * 10 + k), title_en: `Lamp ${i}-${k} of nobody` })), more: i % 7 }], ...more });
export const people = (n, more = () => ({})) => Array.from({ length: n }, (_, i) => person(i + 1, more(i + 1)));
const given = (p) => ({ address: p.address, how: p.how, lang: p.lang, code: p.code, community: "town-" + p.comm, sections: p.sections, ...(p.how === "weekly" && { day: 2 }) });
export const digestOf = (p) => valuesOf(build(given(p)));

/* ---------- Commons, by the rules of the SQL ---------- */
export function commons(o, list) {
  const D = { people: new Map(list.map((p) => [p.id, p])), contacts: new Map(), run: null, ran: 0, held: null, off: false, out: new Set(), late: false, lease: null, until: 0, alarms: [], refused: [], recorded: new Map(), marked: [], due: true, wishes: [], codes: [], check: false, nextRun: 12 };
  // D.out: communities switched off, each person's is .comm. D.off: all of them
  const comms = new Set(list.map((p) => p.comm)), onNow = (p) => !!p?.on && !p.paused && !D.off && !D.out.has(p.comm), allOff = () => D.off || [...comms].every((c) => D.out.has(c));
  const wanted = (k) => onNow(D.people.get(k.user)) && !k.old, why = () => (D.held ? "held" : allOff() ? "off" : D.late ? "late" : null), still = (r) => { const p = D.people.get(r.user); return onNow(p) && p.how === r.how; };
  // the account is gone, and with it the settings and the link to the contact
  D.gone = (id) => { D.people.delete(id); for (const k of D.contacts.values()) if (k.user === id) { k.user = null; k.waiting ??= o.clock(); } };
  const note = (r, what) => { assert.ok(!D.recorded.has(r.user) || D.recorded.get(r.user) === what, "recorded twice"); if (r.user) D.recorded.set(r.user, what); };
  const known = (user) => [...D.contacts.values()].find((k) => k.user === user && wanted(k)), waits = (k) => { if (!wanted(k)) k.waiting ??= o.clock(); else k.waiting = null; return !wanted(k); };
  // jc_private.digest_unsubscribe: only through a contact Commons has for somebody, made since they confirmed. An id it doesn't know does nothing, and says 0
  const unsubscribe = (ids, before) => { let n = 0; for (const i of ids) { const k = D.contacts.get(i), p = k && D.people.get(k.user); if (p?.on && !k.old && k.made < before) { p.on = false; n++; } } return n; };
  const due = () => [...D.contacts.values()].filter((k) => waits(k) && !(k.tried > o.clock() - 600000));
  const open = (id) => { assert.ok(id === undefined || id === D.run?.id, "another run"); return D.run && D.run.stage !== "done" ? D.run : null; };
  D.known = (id, user, more = {}) => D.contacts.set(id, { id, user, waiting: null, seen: 0, tried: null, made: o.clock(), ...more });
  D.stage = () => D.run?.stage ?? "none";
  const rpcs = {
    jc_cron_nonce_use: () => true, jc_digest_key: () => KEY, jc_digest_code_take: () => D.wishes.shift() ?? null, jc_digest_code_done: (a) => { D.codes.push(a.p_result); return true; },
    jc_digest_work_take: () => {
      if (D.until > o.clock()) return null;
      const r = open(), v = { ...(r && { run: { id: r.id, stage: r.stage } }), ...((!r || r.stage === "emptying") && due().length && { delete: true }), ...(!r && D.check && { check: true }), ...(!r && !why() && !D.ran && D.due && { morning: true }) };
      if (!Object.keys(v).length) return null;
      D.lease = "lease-" + o.clock(); D.until = o.clock() + 180000;
      return { ...v, lease: D.lease, at: new Date(o.clock()).toISOString() };
    },
    jc_digest_work_done: ({ p_lease }) => { const mine = p_lease === D.lease; if (mine) { D.lease = null; D.until = 0; } return mine; },
    jc_digest_run_start: () => {
      if (open()) return { run: null, why: "not_finished", open: D.run.id, stage: D.run.stage };
      if (why() || D.ran) return { run: null, why: why() ?? "already" };
      const rows = [...D.people.values()].filter(onNow);
      if (!rows.length) return { run: null, why: "nobody" };
      D.ran++; D.run = { id: D.nextRun, stage: "handing", started: o.clock(), readers: rows.map((p, i) => ({ id: "r-" + (i + 1), user: p.id, contact: known(p.id)?.id ?? null, how: p.how, lang: p.lang, comm: p.comm, state: "waiting", holds: false, unanswered: false, tried: null, given: false })) };
      return { run: D.run.id, readers: rows.length };
    },
    jc_digest_run_open: ({ p_run }) => {
      const r = D.run; assert.equal(p_run, r.id);
      const ready = (l) => r.readers.filter((q) => q.state === "ready" && q.lang === l).map((q) => q.contact).sort();
      return { stage: r.stage, day: DAY, why: why(), ready: { en: ready("en"), ar: ready("ar") }, off: ["en", "ar"].filter((l) => r.readers.some((q) => q.state === "ready" && q.lang === l && (D.off || D.out.has(q.comm)))), to_delete: [...D.contacts.values()].filter((k) => Math.max(k.waiting ?? 0, k.seen) >= r.started && !wanted(k)).length };
    },
    jc_digest_run_give: ({ p_run, p_limit }) => {
      const r = open(p_run); if (r?.stage !== "handing") return { readers: [], left: 0, why: "stage" };
      const out = [];
      if (!why()) for (const q of r.readers.filter((x) => x.state === "waiting").slice(0, Math.min(p_limit, 50))) {
        if (!still(q)) { q.state = "over"; continue; }
        const p = D.people.get(q.user); if (p.quiet) { q.state = "over"; continue; }      // nothing new for them
        Object.assign(q, { state: "given", holds: true, unanswered: true, given: true, contact: known(q.user)?.id ?? null });
        out.push({ id: q.id, address: p.address, contact: q.contact, how: p.how, lang: p.lang, day: p.how === "weekly" ? 2 : null, code: p.code, community: "town-" + p.comm, sections: p.sections });
      }
      return { readers: out, left: r.readers.filter((x) => x.state === "waiting").length, ...(why() && { why: why() }) };
    },
    jc_digest_run_answers: ({ p_run, p_results }) => {
      const r = open(p_run); let n = 0; if (!r) return 0;
      for (const x of p_results) {
        assert.ok(["ready", "failed"].includes(x.result));
        const q = r.readers.find((y) => y.id === x.id && y.given), id = typeof x.contact === "string" ? x.contact : null;
        if (!q || !(q.state === "given" || q.unanswered || (id && id !== q.contact))) continue;
        let mixed = false;
        if (id) {
          mixed = [...D.contacts.values()].some((k) => k.id === id && k.user !== q.user && k.user !== undefined && k.user !== null) || r.readers.some((y) => y !== q && y.contact === id) || (D.contacts.has(id) && D.contacts.get(id).user == null);
          if (mixed) D.mixed = true;
          else { for (const k of D.contacts.values()) if (k.user === q.user && k.id !== id) { k.user = null; k.waiting ??= o.clock(); } D.known(id, q.user); if (q.holds && q.contact && q.contact !== id) r.readers.push({ ...q, id: q.id + "x", user: null, state: "over", unanswered: false }); }
        }
        const ok = q.state === "given" && x.result === "ready" && id && !mixed;
        if (!ok && ["given", "ready"].includes(q.state) && D.people.get(q.user)?.on) note(q, "failed");       // who unsubscribed is nobody's failure
        Object.assign(q, { contact: id ?? q.contact, state: ok ? "ready" : "over", holds: true, unanswered: false }); if (ok) n++;
      }
      return n;
    },
    jc_digest_run_check: ({ p_run }) => {
      const r = open(p_run); if (r?.stage !== "handing") return { go: false, readers: 0, out: [], unanswered: [], why: "stage" };
      for (const q of r.readers) if (q.state !== "over" && (!still(q) || (q.state === "ready" && !(D.contacts.has(q.contact) && wanted(D.contacts.get(q.contact)))))) q.state = "over";
      const ready = r.readers.filter((q) => q.state === "ready"), go = !why() && ready.length > 0;
      for (const q of r.readers) if (["waiting", "given"].includes(q.state) || (q.state === "ready" && !go)) { q.state = "over"; note(q, "failed"); }
      r.stage = go ? "sending" : "emptying"; D.checked = (D.checked ?? 0) + (go ? 1 : 0);
      return { go, readers: go ? ready.length : 0, out: [], unanswered: [], ...(!go && { why: why() ?? "nobody" }) };
    },
    // DIG-b5: right before Send. Whoever isn't wanted any more is out, neither sent nor failed
    jc_digest_run_last: ({ p_run, p_lang }) => {
      assert.ok(["en", "ar"].includes(p_lang));
      const r = open(p_run); if (r?.stage !== "sending") return { why: "stage", ready: [] };
      if (["held", "off"].includes(why())) return { why: why(), ready: [] };
      const mine = () => r.readers.filter((q) => q.state === "ready" && q.lang === p_lang);
      for (const q of mine()) if (!still(q) || !(D.contacts.has(q.contact) && D.contacts.get(q.contact).user === q.user && wanted(D.contacts.get(q.contact)))) q.state = "over";
      if (!r.readers.some((q) => q.state === "ready")) r.stage = "emptying";
      return { why: why(), ready: mine().map((q) => q.contact).sort() };
    },
    jc_digest_run_result: ({ p_run, p_how, p_lang, p_result }) => {
      const r = open(p_run); if (r?.stage !== "sending") return 0;
      const rows = r.readers.filter((q) => q.state === "ready" && q.how === p_how && (p_lang === null || q.lang === p_lang));
      for (const q of rows) { q.state = "over"; note(q, p_result); }
      if (!r.readers.some((q) => q.state === "ready")) r.stage = "emptying";
      return rows.length;
    },
    jc_digest_run_emptied: ({ p_run, p_results }) => {
      const r = open(p_run); if (r?.stage !== "emptying") return { finished: D.run?.stage === "done", left: [] };
      for (const q of r.readers.filter((x) => x.holds)) {
        const told = p_results.filter((x) => x.id === q.id), done = told.length > 0 && told.every((x) => x.result !== "failed");
        q.holds = !done && (q.unanswered || !q.contact || D.contacts.has(q.contact)); if (told.length) q.tried = o.clock();
      }
      const left = r.readers.filter((q) => q.holds).sort((a, b) => (a.tried ?? 0) - (b.tried ?? 0)).slice(0, 100).map((q) => ({ id: q.id, contact: q.contact, answered: !q.unanswered }));
      if (!left.length) r.stage = "done";
      return { finished: !left.length, left };
    },
    jc_digest_contacts_due: ({ p_limit }) => due().slice(0, p_limit).map((k) => k.id),
    jc_digest_contacts_done: ({ p_results }) => { for (const x of p_results) { const k = D.contacts.get(x.id); if (k && !wanted(k)) { if (x.result === "failed") k.tried = o.clock(); else D.contacts.delete(x.id); } } return p_results.length; },
    jc_digest_strangers: ({ p_ids }) => p_ids.filter((i) => !D.contacts.has(i)).length,
    jc_digest_contacts_seen: ({ p_ids }) => { for (const i of p_ids) { if (!D.contacts.has(i)) D.known(i, null); const k = D.contacts.get(i); if (!wanted(k)) { k.seen = o.clock(); k.waiting ??= o.clock(); } } return 0; },
    jc_digest_unsubscribed: ({ p_ids }) => { D.marked.push(...p_ids); return unsubscribe(p_ids, Infinity); },
    jc_digest_checked: ({ p_at, p_unsubscribed, p_left }) => { D.check = false; D.left = p_left; return unsubscribe(p_unsubscribed, Date.parse(p_at)); },
    jc_digest_alarm: ({ p_what }) => { D.alarms.push(p_what); return null; }, jc_digest_refused: ({ p_why }) => { D.refused.push(p_why); D.held = "refused"; return null; },
  };
  D.rpc = (fn, a) => { assert.ok(rpcs[fn], "no such function: " + fn); return structuredClone(rpcs[fn](a ?? {})) ?? null; };
  return D;
}

const FREE = /^(GET|DELETE) \/(contacts|segments|broadcasts)\/[^/?]+$|^GET \/(contacts|segments|segments\/[^/?]+\/contacts|broadcasts|webhooks|contact-properties)\?limit=100(&after=[^&]+)?$|^(POST|DELETE) \/contacts\/[^/?]+\/segments\/[^/?]+$|^POST \/(contacts|segments|contact-properties|broadcasts|broadcasts\/[^/]+\/(send|cancel))$|^PATCH \/contacts\/c-\d+$/;
// what a call may hold. Never an address on a contact that is there, "unsubscribed", or a block lifted (row 16)
const MAY = { "POST /contacts": ["email", "last_name", "properties", "segments"], PATCH: ["last_name", "properties"], "POST /segments": ["name"], "POST /contact-properties": ["key", "type"], "POST /broadcasts": ["name", "segment_id", "from", "reply_to", "subject", "html", "text"] };
export function allowed(method, url, body) {
  const path = url.slice(API.length);
  assert.match(method + " " + path, FREE);
  assert.doesNotMatch(path, /suppressions/);
  const keys = Object.keys(body ? JSON.parse(body) : {}), may = MAY[`${method} ${path}`] ?? MAY[method] ?? [];
  assert.deepEqual(keys.filter((k) => !may.includes(k)), [], `${method} ${path} holds more than it may`);
}

/* one morning over several starts.
   fault: { n, how } for the nth call of the whole morning, database and Resend together, or { on, how } for every call of that name: "dies before" | "dies after" | "lost" | a function giving Resend's answer
   web(is, at): another answer for a call, is = "GET /contacts/c-1"; before(name): something happens just before a call */
export function morning(list, { db: make = commons, marks, early = false } = {}) {
  const w = { clock: T0, n: 0, order: [], said: [], calls: [], times: [], answered: [], faults: [], web: null, before: null, step: 10, slow: null };
  const o = { clock: () => w.clock };
  w.at = resend(o); w.at.early = w.at.tied = early; w.db = make(o, list); w.people = list; w.marks = marks;
  const secrets = () => [KEY, NONCE, "home.test", "Lamp ", ...list.map((p) => p.code)];
  w.start = async () => {
    let dead = false, die;
    const died = new Promise((r) => { die = () => { dead = true; r("dead"); return new Promise(() => {}); }; }), never = () => new Promise(() => {}), t0 = w.clock, mine = [], mineWeb = [];
    const doIt = async (name, real) => {
      if (dead) return never();
      const n = ++w.n, hit = w.faults.find((f) => f.n === n || f.on === name)?.how;
      w.order.push(name); mine.push(name);
      await w.before?.(name, w);
      if (hit === "dies before") return die();
      if (typeof hit === "function" && name.includes(" ")) return hit();
      const r = await real();
      if (dead) return never();
      if (hit === "dies after") return die();
      if (hit === "lost") throw new TypeError("lost n1@home.test");
      return r;
    };
    const seen = watched((fn, args) => doIt(fn, async () => { try { return { error: null, data: await w.db.rpc(fn, args) }; } catch (e) { if (e.code === "ERR_ASSERTION") throw w.broken = e; return { error: { message: String(e) }, data: null }; } }));
    const fetch = async (url, init) => {
      const method = init.method ?? "GET", path = decodeURIComponent(url.slice(API.length)).replace(/\?.*/, ""), is = `${method} ${path}`;
      if (dead) return never();
      try { if (!/^\/(suppressions|emails)/.test(path)) allowed(method, url, init.body); assert.equal(new Headers(init.headers).get("authorization"), "Bearer " + KEY); } catch (e) { w.broken ??= e; }
      if (!/^\/(suppressions|emails)/.test(path)) { mineWeb.push(w.clock); w.times.push(w.clock); } w.clock += w.step;
      w.calls.push({ is, body: init.body && JSON.parse(init.body) });
      if (w.slow) await w.slow();
      w.answered.push(init.body ? JSON.parse(init.body).email : null);
      return doIt(is, async () => { try { return await w.web?.(is, w) ?? w.at.answer(method, url, init); } catch (e) { if (!(e instanceof TypeError)) w.broken ??= e; throw e; } });
    };
    const req = new Request("https://x.test/functions/v1/jc-email-send", { method: "POST", headers: { "x-jc-cron": NONCE } });
    let text = "";
    const { said } = await seen.run(async (log) => {
      const r = await Promise.race([died, handle(req, { db: seen.db, fetch, log, now: () => w.clock, wait: async (ms) => { w.clock += ms; }, ...(marks !== undefined && { marks }) }, (d, k, s) => work(d, k, s, run))]);
      if (r !== "dead") text = await r.text();
    });
    w.said.push(...said);
    if (w.broken) throw w.broken;
    // row 24: nothing readable is said, handed to the database, or handed back
    for (const s of secrets()) { assert.ok(!(said.join("\n") + text).includes(s), "said: " + s); assert.ok(!JSON.stringify(seen.calls.filter(([fn]) => fn !== "jc_cron_nonce_use")).includes(s), "to the database: " + s); }
    assert.doesNotMatch(said.join("\n") + text, /\b[cbs]-\d/, "said: an id at Resend");
    for (let i = 1; i < mineWeb.length; i++) assert.ok(mineWeb[i] - mineWeb[i - 1] >= GAP_MS, "calls too close");
    for (const x of mineWeb) assert.ok(x - t0 < LAST_CALL_MS, "a call after 100 seconds");
    return { dead, said, order: mine, seconds: (w.clock - t0) / 1000, work: text && JSON.parse(text).work };
  };
  // a start a minute, as the database calls it. A dead start's lease runs out first
  w.play = async (max = 60) => { for (let i = 0; i < max; i++) { const r = await w.start(); w.starts = i + 1; w.at.tick(); if (w.db.stage() === "done" && !r.order.some((x) => x.includes(" "))) return w; w.clock += 60000; } return w; };
  /* the day after: first the daily check with what it has deleted, until nothing waits, then a new morning */
  w.nextDay = async () => {
    w.clock += 23 * 3600000; w.db.check = true; w.db.due = false;
    for (let i = 0; i < 10; i++) { const r = await w.start(); w.clock += 60000; if (!r.order.some((x) => x.includes(" "))) break; }
    assert.equal(w.db.check, false, "the daily check got to its end");
    w.db.due = true; w.db.ran = 0; w.db.nextRun++; w.db.recorded.clear(); w.db.alarms.length = 0; w.at.mails.length = 0; w.at.pressed.length = 0;
    await w.play(); return w;
  };
  w.mails = () => w.at.mails.map((m) => m.to);
  /* what must hold whatever happened. finished: the run got to its end */
  w.sound = (at = "") => {
    w.at.tick();
    const by = new Map(list.map((p) => [p.address, p])), got = new Map();
    for (const m of w.at.mails) {
      const p = by.get(m.to); assert.ok(p, at + ": an email to a stranger");
      got.set(p.id, (got.get(p.id) ?? 0) + 1);
      assert.deepEqual(m.values, digestOf(p), `${at}: ${m.to} got another text`);
      assert.ok(m.send.endsWith(" " + p.lang), at + ": in the other language");
    }
    for (const [id, n] of got) { assert.equal(n, 1, at + ": two emails"); assert.ok(["sent", "unknown"].includes(w.db.recorded.get(id)), `${at}: got one, recorded as ${w.db.recorded.get(id)}`); }
    for (const [id, what] of w.db.recorded) if (what === "sent") assert.equal(got.get(id), 1, at + ": recorded as sent, got none");
    assert.equal(new Set(w.at.pressed).size, w.at.pressed.length, at + ": Send pressed twice");
    assert.ok(!w.at.twice, at + ": a second Broadcast while the first was still there");
    assert.ok(!w.db.mixed, at + ": an id taken for somebody else's");
    if (w.db.stage() === "done") {
      assert.deepEqual([[...w.at.contacts.values()].filter(hasText).map((c) => c.id), [...w.at.segments.values()].map((s) => s.name).filter((n) => n.startsWith("Commons run"))], [[], []], at + ": finished, and text or a list is left");
    }
    return w;
  };
  return w;
}
