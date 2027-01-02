// RCN-b — re-consent for existing members + the in-app notice of a policy change (docs/plans/RCN-contract.md rows 7–11).
// Server (RCN-a, live): jc_me_get's `consent` key { needed, version, upcoming: { version, published } | null }; the
// stub below keeps it like the real server: jc_consent_record makes the member hold that version (needed false,
// nothing upcoming once the listed version is held).
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const { hubBackend, eventsBackend, petsBackend } = require("./backends");
const { settle } = require("./settle");

const NOW = "2027-01-01";                 // JC_CNS_VERSION: the version in force from 2027-01-04
const FUTURE = "2099-01-01";
const OWED = { needed: true, version: NOW, upcoming: null };
const STALE = { needed: true, version: FUTURE, upcoming: null };          // the server wants a version this page doesn't know
const UPCOMING = { needed: false, version: FUTURE, upcoming: { version: FUTURE, published: FUTURE } };

const T = {
  en: {
    title: "We've updated our terms",
    news: "Our Privacy Policy and Terms of Use have changed. You can read them using the links below before you agree.",
    box: "I am 18 or over. I have read the Privacy Policy and agree to the Terms of Use",
    agree: "Agree and Continue", signOut: "Sign out", del: "Don't agree? You can delete your account", later: "Later",
    tick: "Please tick the box to continue.",
    update: "A new version is ready. Tap to refresh.",
    note: "Our Privacy Policy and Terms of Use change on 1 January 2099.", review: "Review and Agree",
  },
  ar: {
    title: "حدّثنا شروطنا",
    news: "تغيّرت سياسة الخصوصية وشروط الاستخدام. يمكنك قراءتها من الروابط أدناه قبل أن توافق.",
    box: "عمري 18 عاماً أو أكثر. قرأت سياسة الخصوصية وأوافق على شروط الاستخدام",
    agree: "أوافق وأتابع", signOut: "سجّل الخروج", del: "لا توافق؟ يمكنك حذف حسابك", later: "لاحقًا",
    tick: "يرجى وضع علامة في المربع للمتابعة.",
    update: "نسخة جديدة من كومنز جاهزة. اضغط للتحديث.",
    // SMF: Safari's engine on macOS writes a comma after the month; the rest is exact
    note: /تتغير سياسة الخصوصية وشروط الاستخدام في 1 يناير،? 2099\./, review: "راجِع ووافق",
  },
};

// every module on (hubBackend's config) so each page can draw once the member has agreed
function rcnBackend(opts = {}) {
  const st = { consent: opts.consent, nameNeeded: !!opts.nameNeeded };
  const me = () => {
    const m = Object.assign({}, opts.member || MEMBER, { account: Object.assign({}, MEMBER.account, st.nameNeeded ? { name_needed: true } : {}) });
    if (st.consent !== undefined) m.consent = st.consent;
    return m;
  };
  const rpc = Object.assign({}, petsBackend().rpc, eventsBackend().rpc, hubBackend().rpc, {
    jc_me_get: (a, c) => (c.signedIn ? ok(me()) : raise("NOT_SIGNED_IN")),
    jc_consent_record: (a) => { st.consent = { needed: false, version: a.p_version, upcoming: null }; return { status: 204, body: null }; },
    jc_display_name_set: (a) => { st.nameNeeded = false; return ok(me()); },
  });
  return { st, rpc };
}

// FRM-c's marker: every time <html data-jc-prompt> is set on a page, that page's path is noted for the tab (sessionStorage
// outlives the hop), so a test can see it was set on the page the member left, before the hop (wraps setAttribute: synchronous,
// so it is noted before location.replace)
const WATCH_PROMPT = () => {
  const set = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (name === "data-jc-prompt" && this === document.documentElement) {
      try { sessionStorage.setItem("rcn_prompt:" + location.pathname, String(value)); } catch (e) {}
    }
    return set.apply(this, arguments);
  };
};

