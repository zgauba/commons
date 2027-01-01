// WP-b — the Notifications section on My Home → App, Turn On / Off, kinds, re-sync and Sign Out
// (docs/plans/WP-b-contract.md rows 1–5). The browser's push APIs are faked (push-backend.js fakePush); the real
// worker stays blocked, so nothing here proves delivery (that is the device check, row 10).
const { test, expect } = require("@playwright/test");
const { stubBackend, MEMBER, MEMBER_NO_HOME } = require("./stub");
const { signIn, adminBackend, courtsBackend, petsBackend, petId, eventsBackend, LIVE_ID } = require("./backends");
const { pushBackend, fakePush, pushLog, KEY1, KEY2, P256, AUTH, EP1, EP2, ORDER, openGroups, MARK, marked, openedRpc } = require("./push-backend");
const { marketBackend, mkId } = require("./market-backend");
const mco = require("./mco-backend");
const { settle } = require("./settle");

const keyBytes = (b64) => Array.from(Buffer.from(b64, "base64url"));

async function setup(page, back = {}, dev = {}) {
  const b = pushBackend(back);
  await fakePush(page, dev);
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  return { b, calls: stub.calls };
}
async function openApp(page) {
  await page.goto("home/?tab=app#notifications");
  await expect(page.locator("#pushSec")).toBeVisible();
}
const named = (calls, n) => calls.filter((c) => c.name === n);
const kindRows = (page) => page.locator("#pushKinds li[data-kind]").evaluateAll((ls) => ls.map((l) => l.dataset.kind));

// ---------- row 1: the four states, in order; nothing asked or registered on load ----------
test("(a) iPhone Safari not from the Home Screen: add to Home Screen first + the install steps; no Turn On", async ({ page }) => {
  await setup(page);
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("On iPhone, add Commons to your Home Screen first, then open it from there and come back here.");
  await expect(page.locator("#pushSec .helplist > li")).toHaveCount(3);            // AHS: 1. / 2. / 3. (ahs-install.spec.js)
  await expect(page.locator("#pushSec .helplist > li").first()).toContainText("Add to Home Screen");
  await expect(page.locator("#pushOn")).toHaveCount(0);
  // its own screen, under its name (MHA)
  expect(await page.locator("#view > h1 ~ #pushSec").count()).toBe(1);
  await expect(page.locator("#shellSec")).toHaveCount(0);
  const log = await pushLog(page);
  expect([log.perm, log.reg.length]).toEqual([0, 0]);
});

test("(b) a browser without push: can't show notifications; no Turn On", async ({ page }) => {
  await setup(page, {}, { standalone: true, noApis: true });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("This browser can't show notifications. Open commons.ae in Safari or Chrome.");
  await expect(page.locator("#pushOn")).toHaveCount(0);
});

test("(c) permission denied: blocked + where to turn them on; no Turn On, nothing asked", async ({ page }) => {
  await setup(page, {}, { standalone: true, perm: "denied" });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("Notifications are blocked for Commons. Turn them on in your phone's Settings → Notifications → Commons.");
  await expect(page.locator("#pushOn")).toHaveCount(0);
  const log = await pushLog(page);
  expect([log.perm, log.reg.length]).toEqual([0, 0]);
});

