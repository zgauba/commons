// LGT-a (docs/plans/LGT-a-contract.md): the dark and the light colours are both readable, and dark did not move.
// LGT-e: every page follows the phone or the pick. Contrast is WCAG's ratio, worked out from tokens.css itself, so a new shade that fails is caught before a screen is.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, CONFIG } = require("./stub");
const { signIn } = require("./backends");
const { keepPick, looks, rootAssets, LIGHT: LIGHT_PAGE, DARK: DARK_PAGE } = require("./theme-pick");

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
const LIGHT_SEL = CSS.match(/(\[data-theme="light"\]:not\([^)]*\)[^{}]*)\{/)[1].trim();   // every page but a night event's, and every event card (LGT-b)
const DARK = tokens(":root"), LIGHT = Object.assign({}, DARK, tokens(LIGHT_SEL));
// the colours a rule sets, read from the stylesheet that sets them
function pair(file, selector) {
  const css = fs.readFileSync(path.join(ROOT, file), "utf8"), at = css.indexOf(selector + "{");
  const body = css.slice(at, css.indexOf("}", at)), use = (prop) => (body.match(new RegExp("[{; ]" + prop + ":\\s*var\\(--jc-([\\w-]+)\\)")) || [])[1];
  return { back: use("background"), front: use("color"), edge: use("border-color") };
}
const DONE = pair("events/events.css", '.tog button[data-live="done"][aria-pressed="true"]');
// Your Home: a village's tile, the ring round the chosen one, one that isn't ready (no fill: on the card); the step bar's parts (RB3-h2)
const TILE = pair("home/home.css", ".choice"), RING = pair("home/home.css", '.choice[aria-pressed="true"]'), LATER = pair("home/home.css", ".choice[disabled]"), WHY = pair("home/home.css", ".choice small");
const PART = pair("assets/app.css", ".stepbar i"), DONE_PART = pair("assets/app.css", ".stepbar i.on");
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
    for (const s of [TILE.back, "surface"]) need(`the chosen village's ring on ${s}`, rgb(t[RING.edge]), rgb(t[s]), 3);
    for (const [what, k] of [["name", LATER.front], ["reason", WHY.front]]) need(`the ${what} of a village that isn't ready`, rgb(t[k]), rgb(t.surface), 4.5);
    for (const [what, k] of [["the page", "bg"], ["a part to come", PART.back]]) need(`a filled part of the step bar against ${what}`, rgb(t[DONE_PART.back]), rgb(t[k]), 3);
    // slots.css li.slot-mine; dark has always been 4.44, it may not get worse
    need('faint on a "yours" slot', rgb(t.faint), mix(rgb(t.mine), rgb(t.surface), 0.12), mode === "dark" ? 4.43 : 4.5);
    for (const k of ["info", "mine", "me", "mark-dot"]) for (const s of SURFACES) need(`${k} on ${s}`, rgb(t[k]), rgb(t[s]), 3);
    for (const s of ["bg", "surface"]) need(`mark-ring on ${s}`, rgb(t["mark-ring"]), rgb(t[s]), 3);
    expect(low).toEqual([]);
  });
}

