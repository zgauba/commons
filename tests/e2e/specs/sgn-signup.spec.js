// SGN — sign-up order, step counter, simpler copy (docs/plans/SGN-contract.md rows 1-6).
// Create Your Account (Step 1) → Your Home (2) → Pin (3) → Stay in the loop (4, last), with the counter on each
// screen; step 4 skipped only when this device is already on or the server has no key, and then the counter says 3.
const { test, expect } = require("@playwright/test");
const { HOME_V12, HOME_V12_NO_PIN } = require("./stub");
const { EP1, KEY1 } = require("./push-backend");
const { sgnBackend, toAccountStep, createAccount, claimHome, savePin, atCommonsHome } = require("./sgn-flow");

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const step = (page) => page.locator("#sgnStep");
const h1 = (page) => page.locator("h1");
const TOKEN = "abcdefghijklmnop1234";

async function signIn(page, next) {
  await page.goto("account/" + (next ? "?next=" + encodeURIComponent(next) : ""));
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
}

// ---------- row 1: the order, with the counter on each screen ----------
test("row 1: account (1 of 4) → Your Home (2 of 4) → Pin (3 of 4) → Stay in the loop (4 of 4) → the Commons home", async ({ page }) => {
  await sgnBackend(page, {}, { ua: ANDROID });
  await toAccountStep(page);
  await expect(step(page)).toHaveText("Step 1 of 4");
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  // straight on to Your Home: never Stay in the loop before it
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  await expect(h1(page)).toHaveText("Your Home");
  await expect(page.locator("#loop")).toHaveCount(0);
  await expect(step(page)).toHaveText("Step 2 of 4 — village, type, number");
  await claimHome(page);
  await expect(h1(page)).toHaveText("Pin Your Home");
  await expect(step(page)).toHaveText("Step 3 of 4 — your home on the map");
  await savePin(page);
  await expect(h1(page)).toHaveText("Stay in the loop");
  await expect(step(page)).toHaveText("Step 4 of 4");
  await expect(page.locator("#loopOn")).toBeVisible();
  await page.locator("#loopLater").click();
  await atCommonsHome(page);                                                 // FRM-d row 10: sign-up ends on the Commons home
  await expect(step(page)).toHaveCount(0);
});

