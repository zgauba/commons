// HTD: the diagrams on the Commons How To pages. A page's text holds [[diagram:name]] on a line of its own; the app draws it.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, CONFIG, MEMBER } = require("./stub");
const { signIn } = require("./backends");
const { protocolsRpc, pid, page: proPage } = require("./protocols-backend");

const CATS_ON = Object.assign({}, CONFIG, { modules: Object.assign({}, CONFIG.modules, { cats: { enabled: true } }) });
const NAMES = ["records", "log", "tnvr", "merge"];
const P = (n, title, body, o) => proPage(Object.assign({ id: pid(n), sort: n, audience: "programme", howto: true, title_en: title, title_ar: "صفحة " + n,
  body_en: body, body_ar: body.replace("After", "بعد") }, o));
const PAGES = NAMES.map((d, i) => P(i + 1, "Page " + d, `[[diagram:${d}]]\n\n## After\n- The text stays`)).concat([
  P(5, "Odd ones", 'Say [[diagram:log]] here\n[[diagram:nope]]\n[[diagram:constructor]]\n[[diagram:<img src=x onerror="window.xssHit=1">]]')]);

async function open(page, scopes = ["cats"]) {
  const b = protocolsRpc(scopes, { pages: PAGES });
  await stubBackend(page, { rpc: Object.assign({ jc_config_get: () => ok(CATS_ON), jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: scopes })) : raise("NOT_SIGNED_IN")),
    jc_cat_places: () => ok({ areas: [], stations: [] }), jc_cats_public: () => ok({ cats: [] }),
    jc_cat_programme: () => ok({ can_edit: true, areas: [], stations: [], people: [] }), jc_cat_register: () => ok({ can_edit: true, cats: [] }) }, b.rpc) });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
}

for (const lang of ["en", "ar"]) for (const theme of ["dark", "light"]) {
  test(`each diagram is drawn above its page's text and fits a small phone (${lang}, ${theme})`, async ({ page }) => {
    await open(page);
    if (lang === "ar") await page.locator("#langBtn").click();
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    for (const [i, name] of NAMES.entries()) {
      await page.locator(`[data-page="${pid(i + 1)}"]`).click();
      const fig = page.locator(`#cmPageBody figure[data-diagram="${name}"]`);
      await expect(fig).toBeVisible();
      await expect(fig).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
      await expect(page.locator("#cmPageBody")).not.toContainText("[[");
      await expect(page.locator("#cmPageBody figure + h3")).toHaveText(lang === "ar" ? "بعد" : "After");
      expect(await fig.innerText(), "every word has a string").not.toMatch(/ca_|undefined/);
      if (lang === "ar") expect((await fig.innerText()).replace(/TNVR|[CS]-00\d/g, ""), "no English left").not.toMatch(/[A-Za-z]/);
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        const over = await fig.evaluate((f) => [f, ...f.querySelectorAll("*")].filter((n) => !n.closest("svg") && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== "inline").map((n) => n.className || n.tagName));
        expect(over, `nothing wider than its box at ${width}px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const tight = await fig.evaluate((f) => [...f.querySelectorAll(".dgbox, .dgans, .dgpair.cats > div")].filter((box) => {
          const o = box.getBoundingClientRect();
          return [...box.querySelectorAll("b, small")].some((n) => { const r = document.createRange(); r.selectNodeContents(n); const w = r.getBoundingClientRect(); return w.left - o.left < 8 || o.right - w.right < 8; });
        }).map((n) => n.className));
        expect(tight, `words keep clear of their box's edge at ${width}px`).toEqual([]);
        if (process.env.SHOT_DIR) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `${process.env.SHOT_DIR}/dg-${name}-${lang}-${theme}-${width}.png`, fullPage: true }); }
      }
      await page.locator("#jcBackBtn").click();
    }
  });
}

test("a diagram uses the app's own names for what to log and for the TNVR stages", async ({ page }) => {
  await open(page);
  await page.locator(`[data-page="${pid(2)}"]`).click();
  await expect(page.locator(".dgans b")).toHaveText(["Feeding Visit", "Sighting", "Road Incident", "Vet Visit", "Report a Stray Cat"]);
  await page.locator("#jcBackBtn").click();
  await page.locator(`[data-page="${pid(3)}"]`).click();
  await expect(page.locator(".dgsteps > li b")).toHaveText(["Needs TNVR", "Booked", "Captured", "At the clinic", "Returned"]);
});

test("the arrows follow the diagram's own direction, also in the editor's Arabic preview while the app is in English", async ({ page }) => {
  await open(page);
  await page.locator(`[data-page="${pid(2)}"]`).click();
  const turned = () => page.locator(".dggo").first().evaluate((n) => getComputedStyle(n).transform);
  await page.locator("#cmPageBody").evaluate((n) => { n.dir = "rtl"; });
  expect(await turned()).toBe("none");
  await page.locator("figure.dgm").evaluate((n) => { n.dir = "rtl"; });
  expect(await turned()).toContain("matrix(-1");
});

test("inside a sentence, or with a name there is no diagram for, the line stays text", async ({ page }) => {
  await open(page);
  await page.locator(`[data-page="${pid(5)}"]`).click();
  await expect(page.locator("#cmPageBody")).toContainText("Say [[diagram:log]] here");
  await expect(page.locator("#cmPageBody")).toContainText("[[diagram:nope]]");
  await expect(page.locator("#cmPageBody")).toContainText("[[diagram:constructor]]");
  await expect(page.locator("#cmPageBody figure, #cmPageBody img")).toHaveCount(0);
  expect(await page.evaluate(() => window.xssHit)).toBeUndefined();
});
