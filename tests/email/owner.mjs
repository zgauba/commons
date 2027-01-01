// Sends ONE real digest to the platform owner while everybody else stays on hold (docs/plans/DIG-b5-owner-contract.md rows 3 to 6, 11, 12).
// By hand, from the Mac, one step at a time; never in CI, never from a server:
//   read -r DIGEST_OWNER_ID; export DIGEST_OWNER_ID                       (the owner's account id)
//   node owner.mjs look                                                   (sends nothing; shows the masked address)
//   DIGEST_OWNER_YES='<the masked address>' node owner.mjs send           (the one email. Broke off? The same again: it then only looks and clears up, and never sends)
//   node owner.mjs clean                                                  (after the owner has judged; with DIGEST_OWNER_CLEAN=sender the deployed sender deletes the contact)
// It runs the sender's own run.ts. Only the database's run functions are stood in for, as run 0: real runs start at 1. Commons isn't told of the contact before clean.
// Nothing readable is printed: no address but the masked one, no id, key, title or subject. An error says which step failed, never what a program or Resend answered.
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { runName } from "../../supabase/commons/functions/jc-email-send/contacts.ts";
import { build, TEXT } from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { API, ID, ok, Refused, Stopped, talk, when } from "../../supabase/commons/functions/jc-email-send/resend.ts";
import { KEYS, run } from "../../supabase/commons/functions/jc-email-send/run.ts";

const REF = "qrpxfssdeeuzmsmlbtbu", NAME = "jc-email-send", RUN = 0, MARK = "run " + RUN, MINUTE = 60000;
export const MAX_MS = 20 * MINUTE;
const HERE = dirname(fileURLToPath(import.meta.url)), PROGRAM = join(HERE, "../../supabase/commons/functions", NAME);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WHY = /\b(NOT_OWNER|NOT_HELD|RUN_OPEN|NOT_ON)\b/;
const NAMES = ["en", "ar"].map((l) => runName(RUN, l)), ours = (x) => NAMES.includes(x.name), unsent = (b) => ours(b) && ["draft", "scheduled"].includes(b.status);

// the only errors whose words are shown
class Halt extends Error {}

