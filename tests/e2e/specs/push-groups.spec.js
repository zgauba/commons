// WPG — Notifications grouped by module, with an "all" switch per module (docs/plans/WPG-contract.md rows 1–5),
// the Bookings and Pets groups (docs/plans/NTF-a-contract.md row 7), and Your Home, Cats and Organizer Tools by role
// (docs/plans/NTF-c-contract.md row 10). Your Home is no section: it is always there, for everyone.
const { test, expect } = require("@playwright/test");
const { stubBackend, MEMBER } = require("./stub");
const { signIn } = require("./backends");
const { pushBackend, fakePush, openGroups, EP1, KEY1, ORDER, EVENT_KINDS: MEMBER_KINDS } = require("./push-backend");

const ALL_KINDS = MEMBER_KINDS.concat("event_todo");
const organizer = Object.assign({}, MEMBER, { admin_scopes: ["events"] });

async function setup(page, back = {}, closed) {
  const b = pushBackend(Object.assign({ endpoints: [EP1], kinds: [] }, back));
  await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("home/?tab=app#notifications");
  await expect(page.locator("#pushSec")).toBeVisible();
  if (!closed) await openGroups(page);                 // a group starts closed (NTF-a row 15)
  return { b, calls: stub.calls };
}
const saves = (calls) => calls.filter((c) => c.name === "jc_push_prefs_set_v2").map((c) => c.args.p_kinds);
const head = (page, mod = "events") => page.locator(`#pushKinds button[data-mod="${mod}"]`);
const count = (page, mod = "events") => page.locator("#pushCount-" + mod);
const tog = (page, mod = "events") => page.locator("#pushTog-" + mod);
const SECTIONS = ["events", "bookings", "pets", "community", "marketplace", "borrow"], MODS = SECTIONS.concat("home");
const BOOKINGS = ["booking_cancelled", "booking_soon"], PETS = ["pet_missing", "pet_seen", "pet_found"], PARCEL = ["parcel"],
  MARKET = ["market_check", "market_ended"],
  BORROW = ["borrow_request", "borrow_accepted", "borrow_declined", "borrow_due", "borrow_overdue", "borrow_check"],
  CATS_VOL = ["cat_report", "cat_vet_due", "cat_incident"], CATS = CATS_VOL.concat("cat_problem"), ADMINS = ["admin_pin", "admin_left", "admin_reports", "admin_moderation", "admin_full"];
const inEvents = (page) => page.locator("#pushList-events li[data-kind]");
const lit = (page) => page.locator('#pushKinds button[data-kind][aria-checked="true"]').evaluateAll((bs) => bs.map((b) => b.dataset.kind));

test("heading switch: On when all kinds on; Off when mixed or none; the count under the name follows", async ({ page }) => {
  const { b } = await setup(page, { kinds: MEMBER_KINDS });
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Events", "Your Home"]);
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  await expect(count(page)).toHaveText("All on");
  await page.locator('#pushKinds button[data-kind="event_open"]').click();      // one kind off → a mix
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
  await expect(count(page)).toHaveText("2 of 3 on");
  await page.locator('#pushKinds button[data-kind="event_changed"]').click();
  await expect(page.locator('#pushKinds button[data-kind="event_changed"]')).toHaveAttribute("aria-checked", "false");
  await page.locator('#pushKinds button[data-kind="event_starting"]').click();   // none on
  await expect(page.locator('#pushKinds button[data-kind="event_starting"]')).toHaveAttribute("aria-checked", "false");
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
  await expect(count(page)).toHaveText("All off");
  expect(b.st.kinds).toEqual([]);
});

test("heading tap: none → all (one call), all → none (one call), mixed → all (one call)", async ({ page }) => {
  const { calls } = await setup(page);
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(3);
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  await expect(head(page)).toBeFocused();
  expect(saves(calls)).toEqual([MEMBER_KINDS]);
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(0);
  expect(saves(calls)).toEqual([MEMBER_KINDS, []]);
  await page.locator('#pushKinds button[data-kind="event_changed"]').click();    // a mix
  await expect(count(page)).toHaveText("1 of 3 on");
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  expect(saves(calls)).toEqual([MEMBER_KINDS, [], ["event_changed"], MEMBER_KINDS]);
});

test("heading tap is disabled while the save is in flight; a failed save leaves the switches as they were", async ({ page }) => {
  let release;
  const hold = new Promise((r) => (release = r));
  const { b } = await setup(page, { holdPrefs: hold, prefsFail: true });
  await head(page).click();
  await expect(head(page)).toBeDisabled();
  await expect(page.locator("#pushKinds button[data-kind]").first()).toBeDisabled();
  release();
  await expect(page.locator("#pushMsg")).toHaveClass(/err/);
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator('#pushKinds button[data-kind][aria-checked="true"]')).toHaveCount(0);
  expect(b.st.kinds).toEqual([]);
});

