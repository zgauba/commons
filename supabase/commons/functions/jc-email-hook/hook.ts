// Jubail Commons: what Resend tells us about the digest (DIG-b2, docs/plans/DIG-b2-contract.md rows 6, 7, 9). No imports, no
// web calls: tests/email/ runs this same file under Node. Plain erasable TypeScript only.
//
// Signed the way Svix signs (docs.svix.com/receiving/verifying-payloads/how-manual): HMAC-SHA256 over "id.time.body".
// An answer other than 200 makes Resend send the message again, 8 times over about 28 hours.
// Never log a body, an address or a database error's text.

export interface Db { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }
export interface Deps { db: Db; now?: () => number; log?: (line: string) => void }
export type Read =
  | { is: "ignored" }
  | { is: "unreadable" }
  | { is: "news"; id: string | null; address: string; what: "unsubscribed" | "bounced" | "code_bounced" | "reported" | "code_reported"; at: string };

export const BODY_MAX = 256 * 1024;
export const AGE_MAX_S = 300;
const OURS = "digest@news.commons.ae";                    // the digest's address, and its code emails'
const EMAIL_ID = /^[A-Za-z0-9_.:-]{1,200}$/;              // as jc_digest_mail_events holds it
const ADDRESS = /^[^\s@<>]+@[^\s@<>]+$/;

const say = (status: number, word: string) => new Response(word, { status, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });

// null = too long. Counted while it is read: a length in the header can be left out
async function bytesOf(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return all;
}

const unbase64 = (s: string): Uint8Array<ArrayBuffer> | null => {
  try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return null; }
};

// what can be refused without reading the body or asking for the secret
const worthReading = (time: string, signatures: string, nowMs: number) =>
  /^\d{1,12}$/.test(time) && Math.abs(nowMs / 1000 - Number(time)) <= AGE_MAX_S && signatures.split(" ").some((s) => s.startsWith("v1,"));

// null = not set, or not one of Svix's
export function keyOf(secret: unknown): Uint8Array<ArrayBuffer> | null {
  const raw = typeof secret === "string" ? /^whsec_(.+)$/.exec(secret.trim()) : null, bytes = raw && unbase64(raw[1]);
  return bytes && bytes.length ? bytes : null;
}

// crypto.subtle.verify compares in constant time
export async function signed(body: Uint8Array<ArrayBuffer>, id: string, time: string, signatures: string, keyBytes: Uint8Array<ArrayBuffer>): Promise<boolean> {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const head = new TextEncoder().encode(`${id}.${time}.`), text = new Uint8Array(head.length + body.length);
  text.set(head); text.set(body, head.length);
  for (const one of signatures.split(" ").slice(0, 10)) {      // two while a secret is being changed
    const sig = one.startsWith("v1,") ? unbase64(one.slice(3)) : null;
    if (sig && await crypto.subtle.verify("HMAC", key, sig, text)) return true;
  }
  return false;
}

// DIG-b3: the mark code-email.ts puts on a code email. A digest is a Broadcast and never has it; in doubt it counts as a digest
// deno-lint-ignore no-explicit-any
const isCode = (d: any) => !d.broadcast_id && !!d.tags && typeof d.tags === "object" && !Array.isArray(d.tags) && d.tags.kind === "code";

export function read(text: string): Read {
  const bad: Read = { is: "unreadable" };
  // deno-lint-ignore no-explicit-any
  let m: any;
  try { m = JSON.parse(text); } catch { return bad; }
  if (typeof m?.type !== "string") return bad;
  const mail = ["email.bounced", "email.suppressed", "email.complained"].includes(m.type);
  if (!mail && m.type !== "contact.updated") return { is: "ignored" };
  const d = m.data;
  if (!d || typeof d !== "object") return bad;
  if (mail) {
    if (typeof d.from !== "string") return bad;
    if ((/<([^<>]*)>\s*$/.exec(d.from)?.[1] ?? d.from).trim().toLowerCase() !== OURS) return { is: "ignored" };
    if (m.type === "email.bounced") {
      if (typeof d.bounce?.type !== "string") return bad;
      if (d.bounce.type !== "Permanent") return { is: "ignored" };
    }
    if (!Array.isArray(d.to) || d.to.length !== 1) return bad;       // the digest goes to one person at a time
    if (typeof d.email_id !== "string" || !EMAIL_ID.test(d.email_id)) return bad;
  } else {
    if (typeof d.unsubscribed !== "boolean") return bad;
    if (!d.unsubscribed) return { is: "ignored" };
  }
  const address = mail ? d.to[0] : d.email;
  if (typeof address !== "string" || !ADDRESS.test(address)) return bad;
  // the message's own date, not the email's or the contact's. With a zone, or it could mean any hour
  if (typeof m.created_at !== "string" || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d(:?\d\d)?)$/.test(m.created_at)) return bad;
  const at = new Date(m.created_at.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00").replace(/([+-]\d\d)(\d\d)$/, "$1:$2"));
  if (isNaN(at.getTime())) return bad;
  return { is: "news", id: mail ? d.email_id : null, address, at: at.toISOString(),
    what: m.type === "contact.updated" ? "unsubscribed" : m.type === "email.complained" ? (isCode(d) ? "code_reported" : "reported") : isCode(d) ? "code_bounced" : "bounced" };
}

export async function handle(req: Request, { db, now = Date.now, log = console.error }: Deps): Promise<Response> {
  if (req.method !== "POST") return say(405, "POST only");
  const id = req.headers.get("svix-id"), time = req.headers.get("svix-timestamp"), signature = req.headers.get("svix-signature");
  if (!id || !time || !signature || !worthReading(time, signature, now())) return say(401, "refused");
  const call = async (fn: string, args?: Record<string, unknown>): Promise<{ data: unknown } | null> => {
    try { const { data, error } = await db.rpc(fn, args); return error ? null : { data }; } catch { return null; }
  };
  let body: Uint8Array<ArrayBuffer> | null;
  try { body = await bytesOf(req, BODY_MAX); } catch { return say(400, "not read"); }
  if (!body) return say(413, "too long");
  const secret = await call("jc_digest_hook_secret");
  const key = secret && keyOf(secret.data);
  if (!key) {                                             // our mistake, not the sender's: Resend must send it again
    log("jc-email-hook: the secret " + (secret ? "is missing or not usable" : "could not be read"));
    if (!await call("jc_digest_hook_failed", { p_at: null })) log("jc-email-hook: the alarm could not be written");
    return say(500, "try again");
  }
  if (!await signed(body, id, time, signature, key)) return say(401, "refused");

  const r = read(new TextDecoder().decode(body));
  if (r.is === "ignored") return say(200, "ignored");
  if (r.is === "news") {
    const done = await call("jc_digest_mail", { p_id: r.id, p_address: r.address, p_what: r.what, p_at: r.at });
    if ((done?.data as { counted?: unknown } | null | undefined)?.counted === true) return say(200, "done");
  }
  log("jc-email-hook: a message was " + (r.is === "news" ? "not recorded" : "not readable"));
  if (!await call("jc_digest_hook_failed", { p_at: r.is === "news" ? r.at : null })) log("jc-email-hook: the alarm could not be written");
  return say(500, "try again");
}
