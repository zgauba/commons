// A stand-in database, and everything a function writes to a log or tries to fetch while it runs (DIG-b2 rows 5, 9, 12).
import assert from "node:assert/strict";

/* answer: what every call gets, or a function (name, args) that gives it */
export function watched(answer) {
  const calls = [];
  const db = { rpc(fn, args) { calls.push(args === undefined ? [fn] : [fn, args]); return typeof answer === "function" ? answer(fn, args) : Promise.resolve(answer); } };
  async function run(go) {
    const said = [], real = { fetch: globalThis.fetch }, kinds = ["log", "info", "warn", "error", "debug", "trace"];
    for (const k of kinds) { real[k] = console[k]; console[k] = (...a) => said.push(a.map(String).join(" ")); }
    let fetched = 0;
    globalThis.fetch = () => { fetched++; throw new Error("no web calls here"); };
    let res;
    try { res = await go((...a) => said.push(a.map(String).join(" "))); }
    finally { for (const k of kinds) console[k] = real[k]; globalThis.fetch = real.fetch; }
    assert.equal(fetched, 0, "a web call");
    return { res, said };
  }
  return { calls, db, run };
}
