// HLF (docs/plans/HLF-contract.md): the "?" goes straight to its Help section (no pop-up), the footer Help link follows
// the screen, Help opens in its own tab (the app screen stays put), and My Home's install steps are bullets.
// Every module on (pre-launch rule); module off is its own test. The search × is in hlf-x.js + each module's spec.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME, MEMBER_NO_PIN } = require("./stub");
const { eventsBackend, adminBackend, courtsBackend, petsBackend, communityBackend, signIn, LIVE_ID, COURT_ID } = require("./backends");
const { marketBackend, mkId, mkIso, MK_V40, MK_MY_HOME } = require("./market-backend");
const { helpLands, searchX, oneQ, screenHelp } = require("./hlf-x");
const { ROOT, loadStrings } = require("./strings-load");
const { checkSteps, shot: stepShot } = require("./install-steps");
const { looks, LIGHT, DARK } = require("./theme-pick");

const MODS = ["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"];
const allOn = (cfg) => Object.assign({ tz: "Asia/Dubai" }, cfg || CONFIG, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: true }])) });
const ALL_ON = allOn(CONFIG);
// a module backend with every module switched on (its own config otherwise kept: labels, tz, map)
function on(rpc) {
  const base = rpc.jc_config_get;
  return Object.assign({}, rpc, {
    jc_config_get: async (a, c) => {
      if (!base) return ok(ALL_ON);
      const r = await base(a, c);
      return r.status === 200 ? ok(allOn(r.body)) : r;
    },
  });
}
const re = (s) => new RegExp("/help/" + s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "$");

// ---------- row 1 (+ row 5: the footer matches the ? on each) ----------
// TRIM (2026-12-22): the full tap → new tab → section check is kept for Events (a list and a section anchor), the lock
// screen and the signed-out home. Every other screen's ? target is the sweep "every app screen has the ?"; that each target exists is "every map entry reaches a real page and section";
// the tap itself is shared code (nav.js jcHelp + api.js's one click listener), proved by the new-tab tests (row 6/7).
test("HLF: the ? on the Events list and on an event lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("events/"); await expect(p.locator("h1")).toBeVisible(); }, "events/");
  await helpLands(page, async (p) => { await p.goto("events/?id=" + LIVE_ID); await expect(p.locator("#jcBackBtn")).toBeVisible(); }, "events/#map");
});

test("HLF: the ? on the Organizer Tools lock screen lands on its Help section (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(adminBackend().rpc) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("admin/"); await expect(p.locator("#code")).toBeVisible(); }, "organizers/#get-access");
});

// ---------- row 2: the map itself ----------
test("HLF: every map entry reaches a real page and section (EN + AR)", async ({ page, request }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("events/");
  const map = await page.evaluate(() => JC_HELP_PAGE);
  expect(Object.keys(map).sort()).toEqual(["admin", "borrow", "claim", "community", "court", "courts", "event", "events", "home", "hub",
    "homeapp", "join", "marketplace", "mkmine", "mkpost", "pet", "petedit", "pets", "pin", "reset", "signin", "start", "cats",
    "adminlock", "catreport", "catvol", "catcoord", "cminfo", "loop", "catpub", "mkgroup", "terms", "account", "invite",
    "orgevents", "orgnew", "orgsignups", "orgcommunity", "orgadmins", "orghomes", "orgcodes", "orgbanner", "orghealth", "orgnames", "orgmodules",
    "orginfo", "orgplaces", "orgrequests", "orgfeedback", "orglog"].sort());
  for (const [key, target] of Object.entries(map)) {
    const url = await page.evaluate((k) => jcHelpUrl(k), key);
    expect(url, key).toMatch(re(target));
    const u = new URL(url);
    expect((await request.get(u.origin + u.pathname)).status(), key).toBe(200);
  }
  for (const lang of ["en", "ar"]) {
    for (const [key, target] of Object.entries(map)) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("help/" + target);
      const id = target.includes("#") ? "#" + target.split("#")[1] : "h1";
      await expect(page.locator("article.legal " + id), lang + " " + key).toBeVisible();
    }
  }
});

// every Organizer Tools screen and tab opens its own section; the rest (no section of their own) are named here, so a new screen must choose
test("HLF: each Organizer Tools screen's ? opens its own section", async ({ page }) => {
  await stubBackend(page, { rpc: adminBackend().rpc });
  await signIn(page);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();
  const seen = await page.evaluate(() => {
    const at = (n) => JC_HELP_PAGE[admHelpKey(n)];
    const out = Object.fromEntries(Object.keys(VIEWS).filter((n) => n !== "home").map((n) => [n, at(n)]));
    ADM_TABS.forEach((t) => { admTab = t.key; out["tab:" + t.key] = at("home"); });
    return out;
  });
  expect(Object.keys(seen).filter((n) => seen[n] === "organizers/").sort()).toEqual(["court", "courtday", "petadmin", "petsgroup", "tab:courts", "tab:pets"]);
  expect(seen).toMatchObject({ lock: "organizers/#get-access", signups: "organizers/events/#sign-ups", households: "organizers/community/#households",
    codes: "organizers/community/#codes", places: "organizers/community/#places", "tab:events": "organizers/events/", "tab:banner": "organizers/community/#announcement" });
});

test("HLF: an admin without the Events tab gets the ? of the tab they land on", async ({ page }) => {
  await stubBackend(page, { rpc: adminBackend({ scopes: ["bookings"] }).rpc });
  await signIn(page);
  await page.goto("admin/");                                                  // no ?tab: the default, Events, isn't theirs
  await expect(page.locator("#atab-courts")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/organizers\/$/);
  await page.locator("#atab-community").click();
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/organizers\/community\/$/);
});

// ---------- row 4: no pop-up, no pop-up strings ----------
test("HLF: no help pop-up and none of its strings remain", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  expect(await page.evaluate(() => [typeof jcHelpOpen, typeof jcHelpClose])).toEqual(["undefined", "undefined"]);
  await expect(page.locator("#jcHelpBtn")).not.toHaveAttribute("aria-haspopup", /./);
  const left = await page.evaluate(() => ["en", "ar"].flatMap((l) => Object.keys(JC_STRINGS[l]).filter((k) => /^help_[a-z]+_(\d+|title)$/.test(k) || k === "hlp_more")));
  expect(left).toEqual([]);
  // the source files too (a pack a page doesn't load still counts)
  const files = [path.join(ROOT, "assets", "strings.js")].concat(fs.readdirSync(path.join(ROOT, "assets", "strings")).map((f) => path.join(ROOT, "assets", "strings", f)));
  for (const f of files) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/\bhelp_[a-z]+_(\d+|title)\s*:|\bhlp_more\b/);
});

