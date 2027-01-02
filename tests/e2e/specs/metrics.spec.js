// MET-b — contract docs/plans/MET-contract.md rows 9–11 (recording from the app; Platform Metrics screen).
// Row 9: one jc_active_mark a day, never a broken page, installed vs browser on the visit counter.
// Row 10: how a person found Commons reaches the counter once, right after joining.
// Row 11: the owner's screen (and nobody else's).
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER_NO_HOME } = require("./stub");
const { adminBackend, signIn } = require("./backends");
const { metricsRpc, PUSH, kind, pushWith } = require("./metrics-backend");
const { MARK, marked, openedRpc } = require("./push-backend");
const mco = require("./mco-backend");

const named = (calls, name) => calls.filter((c) => c.name === name);
// a percentage is wrapped in direction marks (so Arabic doesn't flip it): match with or without them
const pc = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/(\d+(?:\.\d+)?%)/g, "\u2066?$1\u2069?"));
const dubaiToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });

// the page has drawn its member view (the bar appears after jcState resolved) and has gone quiet
async function settled(page) {
  await expect(page.locator("#tabbar")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test.describe("row 9: the activity mark", () => {
  test("once a day however many pages are opened; once more when the stored day changes", async ({ page }) => {
    const { calls } = await stubBackend(page);
    await signIn(page);
    await page.goto("");               // Commons home
    await settled(page);
    // the day is stored once the answer arrived. (A page left before the answer comes back asks again on the next
    // page: harmless, the server keeps one row a day. So count from here, once the day is stored.)
    await expect.poll(() => page.evaluate(() => localStorage.getItem("jc_active_day"))).toBe(dubaiToday());
    const first = named(calls, "jc_active_mark");
    expect(first.length).toBeGreaterThanOrEqual(1);
    expect(first.every((c) => c.signedIn)).toBe(true);
    await page.goto("events/");
    await settled(page);
    await page.goto("");
    await settled(page);
    expect(named(calls, "jc_active_mark")).toHaveLength(first.length);

    await page.evaluate(() => localStorage.setItem("jc_active_day", "2001-01-01"));   // a later day than the stored one
    await page.goto("events/");
    await settled(page);
    expect(named(calls, "jc_active_mark")).toHaveLength(first.length + 1);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("jc_active_day"))).toBe(dubaiToday());
  });

  test("signed-out and not-member visits send none", async ({ page }) => {
    const { calls } = await stubBackend(page);
    await page.goto("");                                   // landing, signed out
    await expect.poll(() => named(calls, "jc_hit_v2").length).toBe(1);
    await page.goto("events/");                            // a module page signed out: sends the visitor to sign in
    await expect(page).toHaveURL(/account\//);
    expect(named(calls, "jc_active_mark")).toHaveLength(0);

    const nm = await stubBackend(page, { rpc: { jc_me_get: (a, ctx) => (ctx.signedIn ? raise("NOT_MEMBER") : raise("NOT_SIGNED_IN")) } });
    await page.goto("account/");
    await page.locator("#email").fill("a@example.com");
    await page.locator("#password").fill("correct-horse");
    await page.locator("#go").click();
    await expect(page.locator("#code")).toBeVisible();     // signed in, but not in a community: the join-code step
    await page.waitForLoadState("networkidle");
    expect(named(nm.calls, "jc_me_get").length).toBeGreaterThan(0);
    expect(named(nm.calls, "jc_active_mark")).toHaveLength(0);
  });

  test("MCO a11: two communities on one device: both accounts are marked, and reopening either sends nothing again", async ({ page }) => {
    const w = mco.world(), marks = () => w.sent.filter((r) => r.name === "jc_active_mark").map((r) => r.who);
    const day = (k) => expect.poll(() => page.evaluate((x) => localStorage.getItem(x), k)).toBe(dubaiToday());
    await mco.both(page, w);
    await day("jc_active_day:jubail");
    await page.goto("home/?tab=account");
    await page.locator("#mcoGo-e2e").click();
    await mco.atHome(page); await mco.place(page, "e2e");
    await day("jc_active_day");
    await settled(page);
    expect([...new Set(marks())].sort()).toEqual([mco.JUB, mco.E2E].sort());
    const n = marks().length;                                // as above: a page left before its answer may have asked twice
    for (const c of ["jubail", "e2e", "jubail"]) {
      await page.goto("?community=" + c);
      await mco.place(page, c);
      await settled(page);
    }
    expect(marks()).toHaveLength(n);
  });

  test("a 500 from jc_active_mark never touches the page, and the day is tried again next load", async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: { jc_active_mark: () => ({ status: 500, body: { message: "down" } }) } });
    await signIn(page);                // the sign-in pages already tried, and failed: the day is never stored
    await page.waitForLoadState("networkidle");      // the sign-in pages' own tries have all been sent
    const before = named(calls, "jc_active_mark").length;
    await page.goto("");
    await settled(page);
    await expect(page.locator("#hub")).toBeVisible();
    await expect(page.locator("#msg")).toBeHidden();
    await expect(page.locator('[role="alert"]:visible')).toHaveCount(0);
    expect(named(calls, "jc_active_mark")).toHaveLength(before + 1);       // one try per page load, not one per tap
    expect(await page.evaluate(() => localStorage.getItem("jc_active_day"))).toBeNull();   // not marked as done
    await page.reload();
    await settled(page);
    expect(named(calls, "jc_active_mark")).toHaveLength(before + 2);
  });
});

