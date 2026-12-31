// MCO-a: the super admin in several communities at one time (docs/plans/MCO-contract.md, rows a2 to a9 and a14).
const { test, expect } = require("@playwright/test");
const { settle } = require("./settle");
const { KEY, E2E, JUB, RES, NEW, NAMES, world, use, tab, form, signInAs, addSecond, both, stored, signIns, place, atHome, sessionOf, expire } = require("./mco-backend");
const { fakePush, EP1, KEY1 } = require("./push-backend");

const JKEY = KEY.replace("auth-token", "mco-jubail-auth-token");
const account = async (page) => { await page.goto("home/?tab=account"); await expect(page.locator("#signOut")).toBeVisible(); };
const by = (w, from) => [...new Set(w.sent.slice(from).filter((r) => r.who).map((r) => r.who))].sort();
// ending a sign-in that was removed (its session, its notifications) is the one thing it may still be sent for
const ENDS = ["logout", "jc_push_unsubscribe"];
const used = (w, from) => by({ sent: w.sent.slice(from).filter((r) => !ENDS.includes(r.name)) }, 0);
const unsubs = (page) => page.evaluate(() => Number(sessionStorage.getItem("__push_unsub") || 0));
const noMco = async (page) => expect(Object.keys(await stored(page)).filter((k) => /mco/.test(k))).toEqual([]);
const signedOut = async (page, path = "home/") => { await page.goto(path); await expect(page).toHaveURL(/account\//); await expect(page.locator("#password")).toBeVisible(); };

test("a2: two tabs, two communities: each keeps its own through a reload, another page and the other tab switching; every request carries its own sign-in", async ({ page, context }) => {
  const w = world();
  await both(page, w);                                       // this tab: Jubail
  const other = await tab(context, w);
  await other.goto("?community=e2e");
  await atHome(other); await place(other, "e2e");
  await settle(page); await settle(other);
  const from = w.sent.length;
  await page.reload(); await atHome(page); await place(page, "jubail");
  await other.reload(); await atHome(other); await place(other, "e2e");
  for (const [p, c, name] of [[page, "jubail", "Sam J"], [other, "e2e", "Sam E"]]) {
    await account(p);
    await place(p, c);
    await p.locator("#dname").fill(name);
    await p.locator("#saveName").click();
    await expect(p.locator("#msg")).toHaveText("Saved");
  }
  expect([w.accounts[JUB].name, w.accounts[E2E].name]).toEqual(["Sam J", "Sam E"]);
  await settle(page); await settle(other);
  const carried = (p) => [...new Set(w.sent.slice(from).filter((r) => r.page === p && r.who).map((r) => r.who))];
  expect(carried(page)).toEqual([JUB]);
  expect(carried(other)).toEqual([E2E]);

  // the other tab switches to Jubail and back: this one stays where it is
  const mid = w.sent.length;
  await other.locator("#mcoGo-jubail").click();
  await atHome(other); await place(other, "jubail");
  await account(other);
  await other.locator("#mcoGo-e2e").click();
  await atHome(other); await place(other, "e2e");
  await page.reload(); await expect(page.locator("#signOut")).toBeVisible(); await place(page, "jubail");
  await page.goto(""); await atHome(page); await place(page, "jubail");
  await settle(page);
  expect([...new Set(w.sent.slice(mid).filter((r) => r.page === page && r.who).map((r) => r.who))]).toEqual([JUB]);
});

test("a3: which community a page opens: the address if signed in there, this tab's choice, the last one used, the original", async ({ page, context }) => {
  const w = world();
  await both(page, w);                                       // Jubail was used last
  await test.step("the last one used: a new tab", async () => {
    const t = await tab(context, w);
    await t.goto(""); await atHome(t); await place(t, "jubail");
    await t.close();
  });
  await test.step("the address, then this tab's choice", async () => {
    await page.goto("?community=e2e"); await atHome(page); await place(page, "e2e");
    const t = await tab(context, w);
    await t.goto("?community=jubail"); await atHome(t); await place(t, "jubail");
    await t.close();
    await page.goto(""); await atHome(page); await place(page, "e2e");
  });
  await test.step("an address is for its own tab: the last one used stays what he last switched to", async () => {
    const t = await tab(context, w);
    await t.goto(""); await atHome(t); await place(t, "jubail");
    await account(t); await t.locator("#mcoGo-e2e").click(); await atHome(t); await place(t, "e2e");
    await t.goto("?community=jubail"); await atHome(t); await place(t, "jubail");
    await t.close();
  });
  await test.step("a community without a sign-in in the address changes nothing", async () => {
    const before = await stored(page);
    await page.goto("?community=testville"); await atHome(page); await place(page, "e2e");
    const after = await stored(page);
    expect([after.jc_community, Object.keys(after)]).toEqual([before.jc_community, Object.keys(before)]);
    const t = await tab(context, w);
    await t.goto(""); await atHome(t); await place(t, "e2e");  // the last switch
    await t.close();
  });
  await test.step("the original, when no last one is noted", async () => {
    await page.evaluate(() => { const r = JSON.parse(localStorage.getItem("jc_mco")); delete r.last; localStorage.setItem("jc_mco", JSON.stringify(r)); });
    const t = await tab(context, w);
    await t.goto(""); await atHome(t); await place(t, "e2e");
  });
});

for (const lang of ["en", "ar"]) test(`a4: My communities: the one you're in, the other one, one tap switches; names only (${lang})`, async ({ page }) => {
  const w = world(), i = lang === "ar" ? 1 : 0;
  await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
  await use(page, w);
  await signInAs(page, E2E);
  await account(page);
  const sec = page.locator("#mcoSec");
  await expect(sec.locator("h2")).toHaveText(["My communities", "مجتمعاتي"][i]);
  await expect(sec.locator("li")).toHaveCount(2);
  await expect(sec.locator('[aria-current="true"]')).toContainText(NAMES.e2e[i]);
  await expect(sec.locator('[aria-current="true"] .chip')).toHaveText(["You're here", "أنت هنا"][i]);
  await expect(page.locator("#mcoAdd-jubail b")).toHaveText(["Add a community", "أضف مجتمعاً"][i]);
  await expect(page.locator("#mcoAdd-jubail small")).toHaveText(NAMES.jubail[i]);
  await page.locator("#mcoAdd-jubail").click();
  await expect(page.locator(".mcotop .who b")).toHaveText(NAMES.jubail[i]);
  await expect(page.locator(".mcotop .help")).toContainText(NAMES.e2e[i]);
  await form(page, JUB);
  await atHome(page);
  await expect(page.locator(".lk-place")).toHaveText(["Jubail Island", "جزيرة الجبيل"][i]);
  await account(page);
  await expect(sec.locator('[aria-current="true"]')).toContainText(NAMES.jubail[i]);
  await expect(page.locator("#mcoGo-e2e b")).toHaveText(NAMES.e2e[i]);
  await expect(page.locator("#mcoGo-e2e b")).toHaveAttribute("dir", "auto");
  await expect(sec.locator("li")).toHaveCount(2);                 // nothing left to add
  await expect(page.locator("#view")).not.toContainText(E2E);     // never the other account's email
  await page.locator("#mcoGo-e2e").click();
  await atHome(page);
  await expect(page.locator(".lk-place")).toHaveText(["Harbour Test", "المرفأ التجريبي"][i]);
});

test("a5: adding with the wrong account keeps nothing, says why, and the first sign-in still works", async ({ page }) => {
  const w = world();
  w.accounts["pat@example.com"] = Object.assign(w.acct("jubail", false), { scopes: [] });
  w.accounts["kim@example.com"] = Object.assign(w.acct(null, false), { scopes: [] });
  await use(page, w);
  await signInAs(page, E2E);
  await account(page);
  await settle(page);
  const before = await stored(page);
  await page.locator("#mcoAdd-jubail").click();
  for (const [email, says] of [["pat@example.com", /doesn't run Commons, so nothing was added/], [E2E, /isn't in this community, so nothing was added/],
    ["kim@example.com", /doesn't run Commons/]]) {
    await form(page, email);
    await expect(page.locator("#msg")).toHaveText(says);
    expect(await stored(page), email).toEqual(before);
  }
  // only the refused session is ended on the server, never the account's others
  expect(w.sent.filter((r) => r.name === "logout").map((r) => new URL(r.url).searchParams.get("scope"))).toEqual(["local", "local", "local"]);
  await page.locator("#mcoBack").click();
  await expect(page.locator("#mcoSec")).toBeVisible();
  await expect(page.locator(".signline .who b")).toHaveText(E2E);
  await page.goto(""); await atHome(page); await place(page, "e2e");
  expect(await signIns(page)).toEqual({ original: E2E });
});

// a6: from each place, with the server answering, failing and never answering
for (const down of [false, "logout", "hang"]) for (const at of ["home/?tab=account", "account/"]) {
  test(`a6: Sign Out of one, then of both, from ${at} (sign-out request: ${down || "answered"})`, async ({ page }) => {
    const w = world();
    await both(page, w);
    await page.goto(at);
    await expect(page.locator("#signOut")).toHaveText("Sign Out of Jubail Commons");
    await expect(page.locator("#signOutAll")).toHaveText("Sign Out of Both");
    w.down = down;
    await page.locator("#signOut").click();
    await expect(page.locator("#mcoLeft")).toHaveText("You're signed out of Jubail Commons. This device is still signed in to Harbour Test Commons.");
    expect(await signIns(page)).toEqual({ original: E2E });
    await page.reload();                                          // the tab doesn't slide into the other community
    await expect(page.locator("#mcoLeft")).toBeVisible();
    await page.locator("#mcoOpen").click();
    await atHome(page); await place(page, "e2e");
    await page.goto(at);
    await expect(page.locator("#signOut")).toHaveText("Sign Out");  // one left: as it always was
    await expect(page.locator("#signOutAll")).toHaveCount(0);

    w.down = false;
    if (at === "account/") await page.goto("home/?tab=account");
    await page.locator("#mcoAdd-jubail").click();
    await form(page, JUB);
    await atHome(page); await place(page, "jubail");
    await page.goto(at);
    w.down = down;
    await page.locator("#signOutAll").click();
    await expect(page.locator(at === "account/" ? "#password" : "#picker")).toBeVisible();
    expect(await signIns(page)).toEqual({});
    expect(Object.keys(await stored(page)).filter((k) => /mco/.test(k))).toEqual([]);
    w.down = false;
    for (const c of ["jubail", "e2e"]) await signedOut(page, "home/?community=" + c);
  });
}

test("a6: the original one signed out: the added one stays; a new tab starts signed out too, and Open goes there; then Sign Out is the plain one and leaves nothing", async ({ page, context }) => {
  const w = world();
  await both(page, w);
  await account(page);
  await page.locator("#mcoGo-e2e").click();
  await atHome(page); await place(page, "e2e");
  await account(page);
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toContainText("signed out of Harbour Test Commons");
  expect(await signIns(page)).toEqual({ jubail: JUB });
  const t = await tab(context, w);                                // as when the app is closed and opened again
  await t.goto("home/");
  await expect(t.locator("#mcoLeft")).toContainText("signed out of Harbour Test Commons");
  await t.locator("#mcoOpen").click();
  await atHome(t); await place(t, "jubail");
  const next = await tab(context, w);
  await next.goto(""); await atHome(next); await place(next, "jubail");      // chosen: no longer signed out
  await next.close();
  await account(t);
  await expect(t.locator("#signOut")).toHaveText("Sign Out");
  await t.locator("#signOut").click();
  await expect(t.locator("#picker")).toBeVisible();
  expect(Object.keys(await stored(t)).filter((k) => /auth-token|mco/.test(k))).toEqual([]);
});

test("a6: the name and the terms screens offer both too, as text links", async ({ page }) => {
  const w = world();
  await both(page, w);
  w.handlers.jc_me_get = (a, who) => ({ status: 200, body: { community: w.accounts[who].community, is_owner: true, home: null, admin_scopes: [], admin_events: [],
    account: { email: who, display_name: null, name_needed: !w.terms }, consent: { needed: !!w.terms, version: "2026-12-23", upcoming: null } } });
  for (const terms of [false, true]) {
    w.terms = terms;
    await page.goto("account/");
    await expect(page.locator("h1")).toHaveText(terms ? "We've updated our terms" : "Your Name");
    await expect(page.locator(".links #signOut")).toHaveText("Sign out of Jubail Commons");
    await expect(page.locator(".links #signOutAll")).toHaveText("Sign out of both");
  }
  await page.locator("#signOutAll").click();
  await expect(page.locator("#password")).toBeVisible();
  expect(await signIns(page)).toEqual({});
});

test("a7: a resident and a community admin never see the switch, and the add form doesn't open for them", async ({ page }) => {
  const w = world();
  await use(page, w);
  await signInAs(page, RES);
  for (const scopes of [[], ["community"]]) {
    w.accounts[RES].scopes = scopes;
    await account(page);
    await settle(page);
    await expect(page.locator("#mcoSec, #signOutAll, .mcotop")).toHaveCount(0);
    await expect(page.locator("#signOut")).toHaveText("Sign Out");
    await page.goto("account/?add=e2e");
    await expect(page).toHaveURL(/\/account\/$/);
    await expect(page.locator("#view")).toContainText(RES);
    await expect(page.locator("#email")).toHaveCount(0);
  }
  expect(Object.keys(await stored(page)).filter((k) => /mco/.test(k))).toEqual([]);
});

test("a7: a second sign-in put into the browser by hand is never used and goes; also for a super admin", async ({ page }) => {
  const w = world();
  await use(page, w);
  for (const [first, second, c] of [[RES, JUB, "jubail"], [E2E, JUB, "jubail"]]) {
    await page.goto("account/");
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await signInAs(page, first);
    await page.evaluate(([k, v]) => { localStorage.setItem(k, v); localStorage.setItem(k.replace("mco-jubail", "other"), v); sessionStorage.setItem("jc_mco_tab", "jubail"); }, [JKEY, JSON.stringify(sessionOf(w, second))]);
    const from = w.sent.length;
    await page.goto("home/?tab=account&community=" + c);
    await expect(page.locator(".signline .who b")).toHaveText(first);
    expect(await signIns(page)).toEqual({ original: first });
    await settle(page);
    expect(by(w, from)).toEqual([first]);
  }
});

test("a7: the note forged by hand as well: the account is asked who it is, once; then it goes and its session is ended", async ({ page }) => {
  const w = world();
  w.accounts["pat@example.com"] = Object.assign(w.acct("e2e", false), { scopes: [] });
  await use(page, w);
  await signInAs(page, RES);
  await page.evaluate(([k, v, u0, u1]) => {
    localStorage.setItem(k, v);
    localStorage.setItem("jc_mco", JSON.stringify({ main: { c: "jubail", u: u0 }, alt: { e2e: u1 }, last: "e2e", names: {} }));
  }, [KEY.replace("auth-token", "mco-e2e-auth-token"), JSON.stringify(sessionOf(w, "pat@example.com")), w.accounts[RES].id, w.accounts["pat@example.com"].id]);
  await settle(page);
  const from = w.sent.length;
  await page.goto("home/?tab=account");
  await atHome(page);
  await account(page);
  await expect(page.locator(".signline .who b")).toHaveText(RES);
  await expect(page.locator("#mcoSec")).toHaveCount(0);
  expect(await signIns(page)).toEqual({ original: RES });
  expect(w.sent.slice(from).filter((r) => r.who === "pat@example.com").map((r) => r.name)).toEqual(["jc_me_get", "logout"]);
});

for (const on of ["original", "added"]) test(`a7: no longer a super admin, seen on the ${on} community's page: the second sign-in goes`, async ({ page }) => {
  const w = world();
  await both(page, w);
  if (on === "original") { await account(page); await page.locator("#mcoGo-e2e").click(); await atHome(page); await place(page, "e2e"); }
  await settle(page);
  w.accounts[E2E].owner = w.accounts[JUB].owner = false;
  const from = w.sent.length;
  await page.goto("");
  await atHome(page); await place(page, "e2e");
  await account(page);
  await expect(page.locator("#mcoSec, #signOutAll")).toHaveCount(0);
  await expect(page.locator("#signOut")).toHaveText("Sign Out");
  expect(await signIns(page)).toEqual({ original: E2E });
  expect(Object.keys(await stored(page)).filter((k) => /mco/.test(k))).toEqual([]);
  expect(w.sent.slice(from).filter((r) => r.who === JUB).map((r) => r.name)).toEqual(on === "original" ? ["logout"] : ["jc_me_get", "logout"]);
});

test("a7: no longer a super admin, and the added sign-in is the only one left: it becomes an ordinary one", async ({ page }) => {
  const w = world();
  await both(page, w);
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  w.accounts[JUB].owner = false;
  await page.goto("");
  await atHome(page); await place(page, "jubail");
  expect(await signIns(page)).toEqual({ original: JUB });
  expect(Object.keys(await stored(page)).filter((k) => /mco/.test(k))).toEqual([]);
});

// a8: which one he signed out of decides where the one that stays is kept, so both ways round
for (const left of ["jubail", "e2e"]) for (const how of ["signs in", "signs up"]) test(`a8: he signs out of ${left}, then a resident ${how}: his other sign-in is gone and never used`, async ({ page }) => {
  const w = world();
  await both(page, w);
  await account(page);
  if (left === "e2e") { await page.locator("#mcoGo-e2e").click(); await atHome(page); await account(page); }
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toBeVisible();
  await settle(page);
  const from = w.sent.length;
  if (how === "signs in") {
    await form(page, RES);
    await atHome(page);
    expect(await signIns(page)).toEqual({ original: RES });
  } else {
    let join, gate = new Promise((r) => { join = r; });
    w.handlers.jc_consent_record = () => gate.then(() => ({ status: 204, body: null }));
    await page.locator("#toJoin").click();
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#go").click();
    await page.locator("#email").fill(NEW);
    await page.locator("#password").fill("long-enough-pw");
    await page.locator("#dname").fill("Lina");
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect.poll(() => signIns(page)).toEqual({ original: NEW });      // at that moment, before the join is even answered
    join();
    await expect(page).toHaveURL(/\/commons\/home\/$/);
  }
  const me = how === "signs in" ? RES : NEW, then = w.sent.length, his = left === "jubail" ? E2E : JUB;
  expect(w.sent.slice(from).filter((r) => r.who === his).map((r) => [r.name, new URL(r.url).searchParams.get("scope")])).toEqual([["logout", "local"]]);   // this session only
  for (const c of ["jubail", "e2e"]) {
    await page.goto("home/?tab=account&community=" + c);
    await expect(page.locator("#view")).not.toContainText("Sam");
    await expect(page.locator("#mcoSec, #signOutAll")).toHaveCount(0);
    await settle(page);
  }
  expect(await signIns(page)).toEqual({ original: me });
  await noMco(page);
  expect(used(w, from)).toEqual([me]);
  expect(by(w, then)).toEqual([me]);                       // both addresses opened: nothing carries his sign-in, not even to end it
});

test("a8: a resident signs in on a page from before the update, which knows only the original: his other sign-in is not used and goes", async ({ page }) => {
  const w = world();
  await both(page, w);
  await settle(page);
  const from = w.sent.length;
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(sessionOf(w, RES))]);
  await page.goto("home/?tab=account&community=jubail");
  await expect(page.locator(".signline .who b")).toHaveText(RES);
  expect(await signIns(page)).toEqual({ original: RES });
  await settle(page);
  expect(used(w, from)).toEqual([RES]);
});

// a8: the page's own sign-in has ended by itself, or can't be renewed just now: Sign In shows, and somebody else uses it
const dead = async (page, w) => {
  await both(page, w);                                       // this tab: Jubail, the added one
  await account(page); await settle(page);
  w.refused = [JUB];
  await expire(page, JKEY);
};
// the library tries the renewal for about 30 s before the page draws Sign In: its clock is moved on until then
const offline = async (page, w) => {
  w.down = "renewal";
  await page.clock.install();
  await page.goto("account/");
  await expect.poll(async () => { await page.clock.runFor(2000); return page.locator("#password").count(); }, { timeout: 15000 }).toBe(1);
  w.down = false;
  await page.clock.resume();
};
for (const how of ["signs in", "resets a password"]) test(`a8: the added sign-in has ended by itself, then a resident ${how}: only their own account`, async ({ page, context }) => {
  const w = world({ resetFor: RES });
  await dead(page, w);
  const from = w.sent.length;
  await page.goto("account/");
  await expect(page.locator("#mcoLeft")).toHaveText("You're signed out of Jubail Commons. This device is still signed in to Harbour Test Commons.");
  expect(await signIns(page)).toEqual({ original: E2E });
  const kept = await stored(page);
  expect([kept["jc_active_day:jubail"], !!kept.jc_active_day]).toEqual([undefined, true]);      // only the ended one's day is forgotten
  let p = page;
  if (how === "signs in") await form(page, RES);
  else {
    await page.locator("#toForgot").click();
    await page.locator("#email").fill(RES);
    await page.locator("#go").click();
    await expect(page.locator("#msg")).toHaveClass(/\bok\b/);
    p = await tab(context, w);
    await p.goto("account/?code=reset-code-1");
    await expect(p.locator("h1")).toHaveText("Choose a New Password");
    await p.locator("#password").fill("brand-new-pw");
    await p.locator("#go").click();
  }
  await atHome(p);
  if (how !== "signs in") expect(w.newPassword).toEqual({ [RES]: "brand-new-pw" });
  for (const c of ["jubail", "e2e"]) {
    await p.goto("home/?tab=account&community=" + c);
    await expect(p.locator(".signline .who b")).toHaveText(RES);
  }
  await settle(p);
  expect(await signIns(p)).toEqual({ original: RES });
  await noMco(p);
  expect(used(w, from)).toEqual([RES]);
});

for (const who of [RES, NEW, E2E]) test(`a8: the added sign-in can't be renewed just now, and ${who === RES ? "a resident signs in" : who === NEW ? "a new resident signs up" : "he signs in with his other account"}: it stays theirs`, async ({ page }) => {
  const w = world();
  await dead(page, w);
  await offline(page, w);
  if (who === NEW) {
    await page.locator("#toJoin").click();
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#go").click();
    await page.locator("#email").fill(NEW);
    await page.locator("#password").fill("long-enough-pw");
    await page.locator("#dname").fill("Lina");
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect(page).toHaveURL(/\/commons\/home\/$/);
  } else { await form(page, who); await atHome(page); }
  await page.goto("home/?tab=account");
  if (who === NEW) await expect(page.locator("#view")).not.toContainText("Sam");          // no home yet: My Home asks for one first
  else await expect(page.locator(".signline .who b")).toHaveText(who);
  await settle(page);
  expect(await signIns(page)).toEqual({ original: who });
  if (who !== E2E) await noMco(page);
  else { await place(page, "e2e"); await expect(page.locator("#mcoAdd-jubail")).toBeVisible(); }
});

test("a8: the added sign-in can't be renewed just now, and a resident resets a password: only theirs changes", async ({ page, context }) => {
  const w = world({ resetFor: RES });
  await dead(page, w);
  await offline(page, w);
  await page.locator("#toForgot").click();
  await page.locator("#email").fill(RES);
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveClass(/\bok\b/);
  const link = await tab(context, w);
  await link.goto("account/?code=reset-code-1");
  await expect(link.locator("h1")).toHaveText("Choose a New Password");
  await link.locator("#password").fill("brand-new-pw");
  await link.locator("#go").click();
  await atHome(link);
  expect(w.newPassword).toEqual({ [RES]: "brand-new-pw" });
  expect(await signIns(link)).toEqual({ original: RES });
  await noMco(link);
});

test("a8: a resident signs in where the added one couldn't be renewed, and the server fails right after: a new tab doesn't open his other one", async ({ page, context }) => {
  const w = world();
  await dead(page, w);
  await offline(page, w);
  w.handlers.jc_me_get = () => ({ status: 503, body: { message: "upstream unavailable" } });
  await form(page, RES);
  await expect(page.locator("#msg")).not.toHaveText("");
  delete w.handlers.jc_me_get;
  const t = await tab(context, w);
  await t.goto("home/");
  await expect(t.locator("#mcoLeft")).toBeVisible();
});

for (const which of ["added", "original"]) test(`the ${which} account is gone from the server: its sign-in goes, the other one stays`, async ({ page }) => {
  const w = world();
  await both(page, w);
  if (which === "original") { await account(page); await page.locator("#mcoGo-e2e").click(); await atHome(page); }
  await settle(page);
  w.accounts[which === "added" ? JUB : E2E].deleted = true;
  await page.goto("home/");
  await expect(page.locator("#mcoLeft")).toContainText(which === "added" ? "signed out of Jubail Commons" : "signed out of Harbour Test Commons");
  expect(await signIns(page)).toEqual(which === "added" ? { original: E2E } : { jubail: JUB });
});

// one sign-in left after a second one: "not a member" is what it is for anyone, the join screen
for (const left of ["added", "original"]) test(`only the ${left} sign-in is left, and it is no longer a member: still signed in, asked to join`, async ({ page }) => {
  const w = world();
  await both(page, w);
  await account(page);
  if (left === "added") { await page.locator("#mcoGo-e2e").click(); await atHome(page); await account(page); }
  await page.locator("#signOut").click();
  await page.locator("#mcoOpen").click();
  await atHome(page);
  await settle(page);
  const who = left === "added" ? JUB : E2E;
  w.accounts[who].community = null;
  await page.goto("account/");
  if (left === "added") {                                    // it becomes the ordinary one, and the page moves on to the start
    await expect(page.getByRole("link", { name: "Finish Joining" })).toBeVisible();
    await page.goto("account/");
  }
  await expect(page.locator("#view")).toContainText(who);
  await expect(page.locator("#mcoLeft")).toHaveCount(0);
  expect(await signIns(page)).toEqual({ original: who });
  await noMco(page);
});

test("the added sign-in ends on a page that never asks who is signed in (Help): a new tab says so, and doesn't open the other one", async ({ page, context }) => {
  const w = world();
  await dead(page, w);
  await page.goto("help/");
  await expect.poll(() => signIns(page)).toEqual({ original: E2E });
  const t = await tab(context, w);
  await t.goto("home/");
  await expect(t.locator("#mcoLeft")).toContainText("signed out of Jubail Commons");
});

for (const who of ["pat@example.com", E2E]) test(`a8: a Sign In page left open from his added sign-in, another tab now a resident's: ${who === E2E ? "a super admin" : "a second resident"} signs in on it and stays signed in`, async ({ page, context }) => {
  const w = world();
  w.accounts["pat@example.com"] = Object.assign(w.acct("jubail", false), { scopes: [] });
  await dead(page, w);
  await offline(page, w);
  const other = await tab(context, w);
  await other.goto("home/?tab=account&community=e2e");
  await other.locator("#signOut").click();              // only this one: the page left open hears nothing of it
  await expect(other.locator("#mcoLeft")).toBeVisible();
  await form(other, RES);
  await atHome(other);
  expect(await signIns(other)).toEqual({ original: RES });
  await noMco(other);
  await form(page, who);
  await atHome(page);
  await page.goto("home/?tab=account");
  await expect(page.locator(".signline .who b")).toHaveText(who);
  expect(await signIns(page)).toEqual({ original: who });
  await noMco(page);
});

// his other sign-in was last used over an hour ago: what ends it has to be renewed first, and is never stored
for (const how of ["answers", "fails", "never answers"]) test(`a8: his other sign-in had been idle for over an hour when a resident signs in: it is renewed only to end it; the renewal ${how}`, async ({ page }) => {
  const w = world({ pushOn: true });
  await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await dead(page, w);
  w.push.endpoints = { [EP1]: E2E };
  await page.goto("account/");
  await expect(page.locator("#mcoLeft")).toBeVisible();
  await expire(page, KEY);
  w.idle = [E2E];
  if (how !== "answers") w.down = how === "fails" ? "renewal" : "renewal hangs";
  const from = w.sent.length;
  await form(page, RES);
  await atHome(page);
  expect(await signIns(page)).toEqual({ original: RES });
  expect(await unsubs(page)).toBe(1);
  await noMco(page);
  await settle(page);
  const his = w.sent.slice(from).filter((r) => r.who === E2E);
  if (how === "answers") {
    await expect.poll(() => w.push.endpoints).toEqual({});
    expect(his.map((r) => r.name).sort()).toEqual(["jc_push_unsubscribe", "logout"]);
    for (const r of his) expect(r.auth).toMatch(/\.renewed$/);
  } else expect(his).toEqual([]);
});

// a8 and a10: his notifications go with his sign-in. who has them; what the server says when asked
for (const [holder, says] of [[E2E, "answers"], [JUB, "answers"], [E2E, "fails"], [E2E, "never answers"], [RES, "answers"]]) {
  test(`a8: ${holder === RES ? "the resident's own notifications stay" : "his notifications (" + (holder === E2E ? "the one that stayed" : "the one that ended") + ") end when a resident signs in"}, the server ${says}`, async ({ page }) => {
    const w = world({ pushOn: true });
    await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
    await dead(page, w);
    w.push.endpoints = { [EP1]: holder };
    await page.goto("account/");
    await expect(page.locator("#mcoLeft")).toBeVisible();
    expect(await unsubs(page)).toBe(0);
    if (says !== "answers") w.handlers.jc_push_status = () => (says === "fails" ? { status: 503, body: { message: "upstream unavailable" } } : new Promise(() => {}));
    await form(page, RES);
    await atHome(page);
    expect(await signIns(page)).toEqual({ original: RES });
    expect(await unsubs(page)).toBe(holder === RES ? 0 : 1);
    if (holder === E2E) await expect.poll(() => w.push.endpoints).toEqual({});     // the one whose sign-in was still there: on the server too
    if (holder === RES) expect(w.push.endpoints).toEqual({ [EP1]: RES });
  });
}
for (const holder of [JUB, E2E]) test(`a7: no longer a super admin on the added community's page: this device's notifications ${holder === JUB ? "go with it" : "stay with the other one"}`, async ({ page }) => {
  const w = world({ pushOn: true });
  await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  await both(page, w);
  await settle(page);
  w.push.endpoints = { [EP1]: holder };
  w.accounts[E2E].owner = w.accounts[JUB].owner = false;
  await page.goto("");
  await atHome(page); await place(page, "e2e");
  expect(await signIns(page)).toEqual({ original: E2E });
  if (holder === JUB) expect(await unsubs(page)).toBeGreaterThan(0);      // the stand-in subscription is back on each page
  else expect(await unsubs(page)).toBe(0);
  await expect.poll(() => w.push.endpoints).toEqual(holder === JUB ? {} : { [EP1]: E2E });
});

test("both sign-ins run out: each page renews its own, under its own name", async ({ page, context }) => {
  const w = world();
  await both(page, w);
  const other = await tab(context, w);
  await other.goto("?community=e2e"); await atHome(other); await place(other, "e2e");
  await settle(page); await settle(other);
  for (const [p, key, email, c] of [[page, JKEY, JUB, "jubail"], [other, KEY, E2E, "e2e"]]) {
    await expire(p, key);
    const was = await stored(p), from = w.sent.length;
    await p.reload(); await atHome(p); await place(p, c);
    await settle(p);
    expect(w.sent.slice(from).filter((r) => r.name === "token").map((r) => JSON.parse(r.body).refresh_token)).toEqual(["rt-" + email]);
    const now = await stored(p);
    expect(JSON.parse(now[key]).expires_at).toBeGreaterThan(1);
    expect(now[key === KEY ? JKEY : KEY]).toBe(was[key === KEY ? JKEY : KEY]);
    expect(await signIns(p)).toEqual({ original: E2E, jubail: JUB });
  }
});

test("Back to a page kept alive from before a switch: the tab is in that page's community again", async ({ page }) => {
  const w = world();
  await both(page, w);                                       // this page: Jubail
  await page.evaluate(() => {                                // what the switch and then Back leave behind and send
    sessionStorage.setItem("jc_mco_tab", "e2e");
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await page.goto("home/?tab=account");
  await place(page, "jubail");
  await expect(page.locator(".signline .who b")).toHaveText(JUB);
});

test("a8: he signs in again instead: both are back, each in its own place", async ({ page }) => {
  const w = world();
  await both(page, w);
  await account(page);
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toBeVisible();
  await form(page, JUB);
  await atHome(page); await place(page, "jubail");
  expect(await signIns(page)).toEqual({ original: E2E, jubail: JUB });
});

test("a tab opened before the second one was added still ends only its own on Sign Out", async ({ page, context }) => {
  const w = world();
  await use(page, w);
  await signInAs(page, E2E);
  const old = await tab(context, w);
  await account(old);
  await addSecond(page);
  await old.locator("#signOut").click();
  await expect(old.locator("#mcoLeft")).toContainText("still signed in to Jubail Commons");
  expect(await signIns(old)).toEqual({ jubail: JUB });
});

test("a9: no sign-in in an address, a request body or a log line: only the authorization header and the sign-in service", async ({ page }) => {
  const w = world(), addresses = [];
  page.on("framenavigated", (f) => addresses.push(f.url()));
  await both(page, w);
  const secrets = await page.evaluate(() => Object.keys(localStorage).filter((k) => /-auth-token$/.test(k)).flatMap((k) => {
    const s = JSON.parse(localStorage.getItem(k)); return [s.access_token, s.refresh_token]; }));
  expect(secrets).toHaveLength(4);
  await account(page);
  const links = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.href).concat(document.body.innerHTML));
  await page.locator("#mcoGo-e2e").click();
  await atHome(page); await place(page, "e2e");
  await account(page);
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toBeVisible();
  await page.locator("#mcoOpen").click();
  await atHome(page);
  await account(page);
  await page.locator("#signOut").click();
  await expect(page.locator("#picker")).toBeVisible();
  const auth = (r) => /\/auth\/v1\//.test(r.url);
  const seen = [].concat(addresses, links, w.logs, w.sent.map((r) => r.url), w.sent.filter((r) => !auth(r)).map((r) => r.body));
  expect(seen.length).toBeGreaterThan(50);
  expect(w.sent.some((r) => r.who === JUB) && w.sent.some((r) => r.who === E2E)).toBe(true);      // the search had both to find
  for (const s of secrets) expect(seen.filter((x) => String(x).includes(s))).toEqual([]);
});

test("a14: deleting the account in one community leaves the other's sign-in working; the last-admin question still comes first", async ({ page }) => {
  const w = world();
  await both(page, w);
  w.accounts[JUB].lastAdmin = w.accounts[E2E].lastAdmin = true;
  await account(page);
  await page.locator("#delConfirm").fill("DELETE");
  await page.locator("#delete").click();
  await expect(page.locator("#delLastAdmin")).toBeVisible();
  expect(w.accounts[JUB].deleted).toBe(false);
  await page.locator("#delAnyway").click();
  await expect(page.locator("#mcoLeft")).toContainText("still signed in to Harbour Test Commons");
  expect([w.accounts[JUB].deleted, w.accounts[E2E].deleted]).toEqual([true, false]);
  expect(await signIns(page)).toEqual({ original: E2E });
  await page.locator("#mcoOpen").click();
  await atHome(page); await place(page, "e2e");
  await account(page);
  await page.locator("#delConfirm").fill("DELETE");
  await page.locator("#delete").click();
  await expect(page.locator("#delLastAdmin")).toBeVisible();
});

test("Commons can't be reached while adding: Try Again, never the form; nothing stored", async ({ page }) => {
  const w = world();
  await use(page, w);
  await signInAs(page, E2E);
  await settle(page);
  w.handlers.jc_me_get = () => ({ status: 503, body: { message: "upstream unavailable" } });
  await page.goto("account/?add=jubail");
  await expect(page.locator("#waitRetry")).toBeVisible();
  await expect(page.locator("#email")).toHaveCount(0);
  delete w.handlers.jc_me_get;
  await page.locator("#waitRetry").click();
  await expect(page.locator("#email")).toBeVisible();
  expect(await signIns(page)).toEqual({ original: E2E });
});

// a12: a long community name, on a small phone: nothing runs out of its card, every button on one line
const LONG = ["The Residences at Harbour Test Island Commons", "كومنز مساكن جزيرة المرفأ التجريبية الجديدة"];
for (const lang of ["en", "ar"]) test(`a12: a long community name at 320 px (${lang})`, async ({ page }) => {
  const w = world({ names: { jubail: NAMES.jubail, e2e: LONG } }), i = lang === "ar" ? 1 : 0;
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
  await use(page, w);
  await signInAs(page, E2E);
  const fits = async (where) => {
    await settle(page);
    const bad = await page.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("the page scrolls sideways");
      for (const n of document.querySelectorAll("#mcoSec li, .signline button, .signline .who, .mcotop > *, .links button")) {
        const r = n.getBoundingClientRect(), card = (n.closest(".panel, .setrows") || document.querySelector("main")).getBoundingClientRect();
        if (r.left < card.left - 0.5 || r.right > card.right + 0.5) out.push(n.textContent + " leaves its card");
        if (n.tagName === "BUTTON" && n.classList.contains("btn") && r.height > 50) out.push(n.textContent + " takes two lines");
      }
      const rows = [...document.querySelectorAll(".mcotop > *")].map((n) => n.getBoundingClientRect());
      rows.forEach((r, k) => { if (k && r.top - rows[k - 1].bottom < 8) out.push(`.mcotop: item ${k + 1} touches the one above it`); });
      return out;
    });
    expect(bad, where).toEqual([]);
  };
  await account(page);
  await expect(page.locator('#mcoSec [aria-current="true"] b')).toHaveText(LONG[i]);
  await fits("My communities");
  await page.locator("#mcoAdd-jubail").click();
  await expect(page.locator(".mcotop .help")).toContainText(LONG[i]);
  await fits("Add a community");
  await form(page, JUB);
  await expect(page.locator("#hub")).toBeVisible();
  await account(page);
  await page.locator("#mcoGo-e2e").click();
  await expect(page.locator("#hub")).toBeVisible();
  await account(page);
  await expect(page.locator("#signOut")).toContainText(LONG[i]);
  await fits("two Sign Out buttons");
  await page.locator("#signOut").click();
  await expect(page.locator("#mcoLeft")).toContainText(LONG[i]);
  await fits("signed out of one");
});