// ---------- row 1 (+ 5): the signed-out Commons home (the Marketplace and pet screens: the sweep below) ----------
const MK_TIME = Date.parse("2026-12-14T06:30:00Z");
// Buy & Sell and Borrow both on, a listing in each and one of mine
const mkBackend = () => marketBackend({ borrow: true, listings: [
  { id: mkId(1), kind: "sale", category: "furniture_home", title: "Oak dining table", price: 450, village: "seef-al-jubail",
    created_at: mkIso(3), home: MK_V40, contact: "+971501234567" },
  { id: mkId(3), kind: "sale", category: "electronics", title: "Old TV", price: 300, village: "ain-al-maha",
    created_at: mkIso(1), home: MK_MY_HOME, contact: "+971551112222", mine: true },
  { id: mkId(11), kind: "borrow", category: "tools_garden", title: "Hedge trimmer", price: null, village: "seef-al-jubail",
    created_at: mkIso(2), home: MK_V40, contact: "+971501234567" },
] });
async function market(page) {
  await page.clock.install({ time: MK_TIME });
  await stubBackend(page, { rpc: on(Object.assign({}, petsBackend().rpc, mkBackend().rpc)) });
  await signIn(page);
}
const mkList = async (p, t) => {
  await p.goto("marketplace/" + (t ? "?tab=" + t : ""));
  await expect(p.locator(t === "mine" ? "#view" : "#mkList")).toBeVisible();
  if (t) await expect(p.locator("#mktab-" + t)).toHaveAttribute("aria-selected", "true");
};

test("HLF: the ? on the signed-out Commons home lands on its Help page (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await helpLands(page, async (p) => { await p.goto(""); await expect(p.locator("#picker")).toBeVisible(); }, "getting-started/");
});

