// DIG-b2 (docs/plans/DIG-b2-contract.md rows 1 to 5 and 11): /email/, what the links under the digest open. The links come
// from the email itself (jc-email-send/digest.ts), so a changed link shape fails here. Pictures: SHOT_DIR=<folder>.
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("child_process");
const path = require("path");
const { CORS, stubBackend } = require("./stub");
const { signIn } = require("./backends");
const { settle } = require("./settle");

const ROOT = path.join(__dirname, "../../..");
const CODE = "0123456789abcdef0123456789abcdef";
const FN = /\/functions\/v1\/jc-email-link$/;
/* { "en-daily": { lang: "email/?community=…#…", weekly: …, stop: … }, … } */
const LINKS = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", `
  const d = await import(${JSON.stringify("file://" + ROOT + "/supabase/commons/functions/jc-email-send/digest.ts")}), out = {};
  for (const lang of ["en", "ar"]) for (const how of ["daily", "weekly"]) {
    const x = d.build({ how, lang, day: how === "weekly" ? 1 : null, code: "${CODE}", community: "testville", sections: [{ key: "home", lines: [{ kind: "home_member", n: 1 }], more: 0 }] });
    out[lang + "-" + how] = Object.fromEntries([...x.text.join("").matchAll(/https:\\/\\/commons\\.ae\\/(email\\/\\?community=testville#[0-9a-f]+-([a-z]+)\\S*)/g)].map((m) => [m[2], m[1]]));
  }
  console.log(JSON.stringify(out));`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));

const W = {
  en: { title: "Commons Emails", back: "Back to Commons", stop: "Stop These Emails", weekly: "Get This Weekly Instead",
    done: { stop: "You won't get these emails any more. You can turn them on again in My Home.", weekly: "From now on it comes once a week.",
      en: "Your next one comes in English.", ar: "Your next one comes in Arabic." },
    dead: "This link no longer works. These emails may already be off. If you still get them, write to hello@commons.ae and we'll stop them.",
    failed: "That didn't work. Check your connection and try again." },
  ar: { title: "رسائل كومنز", back: "العودة إلى كومنز", stop: "أوقف هذه الرسائل", weekly: "اجعلها أسبوعية",
    done: { stop: "لن تصلك هذه الرسائل بعد الآن. يمكنك تفعيلها من جديد في منزلي.", weekly: "ستصلك من الآن مرة واحدة في الأسبوع.",
      en: "ستصلك الرسالة القادمة بالإنجليزية.", ar: "ستصلك الرسالة القادمة بالعربية." },
    dead: "هذا الرابط لم يعد يعمل. ربما أُوقفت هذه الرسائل بالفعل. إذا كانت لا تزال تصلك، راسلنا على hello@commons.ae وسنوقفها.",
    failed: "لم ينجح ذلك. تحقق من اتصالك وحاول مرة أخرى." },
};
const TO = { en: "Send Them in English", ar: "أرسلها بالعربية" };
const other = (lang) => (lang === "ar" ? "en" : "ar");
const buttons = (page) => page.locator("#view button");
const press = (page, what) => page.locator(`#view [data-do="${what}"]`);

/* opens an address; the phone's own language is `app`. sent = every request that leaves for another server */
async function open(page, url, { app = "en", answer = { ok: true }, member = false } = {}) {
  await stubBackend(page);
  await page.addInitScript((l) => { try { if (!localStorage.getItem("jc_lang")) localStorage.setItem("jc_lang", l); } catch (e) {} }, app);
  if (member) { await signIn(page); await settle(page); }
  const all = [];
  page.on("request", (r) => all.push(r));
  await page.route(FN, async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const a = typeof answer === "function" ? await answer() : answer;
    if (a === "lost") return route.abort();
    return route.fulfill({ status: a.status || 200, headers: Object.assign({ "content-type": "application/json" }, CORS), body: JSON.stringify(a.status ? {} : a) });
  });
  await page.goto(url);
  await expect(page.locator("#view h1")).toBeVisible();
  return { all, away: () => all.filter((r) => !/^(https?:\/\/(localhost|127\.0\.0\.1)|data:|blob:)/.test(r.url())),
    presses: () => all.filter((r) => FN.test(r.url()) && r.method() === "POST").map((r) => r.postDataJSON()) };
}
async function shot(page, name) {
  if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, name + ".png"), fullPage: true });
}

