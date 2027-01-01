// APP — My Home "App" tab (docs/plans/APP-contract.md): Organizer Tools, the bottom bar, Notifications and Ideas &
// Feedback move from Account to their own tab; old links still land there. MH3 (docs/plans/MH3-contract.md): three tabs.
// MHA (docs/plans/MHA-contract.md): the tab is a list of rows; each row opens its own screen with Back.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, CONFIG, MEMBER } = require("./stub");
const { signIn, HUB_ALL_ON } = require("./backends");
const { fakePush, openGroups, KEY1, EP1 } = require("./push-backend");

const ALL_ON = Object.assign({}, CONFIG, { modules: HUB_ALL_ON });
// BNO: two sections renamed by an organizer: a long word, and several words (40 characters is the limit)
const LONG_NAMES = Object.assign({}, ALL_ON, { labels: { pets: { name: { en: "Neighbourhoodcompanions", ar: "والمستلزماتالمنزلية" } },
  bookings: { name: { en: "Courts, Halls and Barbecue Places", ar: "الملاعب والقاعات وأماكن الشواء" } } } });
const ORGANIZER = Object.assign({}, MEMBER, { admin_scopes: ["events"] });
const ar = (page) => page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });

async function open(page, { me = MEMBER, config = ALL_ON, lang = "en", path = "home/?tab=app", wait = true, push, rpc } = {}) {
  if (lang === "ar") await ar(page);
  const stub = await stubBackend(page, { rpc: Object.assign({
    jc_config_get: () => ok(config),
    jc_me_get: (a, ctx) => ok(me),
    jc_my_history: () => ok([]),
    jc_feedback_send: () => ok({ ok: true }),
  }, push ? { jc_push_status: () => ok(push) } : {}, rpc) });
  await signIn(page);
  await page.goto(path);
  if (wait) await expect(page.locator("#mhPanel, #view > h1, #fbSec h1").first()).toBeVisible();
  return stub;
}
// a Help section: its heading (which carries the id) and everything up to the next heading of the same level
const section = (page, id) => page.evaluate((id) => {
  const h = document.getElementById(id); let t = h.textContent, n = h.nextElementSibling;
  while (n && n.tagName !== h.tagName) { t += "\n" + n.textContent; n = n.nextElementSibling; }
  return t;
}, id);
const tabs = (page) => page.locator('.subtabs [role="tab"]');
const rows = (page) => page.locator("#appRows button.setrow");
const SECTIONS = "#shellSec, #install, #pushSec, #themeSec, #fbSec, #fbForm";
// the screens: row, its section, its #fragment, its name EN / AR
const SCREENS = [["#appPush", "#pushSec", "notifications", "Notifications", "الإشعارات"],
  ["#appBar", "#shellSec", "bar", "Bottom Bar & Start Page", "الشريط السفلي وصفحة البداية"],
  ["#appTheme", "#themeSec", "theme", "Light or Dark", "فاتح أو داكن"],
  ["#appFb", "#fbForm", "feedback", "Ideas & Feedback", "أفكار وملاحظات"]];
const back = (page) => page.locator("#jcBackBtn");
// BNO: every switch row whose name comes within 4 px of one of its buttons, or whose buttons are under 44 px or split over two lines
const rowClashes = (page) => page.locator(".shellrows li, .shellrows .modhead").evaluateAll((ls) => ls.flatMap((l) => {
  const btns = [...l.querySelectorAll("button:not(.nm button)")].map((b) => b.getBoundingClientRect()), r = document.createRange();   // .nm button: a group's heading holds its name
  r.selectNodeContents(l.querySelector(".nm"));
  const words = [...r.getClientRects()].filter((w) => w.width > 0);
  const near = words.some((w) => btns.some((b) => w.left < b.right + 4 && w.right > b.left - 4 && w.top < b.bottom && w.bottom > b.top));
  const small = [...l.querySelectorAll("button")].map((b) => b.getBoundingClientRect()).some((b) => b.width < 44 || b.height < 44);
  const split = new Set(btns.map((b) => Math.round(b.top))).size > 1;   // a row's buttons stay on one line
  return near || small || split ? [l.querySelector(".nm").textContent + (near ? " touches" : "") + (small ? " small" : "") + (split ? " split" : "")] : [];
}));
const go = async (page, row) => { await back(page).click(); await page.locator(row).click(); };