// ---------- row 1b (+ 5): one ? on every app screen, before the language button; none on Help, legal, module-off ----------
// HCR row 6: every screen of its contract's "Screen → Help section" table is a step here or in the account sweep below, in
// each language. A test per language and group of screens, so a slow or broken screen never costs another group its check.
const inLang = (page, lang) => page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
for (const lang of ["en", "ar"]) {
  // every module on, signed in. as: { me, invite }: a member at another stage (no home, no pin), an invite's answer
  const sweep = async (page, as = {}) => {
    await inLang(page, lang);
    await page.clock.install({ time: MK_TIME });
    const base = Object.assign({}, eventsBackend().rpc, courtsBackend().rpc, petsBackend().rpc,
      communityBackend().rpc, mkBackend().rpc, adminBackend().rpc);
    await stubBackend(page, { rpc: on(Object.assign({}, base, {
      jc_me_get: (a, c) => (as.me && c.signedIn ? ok(as.me) : base.jc_me_get ? base.jc_me_get(a, c) : c.signedIn ? ok(MEMBER) : raise("NOT_SIGNED_IN")),
      jc_invite_accept_v2: () => as.invite(),
      jc_home_pin_set: () => { as.me = MEMBER; return ok(MEMBER); },
      jc_push_status: () => ok({ public_key: as.me === MEMBER_NO_PIN ? "BPkTestKey" : null, this_device: false, devices: 0, kinds: [] }),   // a key: Stay in the Loop shows
    })) });
    await signIn(page);
    return (what, target, go) => screenHelp(page, what, target, lang, go);
  };

  test(`HLF: every app screen has the ? (${lang}): Commons home, Events, My Home, Organizer Tools`, async ({ page }) => {
    const at = await sweep(page);
    const picked = (id) => expect(page.locator("#" + id)).toHaveAttribute("aria-selected", "true");
    await at("Commons home", "home/#commons-home", async () => { await page.goto(""); await expect(page.locator("#hub")).toBeVisible(); });
    await at("Events list", "events/", async () => { await page.goto("events/"); await expect(page.locator(`#view a[href*="${LIVE_ID}"]`).first()).toBeVisible(); });
    await at("an event: Map", "events/#map", async () => { await page.locator(`#view a[href*="${LIVE_ID}"]`).first().click(); await picked("tab-map"); });
    await at("back on Events", "events/", async () => { await page.locator("#jcBackBtn").click(); await expect(page.locator("#jcBackBtn")).toHaveCount(0); });
    const tab = (id) => async () => { await page.goto("events/?id=" + LIVE_ID + "&tab=" + id); await picked("tab-" + id); };
    await at("an event: List", "events/#map", tab("list"));
    await at("an event: Sign Up", "events/#map", tab("mine"));
    await at("My Home: Household", "home/#my-home", async () => { await page.goto("home/"); await picked("mh-household"); });
    await at("My Home: Account", "home/#my-home", async () => { await page.goto("home/?tab=account"); await picked("mh-account"); await expect(page.locator("#dname")).toBeVisible(); });
    await at("My Home: App", "home/#app", async () => { await page.goto("home/?tab=app"); await picked("mh-app"); await expect(page.locator("#appRows")).toBeVisible(); });
    for (const [row, shown] of [["#appPush", "#pushSec"], ["#appBar", "#install"], ["#appFb", "#fbForm"]]) {
      await at("My Home: App, " + row, "home/#app", async () => { await page.goto("home/"); await page.locator("#mh-app").click(); await page.locator(row).click(); await expect(page.locator(shown)).toBeVisible(); });
    }
    await at("Fix House Details", "getting-started/#claim-home", async () => { await page.goto("home/"); await page.locator("#toEdit").click(); await expect(page.locator("#number")).toBeVisible(); });
    await at("Organizer Tools: locked", "organizers/#get-access", async () => { await page.goto("admin/"); await expect(page.locator("#code")).toBeVisible(); });
    await at("Organizer Tools: unlocked", "organizers/events/", async () => {
      await page.locator("#code").fill("COMMUNITY-1"); await page.locator("#go").click();
      await expect(page.locator("#code")).toHaveCount(0); await expect(page.locator("#newEv")).toBeVisible();
    });
    await at("Account: already signed in", "getting-started/#sign-in", async () => { await page.goto("account/"); await expect(page.locator("#signOut")).toBeVisible(); });
  });

  test(`HLF: every app screen has the ? (${lang}): Bookings, Pets, The Community, Marketplace`, async ({ page }) => {
    const at = await sweep(page);
    await at("Bookings list", "bookings/", async () => { await page.goto("bookings/"); await expect(page.locator(`[data-open="${COURT_ID}"]`)).toBeVisible(); });
    await at("a place", "bookings/#book", async () => { await page.locator(`[data-open="${COURT_ID}"]`).click(); await expect(page.locator("#bkEarly, #bkSlots").first()).toBeVisible();   /* late in the evening every slot is folded */ });
    await at("Pets list", "pets/", async () => { await page.goto("pets/"); await expect(page.locator("#ptList [data-open]").first()).toBeVisible(); });
    await at("a pet", "pets/#report-seeing", async () => { await page.locator("#ptList [data-open]").first().click(); await expect(page.locator("#ptFacts")).toBeVisible(); });
    await at("adding a pet", "pets/#add-pet", async () => { await page.goto("pets/?tab=mine"); await page.locator("#ptAdd").click(); await expect(page.locator("#ptName")).toBeVisible(); });
    await at("editing a pet", "pets/#add-pet", async () => {
      await page.goto("pets/?tab=mine"); await page.locator("#ptMine [data-pet]").first().click();
      await page.locator("#ptEdit").click(); await expect(page.locator("#ptName")).toBeVisible();
    });
    await at("The Community", "community/", async () => { await page.goto("community/"); await expect(page.locator("#cmTab_homes")).toBeVisible(); });
    await at("a Community info page", "community/#info", async () => {
      await page.locator("#cmTab_info").click(); await page.locator("#cmInfo .setrow[data-page]").first().click(); await expect(page.locator("#jcBackBtn")).toBeVisible();
    });
    const byTab = (t) => async () => { await page.locator("#mktab-" + t).click(); await expect(page.locator("#mktab-" + t)).toHaveAttribute("aria-selected", "true"); };
    await at("Marketplace", "marketplace/#buy-sell", () => mkList(page));
    await at("a sale listing", "marketplace/#buy-sell", async () => { await page.locator("#mkList [data-open]").first().click(); await expect(page).toHaveURL(/listing=/); });
    await at("Borrow", "marketplace/#borrow", () => mkList(page, "borrow"));
    await at("My Listings", "marketplace/#my-listings", () => mkList(page, "mine"));
    await at("Buy & Sell, by its tab", "marketplace/#buy-sell", byTab("sell"));   // a tab redraws in place
    await at("Borrow, by its tab", "marketplace/#borrow", byTab("borrow"));
    await at("a borrow listing", "marketplace/#borrow", async () => { await page.locator("#mkList [data-open]").first().click(); await expect(page).toHaveURL(/listing=/); });
    await at("a new listing", "marketplace/#post-listing", async () => { await mkList(page); await page.locator("#mkPost").click(); await expect(page.locator("#mkTitle")).toBeVisible(); });
  });

  test(`HLF: every app screen has the ? (${lang}): claim, household invite, pin, Stay in the Loop`, async ({ page }) => {
    const as = {}, at = await sweep(page, as);
    as.me = MEMBER_NO_HOME;
    await at("Claim Your Home", "getting-started/#claim-home", async () => { await page.goto("home/"); await expect(page.locator("#number")).toBeVisible(); });
    const toInvite = async () => { await page.goto("home/?invite=TOKEN_abcdefghijklmnop"); await expect(page.locator("#inviteYes")).toBeVisible(); };
    const answer = async (r, says) => {
      as.invite = r; await toInvite();
      await page.locator("#cnsHome").check(); await page.locator("#inviteYes").click();
      await expect(page.locator("#inviteYes")).toHaveCount(0); await expect(page.locator("#msg")).toHaveClass(says);
    };
    await at("Household Invite", "home/#household", toInvite);
    await at("invite result: waiting for approval", "home/#household", () => answer(() => ok({ status: "pending_approval" }), /ok/));
    await at("invite result: an error", "home/#household", () => answer(() => raise("BAD_INVITE"), /err/));
    as.me = MEMBER_NO_PIN;
    await at("Pin Your Home", "getting-started/#pin-home", async () => { await page.goto("home/"); await expect(page.locator("#savePin")).toBeVisible(); });
    await at("Stay in the Loop", "notifications/#turn-on", async () => { await page.locator("#savePin").click(); await expect(page.locator("#loop")).toBeVisible(); });
  });

  // as.me: a member who owes a name, new terms, or belongs elsewhere
  const account = async (page, as = {}) => {
    await inLang(page, lang);
    await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON), jc_me_get: (a, c) => (c.signedIn ? ok(as.me || MEMBER) : raise("NOT_SIGNED_IN")) } });
    return (what, target, go) => screenHelp(page, what, target, lang, go);
  };

  test(`HLF: every account step has the ? (${lang}): signed out`, async ({ page }) => {
    const at = await account(page);
    await at("Commons, signed out", "getting-started/", async () => { await page.goto(""); await expect(page.locator("#picker")).toBeVisible(); });
    await at("Sign In", "getting-started/#sign-in", async () => { await page.goto("account/"); await expect(page.locator("#toForgot")).toBeVisible(); });
    await at("Forgot password", "getting-started/#forgot-password", async () => {
      await page.locator("#toForgot").click(); await expect(page.locator("#password")).toHaveCount(0); await expect(page.locator("#email")).toBeVisible();
    });
    await at("Join: community code", "getting-started/#code", async () => { await page.goto("account/?view=join"); await expect(page.locator("#code")).toBeVisible(); });
    await at("Join: Create Your Account", "getting-started/#account", async () => { await page.locator("#code").fill("ANY"); await page.locator("#go").click(); await expect(page.locator("#dname")).toBeVisible(); });
  });

  test(`HLF: every account step has the ? (${lang}): steps a member is sent back to`, async ({ page }) => {
    const as = {}, at = await account(page, as);
    await signIn(page);
    await at("Your Name", "getting-started/#account", async () => {
      as.me = Object.assign({}, MEMBER, { account: Object.assign({}, MEMBER.account, { name_needed: true }) });
      await page.goto("account/"); await expect(page.locator("#dname")).toBeVisible();
    });
    await at("Already in Another Community", "getting-started/#account", async () => {
      as.me = Object.assign({}, MEMBER, { community: "e2e" });
      await page.goto("account/?community=jubail&view=join"); await expect(page.locator("#elsewhereMsg")).toBeVisible();
    });
    await at("the terms changed", "getting-started/#terms-change", async () => {
      as.me = Object.assign({}, MEMBER, { consent: { needed: true, version: "2027-01-01", upcoming: null } });
      await page.goto("account/?view=consent"); await expect(page.locator("#rcnNew")).toBeVisible();
    });
  });

  test(`HLF: every account step has the ? (${lang}): a new password from a reset link`, async ({ page }) => {
    const at = await account(page);
    await page.goto("account/"); await page.locator("#toForgot").click();
    await expect(page.locator("#password")).toHaveCount(0);
    await page.locator("#email").fill("a@example.com"); await page.locator("#go").click();
    await expect(page.locator("#msg")).toHaveClass(/ok/);
    await at("new password", "getting-started/#forgot-password", async () => {
      await page.goto("account/?code=reset-code-1"); await expect(page.locator("#password")).toBeVisible(); await expect(page.locator("#email")).toHaveCount(0);
    });
  });
}