test("the email has the links this page reads", { tag: "@nobrowser" }, () => {
  expect(Object.keys(LINKS)).toEqual(["en-daily", "en-weekly", "ar-daily", "ar-weekly"]);
  for (const [k, l] of Object.entries(LINKS)) {
    expect(Object.keys(l), k).toEqual(k.endsWith("daily") ? ["lang", "weekly", "stop"] : ["lang", "stop"]);
    for (const [what, url] of Object.entries(l)) expect(url).toBe(`email/?community=testville#${CODE}-${what}-${k}`);
  }
});

for (const [key, links] of Object.entries(LINKS)) {
  const [lang, how] = key.split("-"), to = other(lang), w = W[lang];
  test(`rows 1 and 3: each link of a ${key} email opens in its language, its own button on top, and calls nothing`, async ({ page }) => {
    for (const [what, url] of Object.entries(links)) {
      const label = { stop: w.stop, weekly: w.weekly, [to]: TO[to] }, first = what === "lang" ? to : what;
      const rest = ["stop", "weekly", to].filter((x) => x !== first && (x !== "weekly" || how === "daily"));
      await page.goto("about:blank");
      const s = await open(page, url, { app: to });                              // the phone's Commons is in the other language
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
      await expect(page.locator("#view h1")).toHaveText(w.title);
      await expect(buttons(page)).toHaveText([first, ...rest].map((x) => label[x]));
      expect(await buttons(page).evaluateAll((l) => l.map((b) => b.classList.contains("ghost")))).toEqual([false, ...rest.map(() => true)]);
      await expect(press(page, to)).toHaveAttribute("lang", to);
      await expect(page.locator("#emHome")).toHaveCount(0);
      await expect(page.locator(".jcplace .placeico .lk-ring")).toHaveCount(1);
      await page.waitForLoadState("networkidle");
      expect(s.away().map((r) => r.url()), what).toEqual([]);
      expect(await page.evaluate(() => localStorage.getItem("jc_lang"))).toBe(to);
      // MCO-c: the community it names is remembered, for "Back to Commons". The reader's code is not
      const kept = await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
      expect(await page.evaluate(() => localStorage.getItem("jc_community"))).toBe("testville");
      expect(kept).not.toContain(CODE);
      await shot(page, `${key}-${what}`);
    }
  });

  test(`row 2: each button of a ${key} email does one thing, once, and says so`, async ({ page }) => {
    for (const what of ["stop", ...(how === "daily" ? ["weekly"] : []), to]) {
      await page.goto("about:blank");
      let go; const held = new Promise((r) => { go = r; });
      const s = await open(page, links.stop, { app: lang, answer: () => held });
      await press(page, what).evaluate((b) => { b.click(); b.click(); });
      await expect(page.locator("#view button:not([disabled])")).toHaveCount(0);
      await page.locator("#view button").last().evaluate((b) => b.click());
      go({ ok: true });
      const says = what === to ? to : lang;                                      // after a change of language: in the new one
      await expect(page.locator("#emDone")).toHaveText(W[says].done[what]);
      await expect(page.locator("#emDone")).toBeFocused();
      await expect(page.locator("#emHome")).toHaveText(W[says].back);             // RB3-j: the way on, also for a dead link below
      await expect(page.locator("html")).toHaveAttribute("lang", says);
      await expect(buttons(page)).toHaveCount(0);
      expect(s.presses()).toEqual([{ code: CODE, action: what }]);
      expect(await page.evaluate(() => localStorage.getItem("jc_lang"))).toBe(lang);
      await shot(page, `${key}-done-${what}`);
    }
  });
}

for (const expired of [false, true]) {
  test(`row 1: also on a phone that is signed in${expired ? ", with a sign-in that has run out" : ""}, nothing is called before a press`, async ({ page }) => {
    const s = await open(page, LINKS["en-daily"].stop, { member: true });
    if (expired) {
      await page.evaluate(() => {
        const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)), v = JSON.parse(localStorage.getItem(k));
        v.expires_at = Math.floor(Date.now() / 1000) - 3600;
        localStorage.setItem(k, JSON.stringify(v));
      });
      s.all.length = 0;
      await page.reload();
    }
    await expect(buttons(page)).toHaveCount(3);
    await page.waitForLoadState("networkidle");
    expect(s.away().map((r) => r.url())).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage).some((x) => /^sb-.*-auth-token$/.test(x)))).toBe(true);   // still signed in to Commons
  });
}

