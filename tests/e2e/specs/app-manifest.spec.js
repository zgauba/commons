// R3b "Save as an app": the web manifest, its icons and the head tags on every Commons page
// (plan docs/plans/R3-app-shell.md, Step 8 R3b). The test server is path-prefixed (/commons/),
// like github.io, so this also proves the relative start_url / scope stay inside the prefix.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend } = require("./stub");
const { rootAssets } = require("./theme-pick");

const PAGES = ["./", "account/", "admin/", "events/", "home/"];

// Pixel size straight from the PNG header (IHDR width/height, bytes 16–23). Also asserts the icon is
// opaque: IHDR colour type (byte 25) 4 or 6 = alpha, which iOS fills black and Android masks badly.
function pngSize(buf) {
  expect(buf.subarray(1, 4).toString("latin1")).toBe("PNG");
  expect([0, 2, 3]).toContain(buf[25]);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

test("manifest: 200, valid JSON, installed name Commons, start_url/scope inside /commons/, no shortcuts", { tag: "@nobrowser" }, async ({ request, baseURL }) => {
  const res = await request.get("manifest.webmanifest");
  expect(res.status()).toBe(200);
  const m = JSON.parse(await res.text());
  expect(m.name).toBe("Commons");
  expect(m.short_name).toBe("Commons");
  expect(m.id).toBe("/");  // frozen: a changed id makes installed copies a different app
  expect(m.display).toBe("standalone");
  expect(m.theme_color).toBe("#141210");
  expect(m.background_color).toBe("#141210");
  expect(m.shortcuts).toBeUndefined();  // R4 coordination C4
  const manifestUrl = new URL("manifest.webmanifest", baseURL);
  expect(new URL(m.start_url, manifestUrl).href).toBe(new URL("./", baseURL).href);
  expect(new URL(m.scope, manifestUrl).pathname).toBe("/commons/");
  for (const u of [m.start_url, m.scope, ...m.icons.map((i) => i.src)]) {
    expect(u.startsWith("/") || /^[a-z]+:/i.test(u)).toBe(false);  // relative only: works at / and /commons/
  }
});

test("manifest icons: each is a 200 PNG at its declared size; maskable 512 + any 192/512 present", { tag: "@nobrowser" }, async ({ request }) => {
  const m = JSON.parse(await (await request.get("manifest.webmanifest")).text());
  expect(m.icons.map((i) => `${i.sizes} ${i.purpose}`).sort()).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const icon of m.icons) {
    const res = await request.get(icon.src);
    expect(res.status(), icon.src).toBe(200);
    expect(icon.type).toBe("image/png");
    const { w, h } = pngSize(await res.body());
    expect(`${w}x${h}`, icon.src).toBe(icon.sizes);
  }
  const apple = await request.get("assets/app-icons/apple-touch-icon-180.png");
  expect(apple.status()).toBe(200);
  expect(pngSize(await apple.body())).toEqual({ w: 180, h: 180 });
});

for (const path of PAGES) {
  test(`head tags on ${path}: one manifest link + iOS tags, all resolving; no CSP violation (Chromium: manifest fetched + parsed under CSP)`, async ({ page, request, baseURL, browserName }) => {
    // read the served head, not the live DOM: some pages send a signed-out visitor elsewhere
    const served = await request.get(path);
    expect(served.status()).toBe(200);
    const html = await served.text();
    const doc = { count: (re) => (html.match(re) || []).length };
    expect(doc.count(/<link rel="manifest"/g)).toBe(1);
    expect(doc.count(/<link rel="apple-touch-icon"/g)).toBe(1);
    expect(html).toContain('<meta name="theme-color" content="#141210">');
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes">');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes">');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Commons">');
    // not black-translucent: that would draw every page under the iPhone status bar
    expect(html).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="black">');
    const pageUrl = new URL(path, baseURL);
    const manifestHref = html.match(/<link rel="manifest" href="([^"]+)"/)[1];
    const appleHref = html.match(/<link rel="apple-touch-icon" href="([^"]+)"/)[1];
    expect(new URL(manifestHref, pageUrl).href).toBe(new URL("manifest.webmanifest", baseURL).href);
    expect(new URL(appleHref, pageUrl).href).toBe(new URL("assets/app-icons/apple-touch-icon-180.png", baseURL).href);

    const csp = [];
    page.on("console", (msg) => { if (/Content Security Policy/i.test(msg.text())) csp.push(msg.text()); });
    await stubBackend(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    // the page may have moved on (signed out → account/); every Commons page carries the same tags
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    if (browserName === "chromium") {
      // Make Chromium actually fetch + parse the manifest under the page's CSP (manifest-src falls back to
      // default-src 'self'); a blocked or broken manifest shows up as errors here.
      const cdp = await page.context().newCDPSession(page);
      const got = await cdp.send("Page.getAppManifest");
      expect(got.errors).toEqual([]);
      expect(got.url).toBe(new URL("manifest.webmanifest", baseURL).href);
      expect(JSON.parse(got.data).name).toBe("Commons");
    }
    expect(csp).toEqual([]);
  });
}

