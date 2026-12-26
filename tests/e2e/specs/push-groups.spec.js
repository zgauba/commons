// WPG — Notifications grouped by module, with an "all" switch per module (docs/plans/WPG-contract.md rows 1–5).
const { test, expect } = require("@playwright/test");
const { stubBackend, MEMBER, CONFIG, ok } = require("./stub");
const { signIn } = require("./backends");
const { pushBackend, fakePush, EP1, KEY1 } = require("./push-backend");

const MEMBER_KINDS = ["event_open", "event_changed", "event_starting"];
const ALL_KINDS = MEMBER_KINDS.concat("event_todo");
const organizer = Object.assign({}, MEMBER, { admin_scopes: ["events"] });

async function setup(page, back = {}, tweak) {
  const b = pushBackend(Object.assign({ endpoints: [EP1], kinds: [] }, back));
  if (tweak) tweak(b);
  await fakePush(page, { standalone: true, existing: { endpoint: EP1, key: KEY1 } });
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("home/?tab=app#notifications");
  await expect(page.locator("#pushSec")).toBeVisible();
  return { b, calls: stub.calls };
}
const saves = (calls) => calls.filter((c) => c.name === "jc_push_prefs_set").map((c) => c.args.p_kinds);
const head = (page) => page.locator('#pushKinds button[data-mod="events"]');

test("heading switch: On when all kinds on; Off with 'Some on' when mixed; Off alone when none", async ({ page }) => {
  const { b } = await setup(page, { kinds: MEMBER_KINDS });
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Events"]);
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#pushKinds .pushsome")).toHaveCount(0);
  await page.locator('#pushKinds button[data-kind="event_open"]').click();      // one kind off → a mix
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("#pushKinds .pushsome")).toHaveText("Some on");
  await page.locator('#pushKinds button[data-kind="event_changed"]').click();
  await expect(page.locator('#pushKinds button[data-kind="event_changed"]')).toHaveAttribute("aria-checked", "false");
  await page.locator('#pushKinds button[data-kind="event_starting"]').click();   // none on
  await expect(page.locator('#pushKinds button[data-kind="event_starting"]')).toHaveAttribute("aria-checked", "false");
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("#pushKinds .pushsome")).toHaveCount(0);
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
  await expect(page.locator("#pushKinds .pushsome")).toHaveText("Some on");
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
  await expect(page.locator("#pushKinds li[data-kind]")).toHaveCount(3);
  await expect(page.locator('#pushKinds [data-kind="event_todo"]')).toHaveCount(0);
  await head(page).click();
  await expect(head(page)).toHaveAttribute("aria-checked", "true");
  expect(saves(calls)).toEqual([MEMBER_KINDS]);
});

test("an Events organizer: four kinds under Events; heading On means all four; its tap sends all four", async ({ page }) => {
  const { calls } = await setup(page, { me: organizer, kinds: MEMBER_KINDS });
  await expect(page.locator("#pushKinds li[data-kind]")).toHaveCount(4);
  await expect(head(page)).toHaveAttribute("aria-checked", "false");           // the to-do kind is still off
  await expect(page.locator("#pushKinds .pushsome")).toHaveText("Some on");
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

test("Events off for the community: no heading, no kinds", async ({ page }) => {
  await setup(page, { events: false });
  await expect(page.locator("#pushKinds")).toHaveCount(0);
});

test("a second module added to the table gets its own heading; its tap leaves Events' kinds alone", async ({ page }) => {
  const { b, calls } = await setup(page, { kinds: ["event_open"] }, (back) => {
    back.rpc.jc_config_get = () => ok(Object.assign({}, CONFIG, { modules: { events: { enabled: true }, pets: { enabled: true }, bookings: { enabled: false } } }));
    back.rpc.jc_push_prefs_set = (a) => { back.st.kinds = a.p_kinds.slice(); return ok({ devices: 1, kinds: a.p_kinds.slice() }); };
  });
  await page.evaluate(() => {
    JC_STRINGS.en.wp_mod_pets = "Pets";
    JC_STRINGS.en.wp_kind_pet_found = "A pet is found";
    JC_STRINGS.en.wp_kind_pet_lost = "A pet goes missing";
    PUSH_MODULES.push({ key: "pets", icon: "pets", kinds: [{ k: "pet_found" }, { k: "pet_lost" }] });
    pushPaint();
  });
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Events", "Pets"]);
  await page.locator('#pushKinds button[data-mod="pets"]').click();
  await expect(page.locator('#pushKinds button[data-mod="pets"]')).toHaveAttribute("aria-checked", "true");
  expect(saves(calls)).toEqual([["event_open", "pet_found", "pet_lost"]]);
  expect(b.st.kinds).toEqual(["event_open", "pet_found", "pet_lost"]);
  await expect(head(page)).toHaveAttribute("aria-checked", "false");
});

test("Arabic: heading, 'Some on' and switch words in Arabic; rows mirror; nothing overflows at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, { kinds: ["event_open"] });
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["الفعاليات"]);
  await expect(page.locator("#pushKinds .pushsome")).toHaveText("بعضها مفعّل");
  await expect(head(page)).toHaveText("متوقف");
  await expect(head(page)).toHaveAttribute("aria-label", "الفعاليات: كل الإشعارات");
  const box = await page.locator("#pushKinds li.modhead").boundingBox();
  const sw = await head(page).boundingBox();
  expect(sw.x).toBeLessThan(box.x + box.width / 2);          // RTL: the switch sits on the left
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.SHOT_DIR) await page.locator("#pushSec").screenshot({ path: process.env.SHOT_DIR + "/notifications-ar.png" });   // SHOT_DIR=…/docs/qa/wpg
  await page.locator("#langBtn").click();
  await expect(page.locator("#pushKinds .pushmod")).toHaveText(["Events"]);
  if (process.env.SHOT_DIR) await page.locator("#pushSec").screenshot({ path: process.env.SHOT_DIR + "/notifications-en.png" });
});
