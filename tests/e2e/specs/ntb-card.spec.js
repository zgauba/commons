// NTB (docs/plans/NTB-contract.md rows 1–4), NTB3 (short card): the For You notifications card, a key line, its Dismiss
// button, the warning before it, and "dismissed" kept on this phone only. Every module on. Screenshots: SHOT_DIR=<folder>.
const { test, expect, devices } = require("@playwright/test");
const { hubMarket, inbBackend, HUB_ALL_ON } = require("./backends");
const { ntbHub, setFlag, flag, bell, card, DEV, REASONS, shot } = require("./ntb-x");
const { EP1 } = require("./push-backend");

const KEY_EN = {
  ios: "Notifications won't work until you add Commons to your Home Screen.",
  off: "Notifications won't work until you turn them on.",
  denied: "Notifications won't work until you allow them in Settings.",
  unsupported: "Notifications won't work in this browser. Open Commons in Chrome or Safari.",
};
const KEY_AR = {
  ios: "لن تعمل الإشعارات حتى تضيف كومنز إلى الشاشة الرئيسية.",
  off: "لن تعمل الإشعارات حتى تفعّلها.",
  denied: "لن تعمل الإشعارات حتى تسمح بها من الإعدادات.",
  unsupported: "لن تعمل الإشعارات في هذا المتصفح. افتح كومنز في كروم أو سفاري.",
};

// NTB3 (docs/plans/NTB3-contract.md rows 1–2): the card is short (kicker, title, the key line, Dismiss; the steps stay
// in the bell's window) and a tap opens where the steps are. Five reasons: the four of DEV plus iPhone Safari while
// another device of the account gets notifications ("iosw").
KEY_EN.iosw = "You've added Commons to the Home Screen on one of your devices, and notifications arrive there. To get them on this device too, add Commons to its Home Screen.";
KEY_AR.iosw = "أضفت كومنز إلى الشاشة الرئيسية في أحد أجهزتك، والإشعارات تصل إليه. لتصلك على هذا الجهاز أيضًا، أضف كومنز إلى شاشته الرئيسية.";
const HREF = { ios: "help/install/", iosw: "help/install/", unsupported: "help/install/",
               denied: "help/notifications/#blocked", off: "home/?tab=app#notifications" };
const KICKER = { en: "Waiting for you", ar: null };   // AR: read from the page's dictionary below
// iPhone also carries an organizer To do card ("2 organizer to-dos"), so its screenshot shows the short card beside
// another To do card (row 5); the two cards' body lines are compared below
const ORG = { jc_home_for_me: inbBackend({ modules: HUB_ALL_ON, forMe: {}, news: [], orgTodo: { n: 2 } }).rpc.jc_home_for_me };
const setup = (r) => r === "iosw" ? { dev: DEV.ios, push: { endpoints: [EP1] } } : r === "ios" ? { dev: DEV.ios, rpc: ORG } : { dev: DEV[r] };