test("a resident sees three kinds under Events; the heading's tap never sends the organizer kind", async ({ page }) => {
  const { calls } = await setup(page);
  await expect(inEvents(page)).toHaveCount(3);
  await expect(page.locator('#pushKinds [data-kind="event_todo"]')).toHaveCount(0);
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  expect(saves(calls)).toEqual([MEMBER_KINDS]);
});

test("an Events organizer: four kinds under Events; heading On means all four; its tap sends all four", async ({ page }) => {
  const { calls } = await setup(page, { me: organizer, kinds: MEMBER_KINDS });
  await expect(inEvents(page)).toHaveCount(4);
  await expect(head(page)).toHaveAttribute("aria-checked", "false");           // the to-do kind is still off
  await expect(count(page)).toHaveText("3 of 4 on");
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  expect(saves(calls)).toEqual([ALL_KINDS]);
});

test("a demoted organizer's stored organizer kind is not sent back: a toggle still saves", async ({ page }) => {
  const { calls } = await setup(page, { kinds: ["event_open", "event_todo"] });
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  expect(saves(calls)).toEqual([MEMBER_KINDS]);
});

test("Events off for the community: no heading, no kinds; Your Home stays", async ({ page }) => {
  await setup(page, { events: false });
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Your Home"]);
  await expect(page.locator("#pushKinds li[data-kind]")).toHaveCount(1);
});

test("a group shows only when its section is on; the groups in one order", async ({ page }) => {
  const names = { events: "Events", bookings: "Bookings", pets: "Pets", community: "The Community", marketplace: "Marketplace", borrow: "Borrow" }, back = { modules: SECTIONS.slice() };
  await setup(page, back);
  for (const on of [SECTIONS, ["bookings"], ["pets"], ["community"], ["marketplace"], ["borrow"], ["events", "pets"]]) {
    back.modules.splice(0, 9, ...on);
    await page.reload();
    await expect(page.locator("#pushKinds .pushmod")).toHaveText(on.map((m) => names[m]).concat("Your Home"));
    const kinds = { events: MEMBER_KINDS, bookings: BOOKINGS, pets: PETS, community: PARCEL, marketplace: MARKET, borrow: BORROW };
    expect(await page.locator("#pushKinds li[data-kind]").evaluateAll((ls) => ls.map((l) => l.dataset.kind))).toEqual(on.flatMap((m) => kinds[m]).concat("home_member"));
  }
});

for (const lang of ["en", "ar"]) {
  test(`every group: all on, all off and one kind, each leaving the other groups alone; the choice survives a reload (${lang})`, async ({ page }) => {
    const { b, calls } = await setup(page, { modules: SECTIONS.slice(), kinds: ["event_open"] });
    if (lang === "ar") await page.locator("#langBtn").click();
    await expect(page.locator("#pushKinds .pushmod")).toHaveText(lang === "en" ? ["Events", "Bookings", "Pets", "The Community", "Marketplace", "Borrow", "Your Home"] : ["الفعاليات", "الحجوزات", "الحيوانات الأليفة", "المجتمع", "السوق", "استعارة", "منزلك"]);
    await expect(head(page, "pets")).toHaveAccessibleName(lang === "en" ? "Pets: all notifications" : "الحيوانات الأليفة: كل الإشعارات");
    await head(page, "pets").click();
    await expect(head(page, "pets")).toHaveAttribute("aria-checked", "true");
    await head(page, "bookings").click();
    await expect(head(page, "bookings")).toHaveAttribute("aria-checked", "true");
    expect(b.st.kinds).toEqual(["event_open", ...BOOKINGS, ...PETS]);
    await page.locator('#pushKinds button[data-kind="parcel"]').click();          // PN: the group's one kind is the whole group
    await expect(head(page, "community")).toHaveAttribute("aria-checked", "true");
    await expect(count(page, "community")).toHaveText(lang === "en" ? "All on" : "كلها مفعّلة");
    await head(page, "marketplace").click();                                      // NTF-b
    await expect(count(page, "marketplace")).toHaveText(lang === "en" ? "All on" : "كلها مفعّلة");
    await page.locator('#pushKinds button[data-kind="market_ended"]').click();
    await expect(count(page, "marketplace")).toHaveText(lang === "en" ? "1 of 2 on" : "1 من 2 مفعّلة");
    await head(page, "borrow").click();
    await expect(count(page, "borrow")).toHaveText(lang === "en" ? "All on" : "كلها مفعّلة");
    await page.locator('#pushKinds button[data-kind="borrow_check"]').click();
    await expect(count(page, "borrow")).toHaveText(lang === "en" ? "5 of 6 on" : "5 من 6 مفعّلة");
    await page.locator('#pushKinds button[data-kind="pet_seen"]').click();
    await expect(count(page, "pets")).toHaveText(lang === "en" ? "2 of 3 on" : "2 من 3 مفعّلة");
    await head(page, "bookings").click();
    await expect(head(page, "bookings")).toHaveAttribute("aria-checked", "false");
    await page.reload();
    await expect(count(page, "pets")).toHaveText(lang === "en" ? "2 of 3 on" : "2 من 3 مفعّلة");
    await expect(count(page, "bookings")).toHaveText(lang === "en" ? "All off" : "كلها متوقفة");
    expect(await lit(page)).toEqual(["event_open", "pet_missing", "pet_found", "parcel", "market_check", ...BORROW.slice(0, 5)]);
    await expect(head(page, "pets")).toHaveAttribute("aria-checked", "false");
    // every save says which kinds this page knows, organizer kinds included
    for (const c of calls.filter((x) => x.name === "jc_push_prefs_set_v2")) expect(c.args.p_known).toEqual(ORDER);
  });
}