// LGT-b: an event's colour in light. `[data-theme="light"] [data-look=…]` is its list card, which every look has
const look = (name) => {
  const all = {};
  for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(",").some((x) => [`[data-theme="light"] [data-look="${name}"]`, '[data-theme="light"] [data-look]'].includes(x.trim()))) continue;
    for (const d of m[2].matchAll(/--jc-([\w-]+)\s*:\s*(#[0-9a-f]{6})\b/gi)) all[d[1]] = d[2].toLowerCase();
  }
  return all;
};
const LOOKS = [...new Set([...CSS.matchAll(/^\[data-look="(\w+)"\]/gm)].map((m) => m[1]))];

test("light: every look's colour is at least 4.5:1 on the three surfaces and under its button's text", { tag: "@nobrowser" }, () => {
  expect(LOOKS.sort()).toEqual(["gathering", "halloween", "haq_al_laila", "holiday_lights", "market", "yard_sale"]);
  const low = [];
  for (const l of LOOKS) {
    const t = look(l), own = rgb(t.accent);
    for (const s of SURFACES) { const r = own ? ratio(own, rgb(t[s])) : 0; if (r < 4.5) low.push(`${l} on ${s}: ${r.toFixed(2)}`); }
    const r = own ? ratio(own, rgb(t["accent-ink"])) : 0; if (r < 4.5) low.push(`${l} button text: ${r.toFixed(2)}`);
  }
  expect(low).toEqual([]);
});

// RB3-a: the logo stays green on every look, and every label reads on its own soft tint (app.css .chip: 12% of its colour in the card's)
const NIGHT = ["halloween", "haq_al_laila", "holiday_lights"];
const BACKS = [["dark", DARK], ["light", LIGHT]].concat(LOOKS.map((l) => [l + " in dark", Object.assign({}, DARK, tokens(`[data-look="${l}"]`))]),
  LOOKS.filter((l) => !NIGHT.includes(l)).map((l) => [l + " in light", Object.assign({}, LIGHT, look(l))]));
test("the logo reads on every look's page, and no look recolours it", { tag: "@nobrowser" }, () => {
  const low = [];
  for (const [name, t] of BACKS) for (const [k, least] of [["wordmark", 4.5], ["mark-dot", 3], ["mark-ring", 3]]) {
    const r = ratio(rgb(t[k]), rgb(t.bg)); if (!(r >= least)) low.push(`${k}, ${name}: ${r.toFixed(2)}`);
  }
  expect(low).toEqual([]);
  expect([...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\[data-look/.test(m[1]) && m[1].trim() !== LIGHT_SEL && /--jc-(wordmark|mark-)/.test(m[2])).map((m) => m[1].trim())).toEqual([]);
});
test("every coloured label's words are at least 4.5:1 on its own tint, in every look", { tag: "@nobrowser" }, () => {
  const low = [];
  for (const [name, t] of BACKS) for (const k of ["danger", "warn", "good", "mine"]) {
    const r = ratio(rgb(t[k]), mix(rgb(t[k]), rgb(t.surface), 0.12)); if (!(r >= 4.5)) low.push(`${k}, ${name}: ${r.toFixed(2)}`);
  }
  expect(low).toEqual([]);
});

// LNC: a night event's list card in light has a soft wash behind its words; only those three have one, and dark has none
test("light: the words on a night event's wash are at least 4.5:1, and no other look has a wash", { tag: "@nobrowser" }, () => {
  const low = [];
  for (const l of NIGHT) for (const k of ["ink", "muted", "accent", "good", "warn"]) {
    const t = look(l), r = t.wash ? ratio(rgb(t[k]), rgb(t.wash)) : 0; if (!(r >= 4.5)) low.push(`${k} on ${l}: ${r.toFixed(2)}`);
  }
  expect(low).toEqual([]);
  expect(LOOKS.filter((l) => look(l).wash).sort()).toEqual([...NIGHT].sort());
  expect(CSS.match(/--jc-wash\s*:/g)).toHaveLength(NIGHT.length);
});

// distance in Lab (CIE76): under about 5 two colours look the same side by side; the first shades for Market, Haq al Laila and
// Holiday Lights were 2 to 8 from the warning
const lab = (c) => {
  const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883]
    .map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
test("light: no look's colour can be taken for the warning amber", { tag: "@nobrowser" }, () => {
  const near = LOOKS.map((l) => [l, Math.round(Math.hypot(...lab(rgb(look(l).accent)).map((v, i) => v - lab(rgb(LIGHT.warn))[i])))]);
  expect(near.filter(([, d]) => d < 15)).toEqual([]);
});

// CMP-b: the eight group colours of The Community's places. One value for dark and light; distance in OKLab
const oklab = (c) => {
  const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
test("places: every group's colour reads with its icon and can't be taken for another group's or a reserved colour", { tag: "@nobrowser" }, () => {
  const GROUPS = { shops: "#b794f4", food: "#c17f3a", sport: "#e3f04a", parks: "#9be22d", faith: "#f3dfc4", schools: "#f07fd0", marina: "#a9cdf5", transport: "#a3a7b8" };
  const far = (a, b) => { const y = oklab(rgb(b)); return Math.hypot(...oklab(rgb(a)).map((v, i) => v - y[i])); };
  const low = [];
  for (const [mode, t] of [["dark", DARK], ["light", LIGHT]]) {
    expect(Object.fromEntries(Object.keys(GROUPS).map((g) => [g, t["place-" + g]])), mode).toEqual(GROUPS);
    const names = Object.keys(GROUPS);
    names.forEach((g, i) => {
      // the icon on the filled pin, and the outlined pin's icon, border and dark fill
      const r = ratio(rgb(GROUPS[g]), rgb(LIGHT["pin-bg"])); if (!(r >= 4.5)) low.push(`${g} with its icon: ${r.toFixed(2)}`);
      for (const o of names.slice(i + 1)) { const d = far(GROUPS[g], GROUPS[o]); if (!(d >= 0.09)) low.push(`${g} and ${o}: ${d.toFixed(3)}`); }
      for (const k of ["good", "warn", "danger", "info", "accent", "me"]) { const d = far(GROUPS[g], t[k]); if (!(d >= 0.09)) low.push(`${mode} ${g} and ${k}: ${d.toFixed(3)}`); }
    });
  }
  expect(low).toEqual([]);
});

test("no look, dark or light, sets a signal colour", { tag: "@nobrowser" }, () => {
  const set = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\[data-look/.test(m[1]) && m[1].trim() !== LIGHT_SEL)
    .flatMap((m) => [...m[2].matchAll(/--jc-(good|warn|danger|danger-ink|info)\s*:/g)].map((d) => m[1].trim() + " " + d[1]));
  expect(set).toEqual([]);
});

// the checks above read plain #rrggbb only; a colour written another way would be skipped and dark's judged in its place
test("the light block is found, and every colour in it is one the checks can read", { tag: "@nobrowser" }, () => {
  const blocks = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === LIGHT_SEL);
  const names = blocks.flatMap((m) => [...m[2].matchAll(/--jc-([\w-]+)\s*:/g)].map((d) => d[1]));
  expect(names).toContain("bg");
  expect(names.filter((n) => !tokens(LIGHT_SEL)[n])).toEqual([]);
});

test("dark did not move: every colour it had before LGT-a is the same", { tag: "@nobrowser" }, () => {
  expect(DARK).toMatchObject({
    bg: "#141210", surface: "#1f1c17", "surface-2": "#2a2620", line: "#3b352c", ink: "#f6f2e9", muted: "#a9a294", faint: "#9a9384",
    accent: "#3e9b76", "accent-ink": "#06231b", "brand-deep": "#14453a", wordmark: "#6fcf8f", good: "#6fcf8f", warn: "#f2b33c",
    danger: "#ef7b7b", info: "#58c4d4", mine: "#8fb4ff", "mine-ink": "#0b1633", me: "#3a86ff",
    "ring-0": "#ffffff", "ring-1": "#b388ff", "ring-2": "#ff7eb6", "ring-3": "#7cc4ff", "ring-4": "#c6f36b", "ring-5": "#111111",
  });
});

test("dark: the ring and the three solid red pieces paint today's colours; every label has one shape and a soft tint, in dark and light", async ({ page }) => {
  await stubBackend(page);
  await page.goto("");
  await expect(page.locator(".lk-ring")).toBeAttached();
  const got = await page.evaluate(() => {
    const css = (n) => getComputedStyle(n), dots = [...document.querySelectorAll(".lk-ring circle")].map((c) => css(c).fill);
    const red = ["bcast", "btn danger-fill"].map((c) => {
      const n = document.body.appendChild(document.createElement("span")); n.className = c; return css(n).color + " on " + css(n).backgroundColor; });
    const b = css(document.getElementById("bcast"));
    return { dots, red: red.concat(b.color + " on " + b.backgroundColor) };
  });
  expect(got.dots).toEqual(["rgb(111, 207, 143)"].concat(Array(8).fill("rgb(62, 155, 118)")));
  expect(got.red).toEqual(Array(3).fill("rgb(45, 8, 8) on rgb(239, 123, 123)"));

  await page.addStyleTag({ path: path.join(ROOT, "assets/slots.css") });
  const labels = (light) => page.evaluate((on) => {
    if (on) document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme;
    const px = (c) => { const n = c.match(/[\d.]+/g).map(Number); return (c.startsWith("color(") ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 4)).map(Math.round); };
    return ["", "soon", "miss", "warn", "draft", "good", "slot-free", "slot-mine", "slot-booked", "slot-blocked", "slot-past"].map((k) => {
      const li = document.body.appendChild(document.createElement("li")), n = li.appendChild(document.createElement("span"));
      if (k.startsWith("slot")) { li.className = "slot " + k; n.className = "chip slotchip"; } else n.className = "chip " + k;
      const c = getComputedStyle(n), out = { k, shape: [c.fontSize, c.fontWeight, parseFloat(c.lineHeight).toFixed(1) + "px", c.padding, c.borderRadius, c.borderTopWidth].join(" "), word: px(c.color), fill: px(c.backgroundColor) };
      li.remove(); return out;
    });
  }, light);
  const OWN = { miss: "danger", warn: "warn", draft: "warn", good: "good", "slot-free": "good", "slot-mine": "mine", "slot-booked": "warn", "slot-blocked": "danger" };
  for (const [light, t] of [[false, DARK], [true, LIGHT]]) for (const l of await labels(light)) {
    const what = (light ? "light " : "dark ") + l.k, own = OWN[l.k];
    expect(l.shape, what).toBe("12px 700 16.2px 3px 9px 13px 1px");
    if (!own) { expect(l.fill, what).toEqual([0, 0, 0, 0]); continue; }
    expect(l.word, what).toEqual(rgb(t[own]));
    mix(rgb(t[own]), rgb(t.surface), 0.12).forEach((v, i) => expect(Math.abs(v - l.fill[i]), what + " tint").toBeLessThanOrEqual(1));
  }
});

test("a community's own colours never change the four signals or the text on red", async ({ page }) => {
  const mine = { "--jc-accent": "#123456", "--jc-info": "#ffffff", "--jc-danger": "#ffffff", "--jc-danger-ink": "#ffffff", "--jc-warn": "#ffffff", "--jc-good": "#ffffff" };
  await stubBackend(page, { rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, { tokens: mine })) } });
  await signIn(page);                                                               // applied on the member's home
  const get = () => page.evaluate((ks) => ks.map((k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim()), Object.keys(mine));
  await expect.poll(async () => (await get())[0]).toBe("#123456");                // the row has been applied
  expect((await get()).slice(1)).toEqual([DARK.info, DARK.danger, DARK["danger-ink"], DARK.warn, DARK.good]);
});

