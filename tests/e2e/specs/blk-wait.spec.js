// BLK (docs/plans/BLK-contract.md): what a page shows while the sign-in check, then its first content, is slow or fails.
// One loop over every page that starts with a sign-in check. The page's clock is stopped (Playwright's clock) and moved
// by hand, so "half a second" and "10 seconds" are exact and nothing here waits for real.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("fs");
const path = require("path");
const { CORS, stubBackend, ok, raise, session, CONFIG, MEMBER } = require("./stub");
const { eventsBackend, adminBackend, petsBackend, courtsBackend, communityBackend, petId, LIVE_ID } = require("./backends");
const { marketBackend } = require("./market-backend");
const { metricsRpc } = require("./metrics-backend");

// ready: something only the opened page shows. next: where a signed-out visitor's sign-in sends them back.
const PAGES = [
  { name: "Commons home", dir: "", ready: "#hub:not([hidden])" },
  { name: "My Home", dir: "home/", ready: '#view [role="tabpanel"]', next: "../home/" },
  { name: "Account", dir: "account/", ready: "#signOut" },
  { name: "Events", dir: "events/", ready: "#view h1", next: "../events/" },
  { name: "Courts", dir: "bookings/", ready: "#view h1", next: "../bookings/" },
  { name: "Pets", dir: "pets/", ready: "#view h1", next: "../pets/" },
  { name: "Cats", dir: "cats/", ready: "#view h1", next: "../cats/" },
  { name: "Marketplace and Borrow", dir: "marketplace/", ready: "#view h1", next: "../marketplace/" },
  { name: "The Community", dir: "community/", ready: "#view h1", next: "../community/" },
  { name: "Organizer Tools", dir: "admin/", ready: "#view h1", next: "../admin/" },
  { name: "Platform Metrics", dir: "admin/metrics/", ready: "#view h1", next: "../admin/metrics/" },
];
const T = {
  en: { loading: "Loading…", slow: "This is taking longer than usual.", retry: "Try Again",
        fail: "Commons couldn't be reached. You're still signed in." },
  ar: { loading: "جارٍ التحميل…", slow: "يستغرق هذا وقتاً أطول من المعتاد.", retry: "حاول مجدداً",
        fail: "تعذّر الوصول إلى كومنز. ما زال تسجيل دخولك قائماً." },
};
const ON = Object.fromEntries(["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"].map((k) => [k, { enabled: true }]));
const KEY = "sb-qrpxfssdeeuzmsmlbtbu-auth-token";
const failed = (status) => ({ status, body: { message: "upstream request failed" } });

