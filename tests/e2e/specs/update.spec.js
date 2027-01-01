// Auto-update (assets/update.js): a "deploy" mid-visit is simulated by changing the
// ETag a page script reports. Idle page → reloads itself; mid-form → banner, no reload.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { signIn } = require("./backends");
const { MARK, marked, openedRpc } = require("./push-backend");

/* deploy() switches the file's etag; polls() = how many update checks have asked for it so far. Tests wait for checks by
   count, never by a fixed sleep: on a slow runner the first check (the baseline) can come late, and a deploy before it
   would become the baseline and never be noticed. */
async function fakeDeploy(page, file) {
  let deployed = false, polls = 0;
  await page.route("**/" + file, (route) => {
    if (route.request().method() !== "HEAD") return route.continue();
    polls++;
    return route.fulfill({ status: 200, headers: { etag: deployed ? '"v2"' : '"v1"' }, body: "" });
  });
  const deploy = () => { deployed = true; };
  deploy.polls = () => polls;
  return deploy;
}
// the baseline check and one more (same version) have answered: a deploy from now on is a change
const settled = (deploy) => expect.poll(deploy.polls, { timeout: 10000 }).toBeGreaterThanOrEqual(2);

test("idle page reloads itself after a deploy", async ({ page }) => {
  await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
  await stubBackend(page);
  const deploy = await fakeDeploy(page, "assets/landing.js");
  await page.goto("./");
  await expect(page.locator("#brand")).toHaveText("Commons");
  let reloads = 0;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) reloads++; });
  await settled(deploy);                     // baseline fingerprint taken
  expect(reloads).toBe(0);                   // nothing changed yet → no reload
  const reloaded = page.waitForEvent("load", { timeout: 5000 });
  deploy();
  await reloaded;                            // waiting for the event, not peeking mid-navigation
  expect(reloads).toBeGreaterThanOrEqual(1);
});

test("mid-form: no reload, a tappable banner instead", async ({ page }) => {
  const csp = [];  // the update check must never be blocked by the page's own CSP
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
  await stubBackend(page);
  const deploy = await fakeDeploy(page, "account/account.js");
  await page.goto("account/");
  await page.locator("#email").fill("half-typed@exa");
  await page.evaluate(() => { window.__before = true; });
  await settled(deploy);
  deploy();
  await expect(page.locator("#jcUpdate")).toHaveText("A new version is ready. Tap to refresh.", { timeout: 5000 });
  expect(await page.evaluate(() => window.__before)).toBe(true);   // not reloaded
  await expect(page.locator("#email")).toHaveValue("half-typed@exa");
  expect(csp).toEqual([]);
});

test("a host hiccup (503 on a check) is NOT a deploy — no reload, no banner", async ({ page }) => {
  await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
  await stubBackend(page);
  let fail = false, polls = 0;
  await page.route("**/assets/landing.js", (route) => {
    if (route.request().method() !== "HEAD") return route.continue();
    polls++;
    return fail ? route.fulfill({ status: 503, body: "" })
                : route.fulfill({ status: 200, headers: { etag: '"v1"' }, body: "" });
  });
  await page.goto("./");
  let reloads = 0;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) reloads++; });
  const after = async (n) => { const from = polls; await expect.poll(() => polls - from, { timeout: 10000 }).toBeGreaterThanOrEqual(n); };
  await after(2);                    // baseline taken
  fail = true;                       // the host hiccups for a few polls…
  await after(3);
  fail = false;                      // …and recovers, same version
  await after(3);
  expect(reloads).toBe(0);
  await expect(page.locator("#jcUpdate")).toHaveCount(0);
});

test("a prefilled display name doesn't block the idle reload", async ({ page }) => {
  const { MEMBER } = require("./stub");
  await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
  const me = JSON.parse(JSON.stringify(MEMBER)); me.account.display_name = "Omar";
  const { ok, raise } = require("./stub");
  await stubBackend(page, { rpc: { jc_me_get: (a, c) => c.signedIn ? ok(me) : raise("NOT_SIGNED_IN") } });
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com"); await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  const deploy = await fakeDeploy(page, "home/home.js");
  await page.goto("home/?tab=account");
  await expect(page.locator("#dname")).toHaveValue("Omar");
  await page.locator(".who").click();          // focus off any input
  await settled(deploy);
  const reloaded = page.waitForEvent("load", { timeout: 5000 });
  deploy();
  await reloaded;
});

