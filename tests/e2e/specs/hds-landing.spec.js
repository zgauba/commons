// HDS (docs/plans/HDS-contract.md, Zeeshan 2026-12-22): the signed-out Commons home leads with a large stacked logo
// (ring over "Commons") and the tagline underneath, all centred, below the ? and language buttons. Signed in keeps HDR-b.
const { test, expect } = require("@playwright/test");
const { stubBackend, raise } = require("./stub");

const GREEN = "rgb(111, 207, 143)";                          // --jc-wordmark #6fcf8f (RBR)
const WORD = { en: { w: 217, h: 32 }, ar: { w: 137, h: 52 } };   // RBR row 1: the drawn name, px
const LEDE = { en: "Everything your community has in common.", ar: "كل ما يجمع مجتمعنا" };
const BRAND = { en: "Commons", ar: "كومنز" };

async function signedOut(page, lang, width, height) {
  await page.setViewportSize({ width, height });
  await stubBackend(page);
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await page.goto("./");
  await expect(page.locator("#picker")).toBeVisible();
  await expect(page.locator("#tagline")).toHaveText(LEDE[lang]);
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
}

function measure(page) {
  return page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const r = (n) => { const b = n.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height, c: (b.left + b.right) / 2 }; };
    const header = r(q("main > header")), brand = q(".lockup .lk-brand"), word = brand.querySelector("svg.lk-word"), tag = q("#tagline"), ts = getComputedStyle(tag);
    // the tagline's text, line by line as drawn
    const lines = [], node = tag.firstChild, range = document.createRange();
    let top = null;
    for (let i = 0; i < node.length; i++) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const b = range.getClientRects()[0];
      if (b && b.width && (top === null || b.top > top + 5)) { lines.push(""); top = b.top; }
      if (lines.length) lines[lines.length - 1] += node.data[i];
    }
    // how wide the English first line is in this machine's own font (the app ships none)
    const probe = tag.cloneNode(false); probe.removeAttribute("id"); probe.textContent = "Everything your community";
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;max-width:none;width:max-content";
    tag.after(probe);
    const ps = getComputedStyle(probe), sameType = ps.font === ts.font && ps.letterSpacing === ts.letterSpacing, firstLineW = r(probe).w;
    probe.remove();
    return {
      sameType, firstLineW,
      header, ring: r(q(".lockup .lk-ring")), brand: r(word), tag: r(q("#tagline")), help: r(q("#jcHelpBtn")), lang: r(q("#langBtn")),
      signUp: r(q("#signUp")), vb: q(".lockup .lk-ring").getAttribute("viewBox"),
      brandText: brand.textContent, brandColor: getComputedStyle(word.querySelector("path")).fill, lines: lines.map((x) => x.trim()),
      tagWeight: ts.fontWeight, tagColor: ts.color, inkColor: getComputedStyle(document.body).color,
      brandCut: brand.scrollWidth > brand.clientWidth, tagAlign: getComputedStyle(q("#tagline")).textAlign, tagSize: getComputedStyle(q("#tagline")).fontSize,
      scrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
}