async function setup(page, opts = {}) {
  if (opts.lang === "ar") await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await page.addInitScript(WATCH_PROMPT);
  const b = rcnBackend(opts);
  // intro: true = FRM-c's own switch (its stub marks every intro seen unless told not to): here no intro is pre-seen,
  // so an intro drawn under the prompt would show and mark itself (no effect before FRM-c is merged)
  const { calls } = await stubBackend(page, { rpc: b.rpc, intro: true });
  return { st: b.st, calls };
}
async function signIn(page) {
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
}
const records = (calls) => calls.filter((c) => c.name === "jc_consent_record").map((c) => c.args);
const introKeys = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("jc_intro_") === 0));

async function expectScreen(page, t, needed) {
  await expect(page.locator("h1")).toHaveText(t.title);
  await expect(page.locator("#rcnNew")).toHaveText(t.news);
  await expect(page.locator("label.check:has(#cnsJoin)")).toHaveText(t.box);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/consent-" + (t === T.ar ? "ar" : "en") + ".png" });
  await expect(page.locator("#cnsJoin")).not.toBeChecked();
  await expect(page.locator("label.check:has(#cnsJoin) a").nth(0)).toHaveAttribute("href", "../legal/privacy/");
  await expect(page.locator("label.check:has(#cnsJoin) a").nth(1)).toHaveAttribute("href", "../legal/terms/");
  await expect(page.locator("#go")).toHaveText(t.agree);
  await expect(page.locator("#signOut")).toHaveText(t.signOut);
  if (needed) {
    await expect(page.locator("#rcnDelete")).toHaveText(t.del);
    await expect(page.locator("#rcnDelete")).toHaveAttribute("href", "../home/?tab=account");
    await expect(page.locator("#rcnLater")).toHaveCount(0);
  } else {
    await expect(page.locator("#rcnLater")).toHaveText(t.later);
    await expect(page.locator("#rcnDelete")).toHaveCount(0);
  }
  await expect(page.locator("html")).toHaveAttribute("data-jc-prompt", "rcn");      // FRM-c: no module intro under it
}

