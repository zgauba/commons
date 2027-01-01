// T5.0b — claim a home, pin it, My Home (household, invites, account), tab bar, hub.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, session, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN, HOME_V12, HOME_V12_NO_PIN } = require("./stub");
const { settle } = require("./settle");
const path = require("path");
const { adminBackend } = require("./backends");
const { loadStrings } = require("./strings-load");
const { keepPick, looks, LIGHT, DARK } = require("./theme-pick");

const S = loadStrings();
// screenshots only on purpose (SHOT_DIR=<folder>), never into tracked files on a plain run
const SHOTS = process.env.SHOT_DIR;

async function signIn(page, landing) {
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(landing || /\/commons\/$/);
}

// A resident whose home state the test controls; RPCs mutate it like the server would.
function homeBackend(start) {
  const st = { me: JSON.parse(JSON.stringify(start)) };
  const withHome = (h) => { st.me = Object.assign({}, st.me, { home: h }); return ok(st.me); };
  return {
    st,
    rpc: {
      jc_me_get: (a, ctx) => (ctx.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
      jc_home_claim_v2: (a) => withHome({ id: "h9", village: a.p_village, type: a.p_type, building: a.p_building,
        number: a.p_number, lat: null, lng: null, pin_set_at: null,
        members: [{ you: true, name: "a***@example.com", joined_at: "2026-11-03T00:00:00Z" }] }),
      jc_home_edit: (a) => withHome(Object.assign({}, st.me.home, { village: a.p_village, type: a.p_type,
        building: a.p_building, number: a.p_number })),
      jc_home_pin_set: (a) => withHome(Object.assign({}, st.me.home, { lat: a.p_lat, lng: a.p_lng, pin_set_at: "2026-11-03T10:00:00Z" })),
      jc_home_leave: () => withHome(null),
      jc_display_name_set: (a) => { st.me = Object.assign({}, st.me, { account: Object.assign({}, st.me.account, { display_name: a.p_name }) }); return ok(st.me); },
      jc_invite_create: () => ok({ token: "TOKEN_abcdefghijklmnop", expires_at: "2026-11-06T10:00:00Z" }),
      jc_account_delete: () => ({ status: 204, body: null }),
    },
  };
}

// Your Home's choices that wear the ring: 2 px in the accent colour, all round (RB3-h2)
const ringed = (page, choices) => page.evaluate((sel) => {
  const probe = document.body.appendChild(document.createElement("i")); probe.style.color = "var(--jc-accent)";
  const green = getComputedStyle(probe).color; probe.remove();
  return [...document.querySelectorAll(sel)].filter((b) => {
    const s = getComputedStyle(b), inner = s.boxShadow.startsWith(green + " 0px 0px 0px ") && s.boxShadow.endsWith("inset") ? parseFloat(s.boxShadow.split(" 0px 0px 0px ")[1]) : 0;
    return ["Top", "Right", "Bottom", "Left"].every((e) => s["border" + e + "Color"] === green && parseFloat(s["border" + e + "Width"]) + inner === 2);
  }).map((b) => b.dataset.village || b.dataset.type);
}, choices);
const pressed = (page, choices) => page.locator(choices + '[aria-pressed="true"]');

test("new member: landing sends them to claim; claim → pin (no skip) → My Home", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await expect(page.locator("h1")).toHaveText("Your Home");
  // upcoming villages can't be chosen
  await expect(page.locator('[data-village="bada-al-jubail"]')).toBeDisabled();
  await expect(page.locator('[data-village="bada-al-jubail"] small')).toHaveText("Coming Late 2027");
  // … and say why in words that can be read: not faded, on a tile without a fill (RB3-h2; the contrast: theme-colours.spec.js)
  expect(await page.locator('[data-village="bada-al-jubail"]').evaluate((b) => { const s = getComputedStyle(b); return [s.opacity, s.backgroundColor]; })).toEqual(["1", "rgba(0, 0, 0, 0)"]);
  // the names are bold, the second name stays; one village at a time wears the ring
  await expect(page.locator('[data-village="ain-al-maha"] small')).toHaveText("عين المها");
  expect(await page.locator("[data-village] b").evaluateAll((all) => all.map((b) => b.textContent + " " + getComputedStyle(b).fontWeight))).toEqual(["Ain Al Maha 700", "Bada Al Jubail 700", "Seef Al Jubail 700"]);
  expect(await ringed(page, "[data-village], [data-type]")).toEqual([]);
  await page.locator('[data-village="seef-al-jubail"]').click();
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await expect(pressed(page, "[data-village]")).toHaveText(["Ain Al Mahaعين المها"]);
  await expect(pressed(page, "[data-type]")).toHaveText(["Villa"]);
  expect(await ringed(page, "[data-village], [data-type]")).toEqual(["ain-al-maha", "villa"]);
  await expect(page.locator(".opts [data-type]")).toHaveText(["Villa", "Townhouse", "Apartment"]);   // the app's shared choice buttons
  await expect(page.locator("#bldWrap")).toBeHidden();
  await page.locator("#number").fill("12");
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Pin Your Home");
  expect(calls.find((c) => c.name === "jc_home_claim_v2").args).toEqual(
    { p_village: "ain-al-maha", p_type: "villa", p_building: null, p_number: "12" });
  // the pin is required: no skip, no cancel on a first pin
  await expect(page.locator("#skipPin, #cancelPin")).toHaveCount(0);
  await page.locator("#savePin").click();
  // FRM-d row 10: a first pin ends sign-up on the Commons home (its Start Here cards), not My Home
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#tagline")).toHaveText("Villa 12 · Ain Al Maha");
});

test("apartment: building field appears and is sent; label adapts", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.locator('[data-village="seef-al-jubail"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator('[data-type="apartment"]').click();
  expect(await ringed(page, "[data-type]")).toEqual(["apartment"]);
  await expect(page.locator("#numLabel")).toHaveText("Apartment number");
  await page.locator("#building").fill("B2");
  await page.locator("#number").fill("304");
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#go").click();
  await page.locator("#savePin").click();
  await expect(page.locator("#tagline")).toHaveText("Apt 304, B2 · Seef Al Jubail");   // FRM-d row 10: on the Commons home
  expect(calls.find((c) => c.name === "jc_home_claim_v2").args.p_building).toBe("B2");
});

test("claim errors: no village chosen (client), HOME_TAKEN (server) → invite advice", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  hb.rpc.jc_home_claim_v2 = () => raise("HOME_TAKEN");
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.locator("#number").fill("12");
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Choose your village.");
  expect(calls.some((c) => c.name === "jc_home_claim_v2")).toBe(false);
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("This home already has residents. Ask one of them for an invite.");
});

// WFA row 10: "you already belong to a home" can mean the home an admin approved them for while the form was open
for (const lang of ["en", "ar"]) test(`claim, approved a moment ago (${lang}): that home opens; the account unread → no "leave it first", what was typed stays`, async ({ page }) => {
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const T = S[lang], hb = homeBackend(MEMBER_NO_HOME);
  let unread = false;
  hb.rpc.jc_me_get = (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : unread ? raise("SOMETHING_ELSE") : ok(hb.st.me));
  hb.rpc.jc_home_claim_v2 = () => { hb.st.me = MEMBER; return raise("ALREADY_HAS_HOME"); };
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("99");
  await page.locator("#cnsHome").check();
  unread = true;
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(T.err_UNKNOWN);
  await expect(page.locator("#number")).toHaveValue("99");
  await page.route("**/rest/v1/rpc/jc_me_get", (route) => (route.request().method() === "OPTIONS" ? route.fallback() : route.abort("connectionreset")));
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(T.err_NETWORK);
  await expect(page.locator("#number")).toHaveValue("99");
  await page.unroute("**/rest/v1/rpc/jc_me_get");
  unread = false;
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(T.invite_joined.replace("{h}", T.home_villa.replace("{n}", "12")));
  await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
});