// NTAP: sw.js asks the open page to go to a tapped notification's page (assets/update.js, "jc-open")
test.describe("a notification tapped while the page is open", () => {
  // the message as the worker sends it; resolves to whether the page answered
  // age = how long after the tap it arrives, in ms (the page's clock is held for that moment, so the limit is exact)
  const tap = (page, url, age = 0) => page.evaluate(([u, late]) => new Promise((done) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => done(true);
    const at = Date.now(), clock = Date.now;
    Date.now = () => at + late;
    navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "jc-open", url: u, at }, ports: [ch.port2] }));
    Date.now = clock;
    const end = new MessageChannel();          // a second channel's round trip comes after any answer
    end.port1.onmessage = () => setTimeout(() => done(false), 0);
    end.port2.postMessage(1);
  }), [url, age]);
  const mark = (page) => page.evaluate(() => { window.__before = true; });
  const same = (page) => page.evaluate(() => window.__before === true);

  test("goes to the page, and Back returns", async ({ page }) => {
    await stubBackend(page);
    await page.goto("account/");
    const from = page.url(), to = new URL("../help/", from).href;
    await tap(page, to).catch(() => {});                             // the page may be gone before the answer is read
    await page.waitForURL(to);
    await page.goBack();
    await expect(page).toHaveURL(from);
  });

  test("refuses another site and anything that isn't a link to a page", async ({ page }) => {
    await stubBackend(page);
    await page.goto("account/");
    const from = page.url();
    await mark(page);
    for (const bad of ["https://evil.example/x", "//evil.example/x", "javascript:document.title='x'", "data:text/html,hi", "http://[", null, 5]) {
      expect(await tap(page, bad), String(bad)).toBe(false);
    }
    expect(await same(page)).toBe(true);
    expect(page.url()).toBe(from);
  });

  for (const link of ["a plain link", "a link with a mark"]) test(`already there, ${link}: loads again, so it isn't showing old news, and adds no step to Back`, async ({ page }) => {
    await stubBackend(page);
    await page.goto("help/");
    await mark(page);
    const n = await page.evaluate(() => history.length), here = page.url();
    const loaded = page.waitForEvent("load");
    await tap(page, link === "a plain link" ? here : marked(here)).catch(() => {});
    await loaded;
    expect(await same(page)).toBe(false);
    expect(page.url()).toBe(here);
    expect(await page.evaluate(() => history.length)).toBe(n);
  });

  for (const [lang, text] of [["en", "Tap to open your notification. Anything unsaved here will be lost."], ["ar", "اضغط لفتح إشعارك. سيضيع أي شيء لم تحفظه هنا."]]) {
    test(`half-typed form (${lang}): stays, with a banner that opens the newest one`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
      const { calls } = await stubBackend(page, { rpc: openedRpc });
      const opened = () => calls.filter((c) => c.name === "jc_push_opened").map((c) => c.args.p_mark);
      await signIn(page);
      await page.goto("home/?tab=account");
      await page.locator("#dname").fill("Half typ");
      const root = new URL("../", page.url()).href;
      await mark(page);
      expect(await tap(page, marked(root + "events/?id=1", "older"))).toBe(true);      // answered: the worker must not move the page itself
      expect(await tap(page, marked(root + "bookings/"))).toBe(true);
      await expect(page.locator("#jcOpen")).toHaveCount(1);
      await expect(page.locator("#jcOpen")).toHaveText(text);
      expect(await same(page)).toBe(true);
      await expect(page.locator("#dname")).toHaveValue("Half typ");
      expect(opened()).toEqual([]);                                    // NTK: not opened until the banner is tapped
      await page.locator("#jcOpen").click();
      await page.waitForURL(root + "bookings/");
      await expect.poll(opened).toEqual([MARK]);                       // and only the one that was opened
    });
  }

  for (const [what, html] of [["the pin map or an open organizer form", "<div data-no-autoreload></div>"], ["an open dropdown", "<select autofocus><option>1</option></select>"]]) {
    test(`${what}: stays, with the banner`, async ({ page }) => {
      await stubBackend(page);
      await page.goto("help/");
      await page.evaluate((h) => { document.body.insertAdjacentHTML("beforeend", h); const s = document.querySelector("select[autofocus]"); if (s) s.focus(); }, html);
      await mark(page);
      expect(await tap(page, new URL("../account/", page.url()).href)).toBe(true);
      await expect(page.locator("#jcOpen")).toBeVisible();
      expect(await same(page)).toBe(true);
    });
  }

  test("a message that arrives more than 30 seconds after the tap moves nobody", async ({ page }) => {
    await stubBackend(page);
    await page.goto("account/");
    const from = page.url(), to = new URL("../help/", from).href;
    await mark(page);
    expect(await tap(page, to, 30001)).toBe(false);
    expect(await same(page)).toBe(true);
    expect(page.url()).toBe(from);
    await tap(page, to, 30000).catch(() => {});
    await page.waitForURL(to);
  });

  // a deploy is confirmed while a field is focused, so its reload is waiting for the field to be left
  async function updateWaiting(page) {
    await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
    await stubBackend(page);
    const deploy = await fakeDeploy(page, "account/account.js");
    await page.goto("account/");
    await page.locator("#email").focus();
    await settled(deploy);
    deploy();
    await expect(page.locator("#jcUpdate")).toBeVisible({ timeout: 5000 });
    await mark(page);
  }
  // leave the field and come back into view: the waiting reload would run right now
  const comeBack = (page) => page.evaluate(() => { document.activeElement.blur(); document.dispatchEvent(new Event("visibilitychange")); });

  test("a waiting update can't cancel the way to the notification's page", async ({ page }) => {
    await updateWaiting(page);
    const to = new URL("../help/", page.url()).href;
    // straight after the page has set off, before the next page answers (update.js's own listener ran first)
    await page.evaluate(() => navigator.serviceWorker.addEventListener("message", () => {
      document.activeElement.blur(); document.dispatchEvent(new Event("visibilitychange"));
    }));
    await tap(page, to).catch(() => {});
    await page.waitForURL(to, { timeout: 5000 });
  });

  test("returning with Back to a page kept alive lets its waiting update run", async ({ page }) => {
    await updateWaiting(page);
    const to = new URL("../help/", page.url()).href;
    await page.route(to, (route) => route.fulfill({ status: 204 }));   // "no page": the browser stays, as after Back
    const asked = page.waitForResponse(to);
    await tap(page, to);
    await asked;
    await comeBack(page);
    expect(await same(page)).toBe(true);
    const loaded = page.waitForEvent("load", { timeout: 5000 });
    await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); document.dispatchEvent(new Event("visibilitychange")); });
    await loaded;
  });

  test("an update never reloads the page away from under the banner", async ({ page }) => {
    await updateWaiting(page);
    await page.locator("#email").fill("half-typed@exa");
    await tap(page, new URL("../help/", page.url()).href);
    await expect(page.locator("#jcOpen")).toBeVisible();
    await page.locator("#email").fill("");
    let loads = 0;
    page.on("request", (r) => { if (r.isNavigationRequest()) loads++; });
    await comeBack(page);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));   // a reload has asked for the page by now
    expect(loads).toBe(0);
    expect(await same(page)).toBe(true);
    await expect(page.locator("#jcOpen")).toBeVisible();
    // the notification opened, then Back to this page kept alive: the banner is done with, and the waiting update runs
    const loaded = page.waitForEvent("load", { timeout: 5000 });
    await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); document.dispatchEvent(new Event("visibilitychange")); });
    await loaded;
    await expect(page.locator("#jcOpen")).toHaveCount(0);
  });
});
