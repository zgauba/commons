// Jubail Commons: one morning's digest (DIG-b4b, docs/plans/DIG-b4-contract.md, "The run, step by step" and rows 14 to 22). tests/email/ runs this same
// file under Node, tests/sql/probes/digb4_morning.mjs against the real database functions. Plain erasable TypeScript only.
//
// It keeps nothing itself. Where a run stands is asked of Commons, the rest is looked up at Resend, so a start can break off anywhere and the next goes on.
// The rules it must not break:
//   - address, contact and text of a reader come from one row and go out in one piece of work (one())
//   - Send is pressed once per language, only by the start that got the last check's yes (send()); a later start only looks (look())
//   - Send is pressed only straight after Commons has said who may still get it, and the list at Resend holds exactly those (DIG-b5, docs/plans/DIG-b5-gaps-contract.md)
//   - no call changes an address, writes "unsubscribed" or lifts a block
//   - a run is finished only when no contact of its own can still hold text (emptying(), lost())
// Never log an address, an id, the key, any text, or a reply's text: only the name of the step.
// Resend's answers: resend.com/docs/api-reference/{contacts,segments,broadcasts,contact-properties}, /dashboard/broadcasts/manage-broadcasts (read 2026-12-31).
import { deletions, OURS, passOn, runName, STRANGERS, type Done, type Removed, type Work } from "./contacts.ts";
import { build, FROM, HTML_PIECES, layout, pieceKey, REPLY_TO, TEXT_PIECES, type Digest, type Lang, type Section } from "./digest.ts";
import { gone, ID, ok, pause, Refused, Stopped, TIMEOUT_MS, TRIES, when, type Deps, type Repeat, type Row, type Talk } from "./resend.ts";

// The switch for the run mark: the number of the run in a contact's last-name field. K4 in b5 shows whether the real Resend keeps it. If not: false. Then the
// mark is neither written nor read back, and no leftover contact is ever passed over: a run in doubt stays open.
export const MARKS = true;
export const BATCH = 10, BATCHES = 10;           // readers handed over and reported at a time, and how often in one start. What a lost answer costs is one batch
export const LANES = 4;                          // readers worked on side by side; the calls keep to 8 a second all the same
export const HAND_LAST_MS = 45000;               // no new batch after this
export const CHECK_LAST_MS = 30000;              // no last check after this: the lists and Send must fit in the same start
const COUNT_BY_MS = CHECK_LAST_MS - 2000;         // with somebody ready, the count of unknown contacts is over by then, or left off
export const COUNT_MAX_MS = 3600000;              // the lists this old and still handing over: the count isn't waited for any more where it could cost the last check
const SPARE_MS = 500;                             // for the small calls around one that isn't answered
export const ROUNDS = 5;                         // how often readers may leave between a draft and Send before that language isn't sent
export const SENDING_MAX_MS = 3600000;           // then it is cancelled
// and when Resend won't cancel, or won't say: no longer waited for. Counted from the making of the lists, up to 3 hours before Send
export const GIVE_UP_MS = 5 * 3600000;
export const GIVE_UP_DAY_MS = 36 * 3600000;      // the lists can't be read either: from midnight UTC of the run's day, 12 hours after 12:00 in the last time zone
const RECENT_MS = 4 * 3600000;                   // a run hands over between 9:00 and 12:00: a contact older than this isn't one it has just lost
const LANGS: Lang[] = ["en", "ar"], HOWS = ["daily", "weekly"];

