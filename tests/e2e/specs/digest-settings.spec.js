// DIG-c1 (docs/plans/DIG-c1-contract.md): My Home → App → Notifications → Email Digest.
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { test, expect } = require("@playwright/test");
const { stubBackend, ok } = require("./stub");
const { signIn } = require("./backends");
const { digestBackend, RESIDENT, EVERY, MAIL, GOOD } = require("./digest-backend");

const ROOT = path.join(__dirname, "../../..");
async function open(page, o = {}, { lang = "en", at = "#digest", rpc = {} } = {}) {
  const b = digestBackend(o);
  await stubBackend(page, { rpc: Object.assign({}, b.rpc, rpc) });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await signIn(page);
  await page.goto("home/?tab=app" + at);
  return b;
}
const h1 = (page) => page.locator("#view h1"), state = (page) => page.locator("#digState"), msg = (page) => page.locator("#digMsg"), say = (page) => page.locator("#digCodeSay");
const names = (page) => page.locator("#digSec .shellrows .nm").allTextContents();
const pressed = (page) => page.locator('#digSec [aria-pressed="true"]').evaluateAll((l) => l.map((b) => b.id));
const lit = (page) => page.locator('#digSec [role="switch"][aria-checked="true"]').evaluateAll((l) => l.map((b) => b.dataset.v));
const plain = (s) => s.replace(/[\u2066-\u2069]/g, "");
const says = async (loc, text) => expect.poll(async () => plain(await loc.textContent())).toBe(text);
const WAITING = { state: "waiting", how: "weekly", lang: "en", code: { state: "sent" } };

