// Jubail Commons: calling Resend, for the codes (codes.ts), the contacts (contacts.ts) and the morning's run (run.ts). Contract docs/plans/DIG-b4-contract.md
// rows 10 and 22.
// tests/email/ runs this same file under Node. Plain erasable TypeScript only. Never log an address, the key, or a reply's text.
// Resend's answers: resend.com/docs/api-reference/errors, /rate-limit (read 2026-12-31).
export interface Db { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export interface Deps { db: Db; fetch: FetchLike; now?: () => number; wait?: (ms: number) => Promise<unknown>; log?: (line: string) => void; marks?: boolean }      // marks: run.ts
export type Why = "key" | "limit" | "domain" | "closed" | "unknown";
export interface Reply { status: number; name: string; message: string; today: number | null; after: number; body: Record<string, unknown> | null }

export const API = "https://api.resend.com";
export const TRIES = 3;
export const TIMEOUT_MS = 8000;
const WAIT_MAX_S = 10;

export const pause = (deps: Deps) => deps.wait ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));

// null = no answer
export async function call(deps: Deps, key: string, path: string, init: RequestInit = {}): Promise<Reply | null> {
  try {
    const res = await deps.fetch(API + path, { ...init, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { authorization: "Bearer " + key, "content-type": "application/json", "user-agent": "jubail-commons", ...init.headers } });
    const count = res.headers.get("x-resend-daily-quota"), after = Number(res.headers.get("retry-after"));
    let b: Record<string, unknown> | null = null;
    try { const read = await res.json(); if (read && typeof read === "object") b = read; } catch { /* the status says enough */ }
    return { status: res.status, name: typeof b?.name === "string" ? b.name : "", message: typeof b?.message === "string" ? b.message : "",
      today: count !== null && /^\d{1,6}$/.test(count) ? Number(count) : null, after: after > 0 ? Math.min(after, WAIT_MAX_S) : 0, body: b };
  } catch { return null; }
}

// Resend refuses us, not this email: null = it doesn't
export function refusal(r: { status: number; name: string; message: string }): Why | null {
  const said = r.message.toLowerCase();
  if (r.status === 400) return said.includes("api key is invalid") ? "key" : null;
  if (r.status === 401) return "key";
  if (r.status !== 403 || !r.name) return null;                       // Resend's own 403 has a name; a page from something in between isn't a refusal
  if (r.name === "suspended_api_key" || /suspended|closed|disabled/.test(said)) return "closed";
  if (["restricted_api_key", "invalid_permission"].includes(r.name) || said.includes("api key")) return "key";
  if (said.includes("contacts") && /limit|plan|quota/.test(said)) return "limit";
  if (/domain|testing emails/.test(said)) return "domain";
  return "unknown";
}

// Resend didn't do it, and says so: the same call again is always safe
const notDone = (r: Reply | null) => !!r && ((r.status === 429 && !/_quota_exceeded$/.test(r.name)) || (r.status === 409 && ["concurrent_idempotent_requests", "resource_locked"].includes(r.name)));
// it may have been done: again only if the call carries a repeat key and the same body, or changes nothing the second time (GET, PATCH, DELETE)
const again = (r: Reply | null) => !r || r.status >= 500 || notDone(r);

export async function tried(deps: Deps, go: () => Promise<Reply | null>, repeat = again): Promise<Reply | null> {
  const wait = pause(deps);
  let r = await go();
  for (let n = 1; n < TRIES && repeat(r); n++) { await wait((r?.after || n) * 1000); r = await go(); }
  return r;
}

// ---------- one start's talk with Resend and the database, for contacts.ts and run.ts ----------
export const PAGE = 100;                 // always asked for: what Resend gives without it differs from list to list, and changes on 2027-03-09
export const PAGES_MAX = 60;
export const GAP_MS = 125;               // 8 calls a second; Resend allows the whole account 10
export const LAST_CALL_MS = 100000;      // no new call after this: one takes 44 s at worst, and a function lives 150 s