// docs/plans/NTK-contract.md row 10 (the loop over every section's address, signed in and out, is in push.spec.js)
test.describe("NTK: a tapped notification is reported", () => {
  const sent = (calls) => named(calls, "jc_push_opened").map((c) => c.args.p_mark);
  const kept = (page) => page.evaluate(() => sessionStorage.getItem("jc_opened"));

  test("once for each mark, never for an ordinary visit", async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: openedRpc });
    await signIn(page);
    await page.goto("events/");
    await settled(page);
    expect(sent(calls)).toEqual([]);
    await page.goto(marked("home/?tab=app#notifications"));
    await settled(page);
    await expect(page).toHaveURL(/\/home\/\?tab=app#notifications$/);      // the rest of the address stays as it was
    expect(sent(calls)).toEqual([MARK]);
    await expect.poll(() => kept(page)).toBeNull();
    await page.reload();
    await settled(page);
    await page.goto("events/");
    await settled(page);
    expect(sent(calls)).toEqual([MARK]);
    await page.goto(marked("events/", "another"));
    await settled(page);
    expect(sent(calls)).toEqual([MARK, "another"]);
  });

  for (const how of ["fails", "never answers"]) test(`a report that ${how}: the page works, shows no error, and the next page in the tab tries again`, async ({ page }) => {
    let answer = how === "fails" ? () => ({ status: 500, body: { message: "down" } }) : () => new Promise(() => {});
    const { calls } = await stubBackend(page, { rpc: { jc_push_opened: (a) => answer(a) } });
    await signIn(page);
    for (const [i, address] of [marked(""), "events/"].entries()) {
      await page.goto(address);
      await expect(page.locator(i ? "#view h1" : "#hub")).toBeVisible();
      await expect(page.locator("#tabbar")).toBeVisible();
      await expect.poll(() => sent(calls)).toEqual(Array(i + 1).fill(MARK));          // one try per page
      await expect(page.locator("#msg")).toBeHidden();
      await expect(page.locator('[role="alert"]:visible')).toHaveCount(0);
      expect(await kept(page)).toBe(MARK);
    }
    answer = openedRpc.jc_push_opened;
    await page.goto("");
    await expect.poll(() => kept(page)).toBeNull();
    expect(sent(calls)).toHaveLength(3);
  });
});

test.describe("row 9: installed or browser", () => {
  test("a browser tab sends p_installed false", async ({ page }) => {
    const { calls } = await stubBackend(page);
    await page.goto("");
    await expect.poll(() => named(calls, "jc_hit_v2").length).toBe(1);
    expect(named(calls, "jc_hit_v2")[0].args).toEqual({ p_community: "jubail", p_page: "landing", p_installed: false });
    expect(named(calls, "jc_hit")).toHaveLength(0);          // the old call is for cached pages only
  });

  test("the Home Screen app (standalone display mode) sends p_installed true", async ({ page }) => {
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => /display-mode:\s*standalone/.test(q)
        ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null }
        : real(q);
    });
    const { calls } = await stubBackend(page);
    await page.goto("");
    await expect.poll(() => named(calls, "jc_hit_v2").length).toBe(1);
    expect(named(calls, "jc_hit_v2")[0].args.p_installed).toBe(true);
  });
});

