// CC-1 — Cats foundation: the Cats page behind its module flag, the two Cats roles (coordinator 'cats', volunteer
// 'cats_vol') never showing Organizer Tools, the Admins screen inviting both while Cats is on, and an accepted Cats
// invite pointing at the Cats page. Plan: docs/plans/CC-community-cats.md (CC-1).
const { test, expect } = require("@playwright/test");
const { readable } = require("./contrast");
const { stubBackend, ok, raise, CONFIG, MEMBER } = require("./stub");
const { settle } = require("./settle");
const placeholder = require("./placeholder");
const readsLtr = require("./reads-ltr");
const { adminBackend, signIn, tapWhenStill } = require("./backends");
const { protocolsRpc, protocolsTrip, PROTOCOLS, pid, page: proPage } = require("./protocols-backend");

const CATS_ON = Object.assign({}, CONFIG, { modules: Object.assign({}, CONFIG.modules, { cats: { enabled: true } }) });
const TOKEN = "INVITEtoken_abcdefghij12";

// CC-2 fixtures: the resident family (public stations only, no Station ID) and the programme family
const A_SOUK = "aaaaaaaa-0000-4000-8000-000000000001", A_SEEF = "aaaaaaaa-0000-4000-8000-000000000002";
const S1 = "bbbbbbbb-0000-4000-8000-000000000001", S2 = "bbbbbbbb-0000-4000-8000-000000000002";
const VERA = "cccccccc-0000-4000-8000-000000000001", CORA = "cccccccc-0000-4000-8000-000000000002";
const PLACES = { areas: [{ id: A_SOUK, name: "Souk" }],
  stations: [{ id: S1, area_id: A_SOUK, landmark: "Behind the souk", lat: 24.5301, lng: 54.4301 }] };
function progFor(coord) {
  const who = (id, role, name) => Object.assign(coord ? { user_id: id } : {}, { role, name });
  return {
    can_edit: coord,
    areas: [{ id: A_SEEF, name: "Seef", archived: false, stations: 1 }, { id: A_SOUK, name: "Souk", archived: false, stations: 1 }],
    stations: [
      { id: S1, code: "S-001", area_id: A_SOUK, lat: 24.5301, lng: 54.4301, landmark: "Behind the souk", access_notes: null,
        private: false, located_at: "2026-11-18T08:00:00Z", archived: false, people: [], moves: [] },
      { id: S2, code: "S-002", area_id: A_SEEF, lat: 24.5401, lng: 54.4401, landmark: "Next door", access_notes: "Ring twice", security_ref: "SEC-14",
        private: true, located_at: "2026-11-18T09:00:00Z", archived: false,
        people: [who(VERA, "lead", "Vera"), who(CORA, "backup", "Cora")],
        moves: [{ lat: 24.54, lng: 54.44, landmark: "A villa", from: "2026-11-01T08:00:00Z", until: "2026-11-18T09:00:00Z" }] },
    ],
    people: coord ? [{ user_id: CORA, scope: "cats", name: "Cora" }, { user_id: VERA, scope: "cats_vol", name: "Vera" }] : [],
  };
}

// CC-3 fixtures: the resident list (no old ID, station, TNVR, dates, sources) and the register
const K1 = "dddddddd-0000-4000-8000-000000000001", K2 = "dddddddd-0000-4000-8000-000000000002", K3 = "dddddddd-0000-4000-8000-000000000003";
const PH1 = "e2e/c/" + K1 + "/aaa.jpg", PH2 = "e2e/c/" + K1 + "/bbb.jpg";
const PUB = { cats: [
  { id: K1, code: "C-001", name: "Caramel", sex: "male", life_stage: "adult", coat: "Orange tabby", confirmed: true,
    story: "Very gentle, loves cuddles.", status: "community", ear_tip: "present", sterilised: "yes", area: "Souk", photos: [PH1, PH2] },
  { id: K2, code: "C-002", name: null, sex: "unknown", life_stage: "kitten", coat: "Black, white socks", confirmed: false,
    story: null, status: "missing", ear_tip: "unclear", sterilised: "unknown", area: "Seef", photos: [] }] };
function regFor(coord) {
  const full = (c, extra) => Object.assign({}, c, { old_id: null, area_id: null, station_id: null, status_on: null, status_source: null,
    ear_side: null, sterilised_source: null, tnvr: "none", tnvr_on: null, tnvr_place: null, own_photos: c.photos,
    merged_into: null, merged_at: null, merged_from: [], status_log: [] }, extra);
  const cats = [
    full(PUB.cats[0], { old_id: "JB-07", area_id: A_SOUK, station_id: S1, ear_side: "left", sterilised_source: "Clinic card",
      tnvr: "returned", tnvr_on: "2026-10-20", tnvr_place: "Souk station", status_on: "2026-11-15", status_source: "Lead feeder",
      merged_from: [{ id: K3, code: "C-003", name: "Caramel 2", old_id: null }],
      status_log: [{ status: "community", on: "2026-11-15", source: "Lead feeder", at: "2026-11-15T08:00:00Z", code: "C-001" },
                   { status: "clinic", on: "2026-11-10", source: "Vet", at: "2026-11-10T08:00:00Z", code: "C-003" }] }),
    full(PUB.cats[1], { area_id: A_SEEF }),
  ];
  if (coord) cats.push(full({ id: K3, code: "C-003", name: "Caramel 2", sex: "male", life_stage: "adult", coat: null, confirmed: false,
    story: null, status: "clinic", ear_tip: "unclear", sterilised: "unknown", area: null, photos: [] },
    { merged_into: { id: K1, code: "C-001", name: "Caramel" }, merged_at: "2026-11-16T08:00:00Z" }));
  // CC-9: the status for the whole cat team, the number for coordinators only, as the server sends them
  cats.forEach((c, i) => Object.assign(c, { chip: i ? "unscanned" : "chipped" }, coord ? { chip_number: i ? null : "985141000123456" } : {}));
  return { can_edit: coord, cats };
}

// a member holding these admin scopes; Cats on unless cfg says otherwise
function member(scopes, cfg) {
  const inProg = scopes.some((s) => ["cats", "cats_vol", "community"].includes(s));
  return {
    jc_config_get: () => ok(cfg || CATS_ON),
    jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: scopes })) : raise("NOT_SIGNED_IN")),
    jc_cat_places: () => ok(PLACES),
    jc_cat_programme: () => (inProg ? ok(progFor(scopes.includes("cats") || scopes.includes("community"))) : raise("NOT_ADMIN")),
    jc_cats_public: () => ok(PUB),
    jc_cat_protocols_public: () => ok([]), jc_cat_protocols_programme: () => (inProg ? ok([]) : raise("NOT_ADMIN")),   // RQT: asked by the Cats tab
    jc_cat_register: () => (inProg ? ok(regFor(scopes.includes("cats") || scopes.includes("community"))) : raise("NOT_ADMIN")),
    jc_stray_reports_mine: () => ok([]),                                    // CC-7b: My reports at the foot of the Cats tab
    jc_cat_reports_list: (a) => (scopes.includes("cats") || scopes.includes("community")
      || (scopes.includes("cats_vol") && a.p_show === "open") ? ok([]) : raise("NOT_ADMIN")),   // CC-7b; HV2b: volunteers read the open ones
  };
}

test("Cats off: the page says so, asks nothing of the server, and isn't in the bar", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: member([], CONFIG) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("#caOff")).toBeVisible();
  await expect(page.locator('#tabbar [data-tab="cats"]')).toHaveCount(0);
  expect(calls.some((c) => c.name === "jc_hit_v2" && c.args.p_page === "cats")).toBe(false);
  await page.goto("cats/?tab=protocols");                                 // CC-8c: nor for the pages
  await expect(page.locator("#caOff")).toBeVisible();
  expect(calls.filter((c) => /jc_cat/.test(c.name))).toEqual([]);
});

test("Cats: settings that can't be read are not \"switched off\": Try Again, and nothing asked (RB3-j)", async ({ page }) => {
  let down = true;
  const { calls } = await stubBackend(page, { rpc: Object.assign(member([]), { jc_config_get: () => (down ? raise("NETWORK_X") : ok(CATS_ON)) }) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator(".fyfail p")).toHaveText("Commons couldn't be reached. You're still signed in.");
  await expect(page.locator("#view h1")).toHaveText("Community Cats");
  await expect(page.locator("#caOff")).toHaveCount(0);
  expect(calls.filter((c) => /jc_cat/.test(c.name))).toEqual([]);
  down = false;
  await page.locator("#caRetry").click();
  await expect(page.locator("#rpOpen")).toBeVisible();
});

test("Cats on, a resident: the page, the bar button, the page hit; no role line; help", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: Object.assign(member([]), protocolsRpc([]).rpc) });
  const asked = () => calls.filter((c) => /protocol/.test(c.name)).map((c) => c.name);
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("h1")).toHaveText("Community Cats");
  await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Map", "Protocols"]);
  await expect(page.locator("#rpOpen")).toBeVisible();          // the Cats tab body has drawn (the notice was drawn in the same string)
  await expect(page.locator("#caSoon")).toHaveCount(0);                  // Cats UI review #6: the "moving here" notice is gone
  await expect(page.locator("main")).not.toContainText("moving here step by step");
  await page.locator("#caTab_stations").click();                         // DS-4a: residents get Cats · Stations tabs
  await expect(page.locator(".caStation")).toHaveCount(1);
  await expect(page.locator("#caRole")).toHaveCount(0);
  await expect(page.locator('#tabbar [data-tab="cats"]')).toHaveAttribute("aria-current", "page");
  await expect(page.locator('#tabbar [data-tab="cats"]')).toHaveText("Cats");
  expect(calls.filter((c) => c.name === "jc_hit_v2").map((c) => c.args.p_page)).toContain("cats");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/cats\/$/);   // HLF: a link, no sheet
  // RQT: the first page residents can read is a button at the top of Cats, above Report a Stray Cat; Back returns to Cats
  await page.locator("#caTab_cats").click();
  const first = page.locator("#caProFirst");
  await expect(first).toHaveText(PROTOCOLS[0].title_en);
  const [fb, rb] = [await first.boundingBox(), await page.locator("#rpOpen").boundingBox()];
  expect(rb.y - (fb.y + fb.height), "a gap between the two buttons").toBeGreaterThanOrEqual(8);
  await first.click();
  await expect(page.locator("h1")).toHaveText(PROTOCOLS[0].title_en);
  await expect(page.locator("#jcBackBtn")).toHaveAttribute("aria-label", "Back to Cats");
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#caTab_cats")).toHaveAttribute("aria-selected", "true");
  await expect(first).toBeVisible();
  await page.locator("#caTab_protocols").click();
  await expect(page.locator("#caPro .setrow")).toHaveCount(2);
  await page.locator("#caTab_cats").click();
  await page.locator("#caTab_protocols").click();
  await expect(page.locator("#caPro .setrow")).toHaveCount(2);
  expect(asked()).toEqual(["jc_cat_protocols_public"]);                   // once, and never the programme's
});

for (const [scope, line] of [["cats_vol", "You're a volunteer for this programme."], ["cats", "You're a coordinator for this programme."]]) {
  test(`a Cats ${scope === "cats" ? "coordinator" : "volunteer"} sees their role and never Organizer Tools`, async ({ page }) => {
    const b = protocolsRpc([scope]);
    const { calls } = await stubBackend(page, { rpc: Object.assign(member([scope]), b.rpc) });
    await signIn(page);
    await expect(page.locator('#tabbar [data-tab="admin"]')).toHaveCount(0);      // the hub's bar
    await page.goto("cats/");
    await expect(page.locator("#caRole")).toHaveText(line);
    await expect(page.locator('#tabbar [data-tab="admin"]')).toHaveCount(0);
    await expect(page.locator('#tabbar [data-tab="cats"]')).toBeVisible();
    // CC-8c: the tabs, and whose pages carry which label
    const coord = scope === "cats";
    await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Activity", "Reports", "Map", "Protocols"].concat(coord ? ["Areas"] : []));
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(page.locator("#caProFirst")).toHaveText(PROTOCOLS[0].title_en);   // RQT: the team sees the residents' button too
    await page.locator("#caTab_protocols").click();
    await expect(page.locator("#caPro .setrow")).toHaveCount(coord ? 4 : 3);
    const row = (n) => page.locator(`[data-page="${pid(n)}"] .chip`);
    await expect(row(1)).toHaveText(["Updated"]);
    await expect(row(2)).toHaveText(["Programme Only"]);
    if (coord) await expect(row(4)).toHaveText(["Updated", "Programme Only", "Hidden"]);
    await expect(page.locator("#caProEdit")).toHaveCount(coord ? 1 : 0);
    await expect.poll(() => page.locator("#caTab_protocols").evaluate((t) => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.locator(`[data-page="${pid(2)}"]`).click();
    await expect(page.locator("#view .chip")).toHaveText(["Programme Only"]);
    await expect(page.locator("#caProEdit, [data-ciedit]")).toHaveCount(0);
    // no longer in the programme: its pages go, and the residents' ones come
    b.st.scopes = [];
    const from = calls.length;
    await page.goto("cats/?tab=protocols");
    await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Map", "Protocols"]);
    await expect(page.locator("#caPro .setrow")).toHaveCount(2);
    await expect(page.locator("[data-programme], [data-hidden], #caProEdit")).toHaveCount(0);
    expect(calls.slice(from).filter((c) => /protocol/.test(c.name)).map((c) => c.name)).toEqual(["jc_cat_protocols_programme", "jc_cat_protocols_public"]);
  });
}
// RQT: the order in Edit Pages picks the button's page, but never one residents can't read
test("the button at the top of Cats skips programme and hidden pages, and is gone when residents have none", async ({ page }) => {
  const P = (n, o) => proPage(Object.assign({ id: pid(n), sort: n, audience: "everyone", title_en: "Page " + n }, o));
  const pages = [P(1, { audience: "programme" }), P(2, { hidden: true }), P(3), P(4)];
  const b = protocolsRpc(["cats"], { pages });
  await stubBackend(page, { rpc: Object.assign(member(["cats"]), b.rpc) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("#caProFirst")).toHaveText("Page 3");
  b.st.pages = b.st.pages.slice(0, 2);
  await page.goto("cats/");
  await expect(page.locator("#caTab_cats")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#caProFirst")).toHaveCount(0);
});
test("Protocols: a community admin has the coordinators' tabs, pages and Edit Pages", async ({ page }) => {
  await stubBackend(page, { rpc: Object.assign(member(["community"]), protocolsRpc(["community"]).rpc) });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Activity", "Reports", "Map", "Protocols", "Areas"]);
  await expect(page.locator("#caPro .setrow")).toHaveCount(4);
  await expect(page.locator("#caProEdit")).toHaveText("Edit Pages");
});

test("Protocols: a resident reads a page", async ({ page, context }) => {
  const b = protocolsRpc([]);
  b.st.once.jc_cat_protocols_public = "RATE_LIMITED";
  const { calls } = await stubBackend(page, { rpc: Object.assign(member([]), b.rpc) });
  const asked = () => calls.filter((c) => /protocol/.test(c.name)).map((c) => c.name);
  await signIn(page);
  await page.goto("cats/?tab=protocols");                                 // the link opens the tab
  // it couldn't be loaded: said so, never the empty line; the other tabs work
  await expect(page.locator("#caProErr")).toBeVisible();
  await expect(page.locator("#caProNone")).toHaveCount(0);
  await page.locator("#caTab_cats").click();
  await expect(page.locator(`[data-cat="${PUB.cats[0].id}"]`)).toBeVisible();
  await page.locator("#caTab_protocols").click();
  await expect(page.locator("#caProRetry")).toHaveText("Try Again");
  await page.locator("#caProRetry").click();
  const rows = page.locator("#caPro .setrow");
  await expect(rows.locator("b .nm")).toHaveText([PROTOCOLS[0].title_en, PROTOCOLS[2].title_en]);          // the coordinators' order; hostile text as text
  await expect(rows.locator("small")).toHaveText([PROTOCOLS[0].line_en, PROTOCOLS[2].line_en]);
  await expect(page.locator("[data-programme], [data-hidden], #caProEdit")).toHaveCount(0);
  expect(asked()).toEqual(["jc_cat_protocols_public", "jc_cat_protocols_public"]);                         // the failed one and the retry

  await context.setOffline(true);                                         // still readable
  await rows.nth(0).click();
  await expect(page.locator("h1")).toHaveText(PROTOCOLS[0].title_en);
  await expect(page.locator("#cmPageWhen")).toHaveText("Updated 20 Dec by the Cats coordinators");
  await expect(page.locator("#cmPageBody ul li")).toHaveText(["Keep your distance", "Note the place"]);
  await expect(page.locator("#cmPageBody ol li")).toHaveText(["Send a message", /^Wait nearby <img src=x/]);
  await expect(page.locator("#cmRows b")).toHaveText(PROTOCOLS[0].rows.map((r) => r.name_en));
  await expect(page.locator("#cmRows .meta")).toHaveText([PROTOCOLS[0].rows[0].line_en]);
  const at = (i) => page.locator(`#cmRows [data-row="${i}"] a`);
  await expect(at(0)).toHaveText(["Call", "WhatsApp"]);
  await expect(at(0).nth(0)).toHaveAttribute("href", "tel:+971000000000");
  await expect(at(0).nth(1)).toHaveAttribute("href", "https://wa.me/971000000000");
  await expect(at(0).nth(1)).toHaveAttribute("rel", "noopener noreferrer");
  await expect(at(1)).toHaveText(["Directions", "Email"]);
  await expect(at(2)).toHaveText(["Open Link", "Open Link"]);             // only looks like WhatsApp
  await expect(at(3)).toHaveCount(0);                                     // javascript:, http:
  await expect(at(4)).toHaveCount(0);                                     // a name before the host; an unknown kind
  expect(await page.locator("#view img, #view script").count()).toBe(0);
  expect(await page.evaluate(() => window.xssHit)).toBeUndefined();

  // Arabic; English where there is none; Back to the list
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("قطة مصابة (عيّنة)");
  await expect(page.locator("#cmPageWhen")).toContainText("منسّقو القطط");
  await expect(at(0)).toHaveText(["اتصال", "واتساب"]);
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#caTab_protocols")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#caTab_protocols")).toHaveText("الإرشادات");
  await expect(rows.locator("b .nm")).toHaveText([PROTOCOLS[0].title_ar, PROTOCOLS[2].title_en]);
  expect(asked()).toHaveLength(2);
  await context.setOffline(false);
});

// SMF row 12: the page holds what its reader may see (stations, notes, an open form); it goes when the account on this phone does
test("another account on this phone, or signed out: an open Cats page empties and starts again; the same person keeps their form", async ({ page, context }) => {
  let who = "coordinator";
  const as = { coordinator: Object.assign(member(["cats"]), protocolsRpc(["cats"]).rpc), resident: Object.assign(member([]), protocolsRpc([]).rpc) };
  await stubBackend(page, { rpc: Object.fromEntries(Object.keys(as.coordinator).map((k) => [k, (a, c) => as[who][k](a, c)])) });
  const KEY = "sb-qrpxfssdeeuzmsmlbtbu-auth-token", form = page.locator("#ci_line_en");
  const writing = async () => {
    who = "coordinator";
    await page.goto("cats/?tab=protocols");
    await page.locator("#caProEdit").click();
    await page.locator(`[data-ciedit="${pid(1)}"]`).click();
    await form.fill("Typed here");
    await page.evaluate(() => { window.sameVisit = true; });
  };
  const becomes = (id) => page.evaluate(([k, i]) => {
    const s = JSON.parse(localStorage.getItem(k)); s.user.id = i; localStorage.setItem(k, JSON.stringify(s));
  }, [KEY, id]);
  const front = () => page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  const back = () => page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });
  // the page asks who is signed in first, so an answer to this later question means it has had its own
  const kept = async (what) => {
    await page.evaluate(() => jcDb.auth.getSession());
    expect(await page.evaluate(() => window.sameVisit), what).toBe(true);
    await expect(form, what).toHaveValue("Typed here");
  };
  await signIn(page);

  await writing();
  await front();
  await kept("the same person, back at the page");
  await back();
  await kept("the same person, with Back");
  await page.evaluate(() => jcDb.auth.refreshSession());
  await kept("the same person, sign-in renewed");
  await page.evaluate(() => {                                              // the library's own answer once it gives up (offline it retries for 30 s)
    const real = jcDb.auth.getSession;
    jcDb.auth.getSession = async () => ({ data: { session: null }, error: Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0 }) });
    document.dispatchEvent(new Event("visibilitychange"));
    jcDb.auth.getSession = real;
  });
  await kept("no network");

  // someone else, seen when the page comes to the front: empty at once, before the new start is even asked for
  // and it stays empty when the language button is tapped or a save's answer arrives before the new start
  await page.evaluate(() => { window.addEventListener("beforeunload", () => {
    const tap = () => document.getElementById("langBtn").click();
    tap(); tap(); current = "home"; draw();
    sessionStorage.setItem("leftWith", document.getElementById("view").innerHTML);
  }); });
  await becomes("00000000-0000-4000-8000-000000000002");
  who = "resident";
  await front();
  await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Map", "Protocols"]);
  await expect(page.locator("#caProEdit, #ci_line_en")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("leftWith"))).toBe("");

  await writing();
  await becomes("00000000-0000-4000-8000-000000000003");
  who = "resident";
  await back();
  await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Map", "Protocols"]);

  // signed out in another tab
  await writing();
  const tab = await context.newPage();
  await tab.goto("home/?tab=account");
  await tab.locator("#signOut").click();
  await expect(page).toHaveURL(/\/account\/\?next=/);
  await expect(page.locator("#email")).toBeVisible();
});

// exact words (contract row 8)
const NOTE = { en: ["No gate codes, home numbers or residents' names.",
  "Before you add someone's phone number, ask them first: on a page for everyone, every neighbour sees it.", "A number that belongs to the programme is better."],
  ar: ["لا تكتب رموز البوابات أو أرقام المنازل أو أسماء السكان.", "قبل إضافة رقم هاتف أي شخص، استأذنه أولاً: ففي الصفحة المتاحة للجميع يراه كل الجيران.", "والأفضل رقم خاص بالبرنامج."] };
