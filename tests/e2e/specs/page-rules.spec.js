// CSPH (docs/plans/CSPH-contract.md): the pages' security rules come from commons/_headers, not from a tag in the page,
// so Chrome fetches a page's scripts ahead instead of one by one.
const { test, expect } = require("@playwright/test");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { stubBackend } = require("./stub");
const { signIn } = require("./backends");
const { BASE, PAGES, COMMONS, pageFiles } = require("../page-rules");

const TAG = /http-equiv=["']?content-security-policy/i;
const rulesOf = async (request, p) => (await request.get("." + p)).headers();

// ---- rows 2 and 3 ----
test("every page is sent exactly its rules, and no page is missing from the list", { tag: "@nobrowser" }, async ({ request }) => {
  expect(pageFiles()).toEqual(Object.keys(PAGES).sort());
  for (const [p, rules] of Object.entries(PAGES)) {
    const h = await rulesOf(request, p);
    expect(h["content-security-policy"], p).toBe(rules);
    expect(h["x-frame-options"], p).toBe("DENY");
  }
});

test("no page carries a rules tag, except page-not-found", { tag: "@nobrowser" }, () => {
  for (const p of pageFiles()) expect(fs.readFileSync(path.join(COMMONS, p, p.endsWith("/") ? "index.html" : ""), "utf8"), p).not.toMatch(TAG);
  expect(fs.readFileSync(path.join(COMMONS, "404.html"), "utf8")).toContain(
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">`);
});

test("an address with no line of its own gets the base rules", { tag: "@nobrowser" }, async ({ request }) => {
  for (const p of ["/new-section/", "/new-section/deeper/page.html", "/eventsx/", "/help/new/"]) {
    expect((await rulesOf(request, p))["content-security-policy"], p).toBe(BASE);
  }
});

// Each of these would leave live pages without their rules while the test server still sent them.
test("the test server stops on a rules file Cloudflare would read differently", { tag: "@nobrowser" }, ({}, info) => {
  const file = info.outputPath("_headers");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const read = (text) => {
    fs.writeFileSync(file, text);
    return spawnSync("python3", ["-c", "import sys, serve; print(len(serve.read_rules(sys.argv[1])))", file],
      { cwd: path.join(__dirname, ".."), encoding: "utf8" });
  };
  const real = fs.readFileSync(path.join(COMMONS, "_headers"), "utf8");
  expect(read(real).stdout.trim()).toBe("9");
  const block = (p) => p + "\n  X-Test: a\n";
  for (const [name, text, why] of [
    ["a second block for a path", real + block("/*"), "keeps only the last block"],
    ["a line over 2,000 characters", "/*\n  X-Test: " + "a".repeat(2000) + "\n", "over 2,000"],
    ["over 100 blocks", Array.from({ length: 101 }, (_, i) => block("/p" + i)).join(""), "100 blocks"],
    ["two stars", block("/*/x/*"), "only one *"],
    ["a placeholder", block("/:page/"), "no : in a path"],
    ["a path without its slash", block("events/*"), "starts with /"],
    ["an indented path", "/*\n  X-Test: a\n  /events/*\n", "not a header"],
    ["a header with no value", "/*\n  X-Test:\n", "not a header"],
    ["a header above every path", "  X-Test: a\n", "needs a path"],
  ]) {
    const r = read(text);
    expect(r.status, name).toBe(1);
    expect(r.stderr, name).toContain(why);
  }
});

// ---- row 1 ----
for (const p of ["/", "/events/", "/bookings/", "/pets/", "/home/"]) {
  test(`scripts are fetched ahead: ${p} asks for its last script while the first is still on its way`, async ({ page }) => {
    await stubBackend(page);
    await signIn(page);
    const html = fs.readFileSync(path.join(COMMONS, p, "index.html"), "utf8");
    const names = [...html.matchAll(/<script src="(?:\.\.\/)*([^"]+)"/g)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(20);
    let release;
    const held = new Promise((r) => { release = r; });
    await page.route("**/" + names[0], async (rt) => { await held; await rt.continue(); });
    const first = page.waitForRequest("**/" + names[0]), last = page.waitForRequest("**/" + names[names.length - 1], { timeout: 5000 });
    const opened = page.goto("." + p);
    try { await Promise.all([first, last]); } finally { release(); }
    await opened;
    await expect(page.locator("h1").first()).toBeVisible();
  });
}

// ---- row 4 ----
for (const p of ["/", "/events/", "/marketplace/", "/admin/", "/404.html"]) {
  test(`the rules hold: ${p} refuses a script from another site and an inline one`, async ({ page }) => {
    await stubBackend(page);
    await signIn(page);                                    // signed out, a section sends you to account/
    await page.goto("." + p);
    await expect(page.locator("h1:visible, #hub:visible").first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/commons" + p);
    const refused = await page.evaluate(() => new Promise((done) => {
      const seen = [];
      document.addEventListener("securitypolicyviolation", (e) => {
        if (seen.some((x) => x[1] === e.blockedURI)) return;      // the test server's rules and page-not-found's own each refuse it
        seen.push([e.effectiveDirective.replace(/-elem$/, ""), e.blockedURI]);
        if (seen.length === 2) done(seen.sort((a, b) => (a[1] < b[1] ? 1 : -1)));
      });
      const add = (o) => document.body.appendChild(Object.assign(document.createElement("script"), o));
      add({ textContent: "window.__inline = 1" });
      add({ src: "https://example.com/x.js" });
    }));
    expect(refused).toEqual([["script-src", "inline"], ["script-src", "https://example.com/x.js"]]);
    expect(await page.evaluate(() => window.__inline)).toBeUndefined();
    expect(new URL(page.url()).pathname).toBe("/commons" + p);
  });
}