// the join flow of account.spec.js: jc_me_get answers NOT_MEMBER until jc_join_v2 succeeds
function joinRpc() {
  const joined = { member: false };
  return {
    jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : joined.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER")),
    jc_join_v2: () => { joined.member = true; return ok(MEMBER_NO_HOME); },
    jc_display_name_set: () => ok(MEMBER_NO_HOME),
  };
}
async function joinFlow(page, path) {
  await page.goto(path);
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();   // CNS: the required join box
  await page.locator("#go").click();
}
const INVITE = "abcdefghijklmnop1234";

test.describe("row 10: how someone found Commons", () => {
  test("a ?s=wa link, then sign-up and join, sends whatsapp once; a later page load sends nothing more", async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: joinRpc() });
    await page.goto("?s=wa");                              // the shared link lands on Commons
    await expect.poll(() => named(calls, "jc_hit_v2").length).toBe(1);
    await joinFlow(page, "account/?view=join");
    await expect(page).toHaveURL(/\/commons\/home\/$/);
    expect(named(calls, "jc_join_source_note").map((c) => c.args)).toEqual([{ p_source: "whatsapp" }]);
    expect(named(calls, "jc_join_source_note")[0].signedIn).toBe(true);
    await page.goto("");
    await settled(page);
    expect(named(calls, "jc_join_source_note")).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem("jc_src"))).toBeNull();
  });

  test("joining with a household invite waiting sends invite, even after a ?s=wa visit", async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: joinRpc() });
    await page.goto("?s=wa");
    await joinFlow(page, "account/?view=join&next=" + encodeURIComponent("../home/?invite=" + INVITE));
    await expect.poll(() => named(calls, "jc_join_source_note").length).toBe(1);
    expect(named(calls, "jc_join_source_note")[0].args).toEqual({ p_source: "invite" });
  });

  test("a plain join sends direct", async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: joinRpc() });
    await joinFlow(page, "account/?view=join");
    await expect(page).toHaveURL(/\/commons\/home\/$/);
    expect(named(calls, "jc_join_source_note").map((c) => c.args)).toEqual([{ p_source: "direct" }]);
  });

  test("a stalled note holds the join for at most 3 seconds", async ({ page }) => {
    const slow = () => new Promise((done) => setTimeout(() => done(ok(null)), 20000));   // the network hangs
    const { calls } = await stubBackend(page, { rpc: Object.assign(joinRpc(), { jc_join_source_note: slow }) });
    await joinFlow(page, "account/?view=join");
    await expect(page).toHaveURL(/\/commons\/home\/$/, { timeout: 8000 });
    expect(named(calls, "jc_join_source_note")).toHaveLength(1);
  });

  test("a failed note never stops the join", async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: Object.assign(joinRpc(), { jc_join_source_note: () => raise("TOO_LATE") }) });
    await joinFlow(page, "account/?view=join");
    await expect(page).toHaveURL(/\/commons\/home\/$/);
    expect(named(calls, "jc_join_source_note")).toHaveLength(1);
  });

  test("a ?s=wa visit by an existing member records nothing", async ({ page }) => {
    const { calls } = await stubBackend(page);
    await signIn(page);
    await page.goto("?s=wa");
    await settled(page);
    expect(named(calls, "jc_join_source_note")).toHaveLength(0);
  });
});

async function openMetrics(page, opts = {}) {
  const m = metricsRpc(opts);
  const ab = adminBackend({ scopes: ["community"], owner: opts.owner !== false });
  const sb = await stubBackend(page, { rpc: Object.assign({}, ab.rpc, m.rpc) });
  await signIn(page);
  return { m, calls: sb.calls };
}