test("Protocols: a coordinator writes a page", async ({ page }) => {
  const b = protocolsRpc(["cats"]);
  const { calls } = await stubBackend(page, { rpc: Object.assign(member(["cats"]), b.rpc) });
  const sent = (n) => calls.filter((c) => c.name === "jc_cat_protocol_" + n).map((c) => c.args);
  const asks = []; let answer = true;
  page.on("dialog", (d) => { asks.push(d.message()); return answer ? d.accept() : d.dismiss(); });
  const lang = page.locator("#langBtn"), msg = page.locator("#msg");
  // Info's words never show here (row 18)
  const ours = async () => expect(await page.locator("#view").innerText()).not.toMatch(/Info tab|community team|bus times|resident(?!s' names)|every member|معلومات|فريق المجتمع|عن السكان|لا يرى السكان/);
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await page.locator("#caProEdit").click();
  await expect(page.locator("#ciList > li")).toHaveCount(4);
  const add = await page.locator("#ciAdd").boundingBox(), first = await page.locator("#ciList > li").first().boundingBox();
  expect(first.y - add.y - add.height, "the gap under Add a Page").toBeGreaterThanOrEqual(12);
  await expect(page.locator(`[data-ci="${pid(4)}"] .chip`)).toHaveText(["Programme Only", "Hidden", "Updated"]);
  await ours();

  // a new page: the reminder, nothing chosen, nothing sent without a choice
  await page.locator("#ciAdd").click();
  await expect(page.locator("#ciPrivacy li")).toHaveText(NOTE.en);
  await expect(page.locator("#ciAud legend")).toContainText("Who can read this page?");
  await expect(page.locator("#ciAud label")).toHaveText(["Everyone", "Programme Only"]);
  await expect(page.locator('input[name="ciAud"]:checked')).toHaveCount(0);
  await expect(page.locator("#ciForm ul.help li")).toHaveCount(5);   // how to write a page and its rows: bullets
  await ours();
  await lang.click();
  await expect(page.locator("#ciPrivacy li")).toHaveText(NOTE.ar);
  await ours();
  await lang.click();
  await page.locator("#ci_title_en").fill("A new page (sample)");
  await page.locator("#ci_body_en").fill("- One\n- Two");
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Programme (sample)");
  await page.locator("#ciK0").selectOption("link");
  await page.locator("#ciV0").fill("https://wa.me/971000000000");
  await page.locator("#ciSave").click();
  await expect(msg).toHaveText("Choose who can read this page.");
  await expect(page.locator('input[name="ciAud"][value="everyone"]')).toBeFocused();
  expect(sent("save")).toEqual([]);

  // the add is saved, but its answer never arrives: the next Save asks for the list first, sees the page, and adds nothing
  await page.locator('input[name="ciAud"][value="programme"]').check();
  await page.route("**/rest/v1/rpc/jc_cat_protocol_save", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    b.rpc.jc_cat_protocol_save(route.request().postDataJSON());
    return route.abort("connectionreset");
  });
  await page.locator("#ciSave").click();
  await expect(msg).toHaveText("Couldn't reach Commons. Check your connection and try again.");
  await expect(page.locator("#ci_title_en")).toHaveValue("A new page (sample)");
  await expect(page.locator("#ci_body_en")).toHaveValue("- One\n- Two");
  await expect(page.locator('input[name="ciAud"][value="programme"]')).toBeChecked();
  await page.unroute("**/rest/v1/rpc/jc_cat_protocol_save");
  b.st.once.jc_cat_protocols_programme = "RATE_LIMITED";                   // no list: still nothing sent
  await page.locator("#ciSave").click();
  await expect(page.locator("#ciSave")).toBeEnabled();
  await expect(msg).toBeVisible();
  let lists = calls.filter((c) => c.name === "jc_cat_protocols_programme").length;
  await page.locator("#ciSave").click();
  await expect(msg).toHaveText("This page is already saved. Go back to the list to see it.");
  expect(calls.filter((c) => c.name === "jc_cat_protocols_programme").length).toBe(lists + 1);
  expect(sent("save")).toEqual([]);
  expect(b.st.pages.filter((p) => p.title_en === "A new page (sample)")).toHaveLength(1);
  await expect(page.locator("#ci_title_en")).toHaveValue("A new page (sample)");
  // changed since: that page is updated, never a second one; exactly this is sent, and it's in the list at once
  const added = b.st.pages.find((p) => p.title_en === "A new page (sample)"), seen = added.updated_at;
  await page.locator("#ci_title_en").fill("Another page (sample)");
  await page.locator("#ciSave").click();
  await expect(msg).toHaveText("Saved.");
  expect(sent("save")).toEqual([{ p_id: added.id, p_seen: seen, p_mark: false, p_page: { audience: "programme", title_en: "Another page (sample)", title_ar: "", line_en: "", line_ar: "",
    body_en: "- One\n- Two", body_ar: "", rows: [{ name_en: "Programme (sample)", btns: [{ k: "link", v: "https://wa.me/971000000000" }] }] } }]);
  await expect(page.locator("#ciList > li")).toHaveCount(5);
  await expect(page.locator("#ciList > li").last()).toContainText("Another page (sample)");

  // a programme page for everyone: asked first, by name; Cancel sends nothing
  const edit = (n) => page.locator(`[data-ciedit="${pid(n)}"]`).click();
  await edit(2);
  await expect(page.locator("#ciPrivacy li")).toHaveText(NOTE.en);
  await expect(page.locator("#ciLast")).toHaveText("Last saved 20 Dec 2026");
  await ours();
  await lang.click();
  await expect(page.locator("#ciPrivacy li")).toHaveText(NOTE.ar);
  await ours();
  await lang.click();
  await page.locator('input[name="ciAud"][value="everyone"]').check();
  answer = false;
  await page.locator("#ciSave").click();
  expect(asks.splice(0)).toEqual(['Show "A cat that died (sample)" to everyone? Every neighbour will be able to read it.']);
  expect(sent("save")).toHaveLength(1);
  await expect(page.locator('input[name="ciAud"][value="everyone"]')).toBeChecked();
  answer = true;
  await page.locator("#ciSave").click();
  await expect(msg).toHaveText("Saved.");
  expect(sent("save")[1]).toMatchObject({ p_id: pid(2), p_seen: PROTOCOLS[1].updated_at, p_page: { audience: "everyone", title_en: "A cat that died (sample)" } });
  asks.length = 0;

  // someone else saved first; no connection: the typed text stays
  await edit(1);
  await lang.click();                                                      // SMF row 13: a phone number under a row, in Arabic
  const phone = await readsLtr(page.locator('[data-cirow="0"] .meta', { hasText: "+971 00 000 0000" }), "+971 00 000 0000");
  expect(phone.first, "the + stands left of the last digit").toBeLessThan(phone.last);
  expect(phone.words, "the words start on the right").toBeGreaterThan(phone.last);
  await lang.click();
  await page.locator("#ci_line_en").fill("Typed here");
  b.st.pages.find((p) => p.id === pid(1)).updated_at = "2026-12-30T09:00:00+00:00";
  await page.locator("#ciSave").click();
  await expect(msg).toHaveText("Someone else changed this page. Reload to see their version.");
  await expect(page.locator("#ci_line_en")).toHaveValue("Typed here");
  await page.locator("#ciReload").click();
  expect(asks).toEqual([]);                                                                      // for everyone already: nothing to ask

  // hide (asked, in words that fit), show, move
  await page.locator(`[data-cihide="${pid(1)}"]`).click();
  await expect(msg).toHaveText("Hidden. Only coordinators and community admins see it now.");
  expect(asks.splice(0)).toEqual(['Hide "An injured cat (sample)"? Only coordinators and community admins will see it. You can show it again later.']);
  await edit(1);
  await expect(page.locator("#ciLast")).toContainText("· hidden");
  await expect(page.locator("#ciDanger")).toContainText("Only coordinators and community admins can see this page.");
  await ours();
  await page.locator("#ciCancel").click();
  await page.locator(`[data-cihide="${pid(1)}"]`).click();
  await expect(msg).toHaveText("Shown again.");
  expect(sent("hide")).toEqual([{ p_id: pid(1), p_hidden: true }, { p_id: pid(1), p_hidden: false }]);
  await page.locator(`[data-cidown="${pid(1)}"]`).click();
  await expect(page.locator("#ciList > li").nth(1)).toHaveAttribute("data-ci", pid(1));
  await page.locator(`[data-ciup="${pid(1)}"]`).click();
  await expect(page.locator("#ciList > li").nth(0)).toHaveAttribute("data-ci", pid(1));
  expect(sent("move")).toEqual([{ p_id: pid(1), p_up: false }, { p_id: pid(1), p_up: true }]);

  // the map's words; back in the tab the list is the one just saved, not asked for again
  await edit(3);
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciK0").selectOption("dir");
  await page.locator("[data-cipin]").first().click();
  await expect(page.locator("#caProMap")).toBeVisible();
  await ours();
  await page.locator("#ciPinUse").click();
  await expect(page.locator("#ciPinState0")).toHaveText("Spot set");
  await page.locator("#ciCancel").click();
  lists = calls.filter((c) => c.name === "jc_cat_protocols_programme").length;
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#caPro .setrow")).toHaveCount(5);
  await expect(page.locator("#caPro")).toContainText("Another page (sample)");
  expect(calls.filter((c) => c.name === "jc_cat_protocols_programme").length).toBe(lists);

  // the role ended meanwhile: refused, said so, and the programme's pages are gone
  await page.locator("#caProEdit").click();
  await expect(page.locator("#ciList")).toBeVisible();
  b.st.scopes = [];
  await page.locator(`[data-ciup="${pid(2)}"]`).click();
  await expect(page.locator("#view [role=tab]")).toHaveText(["Cats", "Map", "Protocols"]);
  await expect(page.locator("[data-programme], [data-hidden], #caProEdit")).toHaveCount(0);
  await expect(msg).toBeVisible();
});

// an add whose answer never comes: arrives = the server saved it all the same
const NEW = "A new page (sample)";
async function lostAdd(page, { audience, arrives = true, rows }) {
  const b = protocolsRpc(["cats"]);
  const { calls } = await stubBackend(page, { rpc: Object.assign(member(["cats"]), b.rpc) });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await page.locator("#caProEdit").click();
  await page.locator("#ciAdd").click();
  await page.locator("#ci_title_en").fill("  " + NEW + " ");
  await page.locator("#ci_body_en").fill("- One\n- Two\n");
  await page.locator(`input[name="ciAud"][value="${audience}"]`).check();
  if (rows) {
    await page.locator("#ciRowAdd").click();
    await page.locator("#ciRn_en").fill("Programme (sample)");
    await page.locator("#ciK0").selectOption("call");
    await page.locator("#ciV0").fill("+971 00 000 0000");
    await page.locator("#ciRowDone").click();
  }
  await page.route("**/rest/v1/rpc/jc_cat_protocol_save", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    if (arrives) b.rpc.jc_cat_protocol_save(route.request().postDataJSON());
    return route.abort("connectionreset");
  });
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Couldn't reach Commons. Check your connection and try again.");
  await page.unroute("**/rest/v1/rpc/jc_cat_protocol_save");
  return { b, sent: () => calls.filter((c) => c.name === "jc_cat_protocol_save").map((c) => c.args), named: (t) => b.st.pages.filter((p) => p.title_en === t) };
}
for (const way of ["#ciCancel", "#jcBackBtn"]) test(`Protocols: an add whose answer is lost, then ${way === "#ciCancel" ? "Cancel" : "Back"}: the list shows the page`, async ({ page }) => {
  await lostAdd(page, { audience: "everyone" });
  await page.locator(way).click();
  await expect(page.locator("#ciList > li")).toHaveCount(5);
  await expect(page.locator("#ciList > li").last()).toContainText(NEW);
});
test("Protocols: an edit whose answer is lost, then Cancel: the list shows who can read it now", async ({ page }) => {
  const { b } = await lostAdd(page, { audience: "everyone", arrives: false });
  await page.locator("#ciCancel").click();
  await page.locator(`[data-ciedit="${pid(3)}"]`).click();
  await page.locator('input[name="ciAud"][value="programme"]').check();
  await page.route("**/rest/v1/rpc/jc_cat_protocol_save", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    b.rpc.jc_cat_protocol_save(route.request().postDataJSON());
    return route.abort("connectionreset");
  });
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Couldn't reach Commons. Check your connection and try again.");
  await page.locator("#ciCancel").click();
  await expect(page.locator(`[data-ci="${pid(3)}"] [data-programme]`)).toBeVisible();
});
test("Protocols: an add whose answer is lost, then changed: that page is updated, once", async ({ page }) => {
  const { sent, named } = await lostAdd(page, { audience: "everyone", rows: true });
  expect(named(NEW)).toMatchObject([{ audience: "everyone", rows: [{ btns: [{ k: "call" }] }] }]);
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-rowdel="0"]').click();                          // the number goes, and it's for the programme only
  await page.locator('input[name="ciAud"][value="programme"]').check();
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(named(NEW)).toMatchObject([{ audience: "programme", rows: [] }]);
  expect(sent()).toHaveLength(1);
  await expect(page.locator("#ciList > li")).toHaveCount(5);
});
test("Protocols: an add whose answer is lost, then opened to everyone: asked first, as for any programme page", async ({ page }) => {
  const { sent, named } = await lostAdd(page, { audience: "programme" });
  await page.locator('input[name="ciAud"][value="everyone"]').check();
  const asks = []; let answer = false;
  page.on("dialog", (d) => { asks.push(d.message()); return answer ? d.accept() : d.dismiss(); });
  await page.locator("#ciSave").click();
  await expect(page.locator("h1")).toHaveText("Edit: " + NEW);               // now known as that page
  await expect(page.locator("#ciSave")).toBeEnabled();
  expect(sent()).toEqual([]);
  answer = true;
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(asks).toEqual(Array(2).fill(`Show "${NEW}" to everyone? Every neighbour will be able to read it.`));
  expect(named(NEW)).toMatchObject([{ audience: "everyone" }]);
});
test("Protocols: an add that never arrived, and someone else's page with its name: theirs is never written over", async ({ page }) => {
  const { b, sent, named } = await lostAdd(page, { audience: "everyone", arrives: false });
  const theirs = Object.assign({}, b.st.pages[0], { id: pid(200), title_en: NEW, body_en: "Theirs (sample)." });
  b.st.pages.push(theirs);
  const was = JSON.stringify(theirs);
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("A page with this name is already there. Go back to the list and check who can read it, or change the name.");
  expect(sent()).toEqual([]);
  await page.locator("#ci_title_en").fill("My page (sample)");
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(sent()).toMatchObject([{ p_id: null, p_seen: null, p_page: { title_en: "My page (sample)" } }]);
  expect(JSON.stringify(named(NEW)[0])).toBe(was);
});

// CHT: the pages Commons supplies say so instead of "Programme Only", also after a coordinator renamed and moved one
for (const [lang, howto, own] of [["en", "Commons How To", "Programme Only"], ["ar", "دليل كومنز", "للبرنامج فقط"]]) test(`Protocols: Commons' own pages are marked, ${lang}`, async ({ page }) => {
  const HOWTO = [["How one (sample)", true, "programme"], ["Ours (sample)", false, "programme"], ["How two (sample)", true, "everyone"]]
    .map(([title_en, mark, audience], n) => proPage({ id: pid(300 + n), sort: n + 1, title_en, howto: mark, audience, body_en: "Sample text." }));
  const scopes = ["cats"], b = protocolsRpc(scopes, { pages: HOWTO });
  await stubBackend(page, { rpc: Object.assign(member(scopes), b.rpc) });
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  const row = (n) => page.locator("#caPro .setrow").nth(n).locator(".head .chip");
  await expect(row(0)).toHaveText(howto);
  await expect(row(1)).toHaveText(own);
  await expect(page.locator("#caPro .setrow").nth(2)).toBeVisible();
  await expect(row(2)).toHaveCount(0);                                       // for everyone: no label, wherever it came from
  await page.locator("#caPro .setrow").first().click();
  await expect(page.locator("#view [data-programme]")).toHaveText(howto);
  await page.locator("#jcBackBtn").click();
  await page.locator("#caProEdit").click();
  const ci = (n) => page.locator(`[data-ci="${pid(300 + n)}"]`);
  await expect(ci(0).locator("[data-programme]")).toHaveText(howto);
  await expect(ci(1).locator("[data-programme]")).toHaveText(own);
  await page.locator(`[data-ciedit="${pid(300)}"]`).click();
  await page.locator("#ci_title_en").fill("Renamed (sample)");
  await page.locator("#ciSave").click();
  await expect(ci(0)).toContainText("Renamed (sample)");
  await page.locator(`[data-ciup="${pid(301)}"]`).click();
  await expect(page.locator("#ciList > li").nth(1)).toContainText("Renamed (sample)");
  await expect(ci(0).locator("[data-programme]")).toHaveText(howto);
  scopes[0] = "cats_vol";                                                    // and as a volunteer reads it
  await page.goto("cats/?tab=protocols");
  await expect(page.locator("#caPro .setrow .nm")).toHaveText(["Ours (sample)", "Renamed (sample)", "How two (sample)"]);
  await expect(row(1)).toHaveText(howto);
});

// a coordinator refused while writing: still a volunteer = the volunteer's pages; the account can't be read = the residents'
for (const [what, account] of [["now a volunteer", true], ["the account can't be read", false]]) test(`Protocols: a coordinator refused while writing, ${what}`, async ({ page }) => {
  const scopes = ["cats"], b = protocolsRpc(scopes), rpc = Object.assign(member(scopes), b.rpc), me = rpc.jc_me_get;
  let down = false;
  rpc.jc_me_get = (a, c) => (down && !account ? raise("UNKNOWN") : me(a, c));
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await page.locator("#caProEdit").click();
  await expect(page.locator("#ciList > li")).toHaveCount(4);
  scopes[0] = "cats_vol"; down = true;
  await page.locator(`[data-ciup="${pid(2)}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Only Cats coordinators and community admins can change this.");
  await expect(page.locator("#view [role=tab]")).toHaveText(account ? ["Cats", "Activity", "Reports", "Map", "Protocols"] : ["Cats", "Map", "Protocols"]);
  await expect(page.locator("#caPro .setrow")).toHaveCount(account ? 3 : 2);
  await expect(page.locator("[data-programme]")).toHaveCount(account ? 1 : 0);
  await expect(page.locator("[data-hidden], #caProEdit")).toHaveCount(0);
  await page.locator("#caTab_cats").click();                                // said once: gone with the tab
  await page.locator("#caTab_protocols").click();
  await expect(page.locator("#caPro")).toBeVisible();
  await expect(page.locator("#msg")).toHaveText("");
});

// the editor's list is refused after it was left, with a form open: the form stays, and Protocols gets this person's pages
for (const [what, left, n] of [["now a volunteer", ["cats_vol"], 3], ["no role left", [], 2]]) test(`Protocols: a coordinator refused with a form open, ${what}`, async ({ page }) => {
  const scopes = ["cats"], b = protocolsRpc(scopes);
  await stubBackend(page, { rpc: Object.assign(member(scopes), b.rpc) });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await expect(page.locator("#caPro .setrow")).toHaveCount(4);
  let refuse; const gate = new Promise((r) => { refuse = r; });
  b.st.once.jc_cat_protocols_programme = async () => { await gate; return raise("NOT_ADMIN"); };
  await page.locator("#caProEdit").click();
  await page.locator("#jcBackBtn").click();
  await page.locator("#caTab_cats").click();
  await page.locator("#rpOpen").click();
  await page.locator("#rpNote").fill("Typed here");
  await expect(page.locator("#caProLine")).toBeVisible();
  scopes.splice(0, 1, ...left);
  const answered = page.waitForResponse(/rpc\/jc_cat_protocols_programme/);
  refuse(); await answered; await settle(page);
  await expect(page.locator("#rpNote")).toHaveValue("Typed here");
  await expect(page.locator("#caProLine")).toBeVisible();
  await page.locator("#caProOpen").click();
  await expect(page.locator("#caPro .setrow")).toHaveCount(n);
  await expect(page.locator("[data-programme]")).toHaveCount(n - 2);
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#rpNote")).toHaveValue("Typed here");
  await page.locator("#jcBackBtn").click();                                 // out of the form: no Edit Pages either
  await page.locator("#caTab_protocols").click();
  await expect(page.locator("#caPro .setrow")).toHaveCount(n);
  await expect(page.locator("#caProEdit")).toHaveCount(0);
});

// contract row 20, in Cats: Info's cases are in admin-info.spec.js
test("Protocols: a new version of the app while a page is written: the banner, no reload", async ({ page }) => {
  let polls = 0, deployed = false, loads = 0;
  await page.route("**/cats/protocols.js", (route) => {                     // before the page opens: its first check is what the later ones are compared with
    if (route.request().method() !== "HEAD") return route.fallback();
    polls++;
    return route.fulfill({ status: 200, headers: { etag: deployed ? '"v2"' : '"v1"' }, body: "" });
  });
  await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
  await stubBackend(page, { rpc: Object.assign(member(["cats"]), protocolsRpc(["cats"]).rpc) });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await page.locator("#caProEdit").click();
  await page.locator("#ciAdd").click();
  await page.locator("#ci_title_en").fill("Typed name");
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Row one");
  await page.locator("#ciRowDone").click();
  page.on("load", () => { loads++; });
  await expect.poll(() => polls, { timeout: 10000 }).toBeGreaterThanOrEqual(2);
  await expect(page.locator("#jcUpdate")).toHaveCount(0);
  deployed = true;
  await expect(page.locator("#jcUpdate")).toBeVisible();
  expect(loads).toBe(0);
  await expect(page.locator("#ci_title_en")).toHaveValue("Typed name");
  await expect(page.locator("#ciRows")).toContainText("Row one");
});

// contract row 18: the words around hiding and the map, the same for a page for everyone and for a Programme Only one
const EDW = {
  en: { ask: (t) => `Hide "${t}"? Only coordinators and community admins will see it. You can show it again later.`, hidden: "Hidden. Only coordinators and community admins see it now.", shown: "Shown again.",
    panel: "Hide this page. Only coordinators and community admins will see it, and you can show it again later.", panelHidden: "Only coordinators and community admins can see this page.",
    map: "Move the map until the pin sits on the place. Directions lead there." },
  ar: { ask: (t) => `إخفاء "${t}"؟ لن يراها إلا المنسّقون ومشرفو المجتمع. يمكنك إظهارها لاحقاً.`, hidden: "أُخفيت. لا يراها الآن إلا المنسّقون ومشرفو المجتمع.", shown: "ظهرت من جديد.",
    panel: "أخفِ هذه الصفحة. لن يراها إلا المنسّقون ومشرفو المجتمع، ويمكنك إظهارها لاحقاً.", panelHidden: "لا يرى هذه الصفحة إلا المنسّقون ومشرفو المجتمع.",
    map: "حرّك الخريطة حتى يقع الدبوس على المكان. توصل الاتجاهات إليه." },
};
for (const lang of ["en", "ar"]) for (const [who, p] of [["everyone", PROTOCOLS[0]], ["the programme", PROTOCOLS[1]]]) test(`Protocols: the words on hiding and on the map, a page for ${who} (${lang})`, async ({ page }) => {
  const w = EDW[lang], asks = [], name = (lang === "ar" && p.title_ar) || p.title_en;
  await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
  await stubBackend(page, { rpc: Object.assign(member(["cats"]), protocolsRpc(["cats"]).rpc) });
  page.on("dialog", (d) => { asks.push(d.message()); return d.accept(); });
  await signIn(page);
  await page.goto("cats/?tab=protocols");
  await page.locator("#caProEdit").click();
  const open = () => page.locator(`[data-ciedit="${p.id}"]`).click();
  await open();
  await expect(page.locator("#ciDanger p")).toHaveText(w.panel);
  await page.locator("#ciHidePage").click();
  await expect(page.locator("#msg")).toHaveText(w.hidden);
  expect(asks).toEqual([w.ask(name)]);
  await open();
  await expect(page.locator("#ciDanger p")).toHaveText(w.panelHidden);
  await page.locator("#ciHidePage").click();
  await expect(page.locator("#msg")).toHaveText(w.shown);
  expect(asks).toHaveLength(1);
  await open();
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciK0").selectOption("dir");
  await page.locator("[data-cipin]").first().click();
  await expect(page.locator("#view .panel .help").first()).toHaveText(w.map);
});

test("Arabic: the page and its role line", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(page, { rpc: member(["cats_vol"]) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("h1")).toHaveText("قطط المجتمع");
  await expect(page.locator("#caRole")).toHaveText("أنت متطوع في هذا البرنامج.");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

// the Admins screen: the community admin's view of the per-scope lists
function adminsBackend(cfg, acceptable) {
  const ab = adminBackend({ scopes: acceptable ? [] : ["community"] });
  const st = ab.st;
  const links = {};
  return Object.assign({}, ab.rpc, {
    jc_config_get: () => ok(cfg),
    jc_module_admins_list: (a) => (st.scopes.includes("community") ? ok({ scope: a.p_scope, admins: [], links: links[a.p_scope] || [] }) : raise("NOT_ADMIN")),
    jc_module_admin_link_create: (a) => {
      links[a.p_scope] = [{ id: "l-" + a.p_scope, created_at: "2026-11-18T09:00:00Z", expires_at: "2026-11-21T09:00:00Z" }];
      return ok({ token: "TOKEN_" + a.p_scope + "_abcdefghijklmnop", scope: a.p_scope, expires_at: "2026-11-21T09:00:00Z" });
    },
    jc_module_admin_accept: (a) => {
      const s = (acceptable || {})[a.p_token];
      if (!s) return raise("BAD_LINK");
      st.scopes = st.scopes.concat([s]);
      return ok({ scope: s });
    },
  });
}

test("Admins screen: Cats coordinators and volunteers listed only while Cats is on; a volunteer link", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: adminsBackend(CATS_ON) });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#adOpen").click();
  await expect(page.locator("h2.group")).toHaveText(["Community admins", "Event organizers", "Bookings admins", "Pets admins",
                                                     "Cats coordinators", "Cats volunteers"]);
  await expect(page.locator('[data-scope="cats_vol"] .help').first()).toContainText("No Organizer Tools");
  await page.locator('[data-admake="cats_vol"]').click();
  await expect(page.locator('[data-adurl="cats_vol"]')).toContainText("#admininvite=TOKEN_cats_vol_");
  expect(calls.filter((c) => c.name === "jc_module_admin_link_create").pop().args).toEqual({ p_scope: "cats_vol" });
});

test("Admins screen with Cats off: no Cats levels while nobody holds one", async ({ page }) => {
  await stubBackend(page, { rpc: adminsBackend(CONFIG) });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#adOpen").click();
  await expect(page.locator("h2.group")).toHaveCount(4);
});

test("Admins screen with Cats off: a volunteer still holding the role is listed and removable", async ({ page }) => {
  const VOL = { user_id: "u-5", name: "Mona", village: "ain-al-maha", type: "villa", building: null, number: "5",
                granted_at: "2026-11-18T10:00:00Z", last_used_at: "2026-11-18T10:00:00Z", via: ["invite"], idle: false };
  const rpc = adminsBackend(CONFIG);
  const list = rpc.jc_module_admins_list;
  rpc.jc_module_admins_list = (a, c) => (a.p_scope === "cats_vol" ? ok({ scope: "cats_vol", admins: [VOL], links: [] }) : list(a, c));
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#adOpen").click();
  await expect(page.locator("h2.group")).toHaveText(["Community admins", "Event organizers", "Bookings admins", "Pets admins", "Cats volunteers"]);
  await expect(page.locator('[data-adrm="cats_vol"][data-user="u-5"]')).toBeVisible();
});

test("accepting a Cats volunteer invite names the role and points to the Cats page", async ({ page }) => {
  await stubBackend(page, { rpc: adminsBackend(CATS_ON, { [TOKEN]: "cats_vol" }) });
  await signIn(page);
  await page.goto("admin/#admininvite=" + TOKEN);
  await page.locator("#invYes").click();
  await expect(page.locator("#msg")).toHaveText("Done. You've joined the Cats volunteers.");
  await expect(page.locator("#invGo")).toHaveText("Open Cats");
  await expect(page.locator("#invGo")).toHaveAttribute("href", "../cats/");
});

// ---------- CC-2: areas + feeding stations ----------
test("a resident sees public stations only: no Station ID, notes, people or editors; never asks for the programme", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: member([]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  const card = page.locator(`.caStation[data-station="${S1}"]`);
  await expect(card).toContainText("Behind the souk");
  await expect(card.locator(".meta").first()).toHaveText("Souk");                           // DS-4c: area on the card
  await expect(card).not.toContainText("S-001");
  await expect(card.getByRole("link", { name: "Directions" })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator("[data-edit], #caAdd, [data-private], .caPeople, .caNotes")).toHaveCount(0);
  expect(calls.some((c) => c.name === "jc_cat_programme")).toBe(false);
});

test("a volunteer sees every station (private ones too) with who feeds there, but no editors", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats_vol"]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();                         // CC-3: Cats is the first tab
  const s2 = page.locator(`.caStation[data-station="${S2}"]`);
  await expect(s2).toContainText("S-002 · Next door");
  await expect(s2.locator("[data-private]")).toHaveText("Private location");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-volunteer-stations.png", fullPage: true });
  await expect(s2.locator('[data-role="lead"]')).toHaveText("Lead: Vera");
  await expect(s2.locator('[data-role="backup"]')).toHaveText("Backups: Cora");
  await expect(s2.locator(".caNotes")).toHaveText("Ring twice");
  await expect(page.locator("[data-edit], #caAdd, #caTab_areas")).toHaveCount(0);
});

for (const lang of ["en", "ar"]) test(`ME: station picker shows masked email under each name, once when there is no name (${lang})`, async ({ page }) => {
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const rpc = member(["cats"]);
  const prog = progFor(true);
  prog.people = [{ user_id: CORA, scope: "cats", name: "Cora", email_masked: "c•••@gmail.com" },
                 { user_id: VERA, scope: "cats_vol", name: "v•••@outlook.com", email_masked: "v•••@outlook.com" }];
  rpc.jc_cat_programme = () => ok(prog);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  await page.locator("#caTab_stations").click();
  await page.locator("#caAdd").click();
  const cora = page.locator(`#caWho label:has([data-person="${CORA}"])`);
  const vera = page.locator(`#caWho label:has([data-person="${VERA}"])`);
  await expect(cora.locator(".lblsub")).toHaveText("c•••@gmail.com");
  await expect(cora.locator(".lblsub")).toHaveAttribute("dir", "ltr");
  await expect(cora).toContainText("Cora");
  await expect(cora.locator(".lblsub")).toHaveCSS("text-align", lang === "ar" ? "right" : "start");   // lines up with the name
  await expect(vera.locator(".lblsub")).toHaveCount(0);                    // name is already the masked email
  await expect(vera).toContainText("v•••@outlook.com");
  if (process.env.SHOT_DIR) await page.locator("#caWho").screenshot({ path: process.env.SHOT_DIR + "/me-cats-picker-" + lang + ".png" });
});

test("a coordinator adds a station: area, pin, private choice all required; the server gets exactly the form", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5333, longitude: 54.4333 });
  const rpc = member(["cats"]);
  let sent = null;
  rpc.jc_cat_station_save = (a) => { sent = a; return ok(progFor(true)); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();                         // CC-3: Cats is the first tab
  await page.locator("#caAdd").click();
  await expect(page.locator("h1")).toHaveText("New feeding station");
  await page.locator("#caSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose an area.");
  await page.locator("#caArea").selectOption(A_SEEF);
  await page.locator("#caSave").click();
  await expect(page.locator("#msg")).toHaveText("Add the station's location pin.");
  await page.locator("#caWAdd").click();
  await expect(page.locator("#caWOk")).toBeEnabled();
  await page.locator("#caWOk").click();
  await expect(page.locator("#caWPos")).toContainText("Location pin set.");
  await expect(page.locator("#caWClear")).toHaveCount(0);                 // required: a set pin can only be moved
  await page.locator("#caSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose who can see this station.");
  await page.locator("#caLandmark").fill("Upper terraces");
  await page.locator("#caNotes").fill("Gate code from the lead");
  await page.locator("#caSecRef").fill(" SEC\n20\n");                     // CC-9: a pasted line break becomes a space
  await page.locator('input[name="caVis"][value="private"]').check();
  await page.locator(`[data-person="${VERA}"]`).selectOption("lead");
  await page.locator("#caSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(sent.p_station).toBeNull();
  expect(sent.p_fields).toMatchObject({ area_id: A_SEEF, landmark: "Upper terraces", access_notes: "Gate code from the lead", security_ref: "SEC 20",
                                        private: true, people: [{ user_id: VERA, role: "lead" }] });
  expect(Math.abs(sent.p_fields.lat - 24.5333)).toBeLessThan(0.001);
  expect(Math.abs(sent.p_fields.lng - 54.4333)).toBeLessThan(0.001);
});