const OFF_NAMES = ["ev_title", "module_bookings", "module_pets", "module_cats", "module_community", "module_marketplace", "module_borrow"];
const OFF_WORDS = { en: { line: "This section isn't open in your community right now.", back: "Back to Commons" }, ar: { line: "هذا القسم غير متاح حالياً في مجتمعك.", back: "العودة إلى كومنز" } };
test("HLF: no ? on Help, legal and module-off screens", async ({ page }) => {
  const off = Object.assign({}, ALL_ON, { modules: Object.fromEntries(MODS.map((m) => [m, { enabled: false }])) });
  const mb = marketBackend({ enabled: false });
  await stubBackend(page, { rpc: Object.assign({}, petsBackend().rpc, courtsBackend().rpc, communityBackend({ config: off }).rpc, mb.rpc,
    { jc_config_get: () => ok(off) }), intro: true });
  await signIn(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    for (const url of ["help/", "help/getting-started/", "help/marketplace/", "legal/privacy/", "legal/terms/", "email/"]) {
      await page.goto(url);
      await expect(page.locator("#langBtn")).toBeVisible();
      await expect(page.locator("#jcHelpBtn"), url).toHaveCount(0);
      await expect(page.locator("#ftHelp"), url).toHaveAttribute("href", re(""));
    }
    // RB3-j: every section, and an old link to one thing in it, lands on the same screen
    const id = "/?X=11111111-aaaa-4aaa-8aaa-000000000001", w = Object.assign({ names: OFF_NAMES.map((k) => loadStrings()[lang][k]) }, OFF_WORDS[lang]);
    for (const [url, offSel, name] of [["events/", "#evOff", 0], ["bookings/", "#bkOff", 1], ["bookings" + id.replace("X", "court"), "#bkOff", 1],
      ["pets/", "#ptOff", 2], ["pets" + id.replace("X", "pet"), "#ptOff", 2], ["cats/", "#caOff", 3], ["cats" + id.replace("X", "cat"), "#caOff", 3], ["community/", "#cmOff", 4],
      ["marketplace/", "#mkOff", 5], ["marketplace" + id.replace("X", "listing"), "#mkOff", 5], ["marketplace/?tab=borrow", "#mkOff", 6]]) {
      await page.goto(url);
      await expect(page.locator(offSel), url).toHaveText(w.line);           // the module's off screen
      await expect(page.locator("#view h1"), url).toHaveText(w.names[name]);
      await expect(page, url).toHaveTitle(new RegExp("^" + w.names[name] + " — "));
      await expect(page.locator(".jcplace .placeico svg"), url).toHaveCount(1);
      await expect(page.locator("#offHome"), url).toHaveText(w.back);
      await expect(page.locator("#offHome"), url).toHaveAttribute("href", "../");
      await expect(page.locator(".jcplace .setrow, .placeopen, #jcBackBtn, #msg"), url + ": nothing else is open").toHaveCount(0);
      await expect(page.locator(".intro"), url + " off: no intro (FRM-c)").toHaveCount(0);
      expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("jc_intro_")))).toEqual([]);
      await expect(page.locator("#jcHelpBtn"), url + " off").toHaveCount(0);
      await expect(page.locator("#ftHelp"), url + " off").toHaveAttribute("href", re(""));
    }
  }
});

// ---------- row 6: Help opens in its own tab (Zeeshan 2026-12-21: "The help button and footer link should open in a
// different window/tab"; replaces 2026-12-19's same-tab-unless-typed) ----------
test("HLF: the ? and footer Help open Help in a new tab; the app screen stays as it was", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await opensNewTab(page, "#jcHelpBtn", "events/", calls);
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await opensNewTab(page, "#ftHelp", "events/", calls);
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
});

// ---------- row 7: typed input → new tab (Help always opens a new tab now; these keep the 'nothing lost' check) ----------
// calls (the stub's record), when given: the new tab's own config read must land in it. The tab has no stub of its
// own, so this is the check that it is answered by the page's stub and never the real project (stub.js, tripwire.js).
async function opensNewTab(page, link, target, calls) {
  const before = calls ? calls.length : 0;
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator(link).click()]);
  await tab.waitForLoadState();
  if (calls) await expect.poll(() => calls.slice(before).map((c) => c.name), "the Help tab's config read reached the stub").toContain("jc_config_get");
  expect(tab.url()).toMatch(re(target));
  await expect(page.locator(link)).toHaveAttribute("target", "_blank");
  await expect(page.locator(link)).toHaveAttribute("rel", "noopener");
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await tab.close();
}

test("HLF: Help opens in a new tab, typed input not lost: Join (? and footer)", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ANY");
  await page.locator("#go").click();
  await expect(page.locator("#dname")).toBeVisible();
  await page.locator("#dname").fill("Sara");
  const target = "getting-started/#account";
  await opensNewTab(page, "#jcHelpBtn", target);
  await expect(page.locator("#dname")).toHaveValue("Sara");
  await opensNewTab(page, "#ftHelp", target);
  await expect(page.locator("#dname")).toHaveValue("Sara");
});

