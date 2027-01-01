// The script that sends one real digest to the platform owner can reach nobody else, and sends once (docs/plans/DIG-b5-owner-contract.md rows 3 to 6, 11, 12).
// The pretend Resend of morning.mjs and a pretend database stand in: nothing here leaves the machine. Every address, id, code and title is made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { allowed, hasText, KEY, no, resend, T0 } from "./morning.mjs";
import { build, FROM, layout } from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { valuesOf } from "../../supabase/commons/functions/jc-email-send/run.ts";
import { forbidden, MAX_MS, owner, rowsOf, standIn } from "./owner.mjs";

const ID = "0a1b2c3d-0000-4000-8000-00000000abcd", TO = "owner+test@home.test", MASKED = "o•••@home.test", DAY = "2027-01-12", LAMP = "Lamp (blue) & more";
const content = (more = {}) => ({ address: TO, masked: MASKED, how: "weekly", lang: "en", day: 2, code: "ab".repeat(16), community: "town-a", today: DAY,
  sections: [{ key: "marketplace", lines: [{ kind: "market_ended", ref: "00000000-0000-4000-8000-000000001001", title_en: LAMP, title_ar: "مصباح أزرق" }, { kind: "market_check", ref: "00000000-0000-4000-8000-000000001002", title_en: "Chair of nobody" }], more: 3 }, { key: "home", lines: [{ kind: "parcel", n: 1 }] }], ...more });
const SUBJECT = build(content()).subject, SECRETS = [TO, encodeURIComponent(TO), "owner+test", ID, KEY, content().code, LAMP, "Chair of nobody", "مصباح", SUBJECT, "00000000-0000-4000-8000-00000000100"];
const PROGRAM = new URL("../../supabase/commons/functions/jc-email-send/", import.meta.url);
const program = () => Object.fromEntries(readdirSync(PROGRAM).map((f) => [f, readFileSync(new URL(f, PROGRAM), "utf8")]));

/* w.before(name): just before a call, name = "POST /contacts" or "owner 2" (the second time digest_owner is asked). w.web(name): another answer of Resend's.
   w.fault = { n, how }: the nth call of this go "dies before" | "dies after" (the process is gone) | "lost" (no answer comes) */