test("a coordinator edits a station: its people pre-chosen, earlier locations listed, two leads refused", async ({ page }) => {
  const rpc = member(["cats"]);
  const sent = [];
  let refuse = true;
  rpc.jc_cat_station_save = (a) => { if (refuse) return raise("RUNS_COMMONS"); sent.push(a); return ok(progFor(true)); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();                         // CC-3: Cats is the first tab
  await page.locator(`[data-edit="${S2}"]`).click();
  await expect(page.locator("h1")).toHaveText("Edit S-002");
  await expect(page.locator(`[data-person="${VERA}"]`)).toHaveValue("lead");
  await expect(page.locator('input[name="caVis"][value="private"]')).toBeChecked();
  await expect(page.locator("#caMoves li")).toHaveCount(1);
  await expect(page.locator("#caMoves li")).toContainText("A villa");
  await expect(page.locator("#caSecRef")).toHaveValue("SEC-14");           // CC-9: another change keeps it
  const wide = page.viewportSize();                                        // the longest one shows in full on the smallest phone
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = async (when) => expect(await page.locator("#caSecRef").evaluate((x) => [x.scrollWidth <= x.clientWidth, x.scrollHeight <= x.clientHeight]), when).toEqual([true, true]);
  const LONG = "GATE-HOUSE-NORTH-14/B-MARFAA-WEST-000001";
  await page.locator("#caSecRef").fill(LONG); await fits("typed");
  await page.addStyleTag({ content: "#caSecRef{font-size:26px}" });        // and with letters so large that two lines aren't enough
  await page.locator("#caSecRef").fill(LONG); await fits("typed, large letters");
  await page.locator(`[data-person="${CORA}"]`).selectOption("lead");
  await page.locator("#caSave").click();
  await expect(page.locator("#msg")).toHaveText("A station has one lead.");
  expect(sent).toHaveLength(0);
  await page.locator(`[data-person="${CORA}"]`).selectOption("feeder");
  await page.locator("#caSave").click();                                 // RMV: they left out the person who runs Commons
  await expect(page.locator("#msg")).toHaveText("This person runs Commons. Another admin can't remove them or take away their roles.");
  await expect(page.locator(`[data-person="${CORA}"]`)).toHaveValue("feeder");   // the form keeps what was chosen
  await expect(page.locator("#caSecRef")).toHaveValue(LONG); await fits("drawn with it, nothing typed");
  await page.locator("#caSecRef").fill("SEC-14"); await page.setViewportSize(wide);
  refuse = false;
  await page.locator("#caSecRef").press("Enter");                         // CC-9: Enter saves, as in the fields around it
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(sent[0]).toMatchObject({ p_station: S2, p_fields: { area_id: A_SEEF, lat: 24.5401, lng: 54.4401, private: true, security_ref: "SEC-14",
    people: [{ user_id: VERA, role: "lead" }, { user_id: CORA, role: "feeder" }] } });
});

test("a coordinator's Areas tab: add, rename, archive; the server's refusal is said in words", async ({ page }) => {
  const rpc = member(["cats"]);
  const sent = [];
  rpc.jc_cat_area_save = (a) => { sent.push(a); return a.p_archived ? raise("AREA_IN_USE") : ok(progFor(true)); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_areas").click();
  await expect(page.locator(".caArea")).toHaveCount(2);
  await page.locator("#caAreaNew").fill("  Maha ");
  await page.locator("#caAreaAdd").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  // the name is plain text until Rename is tapped (Zee 2026-11-18); Cancel puts it back untouched
  await expect(page.locator("[data-aname]")).toHaveCount(0);
  await page.locator(`[data-arename="${A_SOUK}"]`).click();
  await expect(page.locator(`[data-aname="${A_SOUK}"]`)).toBeFocused();
  await expect(page.locator(`[data-aarch="${A_SOUK}"]`)).toHaveCount(0);
  await page.locator(`[data-aname="${A_SOUK}"]`).fill("Typo");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-area-rename.png", fullPage: true });
  await page.locator(`[data-acancel="${A_SOUK}"]`).click();
  await expect(page.locator("[data-aname]")).toHaveCount(0);
  await expect(page.locator(`[data-arename="${A_SOUK}"]`)).toBeFocused();
  await page.locator(`[data-arename="${A_SOUK}"]`).click();
  await page.locator(`[data-aname="${A_SOUK}"]`).fill("Old Souk");
  await page.locator(`[data-asave="${A_SOUK}"]`).click();
  await expect(page.locator("[data-aname]")).toHaveCount(0);
  await expect(page.locator(`[data-arename="${A_SOUK}"]`)).toBeFocused();
  await page.locator(`[data-aarch="${A_SEEF}"]`).click();
  await expect(page.locator("#msg")).toHaveText("This area still has stations. Move or archive them first.");
  expect(sent).toEqual([{ p_area: null, p_name: "Maha", p_archived: null }, { p_area: A_SOUK, p_name: "Old Souk", p_archived: null },
                        { p_area: A_SEEF, p_name: null, p_archived: true }]);
});

test("nothing touches: area cards, the help line, and Save / Cancel each have space between them", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats"]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_areas").click();
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-areas.png", fullPage: true });
  const gap = async (a, b) => { const x = await a.boundingBox(), y = await b.boundingBox(); return y.y - (x.y + x.height); };
  const panel = page.locator('[role="tabpanel"]');
  expect(await gap(panel.locator("> p.help").first(), page.locator(".caArea").first())).toBeGreaterThanOrEqual(8);
  expect(await gap(page.locator(".caArea").nth(0), page.locator(".caArea").nth(1))).toBeGreaterThanOrEqual(8);
  const btns = page.locator(".caArea").first().locator("button");
  const r = await btns.nth(0).boundingBox(), r2 = await btns.nth(1).boundingBox();
  expect(r2.x - (r.x + r.width)).toBeGreaterThanOrEqual(6);
  await page.locator("#caTab_stations").click();
  await page.locator(`[data-edit="${S1}"]`).click();
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-station-editor.png", fullPage: true });
  const s = await page.locator("#caSave").boundingBox(), c = await page.locator("#caCancel").boundingBox();
  expect(Math.abs(c.x - (s.x + s.width))).toBeGreaterThanOrEqual(6);
});

test("leaving the station editor while Find Me is still looking: no error on the next screen; Move pin keeps focus", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats"]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();                         // CC-3: Cats is the first tab
  await page.locator(`[data-edit="${S1}"]`).click();
  await page.locator("#caWMove").click();
  await expect(page.locator("#caWHelp")).toBeFocused();                          // review L2
  await page.locator("#caWCancel").click();
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => { window.lateFail = () => bad({ code: 1 }); }; });
  await page.locator("#caWMove").click();
  await page.locator("#locateBtn").click();
  await page.locator("#caCancel").click();
  await expect(page.locator(".caStation").first()).toBeVisible();
  await page.evaluate(() => window.lateFail());
  await expect(page.locator("#msg")).toHaveText("");                             // review M1
});

// ---------- CC-3: the cat register ----------
async function smallJpeg(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 400; c.height = 300;
    const g = c.getContext("2d"); g.fillStyle = "#c58b4b"; g.fillRect(0, 0, 400, 300); g.fillStyle = "#fff"; g.fillRect(50, 50, 120, 90);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  return { name: "cat.jpg", mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") };
}

test("a resident sees the cats (resident view only), searches, opens a cat; never asks for the register", async ({ page }) => {
  const rpc = member([]);
  // a server slip must not reach the screen: programme-only keys and a merged record in the resident list are ignored
  rpc.jc_cats_public = () => ok({ cats: [Object.assign({}, PUB.cats[0], { old_id: "JB-07", status_source: "Lead feeder", status_log: [{ status: "clinic", on: "2026-11-10" }] }),
                                         PUB.cats[1]] });
  // RB3-g: Caramel's photo first waits for its address, then can't be loaded
  let give; const wait = new Promise((r) => { give = r; }); let signed = 0;
  const storage = { image: () => null, sign: async (bucket, a) => { await wait; return ok(a.paths.map((p) => ({ path: p, signedURL: "/object/sign/" + bucket + "/" + p + "?token=t" + (++signed), error: null }))); } };
  const { calls } = await stubBackend(page, { rpc, storage });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator(".ptcard")).toHaveCount(2);
  const tile = page.locator(`[data-cat="${K1}"] .ptph`);
  expect(await placeholder(tile), "still loading").toBe("cats");
  expect(await placeholder(page.locator(`[data-cat="${K2}"] .ptph`)), "no photo").toBe("cats");
  give();
  await expect.poll(() => calls.filter((c) => c.name === "image").length).toBe(2);               // tried, then once more
  await expect(tile.locator("img")).toHaveCount(0);
  await expect(tile.locator("svg")).toBeVisible();
  expect(await placeholder(tile), "couldn't be loaded").toBe("cats");
  // RQT: above the cats, the report button, its explanation under it, and the offer to volunteer beside it (Zeeshan 2027-01-02)
  await expect(page.locator("#caPanel h2")).toHaveText(["Missing now"]);
  const [list, btn, why, vol, first] = await Promise.all(["#caCats", "#rpOpen", "#rpCtaHelp", "#caVolunteer", "#caMissingHead"].map((s) => page.locator(s).boundingBox()));
  // equal halves, unless a wide font makes one label need more than its half (.row .btn): then that one is as wide as its label
  const needs = await page.locator("#rpOpen").evaluate((n) => { const w = n.style.width; n.style.cssText = "flex:none; width:max-content"; const r = n.getBoundingClientRect().width; n.style.cssText = ""; n.style.width = w; return r; });
  expect(Math.abs(btn.width - Math.max((list.width - 8) / 2, needs)), "half the row, or its own label's width").toBeLessThan(1);
  expect(Math.abs(btn.y - vol.y), "on one line").toBeLessThan(1);
  expect(vol.x).toBeGreaterThanOrEqual(btn.x + btn.width + 8);
  expect(Math.abs(vol.x + vol.width - (list.x + list.width)), "the two fill the list's width").toBeLessThan(1);
  expect(why.y).toBeGreaterThan(btn.y + btn.height);
  expect(first.y - (why.y + why.height)).toBeGreaterThanOrEqual(8);
  await expect(page.locator("#rpOpen, #caVolunteer")).toHaveCount(2);
  await expect(page.locator("#rpCtaHelp")).toHaveText("Seen a cat that isn't in the list? Tell the Cats coordinators.");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-resident-list.png", fullPage: true });
  await expect(page.locator(`[data-cat="${K2}"]`)).toContainText("C-002");             // no name: the Cat ID
  await expect(page.locator(`[data-cat="${K2}"]`)).toContainText("Missing");
  await expect(page.locator(`[data-cat="${K2}"] [data-prov]`)).toHaveText("Provisional ID");
  await expect(page.locator("#caQ")).toHaveAttribute("placeholder", "Search name, Cat ID or coat");   // residents never get old IDs
  await page.locator("#caQ").fill("socks");
  await expect(page.locator(".ptcard")).toHaveCount(1);
  await page.locator("#caQ").fill("nothing like it");
  await expect(page.locator("#caCatsNone")).toHaveText("No cat matches that search.");
  await expect(page.locator("#rpOpen")).toBeVisible();
  await page.locator("#caQ").fill("");
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("h1")).toHaveText("Caramel");
  expect(await page.locator("#view h1 svg.hdico").count(), "HDR-b: a cat's own page keeps a plain heading").toBe(0);
  await expect(page.locator("#caStory")).toHaveText("Very gentle, loves cuddles.");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-resident-cat.png", fullPage: true });
  await expect(page.locator("#caPage")).toContainText("Ear-Tipped");
  await expect(page.locator("#caPage")).toContainText("Sterilised");
  // DS-4a: one photo beside the name (the hero); it opens the viewer with every photo
  await expect(page.locator(".pthero [data-view]")).toHaveCount(1);
  expect(JSON.parse(await page.locator(".pthero [data-view]").getAttribute("data-view"))).toHaveLength(2);
  // tester 2026-12-10: the hero says there is more than one photo
  await expect(page.locator(".pthero .ptcount")).toHaveText("1 of 2");
  await expect(page.locator(".pthero [data-view]")).toHaveAttribute("aria-label", "View photo, 1 of 2");
  await expect(page.locator(".pthero .ptph img"), "the photo here can't be loaded").toHaveCount(0);
  expect(await placeholder(page.locator(".pthero .ptph"))).toBe("cats");
  await page.locator(".pthero [data-view]").click();
  expect(await placeholder(page.locator("#jcPhotoView .ptph.full")), "full screen").toBe("cats");
  await page.locator("#pvClose").click();
  await expect(page.locator("#caEditCat, #caHist, #caPg_log")).toHaveCount(0);
  await expect(page.locator("#caPage")).not.toContainText("Also filed as");
  await expect(page.locator("body")).not.toContainText("JB-07");
  await expect(page.locator("body")).not.toContainText("Lead feeder");
  expect(calls.some((c) => c.name === "jc_cat_register" || c.name === "jc_cat_programme")).toBe(false);
  await page.locator("#jcBackBtn").click();
  await expect(page.locator(".ptcard")).toHaveCount(2);
});

test("a volunteer reads the full record (old ID, station, TNVR, history) but gets no editor and no merged records", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats_vol"]) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("#caTab_cats")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#caAddCat, [data-unmerge]")).toHaveCount(0);
  await expect(page.locator("#caQ")).toHaveAttribute("placeholder", "Search name, Cat ID, old ID or coat");
  await page.locator("#caQ").fill("JB-07");                                                    // old ID is searchable
  await expect(page.locator("#caCats .ptcard")).toHaveCount(1);                                // (the missing group stays on top)
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("#caPage")).toContainText("JB-07");
  await expect(page.locator("#caPage")).toContainText(/S-001\u00a0· \u2068?Behind the souk/);
  await expect(page.locator("#caPage")).toContainText("Returned");
  await expect(page.locator("#caPage")).toContainText("Clinic card");
  await expect(page.locator("#caHist li")).toHaveCount(2);
  await expect(page.locator("#caHist li").nth(1)).toContainText("C-003");
  await expect(page.locator("#caFacts")).toContainText("Also filed as");
  await expect(page.locator("#caFacts")).toContainText(/C-003\u00a0· \u2068?Caramel 2/);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-volunteer-cat.png", fullPage: true });
  await expect(page.locator("#caEditCat")).toHaveCount(0);
});

test("a coordinator adds a cat: name or coat required, the server gets the form, then photos can be added", async ({ page }) => {
  const rpc = member(["cats"]);
  let sent = null;
  const K4 = "dddddddd-0000-4000-8000-000000000004";
  rpc.jc_cat_save = (a) => {
    sent = a;
    const r = regFor(true);
    r.cats.push(Object.assign({}, r.cats[1], { id: K4, code: "C-004", name: "Gwen", photos: [], own_photos: [] }));
    return ok(r);
  };
  rpc.jc_cat_photo_begin = (a) => ok({ bucket: "pet-photos", path: "e2e/c/" + a.p_cat + "/new.jpg", expires_in_seconds: 900 });
  rpc.jc_cat_photo_commit = () => ok(regFor(true));
  const { calls } = await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caAddCat").click();
  await expect(page.locator("h1")).toHaveText("New cat");
  await expect(page.locator("#caCatPriv")).toContainText("seen by the programme only");
  await expect(page.locator("#caPhotoHelp")).toHaveText("Save the cat first, then add its photos.");
  await page.locator("#caCatSave").click();
  await expect(page.locator("#msg")).toHaveText("Give the cat a name or describe its coat.");
  expect(sent).toBeNull();
  await page.locator("#caCName").fill(" Gwen ");
  await page.locator("#caCOld").fill("JB-12");
  await page.locator("#caCArea").selectOption(A_SOUK);
  await page.locator("#caCStation").selectOption(S1);
  await page.locator('[data-pill="ear_tip"][data-v="present"]').click();              // DS-4b: pills (D7)
  await page.locator("#caCSide").selectOption("right");
  await page.locator("#caCStatus").selectOption("foster");
  await page.locator("#caCStOn").fill("2026-11-12");
  await page.locator("#caCatSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved. You can add photos now.");
  expect(sent.p_cat).toBeNull();
  // DS-4 premortem #1: the exact payload, every field (the editor's rebuild must not drop or rename one)
  expect(sent.p_fields).toEqual({ name: "Gwen", old_id: "JB-12", coat: null, story: null, status_source: null, sterilised_source: null,
    team_note: null, tnvr_place: null, sex: "unknown", life_stage: "unknown", status: "foster", ear_tip: "present", sterilised: "unknown", tnvr: "none",
    ear_side: "right", status_on: "2026-11-12", tnvr_on: null, area_id: A_SOUK, station_id: S1, confirmed: false, chip: "unscanned", chip_number: null });
  await expect(page.locator("h1")).toHaveText("Edit C-004");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-coordinator-editor.png", fullPage: true });
  await page.locator("#caPhotoIn").setInputFiles(await smallJpeg(page));
  await expect(page.locator("#msg")).toHaveText("Photo added.");
  const order = calls.filter((c) => /^jc_cat_photo_/.test(c.name) || c.name === "upload").map((c) => c.name);
  expect(order).toEqual(["jc_cat_photo_begin", "upload", "jc_cat_photo_commit"]);
  expect(calls.filter((c) => c.name === "jc_cat_photo_commit").pop().args).toEqual({ p_cat: K4, p_path: "e2e/c/" + K4 + "/new.jpg" });
});

// Measured in one step: the page redraws when the reports' count arrives, and a boundingBox() in that moment is null.
const tops = (page, ...sels) => page.evaluate((ss) => ss.map((s) => {
  const el = document.querySelector(s);
  if (!el?.getClientRects().length) throw new Error(`${s} is missing or hidden`);
  return el.getBoundingClientRect().top;
}), sels);

test("a coordinator edits, removes a photo, merges a duplicate and undoes a merge", async ({ page }) => {
  const rpc = member(["cats"]);
  const sent = [];
  for (const n of ["jc_cat_save", "jc_cat_photo_remove", "jc_cat_merge", "jc_cat_unmerge"]) rpc[n] = (a) => { sent.push([n, a]); return ok(regFor(true)); };
  await stubBackend(page, { rpc });
  let dialogs = 0, answer = false;
  page.on("dialog", (d) => { dialogs++; return answer ? d.accept() : d.dismiss(); });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator(`[data-merged="${K3}"]`)).toContainText("Merged into C-001");
  const [mergedY, reportY] = await tops(page, `[data-merged="${K3}"]`, "#rpOpen");
  expect(reportY, "the report button after the merged cats").toBeGreaterThan(mergedY);
  await page.locator(`[data-unmerge="${K3}"]`).click();                                         // dismissed: nothing sent
  await expect.poll(() => dialogs).toBe(1);
  expect(sent).toHaveLength(0);
  answer = true;
  await page.locator(`[data-unmerge="${K3}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Merge undone.");
  await page.locator(`[data-cat="${K2}"]`).click();
  await page.locator("#caEditCat").click();
  await expect(page.locator("h1")).toHaveText("Edit C-002");
  await expect(page.locator("#caCSide")).toBeHidden();                                          // no ear tip, no side
  await page.locator("#caCConf").check();
  await page.locator("#caCatSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  await expect(page.locator("h1")).toHaveText("C-002");                                          // back on the cat's page
  await page.locator(`#jcBackBtn`).click();
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caEditCat").click();
  await expect(page.locator("[data-phrm]")).toHaveCount(2);
  for (const p of [PH1, PH2]) expect(await placeholder(page.locator(`#caPhotoBox [data-photo="${p}"]`)), "the editor's photos").toBe("cats");
  await page.locator(`[data-phrm="${PH2}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Photo removed.");
  await page.locator("#caMergeBtn").click();
  await expect(page.locator("#msg")).toHaveText("Choose the cat to merge into.");
  await page.locator("#caMergeTo").selectOption(K2);
  await page.locator("#caMergeBtn").click();
  await expect(page.locator("#msg")).toHaveText("Merged.");
  await expect(page.locator("h1")).toHaveText("C-002");                                          // lands on the surviving cat
  expect(dialogs).toBe(4);                                                                       // unmerge ×2, remove, merge
  expect(sent.map((x) => x[0])).toEqual(["jc_cat_unmerge", "jc_cat_save", "jc_cat_photo_remove", "jc_cat_merge"]);
  expect(sent[0][1]).toEqual({ p_cat: K3 });
  expect(sent[1][1]).toMatchObject({ p_cat: K2, p_fields: { confirmed: true, name: null, coat: "Black, white socks", area_id: A_SEEF } });
  expect(sent[2][1]).toEqual({ p_path: PH2 });
  expect(sent[3][1]).toEqual({ p_from: K1, p_into: K2 });
});

test("a server refusal on a cat is said in words (Arabic too)", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const rpc = member(["cats"]);
  rpc.jc_cat_save = () => raise("BAD_STATION");
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caEditCat").click();
  await page.locator("#caCatSave").click();
  await expect(page.locator("#msg")).toHaveText("اختر نقطة في المنطقة المعتادة للقطة (أو بدون نقطة).");
});

test("a photo the phone can't read is said in words; Stations / Areas writes refresh the cats", async ({ page }) => {
  const rpc = member(["cats"]);
  let regCalls = 0;
  const reg = rpc.jc_cat_register;
  rpc.jc_cat_register = (a, c) => { regCalls++; return reg(a, c); };
  rpc.jc_cat_area_save = () => ok(progFor(true));
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caEditCat").click();
  await page.locator("#caPhotoIn").setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await expect(page.locator("#msg")).toHaveText("That photo couldn't be read. Try another one.");
  await page.locator("#jcBackBtn").click();                                                    // DS-4b: no Cancel (as Edit pet)
  await page.locator("#jcBackBtn").click();
  await page.locator("#caTab_areas").click();
  const before = regCalls;
  await page.locator("#caAreaNew").fill("Maha");
  await page.locator("#caAreaAdd").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  await expect.poll(() => regCalls).toBe(before + 1);
});

// ---------- CC-4: visits + sightings ----------
const V1 = "ffffffff-0000-4000-8000-000000000001", SI1 = "ffffffff-0000-4000-8000-000000000002", SI2 = "ffffffff-0000-4000-8000-000000000003";
const ITEMS = [
  { kind: "visit", id: V1, at: "2026-11-18T07:30:00.123456+00:00", visited_on: "2026-11-18", station: { id: S1, code: "S-001", landmark: "Behind the souk", area_id: A_SOUK },
    food: true, water: true, cleaned: false, headcount: 7, unfamiliar: 1, kittens: 2, problem: "Bowl broken", note: null, by: "Vera",
    mine: false, hidden: false, can_hide: true, cats: [{ id: K1, code: "C-001", name: "Caramel" }] },
  { kind: "sighting", id: SI1, at: "2026-11-17T16:00:00+00:00", cat: null, description: "Grey tabby, white paws", station: null,
    area_id: A_SEEF, lat: 24.54, lng: 54.44, note: null, by: "Cora", linked: false, mine: false, hidden: false, can_hide: true },
];
function logBackend(scopes, sink) {
  const rpc = member(scopes);
  rpc.jc_cat_activity = (a) => { sink.activity.push(a);
    const items = a.p_kind === "problem" ? ITEMS.slice(0, 1) : a.p_kind === "unidentified" ? ITEMS.slice(1) : ITEMS;
    return ok({ items, more: !a.p_before && a.p_kind === null && !a.p_cat && !a.p_station, can_edit: scopes.includes("cats") }); };
  rpc.jc_cat_visit_add = (a) => { sink.visit = a; return ok({ visit: ITEMS[0] }); };
  rpc.jc_cat_sighting_add = (a) => { sink.sighting = a; return ok({ sighting: ITEMS[1] }); };
  rpc.jc_cat_log_hide = (a) => { sink.hide = a; return ok({ sighting: Object.assign({}, ITEMS[1], { hidden: a.p_hidden }) }); };
  rpc.jc_cat_sighting_link = (a) => { sink.link = a;
    return ok({ sighting: Object.assign({}, ITEMS[1], { cat: { id: K2, code: "C-002", name: null }, linked: true }) }); };
  return rpc;
}

test("a volunteer logs a feeding visit at a station: station cats first, problem, counts; the server gets exactly the form", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats_vol"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator(`[data-visit="${S1}"]`).click();
  await expect(page.locator("h1")).toHaveText("Log Activity");                                // DS-4b: one Log activity screen
  await expect(page.locator("#caKind_visit")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caVStLine")).toHaveText("S-001 · Behind the souk");             // from a station: named, not asked
  await expect(page.locator("#caVSt")).toHaveCount(0);
  // Caramel's usual station is S-001 → offered; the kitten from Seef only behind "Show all cats"
  await expect(page.locator("[data-pick]")).toHaveCount(1);
  await page.locator("#caVAll").click();
  await expect(page.locator("[data-pick]")).toHaveCount(2);
  for (const k of [K1, K2]) expect(await placeholder(page.locator(`[data-pick="${k}"]`)), "the cat picker").toBe("cats");
  await page.locator(`[data-pick="${K1}"]`).click();
  await expect(page.locator(`[data-pick="${K1}"]`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caVPicked")).toHaveText("1 selected");
  await page.locator('[data-vchk="food"]').check();
  await page.locator("#caVHead").fill("300");
  await page.locator("#caVSave").click();
  await expect(page.locator("#msg")).toHaveText("Counts are whole numbers: up to 200 cats, 50 unfamiliar cats or kittens.");
  await page.locator("#caVHead").fill("6");
  await page.locator("#caVProb").check();
  await page.locator("#caVSave").click();
  await expect(page.locator("#msg")).toHaveText("Say what the problem is, or untick Flag a problem.");
  await page.locator("#caVProbTxt").fill("Bowl broken");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-visit-form.png", fullPage: true });
  await page.locator("#caVSave").click();
  await expect(page.locator("#msg")).toHaveText("Visit saved.");
  expect(sink.visit.p_station).toBe(S1);
  expect(sink.visit.p_fields).toEqual({ visited_on: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), food: true, water: false, cleaned: false,
    headcount: 6, unfamiliar: null, kittens: null, problem: "Bowl broken", note: null, cats: [K1] });          // exact (DS-4 premortem #1)
});

test("Activity tab: entries, chips ask the server, older pages send the exact cursor, a coordinator links + hides", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  const v = page.locator(`.caLog[data-log="${V1}"]`);
  await expect(v).toContainText("Feeding Visit");
  await expect(v).toContainText("S-001 · Behind the souk · by Vera");
  await expect(v.locator(".caProblem")).toHaveText("Problem: Bowl broken");
  await expect(v.locator(`[data-lcat="${K1}"]`)).toHaveText("Caramel");
  await expect(page.locator(`.caLog[data-log="${SI1}"] [data-unid]`)).toHaveText("Not identified yet");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-activity.png", fullPage: true });
  await page.locator("[data-lmore]").click();
  // the stubbed server answers asynchronously: wait for the request rather than reading it right after the click (CI race)
  await expect.poll(() => sink.activity.at(-1)).toEqual({ p_station: null, p_cat: null, p_kind: null, p_before: ITEMS[1].at, p_before_id: SI1 });
  await page.locator("#caLk_problem").click();
  await expect(page.locator(".caLog")).toHaveCount(1);
  expect(sink.activity.at(-1).p_kind).toBe("problem");
  await page.locator("#caLk_unidentified").click();
  await page.locator(`[data-lsel="${SI1}"]`).selectOption(K2);
  await page.locator(`[data-llink="${SI1}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Linked to the cat.");
  expect(sink.link).toEqual({ p_sighting: SI1, p_cat: K2 });
  // the entry changes in place (no reload of the list): it now names the cat, focus stays on Link
  await expect(page.locator(`.caLog[data-log="${SI1}"] [data-lcat="${K2}"]`)).toHaveText("C-002");
  await expect(page.locator(`[data-llink="${SI1}"]`)).toBeFocused();
  const reads = sink.activity.length;
  await page.locator(`[data-lhide="sighting:${SI1}"]`).click();
  await expect(page.locator(`[data-lhide="sighting:${SI1}"]`)).toHaveText("Show Again");
  expect(sink.hide).toEqual({ p_kind: "sighting", p_id: SI1, p_hidden: true });
  await expect(page.locator(`.caLog[data-log="${SI1}"]`)).toHaveAttribute("data-hidden", "");
  expect(sink.activity.length).toBe(reads);
});

test("a sighting from the cat's page: the cat is chosen, a station or a place is required; history shows on the cat", async ({ page }) => {
  const sink = { activity: [] }, pb = protocolsRpc(["cats_vol"]);
  const { calls } = await stubBackend(page, { rpc: Object.assign(logBackend(["cats_vol"], sink), pb.rpc) });
  await signIn(page);
  await page.goto("cats/");
  const trip = await protocolsTrip(page, pb, calls, { first: "#caSCat",                       // CC-8c
    go: async () => { await page.goto("cats/"); await page.locator(`[data-cat="${K1}"]`).click(); await page.locator("#caPg_log").click(); await page.locator("#caCatSeen").click(); },
    kept: async () => { await expect(page.locator("#caSCat")).toHaveValue(K1); await expect(page.locator("#caSNote")).toHaveValue("By the gate"); await expect(page.locator("#caSWMove")).toBeVisible(); } });
  await page.context().grantPermissions(["geolocation"]);
  await page.locator("#caSNote").fill("By the gate");
  await page.locator("#caSWAdd").click(); await page.locator("#caSWOk").click();
  await trip();
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caPg_log").click();                              // DS-4a: a cat's history is its Activity tab
  await expect(page.locator("#caCatLog .caLog")).toHaveCount(2);
  expect(sink.activity.at(-1)).toEqual(expect.objectContaining({ p_cat: K1, p_kind: null }));
  await page.locator("#caCatSeen").click();
  await expect(page.locator("#caSCat")).toHaveValue(K1);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-sighting-form.png", fullPage: true });
  await expect(page.locator("#caSDesc")).toBeHidden();
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Say where: a station, a pin on the map or an area.");
  await page.locator("#caSSt").selectOption(S1);
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Sighting saved.");
  await expect(page.locator("h1")).toHaveText("Caramel");                    // back on the cat
  expect(sink.sighting.p_fields).toEqual({ seen_at: expect.any(String), note: null, cat_id: K1, station_id: S1 });   // exact
  expect(Date.parse(sink.sighting.p_fields.seen_at)).toBeGreaterThan(Date.now() - 600000);
});

test("an unidentified sighting needs a description; residents get no Activity tab and no programme calls", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats_vol"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator("#caLogAct").click();
  await page.locator("#caKind_sighting").click();
  await page.locator("#caSSt").selectOption(S2);
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose the cat, or describe it.");
  await page.locator("#caSDesc").fill("Black, tiny star");
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Sighting saved.");
  expect(sink.sighting.p_fields).toEqual({ seen_at: expect.any(String), note: null, description: "Black, tiny star", station_id: S2 });   // exact
  await expect(page.locator("#caTab_log")).toHaveAttribute("aria-selected", "true");   // back on Activity
});