test("claim, approved a moment ago for a home that isn't on the map yet: the pin step, not \"You've joined\"", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  hb.rpc.jc_home_claim_v2 = () => { hb.st.me = MEMBER_NO_PIN; return raise("ALREADY_HAS_HOME"); };
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("99");
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
  await expect(page.locator("#savePin")).toBeVisible();
  await expect(page.locator("#sgnStep")).toContainText("Step 3");
  await expect(page.locator("#msg")).toBeHidden();
});

test("pin: saving sends the map center; My Home shows it pinned", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  await page.locator("#toPin").click();
  await expect(page.locator(".pinmap [data-no-autoreload], .pinmap[data-no-autoreload]")).toHaveCount(1);
  await page.locator("#savePin").click();
  await expect(page.locator(".homehead .chip.good")).toHaveText("On the map");
  // said once: the card's label, no second green box repeating it (Home UI review H3)
  await expect(page.getByText("On the map", { exact: true })).toHaveCount(1);
  await expect(page.locator("#msg")).toBeHidden();
  const a = calls.find((c) => c.name === "jc_home_pin_set").args;
  expect(Math.abs(a.p_lat - 24.53)).toBeLessThan(0.01);
  expect(Math.abs(a.p_lng - 54.43)).toBeLessThan(0.01);
});

test("My Home: invite link, display name, tab bar (Commons + My Home only while modules are off)", async ({ page, baseURL }) => {
  const hb = homeBackend(MEMBER);
  hb.rpc.jc_my_history = () => ok([{ event_id: "11111111-1111-4111-8111-111111111111", title_en: "Halloween 2026", title_ar: null, starts_at: "2026-10-30T20:00:00Z" }]);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  // sub-menu, not one long scroll: Household (MH3: the house card, the people, the history), App, Account
  await expect(page.locator('.subtabs [role="tab"]')).toHaveText(["Household", "App", "Account"]);
  await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".homehead b")).toHaveText("Villa 12");
  await expect(page.locator(".subtabs")).not.toHaveClass(/\bmore-(start|end)\b/);   // a row that fits: no fade (admin UI review G2)
  // MH3 row 2: card, members and Invite, then history, on one tab in that order
  await expect(page.locator("#historySec")).toBeVisible();
  const order = await page.locator("#mhPanel").evaluate((p) => ["#toPin", "#view .members", "#invite", "#historySec"].map((s) => p.querySelector(s)).map((n, i, all) =>
    i === 0 ? true : !!(all[i - 1].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)));
  expect(order).toEqual([true, true, true, true]);
  await expect(page.locator("#toPets")).toHaveCount(0);   // Pets is off in this config
  await expect(page.locator(".members").first().locator("li")).toHaveCount(1);
  await expect(page.locator(".members .tag").first()).toHaveText("you");
  await page.locator("#invite").click();
  await expect(page.locator("#inviteLink")).toHaveText(baseURL + "home/?invite=TOKEN_abcdefghijklmnop");
  await page.locator("#mh-account").click();
  await expect(page.locator("#delete")).toBeVisible();
  await page.locator("#dname").fill("Omar");
  await page.locator("#saveName").click();
  await expect(page.locator("#msg")).toHaveText("Saved");
  await expect(page.locator("#dname")).toHaveValue("Omar");       // still on Account after the save
  await page.reload();
  await expect(page.locator('#mh-account')).toHaveAttribute("aria-selected", "true");   // ?tab= survives a reload
  // an unsaved name survives a tab switch and a language switch (code review, polish PR)
  await page.locator("#dname").fill("Draft");
  await page.locator("#mh-app").click();
  await page.locator("#mh-account").click();
  await expect(page.locator("#dname")).toHaveValue("Draft");
  await page.locator("#langBtn").click();
  await expect(page.locator("#mh-account")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#mh-account")).toHaveText("الحساب");
  await expect(page.locator("#dname")).toHaveValue("Draft");
  await expect(page.locator("#tabbar a")).toHaveCount(2);
  await expect(page.locator('#tabbar a[aria-current="page"]')).toHaveAttribute("data-tab", "home");
});

// Zee 2026-11-17: Done beside Copy / Share (same rule as admin links).
test("household invite: Done asks only if the link was not copied, then clears it (Invite stays)", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { configurable: true,
    value: { writeText: () => Promise.resolve() } }); });
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  await expect(page.locator('.subtabs [role="tab"]')).toHaveText(["Household", "App", "Account"]);
  await expect(page.locator(".homehead b")).toHaveText("Villa 12");
  await expect(page.locator(".members li")).toHaveCount(1);
  await expect(page.locator(".members .tag").first()).toHaveText("you");
  await expect(page.locator(".section:has(.members):has(#invite) h2")).toHaveText("Who Lives Here");
  await page.locator("#invite").click();
  await expect(page.locator("#doneInvite")).toHaveText("Done");
  let asked = false;
  page.once("dialog", (d) => { asked = true; d.dismiss(); });
  await page.locator("#doneInvite").click();
  expect(asked).toBe(true);
  await expect(page.locator("#inviteLink")).toBeVisible();
  await page.locator("#copyLink").click();
  await expect(page.locator("#copyLink")).toHaveText("Copied");
  let asks = 0;
  const count = (d) => { asks++; d.dismiss(); };
  page.on("dialog", count);
  await page.locator("#doneInvite").click();
  page.off("dialog", count);
  expect(asks, "Done asked after the link was copied").toBe(0);
  await expect(page.locator("#inviteLink")).toHaveCount(0);
  await expect(page.locator("#invite")).toBeVisible();
});

