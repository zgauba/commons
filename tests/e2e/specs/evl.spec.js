// EVL (docs/plans/EVL-contract.md rows 1, 2, 5, 6, 8): the Events list's Kinds of Events box (the organizers' templates
// minus Blank), Request an Event and the kind rows opening FBR's request window, past events folded under one line, the
// module-off screen, Help → Events. Rows 3 and 4 (the request's rules and what organizers see) extend fbr.spec.js.
// Stubbed backend, every module on. Screenshots only with SHOT_DIR set.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, raise, CONFIG } = require("./stub");
const { settle } = require("./settle");
const { eventsBackend, signIn, LIVE, PAST, HUB_ALL_ON } = require("./backends");
const { loadStrings, ROOT } = require("./strings-load");

const S = loadStrings();
const t = (lang, k) => S[lang][k];
const ALL_ON = Object.assign({}, CONFIG, { modules: HUB_ALL_ON });
const setLang = (page, lang) => page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
const shot = (loc, name) => (process.env.SHOT_DIR ? loc.screenshot({ path: path.join(process.env.SHOT_DIR, name), fullPage: true }) : null);

// the organizers' templates (Organizer Tools → New Event), read from the source: a template added there without its kind
// row on the Events list fails the "kinds = templates" check below (premortem 2b)
const core = fs.readFileSync(path.join(ROOT, "admin/core.js"), "utf8");
const TEMPLATE_IDS = [...core.slice(core.indexOf("var TEMPLATES = ["), core.indexOf("];", core.indexOf("var TEMPLATES = ["))).matchAll(/^\s*\{ id: "([a-z_]+)"/gm)]
  .map((m) => m[1]).filter((id) => id !== "blank");

const hourAgo = () => new Date(Date.now() - 3600e3).toISOString();
// one upcoming event; past: one that ended an hour ago (not closed yet) and one closed (archived)
const ENDED = Object.assign({}, LIVE, { id: "ended-1", slug: "fireworks", title_en: "Fireworks", title_ar: "ألعاب نارية",
  starts_at: hourAgo(), ended: true, ends_effective: hourAgo(), homes_in: 12, my_status: null });
function backend(list) {
  const eb = eventsBackend();
  return Object.assign({}, eb.rpc, {
    jc_config_get: () => ok(ALL_ON),
    jc_events_list: () => ok(list || [ENDED, Object.assign({}, LIVE, { homes_in: 37, my_status: null }),
                                      Object.assign({}, PAST, { homes_in: 124, my_status: "in" })]),
  });
}
const box = (loc) => loc.boundingBox();

test("kinds = templates: six kinds, the organizer templates other than Blank, in their order", { tag: "@nobrowser" }, () => {
  expect(TEMPLATE_IDS).toEqual(["halloween", "haq_al_laila", "gathering", "market", "yard_sale", "holiday_lights"]);
});

for (const lang of ["en", "ar"]) {
  const other = lang === "en" ? "ar" : "en";
  test(`kinds list (${lang}): Request an Event after the upcoming events, then Kinds of Events open, six rows = the templates`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: backend() });
    await signIn(page);
    await page.goto("events/");
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");

    // ---- row 1: the kinds, open on every visit and foldable while something is planned (KOP), after the request button and before the past line ----
    const head = page.locator("#evKindsFold > summary");
    await expect(head).toHaveText(t(lang, "evl_kinds"));
    await expect(page.locator("#evKindsHead")).toHaveCount(0);
    const rows = page.locator("#evKinds li > button.xrow");
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toBeVisible();
    const chev = head.locator("svg.chev"), turn = () => chev.evaluate((n) => getComputedStyle(n).transform);
    const up = /^matrix\(0, -1, 1, 0,|^matrix\(\S+e-\d+, -1, 1,/, down = /^matrix\(0, 1, -1, 0,|^matrix\(\S+e-\d+, 1, -1,/;
    expect(await turn()).toMatch(up);
    const [sb, cb] = [await box(head), await box(chev)];
    expect(sb.height).toBeGreaterThanOrEqual(44);
    expect(lang === "ar" ? cb.x - sb.x : sb.x + sb.width - cb.x - cb.width).toBeLessThan(2);    // the arrow is at the end side
    expect(sb.y + sb.height).toBeLessThanOrEqual((await box(page.locator("#evPast > summary"))).y);
    await head.click();                                                                          // a tap closes it
    await expect(rows.first()).toBeHidden();
    expect(await turn()).toMatch(down);
    await head.focus();
    await page.keyboard.press("Enter");                                                          // the keyboard opens and closes it
    await expect(rows.first()).toBeVisible();
    expect(await turn()).toMatch(up);
    await page.keyboard.press("Enter");
    await expect(rows.first()).toBeHidden();
    await page.reload();                                                                         // closed last time, open again now
    await expect(rows.first()).toBeVisible();
    expect(await turn()).toMatch(up);
    expect(await rows.evaluateAll((bs) => bs.map((b) => b.dataset.kind))).toEqual(TEMPLATE_IDS);
    await expect(rows.locator("b")).toHaveText(TEMPLATE_IDS.map((k) => t(lang, "tpl_" + k)));
    await expect(rows.locator("div > span")).toHaveText(TEMPLATE_IDS.map((k) => t(lang, "evl_kind_" + k)));
    for (let i = 0; i < 6; i++) {
      const r = rows.nth(i);
      expect((await box(r)).height).toBeGreaterThanOrEqual(44);
      await expect(r.locator("svg.ico")).toHaveCount(1);                                         // the Events dot icon at the start
      await expect(r.locator("svg.chev")).toHaveCount(1);                                        // the arrow at the end
      // name and its line on the same line: the line's first box starts on the name's row
      const [nb, lb] = await r.evaluate((b) => [b.querySelector("b").getClientRects()[0], b.querySelector("div > span").getClientRects()[0]]
        .map((x) => ({ top: x.top, bottom: x.bottom })));
      expect(Math.abs(nb.top - lb.top)).toBeLessThan(4);
      // icon at the start side, chevron at the end side (mirrored in Arabic)
      const [ico, chev] = await Promise.all([box(r.locator("svg.ico")), box(r.locator("svg.chev"))]);
      expect(lang === "ar" ? ico.x > chev.x : ico.x < chev.x).toBe(true);
      expect(await r.locator("svg.chev").evaluate((n) => getComputedStyle(n).transform)).toBe(lang === "ar" ? "matrix(-1, 0, 0, 1, 0, 0)" : "none");
    }
    // ---- row 2: Request an Event, a real button right above the events (RQT) ----
    const req = page.locator("#evRequest");
    await expect(page.getByRole("button", { name: t(lang, "fbr_reason_event_request"), exact: true })).toHaveCount(1);
    await expect(req).toHaveClass(/\bbtn\b.*\bghost\b/);
    const rb = await box(req), firstLive = await box(page.locator(".evlist").first().locator("li").first());
    expect(rb.height).toBeGreaterThanOrEqual(44);
    expect(firstLive.y - (rb.y + rb.height)).toBeGreaterThanOrEqual(8);
    expect(firstLive.y - (rb.y + rb.height)).toBeLessThan(48);
    expect(rb.y + rb.height).toBeLessThanOrEqual((await box(head)).y);
  });

  test(`past folded (${lang}): past events under one closed Past Events (n) line, ended first`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: backend() });
    await signIn(page);
    await page.goto("events/");
    // ---- row 5: past events folded under one closed line, after the button ----
    const fold = page.locator("details#evPast");
    expect(await fold.getAttribute("open")).toBeNull();                                        // closed on every visit
    await expect(fold.locator("summary")).toHaveText(t(lang, "evl_past").replace("{n}", "2"));
    expect((await box(fold.locator("summary"))).height).toBeGreaterThanOrEqual(44);
    await expect(fold.locator("summary svg.chev")).toHaveCount(1);
    const rb = await box(page.locator("#evRequest"));
    expect((await box(fold.locator("summary"))).y).toBeGreaterThan(rb.y + rb.height);
    await expect(page.locator('[data-event="fireworks"]')).toBeHidden();
    await expect(page.locator('[data-event="halloween-2026"]')).toBeHidden();
    await shot(page, `list-${lang}.png`);
    await fold.locator("summary").click();
    await expect(page.locator('[data-event="halloween-2026"] a.evcard')).toBeVisible();
    await expect(fold.locator(".evlist > li")).toHaveCount(2);
    expect(await fold.locator(".evlist > li").evaluateAll((ls) => ls.map((l) => l.dataset.event))).toEqual(["fireworks", "halloween-2026"]);
    await expect(page.locator('[data-event="halloween-2026"] .evmore')).toHaveText(t(lang, "ev_see_numbers"));
    // the weekday and the tile, in this language (RB3-c)
    const day = await page.evaluate(() => ({ full: jcDayText("2026-10-31"), mon: jcDayText("2026-10-31", { weekday: undefined, day: undefined }), wd: jcDayText("2026-10-31", { day: undefined, month: undefined }) }));
    expect(day.full).toContain(day.wd);
    await expect(page.locator('[data-event="halloween-2026"] small')).toContainText(day.full);
    await expect(page.locator('[data-event="halloween-2026"] .datetile > *')).toHaveText([day.mon, "31"]);
    await shot(page, `list-past-open-${lang}.png`);
    await fold.locator("summary").click();
    await expect(page.locator('[data-event="halloween-2026"]')).toBeHidden();
  });

  test(`request opens the form (${lang}): Request an Event and the kind rows open FBR's window; text survives a language switch; the window is modal`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: backend() });
    await signIn(page);
    await page.goto("events/");
    // ---- row 2: the button opens FBR's window with the reason set, the six kinds + Something Else, none picked ----
    const spy = () => page.evaluate(() => {
      const real = window.jcFeedbackOpen;
      window.__opened = [];
      window.jcFeedbackOpen = function(o){ window.__opened.push(JSON.parse(JSON.stringify(Object.assign({}, o, { cfg: undefined })))); return real.apply(this, arguments); };
    });
    await spy();
    const win = page.locator("dialog#fbWin");
    const kindOptions = (l) => [t(l, "fbr_topic_pick"), ...TEMPLATE_IDS.map((k) => t(l, "tpl_" + k)), t(l, "fbr_topic_other")];
    const req = page.locator("#evRequest");
    await req.click();
    await expect(win).toBeVisible();
    await expect(page.locator("#fbReason")).toHaveValue("event_request");
    await expect(page.locator("#fbTopic option")).toHaveText(kindOptions(lang));
    await expect(page.locator("#fbTopic")).toHaveValue("");
    await page.locator("#fbWinClose").click();
    await expect(win).toBeHidden();
    // a kind row opens the same window with that kind picked; the person can change it
    await page.locator('#evKinds [data-kind="market"]').click();
    await expect(win).toBeVisible();
    await expect(page.locator("#fbTopic")).toHaveValue("market");
    expect(await page.evaluate(() => window.__opened)).toEqual([
      { reason: "event_request", page: "events", topics: TEMPLATE_IDS.map((k) => ({ key: k, label: t(lang, "tpl_" + k) })), topic: "" },
      { reason: "event_request", page: "events", topics: TEMPLATE_IDS.map((k) => ({ key: k, label: t(lang, "tpl_" + k) })), topic: "market" }]);
    await page.locator("#fbTopic").selectOption("other");
    await expect(page.locator("#fbTopic")).toHaveValue("other");
    // typed text survives closing, switching the language and reopening on the same page
    await page.locator("#fbBody").fill("Street food night");
    // the window is modal: a tap where the language button is leaves the language as it was. Where the window doesn't cover
    // that point, the tap is one beside the window, which closes it (jcSheet); the text is kept either way
    await page.evaluate(() => window.scrollTo(0, 0));
    const lb = await box(page.locator("#langBtn")), wb = await box(win), x = lb.x + lb.width / 2, y = lb.y + lb.height / 2;
    expect(y, "the language button is on the screen").toBeGreaterThan(0);
    const covered = x >= wb.x && x <= wb.x + wb.width && y >= wb.y && y <= wb.y + wb.height;
    await page.mouse.click(x, y);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    if (!covered) { await expect(win).toBeHidden(); await req.click(); }
    await expect(win).toBeVisible();
    await expect(page.locator("#fbBody")).toHaveValue("Street food night");
    await page.locator("#fbWinClose").click();
    await expect(win).toBeHidden();
    await page.locator("#langBtn").click();
    await expect(page.locator("html")).toHaveAttribute("lang", other);
    await expect(page.locator("#evKindsFold > summary")).toHaveText(t(other, "evl_kinds"));
    await spy();
    await page.locator("#evRequest").click();
    await expect(win).toBeVisible();
    await expect(page.locator("#fbBody")).toHaveValue("Street food night");
    await expect(page.locator("#fbTopic option")).toHaveText(kindOptions(other));                 // labels in the new language
  });

  test(`kinds list (${lang}): no upcoming events → the kinds box comes after the empty line; no past events → no Past line`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: backend([]) });
    await signIn(page);
    await page.goto("events/");
    const none = page.locator("#lists > p.help.jcempty");                                       // FRM-a
    await expect(none).toHaveText(t(lang, "frm_ev").replace("{b}", t(lang, "fbr_reason_event_request")));
    await expect(page.locator("#evKinds li > button.xrow")).toHaveCount(6);
    const nb = await box(none);
    expect(nb.y + nb.height).toBeLessThanOrEqual((await box(page.locator("#evKindsHead"))).y);
    // RB3-c: nothing planned, so the box is open under its heading, and Request an Event right under it, as before
    await expect(page.locator("#evKindsHead")).toHaveText(t(lang, "evl_kinds"));
    await expect(page.locator("#evKinds li > button.xrow").first()).toBeVisible();
    await expect(page.locator("#lists details")).toHaveCount(0);
    const [kb, rb] = [await box(page.locator("#evKinds")), await box(page.locator("#evRequest"))];
    expect(rb.y).toBeGreaterThan(kb.y + kb.height);
    expect(rb.y - (kb.y + kb.height)).toBeLessThan(24);
  });

  // ---- row 8: Help → Events → The events list; the Organizers Requests text; the Events ? ----
  test(`help (${lang}): the events list section says kinds, Request an Event, organizing, Past Events; organizers see kind + answer`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
    await page.goto("help/events/");
    const list = page.locator("#list + ul");
    const strip = (k) => t(lang, k).replace(/\s*\(?\{[a-z]\}\)?$/, "");
    await expect(list.locator("> li")).toHaveCount(7);                                     // 3 kept + Your home is in, kinds, ask, Past
    await expect(list.locator("b")).toContainText([strip("ev_home_in"), strip("evl_kinds"), strip("fbr_reason_event_request"), strip("evl_past")]);
    const text = await list.innerText();
    expect(text).toContain(lang === "en" ? "whether you'd like to organize it yourself" : "هل تودّ تنظيمها بنفسك");
    expect(text).toContain(lang === "en" ? "they follow up with you" : "سيتابعون معك");
    expect(text).not.toContain(lang === "en" ? "Past events move to the bottom" : "تنتقل الفعاليات الماضية إلى الأسفل");
    expect(await page.locator("main").innerText()).not.toContain("{{");
    await page.goto("help/organizers/community/");
    const rq = await page.locator("#requests").evaluate((h) => { let s = ""; for (let e = h.nextElementSibling; e && !/^H[23]$/.test(e.tagName); e = e.nextElementSibling) s += e.innerText + " "; return s; });
    expect(rq).toContain(lang === "en" ? "with the kind and whether the person wants to organize it" : "مع النوع وهل يودّ الشخص تنظيمها");
    expect(rq).toContain(lang === "en" ? "gives no access by itself" : "لا يعطي أي صلاحية بحد ذاته");
    expect(await page.locator("main").innerText()).not.toContain("{{");
  });
}