test("row 5: the code leaves the address once it is used, not before", async ({ page }) => {
  for (const [answer, end] of [[{ ok: true }, "#emDone"], [{ ok: false }, "#emDead"], ["lost", "#emFailed"]]) for (const what of ["stop", "weekly", "ar"]) {
    await page.goto("about:blank");
    await open(page, LINKS["en-daily"].stop, { answer });
    await page.reload();
    await expect(buttons(page)).toHaveCount(3);
    const before = page.url(), n = await page.evaluate(() => history.length);
    await press(page, what).click();
    await expect(page.locator(end)).toBeVisible();
    expect(page.url()).toBe(end === "#emFailed" ? before : before.split("?")[0]);
    expect(await page.evaluate(() => localStorage.getItem("jc_community"))).toBe("testville");      // MCO-c: Back to Commons still knows it
    expect(await page.evaluate(() => history.length)).toBe(n);
  }
});

test("a reload after a press says the same again; a new visit doesn't", async ({ page }) => {
  for (const [key, what, says] of [["en-daily", "weekly", "en"], ["ar-daily", "stop", "ar"], ["en-daily", "ar", "ar"], ["ar-weekly", "en", "en"]]) {
    await page.goto("about:blank");
    const s = await open(page, LINKS[key].stop);
    await page.evaluate((l) => localStorage.setItem("jc_lang", l), other(says));   // the phone's Commons is in the other language
    await press(page, what).click();
    await expect(page.locator("#emDone")).toHaveText(W[says].done[what]);
    expect(JSON.stringify(await page.evaluate(() => history.state))).not.toContain(CODE);
    s.all.length = 0;
    await page.reload();
    await expect(page.locator("#emDone")).toHaveText(W[says].done[what]);
    await expect(page.locator("html")).toHaveAttribute("lang", says);
    await expect(buttons(page)).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect(s.away().map((r) => r.url())).toEqual([]);
    await page.goto("about:blank");
    await page.goto("email/");
    await expect(page.locator("#emDead")).toHaveText(W[other(says)].dead);
    await expect(page.locator("#emDone")).toHaveCount(0);
  }
  // another link in the same tab gets its buttons, not the last result; a dead one stays dead
  await page.goto("about:blank");
  await open(page, LINKS["en-daily"].stop);
  await press(page, "weekly").click();
  await expect(page.locator("#emDone")).toBeVisible();
  await page.evaluate((h) => { location.hash = h; }, LINKS["en-weekly"].stop.split("#")[1]);
  await expect(buttons(page)).toHaveText([W.en.stop, TO.ar]);
  await page.goto("about:blank");
  await open(page, LINKS["en-daily"].stop, { answer: { ok: false } });
  await press(page, "stop").click();
  await expect(page.locator("#emDead")).toBeVisible();
  await page.reload();
  await expect(page.locator("#emDead")).toBeVisible();
});

test("row 3: the page's language button changes this page only", async ({ page }) => {
  await open(page, LINKS["en-daily"].lang);
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await page.evaluate(() => localStorage.getItem("jc_lang"))).toBe("en");
  await expect(buttons(page)).toHaveText([TO.ar, W.ar.stop, W.ar.weekly]);       // still offers what the email isn't in
  await press(page, "ar").click();
  await expect(page.locator("#emDone")).toHaveText(W.ar.done.ar);
  await page.locator("#langBtn").click();
  await expect(page.locator("#emDone")).toHaveText(W.en.done.ar);
  expect(await page.evaluate(() => localStorage.getItem("jc_lang"))).toBe("en");
});