/* ---------- the real database and the deployed program ---------- */
const sh = promisify(execFile), cli = (args, cwd) => sh("env", ["-u", "SUPABASE_PROJECT_ID", "-u", "SUPABASE_WORKDIR", "supabase", ...args], { cwd, timeout: 60000, maxBuffer: 1 << 25 });
// the CLI puts a warning around its JSON
export function rowsOf(out) {
  for (let i = out.search(/[[{]/); i >= 0 && i < out.length; i++) if ("[{".includes(out[i])) {
    const end = out.lastIndexOf(out[i] === "{" ? "}" : "]");
    try { const j = JSON.parse(out.slice(i, end + 1)), rows = Array.isArray(j) ? j : j.rows; if (Array.isArray(rows)) return rows; } catch { /* the next bracket */ }
  }
  throw new Halt("the database's answer can't be read");
}
async function liveSql(query) {
  const git = (await sh("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: HERE })).stdout.trim(), main = dirname(git);      // only the main checkout is linked
  if (readFileSync(join(main, "supabase/.temp/project-ref"), "utf8").trim() !== REF) throw new Halt("the main checkout isn't linked to JubailCommons");
  return rowsOf((await cli(["db", "query", "--linked", "--agent=yes", "-o", "json", query], main)).stdout);
}
async function download() {
  const dir = mkdtempSync(join(tmpdir(), "jc-deployed-")), found = {};
  try {
    await cli(["functions", "download", NAME, "--project-ref", REF, "--use-api", "--workdir", dir], dir);
    for (const f of readdirSync(join(dir, "supabase/functions"), { recursive: true, withFileTypes: true })) if (f.isFile()) {
      const name = f.name in found ? join(f.parentPath, f.name) : f.name;       // two with one name: one too many, so a difference
      found[name] = readFileSync(join(f.parentPath, f.name), "utf8");
    }
    return found;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* ---------- the run functions of the database, for one reader ----------
   s: what is kept in the file: stage, and of the reader state, lang, how, contact, unanswered, lost (a contact may be there
   whose id never arrived), holds. d: the digest, only in the process that began the run.
   may(): who may still get it, asked right before Send. find(): the contact whose answer got lost */
export function standIn({ s, save, d, may, find, say }) {
  const why = () => (s.held ? "held" : null), ready = (l) => (s.state === "ready" && s.lang === l ? [s.contact] : []);
  const fns = {
    jc_digest_run_start: () => { s.started = true; return { run: RUN, readers: 1 }; },
    jc_digest_run_open: () => ({ stage: s.stage, day: s.day, why: why(), ready: { en: ready("en"), ar: ready("ar") }, off: [], to_delete: 0 }),
    jc_digest_run_give: () => {
      if (s.stage !== "handing" || why() || s.state !== "waiting" || !d) return { readers: [], left: 0, ...(why() && { why: why() }) };
      Object.assign(s, { state: "given", unanswered: true, lost: true, holds: true });
      return { readers: [{ id: "reader", address: d.address, contact: null, how: d.how, lang: d.lang, day: d.day ?? null, code: d.code, community: d.community, sections: d.sections }], left: 0 };
    },
    jc_digest_run_answers: ({ p_results: [x] }) => {
      const is = s.state === "given" && x.result === "ready" && !!x.contact;
      Object.assign(s, { contact: x.contact ?? s.contact, unanswered: false, lost: false, state: is ? "ready" : "over" });
      return is ? 1 : 0;
    },
    jc_digest_run_check: () => {
      if (s.stage !== "handing") return { go: false, why: "stage" };
      const go = s.state === "ready" && !why();
      if (!go) s.state = "over";
      s.stage = go ? "sending" : "emptying";
      return { go, readers: go ? 1 : 0, out: [], unanswered: [], ...(!go && { why: why() ?? "nobody" }) };
    },
    jc_digest_run_last: async ({ p_lang }) => {
      if (s.stage !== "sending") return { why: "stage", ready: [] };
      if (why()) return { why: why(), ready: [] };
      if (ready(p_lang).length && !await may()) Object.assign(s, { state: "over", stage: "emptying" });
      return { why: null, ready: ready(p_lang) };
    },
    jc_digest_run_result: ({ p_how, p_lang, p_result }) => {
      if (s.stage !== "sending" || s.state !== "ready" || p_how !== s.how || (p_lang ?? s.lang) !== s.lang) return 0;
      Object.assign(s, { state: "over", stage: "emptying", result: p_result });
      return 1;
    },
    jc_digest_run_emptied: async ({ p_results }) => {
      if (s.stage !== "emptying") return { finished: s.stage === "done", left: [] };
      // found here by its mark: run.ts would otherwise look for it by handing every unknown contact over for deletion
      if (s.unanswered) { s.contact = await find(); s.unanswered = false; }
      if (p_results.length && p_results.every((x) => x.result !== "failed")) s.holds = false;
      if (!s.holds) s.stage = "done";
      return { finished: !s.holds, left: s.holds ? [{ id: "reader", contact: s.contact, answered: true }] : [] };
    },
    jc_digest_strangers: ({ p_ids }) => p_ids.filter((x) => x !== s.contact).length,
    jc_digest_unsubscribed: () => { say("the contact reads unsubscribed at Resend: no email"); return 0; },
    jc_digest_alarm: ({ p_what }) => { say(`the deployed sender would have raised the alarm "${p_what}" here`); return null; },
  };
  // anything else, above all jc_digest_contacts_seen and _due, which would have strangers deleted
  return async (fn, args = {}) => {
    if (!Object.hasOwn(fns, fn)) { say("asked for something this script must never do: " + fn); throw new Halt("not for this script"); }
    const data = await fns[fn](args);
    save();
    return { data: structuredClone(data), error: null };
  };
}

/* ---------- the steps ---------- */
// what no call may do, whatever run.ts asks: delete a contact but the one clean named, press Send a second time
const SEND = /^\/broadcasts\/[^/]+\/send$/;
export function forbidden(method, path, { pressed, mayDelete }) {
  const contact = /^\/contacts\/([^/]+)$/.exec(path)?.[1];
  return (method === "DELETE" && !!contact && contact !== mayDelete) || (SEND.test(path) && !!pressed);
}
export async function owner(step, { env, sql = liveSql, fetch, now = Date.now, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log, file, deployed = download }) {
  const secrets = new Set(), secret = (...x) => x.forEach((v) => { if (typeof v === "string" && v.length > 3) secrets.add(v); });
  const hide = (x) => [...secrets].flatMap((v) => [v, encodeURIComponent(v)]).sort((a, b) => b.length - a.length).reduce((t, v) => t.replace(new RegExp(v.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&"), "giu"), "[hidden]"), String(x));
  const say = (...x) => log(hide(x.join(" ")));
  const at = async (what, go) => { try { return await go(); } catch (e) { throw e instanceof Halt ? e : new Halt(`${what}: failed` + (e instanceof Refused ? `, Resend refused us (${e.why})` : "")); } };
  secret(env.DIGEST_OWNER_ID);

  let s = null, mayDelete = null, key = "", t = null;
  const quota = { last: null, read: false };
  const save = () => { writeFileSync(file + ".new", JSON.stringify(s), { mode: 0o600 }); renameSync(file + ".new", file); };
  const load = () => {
    try { s = JSON.parse(readFileSync(file, "utf8")); } catch (e) { if (e.code !== "ENOENT") throw new Halt("the state file can't be read: stopping"); return; }
    secret(s.contact);
  };
  // every call to Resend goes through here, run.ts's too. A call refused here counts there as one without an answer
  const guarded = async (url, init) => {
    const path = decodeURIComponent(new URL(url).pathname);
    if (forbidden(init.method, path, { pressed: s?.pressed, mayDelete })) throw new Halt("not allowed");
    if (SEND.test(path)) {
      Object.assign(s, { pressed: true, before: { count: quota.last, at: now() } });
      save();                                                            // first: if this process dies now, Send counts as pressed
    }
    const r = await fetch(url, init), n = r.headers.get("x-resend-daily-quota");
    if (/^\d{1,6}$/.test(n ?? "")) { quota.last = Number(n); if ((init.method ?? "GET") === "GET") quota.read = true; }
    return r;
  };
  const deps = { fetch: guarded, now, wait, log: say, db: { rpc: () => { throw new Halt("no database here"); } } };
  const begin = () => (t = talk(deps, key, now()));
  const list = (what, path) => at(what, () => t.all(what, path));
  const contacts = () => list("Resend's contacts", "/contacts"), sends = () => list("Resend's Broadcasts", "/broadcasts"), lists = () => list("Resend's lists", "/segments");
  const mine = (c) => (s?.contact ? c.id === s.contact : !!s?.lost && c.last_name === MARK);

  async function open() {
    const rows = await at("the key", () => sql("select decrypted_secret as x from vault.decrypted_secrets where name = 'jc_resend_digest_key'")), x = rows[0]?.x;
    if (typeof x !== "string" || !/^re_\w+$/.test(x.trim())) throw new Halt("the key: not there, or it doesn't look like one");
    key = x.trim(); secret(key); begin();
  }
  // null = nothing to say
  async function ask() {
    const id = env.DIGEST_OWNER_ID ?? "";
    if (!UUID.test(id)) throw new Halt("DIGEST_OWNER_ID is missing or isn't an account id");
    let rows;
    try { rows = await sql(`select jc_private.digest_owner('${id}') as x`); }
    catch (e) { if (e instanceof Halt) throw e; const why = WHY.exec(`${e?.stderr ?? ""} ${e?.message ?? ""}`)?.[1]; throw new Halt("the owner's digest: " + (why ? "refused, " + why : "failed")); }      // one of four fixed words, nothing else of the error
    if (rows.length !== 1 || !("x" in rows[0])) throw new Halt("the owner's digest: failed");
    const x = typeof rows[0].x === "string" ? JSON.parse(rows[0].x) : rows[0].x;
    if (x) secret(x.address, x.code, ...(x.sections ?? []).flatMap((y) => (y.lines ?? []).flatMap((l) => [l.title_en, l.title_ar, l.ref])));
    return x;
  }
  /* what look shows and send begins with */
  async function fresh() {
    const d = await ask();
    if ((await contacts()).length) throw new Halt("Resend holds a contact already: stopping");
    if ((await sends()).some(ours) || (await lists()).some(ours)) throw new Halt("Resend holds a Broadcast or a list of this script's already: stopping");
    let x = null;
    try { x = d && build(d); } catch { throw new Halt("the owner's digest can't be written"); }
    if (!x) { say("nothing to say: no email"); return null; }
    if (typeof d.address !== "string" || !d.address.includes("@") || !d.masked || d.masked === d.address || !/^\d{4}-\d\d-\d\d$/.test(d.today)) throw new Halt("the owner's digest: not in the shape expected");
    secret(x.subject);
    say(`to ${d.masked}, ${d.lang === "ar" ? "Arabic" : "English"}, ${d.how}`);
    for (const y of d.sections) say(`  ${TEXT.en.sections[y.key]}: ${y.lines.length + (y.more ?? 0)}`);
    return d;
  }
  async function sameProgram() {
    const live = await at("reading the deployed program back", deployed), files = readdirSync(PROGRAM).filter((f) => f.endsWith(".ts"));
    const off = files.filter((f) => live[f] !== readFileSync(join(PROGRAM, f), "utf8")), more = Object.keys(live).filter((f) => !files.includes(f)).length;
    if (off.length || more) throw new Halt(`the deployed program isn't this one (${[...off, ...(more ? [more + " more"] : [])].join(", ")}): nothing sent`);
    say(`the deployed program: ${files.length} files, all equal`);
  }

  async function send() {
    let d = null;
    load();
    if (s?.stage === "done") throw new Halt("it has been run already: nothing sent. Next: clean");
    if (s) {
      say("going on after a break: only looking and clearing up, nothing is sent");
      await open();
      if (s.stage === "handing") { Object.assign(s, { started: true, stage: "emptying", state: "over" }); save(); }
    } else {
      await sameProgram();
      await open();
      d = await fresh();
      if (!d) return false;
      if (env.DIGEST_OWNER_YES !== d.masked) throw new Halt("DIGEST_OWNER_YES isn't the masked address above: nothing sent");
      s = { stage: "handing", started: false, state: "waiting", lang: d.lang, how: d.how, day: d.today, contact: null, unanswered: false, lost: false, holds: false, held: false, pressed: false };
      try { writeFileSync(file, JSON.stringify(s), { flag: "wx", mode: 0o600 }); } catch { throw new Halt("the state file can't be made: nothing sent"); }
    }
    const may = async () => {
      try {
        if ((await contacts()).some((c) => !mine(c))) { say("Resend holds a contact that isn't this script's: not sent"); return false; }
        const x = await ask();
        if (x && ["address", "how", "lang"].every((k) => x[k] === d[k])) return true;
        say("asked again just before Send, the answer is another one: not sent");
      } catch (e) { say((e instanceof Halt ? e.message : "the last look: failed") + ": not sent"); }
      return false;
    };
    const find = async () => (await contacts()).find(mine)?.id ?? null;
    deps.db.rpc = standIn({ s, save: () => { secret(s.contact); save(); }, d, may, find, say });

    for (const end = now() + MAX_MS; ;) {
      begin();
      try { await run(t, { lease: "", at: "", ...(s.started ? { run: { id: RUN, stage: s.stage } } : { morning: true }) }, {}, deps); }
      catch (e) {
        if (e instanceof Refused) { s.held = true; save(); }             // as the database does: everybody is on hold then
        say(e instanceof Refused ? `Resend refused us (${e.why})` : "stopped at " + (e instanceof Stopped ? e.step : "an error"));
      }
      if (s.stage === "done") break;
      if (now() + MINUTE > end) { say("not finished after 20 minutes. Run send again: it only looks and clears up"); return false; }
      await wait(MINUTE);
    }

    begin();
    say({ sent: "SENT: Resend says so", unknown: "cancelled while sending: it may have arrived" }[s.result] ?? "NOT sent");
    if (s.pressed) await counted();
    let text = 0;
    if (!s.contact) s.contact = await find();                            // Resend made it only after the run had looked
    if (s.contact) {
      save();
      const r = await at("reading the contact back", () => t.resend("", "GET", "/contacts/" + encodeURIComponent(s.contact)));
      if (r?.status === 200 ? KEYS.some((k) => r.body?.properties?.[k]?.value) : r?.status !== 404) text = 1;
    }
    const left = await remains();
    if (text) say("the contact still holds text, or can't be read");
    return s.result === "sent" && !text && !left.lists && !left.drafts;
  }

  // K6: does Resend's daily count hold Broadcasts?
  async function counted() {
    const day = (ms) => new Date(ms).toISOString().slice(0, 10), from = s.before.at, to = now(), count = quota.last;
    let others = 0, own = 0, after = "";
    try {
      for (;;) {                                                         // newest first: no further than the time before Send
        const r = await t.resend("", "GET", "/emails?limit=100" + (after && "&after=" + encodeURIComponent(after))), rows = r?.body?.data;
        if (!ok(r) || !Array.isArray(rows)) throw new Stopped("");
        for (const x of rows) if (when(x.created_at) >= from && when(x.created_at) <= to) { if (String(x.subject).startsWith(TEXT[s.lang][s.how] + ":")) own++; else others++; }
        if (!r.body.has_more || !rows.length || when(rows.at(-1).created_at) < from) break;
        after = String(rows.at(-1).id);
      }
    } catch { others = null; }
    say(`Resend's daily count: ${s.before.count ?? "not given"} before Send (${day(from)} UTC), ${count ?? "not given"} after (${day(to)} UTC)`);
    if (day(from) !== day(to)) say("  not the same day at Resend: this says nothing");
    if (!quota.read) say("  no answer that only reads carries the count");
    say(others === null ? "  Resend's list of emails can't be read" : `  other emails in Resend's list between the two: ${others} (this digest itself: ${own}, not counted)`);
  }
  async function remains() {
    const c = (await contacts()).length, all = await lists(), left = { contacts: c, lists: all.filter(ours).length, drafts: (await sends()).filter(unsent).length };
    say(`left at Resend: ${c} contacts, ${all.length} lists (${left.lists} of this script), ${left.drafts} unsent drafts of this script`);
    return left;
  }

  async function clean() {
    const how = env.DIGEST_OWNER_CLEAN ?? "";
    if (!["", "sender"].includes(how)) throw new Halt("DIGEST_OWNER_CLEAN is sender, or not set");
    load();
    if (s && s.stage !== "done") throw new Halt("the run isn't finished: send first, it only looks and clears up");
    await open();
    const there = await contacts();
    if (there.length > 1 || there.some((c) => !mine(c))) throw new Halt("Resend holds a contact that isn't this script's: nothing touched");
    // the drafts first: Resend may keep a list as long as a draft uses it
    for (const [what, rows] of [["broadcasts", (await sends()).filter(unsent)], ["segments", (await lists()).filter(ours)]])
      for (const x of rows) await at("deleting what is left", () => t.resend("", "DELETE", `/${what}/${encodeURIComponent(x.id)}`));
    if (there.length) {
      const id = there[0].id;
      if (!ID.test(id)) throw new Halt("the contact's id isn't one of Resend's");
      if (how) {
        await at("telling Commons of the contact", () => sql(`select jc_private.digest_contact_save(null, '${id}', now())`));
        say("Commons knows the contact now: the deployed sender deletes it");
        for (let n = 0; n < 10 && (await contacts()).length; n++) { await wait(MINUTE); begin(); }
      } else {
        mayDelete = id;
        await at("deleting the contact", () => t.resend("", "DELETE", "/contacts/" + encodeURIComponent(id)));
      }
    }
    const left = await remains();
    if (left.contacts) { say("a contact is still there: run clean again"); return false; }
    if (s) unlinkSync(file);
    return !left.lists && !left.drafts;
  }

  const steps = { look: async () => { await open(); await fresh(); return true; }, send, clean };
  let locked = false;
  try {
    if (!Object.hasOwn(steps, step ?? "")) throw new Halt("steps: look send clean");
    // two at once: one would clear the text under the other's Send
    if (step !== "look") try { writeFileSync(file + ".lock", "", { flag: "wx", mode: 0o600 }); locked = true; }
      catch (e) { throw new Halt(e.code === "EEXIST" ? `another one is going; if none is, delete ${basename(file)}.lock` : "no lock can be made: stopping"); }
    return await steps[step]();
  } catch (e) { throw new Error(hide(e instanceof Halt ? e.message : "stopped at an error")); }
  finally { if (locked) unlinkSync(file + ".lock"); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  owner(process.argv[2], { env: process.env, fetch, file: join(homedir(), ".commons-digest-owner.json") }).then((ok) => { if (!ok) process.exitCode = 1; }, (e) => { console.error(e.message); process.exitCode = 1; });
