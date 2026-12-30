// Landing: signed-out platform entry (wireframe band 01) vs signed-in hub, plus the
// regressions carried from the original landing (plan Step 3 items 1–5) and CSP.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, CONFIG } = require("./stub");
const { keepPick } = require("./theme-pick");

function cspViolations(page) {
  const v = [];
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) v.push(m.text()); });
  return v;
}

async function signIn(page) {
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
}

test("signed out: platform entry with Sign Up + Sign In and a Join per community, no hub, visit counted, no CSP violations", async ({ page }) => {
  const csp = cspViolations(page);
  const { calls, escaped } = await stubBackend(page);
  await page.goto("./");
  await expect(page.locator("#brand")).toHaveText("Commons");
  await expect(page.locator("#tagline")).toHaveText("Everything your community has in common.");
  await expect(page.locator("#feats li")).toHaveCount(7);
  await expect(page.locator("#feats li svg.ico")).toHaveCount(7);
  // HDS (Zeeshan 2026-12-22): the hub's tile order (HDR) — Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community
  await expect(page.locator("#feats li").nth(2)).toContainText("Marketplace");
  await expect(page.locator("#feats li").nth(3)).toContainText("Borrow");
  await expect(page.locator("#feats li").nth(5).locator("b")).toHaveText("Cats");
  await expect(page.locator("#feats li").nth(6)).toContainText("The Community");
  await expect(page.locator("#feats li").nth(4).locator("b")).toHaveText("Pets");  // not "Pets of Jubail" — signed-out page is community-agnostic
  await expect(page.locator("#feats a[href='#chooseTitle']")).toHaveCount(7);  // LV2: signed out, each tile leads to Join
  await expect(page.getByText(/Second community|Sample/)).toHaveCount(0);        // RBR row 5: the mockup's sample card never ships
  await expect(page.getByText(/Zero-PII/)).toHaveCount(0);  // removed 2026-11-03
  await expect(page.locator("#yours")).toHaveText("Commons is starting small: for now it's just Jubail Island. More neighbourhoods may follow one day.");
  await expect(page.locator("#yours a")).toHaveCount(0);  // no call to action
  for (const id of ["#yours"]) {
    expect(await page.locator(id).evaluate((n) => getComputedStyle(n).textAlign)).toBe("center");
  }
  expect(await page.locator("footer").evaluate((n) => getComputedStyle(n).textAlign)).toBe("center");
  await expect(page.locator("#credit")).toHaveText("Made by Zeeshan, your neighbour in Jubail Island");
  await expect(page.locator("#credit a")).toHaveText("Zeeshan");
  await expect(page.locator("#credit a")).toHaveAttribute("href", "https://zeeshangauba.com/");
  const card = page.locator(".community[data-community=jubail]");
  await expect(card.locator(".names b")).toHaveText("Jubail Island");             // RBR: the place; the page already says Commons
  await expect(card.locator(".names small")).toHaveText("Abu Dhabi");
  await expect(card.getByRole("link", { name: "Sign In" })).toHaveCount(0);       // LV2: sign-in is the page's, not a card's
  await expect(card.getByRole("link", { name: "Join" })).toHaveAttribute("href", "account/?community=jubail&view=join");
  await expect(page.locator("#hub")).toBeHidden();
  await expect(page.locator("#authLink")).toBeHidden();
  await expect(page.getByRole("link", { name: "Sign In" })).toHaveCount(1);
  await expect(page.locator("#errbar")).toBeHidden();
  await expect.poll(() => calls.filter((c) => c.name === "jc_hit_v2").length).toBe(1);
  expect(calls.find((c) => c.name === "jc_hit_v2").args).toEqual({ p_community: "jubail", p_page: "landing", p_installed: false });
  expect(csp).toEqual([]);
  expect(escaped).toEqual([]);
});

test("Join → the code step, headed with the community's name", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  await page.locator(".community").getByRole("link", { name: "Join" }).click();
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator("#homeLink .lk-brand")).toHaveText("Commons");
  await expect(page.locator("#homeLink .lk-place")).toHaveText("Jubail Island");
});