test("(c) permission denied on Android / desktop: blocked + this browser's site settings; no Turn On, nothing asked", async ({ page }) => {
  await setup(page, {}, { perm: "denied", ua: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36" });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("Notifications are blocked for Commons. Turn them on in this browser's site settings for commons.ae.");
  await expect(page.locator("#pushOn")).toHaveCount(0);
  const log = await pushLog(page);
  expect([log.perm, log.reg.length]).toEqual([0, 0]);
});

test("(d) Turn On with no paragraph under it (EN + AR; Zeeshan 2026-12-16); no prompt, no worker on load", async ({ page }) => {
  const { calls } = await setup(page, {}, { standalone: true });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("Off on this device.");
  await expect(page.locator("#pushOn")).toHaveText("Turn On Notifications");
  await expect(page.locator("#pushDisclosure")).toHaveCount(0);
  await expect(page.locator("#pushSec .panel > p.help:not(#pushState):not(#pushQuiet)")).toHaveCount(0);
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushOn")).toHaveText("فعّل الإشعارات");
  await expect(page.locator("#pushSec .panel > p.help:not(#pushState):not(#pushQuiet)")).toHaveCount(0);
  const log = await pushLog(page);
  expect([log.perm, log.reg.length]).toEqual([0, 0]);
  expect(named(calls, "jc_push_subscribe")).toHaveLength(0);         // no subscription here: re-sync sends nothing
});

test("no public key yet: notifications are coming soon, no Turn On, no disclosure", async ({ page }) => {
  await setup(page, { key: null }, { standalone: true });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("Notifications are coming soon.");
  await expect(page.locator("#pushOn")).toHaveCount(0);
  await expect(page.locator("#pushDisclosure")).toHaveCount(0);
  await expect(page.locator("#pushInfo, #pushQuiet")).toHaveCount(0);           // nothing is sent yet, so nothing is listed
  const log = await pushLog(page);
  expect([log.perm, log.reg.length]).toEqual([0, 0]);
});

// ---------- row 2: Turn On ----------
test("Turn On: permission → worker (updateViaCache none) → subscribe (visible, the key) → jc_push_subscribe; first device: every kind On", async ({ page }) => {
  const { calls } = await setup(page, {}, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  const log = await pushLog(page);
  expect(log.seq).toEqual(["perm", "register", "subscribe"]);
  expect(log.reg).toHaveLength(1);
  expect(log.reg[0].url).toMatch(/(^|\/)\.\.\/sw\.js$|\/sw\.js$/);
  expect(log.reg[0].opts).toEqual({ updateViaCache: "none" });
  expect(log.sub).toEqual([{ userVisibleOnly: true, key: keyBytes(KEY1) }]);
  expect(named(calls, "jc_push_subscribe").map((c) => c.args)).toEqual([{ p_endpoint: EP2, p_p256dh: P256, p_auth: AUTH, p_lang: "en" }]);
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  await expect(page.locator("#pushOff")).toHaveText("Turn Off on This Device");
  expect(await kindRows(page)).toEqual(["event_open", "event_changed", "event_starting", "home_member"]);
  // first device, nothing chosen before → every kind this person may have is saved On (Zeeshan 2026-12-16)
  expect(named(calls, "jc_push_prefs_set_v2").map((c) => c.args)).toEqual([{ p_kinds: ["event_open", "event_changed", "event_starting", "home_member"], p_known: ORDER }]);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(4);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="false"]')).toHaveCount(0);
  await expect(page.locator("#pushSec .panel > p.help:not(#pushState):not(#pushQuiet)")).toHaveCount(0);
  await expect(page.locator("#pushDisclosure")).toHaveCount(0);
});

test("Turn On, first device, an Events organizer: organizer to-dos On too", async ({ page }) => {
  const { calls } = await setup(page, { me: Object.assign({}, MEMBER, { admin_scopes: ["events"] }) }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set_v2").map((c) => c.args)).toEqual([{ p_kinds: ["event_open", "event_changed", "event_starting", "event_todo", "home_member"], p_known: ORDER }]);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(5);
});

for (const [name, back] of [
  ["kinds chosen before (none on another device)", { kinds: ["event_open"] }],
  ["another device already on (its kinds all off)", { endpoints: [EP1], kinds: [] }],
]) {
  test("Turn On keeps the person's choice when " + name + ": nothing switched on for them", async ({ page }) => {
    const { calls } = await setup(page, back, { standalone: true });
    await openApp(page);
    await page.locator("#pushOn").click();
    await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
    expect(named(calls, "jc_push_prefs_set_v2")).toHaveLength(0);
    await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount((back.kinds || []).length);
  });
}

test("Turn On keeps a choice made on another phone after this page loaded (review M1)", async ({ page }) => {
  const { b, calls } = await setup(page, {}, { standalone: true });
  await openApp(page);
  // the page loaded with no devices; meanwhile another phone turned on and chose one kind
  b.st.endpoints.push(EP1); b.st.kinds = ["event_open"];
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set_v2")).toHaveLength(0);
  expect(b.st.kinds).toEqual(["event_open"]);
});

test("Turn On with every section off: only Your Home to switch on (NTF-c)", async ({ page }) => {
  const { calls } = await setup(page, { events: false }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set_v2").map((c) => c.args)).toEqual([{ p_kinds: ["home_member"], p_known: ORDER }]);
  expect(await kindRows(page)).toEqual(["home_member"]);
});

test("Turn On, first device, saving the kinds fails: on for this device, says so, the switches stay off and usable", async ({ page }) => {
  await setup(page, { prefsFail: true }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  await expect(page.locator("#pushMsg")).toHaveText("Turned on, but couldn't switch these on. Turn on the ones you want.");
  await expect(page.locator("#pushMsg")).toHaveClass(/\berr\b/);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(0);
  await expect(page.locator("#pushKinds .sw").first()).toBeEnabled();
  await expect(page.locator("#pushTog-events")).toBeFocused();
});

test("Turn On in Arabic: p_lang ar and the Arabic texts", async ({ page }) => {
  const { calls } = await setup(page, {}, { standalone: true });
  await openApp(page);
  await page.locator("#langBtn").click();
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushState")).toHaveText("مفعّلة على هذا الجهاز.");
  expect(named(calls, "jc_push_subscribe")[0].args.p_lang).toBe("ar");
  await expect(page.locator("#pushOff")).toHaveText("أوقفها على هذا الجهاز");
  await expect(page.locator("#pushKinds .sw").first()).toHaveText("مفعّل");
  await expect(page.locator("#pushMsg")).toHaveText("تم التفعيل.");
  await expect(page.locator("#pushSec .panel > p.help:not(#pushState):not(#pushQuiet)")).toHaveCount(0);
});

test("permission refused at the prompt: the blocked message, no worker, no RPC", async ({ page }) => {
  const { calls } = await setup(page, {}, { standalone: true, answer: "denied" });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushState")).toContainText("Notifications are blocked for Commons.");
  const log = await pushLog(page);
  expect(log.reg).toHaveLength(0);
  expect(named(calls, "jc_push_subscribe")).toHaveLength(0);
});

test("RATE_LIMITED on Turn On: try again in a little while; the section doesn't claim it is on", async ({ page }) => {
  await setup(page, { rate: true }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Too many tries. Try again in a little while.");
  await expect(page.locator("#pushState")).toHaveText("Off on this device.");
  await expect(page.locator("#pushOn")).toBeEnabled();
});

// ---------- row 3: kinds ----------
test("kinds save at once with exactly the kinds on, disabled while saving, Saved shown", async ({ page }) => {
  let release;
  const hold = new Promise((r) => { release = r; });
  const { calls } = await setup(page, { endpoints: [EP1], holdPrefs: hold }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  await openGroups(page);
  await page.locator('#pushKinds button[data-kind="event_open"]').click();
  await expect(page.locator("#pushKinds .sw").first()).toBeDisabled();          // in flight
  release();
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toBeFocused();
  await page.locator('#pushKinds button[data-kind="event_starting"]').click();
  await expect(page.locator('#pushKinds button[data-kind="event_starting"]')).toHaveAttribute("aria-checked", "true");
  await page.locator('#pushKinds button[data-kind="event_open"]').click();
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toHaveAttribute("aria-checked", "false");
  expect(named(calls, "jc_push_prefs_set_v2").map((c) => c.args.p_kinds)).toEqual([["event_open"], ["event_open", "event_starting"], ["event_starting"]]);
});

test("organizer to-dos: shown to an Events admin and a community admin, not to a resident", async ({ page }) => {
  await setup(page, { endpoints: [EP1], me: Object.assign({}, MEMBER, { admin_scopes: ["events"] }) }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => kindRows(page)).toEqual(["event_open", "event_changed", "event_starting", "event_todo", "home_member"]);
});
test("organizer to-dos: community admin sees it", async ({ page }) => {
  await setup(page, { endpoints: [EP1], me: Object.assign({}, MEMBER, { admin_scopes: ["community"] }) }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => kindRows(page)).toEqual(["event_open", "event_changed", "event_starting", "event_todo", "home_member", "admin_pin", "admin_left", "admin_moderation", "admin_full"]);   // Events only: no listings, no "Reports spiking"
});
test("organizer to-dos: a Pets admin (not Events) doesn't see it", async ({ page }) => {
  await setup(page, { endpoints: [EP1], me: Object.assign({}, MEMBER, { admin_scopes: ["pets"] }) }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => kindRows(page)).toEqual(["event_open", "event_changed", "event_starting", "home_member"]);
});

test("Events off: no Events switches", async ({ page }) => {
  await setup(page, { endpoints: [EP1], events: false }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  expect(await kindRows(page)).toEqual(["home_member"]);
});

test("a failed kind save shows the error and leaves the switch as it was", async ({ page }) => {
  await setup(page, { endpoints: [EP1], prefsFail: true }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await openGroups(page);
  await page.locator('#pushKinds button[data-kind="event_changed"]').click();
  await expect(page.locator("#pushMsg")).toHaveClass(/err/);
  await expect(page.locator('#pushKinds button[data-kind="event_changed"]')).toHaveAttribute("aria-checked", "false");
  await expect(page.locator('#pushKinds button[data-kind="event_changed"]')).toBeEnabled();
});

test("toggling a kind keeps an unsaved bottom-bar draft", async ({ page }) => {
  await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  const screen = async (row) => { await page.locator("#jcBackBtn").click(); await page.locator(row).click(); };
  await screen("#appBar");
  const sw = page.locator('#shellSec li[data-dest="events"] [data-act="toggle"]');
  const before = await sw.getAttribute("aria-checked");
  await sw.click();
  await expect(page.locator("#shellSec")).toHaveAttribute("data-no-autoreload", "");
  await screen("#appPush");
  await openGroups(page);
  await page.locator('#pushKinds button[data-kind="event_open"]').click();
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  await screen("#appBar");
  await expect(page.locator('#shellSec li[data-dest="events"] [data-act="toggle"]')).toHaveAttribute("aria-checked", String(before !== "true"));
  await expect(page.locator("#shellSec")).toHaveAttribute("data-no-autoreload", "");
});

// ---------- row 4: re-sync and Turn Off ----------
test("re-sync on every My Home load (Home tab and Account tab), even when the server lost the row; Arabic after a reload", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await page.goto("home/");
  await expect.poll(() => named(calls, "jc_push_subscribe").length).toBe(1);
  expect(named(calls, "jc_push_subscribe")[0].args).toEqual({ p_endpoint: EP1, p_p256dh: P256, p_auth: AUTH, p_lang: "en" });
  await openApp(page);
  await expect.poll(() => named(calls, "jc_push_subscribe").length).toBe(2);
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushState")).toHaveText("مفعّلة على هذا الجهاز.");
  expect(named(calls, "jc_push_subscribe")).toHaveLength(2);           // a language switch is not a new visit
  await page.reload();
  await expect.poll(() => named(calls, "jc_push_subscribe").length).toBe(3);
  expect(named(calls, "jc_push_subscribe")[2].args.p_lang).toBe("ar");
  const log = await pushLog(page);
  expect([log.perm, log.reg.length, log.sub.length]).toEqual([0, 0, 0]);   // no prompt, no new worker, no new subscription
});

test("re-sync with a subscription made under another key: re-made with the current key first", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY2 } });
  await openApp(page);
  await expect.poll(() => named(calls, "jc_push_subscribe").length).toBe(1);
  expect(named(calls, "jc_push_subscribe")[0].args.p_endpoint).toBe(EP2);
  const log = await pushLog(page);
  expect(log.unsub).toBe(1);
  expect(log.sub).toEqual([{ userVisibleOnly: true, key: keyBytes(KEY1) }]);
  expect(log.reg).toHaveLength(0);
});

test("a RATE_LIMITED re-sync is silent", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1], rate: true }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => named(calls, "jc_push_subscribe").length).toBe(1);
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  await expect(page.locator("#pushMsg")).toHaveText("");
  await expect(page.locator("#msg")).toHaveText("");
});