function world(o = {}) {
  const w = { clock: T0, owner: () => content(), held: () => true, asked: 0, order: [], calls: [], queries: [], said: [], emails: [], count: 4, header: () => true, live: program(), fault: null, n: 0, file: join(mkdtempSync(join(tmpdir(), "dig-owner-")), "state.json"), ...o };
  w.at = resend({ clock: () => w.clock });
  const go = async (step, env = {}) => {
    let die; const died = new Promise((r) => { die = () => { w.dead = true; r("dead"); return never(); }; }), never = () => new Promise(() => {}), said = [];
    w.dead = false; w.n = 0;
    const doIt = async (name, real) => {
      if (w.dead) return never();
      const hit = ++w.n === w.fault?.n ? w.fault.how : null;
      w.order.push(name); await w.before?.(name);
      if (hit === "dies before") return die();
      const r = await real();
      if (hit === "dies after") return die();
      if (hit === "lost") throw new TypeError(`lost ${TO} ${KEY}`);
      return r;
    };
    const fetch = (url, init) => {
      const u = new URL(url), name = `${init.method ?? "GET"} ${decodeURIComponent(u.pathname)}`;
      w.clock += 10; w.calls.push({ name, body: init.body && JSON.parse(init.body) });
      if (u.pathname !== "/emails") allowed(init.method, url, init.body);
      assert.equal(new Headers(init.headers).get("authorization"), "Bearer " + KEY);
      return doIt(name, async () => {
        w.at.tick();
        const list = [...w.at.mails.map((m, i) => ({ id: "m-" + i, to: [m.to], from: FROM, subject: m.subject, created_at: new Date(w.sentAt ??= w.clock).toISOString() })), ...w.emails].sort((a, b) => b.created_at.localeCompare(a.created_at));
        const r = w.web?.(name) ?? (u.pathname === "/emails" ? new Response(JSON.stringify({ object: "list", has_more: false, data: list })) : w.at.answer(init.method, url, init));
        if (w.header(name)) r.headers.set("x-resend-daily-quota", String(w.count + w.at.mails.length));
        return r;
      });
    };
    const sql = (q) => {
      w.queries.push(q);
      if (q === "select jc_private.digest_held() and not exists (select 1 from jc_digest_runs where stage <> 'done') as x") return doIt("held", async () => [{ x: w.held() }]);
      if (q === "select jc_private.digest_key() as x") return doIt("key", async () => [{ x: w.key ?? KEY }]);
      if (q === `select jc_private.digest_owner('${ID}') as x`) { const n = ++w.asked; return doIt("owner " + n, async () => [{ x: w.owner(n) }]); }
      const save = /^select jc_private\.digest_contact_save\(null, '([\w-]+)', now\(\)\)$/.exec(q);
      assert.ok(save, "a query nobody expects");
      return doIt("save", async () => { w.saved = save[1]; return [{}]; });
    };
    let res, err;
    try { res = await Promise.race([died, owner(step, { env: { DIGEST_OWNER_ID: ID, DIGEST_OWNER_YES: MASKED, ...env }, sql, fetch, now: () => w.clock, wait: async (ms) => { if (w.dead) return never(); w.clock += ms; await w.waited?.(ms); }, log: (x) => said.push(x), file: w.file, deployed: async () => w.live, ...(w.marks !== undefined && { marks: w.marks }) })]); }
    catch (e) { err = e; said.push(e.message, String(e.stack), String(e.cause ?? "")); }
    if (res === "dead") rmSync(w.file + ".lock", { force: true });       // as the message says to do by hand
    w.said.push(...said);
    const text = said.join("\n");
    for (const x of SECRETS) assert.ok(!text.toLowerCase().includes(x.toLowerCase()), "said: " + x);
    assert.doesNotMatch(text, /\b[cbs]-\d/, "said: an id at Resend");
    assert.ok(!text.includes("must never do"), "a function that could delete strangers was asked for");
    if (existsSync(w.file)) for (const x of [TO, KEY, ID, content().code, "Lamp", "Chair", SUBJECT]) assert.ok(!readFileSync(w.file, "utf8").includes(x), "kept in the file: " + x);
    if (err) throw err;
    return res;
  };
  w.go = go;
  w.writes = () => w.calls.filter((c) => !c.name.startsWith("GET "));
  w.left = () => ({ text: [...w.at.contacts.values()].filter(hasText).length, lists: [...w.at.segments.values()].filter((x) => x.name.startsWith("Commons run 0")).length, drafts: [...w.at.sends.values()].filter((x) => x.status === "draft").length });
  w.says = (re) => assert.match(w.said.join("\n"), re);
  return w;
}
const NOTHING = { text: 0, lists: 0, drafts: 0 };
const untouched = (w, c) => assert.deepEqual(w.at.contacts.get(c.id), c);

test("the whole way: look sends nothing, send sends one email, as the sender would write it, a second send nothing, clean leaves nothing", async () => {
  for (const d of [content(), content({ lang: "ar", how: "daily", day: null })]) {
    const w = world({ owner: () => d });
    assert.equal(await w.go("look"), true);
    assert.deepEqual([w.writes(), existsSync(w.file), w.says(/to o•••@home\.test, (English, weekly|Arabic, daily)\n {2}Marketplace: 5\n {2}Your Home: 1/)], [[], false, undefined]);
    assert.equal(await w.go("send"), true);
    assert.equal(w.at.mails.length, 1);
    const [m] = w.at.mails, b = [...w.at.sends.values()][0], l = layout(d.lang, DAY);
    assert.deepEqual([m.to, m.values, m.html, b.text, b.from, b.name], [TO, valuesOf(build(d)), l.html, l.text, FROM, "Commons run 0 " + d.lang]);
    assert.deepEqual([w.left(), w.at.pressed.length, w.at.contacts.size, statSync(w.file).mode & 0o777], [NOTHING, 1, 1, 0o600]);
    assert.ok(w.calls.every((c) => !c.body?.email || c.body.email === TO));
    await assert.rejects(w.go("send"), /run already .* SENT: Resend says so/);
    // also without its file: Resend's own history says it
    assert.equal(await w.go("clean"), true);
    assert.deepEqual([w.at.contacts.size, existsSync(w.file), existsSync(w.file + ".lock")], [0, false, false]);
    w.says(/left at Resend: 0 contacts, 1 lists \(0 of this script\), 0 unsent drafts/);
    await assert.rejects(w.go("send"), /Resend holds a Broadcast or a list/); await assert.rejects(w.go("look"), /Resend holds a Broadcast or a list/);
    assert.equal(w.at.mails.length, 1);
  }
});

