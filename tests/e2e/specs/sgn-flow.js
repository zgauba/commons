// SGN (docs/plans/SGN-contract.md) — the sign-up path on the stubbed backend, shared by sgn-signup.spec.js and
// ahs-signup.spec.js: join code → Create Your Account (1) → Your Home (2) → Pin (3) → Stay in the loop (4).
// The server follows the real rules: jc_me_get says NOT_MEMBER until jc_join_v2 works; the home has no pin until
// jc_home_pin_set. Push is push-backend.js (key + this device's subscriptions) with the browser faked (fakePush).
const { expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER_NO_HOME, HOME_V12, HOME_V12_NO_PIN } = require("./stub");
const { pushBackend, fakePush } = require("./push-backend");

// back: pushBackend options + over (a spec's own RPC answers) + member (already a member, signed in) + home
//       + meExtra (() => fields laid over jc_me_get's answer) + auth (stubBackend's auth overrides)
// dev: fakePush options · lang: "ar" for Arabic
async function sgnBackend(page, back = {}, dev = {}, lang) {
  const b = pushBackend(back);
  // joined: the account's joined_at as jc_me_get returns it (set at join; an existing member's is left out)
  const st = { member: !!back.member, home: back.home || null, joined: null };
  const me = () => Object.assign({}, MEMBER_NO_HOME, { home: st.home },
    st.joined ? { account: Object.assign({}, MEMBER_NO_HOME.account, { joined_at: st.joined }) } : {}, back.meExtra ? back.meExtra() : {});
  b.rpc.jc_me_get = (a, c) => (!c.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(me()) : raise("NOT_MEMBER"));
  b.rpc.jc_join_v2 = () => { st.member = true; st.joined = new Date().toISOString(); return ok(me()); };
  b.rpc.jc_display_name_set = () => ok(me());
  b.rpc.jc_home_claim_v2 = (a) => { st.home = Object.assign({}, HOME_V12_NO_PIN, { number: a.p_number }); return ok(me()); };
  b.rpc.jc_home_pin_set = (a) => { st.home = Object.assign({}, st.home, { lat: a.p_lat, lng: a.p_lng, pin_set_at: "2026-12-19T10:00:00Z" }); return ok(me()); };
  b.rpc.jc_invite_accept_v2 = () => { st.home = HOME_V12; return ok({ status: "joined", me: me() }); };
  b.rpc.jc_my_history = () => raise("MODULE_OFF");
  Object.assign(b.rpc, back.over || {});
  await fakePush(page, dev);
  if (lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const stub = await stubBackend(page, { rpc: b.rpc, auth: back.auth });
  return { b, st, me, calls: stub.calls };
}

// the join code, then the Create Your Account form filled (box ticked unless told not to); not submitted
async function toAccountStep(page, next) {
  await page.goto("account/?view=join" + (next ? "&next=" + encodeURIComponent(next) : ""));
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText(/Create Your Account|أنشئ حسابك/);
  await page.locator("#email").fill("new@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
}
async function createAccount(page, next) {
  await toAccountStep(page, next);
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
}
async function claimHome(page) {
  await expect(page.locator("#cnsHome")).toBeVisible();
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("12");
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
}
// FRM-d row 10: the end of sign-up is the Commons home; a new member's See What's On card shows there at once
async function atCommonsHome(page, card = true) {
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#hub")).toBeVisible();
  if (card) await expect(page.locator('#fyList a.fy[data-frmd="events"]')).toBeVisible();
}
async function savePin(page) {
  await expect(page.locator("#savePin")).toBeVisible();
  await page.locator("#savePin").click();
}
// a new person all the way to the end of the pin (step 4 next, unless skipped)
async function signUpToPin(page, back, dev, lang) {
  const r = await sgnBackend(page, back, dev, lang);
  await createAccount(page);
  await claimHome(page);
  await savePin(page);
  return r;
}

module.exports = { sgnBackend, toAccountStep, createAccount, claimHome, savePin, signUpToPin, atCommonsHome };