// MH3 rows 2 and 5: everything on the Household tab, Pets on and off, in both languages
for (const lang of ["en", "ar"]) for (const pets of [true, false]) {
  test(`Household (MH3): card${pets ? " with My Pets" : " without My Pets"}, members + Invite with Copy and Share, history, Move pin → Cancel back (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => {
      try { localStorage.setItem("jc_lang", l); } catch (e) {}
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.resolve() } });
      navigator.share = () => Promise.resolve();
    }, lang);
    const hb = homeBackend(MEMBER);
    hb.rpc.jc_my_history = () => ok([{ event_id: "11111111-1111-4111-8111-111111111111", title_en: "Halloween 2026", title_ar: null, starts_at: "2026-10-30T20:00:00Z" }]);
    await stubBackend(page, { rpc: Object.assign(hb.rpc, { jc_config_get: () => ok(Object.assign({}, CONFIG, {
      modules: { events: { enabled: false }, bookings: { enabled: false }, pets: { enabled: pets } } })) }) });
    await signIn(page);
    await page.goto("home/");
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#historySec")).toBeVisible();
    const sels = ["#toPin", "#toEdit"].concat(pets ? ["#toPets"] : [], ["#view .members", "#invite", "#historySec"]);
    expect(await page.locator("#mhPanel").evaluate((p, sels) => sels.map((s) => p.querySelector(s)).map((n, i, all) =>
      !!n && (i === 0 || !!(all[i - 1].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING))), sels)).toEqual(sels.map(() => true));
    await expect(page.locator("#toPets")).toHaveCount(pets ? 1 : 0);
    // RB3-h1: the label at the end of the name's line, the heading over the people, Our Year as whole-width link rows
    const label = page.locator(".homehead .chip.good");
    await expect(label).toHaveText(lang === "ar" ? "على الخريطة" : "On the map");
    const [chip, name, card] = [await label.boundingBox(), await page.locator(".homeline > div").boundingBox(), await page.locator(".homehead").boundingBox()];
    expect(chip.y < name.y + name.height && chip.y + chip.height > name.y, "on the name's line").toBe(true);
    expect(Math.abs(lang === "ar" ? chip.x - card.x : chip.x + chip.width - card.x - card.width), "at its end").toBeLessThan(1);
    await expect(page.locator(".section:has(.members) h2")).toHaveText(S[lang].mh_lives);
    const row = page.locator("#history a.setrow");
    await expect(row).toHaveAttribute("href", "../events/?id=11111111-1111-4111-8111-111111111111");
    await expect(row.locator("small")).toHaveText(await page.evaluate(() => jcDayText("2026-10-31", { weekday: undefined, year: "numeric" })));
    await expect(row.locator("small")).toHaveText(/^31 .+ 2026$/);
    const [whole, title, arrow] = [await row.boundingBox(), await row.locator("b").evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b); const c = r.getBoundingClientRect(); return { x: c.x, right: c.right }; }), await row.locator(".chev").boundingBox()];
    expect(lang === "ar" ? arrow.x - whole.x : whole.x + whole.width - arrow.x - arrow.width, "the arrow at the end").toBeLessThan(20);
    expect(lang === "ar" ? whole.x + whole.width - title.right : title.x - whole.x, "the name at the start").toBeLessThan(20);
    await expect(row.locator(".chev")).toHaveCSS("transform", lang === "ar" ? "matrix(-1, 0, 0, 1, 0, 0)" : "none");
    await page.locator("#invite").click();
    await expect(page.locator("#copyLink")).toBeVisible();
    await expect(page.locator("#shareLink")).toBeVisible();
    await page.locator("#toPin").click();
    await expect(page.locator(".pinmap")).toBeVisible();
    await page.locator("#cancelPin").click();
    await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".homehead")).toBeVisible();
    if (pets) {
      await expect(page.locator("#toPets")).toHaveAttribute("href", "../pets/?tab=mine");
      await page.locator("#toPets").click();
      await expect(page).toHaveURL(/\/pets\/\?tab=mine$/);
    }
  });
}

test("tab bar shows a module only when its flag is on", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: Object.assign(hb.rpc, { jc_config_get: () => ok(Object.assign({}, CONFIG, {
    modules: { events: { enabled: true }, bookings: { enabled: false }, pets: { enabled: true } } })) }) });
  await signIn(page);
  await expect(page.locator("#tabbar a")).toHaveCount(4);                       // Commons · Events · Pets (R5b-1) · My Home
  await expect(page.locator('#tabbar a[data-tab="events"]')).toHaveAttribute("href", "events/");
  await expect(page.locator('#tabbar a[data-tab="pets"]')).toHaveAttribute("href", "pets/");
  await expect(page.locator('#tabbar a[data-tab="bookings"]')).toHaveCount(0);
  await expect(page.locator(".tagline")).toHaveText("Villa 12 · Ain Al Maha");                // HV2c: the hub's home line
});

test("invite: signed-out invitee is sent to Join and comes back to the invite", async ({ page }) => {
  await stubBackend(page);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await expect(page).toHaveURL(/account\/\?view=join&next=/);
  const next = new URL(page.url()).searchParams.get("next");
  expect(next).toBe("../home/?invite=TOKEN_abcdefghijklmnop");
  await page.waitForFunction(() => typeof jcSafeNext === "function");   // the URL commits before the Join page's scripts run
  const safe = await page.evaluate((n) => [jcSafeNext(n), jcSafeNext("../home/?invite=x"), jcSafeNext("../home/?evil=1")], next);
  expect(safe).toEqual(["../home/?invite=TOKEN_abcdefghijklmnop", "../", "../"]);
});

for (const pinned of [true, false]) test(`invite: member without a home accepts → joined ${pinned ? "a pinned home" : "a home without a pin"}; token removed from the URL`, async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  hb.rpc.jc_invite_accept_v2 = (a) => {
    hb.st.me = Object.assign({}, hb.st.me, { home: Object.assign({}, pinned ? HOME_V12 : HOME_V12_NO_PIN, {
      members: [{ you: false, name: "Sara", joined_at: "x" }, { you: true, name: "a***@example.com", joined_at: "y" }] }) });
    return a.p_token === "TOKEN_abcdefghijklmnop" ? ok({ status: "joined", me: hb.st.me }) : raise("BAD_INVITE");
  };
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  // asks first — nothing is accepted on page load (security review PR #21)
  await expect(page.locator("#inviteYes")).toBeVisible();
  expect(calls.some((c) => c.name === "jc_invite_accept_v2")).toBe(false);
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText("You've joined Villa 12.");
  await expect(page.locator(".members li")).toHaveCount(2);
  await expect(page.locator(".homehead .chip")).toHaveCount(pinned ? 1 : 0);
  await expect(page.locator(".status.warn")).toHaveCount(pinned ? 0 : 1);
  await expect(page.locator("#toPin")).toHaveText(pinned ? "Move Pin" : "Pin My Home");
  if (!pinned) await expect(page.locator(".status.warn")).toHaveText("Not pinned yet — your home isn't on the community map.");
  await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");   // lands on Household
  expect(new URL(page.url()).search).toBe("?tab=household");                                // token gone, tab kept
  expect(calls.filter((c) => c.name === "jc_invite_accept_v2").length).toBe(1);
});

test("invite outcomes: over the cap → pending; dead link → explained", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  let n = 0;
  hb.rpc.jc_invite_accept_v2 = () => (++n === 1 ? ok({ status: "pending_approval" }) : raise("BAD_INVITE"));
  let waits = [];
  hb.rpc.jc_home_waiting = () => ok(waits);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toContainText("a community admin has to approve you");

  // WFA rows 6 to 8: My Home opened again says so, instead of an empty form
  waits = [{ village: "ain-al-maha", type: "villa", building: null, number: "14" }];
  await page.goto("home/");
  const cards = page.locator("[data-waiting]"), other = page.locator("#claimOther");
  await expect(page.locator("h1")).toHaveText("Your Home");
  await expect(cards).toHaveCount(1);
  await expect(cards.locator(".homehead")).toHaveText("Villa 14Ain Al MahaWaiting for approval");
  await expect(cards.locator(".chip.warn")).toHaveText("Waiting for approval");
  await expect(cards).toContainText("This home was full when you asked, so a community admin has to approve you. You'll get in once they do.");
  await expect(page.locator("#view p.help")).toHaveText("If you claim another home, this request ends.");
  await expect(other).toHaveText("Claim Another Home");
  await expect(page.locator("#form")).toHaveCount(0);
  await page.locator("#langBtn").click();
  await expect(cards.locator(".homehead")).toHaveText("فيلا 14عين المهابانتظار الموافقة");
  await expect(cards).toContainText("كان هذا المنزل مكتملاً عند طلبك، لذا يلزم أن يوافق مشرف المجتمع على انضمامك. ستدخل فور موافقته.");
  await expect(page.locator("#view p.help")).toHaveText("إذا سجّلت منزلاً آخر ينتهي هذا الطلب.");
  await expect(other).toHaveText("سجّل منزلاً آخر");
  // two homes: a card each, one button; a home from elsewhere in the page's list stays text
  waits = waits.concat([{ village: "seef-al-jubail", type: "apartment", building: "<i>B2</i>", number: "304" }]);
  await page.reload();
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(1)).toContainText("<i>B2</i>");
  await expect(other).toHaveCount(1);
  await expect(page.locator("#view p.help")).toHaveText("إذا سجّلت منزلاً آخر تنتهي طلباتك الحالية.");
  await page.locator("#langBtn").click();
  await expect(page.locator("#view p.help")).toHaveText("If you claim another home, your requests end.");

  // the form and back; a changed answer shows when the app comes to the front again
  const front = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await other.click();
  await expect(page.locator("#form")).toBeVisible();
  await expect(page.locator("#sgnStep")).toHaveText(S.en.sgn_step_claim.replace("{n}", "2").replace("{t}", "3"));
  await page.locator("#jcBackBtn").click();
  await expect(cards).toHaveCount(2);
  await expect(page.locator("#jcBackBtn")).toHaveCount(0);
  waits = waits.slice(0, 1);
  await front();
  await expect(cards).toHaveCount(1);
  waits = [];                                                              // declined
  await front();
  await expect(page.locator("#form")).toBeVisible();
  await expect(page.locator("#jcBackBtn")).toHaveCount(0);
  waits = [{ village: "ain-al-maha", type: "villa", building: null, number: "12" }];
  await page.reload();
  await expect(cards).toHaveCount(1);
  hb.st.me = MEMBER;                                                       // approved
  await front();
  await expect(page.locator("#msg")).toHaveText("You've joined Villa 12.");
  await expect(page.locator(".members li")).toHaveCount(1);

  hb.st.me = MEMBER_NO_HOME;                                               // claiming another home instead
  await page.goto("home/");
  await other.click();
  await page.locator('[data-village="seef-al-jubail"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("31");
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Pin Your Home");
  await expect(page.locator("#jcBackBtn")).toHaveCount(0);
  await page.locator("#savePin").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await page.goto("home/");
  await expect(page.locator(".homehead b")).toHaveText("Villa 31");

  hb.st.me = MEMBER_NO_HOME;
  await page.goto("home/?invite=TOKEN_zzzzzzzzzzzzzzzz");
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText("This invite link isn't valid anymore. Ask for a new one.");
});

// SMF row 10: "you already belong to a home" can mean the very home they were approved for a moment ago
for (const lang of ["en", "ar"]) test(`invite outcomes: already in a home (${lang}): approved a moment ago → Household; a home from before → the advice; the account unread → no advice`, async ({ page }) => {
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const T = S[lang], joined = Object.assign({}, MEMBER, { home: Object.assign({}, HOME_V12, {
    members: [{ you: false, name: "Sara", joined_at: "x" }, { you: true, name: "a***@example.com", joined_at: "y" }] }) });
  const hb = homeBackend(MEMBER_NO_HOME);
  let approved = joined;
  hb.rpc.jc_invite_accept_v2 = () => { hb.st.me = approved; return raise("ALREADY_HAS_HOME"); };
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  const accept = async () => {
    await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
    await page.locator("#cnsHome").check();
    await page.locator("#inviteYes").click();
  };
  await accept();
  await expect(page.locator("#msg")).toHaveText(T.invite_joined.replace("{h}", T.home_villa.replace("{n}", "12")));
  await expect(page.locator(".members li")).toHaveCount(2);
  await expect(page.locator("#mh-household")).toHaveAttribute("aria-selected", "true");
  expect(new URL(page.url()).search).toBe("?tab=household");

  await accept();                                                          // they have had this home since before the page opened
  await expect(page.locator("#msg")).toHaveText(T.err_ALREADY_HAS_HOME);

  hb.st.me = MEMBER_NO_HOME;
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await page.locator("#cnsHome").check();
  await page.route("**/rest/v1/rpc/jc_me_get", (route) => (route.request().method() === "OPTIONS" ? route.fallback() : route.abort("connectionreset")));
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText(T.err_NETWORK);
});

test("the Commons home's bar link (#bar), old or new, opens App's Bottom Bar & Start Page screen", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?tab=app");                                              // control: no #bar, the list
  await expect(page.locator("#appBar")).toBeVisible();
  await expect(page.locator("#saveShell")).toHaveCount(0);
  for (const link of ["home/?tab=app#bar", "home/?tab=account#bar"]) {           // APP: the old Account link still lands
    await page.goto("./");                                                       // a fresh load, as from the Commons home
    await page.goto(link);
    await expect(page.locator("#view h1")).toHaveText("Bottom Bar & Start Page");
    await expect(page.locator("#view h1")).toBeInViewport();
    await expect(page.locator("#shellSec")).toBeVisible();
    await expect(page).toHaveURL(/\/home\/\?tab=app#bar$/);                    // the address names the screen (MHA)
  }
});

test("Account tab: Sign Out apart from the name form; Leave and Delete in separate danger boxes", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  await expect(page.locator("#delete")).toBeVisible();
  // H2: Sign Out never sits in the display-name box
  await expect(page.locator(".panel:has(#dname) #signOut")).toHaveCount(0);
  await expect(page.locator(".panel:has(#signOut)")).toContainText("Signed in as");
  // RB3-h1: beside it, at the end of the line, and the whole email on show
  await page.setViewportSize({ width: 390, height: 800 });
  const who = page.locator(".panel:has(#signOut) .who"), [text, out] = [await who.boundingBox(), await page.locator("#signOut").boundingBox()];
  expect(out.x >= text.x + text.width && out.y < text.y + text.height && out.y + out.height > text.y, "on one line").toBe(true);
  await expect(who.locator("b")).toHaveText("a@example.com");
  expect(await who.evaluate((p) => p.scrollWidth <= p.clientWidth && getComputedStyle(p).textOverflow !== "ellipsis")).toBe(true);
  // an email that can't stand whole beside the button: the button goes under it, and the email breaks only when wider than the card
  for (const email of ["alexandria.montgomery-jones@mail.com", "alexandria.montgomery-fitzgerald.jubail@example-household.com"]) {
    hb.st.me.account.email = email;
    await page.reload();
    for (const lang of ["en", "ar"]) {
      if (await page.locator("html").getAttribute("lang") !== lang) await page.locator("#langBtn").click();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(who.locator("b")).toHaveText(email);
      const at = await who.locator("b").evaluate((b) => {
        const r = document.createRange(); r.selectNodeContents(b);
        const box = b.closest(".panel").getBoundingClientRect(), rects = [...r.getClientRects()];
        const one = b.cloneNode(true); one.style.cssText = "position:absolute; white-space:nowrap; width:max-content; max-width:none";   // how wide it is unbroken, in this machine's font
        b.parentNode.append(one); const wide = one.getBoundingClientRect().width; one.remove();
        const line = b.closest(".signline"), cs = getComputedStyle(line), room = line.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return { whole: rects.every((c) => c.left >= box.left && c.right <= box.right) && b.scrollWidth <= b.clientWidth, broken: new Set(rects.map((c) => Math.round(c.top))).size > 1, wider: wide > room,
          under: document.querySelector("#signOut").getBoundingClientRect().top >= b.closest(".who").getBoundingClientRect().bottom };
      });
      expect(at, `${email} (${lang})`).toEqual({ whole: true, broken: at.wider, wider: at.wider, under: true });
    }
    await page.locator("#langBtn").click();                                       // back to English
  }
  await expect(page.locator(".section:has(#leave):has(#delete) h2")).toHaveText("Leaving");
  // H1: the delete text + DELETE box belong to Delete's box only, never Leave's
  await expect(page.locator(".panel.danger-zone:has(#leave)")).toHaveCount(1);
  await expect(page.locator(".panel.danger-zone:has(#leave) #delete")).toHaveCount(0);
  await expect(page.locator(".panel.danger-zone:has(#leave)")).not.toContainText("deletes your account");
  await expect(page.locator(".panel.danger-zone:has(#delete)")).toContainText("This deletes your account for good.");
  await expect(page.locator(".panel.danger-zone:has(#delete) #delConfirm")).toHaveCount(1);
  await expect(page.getByLabel("Type DELETE to confirm", { exact: true })).toHaveAttribute("id", "delConfirm");   // the caption is its name
  await expect(page.locator(".panel.danger-zone:has(#delete) .help")).toHaveText("This deletes your account for good. Your home and its history stay with the house.");
});

test("Fix House Details: Cancel beside Save (no Back link); Cancel goes back without saving", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  await page.locator("#toEdit").click();
  await expect(page.locator("h1")).toHaveText("Fix Your House Details");
  expect(await ringed(page, "[data-village], [data-type]")).toEqual(["ain-al-maha", "villa"]);   // today's values (RB3-h2)
  await expect(page.locator("#villageMissing, .stepbar")).toHaveCount(0);                      // both at sign-up only
  await expect(page.locator(".links")).toHaveCount(0);
  await expect(page.locator("#back")).toHaveText("Cancel");
  await expect(page.locator("#back")).toHaveClass(/\bbtn\b.*\bghost\b/);
  await expect(page.locator(".row:has(#go) #back")).toHaveCount(1);   // same row as Save, like Pin Your Home
  await page.locator("#number").fill("99");
  await page.locator("#back").click();
  await expect(page.locator(".homehead b")).toHaveText("Villa 12");
  expect(calls.some((c) => c.name === "jc_home_edit")).toBe(false);
});

test("leave this home (confirmed) → back to claim", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  page.once("dialog", (d) => d.accept());
  await page.locator("#leave").click();
  await expect(page.locator("h1")).toHaveText("Your Home");
});

test("delete account needs DELETE typed; then signs out to the public landing", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  await page.locator("#delete").click();
  await expect(page.locator("#msg")).toHaveText("Type DELETE to confirm.");
  await expect(page.getByText("Delete Anyway")).toHaveCount(0);
  expect(calls.some((c) => c.name === "jc_account_delete")).toBe(false);
  await page.locator("#delConfirm").fill("DELETE");
  await page.locator("#delete").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await expect(page.locator("#brand")).toHaveText("Commons");
  expect(calls.find((c) => c.name === "jc_account_delete").args).toEqual({ p_confirm: "DELETE" });
  expect(calls.some((c) => c.name === "logout")).toBe(true);
});

// a second tab of the same browser, where somebody signs in (all tabs share one session)
const A_ID = "00000000-0000-4000-8000-000000000001", B_ID = "00000000-0000-4000-8000-000000000002";
const asB = (me) => Object.assign({}, me, { account: Object.assign({}, me.account, { email: "b@example.com" }) });
async function signInInAnotherTab(page, rpc, email, id) {
  const tab = await page.context().newPage();
  await stubBackend(tab, { rpc, auth: { password: () => {
    const s = session(email);
    return ok(Object.assign(s, { user: Object.assign(s.user, { id }) }));
  } } });
  await tab.goto("account/");
  expect(await tab.evaluate(async (e) => (await jcDb.auth.signInWithPassword({ email: e, password: "their-own-pw" })).error, email)).toBeNull();
}
// the button sends nothing, and the page opens again
async function sendsNothing(page, calls, button) {
  await page.evaluate(() => { window.before = true; });
  await page.locator(button).click();
  await page.waitForFunction(() => !window.before);   // another page, or this one opened again
  expect(calls.filter((c) => ["jc_account_delete", "jc_home_leave", "logout"].includes(c.name))).toEqual([]);
}

// a delete can't be undone, so it is only ever for the person this page was opened for
test("delete account, and someone else signed in in another tab: nothing is deleted, the page opens again for them", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  await expect(page.locator(".who b")).toHaveText("a@example.com");
  await page.locator("#delConfirm").fill("DELETE");
  await signInInAnotherTab(page, hb.rpc, "b@example.com", B_ID);
  hb.st.me = asB(MEMBER);
  await sendsNothing(page, calls, "#delete");
  await expect(page.locator(".who b")).toHaveText("b@example.com");
});

// the page asked again while B was signed in, and shows B; then A signs in again elsewhere: Delete or Leave under B's name must not reach A
for (const [button, how, start] of [["#delete", "the waiting card, back in front", MEMBER_NO_HOME], ["#delete", "claiming a home", MEMBER_NO_HOME], ["#delete", "saving the name", MEMBER], ["#leave", "saving the name", MEMBER]])
  test(`${button} on a page that became someone else's (${how}): nothing is sent, the page opens again`, async ({ page }) => {
    const hb = homeBackend(start), card = how.startsWith("the waiting");
    hb.rpc.jc_home_waiting = () => ok(card ? [{ village: "ain-al-maha", type: "villa", building: null, number: "14" }] : []);
    hb.rpc.jc_home_claim_v2 = () => raise("ALREADY_HAS_HOME");
    const { calls } = await stubBackend(page, { rpc: hb.rpc });
    await signIn(page, start === MEMBER ? undefined : /\/commons\/home\/$/);
    await page.goto(start === MEMBER ? "home/?tab=account" : "home/");
    if (card) await expect(page.locator("[data-waiting]")).toHaveCount(1);
    else if (start === MEMBER) await page.locator("#dname").fill("Sam");
    else {
      await page.locator('[data-village="ain-al-maha"]').click();
      await page.locator('[data-type="villa"]').click();
      await page.locator("#number").fill("99");
      await page.locator("#cnsHome").check();
    }
    await signInInAnotherTab(page, hb.rpc, "b@example.com", B_ID);
    hb.st.me = asB(MEMBER);
    if (card) await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    else await page.locator(start === MEMBER ? "#saveName" : "#go").click();
    if (start !== MEMBER) {
      await expect(page.locator(".homehead b")).toHaveText("Villa 12");
      await page.locator("#mh-account").click();
    }
    await expect(page.locator(".who b")).toHaveText("b@example.com");
    await signInInAnotherTab(page, hb.rpc, "a@example.com", A_ID);
    hb.st.me = start;
    if (button === "#delete") await page.locator("#delConfirm").fill("DELETE");
    else page.once("dialog", (d) => d.accept());
    await sendsNothing(page, calls, button);
  });