test("Turn Off on This Device: server row, then the browser's subscription and the worker; Turn On is back", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await page.locator("#pushOff").click();
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(page.locator("#pushMsg")).toHaveText("Turned off on this device.");
  expect(named(calls, "jc_push_unsubscribe").map((c) => c.args)).toEqual([{ p_endpoint: EP1 }]);
  const log = await pushLog(page);
  expect([log.unsub, log.unreg]).toEqual([1, 1]);
  await expect(page.locator("#pushKinds")).toHaveCount(0);           // no device left on the account
});

test("a failed Turn Off says so (not 'turn on'), keeps it on and puts focus back on the button", async ({ page }) => {
  await setup(page, { endpoints: [EP1], unsubFail: true }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await page.locator("#pushOff").click();
  await expect(page.locator("#pushMsg")).toHaveText("Couldn't turn off notifications on this device. Try again.");
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  await expect(page.locator("#pushOff")).toBeFocused();
  const log = await pushLog(page);
  expect([log.unsub, log.unreg]).toEqual([0, 0]);                  // nothing torn down when the server refused
});

test("RATE_LIMITED on Turn On puts focus back on Turn On", async ({ page }) => {
  await setup(page, { rate: true }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Too many tries. Try again in a little while.");
  await expect(page.locator("#pushOn")).toBeFocused();
});

// ---------- row 5: Sign Out ----------
const unsubCount = (page) => page.evaluate(() => Number(sessionStorage.getItem("__push_unsub") || 0));
function beforeLogout(calls) {
  const u = calls.findIndex((c) => c.name === "jc_push_unsubscribe"), l = calls.findIndex((c) => c.name === "logout");
  return u >= 0 && l > u;
}

test("Sign Out on My Home: this device is unsubscribed first, then signed out", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => named(calls, "jc_push_subscribe").length).toBe(1);   // re-sync done
  await page.locator("#jcBackBtn").click();
  await page.locator("#mh-account").click();                                  // APP: Sign Out stays on Account
  await page.locator("#signOut").click();
  await expect.poll(() => calls.some((c) => c.name === "logout")).toBe(true);
  expect(beforeLogout(calls)).toBe(true);
  expect(named(calls, "jc_push_unsubscribe").map((c) => c.args)).toEqual([{ p_endpoint: EP1 }]);
  await expect(page).toHaveURL(/\/commons\/$/);                     // read the count after Sign Out's navigation, not during it
  await page.waitForLoadState("load");
  expect(await unsubCount(page)).toBe(1);
});

test("Sign Out on the account page: unsubscribed first, then signed out", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await page.goto("account/");
  await expect(page.locator("#signOut")).toBeVisible();
  await page.locator("#signOut").click();
  await expect(page.locator("h1")).toHaveText("Sign In");
  expect(beforeLogout(calls)).toBe(true);
  expect(named(calls, "jc_push_unsubscribe").map((c) => c.args)).toEqual([{ p_endpoint: EP1 }]);
  expect(await unsubCount(page)).toBe(1);
});

test("Sign Out never waits on a server that doesn't answer: signed out within the 3 s cap", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1], hangUnsub: true }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await page.goto("account/");
  await page.locator("#signOut").click();
  const t0 = Date.now();
  await expect(page.locator("h1")).toHaveText("Sign In", { timeout: 6000 });
  expect(Date.now() - t0).toBeLessThan(5000);
  expect(calls.some((c) => c.name === "logout")).toBe(true);
  expect(await unsubCount(page)).toBe(1);                             // the browser side still went
});

test("Sign Out with no subscription on this device: no push call", async ({ page }) => {
  const { calls } = await setup(page, {}, { standalone: true });
  await openApp(page);
  await page.locator("#jcBackBtn").click();
  await page.locator("#mh-account").click();
  await page.locator("#signOut").click();
  await expect.poll(() => calls.some((c) => c.name === "logout")).toBe(true);
  expect(named(calls, "jc_push_unsubscribe")).toHaveLength(0);
});

// ---------- MCO a10: with two communities signed in, this device's notifications belong to one ----------
const moves = (w) => w.sent.filter((r) => /^jc_push_(un)?subscribe$/.test(r.name || "")).map((r) => [r.name.replace("jc_push_", ""), r.who]);
async function twoCommunities(page, holder) {
  const w = mco.world({ pushOn: true });
  await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await mco.both(page, w);
  w.push.endpoints = holder ? { [EP1]: holder } : {};
  await page.goto("home/?tab=account");
  return w;
}
const goIn = async (page, c, path) => { await page.goto("home/?community=" + c + "&tab=" + path); await mco.place(page, c); };

for (const lang of ["en", "ar"]) test(`MCO a10: opening the other community never moves them, the screen says whose they are, a tap on Turn On moves them (${lang})`, async ({ page }) => {
  await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
  const w = mco.world({ pushOn: true }), i = lang === "ar" ? 1 : 0, names = (c) => mco.NAMES[c][i];
  await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await mco.use(page, w);
  await page.goto("account/"); await mco.form(page, mco.E2E); await mco.atHome(page);
  w.push.endpoints = { [EP1]: mco.E2E };
  await page.goto("home/?tab=account"); await page.locator("#mcoAdd-jubail").click();
  await mco.form(page, mco.JUB); await mco.atHome(page);
  await settle(page);
  const from = w.sent.length, said = page.locator("#pushState");
  const open = async (c) => { await page.goto("home/?community=" + c + "&tab=app#notifications"); await page.reload(); };
  await open("jubail");
  await expect(said).toHaveText({ en: `This device gets the notifications of ${names("e2e")}. Turn them on here and it gets the ones of ${names("jubail")} instead.`,
    ar: `تصل إلى هذا الجهاز إشعارات ${names("e2e")}. فعّلها هنا لتصله إشعارات ${names("jubail")} بدلاً منها.` }[lang]);
  for (const t of ["household", "account"]) await page.goto("home/?tab=" + t);
  await settle(page);
  w.sent.splice(0, from);
  expect(moves(w)).toEqual([]);
  expect(w.push.endpoints).toEqual({ [EP1]: mco.E2E });

  await open("jubail");
  await page.locator("#pushOn").click();
  await expect(said).toHaveText({ en: "On for this device.", ar: "مفعّلة على هذا الجهاز." }[lang]);
  expect(moves(w)).toEqual([["subscribe", mco.JUB]]);
  expect(w.push.endpoints).toEqual({ [EP1]: mco.JUB });
  w.sent.length = 0;
  await open("e2e");
  await expect(said).toContainText(names("jubail"));
  await settle(page);
  expect(moves(w)).toEqual([]);
});