// MCO-c (docs/plans/MCO-c-contract.md row 2): every page a digest links to, as jc-email-send/digest.ts writes the links
const DIGEST = JSON.parse(require("child_process").execFileSync(process.execPath, ["--input-type=module", "-e", `
  const d = await import(${JSON.stringify("file://" + require("path").join(__dirname, "../../../supabase/commons/functions/jc-email-send/digest.ts"))});
  const ref = "00000000-0000-4000-8000-0000000000aa", at = "2027-01-16T17:00", out = new Set();
  const more = { n: { n: 1 }, event: { ref, at, title_en: "X" }, court: { at, title_en: "X" }, thing: { ref, title_en: "X" } };
  for (const [kind, k] of Object.entries(d.KINDS)) {
    const x = d.build({ how: "daily", lang: "en", day: null, code: "a".repeat(32), community: "jubail", sections: [{ key: "home", lines: [{ kind, ...more[k.needs] }], more: 0 }] });
    for (const m of x.text.join("").matchAll(/https:\\/\\/commons\\.ae\\/(\\S*)/g)) if (!m[1].startsWith("email/")) out.add(m[1]);
  }
  console.log(JSON.stringify([...out]));`], { encoding: "utf8" }));
const bare = (u) => u.replace(/[?&]community=jubail/, "");
const picked = (page) => page.evaluate(() => [JC_MCO.c, jcCommunity()]);