for (const r of REASONS.concat("iosw")) {
  for (const lang of ["en", "ar"]) {
    test(`row 1 card: short (kicker, title, info note, Dismiss; no steps) and its link, ${r} ${lang}`, async ({ page }) => {
      await ntbHub(page, Object.assign({ lang }, setup(r)));
      await expect(card(page)).toHaveCount(1);
      const note = card(page).locator(".ntbnote");
      await expect(note.locator(".ntbinfo")).toBeVisible();
      await expect(note.locator(".ntbinfo")).toHaveAttribute("aria-hidden", "true");
      await expect(note).toHaveText((lang === "ar" ? KEY_AR : KEY_EN)[r]);
      const kicker = KICKER[lang] || await page.evaluate(() => JC_STRINGS.ar.hv2_k_todo);
      await expect(card(page).locator(".kicker")).toHaveText(kicker);
      await expect(card(page).locator("b")).not.toHaveText("");                            // the title stays
      await expect(card(page).locator("ul")).toHaveCount(0);                               // NTB3: no steps on the card
      await expect(card(page).locator("li")).toHaveCount(0);
      await expect(card(page)).not.toContainText(lang === "ar" ? "أضفته من قبل" : "Already added?");
      await expect(card(page)).not.toContainText(lang === "ar" ? "واتساب" : "WhatsApp");
      await expect(card(page)).toHaveAttribute("href", HREF[r]);
      await expect(page.locator("#foryou #ntbDismiss")).toHaveCount(1);                    // Dismiss stays, beside the link
      if (r === "ios") {                                                                    // row 5: the key line reads like the organizer card's body line
        const org = page.locator('#foryou a.fy.todo[href^="admin/"] .meta');
        await expect(org).toBeVisible();
        const look = (l) => l.evaluate((n) => { const s = getComputedStyle(n); return [s.fontSize, s.color, s.lineHeight].join(" "); });
        expect(await look(note)).toBe(await look(org));
        const nx = await note.locator("span").boundingBox(), tx = await card(page).locator("b").boundingBox();
        expect(Math.abs((lang === "ar" ? nx.x + nx.width : nx.x) - (lang === "ar" ? tx.x + tx.width : tx.x)), "text close to the title's edge").toBeLessThanOrEqual(24);
      }
      if (lang === "ar") {                                                                 // the icon at the start edge = right
        const i = await note.locator(".ntbinfo").boundingBox(), t = await note.locator("span").boundingBox();
        expect(i.x).toBeGreaterThan(t.x);
      }
      await shot(page, `card-${r}-${lang}`, page.locator("#foryou"));
    });
  }
}

