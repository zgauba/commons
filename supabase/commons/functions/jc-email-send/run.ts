// Jubail Commons: one morning's digest (DIG-b4b, docs/plans/DIG-b4-contract.md, "The run, step by step" and rows 14 to 22). tests/email/ runs this same
// file under Node, tests/sql/probes/digb4_morning.mjs against the real database functions. Plain erasable TypeScript only.
//
// It keeps nothing itself. Where a run stands is asked of Commons, the rest is looked up at Resend, so a start can break off anywhere and the next goes on.
// The rules it must not break:
//   - address, contact and text of a reader come from one row and go out in one piece of work (one())
//   - Send is pressed once per language, only by the start that got the last check's yes (send()); a later start only looks (look())
//   - no call changes an address, writes "unsubscribed" or lifts a block
//   - a run is finished only when no contact of its own can still hold text (emptying(), lost())
// Never log an address, an id, the key, any text, or a reply's text: only the name of the step.
// Resend's answers: resend.com/docs/api-reference/{contacts,segments,broadcasts,contact-properties}, /dashboard/broadcasts/manage-broadcasts (read 2026-12-31).
import { deletions, OURS, passOn, runName, STRANGERS, type Done, type Removed, type Work } from "./contacts.ts";
import { build, FROM, HTML_PIECES, layout, pieceKey, REPLY_TO, TEXT_PIECES, type Digest, type Lang, type Section } from "./digest.ts";
import { gone, ID, ok, Stopped, when, type Deps, type Row, type Talk } from "./resend.ts";

// The switch for the run mark: the number of the run in a contact's last-name field. K4 in b5 shows whether the real Resend keeps it. If not: false. Then the
// mark is neither written nor read back, and no leftover contact is ever passed over: a run in doubt stays open.
export const MARKS = true;
export const BATCH = 50, BATCHES = 2;            // readers handed over at a time, and how often in one start
export const REPORT = 10;                        // reported at a time: what isn't reported when a start dies gets no email
export const LANES = 4;                          // readers worked on side by side; the calls keep to 8 a second all the same
export const HAND_LAST_MS = 45000;               // no new batch after this
export const CHECK_LAST_MS = 30000;              // no last check after this: the lists and Send must fit in the same start
export const SENDING_MAX_MS = 3600000;
const LANGS: Lang[] = ["en", "ar"], HOWS = ["daily", "weekly"];

interface Reader { id: string; address: string; contact: string | null; how: string; lang: string; day?: number | null; code: string; sections: Section[] | null }
interface Open { stage: string; day: string; why: string | null; ready: Record<Lang, string[]>; to_delete: number }
type Lists = Record<Lang, string>;

// ---------- a digest as the 31 values of a contact ----------
export const KEYS = ["jc_subject", ...Array.from({ length: HTML_PIECES }, (_, i) => pieceKey("h", i)), ...Array.from({ length: TEXT_PIECES }, (_, i) => pieceKey("t", i))];
export function valuesOf(x: Digest | null): Record<string, string> {
  const all = x ? [x.subject, ...Array.from({ length: HTML_PIECES }, (_, i) => x.html[i] ?? ""), ...Array.from({ length: TEXT_PIECES }, (_, i) => x.text[i] ?? "")] : [];
  return Object.fromEntries(KEYS.map((k, i) => [k, all[i] ?? ""]));
}
// changing a contact, empty text leaves the old one standing; only null clears it (seen in DIG-b1)
const over = (v: Record<string, string>) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === "" ? null : x]));
const CLEAR = { properties: over(valuesOf(null)) };
const valueAt = (c: Row, k: string): unknown => { const p = c.properties as Record<string, { value?: unknown } | null> | null; return p?.[k]?.value ?? ""; };

// how: what each of several does, side by side. A lane ends with its error; the others see it at their next call
async function lanes<T>(rows: T[], how: (x: T) => Promise<void>): Promise<void> {
  const left = [...rows];
  await Promise.all(Array.from({ length: LANES }, async () => { for (let x = left.shift(); x !== undefined; x = left.shift()) await how(x); }));
}

