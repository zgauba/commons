// CC-8c: made-up protocol pages and the five functions of 20261230160000_cc8a_cat_protocols, for the Cats page. Nothing here is
// a real programme's text, number, clinic or person; every page says "(sample)".
// protocolsRpc(scopes, opts) → { rpc, st }: rpc answers as the server does for someone holding these admin scopes; st holds the
// pages, and what a test sets: st.fail[name] = a code to raise, or a function returning an answer (once: st.once[name]).
const { expect } = require("@playwright/test");
const { ok, raise, askedSince } = require("./stub");
const { settle } = require("./settle");

const pid = (n) => "eeeeeeee-0000-4000-8000-" + String(n).padStart(12, "0");
const page = (o) => Object.assign({ title_ar: null, line_en: null, line_ar: null, body_en: null, body_ar: null, rows: [], howto: false, hidden: false, recent: false,
  marked_at: null, created_at: "2026-12-20T08:00:00+00:00", updated_at: "2026-12-20T08:00:00.123456+00:00" }, o);
const HOSTILE = '<img src=x onerror="window.xssHit=1">';
const PAGES = [
  page({ id: pid(1), sort: 1, audience: "everyone", title_en: "An injured cat (sample)", title_ar: "قطة مصابة (عيّنة)", recent: true,
    line_en: "What to do first", line_ar: "ما تفعله أولاً",
    body_en: "- Keep your distance\n- Note the place\n\n1. Send a message\n2. Wait nearby " + HOSTILE, body_ar: "- ابقَ بعيداً\n- لاحظ المكان",
    rows: [{ name_en: "Programme number (sample)", name_ar: "رقم البرنامج (عيّنة)", line_en: "Any time " + HOSTILE,
             btns: [{ k: "call", v: "+971 00 000 0000" }, { k: "link", v: "https://wa.me/971000000000" }] },
           { name_en: "Clinic (sample)", btns: [{ k: "dir", v: { lat: 24.5301, lng: 54.4301 } }, { k: "email", v: "clinic@example.com" }] },
           { name_en: "Look-alikes " + HOSTILE, btns: [{ k: "link", v: "https://wa.me.example.com/971000000000" }, { k: "link", v: "https://example.com/wa.me/" }] },
           { name_en: "Refused", btns: [{ k: "link", v: "javascript:alert(1)" }, { k: "link", v: "http://example.com" }] },
           { name_en: "Refused too", btns: [{ k: "link", v: "https://name@example.com/" }, { k: "sms", v: "1" }] }] }),
  page({ id: pid(2), sort: 2, audience: "programme", title_en: "A cat that died (sample)", line_en: "Who to tell", body_en: "Sample text." }),
  page({ id: pid(3), sort: 3, audience: "everyone", title_en: "A long page name that needs more room than any phone has " + HOSTILE.slice(0, 5), line_en: "Sample line " + HOSTILE, recent: true }),
  page({ id: pid(4), sort: 4, audience: "programme", title_en: "An old way of doing things with a long name (sample)", hidden: true, recent: true }),
];
// for the pictures and the every-screen checks: the same without the hostile text
const calm = (s) => (typeof s === "string" ? s.replace(" " + HOSTILE, "").replace(" " + HOSTILE.slice(0, 5), " (sample)") : s);
const CALM = PAGES.map((p) => Object.assign({}, p, { title_en: calm(p.title_en), line_en: calm(p.line_en), body_en: calm(p.body_en),
  rows: p.rows.slice(0, 2).map((r) => Object.assign({}, r, { line_en: calm(r.line_en) })) }));