test("HLF: Help opens in a new tab, typed input not lost: new listing (after a redraw too) and a new event", async ({ page }) => {
  const mb = marketBackend();
  await page.clock.install({ time: Date.parse("2026-12-14T06:30:00Z") });
  await stubBackend(page, { rpc: on(Object.assign({}, mb.rpc, adminBackend({ scopes: ["events"] }).rpc)) });
  await signIn(page);
  await page.goto("marketplace/");
  await page.locator("#mkPost").click();
  await page.locator("#mkTitle").fill("Garden chairs");
  await opensNewTab(page, "#jcHelpBtn", "marketplace/#post-listing");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await page.locator("#langBtn").click();                                   // the language switch redraws the form
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await opensNewTab(page, "#jcHelpBtn", "marketplace/#post-listing");
  // rule 2 at node level (this form keeps its defaults on a redraw; some id-less / data-form forms don't): a typed field
  // whose text has become its default still counts as typed
  await page.locator("#mkTitle").evaluate((i) => { i.defaultValue = i.value; });
  await opensNewTab(page, "#jcHelpBtn", "marketplace/#post-listing");
  await expect(page.locator("#mkTitle")).toHaveValue("Garden chairs");
  await page.locator("#langBtn").click();
  await page.goto("admin/");
  await page.locator("#newEv").click();
  await page.locator('[data-tpl="blank"]').click();
  await page.locator("#title_en").fill("Beach Clean");
  await opensNewTab(page, "#jcHelpBtn", "organizers/events/#new-event");
  await expect(page.locator("#title_en")).toHaveValue("Beach Clean");
});

test("HLF: Help opens in a new tab, typed input in an id-less form (data-form) not lost after a redraw", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await page.evaluate(() => {                               // the shape of Cats' area forms: no id, a data-form name
    const f = document.createElement("form");
    f.setAttribute("data-form", "area-1");
    f.innerHTML = '<input type="text" id="hlfIdless">';
    document.querySelector("main").appendChild(f);         // outside #view: the list's own redraw must not take it away
  });
  await page.locator("#hlfIdless").fill("North gate");
  await page.locator("#hlfIdless").evaluate((i) => { i.defaultValue = i.value; });
  await opensNewTab(page, "#jcHelpBtn", "events/");
  await expect(page.locator("#hlfIdless")).toHaveValue("North gate");
});

// iPhone app saved to the Home Screen: Help goes to Safari (x-safari-https://, Zeeshan 2026-12-21, Activity Playbook method)
for (const [os, safari] of [["17_2", true], ["16_6", false]]) {
  test(`HLF: iPhone Home Screen app on iOS ${os.replace("_", ".")} → Help ${safari ? "opens in Safari (x-safari-https)" : "opens in a new tab"}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL,
      userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148` });
    await ctx.addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); });
    const page = await ctx.newPage();
    await stubBackend(page, { rpc: on(eventsBackend().rpc) });
    await signIn(page);
    await page.goto("events/");
    await page.evaluate(() => { window.jcOpenInSafari = (u) => { window.__safari = u; }; });
    let tabs = 0;
    ctx.on("page", () => tabs++);
    for (const link of ["#jcHelpBtn", "#ftHelp"]) {
      await page.evaluate(() => { window.__safari = null; });
      await page.locator(link).click();
      const href = await page.locator(link).getAttribute("href");
      if (safari) {
        await expect.poll(() => page.evaluate(() => window.__safari)).toBe("x-safari-" + href + "?app=dark.en.jubail");   // SMF
        expect(href).toMatch(/^https?:\/\/.*\/help\/events\/$/);
      } else await expect.poll(() => tabs).toBeGreaterThan(0);
      await expect(page).toHaveURL(/\/commons\/events\/$/);           // the app screen stays as it was
    }
    if (safari) expect(tabs, "no second copy in the app").toBe(0);
    await ctx.close();
  });
}
// SMF rows 15 to 17: Safari has its own storage, so the app hands over its look, language and community, for that tab only.
// app / safari = { look, lang, community } kept on each side; phone = what the device is set to
async function handOver(browser, app, phone, screen = "events/?id=" + LIVE_ID) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL, colorScheme: phone,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148" });
  await ctx.addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); });
  const page = await ctx.newPage();
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.evaluate(stored, app);
  await page.goto(screen);
  await page.evaluate(() => { window.jcOpenInSafari = (u) => { window.__safari = u; }; });
  await page.locator("#jcHelpBtn").click();
  await expect.poll(() => page.evaluate(() => window.__safari)).toMatch(/^x-safari-http/);
  const address = (await page.evaluate(() => window.__safari)).replace(/^x-safari-/, "");
  await ctx.close();
  return address;
}
const stored = (s) => { [["jc_theme", s.look], ["jc_lang", s.lang], ["jc_community", s.community]].forEach(([k, v]) => { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }); };
const keeps = (page) => page.evaluate(() => ({ look: localStorage.getItem("jc_theme"), lang: localStorage.getItem("jc_lang"), community: localStorage.getItem("jc_community") }));
// a Safari of its own: what it kept from before, and every look and language a page had from its first paint on
async function safari(browser, kept, phone, rpc = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL, colorScheme: phone });
  await ctx.addInitScript(() => {
    window.looksSeen = [];
    const see = () => { if (document.body) { const l = document.documentElement.getAttribute("data-theme") || "dark"; if (window.looksSeen.at(-1) !== l) window.looksSeen.push(l); } };
    new MutationObserver(see).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-theme"] });
  });
  const page = await ctx.newPage();
  const { calls } = await stubBackend(page, { rpc: Object.assign({ jc_config_get: () => ok(ALL_ON) }, rpc) });
  await page.goto("404.html");                                             // asks the server nothing: only the storage is set
  await page.evaluate(stored, kept);
  return { ctx, page, calls };
}
const LOOKS = { light: LIGHT, dark: DARK };