export class Refused extends Error { why: Why; constructor(why: Why) { super("refused"); this.why = why; } }
export class Stopped extends Error { step: string; constructor(step: string) { super("stopped"); this.step = step; } }
export type Row = Record<string, unknown>;
/* how often a call may be made. "again": it changes nothing the second time. "not done": it makes something new, so only if Resend says it did nothing. "once": pressing Send */
export type Repeat = "again" | "not done" | "once";
export interface Talk {
  ask(step: string, fn: string, args?: Record<string, unknown>, times?: number): Promise<unknown>;      // times: 1 for a function that does more the second time
  resend(step: string, method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown, repeat?: Repeat): Promise<Reply | null>;
  all(step: string, path: string, repeat?: Repeat, by?: number): Promise<Row[]>;      // by: no further page if it wouldn't be there by then
  now(): number;
  since(): number;                       // milliseconds since this start began
  inTime(): boolean;
  log(line: string): void;
}

export function talk(deps: Deps, key: string, start: number): Talk {
  const now = deps.now ?? Date.now, log = deps.log ?? console.error, wait = pause(deps), since = () => now() - start, inTime = () => since() < LAST_CALL_MS;
  let last = 0, refused: Refused | null = null, turn: Promise<unknown> = Promise.resolve();
  // a database error's text can repeat a value: only that there was one
  const ask = async (step: string, fn: string, args?: Record<string, unknown>, times = 2): Promise<unknown> => {
    for (let n = 0; n < times; n++) try { const { data, error } = await deps.db.rpc(fn, args); if (!error) return data; } catch { /* once more */ }
    throw new Stopped(step);
  };
  // several may wait at once: each takes its turn, and only the beginnings are spaced
  const paced = (step: string, go: () => Promise<Reply | null>): Promise<Reply | null> => {
    const mine = turn.then(async () => {
      const early = last + GAP_MS - now();
      if (early > 0) await wait(early);
      if (refused) throw refused;                                        // the next call would be refused too
      if (!inTime()) throw new Stopped(step);                            // looked at after the wait, not before
      last = now();
      return { answer: go() };
    });
    turn = mine.catch(() => {});
    return mine.then((x) => x.answer);
  };
  const resend = async (step: string, method: string, path: string, body?: unknown, repeat: Repeat = "again"): Promise<Reply | null> => {
    const init: RequestInit = body === undefined ? { method } : { method, body: JSON.stringify(body) }, go = () => paced(step, () => call(deps, key, path, init));
    const r = await tried(deps, go, repeat === "again" ? again : repeat === "once" ? () => false : notDone), why = r && refusal(r);
    if (why) throw refused = new Refused(why);
    return r;
  };
  // to the end, or not at all: half a list would look as if people were missing
  const all = async (step: string, path: string, repeat: Repeat = "again", by = Infinity): Promise<Row[]> => {
    const rows: Row[] = [];
    let after = "", longest = 0;
    for (let page = 0; page < PAGES_MAX; page++) {
      const began = since();
      if (page && began + longest > by) throw new Stopped(step);         // as slow as the slowest so far
      const r = await resend(step, "GET", `${path}?limit=${PAGE}` + (after && "&after=" + encodeURIComponent(after)), undefined, repeat);
      const b = r?.status === 200 ? r.body : null, data = b?.data;
      if (!Array.isArray(data) || typeof b?.has_more !== "boolean" || data.some((x) => !x || typeof x !== "object")) throw new Stopped(step);
      rows.push(...data);
      if (!b.has_more) return rows;
      longest = Math.max(longest, since() - began);
      const next = data.at(-1)?.id;
      if (typeof next !== "string" || !next || next === after) throw new Stopped(step);
      after = next;
    }
    throw new Stopped(step);
  };
  return { ask, resend, all, now, since, inTime, log };
}

// Resend writes "2026-10-06 23:47:56.678+00". A date we can't read is NaN, and every comparison with it is false
export const when = (s: unknown) => Date.parse(String(s).replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));
export const ID = /^[A-Za-z0-9_-]{1,100}$/;     // as jc_digest_contacts holds it
export const ok = (r: Reply | null) => !!r && r.status >= 200 && r.status < 300;
export const gone = (r: Reply | null) => r?.status === 404 && r.name === "not_found";
