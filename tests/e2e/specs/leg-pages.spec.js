// LEG — the Privacy Policy and Terms of Use pages (docs/plans/LEG-contract.md rows 1-4).
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend } = require("./stub");

const DRAFTS = path.join(__dirname, "../../../docs/legal");
const draftH2 = (f) => fs.readFileSync(path.join(DRAFTS, f), "utf8").split("\n").filter((l) => /^## /.test(l)).map((l) => l.slice(3).trim());

async function open(page, doc, lang) {
  if (lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const sb = [];
  page.on("request", (r) => { if (/supabase\.co/.test(r.url())) sb.push(r.url()); });
  await page.goto("legal/" + doc + "/");
  await expect(page.locator("article.legal h1")).toBeVisible();
  return sb;
}
const h2s = (page) => page.locator("article.legal h2").allInnerTexts();

// ---------- row 1: English, every draft heading in order, no network ----------
for (const [doc, file, n] of [["privacy", "privacy-policy-draft.md", 15], ["terms", "terms-of-use-draft.md", 20]]) {
  test(`${doc}: English page has every section heading of the draft, in order, and makes no Supabase call`, async ({ page }) => {
    const sb = await open(page, doc);
    expect(await h2s(page)).toEqual(draftH2(file));
    expect((await h2s(page)).length).toBe(n);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("article.legal")).toContainText("Last updated: 18 December 2026");
    expect(sb).toEqual([]);
  });

  // ---------- row 2: Arabic, right to left ----------
  test(`${doc}: Arabic page is right-to-left with the same sections; the language button switches both ways`, async ({ page }) => {
    await open(page, doc, "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    expect((await h2s(page)).length).toBe(n);
    expect(await page.locator("article.legal h1").innerText()).toBe(doc === "privacy" ? "سياسة الخصوصية" : "شروط الاستخدام");
    await expect(page.locator("article.legal")).toContainText("آخر تحديث: 18 ديسمبر 2026");
    await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("article.legal h1")).toHaveText(doc === "privacy" ? "Privacy Policy" : "Terms of Use");
    await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });
}

// ---------- row 3: processors, countries, MET paragraphs ----------
test("privacy: names every processor and country, the MET paragraphs and the For You Seen marks, EN and AR", async ({ page }) => {
  await open(page, "privacy");
  const t = page.locator("article.legal");
  for (const s of ["Supabase", "India", "Cloudflare", "Resend", "United States", "OpenStreetMap", "Esri", "Apple, Google, Mozilla, Microsoft", "Healthchecks.io", "SIA Monkey See Monkey Do", "Latvia",
    "Activity record.", "Visit counts.", "How you found Commons.", "For You Seen marks", "Mac mini in the UAE"]) await expect(t).toContainText(s);
  await expect(t).not.toContainText("[[");
  await expect(t).not.toContainText("CONFIRM");
  await expect(t).not.toContainText("tick");
  await expect(t).not.toContainText("asked to confirm");
  await page.locator("#langBtn").click();
  for (const s of ["Supabase", "الهند", "Cloudflare", "Resend", "الولايات المتحدة", "OpenStreetMap", "Esri", "Healthchecks.io", "لاتفيا", "سجل النشاط.", "أعداد الزيارات.", "كيف وجدت كومنز.", "تمت المشاهدة", "Mac mini"]) await expect(t).toContainText(s);
});

// ---------- row 4: links ----------
test("each page links to the other, back to Commons, and the policy links to the terms", async ({ page }) => {
  await open(page, "privacy");
  await expect(page.locator("#legOther")).toHaveAttribute("href", "../terms/");
  await expect(page.locator("article.legal a[href='../terms/']").first()).toBeVisible();
  await page.locator("#legOther").click();
  await expect(page.locator("article.legal h1")).toHaveText("Terms of Use");
  await expect(page.locator("#legOther")).toHaveAttribute("href", "../privacy/");
  await expect(page.locator("article.legal a[href='../privacy/']").first()).toBeVisible();
  await expect(page.locator("#toHome")).toHaveAttribute("href", "../../");
});

test("join screen, create-account step: 'By joining, you agree to…' links to both pages, EN and AR", async ({ page }) => {
  for (const lang of ["en", "ar"]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: {} });
    await page.goto("account/?view=join");
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#go").click();
    const line = page.locator("#legAgree");
    await expect(line).toBeVisible();
    await expect(line.locator("a")).toHaveCount(2);
    await expect(line.locator("a").nth(0)).toHaveAttribute("href", "../legal/privacy/");
    await expect(line.locator("a").nth(1)).toHaveAttribute("href", "../legal/terms/");
    await expect(line.locator("a").nth(0)).toHaveAttribute("target", "_blank");
    if (lang === "en") {
      await expect(line).toHaveText("By joining, you agree to the Privacy Policy and the Terms of Use.");
      const [pop] = await Promise.all([page.waitForEvent("popup"), line.locator("a").nth(0).click()]);
      await expect(pop.locator("article.legal h1")).toHaveText("Privacy Policy");
    } else {
      await expect(line).toContainText("سياسة الخصوصية");
    }
    await page.goto("about:blank");
  }
});

test("privacy section 5: the rows under 'Members of your community' share one card", async ({ page }) => {
  await open(page, "privacy");
  const card = page.locator(".legrow", { hasText: "Members of your community" });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Your listings, with your home and your WhatsApp number");
});

// ---------- footer (shared change L1): the links are on every page, EN and AR ----------
for (const [lang, page_, priv, terms] of [["en", "account/", "Privacy Policy", "Terms of Use"], ["ar", "pets/", "سياسة الخصوصية", "شروط الاستخدام"]]) {
  test(`footer on ${page_} (${lang}): Privacy and Terms links reach the pages`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: {} });
    await page.goto(page_);
    await expect(page.locator("#ftPrivacy")).toHaveText(priv);
    await expect(page.locator("#ftTerms")).toHaveText(terms);
    await page.locator("#ftTerms").click();
    await expect(page).toHaveURL(/legal\/terms\/$/);
    await expect(page.locator("article.legal h1")).toHaveText(terms);
  });
}
test("tick-box wording is gone: Terms and Privacy say 'By joining, you agree'", async ({ page }) => {
  await open(page, "terms");
  await expect(page.locator("article.legal")).toContainText("By joining, you agree to them.");
  await expect(page.locator("article.legal")).not.toContainText("tick");
});