// row 1
for (const lang of ["en", "ar"]) {
  test(`row 1: three tabs Household · App · Account, Household by default, fit at 320 and 375 px (${lang})`, async ({ page }) => {
    await open(page, { lang, path: "home/" });
    await expect(tabs(page)).toHaveText(lang === "en" ? ["Household", "App", "Account"] : ["أهل المنزل", "التطبيق", "الحساب"]);
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");   // no ?tab= → Household
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 700 });
      const fit = await page.locator(".subtabs").evaluate((s) => {
        const r = Array.from(s.querySelectorAll('[role="tab"]')).map((t) => t.getBoundingClientRect());
        return { over: s.scrollWidth - s.clientWidth, inside: r.every((x) => x.left >= 0 && x.right <= window.innerWidth),
          widths: r.map((x) => Math.round(x.width)) };
      });
      expect({ over: fit.over, inside: fit.inside }, `${width}px, tab widths ${fit.widths}`).toEqual({ over: 0, inside: true });
    }
  });
}
test("row 1: App is selected by a tap, by ?tab=app, by ArrowLeft from Account, and survives a reload", async ({ page }) => {
  await open(page, { path: "home/" });
  await page.locator("#mh-app").click();
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/\/home\/\?tab=app$/);
  await page.reload();
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await page.goto("home/?tab=account");
  await page.locator("#mh-account").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#mh-app")).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/\/home\/\?tab=app$/);
});

// MHA rows 1 and 3
for (const lang of ["en", "ar"]) {
  for (const [who, me] of [["organizer", ORGANIZER], ["resident", MEMBER]]) {
    test(`MHA row 1: App is a list of rows, name + one line, in order; no switch, no form (${who}, ${lang})`, async ({ page }) => {
      await open(page, { me, lang });
      const names = SCREENS.map((x) => x[lang === "en" ? 3 : 4]);
      if (who === "organizer") names.unshift(lang === "en" ? "Organizer Tools" : "أدوات المنظمين");
      await expect(rows(page).locator("b")).toHaveText(names);
      await expect(rows(page).locator("small")).toHaveText(names.map(() => /\S.{8,}/));
      await expect(page.locator(SECTIONS)).toHaveCount(0);
      await expect(page.locator("#mhPanel").locator("form, input, textarea, select, [role=switch]")).toHaveCount(0);
      await expect(back(page)).toHaveCount(0);
      if (who === "organizer") return expect(page.locator(".orglink")).toHaveCount(0);
      await expect(page.locator("#appRows + .orglink a")).toHaveText(lang === "en" ? "Have a community admin code?" : "لديك رمز مشرف المجتمع؟");
      await expect(page.locator(".orglink a")).toHaveAttribute("href", "../admin/");
    });
  }
  test(`MHA row 3: rows at least 56 px high, chevron mirrored in Arabic, nothing cut off at 320 and 375 px, list and screens (${lang})`, async ({ page }) => {
    await fakePush(page, { existing: { endpoint: EP1, key: KEY1 } });
    await open(page, { me: ORGANIZER, lang, config: process.env.SHOT_DIR ? ALL_ON : LONG_NAMES, push: { public_key: KEY1, this_device: true, devices: 1, kinds: ["event_open"] } });
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 700 });
      const m = await rows(page).evaluateAll((bs) => bs.map((b) => ({ h: b.getBoundingClientRect().height,
        cut: [b, ...b.querySelectorAll("span, b, small")].some((n) => n.scrollWidth > n.clientWidth && n.clientWidth > 0),
        flip: getComputedStyle(b.querySelector(".chev")).transform })));
      expect(m).toHaveLength(SCREENS.length + 1);   // and Organizer Tools
      for (const r of m) {
        expect(r.h, `${width}px`).toBeGreaterThanOrEqual(56);
        expect(r.cut, `${width}px`).toBe(false);
        expect(r.flip).toBe(lang === "ar" ? "matrix(-1, 0, 0, 1, 0, 0)" : "none");
      }
      expect(await wide(), `list ${width}px`).toBe(0);
      for (const [row, sec] of SCREENS) {
        await page.locator(row).click();
        await expect(page.locator(sec)).toBeVisible();
        if (sec === "#pushSec") await openGroups(page);
        expect(await wide(), `${row} ${width}px`).toBe(0);
        if (sec !== "#fbForm" && sec !== "#themeSec") await expect(page.locator(sec + " .shellrows li button").first()).toBeVisible();
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${sec.slice(1)}-${lang}-${width}.png`, fullPage: true, style: "#tabbar{visibility:hidden}" });
        else expect(await rowClashes(page), `${row} ${width}px`).toEqual([]);
        await back(page).click();
      }
    }
  });
}

// MHA row 2
for (const lang of ["en", "ar"]) {
  test(`MHA row 2: each row opens a screen of only its section, under its name, with Back; Back returns to the row (${lang})`, async ({ page }) => {
    await open(page, { me: ORGANIZER, lang });
    for (const [row, sec, frag, en, arName] of SCREENS) {
      await page.locator(row).click();
      await expect(page.locator("#view h1")).toHaveText(lang === "en" ? en : arName);
      await expect(page.locator("#view h1")).toBeFocused();
      await expect(page.locator(sec)).toBeVisible();
      for (const other of SCREENS) if (other[1] !== sec) await expect(page.locator(other[1]), `${other[1]} on ${row}`).toHaveCount(0);
      await expect(page.locator("#appRows, .subtabs")).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`/home/\\?tab=app#${frag}$`));
      await expect(page.locator(".topbar > :first-child")).toHaveId("jcBackBtn");
      await expect(back(page)).toHaveAttribute("aria-label", lang === "en" ? "Back" : "رجوع");
      await back(page).click();
      await expect(page.locator(row)).toBeFocused();
      await expect(rows(page)).toHaveCount(SCREENS.length + 1);
      await expect(back(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/home\/\?tab=app$/);
    }
    await page.locator("#appBar").click();
    await expect(page.locator("#shellSec #install")).toHaveCount(1);          // Save Commons as an app stays with the bar
    await back(page).click();
    await page.locator("#toAdmin").click();
    await expect(page).toHaveURL(/\/commons\/admin\//);
  });
}