test("a stored kind this page doesn't know: no switch, not counted, never sent back, still stored after a save", async ({ page }) => {
  const { b, calls } = await setup(page, { modules: SECTIONS.slice(), kinds: PETS.concat("later_kind") });
  await expect(page.locator("#pushKinds li[data-kind]")).toHaveCount(18);
  await expect(page.locator("#pushKinds .pushcount")).toHaveText(["All off", "All off", "All on", "All off", "All off", "All off", "All off"]);
  await expect(head(page, "pets")).toHaveAttribute("aria-checked", "true");
  await head(page, "pets").click();
  await expect(head(page, "pets")).toHaveAttribute("aria-checked", "false");
  await expect(count(page, "pets")).toHaveText("All off");
  await page.locator('#pushKinds button[data-kind="booking_soon"]').click();
  await expect(page.locator('#pushKinds button[data-kind="booking_soon"]')).toHaveAttribute("aria-checked", "true");
  expect(saves(calls)).toEqual([[], ["booking_soon"]]);
  expect(b.st.kinds).toEqual(["booking_soon", "later_kind"]);
});

// ---------- NTF-a row 15: each group opens and closes ----------
test("groups start closed; a tap or a key opens and closes one and leaves the others; a closed list is out of reach", async ({ page }) => {
  await setup(page, { modules: SECTIONS.slice() }, true);
  const lists = (on) => Promise.all(MODS.map(async (m) => {
    await expect(tog(page, m), m).toHaveAttribute("aria-expanded", String(on.includes(m)));
    await expect(page.locator("#pushList-" + m), m).toBeVisible({ visible: on.includes(m) });
  }));
  await expect(page.locator("h2 > .pushtog")).toHaveCount(7);
  await expect(page.locator("#pushQuiet")).toBeVisible();
  await lists([]);
  for (const m of MODS) await expect(tog(page, m)).toHaveAttribute("aria-controls", "pushList-" + m);
  await expect(page.getByRole("switch")).toHaveCount(7);                         // the headings' own; none inside a closed list
  await tog(page, "events").click();
  await lists(["events"]);
  await tog(page, "pets").focus();
  await page.keyboard.press("Enter");
  await lists(["events", "pets"]);                                               // two open at once
  await expect(tog(page, "pets")).toBeFocused();
  await page.keyboard.press("Space");
  await lists(["events"]);
  await head(page, "events").click();                                            // the switch only switches
  await expect(count(page)).toHaveText("All on");
  await lists(["events"]);
  await head(page, "bookings").click();
  await expect(count(page, "bookings")).toHaveText("All on");
  await lists(["events"]);
  // the whole heading up to the switch is the button: its two ends and the empty part between name and chevron
  const h = await page.locator('.pushgroup[data-mod="pets"] .modhead').boundingBox(), sw = await head(page, "pets").boundingBox();
  let open = false;
  for (const x of [6, (sw.x - h.x) / 2, sw.x - h.x - 12]) for (const y of [6, h.height - 6]) {   // inside the rounded corners
    await page.locator('.pushgroup[data-mod="pets"] .modhead').click({ position: { x, y } });
    open = !open;
    await lists(open ? ["events", "pets"] : ["events"]);
  }
  await page.reload();
  await expect(tog(page)).toBeVisible();
  await lists([]);                                                               // a fresh visit starts closed
});

