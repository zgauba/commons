// Jubail Commons: sends the 6-digit codes (DIG-b3, docs/plans/DIG-b3-contract.md rows 1, 3, 4, 6, 7, 10). index.ts passes in the
// database client and fetch, so tests/email/ runs this same file under Node with a pretend Resend. Plain erasable TypeScript only.
//
// DIG-b4 moved the calls to Resend to resend.ts, and lets other work follow the codes: never before them, and an error there is not theirs.
// One wish at a time: take it (address and code come together), look whether Resend blocks the address, send, report.
// Never log a code, an address, the key, or a reply's text.
// Resend's answers: resend.com/docs/api-reference/errors, /emails/send-email, /suppressions/get-suppression, /rate-limit (read 2026-12-30).
import { codeEmail } from "./code-email.ts";
import type { Lang } from "./digest.ts";
import { call, refusal, tried, type Deps, type Why } from "./resend.ts";

export { API, refusal, TRIES } from "./resend.ts";
export type Outcome = { is: "sent" | "blocked" | "full" | "failed" } | { is: "refused"; why: Why };
// DIG-b4: what comes after the codes (contacts.ts). start = when this start began, for its time limit
export type After = (deps: Deps, key: string, start: number) => Promise<Record<string, unknown>>;
interface Wish { id: string; address: string; code: string; lang: Lang }

export const LAST_START_MS = 45000;      // no new wish after this: one can take 90 s at worst, and a function lives 150 s
const NONCE = /^[0-9a-f]{48}$/;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function sendCode(deps: Deps, key: string, w: Wish): Promise<{ out: Outcome; today: number | null }> {
  const look = await tried(deps, () => call(deps, key, "/suppressions/" + encodeURIComponent(w.address)));
  const no = look && refusal(look);
  if (no) return { out: { is: "refused", why: no }, today: null };
  if (look?.status === 200) return { out: { is: "blocked" }, today: null };
  if (look?.status !== 404) return { out: { is: "failed" }, today: null };        // not known: nothing is sent

  const body = JSON.stringify(codeEmail(w.address, w.code, w.lang));
  const r = await tried(deps, () => call(deps, key, "/emails", { method: "POST", headers: { "idempotency-key": "code-" + w.id }, body }));
  const today = r?.today ?? null, why = r && refusal(r);
  const is = (x: "sent" | "blocked" | "full" | "failed") => ({ out: { is: x }, today });
  if (!r) return is("failed");
  if (r.status >= 200 && r.status < 300) return is("sent");
  if (why) return { out: { is: "refused", why }, today };
  if (r.status === 429 && r.name === "daily_quota_exceeded") return is("full");
  // Resend won't take this address; its message names the field
  if ((r.status === 400 || r.status === 422) && /`to`/.test(r.message)) return is("blocked");
  return is("failed");
}

export async function handle(req: Request, deps: Deps, after?: After): Promise<Response> {
  const nonce = req.headers.get("x-jc-cron") ?? "";
  if (req.method !== "POST" || !NONCE.test(nonce)) return json(403, { error: "forbidden" });
  const now = deps.now ?? Date.now, start = now(), log = deps.log ?? console.error;
  // a database error's text can repeat a value: only that there was one
  const ask = async (fn: string, args?: Record<string, unknown>): Promise<{ data: unknown } | null> => {
    try { const { data, error } = await deps.db.rpc(fn, args); return error ? null : { data }; } catch { return null; }
  };
  const twice = async (fn: string, args: Record<string, unknown>) => (await ask(fn, args)) ?? (await ask(fn, args));

  const gate = await ask("jc_cron_nonce_use", { p_nonce: nonce, p_job: "email_send" });
  if (!gate) return json(500, { error: "gate" });
  if (gate.data !== true) return json(403, { error: "forbidden" });

  const found = await ask("jc_digest_key");
  const key = typeof found?.data === "string" ? found.data.trim() : "";
  if (!found) log("jc-email-send: the key could not be read");
  if (!key) return json(found ? 200 : 500, { done: {} });

  const done: Record<string, number> = {};
  while (now() - start < LAST_START_MS) {
    const taken = await ask("jc_digest_code_take");
    if (!taken) { log("jc-email-send: no wish could be taken"); return json(500, { done }); }
    const w = taken.data as Wish | null;
    if (!w) break;
    let r: Awaited<ReturnType<typeof sendCode>>;
    try { r = await sendCode(deps, key, w); } catch { log("jc-email-send: a code was not sent"); r = { out: { is: "failed" }, today: null }; }
    done[r.out.is] = (done[r.out.is] ?? 0) + 1;
    let result: string = r.out.is;
    if (r.out.is === "refused" && !await twice("jc_digest_refused", { p_why: r.out.why })) {
      log("jc-email-send: a refusal could not be recorded");
      result = "failed";                                                // that writes an alarm: the owner hears of it all the same
    }
    if (!await twice("jc_digest_code_done", { p_id: w.id, p_result: result, p_today: r.today })) log("jc-email-send: a result could not be recorded");
    if (r.out.is === "refused") return json(200, { done });             // everyone is held now, and the next call would be refused too
  }
  if (!after) return json(200, { done });
  try { return json(200, { done, work: await after(deps, key, start) }); }
  catch { log("jc-email-send: the work after the codes broke off"); return json(500, { done }); }
}
