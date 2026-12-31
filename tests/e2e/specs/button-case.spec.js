// Every visible button label in English is Title Case, in every module (Zeeshan, Home UI review
// 2026-11-25, decision A; docs/design.md "Buttons"), and on one line (OLB, below). No browser for the first: reads commons/ source + strings.js.
// A label is any jcT/jcFmt key rendered as the text of a <button>, or of an <a>/<label> with class btn.
// Attribute text (aria-label, title) is not a label. Small words (a, the, of, …) stay lowercase.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { loadStrings } = require("./strings-load");
const L = require("./button-labels");
const { stubBackend } = require("./stub");
const { rootAssets } = require("./theme-pick");
const { SCREENS, drawScreen } = require("./theme-screens");
const { ORGANIZER_SCREENS } = require("./organizer-screens");

const ROOT = path.join(__dirname, "../../../commons");
const SMALL = new Set("a an the and or nor but of to in on at for by as with from per via vs".split(" "));
// keys a dynamic prefix pulls in that are not button text (help lines, questions), or proper names
const NOT_LABELS = new Set([
  "ev_supply_q", "ev_supply_clear_hint", "ev_supply_line",          // question / hint / sentence, not the level buttons
  "tpl_sub",                                                        // the template picker's intro line
  "tpl_haq_al_laila",                                               // a proper name: "al" is part of it
  "adm_ev_filter", "adm_ev_search",                                 // share the adm_ev_ chip prefix: the row's name + search placeholder
  "mco_out_one_link", "mco_out_both_link",                          // text links on the account page, sentence case like "Sign out" beside them (acct_sign_out_link)
]);

function enStrings() {
  return loadStrings().en;   /* strings.js + the packs in assets/strings/ (split 2026-12-14) */
}

function sourceFiles(dir, out) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f === "vendor" || f === "strings.js" || p === path.join(ROOT, "assets/strings")) continue;
    if (fs.statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.(js|html)$/.test(f)) out.push(p);
  }
  return out;
}