// row 3
for (const [who, me] of [["organizer", ORGANIZER], ["resident", MEMBER]]) {
  test(`row 3: Account keeps only the account (${who})`, async ({ page }) => {
    await open(page, { me, path: "home/?tab=account" });
    for (const id of ["#signOut", "#dname", "#saveName", "#leave", "#delete"]) await expect(page.locator(id), id).toHaveCount(1);
    for (const sel of ["#toAdmin", ".orglink", "#shellSec", "#pushSec", "#fbSec"]) await expect(page.locator(sel), sel).toHaveCount(0);
    if (who === "organizer" && process.env.SHOT_DIR) {
      await page.screenshot({ path: `${process.env.SHOT_DIR}/account-tab-en.png`, fullPage: true });
      await page.locator("#langBtn").click();
      await expect(page.locator("#mh-account")).toHaveText("الحساب");
      await page.screenshot({ path: `${process.env.SHOT_DIR}/account-tab-ar.png`, fullPage: true });
    }
  });
}

// row 4 (MHA row 5)
test("MHA row 5: an unsaved bar change, a typed message and a typed name survive Back, another row, a tab and a language switch", async ({ page }) => {
  const { calls } = await open(page, { path: "home/?tab=app#bar" });
  const order = () => page.locator("#shellSec li[data-dest]").evaluateAll((ls) => ls.map((l) => l.dataset.dest).join(","));
  const before = await order();
  await page.locator("#shellSec li[data-dest] [data-act=\"down\"]").first().click();     // move the first button down
  await expect.poll(order).not.toBe(before);
  const after = await order();
  await go(page, "#appFb");
  await page.locator("#fbBody").fill("Half an idea");
  await go(page, "#appPush");
  await go(page, "#appBar");
  expect(await order()).toBe(after);
  await back(page).click();
  await page.locator("#mh-account").click();
  await page.locator("#dname").fill("Draft name");
  await page.locator("#mh-app").click();
  await page.locator("#mh-account").click();
  await page.locator("#langBtn").click();
  await expect(page.locator("#dname")).toHaveValue("Draft name");
  await page.locator("#mh-app").click();
  await page.locator("#appBar").click();
  await page.locator("#langBtn").click();
  expect(await order()).toBe(after);
  await go(page, "#appFb");
  await page.locator("#langBtn").click();
  await expect(page.locator("#fbBody")).toHaveValue("Half an idea");
  expect(calls.filter((c) => ["jc_prefs_set", "jc_display_name_set", "jc_feedback_send", "jc_feedback_send_v2"].includes(c.name))).toEqual([]);   // nothing saved
});
// the control (nothing unsaved → the page does reload) proves the deploy is seen at all
for (const what of ["bar", "message", "nothing"]) {
  test(`MHA row 5: a deploy while the list is shown, unsaved: ${what} → ${what === "nothing" ? "the page reloads" : "the banner, no reload"}`, async ({ page }) => {
    await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
    let deployed = false, heads = 0;
    await page.route("**/home/home.js", (route) => {
      if (route.request().method() !== "HEAD") return route.continue();
      if (!deployed) heads++;
      return route.fulfill({ status: 200, headers: { etag: deployed ? '"v2"' : '"v1"' }, body: "" });
    });
    await open(page, { path: "home/?tab=app#" + (what === "message" ? "feedback" : "bar") });
    if (what === "bar") await page.locator("#shellSec li[data-dest] [data-act=\"down\"]").first().click();
    if (what === "message") await page.locator("#fbBody").fill("Half an idea");
    await back(page).click();
    await expect(rows(page).first()).toBeVisible();
    await page.evaluate(() => { window.__before = true; });
    await expect.poll(() => heads).toBeGreaterThan(0);
    deployed = true;
    if (what === "nothing") return expect.poll(() => page.evaluate(() => window.__before === undefined).catch(() => false)).toBe(true);
    await expect(page.locator("#jcUpdate")).toBeVisible();
    expect(await page.evaluate(() => window.__before)).toBe(true);
  });
}

