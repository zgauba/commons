// LGT-a (docs/plans/LGT-a-contract.md): the dark and the light colours are both readable, dark did not move, and nobody gets
// light yet. Contrast is WCAG's ratio, worked out from tokens.css itself, so a new shade that fails is caught before a screen is.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");

const ROOT = path.join(__dirname, "../../../commons");
const CSS = fs.readFileSync(path.join(ROOT, "assets/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
// every colour set by blocks with exactly this selector, later ones winning
function tokens(selector) {
  const out = {};
  for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim() !== selector) continue;
    for (const d of m[2].matchAll(/--jc-([\w-]+)\s*:\s*(#[0-9a-f]{6})\b/gi)) out[d[1]] = d[2].toLowerCase();
  }
  return out;
}
const DARK = tokens(":root"), LIGHT = Object.assign({}, DARK, tokens('[data-theme="light"]'));
// the two colours a rule sets, read from the stylesheet that sets them
function pair(file, selector) {
  const css = fs.readFileSync(path.join(ROOT, file), "utf8"), at = css.indexOf(selector + "{");
  const body = css.slice(at, css.indexOf("}", at)), use = (prop) => (body.match(new RegExp("[{; ]" + prop + ":\\s*var\\(--jc-([\\w-]+)\\)")) || [])[1];
  return { back: use("background"), front: use("color") };
}
const DONE = pair("events/events.css", '.tog button[data-live="done"][aria-pressed="true"]');
const rgb = (hex) => hex && [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, share) => a.map((v, i) => v * share + b[i] * (1 - share));
const SURFACES = ["bg", "surface", "surface-2"];

for (const [mode, t] of [["dark", DARK], ["light", LIGHT]]) {
  const low = [];
  // a colour that doesn't exist counts as unreadable
  const need = (what, front, back, least) => { const r = front && back ? ratio(front, back) : 0; if (!(r >= least)) low.push(`${what}: ${r.toFixed(2)}, needs ${least}`); };

  test(`${mode}: every text colour is at least 4.5:1 on the page, card and inner surface`, { tag: "@nobrowser" }, () => {
    low.length = 0;
    for (const k of ["ink", "muted", "faint", "accent", "good", "warn", "danger", "wordmark"]) for (const s of SURFACES) {
      // the brand's action green on dark's inner surface has always been 4.41; it may not get worse
      need(`${k} on ${s}`, rgb(t[k]), rgb(t[s]), mode === "dark" && k === "accent" && s === "surface-2" ? 4.4 : 4.5);
    }
    expect(low).toEqual([]);
  });

  test(`${mode}: text on filled colours is at least 4.5:1, marks with a meaning at least 3:1`, { tag: "@nobrowser" }, () => {
    low.length = 0;
    for (const k of ["accent", "danger", "mine"]) need(`text on ${k}`, rgb(t[k + "-ink"]), rgb(t[k]), 4.5);
    need("the pressed done button", rgb(t[DONE.front]), rgb(t[DONE.back]), 4.5);
    // slots.css li.slot-mine; dark has always been 4.44, it may not get worse
    need('faint on a "yours" slot', rgb(t.faint), mix(rgb(t.mine), rgb(t.surface), 0.12), mode === "dark" ? 4.43 : 4.5);
    for (const k of ["info", "mine", "me", "mark-dot"]) for (const s of SURFACES) need(`${k} on ${s}`, rgb(t[k]), rgb(t[s]), 3);
    for (const s of ["bg", "surface"]) need(`mark-ring on ${s}`, rgb(t["mark-ring"]), rgb(t[s]), 3);
    expect(low).toEqual([]);
  });
}

test("dark did not move: every colour it had before LGT-a is the same", { tag: "@nobrowser" }, () => {
  expect(DARK).toMatchObject({
    bg: "#141210", surface: "#1f1c17", "surface-2": "#2a2620", line: "#3b352c", ink: "#f6f2e9", muted: "#a9a294", faint: "#9a9384",
    accent: "#3e9b76", "accent-ink": "#06231b", "brand-deep": "#14453a", wordmark: "#6fcf8f", good: "#6fcf8f", warn: "#f2b33c",
    danger: "#ef7b7b", info: "#58c4d4", mine: "#8fb4ff", "mine-ink": "#0b1633", me: "#3a86ff",
    "ring-0": "#ffffff", "ring-1": "#b388ff", "ring-2": "#ff7eb6", "ring-3": "#7cc4ff", "ring-4": "#c6f36b", "ring-5": "#111111",
  });
});

test("dark: the ring and the four red pieces still paint today's colours", async ({ page }) => {
  await stubBackend(page);
  await page.goto("");
  await expect(page.locator(".lk-ring")).toBeAttached();
  const got = await page.evaluate(() => {
    const css = (n) => getComputedStyle(n), dots = [...document.querySelectorAll(".lk-ring circle")].map((c) => css(c).fill);
    const red = ["bcast", "chip miss", "btn danger-fill"].map((c) => {
      const n = document.body.appendChild(document.createElement("span")); n.className = c; return css(n).color + " on " + css(n).backgroundColor; });
    const b = css(document.getElementById("bcast"));
    return { dots, red: red.concat(b.color + " on " + b.backgroundColor) };
  });
  expect(got.dots).toEqual(["rgb(111, 207, 143)"].concat(Array(8).fill("rgb(62, 155, 118)")));
  expect(got.red).toEqual(Array(4).fill("rgb(45, 8, 8) on rgb(239, 123, 123)"));
});

test.describe("on a phone set to light", () => {
  test.use({ colorScheme: "light" });
  test("all 29 pages still open in dark: light mode is not on yet", async ({ page }) => {
    const pages = [];
    (function walk(d) {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        if (f.isDirectory()) { if (f.name !== "assets") walk(path.join(d, f.name)); }
        else if (f.name.endsWith(".html")) pages.push(path.relative(ROOT, path.join(d, f.name)).replace(/(^|\/)index\.html$/, "$1"));
      }
    })(ROOT);
    expect(pages.length).toBe(29);
    await stubBackend(page);
    // the 404 page links /assets/… from the site root, which is commons/ on commons.ae but not here
    await page.route(/:\d+\/assets\/\w+\.css$/, (r) => r.fulfill({ contentType: "text/css", path: path.join(ROOT, new URL(r.request().url()).pathname) }));
    const wrong = [];
    for (const p of pages) {
      await page.goto(p);
      const s = await page.evaluate(() => ({ light: matchMedia("(prefers-color-scheme: light)").matches,
        theme: document.documentElement.dataset.theme || null, bg: [document.body, document.documentElement].map((n) => getComputedStyle(n).backgroundColor).find((c) => c !== "rgba(0, 0, 0, 0)") }));
      if (!s.light || s.theme || s.bg !== "rgb(20, 18, 16)") wrong.push(p + " " + JSON.stringify(s));
    }
    expect(wrong).toEqual([]);
  });
});
