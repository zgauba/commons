// One morning's digest (docs/plans/DIG-b4-contract.md rows 10, 14 to 17, 19 to 22, 24), with the pretend Resend and database of morning.mjs. Row 18, stopped at
// every call, is in stops.test.mjs, so that the two run side by side. In every start here morning.mjs also checks: no address changed, no "unsubscribed" written,
// no block lifted, nothing readable said, 8 calls a second at most, none after 100 seconds; and sound(): one email each at most, everyone's own text, and what
// Commons recorded fits what Resend did. Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { digestOf, hasText, json, morning, no, people, person, T0 } from "./morning.mjs";
import { KEYS, MARKS } from "../../supabase/commons/functions/jc-email-send/run.ts";
import { runName } from "../../supabase/commons/functions/jc-email-send/contacts.ts";

const lostOn = (is) => (x) => { if (x === is) throw new TypeError("lost n1@home.test"); };
const all = (w, what) => [...w.db.recorded.values()].every((x) => x === what);
const count = (w, re) => w.order.filter((x) => re.test(x)).length;
/* played on until the lists are made and the first readers are handed over, then stop before the last check */
const names = (w) => w.mails().sort();
const known = (w, p, more, props) => { const c = w.at.put(p.address, more, props); w.db.known(c.id, p.id); return c; };
// answers in any order: while one waits, the other lanes go on
const shuffle = (w, seed = 7) => { let x = seed; w.slow = async () => { x = (x * 1103515245 + 12345) % 2147483648; for (let i = (x >> 16) % 6; i > 0; i--) await new Promise(setImmediate); }; };

test("row 14: 50 readers, answers in any order: everyone gets their own text and nobody else's", async () => {
  for (const seed of [1, 7, 42]) {
    const list = people(50), w = morning(list); shuffle(w, seed);
    for (const p of list.filter((_, i) => i % 2)) known(w, p, {}, digestOf(list[0]));                 // half are there, with somebody's old text on them
    let looked = 0;
    w.before = (is) => {                                                                              // the moment of the last check: what is on every contact
      if (is !== "jc_digest_run_check" || looked++) return;
      for (const p of list) { const c = w.at.contacts.get(w.at.idOf(p.address)), want = digestOf(p); for (const k of KEYS) assert.equal(c.properties[k] ?? "", want[k], p.address + " " + k); assert.equal(c.last_name, "run 12"); }
    };
    await w.play(); w.sound("seed " + seed);
    assert.deepEqual([looked, w.mails().length, all(w, "sent"), w.db.stage(), w.db.alarms, w.said], [1, 50, true, "done", [], []]);
    assert.notDeepEqual(w.answered.filter(Boolean), list.filter((_, i) => !(i % 2)).map((p) => p.address), "they did come out of order");
  }
});

test("row 14: one digest that can't be written is that reader's alone, and answers are reported ten at a time", async () => {
  const list = people(50); list[4].sections = [{ key: "marketplace", lines: [{ kind: "no such kind", ref: list[0].id, title_en: "Lamp of nobody" }] }];
  const w = morning(list), told = [], rpc = w.db.rpc; w.db.rpc = (fn, a) => { if (fn === "jc_digest_run_answers") told.push(a.p_results.length); return rpc(fn, a); };
  await w.play(); w.sound();                                          // what is said holds no address: looked at in every start
  assert.deepEqual([w.mails().length, names(w).includes(list[4].address), w.db.recorded.get(list[4].id), w.said, told, w.db.stage()], [49, false, "failed", ["jc-email-send: a digest could not be written"], [10, 10, 10, 10, 10], "done"]);
});

test("row 15: read back before it counts: a value missing, old or changed, or the run mark, and that reader alone gets nothing", async () => {
  const long = person(3, { sections: [{ key: "marketplace", lines: Array.from({ length: 60 }, (_, k) => ({ kind: "market_ended", ref: person(9).id, title_en: "Lamp " + k + " with a long name, to fill the pieces" })), more: 0 }] });
  { // long yesterday, short today: what isn't used is cleared, not left out
    const list = people(3), w = morning(list), c = known(w, list[2], { last_name: "run 11" }, digestOf(long));
    assert.ok(Object.values(digestOf(long)).filter(Boolean).length > Object.values(digestOf(list[2])).filter(Boolean).length);
    await w.play(); w.sound("short after long");
    const sent = w.calls.find((x) => x.is === "PATCH /contacts/" + c.id).body.properties;
    assert.deepEqual([Object.keys(sent), Object.values(sent).includes(""), w.mails().length], [KEYS, false, 3]);
  }
  const bend = { "a value changed": (c) => { c.properties.jc_h02 = "another's"; }, "a value missing": (c) => { delete c.properties.jc_t01; }, "an old one left": (c) => { c.properties.jc_h20 = "yesterday"; }, "no mark": (c) => { c.last_name = null; }, "an old mark": (c) => { c.last_name = "run 11"; }, "another address": (c) => { c.email = "x@home.test"; } };
  for (const [name, how] of Object.entries(bend)) for (const there of [true, false]) {
    const list = people(4), w = morning(list), id = w.at.idOf(list[1].address); if (there) known(w, list[1]);
    // changed after it was written, before it is read back
    const to = there ? `POST /contacts/${id}/segments/s-1` : "POST /contacts"; let done = 0;
    w.web = (is, x) => { if (!done && is === "GET /contacts/" + id && w.order.includes(to) && hasText(x.at.contacts.get(id) ?? { properties: {} })) { done = 1; how(x.at.contacts.get(id)); } };
    await w.play(); if (name !== "another address") w.sound(name);
    assert.deepEqual([done, w.mails().length, names(w).includes(list[1].address), w.db.recorded.get(list[1].id), w.db.stage()], [1, 3, false, "failed", "done"], `${name}, there: ${there}`);
  }
});