for (const [how, reply, held] of [["sent", ok({ ok: true, area: null }), false], ["refused", raise("RATE_LIMITED"), true]]) {
  test(`MHA row 5: Send, then Back before the reply; ${how} → the auto-update is ${held ? "still held off" : "free again"}`, async ({ page }) => {
    let answer;
    const replied = new Promise((done) => { answer = done; });
    await open(page, { path: "home/?tab=app#feedback", rpc: { jc_feedback_send_v2: async () => { await replied; return reply; } } });
    await page.locator("#fbBody").fill("Half an idea");
    await page.locator("#fbSend").click();
    await back(page).click();
    await expect(page.locator("#view")).toHaveAttribute("data-no-autoreload", "");      // not known to be sent yet
    const settled = page.waitForResponse((r) => r.url().includes("jc_feedback_send_v2") && r.request().method() === "POST");
    answer();
    await settled;
    if (!held) return expect(page.locator("#view")).not.toHaveAttribute("data-no-autoreload", "");
    await page.locator("#appFb").click();
    await expect(page.locator("#fbMsg")).toHaveClass(/err/);                            // the refusal has been handled
    await expect(page.locator("#fbBody")).toHaveValue("Half an idea");
    await back(page).click();
    await expect(page.locator("#view")).toHaveAttribute("data-no-autoreload", "");
  });
}