test("row 1: no digest here: no row, and its address opens Notifications; the row opens the screen and Back returns to it", async ({ page }) => {
  let b = await open(page, { available: false }, { at: "#notifications" });
  await expect.poll(() => b.named("get").length).toBe(1);
  await expect(page.locator("#pushSec")).toBeVisible();
  await expect(page.locator("#appDigest")).toHaveCount(0);
  await page.evaluate(() => { location.hash = "#digest"; });
  await expect(h1(page)).toHaveText("Notifications");
  await expect(page).toHaveURL(/#notifications$/);
  b.st.available = true;
  await page.reload();
  await page.locator("#appDigest").click();
  await expect(h1(page)).toHaveText("Email Digest");
  await expect(page).toHaveURL(/#digest$/);
  await page.locator("#jcBackBtn").click();
  await expect(h1(page)).toHaveText("Notifications");
  await expect(page.locator("#appDigest")).toBeFocused();
});
test("row 1: the settings can't be read: Notifications as today", async ({ page }) => {
  let n = 0;
  await open(page, {}, { rpc: { jc_digest_get: () => { n++; return { status: 500, body: { message: "boom" } }; } } });
  await expect(h1(page)).toHaveText("Notifications");
  await expect(page.locator("#pushSec")).toBeVisible();
  await expect.poll(() => n).toBeGreaterThan(1);
  await expect(page.locator("#appDigest")).toHaveCount(0);
});
test("row 1: switched off for the community, someone who still has one can turn it off", async ({ page }) => {
  const b = await open(page, { available: false, state: "on" }, { at: "#notifications" });
  await page.locator("#appDigest").click();
  await expect(state(page)).toHaveText("Your community's digest is switched off for now, so nothing comes.");
  await expect(page.locator("#digSec button")).toHaveText(["Turn Off"]);
  await page.locator("#digOff").click();
  await expect(msg(page)).toHaveText("Turned off. No more digests.");
  await expect(page.locator("#digSec button")).toHaveCount(0);
  expect(b.st.state).toBe("off");
});

const WHEN = {
  en: ["Daily: every morning.", "Weekly: one morning a week, on a day we give you.", "It comes between 09:00 and 12:00.", "Nothing to say, no email.",
    "Urgent things, like a missing pet or a cancelled booking, come as phone notifications, not here."],
  ar: ["يومي: كل صباح.", "أسبوعي: صباح واحد في الأسبوع، في يوم نحدده لك.", "يصل بين 09:00 و12:00.", "إذا لم يكن هناك جديد، فلا رسالة.",
    "الأمور العاجلة، مثل حيوان مفقود أو حجز ملغى، تصل كإشعارات على الهاتف، لا هنا."],
};
const SENDER = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
  `const d = await import(${JSON.stringify("file://" + ROOT + "/supabase/commons/functions/jc-email-send/digest.ts")}); console.log(JSON.stringify({ en: d.TEXT.en.sections, ar: d.TEXT.ar.sections }))`],
  { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
for (const lang of ["en", "ar"]) for (const [who, keys] of [["a resident", RESIDENT], ["an organizer", EVERY]]) {
  test(`rows 2 and 3: Off, for ${who} (${lang}): what comes and when, Weekly and the app's language chosen, every section ticked, nothing sent`, async ({ page }) => {
    const b = await open(page, { keys }, { lang });
    await expect(page.locator("#digWhen li")).toHaveText(WHEN[lang]);
    expect(await pressed(page)).toEqual(["dig-how-weekly", "dig-lang-" + lang]);
    expect(await names(page)).toEqual(keys.map((k) => SENDER[lang][k]));
    expect(await lit(page)).toEqual(keys);
    await page.locator("#dig-how-daily").click();
    await page.locator("#dig-sec-pets").click();
    await expect(page.locator("#dig-sec-pets")).toBeFocused();
    expect(await lit(page)).toEqual(keys.filter((k) => k !== "pets"));
    await expect(page.locator("#digOff")).toHaveCount(0);
    expect(b.calls.every((c) => c[0] === "get")).toBe(true);
  });
}

test("rows 4 and 5: the choice is saved, one code asked for however often it is tapped, and the code turns it on", async ({ page }) => {
  const b = await open(page);
  await page.locator("#dig-lang-ar").click();
  await page.locator("#dig-sec-borrow").click();
  await page.locator("#digAsk").evaluate((x) => { x.click(); x.click(); x.click(); });
  await expect(say(page)).toHaveText("We're sending your code. It can take a minute.");
  await expect(page.locator("#digCode")).toBeFocused();
  expect(b.named("save")).toEqual([{ p_how: "weekly", p_lang: "ar", p_unticked: ["borrow"], p_known: RESIDENT }]);
  expect(b.named("ask")).toHaveLength(1);
  await page.locator("#digCode").pressSequentially("12");
  b.st.code = { state: "sent" };                                                   // the sender did its work: the screen finds out by itself
  await expect(say(page)).toHaveText("We've emailed you a code.");
  await expect(page.locator("#digCode")).toHaveValue("12");
  await expect(page.locator("#digCode")).toBeFocused();
  await page.locator("#digCode").fill("123 456");
  await page.locator("#digCode").press("Enter");
  await expect(msg(page)).toHaveText("Your digest is on.");
  await says(state(page), `On. It comes every Tuesday, between 09:00 and 12:00, to ${MAIL}. If it can't be sent that morning, it comes the next morning.`);
  await expect(page.locator("#digCode, #digAsk")).toHaveCount(0);
  expect(b.named("confirm")).toEqual([{ p_code: GOOD }]);
});

// every answer the server can give about a code: read from its own functions, so a new one without a sentence fails here
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(new Date());
const ANSWERS = {
  sending: ["We're sending your code. It can take a minute.", true], sent: ["We've emailed you a code.", true], wait: ["Wait a minute before you ask again.", true],
  limit: ["That's all the codes for today. Try again tomorrow.", true], morning: ["We'll email your code this morning.", false],
  blocked: ["We can't email you a code at this address. Check that it's right, or write to hello@commons.ae.", false], failed: ["That didn't work. Try again later.", false],
};
test("row 4: every answer to Email Me a Code has its own sentence", async ({ page }) => {
  const dir = path.join(ROOT, "supabase/commons/migrations"), all = fs.readdirSync(dir).sort().map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
  const sql = ["public.jc_digest_code_ask", "jc_private.digest_code_state"].map((f) => {         // each function as it was last defined
    const defs = [...all.matchAll(new RegExp("create (?:or replace )?function " + f.replace(".", "\\.") + "\\(", "gi"))], from = defs.at(-1).index;
    return all.slice(from).match(/^[\s\S]*?as (\$\w*\$)[\s\S]*?\1;/i)[0];
  }).join("\n");
  const said = new Set(["sent", "blocked", "failed"]);
  for (const m of sql.matchAll(/'state', '([a-z]+)'|"state": "([a-z]+)"/g)) said.add(m[1] || m[2]);
  expect([...said].sort()).toEqual(Object.keys(ANSWERS).sort());
  const b = await open(page, { state: "waiting", how: "weekly", lang: "en" });
  for (const [s, [text, box]] of Object.entries(ANSWERS)) {
    b.st.code = null; b.st.ask = Object.assign({ state: s }, s === "wait" ? { seconds: 40 } : s === "morning" ? { date: today() } : {});
    await page.reload();
    await page.locator("#digAsk").click();
    await expect(say(page), s).toHaveText(text);
    await expect(page.locator("#digCode"), s).toHaveCount(box ? 1 : 0);
    await expect(page.locator("#digAsk"), s).toHaveText(box ? "Email Me a New Code" : "Email Me a Code");
  }
  b.st.ask = { state: "morning", date: new Date(Date.parse(today()) + 864e5).toISOString().slice(0, 10) };
  await page.reload();
  await page.locator("#digAsk").click();
  await expect(say(page)).toHaveText("We'll email your code tomorrow morning.");
});

test("row 5: wrong, used up, too short; Arabic and Persian digits work", async ({ page }) => {
  const b = await open(page, WAITING), code = page.locator("#digCode"), go = page.locator("#digOk");
  await code.fill("12345"); await go.click();
  await expect(msg(page)).toHaveText("Type the 6 digits from the email.");
  expect(b.named("confirm")).toHaveLength(0);
  for (const left of [4, 3, 2, 1, 0]) {
    await code.fill("999999"); await go.click();
    await expect(msg(page)).toHaveText(left > 1 ? `That's not the code. You have ${left} tries left.` : left ? "That's not the code. You have 1 try left." : "That code no longer works. Ask for a new one.");
    await expect(code).toBeFocused();
  }
  await expect(page.locator("#digAsk")).toHaveText("Email Me a New Code");
  await go.click();
  await expect(msg(page)).toHaveText("That code no longer works. Ask for a new one.");
  for (const typed of ["١٢٣٤٥٦", "۱۲۳ ۴۵۶"]) {
    Object.assign(b.st, { tries: 0, state: "waiting" });
    await page.reload();
    await code.fill(typed); await go.click();
    await expect(msg(page)).toHaveText("Your digest is on.");
    expect(b.named("confirm").at(-1)).toEqual({ p_code: GOOD });
  }
});

test("row 6: on: each change is saved at once, without a new code; the last section stays", async ({ page }) => {
  const b = await open(page, { state: "on", how: "weekly", lang: "en", day: 0, keys: ["home", "events"] });
  await says(state(page), `On. It comes every Sunday, between 09:00 and 12:00, to ${MAIL}. If it can't be sent that morning, it comes the next morning.`);
  await page.locator("#dig-how-daily").click();
  await expect(msg(page)).toHaveText("Saved.");
  await expect(page.locator("#dig-how-daily")).toBeFocused();
  await says(state(page), `On. It comes every morning, between 09:00 and 12:00, to ${MAIL}.`);
  await page.locator("#dig-lang-ar").click();
  await expect(page.locator("#dig-lang-ar")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#dig-sec-home").click();
  await expect(page.locator("#dig-sec-home")).toHaveAttribute("aria-checked", "false");
  const p_known = ["home", "events"];
  const all = [{ p_how: "daily", p_lang: "en", p_unticked: [], p_known }, { p_how: "daily", p_lang: "ar", p_unticked: [], p_known }, { p_how: "daily", p_lang: "ar", p_unticked: ["home"], p_known }];
  expect(b.named("save")).toEqual(all);
  await page.locator("#dig-sec-events").click();
  await expect(msg(page)).toHaveText("One section has to stay on. To stop the email, press Turn Off.");
  await expect(page.locator("#dig-sec-events")).toHaveAttribute("aria-checked", "true");
  expect(b.named("save")).toEqual(all);
  expect(b.named("ask")).toHaveLength(0);
  expect(b.st.state).toBe("on");
});

const STATES = {
  queued: [{ state: "on", how: "weekly", lang: "en", day: 1, queued: true }, "On, and waiting for a place. It starts on the first morning there's room for you."],
  bounced: [{ state: "bounced", how: "daily", lang: "en" }, `Paused: an email to ${MAIL} came back. If the address is right, ask for a new code.`],
  reported: [{ state: "reported", how: "daily", lang: "en" }, `Paused: an email to ${MAIL} was reported as spam. To get it again, ask for a new code.`],
  address: [{ state: "address", how: "daily", lang: "en" }, `Paused: your email address changed. To get it at ${MAIL}, ask for a new code.`],
  waiting: [WAITING, "One short email with what's coming up and what's waiting for you."],
  on: [{ state: "on", how: "daily", lang: "en" }, `On. It comes every morning, between 09:00 and 12:00, to ${MAIL}.`],
};
for (const [name, [st, text]] of Object.entries(STATES)) {
  test(`rows 7 and 8: ${name}: says so, and Turn Off works at once`, async ({ page }) => {
    const b = await open(page, st);
    await says(state(page), text);
    await expect(page.locator("#digAsk")).toHaveCount(["queued", "on"].includes(name) ? 0 : 1);
    if (st.state === name && ["bounced", "reported", "address"].includes(name)) {           // the one thing to do
      await page.locator("#digAsk").click();
      await expect(page.locator("#digCode")).toBeVisible();
      expect(b.named("save")).toHaveLength(0);
    }
    page.on("dialog", () => { throw new Error("Turn Off asked something"); });
    await page.locator("#digOff").click();
    await expect(msg(page)).toHaveText("Turned off. No more digests.");
    await expect(page.locator("#digWhen")).toBeVisible();
    await expect(page.locator("#digOff, #digCode")).toHaveCount(0);
    expect(await pressed(page)).toEqual(["dig-how-weekly", "dig-lang-en"]);
    expect(b.named("off")).toHaveLength(1);
  });
}

test("row 9: back while a code waits: the code box; a lost connection keeps the choice", async ({ page }) => {
  const b = await open(page, WAITING);
  await expect(page.locator("#digCode")).toBeVisible();
  await expect(page.locator("#digWhen")).toHaveCount(0);
  await expect(page.locator("#digOff")).toBeVisible();
  await page.locator("#digOff").click();
  await expect(page.locator("#digCode")).toHaveCount(0);
  await page.locator("#dig-how-daily").click();
  await page.locator("#dig-sec-events").click();
  await page.route(/\/rpc\/jc_digest_save/, (r) => r.abort());
  await page.locator("#digAsk").click();
  await expect(msg(page)).toHaveText("Couldn't reach Commons. Check your connection and try again.");
  expect(await pressed(page)).toEqual(["dig-how-daily", "dig-lang-en"]);
  expect(await lit(page)).toEqual(RESIDENT.filter((k) => k !== "events"));
  await page.unroute(/\/rpc\/jc_digest_save/);
  await page.locator("#digAsk").click();
  await expect(page.locator("#digCode")).toBeVisible();
  expect(b.named("save")).toEqual([{ p_how: "daily", p_lang: "en", p_unticked: ["events"], p_known: RESIDENT }]);
});

test("row 3: the language follows the app's until something is chosen; a section no longer offered is forgotten", async ({ page }) => {
  const b = await open(page);
  await expect(page.locator("#dig-lang-en")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#dig-sec-pets").click();
  await page.locator("#langBtn").click();
  await expect(page.locator("#dig-lang-ar")).toHaveAttribute("aria-pressed", "true");
  b.st.keys = RESIDENT.filter((k) => k !== "pets");
  await page.locator("#jcBackBtn").click();
  await page.locator("#appDigest").click();
  await expect(page.locator("#dig-sec-pets")).toHaveCount(0);
  await page.locator("#digAsk").click();
  await expect(page.locator("#digCode")).toBeVisible();
  expect(b.named("save")).toEqual([{ p_how: "weekly", p_lang: "ar", p_unticked: [], p_known: b.st.keys }]);
});

test("row 9: asked again while the code is on its way: the screen still says when it was sent; coming back forgets 'wait'", async ({ page }) => {
  const b = await open(page, { state: "waiting", how: "weekly", lang: "en", code: { state: "sending" } });
  await expect(say(page)).toHaveText("We're sending your code. It can take a minute.");
  b.st.ask = { state: "wait", seconds: 40 };
  await page.locator("#digAsk").click();
  await expect(say(page)).toHaveText("Wait a minute before you ask again.");
  b.st.code = { state: "sent" };
  await expect(say(page)).toHaveText("We've emailed you a code.");
  await page.locator("#digAsk").click();
  await expect(say(page)).toHaveText("Wait a minute before you ask again.");
  await page.locator("#jcBackBtn").click();
  await page.locator("#appDigest").click();
  await expect(say(page)).toHaveText("We've emailed you a code.");
});

test("row 9: a slow read that began before Turn Off doesn't bring the digest back", async ({ page }) => {
  const b = await open(page, { state: "on", how: "daily", lang: "en" });
  await expect(page.locator("#digOff")).toBeVisible();
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#appDigest")).toBeVisible();
  await expect.poll(() => b.named("get").length).toBe(2);
  let free, asked;
  const held = new Promise((r) => { free = r; }), began = new Promise((r) => { asked = r; });
  const old = JSON.stringify(b.rpc.jc_digest_get().body);
  await page.route(/\/rpc\/jc_digest_get/, async (r) => {
    if (r.request().method() === "OPTIONS") return r.fallback();
    asked(); await held;
    await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: old });
  });
  await page.locator("#appDigest").click();
  await began;
  await page.locator("#digOff").click();
  await expect(msg(page)).toHaveText("Turned off. No more digests.");
  const late = page.waitForResponse(/\/rpc\/jc_digest_get/);
  free(); await (await late).finished();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await expect(msg(page)).toHaveText("Turned off. No more digests.");
  await expect(page.locator("#digOff")).toHaveCount(0);
});

test("turned off on another device: asking for a code says so, and the sentence stays", async ({ page }) => {
  const b = await open(page, WAITING);
  await expect(page.locator("#digAsk")).toBeVisible();
  Object.assign(b.st, { state: "off", code: null });
  await page.locator("#digAsk").click();
  await expect(page.locator("#digWhen")).toBeVisible();
  await expect(msg(page)).toHaveText("The digest is off.");
});