test("row 16: every kind of contact; one that is there unasked is deleted, that is reported, and only then a new one is made", async () => {
  const [a, b, c, d, e, f, g] = people(7), w = morning([a, b, c, d, e, f, g]), old = digestOf(person(50));
  known(w, a);                                                                                        // known
  w.db.known(w.at.idOf(b.address), b.id);                                                             // known, gone at Resend. c: none known
  w.at.put(d.address, {}, old);                                                                       // none known, one is there
  w.at.put(e.address, { unsubscribed: true }, old);                                                   // the same, unsubscribed from before
  known(w, f, { unsubscribed: true });                                                                // known and unsubscribed: their own wish
  const x = w.at.put(g.address, { unsubscribed: true }, old); w.db.known(x.id, g.id, { old: true, tried: T0 });       // off and on again, and the deletion had failed (row 6)
  await w.play(); w.sound();
  assert.deepEqual(names(w), [a, b, c, d, e, g].map((p) => p.address).sort());
  assert.deepEqual([[...new Set(w.db.marked)], w.db.recorded.get(f.id), w.db.people.get(f.id).on, w.db.stage(), w.db.alarms], [[w.at.idOf(f.address)], undefined, false, "done", []]);
  assert.ok(!w.calls.some((y) => y.is.startsWith("PATCH") && y.is.endsWith(w.at.idOf(f.address)) && Object.values(y.body.properties).some(Boolean)), "no text for whoever unsubscribed");
  for (const p of [d, e, g]) {
    const id = w.at.idOf(p.address), del = w.order.indexOf("DELETE /contacts/" + id), told = w.order.indexOf("jc_digest_contacts_done", del), made = w.calls.findIndex((y) => y.is === "POST /contacts" && y.body.email === p.address);
    const madeAt = w.order.flatMap((o, i) => (o.includes(" ") ? [i] : []))[made];
    assert.ok(del > 0 && told > del && madeAt > told, "deleted, reported, made: " + p.address);
  }
  // the deletion fails, or can't be reported: no new one is made, and that reader gets nothing
  for (const how of ["delete", "report"]) {
    const list = people(3), v = morning(list), o = v.at.put(list[1].address, { unsubscribed: true }); if (how === "delete") v.at.undeletable.add(o.id);
    let n = 0; const rpc = v.db.rpc; v.db.rpc = (fn, y) => { if (how === "report" && fn === "jc_digest_contacts_done" && n++ < 2) throw new Error("no"); return rpc(fn, y); };
    await v.play(8); v.sound(how);
    assert.deepEqual([v.calls.some((y) => y.is === "POST /contacts" && y.body.email === list[1].address), v.db.recorded.get(list[1].id), v.mails().length], [false, "failed", 2], how);
  }
  { // the contact Commons knows now has another address: nothing at all is written to it
    const list = people(3), v = morning(list), o = known(v, list[1]); o.email = "x@home.test"; await v.play(); v.sound("another address");
    const first = v.order.indexOf("jc_digest_run_check");
    assert.deepEqual([v.order.slice(0, first).filter((y) => y.includes(o.id)), v.mails().length, v.db.recorded.get(list[1].id)], [["GET /contacts/" + o.id], 2, "failed"]);
  }
  // Resend answers "made" for an address that has a contact, and leaves it as it was (what K4 looks at): read back, it doesn't match
  const list = people(2), v = morning(list); let hid = 0;
  v.at.put(list[0].address, {}, old);
  v.web = (is) => (is === "GET /contacts/" + list[0].address && !hid++ ? no(404, "not_found") : undefined);
  await v.play(); v.sound("twin");
  assert.deepEqual([v.mails(), v.db.recorded.get(list[0].id)], [[list[1].address], "failed"]);
});

test("row 17: the lists hold exactly those Commons names, id by id, or nothing is sent and the owner is told", async () => {
  const at = (lang) => (lang === "en" ? "s-1" : "s-2");
  // changed after the last check: a stranger too many is taken off, a missing one stops everything, also when the number is right
  for (const [name, change, sent] of [
    ["one too many", (w) => w.at.segments.get(at("en")).members.add(w.at.put("other@home.test").id), 8], ["fifteen too many", (w) => { for (let i = 0; i < 15; i++) w.at.segments.get(at("ar")).members.add(w.at.put(`o${i}@home.test`).id); }, 8],
    ["one missing", (w) => w.at.segments.get(at("en")).members.delete("c-1"), 0], ["swapped: one missing, one too many", (w) => { const m = w.at.segments.get(at("en")).members; m.delete("c-1"); m.add(w.at.put("other@home.test").id); }, 0],
    ["on the other language's list", (w) => { w.at.segments.get(at("en")).members.delete("c-1"); w.at.segments.get(at("ar")).members.add("c-1"); }, 0], ["on both lists", (w) => w.at.segments.get(at("ar")).members.add("c-1"), 8],
    ["a list is gone", (w) => w.at.segments.delete(at("ar")), 0], ["two lists with one name", (w) => w.at.segment(runName(12, "en")), 0]]) {
    const w = morning(people(8)); let once = 0;
    w.before = (is) => { if (is === "jc_digest_run_check" && !once++) change(w); };
    await w.play(); w.sound(name);
    assert.deepEqual([w.mails().length, w.db.alarms, all(w, sent ? "sent" : "failed"), w.at.pressed.length, w.db.stage(), w.db.recorded.size], [sent, sent ? [] : ["count"], true, sent ? 2 : 0, "done", 8], name);
  }
  // taking a stranger off fails: still there when read again
  const w = morning(people(8)); let once = 0;
  w.before = (is) => { if (is === "jc_digest_run_check" && !once++) w.at.segments.get("s-1").members.add(w.at.put("other@home.test").id); };
  w.web = (is) => (/^DELETE \/contacts\/.*\/segments/.test(is) ? no(500, "") : undefined);
  await w.play(); w.sound();
  assert.deepEqual([w.mails(), w.db.alarms], [[], ["count"]]);
  // Resend says it is off the list and it isn't, while another is missing: the number is right, the names aren't
  const u = morning(people(8)); once = 0;
  u.before = (is) => { if (is === "jc_digest_run_check" && !once++) { const m = u.at.segments.get("s-1").members; m.delete("c-1"); m.add(u.at.put("other@home.test").id); } };
  u.web = (is) => (/^DELETE \/contacts\/.*\/segments/.test(is) ? json(200, { deleted: true }) : undefined);
  await u.play(); u.sound();
  assert.deepEqual([u.mails(), u.db.alarms, u.at.pressed], [[], ["count"], []]);
  // turned off between the hand-over and the last check: not named, so taken off
  const v = morning(people(8)); once = 0;
  v.before = (is) => { if (is === "jc_digest_run_check" && !once++) v.db.people.get(v.people[0].id).on = false; };
  await v.play(); v.sound();
  assert.deepEqual([v.mails().length, names(v).includes("n1@home.test"), v.db.alarms], [7, false, []]);
});