function labelKeys(EN) {
  const keys = new Map();
  const add = (k, f) => { if (EN[k] !== undefined && !keys.has(k)) keys.set(k, path.relative(ROOT, f)); };
  // "prefix_" + x: every key with that prefix whose rest is one word (ev_supply_0, fb_kind_problem, ca_sex_unknown)
  const addPrefix = (p, f) => { for (const key of Object.keys(EN)) if (key.startsWith(p) && !key.slice(p.length).includes("_")) add(key, f); };
  const span = /<button\b[\s\S]*?<\/button>|<(a|label)\b[^>]*class=\\?["'][^"']*\b(?:btn|go)\b[\s\S]*?<\/\1>/g;
  for (const f of sourceFiles(ROOT, [])) {
    const src = fs.readFileSync(f, "utf8");
    // 1. text written straight into a button: jcT("key"), jcT(cond ? "a" : "b"), jcT("prefix_" + x)
    for (const m of src.matchAll(span)) {
      if (m[0].length > 600) continue;   // an unclosed '<button' in a ternary would swallow unrelated code up to the next </button>
      const text = m[0]
        .replace(/(aria-label|title)="' *\+ *esc\([^)]*\)\) *\+ *'"/g, "")
        .replace(/(aria-label|title)="[^"]*"/g, "");
      for (const call of text.matchAll(/jc(?:T|Fmt)\(([^()]*)\)/g)) {
        for (const lit of call[1].matchAll(/"([a-z0-9_]+)"(\s*\+)?/g)) lit[2] ? addPrefix(lit[1], f) : add(lit[1], f);
      }
    }
    // 1b. local button builders: b("edit", jcT("key")), btn("signups", jcT("key")) (admin UI review G6 found "Sign-ups" here)
    for (const call of src.matchAll(/\b(?:b|btn)\( *"[a-z_]+", *jc(?:T|Fmt)\(([^()]*)\)/g)) {
      for (const lit of call[1].matchAll(/"([a-z0-9_]+)"(\s*\+)?/g)) lit[2] ? addPrefix(lit[1], f) : add(lit[1], f);
    }
    // 2. choice pills / filter rows: items of { text: jcT(...) } rendered by jcPillsHtml / jcFiltersHtml
    for (const call of src.matchAll(/(?:key|value): *[^,{}]+, *text: *jc(?:T|Fmt)\(([^()]*)\)/g)) {
      for (const lit of call[1].matchAll(/"([a-z0-9_]+)"(\s*\+)?/g)) lit[2] ? addPrefix(lit[1], f) : add(lit[1], f);
    }
    // 3. Cats' pillsHtml(id, key, field, "prefix_", …): the prefix is the 4th argument
    for (const call of src.matchAll(/\bpillsHtml\("[^"]*", *"[^"]*", *"[^"]*", *"([a-z0-9_]+_)"/g)) addPrefix(call[1], f);
  }
  return keys;
}

function notTitleCase(s) {
  return s.replace(/\{[a-z]+\}/g, "X").split(/\s+/).some((w, i) => {
    const word = w.replace(/^[^A-Za-z]+/, "");
    const parts = word.split("-");
    /* each part after a hyphen counts as a word too: "Sign-Ups", "Check-Up" (admin UI review G6) */
    if (parts.slice(1).some(p => /^[a-z]/.test(p) && !SMALL.has(p.replace(/[^a-z]/g, "")))) return true;
    if (!/^[a-z]/.test(word)) return false;
    return !(i > 0 && SMALL.has(word.toLowerCase().replace(/[^a-z]/g, "")));
  });
}

test("every English button label is Title Case", { tag: "@nobrowser" }, () => {
  const EN = enStrings();
  const keys = labelKeys(EN);
  expect(keys.size, "found the button labels at all").toBeGreaterThan(100);
  const bad = [...keys]
    .filter(([k]) => !NOT_LABELS.has(k) && typeof EN[k] === "string" && notTitleCase(EN[k]))
    .map(([k, f]) => k + ' "' + EN[k] + '" (' + f + ")");
  expect(bad, "button labels not in Title Case — capitalize every word except a/an/the/and/or/of/to/in/on/at/for/by/as/with/from").toEqual([]);
});

// ---------- One line (OLB, Zeeshan 2026-12-28: "ensure all buttons are always single line labels") ----------
// docs/plans/OLB-contract.md rows 5 and 6. A button may carry smaller text under its name (small, .meta, a kind's
// description): that may wrap, the name may not.
const buttonFaults = (width) => {
  const TYPED = ".caPick, .ptcard b, .opts [data-field], #pmArchOpen, #pmArchGo, #ptSight bdi, .jcplace .setrow b";   // a renamed section on a switched-off one's page (RB3-j), a cat's or pet's name, a listing's title, an organizer's own answer: may end in "…", never spill
  // whole names on as many lines as they need, never "…", cut off or spilling: an event in Our Year (RB3-h1); a village on its tile, for wide fonts (RB3-h2); a protocol page (CC-8c)
  const WRAPS = "#history b, .villages b, #caPro b";
  // a line that folds a list (details.fold, RB3-i) is measured like a button; it has no nowrap of its own, so only a real break counts
  const DETAIL = "small, .meta, .xrow > div > span, .chip, .pushcount", faults = [];
  const scrolls = (e, card) => { for (; e !== card; e = e.parentElement) if (getComputedStyle(e).overflowX !== "visible") return true; };
  for (const b of document.querySelectorAll("button, a.btn, a.mini, a.lang, a.go, label.btn, #tabbar a, a.setrow, details.fold > summary")) {
    if (!b.checkVisibility({ visibilityProperty: true })) continue;
    const texts = [], box = b.getBoundingClientRect(), walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    const card = b.closest(".panel"), edge = card && card.getBoundingClientRect();
    if (card && b !== card && (box.left < edge.left - 0.5 || box.right > edge.right + 0.5) && !scrolls(b.parentElement, card)) faults.push(`${width}px "${b.textContent.trim()}" leaves its card`);
    while (walk.nextNode()) {
      const n = walk.currentNode, el = n.parentElement;
      if (!n.data.trim() || el.closest(DETAIL)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      const typed = el.closest(TYPED) && getComputedStyle(el).textOverflow === "ellipsis", seen = el.getBoundingClientRect();
      const rects = [...r.getClientRects()].filter((c) => c.width > 1)                 // a typed name ending in "…": only the part that shows
        .map((c) => typed ? { left: Math.max(c.left, seen.left), right: Math.min(c.right, seen.right), top: c.top, bottom: c.bottom, height: c.height } : c), say = (why) => faults.push(`${width}px "${n.data.trim()}" ${why}`);
      for (const [t, others] of texts) if (rects.some((c) => others.some((o) => Math.min(c.right, o.right) - Math.max(c.left, o.left) > 1 && Math.min(c.bottom, o.bottom) - Math.max(c.top, o.top) > 4)))
        say(`is on top of "${t}"`);
      texts.push([n.data.trim(), rects]);
      if (!el.closest(WRAPS) && rects.some((c) => Math.abs(c.top - rects[0].top) > c.height * 0.6)) say("breaks");
      if (!el.closest(WRAPS) && !b.matches("summary") && getComputedStyle(el).whiteSpace !== "nowrap") say("may break: no nowrap");
      if (typed) {
        const at = seen;
        if (at.left < box.left - 0.1 || at.right > box.right + 0.1 || box.right > width || box.left < 0) say("runs out of its button");
        continue;
      }
      for (let e = el; ; e = e.parentElement) {
        // measured to a fraction of a pixel: "…" appears as soon as the text is any wider than its box (scrollWidth rounds)
        const cs = getComputedStyle(e), at = e.getBoundingClientRect();
        if (cs.overflowX !== "visible" && rects.some((c) => c.left < at.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) - 0.1 ||
          c.right > at.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight) + 0.1)) say("is cut off");
        if (e === b) break;
      }
      if (rects.some((c) => c.left < box.left - 1 || c.right > box.right + 1)) say("runs out of its button");
    }
  }
  if (document.documentElement.scrollWidth > width) faults.push(`${width}px the page scrolls sideways (${document.documentElement.scrollWidth})`);
  return [...new Set(faults)];
};

// Labels (.chip, RB3-a row 7): whole, inside the page, and on one line unless longer than the box they sit in
const labelFaults = (width) => {
  const faults = [];
  for (const c of document.querySelectorAll(".chip:not(.legend .chip)")) {
    if (!c.checkVisibility({ visibilityProperty: true }) || !c.textContent.trim()) continue;
    const say = (why) => faults.push(`${width}px label "${c.textContent.trim()}" ${why}`), box = c.getBoundingClientRect();
    const r = document.createRange(); r.selectNodeContents(c);
    const rects = [...r.getClientRects()].filter((x) => x.width > 1);
    if (rects.some((x) => x.left < box.left - 0.5 || x.right > box.right + 0.5 || x.top < box.top - 1 || x.bottom > box.bottom + 1)) say("runs out of its shape");
    if (box.left < -0.5 || box.right > width + 0.5) say("runs off the page");
    for (let e = c.parentElement; e && e !== document.body; e = e.parentElement) {
      const at = e.getBoundingClientRect();
      if (getComputedStyle(e).overflowX !== "visible" && e.scrollWidth <= e.clientWidth + 1 && (box.left < at.left - 0.5 || box.right > at.right + 0.5)) say("is cut off");
    }
    if (box.height > 30) {                                                          // more than one line: only when one line can't fit
      const p = c.parentElement, s = getComputedStyle(p), room = p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), was = c.style.cssText;
      c.style.cssText += ";white-space:nowrap;max-width:none;flex:none;position:absolute";
      if (c.getBoundingClientRect().width <= room) say("breaks with room to spare");
      c.style.cssText = was;
    }
  }
  return [...new Set(faults)];
};

for (const lang of ["en", "ar"]) for (const row of [...SCREENS, ...ORGANIZER_SCREENS]) {
  test(`every button label is one line, no label is cut off (${lang}): ${row[0]}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await drawScreen(page, expect, stubBackend, row, { lang });
    await page.evaluate(() => document.fonts.ready);
    const faults = [];
    // Your Home's villages (RB3-h2): two in a row from 360, one under that; last, in a much wider font than any phone's
    const villages = row[0] === "your-home", wide = villages && lang === "en" ? [390, 360, 345] : [];
    for (const [i, width] of [390, 360, 345, 320, ...wide].entries()) {
      if (i === 4) await page.addStyleTag({ content: ".villages b{font-family:monospace !important}" });
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      faults.push(...await page.evaluate(buttonFaults, width), ...await page.evaluate(labelFaults, width));
      if (villages && (await page.locator(".villages").evaluate((v) => getComputedStyle(v).gridTemplateColumns.split(" ").length)) !== (width < 360 ? 1 : 2)) faults.push(`${width}px the wrong number of villages in a row`);
      if (i > 3 && width >= 360 && !(await page.locator(".villages b").evaluateAll((all) => all.some((b) => b.getClientRects().length > 1)))) faults.push(`${width}px no name wraps in the wide font`);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${row[0]}-${lang}-${width}${i > 3 ? "-wide" : ""}.png`, fullPage: true });
    }
    expect(faults).toEqual([]);
  });
}

