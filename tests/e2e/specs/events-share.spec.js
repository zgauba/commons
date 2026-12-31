// WSH — an organizer's "Share to WhatsApp" on the event page (email rule 8: community-wide news goes by WhatsApp,
// never email). Contract: docs/plans/WSH-contract.md.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, EVENTS_ON, MEMBER } = require("./stub");
const { eventsBackend, adminBackend, signIn, LIVE_ID, LIVE, PAST_ID, PINS_ID } = require("./backends");

const GROUP = "https://chat.whatsapp.com/AbCdEfGhIjKlMnOp1234";
// the event's date as the page writes it, in each language (the stub event starts 2 Dec, Dubai time)
const dateIn = (lang) => new Date(LIVE.starts_at).toLocaleDateString(lang === "ar" ? "ar-AE-u-nu-latn" : "en-GB",
  { day: "numeric", month: "short", timeZone: "Asia/Dubai" });

// what would be copied is recorded, and WhatsApp links never navigate (no request may leave the stubs)
async function noLeaving(page) {
  await page.addInitScript(() => {
    window.__copied = [];
    try { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } } }); } catch (e) {}
    window.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[target="_blank"]'); if (a) e.preventDefault(); }, true);
  });
}

// opts: scopes (organizer roles), me (jc_me_get answer), event (fields over LIVE), links (config links)
async function openEvent(page, opts = {}) {
  const eb = eventsBackend();
  const ab = adminBackend({ scopes: opts.scopes || [] });
  const rpc = Object.assign({}, ab.rpc, eb.rpc, {
    jc_config_get: () => ok(Object.assign({}, EVENTS_ON, { links: opts.links || {} })),
  });
  if (opts.me) rpc.jc_me_get = (a, c) => (c.signedIn ? ok(opts.me) : raise("NOT_SIGNED_IN"));
  if (opts.event) rpc.jc_event_get = (a) => (a.p_event === LIVE_ID
    ? ok({ event: Object.assign({}, LIVE, opts.event), mine: null, stats: null, entries: [] }) : eb.rpc.jc_event_get(a));
  await noLeaving(page);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("events/?id=" + (opts.id || LIVE_ID));
  await expect(page.locator("h1").first()).toBeVisible();
}

const ROLES = [
  ["an organizer (events scope)", { scopes: ["events"] }],
  ["a community admin", { scopes: ["community"] }],
  ["an admin of this event", { me: Object.assign({}, MEMBER, { admin_events: [LIVE_ID] }) }],
];
for (const [who, opts] of ROLES) test(`row 1: ${who} sees Share beside Admin; it opens Share to WhatsApp with the message`, async ({ page }) => {
  await openEvent(page, opts);
  const share = page.locator(".evtitle #evShare");
  await expect(share).toHaveText("Share");
  await expect(page.locator(".evtitle > *").nth(2)).toHaveAttribute("id", "evAdmin");   // Share, then Admin
  await share.click();
  const win = page.locator("dialog#shareWin");
  await expect(win).toBeVisible();
  await expect(win.locator(".sheethead h2")).toHaveText("Share to WhatsApp");
  await expect(win).toHaveAttribute("aria-label", "Share to WhatsApp");
  await expect(win.locator("#evWaText")).toContainText("National Day Gathering");
});

const STATES = [
  ["sign-ups open", { signups_open: true }, "mine", "Sign-ups are open on Commons: ", "التسجيل مفتوح على كومنز: "],
  ["coming soon", { signups_open: false, coming_soon: true }, "map", "Coming soon on Commons: ", "قريبًا على كومنز: "],
  ["sign-ups closed", { signups_open: false }, "map", "Details on Commons: ", "التفاصيل على كومنز: "],
];
for (const [state, event, t, en, ar] of STATES) test(`row 2: ${state} → English, a blank line, then Arabic, with the event link`, async ({ page }) => {
  await openEvent(page, { scopes: ["events"], event });
  const u = page.url().replace(/\/commons\/.*$/, "/commons/events/") + "?id=" + LIVE_ID + "&tab=" + t;
  await page.locator("#evShare").click();
  const text = await page.locator("#evWaText").evaluate((n) => n.textContent);
  expect(text).toBe("National Day Gathering · " + dateIn("en") + "\n" + en + u + "\n\n" +
                    "اليوم الوطني · " + dateIn("ar") + "\n" + ar + u);
});

test("row 2: no Arabic title → the English title in the Arabic part too", async ({ page }) => {
  await openEvent(page, { scopes: ["events"], event: { title_ar: null } });
  await page.locator("#evShare").click();
  const text = await page.locator("#evWaText").evaluate((n) => n.textContent);
  expect(text.split("\n\n")[1].startsWith("National Day Gathering · " + dateIn("ar") + "\n")).toBe(true);
});

