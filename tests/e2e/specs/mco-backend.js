// MCO: a browser two or more people sign in to. stub.js answers every signed-in request as one person; here each token
// is answered as the account it belongs to, and every request of every tab is kept with the account it carried.
// All names and addresses are made up. Lane-owned file (stub.js and backends.js are protected).
const { expect } = require("@playwright/test");
const { stubBackend, CORS, ok, raise, session, CONFIG, HOME_V12 } = require("./stub");
const { KEY1 } = require("./push-backend");

const KEY = "sb-qrpxfssdeeuzmsmlbtbu-auth-token";
const E2E = "sam@example.com", JUB = "sam.jubail@example.com", RES = "noor@example.com", NEW = "lina@example.com";
const NAMES = { jubail: ["Jubail Commons", "كومنز الجبيل"], e2e: ["Harbour Test Commons", "كومنز المرفأ التجريبي"] };
const PLACES = { jubail: ["Jubail Island", "جزيرة الجبيل"], e2e: ["Harbour Test", "المرفأ التجريبي"] };

function world(over = {}) {
  let n = 0;
  const acct = (community, owner) => ({ id: `00000000-0000-4000-8000-0000000000${10 + n++}`, community, owner, scopes: ["community"], name: "Sam", deleted: false });
  const w = {
    accounts: { [E2E]: acct("e2e", true), [JUB]: acct("jubail", true), [RES]: acct("jubail", false) },
    acct, names: NAMES, sent: [], logs: [], down: false, refused: [], handlers: {}, newPassword: {}, resetFor: null,
    push: { endpoints: {} },                     // endpoint → the account that holds it
    idle: [],                                    // accounts whose access token has run out: refused until it is renewed
  };
  w.accounts[RES].scopes = [];
  return Object.assign(w, over);
}
const emailIn = (auth) => {
  const t = String(auth || "").replace(/^Bearer\s+/i, "").split(".");
  return t.length === 3 ? JSON.parse(Buffer.from(t[1], "base64url")).email : null;
};
const meOf = (w, email) => {
  const a = w.accounts[email];
  return { community: a.community, account: { email, display_name: a.name, prefs: {}, name_needed: false }, home: a.home === null ? null : HOME_V12,
    admin_scopes: a.scopes, admin_events: [], is_owner: a.owner };
};
const sessionOf = (w, email) => { const s = session(email); s.user.id = w.accounts[email].id; return s; };
const renewed = (s) => Object.assign(s, { access_token: s.access_token.replace(/[^.]*$/, "renewed") });