const FILES = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.isDirectory()) { if (f.name !== "assets") walk(path.join(d, f.name)); }
    else if (f.name.endsWith(".html")) FILES.push(path.relative(ROOT, path.join(d, f.name)));
  }
})(ROOT);
const PAGES = FILES.map((f) => f.replace(/(^|\/)index\.html$/, "$1"));

// LGT-d row 3: nothing is drawn before the choice is on the page
test("every page reads the light or dark choice before its styles and its content", { tag: "@nobrowser" }, () => {
  const late = FILES.filter((f) => {
    const s = fs.readFileSync(path.join(ROOT, f), "utf8"), at = s.search(/<script src="[./]*assets\/theme\.js"><\/script>/);
    return at < 0 || at < s.indexOf('<meta name="theme-color"') || at > s.indexOf('rel="stylesheet"') || at > s.indexOf("<body");
  });
  expect(late).toEqual([]);
});

test("every page tells the browser it draws light and dark itself, and shuts Dark Reader out", { tag: "@nobrowser" }, () => {
  expect(FILES.length).toBe(30);
  const wrong = FILES.filter((f) => { const s = fs.readFileSync(path.join(ROOT, f), "utf8");
    return !s.includes('<meta name="color-scheme" content="light dark">') || !s.includes('<meta name="darkreader-lock">'); });
  expect(wrong).toEqual([]);
});