test("code review L: an organizer-typed title with markup is shown as text, never run", async ({ page }) => {
  const evil = '<img src=x onerror="window.__xss=1">';
  await openEvent(page, { scopes: ["events"], event: { title_en: evil, title_ar: null } });
  await page.locator("#evShare").click();
  await expect(page.locator("#evWaText")).toContainText(evil);
  await expect(page.locator("#shareWin img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test("row 3: Send on WhatsApp opens wa.me with the message, in a new tab, noopener noreferrer", async ({ page }) => {
  await openEvent(page, { scopes: ["events"] });
  await page.locator("#evShare").click();
  const text = await page.locator("#evWaText").evaluate((n) => n.textContent);
  const any = page.locator("#evWaAny");
  await expect(any).toHaveText("Send on WhatsApp");
  await expect(any).toHaveAttribute("href", "https://wa.me/?text=" + encodeURIComponent(text));
  await expect(any).toHaveAttribute("target", "_blank");
  await expect(any).toHaveAttribute("rel", "noopener noreferrer");
});

test("row 3b: a group invite link → Tell the Community Group first: copies the message, opens the group", async ({ page }) => {
  await openEvent(page, { scopes: ["events"], links: { whatsapp: GROUP } });
  await page.locator("#evShare").click();
  const text = await page.locator("#evWaText").evaluate((n) => n.textContent);
  const g = page.locator("#evWaGroup");
  await expect(page.locator("#shareWin .acts > a").first()).toHaveAttribute("id", "evWaGroup");
  await expect(g).toHaveText("Tell the Community Group");
  await expect(g).toHaveAttribute("href", GROUP);
  await expect(g).toHaveAttribute("target", "_blank");
  await expect(g).toHaveAttribute("rel", "noopener noreferrer");
  await g.click();
  await expect(page.locator("#evWaSaid")).toHaveText("Message copied. Paste it into the group.");
  expect(await page.evaluate(() => window.__copied)).toEqual([text]);
});

for (const [what, links] of [["a wa.me number", { whatsapp: "https://wa.me/971501234567" }], ["no link", {}]]) {
  test(`row 3b: ${what} → no group button, Send on WhatsApp stays`, async ({ page }) => {
    await openEvent(page, { scopes: ["events"], links });
    await page.locator("#evShare").click();
    await expect(page.locator("#evWaGroup")).toHaveCount(0);
    await expect(page.locator("#evWaAny")).toBeVisible();
  });
}

test("row 4: a resident sees no Share (nor Admin)", async ({ page }) => {
  await openEvent(page, {});
  await expect(page.locator("h1")).toHaveText("National Day Gathering");
  await expect(page.locator("#evShare")).toHaveCount(0);
  await expect(page.locator("#evAdmin")).toHaveCount(0);
});

test("row 4: an organizer sees no Share on an ended event (Admin stays)", async ({ page }) => {
  await openEvent(page, { scopes: ["events"], event: { ended: true } });
  await expect(page.locator("#evAdmin")).toBeVisible();
  await expect(page.locator("#evShare")).toHaveCount(0);
});

test("row 4: an organizer sees no Share on an archived event", async ({ page }) => {
  await openEvent(page, { scopes: ["events"], id: PAST_ID });
  await expect(page.locator("h1")).toHaveText("Halloween 2026");
  await expect(page.locator("#evShare")).toHaveCount(0);
});

test("row 5: a shared link opened signed out goes to sign in with the event as next; the allow-list keeps it", async ({ page }) => {
  await stubBackend(page, { rpc: eventsBackend().rpc });
  await page.goto("events/?id=" + LIVE_ID + "&tab=mine");
  const next = "../events/?id=" + LIVE_ID + "&tab=mine";
  await expect(page).toHaveURL(new RegExp("/commons/account/\\?next=" + encodeURIComponent(next).replace(/[.?]/g, "\\$&") + "$"));
  expect(await page.evaluate((n) => jcSafeNext(n), next)).toBe(next);
  expect(await page.evaluate((n) => jcSafeNext(n), "../events/?id=" + LIVE_ID + "&tab=map")).toBe("../events/?id=" + LIVE_ID + "&tab=map");
});

test("row 5: a shared link opened by a signed-in non-member goes to join with the event as next", async ({ page }) => {
  const st = { member: true };
  await stubBackend(page, { rpc: Object.assign({}, eventsBackend().rpc, {
    jc_me_get: (a, c) => (!c.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(MEMBER) : raise("NOT_MEMBER")) }) });
  await signIn(page);
  st.member = false;
  await page.goto("events/?id=" + LIVE_ID + "&tab=map");
  const next = "../events/?id=" + LIVE_ID + "&tab=map";
  await expect(page).toHaveURL(new RegExp("/commons/account/\\?view=join&next=" + encodeURIComponent(next).replace(/[.?]/g, "\\$&") + "$"));
});

test("row 8: Map Labels still opens titled Map Labels with Close", async ({ page }) => {
  await openEvent(page, { scopes: ["events"], id: PINS_ID });   // the event with pin labels (looks-pins)
  await page.locator("#labelsBtn").click();
  const win = page.locator("dialog#labels");
  await expect(win.locator(".sheethead h2")).toHaveText("Map Labels");
  await expect(win).toHaveAttribute("aria-label", "Map Labels");
  await expect(win.locator(".sheethead button")).toHaveText("Close");
});