test.describe("row 11: the owner's Platform Metrics screen", () => {
  test("the owner sees the row in Organizer Tools and it opens the screen with every section and the numbers", async ({ page }) => {
    const { calls } = await openMetrics(page);
    await page.goto("admin/?tab=community");
    await expect(page.locator("#metOpen")).toContainText("Platform Metrics");
    await page.locator("#metOpen").click();
    await expect(page).toHaveURL(/\/commons\/admin\/metrics\/$/);
    await expect(page.locator("h1")).toHaveText("Platform Metrics");
    await expect(page.locator("h2.group")).toHaveText(["Penetration", "Active Users"]);
    // RB3-i: the long sections are closed at first; what isn't in one is in view
    const folds = page.locator("#view details");
    await expect(folds.locator("summary")).toHaveText(["Last 12 weeks", "Retention", "Funnel", "Sources", "Modules", "Notifications"]);
    for (const text of ["Counts only. No name, email or home appears on this screen.", /^Updated 18 Dec\D+10:20$/, "The platform total leaves out test communities.",
      /^As of Thu 17 Dec\. A day counts/, "Jubail Commons", "End-to-End Test (test community"]) await expect(page.locator("#view").getByText(text).filter({ visible: true })).toHaveCount(1);
    for (const f of await folds.all()) {
      const inside = f.locator(":scope > :not(summary)");
      await expect(inside.first()).toBeHidden();
      await f.locator("summary").click();
      for (const part of await inside.all()) await expect(part).toBeVisible();
    }
    await expect(folds.first().locator("li")).toHaveCount(3);                 // 21 days: three weeks
    await expect(folds.first().locator("li").first()).toContainText("35 in 7 days · 44 in 30 days");
    expect(named(calls, "jc_platform_metrics")).toHaveLength(1);
    expect(named(calls, "jc_push_numbers")).toHaveLength(1);

    // Penetration: the platform total, then each community; the test community is labelled
    const box = (id) => page.locator(id + " > div").evaluateAll((all) => all.map((d) => [...d.children].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((n) => n.textContent.replace(/[\u2066\u2069]/g, ""))));
    expect(await box("#metPen")).toEqual([["31", "of 124", "Homes with a member"], ["25%", "Penetration"], ["52", "Accounts"]]);
    await expect(page.locator(".care li", { hasText: "End-to-End Test" }).first()).toContainText("test community");
    await expect(page.locator(".care li", { hasText: "Jubail Commons" }).first()).toContainText(pc("31 of 124 homes · 25%"));
    // Active users: the latest day, as the server counted it
    expect(await box("#metActive")).toEqual([["20", "Active in 1 day"], ["35", "Active in 7 days"], ["44", "Active in 30 days"]]);
    // Retention: 14 of 20 and 6 of 12; months not reached are dashes
    const oct = page.locator(".care li", { hasText: "Oct 2026 · 20 joined" });
    await expect(oct).toContainText(pc("Month 1: 70%"));
    await expect(oct).toContainText("Month 3: –");
    await expect(page.locator(".care li", { hasText: "Nov 2026 · 12 joined" })).toContainText(pc("Month 1: 50%"));
    // Funnel: November
    const nov = page.locator(".care li", { hasText: "Landing page views: 480" });
    await expect(nov).toContainText("Sign-ups: 12");
    await expect(nov).toContainText("Homes claimed: 10");
    await expect(nov).toContainText("First action within 7 days: 6");
    await expect(nov).toContainText("Notifications on: 5");
    await expect(nov).toContainText(pc("Installed share of visits: 25%"));
    // Sources: totals, and the WhatsApp caveat
    await expect(page.locator("#metSources")).toContainText("Household invite");
    await expect(page.locator("#metSources dd")).toHaveText(["4", "6", "2"]);
    await expect(page.locator("#view")).toContainText("?s=wa");
    // Modules: the latest snapshot lines
    await expect(page.locator("#view")).toContainText("Marketplace: 7 for sale · 3 free · 2 to borrow · 4 new in 24 h");
    await expect(page.locator("#view")).toContainText("Cats: Off");
    // counts only: no person anywhere on the screen
    await expect(page.locator("#view")).not.toContainText("@");
    await expect(page.locator("#view ul:not(.care):not(#metPush ul)")).toHaveCount(0);       // no bulleted lists, but in Notifications (Zeeshan 2027-01-01)
  });

  test("Refresh reads the numbers again; a failed read says so and offers Refresh", async ({ page }) => {
    const { m } = await openMetrics(page);
    await page.goto("admin/metrics/");
    await expect(page.locator("#metPen")).toBeVisible();
    await page.locator("#metRet > summary").click();
    await page.locator("#metRefresh").click();
    await expect.poll(() => m.calls.n).toBe(2);
    await expect(page.locator("#metPen")).toBeVisible();
    // a section left open stays open, after Refresh and in the other language; the rest stay closed
    const open = () => page.locator("#view details").evaluateAll((all) => all.filter((d) => d.open).map((d) => d.id));
    expect(await open()).toEqual(["metRet"]);
    await page.locator("#langBtn").click();
    await expect(page.locator("#metRet > summary")).toHaveText("الاستمرارية");
    expect(await open()).toEqual(["metRet"]);
  });

  for (const lang of ["en", "ar"]) test("the number boxes: three in a row on a small phone, big numbers whole, a missing one is a dash (" + lang + ")", async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const m = metricsRpc(), real = m.rpc.jc_platform_metrics;
    m.rpc.jc_platform_metrics = (...a) => {
      const d = JSON.parse(JSON.stringify(real(...a).body));
      Object.assign(d.total, { homes: 9999, occupied: 8888, penetration_pct: 88.9, accounts: null });
      return ok(d);
    };
    await stubBackend(page, { rpc: Object.assign({}, adminBackend({ scopes: ["community"], owner: true }).rpc, m.rpc) });
    await signIn(page);
    await page.goto("admin/metrics/");
    await expect(page.locator("#metPen dd")).toHaveText(["8888", lang === "ar" ? "من 9999" : "of 9999", pc("88.9%"), "–"]);
    const faults = [];
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({ width, height: 800 });
      faults.push(...await page.evaluate((w) => [...document.querySelectorAll(".numboxes")].flatMap((dl) => {
        const all = [...dl.children].map((b) => b.getBoundingClientRect()), out = [];
        if (all.length !== 3 || all.some((r) => Math.abs(r.top - all[0].top) > 1 || Math.abs(r.width - all[0].width) > 1 || Math.abs(r.height - all[0].height) > 1)) out.push(`${w}px ${dl.id}: not three equal boxes in a row`);
        [...dl.children].forEach((b, i) => { for (const n of b.querySelectorAll("dt, dd")) {
          const r = document.createRange(); r.selectNodeContents(n);
          for (const c of r.getClientRects()) if (c.left < all[i].left + 1 || c.right > all[i].right - 1 || c.bottom > all[i].bottom) { out.push(`${w}px "${n.textContent}" leaves its box`); break; }
        } });
        return out;
      }), width));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    expect(faults).toEqual([]);
  });

  test("a failed read: says it could not load, no numbers", async ({ page }) => {
    await openMetrics(page, { fail: true });
    await page.goto("admin/metrics/");
    await expect(page.locator("#metFailed")).toContainText("Couldn't load the numbers.");
    await expect(page.locator("#metPen")).toHaveCount(0);
  });

  test("a community admin who is not the owner sees no row, and the page itself says no", async ({ page }) => {
    const { m } = await openMetrics(page, { owner: false });
    await page.goto("admin/?tab=community");
    await expect(page.locator("#healthOpen")).toBeVisible();
    await expect(page.locator("#metOpen")).toHaveCount(0);
    await page.goto("admin/metrics/");
    await expect(page.locator("#metDenied")).toHaveText("Only the person who runs Commons can see platform metrics.");
    await expect(page.locator("#metPen")).toHaveCount(0);
    expect([m.calls.n, m.calls.push]).toEqual([0, 0]);                      // not even asked
  });

  test("Arabic: the screen is right-to-left and every section label is Arabic", async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
    await openMetrics(page);
    await page.goto("admin/metrics/");
    await expect(page.locator("h1")).toHaveText("مؤشرات المنصة");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("h2.group").first()).toHaveText("نسبة الانتشار");
    await expect(page.locator("#view")).not.toContainText("met_");
  });
});

