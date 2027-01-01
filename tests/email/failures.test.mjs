// A morning on which something keeps failing (docs/qa/dig-b4b-review-2026-12-31.md, "The two reviews"): what one lost answer may cost, that no run gets stuck
// for good, that the owner hears of a morning without emails, and that no text is cleared while it may still go out. Rows 16 to 21 of DIG-b4-contract.md.
// Every start is also held against the rules in morning.mjs. Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { digestOf, hasText, json, morning, no, people, person, T0 } from "./morning.mjs";
import { runName } from "../../supabase/commons/functions/jc-email-send/contacts.ts";
import { when } from "../../supabase/commons/functions/jc-email-send/resend.ts";

const HOUR = 3600000, MINUTE = 60000;
const names = (w) => w.mails().sort(), texts = (w) => [...w.at.contacts.values()].filter(hasText).length, results = (w) => [...new Set(w.db.recorded.values())];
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

test("Low: Commons knew a contact, it is gone, and another one is there unsubscribed: that is their wish. They are off, also the day after", async () => {
  const text = digestOf(person(50));
  /* n2's own contact c-99 is gone; the one there holds old text */
  const make = () => { const list = people(3), w = morning(list), c = w.at.put(list[1].address, { unsubscribed: true }, text); w.db.known("c-99", list[1].id); w.who = list[1]; w.other = c.id; w.off = () => !w.db.people.get(list[1].id).on; w.made = () => w.calls.some((x) => x.is === "POST /contacts" && x.body.email === list[1].address); return w; };
  const after = async (w, name) => { await w.nextDay(); w.sound(name); assert.deepEqual([w.off(), names(w), w.made(), w.at.contacts.has(w.other), texts(w), w.db.alarms], [true, ["n1@home.test", "n3@home.test"], false, false, 0, []], name + ", the day after"); };
  { // passed on by the id Commons knows; the marked one is deleted at once, with its text
    const w = make(); await played(w);
    assert.deepEqual([w.off(), w.made(), w.at.contacts.has(w.other), w.mails().length, w.db.marked, w.db.recorded.get(w.who.id), w.db.alarms], [true, false, false, 2, ["c-99"], undefined, []]); await after(w, "passed on");
  }
  { // the only reader: their own wish is nobody's failure, so no alarm
    const w = morning([person(1)]); w.at.put("n1@home.test", { unsubscribed: true }); w.db.known("c-99", person(1).id); await played(w); assert.deepEqual([w.db.stage(), w.db.people.get(person(1).id).on, w.db.alarms], ["done", false, []]);
  }
  { // it can't be deleted that morning: the daily check does it
    const w = make(); w.at.undeletable.add(w.other); await played(w); assert.deepEqual([w.off(), w.made(), w.at.contacts.has(w.other)], [true, false, true]); w.at.undeletable.clear(); await after(w, "not deleted");
  }
  { // it can't be passed on: the marked one becomes theirs, its text is cleared the same morning, and the daily check finds the mark
    const w = make(); failing(w, "jc_digest_unsubscribed", (n) => n <= 2); await played(w);
    assert.deepEqual([w.off(), w.made(), w.db.contacts.get(w.other)?.user, texts(w), w.mails().length], [false, false, w.who.id, 0, 2]); await after(w, "not passed on");
  }
});

