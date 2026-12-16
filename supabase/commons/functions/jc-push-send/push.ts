// Jubail Commons — web push sender logic (WP-c). No imports: the Deno entry (index.ts) passes in the database client,
// the Web Push library and fetch, so tests/push/ runs this same file under Node with fakes and a local endpoint.
// Contract docs/plans/WP-c-contract.md. Plain erasable TypeScript only (Node strips the types).

export type Lang = "en" | "ar";
export type DeviceResult = "ok" | "gone" | "fail" | "transient" | "too_large" | "bad_device";
export type RowOutcome = "sent" | "failed" | "too_large" | "retry" | "release";

export interface Item { id: number; kind: string; ref: string; n: number; title_en?: string | null; title_ar?: string | null }
export interface Device { id: string; endpoint: string; p256dh: string; auth: string; lang: string }
export interface Person { items: Item[]; devices: Device[] }
// The shape agreed with the service worker (WP-b). Never change it without Lane A.
export interface Payload { title: string; body: string; url: string; tag: string }
export interface Vapid { subject: string; publicKey: string; privateKey: string }
export interface PushRequest { headers: Record<string, string>; body: Uint8Array }

// The two functions used from npm:@block65/webcrypto-web-push (pinned in index.ts).
export interface WebPushLib {
  vapidHeaders(sub: { endpoint: string }, vapid: Vapid): Promise<{ headers: { authorization: string } }>;
  encryptNotification(sub: { keys: { p256dh: string; auth: string } }, plaintext: Uint8Array): Promise<Uint8Array>;
}
export interface Db { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> }
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export interface Deps {
  db: Db; lib: WebPushLib; fetch: FetchLike;
  now?: () => number; budgetMs?: number; timeoutMs?: number; concurrency?: number; doneRetryMs?: number;
}
export interface DeviceReport { id: string; result: DeviceResult; status: number | null; reason?: "bad_key" | "bad_endpoint" }

export const BATCH = 100;               // people per run (plan: ≤ 100)
export const TTL_SECONDS = 43200;       // 12 h: a push the phone can't take by then is dropped by the push service
export const URGENCY = "normal";
export const SUBJECT = "https://commons.ae";   // VAPID contact: the site, never a personal email
export const TIMEOUT_MS = 8000;
export const CONCURRENCY = 10;
export const BUDGET_MS = 90000;         // stop starting new people after 90 s (wall clock limit 150 s)

const NONCE = /^[0-9a-f]{48}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EVENT_KINDS = ["event_open", "event_changed", "event_starting"];
// The same push services jc_push_subscribe allows (WP-a): re-checked here so no other write path can aim the sender
// at an arbitrary URL (security review L2).
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];
export function allowedEndpoint(endpoint: string): boolean {
  let u: URL;
  try { u = new URL(endpoint); } catch { return false; }
  if (u.protocol !== "https:" || u.port || u.username || u.password || u.hash) return false;
  return PUSH_HOSTS.includes(u.hostname) || /^([a-z0-9-]+\.)+notify\.windows\.com$/.test(u.hostname);
}

const TEXT = {
  en: {
    brand: "Commons",
    test: "Test notification: it works.",
    event_open: "Sign-ups are open.",
    event_changed: "The date or time has changed.",
    event_starting: "Starts in about 2 hours.",
    todo_one: "1 new organizer to-do",
    todo_many: "{n} new organizer to-dos",
    updates: "{n} updates on Commons",
    update: "There's an update on Commons.",
  },
  ar: {
    brand: "كومنز",
    test: "إشعار تجريبي: إنه يعمل.",
    event_open: "التسجيل مفتوح الآن.",
    event_changed: "تغيّر موعد الفعالية أو وقتها.",
    event_starting: "تبدأ بعد ساعتين تقريبًا.",
    todo_one: "مهمة جديدة واحدة للمنظمين",
    todo_many: "مهام جديدة للمنظمين: {n}",
    updates: "تحديثات جديدة على كومنز: {n}",
    update: "هناك تحديث على كومنز.",
  },
};

