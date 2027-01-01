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
// LGH: Privacy Policy 1.2 and Terms 1.1, one date on both pages, in both languages
const STAMP = {
  privacy: ["Version 1.2 · Last updated: 1 January 2027", "الإصدار 1.2 · آخر تحديث: 1 يناير 2027"],
  terms: ["Version 1.1 · Last updated: 1 January 2027", "الإصدار 1.1 · آخر تحديث: 1 يناير 2027"],
};
for (const [doc, file, n] of [["privacy", "privacy-policy-draft.md", 15], ["terms", "terms-of-use-draft.md", 20]]) {
  test(`${doc}: English page has every section heading of the draft, in order, and makes no Supabase call`, async ({ page }) => {
    const sb = await open(page, doc);
    expect(await h2s(page)).toEqual(draftH2(file));
    expect((await h2s(page)).length).toBe(n);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("article.legal")).toContainText(STAMP[doc][0]);
    expect(sb).toEqual([]);
  });

  // ---------- row 2: Arabic, right to left ----------
  test(`${doc}: Arabic page is right-to-left with the same sections; the language button switches both ways`, async ({ page }) => {
    await open(page, doc, "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    expect((await h2s(page)).length).toBe(n);
    expect(await page.locator("article.legal h1").innerText()).toBe(doc === "privacy" ? "سياسة الخصوصية" : "شروط الاستخدام");
    await expect(page.locator("article.legal")).toContainText(STAMP[doc][1]);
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
  for (const s of ["Supabase", "India", "Cloudflare", "Mailtrap", "Railsware Products Studio LLC", "Resend", "United States", "OpenStreetMap", "Esri", "Apple, Google, Mozilla, Microsoft", "Healthchecks.io", "SIA Monkey See Monkey Do", "Latvia",
    "Activity record.", "Visit counts.", "How you found Commons.", "For You Seen marks", "Mac mini in the UAE"]) await expect(t).toContainText(s);
  await expect(t).not.toContainText("[[");
  await expect(t).not.toContainText("CONFIRM");
  await expect(t).not.toContainText("tick");
  await page.locator("#langBtn").click();
  for (const s of ["Supabase", "الهند", "Cloudflare", "Mailtrap", "Railsware Products Studio LLC", "Resend", "الولايات المتحدة", "OpenStreetMap", "Esri", "Healthchecks.io", "لاتفيا", "سجل النشاط.", "أعداد الزيارات.", "كيف وجدت كومنز.", "تمت المشاهدة", "Mac mini"]) await expect(t).toContainText(s);
});

// LGH-contract rows 2 and 3: what version 1.2 and Terms 1.1 newly say, one phrase each
const NEW_IN = {
  privacy: {
    en: { MK: "Marketplace admins see the reason and note of a report on a listing, never who sent it", P1: "Account emails at Mailtrap", P2: "Email digest: at Resend", P3: "for the person who runs Commons, with no people in them", P4: "A community admin acts on them, or after 180 days at the latest", P4b: "Never which home",
      P5a: "The total doesn't record who tapped", P5b: "Our database provider's own logs", P5c: "Queued notifications: 7 days. Daily totals of notifications sent and opened: 90 days. The random code of a tapped notification: 8 days", P6: "get a person's agreement before they add that person's number",
      P7a: "If a community admin removes you.", P7b: "your name on anything you logged for the Cats programme stay until the sign-in has not been used for 30 days",
      P6b: "a contact number on a page stays until a coordinator changes or removes it", P8: "Only coordinators and community admins see a cat's microchip number", P8b: "A chip can be registered to an owner elsewhere; Commons keeps no owner", H22a: "the problems you marked as solved", H22b: "a note that only the cat team reads" },
    ar: { MK: "سبب البلاغ عن إعلان وملاحظته، ولا يرون أبداً من أرسله", P1: "رسائل الحساب لدى Mailtrap", P2: "الملخص بالبريد: لدى Resend", P3: "لمن يدير كومنز، لا أشخاص فيها", P4: "أو بعد 180 يوماً على الأكثر",
      P5b: "سجلات مزوّد قاعدة البيانات نفسه", P5c: "الإشعارات المنتظرة: 7 أيام. الإجماليات اليومية للإشعارات المرسلة والمفتوحة: 90 يوماً. الرمز العشوائي لإشعار ضُغط عليه: 8 أيام", P6: "ورقم التواصل في صفحة من صفحات الإرشادات",
      P7a: "إذا أزالك مدير المجتمع.", P7b: "واسمك على ما سجّلته لبرنامج القطط فتبقى حتى يمر 30 يوماً",
      P6b: "رقم التواصل في صفحة حتى يغيّره منسّق أو يزيله", P8b: "ولا يحتفظ كومنز بأي مالك", P8: "ولا يرى رقم شريحة القطة إلا المنسّقون ومشرفو المجتمع", H22a: "والمشكلات التي حددتها كمحلولة", H22b: "وملاحظة لا يقرؤها إلا فريق القطط" },
  },
  terms: { en: { T1: "remove a member from Commons", T2: "One account per person in each community." }, ar: { T1: "وإزالة عضو من كومنز", T2: "حساب واحد لكل شخص في كل مجتمع." } },
};
for (const doc of ["privacy", "terms"]) for (const lang of ["en", "ar"]) test(`LGH: ${doc} says what this version adds (${lang})`, async ({ page }) => {
  await open(page, doc, lang);
  const t = (await page.locator("article.legal").innerText()).replace(/\s+/g, " ");
  expect(Object.entries(NEW_IN[doc][lang]).filter(([, s]) => !t.includes(s)).map(([k]) => k)).toEqual([]);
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

// CNS replaced the 'By joining, you agree' line with the required tick box (its tests: cns-consent.spec.js)
test("join screen, create-account step: the tick box links to both pages; the old 'By joining' line is gone", async ({ page }) => {
  await stubBackend(page, { rpc: {} });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await expect(page.locator("#legAgree")).toHaveCount(0);
  await expect(page.locator("#view")).not.toContainText("By joining");
  const box = page.locator("label.check:has(#cnsJoin)");
  const [pop] = await Promise.all([page.waitForEvent("popup"), box.locator("a").nth(0).click()]);
  await expect(pop.locator("article.legal h1")).toHaveText("Privacy Policy");
  await expect(page.locator("#cnsJoin")).not.toBeChecked();                 // following the link doesn't tick the box
});

test("privacy section 5: the rows under 'Members of your community' share one card", async ({ page }) => {
  await open(page, "privacy");
  const card = page.locator(".legrow", { hasText: "Members of your community" });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Your listings, with your home and your WhatsApp number");
  // TAP: neighbours get pick-one and yes/no answers, never typed ones; the page and the draft say the same
  const line = "Your home on events you sign up to, with your pick-one and yes/no answers and your note.";
  await expect(card).toContainText(line);
  expect(fs.readFileSync(path.join(DRAFTS, "privacy-policy-draft.md"), "utf8")).toContain(line);
  // the Arabic names the two kinds of question as the event editor does
  const [one, yesNo] = await page.evaluate(() => [jcT("ed_q_t_enum", "ar"), jcT("ed_q_t_bool", "ar")]);
  await open(page, "privacy", "ar");
  await expect(page.locator(".legrow", { hasText: "أعضاء مجتمعك" }))
    .toContainText(`مع إجاباتك عن أسئلة "${one}" و"${yesNo}" وملاحظتك.`);
});

test("privacy section 3: feedback contact is email, WhatsApp or both (FCB); the page and the draft say the same", async ({ page }) => {
  const line = "a link to your account, from which your current account email is read (no copy is kept), the WhatsApp number you typed, or both.";
  await open(page, "privacy");
  await expect(page.locator("article.legal")).toContainText(line);
  expect(fs.readFileSync(path.join(DRAFTS, "privacy-policy-draft.md"), "utf8")).toContain(line);
  await open(page, "privacy", "ar");
  await expect(page.locator("article.legal")).toContainText("(دون الاحتفاظ بنسخة منه)، أو رقم واتساب الذي كتبته، أو كلاهما.");
});

test("privacy: parcel alerts (PN): what is kept, who sees it and for how long; the page and the draft say the same", async ({ page }) => {
  const lines = ["A parcel alert you send: your home, the home it is for, which account sent it, when, and your WhatsApp number if you add one",
    "or when the first member of a new household arrives", "A WhatsApp number on it is deleted at once when someone taps Got It or Undo, or when you leave that home or delete your account",
    "A number on a parcel alert goes straight away",
    "on a parcel alert you send: only the members of the home the parcel is for. Never your name",
    "its record is deleted in the next daily clean-up, up to a day later", "its record is kept until a day has passed since it was sent",
    "Backups keep their copies for up to 14 days"];
  const draft = fs.readFileSync(path.join(DRAFTS, "privacy-policy-draft.md"), "utf8");
  await open(page, "privacy");
  for (const l of lines) { await expect(page.locator("article.legal")).toContainText(l); expect(draft).toContain(l); }
  await open(page, "privacy", "ar");
  for (const l of ["تنبيه طرد ترسله: منزلك", "يراه أفراد المنزل الموجّه إليه الطرد فقط", "ويُحذف سجله في التنظيف اليومي التالي", "ورقم واتساب الخاص بك إن أضفته", "أما الرقم في تنبيه طرد فيُحذف فوراً"]) await expect(page.locator("article.legal")).toContainText(l);
});

// R8: what version 1.2 adds: the digest, reports on places, notification totals, Mailtrap, removal by an admin
test("privacy 1.2 and terms 1.1: the new lines are on the page and in the draft, EN and AR", async ({ page }) => {
  const both = { privacy: [["Email digest (optional)", "How many homes said the same about a place, and when. Never which home", "The total doesn't record who tapped",
      "Sends account emails, such as a password reset", "Email digest: your settings", "If a community admin removes you."],
    ["الملخص بالبريد (اختياري)", "ترسل بريد الحساب، مثل إعادة تعيين كلمة المرور", "الملخص بالبريد: إعداداتك", "إذا أزالك مدير المجتمع."]],
  terms: [["One account per person in each community."], ["حساب واحد لكل شخص في كل مجتمع."]] };
  for (const [doc, file] of [["privacy", "privacy-policy-draft.md"], ["terms", "terms-of-use-draft.md"]]) {
    const draft = fs.readFileSync(path.join(DRAFTS, file), "utf8");
    await open(page, doc);
    for (const l of both[doc][0]) { await expect(page.locator("article.legal")).toContainText(l); expect(draft, l).toContain(l); }
    await page.locator("#langBtn").click();
    for (const l of both[doc][1]) await expect(page.locator("article.legal")).toContainText(l);
    await page.evaluate(() => localStorage.clear());
  }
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
// LEG-contract (Zeeshan 2026-12-18): back to the tick-box wording once the box ships (CNS-contract row 5)
test("tick-box wording is back: Terms intro and Privacy section 7, EN and AR; 'By joining, you agree' gone", async ({ page }) => {
  await open(page, "terms");
  await expect(page.locator("article.legal")).toContainText("These are the rules for using Commons. You accept them when you tick the box on the join screen. If you do not agree with them, do not join.");
  await expect(page.locator("article.legal")).not.toContainText("By joining, you agree");
  await open(page, "privacy");
  await expect(page.locator("article.legal")).toContainText("When you join, you are asked to confirm that you have read this policy, including this section.");
  await expect(page.locator("article.legal")).not.toContainText("By joining, you agree");
  await expect(page.locator("article.legal")).toContainText("The record of what you agreed to (version and time)");
  await expect(page.locator("article.legal")).toContainText("the version of this policy and the Terms you were shown, and the time");
  await open(page, "terms", "ar");
  await expect(page.locator("article.legal")).toContainText("تقبلها عندما تضع علامة في المربع على شاشة الانضمام.");
  await expect(page.locator("article.legal")).not.toContainText("بانضمامك فإنك توافق");
  await open(page, "privacy", "ar");
  await expect(page.locator("article.legal")).toContainText("وعند انضمامك يُطلب منك أن تؤكد أنك قرأت هذه السياسة، بما فيها هذا القسم.");
  await expect(page.locator("article.legal")).toContainText("سجل ما وافقت عليه (النسخة والوقت)");
});