test("round 2: a start that goes on can't read the list of contacts: nobody else is handed over, and those who are ready get their email", async () => {
  const slow = (w) => { w.clock += 8000; throw new TypeError("no answer"); }, bad = { "500": () => no(500, ""), "no answer in 8 seconds": slow };
  for (const [name, how] of Object.entries(bad)) for (const path of ["GET /contacts"]) for (const step of [10, 1500]) {      // how long the other calls take
    const w = morning(people(230)); await w.start(); w.at.tick(); w.clock += MINUTE; w.step = step; assert.equal(w.db.run.readers.filter((r) => r.state === "ready").length, 100);
    w.web = (is) => (is === path ? how(w) : undefined); await w.start(); assert.equal(w.at.pressed.length, 2, "in the same start"); w.at.tick(); w.clock += MINUTE; await played(w);
    assert.deepEqual([w.db.stage(), w.mails().length, w.db.recorded.size, w.db.alarms], ["done", 100, 230, ["count"]], `${path}: ${name}, ${step}`);
  }
  { // the values can't be read: somebody is ready, so they were all there, and they aren't asked for again (DIG-b5)
    const w = morning(people(230)); await w.start(); w.at.tick(); w.clock += MINUTE; w.web = (is) => (is === "GET /contact-properties" ? slow(w) : undefined); await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []]);
  }
  { // it works at the second try: everybody gets theirs
    const w = morning(people(230)); let n = 0; w.web = (is) => (is === "GET /contacts" && n++ < 1 ? no(500, "") : undefined); await played(w); assert.deepEqual([w.mails().length, w.db.alarms], [230, []]);
  }
  { // nobody is ready yet: there is nothing to save, so the next starts try again until it works
    const w = morning(people(30)); w.faults.push({ n: 12, how: "dies before" }); w.web = (is) => (is === "GET /contacts" && w.clock < T0 + 10 * MINUTE ? no(500, "") : undefined);
    await played(w); assert.deepEqual([w.db.stage(), w.mails().length >= 20, w.db.alarms], ["done", true, []]);
  }
});

/* the first call of the second start takes `ms`: codes went first, or Resend is slow with the lists */
const late = async (n, ms) => { const w = morning(people(n)); await w.start(); w.at.tick(); w.clock += MINUTE; let once = 0; w.web = (is) => { if (is === "GET /segments" && !once++) w.clock += ms; }; return w; };

test("round 3: a start that gets to the count late still counts, and gives nobody up unless the count failed and the last check still fits", async () => {
  for (const ms of [13000, 15000, 22000, 27000, 29000, 40000]) {      // nothing fails: everybody gets theirs
    const w = await late(230, ms); await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []], `${ms} ms`);
  }
  { // the only try begins late, fails, and takes the time of the last check with it: nobody is given up, the next start counts
    const w = await late(230, 23000), web = w.web; let n = 0; w.web = (is) => { web(is); if (is === "GET /contacts" && !n++) { w.clock += 8000; throw new TypeError("no answer"); } };
    await w.start(); assert.deepEqual([w.at.pressed.length, w.db.alarms, w.db.run.readers.filter((r) => r.state === "ready").length], [0, [], 100]);
    w.at.tick(); w.clock += MINUTE; await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []]);
  }
  { // it fails late, but the check still fits: those who are ready get theirs in this start
    const w = await late(230, 15000), web = w.web; w.web = (is) => { web(is); if (is === "GET /contacts") { w.clock += 8000; throw new TypeError("no answer"); } };
    await w.start(); assert.equal(w.at.pressed.length, 2, "in the same start"); w.at.tick(); w.clock += MINUTE; await played(w); assert.deepEqual([w.mails().length, w.db.alarms], [100, ["count"]]);
  }
});

test("round 3: every start is late and the count fails every time: after an hour those who are ready get their email all the same", async () => {
  for (const ms of [22500, 27000, 29000]) {
    const w = await late(230, 0); let first = true;
    w.web = (is) => { if (is === "GET /segments" && first) { first = false; w.clock += ms; } if (is === "GET /contacts") { w.clock += 8000; throw new TypeError("no answer"); } };
    let hour = 0; for (let n = 0; n < 100 && !w.at.pressed.length; n++) { first = true; await w.start(); w.at.tick(); if (!w.at.pressed.length) { assert.deepEqual(w.db.alarms, []); hour = w.clock; } w.clock += MINUTE; }
    assert.equal(w.at.pressed.length, 2, `${ms} ms: a late start presses Send`); assert.ok(hour - T0 > 55 * MINUTE && hour - T0 < 70 * MINUTE, "after the hour, not before"); await played(w);
    assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 100, ["count"]], `${ms} ms`);
  }
});