test("row 19: a stop is a stop: held, switched off or late before each call of the morning", async () => {
  const clean = morning(people(6)); await clean.play();
  const pressed = clean.order.findIndex((x) => x.endsWith("/send")) + 1, second = clean.order.findLastIndex((x) => x.endsWith("/send")) + 1, check = clean.order.indexOf("jc_digest_run_check") + 1, sentBy = clean.order.indexOf("jc_digest_run_result") + 1, looks = clean.order.indexOf("GET /broadcasts") + 1;
  assert.ok(check < pressed && pressed < second && second < sentBy);
  for (const stop of ["held", "off", "late"]) for (let n = 1; n <= clean.n; n++) {
    const w = morning(people(6)); let k = 0;
    w.at.stuck = true; w.before = () => { if (++k === n) w.db[stop] = stop === "held" ? "by_hand" : true; if (k > sentBy + 3) w.at.stuck = false; };
    await w.play(12); const at = `${stop} before ${n} ${w.order[n - 1]}`; w.sound(at);
    // the look right before Send is the last one: held between the last check and it, nothing goes. 12:00 is only the last check's limit
    if (stop === "late" ? n <= check : n < pressed) assert.deepEqual([w.at.pressed, w.mails()], [[], []], at);
    else if (stop !== "late" && n < second) assert.equal(w.at.pressed.length, 1, at);
    else assert.equal(w.at.pressed.length, 2, at);
    if (stop !== "late" && n > second && n < looks) assert.ok(all(w, "unknown") && w.order.some((x) => x.endsWith("/cancel")), at + ": cancelled while sending");
  }
  { // held between the draft and Send: the draft is gone in the same start, not a minute later
    const w = morning(people(6)); w.before = (is) => { if (is === "POST /broadcasts") w.db.held = "by_hand"; };
    const r = await w.start(); assert.deepEqual([w.at.sends.size, w.at.pressed, r.order.filter((x) => x.includes("/broadcasts")).map((x) => x.split("/")[0].trim())], [0, [], ["POST", "DELETE"]]);
  }
  // one reader's Off: no email, also between the last check and Send (since DIG-b5, below)
  for (const fn of ["jc_digest_run_give", "jc_digest_run_answers", "jc_digest_run_check", "POST /broadcasts"]) {
    const w = morning(people(6)); let once = 0;
    w.before = (is) => { if (is === fn && !once++) w.db.people.get(w.people[0].id).on = false; };
    await w.play(); w.sound(fn);
    assert.deepEqual([names(w).includes("n1@home.test"), w.mails().length], [false, 5], fn);
  }
});

// ---------- DIG-b5, docs/plans/DIG-b5-gaps-contract.md rows 1 to 3 (numbers in the names below are that contract's) ----------
/* the calls of an undisturbed morning: the last check, and Send for each language. From one to the other is where the two gaps were */
const calls = async (make) => { const w = make(); await w.play(); const at = (re) => w.order.findIndex((x) => re.test(x)) + 1; return { check: at(/^jc_digest_run_check$/), en: at(/\/send$/), ar: w.order.findLastIndex((x) => x.endsWith("/send")) + 1, order: w.order }; };
const before = (w, n, what) => { let k = 0; w.before = () => { if (++k === n) what(w); }; };
const drafts = (w) => [...w.at.sends.values()].filter((b) => b.status === "draft").length;
const TWO = { "both in both languages": (i) => ({ comm: i % 3 ? "a" : "b" }), "b has all the Arabic readers": (i) => ({ comm: i % 4 ? "a" : "b" }), "b has all the English ones": (i) => ({ comm: i % 4 ? "b" : "a" }) };