// LAD: the server answers LAST_ADMIN to the ordinary word; only the second word deletes
function lastAdminBackend() {
  const hb = homeBackend(MEMBER);
  hb.rpc.jc_account_delete = (a) => (a.p_confirm === "DELETE_LAST_ADMIN" ? { status: 204, body: null } : raise("LAST_ADMIN"));
  return hb;
}

for (const lang of ["en", "ar"]) {
  test(`last community admin (${lang}): warned in the Delete panel, may still Delete Anyway`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const { calls } = await stubBackend(page, { rpc: lastAdminBackend().rpc });
    await signIn(page);
    await page.goto("home/?tab=account");
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    const panel = page.locator(".panel.danger-zone", { has: page.locator("#delete") });
    const section = page.locator(".section", { has: page.locator("#delete") });
    if (SHOTS) {   // scrolled to the end first: the fixed bottom bar would cover the panel
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await section.screenshot({ path: path.join(SHOTS, `account-delete-before-${lang}.png`) });
    }
    await page.locator("#delConfirm").fill("DELETE");
    await page.locator("#delete").click();
    await expect(panel.locator("#delLastAdmin")).toHaveText(S[lang].hub_role_err_LAST_ADMIN);
    await expect(panel.getByRole("link", { name: S[lang].mh_delete_admins })).toHaveAttribute("href", /admin\/\?open=admins$/);
    await expect(panel.getByText(S[lang].mh_delete_no_admin, { exact: true })).toBeVisible();
    const anyway = panel.getByRole("button", { name: S[lang].mh_delete_anyway });
    await expect(anyway).toBeInViewport();
    await expect(page.locator("#msg")).toBeHidden();
    await expect(page.locator("#delete")).toBeEnabled();
    await expect(page.locator(".panel.danger-zone", { has: page.locator("#leave") }).getByText(S[lang].mh_delete_anyway)).toHaveCount(0);
    await expect(page.locator("#delLastAdmin")).toHaveCount(1);   // in the Delete panel only
    await expect(page).toHaveURL(/home\/\?tab=account$/);
    await expect(page.locator("#mh-account")).toHaveAttribute("aria-selected", "true");
    expect(calls.some((c) => c.name === "logout")).toBe(false);
    if (SHOTS) await section.screenshot({ path: path.join(SHOTS, `account-delete-last-admin-${lang}.png`) });
    await anyway.click();
    await expect(page).toHaveURL(/\/commons\/$/);
    expect(calls.filter((c) => c.name === "jc_account_delete").map((c) => c.args))
      .toEqual([{ p_confirm: "DELETE" }, { p_confirm: "DELETE_LAST_ADMIN" }]);
    expect(calls.some((c) => c.name === "logout")).toBe(true);
  });
}