test("an open group and the focus survive a save, a test, a language switch; opening the screen again starts closed", async ({ page }) => {
  let release;
  const hold = new Promise((r) => (release = r));
  await setup(page, { modules: SECTIONS.slice(), holdPrefs: hold }, true);
  await tog(page, "pets").click();
  const seen = page.locator('#pushKinds button[data-kind="pet_seen"]');
  const petsOnly = async () => { for (const m of MODS) await expect(tog(page, m), m).toHaveAttribute("aria-expanded", String(m === "pets")); };
  await seen.click();
  await expect(seen).toBeDisabled();
  await tog(page, "bookings").click();                                           // a heading works during a save, and keeps the focus
  release();
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  await expect(tog(page, "bookings")).toHaveAttribute("aria-expanded", "true");
  await expect(tog(page, "bookings")).toBeFocused();
  await tog(page, "bookings").click();
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");                   // opening one leaves the message
  await petsOnly();
  await seen.click();
  await expect(count(page, "pets")).toHaveText("All off");
  await expect(seen).toBeFocused();
  await petsOnly();
  await page.locator("#pushTest").click();
  await expect(page.locator("#pushTest")).toBeFocused();
  await petsOnly();
  await page.locator("#langBtn").click();
  await expect(count(page, "pets")).toHaveText("كلها متوقفة");
  await petsOnly();
  await page.locator("#jcBackBtn").click();
  await page.locator("#appPush").click();
  await expect(tog(page, "pets")).toHaveAttribute("aria-expanded", "false");
});

// ---------- NTF-c row 10: by role ----------
const ROLES = { resident: [[], []], "Cats volunteer": [["cats_vol"], ["cats"]], "Cats coordinator": [["cats"], ["cats"]],
  "Pets organizer": [["pets"], []], "community admin": [["community"], ["cats", "admins"]] };
const NO_REPORTS = ADMINS.filter((k) => k !== "admin_reports");       // Marketplace and Borrow both off: nothing to report, no switch
for (const [name, [admin_scopes, extra]] of Object.entries(ROLES)) for (const lang of ["en", "ar"]) {
  test(`Your Home for everyone, Cats for its programme, Organizer Tools for community admins: ${name} (${lang})`, async ({ page }) => {
    const { b, calls } = await setup(page, { modules: ["pets", "cats"], me: Object.assign({}, MEMBER, { admin_scopes }), kinds: ["pet_seen"] });
    if (lang === "ar") await page.locator("#langBtn").click();
    const titles = { pets: ["Pets", "الحيوانات الأليفة"], home: ["Your Home", "منزلك"], cats: ["Cats", "القطط"], admins: ["Organizer Tools", "أدوات المنظمين"] };
    const groups = ["pets", "home", ...extra], kinds = { home: ["home_member"], cats: admin_scopes.includes("cats_vol") ? CATS_VOL : CATS, admins: NO_REPORTS };   // a flagged problem: coordinators and community admins (CVP)
    await expect(page.locator("#pushKinds .pushmod")).toHaveText(groups.map((g) => titles[g][lang === "en" ? 0 : 1]));
    let on = ["pet_seen"];
    for (const g of groups.slice(1)) {
      await expect(page.locator(`#pushList-${g} li[data-kind]`)).toHaveCount(kinds[g].length);
      await head(page, g).click();                                               // like the other groups: all on, then one off, then all off
      await expect(head(page, g)).toHaveAttribute("aria-checked", "true");
      on = on.concat(kinds[g]);
      expect(b.st.kinds, g).toEqual(on);
    }
    if (extra.length) {
      await page.locator('#pushKinds button[data-kind="cat_vet_due"]').click();
      await expect(count(page, "cats")).toHaveText(lang === "en" ? `${kinds.cats.length - 1} of ${kinds.cats.length} on` : `${kinds.cats.length - 1} من ${kinds.cats.length} مفعّلة`);
      await expect(page.locator("#pushMsg")).toHaveText(lang === "en" ? "Saved." : "تم الحفظ.");
      expect(b.st.kinds).toEqual(on.filter((k) => k !== "cat_vet_due"));
    }
    for (const s of saves(calls)) for (const k of s) expect(["pet_seen", "home_member", ...extra.flatMap((g) => kinds[g])]).toContain(k);
  });
}
test("Cats switched off for a while: its group goes, a coordinator's choices there are kept by a save", async ({ page }) => {
  const { b } = await setup(page, { modules: ["pets"], me: Object.assign({}, MEMBER, { admin_scopes: ["cats"] }), kinds: ["pet_seen", ...CATS] });
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Pets", "Your Home"]);
  await head(page, "home").click();
  await expect(head(page, "home")).toHaveAttribute("aria-checked", "true");
  expect(b.st.kinds).toEqual(["pet_seen", "home_member", ...CATS]);
});