for (const lang of ["en", "ar"]) {
  test(`row 2 tap, blocked: opens Help › Notifications at "If notifications are blocked" — ${lang}`, async ({ page }) => {
    await ntbHub(page, { lang, dev: DEV.denied });
    await card(page).click();
    await expect(page).toHaveURL(/\/help\/notifications\/#blocked$/);
    await expect(page.locator("#blocked")).toHaveText(lang === "ar" ? "إذا كانت الإشعارات محظورة" : "If notifications are blocked");
    await expect(page.locator("#blocked")).toBeInViewport();
  });
}

test("row 2 Dismiss: its own button beside the card's link, ≥ 44px, Title Case, EN + AR; no other For You card has one", async ({ page }) => {
  const forMe = { market: hubMarket({ borrow: { to_answer: [{ id: "r1", title: "Drill" }] } }) };
  await ntbHub(page, { forMe });
  await expect(page.locator("#fyList > li")).toHaveCount(2);                               // a Marketplace to-do + the notifications card
  const d = page.locator("#ntbDismiss");
  await expect(d).toHaveCount(1);
  expect(await d.evaluate((n) => n.tagName + ":" + !!n.closest("a.fy"))).toBe("BUTTON:false");
  expect(await d.evaluate((n) => n.previousElementSibling.matches("a.fy.ahs"))).toBe(true);
  await expect(d).toHaveText("Dismiss");
  const r = await d.boundingBox();
  expect(r.width).toBeGreaterThanOrEqual(44);
  expect(r.height).toBeGreaterThanOrEqual(44);
  const room = (sel) => card(page).locator(sel).evaluate((n) => n.getBoundingClientRect().right - parseFloat(getComputedStyle(n).paddingRight));   // where the text may reach
  expect(await room(".kicker"), "the kicker keeps clear of it").toBeLessThanOrEqual(r.x + 1);
  expect(await room("b"), "the title keeps clear of it").toBeLessThanOrEqual(r.x + 1);
  await expect(page.locator("#fyList button.fyseen")).toHaveCount(1);                      // only the notifications card gains one
  await page.evaluate(() => localStorage.setItem("jc_lang", "ar"));
  await page.reload();
  await expect(page.locator("#ntbDismiss")).toHaveText("تجاهل");
  const ra = await page.locator("#ntbDismiss").boundingBox(), ca = await card(page).boundingBox();
  expect(ra.x, "Arabic: the button is on the left (the end side)").toBeLessThan(ca.x + ca.width / 2);
});

for (const lang of ["en", "ar"]) {
  test(`row 3 Dismiss warns first: a window with the reason, bullets and two buttons; Keep Card / Esc / outside tap leave everything as it was — ${lang}`, async ({ page }) => {
    await ntbHub(page, { lang });
    const btn = page.locator("#ntbDismiss");
    for (const how of ["keep", "esc", "outside"]) {
      await btn.click();
      const d = page.locator("dialog#ntbWarnSheet");
      await expect(d).toHaveAttribute("open", "");
      await expect(d.locator(".sheethead h2")).toHaveText(lang === "ar" ? "لن تعمل الإشعارات" : "Notifications won't work");
      await expect(d.locator(".ntbnote")).toHaveText((lang === "ar" ? KEY_AR : KEY_EN).ios);
      await expect(d.locator(".ntbnote .ntbinfo")).toBeVisible();
      await expect(d.locator("ul > li")).toHaveText(lang === "ar" ? "يبقى الجرس الأحمر في الأعلى؛ اضغط عليه لمعرفة الخطوات." : "The red bell at the top stays; tap it for the steps.");
      await expect(d.locator("#ntbKeep")).toHaveText(lang === "ar" ? "إبقاء البطاقة" : "Keep Card");
      await expect(d.locator("#ntbGo")).toHaveText(lang === "ar" ? "تجاهل على أي حال" : "Dismiss Anyway");
      expect(await d.evaluate((n) => n.tagName), "the app's window, not window.confirm").toBe("DIALOG");
      if (how === "keep") { await shot(page, `dismiss-warning-${lang}`); await d.locator("#ntbKeep").click(); }
      else if (how === "esc") await page.keyboard.press("Escape");
      else await page.mouse.click(4, 4);
      await expect(page.locator("dialog#ntbWarnSheet")).toHaveCount(0);
      await expect(card(page)).toHaveCount(1);
      expect(await flag(page)).toBeNull();
      await expect(bell(page), "NTB2: the bell shows with the card").toBeVisible();
      await expect(btn).toBeFocused();
    }
  });
}

test("row 4 Dismiss Anyway: the card is gone at once, the flag is set, the bell appears, and no request is made", async ({ page }) => {
  await ntbHub(page);
  // the Commons home's own push-status read on load must have settled first, or a slow run counts it as the dismissal's
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  const reqs = [];
  page.on("request", (r) => { if (!r.url().startsWith("data:")) reqs.push(r.url()); });
  await page.locator("#ntbDismiss").click();
  await page.locator("#ntbGo").click();
  await expect(card(page)).toHaveCount(0);
  await expect(bell(page)).toBeVisible();
  await expect(bell(page)).toBeFocused();                                                  // focus moves to the bell, not the page top
  expect(await flag(page)).toBe("1");
  expect(reqs, "no network request from the dismissal").toEqual([]);
});

test("row 4 dismissed stays dismissed: reload, another page and back, sign out + in; another phone shows the card again", async ({ page, browser, baseURL }) => {
  await ntbHub(page);
  await page.locator("#ntbDismiss").click();
  await page.locator("#ntbGo").click();
  await expect(card(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.goto("events/");
  await page.goto("./");
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.goto("home/?tab=account");                                                    // sign out + sign in again
  await page.locator("#signOut").click();
  await expect(page).toHaveURL(/\/commons\/(account\/)?$/);
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page.locator("#hub")).toBeVisible();
  await expect(page.locator("#fyEmpty")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  // another phone = a fresh browser context: nothing stored there
  const other = await browser.newContext({ ...devices["iPhone 13"], baseURL, serviceWorkers: "block" });
  const p2 = await other.newPage();
  await ntbHub(p2);
  await expect(card(p2)).toHaveCount(1);
  await expect(bell(p2), "NTB2: the bell shows with the card").toBeVisible();
  await other.close();
});
