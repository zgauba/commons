// A morning on which something keeps failing (docs/qa/dig-b4b-review-2026-12-31.md, "The two reviews"): what one lost answer may cost, that no run gets stuck
// for good, that the owner hears of a morning without emails, and that no text is cleared while it may still go out. Rows 16 to 21 of DIG-b4-contract.md.
// Every start is also held against the rules in morning.mjs. Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasText, json, morning, no, people, person, T0 } from "./morning.mjs";
import { runName } from "../../supabase/commons/functions/jc-email-send/contacts.ts";

const HOUR = 3600000, MINUTE = 60000;
const texts = (w) => [...w.at.contacts.values()].filter(hasText).length, results = (w) => [...new Set(w.db.recorded.values())];
/* a database function that fails when when(nth call) says so. lost: it did its work, only the answer is missing */
const failing = (w, fn, when, lost = false) => { const rpc = w.db.rpc; let n = 0; w.db.rpc = (f, a) => { if (f !== fn || !when(++n)) return rpc(f, a); if (lost) rpc(f, a); throw new Error("no"); }; };
/* played to its end; gives the most contacts at Resend that Commons didn't know while the run handed over */
const played = async (w, max = 40) => {
  let most = 0;
  for (let i = 0; i < max && w.db.stage() !== "done"; i++) { const r = await w.start(); w.at.tick(); if (w.db.stage() === "handing") most = Math.max(most, [...w.at.contacts.keys()].filter((id) => !w.db.contacts.has(id)).length); w.clock += r.dead ? 4 * MINUTE : MINUTE; }
  w.sound(); return most;
};
const one = (w, lang) => [...w.at.sends.values()].find((b) => b.name === runName(12, lang));
/* both languages pressed, Resend not done yet */
const pressed = async (n = 8) => { const w = morning(people(n)); w.at.stuck = true; await w.start(); assert.equal(w.at.pressed.length, 2); return w; };

test("H1: reports that fail leave ten unknown contacts a start and twenty a run at most, and the run gets to its end", async () => {
  { // one report fails, both times it is asked: those ten get nothing, everybody else does
    const w = morning(people(40)); failing(w, "jc_digest_run_answers", (n) => n <= 2);
    assert.deepEqual([await played(w), w.db.stage(), w.mails().length, w.db.alarms], [10, "done", 30, []]);
  }
  { // it never works again
    const w = morning(people(60)); failing(w, "jc_digest_run_answers", () => true);
    assert.deepEqual([await played(w), w.db.stage(), w.mails().length, w.db.alarms, w.at.contacts.size], [20, "done", 0, ["count"], 0]);
  }
  { // several bad starts in one run, each after ten good ones: the third hands over nobody, and those who are ready get theirs
    const w = morning(people(90)); failing(w, "jc_digest_run_answers", (n) => n % 3 !== 1);
    assert.deepEqual([await played(w), w.db.stage(), w.mails().length, w.db.alarms], [20, "done", 20, ["count"]]);
  }
  { // the starts die there instead
    const w = morning(people(60)); w.faults.push({ on: "jc_digest_run_answers", how: "dies before" });
    assert.deepEqual([await played(w), w.db.stage(), w.mails().length, w.db.alarms], [20, "done", 0, ["count"]]);
  }
  { // Resend makes every contact, and every answer gets lost
    const w = morning(people(60)); w.web = (is) => { if (is === "POST /contacts") { w.at.answer("POST", "https://api.resend.com/contacts", { body: JSON.stringify(w.calls.at(-1).body) }); throw new TypeError("lost"); } };
    await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms, w.at.contacts.size], ["done", 0, ["count"], 0]);
  }
  // somebody else's contacts at Resend from before: no reason to stop a good morning of several starts. Together with lost ones they count
  const others = (w, n) => { for (let i = 0; i < n; i++) w.at.put(`s${i}@else.test`, { created_at: "2027-01-01 08:00:00.1+00" }); };
  { const w = morning(people(230)); others(w, 300); await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []]); }
  { const w = morning(people(60)); others(w, 8); failing(w, "jc_digest_run_answers", () => true); await played(w); assert.deepEqual([w.db.stage(), w.db.alarms], ["done", ["count"]]); }
});