for (const [look, other, lang] of [["light", "dark", "en"], ["dark", "light", "ar"]]) {
  test(`HLF: Help handed to Safari by the iPhone app opens ${look} and in ${lang}, as the app shows, in that tab only`, async ({ browser }) => {
    const address = await handOver(browser, { look, lang }, other);
    const at = new URL(address);
    expect(at.pathname.replace(/^.*\/help\//, "") + at.search + at.hash).toBe(`events/?app=${look}.${lang}.jubail#map`);
    for (const kept of [{ look: null, lang: null }, { look: other, lang: lang === "en" ? "ar" : "en" }]) {
      const was = Object.assign({ community: null }, kept), { ctx, page } = await safari(browser, was, other);
      const asTheApp = async (what) => {
        await expect(page.locator("h1"), what).toBeVisible();
        expect(await page.evaluate(() => window.looksSeen), what + ": from the first paint").toEqual([look]);
        expect(await looks(page), what).toEqual(LOOKS[look]);
        await expect(page.locator("html"), what).toHaveAttribute("lang", lang);
        expect(await keeps(page), what + ": Safari's own is untouched").toEqual(was);
      };
      await page.goto(address);
      await asTheApp("opened");
      await expect(page).toHaveURL(/\/help\/events\/#map$/);               // out of the address, the section kept
      await expect(page.locator("#map")).toBeInViewport();
      if (process.env.SHOT_DIR && !kept.look) await page.screenshot({ path: `${process.env.SHOT_DIR}/help-${look}-${lang}.png` });
      await page.reload();
      await asTheApp("reloaded");
      await page.locator("#ftHelp").click();
      await expect(page).toHaveURL(/\/help\/$/);
      await asTheApp("Help's own link");
      await page.locator('#view [data-page="pets"]').click();
      await expect(page).toHaveURL(/\/help\/pets\/$/);
      await asTheApp("a guide from the list");
      const later = await ctx.newPage();
      await later.goto("help/");
      await expect(later.locator("h1")).toBeVisible();
      expect(await looks(later), "a later visit").toEqual(LOOKS[other]);
      await expect(later.locator("html")).toHaveAttribute("lang", kept.lang || "en");
      await page.evaluate((v) => jcThemeSet(v), other);                    // a look picked in this tab ends the handed-over one
      await page.reload();
      await expect(page.locator("h1")).toBeVisible();
      expect(await looks(page), "picked in this tab, then reloaded").toEqual(LOOKS[other]);
      await ctx.close();
    }
  });
}

test("HLF: Help handed to Safari lists the app's community's sections, and a language tapped there is kept", async ({ browser }) => {
  const address = await handOver(browser, { look: "dark", lang: "ar", community: "e2e" }, "dark");
  expect(new URL(address).searchParams.get("app")).toBe("dark.ar.e2e");
  const config = (a) => ok(a.p_community === "e2e" ? Object.assign({}, ALL_ON, { modules: Object.assign({}, ALL_ON.modules, { pets: { enabled: false } }) }) : ALL_ON);
  const { ctx, page, calls } = await safari(browser, { community: "jubail" }, "dark", { jc_config_get: config });
  const asked = () => calls.filter((c) => c.name === "jc_config_get").map((c) => c.args.p_community);
  await page.goto(address);
  await expect(page.locator("#map")).toBeInViewport();
  await page.locator("#ftHelp").click();
  await expect(page.locator('[data-page="events"]')).toBeVisible();
  await expect(page.locator('[data-page="pets"]')).toHaveCount(0);
  expect([...new Set(asked())]).toEqual(["e2e"]);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  expect(await keeps(page)).toEqual({ look: null, lang: null, community: "jubail" });
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect((await keeps(page)).lang, "tapped: kept").toBe("en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.locator("#langBtn").click();                                  // back to the one handed over: a tap like any other
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  expect((await keeps(page)).lang).toBe("ar");
  const later = await ctx.newPage(), before = asked().length;
  await later.goto("help/");
  await expect(later.locator('[data-page="pets"]')).toBeVisible();
  expect(asked().slice(before)).toEqual(["jubail"]);
  await ctx.close();
});

test("HLF: a wrong value in Help's address changes nothing", async ({ browser }) => {
  const { ctx, page, calls } = await safari(browser, {}, "dark");
  for (const bad of ["sepia.ar.e2e", "light.fr.e2e", "light.ar", "light.ar.E2E", "light.ar.e2e.<b>"]) {
    calls.length = 0;
    await page.goto("help/events/?app=" + encodeURIComponent(bad) + "#map");
    await expect(page.locator("#map"), bad).toBeInViewport();
    await expect(page, bad).toHaveURL(/\/help\/events\/#map$/);
    expect(await looks(page), bad).toEqual(DARK);
    await expect(page.locator("html"), bad).toHaveAttribute("lang", "en");
    expect(calls.filter((c) => c.name === "jc_config_get").map((c) => c.args.p_community), bad).toEqual(["jubail"]);
  }
  await ctx.close();
});

test("HLF: iPhone Safari (not the Home Screen app) → Help opens in a new tab, no Safari hand-off", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1" });
  const page = await ctx.newPage();
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  await page.evaluate(() => { window.__safari = null; window.jcOpenInSafari = (u) => { window.__safari = u; }; });
  const [tab] = await Promise.all([ctx.waitForEvent("page"), page.locator("#jcHelpBtn").click()]);
  await expect(tab).toHaveURL(/\/help\/events\/$/);
  expect(await page.evaluate(() => window.__safari)).toBeNull();
  await ctx.close();
});

test("HLF: inside Help, the footer Help link stays in Help's tab", async ({ page, context }) => {
  await stubBackend(page, { rpc: on(petsBackend().rpc) });
  await page.goto("help/pets/");
  let popups = 0;
  context.on("page", () => popups++);
  await page.locator("#ftHelp").click();
  await expect(page).toHaveURL(/\/help\//);
  expect(popups).toBe(0);
  await expect(page.locator("#ftHelp")).not.toHaveAttribute("target", /./);
});

// ---------- row 8 (Help index; the module boxes are in their own specs) ----------
for (const [lang, label] of [["en", "Clear search"], ["ar", "مسح البحث"]]) {
  test(`HLF: search × on helpQ (Help index, ${lang === "ar" ? "Arabic" : "English"})`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
    await page.goto("help/");
    await expect(page.locator("#helpTopics a.setrow")).toHaveCount(14);
    await searchX(page, "helpQ", "zzzzqq", page.locator("#helpTopics:not([hidden]) a.setrow"), label);
    await expect(page.locator("#helpFound")).toBeEmpty();
  });
}

// ---------- row 9: My Home install steps ----------
test("HLF: My Home install steps are bullets with sub-bullets (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  for (const [lang, head] of [["en", ["iPhone", "Android", "Forgot your password?"]], ["ar", ["آيفون", "أندرويد", "نسيت كلمة المرور؟"]]]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("home/");                    // a fresh load: the same #address twice would load nothing
    await page.goto("home/?tab=app#bar");
    await page.locator("#install summary").click();
    const subs = page.locator("#install .helplist > li > ul.ahssub");
    await expect(subs).toHaveCount(3);
    for (const [i, n] of [5, 5, 3].entries()) await expect(subs.nth(i).locator("> li")).toHaveCount(n);   // ISI: open the browser + its steps
    await checkSteps(subs.nth(0), lang, "iphone", { noApp: true });
    await checkSteps(subs.nth(1), lang, "android");
    await stepShot(page, `myhome-${lang}`);
    await expect(page.locator("#install .helplist > li > b")).toHaveText(head);
  }
});

// ---------- row 13: headers with the new ? still fit on one line ----------
// one row: every item in the header overlaps the others vertically and the header is no taller than its tallest item;
// the brand name takes no more lines with the ? than without it (at 320 px "Jubail Commons" already takes two on the
// signed-in home, before the ?: header layout is out of HLF's scope); nothing overflows sideways; the ?, language button and sign-in / My Home link are the
// same size with the ? as without it (the ? itself is the 30px circle it is on every screen header)
async function fitsOneRow(page, header, what) {
  const r = await page.locator(header).evaluate((h) => {
    const box = (e) => e.getBoundingClientRect();
    const kids = Array.from(h.children).filter((k) => k.offsetParent !== null);
    const tall = Math.max(...kids.map((k) => box(k).height));
    const rows = kids.every((a) => kids.every((b) => box(a).top < box(b).bottom && box(b).top < box(a).bottom));
    const cs = getComputedStyle(h);
    const inner = h.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const name = h.querySelector("h1, a.home span");
    const lh = name ? parseFloat(getComputedStyle(name).lineHeight) || parseFloat(getComputedStyle(name).fontSize) * 1.3 : 1;
    const sizes = () => ["#jcHelpBtn", "#langBtn", "#authLink"].map((s) => { const e = document.querySelector(s); return e && !e.hidden ? [box(e).width, box(e).height] : null; });
    const withQ = sizes(), nameH = name ? box(name).height : 0;
    const q = document.querySelector("#jcHelpBtn");
    q.style.display = "none";
    const without = sizes(), nameH0 = name ? box(name).height : 0;
    q.style.display = "";
    return { tall, inner, rows, nameH, nameH0, lh, sw: h.scrollWidth, cw: h.clientWidth,
      docSw: document.documentElement.scrollWidth, docCw: document.documentElement.clientWidth, withQ, without };
  });
  expect(r.rows, what + ": one row").toBe(true);
  expect(r.inner, what + ": header height = its single row").toBeLessThanOrEqual(r.tall + 1);
  expect(Math.round(r.nameH / r.lh), what + ": the name's lines, with the ? = without").toBe(Math.round(r.nameH0 / r.lh));
  expect(r.sw, what + ": header scrollWidth <= clientWidth").toBeLessThanOrEqual(r.cw);
  expect(r.docSw, what + ": page scrollWidth <= clientWidth").toBeLessThanOrEqual(r.docCw);
  expect(r.withQ[0], what + ": the ? is the 30px circle").toEqual([30, 30]);
  expect(r.withQ.slice(1), what + ": language button and sign-in / My Home link unchanged by the ?").toEqual(r.without.slice(1));
}

test("HLF: headers with the ? fit on one line (320/375/393, EN + AR)", async ({ page }) => {
  await market(page);
  const listing = async () => { await mkList(page); await page.locator("#mkList [data-open]").first().click(); await expect(page).toHaveURL(/listing=/); };
  for (const width of [320, 375, 393]) {
    await page.setViewportSize({ width, height: 740 });
    for (const lang of ["en", "ar"]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("");
      await expect(page.locator("#hub")).toBeVisible();
      await fitsOneRow(page, "main > header", `signed-in Commons home ${width} ${lang}`);
      await listing();
      await fitsOneRow(page, ".topbar", `a Marketplace listing ${width} ${lang}`);
    }
  }
  await page.context().clearCookies();
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
  for (const width of [320, 375, 393]) {
    await page.setViewportSize({ width, height: 740 });
    for (const lang of ["en", "ar"]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto("");
      await expect(page.locator("#picker")).toBeVisible();
      // HDS (Zeeshan 2026-12-22): signed out, the header is no longer one row: the ? · language row is on top and the
      // stacked logo under it (hds-landing.spec.js). Its icon row itself still fits on one line
      await fitsOneRow(page, "main .hdr-actions", `signed-out Commons home ${width} ${lang}`);
    }
  }
});

// ---------- row 10: the new ? places, by eye ----------
// pictures only when asked (SHOT_DIR=…/docs/qa/hlf, as the other specs' shots), so a suite run leaves the tree clean
test("HLF: the new ? places on screen (Commons homes, Marketplace), EN + AR", async ({ page }) => {
  const dir = process.env.SHOT_DIR;
  const shot = (name) => (dir ? page.screenshot({ path: path.join(dir, name) }) : null);
  await page.setViewportSize({ width: 390, height: 844 });
  await market(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("");
    await expect(page.locator("#hub")).toBeVisible();
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "hub " + lang);
    await shot(`hub-help-${lang}.png`);
    await mkList(page);
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "marketplace " + lang);
    await shot(`marketplace-help-${lang}.png`);
  }
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("");
    await expect(page.locator("#picker")).toBeVisible();
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "start " + lang);
    await shot(`start-help-${lang}.png`);
  }
});