test("row 3: nothing to say: no email, nothing written anywhere", async () => {
  for (const d of [null, content({ sections: [] })]) {
    const w = world({ owner: () => d });
    assert.deepEqual([await w.go("look"), await w.go("send")], [true, false]);
    assert.deepEqual([w.writes(), existsSync(w.file)], [[], false]); w.says(/nothing to say: no email/);
  }
});

test("row 4: another contact at Resend, from the beginning or at any call before Send: no email, and it stays as it is", async () => {
  const w = world(), c = w.at.put("other@home.test", {}, { jc_subject: "theirs" });
  for (const step of ["look", "send"]) await assert.rejects(w.go(step), /holds a contact already/);
  assert.deepEqual([w.writes(), existsSync(w.file)], [[], false]); untouched(w, c);

  const plain = world(); await plain.go("send");
  // the last time the contacts are read is just before the last question to the database
  const last = plain.order.lastIndexOf("GET /contacts", plain.order.indexOf("owner 3")) + 1, made = plain.order.indexOf("POST /contacts") + 1, first = plain.order.indexOf("GET /contacts") + 1;
  assert.ok(first > 0 && first < made && made < last);
  for (const who of ["other@home.test", TO]) for (let n = first + 1; n <= (who === TO ? made - 1 : last); n++) {
    const v = world(); let k = 0, x; v.before = () => { if (++k === n) { x = v.at.put(who, {}, { jc_subject: "theirs" }); x = structuredClone(x); } };
    const at = `${who === TO ? "the owner's own address" : "a stranger"} before ${n} ${plain.order[n - 1]}`;
    assert.equal(await v.go("send"), false, at);
    assert.deepEqual([v.at.mails.length, v.at.pressed.length], [0, 0], at);
    untouched(v, x);
    await assert.rejects(v.go("clean"), /isn't this script's: nothing touched/, at); untouched(v, x);
  }
});

test("row 4: digest_owner asked again, before the draft and right before Send: an error, nothing, or another address, how or language, and no Send", async () => {
  const no = { refused: () => { throw Object.assign(new Error(`failed ${TO} ${ID}`), { stderr: `ERROR: NOT_ON ${TO}` }); }, nothing: () => null, address: () => content({ address: "new@home.test" }), how: () => content({ how: "daily", day: null }), lang: () => content({ lang: "ar" }) };
  for (const from of [2, 3]) for (const [name, other] of Object.entries(no)) {
    const w = world({ owner: (n) => (n >= from ? other() : content()) }), at = `${name}, time ${from}`;
    assert.equal(await w.go("send"), false, at);
    assert.deepEqual([w.asked, w.at.mails.length, w.at.pressed.length, w.calls.filter((c) => c.name === "POST /broadcasts").length, w.left()], [from, 0, 0, from - 2, NOTHING], at);
    w.says(name === "refused" ? /refused, NOT_ON: not sent/ : /another one: not sent/); w.says(/NOT sent/);
    assert.equal(await w.go("clean"), true, at);
    w.owner = () => content(); assert.equal(await w.go("send"), true, at + ": never sent, so after clean it may be");
  }
  const w = world({ owner: (n) => content(n > 1 ? { sections: [{ key: "home", lines: [{ kind: "parcel", n: 2 }] }] } : {}) });
  assert.equal(await w.go("send"), true, "news that came meanwhile is no reason not to send");
});

