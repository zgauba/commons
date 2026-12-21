// NTB2 (docs/plans/NTB2-contract.md): iPhone Safari while the account already gets notifications on one of its devices;
// the bell shows together with the card; the ? Help button in the text colour. Screenshots: NTB_SHOTS=1 → docs/qa/ntb2/.
const { test, expect } = require("@playwright/test");
const { EP1, KEY1 } = require("./push-backend");
const { ntbHub, setFlag, bell, card, DEV, REASONS, UA } = require("./ntb-x");
const fs = require("fs");
const path = require("path");

const SHOTS = path.join(__dirname, "../../../docs/qa/ntb2");
async function shot(page, name, loc) {
  if (!process.env.NTB_SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await (loc || page).screenshot({ path: path.join(SHOTS, name + ".png") });
}

const T = {
  en: { title: "Your notifications go to the Commons app",
        key: "You've added Commons to the Home Screen on one of your devices, and notifications arrive there. To get them on this device too, add Commons to its Home Screen.",
        install: "Add Commons to your Home Screen",
        keyIos: "Notifications won't work until you add Commons to your Home Screen.",
        already: "Already added? Open Commons from your Home Screen.",
        wa: "Opened from WhatsApp? Open this page in Safari first." },
  ar: { title: "تصلك الإشعارات في تطبيق كومنز",
        key: "أضفت كومنز إلى الشاشة الرئيسية في أحد أجهزتك، والإشعارات تصل إليه. لتصلك على هذا الجهاز أيضًا، أضف كومنز إلى شاشته الرئيسية.",
        install: "أضِف كومنز إلى الشاشة الرئيسية",
        keyIos: "لن تعمل الإشعارات حتى تضيف كومنز إلى الشاشة الرئيسية.",
        already: "أضفته من قبل؟ افتح كومنز من الشاشة الرئيسية.",
        wa: "فتحت هذه الصفحة من واتساب؟ افتحها في سفاري أولاً." },
};
// the mobile project is an iPhone in Safari (not the Home Screen app): DEV.ios
const steps = (root) => root.locator("ul.ntbsteps > li");

for (const lang of ["en", "ar"]) {
  const t = T[lang];

  test(`row 1 iPhone Safari, the account gets notifications on another device: the card says so, then today's steps — ${lang}`, async ({ page }) => {
    const { calls } = await ntbHub(page, { lang, dev: DEV.ios, push: { endpoints: [EP1] } });
    const c = card(page);
    await expect(c.locator("b")).toHaveText(t.title);
    await expect(bell(page)).toBeVisible();
    expect(calls.filter((x) => x.name === "jc_push_status").length, "card and bell share one status read").toBe(1);
    await expect(c.locator(".ntbnote")).toHaveText(t.key);
    await expect(steps(c)).toHaveCount(5);
    await expect(steps(c).nth(0)).toContainText(t.install);
    await expect(steps(c).nth(3)).toHaveText(t.already);
    await expect(steps(c).nth(4)).toHaveText(t.wa);
    await shot(page, `card-elsewhere-${lang}`, page.locator("#foryou"));
  });

  test(`row 2 same case: the bell's window has the same key line and today's steps — ${lang}`, async ({ page }) => {
    await ntbHub(page, { lang, dev: DEV.ios, push: { endpoints: [EP1] } });
    await bell(page).click();
    const d = page.locator("dialog#ntbBellSheet");
    await expect(d).toHaveAttribute("open", "");
    await expect(d.locator(".ntbnote")).toHaveText(t.key);
    await expect(steps(d)).toHaveCount(5);
    await expect(steps(d).nth(3)).toHaveText(t.already);
    await expect(steps(d).nth(4)).toHaveText(t.wa);
    await shot(page, `bell-elsewhere-${lang}`);
  });

  test(`row 3 iPhone Safari, no device gets notifications: card and bell window as before — ${lang}`, async ({ page }) => {
    await ntbHub(page, { lang, dev: DEV.ios, push: { endpoints: [] } });
    const c = card(page);
    await expect(c.locator("b")).toHaveText(t.install);
    await expect(c.locator(".ntbnote")).toHaveText(t.keyIos);
    await expect(steps(c).nth(3)).toHaveText(t.already);
    await bell(page).click();
    const d = page.locator("dialog#ntbBellSheet");
    await expect(d.locator(".ntbnote")).not.toHaveText(t.key);
    await expect(steps(d).nth(3)).toHaveText(t.already);
  });

  test(`row 5 the ? Help button is in the text colour, not green; still a 30px circle — ${lang}`, async ({ page }) => {
    await ntbHub(page, { lang });
    for (const p of ["./", "events/"]) {
      await page.goto(p);
      const q = page.locator("#jcHelpBtn");
      await expect(q).toBeVisible();
      const { color, ink, accent, w, h } = await q.evaluate((n) => {
        const probe = (v) => { const i = document.createElement("i"); i.style.color = v; document.body.appendChild(i); const c = getComputedStyle(i).color; i.remove(); return c; };
        const r = n.getBoundingClientRect();
        return { color: getComputedStyle(n).color, ink: probe("var(--jc-ink)"), accent: probe("var(--jc-accent)"), w: r.width, h: r.height };
      });
      expect(color, p + ": the page's text colour").toBe(ink);
      expect(color, p + ": not green").not.toBe(accent);
      expect([Math.round(w), Math.round(h)], p).toEqual([30, 30]);
    }
    await shot(page, `header-${lang}`, page.locator(".topbar"));
  });
}

for (const r of REASONS) {
  test(`row 4 card and bell show together; Dismiss Anyway removes only the card: ${r}`, async ({ page }) => {
    await ntbHub(page, { dev: DEV[r] });
    await expect(card(page)).toHaveCount(1);
    await expect(bell(page)).toBeVisible();
    await page.locator("#ntbDismiss").click();
    await page.locator("#ntbGo").click();
    await expect(card(page)).toHaveCount(0);
    await expect(bell(page)).toBeVisible();
  });
}

test("row 4 notifications on for this device: neither card nor bell", async ({ page }) => {
  await ntbHub(page, { dev: { ua: UA.android, existing: { endpoint: EP1, key: KEY1 } }, push: { endpoints: [EP1] } });
  await expect(page.locator("#foryou")).toHaveAttribute("data-ahs-read", /^(ok|fail)$/);
  await expect.poll(() => page.evaluate(() => typeof jcPushStatus)).toBe("function");
  await expect(card(page)).toHaveCount(0);
  await expect(bell(page)).toHaveCount(0);
  await setFlag(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await expect(bell(page)).toHaveCount(0);
});

// Zeeshan 2026-12-21: "even out the gaps"
for (const lang of ["en", "ar"]) {
  test(`row 8 bell · ? · language evenly spaced — ${lang}`, async ({ page }) => {
    await ntbHub(page, { lang });
    for (const p of ["./", "events/"]) {
      await page.goto(p);
      await expect(bell(page)).toBeVisible();
      const [a, b] = await page.evaluate(() => {
        const r = ["ntbBell", "jcHelpBtn", "langBtn"].map((id) => document.getElementById(id).getBoundingClientRect())
          .sort((x, y) => x.left - y.left);
        return [r[1].left - r[0].right, r[2].left - r[1].right];
      });
      expect(Math.abs(a - b), `${p}: gaps ${a} vs ${b}`).toBeLessThanOrEqual(1);
    }
    await shot(page, `header-${lang}`, page.locator(".topbar"));
  });
}