test("MCO a10: signing out of the community that doesn't have them leaves them on; of the one that has them, ends them", async ({ page }) => {
  const w = await twoCommunities(page, mco.E2E);                       // this page: Jubail
  w.sent.length = 0;
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toBeVisible();
  expect(moves(w)).toEqual([]);
  expect(w.push.endpoints).toEqual({ [EP1]: mco.E2E });
  expect(await unsubCount(page)).toBe(0);

  await mco.form(page, mco.JUB);
  await mco.atHome(page);
  await goIn(page, "e2e", "account");
  await settle(page);
  w.sent.length = 0;
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toBeVisible();
  expect(moves(w)).toEqual([["unsubscribe", mco.E2E]]);
  expect(w.push.endpoints).toEqual({});
  expect(await unsubCount(page)).toBe(1);
});

for (const holder of [mco.E2E, mco.JUB]) test(`MCO a10: Sign Out of Both ends them, whichever community has them (${holder === mco.E2E ? "the other one" : "this one"})`, async ({ page }) => {
  const w = await twoCommunities(page, holder);
  await page.locator("#signOutAll").click();
  await expect(page.locator("#picker")).toBeVisible();
  expect(w.push.endpoints).toEqual({});
  expect(moves(w)).toContainEqual(["unsubscribe", holder]);
  expect(await unsubCount(page)).toBe(1);
});

for (const [name, act] of [
  ["deleting the account that has them", async (page) => { await page.locator("#delConfirm").fill("DELETE"); await page.locator("#delete").click(); }],
  ["signing out with the server out of reach, when it never said who has them", async (page, w) => { w.down = true; await page.locator("#signOut").click(); }],
]) test(`MCO a10: ${name} ends them on this device`, async ({ page }) => {
  const w = await twoCommunities(page, mco.JUB);                       // this page: Jubail
  await expect(page.locator("#signOut")).toBeVisible();
  await settle(page);
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem("jc_mco")); delete r.push; localStorage.setItem("jc_mco", JSON.stringify(r)); });
  await act(page, w);
  await expect(page.locator("#mcoLeft")).toBeVisible();
  expect(await unsubCount(page)).toBe(1);
  expect(await mco.signIns(page)).toEqual({ original: mco.E2E });
});

// ---------- WP-c: Send Me a Test (docs/plans/WP-c-contract.md row 12) ----------
test("Send Me a Test: shown only when on for this device; queues jc_push_test and says it's on its way", async ({ page }) => {
  const { calls } = await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect(page.locator("#pushTest")).toHaveText("Send Me a Test");
  await page.locator("#pushTest").click();
  await expect(page.locator("#pushMsg")).toHaveText("Test sent. It should arrive on your devices within a minute or two.");
  await expect(page.locator("#pushMsg")).toHaveClass(/\bok\b/);
  expect(named(calls, "jc_push_test")).toHaveLength(1);
  await expect(page.locator("#pushTest")).toBeFocused();
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
});

test("Send Me a Test: not offered when off on this device or before the key exists", async ({ page }) => {
  await setup(page, { endpoints: [EP2] }, { standalone: true, perm: "granted" });
  await openApp(page);
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(page.locator("#pushTest")).toHaveCount(0);
});