/* net.renew / net.me: "ok" | a server error, "500" to "504" | "offline" | "refused" | a Promise (held, then ok); net.config: a Promise or undefined */
async function open(page, { lang = "en", saved = "expired", net = {}, account = MEMBER.account } = {}) {
  net = Object.assign({ renew: "ok", me: "ok" }, net);
  const rpc = Object.assign({}, adminBackend({ scopes: ["community"], owner: true }).rpc, eventsBackend().rpc, courtsBackend().rpc,
    communityBackend().rpc, marketBackend().rpc, petsBackend().rpc, metricsRpc().rpc, {
      jc_config_get: async () => { await net.config; return ok(Object.assign({}, CONFIG, { modules: ON })); },
      jc_me_get: async (a, c) => {
        if (!c.signedIn) return raise("NOT_SIGNED_IN");
        if (/^5/.test(net.me)) return failed(+net.me);
        return ok(Object.assign({}, MEMBER, { account, admin_scopes: ["community"], admin_events: [], is_owner: true }));
      },
    });
  const { calls } = await stubBackend(page, { rpc });
  await page.route(/\/auth\/v1\/token\?grant_type=refresh_token/, async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const how = net.renew;
    if (how === "offline") return route.abort("internetdisconnected");
    if (typeof how !== "string") await how;
    const [status, body] = /^5/.test(how) ? [+how, failed(+how).body]
      : how === "refused" ? [400, { code: "refresh_token_not_found", error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" }]
      : [200, session("a@example.com")];
    return route.fulfill({ status, headers: Object.assign({ "content-type": "application/json" }, CORS), body: JSON.stringify(body) });
  });
  await page.route(/\/rest\/v1\/rpc\/jc_(me|config)_get/, (route) => (
    net.me === "offline" || (net.renew === "offline" && /config/.test(route.request().url())) ? route.abort("internetdisconnected") : route.fallback()));
  const s = session("a@example.com");
  if (saved === "expired") s.expires_at = Math.floor(Date.now() / 1000) - 60;
  await page.addInitScript(([key, value, l]) => {
    if (sessionStorage.getItem("blk_seeded")) return;      // once: a reload must find what the app left
    sessionStorage.setItem("blk_seeded", "1");
    localStorage.setItem("jc_lang", l);
    if (value) localStorage.setItem(key, value);
  }, [KEY, saved === "none" ? null : JSON.stringify(s), lang]);
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  return { net, calls };
}
function held() { let release; const p = new Promise((r) => { release = r; }); return Object.assign(p, { release }); }
const wait = (page) => page.locator("#wait");
const savedSignIn = (page) => page.evaluate((k) => localStorage.getItem(k) !== null, KEY);

/* the page has asked the held question, so its waiting clock is running */
async function expectWaits(page, p, lang) {
  const t = T[lang], other = lang === "en" ? "ar" : "en";
  await expect(wait(page)).toBeAttached();
  await page.clock.runFor(450);
  await expect(wait(page), p.name + " quiet for the first half second").toHaveText("");
  await page.clock.runFor(100);
  await expect(wait(page)).toHaveText(t.loading);
  await expect(wait(page)).toHaveAttribute("role", "status");
  await page.locator("#langBtn").click();
  await expect(wait(page), "the other language while waiting").toHaveText(T[other].loading);
  await expect(page.locator("#view > *"), "nothing else drawn by the language button").toHaveCount(0);
  await page.locator("#langBtn").click();
  const under = await page.evaluate(() => document.querySelector("#wait p").getBoundingClientRect().top -
    document.querySelector(".lockup").getBoundingClientRect().bottom);
  expect(under, "under the header, not touching it").toBeGreaterThanOrEqual(12);
  await page.clock.runFor(9300);
  await expect(wait(page), "just before 10 seconds").toHaveText(t.loading);
  await page.clock.runFor(200);
  await expect(wait(page).locator("p")).toHaveText(t.slow);
  await expect(wait(page).getByRole("button")).toHaveText(t.retry);
}
async function expectOpen(page, p) {
  await expect(page.locator(p.ready).first()).toBeVisible();
  await expect(wait(page)).toHaveCount(0);
}
/* the library retries with growing pauses for about 30 s: move the clock on until the message is there */
async function expectFail(page, t) {
  await expect.poll(async () => { await page.clock.runFor(2000); return (await wait(page).locator("p").allTextContents()).join(); },
    { intervals: [50], timeout: 20000 }).toBe(t.fail);
  await expect(wait(page).getByRole("button")).toHaveText(t.retry);
}
async function axe(page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0].target}`);
}

test("every page that checks who is signed in is in this spec's list and starts with the shared wait @nobrowser", () => {
  const root = path.join(__dirname, "../../../commons");
  const found = fs.readdirSync(root, { recursive: true }).map(String)
    .filter((f) => f.endsWith(".js") && !f.startsWith("assets" + path.sep) || f === path.join("assets", "landing.js"))
    .filter((f) => /\bjc(Page)?State\(/.test(fs.readFileSync(path.join(root, f), "utf8")));
  const dirOf = (f) => (f === path.join("assets", "landing.js") ? "" : path.dirname(f).split(path.sep).join("/") + "/");
  expect([...new Set(found.map(dirOf))].sort()).toEqual(PAGES.map((p) => p.dir).sort());
  for (const f of found) expect(fs.readFileSync(path.join(root, f), "utf8"), f).toMatch(/\bjcPageState\(/);
  // a bare check belongs only to Account (after signing in) and the Commons home (signed out: already drawn)
  const bare = found.filter((f) => /\bjcState\(/.test(fs.readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""))).map(dirOf);
  expect(bare.sort()).toEqual(["", "account/"]);
});

for (const lang of ["en", "ar"]) for (const p of PAGES) {
  test(`${p.name} (${lang}): Loading, then Try Again, while the sign-in check or the first content is held; never when quick`, async ({ page }) => {
    const check = held(), content = held();
    const { net } = await open(page, { lang, net: { renew: check } });
    await page.goto("./" + p.dir);
    await expectWaits(page, p, lang);
    check.release();                                          // the answer comes by itself: no tap
    await expectOpen(page, p);
    await expect(page).toHaveURL(new RegExp("/commons/" + p.dir + "$"));

    if (p.dir !== "account/") {                               // Account draws as soon as the check answers
      net.config = content;
      await page.reload();
      await expectWaits(page, p, lang);
      content.release();
      await expectOpen(page, p);
    }

    await page.reload();                                      // quick: ready before the clock moves at all
    await expectOpen(page, p);
    await page.clock.runFor(11000);
    await expect(wait(page)).toHaveCount(0);
  });

  test(`${p.name} (${lang}): can't reach Commons → still signed in, Try Again; never Sign In`, async ({ page }) => {
    const { net } = await open(page, { lang });
    for (const bad of [{ renew: "500" }, { renew: "504" }, { renew: "offline" }]) {
      Object.assign(net, { renew: "ok" }, bad);
      await page.goto("./" + p.dir);
      await expectFail(page, T[lang]);
      await expect(page).toHaveURL(new RegExp("/commons/" + p.dir + "$"));
      expect(await savedSignIn(page), JSON.stringify(bad) + " keeps the saved sign-in").toBe(true);
      if (p.dir === "") for (const s of ["#picker", "#hub", "#errbar"]) await expect(page.locator(s)).toBeHidden();
      if (p.dir === "account/") {
        const gap = await page.evaluate(() => document.querySelector("#view").getBoundingClientRect().top -
          document.querySelector("#wait .fyfail").getBoundingClientRect().bottom);
        await expect(page.locator("#email")).toBeVisible();
        expect(gap, "the message sits above the form, not touching it").toBeGreaterThanOrEqual(12);
        await expect(page.locator("#msg")).toBeHidden();     // said once
      } else if (p.dir) await expect(page.locator("#view")).toBeEmpty();
    }
    await page.locator("#langBtn").click();
    await expect(wait(page).locator("p")).toHaveText(T[lang === "en" ? "ar" : "en"].fail);
    if (p.dir === "") await expect(page.locator("#errbar")).toBeHidden();   // offline, so the config failed too: one message
    await page.locator("#langBtn").click();

    net.renew = "ok";
    await page.locator("#waitRetry").focus();
    await page.keyboard.press("Enter");
    await expectOpen(page, p);

    for (const me of ["500", "503", "504", "offline"]) {                    // the sign-in is good, the account read fails
      net.me = me;
      await page.goto("./" + p.dir);
      await expectFail(page, T[lang]);
      expect(await savedSignIn(page)).toBe(true);
    }
    await page.clock.resume();                                // axe waits on timers of its own
    expect(await axe(page)).toEqual([]);
  });
}