// row 5 (MHA row 4): every #fragment, with ?tab=app, with the old ?tab=account and with no tab
for (const [, sec, frag, name] of SCREENS) {
  for (const base of ["home/?tab=app", "home/?tab=account", "home/"]) {
    test(`MHA row 4: ${base}#${frag} opens the ${name} screen; a reload stays on it`, async ({ page }) => {
      await open(page, { path: "./", wait: false });
      await page.goto(`${base}#${frag}`);
      const there = async () => {
        await expect(page.locator("#view h1")).toHaveText(name);
        await expect(page.locator("#view h1")).toBeInViewport();
        await expect(page.locator(sec)).toBeVisible();
        if (frag === "feedback") await expect(page.locator("#fbBody")).toBeFocused();
        // FBX: were this #word an id on the page, the browser would jump there itself once loaded: cursor lost, page scrolled
        expect(await page.evaluate((f) => !!document.getElementById(f), frag)).toBe(false);
        await expect(page).toHaveURL(new RegExp(`/home/\\?tab=app#${frag}$`));
      };
      await there();
      await page.reload();
      await there();
      await back(page).click();
      await expect(rows(page)).toHaveCount(SCREENS.length);
    });
  }
}
test("MHA row 4: on My Home → App itself, the footer's link and the red bell's window open their screens, also when already there", async ({ page }) => {
  await fakePush(page, { standalone: true });
  await open(page, { push: { public_key: KEY1, this_device: false, devices: 0, kinds: [] } });
  for (const start of ["the list", "the screen itself"]) {
    await page.locator("#fbLink").click();
    await expect(page.locator("#fbBody"), start).toBeFocused();
    await expect(page).toHaveURL(/\?tab=app#feedback$/);
  }
  await back(page).click();
  for (const start of ["the list", "the screen itself"]) {
    await page.locator("#ntbBell").click();
    await page.locator("#ntbBellSheet .acts a").click();
    await expect(page.locator("#ntbBellSheet"), start).toHaveCount(0);
    await expect(page.locator("#view h1")).toHaveText("Notifications");
    await expect(page.locator("#view h1")).toBeFocused();
    await expect(page.locator("#pushOn")).toBeVisible();
  }
});
for (const tab of ["household", "account"]) {
  test(`MHA rows 4 and 5: the footer's link and the bell's, tapped on ${tab}, load nothing: unsaved bar, message and name stay`, async ({ page }) => {
    await fakePush(page, { standalone: true });
    await open(page, { path: "home/?tab=app#bar", push: { public_key: KEY1, this_device: false, devices: 0, kinds: [] } });
    const order = () => page.locator("#shellSec li[data-dest]").evaluateAll((ls) => ls.map((l) => l.dataset.dest).join(","));
    const before = await order();
    await page.locator("#shellSec li[data-dest] [data-act=\"down\"]").first().click();
    await expect.poll(order).not.toBe(before);
    const after = await order();
    await go(page, "#appFb");
    await page.locator("#fbBody").fill("Half an idea");
    await page.evaluate(() => { window.__before = true; });
    const leave = async () => {
      await back(page).click();
      await page.locator("#mh-account").click();
      return page.locator("#dname");
    };
    await (await leave()).fill("Draft name");
    for (const [tap, name, frag] of [[() => page.locator("#fbLink").click(), "Ideas & Feedback", "feedback"],
      [async () => { await page.locator("#ntbBell").click(); await page.locator("#ntbBellSheet .acts a").click(); }, "Notifications", "notifications"]]) {
      if (tab === "household") await page.locator("#mh-household").click();
      await tap();
      await expect(page.locator("#view h1")).toHaveText(name);
      await expect(page).toHaveURL(new RegExp(`/home/\\?tab=app#${frag}$`));
      expect(await page.evaluate(() => window.__before), name + ": the page was not loaded again").toBe(true);
      if (frag === "feedback") await expect(page.locator("#fbBody")).toHaveValue("Half an idea");
      await expect(await leave()).toHaveValue("Draft name");
    }
    await page.locator("#mh-app").click();
    await page.locator("#appBar").click();
    expect(await order()).toBe(after);
  });
}
test("MHA row 4: a link that also carries ?view= still loads the page", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.__before = true;
    document.querySelector("main").insertAdjacentHTML("beforeend", '<a id="viewLink" href="?view=pin#bar">pin</a>');
  });
  await page.locator("#viewLink").click();
  await expect(page.locator("#savePin")).toBeVisible();
  expect(await page.evaluate(() => window.__before)).toBeUndefined();
});
test("MHA row 4: the #fragment removed from the address of an open screen → the list", async ({ page }) => {
  await open(page, { path: "home/?tab=app#bar" });
  await expect(page.locator("#shellSec")).toBeVisible();
  await page.evaluate(() => { location.hash = ""; });
  await expect(rows(page)).toHaveCount(SCREENS.length);
  await expect(page.locator("#shellSec")).toHaveCount(0);
  await expect(back(page)).toHaveCount(0);
  await expect(page.locator("#appBar")).toBeFocused();
  await expect(page).toHaveURL(/\/home\/\?tab=app$/);
});
// MH3 row 3: the Home tab is gone; its old address, the household one and the bare address all open Household
for (const [link, address] of [["home/", /\/home\/$/], ["home/?tab=household", /\/home\/\?tab=household$/], ["home/?tab=home", /\/home\/$/]]) {
  test(`MH3 row 3: ${link} opens Household${link.includes("tab=home") ? " and drops tab=home from the address" : ""}`, async ({ page }) => {
    await open(page, { path: link });
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".homehead")).toHaveCount(1);
    await expect(page.locator("#invite")).toHaveCount(1);
    await expect(page).toHaveURL(address);
    expect(page.url()).not.toContain("tab=home");
  });
}
test("row 5: ?tab=account with no fragment still opens Account", async ({ page }) => {
  await open(page, { path: "home/?tab=account" });
  await expect(page.locator("#mh-account")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#delete")).toBeVisible();
});

// row 7
test("row 7: Help: My Home names three tabs (Household, App, Account), Account only the account; Notifications and Organizers say App", async ({ page }) => {
  await stubBackend(page);
  await page.goto("help/home/");
  await expect(page.locator("#app")).toHaveText("The app");
  const myHome = await section(page, "my-home");
  expect(myHome).toContain("Three tabs:");
  expect(myHome).toContain("Household: your home, its pin and details, the people in it, and Invite Someone to This Home.");
  expect(myHome).not.toContain("Home: your home");
  await page.goto("help/getting-started/");
  expect(await section(page, "pin-home")).toContain("My Home → Household → Move Pin");
  await page.goto("help/home/");
  expect(myHome).toContain("App: the app: Organizer Tools, notifications, Email Digest, your bottom bar and start page, Ideas & Feedback.");
  const account = await section(page, "account");
  for (const gone of ["otification", "bottom bar", "Ideas & Feedback"]) expect(account, gone).not.toContain(gone);
  const app = await section(page, "app");
  for (const t of ["Organizer Tools", "Have a community admin code?", "Bottom Bar & Start Page", "Save Commons as an app", "Notifications", "Email Digest", "Ideas & Feedback"]) {
    expect(app, t).toContain(t);
  }
  if (process.env.SHOT_DIR) { await page.locator("#app").scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/help-app-en.png` }); }
  await page.goto("help/notifications/");
  await expect(page.locator("#turn-on")).toBeAttached();
  expect(await section(page, "turn-on")).toContain("My Home → App → Notifications");
  await page.goto("help/organizers/");
  await expect(page.locator("#levels")).toBeAttached();
  expect(await section(page, "levels")).toContain("Organizer Tools row in My Home → App");
  expect(await section(page, "get-access")).toContain("My Home → App → Have a community admin code?");
});
test("row 7: Help in Arabic says التطبيق", async ({ page }) => {
  await ar(page);
  await stubBackend(page);
  await page.goto("help/home/");
  await expect(page.locator("#app")).toHaveText("التطبيق");
  if (process.env.SHOT_DIR) { await page.locator("#app").scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/help-app-ar.png` }); }
  await page.goto("help/notifications/");
  await expect(page.locator("#turn-on")).toBeAttached();
  expect(await section(page, "turn-on")).toContain("منزلي ← التطبيق ← الإشعارات");
  await page.goto("help/getting-started/");
  expect(await section(page, "pin-home")).toContain("منزلي ← أهل المنزل ←");
  await page.goto("help/home/");
  const myHome = await section(page, "my-home");
  expect(myHome).toContain("أهل المنزل: منزلك ودبوسه وتفاصيله، ومن يعيش فيه،");
});

