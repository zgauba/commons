// DIG-c1: a stand-in for the digest's five settings functions (supabase/commons/migrations: diga1, diga4, digb3, digb4), with their rules.
const { ok, raise } = require("./stub");
const RESIDENT = ["home", "events", "bookings", "pets", "marketplace", "borrow"];
const EVERY = RESIDENT.concat("cats", "admins");
const MAIL = "z•••@example.com", GOOD = "123456";

// o: email, available, state, how, lang, day, queued, code (what the server says of it), keys (sections offered), ask (the next answer to a code request)
function digestBackend(o = {}) {
  const st = Object.assign({ available: true, state: "off", keys: RESIDENT, off: [], tries: 0 }, o), calls = [];
  const get = () => !st.available ? { available: false, state: st.state } : Object.assign({ available: true, state: st.state, how: st.how || null, lang: st.lang || null, email: st.email || MAIL,
    sections: st.keys.map((key) => ({ key, on: !st.off.includes(key) })) }, st.how === "weekly" && st.day !== undefined ? { day: st.day } : {},
    st.queued ? { queued: true } : {}, st.code ? { code: st.code } : {});
  const note = (name, f) => (a) => { calls.push([name, a]); return f(a || {}); };
  const needs = (f) => (a) => (st.available ? f(a) : raise("DIGEST_OFF"));
  return { st, calls, named: (n) => calls.filter((c) => c[0] === n).map((c) => c[1]), rpc: {
    jc_digest_get: note("get", () => ok(get())),
    jc_digest_save: note("save", needs((a) => {
      if (st.keys.every((k) => a.p_unticked.includes(k))) return raise("NO_SECTIONS");
      if (st.state === "off") st.state = "waiting";
      Object.assign(st, { how: a.p_how, lang: a.p_lang, off: a.p_unticked });
      return ok(get());
    })),
    jc_digest_code_ask: note("ask", needs(() => {
      if (st.state === "off") return raise("DIGEST_OFF");
      const r = st.ask || { state: "sending" };
      if (!["wait", "limit"].includes(r.state)) st.code = r;
      return ok(r);
    })),
    jc_digest_confirm: note("confirm", needs((a) => {
      if (st.over || st.tries >= 5) return ok({ error: "CODE_OVER" });
      if (a.p_code !== GOOD) return ok({ error: "BAD_CODE", left: 4 - st.tries++ });
      Object.assign(st, { state: "on", day: st.how === "weekly" ? 2 : undefined });
      return ok(get());
    })),
    jc_digest_off: note("off", () => { Object.assign(st, { state: "off", how: null, lang: null, off: [], code: null, day: undefined, queued: false }); return ok(get()); }),
  } };
}
module.exports = { digestBackend, RESIDENT, EVERY, MAIL, GOOD };