test("round 3: a list of contacts of many slow pages doesn't use up the time of the last check", async () => {
  const pages = async (page, delay = 0) => { const w = await late(230, delay), web = w.web; for (let i = 0; i < 900; i++) w.at.put(`s${i}@else.test`, { created_at: "2027-01-01 08:00:00.1+00" }); w.web = (is) => { web(is); if (is === "GET /contacts") w.clock += page; }; return w; };
  { const w = await pages(1000); await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []], "quick enough: everybody"); }
  // nothing to save any more, or one page and no more to come: not given up for want of time
  { const w = await pages(1000, 28500); await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []], "too late for the last check: hands over"); }
  { const w = await late(230, 27900); await played(w); assert.deepEqual([w.mails().length, w.db.alarms], [230, []], "the first page is always read"); }
  for (const [page, delay] of [[3200, 0], [3200, 12000], [7000, 0], [6000, 2500]]) {      // too slow: those who are ready get theirs, in this same start
    const w = await pages(page, delay); await w.start(); assert.equal(w.at.pressed.length, 2, `${page}, ${delay}`);
    w.at.tick(); w.clock += MINUTE; await played(w); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 100, ["count"]], `${page}, ${delay}`);
  }
});

// ---------- DIG-b5, docs/plans/DIG-b5-gaps-contract.md rows 4, 5 and 8 ----------
const two = (n, more) => morning(people(n, more ?? ((i) => ({ comm: i % 3 ? "a" : "b" }))));
const offAt = (w, fn = "POST /broadcasts") => { let n = 0; w.before = (is) => { if (is === fn && !n++) w.db.out.add("b"); }; };

test("b5 row 4: readers left before Send, and something fails: that language isn't sent, its draft is gone, and the owner is told", async () => {
  const inList = /^DELETE \/contacts\/[^/]+\/segments/;
  let armed = false; const after = (w) => { const b = w.before; armed = false; w.before = (is) => { b(is); if (is === "POST /broadcasts") armed = true; }; };
  for (const [name, web] of Object.entries({
    "can't be taken off": (is) => (inList.test(is) ? no(500, "") : undefined), "Resend says yes and does nothing": (is) => (inList.test(is) ? json(200, { deleted: true }) : undefined),
    "the list can't be read": (is) => (armed && /^GET \/segments\/.*contacts$/.test(is) ? no(500, "") : undefined), "half a list": (is) => (armed && /^GET \/segments\/.*contacts$/.test(is) ? json(200, { data: [{ id: "c-1" }], has_more: false }) : undefined),
  })) {
    const w = two(12, (i) => ({ lang: "en", comm: i % 3 ? "a" : "b" })); offAt(w); after(w); w.web = web; await w.start(); assert.deepEqual(w.at.pressed, [], name); w.web = null; w.clock += MINUTE; await played(w);
    assert.deepEqual([w.mails(), results(w), w.db.recorded.size, w.db.alarms, w.at.sends.size, w.db.stage()], [[], ["failed"], 8, ["count"], 0, "done"], name);
  }
  { // the draft from before can't be deleted: no second one beside it, and neither is sent
    const w = two(12, (i) => ({ lang: "en", comm: i % 3 ? "a" : "b" })); offAt(w); w.web = (is) => (/^DELETE \/broadcasts/.test(is) ? no(500, "") : undefined); await w.start(); assert.deepEqual([w.at.pressed, w.at.sends.size], [[], 1]);
    w.web = null; w.clock += MINUTE; await played(w); assert.deepEqual([w.mails(), results(w), w.db.alarms, w.at.sends.size, w.db.stage()], [[], ["failed"], ["count"], 0, "done"]);
  }
  for (const [name, answer] of Object.entries({ "no answer, or a database without the function": () => { throw new Error("no"); }, nothing: () => null, "no list": () => ({ why: null }) })) {
    const w = two(12), rpc = w.db.rpc; w.db.rpc = (f, a) => (f === "jc_digest_run_last" ? answer() : rpc(f, a)); await played(w);
    assert.deepEqual([w.at.pressed, w.mails(), results(w), w.db.alarms, w.db.stage()], [[], [], ["failed"], ["count"], "done"], name);
  }
});