test("last community admin: Open Admins lands on the Admins screen; ?open=admins is for community admins only", async ({ page }) => {
  const ab = adminBackend({ scopes: ["community"] });
  const rpc = Object.assign({}, ab.rpc, lastAdminBackend().rpc, {
    jc_me_get: ab.rpc.jc_me_get,
    jc_module_admins_list: (a) => ok({ scope: a.p_scope, admins: [], links: [] }),
  });
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  await page.locator("#delConfirm").fill("DELETE");
  await page.locator("#delete").click();
  await page.getByRole("link", { name: S.en.mh_delete_admins }).click();
  await expect(page).toHaveURL(/admin\/\?open=admins$/);
  await expect(page.locator("h1")).toHaveText(S.en.adm_ad_title);
  await page.locator("#jcBackBtn").click();   // once: back goes to Organizer Tools and stays there
  await expect(page.locator("h1")).toHaveText(S.en.adm_title);
  ab.st.scopes = ["events"];
  await page.goto("admin/?open=admins");
  await expect(page.locator("h1")).toHaveText(S.en.adm_title);
  await expect(page.locator("#adOpen")).toHaveCount(0);
});

test("signed out on My Home → sign-in, with the way back", async ({ page }) => {
  await stubBackend(page);
  await page.goto("home/");
  await expect(page).toHaveURL(/account\/\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("../home/");
});

test("My Home page: no CSP violations, Arabic + RTL", async ({ page }) => {
  const csp = [];
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  const hb = homeBackend(MEMBER);
  const { escaped } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  await page.locator("#toPin").click();
  await expect(page.locator("#map .leaflet-tile-pane")).toHaveCount(1);
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("حدّد منزلك على الخريطة");
  expect(csp).toEqual([]);
  expect(escaped).toEqual([]);
});

test("Find me: centers the map on the phone's location; saving pins that spot", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5555, longitude: 54.4444 });
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?view=pin");
  await page.locator("#locateBtn").click();
  await expect.poll(() => page.evaluate(() => map.getCenter().lat.toFixed(4))).toBe("24.5555");   // the location has arrived
  await settle(page);
  // the phone's location only moves the map — nothing is sent until Save
  expect(calls.some((c) => c.name === "jc_home_pin_set")).toBe(false);
  await page.locator("#savePin").click();
  await expect(page.locator(".homehead .chip.good")).toHaveText("On the map");
  const a = calls.find((c) => c.name === "jc_home_pin_set").args;
  expect(Math.abs(a.p_lat - 24.5555)).toBeLessThan(0.0005);
  expect(Math.abs(a.p_lng - 54.4444)).toBeLessThan(0.0005);
});