test("MCO-c: the digest's links are read from its own code", () => { expect(DIGEST.length).toBeGreaterThan(12); });

// four links a test: two whole pages each, and all of them in one took WebKit on GitHub longer than a test may last
for (let part = 0; part < DIGEST.length; part += 4) test(`MCO-c: every page a digest links to opens in the community the link names, also when the other one was used last (${part / 4 + 1})`, async ({ page, context }) => {
  const w = world();
  await both(page, w);
  await account(page); await page.locator("#mcoGo-e2e").click(); await atHome(page); await place(page, "e2e");      // last used: the other one
  for (const url of DIGEST.slice(part, part + 4)) {
    const t = await tab(context, w);
    await t.goto(bare(url)); await t.waitForFunction(() => typeof jcCommunity === "function" && !!window.JC_MCO);
    expect(await picked(t), "without the name: " + bare(url)).toEqual(["e2e", "e2e"]);
    await t.goto("about:blank"); await t.close();
    const n = await tab(context, w), from = w.sent.length;
    await n.goto(url); await expect(n.locator(".lk-place").first()).toHaveText("Jubail Island"); await settle(n);
    expect(await picked(n), url).toEqual(["jubail", "jubail"]);
    expect([...new Set(w.sent.slice(from).filter((r) => r.page === n && r.who).map((r) => r.who))], url).toEqual([JUB]);
    await n.close();
  }
  const last = await tab(context, w);                                      // the last link's page didn't change what was used last either
  await last.goto(bare(DIGEST[part])); await last.waitForFunction(() => typeof jcCommunity === "function" && !!window.JC_MCO);
  expect(await picked(last), "after the last link").toEqual(["e2e", "e2e"]);
});