test("b5 row 1: a community switched off at any call between the last check and Send, another one still on: none of its readers gets an email, all the others do", async () => {
  for (const early of [false, true]) for (const [name, more] of Object.entries(TWO)) {      // early: Resend fixes who gets it when the draft is made
    const make = () => morning(people(12, more), { early }), at = await calls(make); assert.ok(at.check < at.en && at.en < at.ar);
    for (let n = at.check + 1; n <= at.ar; n++) {
      const w = make(); before(w, n, () => w.db.out.add("b")); await w.play(); const is = `${name}, before ${n} ${at.order[n - 1]}`; w.sound(is);
      // Send itself is the moment that stays: the answer has been given
      const want = w.people.filter((p) => p.comm === "a" || n >= at[p.lang]).map((p) => p.address).sort();
      assert.deepEqual(names(w), want, is);
      assert.deepEqual([w.db.recorded.size, all(w, "sent"), w.db.alarms, w.db.stage(), drafts(w), w.said], [want.length, true, [], "done", 0, []], is + ": neither sent nor failed, no alarm");
      assert.equal(w.at.pressed.length, new Set(w.people.filter((p) => want.includes(p.address)).map((p) => p.lang)).size, is);
    }
  }
});

test("b5 row 2: a community switched off while Resend is sending: cancelled at the next look, only where it has readers, and the owner is told", async () => {
  const sending = async (more) => { const w = morning(people(12, more)); w.at.stuck = true; await w.start(); assert.equal(w.at.pressed.length, 2); w.clock += 60000; return w; };
  const cancels = (w) => count(w, /\/cancel$/), by = (w, lang) => [...new Set(w.people.filter((p) => p.lang === lang).map((p) => w.db.recorded.get(p.id)))];
  for (const [name, more, langs] of [["both languages", TWO["both in both languages"], ["en", "ar"]], ["Arabic only", TWO["b has all the Arabic readers"], ["ar"]]]) {
    const w = await sending(more); w.db.out.add("b"); await w.start();
    assert.deepEqual([cancels(w), by(w, "en"), by(w, "ar"), w.db.alarms], [langs.length, [langs.includes("en") ? "unknown" : undefined], ["unknown"], ["count"]], name);
    w.at.stuck = false; await w.play(); w.sound(name); assert.deepEqual([w.db.stage(), by(w, "en"), w.db.alarms], ["done", [langs.includes("en") ? "unknown" : "sent"], ["count"]], name);
  }
  { // refused: it waits, and no text is cleared
    const w = await sending(TWO["both in both languages"]); w.db.out.add("b"); w.web = (is) => (is.endsWith("/cancel") ? no(500, "") : undefined); await w.start(); w.clock += 60000; await w.start();
    assert.deepEqual([w.db.recorded.size, [...w.at.contacts.values()].every(hasText), w.db.stage()], [0, true, "sending"]); w.web = null; await w.play(); w.sound(); assert.ok(all(w, "unknown") && w.db.recorded.size === 12);
  }
  { // Resend was quicker
    const w = await sending(TWO["both in both languages"]); w.at.stuck = false; w.at.tick(); w.db.out.add("b"); await w.play(); w.sound(); assert.deepEqual([w.mails().length, all(w, "sent"), cancels(w), w.db.alarms], [12, true, 0, []]);
  }
  for (const what of [(w) => w.db.gone(w.people[0].id), (w) => { w.db.people.get(w.people[0].id).on = false; }]) {      // one person stops nobody else's
    const w = await sending(TWO["both in both languages"]); what(w); await w.start(); assert.deepEqual([cancels(w), w.db.recorded.size], [0, 0]); w.at.stuck = false; await w.play(); assert.deepEqual([w.db.alarms, w.db.stage()], [[], "done"]);
  }
});

test("b5 row 3: an account deleted at any call between the last check and Send: no email to them, everybody else gets theirs. Off, paused, or Daily to Weekly: the same", async () => {
  for (const early of [false, true]) {
  const make = () => morning(people(6), { early }), at = await calls(make);
  const WAYS = { deleted: (w, p) => w.db.gone(p.id), off: (w, p) => { w.db.people.get(p.id).on = false; }, paused: (w, p) => { w.db.people.get(p.id).paused = "reported"; }, "Daily to Weekly": (w, p) => { w.db.people.get(p.id).how = p.how === "daily" ? "weekly" : "daily"; } };
  for (const [way, what] of Object.entries(WAYS)) for (const i of [0, 3]) {      // one English reader of five; the only Arabic one
    for (let n = at.check + 1; n < at[people(6)[i].lang]; n++) {
      const w = make(), p = w.people[i]; before(w, n, () => what(w, p)); await w.play(); const is = `${way}, n${i + 1}, before ${n} ${at.order[n - 1]}`; w.sound(is);
      assert.deepEqual(names(w), w.people.filter((x) => x !== p).map((x) => x.address), is);
      assert.deepEqual([w.db.recorded.has(p.id), all(w, "sent"), w.db.alarms, w.db.stage(), drafts(w)], [false, true, [], "done", 0], is);
    }
  }
  }
});

test("b5 row 3: somebody leaves after the draft: it is deleted before a new one is made, and only the new one is sent", async () => {
  for (const early of [false, true]) {
    const w = morning(people(5, () => ({ lang: "en" })), { early }); let n = 0; w.before = (is) => { if (is === "POST /broadcasts" && n < 2) w.db.gone(w.people[n++].id); }; await w.play(); w.sound();
    assert.deepEqual([names(w), w.order.filter((x) => /broadcasts|_last|^DELETE .contacts.*segments/.test(x)).slice(0, 14).map((x) => x.replace(/\/(c|s|b)-\d+/g, "/$1"))], [["n3@home.test", "n4@home.test", "n5@home.test"],
      ["jc_digest_run_last", "POST /broadcasts", "jc_digest_run_last", "DELETE /broadcasts/b", "DELETE /contacts/c/segments/s", "POST /broadcasts", "jc_digest_run_last", "DELETE /broadcasts/b", "DELETE /contacts/c/segments/s", "POST /broadcasts", "jc_digest_run_last", "POST /broadcasts/b/send", "GET /broadcasts", "GET /broadcasts"]]);
  }
});