test("events list: the ? opens Help → Events", async ({ page }) => {
  await stubBackend(page, { rpc: backend() });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#evKindsFold > summary")).toBeVisible();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /help\/events\/$/);
});

test("module off: with Events switched off, the off screen shows and no kinds box or request button", async ({ page }) => {
  const off = Object.assign({}, ALL_ON, { modules: Object.assign({}, HUB_ALL_ON, { events: { enabled: false } }) });
  const { calls } = await stubBackend(page, { rpc: Object.assign(backend(), { jc_config_get: () => ok(off), jc_events_list: () => raise("MODULE_OFF") }) });
  await signIn(page);
  await settle(page);
  calls.length = 0;                                                      // the Commons home asks for its own list
  for (const url of ["events/", "events/?id=" + LIVE.id]) {
    await page.goto(url);
    await expect(page.locator("#evOff")).toHaveText(t("en", "off_line"));
    await expect(page.locator(".jcplace a.setrow b")).toHaveText(["Bookings", "Pets", "Community Cats", "The Community", "Marketplace", "Borrow"]);
    await expect(page.locator("#evKinds [data-kind]")).toHaveCount(0);
    await expect(page.locator("#evRequest")).toHaveCount(0);
  }
  await settle(page);                                                    // RB3-j row 3: nothing asked, no visit counted
  expect(calls.filter((c) => /^jc_event/.test(c.name) || (/^jc_hit/.test(c.name) && c.args.p_page === "events"))).toEqual([]);
});