for (const w of [320, 375, 430]) {
  for (const lang of ["en", "ar"]) {
    test(`HDS rows 1–3 signed out: ? and language at the top, large ring over “Commons”, tagline under it, all centred (${w}px, ${lang})`, async ({ page }, info) => {
      await signedOut(page, lang, w, 800);
      const m = await measure(page);
      const mid = m.header.c, where = `${w}px ${lang}`;
      // soft: every measurement reports, so a run on the old layout shows each one that fails (contract row 5)
      // row 1: the buttons are one row on the end edge, above the logo
      expect.soft(Math.abs(m.help.t - m.lang.t), where + " ? and language in one row").toBeLessThanOrEqual(1);
      if (lang === "en") expect(m.lang.r, where + " language on the right edge").toBeGreaterThan(mid);
      else expect(m.lang.l, where + " language on the left edge").toBeLessThan(mid);
      expect.soft(Math.max(m.help.b, m.lang.b), where + " buttons above the ring").toBeLessThanOrEqual(m.ring.t);
      // row 2: the large stacked logo, centred
      expect.soft([m.ring.w, m.ring.h], where + " ring 88 × 88").toEqual([88, 88]);
      expect.soft(m.vb, where + " the shared mark").toBe("8.5 8.5 79 79");
      expect.soft(m.brandText, where).toBe(BRAND[lang]);
      expect.soft(Math.abs(m.brand.w - WORD[lang].w), where + ` drawn name ${m.brand.w} px wide`).toBeLessThanOrEqual(2);
      expect.soft(Math.abs(m.brand.h - WORD[lang].h), where + ` drawn name ${m.brand.h} px tall`).toBeLessThanOrEqual(2);
      expect.soft(m.brandColor, where + " the ring's centre green").toBe(GREEN);
      expect.soft(m.brandCut, where + " Commons is never cut").toBe(false);
      expect.soft(m.brand.t, where + " Commons under the ring").toBeGreaterThanOrEqual(m.ring.b);
      expect.soft(Math.abs(m.ring.c - mid), where + " ring centred").toBeLessThanOrEqual(1);
      expect.soft(Math.abs(m.brand.c - mid), where + " Commons centred").toBeLessThanOrEqual(1);
      // row 3: the tagline underneath, centred
      expect.soft(m.tag.t, where + " tagline under Commons").toBeGreaterThanOrEqual(m.brand.b);
      expect.soft(m.tagAlign, where).toBe("center");
      expect.soft([m.tagSize, m.tagWeight, m.tagColor], where + " tagline 21px, 800, ink").toEqual(["21px", "800", m.inkColor]);
      // The agreed English break needs its first line to fit: 300px, or the header's width if that is less (284px on a
      // 320px phone). Phone fonts do (278px on an iPhone). The Linux WebKit runner's fallback font is wider and takes three
      // lines, the last a single word. Chromium must always fit.
      expect(m.sameType, where + " the width probe has the tagline's type").toBe(true);
      const room = Math.min(300, m.header.w);
      if (info.project.name === "mobile") expect(m.firstLineW, where + " first line fits").toBeLessThanOrEqual(room);
      const enLines = m.firstLineW <= room ? ["Everything your community", "has in common."] : ["Everything your", "community has in", "common."];
      expect.soft(m.lines, where + " tagline lines").toEqual(lang === "en" ? enLines : [LEDE.ar]);
      expect.soft(m.tag.w, where + " tagline at most 300px wide").toBeLessThanOrEqual(300);
      expect.soft(Math.abs(m.tag.c - mid), where + " tagline centred").toBeLessThanOrEqual(1);
      expect.soft(m.signUp.t, where + " Sign Up after the tagline").toBeGreaterThan(m.tag.b);
      expect.soft(m.signUp.t - m.tag.b, where + " Sign Up directly after it: no second line").toBeLessThanOrEqual(40);
      expect.soft(m.scrolls, where + " nothing overflows sideways").toBe(false);
    });
  }
}

for (const [w, h] of [[375, 667], [320, 568]]) {
  for (const lang of ["en", "ar"]) {
    test(`HDS row 4 Sign Up stays on the first screen at ${w} × ${h} (${lang})`, async ({ page }) => {
      await signedOut(page, lang, w, h);
      const m = await measure(page);
      expect(m.signUp.b, `${w}×${h} ${lang} Sign Up bottom`).toBeLessThanOrEqual(h);
    });
  }
}