test("b5 row 4: one language breaks off at the last question: the other one goes all the same", async () => {
  for (const from of [1, 2]) {      // before the English draft, and after it
    const w = morning(people(12)); failing(w, "jc_digest_run_last", (n) => n === from || n === from + 1); await played(w);
    assert.deepEqual([w.at.pressed, w.mails().length, w.people.map((p) => w.db.recorded.get(p.id)).join(), w.db.alarms, w.at.sends.size, w.db.stage()], [[runName(12, "ar")], 3, w.people.map((p) => (p.lang === "ar" ? "sent" : "failed")).join(), ["count"], 1, "done"], "from " + from);
  }
});

test("b5 row 4: readers who keep leaving: five rounds, then that language isn't sent", async () => {
  for (const [leave, mails] of [[5, 15], [6, 0]]) {
    const w = morning(people(20, () => ({ lang: "en" }))); let n = -1, gone = 0;      // one at each question after the draft
    w.before = (is) => { if (is === "POST /broadcasts") n = 0; if (is === "jc_digest_run_last" && n >= 0 && gone < leave) w.db.gone(w.people[gone++].id); };
    await played(w); assert.deepEqual([w.mails().length, w.at.pressed.length, w.db.alarms, w.at.sends.size, w.db.stage()], [mails, mails ? 1 : 0, mails ? [] : ["count"], mails ? 1 : 0, "done"], `${leave} leave`);
  }
});

test("b5 row 4: 200 readers switched off fit into one start; with more than fit, nobody gets that language's email, never the wrong people", async () => {
  for (const [n, off, mails] of [[400, 200, 200], [900, 700, 0]]) {
    const w = morning(people(n, (i) => ({ lang: "en", comm: i <= off ? "b" : "a" }))); offAt(w);
    for (let i = 0; i < 20 && w.db.stage() !== "sending" && w.db.stage() !== "done"; i++) { w.step = 10; if (w.db.run?.readers.every((r) => r.state !== "waiting")) w.step = 250; const b = w.before; w.before = (is) => { b(is); if (is === "POST /broadcasts") w.step = 250; }; await w.start(); w.before = b; w.at.tick(); w.clock += MINUTE; }
    w.step = 10; await played(w, 60); assert.deepEqual([w.mails().length, w.mails().filter((x) => Number(x.match(/\d+/)[0]) <= off), w.db.recorded.size, w.db.alarms, w.db.stage()], [mails, [], n - off, mails ? [] : ["count"], "done"], `${off} of ${n}`);
  }
});

test("b5 row 5: a run over an hour old, a start 14 to 22 seconds late: it counts, and nobody is given up", async () => {
  for (const ms of [14000, 15000, 21000]) {
    const w = await late(230, ms); w.clock += 69 * MINUTE; assert.equal(w.db.run.readers.filter((r) => r.state === "ready").length, 100); await played(w);
    assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 230, []], `${ms} ms`);
  }
});

test("b5 row 5: every start late, and the list of contacts never answers: after an hour those who are ready get theirs, however slow the values are", async () => {
  for (const [ms, values] of [[15000, 7500], [19000, 3500], [21000, 1500], [25000, 3000], ...Array.from({ length: 12 }, (_, i) => [21400 + 50 * i, 0])]) {
    const w = await late(230, 0); w.clock += 69 * MINUTE; w.step = 100; let first = true;
    w.web = (is) => { if (is === "GET /segments" && first) { first = false; w.clock += ms; } if (is === "GET /contact-properties") w.clock += values; if (is === "GET /contacts") { w.clock += 8000; throw new TypeError("no answer"); } };
    await w.start(); assert.equal(w.at.pressed.length, 2, `${ms}, ${values}: the first start after the hour presses Send`); w.at.tick(); w.clock += MINUTE; await played(w);
    assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 100, ["count"]], `${ms}, ${values}`);
  }
});