test("signed-in member: the hub (broadcast + enabled module), not the picker", async ({ page }) => {
  await stubBackend(page, {
    rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, {
      broadcast: "Road closed at Souk",
      modules: { events: { enabled: true }, bookings: { enabled: false }, pets: { enabled: true } },
    })) },
  });
  await signIn(page);
  await expect(page.locator("#brand")).toHaveText("Commons");
  await expect(page.locator("header .lk-place")).toHaveText("Jubail Island");
  await expect(page.locator("#tagline")).toHaveText("Villa 12 · Ain Al Maha");          // HV2c: the home line
  // Pets opens the directory, not an add form — residents who already added a pet saw "Add a Pet" (Zee 2026-11-18)
  await expect(page.locator("#tiles a.tile[href='pets/'] b")).toHaveText("Pets");
  await expect(page.locator("#bcast")).toHaveText("⚠️ Road closed at Souk");
  await expect(page.locator("#tiles a.tile[href='events/'] b")).toHaveText("Events");
  await expect(page.locator("#tiles .tile svg.ico")).toHaveCount(4);  // + Bookings (Coming Soon) and The Community
  await expect(page.locator("#tiles .tile.off")).toHaveCount(2);      // Bookings and The Community are off
  await expect(page.locator("#picker")).toBeHidden();
  await expect(page.locator("#authLink")).toBeHidden();  // the My Home tab is the account page
});

test("config failure shows the error bar and the default community — never a blank page", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ({ status: 500, body: { message: "boom" } }) } });
  await page.goto("./");
  await expect(page.locator("#errbar")).toBeVisible();
  await expect(page.locator(".community .names b")).toHaveText("Jubail Island");
});

test("a failing visit counter never affects the page", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_hit_v2: () => ({ status: 500, body: { message: "down" } }) } });
  await page.goto("./");
  await expect(page.locator("#brand")).toHaveText("Commons");
  await expect(page.locator("#errbar")).toBeHidden();
});

test("language toggle switches to Arabic + RTL", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  await expect(page.locator(".community .names b")).toHaveText("Jubail Island");
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#brand")).toHaveText("كومنز");
  await expect(page.locator(".community .names b")).toHaveText("جزيرة الجبيل");
  await expect(page.locator("#authLink")).toBeHidden();  // no duplicate Sign in for signed-out visitors
});

test("the footer has no Halloween 2026 link any more (Zee 2026-11-14), even when the config still names one", async ({ page }) => {
  await stubBackend(page, {
    rpc: { jc_config_get: () => ok(Object.assign({}, CONFIG, {
      links: { halloween_archive: "https://zgauba.github.io/jubail-halloween/" },
    })) },
  });
  await page.goto("./");
  await expect(page.locator(".community")).toHaveCount(1);
  await expect(page.locator("#jcFooter")).toBeVisible();
  await expect(page.locator("#jcFooter")).not.toContainText("Halloween");
  await expect(page.locator('a[href*="jubail-halloween"]')).toHaveCount(0);
});

test("?community=e2e adds that community's card for this visitor only", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: (a) => ok(a.p_community === "e2e"
    ? { id: "e2e", name_en: "E2E Test Commons", name_ar: null, modules: {} } : CONFIG) } });
  await page.goto("./?community=e2e");
  await expect(page.locator(".community")).toHaveCount(2);
  const card = page.locator('.community[data-community="e2e"]');
  await expect(card.locator(".names b")).toHaveText("E2E Test Commons");
  await expect(card.getByRole("link", { name: "Join" })).toHaveAttribute("href", "account/?community=e2e&view=join");
});

test("without ?community=, only Jubail is listed (e2e never public)", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  await expect(page.locator(".community")).toHaveCount(1);
  await expect(page.locator('.community[data-community="e2e"]')).toHaveCount(0);
});

test("community cards sit apart in one list", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: (a) => ok(a.p_community === "e2e"
    ? { id: "e2e", name_en: "E2E Test Commons", modules: {} } : CONFIG) } });
  await page.goto("./?community=e2e");
  await expect(page.locator(".community")).toHaveCount(2);
  await expect(page.locator("#communities > li.community")).toHaveCount(2);      // RBR: one list, a card each
  const [a, b] = await page.locator(".community").evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect()));
  expect(b.top - a.bottom).toBeGreaterThanOrEqual(8);
});