// Built from the live rows the claim returns: the event's title and a fixed sentence, nothing about residents.
export function buildPayload(items: Item[], lang: string): Payload {
  const t = lang === "ar" ? TEXT.ar : TEXT.en;
  const count = (x: number) => String(Math.max(1, Math.floor(Number(x) || 1)));
  if (items.length !== 1) {
    const n = items.reduce((s, i) => s + Math.max(1, Math.floor(Number(i.n) || 1)), 0);
    return { title: t.brand, body: t.updates.replace("{n}", count(n)), url: "/home/", tag: "updates" };
  }
  const it = items[0];
  if (it.kind === "event_todo") {
    const n = Math.max(1, Math.floor(Number(it.n) || 1));
    return { title: t.brand, body: n === 1 ? t.todo_one : t.todo_many.replace("{n}", count(n)),
             url: "/admin/?tab=events", tag: "event_todo" };
  }
  if (EVENT_KINDS.includes(it.kind) && UUID.test(it.ref)) {
    const raw = (lang === "ar" && it.title_ar ? it.title_ar : it.title_en) || "";
    const title = Array.from(raw.replace(/\s+/g, " ").trim()).slice(0, 80).join("") || t.brand;   // by code point: no split emoji
    return { title, body: t[it.kind as "event_open" | "event_changed" | "event_starting"],
             url: "/events/?id=" + it.ref, tag: it.kind + ":" + it.ref };
  }
  if (it.kind === "test") return { title: t.brand, body: t.test, url: "/home/", tag: "test" };
  return { title: t.brand, body: t.update, url: "/home/", tag: "updates" };   // a kind this file doesn't know yet
}

// null = no answer (timeout / network). 429 and 5xx are the push service's problem, never the device's.
export function classify(status: number | null): DeviceResult {
  if (status === null || !Number.isInteger(status) || status < 100 || status > 599) return "transient";
  if (status >= 200 && status < 300) return "ok";
  if (status === 404 || status === 410) return "gone";
  if (status === 413) return "too_large";
  if (status === 429 || status >= 500) return "transient";
  return "fail";   // 1xx, 3xx (never followed), other 4xx
}

export function personOutcome(results: DeviceResult[]): RowOutcome {
  if (results.includes("ok")) return "sent";
  if (results.includes("transient")) return "retry";
  if (results.includes("too_large")) return "too_large";   // bad_device, fail, gone: nothing more to try
  return "failed";
}

// VAPID tokens are per push-service origin: one signature per origin per run, not per device. The one place a
// request is built (sendOne, the tests and the benchmark all use it). A failure says which stage failed:
// 'sign' (ours: key / library) or 'encrypt' (usually the device's key).
export class BuildError extends Error {
  stage: "sign" | "encrypt"; cause_name: string;
  constructor(stage: "sign" | "encrypt", cause: unknown) {
    super(stage + " failed");
    this.stage = stage; this.cause_name = errName(cause);
  }
}
export async function buildRequest(lib: WebPushLib, device: Device, payload: Payload, vapid: Vapid,
                                   auth: Map<string, Promise<string>> = new Map()): Promise<PushRequest> {
  const origin = new URL(device.endpoint).origin;
  if (!auth.has(origin)) auth.set(origin, lib.vapidHeaders({ endpoint: device.endpoint }, vapid).then((h) => h.headers.authorization));
  let authorization: string;
  // awaited at once: a rejected promise left waiting would be an unhandled rejection (fatal in Deno)
  try { authorization = await auth.get(origin)!; } catch (e) { throw new BuildError("sign", e); }
  let body: Uint8Array;
  try {
    body = await lib.encryptNotification({ keys: { p256dh: device.p256dh, auth: device.auth } },
                                         new TextEncoder().encode(JSON.stringify(payload)));
  } catch (e) { throw new BuildError("encrypt", e); }
  return { headers: pushHeaders(authorization), body };
}

export function pushHeaders(authorization: string): Record<string, string> {
  return {
    authorization,
    ttl: String(TTL_SECONDS),
    urgency: URGENCY,
    "content-encoding": "aes128gcm",
    "content-type": "application/octet-stream",
  };
}