for (const [name, back, msg] of [
  ["RATE_LIMITED", { testRate: true }, "Too many tries. Try again in a little while."],
  ["NO_DEVICE", { testNoDevice: true }, "Turn on notifications on this device first."],
  ["any other failure", { testFail: true }, "Couldn't send a test. Try again."],
]) {
  test("Send Me a Test: " + name + " says so; the button is back and focused", async ({ page }) => {
    await setup(page, Object.assign({ endpoints: [EP1] }, back), { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
    await openApp(page);
    await page.locator("#pushTest").click();
    await expect(page.locator("#pushMsg")).toHaveText(msg);
    await expect(page.locator("#pushMsg")).toHaveClass(/\berr\b/);
    await expect(page.locator("#pushTest")).toBeEnabled();
    await expect(page.locator("#pushTest")).toBeFocused();
  });
}

test("Send Me a Test in Arabic", async ({ page }) => {
  await setup(page, { endpoints: [EP1] }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushTest")).toHaveText("أرسل لي إشعاراً تجريبياً");
  await page.locator("#pushTest").click();
  await expect(page.locator("#pushMsg")).toHaveText("أُرسل الإشعار التجريبي. سيصل إلى أجهزتك خلال دقيقة أو دقيقتين.");
});

// ---------- NTF-a rows 6 and 12, NTF-c row 10: what is sent and when, word for word ----------
const QUIET = { en: "Nothing is sent between 22:00 and 07:00. It waits until 07:00, unless it is out of date by then.",
  ar: "لا يُرسَل شيء بين 22:00 و07:00. ينتظر حتى 07:00، إلا إذا فات أوانه حينها." };
const SAYS = {
  en: [
    ["Sign-ups open for an event", "About 5 minutes after sign-ups open."],
    ["Your event's date or time changes", "About 10 minutes after the change, if your home is signed up."],
    ["Your event starts in about 2 hours", "About 2 hours before, if your home is signed up."],
    ["Organizer to-dos for Events", "About 10 minutes after something needs an organizer."],
    ["Your booking is cancelled", "Within a few minutes, when an organizer cancels it or closes the court. Not when your household cancels."],
    ["Your booking starts in about 1 hour", "About 1 hour before. No reminder if you booked less than 90 minutes ahead, or if it starts from 23:00 up to and including 07:00."],
    ["A pet is missing", "About 5 minutes after a neighbour marks their pet missing. At most once a day for each pet, and two pets a day from one home."],
    ["Someone saw your pet", "About 5 minutes after a neighbour sends a sighting."],
    ["A missing pet is found", "About 5 minutes after, if you were alerted in the last 7 days."],
    ["Parcel for your home", "About a minute after a neighbour says they have your parcel."],
    ["Is it still available?", "Every 15 days after you post it or last answered. Without an answer, it is hidden 7 days later."],
    ["Your listing ended", "When its 90 days are up."],
    ["Someone wants to borrow your item", "About 5 minutes after they ask. Requests that come close together arrive as one. If someone withdraws and asks again within 24 hours, you are told once."],
    ["Your request was accepted", "About 5 minutes after the lender accepts."],
    ["Your request wasn't accepted", "About 5 minutes after the lender says no or lends it to someone else. If nobody answers in 3 days, the request ends without a notification."],
    ["Return it tomorrow", "At about 09:00 the day before the return date, if the date was set before then."],
    ["It's overdue", "At about 09:00 the day after the return date, once."],
    ["Still lending this?", "Every 6 months. Without an answer, the item is hidden 14 days later."],
    ["Someone joined your home", "About 5 minutes after they join."],
    ["New cat report", "About 5 minutes after a neighbour reports a cat. At most one an hour: later reports arrive together."],
    ["Vet due", "At about 09:00, a week before a date in the vet log and again on the day. Coordinators: every cat. Volunteers: cats at the stations you are on."],
    ["Road incident", "About 5 minutes after someone logs one from the last 48 hours. At most one an hour."],
    ["Problem flagged on a visit", "About 5 minutes after someone flags a problem on a feeding visit. At most one an hour."],
    ["A home's pin needs checking", "About 5 minutes after a pin is flagged. Not again for the same home until its notice is resolved. At most one an hour."],
    ["Someone left a home", "About 5 minutes after. Not again for the same home until its notice is resolved. At most one an hour."],
    ["Reports spiking", "About 5 minutes after the 5th report about listings within an hour. At most once in 24 hours."],
    ["Unusual Pets moderation", "The morning after 10 or more pets are removed or restored, or 20 or more sightings are hidden or shown again, in 24 hours. Not again until its notice is resolved."],
    ["Someone asks to join a full home", "About 5 minutes after someone accepts an invite to a home that already has 4 people. At most one every 6 hours: later requests arrive together."],
  ],
  ar: [
    ["فتح التسجيل في فعالية", "بعد فتح التسجيل بنحو 5 دقائق."],
    ["تغيّر تاريخ فعاليتك أو وقتها", "بعد التغيير بنحو 10 دقائق، إن كان منزلك مسجّلاً."],
    ["فعاليتك تبدأ بعد ساعتين تقريباً", "قبل البداية بساعتين تقريباً، إن كان منزلك مسجّلاً."],
    ["مهام المنظّمين للفعاليات", "بعد نحو 10 دقائق من ظهور أمر يحتاج إلى منظّم."],
    ["إلغاء حجزك", "خلال دقائق قليلة، عندما يلغيه أحد المنظّمين أو يغلق الملعب. ولا يُرسَل عندما يلغي أهل منزلك الحجز."],
    ["حجزك يبدأ بعد ساعة تقريباً", "قبل البداية بساعة تقريباً. لا تذكير إذا حجزت قبل الموعد بأقل من 90 دقيقة، أو إذا كان الموعد يبدأ من 23:00 حتى 07:00 ضمناً."],
    ["حيوان أليف مفقود", "بعد نحو 5 دقائق من إعلان أحد الجيران فقدان حيوانه. مرة واحدة في اليوم على الأكثر لكل حيوان، وحيوانان في اليوم من المنزل الواحد."],
    ["أحدهم رأى حيوانك", "بعد نحو 5 دقائق من إرسال أحد الجيران مشاهدة."],
    ["العثور على حيوان مفقود", "بعد العثور عليه بنحو 5 دقائق، إن وصلك تنبيه عنه خلال آخر 7 أيام."],
    ["طرد لمنزلك", "بعد نحو دقيقة من إبلاغ أحد الجيران أن طردك لديه."],
    ["هل ما زال متاحاً؟", "كل 15 يوماً بعد نشره أو بعد آخر رد منك. وإن لم ترد، يُخفى بعد 7 أيام."],
    ["انتهى إعلانك", "عند انتهاء مدته البالغة 90 يوماً."],
    ["أحدهم يريد استعارة غرضك", "بعد الطلب بنحو 5 دقائق. والطلبات المتقاربة تصل في إشعار واحد. وسحب الطلب ثم تكراره خلال 24 ساعة لا يرسل إشعاراً ثانياً."],
    ["قُبل طلبك", "بعد موافقة المُعير بنحو 5 دقائق."],
    ["لم يُقبل طلبك", "بعد نحو 5 دقائق من رفض المُعير أو إعارته لشخص آخر. وإن لم يرد أحد خلال 3 أيام، ينتهي الطلب دون إشعار."],
    ["أعِده غداً", "نحو الساعة 09:00 في اليوم السابق لموعد الإعادة، إن حُدد الموعد قبل ذلك."],
    ["تأخرت الإعادة", "نحو الساعة 09:00 في اليوم التالي لموعد الإعادة، مرة واحدة."],
    ["هل ما زلت تعيره؟", "كل 6 أشهر. وإن لم ترد، يُخفى الغرض بعد 14 يوماً."],
    ["انضم شخص إلى منزلك", "بعد انضمامه بنحو 5 دقائق."],
    ["بلاغ جديد عن قطة", "بعد نحو 5 دقائق من إرسال أحد الجيران بلاغاً عن قطة. إشعار واحد في الساعة على الأكثر، والبلاغات اللاحقة تصل معاً."],
    ["موعد بيطري", "نحو الساعة 09:00، قبل أسبوع من الموعد المسجّل في السجل البيطري، ومرة أخرى في اليوم نفسه. للمنسّقين: كل القطط. للمتطوعين: قطط المحطات المسندة إليك."],
    ["حادث طريق", "بعد نحو 5 دقائق من تسجيل حادث وقع خلال آخر 48 ساعة. إشعار واحد في الساعة على الأكثر."],
    ["مشكلة في زيارة إطعام", "بعد نحو 5 دقائق من الإبلاغ عن مشكلة في زيارة إطعام. إشعار واحد في الساعة على الأكثر."],
    ["دبوس منزل يحتاج إلى تحقق", "بعد نحو 5 دقائق من ظهور تنبيه على دبوس. ولا يتكرر للمنزل نفسه حتى يُغلق تنبيهه. إشعار واحد في الساعة على الأكثر."],
    ["غادر شخص أحد المنازل", "بعد المغادرة بنحو 5 دقائق. ولا يتكرر للمنزل نفسه حتى يُغلق تنبيهه. إشعار واحد في الساعة على الأكثر."],
    ["بلاغات كثيرة", "بعد نحو 5 دقائق من البلاغ الخامس عن إعلانات خلال ساعة. مرة واحدة كل 24 ساعة على الأكثر."],
    ["إشراف غير معتاد على الحيوانات الأليفة", "في الصباح التالي لإزالة أو استعادة 10 حيوانات أو أكثر، أو إخفاء أو إظهار 20 مشاهدة أو أكثر، خلال 24 ساعة. ولا يتكرر حتى يُغلق تنبيهه."],
    ["طلب انضمام إلى منزل مكتمل", "بعد نحو 5 دقائق من قبول شخص دعوة إلى منزل فيه 4 أفراد. إشعار واحد كل 6 ساعات على الأكثر، والطلبات اللاحقة تصل معاً."],
  ],
};
const ALL_MODULES = { modules: ["events", "bookings", "pets", "community", "marketplace", "borrow", "cats"], me: Object.assign({}, MEMBER, { admin_scopes: ["community"] }) };
const listed = (page, box) => page.locator(box + " li[data-kind]:visible").evaluateAll((ls) => ls.map((l) => [l.querySelector(".pushname").textContent, l.querySelector(".pushwhen").textContent]));
// the order on the screen: each selector is there and starts below the one before it
async function inOrder(page, sels) {
  let y = -Infinity;                       // above the screen when scrolled
  for (const s of sels) {
    const b = await page.locator(s).first().boundingBox();
    expect(b && b.y, s).toBeGreaterThan(y);
    y = b.y;
  }
}

for (const lang of ["en", "ar"]) {
  test(`every kind says when it is sent, under the night rule, before and after Turn On (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await setup(page, ALL_MODULES, { standalone: true });
    await openApp(page);
    if (lang === "ar") await page.locator("#langBtn").click();
    await expect(page.locator("#pushQuiet")).toHaveText(QUIET[lang]);
    await expect(page.locator("#pushInfo .pushcount")).toHaveText(lang === "en" ? ["4 notifications", "2 notifications", "3 notifications", "1 notification", "2 notifications", "6 notifications", "1 notification", "4 notifications", "5 notifications"] : ["4 إشعارات", "إشعاران", "3 إشعارات", "إشعار واحد", "إشعاران", "6 إشعارات", "إشعار واحد", "4 إشعارات", "5 إشعارات"]);
    await openGroups(page);
    expect(await listed(page, "#pushInfo")).toEqual(SAYS[lang]);
    await expect(page.locator("#pushInfo .sw, #pushKinds")).toHaveCount(0);              // only to read
    await inOrder(page, ["#pushOn", "#pushQuiet", "#pushInfo"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await page.locator("#pushOn").click();
    await expect(page.locator("#pushKinds button[data-kind]")).toHaveCount(28);
    await expect(page.locator("#pushTog-events")).toBeFocused();
    await expect(page.locator('.pushtog[aria-expanded="true"]')).toHaveCount(9);         // still open after Turn On
    await expect(page.locator("#pushKinds .pushcount")).toHaveText(Array(9).fill(lang === "en" ? "All on" : "كلها مفعّلة"));
    await expect(page.locator("#pushInfo")).toHaveCount(0);
    await expect(page.locator("#pushQuiet")).toHaveText(QUIET[lang]);
    expect(await listed(page, "#pushKinds")).toEqual(SAYS[lang]);
    await inOrder(page, ["#pushState", "#pushQuiet", "#pushKinds", "#pushOff"]);
    // a screen reader hears the name and, as its description, the line
    for (const [i, [name, line]] of SAYS[lang].entries()) {
      const sw = page.locator("#pushKinds button[data-kind]").nth(i);
      await expect(sw).toHaveAccessibleName(name);
      await expect(sw).toHaveAccessibleDescription(line);
    }
  });
}

for (const [name, dev] of [
  ["iPhone Safari", {}],
  ["a browser without push", { standalone: true, noApis: true }],
  ["blocked", { standalone: true, perm: "denied" }],
]) {
  test(`the list can be read, under the way to turn it on: ${name}`, async ({ page }) => {
    await setup(page, ALL_MODULES, dev);
    await openApp(page);
    await expect(page.locator("#pushQuiet")).toHaveText(QUIET.en);
    await openGroups(page);
    expect(await listed(page, "#pushInfo")).toEqual(SAYS.en);
    await expect(page.locator("#pushInfo .sw, #pushKinds, #pushOn")).toHaveCount(0);
    await inOrder(page, ["#pushState", "#pushQuiet", "#pushInfo"]);
  });
}

test("the addresses a booking or pet notification opens: Bookings, My Bookings with the cancelled one, and that pet", async ({ page }) => {
  const courts = courtsBackend().rpc, pets = petsBackend().rpc;
  const cancelled = { id: "33333333-cccc-4ccc-8ccc-000000000001", facility_id: "x", facility: "Court 1", facility_ar: null, starts_at: "2099-01-17T13:00:00Z",
    ends_at: "2099-01-17T14:00:00Z", status: "cancelled", is_private: false, cancel_reason: "PLACE_RETIRED" };
  await stubBackend(page, { rpc: Object.assign({}, pets, courts, { jc_my_bookings: () => ({ status: 200, body: [cancelled] }),
    jc_config_get: pushBackend(ALL_MODULES).rpc.jc_config_get }) });
  await signIn(page);
  await page.goto("bookings/");
  await expect(page.locator("#bkCourts")).toContainText("Court 1");
  await page.goto("bookings/?tab=mine");
  await expect(page.locator('#bkMine li[data-bk="' + cancelled.id + '"]')).toContainText("Cancelled");
  await page.goto("pets/?pet=" + petId(2));
  await expect(page.locator("#view")).toContainText("Luna");
  await expect(page.locator("#view")).not.toContainText("Ginger");                       // that pet, not the list
  await expect(page).toHaveURL(new RegExp("pet=" + petId(2)));
});

// NTF-b row 6 (docs/plans/NTF-b-contract.md): the address each of the eight carries opens that listing or item, signed in
test("the address a Marketplace or Borrow notification opens: that one listing or item, not the list", async ({ page }) => {
  const item = (n, o) => Object.assign({ id: mkId(n), kind: "borrow", category: "tools_garden", title: "Item " + n, price: null, created_at: "2026-12-01T06:00:00Z",
    home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" }, contact: "+971501234567" }, o);
  const listings = [item(1, { kind: "sale", price: 40, title: "Oak table", mine: true, checkin_due: true }),
    item(2, { kind: "sale", price: 40, title: "Old sofa", mine: true, state: "expired" }),
    item(3, { title: "Cordless drill", mine: true }), item(4, { title: "Camping tent" })];
  const mk = marketBackend({ borrow: true, listings });
  await stubBackend(page, { rpc: Object.assign({}, mk.rpc, { jc_config_get: pushBackend(ALL_MODULES).rpc.jc_config_get }) });
  await signIn(page);
  for (const l of listings) {
    await page.goto("marketplace/?listing=" + l.id);
    await expect(page.locator("#view h1")).toContainText(l.title);
    for (const other of listings) if (other !== l) await expect(page.locator("#view")).not.toContainText(other.title);
    await expect(page).toHaveURL(new RegExp("listing=" + l.id));
  }
});

// "Return it tomorrow" and "It's overdue" are sent to whoever has the item, on the board or not (s82 M64 to M68 for the database)
for (const [name, o, me] of [["the lender hasn't answered Still lending this?", { lending_lapsed: true }, MEMBER], ["the lender paused it", { paused: true }, MEMBER],
  ["the borrower has left their home", {}, MEMBER_NO_HOME]]) {
  test(`a return reminder opens the borrowed item when ${name}`, async ({ page }) => {
    const l = Object.assign({ id: mkId(5), kind: "borrow", category: "tools_garden", title: "Pressure washer", price: null, created_at: "2026-12-01T06:00:00Z", photos: ["market/x.jpg"], loan: { id: mkId(6) },
      home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" }, contact: "+971501234567",
      my_request: { id: mkId(6), state: "active", requested_at: "2026-12-02T06:00:00Z", return_by: "2026-12-28" } }, o);
    const mk = marketBackend({ borrow: true, me, listings: [l] });
    await stubBackend(page, { rpc: Object.assign({}, mk.rpc, { jc_config_get: pushBackend(ALL_MODULES).rpc.jc_config_get }) });
    await signIn(page);
    await page.goto("marketplace/?listing=" + l.id);
    await expect(page.locator("#view h1")).toContainText("Pressure washer");
    await expect(page.locator("#mkBOut")).toContainText("You're borrowing this.");
    await expect(page.locator("#mkBOut")).toContainText("Return it to");
    await expect(page.locator(".ptwho .chip")).toHaveText("Lent");
    await expect(page.locator("#mkReport, #mkBAsk, #mkWa")).toHaveCount(0);        // each would be refused
    await expect(page.locator("#view button img, #view [data-view]")).toHaveCount(0);
  });
}

for (const lang of ["en", "ar"]) for (const state of ["declined", "lent_elsewhere"]) {
  test(`an answer opens an item that has left the board, and offers nothing that would be refused: ${state} (${lang})`, async ({ page }) => {
    const l = { id: mkId(5), kind: "borrow", category: "tools_garden", title: "Pressure washer", price: null, created_at: "2026-12-01T06:00:00Z", paused: true,
      home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" }, contact: "+971501234567", my_request: { id: mkId(6), state, requested_at: "2026-12-02T06:00:00Z" } };
    const mk = marketBackend({ borrow: true, me: MEMBER, listings: [l] });
    await stubBackend(page, { rpc: Object.assign({}, mk.rpc, { jc_config_get: pushBackend(ALL_MODULES).rpc.jc_config_get }) });
    await signIn(page);
    await page.goto("marketplace/?listing=" + l.id);
    await expect(page.locator("#view h1")).toContainText("Pressure washer");
    if (lang === "ar") await page.locator("#langBtn").click();
    await expect(page.locator("#mkBOff")).toHaveText(lang === "en" ? "It isn't available right now." : "هذا الغرض غير متاح حالياً.");
    await expect(page.locator(".ptwho .chip")).toHaveText(lang === "en" ? "Not available" : "غير متاح");
    await expect(page.locator(".ptwho .chip")).toHaveClass("chip");
    await expect(page.locator("#mkReport, #mkBAsk, #mkWa, #mkBDeclined, #mkBElsewhere")).toHaveCount(0);
    if (process.env.SHOT_DIR) await page.locator("#view").screenshot({ path: `${process.env.SHOT_DIR}/off-${state}-${lang}.png` });
  });
}

test("asked again after an answer, then the item left the board: the waiting request shows and can be withdrawn", async ({ page }) => {
  const l = { id: mkId(5), kind: "borrow", category: "tools_garden", title: "Pressure washer", price: null, created_at: "2026-12-01T06:00:00Z", paused: true, answered: true,
    home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" }, contact: "+971501234567", my_request: { id: mkId(6), state: "requested", requested_at: "2026-12-02T06:00:00Z" } };
  const mk = marketBackend({ borrow: true, me: MEMBER, listings: [l] });
  await stubBackend(page, { rpc: Object.assign({}, mk.rpc, { jc_config_get: pushBackend(ALL_MODULES).rpc.jc_config_get }) });
  await signIn(page);
  await page.goto("marketplace/?listing=" + l.id);
  await expect(page.locator("#mkBWithdraw")).toBeVisible();
  await expect(page.locator("#mkWa, #mkReport, #mkBAsk, #mkBOff")).toHaveCount(0);
  await page.locator("#mkBWithdraw").click();
  await expect(page.locator("#mkBOff")).toBeVisible();
});

// ---------- NTF-c row 8: where the eight lead ----------
const CAT = (n) => "dddddddd-0000-4000-8000-00000000000" + n, ST1 = "bbbbbbbb-0000-4000-8000-000000000001", AREA = "aaaaaaaa-0000-4000-8000-000000000001";
const DUE = [{ on: "2099-01-10", soon: true, overdue: false }], OLD = [{ on: "2020-01-10", soon: true, overdue: true }], LATER = [{ on: "2099-06-10", soon: false, overdue: false }];
const catRow = (n, name, extra) => Object.assign({ id: CAT(n), code: "C-00" + n, name, sex: "male", life_stage: "adult", coat: null, confirmed: true, story: null, status: "community",
  ear_tip: "present", sterilised: "yes", area: "Souk", area_id: AREA, station_id: ST1, photos: [], own_photos: [], status_log: [], merged_from: [], merged_into: null, tnvr: "none" }, extra);
const INCIDENT = { kind: "incident", id: "ffffffff-0000-4000-8000-0000000000e1", at: "2026-11-18T05:00:00Z", happened_at: "2026-11-18T05:00:00Z", logged_at: "2026-11-18T05:10:00Z",
  outcome: "injured", lat: 24.53, lng: 54.43, cat: null, description: "Grey tabby", note: null, by: "Vera", edited: false, mine: false, hidden: false, can_hide: false, can_edit: false };
const NOTICE = { id: 31, kind: "push_failed", created_at: "2026-12-16T07:25:00Z", home: null, detail: { kind: "admin_pin", error: "23514" } };
const LISTING = { id: mkId(1), kind: "sale", category: "tools_garden", title: "Oak table", price: 40, created_at: "2026-12-01T06:00:00Z",
  home: { village: "seef-al-jubail", type: "villa", building: null, number: "40" }, contact: "+971501234567" };
/* every section on, for someone with these roles; anyone can be refused exactly as the server refuses them */
async function tapSetup(page, scopes, cats) {
  const me = Object.assign({}, MEMBER, { admin_scopes: scopes }), coord = scopes.some((s) => ["cats", "community"].includes(s)), prog = coord || scopes.includes("cats_vol");
  const asked = [], base = pushBackend({ modules: ALL_MODULES.modules, me }).rpc, only = (ok1, body) => () => (ok1 ? { status: 200, body } : { status: 400, body: { message: "NOT_ADMIN" } });
  const rpc = Object.assign({}, eventsBackend().rpc, courtsBackend().rpc, petsBackend().rpc, marketBackend({ borrow: true, me, listings: [LISTING] }).rpc, adminBackend({ scopes, notices: [NOTICE] }).rpc, {
    jc_cat_places: only(true, { areas: [{ id: AREA, name: "Souk" }], stations: [] }), jc_cats_public: only(true, { cats: cats.map((c) => ({ id: c.id, code: c.code, name: c.name, status: c.status, photos: [] })) }),
    jc_cat_programme: only(prog, { can_edit: coord, areas: [{ id: AREA, name: "Souk", archived: false, stations: 1 }], stations: [], people: [] }),
    jc_cat_register: only(prog, { can_edit: coord, cats }), jc_stray_reports_mine: only(true, []), jc_cat_reports_list: only(prog, []),
    jc_cat_activity: (a) => { asked.push(a); return prog ? { status: 200, body: { items: [INCIDENT], more: false, can_edit: coord } } : { status: 400, body: { message: "NOT_ADMIN" } }; },
    jc_admin_homes_list: only(scopes.includes("community"), { pending: [{ invite_id: "inv-1", home_id: "h7", requester: "d•••@example.com", created_at: "2026-11-05T12:00:00Z" }],
      homes: [{ id: "h7", village: "ain-al-maha", type: "villa", building: null, number: "7", lat: 24.53, lng: 54.43, flags: {}, created_at: "2026-11-03T09:00:00Z", members: [] }] }),
  }, openedRpc, { jc_config_get: base.jc_config_get, jc_me_get: base.jc_me_get });
  const stub = await stubBackend(page, { rpc });
  return { calls: stub.calls, asked };
}
/* a tap on the phone: signed in, or signed out since (the sign-in screen comes first, then the same place). The link carries
   NTK's mark, which no address shows afterwards, the way back after sign-in included */
async function tap(page, address, signedIn) {
  if (signedIn) { await signIn(page); await page.goto(marked(address)); return; }
  await page.goto(marked(address));
  await expect(page).toHaveURL(/\/account\/\?next=/);
  expect(page.url()).not.toContain("jcn");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
}
const CATS3 = [catRow(1, "Caramel", { yours: true, vet_due: DUE }), catRow(2, "Mittens", { yours: true, vet_due: OLD }), catRow(3, "Shadow", { yours: false, vet_due: DUE }),
  catRow(4, "Biscuit", { yours: true, vet_due: LATER })];
const LEADS = {
  "an event": [[], "events/?id=" + LIVE_ID, (page) => expect(page.locator("#view h1")).toContainText("National Day Gathering")],
  "a booking": [[], "bookings/?tab=mine", async (page, { signedIn }) => {                 // signed out first: Bookings itself, with or without a mark
    await expect(page.locator(signedIn ? "#bkMineBox" : "#bkCourts")).toBeVisible(); }],
  "a pet": [[], "pets/?pet=" + petId(2), async (page) => {
    await expect(page.locator("#view")).toContainText("Luna"); await expect(page.locator("#view")).not.toContainText("Ginger"); }],
  "a listing": [[], "marketplace/?listing=" + mkId(1), (page) => expect(page.locator("#view h1")).toContainText("Oak table")],
  "someone joined your home": [[], "home/?tab=household", async (page) => {
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true"); await expect(page.locator("#view")).toContainText("Household"); }],
  "a new cat report, a volunteer": [["cats_vol"], "cats/?tab=reports", (page) => expect(page.locator("#caTab_reports")).toHaveAttribute("aria-selected", "true")],
  "a road incident": [["cats_vol"], "cats/?tab=log&kind=incident", async (page, { asked }) => {
    await expect(page.locator("#caTab_log")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#view")).toContainText("Grey tabby");
    expect(asked.map((a) => a.p_kind)).toEqual(["incident"]); }],
  "a problem flagged on a visit (CVP)": [["cats"], "cats/?tab=log&kind=problem", async (page, { asked }) => {
    await expect(page.locator("#caTab_log")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#caLk_problem")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => asked.map((a) => a.p_kind)).toEqual(["problem"]); }],
  "vet due, a coordinator": [["cats"], "cats/?tab=cats", async (page) => {
    await expect(page.locator("#caVetDueHead")).toHaveText("Vet Due");
    await expect(page.locator("#caVetDue [data-cat]")).toHaveText([/Mittens/, /Caramel/, /Shadow/]); }],
  "vet due, a volunteer with one cat due": [["cats_vol"], "cats/?cat=" + CAT(3), async (page) => {
    await expect(page.locator("#view h1")).toContainText("Shadow");
    await expect(page.locator("#caHealth")).toContainText("10 Jan 2099");
    await expect(page.locator("#caAlsoDue")).toHaveCount(0); }],
  "vet due, a volunteer with several": [["cats_vol"], "cats/?cat=" + CAT(1), async (page) => {
    await expect(page.locator("#caHealth")).toContainText("10 Jan 2099");
    await expect(page.locator("#caAlsoDue button")).toHaveText([/Mittens/]);              // not Shadow (another station), not Biscuit (June)
    await page.locator("#caAlsoDue button").click();
    await expect(page.locator("#view h1")).toContainText("Mittens");
    await expect(page.locator("#caHealth")).toContainText("Overdue since");
    await expect(page.locator("#caAlsoDue button")).toHaveText([/Caramel/]); }],
  "a pin, someone who left, or Pets moderation": [["community"], "admin/?open=health", (page) => expect(page.locator(".fblist li").first()).toContainText("A notification couldn't be queued")],
  "someone asks to join a full home (NTF-d)": [["community"], "admin/?open=households", async (page) => {
    await expect(page.locator("h1")).toHaveText("Households");
    await expect(page.locator("[data-invite]")).toContainText("Wants to join Villa 7");
    await expect(page.locator("[data-invite] button")).toHaveText(["Approve", "Decline"]); }],
  "reports spiking": [["community"], "marketplace/?tab=reports", (page) => expect(page.locator("#mktab-reports")).toHaveAttribute("aria-selected", "true")],
};
for (const [name, [scopes, address, there]] of Object.entries(LEADS)) for (const signedIn of [true, false]) {
  test(`NTF-c: the tap opens its screen${signedIn ? "" : ", after signing in first"}: ${name}`, async ({ page }) => {
    const x = await tapSetup(page, scopes, CATS3);
    await tap(page, address, signedIn);
    const sent = () => named(x.calls, "jc_push_opened").map((c) => [c.args, c.signedIn]), once = [[{ p_mark: MARK }, true]];
    if (!signedIn) expect(sent()).toEqual([]);                                             // not before the sign-in
    await there(page, { ...x, signedIn });
    await expect.poll(sent).toEqual(once);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("jc_opened"))).toBeNull();
    expect(page.url()).not.toContain("jcn");
    if (!signedIn) { await page.goto("home/"); await expect(page.locator("#tabbar")).toBeVisible(); await settle(page); expect(sent()).toEqual(once); }   // row 22: never again
  });
}
/* the role ended between the notification and the tap: the page a resident sees, nothing of the item, no error */
for (const address of ["cats/?tab=reports", "cats/?tab=log&kind=incident", "cats/?tab=log&kind=problem", "cats/?tab=cats", "cats/?cat=" + CAT(1), "admin/?open=health", "admin/?open=households", "marketplace/?tab=reports"]) {
  test(`NTF-c: the tap when the role has ended opens the ordinary page: ${address.replace(/=d.*/, "=…")}`, async ({ page }) => {
    const { calls } = await tapSetup(page, [], CATS3);
    await tap(page, address, true);
    if (address.startsWith("cats/")) { await expect(page.locator("#rpOpen")).toBeVisible(); await expect(page.locator("#caVetDue, #caHealth, #caTab_reports, #caTab_log")).toHaveCount(0); }
    else if (address.startsWith("marketplace/")) await expect(page.locator("#mkAll, .ptgrid").first()).toBeVisible();
    else await expect(page.locator("#code")).toBeVisible();                         // Organizer Tools as anyone without a role finds it
    await expect(page.locator("main")).not.toContainText("couldn't be queued");
    for (const n of ["jc_admin_notices_list", "jc_admin_homes_list", "jc_admin_market_queue", "jc_cat_activity"]) expect(named(calls, n), n).toHaveLength(0);
  });
}
/* code review L2: Organizer Tools still opens for someone who keeps another role, but App Health is a community admin's */
for (const open of ["health", "households"]) test(`NTF-c, NTF-d: the ${open} link for a former community admin who still runs Events: Organizer Tools' home only`, async ({ page }) => {
  const { calls } = await tapSetup(page, ["events"], CATS3);
  await tap(page, "admin/?open=" + open, true);
  await expect(page.locator("#evListBox")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("couldn't be queued");
  for (const n of ["jc_admin_notices_list", "jc_admin_report", "jc_admin_homes_list"]) expect(named(calls, n), n).toHaveLength(0);
});