// LGT-e row 2a: the 404 page repeats the few light colours it needs, for when theme.js doesn't load (RB3-j row 16)
test("the 404 page's light colours are tokens.css's own, and nothing else repeats them", { tag: "@nobrowser" }, () => {
  const src = fs.readFileSync(path.join(ROOT, "404.html"), "utf8"), own = src.match(/@media \(prefers-color-scheme: light\)\{:root:has\(meta\[name="color-scheme"\]\[content="light dark"\]\)\{([^}]*)\}/)[1];
  const got = Object.fromEntries([...own.matchAll(/--jc-([\w-]+):(#\w+)/g)].map((m) => [m[1], m[2]]));
  expect(Object.keys(got)).toEqual(expect.arrayContaining(["bg", "ink", "muted", "accent", "accent-ink", "wordmark", "mark-dot"]));
  expect(LIGHT).toMatchObject(got);
  // RB3-j row 8: its logo and ring are nav.js's own drawings
  const nav = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "assets/nav.js"), "utf8").match(/^var JC_RING = [\s\S]*?;$/m)[0] + fs.readFileSync(path.join(ROOT, "assets/nav.js"), "utf8").match(/^var JC_WORDMARK = [\s\S]*?^};$/m)[0], nav);
  expect(src.split(nav.JC_RING).length - 1).toBe(2);
  expect(src).toContain(`viewBox="${nav.JC_WORDMARK.en.vb}"`);
  expect(src).toContain(`<path d="${nav.JC_WORDMARK.en.d}">`);
  const copies = [];
  (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name);
    if (f.isDirectory()) { if (f.name !== "vendor") walk(p); }
    else if (/\.(css|html|js)$/.test(f.name) && /--jc-[\w-]+\s*:\s*#fbf7ef|@media[^{]*prefers-color-scheme/i.test(fs.readFileSync(p, "utf8"))) copies.push(path.relative(ROOT, p)); } })(ROOT);
  expect(copies.sort()).toEqual(["404.html", "assets/tokens.css"]);
  // and once inside tokens.css: no other light rule sets a surface or a text colour (a look sets its own accent)
  const again = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].includes('[data-theme="light"]') && m[1].trim() !== LIGHT_SEL)
    .flatMap((m) => [...m[2].matchAll(/--jc-([\w-]+)\s*:/g)].filter((d) => LIGHT[d[1]] && !/^(accent|wordmark|pin-.*)$/.test(d[1])).map((d) => m[1].trim() + " " + d[1]));
  expect(again).toEqual([]);
});