test("residents: no Activity tab, no visit buttons, no activity calls", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend([], sink) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator(".ptcard").first()).toBeVisible();
  await expect(page.locator("#caTab_log, [data-visit], [data-stlog], #caCatSeen")).toHaveCount(0);
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("#caCatSeen, #caCatLog")).toHaveCount(0);
  expect(sink.activity.length).toBe(0);
});

test("a list that fails to load says so and offers Try again", async ({ page }) => {
  const sink = { activity: [] };
  const rpc = logBackend(["cats_vol"], sink);
  const real = rpc.jc_cat_activity;
  let fail = true;
  rpc.jc_cat_activity = (a, c) => (fail ? (fail = false, raise("UNKNOWN")) : real(a, c));
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator("[data-logerr]")).toHaveText("Something went wrong. Try again.");
  await page.locator("[data-lretry]").click();
  await expect(page.locator(".caLog")).toHaveCount(2);
});

// DS-3a (docs/plans/DS-3-shared-pieces.md): the form controls are the shared ones in assets/app.css — every dropdown
// 46px with one chevron on the end side (flipped in Arabic), fields and text boxes in the field look, accent checkboxes
for (const lang of ["en", "ar"]) {
  test(`DS-3a shared controls in the cat editor and the visit form (${lang})`, async ({ page }) => {
    if (lang === "ar") await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
    const sink = { activity: [] };
    const rpc = Object.assign(logBackend(["cats"], sink), {});
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.goto("cats/");
    await page.locator("#caAddCat").click();
    await expect(page.locator("#caCArea")).toBeVisible();
    const sel = await page.locator("#caCatForm select, form select").evaluateAll((els) => els.filter((e) => e.offsetParent).map((e) => {
      const s = getComputedStyle(e);
      return { h: e.getBoundingClientRect().height, img: s.backgroundImage, pos: s.backgroundPosition, app: s.appearance };
    }));
    expect(sel.length).toBeGreaterThan(3);
    for (const s of sel) {
      expect(s.h).toBeGreaterThanOrEqual(46);
      expect(s.app).toBe("none");
      expect(s.img).toContain("linear-gradient");
      expect(s.pos.startsWith(lang === "ar" ? "15px" : "calc(100% - 20px)")).toBe(true);
    }
    const fields = await page.locator("form input[type=date], form textarea").evaluateAll((els) => els.map((e) => ({
      tag: e.tagName, h: e.getBoundingClientRect().height, r: getComputedStyle(e).borderRadius })));
    expect(fields.length).toBeGreaterThan(1);
    for (const f of fields) {
      expect(f.h).toBeGreaterThanOrEqual(f.tag === "TEXTAREA" ? 80 : 46);
      expect(f.r).toBe("10px");
    }
    await page.goto("cats/");
    await page.locator("#caTab_stations").click();
    await page.locator(`[data-visit="${S1}"]`).click();
    const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--jc-accent").trim());
    const checks = await page.locator("label.check input[type=checkbox]").evaluateAll((els) => els.map((e) => {
      const s = getComputedStyle(e); return { ac: s.accentColor, w: e.getBoundingClientRect().width };
    }));
    expect(checks.length).toBeGreaterThan(2);
    const rgb = await page.evaluate((c) => { const d = document.createElement("i"); d.style.color = c; document.body.appendChild(d);
      const v = getComputedStyle(d).color; d.remove(); return v; }, accent);
    for (const c of checks) { expect(c.ac).toBe(rgb); expect(c.w).toBe(20); }
  });
}

// DS-4a (docs/plans/DS-4-cats-rebuild.md, Done-when 1–2): the Cats tab and a cat's page are built from the Pets pieces
test("DS-4a: cats are photo cards with no heading repeating the tab; a missing cat is red; the page is hero + facts + record rows", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats_vol"]) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("#caPanel ul.ptgrid li")).toHaveCount(2);
  await expect(page.locator("#caPanel h2")).toHaveText(["Missing now"]);                      // D1: group labels only; RB3-g: none above the report button
  await expect(page.locator(`#caMissing.wide [data-cat="${K2}"]`)).toHaveCount(1);           // pinned on top, as on Pets
  await expect(page.locator(`li[data-catli="${K2}"]`)).toHaveClass(/missing/);
  await expect(page.locator(`[data-cat="${K2}"] .chip.miss`)).toHaveText("Missing");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4a-cats-list.png", fullPage: true });
  await page.locator(`[data-cat="${K2}"]`).click();
  await expect(page.locator("#caAlarm b")).toHaveText("C-002 is missing");
  expect(await placeholder(page.locator(".pthero .ptph"))).toBe("cats");
  await expect(page.locator(".pthero .chip.miss")).toHaveCount(0);                           // the alarm says it
  await page.locator("#jcBackBtn").click();
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator(".pthero h1")).toHaveText("Caramel");
  await expect(page.locator(".pthero .meta")).toHaveText("C-001 · Souk");
  await expect(page.locator("#caPg_about")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#caPage h2.group")).toHaveText(["Health", "Where", "Status history"]);
  await expect(page.locator("#caHealth dt")).toHaveText(["Ear tip", "Sterilised", "TNVR stage", "Microchip"]);
  await expect(page.locator("#caHist li .nm")).toHaveText(["In the community", "Clinic or recovery"]);
  await expect(page.locator("#caPage ul.helplist")).toHaveCount(0);                          // D3, D5: no bullets
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4a-cat-page.png", fullPage: true });
});

test("DS-4a Arabic: a Latin note in the status history lines up right", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(page, { rpc: member(["cats_vol"]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  const note = page.locator("#caHist li .note").first();
  await expect(note).toHaveText("Lead feeder");
  expect(await note.evaluate((n) => getComputedStyle(n).textAlign)).toBe("right");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4a-cat-page-ar.png", fullPage: true });
});

test("DS-4a review: a cat opened from an Activity entry starts on About; search keeps the missing group, whose cards still open", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caPg_log").click();                                                   // leave Caramel on its Activity tab
  await page.locator("#jcBackBtn").click();
  await page.locator("#caTab_log").click();
  await page.locator(`.caLog[data-log="${V1}"] [data-lcat="${K1}"]`).click();
  await expect(page.locator("#caPg_about")).toHaveAttribute("aria-selected", "true");
  await page.locator("#jcBackBtn").click();
  await page.locator("#caTab_cats").click();
  await page.locator("#caQ").fill("caramel");
  await expect(page.locator(`#caMissing [data-cat="${K2}"]`)).toHaveCount(1);
  await page.locator(`#caMissing [data-cat="${K2}"]`).click();
  await expect(page.locator("#caAlarm")).toBeVisible();
});

// DS-4b (docs/plans/DS-4-cats-rebuild.md, Done-when 3–6)
test("DS-4b: one Log activity — a visit asks for its station; switching kinds keeps it; the cats to tap follow the station", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats_vol"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator("#caLogAct")).toHaveText("Log Activity");
  await expect(page.locator("#caAddSight, [data-visit]")).toHaveCount(0);                  // D10: one entry point on the tab
  await page.locator("#caLogAct").click();
  await expect(page.locator("#caKind_visit")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caVSt")).toHaveValue("");
  await expect(page.locator("[data-pick]")).toHaveCount(0);                                 // no station: nothing offered yet
  await page.locator("#caVSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose the station.");
  await page.locator("#caVSt").selectOption(S1);
  await expect(page.locator("[data-pick]")).toHaveCount(1);                                 // Caramel's station: Caramel first
  await page.locator("#caKind_sighting").click();
  await expect(page.locator("#caSightForm")).toBeVisible();
  await expect(page.locator("#caSSt")).toHaveValue(S1);                                    // the station carries over
  await expect(page.locator("#caSPlaceBox")).toBeHidden();
  await page.locator("#caKind_visit").click();
  await expect(page.locator("#caVSt")).toHaveValue(S1);
  await page.locator("#caVSave").click();
  await expect(page.locator("#msg")).toHaveText("Visit saved.");
  expect(sink.visit.p_station).toBe(S1);
  await expect(page.locator("#caTab_log")).toHaveAttribute("aria-selected", "true");      // back on Activity
});

// D9 (Zee's iPhone): picking from a dropdown must not redraw the form or move focus — the same select element survives
for (const [name, open, sel, val] of [
  ["sighting: which cat", async (p) => { await p.locator("#caTab_log").click(); await p.locator("#caLogAct").click(); await p.locator("#caKind_sighting").click(); }, "#caSCat", K1],
  ["sighting: at a station", async (p) => { await p.locator("#caTab_log").click(); await p.locator("#caLogAct").click(); await p.locator("#caKind_sighting").click(); }, "#caSSt", S1],
  ["sighting: area", async (p) => { await p.locator("#caTab_log").click(); await p.locator("#caLogAct").click(); await p.locator("#caKind_sighting").click(); }, "#caSArea", A_SOUK],
  ["visit: station", async (p) => { await p.locator("#caTab_log").click(); await p.locator("#caLogAct").click(); }, "#caVSt", S1],
  ["cat editor: area", async (p) => { await p.locator(`[data-cat="${K1}"]`).click(); await p.locator("#caEditCat").click(); }, "#caCArea", A_SEEF],
]) {
  test(`DS-4b D9: ${name} — no redraw, no re-focus`, async ({ page }) => {
    const sink = { activity: [] };
    await stubBackend(page, { rpc: logBackend(["cats"], sink) });
    await signIn(page);
    await page.goto("cats/");
    await open(page);
    await page.locator(sel).evaluate((e) => { window.__sel = e; e.dataset.mark = "1"; });
    await page.locator(sel).selectOption(val);
    await page.locator("#caSNote, #caVNote, #caCName").first().focus();                  // focus elsewhere, then check nothing pulls it back
    await settle(page);
    expect(await page.locator(sel).evaluate((e) => e === window.__sel && e.dataset.mark === "1")).toBe(true);
    expect(await page.evaluate((s) => document.activeElement === document.querySelector(s), sel)).toBe(false);
  });
}

test("DS-4b: cat editor — pills for sex / life stage / ear tip / sterilisation, one caption per control, Photos first, Save last", async ({ page }) => {
  const rpc = member(["cats"]);
  let sent = null;
  rpc.jc_cat_save = (a) => { sent = a; return ok(regFor(true)); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caEditCat").click();
  for (const id of ["#caCSex", "#caCLife", "#caCEar", "#caCSter"]) await expect(page.locator(id + " .opts button")).not.toHaveCount(0);
  await expect(page.locator('[data-pill="sex"][aria-pressed="true"]')).toHaveText("Male");
  await expect(page.locator("#caCatForm > fieldset").first()).toHaveAttribute("id", "caPhotoBox");
  await expect(page.locator("#caCatForm > :last-child")).toHaveAttribute("id", "caCatSave");
  await expect(page.locator("#caCatForm ~ #caMergeBox")).toHaveCount(1);                   // UI review #7: Merge is its own panel below the form
  await expect(page.locator("#caCatForm #caMergeBox")).toHaveCount(0);
  await expect(page.locator("#caCatForm h2.group")).toHaveText(["Where", "Health", "Status and record"]);   // UI review #6: the page's groups
  // D8: no control has two captions saying the same word
  const doubled = await page.locator("#caCatForm fieldset").evaluateAll((fs) => fs.filter((f) => {
    const lg = f.querySelector(":scope > legend"); if (!lg) return false;
    return Array.from(f.querySelectorAll(":scope > label")).some((l) => l.firstChild && l.firstChild.textContent.trim() === lg.textContent.trim());
  }).length);
  expect(doubled).toBe(0);
  await page.locator('[data-pill="ear_tip"][data-v="absent"]').click();
  await expect(page.locator("#caCSide")).toBeHidden();
  await page.locator('[data-pill="life_stage"][data-v="senior"]').click();
  await page.locator("#caCatSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(sent.p_fields).toEqual({ chip: "chipped", chip_number: "985141000123456", name: "Caramel", old_id: "JB-07", coat: "Orange tabby", story: "Very gentle, loves cuddles.",
    status_source: "Lead feeder", sterilised_source: "Clinic card", team_note: null, tnvr_place: "Souk station", sex: "male", life_stage: "senior",
    status: "community", ear_tip: "absent", sterilised: "yes", tnvr: "returned", ear_side: null, status_on: "2026-11-15", tnvr_on: "2026-10-20",
    area_id: A_SOUK, station_id: S1, confirmed: true });
  if (process.env.SHOT_DIR) { await page.locator("#caEditCat").click(); await page.screenshot({ path: process.env.SHOT_DIR + "/ds4b-cat-editor.png", fullPage: true }); }
});

test("DS-4b: activity entries are the shared dated list — actions at the foot, a mini map and 'Open in Google Maps' on a located sighting", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator("#caLogList ul.bklist > li.caLog")).toHaveCount(2);
  await expect(page.locator("#caLogList h2")).toHaveCount(0);                                // D1: no heading repeating "Activity"
  const si = page.locator(`.caLog[data-log="${SI1}"]`);
  await expect(si.locator(".meta").first()).toContainText("Sighting");
  await expect(si.locator(".ptmini[role=img]")).toHaveCount(1);
  await expect(si.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute("href", /query=24\.54%2C54\.44/);
  await expect(si.locator("> :last-child")).toHaveClass(/acts/);                          // D11: Link · Hide at the foot
  await expect(si.locator(".acts [data-llink]")).toHaveCount(1);
  await expect(si.locator(".acts [data-lhide]")).toHaveCount(1);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4b-activity.png", fullPage: true });
  await page.locator("#caTab_cats").click();
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caPg_log").click();
  await expect(page.locator("#caCatSeen")).toHaveText("Report Seeing Caramel");            // D4: Pets' wording
  await expect(page.locator("#caCatLog h2")).toHaveCount(0);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4b-cat-activity.png", fullPage: true });
});