test("M-a: a lost answer to jc_digest_run_give costs ten readers their email, not fifty, and is never asked for twice", async () => {
  for (const nth of [1, 3, 5]) {
    const w = morning(people(50)); failing(w, "jc_digest_run_give", (n) => n === nth, true);
    await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.recorded.size, w.db.alarms], ["done", 40, 50, []], "the " + nth + ".");
  }
  // every answer lost as long as the first start lasts: ten all the same. Asked again at once, it would be twenty
  const w = morning(people(50)); failing(w, "jc_digest_run_give", () => w.clock < T0 + 30000, true); await played(w); assert.deepEqual([w.db.stage(), w.mails().length], ["done", 40]);
  // it failed before it did anything: nobody loses an email
  const v = morning(people(50)); failing(v, "jc_digest_run_give", (n) => n === 2); await played(v); assert.deepEqual([v.db.stage(), v.mails().length], ["done", 50]);
});

test("H1, M-a: one fault anywhere costs ten readers their email at most, or the owner is told", async () => {
  const clean = morning(people(25)); await clean.play(); assert.equal(clean.mails().length, 25);
  for (const how of ["dies before", "dies after", "lost"]) for (let n = 1; n <= clean.n; n++) {
    const w = morning(people(25)); w.faults.push({ n, how }); await played(w); const at = `${how} ${n} ${clean.order[n - 1]}: ${w.mails().length}`;
    assert.equal(w.db.stage(), "done", at); assert.ok(w.mails().length >= 15 || w.db.alarms.includes("count"), at);
  }
});

test("M-b: a morning on which nobody, or a whole language, gets an email is told to the owner, once", async () => {
  const web = (f) => (w) => { w.web = f; }, whole = {
    "broken off after the last check's yes": (w) => { w.faults.push({ on: "POST /broadcasts", how: "dies before" }); },
    "422 for every Broadcast": web((is) => (is === "POST /broadcasts" ? no(422, "validation_error") : undefined)),
    "422 for every Send": web((is) => (is.endsWith("/send") ? no(422, "validation_error") : undefined)),
    "a list can't be read before Send": web((is) => (/^GET \/segments\/.*\/contacts$/.test(is) ? no(500, "") : undefined)),
    "every contact refused": web((is) => (is === "POST /contacts" ? no(422, "validation_error") : undefined)),
    "every read-back fails": web((is) => (/^GET \/contacts\/c-/.test(is) ? no(500, "") : undefined)),
    "the last check's answer lost": (w) => failing(w, "jc_digest_run_check", (n) => n === 1, true),
    "12:00 before the last check": (w) => { w.before = (is) => { if (is === "jc_digest_run_check") w.db.late = true; }; },
    "no list can be made until 12:00": (w) => { let n = 0; w.web = (is) => (is === "POST /segments" ? no(500, "") : undefined); w.before = (is) => { if (is === "jc_digest_work_take" && ++n > 3) w.db.late = true; }; },
  };
  for (const [name, set] of Object.entries(whole)) for (const n of [8, 130]) {
    const w = morning(people(n)); set(w); await played(w);
    assert.deepEqual([w.db.stage(), w.mails().length, results(w), w.db.alarms], ["done", 0, ["failed"], ["count"]], `${name}, ${n} readers`);
  }
  { // one language only
    const w = morning(people(8)); w.web = (is) => (is === "POST /broadcasts" && w.calls.at(-1).body.name.endsWith("ar") ? no(422, "validation_error") : undefined); await played(w);
    assert.deepEqual([w.mails().length, w.db.alarms], [6, ["count"]]);
  }
  { // an earlier start handed over and nothing came of it, the last one hands over nobody
    const w = morning(people(10)); failing(w, "jc_digest_run_answers", (n) => n <= 2); await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 0, ["count"]]);
  }
});