// One POST: redirects are never followed, the answer's body is never read (cancelled at once), bounded by a timeout.
export async function deliver(fetchImpl: FetchLike, endpoint: string, req: PushRequest, timeoutMs: number):
    Promise<{ status: number | null; error: string | null }> {
  try {
    const res = await fetchImpl(endpoint, { method: "POST", headers: req.headers, body: req.body as BodyInit, redirect: "manual",
                                            signal: AbortSignal.timeout(timeoutMs) });
    try { await res.body?.cancel(); } catch { /* the status is all we keep */ }
    return { status: res.status, error: null };
  } catch (e) {
    const name = (e as { name?: string })?.name;
    return { status: null, error: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
}

// Error text that reaches the log is a class name only: a message can quote its input (an endpoint, key material).
function errName(e: unknown): string {
  const n = (e as { name?: unknown })?.name;
  return typeof n === "string" && /^[A-Za-z]{1,40}$/.test(n) ? n : "Error";
}

// One device. Device-specific problems (host off the allow-list, a key that isn't a real P-256 point) are the
// device's own: 'bad_device', struck every time, not a run error. Signing problems are ours: 'transient' + noted.
export async function sendOne(deps: Deps, d: Device, payload: Payload, vapid: Vapid, auth: Map<string, Promise<string>>,
                              timeoutMs: number, note: (m: string) => void): Promise<DeviceReport> {
  if (!allowedEndpoint(d.endpoint)) return { id: d.id, result: "bad_device", status: null, reason: "bad_endpoint" };
  let req: PushRequest;
  try { req = await buildRequest(deps.lib, d, payload, vapid, auth); }
  catch (e) {
    if (e instanceof BuildError && e.stage === "encrypt") return { id: d.id, result: "bad_device", status: null, reason: "bad_key" };
    note("sign: " + (e instanceof BuildError ? e.cause_name : errName(e)));
    return { id: d.id, result: "transient", status: null };
  }
  const sent = await deliver(deps.fetch, d.endpoint, req, timeoutMs);
  const result = classify(sent.status);
  if (result !== "ok" && result !== "gone") {
    note(sent.error ?? (sent.status! >= 300 && sent.status! < 400 ? "redirect " : "http ") + sent.status);
  }
  return { id: d.id, result, status: sent.status };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

// The whole run. Gate first (nothing reaches the database on a bad header), then: keys → claim → send → done.
// Every run past the gate ends in jc_push_done, carrying the first error (handler observability invariant).
export async function handle(req: Request, deps: Deps): Promise<Response> {
  const nonce = req.headers.get("x-jc-cron") ?? "";
  if (req.method !== "POST" || !NONCE.test(nonce)) return json(403, { error: "forbidden" });
  const { data: allowed, error: nonceErr } = await deps.db.rpc("jc_cron_nonce_use", { p_nonce: nonce, p_job: "push_send" });
  if (nonceErr) return json(500, { error: "gate_check_failed" });
  if (allowed !== true) return json(403, { error: "forbidden" });

  const now = deps.now ?? Date.now;
  const start = now();
  const budget = deps.budgetMs ?? BUDGET_MS;
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_MS;
  let firstError: string | null = null;
  const note = (msg: string) => { if (firstError === null) firstError = msg.slice(0, 500); };
  const rows: { id: number; outcome: RowOutcome }[] = [];
  const devices: DeviceReport[] = [];
  let people: Person[] = [];

  try {
    let vapid: Vapid | null = null;
    const { data: keys, error: keyErr } = await deps.db.rpc("jc_push_vapid");
    const k = keys as { public_key?: string | null; private_key?: string | null } | null;
    if (keyErr) note("vapid: " + keyErr.message.slice(0, 200));
    else if (!k?.public_key || !k?.private_key) note("VAPID_KEY_MISSING");
    else vapid = { subject: SUBJECT, publicKey: k.public_key, privateKey: k.private_key };

    if (vapid) {
      const { data, error } = await deps.db.rpc("jc_push_claim", { p_limit: BATCH });
      if (error) note("claim: " + error.message);
      else people = Array.isArray(data) ? (data as Person[]) : [];
    }

    const auth = new Map<string, Promise<string>>();
    let next = 0;
    const worker = async () => {
      while (next < people.length) {
        const p = people[next++];
        if (now() - start > budget) { for (const it of p.items) rows.push({ id: it.id, outcome: "release" }); continue; }
        const results: DeviceResult[] = [];
        for (const d of p.devices) {
          const out = await sendOne(deps, d, buildPayload(p.items, d.lang), vapid!, auth, timeoutMs, note);
          results.push(out.result);
          devices.push(out);
        }
        const outcome = personOutcome(results);
        for (const it of p.items) rows.push({ id: it.id, outcome });
      }
    };
    // allSettled: one worker failing must not stop the others mid-send, and every send is over before done is called
    const settled = await Promise.allSettled(
      Array.from({ length: Math.min(deps.concurrency ?? CONCURRENCY, Math.max(people.length, 1)) }, worker));
    for (const r of settled) if (r.status === "rejected") note("run: " + errName(r.reason));
  } catch (e) {
    note("run: " + errName(e));
  }
  // anything claimed but not reported (a malformed person, a crash) goes back for the next minute
  const reported = new Set(rows.map((r) => r.id));
  for (const p of people) for (const it of (Array.isArray(p?.items) ? p.items : [])) {
    if (typeof it?.id === "number" && !reported.has(it.id)) rows.push({ id: it.id, outcome: "release" });
  }

  // The sent state lives only in this call: one retry after a short pause, so a blip doesn't re-send the batch
  // 10 minutes later (code review M2).
  const report = { p_results: { rows, devices, error: firstError } };
  let { data: summary, error: doneErr } = await deps.db.rpc("jc_push_done", report);
  if (doneErr) {
    await new Promise((r) => setTimeout(r, deps.doneRetryMs ?? 1000));
    ({ data: summary, error: doneErr } = await deps.db.rpc("jc_push_done", report));
  }
  if (doneErr) return json(500, { error: "done: " + doneErr.message, first_error: firstError });
  return json(firstError ? 500 : 200, { summary, error: firstError });
}