test("row 20: waiting: every state in Resend's docs, one unknown, 60 minutes, two with one name, one language only", async () => {
  /* both languages pressed, then the English one is as said */
  const play = async (state, { minutes = 1, web, more } = {}) => {
    const w = morning(people(8)); w.at.stuck = true; w.web = web;
    await w.start(); assert.equal(w.at.pressed.length, 2);
    const b = [...w.at.sends.values()].find((x) => x.name.endsWith("en"));
    if (state) { if (state === "sent") { w.at.stuck = false; w.clock += 6000; w.at.tick(); w.at.stuck = true; } else b.status = state; }
    more?.(w, b);
    w.clock = T0 + minutes * 60000 + 3000;
    await w.start();
    return [w, w.db.recorded.get(w.people[0].id), b, w.db.recorded.get(w.people[3].id)];
  };
  for (const [state, minutes, want, cancelled] of [["sent", 1, "sent", 0], ["queued", 1, undefined, 0], ["queued", 59, undefined, 0], ["queued", 61, "unknown", 1], ["canceled", 1, "unknown", 0], ["scheduled", 1, "failed", 0], ["paused", 1, "unknown", 1], ["sending", 1, undefined, 1], [undefined, 1, undefined, 0]]) {
    const [w, got] = await play(state, { minutes });
    assert.deepEqual([got, w.order.filter((x) => x.endsWith("/cancel")).length > 0], [want, cancelled > 0], `${state} after ${minutes}`);
    assert.equal(w.at.pressed.length, 2);
    w.at.stuck = false; await w.play(); w.at.pressed.length = 2; w.sound(state);
    assert.equal(w.db.stage(), "done");
  }
  { // daily and weekly of a language together
    const [w] = await play("sent"); assert.deepEqual([...new Set(w.people.filter((p) => p.lang === "en").map((p) => p.how + w.db.recorded.get(p.id)))].sort(), ["dailysent", "weeklysent"]);
  }
  { // a date that can't be read is over the hour: better cancelled than waited for without end
    const [, got] = await play("queued", { more: (_w, b) => { b.created_at = "soon"; } }); assert.equal(got, "unknown");
  }
  { // cancelling fails: asked again each minute, also after the hour; "unknown" only once nobody can wait any longer (failures.test.mjs)
    const bad = (is) => (is.endsWith("/cancel") ? no(500, "") : undefined);
    const [w, first] = await play("queued", { web: bad, more: (x) => { x.db.held = "by_hand"; } }); assert.equal(first, undefined);
    w.clock += 3600000; await w.start(); assert.deepEqual([w.db.recorded.size, [...w.at.contacts.values()].every(hasText)], [0, true]);
    w.clock += 4 * 3600000; await w.start(); assert.equal(w.db.recorded.get(w.people[0].id), "unknown");
  }
  { // two with one name: which one went can't be told
    const [w, got, b, ar] = await play("queued", { more: (x) => { x.at.send(runName(12, "en"), "draft"); } });
    assert.deepEqual([got, b.status, ar, [...w.at.sends.values()].filter((x) => x.name === b.name).length], ["unknown", "canceled", undefined, 1]);
  }
  { // no answer: asked again each minute, never sent again
    const w = morning(people(8)); w.web = (is) => (is === "GET /broadcasts" ? no(500, "") : undefined);
    for (let i = 0; i < 5; i++) { await w.start(); w.clock += 60000; }
    assert.deepEqual([w.db.stage(), w.at.pressed.length, w.db.recorded.size], ["sending", 2, 0]);
    w.web = null; await w.play(); w.sound(); assert.ok(all(w, "sent"));
  }
  for (const lang of ["en", "ar"]) {
    const w = morning(people(5, () => ({ lang }))); await w.play(); w.sound(lang);
    assert.deepEqual([w.at.pressed, w.mails().length], [[runName(12, lang)], 5]);
  }
});

test("row 21: emptied afterwards, always: after a good run, a failed one, a hold, and a refusal once it is lifted", async () => {
  for (const [name, set] of Object.entries({ good: () => {}, "failed at the lists": (w) => { w.before = (is) => { if (is === "jc_digest_run_check") w.at.segments.get("s-1").members.delete("c-1"); }; }, held: (w) => { w.before = (is) => { if (is === "jc_digest_run_check") w.db.held = "by_hand"; }; } })) {
    const w = morning(people(9)); set(w); await w.play(); w.sound(name);
    assert.deepEqual([w.db.stage(), w.db.recorded.size, count(w, /^PATCH/)], ["done", 9, 9], name);
    // all 31, with null
    for (const c of w.calls.filter((x) => x.is.startsWith("PATCH"))) assert.deepEqual([Object.keys(c.body.properties), new Set(Object.values(c.body.properties))], [KEYS, new Set([null])]);
  }
  { // refused in the middle of the hand-over; while it lasts nothing can be cleared, afterwards all is
    const w = morning(people(9)); let n = 0; w.web = (is) => (n && is.includes(" ") || (is === "POST /contacts" && w.at.contacts.size >= 4 && ++n) ? no(401, "") : undefined);
    await w.start(); w.clock += 60000; await w.start(); w.sound("refused");
    assert.deepEqual([w.db.stage(), w.db.refused[0], [...w.at.contacts.values()].some(hasText)], ["emptying", "key", true]);
    w.web = null; w.clock += 60000; await w.play(); w.sound("lifted"); assert.deepEqual([w.db.stage(), w.mails()], ["done", []]);
  }
  { // one can't be cleared, one is gone, a list can't be deleted: open until they are
    const w = morning(people(9)); let bad = true;
    w.web = (is) => (bad && ((is === "PATCH /contacts/c-3" && w.db.stage() === "emptying") || (is === "DELETE /segments/s-1")) ? no(500, "") : undefined);
    w.before = (is) => { if (is === "jc_digest_run_emptied") w.at.contacts.delete("c-5"); };
    await w.play(6); w.sound(); assert.deepEqual([w.db.stage(), [...w.at.contacts.values()].filter(hasText).map((c) => c.id)], ["emptying", ["c-3"]]);
    bad = false; await w.play(); w.sound(); assert.equal(w.db.stage(), "done");
    const l = morning(people(3)); bad = true; l.web = (is) => (bad && is === "DELETE /segments/s-2" ? no(500, "") : undefined);
    await l.play(5); assert.deepEqual([l.db.stage(), [...l.at.contacts.values()].some(hasText)], ["emptying", false], "only a list is left"); bad = false; await l.play(); l.sound(); assert.equal(l.db.stage(), "done");
  }
  { // 130 to clear: more than the database hands out at once
    const w = morning(people(130)); await w.play(); w.sound(); assert.deepEqual([w.db.stage(), w.mails().length], ["done", 130]);
  }
});

