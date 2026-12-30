// Jubail Commons: the buttons on commons.ae/email/ (DIG-b2, docs/plans/DIG-b2-contract.md rows 1, 2, 4, 5). No imports, no
// web calls: tests/email/ runs this same file under Node. Plain erasable TypeScript only.
//
// Anyone may call it, from any website: the reader's code is the protection. It uses no cookies and no sign-in.
// Never log a body, a code or a database error's text.

export interface Db { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }
export interface Deps { db: Db; log?: (line: string) => void }

export const BODY_MAX = 1024;
const CODE = /^[0-9a-f]{32}$/;
const ACTIONS = ["stop", "weekly", "en", "ar"];          // never "daily": a forwarded email must not cause more email
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const answer = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: HEADERS });

// null = too long. Counted while it is read: a length in the header can be left out
async function bodyOf(req: Request, max: number): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader(), decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

export async function handle(req: Request, { db, log = console.error }: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEADERS });
  if (req.method !== "POST") return answer(405, { error: "POST_ONLY" });
  let code: unknown, action: unknown;
  try {
    const text = await bodyOf(req, BODY_MAX);
    if (text === null) return answer(413, { error: "TOO_LONG" });
    ({ code, action } = JSON.parse(text));
  } catch { return answer(400, { error: "BAD_BODY" }); }
  if (typeof action !== "string" || !ACTIONS.includes(action)) return answer(400, { error: "BAD_ACTION" });
  if (typeof code !== "string" || !CODE.test(code)) return answer(200, { ok: false });       // as for a code nobody has
  try {
    const { data, error } = await db.rpc("jc_digest_link", { p_code: code, p_action: action });
    const ok = (data as { ok?: unknown } | null)?.ok;
    if (!error && typeof ok === "boolean") return answer(200, { ok });
  } catch { /* the same answer as an error the database gave */ }
  log("jc-email-link: the database did not answer");
  return answer(500, { error: "FAILED" });
}
