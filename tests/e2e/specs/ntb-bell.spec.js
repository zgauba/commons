// NTB (docs/plans/NTB-contract.md rows 5, 6, 7, 10): the "Notifications are off" bell — when it shows, where, what its
// window says, and with modules off. Every module on unless a test says so. Screenshots: SHOT_DIR=<folder>.
const { test, expect } = require("@playwright/test");
const { HUB_ALL_ON } = require("./backends");
const { EP1, KEY1 } = require("./push-backend");
const { ntbHub, setFlag, bell, card, DEV, REASONS, UA, SIGNED_IN, NO_BELL, LONG_EN, LONG_AR, bulletGaps, shot } = require("./ntb-x");
const { checkSteps, shot: stepShot } = require("./install-steps");

const named = (calls, n) => calls.filter((c) => c.name === n);
const DANGER = async (page) => page.evaluate(() => { const p = document.createElement("i"); p.style.color = "var(--jc-danger)"; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c; });

// one reason: the bell is drawn by one function whose only condition is "there is a reason" (nav.js ntbDraw); each
// reason's own detection is row 7 below, which opens the bell for all four (TRIM 2026-12-22)
for (const r of ["ios"]) {
  // NTB2 (Zeeshan 2026-12-21: "we should show both"): the bell no longer waits for the card to be dismissed
  test(`row 5 bell shows whenever notifications are off here, card dismissed or not: ${r}`, async ({ page }) => {
    await ntbHub(page, { dev: DEV[r] });
    await page.goto("events/");
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await expect(bell(page), "card not dismissed → bell anyway").toBeVisible();
    await setFlag(page);
    await page.goto("events/");
    await expect(bell(page), "dismissed + off → bell").toBeVisible();
  });
}

test("row 5 bell hides when notifications are on here (a subscription on this device the server knows)", async ({ page }) => {
  await ntbHub(page, { dev: { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } }, push: { endpoints: [EP1] } });
  await setFlag(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await expect.poll(() => page.evaluate(() => typeof jcPushStatus)).toBe("function");   // the read ran (push.js loaded for it)
  await expect(bell(page)).toHaveCount(0);
});

test("row 5 bell: a subscription here the server doesn't know → switched off → bell", async ({ page }) => {
  const { calls } = await ntbHub(page, { dev: { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } }, push: { endpoints: [] } });
  await setFlag(page);
  await page.goto("events/");
  await expect(bell(page)).toBeVisible();
  expect(named(calls, "jc_push_status").length).toBeGreaterThan(0);
});

test("row 5 bell hides when the status read fails (advice only, as the card)", async ({ page }) => {
  const { calls } = await ntbHub(page, { dev: { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } },
    rpc: { jc_push_status: () => ({ status: 500, body: { message: "boom" } }) } });
  await setFlag(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await expect.poll(() => named(calls, "jc_push_status").length).toBeGreaterThan(0);
  await expect(bell(page)).toHaveCount(0);
});

test("row 5 bell follows Turn On / Turn Off on My Home without a reload; the card stays gone", async ({ page }) => {
  await ntbHub(page, { dev: { standalone: true } });
  await setFlag(page);
  await page.goto("home/?tab=app#notifications");
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(bell(page)).toBeVisible();                       // off here (permission not asked yet)
  await page.locator("#pushOn").click();
  await expect(page.locator("#pushOff")).toBeVisible();
  await expect(bell(page)).toHaveCount(0);                      // on → gone, same page
  await page.locator("#pushOff").click();
  await expect(page.locator("#pushOn")).toBeVisible();
  await expect(bell(page)).toBeVisible();                       // off again → back
  await page.goto("./");
  await expect(page.locator("#fyEmpty, #fyList").first()).toBeVisible();
  await expect(card(page)).toHaveCount(0);                      // dismissed for good, even after on → off
});

