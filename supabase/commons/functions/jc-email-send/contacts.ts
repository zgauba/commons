// Jubail Commons: the contacts at Resend (DIG-b4a, docs/plans/DIG-b4-contract.md rows 3, 5, 7, 8, 10, 29): deletes the ones Commons doesn't want any
// more, and once a day compares Resend's list with ours. tests/email/ runs this same file under Node. Plain erasable TypeScript only.
//
// One start at a time: jc_digest_work_take() gives a lease of 3 minutes and says what there is to do, or nothing. An open run and a due morning go to
// run.ts (DIG-b4b), which index.ts passes in.
// Here a contact is only read or deleted, by its id. No call changes one. Never log an address, an id, the key, or a reply's text: only the name of the step.
// Resend's answers: resend.com/docs/api-reference/contacts/{list-contacts,delete-contact}, /broadcasts/list-broadcasts, /webhooks/list-webhooks (read 2026-12-31); /contacts/get-contact.
import { gone, ID, Refused, Stopped, talk, when, type Deps, type Row, type Talk } from "./resend.ts";

export { GAP_MS, LAST_CALL_MS } from "./resend.ts";
export const HOOK = "https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-email-hook";
export const EVENTS = ["contact.updated", "email.bounced", "email.complained", "email.suppressed"];
export const DUE = 100;                  // the database hands out no more at once
export const STRANGERS = 20;             // more than this, and more than those Commons knows: something is wrong, delete none of them
export const READERS = 800;              // of the 1,000 contacts a free account may have

// how a run names its lists and Broadcasts
export const runName = (run: number, lang: "en" | "ar") => `Commons run ${run} ${lang}`;
export const OURS = /^Commons run \d+ (en|ar)$/;

export interface Work { lease: string; at: string; since?: string; delete?: boolean; check?: boolean; morning?: boolean; run?: { id: number; stage: string } }
export type Done = Record<string, number>;
// DIG-b4b: the morning's run (run.ts)
export type Morning = (t: Talk, w: Work, did: Done, deps: Deps) => Promise<void>;

// an unsubscribe pressed at Resend: false = Commons didn't take it. That is one contact's trouble, not the others'
export async function passOn(t: Talk, id: string): Promise<boolean> {
  try { await t.ask("an unsubscribe", "jc_digest_unsubscribed", { p_ids: [id] }); return true; }
  catch { t.log("jc-email-send: an unsubscribe could not be passed on"); return false; }
}

/* contact: as it was just before, if it could be read. tried: the deletion itself was asked for */
export interface Removed { result: "deleted" | "not_found" | "failed"; contact: Row | null; tried: boolean }
export async function remove(t: Talk, step: string, id: string): Promise<Removed> {
  // looked at first: an unsubscribe pressed there would be gone with it, and our copy may have missed it
  const path = "/contacts/" + encodeURIComponent(id);
  let r = await t.resend(step, "GET", path);
  if (gone(r)) return { result: "not_found", contact: null, tried: false };
  if (r?.status !== 200 || typeof r.body?.unsubscribed !== "boolean") return { result: "failed", contact: null, tried: false };
  const contact = r.body;
  if (contact.unsubscribed && !await passOn(t, id)) return { result: "failed", contact, tried: false };
  r = await t.resend(step, "DELETE", path);
  return { result: r?.status === 200 && r.body?.deleted === true ? "deleted" : gone(r) ? "not_found" : "failed", contact, tried: true };
}

/* Commons' list to delete, 100 at most. leave: a contact that couldn't be deleted and isn't reported as failed (run.ts, step 9). Gives how many were offered */
export async function deletions(t: Talk, did: Done, leave: (id: string, x: Removed) => boolean = () => false): Promise<number> {
  const ids = await t.ask("deletions", "jc_digest_contacts_due", { p_limit: DUE }) as string[] | null, results: { id: string; result: string }[] = [];
  let end: unknown = null;
  for (const id of ids ?? []) {
    try { const x = await remove(t, "deletions", id); if (!leave(id, x)) results.push({ id, result: x.result }); }
    catch (e) { end = e; break; }                                      // refused, or no time left: what is done so far still counts
  }
  if (results.length) try { await t.ask("deletions", "jc_digest_contacts_done", { p_results: results }); } catch (e) { end ??= e; }      // a refusal is said all the same
  did.deleted = (did.deleted ?? 0) + results.filter((x) => x.result !== "failed").length;
  if (end) throw end;
  return ids?.length ?? 0;
}