test("the page-not-found buttons are one line", async ({ page }) => {               // one page in both languages, so not in the screen list
  await rootAssets(page);
  await page.goto("404.html");
  await expect(page.locator("a.btn")).toHaveCount(2);
  await expect(page.locator("a.btn").first()).toHaveCSS("font-weight", "800");     // styled
  for (const width of [390, 360, 345, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(buttonFaults, width)).toEqual([]);
  }
});

// Buttons with no label of their own, less the ones named with a reason: one name excuses one button
const EXPLAINED = [...Object.values(L.NO_LABEL).flat(), ...L.HELPERS.flatMap((h) => h.of)];
function unexplained(list) {
  const left = [...EXPLAINED];
  return list.filter((b) => !b.keys.length && b.id !== "langBtn").map(L.nameOf).filter((n) => (left.includes(n) ? (left.splice(left.indexOf(n), 1), false) : true));
}
test("every button in the source has a label the next test can find, or is named with its reason", { tag: "@nobrowser" }, () => {
  const EN = enStrings();
  expect(unexplained(L.buttons(EN)), "a button with no label found: give it one, or name it in button-labels.js").toEqual([]);
  const none = L.buttons(EN).filter((b) => !b.keys.length).map(L.nameOf), count = (list, n) => list.filter((x) => x === n).length;
  expect(EXPLAINED.filter((n) => count(none, n) < count(EXPLAINED, n)), "named, but no longer there").toEqual([]);
  // a label passed in: every place that passes one, passes one we can read
  const places = L.helped(EN);
  expect(places.filter((x) => !x.keys.length).map((x) => `${x.at} ${x.piece}`), "a button helper called without a label").toEqual([]);
  expect(L.HELPERS.filter((h) => !places.some((x) => x.of === h.of)).map((h) => h.of), "a helper nobody calls").toEqual([]);
  // no <button in the source is missed
  const tags = L.sourceFiles().reduce((n, f) => n + (fs.readFileSync(f, "utf8").match(/<button\b/g) || []).length, 0);
  expect(L.buttons(EN).filter((b) => b.tag === "button").length).toBe(tags);
  expect(L.made().sort(), "buttons and links made in code: add a new one here, and its label to HELPERS").toEqual(["admin/courts.js:ctMsgPub", "admin/events.js:", "admin/events.js:undo", "assets/info-pages.js:", "assets/nav.js:jcBackBtn",
    "assets/nav.js:jcHelpBtn", "assets/nav.js:ntbBell", "assets/rich.js:", "assets/update.js:", "help/content.js:jcBackBtn"]);
  const found = new Set([...L.buttons(EN).flatMap((b) => b.keys), ...L.elsewhere(EN).map((x) => x.k)]);
  const must = ["ca_l_seen_btn", "ca_seen_btn", "ca_in_mark", "ev_update_btn", "ev_withdraw", "ev_signup_btn", "ev_not_out", "ev_yes_out", "ev_report",
    "mk_b_confirm_go", "adm_undo", "ct_act_publish"];   // the ones the Title Case test's collector misses
  expect(must.filter((k) => !found.has(k))).toEqual([]);
});