/* n4's contact is made at Resend, and the answer never comes */
const orphan = (n = 6) => { const w = morning(people(n)); let once = 0; w.gone = () => !w.at.contacts.has(w.at.idOf("n4@home.test"));
  w.lose = async (is) => { if (is === "POST /contacts" && !once && w.calls.at(-1).body.email === "n4@home.test") { once = 1; w.at.answer("POST", "https://api.resend.com/contacts", { body: JSON.stringify(w.calls.at(-1).body) }); throw new TypeError("lost"); } };
  w.web = w.lose; return w; };

test("row 21: a contact whose answer was lost: found through the full list and deleted; the run isn't finished before", async () => {
  const open = (w, at) => { w.sound(at); assert.deepEqual([w.db.stage(), w.gone()], ["emptying", false], at); };
  { const w = orphan(); await w.play(); w.sound(); assert.deepEqual([w.db.stage(), w.gone(), w.mails().length, names(w).includes("n4@home.test"), w.db.recorded.get(w.people[3].id), w.db.alarms], ["done", true, 5, false, "failed", []]); }
  const id = "c-4";
  for (const [name, bad, alarms] of [["the full list breaks off", (is) => (is === "GET /contacts" ? no(500, "") : undefined), []], ["its deletion fails", (is) => (is === "DELETE /contacts/" + id ? no(500, "") : undefined), []], ["it can't be looked at", (is) => (is === "GET /contacts/" + id ? no(500, "") : undefined), []],
    ["an id that can't be read", (is, w) => (is === "GET /contacts" ? json(200, { has_more: false, data: [...[...w.at.contacts.values()].filter((c) => c.id !== id), { id: "<odd>", email: "n4@home.test" }] }) : undefined), ["ids"]]]) {
    const w = orphan(); let on = true; w.web = async (is, x) => (await w.lose(is)) ?? (on && w.db.stage() === "emptying" ? bad(is, w) : undefined);
    await w.play(14); open(w, name); assert.deepEqual([[...new Set(w.db.alarms)], w.db.ran], [alarms, 1], name);
    on = false; await w.play(14); w.sound(name); assert.deepEqual([w.db.stage(), w.gone()], ["done", true], name + ", then not");
  }
  { // it failed once: not overlooked during its ten minutes
    const w = orphan(); let failed = 0; w.web = async (is) => (await w.lose(is)) ?? (is === "DELETE /contacts/" + id && !failed ? (failed = w.clock, no(422, "")) : undefined);
    while (!failed) { await w.start(); w.clock += 60000; }
    while (w.clock < failed + 590000) { await w.start(); open(w, "in the pause"); w.clock += 60000; }
    w.clock = failed + 601000; await w.play(); w.sound(); assert.deepEqual([w.db.stage(), w.gone()], ["done", true]);
  }
});

test("row 21, strangers: 20 are deleted, more than 20 never finish a run, and the owner is told; on a morning where every hand-over was answered they don't matter", async () => {
  const strangers = (w, n) => { for (let i = 0; i < n; i++) w.at.put(`s${i}@else.test`); };
  const left = (w) => [...w.at.contacts.values()].filter((c) => c.email.endsWith("else.test")).length;
  { const w = orphan(); strangers(w, 19); await w.play(); w.sound(); assert.deepEqual([w.db.stage(), left(w), w.gone(), w.db.alarms], ["done", 0, true, []], "20 with the lost one"); }
  for (const [n, more] of [[20, 0], [21, 0], [21, 1000], [300, 0]]) {                                          // with the lost one: one more. 1,000 others that Commons knows change nothing
    const w = orphan(); strangers(w, n);
    for (let i = 0; i < more; i++) { const p = person(5000 + i); w.db.people.set(p.id, p); known(w, p); }
    if (more) { const start = w.db.rpc; w.db.rpc = (fn, a) => { const r = start(fn, a); if (fn === "jc_digest_run_start" && w.db.run) w.db.run.readers = w.db.run.readers.slice(0, 6); return r; }; }
    await w.play(5); w.sound();
    assert.deepEqual([w.db.stage(), left(w), w.gone(), [...new Set(w.db.alarms)], w.order.includes("jc_digest_contacts_seen"), w.db.rpc("jc_digest_run_open", { p_run: 12 }).to_delete], ["emptying", n, false, ["strangers"], false, 0], `${n}, ${more} known`);
    assert.equal([...w.at.contacts.values()].filter(hasText).length, 1, "only the lost one still has text");
    for (const c of [...w.at.contacts.values()]) if (c.email.endsWith("else.test")) w.at.contacts.delete(c.id);      // a person clears them up at Resend
    await w.play(); w.sound(); assert.deepEqual([w.db.stage(), w.gone()], ["done", true]);
  }
  // the narrow reading: every hand-over answered, the full list isn't read, whatever is there; the daily check reports those
  for (const n of [1, 21, 300]) for (const fail of [false, true]) {
    const w = morning(people(6)); strangers(w, n);
    if (fail) w.web = (is) => (is === "POST /contacts" && w.calls.at(-1).body.email === "n4@home.test" ? no(422, "validation_error") : undefined);       // failed, but answered
    await w.play(); w.sound();
    assert.deepEqual([w.db.stage(), left(w), w.db.alarms, w.order.includes("GET /contacts"), w.order.includes("jc_digest_strangers"), w.mails().length], ["done", n, [], false, false, fail ? 5 : 6], `${n} strangers, one failed: ${fail}`);
  }
});