test("HLF: the ? and its pieces on screen (top bar, search ×, My Home steps, Help reached from ?), EN + AR", async ({ page }) => {
  const dir = process.env.SHOT_DIR;
  const shot = (name, full) => (dir ? page.screenshot({ path: path.join(dir, name), fullPage: !!full }) : null);
  await page.setViewportSize({ width: 390, height: 844 });
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("events/");
    await expect(page.locator("#jcHelpBtn")).toBeVisible();
    await oneQ(page, "events " + lang);
    await shot(`topbar-help-${lang}.png`);
    await page.goto("help/");
    await page.locator("#helpQ").fill(lang === "en" ? "pin" : "دبوس");
    await expect(page.locator(".jcsearch-x")).toBeVisible();
    await shot(`search-x-${lang}.png`);
    await page.goto("home/?tab=app#bar");
    await page.locator("#install summary").click();
    await page.locator("#install").scrollIntoViewIfNeeded();
    await shot(`myhome-install-${lang}.png`);
    await page.goto("pets/");
    await page.goto(await page.locator("#jcHelpBtn").getAttribute("href"));   // Help opens in its own tab: read it here
    await expect(page).toHaveURL(/\/help\/pets\/$/);
    await expect(page.locator("#jcBackBtn")).toBeVisible();
    await shot(`help-landed-${lang}.png`);
    await page.goto("home/");
    await page.goto(await page.locator("#jcHelpBtn").getAttribute("href"));   // Help opens in its own tab: read it here
    await expect(page).toHaveURL(/\/help\/home\/#my-home$/);
    await expect(page.locator("#my-home")).toBeInViewport();
    await shot(`help-landed-section-${lang}.png`);
  }
});