// answers one tab; call it for each tab of the context
async function serve(page, w) {
  const ctx = page.context();
  const login = (b) => (b.password === "correct-horse" && w.accounts[b.email] ? ok(sessionOf(w, b.email))
    : { status: 400, body: { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" } });
  await stubBackend(page, {
    auth: { password: login, signup: (b) => { w.accounts[b.email] = Object.assign(w.acct(null, false), { scopes: [], home: null }); return ok(sessionOf(w, b.email)); } },
    rpc: { jc_config_get: (a) => ok(Object.assign({}, CONFIG, { id: a.p_community }, w.names[a.p_community]
      ? { name_en: w.names[a.p_community][0], name_ar: w.names[a.p_community][1], brand: { place: { en: PLACES[a.p_community][0], ar: PLACES[a.p_community][1] } } } : {})),
    jc_my_history: () => raise("MODULE_OFF") },
  });
  if (w.ctx === ctx) return;
  w.ctx = ctx;
  ctx.on("console", (m) => w.logs.push(m.text()));
  ctx.on("weberror", (e) => w.logs.push(String(e.error())));
  ctx.on("request", (r) => {
    const url = r.url();
    if (r.method() === "OPTIONS" || !/supabase\.co\//.test(url)) { w.sent.push({ page: null, url, body: "", name: null, who: null, auth: "" }); return; }
    let from = null; try { from = r.frame().page(); } catch (e) { /* its tab is closed */ }
    const auth = r.headers()["authorization"] || "";
    w.sent.push({ page: from, url, body: r.postData() || "", name: new URL(url).pathname.split("/").pop(), who: emailIn(auth), auth });
  });
}
// the per-account answers: newer than every tab's own stub, so asked first
async function answer(page, w) {
  await page.route(/supabase\.co\/(rest\/v1\/rpc|auth\/v1)\//, async (route) => {
    const req = route.request(), name = new URL(req.url()).pathname.split("/").pop(), who = emailIn(req.headers()["authorization"]);
    if (req.method() === "OPTIONS") return route.fallback();
    const say = (r) => route.fulfill({ status: r.status, headers: Object.assign({ "content-type": "application/json" }, CORS), body: r.body == null ? "" : JSON.stringify(r.body) });
    if (w.down === "logout" && name === "logout") return route.abort("internetdisconnected");
    if (w.down === "hang" && name === "logout") return;             // never answers
    if (w.down === true) return route.abort("internetdisconnected");
    if (w.handlers[name]) return say(await w.handlers[name](req.postDataJSON() || {}, who));
    if (name === "token" && /grant_type=refresh_token/.test(req.url())) {
      const e = req.postDataJSON().refresh_token.replace(/^rt-/, "");
      if (w.down === "renewal hangs") return;
      if (w.down === "renewal") return say({ status: 503, body: { message: "upstream unavailable" } });
      return say(w.refused.includes(e) ? { status: 400, body: { code: "refresh_token_not_found", error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" } } : ok(renewed(sessionOf(w, e))));
    }
    if (name === "token" && /grant_type=pkce/.test(req.url())) return say(ok(sessionOf(w, w.resetFor)));
    if (name === "user" && req.method() === "PUT") { w.newPassword[who] = req.postDataJSON().password; return say(ok(sessionOf(w, who).user)); }
    const a = who && w.accounts[who], body = req.method() === "POST" && req.postData() ? req.postDataJSON() : {};
    if (w.idle.includes(who) && !/\.renewed$/.test(req.headers()["authorization"])) return say({ status: 401, body: { code: "PGRST303", message: "JWT expired" } });
    if (who && (!a || a.deleted)) return say(raise("NOT_MEMBER"));      // a deleted account's token still works for a while: jc_me() finds a user, but no membership
    if (name === "jc_me_get") return say(!who ? raise("NOT_SIGNED_IN") : !a.community ? raise("NOT_MEMBER") : ok(meOf(w, who)));
    if (name === "jc_join_v2") { a.community = body.p_community; return say(ok(meOf(w, who))); }
    if (name === "jc_display_name_set") { a.name = body.p_name; return say(ok(meOf(w, who))); }
    if (name === "jc_account_delete") {
      if (a.lastAdmin && body.p_confirm === "DELETE") return say(raise("LAST_ADMIN"));
      a.deleted = true; return say({ status: 204, body: null });
    }
    if (/^jc_push_(status|subscribe|unsubscribe|prefs_set_v2)$/.test(name) && w.pushOn) {
      const ep = w.push.endpoints;
      if (name === "jc_push_subscribe") ep[body.p_endpoint] = who;
      if (name === "jc_push_unsubscribe" && ep[body.p_endpoint] === who) delete ep[body.p_endpoint];
      const mine = Object.keys(ep).filter((e) => ep[e] === who).length;
      return say(ok(name === "jc_push_prefs_set_v2" ? { devices: mine, kinds: body.p_kinds }
        : { public_key: KEY1, this_device: ep[body.p_endpoint] === who, devices: mine, kinds: mine ? ["event_open"] : [] }));
    }
    return route.fallback();
  });
}
async function tab(context, w) {
  const page = await context.newPage();
  await use(page, w);
  return page;
}
async function use(page, w) { await serve(page, w); await answer(page, w); }

async function form(page, email, password = "correct-horse") {
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#go").click();
}
async function signInAs(page, email) {
  await page.goto("account/");
  await form(page, email);
  await atHome(page);
}
// the sign-in stored under this key runs out: the next page has to renew it
const expire = (page, key) => page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.expires_at = 1; localStorage.setItem(k, JSON.stringify(s)); }, key);
const place = (page, c) => expect(page.locator(".lk-place")).toHaveText(PLACES[c][0]);
async function atHome(page) { await expect(page).toHaveURL(/\/commons\/(\?community=\w+)?$/); await expect(page.locator("#hub")).toBeVisible(); }
// what a person does: My Home → Account → Add a community → signs in there
async function addSecond(page, email = JUB, c = "jubail") {
  await page.goto("home/?tab=account");
  await page.locator("#mcoAdd-" + c).click();
  await expect(page.locator(".mcotop .who b")).toHaveText(NAMES[c][0]);
  await form(page, email);
  await atHome(page);
  await place(page, c);
}
async function both(page, w) { await use(page, w); await signInAs(page, E2E); await addSecond(page); }

const stored = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
// community or "original" → the email signed in under it, for every sign-in kept in this browser
const signIns = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /-auth-token$/.test(k)).sort()
  .map((k) => [(/-mco-(.+)-auth-token$/.exec(k) || [0, "original"])[1], JSON.parse(localStorage.getItem(k)).user.email])));

module.exports = { KEY, E2E, JUB, RES, NEW, NAMES, PLACES, world, use, tab, form, signInAs, addSecond, both, stored, signIns, place, atHome, sessionOf, expire };
