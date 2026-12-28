// ISI (docs/plans/ISI-contract.md rows 1–4, 6, 7): what the install steps must say and show, one list for every place
// they appear (install page, sign-up step, Notifications, the bell's window, My Home's "Save Commons as an app").
// Pictures: SHOT_DIR=<folder> writes <name>-dark.png and <name>-light.png.
const fs = require("fs");
const path = require("path");
const { expect } = require("@playwright/test");

// the words each phone's steps must hold, read without the icons
const WORDS = {
  en: {
    iphone: ["tap Share", "No Share button? Tap the menu beside the address first: three lines or three dots.", "Add to Home Screen", "View More", "Open as Web App", "tap Add."],
    android: ["Tap More beside the address.", "Tap Install and create shortcut, then Install.", "On older versions: Add to Home screen or Install app."],
    samsung: ["Tap the menu: three dots or three lines.", "Tap Add page to, then Home screen.", "On some versions: Add to Home screen."],
    desktop: ["Use the install icon at the end of the address bar"],
  },
  ar: {
    iphone: ["اضغط مشاركة", "لا ترى زر المشاركة؟ اضغط أولاً القائمة بجانب العنوان: ثلاثة خطوط أو ثلاث نقاط.", "إضافة إلى الشاشة الرئيسية", "عرض المزيد", "فتح كتطبيق ويب", "ثم اضغط إضافة."],
    android: ["اضغط المزيد بجانب العنوان.", "اضغط التثبيت وإنشاء اختصار، ثم تثبيت.", "في الإصدارات الأقدم: إضافة إلى الشاشة الرئيسية أو تثبيت التطبيق."],
    samsung: ["اضغط القائمة: ثلاث نقاط أو ثلاثة خطوط.", "اضغط إضافة الصفحة إلى، ثم الشاشة الرئيسية.", "في بعض الإصدارات: إضافة إلى الشاشة الرئيسية."],
    desktop: ["استخدم أيقونة التثبيت في نهاية شريط العنوان"],
  },
};
// every icon, in order, with the word it follows
const ICONS = {
  en: {
    iphone: [["share", "Share"], ["lines", "lines"], ["dots", "dots"], ["add", "Screen"], ["app", "icon"]],
    android: [["more", "More"], ["install", "shortcut"], ["app", "icon"]],
    samsung: [["more", "dots"], ["lines", "lines"], ["app", "icon"]],
    desktop: [["install", "icon"]],
  },
  ar: {
    iphone: [["share", "مشاركة"], ["lines", "خطوط"], ["dots", "نقاط"], ["add", "الرئيسية"], ["app", "الجديدة"]],
    android: [["more", "المزيد"], ["install", "اختصار"], ["app", "الجديدة"]],
    samsung: [["more", "نقاط"], ["lines", "خطوط"], ["app", "الجديدة"]],
    desktop: [["install", "التثبيت"]],
  },
};
const OLD = { en: /square with an arrow|[⋮☰]/, ar: /المربع|[⋮☰]/ };

/* scope = the element holding one phone's steps. o.noApp: this place has no "open it from the new icon" step */
async function checkSteps(scope, lang, phone, o = {}) {
  const icons = scope.locator(".stepi"), where = `${lang} ${phone}`;
  const want = ICONS[lang][phone].filter(([k]) => !(o.noApp && k === "app"));
  await expect(icons, where).toHaveCount(want.length);
  if (want.some(([k]) => k === "app")) {                                  // the real app icon, and it loads
    await expect(scope.locator("img"), where).toHaveCount(1);
    await expect(scope.locator("img")).toHaveAttribute("src", /\/assets\/app-icons\/icon-192\.png$/);
    await expect.poll(() => scope.locator("img").evaluate((i) => i.naturalWidth), where).toBe(192);
  } else await expect(scope.locator("img"), where).toHaveCount(0);

  const got = await icons.evaluateAll((all) => all.map((i) => {
    const w = i.parentElement, r = document.createRange();
    r.setStart(w, 0); r.setEndBefore(i);
    const a = r.getClientRects()[0], b = i.getBoundingClientRect(), rtl = getComputedStyle(w).direction === "rtl";
    return {
      icon: [i.dataset.icon, r.toString()],
      silent: i.tagName === "IMG" ? i.getAttribute("alt") === "" : i.getAttribute("aria-hidden") === "true",
      drawn: b.width >= 14 && b.height >= 14,
      sameLine: b.top < a.bottom && b.bottom > a.top,
      after: rtl ? b.right <= a.left + 1 : b.left >= a.right - 1,          // after its word, in reading order
      flipped: getComputedStyle(i).transform !== "none",
      kept: getComputedStyle(w).whiteSpace === "nowrap",                   // the word and its icon never part, at any width
    };
  }));
  expect(got.map((g) => g.icon), where).toEqual(want);
  for (const g of got) expect(g, where).toMatchObject({ silent: true, drawn: true, sameLine: true, after: true, flipped: false, kept: true });

  // the words alone, as a screen reader gets them
  const said = await scope.evaluate((n) => {
    const c = n.cloneNode(true);
    c.querySelectorAll(".stepi").forEach((i) => i.remove());
    return c.textContent.replace(/\s+/g, " ");
  });
  for (const w of WORDS[lang][phone]) expect(said, where).toContain(w);
  expect(said, where).not.toMatch(OLD[lang]);
  expect(said, where + ": no raw marker").not.toMatch(/[{}]|\*\*/);
}

async function shot(page, name) {
  if (!process.env.SHOT_DIR) return;
  fs.mkdirSync(process.env.SHOT_DIR, { recursive: true });
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode });
    await page.screenshot({ path: path.join(process.env.SHOT_DIR, `${name}-${mode}.png`), fullPage: true, animations: "disabled" });
  }
}

module.exports = { WORDS, ICONS, checkSteps, shot };