// LV2 (docs/plans/LV2-contract.md): one Sign Up + Sign In row for the whole page; communities offer only Join.
for (const lang of ["en", "ar"]) {
  test(`LV2: Sign Up + Sign In row (${lang})`, async ({ page }) => {
    await stubBackend(page);
    await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
    await page.goto("./");
    const t = lang === "ar" ? { up: "إنشاء حساب", in: "تسجيل الدخول", join: "انضم" } : { up: "Sign Up", in: "Sign In", join: "Join" };
    await expect(page.locator("#signUp")).toHaveText(t.up);
    await expect(page.getByRole("link", { name: t.in, exact: true })).toHaveCount(1);
    await expect(page.getByRole("link", { name: t.up, exact: true })).toHaveCount(1);
    await expect(page.locator("#communities").getByRole("link", { name: t.in })).toHaveCount(0);
    const href = await page.locator("#signIn").getAttribute("href");
    expect(href).toBe("account/");                                                  // no ?community=: sign-in is per account
    await expect(page.locator("#signUp")).toHaveClass(/^btn$/);                     // Sign Up: the primary (filled) button
    await expect(page.locator("#signIn")).toHaveClass(/\bghost\b/);                 // Sign In: the outlined one
    // the row sits above the module tiles, side by side
    const [up, inn] = await Promise.all([page.locator("#signUp").boundingBox(), page.locator("#signIn").boundingBox()]);
    expect(Math.abs(up.y - inn.y)).toBeLessThan(2);
    expect(up.y).toBeLessThan((await page.locator("#feats").boundingBox()).y);
    // Sign Up only moves down to the communities (stays on this page)
    await page.setViewportSize({ width: 390, height: 400 });                        // short enough that the list starts off-screen
    await expect(page.locator("#communities")).not.toBeInViewport();
    await page.locator("#signUp").click();
    await expect(page.locator("#communities")).toBeInViewport();
    await expect(page).toHaveURL(/\/commons\/$/);
    await expect(page.locator("#communities").getByRole("link", { name: t.join })).toHaveCount(1);
    // a module tile does the same (Zeeshan 2026-12-16: tiles scroll to Join)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.locator("#communities")).not.toBeInViewport();
    await page.locator("#feats a").first().click();
    await expect(page.locator("#communities")).toBeInViewport();
    await expect(page).toHaveURL(/\/commons\/$/);
    // Join is a full touch target (design.md: 44px)
    expect((await page.locator("#communities a.go").first().boundingBox()).height).toBeGreaterThanOrEqual(44);
  });
}

test("LV2: cards offer only Join", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: (a) => ok(a.p_community === "e2e"
    ? { id: "e2e", name_en: "E2E Test Commons", modules: {} } : CONFIG) } });
  await page.goto("./?community=e2e");
  for (const id of ["jubail", "e2e"]) {
    const row = page.locator(`.community[data-community="${id}"]`);
    await expect(row.locator("a")).toHaveCount(1);
    await expect(row.getByRole("link", { name: "Join" })).toHaveAttribute("href", `account/?community=${id}&view=join`);
  }
});

// Link previews (WhatsApp, iMessage) read the raw HTML and never run scripts: commons.ae
// is the platform, so its static title / description name no community (Zee, 2026-11-04).
test("static page heads are community-agnostic (what link previews show)", async ({ page }) => {
  for (const path of ["./", "account/"]) {
    const html = await (await page.request.get(path)).text();
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head, path).not.toMatch(/Jubail/i);
    expect(head, path).toMatch(/<title>Commons/);
  }
  const root = await (await page.request.get("./")).text();
  expect(root).toMatch(/<meta property="og:title" content="Commons">/);
});

// Zee 2026-11-04: icons looked different sizes — each glyph's dots now span its whole box
test("icons: every glyph fills its square box on the long side", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const gaps = await page.evaluate(() => Object.keys(JC_ICONS).map((k) => {
    const host = document.createElement("div");
    host.innerHTML = jcIcon(k, 100);
    document.body.appendChild(host);
    const svg = host.firstChild, s = svg.getBoundingClientRect();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    svg.querySelectorAll("circle").forEach((c) => { const r = c.getBoundingClientRect();
      x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
    host.remove();
    return [k, Math.round(Math.max(x1 - x0, y1 - y0) / s.width * 100)];
  }));
  for (const [k, pct] of gaps) expect(pct, k).toBeGreaterThanOrEqual(99);
});

// Zee 2026-11-05: …and the dots themselves are one size across icons (small dot = 8% of the side)
test("icons: every glyph's small dot is the same share of the icon", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const dots = await page.evaluate(() => Object.keys(JC_ICONS).map((k) => {
    const host = document.createElement("div");
    host.innerHTML = jcIcon(k, 200);
    document.body.appendChild(host);
    const w = host.firstChild.getBoundingClientRect().width;
    const d = Math.min(...[...host.querySelectorAll("circle")].map((c) => c.getBoundingClientRect().width));
    host.remove();
    return [k, d / w];
  }));
  // the paw is a stated exception (icons.js; Zee 2026-11-11): toes 10.5% so they sit together like a paw
  // HDR-b: Borrow is the second exception — its shaft dots are 5 of 100 (pointed heads on lighter shafts)
  for (const [k, share] of dots) expect(share, k).toBeCloseTo(k === "pets" ? 0.21 : k === "borrow" ? 0.1 : 0.16, 2);   // diameter = 2 × 8%
});

