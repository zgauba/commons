// WP-b — the Notifications section on My Home → App, Turn On / Off, kinds, re-sync and Sign Out
// (docs/plans/WP-b-contract.md rows 1–5). The browser's push APIs are faked (push-backend.js fakePush); the real
// worker stays blocked, so nothing here proves delivery (that is the device check, row 10).
const { test, expect } = require("@playwright/test");
const { stubBackend, MEMBER } = require("./stub");
const { signIn } = require("./backends");
const { pushBackend, fakePush, pushLog, KEY1, KEY2, P256, AUTH, EP1, EP2 } = require("./push-backend");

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
  await expect(page.locator("#pushSec p.help:not(#pushState)")).toHaveCount(0);
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushOn")).toHaveText("فعّل الإشعارات");
  await expect(page.locator("#pushSec p.help:not(#pushState)")).toHaveCount(0);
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
  expect(named(calls, "jc_push_prefs_set").map((c) => c.args)).toEqual([{ p_kinds: ["event_open", "event_changed", "event_starting"] }]);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(3);
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="false"]')).toHaveCount(0);
  await expect(page.locator("#pushSec p.help:not(#pushState)")).toHaveCount(0);
  await expect(page.locator("#pushDisclosure")).toHaveCount(0);
});

test("Turn On, first device, an Events organizer: organizer to-dos On too", async ({ page }) => {
  const { calls } = await setup(page, { me: Object.assign({}, MEMBER, { admin_scopes: ["events"] }) }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set").map((c) => c.args)).toEqual([{ p_kinds: ["event_open", "event_changed", "event_starting", "event_todo"] }]);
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
    expect(named(calls, "jc_push_prefs_set")).toHaveLength(0);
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
  expect(named(calls, "jc_push_prefs_set")).toHaveLength(0);
  expect(b.st.kinds).toEqual(["event_open"]);
});

test("Turn On with Events off: nothing to switch on, no save, no switches", async ({ page }) => {
  const { calls } = await setup(page, { events: false }, { standalone: true });
  await openApp(page);
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushMsg")).toHaveText("Turned on.");
  expect(named(calls, "jc_push_prefs_set")).toHaveLength(0);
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
  await expect(page.locator("#pushKinds button").first()).toBeEnabled();
  await expect(page.locator("#pushKinds button").first()).toBeFocused();
});

test("Turn On in Arabic: p_lang ar and the Arabic texts", async ({ page }) => {
  const { calls } = await setup(page, {}, { standalone: true });
  await openApp(page);
  await page.locator("#langBtn").click();
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushState")).toHaveText("مفعّلة على هذا الجهاز.");
  expect(named(calls, "jc_push_subscribe")[0].args.p_lang).toBe("ar");
  await expect(page.locator("#pushOff")).toHaveText("أوقفها على هذا الجهاز");
  await expect(page.locator("#pushKinds button").first()).toHaveText("مفعّل");
  await expect(page.locator("#pushMsg")).toHaveText("تم التفعيل.");
  await expect(page.locator("#pushSec p.help:not(#pushState)")).toHaveCount(0);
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
  await page.locator('#pushKinds button[data-kind="event_open"]').click();
  await expect(page.locator("#pushKinds button").first()).toBeDisabled();       // in flight
  release();
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toBeFocused();
  await page.locator('#pushKinds button[data-kind="event_starting"]').click();
  await expect(page.locator('#pushKinds button[data-kind="event_starting"]')).toHaveAttribute("aria-checked", "true");
  await page.locator('#pushKinds button[data-kind="event_open"]').click();
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toHaveAttribute("aria-checked", "false");
  expect(named(calls, "jc_push_prefs_set").map((c) => c.args.p_kinds)).toEqual([["event_open"], ["event_open", "event_starting"], ["event_starting"]]);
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