test("MCO-c: a resident gets the same page as without the name", async ({ page }) => {
  const w = world();
  await use(page, w); await signInAs(page, RES);
  const open = async (url) => {
    await page.goto("about:blank"); await page.goto(url); await expect(page.locator(".lk-place").first()).toHaveText("Jubail Island"); await settle(page);
    return { at: bare(page.url()), text: await page.locator("main").innerText() };
  };
  for (const url of DIGEST) {
    const plain = await open(bare(url));
    expect(plain.text.trim().length, url).toBeGreaterThan(10);
    expect(await open(url), url).toEqual(plain);
  }
});

for (const [owes, extra, view] of [["a name", { account: { email: RES, display_name: null, name_needed: true } }, "name"],
                                   ["a yes to new terms", { consent: { needed: true, version: "2026-12-23", upcoming: null } }, "consent"]])
  test(`MCO-c: a resident who owes ${owes} first is sent back to what the link was about`, async ({ page }) => {
    const w = world();
    await use(page, w); await signInAs(page, RES);
    w.handlers.jc_me_get = () => ({ status: 200, body: Object.assign({ community: "jubail", account: { email: RES, display_name: "Noor", prefs: {}, name_needed: false }, home: null, admin_scopes: [], admin_events: [], is_owner: false }, extra) });
    const back = async (url) => {
      await page.goto("about:blank"); await page.goto(url);
      await expect(page).toHaveURL(new RegExp("account/\\?view=" + view));
      return new URL(page.url()).searchParams.get("next");
    };
    // the pages whose query is an allowed way back (jcSafeNext); admin/?tab=events isn't one, with or without the name
    const pages = DIGEST.filter((u) => /^(pets|cats|admin\/\?open|marketplace\/\?tab)/.test(u));
    expect(pages.length).toBeGreaterThan(5);
    for (const url of pages) { const plain = await back(bare(url)); expect(plain).toContain("?"); expect(await back(url), url).toBe(plain); }
  });