// HDR-b (contract row 6): The Community is "Neighbours" (three people, the middle one in front), no longer a near-copy of
// the Commons mark; Borrow has pointed heads; both are dots only, filled with the current colour
test("icons: The Community differs from the mark; every glyph is dots only, filled with the current colour", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const r = await page.evaluate(() => {
    const host = document.createElement("div");
    const draw = (k) => { host.innerHTML = jcIcon(k, 96); return host.firstChild; };
    const mark = draw("mark").innerHTML, com = draw("community");
    const out = { same: com.innerHTML === mark, comCircles: com.querySelectorAll("circle").length, markCircles: draw("mark").querySelectorAll("circle").length, kinds: {} };
    for (const k of Object.keys(JC_ICONS)) {
      const svg = draw(k);
      out.kinds[k] = { other: [...svg.querySelectorAll("*")].filter((n) => !/^(circle|g)$/.test(n.tagName)).map((n) => n.tagName),
        fill: svg.getAttribute("fill"), stroke: svg.querySelectorAll("[stroke]").length, hidden: svg.getAttribute("aria-hidden") };
    }
    return out;
  });
  expect(r.same, "not the mark").toBe(false);
  expect(r.comCircles, "three people = six dots (a head and a body each), not the mark's centre + six").toBe(6);
  expect(r.markCircles).toBe(7);
  for (const [k, v] of Object.entries(r.kinds)) {
    expect(v.other, k + " dots only").toEqual([]);
    expect(v.fill, k).toBe("currentColor");
    expect(v.stroke, k + " no strokes").toBe(0);
    expect(v.hidden, k).toBe("true");
  }
});

test("icons: Borrow's heads are pointed (tip + two dots close behind it) on lighter shafts", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const c = await page.evaluate(() => { const d = document.createElement("div"); d.innerHTML = jcIcon("borrow", 100);
    return [...d.querySelectorAll("circle")].map((n) => [+n.getAttribute("cx"), +n.getAttribute("cy"), +n.getAttribute("r")]); });
  expect(c.length).toBe(14);
  const big = c.filter((x) => x[2] === 8), small = c.filter((x) => x[2] === 5);
  expect(big.length, "two heads of three dots").toBe(6);
  expect(small.length, "shafts in even smaller dots").toBe(8);
  // each head: the tip and the two dots behind it are within 22 of each other (the old arrows' heads were 36 apart)
  for (const head of [big.slice(0, 3), big.slice(3)]) {
    const tip = head.reduce((a, b) => (Math.abs(b[0] - 50) > Math.abs(a[0] - 50) ? b : a));
    for (const d of head) expect(Math.hypot(d[0] - tip[0], d[1] - tip[1])).toBeLessThanOrEqual(22);
  }
});

test("the footer credit opens in its own tab", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const a = page.locator("#credit a");
  await expect(a).toHaveAttribute("target", "_blank");
  await expect(a).toHaveAttribute("rel", "noopener");
});

// 2026-11-05: a browser's auto-dark / Dark Reader repainted the pages (a green button lost its label)
test("on a phone set to dark, every Commons page declares itself dark, so browsers don't repaint it", async ({ page }) => {
  await stubBackend(page);
  const dark = async (path) => {
    await page.goto(path);
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");
    await expect(page.locator('meta[name="darkreader-lock"]')).toHaveCount(1);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
  };
  for (const path of ["./", "account/"]) await dark(path);
  // signed out, the next three send the visitor to sign-in: the check then read whichever page it caught mid-way
  // (WebKit: "normal" 11 times in 30). Signed in, each stays put and is the page that gets checked.
  await signIn(page);
  for (const path of ["home/", "events/", "admin/"]) {
    await dark(path);
    await expect(page).toHaveURL(new RegExp("/commons/" + path + "$"));
  }
});