test("row 6 bell on every signed-in page: first of bell · ? · language, danger red, a 30px circle like the ? and language button with a 44px tap area, named EN + AR; nothing on Help, legal or account", async ({ page }) => {
  await ntbHub(page, { scopes: ["community"] });
  await setFlag(page);
  const red = await DANGER(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => localStorage.setItem("jc_lang", l), lang);
    for (const p of SIGNED_IN) {
      await page.goto(p);
      const b = bell(page);
      await expect(b, p + " " + lang).toBeVisible();
      // Zeeshan 2026-12-21: order bell · ? · language, so the ? and language keep their spots when the bell goes away
      expect(await b.evaluate((n) => n.nextElementSibling && n.nextElementSibling.id), p + ": right before the ?").toBe("jcHelpBtn");
      expect(await b.evaluate((n) => getComputedStyle(n).color), p + ": danger red").toBe(red);
      const r = await b.boundingBox();
      // Zeeshan 2026-12-21: "The bell icon circle shouldnt be bigger than the other two icons" → the same 30px circle
      expect([Math.round(r.width), Math.round(r.height)], p + " 30px circle").toEqual([30, 30]);
      const q = await page.locator("#jcHelpBtn").boundingBox();
      expect([Math.round(q.width), Math.round(q.height)], p + " same size as the ?").toEqual([30, 30]);
      const hits = await b.evaluate((n) => {
        const k = n.getBoundingClientRect(), cx = k.left + k.width / 2, cy = k.top + k.height / 2;
        return [[cx, cy - 20], [cx, cy + 20]].map(([x, y]) => n.contains(document.elementFromPoint(x, y)));
      });
      expect(hits, p + " 44px tap area (20px above and below the centre still hit it)").toEqual([true, true]);
      await expect(b).toHaveAttribute("aria-label", lang === "ar" ? "الإشعارات متوقفة" : "Notifications are off");
      await expect(b).toHaveAttribute("aria-haspopup", "dialog");
      expect(await b.evaluate((n) => n.tagName)).toBe("BUTTON");
      expect(await page.locator("#jcHelpBtn").evaluate((n) => n.nextElementSibling.id), p + ": bell · ? · language").toBe("langBtn");
    }
    if (lang === "ar") {                                        // mirrored: the bell sits right of the language button
      await page.goto("events/");
      const b = await bell(page).boundingBox(), l = await page.locator("#langBtn").boundingBox();
      expect(b.x).toBeGreaterThan(l.x);
    }
  }
  await page.evaluate(() => localStorage.setItem("jc_lang", "en"));
  for (const p of NO_BELL) {
    await page.goto(p);
    await expect(page.locator("#langBtn"), p).toBeVisible();
    await expect(bell(page), p + ": no bell").toHaveCount(0);
  }
  for (const p of ["./", "events/", "home/"]) { await page.goto(p); await expect(bell(page)).toBeVisible(); await shot(page, `bell-${p === "./" ? "hub" : p.replace("/", "")}-en`); }
  await page.evaluate(() => localStorage.setItem("jc_lang", "ar"));
  for (const p of ["./", "events/", "home/"]) { await page.goto(p); await expect(bell(page)).toBeVisible(); await shot(page, `bell-${p === "./" ? "hub" : p.replace("/", "")}-ar`); }
});

const WHY = {
  ios: ["Commons isn't on your Home Screen yet; on iPhone, notifications only work from there", "help/install/", "See the Steps"],
  off: ["Notifications are switched off on this phone.", "home/?tab=app#notifications", "Turn On Notifications"],
  denied: ["Notifications are blocked in this browser's settings.", "help/notifications/#blocked", "How to Unblock"],
  unsupported: ["This browser can't show notifications; open Commons in Chrome (Android) or Safari (iPhone)", "help/install/", "See the Steps"],
};
const WHY_AR = {
  ios: "كومنز ليس على شاشتك الرئيسية بعد. على الآيفون لا تعمل الإشعارات إلا من هناك.",
  off: "الإشعارات متوقفة على هذا الهاتف.",
  denied: "الإشعارات محظورة في إعدادات هذا المتصفح.",
  unsupported: "لا يستطيع هذا المتصفح عرض الإشعارات. افتح كومنز في كروم (أندرويد) أو سفاري (آيفون).",
};
for (const r of REASONS) {
  for (const lang of ["en", "ar"]) {
    test(`row 7 bell window names the reason and links to its steps: ${r} ${lang}`, async ({ page }) => {
      await ntbHub(page, { dev: DEV[r], lang });
      await setFlag(page);
      for (const start of ["events/", "./"]) {
        await page.goto(start);
        await bell(page).click();
        const d = page.locator("dialog#ntbBellSheet");
        await expect(d).toHaveAttribute("open", "");
        await expect(d.locator(".sheethead h2")).toHaveText(lang === "ar" ? "الإشعارات متوقفة" : "Notifications are off");
        await expect(d.locator(".ntbnote .ntbinfo")).toBeVisible();
        await expect(d.locator(".ntbnote")).toHaveText(lang === "ar" ? WHY_AR[r] : WHY[r][0]);   // exact
        expect(await d.locator("ul > li").count()).toBeGreaterThanOrEqual(2);
        if (r === "ios") {
          await checkSteps(d.locator("ul.ntbsteps"), lang, "iphone");   // ISI rows 2, 3
          if (start === "events/") await stepShot(page, `bell-iphone-${lang}`);
          const g = await bulletGaps(d.locator("ul.ntbsteps"));
          expect(g.between, "space between main bullets").toBeGreaterThanOrEqual(12);
          expect(g.between, "more than a bullet's own sub-bullets").toBeGreaterThan(g.within + 6);
        }
        const href = await d.locator(".acts a").getAttribute("href");
        expect(href.endsWith(WHY[r][1]), start + ": " + href).toBe(true);
        if (lang === "en") await expect(d.locator(".acts a")).toHaveText(WHY[r][2]);
        if (r === "ios" && start === "events/") await shot(page, `bell-modal-${r}-${lang}`);
        else if (start === "events/") await shot(page, `bell-modal-${r}-${lang}`);
        // Close, Esc and a tap outside close it; focus returns to the bell. One window (ntbSheet) for every reason: run
        // the cycle for one reason, both languages (TRIM 2026-12-22)
        if (r !== "ios") continue;
        await d.locator("#ntbBellSheetClose").click();
        await expect(page.locator("dialog#ntbBellSheet")).toHaveCount(0);
        await expect(bell(page)).toBeFocused();
        await bell(page).click();
        await page.keyboard.press("Escape");
        await expect(page.locator("dialog#ntbBellSheet")).toHaveCount(0);
        await expect(bell(page)).toBeFocused();
        await bell(page).click();
        await page.mouse.click(4, 4);
        await expect(page.locator("dialog#ntbBellSheet")).toHaveCount(0);
        await expect(bell(page)).toBeFocused();
      }
    });
  }
}