test("M-b: no alarm on a quiet morning, for a stop, or for readers who turned it off themselves", async () => {
  const quiet = (n) => people(n, () => ({ quiet: true })), at = (fn, set) => (w) => { let n = 0; w.before = (is) => { if (is === fn && !n++) set(w); }; }, off = (w) => { for (const p of w.people) w.db.people.get(p.id).on = false; };
  for (const [name, list, set] of [
    ["nobody has news", quiet(8), () => {}], ["nobody has news, over two starts", quiet(130), () => {}], ["nobody has news, and it is 12:00", quiet(8), at("jc_digest_run_check", (w) => { w.db.late = true; })],
    ["nobody has news, and the first start died", quiet(8), (w) => { w.faults.push({ n: 20, how: "dies before" }); }],
    ...["held", "off"].flatMap((stop) => ["jc_digest_run_give", "jc_digest_run_check", "POST /broadcasts"].map((fn) => [stop + " before " + fn, people(8), at(fn, (w) => { w.db[stop] = "by_hand"; })])),
    ["held before a second start", people(130), at("jc_digest_work_done", (w) => { w.db.held = "by_hand"; })],
    ["all turned off before the last check", people(8), at("jc_digest_run_check", off)],
    ["the only reader unsubscribed at Resend", [person(1)], (w) => { const c = w.at.put(w.people[0].address, { unsubscribed: true }); w.db.known(c.id, w.people[0].id); }],
  ]) { const w = morning(list); set(w); await played(w); assert.deepEqual([w.db.stage(), w.mails(), w.db.alarms], ["done", [], []], name); }
  const good = morning(people(130)); await played(good); assert.deepEqual([good.mails().length, good.db.alarms], [130, []]);
});

test("M-c: no text is cleared while a Broadcast may still go out: being sent, or a cancel that is refused", async () => {
  { // a state no page of Resend's names, and it can't be cancelled: waited for, and then everybody has their own text
    const w = await pressed(); for (const b of w.at.sends.values()) b.status = "sending";
    for (let i = 0; i < 3; i++) { w.clock += MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), w.db.recorded.size], ["sending", 8, 0]); }
    w.at.stuck = false; await played(w); assert.deepEqual([w.mails().length, results(w), w.db.alarms], [8, ["sent"], []]);
  }
  for (const [name, set] of [["held", (w) => { w.db.held = "by_hand"; }], ["more than an hour", (w) => { w.clock += HOUR; }]]) { // the cancel is refused, or not answered, and the emails go out after it
    for (const bad of [() => no(422, "validation_error"), () => no(500, ""), () => { throw new TypeError("lost"); }]) {
      const w = await pressed(); set(w); w.web = (is) => (is.endsWith("/cancel") ? bad() : undefined);
      w.clock += MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), w.db.recorded.size], ["sending", 8, 0], name);
      w.at.stuck = false; await played(w); assert.deepEqual([w.mails().length, results(w)], [8, ["sent"]], name);
    }
  }
  { // two with one name, one of them refuses: the same
    const w = await pressed(); w.at.send(runName(12, "en"), "sending", { at: T0 + 9 * HOUR }); w.clock += MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), w.db.recorded.size], ["sending", 8, 0]);
  }
  { // it never ends: after five hours no longer, and the owner is told. Until then every minute
    const w = await pressed(); for (const b of w.at.sends.values()) b.status = "sending";
    w.clock = T0 + 5 * HOUR - MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), w.db.alarms], ["sending", 8, []]);
    w.clock = T0 + 5 * HOUR + MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), results(w), w.db.alarms], ["done", 0, ["unknown"], ["count"]]);
  }
  { // a draft or a scheduled one that can't be deleted: the same limit
    const w = await pressed(); one(w, "en").status = "scheduled"; one(w, "ar").status = "draft"; w.web = (is) => (/^DELETE \/broadcasts/.test(is) ? no(500, "") : undefined);
    w.clock += HOUR; await w.start(); assert.deepEqual([w.db.stage(), texts(w)], ["sending", 8]);
    w.clock += 5 * HOUR; await w.start(); assert.deepEqual([w.db.stage(), texts(w), w.db.alarms], ["done", 0, ["count"]]);
  }
});

