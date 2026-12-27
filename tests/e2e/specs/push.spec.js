// WP-b — the Notifications section on My Home → App, Turn On / Off, kinds, re-sync and Sign Out
// (docs/plans/WP-b-contract.md rows 1–5). The browser's push APIs are faked (push-backend.js fakePush); the real
// worker stays blocked, so nothing here proves delivery (that is the device check, row 10).
const { test, expect } = require("@playwright/test");
const { stubBackend, MEMBER, MEMBER_NO_HOME } = require("./stub");
const { signIn, courtsBackend, petsBackend, petId } = require("./backends");
const { pushBackend, fakePush, pushLog, KEY1, KEY2, P256, AUTH, EP1, EP2, ORDER, openGroups } = require("./push-backend");
const { marketBackend, mkId } = require("./market-backend");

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
  expect(await kindRows(page)).toEqual(["event_open", "event_changed", "event_starting"]);
  // first device, nothing chosen before → every kind this person may have is saved On (Zeeshan 2026-12-16)
  expect(named(calls, "jc_push_prefs_set_v2").map((c) => c.args)).toEqual([{ p_kinds: ["event_open", "event_changed", "event_starting"], p_known: ORDER }]);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(3);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="false"]')).toHaveCount(0);
  await expect(page.locator("#pushSec .panel > p.help:not(#pushState):not(#pushQuiet)")).toHaveCount(0);
  await expect(page.locator("#pushDisclosure")).toHaveCount(0);
});

test("Turn On, first device, an Events organizer: organizer to-dos On too", async ({ page }) => {
  const { calls } = await setup(page, { me: Object.assign({}, MEMBER, { admin_scopes: ["events"] }) }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set_v2").map((c) => c.args)).toEqual([{ p_kinds: ["event_open", "event_changed", "event_starting", "event_todo"], p_known: ORDER }]);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(4);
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

test("Turn On with Events off: nothing to switch on, no save, no switches", async ({ page }) => {
  const { calls } = await setup(page, { events: false }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set_v2")).toHaveLength(0);
  await expect(page.locator("#pushKinds")).toHaveCount(0);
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
  await expect.poll(() => kindRows(page)).toEqual(["event_open", "event_changed", "event_starting", "event_todo"]);
});
test("organizer to-dos: community admin sees it", async ({ page }) => {
  await setup(page, { endpoints: [EP1], me: Object.assign({}, MEMBER, { admin_scopes: ["community"] }) }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => kindRows(page)).toEqual(["event_open", "event_changed", "event_starting", "event_todo"]);
});
test("organizer to-dos: a Pets admin (not Events) doesn't see it", async ({ page }) => {
  await setup(page, { endpoints: [EP1], me: Object.assign({}, MEMBER, { admin_scopes: ["pets"] }) }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect.poll(() => kindRows(page)).toEqual(["event_open", "event_changed", "event_starting"]);
});

test("Events off: no kind switches", async ({ page }) => {
  await setup(page, { endpoints: [EP1], events: false }, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await openApp(page);
  await expect(page.locator("#pushState")).toHaveText("On for this device.");
  await expect(page.locator("#pushKinds")).toHaveCount(0);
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

// ---------- NTF-a rows 6 and 12 (docs/plans/NTF-a-contract.md): what is sent and when, word for word ----------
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
  ],
};
const ALL_MODULES = { modules: ["events", "bookings", "pets", "community", "marketplace", "borrow"], me: Object.assign({}, MEMBER, { admin_scopes: ["events"] }) };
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
    await expect(page.locator("#pushInfo .pushcount")).toHaveText(lang === "en" ? ["4 notifications", "2 notifications", "3 notifications", "1 notification", "2 notifications", "6 notifications"] : ["4 إشعارات", "إشعاران", "3 إشعارات", "إشعار واحد", "إشعاران", "6 إشعارات"]);
    await openGroups(page);
    expect(await listed(page, "#pushInfo")).toEqual(SAYS[lang]);
    await expect(page.locator("#pushInfo .sw, #pushKinds")).toHaveCount(0);              // only to read
    await inOrder(page, ["#pushOn", "#pushQuiet", "#pushInfo"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await page.locator("#pushOn").click();
    await expect(page.locator("#pushKinds button[data-kind]")).toHaveCount(18);
    await expect(page.locator("#pushTog-events")).toBeFocused();
    await expect(page.locator('.pushtog[aria-expanded="true"]')).toHaveCount(6);         // still open after Turn On
    await expect(page.locator("#pushKinds .pushcount")).toHaveText(Array(6).fill(lang === "en" ? "All on" : "كلها مفعّلة"));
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
    await expect(page.locator("#mkFacts")).toContainText("Lent");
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
    await expect(page.locator("#mkFacts")).toContainText(lang === "en" ? "Not available" : "غير متاح");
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