const DEEP = [
  { name: "a shared pet", url: "pets/?pet=" + petId(1), ready: "#view h1" },
  { name: "an event's list tab", url: "events/?id=" + LIVE_ID + "&tab=list", ready: '#tab-list[aria-selected="true"]' },
  { name: "My Home's App tab", url: "home/?tab=app", ready: "#appRows" },
];
for (const d of DEEP) {
  test(`Try Again opens what was asked for, address unchanged: ${d.name}`, async ({ page }) => {
    const { net } = await open(page, { net: { renew: "504" } });
    await page.goto(d.url);
    const asked = page.url();
    await expectFail(page, T.en);
    expect(page.url()).toBe(asked);
    net.renew = "ok";
    await page.getByRole("button", { name: "Try Again" }).click();
    await expect(page.locator(d.ready).first()).toBeVisible();
    await expect(wait(page)).toHaveCount(0);
    expect(page.url()).toBe(asked);
  });
}

test("Try Again on the first page of a visit still goes on to the member's own start page", async ({ page }) => {
  const shell = { v: 1, tabs: ["events", "commons"], start: "events", known: ["commons", "events"] };
  const { net } = await open(page, { net: { renew: "504" }, account: Object.assign({}, MEMBER.account, { prefs: { shell } }) });
  await page.goto("./");
  await expectFail(page, T.en);
  net.renew = "ok";
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page).toHaveURL(/\/commons\/events\/$/);
});

for (const p of PAGES) {
  test(`${p.name}: a sign-in the server refuses is signed out, as before`, async ({ page }) => {
    await open(page, { net: { renew: "refused" } });
    await page.goto("./" + p.dir);
    if (p.next) await page.waitForURL((u) => u.pathname.endsWith("/account/") && u.searchParams.get("next") === p.next);
    await expect(page.locator(p.dir ? "#email" : "#picker")).toBeVisible();
    await expect(wait(page)).toHaveCount(0);
    expect(await savedSignIn(page)).toBe(false);
    if (p.next) {
      await page.locator("#email").fill("a@example.com");
      await page.locator("#password").fill("correct-horse");
      await page.locator("#go").click();
      await expect(page).toHaveURL(new RegExp("/commons/" + p.dir + "$"));
      await expectOpen(page, p);
    }
  });
}

test("a signed-out visitor sees the Commons home at once, with no Loading", async ({ page }) => {
  const config = held();
  await open(page, { saved: "none", net: { config } });
  await page.goto("./");
  await expect(page.locator("#picker")).toBeVisible();        // the config is still held
  await page.clock.runFor(11000);
  await expect(wait(page)).toHaveCount(0);
  config.release();
});

test("signed out in another tab while Commons can't be reached: no longer says still signed in", async ({ page }) => {
  await open(page, { net: { renew: "504" } });
  await page.goto("./events/");
  await expectFail(page, T.en);
  await page.evaluate((k) => {                                // what the library does in the other tab
    localStorage.removeItem(k);
    new BroadcastChannel(k).postMessage({ event: "SIGNED_OUT", session: null });
  }, KEY);
  await page.waitForURL(/\/account\//);
  await expect(page.locator("#email")).toBeVisible();
  await expect(wait(page)).toHaveCount(0);
});

test("Account: the message stays above Sign In only, and signing in from there clears it", async ({ page }) => {
  await open(page, { net: { renew: "504" }, account: Object.assign({}, MEMBER.account, { name_needed: true }) });
  await page.goto("./account/");
  await expectFail(page, T.en);
  await page.locator("#toForgot").click();
  await expect(wait(page)).toHaveCount(0);

  await page.reload();
  await expectFail(page, T.en);
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page.locator("#dname")).toBeVisible();
  await expect(wait(page)).toHaveCount(0);
});