async function check(t: Talk, w: Work, did: Done) {
  const contacts = await t.all("the list of contacts", "/contacts"), hooks = await t.all("the list of webhooks", "/webhooks"), sends = await t.all("the list of Broadcasts", "/broadcasts");
  const alarm = (what: string) => t.ask("an alarm", "jc_digest_alarm", { p_what: what });
  const good = contacts.filter((c) => typeof c.id === "string" && ID.test(c.id)), ids = [...new Set(good.map((c) => c.id as string))];
  const strange = Number(await t.ask("the comparison", "jc_digest_strangers", { p_ids: ids }));
  // another account's key, somebody else's contacts in ours, or a restored backup: a person has to look
  let left = 0;
  if (!(strange <= Math.max(STRANGERS, ids.length - strange))) { did.left = left = strange; await alarm("strangers"); }
  else did.strangers = Number(await t.ask("the comparison", "jc_digest_contacts_seen", { p_ids: ids })) || 0;
  if (good.length < contacts.length) await alarm("ids");
  if (contacts.length >= READERS) await alarm("readers");
  if (!hooks.some((h) => h.endpoint === HOOK && h.status === "enabled" && Array.isArray(h.events) && EVENTS.every((e) => (h.events as unknown[]).includes(e)))) await alarm("webhook");
  if (twice(sends, w.since)) await alarm("twice");
  // last: only this says that the check got to its end
  did.unsubscribed = Number(await t.ask("the comparison", "jc_digest_checked", { p_at: w.at, p_unsubscribed: good.filter((c) => c.unsubscribed === true).map((c) => c.id), p_left: left })) || 0;
}

export async function work(deps: Deps, key: string, start: number, morning?: Morning): Promise<Done> {
  const t = talk(deps, key, start), did: Done = {};
  if (!t.inTime()) return did;                                         // the codes took it all: leave the lease, and the check, to the next start
  let w: Work | null = null;
  try {
    w = await once(deps, "jc_digest_work_take") as Work | null;
    if (!w) return did;
    if (!w.run) {
      if (w.delete) await deletions(t, did);
      if (w.check) await check(t, w, did);
    }
    if (morning && (w.run || w.morning)) await morning(t, w, did, deps);
  } catch (e) {
    if (e instanceof Refused) {
      did.refused = 1;
      try { await t.ask("a refusal", "jc_digest_refused", { p_why: e.why }); } catch { t.log("jc-email-send: a refusal could not be recorded"); }
    } else t.log("jc-email-send: stopped at " + (e instanceof Stopped ? e.step : "an error"));
  }
  if (w) try { await t.ask("the lease", "jc_digest_work_done", { p_lease: w.lease }); } catch { t.log("jc-email-send: the lease could not be handed back"); }
  return did;
}

// not repeated: the answer to the first may be lost, and with it a lease that then runs out by itself
async function once(deps: Deps, fn: string): Promise<unknown> {
  try { const { data, error } = await deps.db.rpc(fn); if (!error) return data; } catch { /* below */ }
  throw new Stopped("the lease");
}

// two Broadcasts of one run and language, the later one made since the last check: somebody may have got that email twice. A date we can't read counts as new
export function twice(rows: Row[], since: string | undefined): boolean {
  const seen = new Map<string, Row[]>();
  for (const r of rows) if (typeof r.name === "string" && OURS.test(r.name)) seen.set(r.name, [...(seen.get(r.name) ?? []), r]);
  return [...seen.values()].some((two) => two.length > 1 && (!since || two.some((r) => !(when(r.created_at) <= when(since)))));
}