// code review M1: "Reports spiking" is about listings, so it needs Marketplace or Borrow (as the server does)
test("Reports spiking shows only while Marketplace or Borrow is on; the choice is kept while it is hidden", async ({ page }) => {
  const modules = ["marketplace", "borrow"], listed = () => page.locator("#pushList-admins li[data-kind]").evaluateAll((ls) => ls.map((l) => l.dataset.kind));
  const { b, calls } = await setup(page, { modules, me: Object.assign({}, MEMBER, { admin_scopes: ["community"] }), kinds: ["admin_reports"] });
  for (const on of [["marketplace", "borrow"], ["marketplace"], ["borrow"], []]) {
    modules.splice(0, 9, ...on);
    await page.reload();
    await expect(count(page, "admins")).toHaveText(on.length ? "1 of 5 on" : "All off");
    expect(await listed(), on.join()).toEqual(on.length ? ADMINS : NO_REPORTS);
  }
  await openGroups(page);
  await page.locator('#pushKinds button[data-kind="admin_pin"]').click();                    // one switch
  await expect(count(page, "admins")).toHaveText("1 of 4 on");
  expect(b.st.kinds).toEqual(["admin_pin", "admin_reports"]);
  await head(page, "admins").click();                                                         // the heading: all on, then all off
  await expect(count(page, "admins")).toHaveText("All on");
  expect(b.st.kinds).toEqual(ADMINS);
  await head(page, "admins").click();
  await expect(count(page, "admins")).toHaveText("All off");
  expect(b.st.kinds).toEqual(["admin_reports"]);
  expect(saves(calls).every((s) => s.includes("admin_reports"))).toBe(true);
  modules.push("borrow");
  await page.reload();
  await expect(count(page, "admins")).toHaveText("1 of 5 on");                                // back as it was left
});

test("the narrowest phone: every section's switch sits beside its name, in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setup(page, { modules: SECTIONS.concat("cats"), me: Object.assign({}, MEMBER, { admin_scopes: ["community"] }), kinds: MARKET }, true);
  for (const lang of ["en", "ar"]) {
    if (lang === "ar") { await page.locator("#langBtn").click(); await expect(count(page, "marketplace")).toHaveText("كلها مفعّلة"); }
    for (const m of MODS.concat("cats", "admins")) {
      const t = await tog(page, m).boundingBox(), s = await head(page, m).boundingBox();
      expect(s.y + s.height, `${lang} ${m}`).toBeLessThanOrEqual(t.y + t.height);
    }
  }
});

test("Arabic: heading, count and switch words in Arabic; rows mirror; nothing overflows at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, { kinds: ["event_open"] });
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["الفعاليات", "منزلك"]);
  await expect(count(page)).toHaveText("1 من 3 مفعّلة");
  await expect(head(page)).toHaveText("متوقف");
  await expect(head(page)).toHaveAttribute("aria-label", "الفعاليات: كل الإشعارات");
  const box = await page.locator("#pushKinds .modhead").first().boundingBox();
  const sw = await head(page).boundingBox();
  expect(sw.x).toBeLessThan(box.x + box.width / 2);          // RTL: the switch sits on the left
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.SHOT_DIR) await page.locator("#pushSec").screenshot({ path: process.env.SHOT_DIR + "/notifications-ar.png" });   // SHOT_DIR=…/docs/qa/wpg
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Events", "Your Home"]);
  if (process.env.SHOT_DIR) await page.locator("#pushSec").screenshot({ path: process.env.SHOT_DIR + "/notifications-en.png" });
});

test("CVP: a coordinator who is now a volunteer: a stored coordinator kind is dropped from the save, so it isn't refused", async ({ page }) => {
  const me = Object.assign({}, MEMBER, { admin_scopes: ["cats_vol"] });
  const { calls } = await setup(page, { kinds: ["event_open", "cat_report", "cat_problem"], me });
  await expect(page.locator('#pushKinds button[data-kind="event_open"]')).toBeVisible();
  await page.locator('#pushKinds button[data-kind="event_open"]').click();
  await expect(page.locator("#pushMsg")).toHaveText("Saved.");
  expect(saves(calls)).toEqual([["cat_report"]]);
});
