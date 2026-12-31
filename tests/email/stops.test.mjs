// Row 18 of docs/plans/DIG-b4-contract.md: at most one email per reader and morning, wherever it stops. The same morning is played again and again: cut off
// before and after the 1st, 2nd, 3rd … call until the last, and with that call's answer lost; then two faults in one morning. morning.mjs, sound(), counts the
// emails and compares what Commons recorded with what Resend did. A file of its own, so that it runs beside the others.
import { test } from "node:test";
import assert from "node:assert/strict";
import { digestOf, morning, no, people, person, T0 } from "./morning.mjs";

/* one of each kind of contact, both languages, Daily and Weekly, a leftover to delete */
const make = () => {
  const list = people(8), w = morning(list), put = (p, more, props) => w.at.put(p.address, more, props);
  w.db.known(put(list[0]).id, list[0].id); w.db.known(w.at.idOf(list[1].address), list[1].id); put(list[3], { unsubscribed: true }, digestOf(person(50)));
  const g = put(list[4], {}, digestOf(person(51))); w.db.known(g.id, list[4].id, { old: true, tried: T0 });
  w.db.known(w.at.put("left@else.test").id, null, { waiting: T0 - 9e6 });
  return w;
};
const clean = make(); await clean.play(); clean.sound();
const HOWS = ["dies before", "dies after", "lost"];

test("row 18: undisturbed, everyone gets one", () => { assert.deepEqual([clean.mails().length, clean.db.stage(), clean.db.checked, clean.at.pressed.length], [8, "done", 1, 2]); assert.ok(clean.n >= 85, "the loop covers " + clean.n); });

for (const how of HOWS) test(`row 18: ${how}, at each of the ${clean.n} calls, then carried on until the run is finished`, async () => {
  let some = 0, none = 0;
  for (let n = 1; n <= clean.n; n++) {
    const w = make(), at = `${how} ${n} ${clean.order[n - 1]}`; w.faults.push({ n, how }); await w.play(40); w.sound(at);
    assert.equal(w.db.stage(), "done", at); assert.ok(w.at.pressed.length <= 2, at); assert.ok((w.db.checked ?? 0) <= 1, at);
    if (w.db.recorded.size) assert.equal(w.db.recorded.size, 8, at + ": somebody has no result");
    // stopped after Send had been pressed: found on its way, not called failed. Before: a draft is deleted, never sent later
    if (w.mails().length) some++; else none++;
  }
  assert.ok(some > clean.n / 2 && none >= 1, `${some} mornings with emails, ${none} without`);
});

// DIG-b5 row 4: on that same morning a community is switched off and an account deleted, just as a draft is made
for (const how of HOWS) test(`b5 row 4: ${how}, at each call of a morning on which readers leave before Send`, async () => {
  for (const early of [false, true]) for (const [name, more, k] of [["at the English draft", (i) => ({ comm: i % 3 ? "a" : "b" }), 1], ["at the Arabic draft, all Arabic readers", (i) => ({ comm: i % 4 ? "a" : "b" }), 2]]) {
    const two = () => { const w = morning(people(9, more), { early }); let n = 0; w.left = new Set(); w.before = (is) => { if (is !== "POST /broadcasts" || ++n !== k) return; w.db.out.add("b"); w.db.gone(w.people[k === 1 ? 0 : 3].id); w.left = new Set(w.people.filter((p) => (p.comm === "b" || (k === 1 && p === w.people[0])) && (k === 1 || p.lang === "ar")).map((p) => p.address)); }; return w; };
    const still = two(); await still.play(); still.sound(name); assert.equal(still.mails().length, 9 - still.left.size); assert.ok(still.left.size >= 2); if (k === 1) assert.ok(still.calls.filter((x) => x.is === "POST /broadcasts").length === 3, "cut off between the old draft and the new one too");
    for (let n = 1; n <= still.n; n++) {
      const w = two(), at = `${name}, ${early}: ${how} ${n} ${still.order[n - 1]}`; w.faults.push({ n, how }); await w.play(40); w.sound(at);
      assert.deepEqual([w.db.stage(), w.mails().filter((x) => w.left.has(x)), [...w.at.sends.values()].filter((b) => b.status === "draft").length], ["done", [], 0], at); assert.ok(w.at.pressed.length <= 2, at);
    }
  }
});

test("row 18: while the lease of a dead start runs, nobody else sends or deletes", async () => {
  for (let n = 5; n <= clean.n; n += 3) {
    const w = make(); w.faults.push({ n, how: "dies after" }); let r;
    do { r = await w.start(); if (!r.dead) w.clock += 60000; } while (!r.dead);
    if (!w.db.lease) continue;
    w.clock = w.db.until - 1; const calls = w.calls.length; await w.start(); assert.equal(w.calls.length, calls, "at " + n);
  }
});

test("row 18: Send answered with an error, or the Broadcast looked up in every state in between: never pressed again", async () => {
  for (const bad of [() => no(500, ""), () => no(429, "rate_limit_exceeded"), () => no(422, "validation_error"), () => new Response("<html>", { status: 200 })]) for (const went of [true, false]) {
    const w = make(); w.web = (is) => { if (is.endsWith("/send")) { if (went) w.at.answer("POST", "https://api.resend.com" + is.slice(5), {}); else w.at.pressed.push(is); return bad(); } };
    await w.play(); w.sound(`went: ${went}`); assert.deepEqual([w.at.pressed.length, w.mails().length, new Set(w.db.recorded.values())], [2, went ? 8 : 0, new Set([went ? "sent" : "failed"])]);
  }
  // the draft can't be deleted at first: not called failed before it is gone
  const w = make(); let bad = 3; w.web = (is) => { if (is.endsWith("/send")) return no(500, ""); if (/^DELETE \/broadcasts/.test(is) && bad-- > 0) return no(500, ""); };
  await w.start(); w.clock += 60000; await w.start(); assert.ok(w.db.recorded.size < 8); await w.play(); w.sound(); assert.deepEqual([w.mails(), w.db.recorded.size, w.at.sends.size], [[], 8, 0]);
});

test("row 18: two faults in one morning, 600 mornings from a fixed seed", async () => {
  let x = 20261231; const roll = (n) => { x = (x * 48271) % 2147483647; return x % n; };
  for (let i = 0; i < 600; i++) {
    const w = make(), a = 1 + roll(clean.n), b = a + 1 + roll(60); w.faults.push({ n: a, how: HOWS[roll(3)] }, { n: b, how: HOWS[roll(3)] });
    await w.play(50); const at = `${JSON.stringify(w.faults)} ${clean.order[a - 1]}`; w.sound(at); assert.equal(w.db.stage(), "done", at);
  }
});