test("row 5: one file of the deployed program different, missing, one too many, or not to be read: nothing is asked of Resend", async () => {
  const files = Object.keys(program()); assert.equal(files.length, 7);
  const off = [...files.map((f) => (x) => { x[f] += " "; }), (x) => { delete x["run.ts"]; }, (x) => { x["more.ts"] = ""; }];
  for (const change of off) {
    const w = world(); change(w.live);
    await assert.rejects(w.go("send"), /isn't this one .*: nothing sent/);
    assert.deepEqual([w.calls, w.queries, existsSync(w.file)], [[], [], false]);
  }
  const w = world(); Object.defineProperty(w, "live", { get() { throw new Error("no " + KEY); } });
  await assert.rejects(w.go("send"), /reading the deployed program back: failed/); assert.deepEqual(w.calls, []);
});

test("row 4: without the yes to exactly the masked address nothing is written", async () => {
  for (const DIGEST_OWNER_YES of [undefined, "", "yes", "x•••@home.test", TO]) {
    const w = world(); await assert.rejects(w.go("send", { DIGEST_OWNER_YES }), /DIGEST_OWNER_YES isn't/);
    assert.deepEqual([w.writes(), existsSync(w.file)], [[], false]);
  }
});

test("row 4: broken off at any call, or an answer lost at any: one email at most, a later send never presses Send, and nothing stays behind", async () => {
  const plain = world(); await plain.go("send");
  const press = plain.order.findIndex((x) => x.endsWith("/send")) + 1; let sent = 0;
  for (const how of ["dies before", "dies after", "lost"]) for (let n = 1; n <= plain.order.length; n++) {
    const w = world(), at = `${how} ${n} ${plain.order[n - 1]}`; w.fault = { n, how };
    let first; try { first = await w.go("send"); } catch { first = "stopped"; }
    w.fault = null; w.clock += 60000;
    const pressed = w.at.pressed.length, begun = existsSync(w.file);
    const calls = w.calls.length;
    if (begun && JSON.parse(readFileSync(w.file, "utf8")).stage !== "done") await w.go("send");
    assert.deepEqual(w.calls.slice(calls).filter((c) => c.name.startsWith("POST ")), [], at + ": a later send makes nothing");
    if (begun) assert.equal(w.at.pressed.length, pressed, at + ": pressed by a later send");
    w.at.tick();
    assert.ok(w.at.mails.length <= 1 && w.at.pressed.length <= 1, at);
    for (const m of w.at.mails) assert.deepEqual([m.to, m.values], [TO, valuesOf(build(content()))], at);
    assert.deepEqual(w.left(), NOTHING, at);
    if (n === press) assert.equal(w.at.mails.length, how === "dies before" ? 0 : 1, at);
    if (begun) { assert.equal(await w.go("clean"), true, at); assert.deepEqual([w.at.contacts.size, existsSync(w.file)], [0, false], at); }
    sent += w.at.mails.length;
  }
  assert.ok(sent > 20);
});

test("row 4: the functions that would have strangers deleted are refused, and the script's own guard keeps Send to one", async () => {
  const said = [], rpc = standIn({ s: {}, save: () => {}, d: null, may: null, find: null, say: (x) => said.push(x) });
  for (const fn of ["jc_digest_contacts_seen", "jc_digest_contacts_due", "jc_digest_contacts_done", "constructor"]) await assert.rejects(rpc(fn, { p_ids: ["x"], p_limit: 100 }), /not for this script/);
  assert.equal(said.length, 4);
  for (const [method, path, more, is] of [["DELETE", "/contacts/c-1", {}, true], ["DELETE", "/contacts/c-1", { mayDelete: "c-2" }, true], ["DELETE", "/contacts/c-1", { mayDelete: "c-1" }, false], ["DELETE", "/contacts/c-1/segments/s-1", {}, true], ["DELETE", "/contacts/a%2Fb%40home.test", {}, true], ["DELETE", "/contacts/c-1%2Fx", { mayDelete: "c-1" }, true], ["DELETE", "/segments/s-1", {}, false],
    ["POST", "/broadcasts/b-1/send", {}, false], ["POST", "/broadcasts/b-1/send", { pressed: true }, true], ["POST", "/broadcasts/b-1/cancel", { pressed: true }, false]]) assert.equal(forbidden(method, path, more), is, `${method} ${path}`);
  // never answered when it was made: its id is found by its mark, without those functions
  const w = world(); w.fault = { n: (await (async () => { const p = world(); await p.go("send"); return p.order.indexOf("POST /contacts") + 1; })()), how: "lost" };
  assert.equal(await w.go("send"), false); assert.deepEqual([w.at.contacts.size, w.left(), w.at.mails.length], [1, NOTHING, 0]);
  w.fault = null; assert.equal(await w.go("clean"), true); assert.equal(w.at.contacts.size, 0);
});

test("two at once: the second is refused; still sending after 20 minutes: it ends, and a later send only looks", async () => {
  const w = world(); writeFileSync(w.file + ".lock", "");
  for (const step of ["send", "clean"]) await assert.rejects(w.go(step), /another one is going/);
  assert.ok(existsSync(w.file + ".lock")); assert.deepEqual(w.calls, []);
  const v = world(); v.at.stuck = true; const began = v.clock;
  assert.equal(await v.go("send"), false); v.says(/not finished after 20 minutes/);
  assert.ok(v.clock - began <= MAX_MS + 60000 && v.clock - began > MAX_MS - 120000);
  await assert.rejects(v.go("clean"), /isn't finished/);
  v.at.stuck = false; v.clock += 60000;
  assert.equal(await v.go("send", { DIGEST_OWNER_YES: "" }), true);
  assert.deepEqual([v.at.mails.length, v.at.pressed.length, v.left()], [1, 1, NOTHING]);
  // a Resend that refuses us: held, as the database would, so nothing is sent
  const u = world(); u.web = (is) => (is === "POST /contacts" ? no(403, "suspended_api_key", "closed " + TO) : undefined);
  assert.equal(await u.go("send"), false); u.says(/refused us \(closed\)/); assert.deepEqual([u.at.mails.length, u.left()], [0, NOTHING]);
});

test("row 11: the daily count before Send and after, both days, and how many other emails went between", async () => {
  const mail = (ms, subject = "Your code") => ({ id: "e" + ms, to: ["somebody@home.test"], from: FROM, subject, created_at: new Date(T0 + ms).toISOString() });
  const w = world({ emails: [mail(-60000), mail(30000), mail(40000)] }); await w.go("send");
  w.says(/before Send: 4, read 2027-01-12 05:10:\d\d UTC by a call that only reads\n.*after Send: 5, read 2027-01-12 05:11:\d\d UTC by a call that only reads\n {2}other emails in Resend's list between the two: 2 \(this digest itself: 1, not counted\)/);
  const writes = world({ header: (is) => !is.startsWith("GET ") }); await writes.go("send"); writes.says(/before Send: 4, read .* by a call that writes\n.*after Send: 5, read .* by a call that writes/);
  const none = world({ header: () => false }); await none.go("send"); none.says(/before Send: none was read\n.*after Send: none was read/);
  { // read only before Send: the old number isn't shown as the new one. Or last of all by the list of emails: that one counts
    const old = world(); old.header = () => !old.at.pressed.length; await old.go("send"); old.says(/before Send: 4, .*\n.*after Send: none was read, so this says nothing/);
    const end = world({ header: (is) => is === "GET /contacts" || is === "GET /emails" }); end.before = (is) => { if (is === "GET /emails") end.count = 9; }; await end.go("send"); end.says(/after Send: 10, read .* only reads/);
  }
  const late = world({ clock: Date.parse("2027-01-12T23:59:50Z") }); await late.go("send"); late.says(/not the same day at Resend/);
  const blind = world({ web: (is) => (is === "GET /emails" ? no(500, "internal") : undefined) }); assert.equal(await blind.go("send"), true); blind.says(/list of emails can't be read/);
});

test("row 12: clean: only its own contact, list and draft; told to the sender only on request; the file goes last", async () => {
  const w = world(); await w.go("send");
  const other = w.at.put("other@home.test"), before = w.writes().length;
  for (const env of [{}, { DIGEST_OWNER_CLEAN: "sender" }]) await assert.rejects(w.go("clean", env), /nothing touched/);
  await assert.rejects(w.go("clean", { DIGEST_OWNER_CLEAN: "yes" }), /is sender, unfinished, or not set/);
  assert.deepEqual([w.writes().length, w.saved, existsSync(w.file)], [before, undefined, true]);
  w.at.contacts.delete(other.id);
  // what a run that went wrong might leave; another run's isn't ours
  const s = w.at.segment("Commons run 0 ar"); w.at.send("Commons run 0 ar", "draft", { segment: s.id }); w.at.tied = true; w.at.send("Commons run 7 en", "draft");
  const id = [...w.at.contacts.keys()][0]; w.at.undeletable.add(id);
  assert.equal(await w.go("clean"), false); assert.ok(existsSync(w.file), "a contact is left, so the file stays");
  assert.deepEqual([w.left().lists, [...w.at.sends.values()].map((x) => x.name + " " + x.status)], [0, ["Commons run 0 en sent", "Commons run 7 en draft"]]);
  w.at.undeletable.clear();
  let minutes = 0; w.waited = (ms) => { if (ms === 60000 && ++minutes === 2) w.at.contacts.delete(w.saved); };      // the deployed sender
  const calls = w.writes().length;
  assert.equal(await w.go("clean", { DIGEST_OWNER_CLEAN: "sender" }), true);
  assert.deepEqual([w.saved, w.writes().length, minutes, existsSync(w.file)], [id, calls, 2, false]);
  // nothing was ever sent and there is no file: only the counts, and a contact isn't taken for ours
  const v = world(); assert.equal(await v.go("clean"), true); v.at.put(TO, { last_name: "run 0" }); await assert.rejects(v.go("clean"), /nothing touched/); assert.deepEqual(v.writes(), []);
});

test("another run open, no hold, or no answer: neither a later send nor clean touches anything", async () => {
  const held = [() => false, () => null, () => "true", () => { throw new Error(TO); }];
  for (const no of held) {
    const w = world(); w.at.stuck = true; await w.go("send");            // not finished: the later send would go on
    const s = w.at.segment("Commons run 7 en"); w.at.send("Commons run 7 en", "draft", { segment: s.id }); w.at.stuck = false; w.clock += 60000;
    const calls = w.calls.length, kept = readFileSync(w.file, "utf8"); w.held = no;
    await assert.rejects(w.go("send"), /nothing touched/);
    assert.deepEqual([w.calls.length, readFileSync(w.file, "utf8")], [calls, kept]);
    w.held = () => true; await w.go("send");
    const then = w.calls.length; w.held = no; await assert.rejects(w.go("clean"), /nothing touched/); assert.equal(w.calls.length, then);
  }
});

test("without the run mark send doesn't begin", async () => {
  const w = world({ marks: false }); await assert.rejects(w.go("send"), /MARKS/); assert.deepEqual([w.calls, w.queries, existsSync(w.file)], [[], [], false]);
});

test("the contact can't be cleared: only clean with unfinished ends it, and only then", async () => {
  const w = world(); w.web = (is) => (is.startsWith("PATCH ") ? no(500, "internal") : undefined);
  assert.equal(await w.go("send"), false); w.says(/not finished .*DIGEST_OWNER_CLEAN=unfinished/); assert.equal(w.left().text, 1);
  for (const env of [{}, { DIGEST_OWNER_CLEAN: "sender" }]) await assert.rejects(w.go("clean", env), /isn't finished/);
  const c = w.at.put("other@home.test"); await assert.rejects(w.go("clean", { DIGEST_OWNER_CLEAN: "unfinished" }), /isn't this script's/); assert.equal(w.at.contacts.size, 2); w.at.contacts.delete(c.id);
  const s = w.at.segment("Commons run 0 en"); w.at.send("Commons run 0 en", "draft", { segment: s.id });
  assert.equal(await w.go("clean", { DIGEST_OWNER_CLEAN: "unfinished" }), true);
  assert.deepEqual([w.at.contacts.size, w.left(), existsSync(w.file)], [0, NOTHING, false]);
  // still sending, or finished: not for those
  const v = world(); v.at.stuck = true; await v.go("send"); await assert.rejects(v.go("clean", { DIGEST_OWNER_CLEAN: "unfinished" }), /only for a run that got stuck/);
  v.at.stuck = false; v.clock += 60000; await v.go("send"); await assert.rejects(v.go("clean", { DIGEST_OWNER_CLEAN: "unfinished" }), /only for a run that got stuck/); assert.equal(v.at.contacts.size, 1);
});

test("run already: the message says what became of it", async () => {
  const again = async (w) => { await w.go("send"); let m; await assert.rejects(w.go("send"), (e) => { m = e.message; return true; }); return m; };
  assert.match(await again(world()), /SENT: Resend says so/);
  const off = world(); off.before = (is) => { if (is === "GET /broadcasts" && off.at.pressed.length) for (const b of off.at.sends.values()) b.status = "canceled"; };
  const may = await again(off); assert.match(may, /may have arrived/); assert.doesNotMatch(may, /not sent|nothing sent/i);
  assert.match(await again(world({ owner: (n) => (n > 1 ? null : content()) })), /NOT sent/);
});

test("row 6: nothing of an error gets out, and nothing that isn't an account id or a key gets in", async () => {
  for (const DIGEST_OWNER_ID of [undefined, "", "1", ID + "' or true --", `${ID}\n`]) {
    const w = world(); await assert.rejects(w.go("look", { DIGEST_OWNER_ID }), /DIGEST_OWNER_ID/); assert.equal(w.asked, 0);
  }
  for (const key of ["", "not a key " + KEY, null, 5]) { const w = world(); w.key = key ?? {}; await assert.rejects(w.go("look"), /the key/); assert.deepEqual(w.calls, []); }
  const all = [TO, ID, KEY, LAMP, SUBJECT, content().code].join(" ");
  for (const [stderr, says] of [[all, /^the owner's digest: failed$/], ["ERROR: NOT_OWNER " + all, /^the owner's digest: refused, NOT_OWNER$/]]) {
    const w = world({ owner: () => { throw Object.assign(new Error("Command failed: " + all), { stderr }); } }); await assert.rejects(w.go("look"), (e) => says.test(e.message));
  }
  for (const d of [content({ masked: TO }), content({ masked: "" }), content({ today: null }), content({ sections: [{ key: "home", lines: [{ kind: LAMP }] }] })]) { const w = world({ owner: () => d }); await assert.rejects(w.go("send"), /owner's digest/); assert.deepEqual(w.writes(), []); }
  for (const is of ["GET /contacts", "GET /broadcasts", "GET /segments"]) { const w = world({ web: (x) => (x === is ? no(422, "validation_error", all) : undefined) }); await assert.rejects(w.go("look"), /^Error: Resend's \w+: failed$/); }
  { const w = world(); writeFileSync(w.file, "{" + "x"); await assert.rejects(w.go("send"), /can't be read: stopping/); assert.deepEqual(w.calls, []); }
  { // a title that is also a word of ours: hidden all the same. An error nobody foresaw: not one word of it
    const w = world({ owner: () => content({ sections: [{ key: "marketplace", lines: [{ ...content().sections[0].lines[0], title_en: "Marketplace" }] }] }) }); await w.go("look"); w.says(/\[hidden\]: 1/);
    const v = world(); v.waited = (ms) => { if (ms === 60000) throw new Error("somebody@else.test"); }; await assert.rejects(v.go("send"), /^Error: stopped at an error$/);
  }
  await assert.rejects(world().go("nothing"), /steps: look send clean/);
});

test("the CLI's answer: only its rows; CI never runs the script, and it does nothing when imported", () => {
  const rows = [{ x: { title: 'a "rows": [1] } ] in a title' } }];
  for (const out of [JSON.stringify(rows), JSON.stringify({ boundary: "b", rows, warning: "text" }), "note\n" + JSON.stringify({ warning: "[x]", rows }, null, 2) + "\nbye"]) assert.deepEqual(rowsOf(out), rows);
  for (const out of ["", "no json", '{"error":"x"}']) assert.throws(() => rowsOf(out), /can't be read/);
  const src = readFileSync(new URL("./owner.mjs", import.meta.url), "utf8");
  assert.ok(src.includes("if (import.meta.url === pathToFileURL(process.argv[1]"));
  assert.ok(!/@(?!home\.test)[\w-]+\.(com|ae)/.test(src) && !/\bre_[A-Za-z0-9]{6,}/.test(src));
});