// MK-b's interim Marketplace notice (D9, A2) is replaced by the hub's For You (HV2c, H6): the Marketplace cards come
// from jc_home_for_me's `market` (home-v2.spec.js "Marketplace: …", "Borrow reminders …"). Here: with Marketplace on,
// the hub draws no interim line and never reads jc_market_for_me itself; with it off, no tile.
const { signIn: mkSignIn } = require("./backends");
const { marketBackend, mkId } = require("./market-backend");

test("Marketplace on the home: a tile to Marketplace, no interim notice line, no jc_market_for_me read (For You has the cards)", async ({ page }) => {
  const b = marketBackend({ forMe: { checkin: [
    { listing: mkId(1), title: "Sofa", kind: "sale", due_at: "2026-12-13T08:00:00Z", lapsed: false }], ended: [] } });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await mkSignIn(page);
  await expect(page.locator('#tiles [data-tile="marketplace"] a.tile')).toHaveAttribute("href", "marketplace/");
  await expect.poll(() => calls.filter((c) => c.name === "jc_home_for_me").length).toBe(1);
  await expect(page.locator("#hubMk-sell, #hubMk-borrow")).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_market_for_me")).toEqual([]);
});

test("Marketplace off: no Marketplace tile and no jc_market_for_me call", async ({ page }) => {
  const b = marketBackend({ enabled: false });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await mkSignIn(page);
  await expect(page.locator("#tiles .tile").first()).toBeVisible();
  await expect(page.locator('#tiles [data-tile="marketplace"]')).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_market_for_me")).toEqual([]);
});

// JWC: a community with no join code yet shows "Opens Soon" (a label, not a button) where Join was, with a line for
// testers sent a link; Sign In stays. A community taking joins keeps its Join button. A failed read keeps Join.
for (const [lang, chip, note, dir] of [
  ["en", "Opens Soon", "Joining opens soon. Were you sent a join link? Open that exact link.", "ltr"],
  ["ar", "يفتح قريباً", "سيفتح الانضمام قريباً. هل أُرسل إليك رابط انضمام؟ افتح ذلك الرابط نفسه.", "rtl"],
]) {
  test(`JWC opens soon: closed community labelled, open community keeps Join (${lang})`, async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: {
      jc_config_get: (a) => ok(a.p_community === "e2e" ? { id: "e2e", name_en: "E2E Test Commons", name_ar: null, modules: {} } : CONFIG),
      jc_join_open: (a) => ok(a.p_community === "e2e"),
    } });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("./?community=e2e");
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    const closed = page.locator(".community[data-community=jubail]");
    await expect(closed.locator(".chip")).toHaveText(chip);
    await expect(closed.locator('a[href*="view=join"]')).toHaveCount(0);
    await expect(closed.getByRole("button")).toHaveCount(0);
    await expect(closed.locator(".jwcnote")).toHaveText(note);
    await expect(page.locator("#signIn")).toBeVisible();                                         // Sign In stays (LV2: the page's own)
    const open = page.locator('.community[data-community="e2e"]');
    await expect(open.locator('a[href="account/?community=e2e&view=join"]')).toBeVisible();      // Join stays
    await expect(open.locator(".chip")).toHaveCount(0);
    expect(calls.filter((c) => c.name === "jc_join_open").map((c) => c.args.p_community).sort()).toEqual(["e2e", "jubail"]);
  });
}

test("JWC opens soon: a failed read keeps the Join button (never a false 'opens soon')", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: { jc_join_open: () => ({ status: 500, body: { message: "boom" } }) } });
  await page.goto("./");
  await expect.poll(() => calls.filter((c) => c.name === "jc_join_open").length).toBe(1);
  const card = page.locator(".community[data-community=jubail]");
  await expect(card.getByRole("link", { name: "Join" })).toHaveAttribute("href", "account/?community=jubail&view=join");
  await expect(card.locator(".chip")).toHaveCount(0);
});