test("row 5 bell window: the iPhone link resolves to the install page and the unblock link to the Help section", async ({ page }) => {
  await ntbHub(page, { dev: DEV.denied });
  await setFlag(page);
  await page.goto("events/");
  await bell(page).click();
  await page.locator("dialog#ntbBellSheet .acts a").click();
  await expect(page).toHaveURL(/\/help\/notifications\/#blocked$/);
});

// both languages and both name lengths, one pair each; every pair at 320 px is ntb-header row 9 (TRIM 2026-12-22)
for (const [lang, long] of [["en", true], ["ar", false]]) {
  {
    test(`row 10 modules off (Events, Bookings, Pets): card dismisses, bell shows on the hub, My Home and the pages still on, and row 9's full check holds at 320px — ${lang} ${long ? "long" : "short"} name`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      const modules = Object.assign({}, HUB_ALL_ON, { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: false } });
      const place = long ? { en: LONG_EN, ar: LONG_AR } : { en: "Jubail", ar: "الجبيل" };   // HDR-b: the place line is what grows long
      await ntbHub(page, { modules, lang, place });
      await expect(card(page)).toHaveCount(1);
      await page.locator("#ntbDismiss").click();
      await page.locator("#ntbGo").click();
      await expect(card(page)).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("jc_ntb_card_off"))).toBe("1");
      await expect(bell(page)).toBeVisible();
      for (const p of ["./", "home/", "cats/", "community/", "marketplace/"]) {
        await page.goto(p);
        await expect(bell(page), p).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), p + ": nothing overflows").toBe(true);
        const bar = p === "./" ? ".hdr-actions" : ".topbar";
        const m = await page.locator(bar).evaluate((n) => ({ h: n.getBoundingClientRect().height, kids: [...n.children].map((c) => { const q = c.getBoundingClientRect(); return { id: c.id || c.className, l: q.left, r: q.right }; }) }));
        expect(m.h, p + ": one row").toBeLessThanOrEqual(45);
        for (const k of m.kids) { expect(k.l, p + " " + k.id + " left").toBeGreaterThanOrEqual(-0.5); expect(k.r, p + " " + k.id + " right").toBeLessThanOrEqual(320.5); }
        const cut = await page.locator(p === "./" ? "header .lk-place" : ".topbar .lk-place").evaluate((n) => n.scrollWidth > n.clientWidth);
        expect(cut, p + ": the place ends in … only when it doesn't fit").toBe(long);
      }
    });
  }
}

// Zeeshan 2026-12-21: "the order of icons should be notifications off, help, and language... so when notifications are
// on then the red bell icon will disappear and the help and language will still be in their own spots"
for (const lang of ["en", "ar"]) {
  test(`row 6 the ? and language keep their spots whether the bell shows or not (${lang})`, async ({ page }) => {
    const { push } = await ntbHub(page, { lang, dev: { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } }, push: { endpoints: [EP1] } });
    const spots = () => page.evaluate(() => ["jcHelpBtn", "langBtn"].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
    for (const p of ["./", "events/"]) {
      push.st.endpoints = [EP1];                                  // on for this device: no bell
      await page.goto(p);
      await expect(page.locator("#langBtn")).toBeVisible();
      await expect.poll(() => page.evaluate(() => typeof jcPushStatus)).toBe("function");
      await expect(bell(page)).toHaveCount(0);
      const without = await spots();
      push.st.endpoints = [];                                     // switched off here: bell
      await page.goto(p);
      await expect(bell(page)).toBeVisible();
      expect(await spots(), p + ": ? and language unmoved by the bell").toEqual(without);
    }
  });
}