// row 9 (a device on, so the Notifications groups are drawn: with no device there are none to filter)
const ONE_DEVICE = { public_key: "k", this_device: false, devices: 1, kinds: [] };
test("row 9: all modules on, Notifications shows the Events group (the control for the module-off case)", async ({ page }) => {
  await fakePush(page, { standalone: true });
  await open(page, { push: ONE_DEVICE, path: "home/?tab=app#notifications" });
  await expect(page.locator('#pushKinds [data-mod="events"]').first()).toBeVisible();
});
test("row 9: with Events, Bookings and Pets off: three tabs, App without their rows or groups, Account as row 3", async ({ page }) => {
  await fakePush(page, { standalone: true });
  await open(page, { config: CONFIG, push: ONE_DEVICE });
  await expect(tabs(page)).toHaveCount(3);
  await page.locator("#appPush").click();
  await expect(page.locator("#pushOn")).toBeVisible();      // the status has been read (no longer "checking"), so groups would be drawn
  for (const k of ["events", "bookings", "pets"]) await expect(page.locator(`#pushKinds [data-mod="${k}"]`), k).toHaveCount(0);
  await go(page, "#appBar");
  await expect(page.locator("#shellSec")).toHaveCount(1);
  for (const k of ["events", "bookings", "pets"]) await expect(page.locator(`#shellSec li[data-dest="${k}"]`), k).toHaveCount(0);
  await go(page, "#appFb");
  await expect(page.locator("#fbSec")).toHaveCount(1);
  await back(page).click();
  await page.locator("#mh-account").click();
  for (const sel of ["#shellSec", "#pushSec", "#fbSec"]) await expect(page.locator(sel), sel).toHaveCount(0);
});