test("JWC: a remembered community that can't be loaded (a mistyped link) is forgotten; the next visit is back to normal", async ({ page }) => {
  await stubBackend(page, { rpc: {
    jc_config_get: (a) => ok(a.p_community === "jubail" ? CONFIG : null),
    jc_join_open: () => ok(true),
  } });
  await page.goto("./?community=typo");
  await expect(page.locator("#errbar")).toBeVisible();                       // the link's own visit says it failed
  await page.goto("./");                                                     // remembered, no link: still broken once…
  await expect.poll(() => page.evaluate(() => localStorage.getItem("jc_community"))).toBe(null);   // …and forgotten
  await page.goto("./");
  await expect(page.locator("#errbar")).toBeHidden();
  await expect(page.locator('.community[data-community="typo"]')).toHaveCount(0);
  await expect(page.locator(".community[data-community=jubail]")).toBeVisible();
});

// RBR (docs/plans/RBR-contract.md rows 5, 6)
for (const mode of ["dark", "light"]) test(`RBR row 5 Jubail's card has its ${mode} picture and downloads only that one, 84px tall across the card, its space kept before it loads; a community without one has no strip`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: mode });   // the visitor's phone; nothing picked
  const pics = [];
  page.on("request", (r) => { const m = /communities\/([\w-]+\.webp)/.exec(r.url()); if (m) pics.push(m[1]); });
  await stubBackend(page, { rpc: { jc_config_get: (a) => ok(a.p_community === "e2e"
    ? { id: "e2e", name_en: "E2E Test Commons", modules: {} } : CONFIG) } });
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route(/jubail-\w+\.webp/, async (route) => { await gate; await route.continue(); });
  await page.goto("./?community=e2e", { waitUntil: "commit" });
  const card = page.locator('.community[data-community="jubail"]'), pic = card.locator("img");
  await expect(pic).toHaveAttribute("alt", "");
  await expect(card).toBeVisible();   // drawn while #picker is still hidden; everything in it measures 0 until it shows
  // found and measured in one step: the front door redraws while it loads, and a card held from before a redraw measures 0
  const size = () => page.evaluate(() => { const n = document.querySelector('.community[data-community="jubail"]'), c = n.getBoundingClientRect(), i = n.querySelector("img").getBoundingClientRect();
    return { card: Math.round(c.height), pic: Math.round(i.height), left: Math.round(i.left - c.left), right: Math.round(c.right - i.right) }; });
  const before = await size();
  expect(before.pic).toBe(84);
  expect([before.left, before.right], "edge to edge inside the 1px border").toEqual([1, 1]);
  release();
  await expect.poll(() => pic.evaluate((n) => n.complete && n.naturalWidth)).toBe(1290);
  expect(await size(), "nothing moves when it arrives").toEqual(before);
  const other = page.locator('.community[data-community="e2e"]');
  await expect(other.locator("img")).toHaveCount(0);
  expect((await other.boundingBox()).height, "no empty strip").toBeLessThan(84);
  expect([...new Set(pics)]).toEqual([`jubail-${mode}.webp`]);
});

test("LGT-e: the front door's picture changes with the phone while it is open; a pick wins over the phone", async ({ page }) => {
  await stubBackend(page);
  const pic = page.locator('.community[data-community="jubail"] img');
  await page.goto("./");
  await expect(pic).toHaveAttribute("src", /jubail-dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(pic).toHaveAttribute("src", /jubail-light/);
  await keepPick(page, "dark");
  await page.reload();
  await expect(pic).toHaveAttribute("src", /jubail-dark/);
});

for (const [lang, line] of [["en", "Run by the people who live here."], ["ar", "يديره أهل المكان"]]) {
  test(`RBR row 6 the footer line is on the signed-out front door only; the credit is everywhere (${lang})`, async ({ page }) => {
    await stubBackend(page);
    await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
    await page.goto("./");
    await expect(page.locator("#jcFooter #ftLead")).toHaveText(line);
    await expect(page.locator("#credit a")).toBeVisible();
    for (const p of ["help/", "legal/privacy/", "email/"]) {
      await page.goto(p);
      await expect(page.locator("#credit a"), p).toBeVisible();
      await expect(page.locator("#ftLead"), p).toHaveCount(0);
    }
    await signIn(page);
    await expect(page.locator("#hub")).toBeVisible();
    await expect(page.locator("#credit a")).toBeVisible();
    await expect(page.locator("#ftLead")).toHaveCount(0);
    await page.goto("events/");
    await expect(page.locator("#credit a")).toBeVisible();
    await expect(page.locator("#ftLead")).toHaveCount(0);
  });
}