test("404 page stays static: no manifest link", { tag: "@nobrowser" }, async ({ request }) => {
  const html = await (await request.get("404.html")).text();
  expect(html).not.toContain('rel="manifest"');
  // RB3-j row 9: theme.js is its only script, and it works at any address
  expect(html.match(/<script\b[^>]*>/g)).toEqual(['<script src="/assets/theme.js">']);
  expect(html).not.toMatch(/\son\w+=/);
  expect([...html.matchAll(/(?:href|src)="([^"]*)"/g)].map((m) => m[1]).filter((u) => !u.startsWith("/"))).toEqual([]);
});

test("404 page, RB3-j rows 8 and 9: styled at any depth, both languages and both links, and nothing else asked for", async ({ page }) => {
  await rootAssets(page);
  const body = fs.readFileSync(path.join(__dirname, "../../../commons/404.html"), "utf8");
  for (const at of ["/x", "/events/a/b/c", "/help/no/such/"]) {
    const asked = [], listen = (r) => asked.push(new URL(r.url()).pathname);
    await page.route((u) => u.pathname === at, (r) => r.fulfill({ status: 404, contentType: "text/html; charset=utf-8", body }));
    page.on("request", listen);
    await page.goto(at);
    await page.waitForLoadState("networkidle");
    page.off("request", listen);
    expect(asked.sort(), at).toEqual([at, "/assets/app.css", "/assets/theme.js", "/assets/tokens.css"].sort());
    await expect(page.locator(".placeico"), at).toHaveCSS("width", "88px");
    await expect(page.locator("h1"), at).toHaveText("Page not found");
    await expect(page.locator("h2")).toHaveText("الصفحة غير موجودة");
    await expect(page.locator(".jcplace p")).toHaveText(["This page doesn't exist (yet).", "هذه الصفحة غير موجودة (بعد)."]);
    for (const ar of await page.locator("[lang=ar]").all()) await expect(ar).toHaveCSS("direction", "rtl");
    await expect(page.locator("a.home")).toHaveAttribute("href", "/");
    await expect(page.locator("a.btn")).toHaveText(["Commons · كومنز", "Help · المساعدة"]);
    expect(await page.locator("a.btn").evaluateAll((l) => l.map((a) => [a.getAttribute("href"), a.classList.contains("ghost")]))).toEqual([["/", false], ["/help/", true]]);
  }
});

// RBR (docs/plans/RBR-contract.md row 2)
test("RBR row 2 the retired phrases are gone from every file; link preview and install text carry the new line", { tag: "@nobrowser" }, async () => {
  const root = path.join(__dirname, "../../../commons"), left = [];
  const OLD = [/by neighbou?rs, for neighbou?rs/i, /neighbou?rhood software, run by neighbou?rs/i, /من الجيران، للجيران/, /برمجيات الحي، يديرها الجيران/];
  (function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) { if (f !== "vendor") walk(p); }
      else if (!/\.(png|webp|ico|jpe?g)$/.test(f)) for (const re of OLD) if (re.test(fs.readFileSync(p, "utf8"))) left.push(path.relative(root, p) + " " + re);
    }
  })(root);
  expect(left).toEqual([]);
  const LINE = "Everything your community has in common. Events, bookings, pets, buying and borrowing.";
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  expect(html).toContain(`<meta name="description" content="${LINE}">`);
  expect(html).toContain(`<meta property="og:description" content="${LINE}">`);
  expect(JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8")).description).toBe(LINE);
});

// Pixel size from a JPEG's start-of-frame marker (SOF0–SOF15, not the DHT / JPG / DAC markers that share the range).
function jpegSize(buf) {
  expect(buf.readUInt16BE(0), "starts like a JPEG").toBe(0xffd8);
  for (let i = 2; i + 9 < buf.length; i += 2 + buf.readUInt16BE(i + 2)) {
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
  }
  throw new Error("no size in this JPEG");
}

// OGP (docs/plans/OGP-contract.md rows 1, 2 and 4): link previews never run scripts and need the picture's full address
test("OGP the link picture: a full commons.ae address, a file that is in the repo, its real size and type in the tags, under WhatsApp's limit; the email pictures are served as PNGs at their size", { tag: "@nobrowser" }, async ({ request }) => {
  const root = path.join(__dirname, "../../../commons");
  const head = fs.readFileSync(path.join(root, "index.html"), "utf8").split("</head>")[0];
  const tag = (name) => {
    const all = [...head.matchAll(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`, "g"))];
    expect(all.length, `${name} is there once`).toBe(1);
    return all[0][1];
  };
  expect(tag("og:url")).toBe("https://commons.ae/");
  expect(tag("og:type")).toBe("website");
  expect(tag("twitter:card")).toBe("summary_large_image");
  expect(tag("og:image:alt")).not.toBe("");
  const src = tag("og:image");
  expect(src).toMatch(/^https:\/\/commons\.ae\/[\w./-]+\.jpg$/);
  const file = path.join(root, new URL(src).pathname);  // Cloudflare serves commons/ as the site's root
  expect(fs.existsSync(file), `${src} is a file in the repo`).toBe(true);
  const buf = fs.readFileSync(file), { w, h } = jpegSize(buf);
  expect(tag("og:image:type")).toBe("image/jpeg");
  expect({ w: tag("og:image:width"), h: tag("og:image:height") }).toEqual({ w: String(w), h: String(h) });
  // WhatsApp's documented limits: under 600KB, 300 px or wider, at most 4:1
  expect(buf.length).toBeLessThan(600 * 1000);
  expect(w).toBeGreaterThanOrEqual(300);
  expect(w / h).toBeLessThanOrEqual(4);
  // the pictures for Commons emails, drawn at twice the size they show at
  for (const [name, width, height] of [["ring", 112, 112], ["wordmark-en", 292, 44], ["wordmark-ar", 142, 54], ["icon-tools", 36, 36],
    ...["home", "events", "bookings", "pets", "marketplace", "borrow", "cats", "organizer"].map((n) => ["icon-" + n, 52, 52])]) {
    const res = await request.get(`assets/email/${name}.png`);
    expect(res.status(), name).toBe(200);
    expect(res.headers()["content-type"], name).toBe("image/png");
    const png = await res.body();  // not pngSize(): that one refuses see-through pictures, and these are
    expect(png.subarray(1, 4).toString("latin1"), name).toBe("PNG");
    expect({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) }, name).toEqual({ w: width, h: height });
  }
});