// ---------- row 7: asked again, one screen before anything else ----------
for (const lang of ["en", "ar"]) {
  for (const [label, path, back] of [["Commons home", "", /\/commons\/$/], ["Events", "events/", /\/commons\/events\/$/], ["Pets", "pets/", /\/commons\/pets\/$/]]) {
    test(`row 7 (${lang}): ${label} lands on the screen; unticked → asked to tick, no record; ticked → recorded, back on ${label}`, async ({ page }) => {
      const t = T[lang];
      const { calls } = await setup(page, { consent: OWED, lang });
      await signIn(page);
      await expectScreen(page, t, true);                                  // straight after signing in
      await page.goto(path || "./");
      await expect(page).toHaveURL(/\/account\/\?view=consent&next=/);
      expect(new URL(page.url()).searchParams.get("next")).toBe("../" + path);
      await expectScreen(page, t, true);
      if (lang === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      // FRM-c: the page left behind set the marker before the hop, and no module intro was drawn or marked seen
      expect(await page.evaluate((p) => sessionStorage.getItem("rcn_prompt:" + p), new URL(page.url()).pathname.replace(/account\/$/, path)))
        .toBe("rcn");
      await expect(page.locator(".intro")).toHaveCount(0);
      expect(await introKeys(page)).toEqual([]);

      await page.locator("#go").click();
      await expect(page.locator("#msg")).toHaveText(t.tick);
      expect(records(calls)).toEqual([]);
      await page.locator("#cnsJoin").check();
      await page.locator("#go").click();
      await expect(page).toHaveURL(back);
      expect(records(calls)).toEqual([{ p_kind: "join", p_version: NOW }]);
      await page.waitForLoadState("load");
      await settle(page);
      await expect(page).toHaveURL(back);                                 // agreed: no hop back
      expect(await page.locator("html").getAttribute("data-jc-prompt")).toBeNull();
    });
  }
}

// ---------- row 8: the member can refuse and leave ----------
test("row 8: Sign out signs out and lands on the signed-out Commons home", async ({ page }) => {
  const { calls } = await setup(page, { consent: OWED });
  await signIn(page);
  await expect(page.locator("h1")).toHaveText(T.en.title);
  await page.locator("#signOut").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#picker")).toBeVisible();
  expect(calls.some((c) => c.name === "logout")).toBe(true);
  expect(records(calls)).toEqual([]);
});

test("row 8: delete your account opens My Home › Account with Delete Account, no hop back; other tabs hop", async ({ page }) => {
  await setup(page, { consent: OWED });
  await signIn(page);
  await page.locator("#rcnDelete").click();
  await expect(page).toHaveURL(/\/commons\/home\/\?tab=account$/);
  await expect(page.locator("#delete")).toBeVisible();
  await settle(page);
  await expect(page).toHaveURL(/\/commons\/home\/\?tab=account$/);
  await page.locator("#mh-household").click();                          // My Home's other tabs, switched in the page
  await expect(page).toHaveURL(/\/account\/\?view=consent&next=\.\.%2Fhome%2F$/);
  await expect(page.locator("h1")).toHaveText(T.en.title);
});
test("row 8 (MHA row 7): owed, on My Home's Account tab: an App screen's #address typed there is the consent screen too", async ({ page }) => {
  await setup(page, { consent: OWED });
  await signIn(page);
  await page.locator("#rcnDelete").click();
  await expect(page.locator("#delete")).toBeVisible();
  await page.evaluate(() => { location.hash = "#feedback"; });
  await expect(page).toHaveURL(/\/account\/\?view=consent&next=/);
  await expect(page.locator("h1")).toHaveText(T.en.title);
});

for (const [label, member] of [["no home yet", MEMBER_NO_HOME], ["home not pinned", MEMBER_NO_PIN]]) {
  test(`row 8: delete your account works for a member with ${label} (Account tab, not the claim / pin step)`, async ({ page }) => {
    await setup(page, { consent: OWED, member });
    await signIn(page);
    await page.locator("#rcnDelete").click();
    await expect(page).toHaveURL(/\/commons\/home\/\?tab=account$/);
    await expect(page.locator("#delete")).toBeVisible();
    await settle(page);
    await expect(page).toHaveURL(/\/commons\/home\/\?tab=account$/);
  });
}

test("row 8: an invite link with tab=account is not a way round the screen", async ({ page }) => {
  const { calls } = await setup(page, { consent: OWED, member: MEMBER_NO_HOME });
  await signIn(page);
  await expect(page.locator("h1")).toHaveText(T.en.title);              // signed in (the session is saved)
  await page.goto("home/?tab=account&invite=TOKEN_abcdefghijklmnop");
  await expect(page).toHaveURL(/\/account\/\?view=consent&next=/);
  expect(calls.some((c) => /invite_accept/.test(c.name))).toBe(false);
});

test("row 11: ?view=consent with nothing to agree to (agreed in another tab) goes on to where they were going", async ({ page }) => {
  await setup(page, { consent: { needed: false, version: NOW, upcoming: null } });
  await signIn(page);
  await expect(page).toHaveURL(/\/commons\/$/);
  await page.goto("account/?view=consent&next=..%2Fevents%2F");
  await expect(page).toHaveURL(/\/commons\/events\/$/);
});

test("row 8: the Privacy Policy, Terms, Email and Help open without a hop; every other app page hops to the screen", async ({ page }) => {
  await setup(page, { consent: OWED });
  await signIn(page);
  await expect(page.locator("h1")).toHaveText(T.en.title);
  for (const p of ["legal/privacy/", "legal/terms/", "email/", "help/", "help/getting-started/"]) {
    await page.goto(p);
    await settle(page);
    await expect(page, p).toHaveURL(new RegExp("/commons/" + p.replace(/\//g, "\\/") + "$"));
  }
  for (const [p, next] of [["", "../"], ["events/", "../events/"], ["bookings/", "../bookings/"], ["marketplace/", "../marketplace/"],
    ["pets/", "../pets/"], ["cats/", "../cats/"], ["community/", "../community/"], ["admin/", "../admin/"],
    ["home/", "../home/"], ["home/?tab=household", "../home/"], ["home/?tab=app", "../home/"], ["home/?tab=account#feedback", "../home/"]]) {
    await page.goto(p || "./");
    await expect(page, p || "landing").toHaveURL(/\/account\/\?view=consent&next=/);
    expect(new URL(page.url()).searchParams.get("next"), p || "landing").toBe(next);
    await expect(page.locator("h1")).toHaveText(T.en.title);
  }
});

// ---------- row 9: a stale page never loops ----------
for (const lang of ["en", "ar"]) {
  test(`row 9 (${lang}): the server asks for a version this page doesn't know → the update banner, no record, no error`, async ({ page }) => {
    const t = T[lang];
    const { calls } = await setup(page, { consent: STALE, lang });
    await signIn(page);
    await expect(page.locator("h1")).toHaveText(t.title);
    await expect(page.locator("#rcnNew")).toHaveText(t.news);            // the same general line, whatever the version
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect(page.locator("#jcUpdate")).toHaveText(t.update);
    await expect(page.locator("#msg")).toBeHidden();
    expect(records(calls)).toEqual([]);
    await expect(page).toHaveURL(/\/account\/$/);
  });
}

// ---------- row 10: an upcoming change is announced on the Commons home, without blocking ----------
for (const lang of ["en", "ar"]) {
  test(`row 10 (${lang}): one note on the Commons home, no hop; Review → screen with Later; Later back; Agree records it, note gone`, async ({ page }) => {
    const t = T[lang];
    // this page knows the upcoming version (the constant is bumped when the version is listed)
    await page.route(/\/assets\/api\.js$/, async (route) => {
      const r = await route.fetch();
      const body = (await r.text()).replace('var JC_CNS_VERSION = "' + NOW + '";', 'var JC_CNS_VERSION = "' + FUTURE + '";');
      expect(body).toContain('var JC_CNS_VERSION = "' + FUTURE + '";');
      await route.fulfill({ response: r, body });
    });
    const { calls } = await setup(page, { consent: UPCOMING, lang });
    await signIn(page);
    await expect(page).toHaveURL(/\/commons\/$/);                       // not owed: no screen after signing in
    await expect(page.locator("#hub")).toBeVisible();
    await expect(page.locator("#rcnNote .rolenote")).toHaveCount(1);
    const whole = lang === "ar" ? new RegExp("^" + t.note.source + "$") : t.note;
    await expect(page.locator("#rcnNote .rnmsg")).toHaveText(whole);
    if (lang === "ar") {
      const said = (await page.locator("#rcnNote .rnmsg").innerText()).trim();
      for (const [right, wrong] of [["في 1 ", "في 2 "], ["يناير", "فبراير"], ["2099", "2098"]]) {
        expect(said).toContain(right);
        expect(said.replace(right, wrong), "another date: " + wrong).not.toMatch(whole);
      }
    }
    await expect(page.locator("#rcnReview")).toHaveText(t.review);
    await expect(page.locator("#foryou")).not.toContainText(t.note);    // never a For You card
    expect(await page.locator("html").getAttribute("data-jc-prompt")).toBeNull();
    await page.goto("events/");
    await settle(page);
    await expect(page).toHaveURL(/\/commons\/events\/$/);               // no page hops
    await page.goto("./");

    await page.locator("#rcnReview").click();
    await expect(page).toHaveURL(/\/account\/\?view=consent&next=\.\.%2F$/);
    await expect(page.locator("h1")).toHaveText(t.title);
    await expect(page.locator("#rcnLater")).toHaveText(t.later);
    await expect(page.locator("#rcnDelete")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-jc-prompt", "rcn");
    await page.locator("#rcnLater").click();
    await expect(page).toHaveURL(/\/commons\/$/);
    await expect(page.locator("#rcnNote .rolenote")).toHaveCount(1);
    expect(records(calls)).toEqual([]);

    await page.locator("#rcnReview").click();
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect(page).toHaveURL(/\/commons\/$/);
    await expect(page.locator("#hub")).toBeVisible();
    expect(records(calls)).toEqual([{ p_kind: "join", p_version: FUTURE }]);
    await settle(page);
    await expect(page.locator("#rcnNote")).toBeHidden();
    await expect(page.locator("#rcnNote .rolenote")).toHaveCount(0);
  });
}

// ---------- row 11: nothing changes for everyone else ----------
async function rpcNames(page, calls, path) {
  const from = calls.length;
  await page.goto(path || "./");
  await settle(page);
  return calls.slice(from).filter((c) => c.kind === "rpc" && c.name !== "jc_push_status").map((c) => c.name).sort();
}
test("row 11: consent absent or { needed: false, upcoming: null }: no hop, no note, the same requests on Commons home, Events, My Home", async ({ page }) => {
  const { st, calls } = await setup(page, {});                         // consent absent (a server from before RCN-a)
  await signIn(page);
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#hub")).toBeVisible();
  await settle(page);                                                  // or this page's late requests count for the next one
  const seen = {};
  for (const [label, consent] of [["absent", undefined], ["not needed", { needed: false, version: NOW, upcoming: null }]]) {
    st.consent = consent;
    seen[label] = {};
    for (const path of ["", "events/", "home/"]) {
      seen[label][path] = await rpcNames(page, calls, path);
      await expect(page, label + " " + path).toHaveURL(new RegExp("/commons/" + path.replace(/\//g, "\\/") + "$"));
      expect(await page.locator("html").getAttribute("data-jc-prompt")).toBeNull();
      if (!path) {
        await expect(page.locator("#hub")).toBeVisible();
        await expect(page.locator("#rcnNote")).toBeHidden();
        await expect(page.locator("#rcnNote")).toBeEmpty();
      }
    }
  }
  expect(records(calls)).toEqual([]);
  expect(seen["not needed"]).toEqual(seen["absent"]);
  for (const path of ["", "events/", "home/"]) expect(seen["absent"][path].filter((n) => n === "jc_me_get"), path || "landing").toHaveLength(1);
});

// DSR: Commons home shares a settings read that is still running, and only that one. Each wait ends on the page's own state;
// the Events tile proves the home is drawn from the community's settings (without them it is Coming Soon, not a link).
for (const [label, how, reads] of [
  ["still running when the account answers: one read", "held", 1],
  ["still running when the account answers, then failed: asked again", "held, failed", 2],
  ["failed before the account answers: asked again", "failed", 2],
]) {
  test("DSR: the settings read " + label, async ({ page }) => {
    let release, n = 0, on = false;
    const held = new Promise((r) => { release = r; });
    const b = rcnBackend();
    const config = b.rpc.jc_config_get, me = b.rpc.jc_me_get;
    b.rpc.jc_config_get = async (a, c) => {
      if (!on || ++n > 1) return config(a, c);
      if (how !== "failed") await held;
      return how === "held" ? config(a, c) : { status: 500, body: { message: "upstream request failed" } };
    };
    b.rpc.jc_me_get = async (a, c) => { if (on && how === "failed") await held; return me(a, c); };
    await stubBackend(page, { rpc: b.rpc });
    await signIn(page);
    await expect(page.locator("#hub")).toBeVisible();
    await settle(page);
    on = true;
    await page.goto("./");
    await page.waitForFunction(how === "failed" ? () => configFailed : () => !!JC_ME);
    release();
    await expect(page.locator('#tiles a[href="events/"]')).toBeVisible();
    await settle(page);
    expect(n).toBe(reads);
  });
}

test("row 11: a name and the terms both owed: the name screen first, then the terms, then the page", async ({ page }) => {
  const { calls } = await setup(page, { consent: OWED, nameNeeded: true });
  await signIn(page);
  await expect(page.locator("h1")).toHaveText("Your Name");
  await page.goto("events/");
  await expect(page).toHaveURL(/\/account\/\?view=name&next=\.\.%2Fevents%2F$/);
  await page.locator("#dname").fill("Sam");
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText(T.en.title);
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  expect(calls.filter((c) => ["jc_display_name_set", "jc_consent_record"].includes(c.name)).map((c) => c.name))
    .toEqual(["jc_display_name_set", "jc_consent_record"]);
});