for (const lang of ["en", "ar"]) {
  const w = W[lang], stop = LINKS[lang + "-daily"].stop;
  test(`row 4: a link that is old, wrong or empty says so, and nothing is called (${lang})`, async ({ page }) => {
    for (const hash of ["", "#", "#" + CODE, `#${CODE}-stop`, `#${CODE}-daily-${lang}-daily`, `#${CODE.toUpperCase()}-stop-${lang}-daily`, `#${CODE.slice(1)}-stop-${lang}-daily`, "#%zz"]) {
      await page.goto("about:blank");
      const s = await open(page, "email/" + hash, { app: lang });
      await expect(page.locator("#emDead"), hash).toHaveText(w.dead);
      await expect(page.locator("#emDead a")).toHaveAttribute("href", "mailto:hello@commons.ae");
      await expect(page.locator("#emHome")).toHaveText(w.back);
      await expect(page.locator("#emHome")).toHaveAttribute("href", "../");
      await expect(buttons(page)).toHaveCount(0);
      expect(s.away().map((r) => r.url())).toEqual([]);
    }
    await shot(page, "dead-" + lang);
  });

  test(`row 4: a code nobody has gets the same words after the press (${lang})`, async ({ page }) => {
    await open(page, stop, { answer: { ok: false } });
    await press(page, "stop").click();
    await expect(page.locator("#emDead")).toHaveText(w.dead);
    await expect(buttons(page)).toHaveCount(0);
  });

  test(`row 4: no connection, an error or no answer in 15 seconds: the buttons stay, and trying again works (${lang})`, async ({ page }) => {
    let next = "lost";
    await page.clock.install();
    const s = await open(page, stop, { answer: () => next });
    for (const a of ["lost", { status: 500 }, { nothing: 1 }]) {
      next = a;
      await press(page, "stop").click();
      await expect(page.locator("#emFailed")).toHaveText(w.failed);
      await expect(buttons(page)).toHaveCount(3);
      await expect(press(page, "stop")).toBeEnabled();
      await expect(press(page, "stop")).toBeFocused();
    }
    await shot(page, "failed-" + lang);
    next = new Promise(() => {});
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 60000);     // from here time moves only by runFor: a slow machine used up the last 100 ms
    await press(page, "stop").click();
    await expect.poll(() => s.presses().length).toBe(4);
    await page.clock.runFor(14900);
    await expect(press(page, "stop")).toBeDisabled();
    await page.clock.runFor(200);
    await expect(page.locator("#emFailed")).toHaveText(w.failed);
    next = { ok: true };
    await press(page, "stop").click();
    await expect(page.locator("#emDone")).toHaveText(w.done.stop);
  });
}

test("a second link opened in the same tab takes over", async ({ page }) => {
  await open(page, LINKS["en-daily"].stop);
  await page.evaluate((h) => { location.hash = h; }, LINKS["ar-weekly"].lang.split("#")[1]);
  await expect(buttons(page)).toHaveText([TO.en, W.ar.stop]);
});

test("row 5: the code is in the press and nowhere else", async ({ page }) => {
  const s = await open(page, LINKS["en-daily"].stop);
  await press(page, "stop").click();
  await expect(page.locator("#emDone")).toBeVisible();
  for (const r of s.all) {
    expect(r.url().split("#")[0]).not.toContain(CODE);
    expect(JSON.stringify(await r.allHeaders())).not.toContain(CODE);
    if (!FN.test(r.url())) expect(r.postData() || "").not.toContain(CODE);
  }
  expect((await s.away().find((r) => r.method() === "POST").allHeaders()).referer).toBeUndefined();
  const kept = await page.evaluate(async () => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie,
    (await indexedDB.databases()).map((d) => d.name), await caches.keys()]));
  expect(kept).not.toContain(CODE);
});

test("row 11: buttons 44 px high, nothing off the side, by keyboard, and read aloud when the words change", async ({ page }) => {
  for (const key of ["en-daily", "ar-daily"]) for (const width of [320, 390]) {
    await page.goto("about:blank");
    await page.setViewportSize({ width, height: 800 });
    await open(page, LINKS[key].weekly);
    for (const b of await buttons(page).all()) expect((await b.boundingBox()).height, `${key} ${width}`).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.locator("#view")).toHaveAttribute("aria-live", "polite");
    await buttons(page).first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#emDone")).toHaveText(W[key.slice(0, 2)].done.weekly);
  }
});