// docs/plans/NTK-contract.md rows 12, 13 and 21
test.describe("NTK: the Notifications part", () => {
  const W = {
    en: { name: "Notifications", help: ["Counted up to Thu 17 Dec.", "Opened is a minimum. Not opened can also mean the phone never showed it, or the report was lost."], heads: ["7 days", "28 days", "Sent", "Opened", "Sent", "Opened"],
      kinds: ["Parcel for your home", "A pet is missing", "Sign-ups open for an event", "Test notification", "The digest needs a look", "Several at once", "\u2066new_kind\u2069"],
      none: "Nothing sent in 28 days.",
      quiet: "None opened in 7 days. Check that notifications arrive.", failed: "Couldn't load the numbers." },
    ar: { name: "الإشعارات", help: [/^العدّ حتى .*17 ديسمبر\.$/, "عدد ما فُتح حدّ أدنى. ما لم يُفتح قد يعني أيضًا أن الهاتف لم يعرضه، أو أن بلاغ فتحه ضاع."], heads: ["7 أيام", "28 يومًا", "أُرسل", "فُتح", "أُرسل", "فُتح"],
      kinds: ["طرد لمنزلك", "حيوان أليف مفقود", "فتح التسجيل في فعالية", "إشعار تجريبي", "بريد كومنز يحتاج إلى مراجعة", "عدة إشعارات معًا", "\u2066new_kind\u2069"],
      none: "لم يُرسل شيء خلال 28 يومًا.",
      quiet: "لم يُفتح أي إشعار خلال 7 أيام. تحقق من وصول الإشعارات.", failed: "تعذّر تحميل الأرقام." },
  };
  const card = (page, name) => page.locator("#metPush .care > li", { has: page.locator("h2", { hasText: name }) });
  const row = (page, name) => card(page, name).locator("tbody");
  const line = (k, ...n) => k + n.join("");                                              // a row's cells, read one after the other
  async function show(page, lang, opts) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const x = await openMetrics(page, opts);
    await page.goto("admin/metrics/");
    await expect(page.locator("#metPen")).toBeVisible();
    return x;
  }

  for (const lang of ["en", "ar"]) {
    const t = W[lang];
    test(`per community and kind, sent and opened in 7 and 28 days; what opened means; no percentage (${lang})`, async ({ page }) => {
      await show(page, lang);
      await page.locator("#metPush > summary").click();
      await expect(page.locator("#metPush > summary")).toHaveText(t.name);
      await expect(page.locator("#metPush > .help li")).toHaveText(t.help);
      await expect(card(page, "Jubail Commons").locator("thead th")).toHaveText(t.heads);
      const sent = PUSH.communities[1].kinds.filter((k) => k.sent_28);                       // cat_report: nothing sent, left out
      await expect(row(page, "Jubail Commons")).toHaveText(sent.map((k, i) => line(t.kinds[i], k.sent_7, k.opened_7, k.sent_28, k.opened_28)));
      await expect(row(page, "Jubail Commons").first().locator("td")).toHaveText([sent[0].sent_7, sent[0].opened_7, sent[0].sent_28, sent[0].opened_28].map(String));
      await expect(card(page, "End-to-End Test").locator(".note")).toHaveText(t.none);
      await expect(row(page, "End-to-End Test")).toHaveCount(0);
      await expect(page.locator("#metPush")).not.toContainText(/[%٪]|undefined|null|NaN/);
      await expect(page.locator(".metquiet")).toHaveCount(0);
    });

    test(`on the smallest phone every number and heading stays on one line, no name breaks inside a word, and nothing scrolls sideways (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await show(page, lang, { push: pushWith(kind("borrow_request", 1234, 1034, 4321, 4021), kind("a_kind_with_a_long_name_here", 24, 10, 61, 30)) });
      await page.locator("#metPush > summary").click();
      await expect(row(page, "Jubail Commons")).toHaveCount(2);
      const lines = await card(page, "Jubail Commons").locator("thead th, tbody td").evaluateAll((cells) => cells.map((c) => {
        const r = document.createRange(); r.selectNodeContents(c);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
      }));
      expect(lines).toEqual(Array(14).fill(1));
      const broken = await card(page, "Jubail Commons").locator("tbody th").evaluateAll((ths) => ths.flatMap((th) => {       // a name wraps between words, never inside one
        const n = document.createTreeWalker(th, NodeFilter.SHOW_TEXT).nextNode(), out = [];
        for (const m of n.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) out.push(m[0]); }
        return out;
      }));
      expect(broken).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const [table, box] = await card(page, "Jubail Commons").evaluate((li) => [li.querySelector("table").getBoundingClientRect().width, li.clientWidth - 2 * parseFloat(getComputedStyle(li).paddingLeft)]);
      expect(table).toBeLessThanOrEqual(box + 1);
    });

    test(`a missing or odd number is a dash, not 0 (${lang})`, async ({ page }) => {
      await show(page, lang, { push: pushWith({ kind: "parcel", sent_7: null, opened_7: "6", sent_28: 31 }) });
      await page.locator("#metPush > summary").click();
      await expect(row(page, "Jubail Commons")).toHaveText([line(t.kinds[0], "–", "–", 31, "–")]);
    });

    for (const [how, opts] of [["can't be read", { pushFail: true }], ["comes back odd", { push: { to: null, communities: null } }]]) test(`only this part ${how}: it says so, the rest still shows (${lang})`, async ({ page }) => {
      await show(page, lang, opts);
      await expect(page.locator(".metquiet")).toContainText([t.name + t.failed]);
      await expect(page.locator(".metquiet")).toBeVisible();
      await expect(page.locator("#metActive, #metMod")).toHaveCount(2);
      await expect(page.locator("#metPush, #metFailed")).toHaveCount(0);
    });

    test(`going quiet: 20 sent and none opened in 7 days shows without a tap; 19 sent, or 1 opened, doesn't (${lang})`, async ({ page }) => {
      const opts = {}, parcel = t.kinds[0], pet = t.kinds[1];
      await show(page, lang, opts);
      for (const [what, kinds, want] of [
        ["one kind", [kind("parcel", 20, 0, 20, 0), kind("pet_missing", 5, 1, 5, 1)], ["Jubail Commons · " + parcel]],
        ["19 sent", [kind("parcel", 19, 0, 60, 0)], []],
        ["1 opened", [kind("parcel", 20, 1, 20, 1)], []],
        ["the community, from two kinds", [kind("parcel", 10, 0, 10, 0), kind("pet_missing", 10, 0, 10, 0)], ["Jubail Commons"]],
        ["19 in the community", [kind("parcel", 10, 0, 10, 0), kind("pet_missing", 9, 0, 9, 0)], []],
        ["two kinds, a third opened", [kind("parcel", 20, 0, 20, 0), kind("pet_missing", 30, 0, 30, 0), kind("test", 1, 1, 1, 1)], ["Jubail Commons · " + parcel, "Jubail Commons · " + pet]],
        ["opened isn't known", [kind("parcel", 20, null, 20, null)], []],
      ]) {
        opts.push = pushWith(...kinds);
        await page.locator("#metRefresh").click();
        await expect(page.locator(".metquiet"), what).toHaveText(want.map((w) => w + t.quiet));
        await expect(row(page, "Jubail Commons"), what).toHaveCount(kinds.length);
        await expect(row(page, "Jubail Commons").first(), what).toContainText(String(kinds[0].sent_28));    // this round's numbers are the ones drawn
        await expect(page.locator(".metquiet"), what).toHaveText(want.map((w) => w + t.quiet));
        for (const line of await page.locator(".metquiet").all()) await expect(line, what).toBeVisible();
      }
    });
  }
});

test("HLF: every app screen has the ? (EN + AR): Organizer Tools metrics", async ({ page }) => {
  const { oneQ } = require("./hlf-x");
  await openMetrics(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("admin/metrics/");
    await expect(page.locator("#metPen")).toBeVisible();
    await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/organizers\/$/);
    await oneQ(page, "metrics " + lang);
  }
});