export async function run(t: Talk, w: Work, did: Done, deps: Deps): Promise<void> {
  const marks = deps.marks ?? MARKS;
  let id = w.run?.id, stage = w.run?.stage;
  if (id === undefined) {
    const s = await t.ask("the start of the run", "jc_digest_run_start") as { run: number | null } | null;
    if (typeof s?.run !== "number") return;                              // held, off, early, late, already, nobody
    id = s.run; stage = "handing";
  }
  const run = id, mark = "run " + run;
  const state = async (): Promise<Open> => { const o = await t.ask("the run", "jc_digest_run_open", { p_run: run }) as Open | null; if (!o) throw new Stopped("the run"); return o; };
  const stopped = (o: Open) => o.why !== null && o.why !== "late";       // 12:00 is the limit for the last check, not for what follows
  const alarm = (what: string) => t.ask("an alarm", "jc_digest_alarm", { p_what: what });
  const result = async (lang: Lang | null, is: "sent" | "failed" | "unknown") => { for (const how of HOWS) await t.ask("a result", "jc_digest_run_result", { p_run: run, p_how: how, p_lang: lang, p_result: is }); };

  // ---------- steps 3 and 6: the two lists ----------
  // by name. null = two with one name: which one a reader is on can't be told, so nothing goes out
  async function lists(make: boolean): Promise<Partial<Lists> | null> {
    const rows = await t.all("the lists", "/segments"), found: Partial<Lists> = {};
    for (const lang of LANGS) {
      const mine = rows.filter((x) => x.name === runName(run, lang));
      if (mine.length > 1) return null;
      if (mine.length) found[lang] = String(mine[0].id);
    }
    if (!make) return found;
    // the free plan has three, and one is Resend's own: those of finished runs go first
    if (!await drop(rows.filter((x) => typeof x.name === "string" && OURS.test(x.name) && !LANGS.some((l) => x.name === runName(run, l))))) throw new Stopped("old lists");
    for (const lang of LANGS) if (!found[lang]) {
      const r = await t.resend("the lists", "POST", "/segments", { name: runName(run, lang) }, "not done");
      if (!ok(r) || typeof r?.body?.id !== "string") throw new Stopped("the lists");      // made all the same? The next start finds it by name
      found[lang] = r.body.id;
    }
    return found;
  }
  async function drop(rows: Row[]): Promise<boolean> {
    let all = true;
    for (const x of rows) { const r = await t.resend("old lists", "DELETE", "/segments/" + encodeURIComponent(String(x.id))); if (r?.status !== 200 && !gone(r)) all = false; }
    return all;
  }
  async function values() {
    const there = new Set((await t.all("the values", "/contact-properties")).map((x) => x.key));
    for (const key of KEYS) if (!there.has(key) && !ok(await t.resend("the values", "POST", "/contact-properties", { key, type: "string" }, "not done"))) throw new Stopped("the values");
  }

  // ---------- step 4: hand over ----------
  type Answer = { id: string; result: "ready" | "failed"; contact?: string };
  // null = not known what became of it: Resend may have made a contact whose id never arrived
  async function one(r: Reader, to: Lists, ended: (e: unknown) => void): Promise<Answer | null> {
    let contact: string | null = null;
    const no = (): Answer => ({ id: r.id, result: "failed", ...(contact && { contact }) });
    const step = "handing over", at = (id: string) => "/contacts/" + encodeURIComponent(id);
    const same = (c: Row) => typeof c.email === "string" && c.email.trim().toLowerCase() === r.address.trim().toLowerCase();
    try {
      let x: Digest | null = null;
      try { x = build({ how: r.how, lang: r.lang, day: r.day, code: r.code, sections: r.sections }); } catch { t.log("jc-email-send: a digest could not be written"); }
      if (!x) return no();
      const want = valuesOf(x), list = to[x.lang];

      if (r.contact) {
        const c = await t.resend(step, "GET", at(r.contact));
        if (c?.status === 200 && c.body) {
          contact = r.contact;
          if (c.body.unsubscribed === true) { await passOn(t, contact); return no(); }              // their own wish
          if (c.body.unsubscribed !== false || !same(c.body)) return no();                          // never write to a contact with another address
          if (!ok(await t.resend(step, "PATCH", at(contact), { ...(marks && { last_name: mark }), properties: over(want) }))) return no();
          if (!ok(await t.resend(step, "POST", `${at(contact)}/segments/${encodeURIComponent(list)}`, undefined, "again"))) return no();
        } else if (!gone(c)) return no();
      }
      if (!contact) {
        // one that is there all the same goes first: it may be unsubscribed from before, and hold old text
        const c = await t.resend(step, "GET", at(r.address));
        if (c?.status === 200 && typeof c.body?.id === "string" && ID.test(c.body.id)) {
          const old = c.body.id, d = await t.resend(step, "DELETE", at(old));
          if (!(d?.status === 200 && d.body?.deleted === true) && !gone(d)) return no();
          // before the new one is saved: Resend may give it the old id again
          try { await t.ask(step, "jc_digest_contacts_done", { p_results: [{ id: old, result: "deleted" }] }); } catch { return no(); }
        } else if (!gone(c)) return no();
        const m = await t.resend(step, "POST", "/contacts", { email: r.address, ...(marks && { last_name: mark }), properties: want, segments: [{ id: list }] }, "not done");
        if (ok(m) && typeof m?.body?.id === "string" && ID.test(m.body.id)) contact = m.body.id;
        else if (!m || m.status >= 500 || ok(m)) return null;
        else return no();
      }
      const c = await t.resend(step, "GET", at(contact));
      if (c?.status !== 200 || !c.body || !same(c.body)) return no();
      if (c.body.unsubscribed === true) await passOn(t, contact);
      if (c.body.unsubscribed !== false || (marks && c.body.last_name !== mark) || KEYS.some((k) => valueAt(c.body!, k) !== want[k])) return no();
      return { id: r.id, result: "ready", contact };
    } catch (e) { ended(e); return no(); }                               // refused, or no time left. Nothing is in doubt: a call that makes something was answered, or not begun
  }
  // every reader given is answered for, also when the start has to end
  async function handOver(readers: Reader[], to: Lists) {
    let end: unknown = null;
    for (let i = 0; i < readers.length; i += REPORT) {
      const answers: Answer[] = [];
      await lanes(readers.slice(i, i + REPORT), async (r) => { const a = await one(r, to, (e) => { end ??= e; }); if (a) answers.push(a); });
      if (answers.length) try { did.ready = (did.ready ?? 0) + (Number(await t.ask("handing over", "jc_digest_run_answers", { p_run: run, p_results: answers })) || 0); } catch (e) { end ??= e; }
    }
    if (end) throw end;
  }
  // true = everyone who can be has been handed over
  async function handing(): Promise<boolean> {
    if ((await state()).why !== null) return true;                       // held, off or late: only the last check is left, which says no
    const to = await lists(true) as Lists | null;
    if (!to) { await alarm("count"); return true; }
    await values();
    for (let n = 0; n < BATCHES && t.since() < HAND_LAST_MS; n++) {
      const g = await t.ask("handing over", "jc_digest_run_give", { p_run: run, p_limit: BATCH }) as { readers: Reader[]; left: number; why?: string };
      await handOver(g.readers, to);
      if (!g.left || g.why) return true;
    }
    return false;
  }

  // ---------- steps 6 and 7: right after the last check's yes, in the same start ----------
  async function send() {
    const o = await state(), none = async () => { await alarm("count"); await result(null, "failed"); };
    const to = await lists(false), on = (l: string) => t.all("the lists", `/segments/${encodeURIComponent(l)}/contacts`);
    if (!to?.en || !to.ar) return await none();
    for (const lang of LANGS) for (const c of await on(to[lang]!)) if (!o.ready[lang].includes(String(c.id)))
      await t.resend("the lists", "DELETE", `/contacts/${encodeURIComponent(String(c.id))}/segments/${encodeURIComponent(to[lang]!)}`);
    // read again: id by id, because one too many and one missing make the right number
    for (const lang of LANGS) {
      const is = (await on(to[lang]!)).map((c) => String(c.id)), want = new Set(o.ready[lang]);
      if (is.length !== want.size || is.some((x) => !want.has(x))) return await none();
    }
    for (const lang of LANGS) if (o.ready[lang].length) {
      const l = layout(lang, o.day);
      const b = await t.resend("the send", "POST", "/broadcasts", { name: runName(run, lang), segment_id: to[lang], from: FROM, reply_to: REPLY_TO, subject: "{{{contact.jc_subject}}}", html: l.html, text: l.text }, "not done");
      if (!ok(b) || typeof b?.body?.id !== "string") continue;           // the next start looks for it: a draft is deleted, never sent
      const draft = "/broadcasts/" + encodeURIComponent(b.body.id);
      if (stopped(await state())) { await t.resend("the send", "DELETE", draft); return; }
      await t.resend("the send", "POST", draft + "/send", {}, "once");
    }
    // what became of it is the next start's to find out: right after Send, a Broadcast could still read "draft"
  }

  // ---------- step 8: a later start. It never sends ----------
  async function look(o: Open): Promise<boolean> {
    const rows = await t.all("the sends", "/broadcasts");
    let waiting = false;
    for (const lang of LANGS) if (o.ready[lang].length) {
      const mine = rows.filter((x) => x.name === runName(run, lang)), is = await became(mine, stopped(o));
      if (is) { did[is] = (did[is] ?? 0) + o.ready[lang].length; await result(lang, is); } else waiting = true;
    }
    return !waiting;
  }
  // null = not known yet, ask again in a minute
  async function became(mine: Row[], stop: boolean): Promise<"sent" | "failed" | "unknown" | null> {
    const at = (b: Row) => "/broadcasts/" + encodeURIComponent(String(b.id)), cancel = async (b: Row) => ok(await t.resend("the sends", "POST", at(b) + "/cancel"));
    const undo = async (b: Row) => { const r = await t.resend("the sends", "DELETE", at(b)); return (r?.status === 200 && r.body?.deleted === true) || gone(r); };
    if (!mine.length) return "failed";                                   // Send was never pressed
    if (mine.length > 1) { for (const b of mine) if (b.status === "draft") await undo(b); else if (b.status !== "sent" && b.status !== "canceled") await cancel(b); return "unknown"; }
    const [b] = mine;
    if (b.status === "sent") return "sent";
    if (b.status === "canceled") return "unknown";                       // it had begun
    if (b.status === "draft") return await undo(b) ? "failed" : null;    // deleted, it can never go; Resend deletes none that is on its way
    const late = !(t.now() - when(b.created_at) <= SENDING_MAX_MS), odd = b.status !== "queued";
    if (!stop && !late && !odd) return null;
    return await cancel(b) || late || odd ? "unknown" : null;
  }

  // ---------- step 9: no text stays at Resend ----------
  let tidied = false;                                                    // the list to delete was worked through
  async function emptying(): Promise<boolean> {
    const listsGone = await drop((await t.all("old lists", "/segments")).filter((x) => typeof x.name === "string" && OURS.test(x.name)));
    const empty = async (results: { id: string; result: string }[]) => await t.ask("emptying", "jc_digest_run_emptied", { p_run: run, p_results: results }) as { finished: boolean; left: { id: string; contact: string | null; answered: boolean }[] };
    const seen = new Set<string>();
    let settled: boolean | undefined, now = await empty([]);
    for (;;) {
      if (now.finished) { did.finished = 1; return true; }
      const todo = now.left.filter((x) => !seen.has(x.id)), cleared: { id: string; result: string }[] = [];
      if (!todo.length) return false;
      let end: unknown = null;
      await lanes(todo, async (x) => {
        if (end) return;
        try {
          const r = x.contact ? await t.resend("emptying", "PATCH", "/contacts/" + encodeURIComponent(x.contact), CLEAR) : null;
          cleared.push({ id: x.id, result: !x.contact || r?.status === 200 ? "emptied" : gone(r) ? "gone" : "failed" });
        } catch (e) { end ??= e; }
      });
      // only for a hand-over that was never answered: its contact may be there without our knowing
      if (!end && settled === undefined && todo.some((x) => !x.answered)) try { settled = await lost(); } catch (e) { end = e; }
      const never = new Set(todo.filter((x) => !x.answered).map((x) => x.id));
      const results = cleared.map((x) => (never.has(x.id) && !settled ? { ...x, result: "failed" } : x));
      if (!listsGone && results.length) results[0] = { ...results[0], result: "failed" };       // a list is left: the run stays open for it
      for (const x of todo) seen.add(x.id);
      if (results.length) now = await empty(results);
      if (end) throw end;
    }
  }
  /* A contact made at Resend whose answer never came. true = none of this run's can be there any more. Rules 1 to 6 under step 9 */
  async function lost(): Promise<boolean> {
    const rows = await t.all("the list of contacts", "/contacts"), ids = rows.map((c) => c.id).filter((x): x is string => typeof x === "string" && ID.test(x));
    if (ids.length < rows.length) { await alarm("ids"); return false; }
    // a run loses a few answers at most: more is somebody else's list. None of them is deleted, and jc_digest_run_open would count none
    if (!(Number(await t.ask("the comparison", "jc_digest_strangers", { p_ids: ids })) <= STRANGERS)) { await alarm("strangers"); return false; }
    await t.ask("the comparison", "jc_digest_contacts_seen", { p_ids: ids });
    tidied = true;
    const passed = new Set<string>();
    // one passed over stays on the list and is offered again: those are not new
    for (let had = -1; passed.size > had;) {
      had = passed.size;
      const n = await deletions(t, did, (id, x) => { if (!shown(x)) return false; passed.add(id); return true; });
      if (n < 100) break;
    }
    return Number((await state()).to_delete) === passed.size;
  }
  // shown not to be this run's: the mark of another run, written in one call with the text, and no text
  function shown(x: Removed): boolean {
    const c = x.contact, its = typeof c?.last_name === "string" ? /^run (\d+)$/.exec(c.last_name) : null;
    return marks && x.tried && x.result === "failed" && !!c && !!its && Number(its[1]) !== run && !!c.properties && typeof c.properties === "object" && KEYS.every((k) => valueAt(c, k) === "");
  }

  if (stage === "handing") {
    if (!await handing() || t.since() >= CHECK_LAST_MS) return;          // the next start goes on
    const c = await t.ask("the last check", "jc_digest_run_check", { p_run: run }) as { go: boolean };
    if (c.go === true) await send();
    stage = (await state()).stage;
    if (c.go === true && stage === "sending") return;
  }
  if (stage === "sending") { if (!await look(await state())) return; stage = "emptying"; }
  if (stage === "emptying" && !await emptying() && w.delete && !tidied) await deletions(t, did);
}