// The guard itself: take a label out and it must be missed (evaluator, 2026-12-28: a "/*" in accept="image/*" hid six buttons)
test("a button whose label is taken out is reported", { tag: "@nobrowser" }, () => {
  const EN = enStrings();
  const missing = (file, from, to) => {
    const read = (f) => {
      const src = fs.readFileSync(f, "utf8");
      if (path.relative(ROOT, f) !== file) return src;
      expect(src.split(from).length, `${file} still has ${from}`).toBeGreaterThan(1);
      return src.split(from).join(to);
    };
    return [...unexplained(L.buttons(EN, read)), ...L.helped(EN, read).filter((x) => !x.keys.length).map((x) => x.of[0] || x.at.split(":")[0])];
  };
  expect(missing("assets/landing.js", 'jcT("rcn_review")', '""')).toEqual(["assets/landing.js #rcnReview"]);                  // a link that looks like a button
  expect(missing("assets/landing.js", 'jcT("community_join")', '""')).toEqual(["assets/landing.js .go ghost"]);
  expect(missing("pets/pets.js", 'jcT(f.photo || f.photo_path ? "pt_photo_change" : "pt_photo_add")', '""').length).toBe(1);                    // after accept="image/*"
  expect(missing("assets/map.js", '"sort_home", "home"', '"", "home"')).toEqual(["assets/map.js #sort"]);                       // a label passed in
  expect(missing("account/account.js", 'linkBtn("toForgot", "acct_forgot")', 'linkBtn("toForgot", "")')).toEqual(["account/account.js ."]);
  expect(missing("admin/events.js", 'jcT("ed_q_remove")', '""')).toEqual(["admin/events.js #qact"]);                          // beside two with the same name and no words
  expect(missing("assets/blocks.js", 'jcT("pa_group_save")', '""')).toEqual(["assets/blocks.js .btn"]);
  expect(missing("assets/map.js", 'jcT("map_open")', '""')).toEqual(["assets/map.js .btn ghost small"]);                        // its class is passed in
  expect(missing("assets/info-pages.js", 'jcT("cm_call")', '""')).toEqual(["assets/info-pages.js"]);                       // a link made in code
});

