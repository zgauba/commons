// Jubail Commons: the contacts at Resend (DIG-b4a, docs/plans/DIG-b4-contract.md rows 3, 5, 7, 8, 10): deletes the ones Commons doesn't want any
// more, and once a day compares Resend's list with ours. tests/email/ runs this same file under Node. Plain erasable TypeScript only.
//
// One start at a time: jc_digest_work_take() gives a lease of 3 minutes and says what there is to do, or nothing. The morning's run comes with DIG-b4b;
// until then an open run and a due morning are left alone.
// Here a contact is only read or deleted, by its id. No call changes one. Never log an address, an id, the key, or a reply's text: only the name of the step.
// Resend's answers: resend.com/docs/api-reference/contacts/{list-contacts,delete-contact}, /broadcasts/list-broadcasts, /webhooks/list-webhooks (read 2026-12-31); /contacts/get-contact.
import { call, pause, refusal, tried, type Deps, type Reply, type Why } from "./resend.ts";

export const HOOK = "https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-email-hook";
export const EVENTS = ["contact.updated", "email.bounced", "email.complained", "email.suppressed"];
export const PAGE = 100;                 // always asked for: what Resend gives without it differs from list to list, and changes on 2027-03-09
export const PAGES_MAX = 60;
export const GAP_MS = 125;               // 8 calls a second; Resend allows the whole account 10
export const LAST_CALL_MS = 100000;      // no new call after this: one takes 44 s at worst, and a function lives 150 s
export const STRANGERS = 20;             // more than this, and more than those Commons knows: something is wrong, delete none of them
export const READERS = 800;              // of the 1,000 contacts a free account may have
const ID = /^[A-Za-z0-9_-]{1,100}$/;     // as jc_digest_contacts holds it

// DIG-b4b names its lists and Broadcasts with this
export const runName = (run: number, lang: "en" | "ar") => `Commons run ${run} ${lang}`;
const OURS = /^Commons run \d+ (en|ar)$/;

class Refused extends Error { why: Why; constructor(why: Why) { super("refused"); this.why = why; } }
class Stopped extends Error { step: string; constructor(step: string) { super("stopped"); this.step = step; } }

interface Work { lease: string; at: string; since?: string; delete?: boolean; check?: boolean }
type Row = Record<string, unknown>;