// ---------- row 14: the Help back arrow ----------
test("HLF: Help opened from the app (its own tab): its back arrow goes up a level, the app tab is untouched", async ({ page }) => {
  await stubBackend(page, { rpc: on(eventsBackend().rpc) });
  await signIn(page);
  await page.goto("events/");
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator("#jcHelpBtn").click()]);
  await tab.waitForLoadState();
  await expect(tab.locator("#jcBackBtn")).toHaveAttribute("href", "../../help/");     // up one level: the Help home
  await tab.locator("#jcBackBtn").click();
  await expect(tab).toHaveURL(/\/commons\/help\/$/);
  await expect(page).toHaveURL(/\/commons\/events\/$/);
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  await tab.close();
});

test("HLF: Help back arrow goes up a level when opened directly", async ({ page }) => {
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  for (const lang of ["en", "ar"]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("help/");                                               // opened directly: no app screen behind it
    const back = page.locator(".topbar a#jcBackBtn.back");
    await expect(back).toHaveAttribute("href", "../");
    await expect(back).toHaveAttribute("aria-label", lang === "ar" ? "رجوع" : "Back");
    const t = await page.locator("#jcBackBtn svg").evaluate((s) => getComputedStyle(s).transform);
    if (lang === "ar") expect(t, "mirrored in Arabic").toMatch(/^matrix\(-1/); else expect(t).toBe("none");
    await back.click();
    await expect(page).toHaveURL(/\/commons\/$/);                            // the Help home → the Commons home
    await page.goto("help/events/");
    await page.locator("#jcBackBtn").click();
    await expect(page).toHaveURL(/\/commons\/help\/$/);                      // a topic → the Help home
    await page.goto("help/organizers/events/");
    await page.locator("#jcBackBtn").click();
    await expect(page).toHaveURL(/\/commons\/help\/organizers\/$/);          // an Organizers sub-page → Organizers
  }
});

// ---------- row 15: the Help text ----------
test("HLF: no Help page mentions a help pop-up", async ({ page }) => {
  const dir = path.join(ROOT, "help");
  const files = fs.readdirSync(dir).filter((f) => /^content.*\.js$/.test(f));
  for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");   // the Help text, not code comments
    expect(text, f).not.toMatch(/pop-?up|help panel|help sheet|نافذة منبثقة|لوحة المساعدة/i);
  }
  // and the pages that describe the ? say it opens the matching section and is on every screen (EN + AR)
  await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  for (const [lang, says] of [["en", "The ? at the top of every screen opens Help at the part about that screen."],
                              ["ar", "علامة ? أعلى كل شاشة تفتح المساعدة عند الجزء الخاص بتلك الشاشة."]]) {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("help/home/");
    await expect(page.locator("article.legal #commons-home")).toBeVisible();
    await expect(page.locator("article.legal")).toContainText(says);
  }
});

test("HLF: the signed-in home name stays on one line, '…' when it can't fit (320 px)", async ({ page }) => {
  // the compact language button itself (30px circle, ع / EN, its name): "on every page" below (TRIM 2026-12-22 merge)
  await stubBackend(page, {});
  await signIn(page);
  // the signed-in home name never takes a 2nd line: "…" when it can't fit (320 px)
  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => { try { localStorage.setItem("jc_lang", "en"); } catch (e) {} });
  await page.goto("");
  await expect(page.locator("#jcHelpBtn")).toBeVisible();
  const h = await page.locator("#brand").evaluate((e) => [e.getBoundingClientRect().height, parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3, getComputedStyle(e).textOverflow]);
  expect(Math.round(h[0] / h[1]), "home name: one line").toBe(1);
  expect(h[2]).toBe("ellipsis");
});

// row 16 on every page that carries the language button (intent check 2026-12-20: "on every page")
test("HLF: the compact language button on every page (EN + AR)", async ({ page }) => {
  await stubBackend(page, { rpc: on(adminBackend({ scopes: ["community"], owner: true }).rpc) });
  await signIn(page);
  const check = async (where) => {
    for (const [lang, label, name] of [["en", "ع", "العربية"], ["ar", "EN", "EN, English"]]) {
      await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
      await page.goto(where);
      const b = page.locator("#langBtn");
      await expect(b, `${where || "home"} ${lang}`).toHaveText(label);
      await expect(b, `${where || "home"} ${lang}`).toHaveAttribute("aria-label", name);
      const r = await b.evaluate((e) => { const x = e.getBoundingClientRect(); return [Math.round(x.width), Math.round(x.height), getComputedStyle(e).borderTopLeftRadius]; });
      expect(r, `${where || "home"} ${lang}: round 30px`).toEqual([30, 30, "50%"]);
    }
  };
  for (const where of ["", "events/", "bookings/", "pets/", "cats/", "community/", "marketplace/", "home/", "admin/", "admin/metrics/",
    "help/", "help/getting-started/", "help/organizers/community/", "help/install/", "legal/privacy/", "legal/terms/", "email/"]) await check(where);
  // signed out: the start page and Account (sign in / join)
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
  for (const where of ["", "account/"]) await check(where);
});

// row 15: the Help text edited here is bullets + sub-bullets, EN + AR (Zeeshan: "use bullets and sub bullets")
test("HLF: the Help text about the ? is bullets with sub-bullets (EN + AR)", async ({ page }) => {
  await stubBackend(page, {});
  for (const [lang, head] of [["en", "The ? at the top of every screen"], ["ar", null]]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await page.goto("help/home/");
    await expect(page.locator("#commons-home")).toBeVisible();
    // the section = the heading's following siblings up to the next heading
    const r = await page.evaluate(() => {
      const out = []; let n = document.getElementById("commons-home").nextElementSibling;
      while (n && !/^H[23]$/.test(n.tagName)) { out.push(n); n = n.nextElementSibling; }
      const withSub = out.flatMap((e) => Array.from(e.querySelectorAll("ul > li"))).filter((li) => li.querySelector(":scope > ul"));
      const q = withSub.find((li) => li.textContent.includes("?"));
      return { found: !!q, text: q ? q.firstChild.textContent : "", subs: q ? q.querySelectorAll(":scope > ul > li").length : 0,
        boldInP: out.filter((e) => e.tagName === "P").reduce((k, p) => k + p.querySelectorAll("b, strong").length, 0) };
    });
    expect(r.found, lang + ": the ? line is a bullet with sub-bullets").toBe(true);
    if (head) expect(r.text).toContain(head);
    // footer Help · its own tab · Safari from the iPhone Home Screen app (Zeeshan 2026-12-21)
    expect(r.subs, lang + ": three sub-bullets").toBe(3);
    expect(r.boldInP, lang + ": no bold inside paragraphs").toBe(0);
  }
});

