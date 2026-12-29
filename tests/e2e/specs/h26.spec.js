// H26 — Halloween 2026 as a past event in Jubail: the Past card and The Numbers with every season total
// (contract docs/plans/H26-contract.md rows 3–6). Fixture = the live row after migration 20261217120000.
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { h26Backend, H26_ID, eventsBackend, signIn, PAST_ID } = require("./backends");

const bars = (page) => page.locator("#view .bars").evaluateAll((bs) =>
  bs.map((b) => [...b.querySelectorAll(".bar")].map((r) => r.querySelector("span").textContent + " " + r.querySelector("em").textContent)));
const groups = (page) => page.locator("#view h2.group").allTextContents();

test("H26 row 3: Past shows the Halloween 2026 card — 🎃, 124 homes, See the numbers, no sign-up of mine", async ({ page }) => {
  await stubBackend(page, { rpc: h26Backend().rpc });
  await signIn(page);
  await page.goto("events/");
  const card = page.locator('[data-event="halloween-2026"] a.evcard');
  await expect(card).toHaveAttribute("data-look", "halloween");
  await expect(card.locator(".mark")).toHaveText("🎃");
  await expect(card.locator("b")).toHaveText("🎃 Halloween 2026");
  await expect(card.locator("small")).toHaveText("Sat 31 Oct · 124 homes in");             // nothing about taking part
  await expect(card.locator(".evmore")).toHaveText("See the numbers ›");
  await expect(card).toHaveAttribute("href", "?id=" + H26_ID);
});

test("H26 row 4: The Numbers (EN) shows every season total", async ({ page }) => {
  await stubBackend(page, { rpc: h26Backend().rpc });
  await signIn(page);
  await page.goto("events/");
  await page.locator("#evPast summary").click();                          // EVL: past events are folded
  await page.locator('[data-event="halloween-2026"] a.evcard').click();
  await expect(page.locator("h1")).toHaveText("Halloween 2026");
  await expect(page.locator("#view .sub")).toHaveText("The Numbers · Sat 31 Oct");         // RB3-c: the weekday
  await expect(page.locator("html")).toHaveAttribute("data-look", "halloween");
  const big = page.locator("#view .big");
  await expect(big).toHaveCount(3);
  await expect(big.nth(0).locator("b")).toHaveText(["124", "5", "33"]);
  await expect(big.nth(0).locator("span")).toHaveText(["homes", "villages", "out of treats by the end"]);
  expect(await groups(page)).toEqual(["Participation by Village", "By Home Type", "What will you hand out?",
    "On the night, treats are…", "Kids should come to…", "On the Night", "Sign-ups"]);
  expect(await bars(page)).toEqual([
    ["Souk Al Jubail 44", "Nad Al Dhabi 31", "Seef Al Jubail 26", "Ain Al Maha 21", "Marfaa Al Jubail 2", "Bada Al Jubail 0"],
    ["Villa 96", "Townhouse 28", "Apartment 0"],
    ["Candy only 102", "Both — candy and non-food 19", "Non-food treats only (allergy-friendly) 3"],
    ["Handed out in person 86", "Self-serve — left out for visitors 38"],
    ["Front gate 111", "Garden gate (park side) 8", "Both gates 5"],
  ]);
  await expect(big.nth(1).locator("b")).toHaveText(["355", "4,947", "175"]);
  await expect(big.nth(1).locator("span")).toHaveText(["visitors", "map loads", "in the busiest hour (17:00)"]);
  await expect(big.nth(2).locator("b")).toHaveText(["127", "3", "128"]);
  await expect(big.nth(2).locator("span")).toHaveText(["sign-ups", "removed", "most homes on the map at once"]);
  await expect(page.locator("#view p.help")).toHaveText(["22 homes offered non-food treats (teal pumpkin)",
    "Sign-ups 4 Oct – 31 Oct", "Hand-recorded from the original Halloween site."]);
});

test("H26 row 5: The Numbers in Arabic (RTL): Arabic words, same numbers, no English question or answer words", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jc_lang", "ar"));
  await stubBackend(page, { rpc: h26Backend().rpc });
  await signIn(page);
  await page.goto("events/?id=" + H26_ID);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("الهالوين 2026");
  const big = page.locator("#view .big");
  await expect(big.nth(0).locator("b")).toHaveText(["124", "5", "33"]);
  await expect(big.nth(1).locator("b")).toHaveText(["355", "4,947", "175"]);
  await expect(big.nth(1).locator("span")).toHaveText(["زائراً", "مرة فُتحت فيها الخريطة", "في ساعة الذروة (17:00)"]);
  await expect(big.nth(2).locator("b")).toHaveText(["127", "3", "128"]);
  await expect(big.nth(2).locator("span")).toHaveText(["تسجيلاً", "أُزيلت", "أكبر عدد من المنازل على الخريطة في وقت واحد"]);
  expect(await groups(page)).toEqual(["المشاركة حسب القرية", "حسب نوع المنزل", "ماذا ستوزّع؟",
    "في تلك الليلة، توزَّع الحلوى…", "على الأطفال القدوم إلى…", "في تلك الليلة", "التسجيلات"]);
  expect(await bars(page)).toEqual([
    ["سوق الجبيل 44", "ند الظبي 31", "سيف الجبيل 26", "عين المها 21", "مرفأ الجبيل 2", "بدع الجبيل 0"],
    ["فيلا 96", "تاون هاوس 28", "شقة 0"],
    ["حلوى فقط 102", "الاثنان — حلوى وهدايا غير غذائية 19", "هدايا غير غذائية فقط (مناسبة لمن لديهم حساسية) 3"],
    ["باليد 86", "خدمة ذاتية — تُترك للزوار 38"],
    ["البوابة الأمامية 111", "بوابة الحديقة (جهة المنتزه) 8", "البوابتان 5"],
  ]);
  await expect(page.locator("#view p.help")).toHaveText(["22 منزلاً قدّمت هدايا غير غذائية (اليقطينة الفيروزية)",
    "التسجيل من 4 أكتوبر إلى 31 أكتوبر", "سُجّلت يدوياً من موقع الهالوين الأصلي."]);
  const text = await page.locator("#view").innerText();
  for (const en of ["Candy", "Handed out", "Front gate", "What will you", "Kids should", "visitors", "map loads", "Sign-ups", "sign-ups", "removed", "most homes", "teal", "Oct"]) {
    expect(text, en).not.toContain(en);
  }
});

test("H26 row 6: an archived event without hand-recorded traffic shows none of the new sections; villages count unchanged", async ({ page }) => {
  await stubBackend(page, { rpc: eventsBackend().rpc });
  await signIn(page);
  await page.goto("events/?id=" + PAST_ID);
  await expect(page.locator("h1")).toHaveText("Halloween 2026");
  await expect(page.locator("#view .big")).toHaveCount(1);
  await expect(page.locator("#view .big b")).toHaveText(["124", "3", "33"]);
  expect(await groups(page)).not.toContain("On the Night");
  expect(await groups(page)).not.toContain("Sign-ups");
  await expect(page.locator("#view p.help")).toHaveText(["Hand-recorded from the original Halloween site."]);
});