test("M-d: a list of Broadcasts that can't be read is given up after five hours, with an alarm; without the lists' date after a day and a half", async () => {
  const w = await pressed(); w.web = (is) => (is === "GET /broadcasts" ? no(500, "") : undefined);
  w.clock = T0 + 5 * HOUR - MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), w.db.alarms], ["sending", 8, []]);
  w.clock = T0 + 5 * HOUR + MINUTE; await w.start(); assert.deepEqual([w.db.stage(), texts(w), results(w), w.db.alarms, w.at.pressed.length], ["done", 0, ["unknown"], ["count"], 2]);
  for (const set of [(v) => { v.web = (is) => (["GET /broadcasts", "GET /segments"].includes(is) ? no(500, "") : undefined); }, (v) => { v.web = (is) => (is === "GET /broadcasts" ? no(500, "") : undefined); for (const s of v.at.segments.values()) s.created_at = "soon"; }]) {
    const v = await pressed(); set(v);
    v.clock = Date.parse("2027-01-13T11:59:00Z"); await v.start(); assert.deepEqual([v.db.stage(), texts(v)], ["sending", 8]);
    v.clock = Date.parse("2027-01-13T12:01:00Z"); await v.start(); assert.deepEqual([texts(v), results(v), v.db.alarms], [0, ["unknown"], ["count"]]);
    v.web = null; await played(v); assert.equal(v.db.stage(), "done");
  }
});

test("M-d: while emptying: contacts are cleared although the lists can't be read, and others' deletions don't wait for a run that is stuck", async () => {
  const w = morning(people(8)); w.web = (is) => (is === "GET /segments" && w.db.stage() === "emptying" ? no(500, "") : undefined);
  for (let i = 0; i < 4; i++) { await w.start(); w.at.tick(); w.clock += MINUTE; }
  assert.deepEqual([w.db.stage(), texts(w), w.mails().length], ["emptying", 0, 8], "open for the lists, and no text left"); w.web = null; await played(w); assert.equal(w.db.stage(), "done");
  // a hand-over that was never answered, and the full list can't be read: emptying breaks off each time
  const v = morning(people(6)); let lost = 0;
  v.web = (is) => { if (is === "POST /contacts" && !lost++) { v.at.answer("POST", "https://api.resend.com/contacts", { body: JSON.stringify(v.calls.at(-1).body) }); throw new TypeError("lost"); } if (is === "GET /contacts") return no(500, ""); };
  await v.start(); v.clock += MINUTE; v.at.tick(); await v.start(); assert.equal(v.db.stage(), "emptying");
  const c = v.at.put("left@else.test"); v.db.known(c.id, null, { waiting: v.clock }); v.clock += MINUTE; const r = await v.start();
  assert.deepEqual([v.db.stage(), v.at.contacts.has(c.id), r.work.deleted, r.said], ["emptying", false, 1, ["jc-email-send: stopped at the list of contacts"]]);
});

test("Low: a list on which one is named twice and one is missing isn't the right list", async () => {
  const w = morning(people(8));
  w.web = (is) => { if (is !== "GET /segments/s-1/contacts") return; const ids = [...w.at.segments.get("s-1").members]; return json(200, { object: "list", has_more: false, data: [ids[1], ...ids.slice(1)].map((id) => ({ id })) }); };
  await played(w); assert.deepEqual([w.mails(), w.db.alarms, w.at.pressed], [[], ["count"], []]);
  const v = morning(people(8)); v.web = (is) => (is === "GET /segments/s-1/contacts" ? json(200, { object: "list", has_more: false, data: [...v.at.segments.get("s-1").members, "c-1"].map((id) => ({ id })) }) : undefined);
  await played(v); assert.equal(v.mails().length, 8, "all there, one named twice");
});

test("Low: Commons knew a contact, it is gone, and another one is there unsubscribed: that reader is left out that morning", async () => {
  const list = people(3), w = morning(list), c = w.at.put(list[1].address, { unsubscribed: true }); w.db.known("c-99", list[1].id);
  await w.start();
  assert.deepEqual([w.calls.some((x) => x.is === "POST /contacts" && x.body.email === list[1].address), w.at.contacts.get(c.id)?.unsubscribed, w.db.marked, w.db.recorded.get(list[1].id)], [false, true, [c.id], "failed"]);
  await played(w); assert.deepEqual([w.mails().length, w.db.alarms], [2, []]);
});