test("Find me with location refused → explains, map stays usable", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?view=pin");
  await page.locator("#locateBtn").click();
  await expect(page.locator("#msg")).toContainText(/Location is off|Couldn't find your location/);
  await expect(page.locator("#savePin")).toBeEnabled();
});

test("My Home header: the ring + Commons over the place, like the hub", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  await expect(page.locator(".topbar a.home svg.lk-ring")).toHaveCount(1);
  await expect(page.locator(".topbar a.home svg.lk-word-en")).toHaveCount(1);   // RBR: the name is a drawing
  await expect(page.locator("#homeLink .lk-brand")).toHaveText("Commons");
  await expect(page.locator("#homeLink .lk-place")).toHaveText("Jubail Island");
  expect(await page.locator("#homeLink .lk-brand").evaluate((n) => getComputedStyle(n).fontSize)).toBe("21px");
});

test("invite: 'Not Now' declines without calling the server", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  hb.rpc.jc_invite_accept_v2 = () => ok({ status: "joined", me: MEMBER });
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await page.locator("#inviteNo").click();
  await expect(page.locator("h1")).toHaveText("Your Home");
  expect(calls.some((c) => c.name === "jc_invite_accept_v2")).toBe(false);
});

test("invite: already in a home → explained", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  hb.rpc.jc_invite_accept_v2 = () => raise("ALREADY_HAS_HOME");
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await page.locator("#cnsHome").check();   // CNS: the required home-location box
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText("You already belong to a home. Leave it first in My Home.");
});

test("who waits for approval is asked only without a home; not readable → the form, no error", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  let gone = false;                                                        // the real server's answer for a function it doesn't have
  hb.rpc.jc_home_waiting = () => (gone ? { status: 404, body: { code: "PGRST202", message: "Could not find the function" } } : raise("SOMETHING_ELSE"));
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  const asked = () => calls.filter((c) => c.name === "jc_home_waiting").length;
  await signIn(page);
  await page.goto("home/");
  await expect(page.locator(".homehead")).toBeVisible();
  expect(asked()).toBe(0);
  hb.st.me = MEMBER_NO_HOME;
  for (gone of [false, true]) {                                            // it fails; the server doesn't have it (yet)
    const before = asked();
    await page.goto("home/");
    await expect(page.locator("#form")).toBeVisible();
    await expect(page.locator("#msg")).toBeEmpty();
    expect(asked()).toBe(before + 1);
  }
});

test("malformed invite tokens are ignored (no server call, normal My Home)", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  for (const bad of ["short", "%3Cscript%3Ealert(1)%3C%2Fscript%3E", "TOKEN_abcdefghijklmnop%26x%3D1"]) {
    await page.goto("home/?invite=" + bad);
    await expect(page.locator(".homehead b")).toHaveText("Villa 12");
  }
  expect(calls.some((c) => c.name === "jc_invite_accept_v2")).toBe(false);
});

