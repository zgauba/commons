// The buttons on commons.ae/email/ (docs/plans/DIG-b2-contract.md rows 1, 2, 4, 5, 12). Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handle, BODY_MAX } from "../../supabase/commons/functions/jc-email-link/link.ts";
import { watched } from "./watch.mjs";

const CODE = "0123456789abcdef0123456789abcdef";
const post = (body) => new Request("https://x.test/functions/v1/jc-email-link", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const known = { data: { ok: true, how: "off", lang: "en" }, error: null };
async function ask(req, answer = known) {
  const { calls, db, run } = watched(answer);
  const { res, said } = await run((log) => handle(req, { db, log }));
  return { status: res.status, body: await res.text(), headers: res.headers, calls, said };
}

test("row 1: only a press reaches the database", async () => {
  for (const method of ["GET", "HEAD", "OPTIONS", "PUT", "DELETE", "PATCH"]) {
    const body = ["GET", "HEAD"].includes(method) ? undefined : JSON.stringify({ code: CODE, action: "stop" });
    const r = await ask(new Request(`https://x.test/functions/v1/jc-email-link?code=${CODE}&action=stop`, { method, body }));
    assert.equal(r.status, method === "OPTIONS" ? 204 : 405, method);
    assert.deepEqual(r.calls, [], method);
    assert.equal(r.headers.get("access-control-allow-origin"), "*");
  }
});

test("row 2: stop, weekly, en and ar are passed on as they are; nothing else is, daily least of all", async () => {
  for (const action of ["stop", "weekly", "en", "ar"]) {
    const r = await ask(post({ code: CODE, action }));
    assert.deepEqual(r.calls, [["jc_digest_link", { p_code: CODE, p_action: action }]]);
    assert.deepEqual([r.status, r.body], [200, '{"ok":true}']);                    // not how or in which language
  }
  for (const action of ["daily", "", "STOP", " stop", null, undefined, 1, ["stop"], { stop: 1 }, "fr", "constructor"]) {
    const r = await ask(post({ code: CODE, action }));
    assert.deepEqual([r.status, r.calls], [400, []], String(action));
  }
});

test("row 4: a code of the wrong shape gets the answer of an unknown one, without a database call", async () => {
  const unknown = await ask(post({ code: CODE, action: "stop" }), { data: { ok: false }, error: null });
  assert.equal(unknown.calls.length, 1);
  for (const code of ["", CODE.slice(1), CODE + "0", CODE.toUpperCase(), CODE + "\n", null, undefined, 5, [CODE], { a: CODE }]) {
    const r = await ask(post({ code, action: "stop" }));
    assert.deepEqual([r.status, r.body, r.calls], [unknown.status, unknown.body, []], String(code));
  }
});

test("a text that is no request, or too long, stops before the database", async () => {
  for (const body of ["", "{", "null", "[]", "5", '"x"']) assert.deepEqual([(await ask(post(body))).status, (await ask(post(body))).calls], [400, []], body);
  const long = await ask(post({ code: CODE, action: "stop", more: "x".repeat(BODY_MAX) }));
  assert.deepEqual([long.status, long.calls], [413, []]);
});

test("rows 4 and 5: an error is an error, and no code, body or database text is logged or answered", async () => {
  const secretly = `row (${CODE}, someone@home.test)`;
  for (const answer of [{ data: null, error: { message: secretly } }, () => { throw new Error(secretly); }, () => Promise.reject(new Error(secretly)), { data: null, error: null }, { data: {}, error: null }]) {
    const r = await ask(post({ code: CODE, action: "stop" }), answer);
    assert.deepEqual([r.status, r.body], [500, '{"error":"FAILED"}']);
    assert.equal(r.said.length, 1);
    assert.doesNotMatch(r.said.join() + r.body, new RegExp(CODE + "|home\\.test|stop"));
  }
  for (const body of [{ code: CODE, action: "daily" }, { code: CODE, action: "stop" }, `{"code":"${CODE}"`]) {
    const r = await ask(post(body));
    assert.deepEqual(r.said, []);
    assert.ok(!r.body.includes(CODE));
  }
});

test("row 12: it can send nothing: no web call, and nothing imported but the database client", () => {
  const src = (f) => readFileSync(new URL("../../supabase/commons/functions/jc-email-link/" + f, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(src("link.ts"), /\bfetch\b|\bimport\b|XMLHttpRequest|WebSocket|resend/i);
  assert.deepEqual([...src("index.ts").matchAll(/from "([^"]+)"/g)].map((m) => m[1]), ["npm:@supabase/supabase-js@2.121.0", "./link.ts"]);
  assert.doesNotMatch(src("index.ts"), /\bfetch\b|resend/i);
});