// DS-4c (docs/plans/DS-4-cats-rebuild.md, Done-when 7): the Stations tab is the (CC-7c: retired) Pets Strays layout — a map of the
// stations above a nearest-first list; residents only ever get public stations (the server sends no others)
test("DS-4c: residents' stations — a map with the public pins, the sort choice, list cards with Directions", async ({ page }) => {
  await stubBackend(page, { rpc: member([]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMap")).toHaveAttribute("aria-label", "Cats map");
  await expect(page.locator("#caMap path.leaflet-interactive")).toHaveCount(1);
  await expect(page.locator("#caMap .leaflet-tooltip")).toHaveCount(0);                     // dots only, the name on tap (2026-11-30)
  await expect(page.locator("#caMap")).not.toContainText("S-0");                            // no Station ID for residents
  await expect(page.locator(".sortopts [data-sort]")).toHaveText(["Nearest Home", "Nearest Me"]);   // UI review E3: as Courts
  await expect(page.locator("#caStList > li.caStation .acts").getByRole("link", { name: "Directions" })).toHaveCount(1);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4c-resident-stations.png", fullPage: true });
  // the popup: Directions only — no History button, no Station ID, no private chip (review M)
  await page.locator("#caMap .leaflet-interactive").first().click({ force: true });
  await expect(page.locator(".leaflet-popup")).toContainText("Behind the souk");
  await expect(page.locator(".leaflet-popup").getByRole("link", { name: "Directions" })).toHaveCount(1);
  await expect(page.locator(".leaflet-popup [data-popopen], .leaflet-popup .chip, .leaflet-popup [data-popcat]")).toHaveCount(0);   // no cat list either
  await expect(page.locator(".leaflet-popup")).not.toContainText("S-0");
});

test("UI review E3: stations sort — no home pin → Nearest Home off and said why; a refused location says so and changes nothing", async ({ page }) => {
  const rpc = member([]);
  const noPin = Object.assign({}, MEMBER, { admin_scopes: [], home: Object.assign({}, MEMBER.home, { lat: null, lng: null, pin_set_at: null }) });
  rpc.jc_me_get = (a, c) => (c.signedIn ? ok(noPin) : raise("NOT_SIGNED_IN"));
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#sortHome")).toBeDisabled();
  await expect(page.locator('.sortopts [aria-pressed="true"]')).toHaveCount(0);           // by area: neither distance choice
  await expect(page.locator("#caSorted")).toHaveText("Sorted by: area. Pin your home on My Home, or use where you are, to see the nearest first.");
  const before = await page.locator("#caStList > li").evaluateAll((l) => l.map((x) => x.dataset.station));
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => bad({ code: 1 }); });
  await page.locator("#sortHere").click();
  await expect(page.locator("#msg")).toContainText("Location is off for this site");
  await expect(page.locator("#sortHere")).toBeEnabled();
  await expect(page.locator('.sortopts [aria-pressed="true"]')).toHaveCount(0);
  expect(await page.locator("#caStList > li").evaluateAll((l) => l.map((x) => x.dataset.station))).toEqual(before);
});

test("DS-4c: the programme's stations — private pins too, popup opens the history; Nearest Me sorts nearest first", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5402, longitude: 54.4402 });                  // next to S-002
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMap path.leaflet-interactive")).toHaveCount(2);           // the private pin too
  await expect(page.locator("#caMap .leaflet-tooltip")).toHaveCount(0);
  // Nearest Home first (Villa 12's pin: S-001 ≈ 200 m, S-002 ≈ 1.3 km)
  await expect(page.locator("#sortHome")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caStList > li").first()).toHaveAttribute("data-station", S1);
  await page.locator("#sortHere").click();
  await expect(page.locator("#sortHere")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caStList > li").first()).toHaveAttribute("data-station", S2);
  await expect(page.locator(`#caStList > li[data-station="${S2}"] .meta`).nth(1)).toContainText("≈");
  await expect(page.locator(`#caStList > li[data-station="${S2}"] [data-private]`)).toHaveText("Private location");
  await expect(page.locator(`#caStList > li[data-station="${S2}"] > :last-child`)).toHaveClass(/acts/);   // actions at the foot
  // and back: Nearest Home puts the home's nearest first again (UI review E3, evaluator round 2)
  await page.locator("#sortHome").click();
  await expect(page.locator("#sortHome")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caStList > li").first()).toHaveAttribute("data-station", S1);
  await page.locator("#sortHere").click();                                                  // the position is kept: no re-ask
  await expect(page.locator("#caStList > li").first()).toHaveAttribute("data-station", S2);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/ds4c-programme-stations.png", fullPage: true });
  await page.locator("#caMap .leaflet-interactive").first().click({ force: true });
  await page.locator(".leaflet-popup [data-popopen]").click();
  await expect(page.locator("h1")).toContainText("S-00");                                   // a station's history
});

// Cats + stations on one map (ROADMAP, Zee 2026-11-19): the programme's station pins say how many cats live there and
// turn red when one is missing; the popup lists them (missing first, red) and a tap opens the cat. Merged, adopted,
// transferred and deceased cats don't count; clinic / foster ones do.
test("stations map (programme): cats per station, red pin for a missing cat, popup lists them, tap opens the cat", async ({ page }) => {
  const rpc = logBackend(["cats"], { activity: [] });
  const reg = regFor(true);
  const cat = (id, code, name, status, station) => Object.assign({}, reg.cats[0], { id, code, name, status, station_id: station,
    merged_into: null, merged_from: [], status_log: [], photos: [], own_photos: [] });
  const K4 = "dddddddd-0000-4000-8000-000000000004", K5 = "dddddddd-0000-4000-8000-000000000005", K6 = "dddddddd-0000-4000-8000-000000000006";
  reg.cats = [
    reg.cats[0],                                                                  // Caramel, community, S-001
    cat(K4, "C-004", "Luna", "missing", S1),
    cat(K5, "C-005", "Ash", "clinic", S1),                                        // away a while: still lives here
    cat(K6, "C-006", "Pip", "adopted", S1),                                       // gone: not counted
    Object.assign({}, reg.cats[2], { station_id: S1 }),                           // merged: not counted
  ];
  rpc.jc_cat_register = () => ok(reg);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMap .leaflet-tooltip")).toHaveCount(0);           // dots only (2026-11-30): the count is in the popup
  const fills = await page.locator("#caMap path.leaflet-interactive").evaluateAll((ps) => ps.map((p) => p.getAttribute("fill")));
  const danger = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--jc-danger").trim());
  expect(fills.filter((f) => f === danger)).toHaveLength(1);                     // only the station with a missing cat is red
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/stations-cats-map.png" });
  // A tap, as on the phone: a mouse click's mousedown focuses the map and WebKit scrolls it into view before the
  // mouseup, so down and up land on different elements and no click reaches the dot (2026-12-08).
  await page.locator("#caMap path.leaflet-interactive").nth(1).tap({ force: true });
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("S-002 · Next door");   // no cats at S-002: no count
  await page.locator(".leaflet-popup-close-button").click();                       // it covers the pin next door
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  await page.locator("#caMap path.leaflet-interactive").nth(0).dispatchEvent("click");   // the pan may have moved it off screen
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("S-001 · Behind the souk · 3 cats");
  const btns = page.locator(".leaflet-popup [data-popcat]");
  await expect(btns).toHaveText(["Luna · Missing", "Ash", "Caramel"]);           // missing first, then A–Z
  await expect(btns.first()).toHaveClass(/danger/);
  await expect(btns.nth(1)).not.toHaveClass(/danger/);
  await expect(page.locator(".leaflet-popup [data-popopen]")).toHaveText("History");   // History still there
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/stations-cats-popup.png" });
  await btns.first().click();
  await expect(page.locator("h1")).toHaveText("Luna");
  await expect(page.locator("#caAlarm")).toBeVisible();
});

// ---------- CC-5: vet log ----------
const VT1 = "ffffffff-0000-4000-8000-000000000009";
const DRIVE = "https://drive.google.com/file/d/1AbC_dEf/view";
function vetItem(coord, extra) {
  return Object.assign({ kind: "vet", id: VT1, at: "2026-11-17T08:00:00+00:00", visited_on: "2026-11-17", clinic: "Jubail Vet",
    done: ["sterilisation", "vaccination"], vaccine: "rabies", vaccine_name: "Rabisin", next_due: "2027-11-17", overdue: false,
    shared: false, invoice_no: coord ? "INV-42" : null, doc_url: coord ? DRIVE : null, note: null, by: "Cora",
    mine: false, hidden: false, can_hide: coord, cats: [{ id: K1, code: "C-001", name: "Caramel" }] }, extra);
}
function vetBackend(scopes, sink, item) {
  const rpc = logBackend(scopes, sink), coord = scopes.includes("cats");
  const vt = item || vetItem(coord);
  rpc.jc_cat_activity = (a) => { sink.activity.push(a);
    return ok({ items: a.p_kind === "vet" ? [vt] : a.p_kind ? [] : [vt].concat(ITEMS), more: false, can_edit: coord }); };
  rpc.jc_cat_vet_add = (a) => { sink.vet = a; return ok({ vet: vt }); };
  return rpc;
}
const isoIn = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

test("CC-5: a coordinator logs a vet visit — cats, what was done, vaccine, link checked, shown to residents; the server gets exactly the form", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: vetBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator("#caLogAct").click();
  await page.locator("#caKind_vet").click();                                          // one Log activity screen (D10)
  await expect(page.locator("#caKind_vet")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caVtVacBox")).toBeHidden();
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose at least one cat.");
  await page.locator("#caVAll").click();
  await page.locator(`[data-pick="${K1}"]`).click();
  await page.locator(`[data-pick="${K2}"]`).click();
  await expect(page.locator("#caVPicked")).toHaveText("2 selected");
  await page.locator("#caVtClinic").fill("Jubail Vet");
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Tick what was done at the visit.");
  // D9: the vaccine box shows in place, no redraw. Proved by the same checkbox element surviving the tick, not by focus:
  // whether a click focuses a checkbox is up to the browser (WebKit often doesn't), which made a focus check flaky.
  await page.locator('[data-vtdone="vaccination"]').evaluate((n) => { n.dataset.keep = "1"; });
  await expect(page.locator("#caVtSets")).toHaveText("");
  await page.locator('[data-vtdone="sterilisation"]').check();
  await page.locator('[data-vtdone="vaccination"]').check();
  await expect(page.locator("#caVtSets")).toHaveText("Saving also marks any chosen cat not yet recorded as sterilised, with the clinic (if named) as the source.");   // CVP
  await expect(page.locator("#caVtVacBox")).toBeVisible();
  await expect(page.locator('[data-vtdone="vaccination"][data-keep="1"]')).toBeChecked();   // same node: nothing redrew
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose which vaccine was given.");
  await page.locator("#caVtVac_rabies").click();
  await expect(page.locator("#caVtVac_rabies")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#caVtVName").fill("Rabisin");
  await page.locator("#caVtDue").fill(isoIn(365));
  await page.locator("#caVtUrl").fill("https://docs.google.com/viewer?url=https://evil.example");
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Paste a link to a Google Drive file or folder, or a Google Doc, Sheet or Slides.");
  await page.locator("#caVtUrl").fill(DRIVE);
  await page.locator("#caVtShared").check();
  await expect(page.locator("#caVtSharedHelp")).toContainText("Never the clinic, the note or names.");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-vet-form.png", fullPage: true });
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Vet visit saved, and the cats' records match it. Also check ear tip, TNVR stage and status.");
  expect(sink.vet.p_fields).toEqual({ visited_on: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), clinic: "Jubail Vet",
    done: ["sterilisation", "vaccination"], vaccine: "rabies", vaccine_name: "Rabisin", next_due: isoIn(365), invoice_no: null,
    doc_url: DRIVE, shared: true, note: null, cats: [K1, K2] });                                       // exact
  await expect(page.locator("#caTab_log")).toHaveAttribute("aria-selected", "true");                     // back on Activity
});

// ---------- CTG: four gaps from the cat team's list (docs/plans/CTG-contract.md) ----------
const V2 = "ffffffff-0000-4000-8000-000000000011";
for (const lang of ["en", "ar"]) {
  const inLang = (page) => lang === "ar" ? page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} }) : null;

  test(`CTG row 4: a coordinator marks a problem as solved, sees the solved ones and takes it back (${lang})`, async ({ page }) => {
    const T = { en: { solve: "Mark as Solved", undo: "Not Solved", ok: "Marked as solved.", back: "Back in the problems to solve.", show: "Show Solved", hide: "Show Unsolved",
      none: "No problems to solve.", noneS: "No solved problems yet.", line: /^Solved · .*2027 · by \u2068?Cora\u2069?$/ },
    ar: { solve: "تحديد كمحلولة", undo: "لم تُحل", ok: "سُجّلت المشكلة على أنها محلولة.", back: "عادت إلى المشكلات التي تنتظر الحل.", show: "عرض المحلولة", hide: "عرض غير المحلولة",
      none: "لا مشكلات تنتظر الحل.", noneS: "لا مشكلات محلولة بعد.", line: /^حُلّت · .*Cora/ } }[lang];
    await inLang(page);
    const sink = { activity: [] }, rpc = logBackend(["cats"], sink), solved = { [V1]: false, [V2]: false };
    const entry = (id) => Object.assign({}, ITEMS[0], { id, problem: id === V1 ? "Bowl broken" : "Ants in the food", can_solve: true, solved: solved[id],
      solved_on: solved[id] ? "2027-01-01" : null, solved_by: solved[id] ? "Cora" : null });
    rpc.jc_cat_activity = (a) => { sink.activity.push(a);
      return ok({ items: [V1, V2].filter((id) => a.p_kind === "problem" ? !solved[id] : a.p_kind === "solved" ? solved[id] : true).map(entry), more: false, can_edit: true }); };
    rpc.jc_cat_problem_solve = (a) => { sink.solve = a; solved[a.p_visit] = a.p_solved; return ok({ visit: entry(a.p_visit) }); };
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.goto("cats/");
    await page.locator("#caTab_log").click();
    await expect(page.locator("#caSolvedTog")).toHaveCount(0);                                   // under Problems only
    await page.locator("#caLk_problem").click();
    const list = page.locator("#caLogList"), tog = page.locator("#caSolvedTog"), one = (id) => page.locator(`.caLog[data-log="${id}"]`);
    await expect(list.locator(".caLog")).toHaveCount(2);
    await expect(tog).toHaveText(T.show);
    await expect(one(V1).locator("[data-lsolve]")).toHaveText(T.solve);
    await expect(one(V1).locator("[data-solved]")).toHaveCount(0);
    const asked = sink.activity.length;
    await one(V1).locator("[data-lsolve]").click();
    await expect(page.locator("#msg")).toHaveText(T.ok);
    expect(sink.solve).toEqual({ p_visit: V1, p_solved: true });
    await expect(list.locator(".caLog")).toHaveCount(1);                                         // it left the list …
    expect(sink.activity.length).toBe(asked);                                                    // … without reading it again
    await expect(tog).toBeFocused();
    await one(V2).locator("[data-lsolve]").click();
    await expect(list.locator("[data-lognone]")).toHaveText(T.none);
    await tog.click();
    await expect(tog).toHaveText(T.hide);
    await expect(page.locator("#caLk_problem")).toHaveAttribute("aria-pressed", "true");         // still the Problems chip
    expect(sink.activity[sink.activity.length - 1].p_kind).toBe("solved");
    await expect(list.locator(".caLog")).toHaveCount(2);
    await expect(one(V1).locator("[data-solved]")).toHaveText(T.line);
    await expect(one(V1).locator(".caProblem")).not.toHaveClass(/warn/);
    await one(V1).locator("[data-lsolve]").click();
    await expect(page.locator("#msg")).toHaveText(T.back);
    expect(sink.solve).toEqual({ p_visit: V1, p_solved: false });
    await expect(list.locator(".caLog")).toHaveCount(1);
    await expect(one(V2).locator("[data-lsolve]")).toHaveText(T.undo);
    await one(V2).locator("[data-lsolve]").click();
    await expect(list.locator("[data-lognone]")).toHaveText(T.noneS);
    await tog.click();
    await expect(list.locator(".caLog")).toHaveCount(2);
    await page.locator("#caLk_all").click();                                                     // everywhere else it stays, with its mark
    await one(V1).locator("[data-lsolve]").click();
    await expect(one(V1).locator("[data-solved]")).toHaveText(T.line);
    await expect(one(V1).locator("[data-lsolve]")).toBeFocused();
    await expect(list.locator(".caLog")).toHaveCount(2);
  });

  test(`CTG rows 6 and 8: the cat's page shows the team note and the TNVR history to a volunteer (${lang})`, async ({ page }) => {
    const T = { en: ["Team note", "TNVR history", ["Returned", "At the clinic", "Booked", "Needs TNVR"]], ar: ["ملاحظة الفريق", "سجل الإمساك والتعقيم والإعادة", ["أُعيدت", "في العيادة", "محجوزة", "تحتاج إلى ذلك"]] }[lang];
    await inLang(page);
    const extra = { team_note: "Hides under the ramp.\nBring the blue carrier.", merged_notes: [{ code: "C-003", note: "Limps a little" }],
      tnvr_log: [{ tnvr: "returned", on: "2026-10-20", place: "Souk station", at: "2026-10-21T08:00:00Z", code: "C-001" }, { tnvr: "clinic", on: null, place: null, at: "2026-10-15T08:00:00Z", code: "C-001" },
        { tnvr: "booked", on: "2026-10-01", place: null, at: null, code: "C-003" }, { tnvr: "needed", on: null, place: null, at: null, code: "C-001" }] };
    const rpc = member(["cats_vol"]);
    rpc.jc_cat_register = () => { const r = regFor(false); Object.assign(r.cats[0], extra); return ok(r); };
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.goto("cats/");
    await page.locator(`[data-cat="${K1}"]`).click();
    await expect(page.locator("h2.group", { hasText: T[0] })).toHaveCount(1);
    await expect(page.locator("#caTeam > p")).toHaveText(extra.team_note);
    expect((await page.locator("#caTeam > p").innerText()).split("\n")).toHaveLength(2);           // its line break shows
    await expect(page.locator("#caTeam > div")).toHaveText("C-003Limps a little");
    await expect(page.locator("h2.group", { hasText: T[1] })).toHaveCount(1);
    await expect(page.locator("#caTnvrHist .nm")).toHaveText(T[2]);
    if (lang === "ar") expect(await page.locator("#caTnvrHist .st").first().evaluate((e) => { const r = document.createRange(), t = e.firstChild;   // the day stands right of the month
      const x = (w) => { const i = t.data.indexOf(w); r.setStart(t, i); r.setEnd(t, i + w.length); return r.getBoundingClientRect().left; }; return x("20 ") > x("2026"); })).toBe(true);
    await expect(page.locator("#caTnvrHist .st")).toHaveCount(3);                                  // the last one's day isn't known: no day
    await expect(page.locator("#caTnvrHist li").nth(0).locator(".note")).toHaveText("Souk station");
    await expect(page.locator("#caTnvrHist li").nth(2).locator(".note")).toHaveText("C-003");
    await page.locator("#jcBackBtn").click();
    await page.locator(`[data-cat="${K2}"]`).click();                                              // nothing to say: no headings
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#caTeam, #caTnvrHist")).toHaveCount(0);
    await expect(page.locator("h2.group", { hasText: T[1] })).toHaveCount(0);
  });

  test(`CTG row 8: the team note on the form (${lang})`, async ({ page }) => {
    const help = { en: "Coordinators and volunteers read this on the cat's page. Residents never see it. No residents' names, phone numbers or villa numbers here.",
      ar: "يقرؤها المنسقون والمتطوعون في صفحة القطة، ولا يراها السكان أبداً. لا تكتب هنا أسماء السكان أو أرقام هواتفهم أو أرقام فللهم." }[lang];
    await inLang(page);
    const rpc = member(["cats"]);
    let sent = null;
    rpc.jc_cat_register = () => { const r = regFor(true); r.cats[0].team_note = "Hides under the ramp."; return ok(r); };
    rpc.jc_cat_save = (a) => { sent = a; const r = regFor(true); r.cats[0].team_note = a.p_fields.team_note; return ok(r); };
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.goto("cats/");
    await page.locator(`[data-cat="${K1}"]`).click();
    await page.locator("#caEditCat").click();
    await expect(page.locator("#caCTeam")).toHaveValue("Hides under the ramp.");
    await expect(page.locator("#caCTeam")).toHaveAttribute("maxlength", "500");
    await expect(page.locator("#caCTeamHelp")).toHaveText(help);
    await page.locator("#caCTeam").fill("Hides under the ramp.\nBites.");
    await page.locator("#caCatSave").click();
    await expect(page.locator("#caTeam > p")).toHaveText("Hides under the ramp.\nBites.");
    expect(sent.p_fields.team_note).toBe("Hides under the ramp.\nBites.");
    await page.locator("#caEditCat").click();
    await page.locator("#caCTeam").fill("  ");
    await page.locator("#caCatSave").click();
    await expect(page.locator("#caEditCat")).toBeVisible();
    await expect(page.locator("#caTeam")).toHaveCount(0);
    expect(sent.p_fields.team_note).toBeNull();                                                    // cleared
  });

  test(`CTG row 9: the vet date is the next dose only after a vaccine (${lang})`, async ({ page }) => {
    const T = { en: ["Next vet visit due (optional)", "Next dose due (optional)", /^next vet visit due /, /^overdue since /, /Rabies.* · next dose due /],
      ar: ["موعد الزيارة البيطرية التالية (اختياري)", "موعد الجرعة التالية (اختياري)", /^الزيارة البيطرية التالية /, /^متأخرة منذ /, / · الجرعة التالية /] }[lang];
    await inLang(page);
    const id = (n) => "ffffffff-0000-4000-8000-0000000000a" + n, plain = { done: ["checkup"], vaccine: null, vaccine_name: null };
    const vets = [vetItem(true, Object.assign({ id: id(1) }, plain)), vetItem(true, Object.assign({ id: id(2), next_due: "2026-12-01", overdue: true }, plain)), vetItem(true, { id: id(3) })];
    const rpc = vetBackend(["cats"], { activity: [] });
    rpc.jc_cat_activity = () => ok({ items: vets, more: false, can_edit: true });
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.goto("cats/");
    await page.locator("#caTab_log").click();
    const due = (n) => page.locator(`.caLog[data-log="${id(n)}"] > div:not(.meta):not(.head):not(.acts)`).nth(1);
    await expect(due(1)).toHaveText(T[2]);
    await expect(due(2)).toHaveText(T[3]);
    await expect(due(3)).toHaveText(T[4]);
    await page.locator("#caLogAct").click();
    await page.locator("#caKind_vet").click();
    await expect(page.locator("#caVtDueL")).toHaveText(T[0]);
    await page.locator("#caVtDue").fill(isoIn(30));
    await page.locator('[data-vtdone="checkup"]').check();
    await expect(page.locator("#caVtDueL")).toHaveText(T[0]);
    await page.locator('[data-vtdone="vaccination"]').check();
    await expect(page.locator("#caVtDueL")).toHaveText(T[1]);
    await page.locator('[data-vtdone="vaccination"]').uncheck();
    await expect(page.locator("#caVtDueL")).toHaveText(T[0]);
    await expect(page.locator("#caVtDue")).toHaveValue(isoIn(30));                                 // the typed date stays
  });
}

test("CTG row 4: every loaded problem solved and older ones left: the next ones come, not 'No problems to solve.'", async ({ page }) => {
  const sink = { activity: [] }, rpc = logBackend(["cats"], sink);
  let solved = false;
  const entry = (id, x) => Object.assign({}, ITEMS[0], { id, can_solve: true, solved: false }, x);
  rpc.jc_cat_activity = (a) => ok(a.p_kind !== "problem" ? { items: [], more: false, can_edit: true }
    : { items: [solved ? entry(V2, { problem: "Ants in the food" }) : entry(V1)], more: !solved, can_edit: true });
  rpc.jc_cat_problem_solve = (a) => { solved = true; return ok({ visit: entry(a.p_visit, { solved: true, solved_on: "2027-01-01", solved_by: "Cora" }) }); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator("#caLk_problem").click();
  await expect(page.locator("#caLogList [data-lmore]")).toBeVisible();
  await page.locator(`.caLog[data-log="${V1}"] [data-lsolve]`).click();
  await expect(page.locator("#caLogList .caProblem")).toContainText("Ants in the food");
  await expect(page.locator("#caLogList [data-lognone]")).toHaveCount(0);
});

test("CTG row 4: a volunteer sees the mark, not the button; without the solver's account, no name", async ({ page }) => {
  const sink = { activity: [] }, rpc = logBackend(["cats_vol"], sink);
  rpc.jc_cat_activity = () => ok({ items: [Object.assign({}, ITEMS[0], { solved: true, solved_on: "2027-01-01", solved_by: null, can_solve: false })], more: false, can_edit: false });
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator("[data-solved]")).toHaveText(/^Solved · .*2027$/);                       // the solver's account is gone: no name
  await expect(page.locator("[data-lsolve]")).toHaveCount(0);
});

for (const lang of ["en", "ar"]) test(`CVP: a vet visit says what it changes on the cat, and the cat's page shows it at once (${lang})`, async ({ page }) => {
  const T = { en: ["Saving also marks any chosen cat not yet recorded as chipped. Add each number on the cat's page.",
      "Saving also marks any chosen cat not yet recorded as sterilised, with the clinic (if named) as the source, or as chipped. Add each chip number on the cat's page.",
      "Vet visit saved, and the cats' records match it. Also check ear tip, TNVR stage and status.", "Vet visit saved.", "Not Confirmed", /Sterilised.*Jubail Vet/, "Chipped"],
    ar: ["عند الحفظ تُسجَّل أيضاً كل قطة مختارة لم تُسجَّل شريحتها بعد على أن لديها شريحة. أضف كل رقم في صفحة القطة.",
      "عند الحفظ تُسجَّل أيضاً كل قطة مختارة لم يُسجَّل تعقيمها أو شريحتها بعد على أنها معقّمة، وتُذكر العيادة مصدراً إن كتبتها، وأن لديها شريحة. أضف رقم كل شريحة في صفحة القطة.",
      "حُفظت الزيارة البيطرية، وسجلات القطط مطابقة لها. راجع أيضاً قص طرف الأذن ومرحلة الإمساك والتعقيم والإعادة والحالة.", "حُفظت الزيارة البيطرية.", "غير مؤكد", /معقّمة.*Jubail Vet/, "لديها شريحة"] }[lang];
  if (lang === "ar") await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const sink = { activity: [] }, rpc = vetBackend(["cats"], sink);
  let sets = false;
  rpc.jc_cat_vet_add = (a) => { sink.vet = a; sets = a.p_fields.done.includes("sterilisation"); return ok({ vet: vetItem(true) }); };
  rpc.jc_cat_register = () => { const r = regFor(true);
    Object.assign(r.cats[0], sets ? { sterilised: "yes", sterilised_source: "Jubail Vet", chip: "chipped", chip_number: null } : { sterilised: "unknown", sterilised_source: null, chip: "unscanned", chip_number: null });
    return ok(r); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("#view")).toContainText(T[4]);
  const open = async () => { await page.locator("#caPg_log").click(); await page.locator("#caCatVet").click(); };
  const box = (k) => page.locator(`[data-vtdone="${k}"]`), line = page.locator("#caVtSets");
  await open();
  await box("checkup").check();
  await expect(line).toHaveText("");                                            // nothing it would change
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText(T[3]);
  await page.locator("#caCatVet").click();
  await box("microchip").check();
  await expect(line).toHaveText(T[0]);
  await box("sterilisation").check();
  await expect(line).toHaveText(T[1]);
  await box("sterilisation").uncheck();
  await expect(line).toHaveText(T[0]);
  await box("microchip").uncheck();
  await expect(line).toHaveText("");
  await box("microchip").check(); await box("sterilisation").check();
  await page.locator("#caVtClinic").fill("Jubail Vet");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + `/cvp-vet-${lang}.png`, fullPage: true });
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText(T[2]);
  expect(sink.vet.p_fields.done).toEqual(["sterilisation", "microchip"]);
  await page.locator("#caPg_about").click();                                    // no reload
  await expect(page.locator("#view")).toContainText(T[5]);
  await expect(page.locator("#view")).toContainText(T[6]);
});

test("CC-5: vet entries in Activity — Vet chip asks the server; coordinators see the invoice + a safe Drive link; a volunteer gets no Hide and no Vet kind, and nothing the server didn't send", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: vetBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator("#caLk_vet").click();
  await expect.poll(() => sink.activity.at(-1).p_kind).toBe("vet");
  const v = page.locator(`.caLog[data-log="${VT1}"]`);
  await expect(v).toContainText("Vet Visit");
  await expect(v).toContainText(/\u2068?Jubail Vet\u2069? · by Cora/);              // the clinic is typed text: isolated
  await expect(v).toContainText("Sterilisation · Vaccination");
  await expect(v).toContainText(/Rabies · \u2068?Rabisin\u2069? · next dose due/);   // typed name keeps its own direction
  await expect(v).toContainText("Invoice INV-42");
  const a = v.locator("a", { hasText: "Open the document (Google Drive)" });
  await expect(a).toHaveAttribute("href", DRIVE);
  await expect(a).not.toHaveAttribute("class", /mini/);                       // Cats UI review #5: a plain link, like Open in Google Maps
  await expect(a).toHaveAttribute("rel", "noopener noreferrer");
  await expect(a).toHaveAttribute("target", "_blank");
  await page.locator(`[data-lhide="vet:${VT1}"]`).click();
  // the call is async: wait for it to land (CI 49503391895 read sink.hide before it did)
  await expect.poll(() => sink.hide).toEqual({ p_kind: "vet", p_id: VT1, p_hidden: true });
  // a volunteer: the server sends no invoice / link (s37 VT03a proves that); here only that the page adds nothing, no Hide, no Vet kind
  const sink2 = { activity: [] };
  await stubBackend(page, { rpc: vetBackend(["cats_vol"], sink2) });
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  const w = page.locator(`.caLog[data-log="${VT1}"]`);
  await expect(w).toContainText(/Rabies · \u2068?Rabisin/);
  await expect(w).not.toContainText("Invoice");
  await expect(w.locator("a")).toHaveCount(0);
  await expect(w.locator("[data-lhide]")).toHaveCount(0);
  await page.locator("#caLogAct").click();
  await expect(page.locator("#caKind_visit")).toBeVisible();
  await expect(page.locator("#caKind_vet")).toHaveCount(0);
});

test("CC-5: a link the server's rule wouldn't allow is never made a link", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: vetBackend(["cats"], sink, vetItem(true, { doc_url: "javascript:alert(1)" })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator(`.caLog[data-log="${VT1}"]`)).toContainText("Invoice INV-42");
  await expect(page.locator(`.caLog[data-log="${VT1}"] a`)).toHaveCount(0);
});

test("CC-5: the cat page — programme sees each vaccine (overdue in words), coordinators log a vet visit for this cat", async ({ page }) => {
  const sink = { activity: [] };
  const rpc = vetBackend(["cats"], sink);
  const reg = regFor(true);
  reg.cats[0].vaccines = [{ vaccine: "rabies", name: "Rabisin", given: "2026-01-10", next_due: "2027-01-10", overdue: false },
                          { vaccine: "core", name: null, given: "2025-01-10", next_due: "2026-01-10", overdue: true }];
  rpc.jc_cat_register = () => ok(reg);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  const rows = page.locator("#caVacc li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator(".nm")).toHaveText(/^Rabies · \u2068?Rabisin\u2069?$/);
  await expect(rows.nth(0).locator(".st-done")).toContainText("next dose due");
  await expect(rows.nth(1).locator(".st-due")).toContainText("overdue since");
  await expect(rows.nth(1)).toContainText("given");
  await expect(page.locator("#caVaccHelp")).toHaveCount(0);                     // residents' line only
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-vaccines.png", fullPage: true });
  await page.locator("#caPg_log").click();
  await page.locator("#caCatVet").click();
  await expect(page.locator("#caKind_vet")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(`[data-pick="${K1}"]`)).toHaveAttribute("aria-pressed", "true");    // this cat already chosen
  await expect(page.locator("#caVPicked")).toHaveText("1 selected");
});

// NTF-c row 9: which dates count is the server's (s83); here, who sees the group, its order and words, and the cat's own page
for (const lang of ["en", "ar"]) for (const [scope, coord] of [["cats", true], ["community", true], ["cats_vol", false], [null, false]]) {
  test(`NTF-c: Vet Due above the cats for coordinators only; the programme sees a cat's dates on its page: ${scope || "a resident"} (${lang})`, async ({ page }) => {
    const T = lang === "en" ? { h: "Vet Due", past: "Overdue since" } : { h: "مواعيد بيطرية", past: "متأخر منذ" };
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const rpc = member(scope ? [scope] : []), reg = regFor(coord), id = (n) => K1.slice(0, -1) + n;
    const more = (n, name, vet_due) => Object.assign({}, reg.cats[0], { id: id(n), code: "C-00" + n, name, photos: [], merged_from: [], status_log: [], vet_due });
    reg.cats[0].vet_due = [{ on: "2099-01-04", soon: true, overdue: false }, { on: "2099-06-01", soon: false, overdue: false }];
    // reg.cats[1] is missing: the server sends no vet date for a cat that isn't in the programme's care now (s83)
    reg.cats.push(more(4, "Biscuit", [{ on: "2025-03-01", soon: true, overdue: true }]), more(5, "Olive", [{ on: "2099-06-01", soon: false, overdue: false }]),
      more(6, "Smudge", [{ on: "2099-01-02", soon: true, overdue: false }]));
    if (scope) rpc.jc_cat_register = () => ok(reg);
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.goto("cats/");
    await expect(page.locator(`#caCats [data-cat="${K1}"], #caVetDue [data-cat="${K1}"]`)).toHaveCount(1);          // drawn, and once
    const group = page.locator("#caVetDue [data-cat]"), card = (n) => page.locator(`#caVetDue [data-cat="${id(n)}"]`);
    if (coord) {
      await expect(page.locator("#caVetDueHead")).toHaveText(T.h);
      await expect(group).toHaveCount(3);
      expect(await group.evaluateAll((bs) => bs.map((b) => b.dataset.cat))).toEqual([id(4), id(6), K1]);                // the longest overdue first
      await expect(card(4)).toContainText(T.past);
      await expect(card(1)).not.toContainText(T.past);
      await expect(card(1)).toContainText("2099");
      expect(await placeholder(card(4).locator(".ptph")), "Vet Due").toBe("cats");
      await expect(page.locator(`#caCats [data-cat="${id(5)}"]`)).toHaveCount(1);                                    // June: not yet
      const [missingY, vetDueY, searchY] = await tops(page, "#caMissingHead", "#caVetDueHead", "#caQ");
      expect(missingY).toBeLessThan(vetDueY);
      expect(vetDueY).toBeLessThan(searchY);
      if (process.env.SHOT_DIR && scope === "cats") for (const width of [320, 375]) {
        await page.setViewportSize({ width, height: 740 });
        await page.screenshot({ path: `${process.env.SHOT_DIR}/vet-due-${lang}-${width}.png`, fullPage: true });
      }
      await page.locator("#caQ").fill("Biscuit");
      await expect(page.locator("#caCats [data-cat]")).toHaveCount(1);                                               // the search still finds one that is due
      await page.locator("#caQ").fill("");
    } else await expect(page.locator("#caVetDueHead, #caVetDue")).toHaveCount(0);
    await page.locator(`[data-cat="${K1}"]`).click();
    await expect(page.locator("#caFacts")).toBeVisible();
    if (scope) {
      await expect(page.locator("#caHealth")).toContainText(T.h);
      await expect(page.locator("#caHealth")).toContainText("2099");
      await expect(page.locator("#caAlsoDue")).toHaveCount(0);                                                       // not a cat of theirs
    } else await expect(page.locator("#view")).not.toContainText(T.h);
  });
}
test("NTF-c: no vet date in the next week: no group", async ({ page }) => {
  const rpc = member(["cats"]), reg = regFor(true);
  reg.cats[0].vet_due = [{ on: "2099-06-01", soon: false, overdue: false }];
  rpc.jc_cat_register = () => ok(reg);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator(`#caCats [data-cat="${K1}"]`)).toHaveCount(1);
  await expect(page.locator("#caVetDueHead, #caVetDue")).toHaveCount(0);
});