test("jcSafeNext rejects every off-site or extra-param form", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const T = "TOKEN_abcdefghijklmnop";
  const r = await page.evaluate((T) => [
    "//evil.com", "https://evil.com/", "../x?invite=" + T + "&y=1", "../?invite=" + T + "#x",
    "../a.b/", "..\\evil", "../%2F%2Fevil", "javascript:alert(1)", "",
  ].map(jcSafeNext), T);
  expect(r.every((x) => x === "../")).toBe(true);
});

test("hostile names are shown as text, never run (esc everywhere)", async ({ page }) => {
  const evil = '<img src=x onerror="window.__pwned=1">';
  const start = JSON.parse(JSON.stringify(MEMBER));
  start.home.members = [{ you: false, name: evil, joined_at: "x" }, { you: true, name: "a***@example.com", joined_at: "y" }];
  start.account.display_name = evil;
  const hb = homeBackend(start);
  await stubBackend(page, { rpc: Object.assign(hb.rpc, { jc_config_get: () => ok(Object.assign({}, CONFIG, {
    villages: [{ key: "ain-al-maha", en: evil, ar: null, status: "delivered", delivery: null, parent: null }] })) }) });
  await signIn(page);
  await page.goto("home/");
  await expect(page.locator(".homehead span")).toHaveText(evil);
  await expect(page.locator(".members li").first()).toContainText("<img");
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(await page.locator("#view img").count()).toBe(0);
});

test("referrer policy: pages that can carry a token never send it to other sites", async ({ page }) => {
  await stubBackend(page);
  for (const p of ["home/", "account/"]) {
    await page.goto(p);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
  }
});

test("language toggle keeps what you typed", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page, /\/commons\/home\/$/);
  await page.locator("#number").fill("42");
  await page.locator("#langBtn").click();
  await expect(page.locator("h1")).toHaveText("منزلك");
  await expect(page.locator("#number")).toHaveValue("42");
});

test("pin: set on the map only — no coordinates box; the spot under the ring is what's saved", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?view=pin");
  await expect(page.locator("#map")).toBeVisible();
  await expect(page.locator("#coords, #coordsGo")).toHaveCount(0);           // Zee 2026-11-12: map only
  await expect(page.locator("body")).not.toContainText("coordinates");
  await page.evaluate(() => map.setView([24.5512, 54.4123], 19));          // the resident pans the map
  const saves = () => calls.filter((c) => c.name === "jc_home_pin_set").length;
  await page.locator("#savePin").click();
  await expect.poll(saves).toBe(1);
  const a = calls.filter((c) => c.name === "jc_home_pin_set").pop().args;
  expect(Math.abs(a.p_lat - 24.5512)).toBeLessThan(0.0002);
  expect(Math.abs(a.p_lng - 54.4123)).toBeLessThan(0.0002);
});

// ---- T5.2 PR 1: the pin is required; the pin screen can return to an event ----

const EV = "11111111-1111-4111-8111-111111111111";
const EV_NEXT = "../events/?id=" + EV + "&tab=mine";

test("a home without a pin always opens on the pin screen (no skip)", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_PIN);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/");
  await expect(page.locator("h1")).toHaveText("Pin Your Home");
  await expect(page.locator("#skipPin, #cancelPin")).toHaveCount(0);
});

test("pin from an event: saving returns to the event's My home tab", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_PIN);
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?view=pin&next=" + encodeURIComponent(EV_NEXT));
  await page.locator("#savePin").click();
  await expect(page).toHaveURL(new RegExp("/commons/events/\\?id=" + EV + "&tab=mine$"));
  expect(calls.some((c) => c.name === "jc_home_pin_set")).toBe(true);
});

test("changing a pin from an event: Cancel goes back to the event", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?view=pin&next=" + encodeURIComponent(EV_NEXT));
  await page.locator("#cancelPin").click();
  await expect(page).toHaveURL(new RegExp("/commons/events/\\?id=" + EV + "&tab=mine$"));
});

test("a hostile next is ignored: saving the pin stays on My Home", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?view=pin&next=" + encodeURIComponent("https://evil.com/"));
  await page.locator("#savePin").click();
  await expect(page.locator(".homehead b")).toHaveText("Villa 12");
  await expect(page).toHaveURL(/\/commons\/home\//);
});

test("jcSafeNext admits exactly the Cats links, a listing, and the ones the organizers' notifications carry (NTF-c, LSI)", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const cat = "../cats/?cat=dddddddd-0000-4000-8000-000000000001";
  const good = ["../cats/?report=1", "../cats/?tab=reports", "../cats/?tab=cats", "../cats/?tab=protocols", "../cats/?tab=log", "../cats/?tab=log&kind=incident", "../cats/?tab=log&kind=problem", cat, "../admin/?open=health", "../admin/?open=households", "../marketplace/?tab=reports", "../marketplace/?listing=dddddddd-0000-4000-8000-000000000001"];
  expect(await page.evaluate((l) => l.map(jcSafeNext), good)).toEqual(good);
  const r = await page.evaluate((cat) => [
    cat + "&x=1", cat + "0", cat.slice(0, -1), "../cats/?tab=log&kind=visit", "../cats/?tab=protocols&kind=incident", "../cats/?tab=protocols&x=1", "../cats/?tab=cats&kind=incident", "../admin/?open=admins", "../admin/?open=health#eventadmin=x", "../admin/?open=households&x=1",
    "../marketplace/?tab=reports&x=1", cat.replace("cats/?cat", "marketplace/?listing") + "&x=1", cat.replace("cats/?cat", "marketplace/?listing") + "0", "../marketplace/?listing=x", "../marketplace/?listing=", "//evil.com/marketplace/?listing=" + cat.slice(-36), "https://evil.com/marketplace/?listing=" + cat.slice(-36), "//evil.com/admin/?open=health", "https://evil.com/../admin/?open=health",
    "../cats/?tab=evil", "../cats/?report=2", "../cats/?tab=reports&x=1", "../cats/?tab=reports#x", "//evil.com/cats/?tab=reports",
  ].map(jcSafeNext), cat);
  expect(r.filter((x) => x !== "../")).toEqual([]);
});

test("jcSafeNext admits exactly an event + known tab", async ({ page }) => {
  await stubBackend(page);
  await page.goto("./");
  const r = await page.evaluate((EV) => [
    "../events/?id=" + EV + "&tab=mine", "../events/?id=" + EV + "&tab=list",
    "../events/?id=" + EV + "&tab=evil", "../events/?id=" + EV, "../events/?id=" + EV + "&tab=mine&x=1",
    "../events/?id=not-a-uuid&tab=mine", "../events/?id=ABCDEF01-1111-4111-8111-111111111111&tab=mine",
    "//evil.com/events/?id=" + EV + "&tab=mine", "../home/?id=" + EV + "&tab=mine",
  ].map(jcSafeNext), EV);
  expect(r.slice(0, 2)).toEqual(["../events/?id=" + EV + "&tab=mine", "../events/?id=" + EV + "&tab=list"]);
  expect(r.slice(2).every((x) => x === "../")).toBe(true);
});