function protocolsRpc(scopes, opts = {}) {
  const st = { scopes, pages: JSON.parse(JSON.stringify(opts.pages || PAGES)), fail: {}, once: {}, clock: Date.parse("2026-12-30T10:00:00Z") };
  const coord = () => st.scopes.includes("cats") || st.scopes.includes("community"), reader = () => coord() || st.scopes.includes("cats_vol");
  const now = () => new Date((st.clock += 60000)).toISOString().replace("Z", "+00:00");
  const seen = (p, who) => {
    const { audience, howto, hidden, sort, marked_at, created_at, ...rest } = p;
    return Object.assign(rest, who === "resident" ? {} : { audience, howto }, who === "coordinator" ? { hidden, sort, marked_at, created_at } : {});
  };
  const programme = () => st.pages.filter((p) => coord() || !p.hidden).map((p) => seen(p, coord() ? "coordinator" : "volunteer"));
  const write = (fn) => (a) => (coord() ? fn(a) : raise("NOT_ADMIN"));
  const fns = {
    jc_cat_protocols_public: () => ok(st.pages.filter((p) => p.audience === "everyone" && !p.hidden).map((p) => seen(p, "resident"))),
    jc_cat_protocols_programme: () => (reader() ? ok(programme()) : raise("NOT_ADMIN")),
    jc_cat_protocol_save: write((a) => {
      if (!["everyone", "programme"].includes(a.p_page.audience)) return raise("BAD_FIELDS");
      const f = Object.fromEntries(["title_en", "title_ar", "line_en", "line_ar", "body_en", "body_ar"].map((k) => [k, a.p_page[k] || null]));
      Object.assign(f, { rows: a.p_page.rows || [], audience: a.p_page.audience, updated_at: now() }, a.p_mark ? { recent: true } : {});
      let p = st.pages.find((x) => x.id === a.p_id);
      if (a.p_id && !p) return raise("NOT_FOUND");
      if (p && Date.parse(a.p_seen) !== Date.parse(p.updated_at)) return raise("STALE");
      if (!p) { if (st.pages.length >= 30) return raise("TOO_MANY"); p = page({ id: pid(100 + st.pages.length), sort: 100 + st.pages.length }); st.pages.push(p); }
      return ok(seen(Object.assign(p, f), "coordinator"));
    }),
    jc_cat_protocol_hide: write((a) => {
      const p = st.pages.find((x) => x.id === a.p_id);
      if (!p) return raise("NOT_FOUND");
      Object.assign(p, { hidden: a.p_hidden, updated_at: now() });
      return ok(seen(p, "coordinator"));
    }),
    jc_cat_protocol_move: write((a) => {
      const i = st.pages.findIndex((x) => x.id === a.p_id), j = a.p_up ? i - 1 : i + 1;
      if (i < 0) return raise("NOT_FOUND");
      if (st.pages[j]) [st.pages[i], st.pages[j]] = [st.pages[j], st.pages[i]];
      return ok(programme());
    }),
  };
  const rpc = {};
  for (const [name, fn] of Object.entries(fns)) rpc[name] = (a) => {
    const once = st.once[name];
    if (once) { delete st.once[name]; return typeof once === "function" ? once(a, () => fn(a)) : raise(once); }
    return st.fail[name] ? raise(st.fail[name]) : fn(a);
  };
  return { rpc, st };
}
// CC-8c row 9: from a form to Protocols and back. go: opens the form afresh; first: its first box; kept: checks what was typed
async function protocolsTrip(page, b, calls, { go, first, kept }) {
  const line = page.locator("#caProLine"), name = ["public", "programme"].map((x) => "jc_cat_protocols_" + x);
  // can't be loaded, or no page to read: no line
  for (const n of name) b.st.fail[n] = "RATE_LIMITED";
  await go();
  await expect.poll(() => calls.filter((c) => name.includes(c.name)).length).toBeGreaterThan(0);
  await settle(page);
  await expect(line).toBeHidden();
  b.st.fail = {};
  const pages = b.st.pages; b.st.pages = [];
  await go(); await settle(page);
  await expect(line).toBeHidden();
  // it arrives late, and moves nothing
  b.st.pages = pages;
  let arrive; const gate = new Promise((r) => { arrive = r; });
  for (const n of name) b.st.once[n] = async (a, next) => { await gate; return next(); };
  await go();
  await expect(line).toBeHidden();
  const at = () => page.locator(first).evaluate((n) => n.getBoundingClientRect().top + scrollY), before = await at();
  arrive();
  await expect(line).toBeVisible();
  await expect(line).toHaveText("Not sure what to do? Open Protocols");
  expect(await at()).toBe(before);
  return async () => {
    const from = calls.length;
    await page.locator("#caProOpen").click();
    await expect(page.locator("h1")).toHaveText("Protocols");
    await expect(page.locator("[role=tab], #caProEdit")).toHaveCount(0);
    await expect(page.locator("#view [data-no-autoreload]")).toHaveCount(1);                    // the form waits: update.js doesn't reload
    await page.locator("#caPro .setrow").first().click();
    await expect(page.locator("#cmRows")).toBeVisible();
    await expect(page.locator("#view [data-no-autoreload]")).toHaveCount(1);
    await page.locator("#jcBackBtn").click();
    await expect(page.locator("#caPro")).toBeVisible();
    await page.locator("#jcBackBtn").click();
    await kept();
    expect(askedSince(calls, from).names).toEqual([]);                                            // nothing sent
  };
}
module.exports = { page, protocolsRpc, protocolsTrip, PROTOCOLS: PAGES, PROTOCOLS_CALM: CALM, pid };