test("row 1: Arabic counters on all four screens, right-to-left", async ({ page }) => {
  await sgnBackend(page, {}, { ua: ANDROID }, "ar");
  await toAccountStep(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(step(page)).toHaveText("الخطوة 1 من 4");
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(step(page)).toHaveText("الخطوة 2 من 4 — القرية والنوع والرقم");
  await claimHome(page);
  await expect(step(page)).toHaveText("الخطوة 3 من 4 — منزلك على الخريطة");
  await savePin(page);
  await expect(h1(page)).toHaveText("ابقَ على اطلاع");
  await expect(step(page)).toHaveText("الخطوة 4 من 4");
});

// ---------- row 2: step 4 has no "See the steps" link; shown once ----------
test("row 2: step 4 has no See the steps link (iPhone Safari), and changing a pin later never shows it", async ({ page }) => {
  await sgnBackend(page, {});
  await createAccount(page);
  await claimHome(page);
  await savePin(page);
  await expect(h1(page)).toHaveText("Stay in the loop");
  await expect(page.locator("#loop ol.ahssteps > li")).toHaveCount(3);       // the steps are right there
  await expect(page.locator('#loop a[href$="help/install/"]')).toHaveCount(0);
  await expect(page.locator("#loop")).not.toContainText("See the steps");
  await page.locator("#loopLater").click();
  await atCommonsHome(page);                                                 // FRM-d row 10
  await page.goto("home/?view=pin");                                         // move an existing pin
  await expect(step(page)).toHaveCount(0);
  await savePin(page);
  await expect(page.locator(".homehead")).toBeVisible();
  await expect(page.locator("#loop")).toHaveCount(0);
});

// ---------- row 3: the skip rule, and a counter that never promises step 4 ----------
for (const [what, back, dev] of [
  ["this device already on", { endpoints: [EP1] }, { ua: ANDROID, existing: { endpoint: EP1, key: KEY1 } }],
  ["no push key on the server", { key: null }, { ua: ANDROID }],
]) {
  test(`row 3: ${what} → Your Home "2 of 3", Pin "3 of 3", then the Commons home (no step 4)`, async ({ page }) => {
    await sgnBackend(page, back, dev);
    await createAccount(page);
    await expect(step(page)).toHaveText("Step 2 of 3 — village, type, number");
    await claimHome(page);
    await expect(step(page)).toHaveText("Step 3 of 3 — your home on the map");
    await savePin(page);
    await atCommonsHome(page);                                               // FRM-d row 10
    await expect(page.locator("#loop")).toHaveCount(0);
  });
}

test("row 3: a failed status read still counts 4 and shows step 4 without Turn On", async ({ page }) => {
  await sgnBackend(page, { over: { jc_push_status: () => ({ status: 500, body: { message: "boom" } }) } }, { ua: ANDROID });
  await createAccount(page);
  await expect(step(page)).toHaveText("Step 2 of 4 — village, type, number");
  await claimHome(page);
  await savePin(page);
  await expect(step(page)).toHaveText("Step 4 of 4");
  await expect(page.locator("#loopOn")).toHaveCount(0);
});

test("row 3: a status read that never answers does not hold Your Home: 2 of 4, step 4 without Turn On", async ({ page }) => {
  await sgnBackend(page, { over: { jc_push_status: () => new Promise(() => {}) } }, { ua: ANDROID });
  await createAccount(page);
  // the page gives up on the read after 4 s (code review M1); waited for, never slept
  await expect(step(page)).toHaveText("Step 2 of 4 — village, type, number", { timeout: 10000 });
  await claimHome(page);
  await savePin(page);
  await expect(step(page)).toHaveText("Step 4 of 4");
  await expect(page.locator("#loopOn")).toHaveCount(0);
});

// ---------- row 4: every entry follows the same order ----------
test("row 4a: join retry (signed in, not a member) → Your Home 2 of 4 → Pin → step 4", async ({ page }) => {
  await sgnBackend(page, {}, { ua: ANDROID });
  await signIn(page);
  await expect(page.locator("#code")).toBeVisible();
  await expect(step(page)).toHaveCount(0);                                   // the code screen is not counted
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(step(page)).toHaveText("Step 2 of 4 — village, type, number");
  await claimHome(page);
  await savePin(page);
  await expect(step(page)).toHaveText("Step 4 of 4");
});

test("row 4b: an existing member with no home signs in → Your Home 2 of 4 → Pin 3 of 4 → step 4", async ({ page }) => {
  await sgnBackend(page, { member: true }, { ua: ANDROID });
  await signIn(page);
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  await expect(step(page)).toHaveText("Step 2 of 4 — village, type, number");
  await claimHome(page);
  await expect(step(page)).toHaveText("Step 3 of 4 — your home on the map");
  await savePin(page);
  await expect(h1(page)).toHaveText("Stay in the loop");
  await expect(step(page)).toHaveText("Step 4 of 4");
});

test("row 4c: an invitee: account 1 of 3 → Join this home? 2 of 3 → step 4 3 of 3 → My Home → Household, joined", async ({ page }) => {
  await sgnBackend(page, {}, { ua: ANDROID });
  await toAccountStep(page, "../home/?invite=" + TOKEN);
  await expect(step(page)).toHaveText("Step 1 of 3");
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(h1(page)).toHaveText("Household Invite");
  await expect(step(page)).toHaveText("Step 2 of 3");
  await page.locator("#cnsHome").check();
  await page.locator("#inviteYes").click();
  await expect(h1(page)).toHaveText("Stay in the loop");
  await expect(step(page)).toHaveText("Step 3 of 3");
  await page.locator("#loopLater").click();
  await expect(page).toHaveURL(/tab=household/);
  await expect(page.locator("#msg")).toHaveText("You've joined Villa 12.");
});

test("row 4c: an invitee who says Not Now → Your Home 2 of 4", async ({ page }) => {
  await sgnBackend(page, {}, { ua: ANDROID });
  await createAccount(page, "../home/?invite=" + TOKEN);
  await expect(step(page)).toHaveText("Step 2 of 3");
  await page.locator("#inviteNo").click();
  await expect(h1(page)).toHaveText("Your Home");
  await expect(step(page)).toHaveText("Step 2 of 4 — village, type, number");
});

test("row 4d: an existing member with a pinned home signs in: no counter, no step 4", async ({ page }) => {
  await sgnBackend(page, { member: true, home: HOME_V12 }, { ua: ANDROID });
  await signIn(page, "../home/");
  await expect(page.locator(".homehead")).toBeVisible();
  await expect(step(page)).toHaveCount(0);
  await expect(page.locator("#loop")).toHaveCount(0);
});

// ---------- row 5: the Create Your Account form copy ----------
for (const [lang, L] of [
  ["en", { email: "Email*", pw: "Password (8+ characters)*", name: "Your name*", req: "*Required",
           box: "I have read the Privacy Policy and agree to the Terms of Use" }],
  ["ar", { email: "البريد الإلكتروني*", pw: "كلمة المرور (8 أحرف على الأقل)*", name: "اسمك*", req: "*مطلوب",
           box: "قرأت سياسة الخصوصية وأوافق على شروط الاستخدام" }],
]) {
  test(`row 5 (${lang}): every field starred, *Required last in the form, no name explanation, the short box`, async ({ page }) => {
    await sgnBackend(page, {}, {}, lang === "ar" ? "ar" : undefined);
    await toAccountStep(page);
    await expect(page.locator("label:has(#email)")).toHaveText(L.email);
    await expect(page.locator("label:has(#password)")).toHaveText(L.pw);
    await expect(page.locator("label:has(#dname)")).toHaveText(L.name);
    for (const id of ["email", "password", "dname"]) {
      await expect(page.locator("#" + id)).toHaveAttribute("required", "");
      await expect(page.locator(`label:has(#${id}) .req`)).toHaveAttribute("aria-hidden", "true");
    }
    await expect(page.locator("#dnameHelp")).toHaveCount(0);
    await expect(page.locator("#view")).not.toContainText(/Required, so admins|مطلوب، ليعرف/);
    await expect(page.locator("#form > :last-child")).toHaveText(L.req);
    await expect(page.locator("#form > :last-child")).toHaveId("reqNote");
    const box = page.locator("label.check:has(#cnsJoin)");
    await expect(box).toHaveText(L.box);
    await expect(box.locator("a").nth(0)).toHaveAttribute("href", "../legal/privacy/");
    await expect(box.locator("a").nth(1)).toHaveAttribute("href", "../legal/terms/");
  });
}

// ---------- row 6: the unticked error, short, under the box ----------
for (const [lang, text] of [["en", "Please tick the box to continue."], ["ar", "يرجى وضع علامة في المربع للمتابعة."]]) {
  test(`row 6 (${lang}): unticked → the short error under the box, no sign-up`, async ({ page }) => {
    const { calls } = await sgnBackend(page, {}, {}, lang === "ar" ? "ar" : undefined);
    await toAccountStep(page);
    await page.locator("#go").click();
    await expect(page.locator("#msg")).toHaveText(text);
    const below = await page.evaluate(() => {
      const box = document.querySelector("label.check"), msg = document.getElementById("msg");
      return !!(box.compareDocumentPosition(msg) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(below).toBe(true);
    expect(calls.some((c) => c.name === "signup")).toBe(false);
  });
}

// row 2: a first pin opened from an event's sign-up (?next=) shows step 4, then Later goes back to that page
test("row 2: first pin opened with next → step 4 → Later returns to next (not My Home)", async ({ page }) => {
  await sgnBackend(page, { member: true, home: HOME_V12_NO_PIN }, { ua: ANDROID });
  await signIn(page);
  await expect(page).toHaveURL(/\/commons\/$/);                             // signed in, on the Commons home
  await page.goto("home/?view=pin&next=" + encodeURIComponent("../events/?id=11111111-1111-4111-8111-111111111111&tab=mine"));
  await savePin(page);
  await expect(h1(page)).toHaveText("Stay in the loop");
  await expect(page.locator('#loop a[href$="help/install/"]')).toHaveCount(0);
  await page.locator("#loopLater").click();
  await expect(page).toHaveURL(/\/commons\/events\/\?id=11111111-1111-4111-8111-111111111111&tab=mine$/);
});

// Help files follow the change (Zeeshan 2026-12-20: "check the help files … ALWAYS"): Getting started puts Stay in
// the loop after the pin, quotes the new map box, and never says "neighbours see your home's location".
const sectionText = (page, id) => page.evaluate((i) => {
  const h = document.getElementById(i); let t = "", n = h && h.nextElementSibling;
  while (n && !/^H[23]$/.test(n.tagName)) { t += " " + n.textContent; n = n.nextElementSibling; }
  return t;
}, id);
for (const [lang, loopT, box] of [["en", "Stay in the loop", "My home will show on the community map"], ["ar", null, "سيظهر منزلي على خريطة المجتمع"]]) {
  test(`SGN: Help → Getting started follows the new order (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await require("./stub").stubBackend(page);
    await page.goto("help/getting-started/");
    await expect(page.locator("#pin-home")).toBeVisible();
    const acct = await sectionText(page, "account"), claim = await sectionText(page, "claim-home"), pin = await sectionText(page, "pin-home");
    const t = loopT || (await page.evaluate(() => window.jcT ? window.jcT("ahs_loop_title") : ""));
    expect(t).toBeTruthy();
    expect(acct).not.toContain(t);                                   // not right after the account any more
    expect(pin).toContain(t);                                        // last, after the pin
    expect(claim).toContain(box);                                    // the box is on the claim screen, not the pin one (HCR-03)
    expect(pin).not.toContain(box);
    // Stay in the loop is the LAST step of Pin your home, and called optional
    const last = await page.evaluate(() => {
      let n = document.getElementById("pin-home").nextElementSibling;
      while (n && n.tagName !== "UL") n = n.nextElementSibling;
      const items = n ? n.querySelectorAll(":scope > li") : [];
      return items.length ? items[items.length - 1].textContent : "";
    });
    expect(last).toContain(t);
    expect(last).toMatch(lang === "ar" ? /اختيارية/ : /optional/);
    expect(acct + claim + pin).not.toMatch(/see your home's location|يرون موقع منزلك/);
  });
}