// signed out, the app's pages go to sign-in and the check would read whichever page it caught (landing.spec.js, the same
// loop); signed in, each stays put. The front door and the sign-in page are looked at signed out too.
for (const [phone, pick, want] of [["light", null, LIGHT_PAGE], ["dark", null, DARK_PAGE], ["light", "dark", DARK_PAGE], ["dark", "light", LIGHT_PAGE]]) {
  test.describe(`on a phone set to ${phone}`, () => {
    test.use({ colorScheme: phone });
    test(pick ? `${pick} picked in the setting wins on every page, the browser's bar too` : `every page is ${phone}, the browser's bar too, with nothing picked`, async ({ page }) => {
      if (pick) await keepPick(page, pick);
      await stubBackend(page);
      await rootAssets(page);
      const wrong = [];
      for (const p of ["", "account/", null].concat(PAGES)) {
        if (p === null) { await signIn(page); continue; }
        await page.goto(p);
        await expect(page).toHaveURL(new RegExp("/commons/" + p.replace(".", "\\.") + "$"));
        const got = await looks(page);                                 // page not found has no bar colour
        if (got.bg !== want.bg || got.bar !== (p === "404.html" ? undefined : want.bar) || got.scheme !== want.scheme) wrong.push(p + " " + JSON.stringify(got));
      }
      expect(wrong).toEqual([]);
    });
  });
}

// RB3-j row 16 with SMF: page not found loads theme.js too, which reads what the iPhone app hands over (?app=) only on Help's addresses
test("page not found: ?app= counts on a wrong address inside Help, as in Help, and nowhere else; a kept pick holds", async ({ browser, baseURL }) => {
  const app = "?app=light.ar.jubail";
  for (const [at, pick, want, left] of [["/x", null, DARK_PAGE, app], ["/events/a/b/c", null, DARK_PAGE, app], ["/x", "light", LIGHT_PAGE, "?app=dark.ar.jubail"], ["/help/no/such/", null, LIGHT_PAGE, ""], ["/help/no/such/", "dark", LIGHT_PAGE, ""]]) {
    const context = await browser.newContext({ baseURL, colorScheme: "dark" }), page = await context.newPage(), what = at + " " + pick;
    if (pick) await keepPick(page, pick);
    await rootAssets(page);
    await page.route((u) => u.pathname === at, (r) => r.fulfill({ status: 404, contentType: "text/html; charset=utf-8", path: path.join(ROOT, "404.html") }));
    await page.goto(at + (left || app));
    expect(await looks(page), what).toEqual({ bg: want.bg, bar: undefined, scheme: want.scheme });
    expect(await page.evaluate(() => [location.search, sessionStorage.getItem("jc_app"), localStorage.getItem("jc_theme")]), what).toEqual([left, left ? null : app.slice(5), pick]);
    await context.close();
  }
});

// RB3-j row 16: the 404 page without its script is still whole, in the phone's colours
for (const phone of ["light", "dark"]) for (const how of ["theme.js doesn't load", "scripts are off"]) {
  test(`page not found on a phone set to ${phone} when ${how}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, colorScheme: phone, javaScriptEnabled: how !== "scripts are off" }), page = await context.newPage();
    await rootAssets(page);
    let blocked = 0;
    await page.route(/\/assets\/theme\.js$/, (r) => { blocked++; return r.abort(); });
    await page.goto("404.html");
    if (how !== "scripts are off") expect(blocked).toBe(1);
    const want = phone === "light" ? LIGHT_PAGE : DARK_PAGE, set = phone === "light" ? LIGHT : DARK;
    expect(await looks(page)).toEqual({ bg: want.bg, bar: undefined, scheme: "light dark" });
    const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
    await expect(page.locator(".lk-brand")).toHaveCSS("color", rgb(set.wordmark));
    await expect(page.locator(".placeico circle").first()).toHaveCSS("fill", rgb(set["mark-dot"]));
    await expect(page.locator("a.btn")).toHaveCount(2);
    await context.close();
  });
}