test("b5: everybody leaves once the draft is made, and it can't be deleted, or the start dies: a later start deletes it before its list, and no morning gets stuck", async () => {
  const draft = /^DELETE \/broadcasts/, left = (w) => [w.mails(), w.at.pressed, w.at.sends.size, w.at.segments.size, texts(w), w.db.stage()], none = [[], [], 0, 1, 0, "done"];
  const make = (early) => { const w = morning(people(4, () => ({ lang: "en" })), { early }); let n = 0; w.before = (is) => { if (is === "POST /broadcasts" && !n++) for (const p of w.people) w.db.people.get(p.id).on = false; }; return w; };
  for (const early of [false, true]) {
    { // Resend fails for the first start only, or the start dies before it can delete the draft
      const w = make(early); w.web = (is) => (draft.test(is) && w.clock < T0 + MINUTE ? no(500, "") : undefined); await played(w); assert.deepEqual(left(w), none);
      assert.ok(w.order.findLastIndex((x) => draft.test(x)) < w.order.findIndex((x) => /^DELETE \/segments/.test(x)), "the draft first");
      const v = make(early), b = v.before; v.before = (is) => { b(is); if (is === "POST /broadcasts") v.faults.push({ n: v.n + 2, how: "dies before" }); }; await played(v); assert.deepEqual([v.order.filter((x) => draft.test(x)).length, ...left(v)], [2, ...none]);
    }
    for (const bad of [draft, /^(DELETE|GET) \/broadcasts/]) { // all morning. No text stays, the run ends when their contacts are gone, and the next morning clears up first: everybody gets theirs
      const w = make(early); w.web = (is) => (bad.test(is) ? no(500, "") : undefined); for (let i = 0; i < 10 && w.db.stage() !== "done"; i++) { await w.start(); w.clock += MINUTE; }
      assert.deepEqual([w.db.stage(), w.mails(), w.at.pressed, w.at.sends.size, w.at.contacts.size], ["done", [], [], 1, 0]);
      w.web = null; for (const p of w.people) w.db.people.get(p.id).on = true; await w.nextDay(); w.sound("the day after"); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms, [...w.at.sends.values()].map((x) => x.status)], ["done", 4, [], ["sent"]]);
    }
  }
});

test("b5: no list of ours is left, and the list of Broadcasts can't be read all day: the run ends that morning, and the next morning everybody gets theirs", async () => {
  const w = morning(people(4)), patch = (is) => is.startsWith("PATCH /contacts") && w.db.stage() === "emptying"; let first = null;
  // the first start that empties gets the lists away but no text; from the next one on Resend doesn't answer for Broadcasts
  w.web = (is) => { if (patch(is)) first ??= w.clock; if (first === null) return; return w.clock < first + MINUTE / 2 ? (patch(is) ? no(500, "") : undefined) : is === "GET /broadcasts" ? no(500, "") : undefined; };
  let open = 0;
  for (let i = 0; i < 10 && w.db.stage() !== "done"; i++) { await w.start(); w.at.tick(); w.clock += MINUTE; if (w.db.stage() === "emptying" && w.at.segments.size === 1) open++; }
  assert.ok(open > 0, "a start ended with the lists gone and the run open");
  assert.deepEqual([w.db.stage(), texts(w), w.at.segments.size, w.mails().length], ["done", 0, 1, 4]);
  w.web = null; await w.nextDay(); w.sound("the day after"); assert.deepEqual([w.db.stage(), w.mails().length, w.db.alarms], ["done", 4, []]);
});

test("b5: everybody leaves once the draft is made, and then the lists can't be read: the draft is deleted all the same", async () => {
  for (const early of [false, true]) {
    const w = morning(people(4, () => ({ lang: "en" })), { early }); let n = 0;
    w.before = (is) => { if (is === "POST /broadcasts" && !n++) for (const p of w.people) w.db.people.get(p.id).on = false; };
    w.web = (is) => (w.clock < T0 + MINUTE ? (/^DELETE \/broadcasts/.test(is) ? no(500, "") : undefined) : is === "GET /segments" ? no(500, "") : undefined);
    for (let i = 0; i < 4 && w.db.stage() !== "done"; i++) { await w.start(); w.clock += MINUTE; }
    assert.ok(n > 0, "a draft was made"); assert.deepEqual([w.at.sends.size, w.at.pressed, w.mails()], [0, [], []]);
  }
});

test("b5 row 8: a date as Resend's page shows it is read; a missing one is no date", () => {
  assert.equal(when("2026-10-06 22:59:55.977+00"), Date.UTC(2026, 9, 6, 22, 59, 55, 977)); assert.ok(Number.isNaN(when(undefined)));
});