// code review M2: hiding a vet entry takes its date away on the server, showing it brings the date back; the page follows
test("NTF-c: hiding or showing a vet entry updates Vet Due and the cat's page without a reload; the list keeps its place and focus", async ({ page }) => {
  const rpc = vetBackend(["cats"], { activity: [] });
  let hidden = false;
  rpc.jc_cat_log_hide = (a) => { hidden = a.p_hidden; return ok({ vet: vetItem(true, { hidden }) }); };
  rpc.jc_cat_register = () => { const reg = regFor(true); reg.cats[0].vet_due = hidden ? [] : [{ on: "2099-01-04", soon: true, overdue: false }]; return ok(reg); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  const due = page.locator(`#caVetDue [data-cat="${K1}"]`), hide = page.locator(`[data-lhide="vet:${VT1}"]`);
  await expect(due).toHaveCount(1);
  await page.evaluate(() => { window.__sameLoad = true; });
  for (const [say, there] of [["Show Again", 0], ["Hide", 1]]) {
    // from the Activity tab, back to the cats
    await page.locator("#caTab_log").click();
    const read = page.waitForResponse((r) => r.url().endsWith("/rpc/jc_cat_register") && r.request().method() === "POST");
    await hide.click();
    await expect(hide).toHaveText(say);
    await read;
    await expect(hide).toBeFocused();
    await expect(page.locator("#msg")).toHaveText(there ? "Shown again." : "Hidden.");
    await page.locator("#caTab_cats").click();
    await expect(due).toHaveCount(there);
    await expect(page.locator(`#caCats [data-cat="${K1}"]`)).toHaveCount(1 - there);
  }
  await due.click();
  for (const [say, there] of [["Show Again", 0], ["Hide", 1]]) {
    // from the cat's own Activity, back to About
    await page.locator("#caPg_log").click();
    await hide.click();
    await expect(hide).toHaveText(say);
    await page.locator("#caPg_about").click();
    await expect(page.locator("#caHealth").getByText("Vet Due", { exact: true })).toHaveCount(there);
  }
  expect(await page.evaluate(() => window.__sameLoad)).toBe(true);
});

test("CC-5: residents see 'Vaccinated' + see-a-doctor line and only shared invoices; volunteers get no vet button", async ({ page }) => {
  const sink = { activity: [] };
  const rpc = vetBackend([], sink);
  const pub = JSON.parse(JSON.stringify(PUB));
  pub.cats[0].vaccinated = true;
  pub.cats[0].invoices = [{ on: "2026-11-17", done: ["vaccination"], invoice_no: "INV-42", doc_url: DRIVE },
                          { on: "2026-10-01", done: ["checkup"], invoice_no: "INV-7", doc_url: "https://evil.example/x" }];
  pub.cats[1].vaccinated = false; pub.cats[1].invoices = [];
  rpc.jc_cats_public = () => ok(pub);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("#caHealth")).toContainText("Vaccinated");
  await expect(page.locator("#caHealth")).toContainText("✓ Rabies, up to date");
  await expect(page.locator("#caVaccHelp")).toHaveText("After a scratch or bite, always see a doctor. A record here never replaces that.");
  await expect(page.locator("#caVacc")).toHaveCount(0);
  const inv = page.locator("#caInvoices li");
  await expect(inv).toHaveCount(2);
  await expect(inv.nth(0)).toContainText("Vaccination · Invoice INV-42");
  await expect(inv.nth(0).locator("a")).toHaveAttribute("href", DRIVE);
  await expect(inv.nth(1).locator("a")).toHaveCount(0);                         // not a Drive / Docs link: text only
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-resident-vet.png", fullPage: true });
  expect(sink.activity.length).toBe(0);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K2}"]`).click();
  await expect(page.locator("#caHealth")).not.toContainText("Vaccinated");
  await expect(page.locator("#caInvoices")).toHaveCount(0);
  // a volunteer: no vet button on the cat's Activity tab
  await stubBackend(page, { rpc: vetBackend(["cats_vol"], { activity: [] }) });
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await page.locator("#caPg_log").click();
  await expect(page.locator("#caCatSeen")).toBeVisible();
  await expect(page.locator("#caCatVet")).toHaveCount(0);
});

test("CC-5 Arabic: the vet form, vaccines and a vet entry read right to left; a Latin vaccine name keeps its order", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const sink = { activity: [] };
  const rpc = vetBackend(["cats"], sink);
  const reg = regFor(true);
  reg.cats[0].vaccines = [{ vaccine: "rabies", name: "Rabisin", given: "2026-01-10", next_due: "2027-01-10", overdue: false }];
  reg.cats[0].invoices = [{ on: "2026-11-17", done: ["vaccination"], invoice_no: "INV-42", doc_url: DRIVE }];
  rpc.jc_cat_register = () => ok(reg);
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("#caVacc li .nm")).toHaveText(/^داء الكلب · ⁨?Rabisin⁩?$/);
  const st = page.locator("#caVacc li .st");                                          // code review M1: never forced left-to-right
  await expect(st).toContainText("الجرعة التالية");
  expect(await st.evaluate((n) => n.textContent.charCodeAt(0))).toBe(0x2068);
  await expect(page.locator("#caInvoices li")).toContainText("الفاتورة INV-42");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-vaccines-ar.png", fullPage: true });
  await page.locator("#caPg_log").click();
  await expect(page.locator(`.caLog[data-log="${VT1}"]`)).toContainText("زيارة بيطرية");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-vet-entry-ar.png", fullPage: true });
  await page.locator("#caCatVet").click();
  await page.locator('[data-vtdone="vaccination"]').check();
  await expect(page.locator("#caVtVac_rabies")).toHaveText("داء الكلب");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-vet-form-ar.png", fullPage: true });
});