// row 6: signed in but not yet a member, the picker page shows "Finish joining" beside ? and language: same hero
for (const w of [320, 375, 430]) {
  for (const lang of ["en", "ar"]) {
    test(`HDS row 6 “Finish joining” (signed in, not a member) gets the same hero, its row fits (${w}px, ${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await stubBackend(page, { rpc: { jc_me_get: (a, ctx) => raise(ctx.signedIn ? "NOT_MEMBER" : "NOT_SIGNED_IN") } });
      await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("account/");
      await page.locator("#email").fill("a@example.com");
      await page.locator("#password").fill("correct-horse");
      await page.locator("#go").click();
      await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("sb-")))).toBe(true);
      await page.goto("./");
      await expect(page.locator("#picker")).toBeVisible();
      await expect(page.locator("#authLink")).toBeVisible();
      await expect(page.locator("#jcHelpBtn")).toBeVisible();
      const m = await measure(page);
      const auth = await page.locator("#authLink").evaluate((n) => { const b = n.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; });
      const where = `${w}px ${lang} Finish joining`, mid = m.header.c;
      const row = [auth, m.help, m.lang];
      for (const x of row) expect(x.b, where + " row above the ring").toBeLessThanOrEqual(m.ring.t);
      for (const x of row) expect(x.t < m.lang.b && m.lang.t < x.b, where + " one row").toBe(true);
      const sorted = row.slice().sort((a, b) => a.l - b.l);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i].l, where + " no overlap").toBeGreaterThan(sorted[i - 1].r);
      expect([m.ring.w, m.ring.h], where + " ring 88").toEqual([88, 88]);
      expect(Math.abs(m.ring.c - mid), where + " ring centred").toBeLessThanOrEqual(1);
      expect(Math.abs(m.tag.c - mid), where + " tagline centred").toBeLessThanOrEqual(1);
      expect(m.scrolls, where + " nothing overflows sideways").toBe(false);
    });
  }
}

// row 10: the signed-out tiles take the hub's approved order (HDR row 7, without the Organizer tile)
test("HDS row 10 signed-out tiles in the hub's order: Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community (EN + AR)", async ({ page }) => {
  for (const lang of ["en", "ar"]) {
    await signedOut(page, lang, 375, 800);
    expect(await page.locator("#feats li").evaluateAll((ns) => ns.map((n) => n.getAttribute("data-tile"))), lang)
      .toEqual(["events", "bookings", "marketplace", "borrow", "pets", "cats", "community"]);
    const cells = await page.locator("#feats li").evaluateAll((ns) => ns.map((n) => { const b = n.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top),
      parts: [n.querySelectorAll("svg.ico").length, n.querySelector("b").textContent.length > 0, n.querySelector("small").textContent.length > 0] }; }));
    for (const c of cells) expect(c.parts, lang + " icon, name, line").toEqual([1, true, true]);
    for (const i of [0, 2, 4]) expect([cells[i].y, cells[i].x === cells[i + 1].x], lang + " two columns").toEqual([cells[i + 1].y, false]);
    await expect(page.locator('#feats li[data-tile="admin"]'), lang + " no Organizer tile signed out").toHaveCount(0);
  }
});

// pictures only when asked (SHOT_DIR=…/docs/qa/hds, SHOT_TAG=before|after), so a suite run leaves the tree clean
test("HDS row 7 the signed-out home on screen, EN + AR, 320 / 375 / 430", async ({ page }) => {
  const dir = process.env.SHOT_DIR;
  await stubBackend(page);
  for (const w of [320, 375, 430]) {
    for (const lang of ["en", "ar"]) {
      await page.setViewportSize({ width: w, height: w === 320 ? 568 : w === 375 ? 667 : 932 });
      await page.goto("./");
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("./");
      await expect(page.locator("#tagline")).toHaveText(LEDE[lang]);
      await expect(page.locator("#jcHelpBtn")).toBeVisible();
      await page.evaluate(() => document.fonts && document.fonts.ready);
      if (dir) await page.screenshot({ path: `${dir}/hds-${process.env.SHOT_TAG || "after"}-${w}-${lang}.png` });
    }
  }
});