test("row 21, a leftover contact: passed over only when shown not to be the run's own", async () => {
  const text = digestOf(person(50));
  /* an old contact on Commons' list that can never be deleted, beside the lost one */
  const make = (more, props, marks) => { const w = orphan(); if (marks !== undefined) w.marks = marks; const c = w.at.put("left@else.test", more, props); w.at.undeletable.add(c.id); w.db.known(c.id, null, { waiting: T0 - 9e6 }); w.old = c; return w; };
  const run = async (w, n = 16) => { await w.play(n); w.sound(); return w.db.stage(); };
  { const w = make({ last_name: "run 11" }); assert.equal(await run(w), "done"); assert.deepEqual([w.gone(), w.at.contacts.has(w.old.id), w.db.contacts.has(w.old.id)], [true, true, true], "still on the list to delete"); }
  { // it is unsubscribed, and that can't be passed on: its deletion was never tried, so nothing is shown
    const w = make({ last_name: "run 11", unsubscribed: true }), rpc = w.db.rpc; w.db.rpc = (fn, a) => { if (fn === "jc_digest_unsubscribed") throw new Error("no"); return rpc(fn, a); };
    assert.deepEqual([await run(w), w.order.includes("DELETE /contacts/" + w.old.id)], ["emptying", false]);
  }
  for (const [name, more, props] of [["this run's mark", { last_name: "run 12" }], ["no mark", {}], ["another word", { last_name: "run 11 " }], ["another run's mark, but text on it", { last_name: "run 11" }, text], ["one value left", { last_name: "run 11" }, { jc_t10: "x" }]]) {
    const w = make(more, props); assert.equal(await run(w), "emptying", name); assert.equal(w.gone(), true, name + ": the lost one is gone all the same");
    w.at.undeletable.clear(); w.clock += 600000; assert.equal(await run(w), "done", name);
  }
  { const w = make({ last_name: "run 11" }), was = w.web; w.web = async (is) => (await was(is)) ?? (is === "GET /contacts/" + w.old.id ? no(500, "") : undefined); assert.equal(await run(w), "emptying", "not readable"); }
  { const w = make({ last_name: "run 11" }), was = w.web; w.web = async (is) => (await was(is)) ?? (is === "GET /contacts/" + w.old.id ? json(200, { ...w.old, properties: undefined }) : undefined); assert.equal(await run(w), "emptying", "its values aren't shown"); }
  { // an older id that Resend has given again: the lost contact itself was on Commons' list before the run began
    const w = orphan(), id = w.at.idOf("n4@home.test"); w.db.known(id, null, { waiting: T0 - 9e6, tried: T0 }); w.at.undeletable.add(id);
    assert.equal(await run(w), "emptying", "an old id, given again"); assert.equal(w.gone(), false);
    w.at.undeletable.clear(); w.clock += 600000; assert.equal(await run(w), "done"); assert.equal(w.gone(), true);
  }
  { // two leftovers, one of them in its pause: it wasn't looked at, so the run stays open
    const w = make({ last_name: "run 11" }), c = w.at.put("two@else.test", { last_name: "run 10" }); w.at.undeletable.add(c.id); w.db.known(c.id, null, { waiting: T0 - 9e6, tried: T0 + 60000 });
    await w.play(5); assert.equal(w.db.stage(), "emptying"); w.clock = T0 + 700000; assert.equal(await run(w), "done");
  }
  { // the switch: K4 shows that the field doesn't work. Not written, not read back, nobody misses an email, and nothing is passed over
    assert.equal(MARKS, true);
    const w = morning(people(4), { marks: false }); w.web = (_is, x) => { for (const c of x.at.contacts.values()) c.last_name = null; }; await w.play(); w.sound();
    assert.deepEqual([w.db.stage(), w.mails().length, w.calls.some((c) => c.body && "last_name" in c.body)], ["done", 4, false]);
    const l = morning(people(6), { marks: false }), c = l.at.put("left@else.test", { last_name: "run 11" }); l.at.undeletable.add(c.id); l.db.known(c.id, null, { waiting: T0 - 9e6 });
    l.web = orphanOf(l); await l.play(16); l.sound(); assert.equal(l.db.stage(), "emptying", "switched off: never passed over");
    const on = morning(people(4)); on.web = (_is, x) => { for (const y of x.at.contacts.values()) y.last_name = null; }; await on.play(); on.sound(); assert.deepEqual([on.mails(), on.db.stage()], [[], "done"], "why it has to be switched off: with it on, nobody would get an email");
  }
});
function orphanOf(w) { let once = 0; return (is) => { if (is === "POST /contacts" && !once && w.calls.at(-1).body.email === "n4@home.test") { once = 1; w.at.answer("POST", "https://api.resend.com/contacts", { body: JSON.stringify(w.calls.at(-1).body) }); throw new TypeError("lost"); } }; }