export async function work(deps: Deps, key: string, start: number): Promise<Record<string, number>> {
  const now = deps.now ?? Date.now, log = deps.log ?? console.error, wait = pause(deps), did: Record<string, number> = {};
  let last = 0;
  // a database error's text can repeat a value: only that there was one
  const ask = async (step: string, fn: string, args?: Record<string, unknown>): Promise<unknown> => {
    for (let n = 0; n < 2; n++) try { const { data, error } = await deps.db.rpc(fn, args); if (!error) return data; } catch { /* once more */ }
    throw new Stopped(step);
  };
  const inTime = () => now() - start < LAST_CALL_MS;
  // GET and DELETE only: both can be repeated
  const resend = async (step: string, method: "GET" | "DELETE", path: string): Promise<Reply | null> => {
    const r = await tried(deps, async () => {
      if (!inTime()) throw new Stopped(step);
      const early = last + GAP_MS - now();
      if (early > 0) await wait(early);
      last = now();
      return await call(deps, key, path, { method });
    });
    const why = r && refusal(r);
    if (why) throw new Refused(why);
    return r;
  };
  // to the end, or not at all: half a list would look as if people were missing
  const all = async (step: string, path: string): Promise<Row[]> => {
    const rows: Row[] = [];
    let after = "";
    for (let page = 0; page < PAGES_MAX; page++) {
      const r = await resend(step, "GET", `${path}?limit=${PAGE}` + (after && "&after=" + encodeURIComponent(after)));
      const b = r?.status === 200 ? r.body : null, data = b?.data;
      if (!Array.isArray(data) || typeof b?.has_more !== "boolean" || data.some((x) => !x || typeof x !== "object")) throw new Stopped(step);
      rows.push(...data);
      if (!b.has_more) return rows;
      const next = data.at(-1)?.id;
      if (typeof next !== "string" || !next || next === after) throw new Stopped(step);
      after = next;
    }
    throw new Stopped(step);
  };

  async function deletions() {
    const ids = await ask("deletions", "jc_digest_contacts_due", { p_limit: PAGE }) as string[] | null, results: { id: string; result: string }[] = [];
    let end: unknown = null;
    for (const id of ids ?? []) {
      try {
        // looked at first: an unsubscribe pressed there would be gone with it, and our copy may have missed it
        const path = "/contacts/" + encodeURIComponent(id), gone = (r: Reply | null) => r?.status === 404 && r.name === "not_found";
        let r = await resend("deletions", "GET", path);
        if (r?.status === 200 && typeof r.body?.unsubscribed === "boolean") {
          if (r.body.unsubscribed) await ask("deletions", "jc_digest_unsubscribed", { p_ids: [id] });
          r = await resend("deletions", "DELETE", path);
          results.push({ id, result: r?.status === 200 && r.body?.deleted === true ? "deleted" : gone(r) ? "not_found" : "failed" });
        } else results.push({ id, result: gone(r) ? "not_found" : "failed" });
      } catch (e) { end = e; break; }                                    // refused, or no time left: what is done so far still counts
    }
    if (results.length) try { await ask("deletions", "jc_digest_contacts_done", { p_results: results }); } catch (e) { end ??= e; }      // a refusal is said all the same
    did.deleted = results.filter((x) => x.result !== "failed").length;
    if (end) throw end;
  }

  async function check(w: Work) {
    const contacts = await all("the list of contacts", "/contacts"), hooks = await all("the list of webhooks", "/webhooks"), sends = await all("the list of Broadcasts", "/broadcasts");
    const alarm = (what: string) => ask("an alarm", "jc_digest_alarm", { p_what: what });
    const good = contacts.filter((c) => typeof c.id === "string" && ID.test(c.id)), ids = [...new Set(good.map((c) => c.id as string))];
    const strange = Number(await ask("the comparison", "jc_digest_strangers", { p_ids: ids }));
    // another account's key, somebody else's contacts in ours, or a restored backup: a person has to look
    let left = 0;
    if (!(strange <= Math.max(STRANGERS, ids.length - strange))) { did.left = left = strange; await alarm("strangers"); }
    else did.strangers = Number(await ask("the comparison", "jc_digest_contacts_seen", { p_ids: ids })) || 0;
    if (good.length < contacts.length) await alarm("ids");
    if (contacts.length >= READERS) await alarm("readers");
    if (!hooks.some((h) => h.endpoint === HOOK && h.status === "enabled" && Array.isArray(h.events) && EVENTS.every((e) => (h.events as unknown[]).includes(e)))) await alarm("webhook");
    if (twice(sends, w.since)) await alarm("twice");
    // last: only this says that the check got to its end
    did.unsubscribed = Number(await ask("the comparison", "jc_digest_checked", { p_at: w.at, p_unsubscribed: good.filter((c) => c.unsubscribed === true).map((c) => c.id), p_left: left })) || 0;
  }

  if (!inTime()) return did;                                           // the codes took it all: leave the lease, and the check, to the next start
  let w: Work | null = null;
  try {
    w = await once(deps, "jc_digest_work_take") as Work | null;
    if (!w) return did;
    if (w.delete) await deletions();
    if (w.check) await check(w);
  } catch (e) {
    if (e instanceof Refused) {
      did.refused = 1;
      try { await ask("a refusal", "jc_digest_refused", { p_why: e.why }); } catch { log("jc-email-send: a refusal could not be recorded"); }
    } else log("jc-email-send: stopped at " + (e instanceof Stopped ? e.step : "an error"));
  }
  if (w) try { await ask("the lease", "jc_digest_work_done", { p_lease: w.lease }); } catch { log("jc-email-send: the lease could not be handed back"); }
  return did;
}

// not repeated: the answer to the first may be lost, and with it a lease that then runs out by itself
async function once(deps: Deps, fn: string): Promise<unknown> {
  try { const { data, error } = await deps.db.rpc(fn); if (!error) return data; } catch { /* below */ }
  throw new Stopped("the lease");
}

// Resend writes "2026-10-06 23:47:56.678+00". A date we can't read counts as new
const when = (s: unknown) => Date.parse(String(s).replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));

// two Broadcasts of one run and language, the later one made since the last check: somebody may have got that email twice
export function twice(rows: Row[], since: string | undefined): boolean {
  const seen = new Map<string, Row[]>();
  for (const r of rows) if (typeof r.name === "string" && OURS.test(r.name)) seen.set(r.name, [...(seen.get(r.name) ?? []), r]);
  return [...seen.values()].some((two) => two.length > 1 && (!since || two.some((r) => !(when(r.created_at) <= when(since)))));
}