interface Reader { id: string; address: string; contact: string | null; how: string; lang: string; day?: number | null; code: string; community: string; sections: Section[] | null }
// off: languages in which a community with readers in "ready" has been switched off (DIG-b5)
interface Open { stage: string; day: string; why: string | null; ready: Record<Lang, string[]>; off?: Lang[]; to_delete: number }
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
  const run = id, mark = "run " + run, resumed = w.run !== undefined;
  const state = async (): Promise<Open> => { const o = await t.ask("the run", "jc_digest_run_open", { p_run: run }) as Open | null; if (!o) throw new Stopped("the run"); return o; };
  const stopped = (o: { why: string | null }) => o.why !== null && o.why !== "late";       // 12:00 is the limit for the last check, not for what follows
  const told = new Set<string>();
  const alarm = async (what: string) => { if (!told.has(what)) { await t.ask("an alarm", "jc_digest_alarm", { p_what: what }); told.add(what); } };
  const result = async (lang: Lang | null, is: "sent" | "failed" | "unknown") => { for (const how of HOWS) await t.ask("a result", "jc_digest_run_result", { p_run: run, p_how: how, p_lang: lang, p_result: is }); };

  // ---------- steps 3 and 6: the two lists ----------
  // by name. null = two with one name: which one a reader is on can't be told, so nothing goes out
  let made = NaN;
  async function lists(make: boolean): Promise<Partial<Lists> | null> {
    const rows = await t.all("the lists", "/segments"), found: Partial<Lists> = {};
    for (const lang of LANGS) {
      const mine = rows.filter((x) => x.name === runName(run, lang));
      if (mine.length > 1) return null;
      if (mine.length) { found[lang] = String(mine[0].id); made = when(mine[0].created_at); }
    }
    if (!make) return found;
    // the free plan has three, and one is Resend's own: those of finished runs go first, and before them a draft that still uses one
    const past = rows.filter((x) => typeof x.name === "string" && OURS.test(x.name) && !LANGS.some((l) => x.name === runName(run, l)));
    if (past.length) { await drafts(); if (!await drop(past)) throw new Stopped("old lists"); }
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
  let waiting = 0, missed = 0;                                           // not handed over yet; handed over in this start and failed, their own wish apart
  const own = new Set<string>();                                         // unsubscribed at Resend: nobody's failure
  type Answer = { id: string; result: "ready" | "failed"; contact?: string };
  // null = not known what became of it: Resend may have made a contact whose id never arrived
  async function one(r: Reader, to: Lists, ended: (e: unknown) => void): Promise<Answer | null> {
    let contact: string | null = null;
    const no = (): Answer => ({ id: r.id, result: "failed", ...(contact && { contact }) });
    const step = "handing over", at = (id: string) => "/contacts/" + encodeURIComponent(id);
    const same = (c: Row) => typeof c.email === "string" && c.email.trim().toLowerCase() === r.address.trim().toLowerCase();
    try {
      let x: Digest | null = null;
      try { x = build({ how: r.how, lang: r.lang, day: r.day, code: r.code, community: r.community, sections: r.sections }); } catch { t.log("jc-email-send: a digest could not be written"); }
      if (!x) return no();
      const want = valuesOf(x), list = to[x.lang];

      if (r.contact) {
        const c = await t.resend(step, "GET", at(r.contact));
        if (c?.status === 200 && c.body) {
          contact = r.contact;
          if (c.body.unsubscribed === true) { own.add(r.id); await passOn(t, contact); return no(); }              // their own wish
          if (c.body.unsubscribed !== false || !same(c.body)) return no();                          // never write to a contact with another address
          if (!ok(await t.resend(step, "PATCH", at(contact), { ...(marks && { last_name: mark }), properties: over(want) }))) return no();
          if (!ok(await t.resend(step, "POST", `${at(contact)}/segments/${encodeURIComponent(list)}`, undefined, "again"))) return no();
        } else if (!gone(c)) return no();
      }
      if (!contact) {
        // one that is there all the same goes first: it may be unsubscribed from before, and hold old text
        const c = await t.resend(step, "GET", at(r.address));
        if (c?.status === 200 && typeof c.body?.id === "string" && ID.test(c.body.id)) {
          const old = c.body.id;
          // Commons had one made since they confirmed, and it is gone: the mark on this one may be newer than their yes, so it counts as their wish.
          // Passed on by the id Commons knows, not by this one's. Until it is deleted this one is reported too: its text is cleared today, and if Commons
          // didn't take the wish, the daily check finds the mark on it
          const wish = !!r.contact && c.body.unsubscribed === true;
          if (wish) { own.add(r.id); contact = old; if (!await passOn(t, r.contact!)) return no(); }
          const d = await t.resend(step, "DELETE", at(old));
          if (!(d?.status === 200 && d.body?.deleted === true) && !gone(d)) return no();
          // before the new one is saved: Resend may give it the old id again
          try { await t.ask(step, "jc_digest_contacts_done", { p_results: [{ id: old, result: "deleted" }] }); } catch { return no(); }
          if (wish) { contact = null; return no(); }
        } else if (!gone(c)) return no();
        const m = await t.resend(step, "POST", "/contacts", { email: r.address, ...(marks && { last_name: mark }), properties: want, segments: [{ id: list }] }, "not done");
        if (ok(m) && typeof m?.body?.id === "string" && ID.test(m.body.id)) contact = m.body.id;
        else if (!m || m.status >= 500 || ok(m)) return null;
        else return no();
      }
      const c = await t.resend(step, "GET", at(contact));
      if (c?.status !== 200 || !c.body || !same(c.body)) return no();
      if (c.body.unsubscribed === true) { own.add(r.id); await passOn(t, contact); }
      if (c.body.unsubscribed !== false || (marks && c.body.last_name !== mark) || KEYS.some((k) => valueAt(c.body!, k) !== want[k])) return no();
      return { id: r.id, result: "ready", contact };
    } catch (e) { ended(e); return no(); }                               // refused, or no time left. Nothing is in doubt: a call that makes something was answered, or not begun
  }
  // every reader given is answered for, also when the start has to end. Gives how many contacts may be at Resend without our knowing
  async function handOver(readers: Reader[], to: Lists): Promise<number> {
    let end: unknown = null, lost = 0;
    const answers: Answer[] = [];
    await lanes(readers, async (r) => {
      const a = await one(r, to, (e) => { end ??= e; });
      if (a) answers.push(a); else lost++;
      if (a?.result !== "ready" && !own.has(r.id)) missed++;
    });
    if (answers.length) try { did.ready = (did.ready ?? 0) + (Number(await t.ask("handing over", "jc_digest_run_answers", { p_run: run, p_results: answers })) || 0); } catch (e) { end ??= e; }
    if (end) throw end;                                                  // not reported: nobody else is handed over in this start
    return lost;
  }
  // asked once: whoever is in an answer that got lost isn't given again, and a second try would give, and perhaps lose, the next ones too
  const give = () => t.ask("handing over", "jc_digest_run_give", { p_run: run, p_limit: BATCH }, 1) as Promise<{ readers: Reader[]; left: number; why?: string }>;
  // what earlier starts may have left at Resend without our knowing. None made lately: 0, whatever else is there. Otherwise all count, as they will in lost()
  // quick: each page asked for once, and none that wouldn't be there in time for the last check
  async function strays(quick = false): Promise<number> {
    const only: [Repeat, number] = quick ? ["once", COUNT_BY_MS] : ["again", Infinity];
    const rows = await t.all("the list of contacts", "/contacts", ...only), unknown = async (x: Row[]) => Number(await t.ask("the comparison", "jc_digest_strangers", { p_ids: x.map((c) => String(c.id)) }));
    return await unknown(rows.filter((c) => !(t.now() - when(c.created_at) > RECENT_MS))) === 0 ? 0 : await unknown(rows);
  }
  const old = () => t.now() - made > COUNT_MAX_MS;
  // the same, when some are ready already. null = it can't be found out in time for the last check of this start. The values aren't looked at again: somebody is ready
  // only after a hand-over, and the run's first one came after values(). One call that isn't answered is all a late start has time for
  async function soon(): Promise<number | null> {
    // time for another try, also when neither is answered, and the last check after it
    const fits = () => t.since() + 2 * TIMEOUT_MS < CHECK_LAST_MS;
    // the first try is made however late the start got here. After an hour every start has been late or has failed: then only if the check still fits after a call that isn't answered
    if (t.since() + TIMEOUT_MS + SPARE_MS >= CHECK_LAST_MS && old()) return null;
    for (let n = 0; n < TRIES && (!n || fits()); n++) try {
      if (n) await pause(deps)(1000);
      return await strays(true);
    } catch (e) { if (!(e instanceof Stopped)) throw e; }
    if (t.since() >= CHECK_LAST_MS) throw new Stopped("the list of contacts");      // the check doesn't fit any more: nobody is given up for it, the next start tries again
    return null;
  }
  // true = everyone who can be has been handed over
  async function handing(): Promise<boolean> {
    const o = await state();
    if (o.why !== null) { if (!stopped(o)) waiting = (await give()).left; return true; }        // held, off or late: nobody is given any more, only the last check is left, which says no
    const to = await lists(true) as Lists | null;
    if (!to) { await alarm("count"); return true; }
    let doubt = 0;
    // can't be found out: nobody else is handed over, so that those who are ready get theirs. With nobody ready the next start tries again.
    // Already too late for the last check: then this start may take its time, and hands over
    if (resumed && t.since() < (old() ? CHECK_LAST_MS : COUNT_BY_MS) && LANGS.some((l) => o.ready[l].length)) doubt = await soon() ?? Infinity;
    else { await values(); if (resumed) doubt = await strays(); }
    for (let n = 0; n < BATCHES && t.since() < HAND_LAST_MS; n++) {
      // over the limit lost() would delete none of them, and the run could never finish. The rest get nothing today
      if (!(doubt + BATCH <= STRANGERS)) { await alarm("count"); return true; }
      const g = await give();
      waiting = g.left;
      doubt += await handOver(g.readers, to);
      if (!g.left || g.why) return true;
    }
    return false;
  }

  // who may still get it, asked just before Send: Commons takes out whoever isn't wanted any more, whole communities too. null = held or off, nothing may go
  async function last(lang: Lang): Promise<string[] | null> {
    const x = await t.ask("the last look", "jc_digest_run_last", { p_run: run, p_lang: lang }) as { why: string | null; ready: string[] } | null;
    if (!x || !Array.isArray(x.ready)) throw new Stopped("the last look");
    return stopped(x) ? null : x.ready;
  }
  const equal = (a: string[], b: string[]) => { const is = new Set(a), want = new Set(b); return is.size === want.size && [...is].every((x) => want.has(x)); };      // sets: one named twice must not hide one missing
  const same = (rows: Row[], ids: string[]) => equal(rows.map((c) => String(c.id)), ids);
  // true = it can never go any more. Resend deletes none that is on its way
  const sendAt = (b: Row) => "/broadcasts/" + encodeURIComponent(String(b.id));
  const undo = async (b: Row) => { const r = await t.resend("the sends", "DELETE", sendAt(b)); return (r?.status === 200 && r.body?.deleted === true) || gone(r); };

  /* one language: Send, only when Commons has just named exactly those who are on the list. Resend doesn't say when it fixes who a Broadcast goes to, so a draft made before
     somebody was taken off is never sent: it is deleted, and only then a new one made. false = held or off, the other language mustn't go either.
     Wherever it ends without Send, the next start finds no Broadcast, or a draft that it deletes: failed, and the owner is told */
  async function press(lang: Lang, o: Open, list: string, on: (l: string) => Promise<Row[]>): Promise<boolean> {
    const l = layout(lang, o.day);
    let now = await last(lang), there = o.ready[lang], draft: Row | null = null;      // there: who is on the list at Resend
    for (let n = 0; n <= ROUNDS && now?.length; n++) {
      if (draft && !await undo(draft)) return true;
      draft = null;
      if (!equal(there, now)) {
        const may = new Set(now);
        await lanes(there.filter((x) => !may.has(x)), async (x) => { await t.resend("the lists", "DELETE", `/contacts/${encodeURIComponent(x)}/segments/${encodeURIComponent(list)}`); });
        if (!same(await on(list), now)) return true;
        there = now;
      }
      const b = await t.resend("the send", "POST", "/broadcasts", { name: runName(run, lang), segment_id: list, from: FROM, reply_to: REPLY_TO, subject: "{{{contact.jc_subject}}}", html: l.html, text: l.text }, "not done");
      if (!ok(b) || typeof b?.body?.id !== "string") return true;
      draft = b.body;
      now = await last(lang);
      if (now && equal(there, now)) { await t.resend("the send", "POST", sendAt(draft) + "/send", {}, "once"); return true; }
    }
    if (draft) await undo(draft);
    return !!now;                                                        // [] = all of them have left: nothing to send
  }

  // ---------- steps 6 and 7: right after the last check's yes, in the same start ----------
  async function send() {
    const o = await state(), none = async () => { await alarm("count"); await result(null, "failed"); };
    const to = await lists(false), on = (l: string) => t.all("the lists", `/segments/${encodeURIComponent(l)}/contacts`);
    if (!to?.en || !to.ar) return await none();
    for (const lang of LANGS) for (const c of await on(to[lang]!)) if (!o.ready[lang].includes(String(c.id)))
      await t.resend("the lists", "DELETE", `/contacts/${encodeURIComponent(String(c.id))}/segments/${encodeURIComponent(to[lang]!)}`);
    // read again: id by id, because one too many and one missing make the right number
    for (const lang of LANGS) if (!same(await on(to[lang]!), o.ready[lang])) return await none();
    // a language that breaks off doesn't take the other one with it, unless it has used up the time of the whole start (900 readers, 525 of them leaving). Its draft, if
    // there is one, is the next start's to delete
    for (const lang of LANGS) if (o.ready[lang].length) try { if (!await press(lang, o, to[lang]!, on)) return; } catch (e) { if (!(e instanceof Stopped)) throw e; t.log("jc-email-send: stopped at " + e.step); }
    // what became of it is the next start's to find out: right after Send, a Broadcast could still read "draft"
  }

  // ---------- step 8: a later start. It never sends ----------
  async function look(o: Open): Promise<boolean> {
    let rows: Row[] | null = null, waits = false;
    try { rows = await t.all("the sends", "/broadcasts"); } catch (e) { if (!(e instanceof Stopped) || !await enough(o)) throw e; }
    for (const lang of LANGS) if (o.ready[lang].length) {
      const off = !!o.off?.includes(lang);                               // one Broadcast for all: it can only be cancelled for the other communities' readers too
      let is = rows && await became(rows.filter((x) => x.name === runName(run, lang)), stopped(o) || off);
      if (is === "unknown" && off && !stopped(o)) await alarm("count");
      if (!is && await enough(o)) { await alarm("count"); is = "unknown"; }
      if (is === "failed" && !stopped(o)) await alarm("count");          // before the result: afterwards nobody looks again
      if (is) { did[is] = (did[is] ?? 0) + o.ready[lang].length; await result(lang, is); } else waits = true;
    }
    return !waits;
  }
  // waited long enough for an answer: readers' text can't stay at Resend without end
  let ended: boolean | undefined;
  async function enough(o: Open): Promise<boolean> {
    if (ended !== undefined) return ended;
    let made = NaN;
    try { made = Math.min(...(await t.all("the lists", "/segments")).filter((x) => LANGS.some((l) => x.name === runName(run, l))).map((x) => when(x.created_at))); } catch (e) { if (!(e instanceof Stopped)) throw e; }
    return ended = Number.isFinite(made) ? t.now() - made > GIVE_UP_MS : t.now() - Date.parse(o.day + "T00:00:00Z") > GIVE_UP_DAY_MS;
  }
  /* null = not known yet, ask again in a minute. The states in Resend's docs: draft, scheduled, queued (being sent), sent, canceled. Only a draft or a scheduled one can be deleted,
     only a queued or a scheduled one cancelled. The text is cleared after any other answer than null: so never while one may still go out */
  const unsent = (b: Row) => b.status === "draft" || b.status === "scheduled";
  async function became(mine: Row[], stop: boolean): Promise<"sent" | "failed" | "unknown" | null> {
    const cancel = async (b: Row) => ok(await t.resend("the sends", "POST", sendAt(b) + "/cancel")), done = (b: Row) => b.status === "sent" || b.status === "canceled";
    if (!mine.length) return "failed";                                   // Send was never pressed
    if (mine.length > 1) {
      let all = true;
      for (const b of mine) if (!done(b) && !await (unsent(b) ? undo(b) : cancel(b))) all = false;
      return all ? "unknown" : null;
    }
    const [b] = mine;
    if (b.status === "sent") return "sent";
    if (b.status === "canceled") return "unknown";                       // it had begun
    if (unsent(b)) return await undo(b) ? "failed" : null;
    if (b.status === "queued" && !stop && t.now() - when(b.created_at) <= SENDING_MAX_MS) return null;
    return await cancel(b) ? "unknown" : null;                           // refused: perhaps it has just been sent, or still is
  }

  // ---------- step 9: no text stays at Resend ----------
  let tidied = false;                                                    // the list to delete was worked through
  let quiet = true;                                                      // false = the last check said no: tell the owner if anybody had been handed over
  // drafts left at Resend, of whichever run: called only while none can still be sent. true = none is there any more
  async function drafts(): Promise<boolean> {
    let all = true;
    try { for (const b of await t.all("the sends", "/broadcasts")) if (typeof b.name === "string" && OURS.test(b.name) && unsent(b) && !await undo(b)) all = false; } catch (e) { if (!(e instanceof Stopped)) throw e; all = false; }
    return all;
  }
  async function emptying(): Promise<boolean> {
    let listsGone = false;                                               // can't be read: the text is cleared all the same, and the run stays open for the lists
    // everybody had left, and the draft is still there: before its list, which Resend may keep as long as a draft uses it. Waited for as long as a Broadcast in doubt
    // Drafts are always asked for, but with no list of ours left they aren't waited for: a list of Broadcasts that can't be read would keep the run open, and cost the next morning
    let left: Row[] | null = null;
    try { left = (await t.all("old lists", "/segments")).filter((x) => typeof x.name === "string" && OURS.test(x.name)); } catch (e) { if (!(e instanceof Stopped)) throw e; }
    const clear = await drafts();
    try { if (left) listsGone = !left.length || ((clear || await enough(await state())) && await drop(left)); } catch (e) { if (!(e instanceof Stopped)) throw e; }
    const empty = async (results: { id: string; result: string }[]) => await t.ask("emptying", "jc_digest_run_emptied", { p_run: run, p_results: results }) as { finished: boolean; left: { id: string; contact: string | null; answered: boolean }[] };
    const seen = new Set<string>();
    let settled: boolean | undefined, now = await empty([]);
    if (!quiet && now.left.length) await alarm("count");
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
    const c = await t.ask("the last check", "jc_digest_run_check", { p_run: run }) as { go: boolean; why?: string };
    if (c.go === true) await send();
    const o = await state();
    stage = o.stage;
    if (c.go === true && stage === "sending") return;
    // nobody gets one: a quiet morning, a stop, readers who turned it off, or something broke. What earlier starts did shows only in step 9
    if (c.go !== true && stage === "emptying" && !stopped(o) && c.why !== "held" && c.why !== "off") {
      if (waiting || missed) await alarm("count"); else quiet = !resumed && o.why === null;
    }
  }
  if (stage === "sending") { if (!await look(await state())) return; stage = "emptying"; }
  if (stage === "emptying") {
    let finished = false, end: unknown = null;
    try { finished = await emptying(); } catch (e) { if (e instanceof Refused) throw e; end = e; }
    if (!finished && w.delete && !tidied) await deletions(t, did);       // also when emptying broke off: others' contacts don't wait for it
    if (end) throw end;
  }
}