test("steps 2 and 3: nothing to start; old lists go first; the 31 values are made; a list whose answer was lost is found, never made twice", async () => {
  for (const set of [(w) => { w.db.held = "by_hand"; }, (w) => { w.db.off = true; }, (w) => { w.db.late = true; }]) { const w = morning(people(3)); set(w); const r = await w.start(); assert.deepEqual([r.work, w.calls], [{}, []]); }
  { const w = morning(people(3)); const rpc = w.db.rpc; w.db.rpc = (fn, a) => (fn === "jc_digest_run_start" ? { run: null, why: "nobody" } : rpc(fn, a)); await w.start(); assert.deepEqual(w.calls, []); }
  { const w = morning(people(3)); w.at.segment(runName(11, "en")); w.at.segment(runName(11, "ar")); await w.play(); w.sound(); assert.equal(w.mails().length, 3); }                         // three is the plan's limit
  { const w = morning(people(3)); w.at.segment("Newsletter"); w.at.segments.delete("s-own"); await w.play(3); assert.ok([...w.at.segments.values()].some((s) => s.name === "Newsletter"), "somebody else's list stays"); }
  { const w = morning(people(3)); w.at.values.clear(); await w.play(); w.sound(); assert.deepEqual([[...w.at.values].sort(), w.mails().length, count(w, /^POST \/contact-properties/)], [[...KEYS].sort(), 3, 31]); }
  for (const lang of ["en", "ar"]) {
    const w = morning(people(5)); let once = 0;
    w.web = (is) => { if (is === "POST /segments" && w.calls.at(-1).body.name === runName(12, lang) && !once++) { w.at.segment(runName(12, lang)); throw new TypeError("lost"); } };
    await w.play(); w.sound(); assert.deepEqual([w.mails().length, count(w, /^POST \/segments/)], [5, 2]);
  }
  { // two with one name from the start: nobody is handed over
    const w = morning(people(5)); w.at.segments.delete("s-own"); w.at.segment(runName(12, "en")); w.at.segment(runName(12, "en")); await w.play(); w.sound();
    assert.deepEqual([w.mails(), w.db.alarms, count(w, /contacts/), w.db.stage()], [[], ["count"], 0, "done"]);
  }
  { // 12:00 comes during the hand-over: nobody gets one, and all is cleared
    const w = morning(people(130)); await w.start(); w.db.late = true; await w.play(); w.sound(); assert.deepEqual([w.mails(), w.db.stage(), all(w, "failed")], [[], "done", true]);
  }
});

test("row 10, the run: refused in any call: held, said why, no further call to Resend in that start, and the lease goes back", async () => {
  const clean = morning(people(5)); await clean.play(); const web = clean.order.flatMap((x, i) => (x.includes(" ") ? [i + 1] : []));
  assert.ok(web.length > 35, String(web.length));
  for (const [status, name, message, why] of [[401, "", "", "key"], [403, "validation_error", "Your team has 1,200 contacts, above your plan's limit of 1,000.", "limit"]]) for (const n of web) {
    const w = morning(people(5)); let hit = false, after = 0;
    w.faults.push({ n, how: () => { hit = true; return no(status, name, message); } }); w.web = () => { if (hit) after++; };
    while (!hit) { await w.start(); w.clock += 60000; }
    assert.ok(after <= 3, `${clean.order[n - 1]}: ${after} further calls`);                               // only those of the other lanes that were already on their way
    assert.deepEqual([w.db.refused, w.db.held, w.db.lease], [[why], "refused", null], clean.order[n - 1]);
    w.web = null; await w.play(); w.sound(`${why} at ${n} ${clean.order[n - 1]}`); assert.equal(w.db.stage(), "done");
  }
});

test("row 22: it fits: at most 100 readers a start, 8 calls a second, none after 100 seconds, and slow answers cost no more than those not reached", async () => {
  const w = morning(people(230)); const first = await w.start();
  assert.deepEqual([w.db.run.readers.filter((r) => r.given).length, first.seconds < 60], [100, true], first.seconds + " s");
  // exactly one start's worth: handed over by second 38, and the last check waits for a start with time for the lists and Send
  const full = morning(people(100)), f = await full.start(); assert.deepEqual([full.db.run.readers.every((r) => r.state === "ready"), f.seconds > 30, f.order.includes("jc_digest_run_check")], [true, true, false]);
  await w.play(); w.sound(); assert.deepEqual([w.mails().length, w.db.stage()], [230, "done"]);
  // 1,000 readers: emptying takes more than one start, and stops at 100 seconds (each call is held against that in w.start)
  const big = morning(people(1000)); await big.play(); big.sound(); assert.deepEqual([big.mails().length, big.db.stage()], [1000, "done"]);
  // every call takes 2 seconds: who isn't reached is answered for, so no hand-over stays in doubt
  const s = morning(people(60)); s.step = 2000; await s.start();
  assert.ok(s.db.run.readers.every((r) => !r.given || !r.unanswered)); s.step = 10; s.clock += 60000; await s.play(); s.sound(); assert.deepEqual([s.db.stage(), s.order.includes("jc_digest_contacts_seen")], ["done", false]);
  // a run that stays open: every minute the same few calls, the lease goes back, and a code still goes out
  const o = orphan(); for (let i = 0; i < 40; i++) o.at.put(`s${i}@else.test`); await o.play(4);
  const n = o.calls.length; o.db.wishes.push({ id: "w1", address: "n1@home.test", code: "048213", lang: "en" }); await o.start();
  assert.deepEqual([o.db.codes, o.db.lease, o.calls.length - n <= 8], [["sent"], null, true], String(o.calls.length - n));
});