// SN-2 (contract docs/plans/SN-2b-contract.md rows 4 + 5c): the name is required in My Home too; the server's refusals
// are said in words; the copy (label, help, Help sheet) says required, EN + AR.
test("SN-2 name errors in My Home: empty, reserved, too long — in words; copy says required (EN + AR)", async ({ page }) => {
  const hb = homeBackend(MEMBER);
  const set = hb.rpc.jc_display_name_set;
  hb.rpc.jc_display_name_set = (a) => (a.p_name === "Admin" ? raise("RESERVED_NAME") : a.p_name === "Removed" ? raise("NOT_MEMBER")
    : a.p_name === "LongLongName" ? raise("BAD_NAME") : set(a));
  const { calls } = await stubBackend(page, { rpc: hb.rpc });
  await signIn(page);
  await page.goto("home/?tab=account");
  await expect(page.locator("label:has(#dname)")).toHaveText("Your name");
  await expect(page.locator("#dname")).toHaveAttribute("required", "");
  await expect(page.locator(".panel:has(#dname) .help")).toHaveText("Required, so your household and the organizers know who you are. Your household, the community's organizers and the people in a programme you join (for example Cats feeders) see it. Never shown on bookings.");
  await page.locator("#dname").fill("   ");
  await page.locator("#saveName").click();
  await expect(page.locator("#msg")).toHaveText("Please enter your name.");
  expect(calls.some((c) => c.name === "jc_display_name_set")).toBe(false);
  await page.locator("#dname").fill("Admin");
  await page.locator("#saveName").click();
  await expect(page.locator("#msg")).toHaveText("That name is reserved — please use your own name.");
  await page.locator("#dname").fill("LongLongName");
  await page.locator("#saveName").click();
  await expect(page.locator("#msg")).toHaveText("Names can be up to 40 characters.");
  const removed = async (text) => {                                        // RMV row 12: removed by an admin while this page was open
    await page.locator("#dname").fill("Removed");
    await page.locator("#saveName").click();
    await expect(page.locator("#msg")).toHaveText(text);
  };
  await removed("You're not a member of this community any more. Open Commons again to join.");
  await page.locator("#langBtn").click();
  await removed("لم تعد عضوًا في هذا المجتمع. افتح كومنز من جديد للانضمام.");
  await expect(page.locator("label:has(#dname)")).toHaveText("اسمك");
  await expect(page.locator(".panel:has(#dname) .help")).toContainText("مطلوب، ليعرف أهل منزلك والمنظّمون من أنت");
});

const HLF_ALL_ON = Object.assign({}, CONFIG, { modules: Object.fromEntries(["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"].map((m) => [m, { enabled: true }])) });
// ── HLF (docs/plans/HLF-contract.md rows 1, 5, 7): the ? on claiming and pinning the home ──
test("HLF: the ? on Claim Your Home and on Pin Your Home lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  const hb = homeBackend(MEMBER_NO_HOME);
  await stubBackend(page, { rpc: Object.assign({}, hb.rpc, { jc_config_get: () => ok(HLF_ALL_ON) }) });
  await signIn(page, /\/commons\/home\/$/);
  await helpLands(page, async (p) => { await p.goto("home/"); await expect(p.locator("#number")).toBeVisible(); }, "getting-started/#claim-home");
  hb.st.me = JSON.parse(JSON.stringify(MEMBER_NO_PIN));
  await helpLands(page, async (p) => { await p.goto("home/"); await expect(p.locator("#savePin")).toBeVisible(); }, "getting-started/#pin-home");
});

test("HLF: Help opens in a new tab, typed input not lost: claim home", async ({ page }) => {
  const hb = homeBackend(MEMBER_NO_HOME);
  await stubBackend(page, { rpc: Object.assign({}, hb.rpc, { jc_config_get: () => ok(HLF_ALL_ON) }) });
  await signIn(page, /\/commons\/home\/$/);
  await page.locator("#number").fill("12");
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator("#jcHelpBtn").click()]);
  await tab.waitForLoadState();
  expect(tab.url()).toMatch(/\/help\/getting-started\/#claim-home$/);
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("rel", "noopener");
  await expect(page.locator("#number")).toHaveValue("12");
  await tab.close();
});

// ---------- LGT-d (docs/plans/LGT-d-contract.md): Light · Dark · Match Phone. The suite's phone is set to dark ----------
const THEME = { en: ["Light or Dark", ["Light", "Dark", "Match Phone"]], ar: ["فاتح أو داكن", ["فاتح", "داكن", "حسب الهاتف"]] };
const picks = (page) => page.locator("#themeSec [data-pick]");
const picked = (page) => page.locator('#themeSec [data-pick][aria-pressed="true"]');
const member = async (page, path) => { await stubBackend(page, { rpc: homeBackend(MEMBER).rpc }); await signIn(page); await page.goto(path); };

for (const lang of ["en", "ar"]) test(`the App tab's Light or Dark row: three choices, Match Phone to start with, a tap changes the page at once (${lang})`, async ({ page }) => {
  await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
  await member(page, "home/?tab=app");
  await expect(page.locator("#appTheme b")).toHaveText(THEME[lang][0]);
  await page.locator("#appTheme").click();
  await expect(page.locator("h1")).toHaveText(THEME[lang][0]);
  await expect(picks(page)).toHaveText(THEME[lang][1]);
  await expect(picked(page)).toHaveAttribute("data-pick", "phone");
  expect(await looks(page)).toEqual(DARK);
  await page.locator('[data-pick="light"]').click();
  await expect(picked(page)).toHaveAttribute("data-pick", "light");
  expect(await looks(page)).toEqual(LIGHT);
  await page.locator('[data-pick="dark"]').click();
  await expect(picked(page)).toHaveAttribute("data-pick", "dark");
  expect(await looks(page)).toEqual(DARK);
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#appTheme")).toBeFocused();
});

test("Light, once tapped, is still there after signing out and closing Commons", async ({ page, context }) => {
  await member(page, "home/?tab=app#theme");
  await page.locator('[data-pick="light"]').click();
  await page.goto("home/?tab=account");
  await page.locator("#signOut").click();
  await expect(page.locator("#picker")).toBeVisible();
  expect(await looks(page)).toEqual(LIGHT);
  const again = await context.newPage();
  await page.close();
  await stubBackend(again);
  await again.goto("");
  await expect(again.locator("#picker")).toBeVisible();
  expect(await looks(again)).toEqual(LIGHT);
});

test("Match Phone follows the phone, also when it switches with the page open; Dark doesn't", async ({ page }) => {
  await member(page, "home/?tab=app#theme");
  await expect(picked(page)).toHaveAttribute("data-pick", "phone");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => looks(page)).toEqual(LIGHT);
  await page.locator('[data-pick="dark"]').click();
  expect(await looks(page)).toEqual(DARK);
  await page.locator('[data-pick="phone"]').click();
  expect(await looks(page)).toEqual(LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => looks(page)).toEqual(DARK);
});

test("a choice that can't be kept, or a kept one that is nonsense: Commons follows the phone and the setting still works", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await keepPick(page, "purple");
  await member(page, "home/?tab=app#theme");
  await expect(picked(page)).toHaveAttribute("data-pick", "phone");
  expect(await looks(page)).toEqual(LIGHT);
  // from here this device refuses to read or keep the choice
  await page.addInitScript(() => { for (const k of ["getItem", "setItem", "removeItem"]) { const was = Storage.prototype[k];
    Storage.prototype[k] = function (n, ...a) { if (n === "jc_theme") throw new Error("blocked"); return was.call(this, n, ...a); }; } });
  await page.reload();
  await expect(picked(page)).toHaveAttribute("data-pick", "phone");
  expect(await looks(page)).toEqual(LIGHT);
  await page.locator('[data-pick="dark"]').click();
  await expect(picked(page)).toHaveAttribute("data-pick", "dark");
  expect(await looks(page)).toEqual(DARK);
  await page.reload();
  await expect(picked(page)).toHaveAttribute("data-pick", "phone");
  expect(await looks(page)).toEqual(LIGHT);
});