// The names people type; a home ({h}) and a community ({c}) are ours and must fit whole.
const TWO_PARTS = new Set(["update_ready", "open_ready"]);     // the bars at the top: the first sentence is the label (assets/update.js)
const TYPED = new Set(["ca_l_seen_btn", "ca_seen_btn", "ca_in_mark", "pt_archive_n", "pt_found", "pm_arch_open", "pm_arch_go"]);
test("every button label in the source fits one line on a 320 px phone, EN and AR", async ({ page }) => {
  await stubBackend(page, { rpc: {} });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("legal/terms/");
  await expect(page.locator("main")).toBeVisible();
  const S = loadStrings(), items = new Map();
  await page.addStyleTag({ path: path.join(ROOT, "assets/home.css") });          // Commons home's button links (.go)
  for (const b of L.buttons(S.en)) for (const k of b.keys) items.set(k + "|" + b.tag + b.cls, { k, cls: b.cls, tag: b.tag });
  const own = new Set([...items.values()].map((i) => i.k));
  for (const { k, file } of L.elsewhere(S.en)) if (!own.has(k)) items.set(k, { k, cls: file === "account/account.js" ? "links" : "btn" });
  const all = [...items.values()].filter((i) => !L.NOT_ON_A_BUTTON.test(i.k));
  expect(all.length).toBeGreaterThan(400);
  for (const lang of ["en", "ar"]) {
    const list = all.map((i) => ({ ...i, typed: TYPED.has(i.k), text: (TWO_PARTS.has(i.k) ? S[lang][i.k].split(". ")[0] + "." : String(S[lang][i.k]))
      .replace("{h}", S[lang].home_townhouse.replace("{n}", "1234")).replace("{c}", lang === "ar" ? "جزيرة الجبيل" : "Jubail Island")
      .replace("{n}", TYPED.has(i.k) ? "Sir Fluffington the Third of Marfaa" : "12") }));
    const bad = await page.evaluate(({ list, lang }) => {
      document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
      const box = document.createElement("div");
      box.className = "links"; box.style.cssText = "width:288px; display:block";    // 320 less the page's edges
      document.querySelector("main").replaceChildren(box);
      return list.flatMap((i) => {
        const b = document.createElement(i.tag || "button");
        if (i.cls !== "links") b.className = i.cls;
        b.textContent = i.text; b.style.cssText = i.cls === "links" ? "" : "display:inline-block; width:auto";
        if (i.cls !== "links") document.querySelector("main").append(b); else box.append(b);
        if (i.cls !== "links") b.style.maxWidth = "288px";
        const r = document.createRange(); r.selectNodeContents(b);
        const lines = new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
        const out = [];
        if (lines > 1) out.push(`${i.k} "${i.text}" breaks`);
        const cs = getComputedStyle(b);
        if (!/\b(?:setrow|tpl)\b/.test(i.cls) && cs.whiteSpace !== "nowrap") out.push(`${i.k} "${i.text}" may break: no nowrap`);      // a row's name is checked on its screen
        const room = b.getBoundingClientRect().width - ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"].reduce((n, k) => n + parseFloat(cs[k]), 0);
        if (!i.typed && (r.getBoundingClientRect().width > room + 0.1 || b.getBoundingClientRect().width > 288.5)) out.push(`${i.k} "${i.text}" is too wide`);
        b.remove();
        return out;
      });
    }, { list, lang });
    expect(bad, lang).toEqual([]);
  }
});