test("CC-5: the vet form refuses what the server would (dates, unticked vaccine, sharing without an invoice); saved from a cat, it returns there with the new vaccine", async ({ page }) => {
  const sink = { activity: [] };
  const rpc = vetBackend(["cats"], sink);
  let saved = false, regReads = 0;
  rpc.jc_cat_vet_add = (a) => { sink.vet = a; saved = true; return ok({ vet: vetItem(true) }); };
  rpc.jc_cat_register = () => { regReads++; const r = regFor(true);
    if (saved) r.cats[0].vaccines = [{ vaccine: "core", name: null, given: isoIn(0), next_due: null, overdue: false }];
    return ok(r); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  await expect(page.locator("#caVacc")).toHaveCount(0);
  await page.locator("#caPg_log").click();
  await page.locator("#caCatVet").click();
  await page.locator('[data-vtdone="checkup"]').check();
  await page.locator("#caVtOn").fill(isoIn(2));
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose the date of the visit. It can't be in the future.");
  await page.locator("#caVtOn").fill("1999-12-31");
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Choose the date of the visit. It can't be in the future.");
  await page.locator("#caVtOn").fill(isoIn(-10));
  await page.locator("#caVtDue").fill(isoIn(-10));                                 // not after the visit
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("The next date must be after the visit, and within 5 years.");
  await expect(page.locator("#caVtDue")).toBeFocused();
  await page.locator("#caVtDue").fill(isoIn(-10 + 365 * 5 + 3));                   // more than 5 years on
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("The next date must be after the visit, and within 5 years.");
  await page.locator("#caVtDue").fill("");
  // a vaccine chosen, then Vaccination unticked: nothing about a vaccine is sent
  await page.locator('[data-vtdone="vaccination"]').check();
  await page.locator("#caVtVac_other").click();
  await page.locator("#caVtVName").fill("FeLV");
  await page.locator('[data-vtdone="vaccination"]').uncheck();
  await expect(page.locator("#caVtVacBox")).toBeHidden();
  await page.locator("#caVtShared").check();
  await page.locator("#caVtSave").click();
  await expect(page.locator("#msg")).toHaveText("Add the invoice number or the link before showing it to residents.");
  await expect(page.locator("#caVtInv")).toBeFocused();
  await page.locator("#caVtInv").fill("INV-9");
  const before = regReads;
  await page.locator("#caVtSave").click();
  await expect(page.locator("h1")).toHaveText("Caramel");                           // back on the cat it was logged from
  expect(sink.vet.p_fields).toEqual({ visited_on: isoIn(-10), clinic: null, done: ["checkup"], vaccine: null, vaccine_name: null,
    next_due: null, invoice_no: "INV-9", doc_url: null, shared: true, note: null, cats: [K1] });   // exact
  await expect.poll(() => regReads).toBeGreaterThan(before);                      // the register is read again
  await page.locator("#caPg_about").click();
  await expect(page.locator("#caVacc li")).toContainText("Core (FVRCP)");
});

// UI review 2026-11-20 (docs/qa/cats-ui-review-2026-11-20.md)
test("UI review #3: a missing cat's banner offers Report seeing to the programme; it opens the sighting with the cat chosen", async ({ page }) => {
  await stubBackend(page, { rpc: logBackend(["cats_vol"], { activity: [] }) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K2}"]`).click();
  await expect(page.locator("#caAlarm b")).toHaveText("C-002 is missing");
  await expect(page.locator("#caAlarm #caAlarmSeen")).toHaveText("Report Seeing C-002");    // on About, not one tab away
  await expect(page.locator("#caSeenRep")).toHaveCount(0);
  await page.locator("#caAlarmSeen").click();
  await expect(page.locator("#caSCat")).toHaveValue(K2);
});

test("UI review #4: the cat page's label columns line up across About, Health and Where", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats_vol"]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();
  const xs = await page.locator("#caFacts dd, #caHealth dd, #caWhere dd").evaluateAll((ds) => ds.map((d) => Math.round(d.getBoundingClientRect().left)));
  expect(xs.length).toBeGreaterThan(5);
  expect(new Set(xs).size).toBe(1);
});

test("UI review #9: the Activity help names residents' invoice view only to coordinators; #2: the ? links to the Cats Help page", async ({ page }) => {
  await stubBackend(page, { rpc: logBackend(["cats_vol"], { activity: [] }) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator("#caLogHelp")).toHaveText("Feeding visits, sightings, vet visits and road incidents, newest first. Kept as the programme's history.");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/cats\/$/);   // HLF: the help sheet is gone; the ? links to Help
});

test("UI review #9: a coordinator's Activity help adds what residents see", async ({ page }) => {
  await stubBackend(page, { rpc: logBackend(["cats"], { activity: [] }) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator("#caLogHelp")).toContainText("residents see only \"Vaccinated\", whether a cat is sterilised, invoices you choose to show them, and road incidents on the map");
});

// ---------- Cats UI review (2026-11-25) ----------
test("Cats UI review #2: one active station / cat seen / kitten is singular", async ({ page }) => {
  const rpc = logBackend(["cats"], { activity: [] });
  const one = Object.assign({}, ITEMS[0], { headcount: 1, unfamiliar: 1, kittens: 1 });
  rpc.jc_cat_activity = () => ok({ items: [one], more: false, can_edit: true });
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_areas").click();
  await expect(page.locator(".caArea .help").first()).toHaveText("1 active station");
  await page.locator("#caTab_log").click();
  await expect(page.locator(`.caLog[data-log="${V1}"]`)).toContainText("1 cat seen · 1 unfamiliar · 1 kitten");
  await expect(page.locator(`.caLog[data-log="${V1}"]`)).not.toContainText("kittens");
});

test("Cats UI review #1 + #7: a problem is amber, not the success green; a hidden sighting's chips share one row", async ({ page }) => {
  const rpc = logBackend(["cats"], { activity: [] });
  rpc.jc_cat_activity = () => ok({ items: [ITEMS[0], Object.assign({}, ITEMS[1], { hidden: true })], more: false, can_edit: true });
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  const prob = page.locator(`.caLog[data-log="${V1}"] .caProblem`);
  const [border, warn, accent] = await prob.evaluate((p) => {
    const probe = document.createElement("i"); document.body.appendChild(probe);
    const col = (v) => { probe.style.color = "var(" + v + ")"; return getComputedStyle(probe).color; };
    const r = [getComputedStyle(p).borderTopColor, col("--jc-warn"), col("--jc-accent")]; probe.remove(); return r; });
  expect(border).toBe(warn);
  expect(border).not.toBe(accent);
  const chips = page.locator(`.caLog[data-log="${SI1}"] .head`).first().locator(".chip");
  await expect(chips).toHaveCount(2);                                         // Hidden + Not identified yet, one row
  const ys = await chips.evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  expect(ys[0]).toBe(ys[1]);
  // the map's drawing layer runs on under the words (clipped, so nobody sees it) and the scan then can't judge them
  await page.locator(".caLog[data-hidden]").first().scrollIntoViewIfNeeded();   // maps are built as they come near
  await page.locator(".caLog[data-hidden] .leaflet-container").evaluate((n) => n.remove());
  await readable(page, ".caLog[data-hidden]", ["select"]);
  if (process.env.SHOT_DIR) {
    await page.locator(`.caLog[data-log="${V1}"]`).screenshot({ path: process.env.SHOT_DIR + "/cats-problem-amber.png" });
    await page.locator(`.caLog[data-log="${SI1}"]`).screenshot({ path: process.env.SHOT_DIR + "/cats-hidden-chips.png" });
  }
});

test("Cats UI review #4 + #8: Add a cat is the compact button like Add a station; a wrapped status line never starts with the dot", async ({ page }) => {
  await stubBackend(page, { rpc: member(["cats"]) });
  await signIn(page);
  await page.goto("cats/");
  // the tab draws more than once as its data arrives: measure with a retry, never a one-off boundingBox (CI race)
  const vw = page.viewportSize().width;
  await expect.poll(async () => { const b = await page.locator("#caAddCat").boundingBox(); return b ? b.width : Infinity; })
    .toBeLessThan(vw / 2);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cats-add-cat-compact.png" });
  await page.locator(`[data-cat="${K1}"]`).click();
  // every dot is held to the word before it (regex: matched on the raw text, no whitespace folding)
  await expect(page.locator("#caFacts dd").first()).toHaveText(/^(?![\s\S]* ·)[\s\S]*\u00a0· /);
});

// IM-1 — the programme map's layers (docs/plans/IM-1-contract.md rows 1, 2, 6). jc_cat_map_points: a pinned sighting of a
// register cat, one placed at station S-001 (drawn at its pin), and one area-only (counted, not drawn).
const MP_POINTS = [
  { id: "ffffffff-0000-4000-8000-000000000001", seen_at: "2026-12-06T08:00:00Z", lat: 24.531, lng: 54.432, placed: "pin",
    station_id: null, cat: { id: K1, code: "C-001", name: "Caramel" }, description: null },
  { id: "ffffffff-0000-4000-8000-000000000002", seen_at: "2026-12-05T08:00:00Z", lat: 24.5301, lng: 54.4301, placed: "station",
    station_id: S1, cat: null, description: "Grey tabby" },
];
function mapBackend(scopes, sink, answer) {
  const rpc = member(scopes);
  rpc.jc_cat_map_points = (a) => { sink.push(a); return answer(a); };
  return rpc;
}

test("IM-1 map layers: Stations · Sightings pills, the period, sightings at their pin or their station, the count line", async ({ page }) => {
  const sink = [];
  await stubBackend(page, { rpc: mapBackend(["cats_vol"], sink, (a) =>
    ok(a.p_days === 30 ? { points: [], truncated: false, unplaced: 0, days: 30 } : { points: MP_POINTS, truncated: false, unplaced: 1, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  const pins = page.locator("#caMap path.leaflet-interactive"), sights = page.locator("#caMap path.caSightPin");
  await expect(page.locator("#caLayers button")).toHaveText(["Stations", "Sightings", "Colonies", "Incidents"]);   // IM-2 Colonies, IM-4 Incidents
  await expect(page.locator("#caLy_stations")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caLy_sightings")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#caPeriod")).toHaveCount(0);                         // the period belongs to the sightings
  await expect(pins).toHaveCount(2);                                               // the two stations, as before
  expect(sink).toHaveLength(0);                                                    // nothing fetched until asked
  const stPins = page.locator("#caMap path.leaflet-interactive:not(.caSightPin)");
  await stPins.nth(0).dispatchEvent("click");                                     // UI review U1: no count before sightings load
  await expect(page.locator(".leaflet-popup .pop > b")).toContainText("S-001");
  await expect(page.locator(".leaflet-popup [data-sightn]")).toHaveCount(0);
  await page.locator(".leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);

  await page.locator("#caLy_sightings").click();
  await expect(page.locator("#caLy_sightings")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caLy_sightings")).toBeFocused();
  await expect(page.locator("#caPeriod button")).toHaveText(["30 Days", "90 Days", "12 Months", "All"]);
  await expect(page.locator("#caPd_90")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caMapCount")).toHaveText("3 sightings · 1 without a pin");
  expect(sink).toEqual([{ p_days: 90 }]);
  await expect(sights).toHaveCount(2);                                             // the area-only one isn't drawn
  await expect(pins).toHaveCount(4);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im1-layers.png", fullPage: true });
  await stPins.nth(0).dispatchEvent("click");                                     // U1: the sighting hidden under S-001 is counted
  await expect(page.locator(".leaflet-popup [data-sightn]")).toHaveText("1 sighting here in this period");
  await page.locator(".leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);

  await sights.nth(1).dispatchEvent("click");                                     // placed at S-001: says so
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("Grey tabby");
  await expect(page.locator(".leaflet-popup .pop")).toContainText("At station S-001 · Behind the souk");
  await page.locator(".leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  await sights.nth(0).dispatchEvent("click");
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("C-001 · Caramel");
  await expect(page.locator(".leaflet-popup [data-popcat]")).toHaveText("Open Cat");
  await page.locator(".leaflet-popup-close-button").click();
  await expect(page.locator(".leaflet-popup")).toHaveCount(0);

  await page.locator("#caLy_stations").click();                                    // stations off: only the sightings stay
  await expect(page.locator("#caLy_stations")).toHaveAttribute("aria-pressed", "false");
  await expect(pins).toHaveCount(2);
  await expect(sights).toHaveCount(2);
  await expect(page.locator("#caStList .caStation")).toHaveCount(2);              // the list under the map stays

  await page.locator("#caPd_30").click();
  await expect(page.locator("#caMapCount")).toHaveText("No sightings in this period.");
  await expect(sights).toHaveCount(0);
  await page.locator("#caPd_all").click();
  await expect(sights).toHaveCount(2);
  expect(sink).toEqual([{ p_days: 90 }, { p_days: 30 }, { p_days: null }]);

  await page.locator("#caLy_sightings").click();                                   // both off: an empty map, nothing asked
  await expect(pins).toHaveCount(0);
  await expect(page.locator("#caPeriod")).toHaveCount(0);
  expect(sink).toHaveLength(3);
});

test("IM-1 map errors: a failed load says so in words and leaves no stale pins; Try again by tapping the pill", async ({ page }) => {
  const sink = [];
  let fail = false;
  await stubBackend(page, { rpc: mapBackend(["cats"], sink, () =>
    fail ? raise("UNKNOWN") : ok({ points: MP_POINTS, truncated: true, unplaced: 0, days: 90 })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_sightings").click();
  await expect(page.locator("#caMapCount")).toHaveText("2 sightings · showing the newest 2,000");
  await expect(page.locator("#caMap path.caSightPin")).toHaveCount(2);
  fail = true;
  await page.locator("#caPd_365").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again.");
  await expect(page.locator("#caMap path.caSightPin")).toHaveCount(0);            // never the 90-day pins under a 12-month pill
  await expect(page.locator("#caMapCount")).toHaveText("");
  fail = false;
  await page.locator("#caLy_sightings").click();                                   // off, then on again: asks again
  await page.locator("#caLy_sightings").click();
  await expect(page.locator("#caMap path.caSightPin")).toHaveCount(2);
  expect(sink.map((a) => a.p_days)).toEqual([90, 365, 365]);
});

test("IM-1 residents: no sightings pills or call (IM-4: Stations · Incidents only); the public stations map as before", async ({ page }) => {
  const sink = [];
  await stubBackend(page, { rpc: mapBackend([], sink, () => raise("NOT_ADMIN")) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMap path.leaflet-interactive")).toHaveCount(1);
  await expect(page.locator("#caLayers button")).toHaveText(["Stations", "Incidents"]);          // IM-4: no Sightings / Colonies
  await expect(page.locator("#caTab_stations")).toHaveText("Map");                                // the tab is "Map" (Zee 2026-12-09)
  await expect(page.locator("#caStListH")).toHaveText("Stations");                                // the list under the map keeps its name
  expect(await page.locator("#caStListH").evaluate((h) => h.compareDocumentPosition(document.getElementById("caStList")) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
  await expect(page.locator("#caPeriod")).toHaveCount(0);
  await expect(page.locator(".sortopts [data-sort]")).toHaveText(["Nearest Home", "Nearest Me"]);   // as before
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im1-resident-stations.png", fullPage: true });
  expect(sink).toHaveLength(0);
});

test("IM-1 Arabic: the layer and period pills and the count line, right to left", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const sink = [];
  await stubBackend(page, { rpc: mapBackend(["cats_vol"], sink, () => ok({ points: MP_POINTS, truncated: false, unplaced: 1, days: 90 })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_sightings").click();
  await expect(page.locator("#caLayers button")).toHaveText(["نقاط الإطعام", "المشاهدات", "المستعمرات", "الحوادث"]);   // IM-2, IM-4
  await expect(page.locator("#caTab_stations")).toHaveText("الخريطة");
  await expect(page.locator("#caStListH")).toHaveText("نقاط الإطعام");
  await expect(page.locator("#caPeriod button")).toHaveText(["30 يومًا", "90 يومًا", "12 شهرًا", "الكل"]);
  await expect(page.locator("#caMapCount")).toHaveText("المشاهدات: 3 · بلا دبوس: 1");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im1-layers-ar.png", fullPage: true });
});

test("IM-1 code review M1: when the sightings arrive, focus stays on the pill just tapped", async ({ page }) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const sink = [];
  await stubBackend(page, { rpc: mapBackend(["cats_vol"], sink, () => ok({ points: MP_POINTS, truncated: false, unplaced: 0, days: 90 })) });
  await page.route(/jc_cat_map_points/, async (route) => { await gate; await route.fallback(); });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_sightings").click();
  await expect(page.locator("#caMapCount")).toHaveText("One moment…");
  await expect(page.locator("#caLy_sightings")).toBeFocused();
  release();
  await expect(page.locator("#caMapCount")).toHaveText("2 sightings");
  await expect(page.locator("#caLy_sightings")).toBeFocused();                    // not dropped to the page
});

test("IM-1 UI review U2: sightings off screen widen the map when they arrive; a toggle never moves it", async ({ page }) => {
  const FAR = { id: "ffffffff-0000-4000-8000-000000000009", seen_at: "2026-12-04T08:00:00Z", lat: 24.60, lng: 54.50, placed: "pin",
    station_id: null, cat: null, description: "Far away" };
  await stubBackend(page, { rpc: mapBackend(["cats_vol"], [], () => ok({ points: [FAR], truncated: false, unplaced: 0, days: 90 })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  const inView = () => page.evaluate(() => smap.getBounds().contains(L.latLng(24.60, 54.50)));
  expect(await inView()).toBe(false);                                              // fitted to the stations only
  await page.locator("#caLy_sightings").click();
  await expect(page.locator("#caMap path.caSightPin")).toHaveCount(1);
  await expect.poll(inView).toBe(true);                                            // widened to show it
  const before = await page.evaluate(() => [smap.getCenter().lat, smap.getCenter().lng, smap.getZoom()]);
  await page.locator("#caLy_stations").click();                                    // a toggle: the view stays put
  await page.locator("#caLy_stations").click();
  expect(await page.evaluate(() => [smap.getCenter().lat, smap.getCenter().lng, smap.getZoom()])).toEqual(before);
});

// IM-2 — colonies (docs/plans/IM-2-contract.md rows 1, 3). A colony = a sighting with a headcount + new_colony.
test("IM-2 colony form: How many cats + New colony; a colony hides the station, needs a pin and 2+ cats; Activity shows it", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5333, longitude: 54.4333 });
  const sink = { activity: [] };
  const rpc = logBackend(["cats_vol"], sink);
  const COL = Object.assign({}, ITEMS[1], { id: "ffffffff-0000-4000-8000-0000000000c1", description: "Six behind the site office",
    headcount: 6, new_colony: true });
  const HEAD = Object.assign({}, ITEMS[1], { id: "ffffffff-0000-4000-8000-0000000000c2", description: "Grey and friends", headcount: 3 });
  rpc.jc_cat_activity = (a) => { sink.activity.push(a); return ok({ items: [COL, HEAD, ITEMS[0]], more: false, can_edit: false }); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  const col = page.locator(`.caLog[data-log="${COL.id}"]`), head = page.locator(`.caLog[data-log="${HEAD.id}"]`);
  await expect(col.locator("[data-colony]")).toHaveText("New colony");                       // row 1: Activity
  await expect(col).toContainText("6 cats seen");
  await expect(head.locator("[data-colony]")).toHaveCount(0);
  await expect(head).toContainText("3 cats seen");

  await page.locator("#caLogAct").click();
  await page.locator("#caKind_sighting").click();
  await expect(page.locator("#caSHead")).toBeVisible();
  await expect(page.locator("#caSCol")).not.toBeChecked();
  await page.locator("#caSDesc").fill("Six behind the site office");
  await page.locator("#caSSt").selectOption(S2);
  await expect(page.locator("#caSPlaceBox")).toBeHidden();
  await page.locator("#caSCol").check();                                                     // a colony is never at a station
  await expect(page.locator("#caSStBox")).toBeHidden();
  await expect(page.locator("#caSPlaceBox")).toBeVisible();
  await expect(page.locator("#caSColHelp")).toHaveText("Several cats living here that no station looks after yet. Needs a pin on the map and at least 2 cats.");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im2-form.png", fullPage: true });
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("A new colony needs a pin on the map, not a station.");
  await page.locator("#caSWAdd").click();
  await expect(page.locator("#caSWOk")).toBeEnabled();
  await page.locator("#caSWOk").click();
  await page.locator("#caSHead").fill("1");
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("A new colony needs at least 2 cats.");
  await expect(page.locator("#caSHead")).toBeFocused();
  await page.locator("#caSHead").fill("201");
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Counts are whole numbers: up to 200 cats, 50 unfamiliar cats or kittens.");
  expect(sink.sighting).toBeUndefined();                                                     // nothing sent yet
  await page.locator("#caSHead").fill("6");
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Sighting saved.");
  expect(sink.sighting.p_fields).toEqual({ seen_at: expect.any(String), note: null, description: "Six behind the site office",
    lat: expect.any(Number), lng: expect.any(Number), headcount: 6, new_colony: true });         // exact: no station
});

test("IM-2 colony form: a plain sighting with a count sends headcount only; unticking the colony brings the station back", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: logBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator("#caLogAct").click();
  await page.locator("#caKind_sighting").click();
  await page.locator("#caSCol").check();
  await page.locator("#caSCol").uncheck();
  await expect(page.locator("#caSStBox")).toBeVisible();
  await page.locator("#caSDesc").fill("Two gingers");
  await page.locator("#caSSt").selectOption(S1);
  await page.locator("#caSHead").fill("2");
  await page.locator("#caSSave").click();
  await expect(page.locator("#msg")).toHaveText("Sighting saved.");
  expect(sink.sighting.p_fields).toEqual({ seen_at: expect.any(String), note: null, description: "Two gingers", station_id: S1, headcount: 2 });
});

const MP_COLONY = { id: "ffffffff-0000-4000-8000-0000000000c3", seen_at: "2026-12-07T08:00:00Z", lat: 24.533, lng: 54.434, placed: "pin",
  station_id: null, cat: null, description: "Behind the site office", headcount: 6, new_colony: true };
test("IM-2 map: a Colonies pill; colonies drawn as a numbered pin; Sightings shows the rest; the count line names both", async ({ page }) => {
  const sink = [];
  await stubBackend(page, { rpc: mapBackend(["cats"], sink, (a) =>
    ok({ points: MP_POINTS.concat([MP_COLONY]), truncated: false, unplaced: 1, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  const sights = page.locator("#caMap path.caSightPin"), cols = page.locator("#caMap .pin.caColony");
  await expect(page.locator("#caLayers button")).toHaveText(["Stations", "Sightings", "Colonies", "Incidents"]);   // IM-4
  await expect(page.locator("#caLy_colonies")).toHaveAttribute("aria-pressed", "false");

  await page.locator("#caLy_colonies").click();                                    // colonies alone
  await expect(page.locator("#caPeriod button")).toHaveCount(4);                   // the period applies to colonies too
  await expect(page.locator("#caMapCount")).toHaveText("1 colony");
  await expect(cols).toHaveCount(1);
  await expect(cols).toHaveText("6");
  await expect(sights).toHaveCount(0);
  expect(sink).toEqual([{ p_days: 90 }]);
  await cols.first().click();
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("New colony · 6 cats");
  await expect(page.locator(".leaflet-popup .pop")).toContainText("Behind the site office");
  await expect(page.locator(".leaflet-popup .pop")).toContainText("Seen");
  await expect(page.locator(".leaflet-popup .popacts a")).toHaveText("Open in Google Maps");
  await page.locator(".leaflet-popup-close-button").click();

  await page.locator("#caLy_sightings").click();                                   // overlay: both, one fetch
  await expect(page.locator("#caMapCount")).toHaveText("3 sightings · 1 colony · 1 without a pin");
  await expect(sights).toHaveCount(2);
  await expect(cols).toHaveCount(1);
  expect(sink).toHaveLength(1);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im2-map.png", fullPage: true });

  await page.locator("#caLy_colonies").click();                                    // colonies off: sightings as IM-1
  await expect(cols).toHaveCount(0);
  await expect(sights).toHaveCount(2);
  await expect(page.locator("#caMapCount")).toHaveText("3 sightings · 1 without a pin");

  await page.locator("#caLy_sightings").click();
  await page.locator("#caLy_colonies").click();
  await page.locator("#caPd_30").click();
  await expect(page.locator("#caMapCount")).toHaveText("1 colony");
});

test("IM-2 map: no colonies in the period says so in words", async ({ page }) => {
  await stubBackend(page, { rpc: mapBackend(["cats_vol"], [], () => ok({ points: MP_POINTS, truncated: false, unplaced: 0, days: 90 })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_colonies").click();
  await expect(page.locator("#caMapCount")).toHaveText("No colonies in this period.");
  await expect(page.locator("#caMap .pin.caColony")).toHaveCount(0);
});

test("IM-2 Arabic: the Colonies pill, the colony popup and the form, right to left", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(page, { rpc: mapBackend(["cats"], [], () => ok({ points: [MP_COLONY], truncated: false, unplaced: 0, days: 90 })) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_colonies").click();
  await expect(page.locator("#caLy_colonies")).toHaveText("المستعمرات");
  await expect(page.locator("#caMapCount")).toHaveText("مستعمرة واحدة");
  await page.locator("#caMap .pin.caColony").click();
  await expect(page.locator(".leaflet-popup .pop > b")).toHaveText("مستعمرة جديدة · 6 قطط");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im2-map-ar.png", fullPage: true });
});

test("IM-2 Arabic: the sighting form's count and New colony, right to left", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(page, { rpc: logBackend(["cats_vol"], { activity: [] }) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator("#caLogAct").click();
  await page.locator("#caKind_sighting").click();
  await page.locator("#caSCol").check();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("label.check:has(#caSCol)")).toHaveText("مستعمرة جديدة");
  await expect(page.locator("#caSStBox")).toBeHidden();
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im2-form-ar.png", fullPage: true });
});

// ---------- IM-4: road incidents in the app (docs/plans/IM-4-contract.md) ----------
const IN1 = "ffffffff-0000-4000-8000-0000000000e1", IN2 = "ffffffff-0000-4000-8000-0000000000e2", IN3 = "ffffffff-0000-4000-8000-0000000000e3";
function incItem(extra) {
  return Object.assign({ kind: "incident", id: IN1, at: "2026-11-18T05:00:00+00:00", happened_at: "2026-11-18T05:00:00+00:00",
    logged_at: "2026-11-18T05:10:00+00:00", outcome: "killed", lat: 24.53, lng: 54.43,
    cat: { id: K1, code: "C-001", name: "Caramel", status: "community" }, description: null, note: "Main road by the gate",
    by: "Vera", edited: false, mine: false, hidden: false, can_hide: true, can_edit: true, can_mark_deceased: true }, extra);
}
/* a programme member's backend with the incident calls recorded in sink: { add: [], edit: [], mark: [], hide: [], activity: [] } */
function incBackend(scopes, sink, items) {
  const rpc = logBackend(scopes, sink);
  sink.add = []; sink.edit = []; sink.mark = []; sink.hide = []; sink.reg = 0; sink.order = [];
  const reg = rpc.jc_cat_register;
  rpc.jc_cat_register = (a, c) => { sink.reg++; sink.order.push("register");
    if (!sink.mark.length && !sink.add.some((x) => x.p_fields.outcome === "killed")) return reg(a, c);
    const r = reg(a, c).body;                                                                   // after a killed write: C-001 is Deceased
    return ok(Object.assign({}, r, { cats: r.cats.map((k) => (k.id === K1 ? Object.assign({}, k, { status: "deceased" }) : k)) })); };
  rpc.jc_cat_activity = (a) => { sink.activity.push(a);
    return ok({ items: (sink.edit.length && sink.afterEdit) || items || [], more: false, can_edit: scopes.includes("cats") }); };
  rpc.jc_cat_incident_add = (a) => { sink.add.push(a); sink.order.push("add"); return ok({ incident: incItem({ id: IN3 }) }); };
  rpc.jc_cat_incident_edit = (a) => { sink.edit.push(a); return ok({ incident: incItem({ edited: true }) }); };
  rpc.jc_cat_incident_mark_deceased = (a) => { sink.mark.push(a); sink.order.push("mark");
    return ok({ incident: incItem({ can_mark_deceased: false, cat: { id: K1, code: "C-001", name: "Caramel", status: "deceased" } }) }); };
  rpc.jc_cat_log_hide = (a) => { sink.hide.push(a); return ok({ incident: incItem({ hidden: a.p_hidden }) }); };
  return rpc;
}
async function openIncForm(page) {
  await page.locator("#caTab_log").click();
  await page.locator("#caLogAct").click();
  await page.locator("#caKind_incident").click();
}
async function dropPin(page) {
  await page.context().grantPermissions(["geolocation"]);                                   // as the other pin tests
  await page.locator("#caIWAdd").click();
  await expect(page.locator("#caIWOk")).toBeEnabled();
  await page.locator("#caIWOk").click();
}
/* datetime-local value on the page's clock, ms from now */
async function localWhen(page, ms) {
  return page.evaluate((d) => { const t = new Date(Date.now() + d), p = (n) => ("0" + n).slice(-2);
    return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate()) + "T" + p(t.getHours()) + ":" + p(t.getMinutes()); }, ms);
}

test("IM-4 incident form: the Road Incident pill per role; refusals in words with nothing sent; the exact payload", async ({ page }) => {
  const sink = { activity: [] };
  const pb = protocolsRpc(["cats_vol"]);
  const { calls } = await stubBackend(page, { rpc: Object.assign(incBackend(["cats_vol"], sink), pb.rpc) });
  await signIn(page);
  const trip = await protocolsTrip(page, pb, calls, { first: "#caICat",                       // CC-8c
    go: async () => { await page.goto("cats/"); await openIncForm(page); },
    kept: async () => { await expect(page.locator("#caIDesc")).toHaveValue("Grey tabby"); await expect(page.locator("#caIOut_injured")).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("#caIWMove")).toBeVisible(); } });
  await expect(page.locator("#caKind button")).toHaveText(["Feeding Visit", "Sighting", "Road Incident"]);   // volunteers: no Vet
  await expect(page.locator("#caIOut button")).toHaveText(["Injured", "Killed", "Near Miss"]);
  await expect(page.locator("#caIPlaceHelp")).toHaveText("Drop a pin where it happened. A pin is needed.");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-form.png", fullPage: true });
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Choose the cat, or describe it.");
  await page.locator("#caIDesc").fill("Grey tabby");
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Choose what happened: Injured, Killed or Near Miss.");
  await page.locator("#caIOut_injured").click();
  await expect(page.locator("#caIOut_injured")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#caIWhen").fill(await localWhen(page, -15 * 864e5));
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Choose a date in the last 14 days, not in the future.");
  await page.locator("#caIWhen").fill(await localWhen(page, 2 * 3600e3));
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Choose a date in the last 14 days, not in the future.");
  const when = await localWhen(page, -3600e3);
  await page.locator("#caIWhen").fill(when);
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Drop a pin where it happened.");
  expect(sink.add).toHaveLength(0);                                                          // nothing sent yet
  await dropPin(page);
  await trip();
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Incident saved.");
  const iso = await page.evaluate((w) => new Date(Date.parse(w)).toISOString(), when);
  expect(sink.add).toEqual([{ p_fields: { happened_at: iso, lat: expect.any(Number), lng: expect.any(Number), outcome: "injured",
    note: null, description: "Grey tabby" } }]);
  expect(sink.add[0].p_fields.happened_at).toMatch(/Z$/);
});

test("IM-4 incident form: a coordinator gets Vet too, may date back to 2024 (not before), sends the register cat", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await openIncForm(page);
  await expect(page.locator("#caKind button")).toHaveText(["Feeding Visit", "Sighting", "Road Incident", "Vet Visit"]);
  await page.locator("#caICat").selectOption(K2);
  await expect(page.locator("#caIDescBox")).toBeHidden();
  await page.locator("#caIOut_near_miss").click();
  await page.locator("#caIWhen").fill("2023-12-30T12:00");                                 // before 1 Jan 2024 (Dubai) in any runner time zone (CI is UTC)
  await dropPin(page);
  await page.locator("#caINote").fill("  Swerved by the gate  ");
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Choose a time from 1 Jan 2024 up to now.");
  await page.locator("#caIWhen").fill("2024-03-01T10:00");
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Incident saved.");
  expect(sink.add[0].p_fields).toEqual({ happened_at: expect.stringMatching(/^2024-03-01T\d\d:00:00\.000Z$/), lat: expect.any(Number),
    lng: expect.any(Number), outcome: "near_miss", note: "Swerved by the gate", cat_id: K2 });
});

for (const [code, en, ar] of [
  ["NO_PIN", "Drop a pin where it happened.", "ضع دبوساً حيث وقع الحادث."],
  ["BAD_OUTCOME", "Choose what happened: Injured, Killed or Near Miss.", "اختر ماذا حدث: مصابة أو نافقة أو نجت بأعجوبة."],
  ["RATE_LIMITED", "That's the limit for now: 60 entries an hour. Try again later.", "هذا هو الحد حالياً: 60 إدخالاً في الساعة. حاول لاحقاً."],
  ["BAD_DATE", "Choose a date in the last 14 days, not in the future.", "اختر تاريخاً خلال آخر 14 يوماً، وليس في المستقبل."]]) {
  for (const lang of ["en", "ar"]) test(`IM-4 server refusals: ${code} in words (${lang}); the form stays`, async ({ page }) => {
    {
      const p = page;
      if (lang === "ar") await p.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
      const sink = { activity: [] }, rpc = incBackend(["cats_vol"], sink);
      rpc.jc_cat_incident_add = () => raise(code);
      await stubBackend(p, { rpc });
      await signIn(p);
      await p.goto("cats/");
      await openIncForm(p);
      await p.locator("#caIDesc").fill("x");
      await p.locator("#caIOut_killed").click();
      await dropPin(p);
      await p.locator("#caISave").click();
      await expect(p.locator("#msg")).toHaveText(lang === "en" ? en : ar);
      await expect(p.locator("#caIncForm")).toBeVisible();
    }
  });
}

test("IM-4 server refusals: NOT_KILLED on Mark Deceased, and a coordinator's BAD_DATE gets the coordinator's range", async ({ page }) => {
  const sink = { activity: [] }, rpc = incBackend(["cats"], sink, [incItem()]);
  rpc.jc_cat_incident_mark_deceased = () => raise("NOT_KILLED");
  rpc.jc_cat_incident_add = () => raise("BAD_DATE");
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  page.once("dialog", (d) => d.accept());
  await page.locator(`[data-imark="${IN1}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Only a Killed entry with a cat from the register can mark the cat Deceased.");
  await page.locator("#caLogAct").click();
  await page.locator("#caKind_incident").click();
  await page.locator("#caIDesc").fill("x");
  await page.locator("#caIOut_injured").click();
  await dropPin(page);
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Choose a time from 1 Jan 2024 up to now.");
});

test("IM-4 server refusals: NOT_KILLED in words (ar)", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const sink = { activity: [] }, rpc = incBackend(["cats"], sink, [incItem()]);
  rpc.jc_cat_incident_mark_deceased = () => raise("NOT_KILLED");
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  page.once("dialog", (d) => d.accept());
  await page.locator(`[data-imark="${IN1}"]`).click();
  await expect(page.locator("#msg")).toHaveText("لا يسجّل القطة نافقة إلا إدخال «نافقة» لقطة من السجل.");
});

test("IM-4 double tap sends one request", async ({ page }) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats_vol"], sink) });
  await page.route(/jc_cat_incident_add/, async (route) => { await gate; await route.fallback(); });
  await signIn(page);
  await page.goto("cats/");
  await openIncForm(page);
  await page.locator("#caIDesc").fill("x");
  await page.locator("#caIOut_injured").click();
  await dropPin(page);
  await page.locator("#caISave").dblclick();
  await expect(page.locator("#caISave")).toBeDisabled();
  release();
  await expect(page.locator("#msg")).toHaveText("Incident saved.");
  expect(sink.add).toHaveLength(1);
});

test("IM-4 coordinator killed: confirm names the cat and date; Cancel sends nothing; OK saves and re-reads the register", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], sink) });
  await signIn(page);
  await page.goto("cats/");
  await openIncForm(page);
  await page.locator("#caICat").selectOption(K1);
  await page.locator("#caIOut_killed").click();
  await page.locator("#caIWhen").fill(await localWhen(page, -2 * 864e5));
  await dropPin(page);
  const day = await page.evaluate(() => dayOf(new Date(Date.parse(el("caIWhen").value)).toISOString()));
  const asked = [];
  page.once("dialog", (d) => { asked.push(d.message()); d.dismiss(); });
  await page.locator("#caISave").click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toBe(`Mark C-001 Caramel Deceased from ${day}?`);
  await expect(page.locator("#caIncForm")).toBeVisible();
  expect(sink.add).toHaveLength(0);
  const regBefore = sink.reg;
  page.once("dialog", (d) => d.accept());
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Incident saved.");
  expect(sink.add[0].p_fields).toMatchObject({ outcome: "killed", cat_id: K1 });
  await expect.poll(() => sink.reg).toBeGreaterThan(regBefore);                              // the cat page shows Deceased
  expect(sink.order.lastIndexOf("register")).toBeGreaterThan(sink.order.indexOf("add"));      // code review M1: read after the write
});

test("IM-4 volunteer killed: no confirm, the payload as typed", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats_vol"], sink) });
  let dialogs = 0;
  page.on("dialog", (d) => { dialogs++; d.dismiss(); });
  await signIn(page);
  await page.goto("cats/");
  await openIncForm(page);
  await page.locator("#caICat").selectOption(K1);
  await page.locator("#caIOut_killed").click();
  await dropPin(page);
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Incident saved.");
  expect(dialogs).toBe(0);
  expect(sink.add[0].p_fields).toMatchObject({ outcome: "killed", cat_id: K1 });
});

test("IM-4 Activity: an incident entry beside the other kinds; the Incidents chip; a cat's tab; Edited", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const sink = { activity: [] };
  const desc = incItem({ id: IN2, cat: null, description: "Black cat, white chest", outcome: "near_miss", edited: true, note: null, can_edit: false, can_mark_deceased: false });
  await stubBackend(page, { rpc: incBackend(["cats_vol"], sink, [ITEMS[0], incItem({ can_edit: false, can_mark_deceased: false }), desc, ITEMS[1], vetItem(false)]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator(".caLog")).toHaveCount(5);
  expect(await page.locator(".caLog").evaluateAll((ls) => ls.map((l) => l.dataset.kind))).toEqual(["visit", "incident", "incident", "sighting", "vet"]);
  const e1 = page.locator(`.caLog[data-log="${IN1}"]`), e2 = page.locator(`.caLog[data-log="${IN2}"]`);
  await expect(e1.locator(".meta").first()).toContainText(/^Road Incident · .+ · pin on the map · by Vera$/);
  await expect(e1.locator("[data-iout-chip]")).toHaveText("Killed");
  await expect(e1.locator(`[data-lcat="${K1}"]`)).toHaveText("Caramel");
  await expect(e1).toContainText("Main road by the gate");
  await expect(e1.locator(".ptmini")).toHaveCount(1);
  await expect(e1.locator('a:has-text("Open in Google Maps")')).toHaveCount(1);
  await expect(e1.locator("[data-iedited]")).toHaveCount(0);
  await expect(e2.locator("[data-iout-chip]")).toHaveText("Near Miss");
  await expect(e2.locator("[data-iedited]")).toHaveText("Edited");
  await expect(e2).toContainText("Black cat, white chest");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-entry.png", fullPage: true });
  await page.locator("#caLk_incident").click();
  await expect.poll(() => sink.activity[sink.activity.length - 1].p_kind).toBe("incident");
  await expect(page.locator("#caLk_incident")).toHaveText("Incidents");
  await e1.locator(`[data-lcat="${K1}"]`).click();                                          // a cat's Activity tab lists its incidents
  await page.locator("#caPg_log").click();
  await expect(page.locator(`.caLog[data-log="${IN1}"] [data-iout-chip]`)).toHaveText("Killed");
  await expect.poll(() => sink.activity[sink.activity.length - 1].p_cat).toBe(K1);
  expect(errors).toEqual([]);
});

test("IM-4 Hide by role: a volunteer only on their own recent one; payload; repainted in place", async ({ page }) => {
  // the server decides (can_hide); the page shows exactly what it says
  const own = incItem({ id: IN1, mine: true, can_hide: true, can_edit: false, can_mark_deceased: false });
  const other = incItem({ id: IN2, mine: false, can_hide: false, can_edit: false, can_mark_deceased: false });
  const coordHid = incItem({ id: IN3, mine: true, hidden: true, can_hide: false, can_edit: false, can_mark_deceased: false });
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats_vol"], sink, [own, other, coordHid]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator(`[data-lhide="incident:${IN1}"]`)).toHaveText("Hide");
  await expect(page.locator(`[data-lhide="incident:${IN2}"]`)).toHaveCount(0);
  await expect(page.locator(`[data-lhide="incident:${IN3}"]`)).toHaveCount(0);
  await expect(page.locator(`.caLog[data-log="${IN3}"] .chip`).first()).toHaveText("Hidden");
  await expect(page.locator("[data-iedit], [data-imark]")).toHaveCount(0);                  // volunteers: neither button
  await page.locator(`[data-lhide="incident:${IN1}"]`).click();
  await expect(page.locator("#msg")).not.toBeEmpty();
  expect(sink.hide).toEqual([{ p_kind: "incident", p_id: IN1, p_hidden: true }]);
  await expect(page.locator(`.caLog[data-log="${IN1}"]`)).toHaveAttribute("data-hidden", "");
});

test("IM-4 Show: a hidden incident's Show Again repaints it in place", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats_vol"], sink, [incItem({ mine: true, hidden: true, can_hide: true, can_edit: false, can_mark_deceased: false })]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator(`.caLog[data-log="${IN1}"]`)).toHaveAttribute("data-hidden", "");
  await page.locator(`[data-lhide="incident:${IN1}"]`).click();
  await expect(page.locator(`.caLog[data-log="${IN1}"]`)).not.toHaveAttribute("data-hidden", "");
  expect(sink.hide).toEqual([{ p_kind: "incident", p_id: IN1, p_hidden: false }]);
  await expect(page.locator(`[data-lhide="incident:${IN1}"]`)).toHaveText("Hide");
});

test("IM-4 Hide by role: a coordinator gets Hide on every incident", async ({ page }) => {
  const s2 = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], s2, [incItem({ id: IN1, can_hide: true }), incItem({ id: IN2, can_hide: true, mine: false })]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await expect(page.locator(`[data-lhide^="incident:"]`)).toHaveCount(2);
});

test("IM-4 mark deceased: coordinators only, confirm names the cat and date, the entry updates in place", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], sink, [incItem(), incItem({ id: IN2, can_mark_deceased: false })]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  const btn = page.locator(`[data-imark="${IN1}"]`);
  await expect(btn).toHaveText("Mark C-001 Caramel Deceased");
  await expect(page.locator(`[data-imark="${IN2}"]`)).toHaveCount(0);
  const day = await page.evaluate(() => dayOf("2026-11-18T05:00:00+00:00"));
  const asked = [];
  page.once("dialog", (d) => { asked.push(d.message()); d.dismiss(); });
  await btn.click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toBe(`Mark C-001 Caramel Deceased from ${day}?`);
  expect(sink.mark).toHaveLength(0);
  page.once("dialog", (d) => d.accept());
  await btn.click();
  await expect(page.locator("#msg")).toHaveText("Marked Deceased.");
  expect(sink.mark).toEqual([{ p_id: IN1 }]);
  await expect(page.locator(`[data-imark="${IN1}"]`)).toHaveCount(0);
  await expect.poll(() => sink.order.lastIndexOf("register")).toBeGreaterThan(sink.order.indexOf("mark"));
});

test("IM-4 edit: coordinators get Edit; the form opens filled in; only the changed fields are sent", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], sink, [incItem({ outcome: "injured", note: "Limping" })]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator(`[data-iedit="${IN1}"]`).click();
  await expect(page.locator("h1")).toHaveText("Edit road incident");
  await expect(page.locator("#caKind")).toHaveCount(0);                                     // editing: no kind pills
  await expect(page.locator("#caICat")).toHaveValue(K1);
  await expect(page.locator("#caIOut_injured")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caINote")).toHaveValue("Limping");
  await expect(page.locator("#caIWPos")).toBeVisible();                                     // the pin is set
  await page.locator("#caISave").click();                                                    // nothing changed: nothing sent
  await expect(page.locator("#caLogAct")).toBeVisible();
  expect(sink.edit).toHaveLength(0);
  sink.afterEdit = [incItem({ outcome: "killed", note: "Taken to the vet, did not survive", edited: true })];   // the server's entry after the edit
  await page.locator(`[data-iedit="${IN1}"]`).click();
  await page.locator("#caIOut_killed").click();
  await page.locator("#caINote").fill("Taken to the vet, did not survive");
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Incident updated.");
  expect(sink.edit).toEqual([{ p_id: IN1, p_fields: { outcome: "killed", note: "Taken to the vet, did not survive" } }]);
  await expect(page.locator("#caLogAct")).toBeVisible();
  const ent = page.locator(`.caLog[data-log="${IN1}"]`);                                     // back on the list, the entry updated
  await expect(ent.locator("[data-iout-chip]")).toHaveText("Killed");
  await expect(ent.locator("[data-iedited]")).toHaveText("Edited");
  await expect(ent).toContainText("Taken to the vet, did not survive");
});

test("IM-4 mark deceased on the cat's own page: the page then shows Deceased (code review M1)", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], sink, [incItem()]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator(`.caLog[data-log="${IN1}"] [data-lcat="${K1}"]`).click();             // the cat's page
  await page.locator("#caPg_log").click();                                                  // its Activity tab
  const heroChips = page.locator(".pthero .chip");                                           // the cat's status chips, above the tabs
  await expect(heroChips.filter({ hasText: "Deceased" })).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await page.locator(`[data-imark="${IN1}"]`).click();
  await expect(page.locator("#msg")).toHaveText("Marked Deceased.");
  await expect(heroChips.filter({ hasText: "Deceased" })).toHaveCount(1);                    // redrawn without leaving the tab
});

test("IM-4 edit: a described entry given a register cat clears the old description (code review L2)", async ({ page }) => {
  const sink = { activity: [] };
  await stubBackend(page, { rpc: incBackend(["cats"], sink, [incItem({ cat: null, description: "Ginger, limping" })]) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  await page.locator(`[data-iedit="${IN1}"]`).click();
  await expect(page.locator("#caIDesc")).toHaveValue("Ginger, limping");
  await page.locator("#caICat").selectOption(K1);
  await page.locator("#caISave").click();
  await expect(page.locator("#msg")).toHaveText("Incident updated.");
  expect(sink.edit).toEqual([{ p_id: IN1, p_fields: { cat_id: K1, description: null } }]);
});

const MI_POINTS = [
  { id: IN1, happened_at: "2026-12-05T18:30:00Z", lat: 24.531, lng: 54.431, outcome: "killed", cat: { id: K1, code: "C-001", name: "Caramel" }, description: null },
  { id: IN2, happened_at: "2026-12-01T07:00:00Z", lat: 24.536, lng: 54.437, outcome: "near_miss", cat: null, description: "Black cat" }];
function incMapBackend(scopes, sink, answer) {
  const rpc = mapBackend(scopes, sink.points || (sink.points = []), () => ok({ points: [], truncated: false, unplaced: 0, days: 90 }));
  rpc.jc_cat_incident_points = (a) => { (sink.inc || (sink.inc = [])).push(a); return answer(a); };
  rpc.jc_cat_incidents_public = (a) => { (sink.pub || (sink.pub = [])).push(a); return answer(a); };
  return rpc;
}

test("IM-4 programme map: Incidents pill off at start; '!' pins; popup; count, empty, truncated and failed lines", async ({ page }) => {
  const sink = {};
  let mode = "ok";
  await stubBackend(page, { rpc: incMapBackend(["cats_vol"], sink, (a) => mode === "err" ? raise("UNKNOWN")
    : ok(mode === "none" ? { points: [], truncated: false, days: a.p_days } : { points: MI_POINTS, truncated: mode === "trunc", days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caLayers button")).toHaveText(["Stations", "Sightings", "Colonies", "Incidents"]);
  await expect(page.locator("#caLy_incidents")).toHaveAttribute("aria-pressed", "false");
  expect(sink.inc).toBeUndefined();
  await page.locator("#caLy_incidents").click();
  await expect(page.locator("#caMapCount")).toHaveText("2 incidents");
  expect(sink.inc).toEqual([{ p_days: 90 }]);
  const pins = page.locator("#caMap .pin.caInc");
  await expect(pins).toHaveCount(2);
  await expect(pins.first()).toHaveText("!");
  await expect(pins.first()).toHaveCSS("background-color", "rgb(239, 123, 123)");   // red (--jc-danger), Zee 2026-12-09
  await expect(page.locator("#caMap .pin.caColony")).toHaveCount(0);
  await pins.first().click();
  const pop = page.locator(".leaflet-popup .pop");
  await expect(pop.locator("b").first()).toHaveText("Killed");
  await expect(pop).toContainText("C-001 · Caramel");
  await expect(pop.locator('a:has-text("Open in Google Maps")')).toHaveCount(1);
  await expect(page.locator(".leaflet-popup")).toHaveCSS("opacity", "1");                    // faded in (the map's controls hide while a popup is open, by design)
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-map-programme.png", fullPage: true });
  mode = "none"; await page.locator("#caPd_30").click();
  await expect(page.locator("#caMapCount")).toHaveText("No road incidents in this period.");
  await expect(pins).toHaveCount(0);
  mode = "trunc"; await page.locator("#caPd_365").click();
  await expect(page.locator("#caMapCount")).toHaveText("2 incidents · showing the newest 2,000");
  mode = "err"; await page.locator("#caPd_all").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again.");
  await expect(pins).toHaveCount(0);
});

const PUB_ITEMS = [   // the server sends lat, lng, day, outcome only; extra keys here prove the page never shows anything else
  { lat: 24.5312, lng: 54.4312, day: "2026-12-05", outcome: "killed", note: "SECRET NOTE", cat: { name: "SECRET CAT" }, by: "SECRET BY" },
  { lat: 24.5361, lng: 54.4371, day: "2026-12-01", outcome: "near_miss", description: "SECRET DESC", happened_at: "2026-12-01T07:00:00Z" }];

test("IM-4 residents: help line, Stations · Incidents, Incidents off at start; nothing asked until tapped", async ({ page }) => {
  const sink = {};
  await stubBackend(page, { rpc: incMapBackend([], sink, (a) => ok({ items: PUB_ITEMS, truncated: false, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator("#caTab_log")).toHaveCount(0);                                  // residents: no Activity, no Road Incident pill
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMapHelp")).toHaveText("Tap to show or hide each layer on the map.");
  await expect(page.locator("#caLayers button")).toHaveText(["Stations", "Incidents"]);
  await expect(page.locator("#caLy_stations")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caLy_incidents")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#caMap path.leaflet-interactive")).toHaveCount(1);             // the public station, as today
  await expect(page.locator("#caIncList")).toHaveCount(0);
  expect(sink.pub).toBeUndefined();
  expect(sink.inc).toBeUndefined();
  expect(sink.points).toEqual([]);
});

test("IM-4 residents: pins and the list show the day and outcome only", async ({ page }) => {
  const sink = {}, calls = [];
  await stubBackend(page, { rpc: incMapBackend([], sink, (a) => ok({ items: PUB_ITEMS, truncated: false, days: a.p_days })) });
  page.on("request", (r) => { const m = /rest\/v1\/rpc\/(jc_[a-z_]+)/.exec(r.url()); if (m && r.method() === "POST") calls.push(m[1]); });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_incidents").click();
  await expect(page.locator("#caMapCount")).toHaveText("2 incidents");
  expect(sink.pub).toEqual([{ p_days: 90 }]);
  const d1 = await page.evaluate(() => dateText("2026-12-05")), d2 = await page.evaluate(() => dateText("2026-12-01"));
  await expect(page.locator("ul.care#caIncList li .st")).toHaveText([d1, d2]);
  await expect(page.locator("#caIncList li [data-iout-row]")).toHaveText(["Killed", "Near Miss"]);
  const pins = page.locator("#caMap .pin.caInc");
  await expect(pins).toHaveCount(2);
  await pins.first().click();
  const pop = page.locator(".leaflet-popup .pop");
  await expect(pop.locator("b").first()).toHaveText("Killed");
  await expect(pop).toContainText(d1);
  await expect(pop.locator("a, button.mini")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("SECRET");
  await expect(page.locator(".leaflet-popup")).toHaveCSS("opacity", "1");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-map-resident.png", fullPage: true });
  const incCalls = calls.filter((n) => /incident/.test(n));
  expect([...new Set(incCalls)]).toEqual(["jc_cat_incidents_public"]);
  expect(sink.inc).toBeUndefined();
});

test("IM-4 residents: empty period, truncated reply, failed load", async ({ page }) => {
  const sink = {};
  let mode = "none";
  await stubBackend(page, { rpc: incMapBackend([], sink, (a) => mode === "err" ? raise("UNKNOWN")
    : ok(mode === "none" ? { items: [], truncated: false, days: a.p_days } : { items: PUB_ITEMS, truncated: true, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLy_incidents").click();
  await expect(page.locator("#caMapCount")).toHaveText("No road incidents in this period.");
  await expect(page.locator("#caIncList")).toHaveCount(0);
  mode = "trunc"; await page.locator("#caPd_365").click();
  await expect(page.locator("#caMapCount")).toHaveText("2 incidents · showing the newest 2,000");
  await expect(page.locator("#caIncList li")).toHaveCount(2);
  mode = "err"; await page.locator("#caPd_all").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again.");
  await expect(page.locator("#caIncList")).toHaveCount(0);
  await expect(page.locator("#caMap .pin.caInc")).toHaveCount(0);
});

test("IM-4 Arabic: the incident form, right to left", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(page, { rpc: incBackend(["cats_vol"], { activity: [] }) });
  await signIn(page);
  await page.goto("cats/");
  await openIncForm(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#caKind_incident")).toHaveText("حادث طريق");
  await expect(page.locator("#caIOut button")).toHaveText(["مصابة", "نافقة", "نجت بأعجوبة"]);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-form-ar.png", fullPage: true });
});

test("IM-4 Arabic: the residents' Incidents layer and list, right to left", async ({ page }) => {
  const p2 = page;
  await p2.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(p2, { rpc: incMapBackend([], {}, (a) => ok({ items: PUB_ITEMS, truncated: false, days: a.p_days })) });
  await signIn(p2);
  await p2.goto("cats/");
  await p2.locator("#caTab_stations").click();
  await p2.locator("#caLy_incidents").click();
  await expect(p2.locator("#caLayers button")).toHaveText(["نقاط الإطعام", "الحوادث"]);
  await expect(p2.locator("#caIncList li [data-iout-row]")).toHaveText(["نافقة", "نجت بأعجوبة"]);
  if (process.env.SHOT_DIR) await p2.screenshot({ path: process.env.SHOT_DIR + "/im4-map-resident-ar.png", fullPage: true });
});

test("IM-4 map key: Map Labels names every mark on the programme map (each with its own mark); Close shuts it", async ({ page }) => {
  await stubBackend(page, { rpc: incMapBackend(["cats_vol"], {}, (a) => ok({ points: [], truncated: false, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMap").locator("xpath=..").locator(".mapbtns #caLabelsBtn")).toHaveText("Map Labels");   // beside Street, as on Events
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-key-button-en.png" });
  await page.locator("#caLabelsBtn").click();
  const key = page.locator("#caLabels");
  await expect(key).toBeVisible();
  await expect(key.locator("h2")).toHaveText("Map Labels");
  await expect(key.locator("#caKey .chip > span:last-child")).toHaveText(["Feeding station", "Station with a missing cat", "Sighting",
    "New colony (number of cats)", "Road incident"]);
  await expect(key.locator("#caKey h3")).toHaveText(["Stations", "Sightings", "Colonies", "Incidents"]);   // named as the pills
  await expect(key.locator(".chip .caKeyDot")).toHaveCount(2);
  await expect(key.locator(".chip .caKeyDot.caKeyMiss")).toHaveCount(1);
  await expect(key.locator(".chip .caKeySi")).toHaveCount(1);
  await expect(key.locator(".chip .pin.caColony")).toHaveText("3");
  await expect(key.locator(".chip .pin.caInc")).toHaveText("!");
  await expect(key.locator(".chip .pin.caInc")).toHaveCSS("background-color", "rgb(239, 123, 123)");   // the key matches the red pin
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-key-programme-en.png" });
  await page.locator("#caLabelsClose").click();
  await expect(key).toBeHidden();
});

test("IM-4 map key: residents see only the marks their map can show (stations, incidents)", async ({ page }) => {
  await stubBackend(page, { rpc: incMapBackend([], {}, (a) => ok({ items: [], truncated: false, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLabelsBtn").click();
  await expect(page.locator("#caKey .chip > span:last-child")).toHaveText(["Feeding station", "Road incident"]);
  await expect(page.locator("#caKey h3")).toHaveText(["Stations", "Incidents"]);
  await expect(page.locator("#caKey .caKeySi, #caKey .caColony, #caKey .caKeyMiss")).toHaveCount(0);
});

test("IM-4 map key: Arabic, right to left", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  await stubBackend(page, { rpc: incMapBackend([], {}, (a) => ok({ items: [], truncated: false, days: a.p_days })) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await page.locator("#caLabelsBtn").click();
  await expect(page.locator("#caLabels h2")).toHaveText("دليل الخريطة");
  await expect(page.locator("#caKey .chip > span:last-child")).toHaveText(["نقطة إطعام", "حادث طريق"]);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/im4-key-resident-ar.png" });
});

test("stations map (programme): the popup History button still works after Leaflet re-renders the popup without a new popupopen", async ({ page }) => {
  await stubBackend(page, { rpc: logBackend(["cats"], { activity: [] }) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_stations").click();
  await expect(page.locator("#caMap path.leaflet-interactive")).toHaveCount(2);
  await tapWhenStill(page, page.locator("#caMap .leaflet-interactive").first());
  await expect(page.locator(".leaflet-popup [data-popopen]")).toBeVisible();
  await page.evaluate(() => { const p = window.smap._popup; p.setContent(p.getContent()); });
  await page.locator(".leaflet-popup [data-popopen]").click();
  await expect(page.locator("h1")).toContainText("S-00");                                   // a station history
});

// ---------- RET: an entry whose author deleted their account reads "by Former volunteer" (contract RET row 6) ----------
for (const lang of ["en", "ar"]) test(`RET: a deleted account's entry reads "by Former volunteer", like a named one (${lang})`, async ({ page }) => {
  await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
  const rpc = logBackend(["cats"], { activity: [] });
  const gone = Object.assign({}, ITEMS[1], { id: SI2, by: null, former: true });          // the server blanked the name
  const noName = Object.assign({}, ITEMS[1], { id: "ffffffff-0000-4000-8000-0000000000f1", by: null, former: false });
  rpc.jc_cat_activity = () => ok({ items: [ITEMS[0], gone, noName], more: false, can_edit: true });
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_log").click();
  const named = page.locator(`.caLog[data-log="${V1}"] > .meta`), former = page.locator(`.caLog[data-log="${SI2}"] > .meta`);
  await expect(named).toContainText(lang === "ar" ? "بواسطة Vera" : "by Vera");
  await expect(former).toContainText(lang === "ar" ? "بواسطة متطوع سابق" : "by Former volunteer");
  // an entry with no name and no former flag says nothing about who logged it (unchanged)
  await expect(page.locator(`.caLog[data-log="${noName.id}"] > .meta`)).not.toContainText(lang === "ar" ? "بواسطة" : "by ");
  // same place and style as the named line: the same meta element, same font size and colour
  for (const prop of ["font-size", "color"]) expect(await former.evaluate((el, p) => getComputedStyle(el)[p], prop))
    .toBe(await named.evaluate((el, p) => getComputedStyle(el)[p], prop));
  if (process.env.SHOT_DIR) await page.locator("#caLogList").screenshot({ path: process.env.SHOT_DIR + "/ret-former-volunteer-" + lang + ".png" });
});

// HLF row 8: the search × (tests/e2e/specs/hlf-x.js)
test("HLF: search × on caQ (Cats)", async ({ page }) => {
  const { searchX } = require("./hlf-x");
  await stubBackend(page, { rpc: member([]) });
  await signIn(page);
  await page.goto("cats/");
  await expect(page.locator(".ptcard")).toHaveCount(2);
  await searchX(page, "caQ", "socks", page.locator(".ptcard"));
  await page.locator("#langBtn").click();                                    // row 8: the Arabic label too
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await searchX(page, "caQ", "socks", page.locator(".ptcard"), "مسح البحث");
});

// HLF (docs/plans/HLF-contract.md rows 1, 5): the ? on Cats
test("HLF: the ? on Cats lands on its Help page (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  const all = Object.assign({}, CONFIG, { modules: Object.fromEntries(["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"].map((m) => [m, { enabled: true }])) });
  await stubBackend(page, { rpc: member([], all) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("cats/"); await expect(p.locator("#rpOpen")).toBeVisible(); }, "cats/");
});

// HLF (Zeeshan 2026-12-20: every app screen has the ?): report a stray, the volunteer screens, the coordinators' cat editor
const ALL_MODS = Object.assign({}, CONFIG, { modules: Object.fromEntries(["events", "bookings", "pets", "cats", "community", "marketplace", "borrow"].map((m) => [m, { enabled: true }])) });
const allOnCats = (rpc) => Object.assign(rpc, { jc_config_get: () => ok(ALL_MODS) });

test("HLF: the ? on Report a Stray Cat lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  await stubBackend(page, { rpc: allOnCats(member([])) });
  await signIn(page);
  await helpLands(page, async (p) => { await p.goto("cats/?report=1"); await expect(p.locator("#rpSend")).toBeVisible(); }, "cats/#report-stray");
});

test("HLF: the ? on the Cats volunteer screens lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands, oneQ } = require("./hlf-x");
  await stubBackend(page, { rpc: allOnCats(logBackend(["cats_vol"], { activity: [] })) });
  await signIn(page);
  const stations = async (p) => { await p.goto("cats/"); await p.locator("#caTab_stations").click(); await expect(p.locator(`[data-visit="${S1}"]`)).toBeVisible(); };
  await helpLands(page, async (p) => { await stations(p); await p.locator(`[data-visit="${S1}"]`).click(); await expect(p.locator("#caVSave")).toBeVisible(); }, "cats/#volunteers");
  // the other volunteer screens: the same ? and footer target, in the same spot
  await page.evaluate(() => { try { localStorage.setItem("jc_lang", "en"); } catch (e) {} });
  const vol = /\/help\/cats\/#volunteers$/;
  await stations(page);
  await page.locator(`[data-stlog="${S1}"]`).click();                                   // a station's log
  await expect(page.locator("#caStVisit")).toBeVisible();
  await oneQ(page, "station log");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", vol);
  await page.locator("#caStVisit").click();
  await page.locator("#caKind_sighting").click();                                       // a sighting
  await expect(page.locator("#caKind_sighting")).toHaveAttribute("aria-pressed", "true");
  await oneQ(page, "sighting");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", vol);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).click();                                     // a cat, seen by a volunteer
  await expect(page.locator("h1")).toContainText("Caramel");
  await oneQ(page, "a cat (volunteer)");
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", vol);
});

test("HLF: the ? on the Cats coordinator screens lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  await stubBackend(page, { rpc: allOnCats(member(["cats"])) });
  await signIn(page);
  await helpLands(page, async (p) => {
    await p.goto("cats/"); await p.locator(`[data-cat="${K1}"]`).click(); await p.locator("#caEditCat").click();
    await expect(p.locator("#caCatSave")).toBeVisible();
  }, "cats/#coordinators", { newTab: true });                                            // the editor is prefilled: a new tab
});

test("HLF: the ? on a cat seen by a resident lands on its Help section (EN + AR)", async ({ page }) => {
  const { helpLands } = require("./hlf-x");
  await stubBackend(page, { rpc: allOnCats(member([])) });
  await signIn(page);
  await helpLands(page, async (p) => {
    await p.goto("cats/"); await p.locator(`[data-cat="${K1}"]`).click(); await expect(p.locator("h1")).toContainText("Caramel");
  }, "cats/#what");
});

// row 1b for Cats (its fixtures live here): every Cats screen, EN + AR, one ? before the language button, footer = ?
test("HLF: every app screen has the ? (EN + AR): Cats", async ({ page }) => {
  const { oneQ } = require("./hlf-x");
  const rpc = Object.assign(allOnCats(vetBackend(["cats"], { activity: [] })), protocolsRpc(["cats"]).rpc);
  rpc.jc_stray_report_add = () => ok({});                                                // "report sent" (repdone)
  await stubBackend(page, { rpc });
  await signIn(page);
  const at = async (what, target, go) => {
    await go();
    await expect(page.locator("#jcHelpBtn"), what).toHaveAttribute("href", new RegExp("/help/cats/" + target.replace("#", "#") + "$"));
    await oneQ(page, what);
  };
  for (const lang of ["en", "ar"]) {
    await page.evaluate((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await at("Cats " + lang, "", async () => { await page.goto("cats/"); await expect(page.locator(`[data-cat="${K1}"]`)).toBeVisible(); });
    await at("a cat (coordinator) " + lang, "#volunteers", async () => { await page.locator(`[data-cat="${K1}"]`).click(); await expect(page.locator("#caEditCat")).toBeVisible(); });
    await at("cat editor " + lang, "#coordinators", async () => { await page.locator("#caEditCat").click(); await expect(page.locator("#caCatSave")).toBeVisible(); });
    await at("report a stray " + lang, "#report-stray", async () => { await page.goto("cats/?report=1"); await expect(page.locator("#rpSend")).toBeVisible(); });
    await at("station log " + lang, "#volunteers", async () => {
      await page.goto("cats/"); await page.locator("#caTab_stations").click(); await page.locator(`[data-stlog="${S1}"]`).click();
      await expect(page.locator("#caStVisit")).toBeVisible();
    });
    await at("visit " + lang, "#volunteers", async () => { await page.locator("#caStVisit").click(); await expect(page.locator("#caVSave")).toBeVisible(); });
    await at("sighting " + lang, "#volunteers", async () => { await page.locator("#caKind_sighting").click(); await expect(page.locator("#caKind_sighting")).toHaveAttribute("aria-pressed", "true"); });
    await at("vet log " + lang, "#coordinators", async () => { await page.locator("#caKind_vet").click(); await expect(page.locator("#caVtSave")).toBeVisible(); });
    await at("Protocols " + lang, "", async () => { await page.goto("cats/?tab=protocols"); await expect(page.locator("#caPro")).toBeVisible(); });
    await at("a protocol page " + lang, "#volunteers", async () => { await page.locator("#caPro .setrow").first().click(); await expect(page.locator("#cmPageTitle")).toBeVisible(); });
    await at("Edit Pages " + lang, "#coordinators", async () => { await page.locator("#jcBackBtn").click(); await page.locator("#caProEdit").click(); await expect(page.locator("#ciList")).toBeVisible(); });
    await at("a protocol's form " + lang, "#coordinators", async () => { await page.locator("#ciAdd").click(); await expect(page.locator("#ciAud")).toBeVisible(); });
    await at("a protocol's map " + lang, "#coordinators", async () => {
      await page.locator("#ciRowAdd").click(); await page.locator("#ciK0").selectOption("dir"); await page.locator("[data-cipin]").first().click();
      await expect(page.locator("#ciPinUse")).toBeVisible();
    });
    await at("Protocols from a form " + lang, "#volunteers", async () => {
      await page.goto("cats/?report=1"); await page.locator("#caProOpen").click(); await expect(page.locator("#caPro")).toBeVisible();
    });
    await at("the form behind it " + lang, "#report-stray", async () => { await page.locator("#jcBackBtn").click(); await expect(page.locator("#rpSend")).toBeVisible(); });
    await page.goto("cats/"); await openIncForm(page);
    await at("road incident " + lang, "#volunteers", async () => { await page.locator("#caKind_incident").click(); await expect(page.locator("#caIWAdd")).toBeVisible(); });
    await at("report sent " + lang, "#report-stray", async () => {
      await page.goto("cats/?report=1"); await page.locator("#rpPlace").fill("Behind the souk"); await page.locator("#rpSend").click();
      await expect(page.locator("#rpWaText")).toBeVisible();
    });
    await at("station editor " + lang, "#coordinators", async () => {
      await page.goto("cats/"); await page.locator("#caTab_stations").click(); await page.locator("#caAdd").click();
      await expect(page.locator("#caWho")).toBeVisible();
    });
  }
});

// CC-9: the microchip and Security's reference
for (const lang of ["en", "ar"]) for (const [who, scopes] of [["coordinator", ["cats"]], ["volunteer", ["cats_vol"]], ["resident", []]]) {
  test(`CC-9: what a ${who} sees of a cat's chip and Security's reference (${lang})`, async ({ page }) => {
    const chipped = lang === "ar" ? "لديها شريحة" : "Chipped", team = who !== "resident";
    const rpc = member(scopes);
    if (!team) rpc.jc_cat_places = () => ok(Object.assign({}, PLACES, { stations: PLACES.stations.map((x) => Object.assign({ security_ref: "SEC-14" }, x)) }));
    await stubBackend(page, { rpc });
    await signIn(page);
    await page.addInitScript((l) => localStorage.setItem("jc_lang", l), lang);
    await page.goto("cats/");
    await page.locator(`[data-cat="${K1}"]`).first().click();
    const health = page.locator("#caHealth"), body = page.locator("#view");
    await expect(health).toBeVisible();
    if (team) await expect(health).toContainText(chipped); else await expect(body).not.toContainText(chipped);
    if (who === "coordinator") await expect(health).toContainText("985141000123456"); else await expect(body).not.toContainText("985141");
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/cc9-cat-${who}-${lang}.png`, fullPage: true });
    await page.goto("cats/");
    await page.locator("#caTab_stations").click();
    if (!team) {                                              // the page holds it back even if the server ever sent it
      await expect(page.locator(`[data-station="${S1}"]`)).toBeVisible();
      await expect(page.locator("[data-secref]")).toHaveCount(0);
      return expect(body).not.toContainText("SEC-14");
    }
    await expect(page.locator(`[data-station="${S2}"] [data-secref]`)).toContainText("SEC-14");
    await expect(page.locator(`[data-station="${S1}"] [data-secref]`)).toHaveCount(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/cc9-stations-${who}-${lang}.png`, fullPage: true });
  });
}

test("CC-9: the editor asks for a number only for Chipped, says what is wrong, and drops it when the cat isn't chipped", async ({ page }) => {
  const rpc = member(["cats"]), sent = [];
  rpc.jc_cat_save = (a) => { sent.push(a.p_fields); return ok(regFor(true)); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  for (const q of ["985141000123456", "985-141.000 123 456", "٩٨٥١٤١٠٠٠١٢٣٤٥٦"]) {   // a scanned cat is found by its number
    await page.locator("#caQ").fill(q);
    await expect(page.locator("#caCats [data-cat]")).toHaveCount(1);
  }
  await page.locator(`#caCats [data-cat="${K1}"]`).click();
  await page.locator("#caEditCat").click();
  const no = page.locator("#caCChipNo");
  await expect(no).toHaveValue("985141000123456");
  for (const wrong of ["12345", "9851410001234567", "98514100012#456"]) {     // too short, too long, another character
    await no.fill(wrong);
    await page.locator("#caCName").focus();
    await page.locator("#caCatSave").click();
    await expect(page.locator("#msg")).toHaveText("A chip number has 9 to 15 letters or digits.");
    await expect(no).toBeFocused();
    expect(sent).toHaveLength(0);
  }
  await no.fill("\u200f985 141-000.999 999\u200e");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/cc9-editor.png", fullPage: true });
  await page.locator("#caCatSave").click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ chip: "chipped", chip_number: "985141000999999" });
  await page.locator("#caEditCat").click();
  for (const typed of ["٩٨٥١٤١٠٠٠٩٩٩٩٩٩", "۹۸۵۱۴۱۰۰۰۹۹۹۹۹۹"]) {                 // an Arabic and a Persian keyboard
    await no.fill(typed);
    await page.locator("#caCatSave").click();
    await expect.poll(() => sent.length).toBe(1 + ["٩", "۹"].indexOf(typed[0]) + 1);
    expect(sent.at(-1).chip_number).toBe("985141000999999");
    await page.locator("#caEditCat").click();
  }
  await page.locator('[data-pill="chip"][data-v="none"]').click();
  await expect(no).toBeHidden();
  await page.locator("#caCatSave").click();
  await expect.poll(() => sent.length).toBe(4);
  expect(sent[3]).toMatchObject({ chip: "none", chip_number: null });
  await page.locator("#caEditCat").click();
  await no.fill("");                                                         // chipped, the number not known yet
  await page.locator("#caCatSave").click();
  await expect.poll(() => sent.length).toBe(5);
  expect(sent[4]).toMatchObject({ chip: "chipped", chip_number: null });
});

test("CC-9: a cat nobody scanned says Not Scanned, and saving it or a new cat without touching Microchip keeps it so", async ({ page }) => {
  const rpc = member(["cats"]), sent = [], reg = regFor(true);
  reg.cats.forEach((c) => { if (c.id === K1) Object.assign(c, { chip: "unscanned", chip_number: null }); });
  rpc.jc_cat_register = () => ok(reg);
  rpc.jc_cat_save = (a) => { sent.push(a); return ok(reg); };
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("cats/");
  await page.locator(`[data-cat="${K1}"]`).first().click();
  await expect(page.locator("#caHealth")).toContainText("Not Scanned");
  const start = page.locator('[data-pill="chip"][data-v="unscanned"]');
  await page.locator("#caEditCat").click();
  await expect(start).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#caCChipNo")).toBeHidden();
  await page.locator("#caCatSave").click();
  await expect.poll(() => sent.length).toBe(1);
  await expect(page.locator("#caHealth")).toContainText("Not Scanned");       // back on the cat's page: the save is done
  await page.locator("#jcBackBtn").click();
  await page.locator("#caAddCat").click();
  await expect(start).toHaveAttribute("aria-pressed", "true");
  await page.locator("#caCName").fill("Biscuit");
  await page.locator("#caCatSave").click();
  await expect.poll(() => sent.length).toBe(2);
  await expect(page.locator("#caCatForm")).toHaveCount(0);
  expect(sent.map((x) => [x.p_cat, x.p_fields.chip, x.p_fields.chip_number])).toEqual([[K1, "unscanned", null], [null, "unscanned", null]]);
});
