// R1 — Households (community admins): homes by village, over-limit join requests, address fixes,
// directory hide / show, member removal, the admin log, and App Health notices linking to a home.
// The stub mirrors the live shapes read 2026-11-06 (docs/plans/R1-households.md). Every write
// asserts its exact arguments: a wrong-argument bug fails here, not on a resident's home.
const { test, expect } = require("@playwright/test");
const { readable } = require("./contrast");
const { stubBackend, askedSince, ok, raise } = require("./stub");
const { adminBackend, signIn } = require("./backends");

const homes = () => [
  { id: "h7", village: "ain-al-maha", type: "villa", building: null, number: "7", lat: 24.53, lng: 54.43,
    pin_set_at: "2026-11-03T10:00:00Z", flags: {}, created_at: "2026-11-03T09:00:00Z",
    members: [
      { user_id: "u-secret-alice", name: "Alice", joined_at: "2026-11-03T09:00:00Z", via: "claim" },
      { user_id: "u-secret-bob", name: "b•••@example.com", joined_at: "2026-11-04T09:00:00Z", via: "invite" },
    ] },
  { id: "h8", village: "ain-al-maha", type: "townhouse", building: null, number: "40", lat: null, lng: null,
    pin_set_at: null, flags: { pin_far: true }, created_at: "2026-11-03T09:00:00Z", members: [] },
  { id: "h10", village: "seef-al-jubail", type: "apartment", building: "B2", number: "304", lat: 24.531, lng: 54.431,
    pin_set_at: "2026-11-03T10:00:00Z", flags: { pin_near: "h7" }, created_at: "2026-11-03T09:00:00Z",
    members: [{ user_id: "u-secret-carol", name: "Carol", joined_at: "2026-11-05T09:00:00Z", via: "claim" }] },
];
const PENDING = [{ invite_id: "inv-1", home_id: "h7", requester: "d•••@example.com", created_at: "2026-11-05T12:00:00Z" }];
const LOG = [
  { at: "2026-11-06T08:00:00Z", action: "event_autoclose", target: { event_id: "ev-1" }, actor: null },
  { at: "2026-11-06T07:00:00Z", action: "home_suppress", target: { home_id: "h8", on: true }, actor: "Alice" },
  { at: "2026-11-06T06:00:00Z", action: "member_remove", target: { user_id: "u-secret-zed", home_id: "h10", account_deleted: false }, actor: "Alice" },
  { at: "2026-11-06T05:00:00Z", action: "stray_save", target: { stray_id: "s-1" }, actor: "Alice" },
  { at: "2026-11-06T04:00:00Z", action: "admin_account_delete", target: { last_admin: true, links_cancelled: 0 }, actor: null },
  { at: "2026-11-06T03:00:00Z", action: "admin_account_delete", target: { last_admin: false, links_cancelled: 1 }, actor: null },
];

function hhBackend(opts = {}) {
  const st = { homes: opts.homes || homes(), pending: (opts.pending || PENDING).map((p) => Object.assign({}, p)), log: opts.log || LOG };
  const list = () => ok({ homes: st.homes, pending: st.pending });
  const home = (id) => st.homes.find((h) => h.id === id);
  const rpc = {
    jc_admin_homes_list: () => list(),
    jc_admin_invite_decide: (a) => {
      if (!st.pending.some((p) => p.invite_id === a.p_invite)) return raise("NOT_FOUND");
      st.pending = st.pending.filter((p) => p.invite_id !== a.p_invite);
      if (a.p_approve === true) home("h7").members.push({ user_id: "u-secret-dan", name: "d•••@example.com", joined_at: "2026-11-06T09:00:00Z", via: "invite" });
      return list();
    },
    jc_admin_home_edit: (a) => {
      if (opts.editError) return raise(opts.editError);
      const h = home(a.p_home);
      if (!h) return raise("NOT_FOUND");
      Object.assign(h, { village: a.p_village, type: a.p_type, building: a.p_type === "apartment" ? a.p_building : null, number: a.p_number });
      return list();
    },
    jc_admin_member_remove: (a) => {
      st.homes.forEach((h) => { h.members = h.members.filter((m) => m.user_id !== a.p_user); });
      return list();
    },
    // SN-2: clear only a named member of this community (NOT_FOUND otherwise); the row falls back to the masked email
    jc_admin_member_name_clear: (a) => {
      const m = st.homes.flatMap((h) => h.members).find((x) => x.user_id === a.p_user && x.named);
      if (!m) return raise("NOT_FOUND");
      Object.assign(m, { name: m.email_masked, named: false });
      return list();
    },
    jc_admin_log_list: () => ok(st.log),
    // R1.1: the live shape — the pin back (not the homes list), with the old spot for Undo
    jc_admin_home_pin_set: (a) => {
      if (opts.pinError) return raise(opts.pinError);
      st.pinCalls = (st.pinCalls || 0) + 1;
      if (opts.undoError && st.pinCalls > 1) return raise(opts.undoError);    // the save works, its Undo is refused
      const h = home(a.p_home);
      if (!h) return raise("NOT_FOUND");
      const from = h.lat == null ? null : [h.lat, h.lng];
      Object.assign(h, { lat: a.p_lat, lng: a.p_lng, flags: {} });
      return ok({ home_id: h.id, lat: a.p_lat, lng: a.p_lng, from });
    },
  };
  return Object.assign({ st }, opts.wrap ? opts.wrap(rpc) : { rpc });
}

async function openHouseholds(page, opts = {}) {
  const hb = hhBackend(opts);
  const ab = adminBackend({ scopes: opts.scopes || ["community"], rpc: hb.rpc, notices: opts.notices });
  const sb = await stubBackend(page, { rpc: ab.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  if (opts.noOpen) return { hb, calls: sb.calls };
  await page.locator("#hhOpen").click();
  await expect(page.locator("h1")).toHaveText("Households");
  await expect(page.locator("[data-home]").first()).toBeVisible();
  return { hb, calls: sb.calls };
}
const writes = (calls, name) => calls.filter((c) => c.kind === "rpc" && c.name === name).map((c) => c.args);
const card = (page, id) => page.locator('[data-home="' + id + '"]');

test("homes by village with counts and flags; names as the server sends them, never an account id", async ({ page }) => {
  await openHouseholds(page);
  await expect(page.locator(".sub")).toHaveText("3 homes · 3 members");
  await expect(page.locator("h2.group").nth(0)).toHaveText("Waiting for you (1)");
  await expect(page.locator("[data-invite]")).toContainText("Wants to join Villa 7 · Ain Al Maha");
  await expect(page.locator("h2.group").nth(1)).toHaveText("Ain Al Maha");
  await expect(page.locator("h2.group").nth(2)).toHaveText("Seef Al Jubail");
  await expect(page.locator(".help", { hasText: "2 homes · 1 pinned · 2 members" })).toBeVisible();
  await expect(card(page, "h7")).toContainText("Alice");
  await expect(card(page, "h7")).toContainText("b•••@example.com");
  await expect(card(page, "h8").locator(".flags")).toHaveText(/No pin.*Pin far away.*Nobody lives here now/);
  await expect(page.locator(".flags")).not.toContainText(["Hidden"]);
  await expect(card(page, "h10")).toContainText("Apt 304, B2");
  await expect(card(page, "h10").locator(".flags")).toHaveText("Pin on top of another home");
  // no account id anywhere in the page — not in the text, not in an attribute
  expect(await page.content()).not.toContain("u-secret");
  // HH (Zee 2026-11-11): admins can't hide a household — no Hide / Show anywhere
  await expect(page.locator('[data-hh="hide"], [data-hh="show"]')).toHaveCount(0);
  await expect(card(page, "h8").locator("[data-hh]")).toHaveText(["Fix Address", "Set Pin"]);
});

test("approve and decline an over-limit request send the invite and the answer", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await page.locator('[data-inv="inv-1"][data-yes="1"]').click();
  await expect(page.locator("#msg")).toHaveText("Approved. They're now a member of that home.");
  expect(writes(calls, "jc_admin_invite_decide")).toEqual([{ p_invite: "inv-1", p_approve: true }]);
  await expect(page.locator("[data-invite]")).toHaveCount(0);
  await expect(card(page, "h7")).toContainText("d•••@example.com");
});

test("decline sends p_approve false", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await page.locator('[data-inv="inv-1"][data-yes="0"]').click();
  await expect(page.locator("#msg")).toHaveText("Declined.");
  expect(writes(calls, "jc_admin_invite_decide")).toEqual([{ p_invite: "inv-1", p_approve: false }]);
});

test("one write at a time: a tap while a decision is in flight sends nothing", async ({ page }) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const { calls } = await openHouseholds(page, { wrap: (rpc) => ({ rpc: Object.assign({}, rpc, {
    jc_admin_invite_decide: async (a) => { await gate; return rpc.jc_admin_invite_decide(a); },
  }) }) });
  await page.locator('[data-inv="inv-1"][data-yes="1"]').click();
  await expect.poll(() => writes(calls, "jc_admin_invite_decide").length).toBe(1);
  await card(page, "h7").locator('[data-hh="edit"]').click();           // ignored while the decision is in flight
  release();
  await expect(page.locator("#msg")).toHaveText("Approved. They're now a member of that home.");
  await expect(page.locator('[data-form="edit"]')).toHaveCount(0);
  expect(writes(calls, "jc_admin_invite_decide")).toHaveLength(1);
});

test("an invite already decided elsewhere: the list is read again and the stale request is gone", async ({ page }) => {
  const { hb, calls } = await openHouseholds(page, { wrap: (rpc) => ({ rpc: Object.assign({}, rpc, {
    jc_admin_invite_decide: () => { hb.st.pending = []; return raise("NOT_FOUND"); },
  }) }) });
  await page.locator('[data-inv="inv-1"][data-yes="1"]').click();
  await expect(page.locator("#msg")).toHaveText("That changed in the meantime. The list below is up to date.");
  expect(writes(calls, "jc_admin_homes_list")).toHaveLength(2);
  await expect(page.locator("[data-invite]")).toHaveCount(0);
});

test("fix an address: starts from the home's values, delivered villages only, exact arguments", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await card(page, "h10").locator('[data-hh="edit"]').click();
  const f = page.locator('[data-form="edit"]');
  await expect(f.locator("#hhVillage")).toHaveValue("seef-al-jubail");
  await expect(f.locator("#hhType")).toHaveValue("apartment");
  await expect(f.locator("#hhBuilding")).toHaveValue("B2");
  await expect(f.locator("#hhNumber")).toHaveValue("304");
  await expect(f.locator('#hhVillage option[value="bada-al-jubail"]')).toHaveCount(0);   // not delivered
  await f.locator("#hhNumber").fill("305");
  await f.locator('button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("Address saved.");
  expect(writes(calls, "jc_admin_home_edit")).toEqual([
    { p_home: "h10", p_village: "seef-al-jubail", p_type: "apartment", p_building: "B2", p_number: "305" }]);
  await expect(card(page, "h10")).toContainText("Apt 305, B2");
});

test("changing an apartment to a villa sends no building", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await card(page, "h10").locator('[data-hh="edit"]').click();
  await page.locator("#hhType").selectOption("villa");
  await expect(page.locator("#hhBldWrap")).toBeHidden();
  await page.locator("#hhVillage").selectOption("ain-al-maha");
  await page.locator('[data-form="edit"] button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("Address saved.");
  expect(writes(calls, "jc_admin_home_edit")).toEqual([
    { p_home: "h10", p_village: "ain-al-maha", p_type: "villa", p_building: null, p_number: "304" }]);
});

test("an address another household has: admin wording, form kept open", async ({ page }) => {
  await openHouseholds(page, { editError: "HOME_TAKEN" });
  await card(page, "h7").locator('[data-hh="edit"]').click();
  await page.locator('[data-form="edit"] button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("Another household already has that address.");
  await expect(page.locator("#msg")).not.toContainText("Ask one of them");
  await expect(page.locator('[data-form="edit"] button[type="submit"]')).toBeEnabled();
});

test("remove a member: the right person, account kept unless ticked", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await card(page, "h7").locator('[data-hh="remove"][data-m="1"]').click();
  const ask = page.locator('[data-form="remove"]');
  await expect(ask.locator("p.help")).toHaveText([                         // others still live there: no line about the home's things
    "Remove b•••@example.com from Villa 7 and from Commons? They lose what members see, and any role they have here. To come back they need the join code.",
    "If they know the join code, change it under Codes to keep them out."]);
  await expect(page.locator("#hhDelete")).not.toBeChecked();
  await page.locator('[data-form="remove"] button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("b•••@example.com removed from Commons.");
  expect(writes(calls, "jc_admin_member_remove")).toEqual([{ p_user: "u-secret-bob", p_delete_account: false }]);
  await expect(card(page, "h7")).not.toContainText("b•••@example.com");
  await expect(card(page, "h7")).toContainText("Alice");
  await card(page, "h7").locator('[data-hh="remove"][data-m="0"]').click();   // RMV: Alice is the last one there
  await expect(ask.locator("p.help").nth(1)).toHaveText("Nobody else lives here: the home's pets, bookings and event sign-ups go too.");
  await expect(ask.locator("p.help")).toHaveCount(3);
});

test("deleting the account asks again by name; saying no sends nothing", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  const asked = [];
  page.once("dialog", (d) => { asked.push(d.message()); d.dismiss(); });
  await card(page, "h7").locator('[data-hh="remove"][data-m="0"]').click();
  await page.locator("#hhDelete").check();
  await page.locator('[data-form="remove"] button[type="submit"]').click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toBe("Delete Alice's account for good? This can't be undone.");
  expect(writes(calls, "jc_admin_member_remove")).toEqual([]);
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-form="remove"] button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("Alice removed and their account deleted.");
  expect(writes(calls, "jc_admin_member_remove")).toEqual([{ p_user: "u-secret-alice", p_delete_account: true }]);
});

test("removing yourself: told to use My Home", async ({ page }) => {
  await openHouseholds(page, { wrap: (rpc) => ({ rpc: Object.assign({}, rpc, { jc_admin_member_remove: () => raise("USE_ACCOUNT_DELETE") }) }) });
  await card(page, "h10").locator('[data-hh="remove"]').click();
  await page.locator('[data-form="remove"] button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("That's you. Leave your home from My Home instead.");
});

test("removing the person who runs Commons: refused in one sentence, the screen works on (EN + AR)", async ({ page }) => {
  await openHouseholds(page, { wrap: (rpc) => ({ rpc: Object.assign({}, rpc, { jc_admin_member_remove: (a) =>
    (a.p_user === "u-secret-alice" ? raise("RUNS_COMMONS") : rpc.jc_admin_member_remove(a)) }) }) });
  const go = page.locator('[data-form="remove"] button[type="submit"]');
  await card(page, "h7").locator('[data-hh="remove"][data-m="0"]').click();
  await go.click();
  await expect(page.locator("#msg")).toHaveText("This person runs Commons. Another admin can't remove them or take away their roles.");
  await expect(card(page, "h7")).toContainText("Alice");
  await page.locator("#langBtn").click();
  await go.click();
  await expect(page.locator("#msg")).toHaveText("هذا الشخص يدير كومنز. لا يمكن لمشرف آخر إزالته أو سحب صلاحياته.");
  await card(page, "h7").locator('[data-hh="remove"][data-m="1"]').click();
  await go.click();
  await expect(page.locator("#msg")).toHaveText("أُزيل b•••@example.com من كومنز.");
});

test("admin log: actions in words, a scheduled job shows as Automatic, only home labels from the target", async ({ page }) => {
  await openHouseholds(page);
  await page.locator("#logOpen").click();
  await expect(page.locator("h1")).toHaveText("Admin Log");
  const rows = page.locator(".fblist li");
  await expect(rows).toHaveCount(6);
  await readable(page, ".fblist li.read");
  await expect(rows.nth(0)).toContainText("Closed an event (after it ended)");
  await expect(rows.nth(0).locator(".fbbody")).toHaveText("Automatic");
  await expect(rows.nth(1)).toContainText("Changed directory visibility");
  await expect(rows.nth(1).locator(".fbbody")).toHaveText("Alice · Townhouse 40 · Ain Al Maha");
  await expect(rows.nth(2).locator(".fbbody")).toHaveText("Alice · Apt 304, B2 · Seef Al Jubail");
  await expect(rows.nth(3)).toContainText("Saved a stray");   // in words since R5d-1
  // LAD: told apart by whether the community was left with no admin
  await expect(rows.nth(4).locator(".fbkind")).toHaveText("An admin deleted their account. The community has no admin.");
  await expect(rows.nth(5).locator(".fbkind")).toHaveText("An admin deleted their account");
  await expect(rows.nth(4).locator(".fbbody")).toHaveText("");   // the account is gone: no name, and never "Automatic"
  await expect(rows.nth(5).locator(".fbbody")).toHaveText("");
  await page.locator("#langBtn").click();
  await expect(rows.nth(4).locator(".fbkind")).toHaveText("حذف مشرف حسابه. المجتمع بلا مشرف الآن.");
  await expect(rows.nth(5).locator(".fbkind")).toHaveText("حذف مشرف حسابه");
  expect(await page.content()).not.toContain("u-secret");
  expect(await page.content()).not.toContain("ev-1");
});

test("an App Health notice opens its home; a home no longer listed says so", async ({ page }) => {
  await openHouseholds(page, { noOpen: true });
  await page.locator("#healthOpen").click();
  await expect(page.locator(".fblist li")).toHaveCount(2);
  await page.locator(".fblist li").nth(0).locator("[data-nhome]").click();   // NOTICES[0] → h7
  await expect(page.locator("h1")).toHaveText("Households");
  await expect(card(page, "h7")).toHaveClass(/\bfocus\b/);
  await page.goto("admin/?tab=community");
  await page.locator("#healthOpen").click();
  await page.locator(".fblist li").nth(1).locator("[data-nhome]").click();   // NOTICES[1] → h9, not in the list
  await expect(page.locator("#msg")).toHaveText("That home is no longer listed.");
});

test("an events-only organizer has no Households button", async ({ page }) => {
  await openHouseholds(page, { scopes: ["events"], noOpen: true });
  await expect(page.locator("#accessOpen")).toBeVisible();
  await expect(page.locator("#hhOpen")).toHaveCount(0);
});

test("Arabic: households in Arabic, right to left, an open edit keeps what was typed", async ({ page }) => {
  await openHouseholds(page);
  await card(page, "h7").locator('[data-hh="edit"]').click();
  await page.locator("#hhNumber").fill("7A");
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("الأسر");
  await expect(page.locator("#hhNumber")).toHaveValue("7A");
  await expect(card(page, "h7").locator('[data-hh="edit"]')).toHaveText("تصحيح العنوان");
  await card(page, "h10").locator('[data-hh="remove"]').click();              // RMV: Carol, alone there
  await expect(page.locator('[data-form="remove"] p.help')).toHaveText([
    "إزالة Carol من شقة 304، B2 ومن كومنز؟ لن يرى ما يراه الأعضاء، وتنتهي أي صلاحية له هنا. للعودة يحتاج إلى رمز الانضمام.",
    "لا يسكن هنا أحد غيره: تُزال أيضًا حيوانات المنزل وحجوزاته وتسجيلاته في الفعاليات.",
    "إذا كان يعرف رمز الانضمام، فغيّره من «الرموز» لمنع عودته."]);
  await page.locator('[data-form="remove"] button[type="submit"]').click();
  await expect(page.locator("#msg")).toHaveText("أُزيل Carol من كومنز.");
});

// ---------- R1.1: fix a home's pin from Households ----------
test("fix a pin: map opens on the home's pin, the confirm names the home, exact arguments, Undo puts it back", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await expect(card(page, "h7").locator('[data-hh="pin"]')).toHaveText("Fix Pin");
  await card(page, "h7").locator('[data-hh="pin"]').click();
  await expect(page.locator("h1")).toHaveText("Fix Pin");
  await expect(page.locator(".sub")).toHaveText("Villa 7 · Ain Al Maha");
  await expect(page.getByText("Showing the home's own pin.")).toBeVisible();
  await page.evaluate(() => vmap.setView([24.54, 54.44], 18));          // a new spot, so save ≠ Undo
  let asked = "";
  page.once("dialog", (d) => { asked = d.message(); d.accept(); });
  await page.locator("#hhPinGo").click();
  await expect(page.locator("h1")).toHaveText("Households");
  await expect(page.locator("#msg")).toContainText("Villa 7's pin saved.");
  expect(asked).toContain("Villa 7");
  const a = writes(calls, "jc_admin_home_pin_set")[0];
  expect(Object.keys(a).sort()).toEqual(["p_home", "p_lat", "p_lng"]);
  expect(a.p_home).toBe("h7");
  expect(a.p_lat).toBeCloseTo(24.54, 4);                                // the NEW spot
  expect(a.p_lng).toBeCloseTo(54.44, 4);
  expect(writes(calls, "jc_admin_homes_list")).toHaveLength(2);         // the list is read again after the write
  await page.locator("#undo").click();
  await expect(page.locator("#msg")).toHaveText("Put back.");
  expect(writes(calls, "jc_admin_home_pin_set")[1]).toEqual({ p_home: "h7", p_lat: 24.53, p_lng: 54.43 });   // the OLD spot
});

test("Undo refused (the old spot is outside the community): its own wording, nothing else sent", async ({ page }) => {
  const { calls } = await openHouseholds(page, { undoError: "BAD_PIN" });
  await card(page, "h7").locator('[data-hh="pin"]').click();
  page.once("dialog", (d) => d.accept());
  await page.locator("#hhPinGo").click();
  await expect(page.locator("#msg")).toContainText("Villa 7's pin saved.");
  await page.locator("#undo").click();
  await expect(page.locator("#msg")).toHaveText("The old spot is outside the community, so it can't be put back.");
  await expect(page.locator("h1")).toHaveText("Households");
  expect(writes(calls, "jc_admin_home_pin_set")).toHaveLength(2);
  await expect(card(page, "h7").locator('[data-hh="pin"]')).toBeEnabled();   // one write at a time is released
});

test("Undo failing for another reason: plain wording, not the map's", async ({ page }) => {
  await openHouseholds(page, { undoError: "SOMETHING_ELSE" });
  await card(page, "h7").locator('[data-hh="pin"]').click();
  page.once("dialog", (d) => d.accept());
  await page.locator("#hhPinGo").click();
  await page.locator("#undo").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again in a moment.");
});

test("the home went away while fixing its pin: the list is read again and says so", async ({ page }) => {
  const { calls } = await openHouseholds(page, { pinError: "NOT_FOUND" });
  await card(page, "h7").locator('[data-hh="pin"]').click();
  page.once("dialog", (d) => d.accept());
  await page.locator("#hhPinGo").click();
  await expect(page.locator("h1")).toHaveText("Households");
  await expect(page.locator("#msg")).toHaveText("That changed in the meantime. The list below is up to date.");
  expect(writes(calls, "jc_admin_homes_list")).toHaveLength(2);
});

test("set a pin for a home with none: flags shown, no Undo (nothing to put back), flags gone after", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  const btn = card(page, "h8").locator('[data-hh="pin"]');
  await expect(btn).toHaveText("Set Pin");
  await btn.click();
  await expect(page.locator("h1")).toHaveText("Set Pin");
  await expect(page.getByText("This home has no pin yet.")).toBeVisible();
  await expect(page.locator(".panel .flags")).toContainText("Pin far away");
  await page.evaluate(() => vmap.setView([24.535, 54.435], 18));
  page.once("dialog", (d) => d.accept());
  await page.locator("#hhPinGo").click();
  await expect(page.locator("#msg")).toHaveText("Townhouse 40's pin saved. It had no pin before, so there's nothing to undo.");
  await expect(page.locator("#undo")).toHaveCount(0);
  await expect(card(page, "h8").locator(".flags")).not.toContainText("No pin");
  await expect(card(page, "h8").locator(".flags")).not.toContainText("Pin far away");
  const s = writes(calls, "jc_admin_home_pin_set");
  expect(s).toHaveLength(1);
  expect(s[0].p_home).toBe("h8");
  expect(s[0].p_lat).toBeCloseTo(24.535, 4);
  expect(s[0].p_lng).toBeCloseTo(54.435, 4);
});

test("a spot outside the community: admin wording, the map stays open to try again", async ({ page }) => {
  const { calls } = await openHouseholds(page, { pinError: "BAD_PIN" });
  await card(page, "h7").locator('[data-hh="pin"]').click();
  page.once("dialog", (d) => d.accept());
  await page.locator("#hhPinGo").click();
  await expect(page.locator("#msg")).toHaveText("That spot can't be saved: a pin must be inside the community (within 10 km). Move the map onto the home.");
  await expect(page.locator("h1")).toHaveText("Fix Pin");
  await expect(page.locator("#hhPinGo")).toBeEnabled();
  const s = writes(calls, "jc_admin_home_pin_set");
  expect(s).toHaveLength(1);
  expect(s[0].p_lat).toBeCloseTo(24.53, 3);                             // unmoved: the map opened on the home's own pin
  expect(s[0].p_lng).toBeCloseTo(54.43, 3);
});

test("saying no to the pin confirm sends nothing", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  await card(page, "h7").locator('[data-hh="pin"]').click();
  page.once("dialog", (d) => d.dismiss());
  await page.locator("#hhPinGo").click();
  await expect(page.locator("h1")).toHaveText("Fix Pin");
  expect(writes(calls, "jc_admin_home_pin_set")).toHaveLength(0);
  await page.locator("#hhPinCancel").click();
  await expect(page.locator("h1")).toHaveText("Households");
});

test("no map (Leaflet didn't load): no spot is chosen and nothing is sent", async ({ page }) => {
  await page.route("**/leaflet-1.9.4/leaflet.js", (route) => route.fulfill({ status: 404, body: "" }));
  const { calls } = await openHouseholds(page);
  await card(page, "h7").locator('[data-hh="pin"]').click();
  let asked = false;
  page.on("dialog", (d) => { asked = true; d.dismiss(); });
  await page.locator("#hhPinGo").click();
  await expect(page.locator("#msg")).toHaveText("The map didn't load, so no spot can be chosen. Try again in a moment.");
  expect(asked).toBe(false);
  expect(writes(calls, "jc_admin_home_pin_set")).toHaveLength(0);
});

test("a pin notice opens its home with Set Pin one tap away", async ({ page }) => {
  const notices = [{ id: 21, kind: "pin_flag", detail: {}, created_at: "2026-11-04T08:00:00Z",
    home: { id: "h8", village: "ain-al-maha", building: null, number: "40" } }];
  await openHouseholds(page, { noOpen: true, notices });
  await page.locator("#healthOpen").click();
  await page.locator(".fblist li").nth(0).locator("[data-nhome]").click();
  await expect(card(page, "h8")).toHaveClass(/\bfocus\b/);
  await expect(card(page, "h8").locator('[data-hh="pin"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toHaveText("Set Pin");
});

test("Arabic: the pin fix in Arabic, right to left", async ({ page }) => {
  await openHouseholds(page);
  await card(page, "h7").locator('[data-hh="pin"]').click();
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("تصحيح الدبوس");
  await expect(page.locator("#hhPinGo")).toHaveText("احفظ الدبوس هنا");
});

test("NF-3: villages A–Z (one the config doesn't list still shows, in its place), homes by building then number (9 before 10)", async ({ page }) => {
  const H = (id, village, number, building) => ({ id, village, type: building ? "apartment" : "villa", building: building || null, number,
    lat: 24.53, lng: 54.43, pin_set_at: "2026-11-03T10:00:00Z", flags: {}, created_at: "2026-11-03T09:00:00Z", members: [] });
  // the server's order is deliberately wrong for the page's rule
  await openHouseholds(page, { homes: [
    H("s1", "seef-al-jubail", "304", "B2"), H("s2", "seef-al-jubail", "12", "B10"), H("s3", "seef-al-jubail", "5", "B2"),
    H("a10", "ain-al-maha", "10"), H("a9", "ain-al-maha", "9"),
    H("x1", "al-bahar", "1"),                                     // not in the config: shown by its key
  ] });
  // A–Z by shown name: "al-bahar" between Ain and Seef (config order would put the unlisted one last)
  await expect(page.locator("h2.group")).toHaveText(["Waiting for you (1)", "Ain Al Maha", "al-bahar", "Seef Al Jubail"]);
  const ids = await page.locator("[data-home]").evaluateAll((ls) => ls.map((l) => l.dataset.home));
  expect(ids).toEqual(["a9", "a10", "x1", "s3", "s1", "s2"]);    // B2 5, B2 304, B10 12
});

// ── OT-2: search over the loaded homes ──
test("search: by member name, building, village or number; the box keeps focus; no match says so", async ({ page }) => {
  const { calls } = await openHouseholds(page);
  const n = calls.length;
  const box = page.locator("#hhSearch");
  await box.fill("carol");
  await expect(page.locator("[data-home]")).toHaveCount(1);
  await expect(card(page, "h10")).toBeVisible();
  await expect(box).toBeFocused();
  await box.fill("b2");
  await expect(page.locator("[data-home]")).toHaveCount(1);
  await box.fill("ain al");                                          // village name
  await expect(page.locator("[data-home]")).toHaveCount(2);
  await expect(page.locator("#hhListBox h2.group")).toHaveCount(1);   // villages with no match drop out
  await box.fill("40");
  await expect(page.locator("[data-home]")).toHaveCount(1);
  await expect(card(page, "h8")).toBeVisible();
  await box.fill("<b>zzz");
  await expect(page.locator("#hhNone")).toHaveText("No homes match “<b>zzz”.");
  await box.fill("");
  await expect(page.locator("[data-home]")).toHaveCount(3);
  const asked = askedSince(calls, n);
  expect(asked.names).toEqual([]);                                    // searching never asks the server
  expect(asked.other).toEqual([]);                                    // no sign-in, image or other request either
  expect(asked.bell).toBeLessThanOrEqual(1);                          // the bell's one read may land late
});

test("search: a home found by search still opens, edits and cancels; the search stays", async ({ page }) => {
  await openHouseholds(page);
  await page.locator("#hhSearch").fill("alice");
  await card(page, "h7").locator('[data-hh="edit"]').click();
  await expect(page.locator("#hhNumber")).toBeVisible();
  await card(page, "h7").locator("[data-cancel]").click();
  await expect(page.locator("#hhSearch")).toHaveValue("alice");
  await expect(page.locator("[data-home]")).toHaveCount(1);
});

test("search in Arabic: the placeholder reads in Arabic", async ({ page }) => {
  await openHouseholds(page);
  await page.locator("#langBtn").click();
  await expect(page.locator("#hhSearch")).toHaveAttribute("placeholder", "ابحث بالرقم أو القرية أو الاسم");
});

test("search: typing while an edit is open closes it, never leaving an emptied form", async ({ page }) => {
  await openHouseholds(page);
  await card(page, "h7").locator('[data-hh="edit"]').click();
  await page.locator("#hhNumber").fill("99");
  await page.locator("#hhSearch").fill("ain");
  await expect(page.locator("#hhNumber")).toHaveCount(0);
  await expect(card(page, "h7")).toBeVisible();
});

// Admin UI review 2026-11-25
test("G3: counts say 1 home / 1 member, and 2 homes / 2 members", async ({ page }) => {
  await openHouseholds(page);
  await expect(page.locator(".help", { hasText: "2 homes · 1 pinned · 2 members" })).toBeVisible();
  await expect(page.locator(".help", { hasText: "1 home · 1 pinned · 1 member" })).toBeVisible();   // Seef Al Jubail: Apt 304
  await expect(page.locator(".help", { hasText: /\b1 homes\b|\b1 members\b/ })).toHaveCount(0);
});

test("G1: a member is a plain row in the home card (no card of its own), Remove at the row's end", async ({ page }) => {
  await openHouseholds(page);
  const row = card(page, "h7").locator(".adminlist li").first();
  await expect(row).toBeVisible();
  const st = await row.evaluate((li) => { const s = getComputedStyle(li); return { border: s.borderTopWidth, dir: s.flexDirection }; });
  expect(st).toEqual({ border: "0px", dir: "row" });
  // Remove sits at the row's end edge, level with the name (not centred under it)
  await expect.poll(async () => {
    const r = await row.boundingBox(), b = await row.locator('[data-hh="remove"]').boundingBox();
    return Math.round(r.x + r.width - (b.x + b.width)) <= 1 && b.y < r.y + r.height / 2;
  }).toBe(true);
  // the home card itself is still a card
  expect(await card(page, "h7").evaluate((li) => getComputedStyle(li).borderTopWidth)).toBe("1px");
});

test("G4: 12px between the join-request cards and the search box", async ({ page }) => {
  await openHouseholds(page);
  await expect.poll(async () => {
    const reqs = await page.locator("[data-invite]").last().boundingBox(), s = await page.locator("#hhSearch").boundingBox();
    return Math.round(s.y - (reqs.y + reqs.height));
  }).toBeGreaterThanOrEqual(12);
});

test("nobody waiting: 12px between Admin Log and the search box, also on a small phone and in Arabic", async ({ page }) => {
  await openHouseholds(page, { pending: [] });
  const gap = () => page.evaluate(() => Math.round(document.querySelector("#view .jcsearch").getBoundingClientRect().top - document.getElementById("logOpen").getBoundingClientRect().bottom));
  const size = page.viewportSize();
  for (const lang of ["en", "ar"]) {
    if (lang === "ar") await page.locator("#langBtn").click();
    for (const width of [size.width, 320]) {
      await page.setViewportSize({ width, height: size.height });
      await expect.poll(gap, { message: `${lang}, ${width}px` }).toBe(12);
    }
  }
});

// ---------- SN-2 (contract docs/plans/SN-2b-contract.md rows 5, 5b) ----------
// The live SN-2a shape: named + email_masked per member and pending request.
const snHomes = () => [
  { id: "h7", village: "ain-al-maha", type: "villa", building: null, number: "7", lat: 24.53, lng: 54.43,
    pin_set_at: "2026-11-03T10:00:00Z", flags: {}, created_at: "2026-11-03T09:00:00Z",
    members: [
      { user_id: "u-secret-alice", name: "Alice", named: true, email_masked: "a•••@example.com", joined_at: "2026-11-03T09:00:00Z", via: "claim" },
      { user_id: "u-secret-bob", name: "b•••@example.com", named: false, email_masked: "b•••@example.com", joined_at: "2026-11-04T09:00:00Z", via: "invite" },
    ] },
];
const snPending = [{ invite_id: "inv-1", home_id: "h7", requester: "Dana", email_masked: "d•••@example.org", created_at: "2026-11-05T12:00:00Z" }];

test("SN-2 masked email beside the name: members and pending requests; an unnamed member shows it once", async ({ page }) => {
  await openHouseholds(page, { homes: snHomes(), pending: snPending });
  const alice = card(page, "h7").locator(".adminlist li").nth(0);
  const bob = card(page, "h7").locator(".adminlist li").nth(1);
  await expect(alice.locator("span[dir=auto]").first()).toHaveText("Alice");
  await expect(alice.locator(".hhEmail")).toHaveText("a•••@example.com");
  await expect(bob.locator(".hhEmail")).toHaveCount(0);
  expect((await bob.innerText()).split("b•••@example.com").length - 1).toBe(1);       // shown once, as the name
  const req = page.locator("[data-invite]");
  await expect(req.locator("b")).toHaveText("Dana");
  await expect(req.locator(".hhEmail")).toHaveText("d•••@example.org");
  expect(await page.content()).not.toContain("u-secret");
  await alice.evaluate((e) => e.scrollIntoView({ block: "center" }));   // clear of the fixed tab bar
  await expect(alice.locator('[data-hh="clearname"]')).toBeInViewport();
});

test("SN-2 clear name: only for named members, asks first, then the row shows the masked email", async ({ page }) => {
  const { calls } = await openHouseholds(page, { homes: snHomes(), pending: [] });
  const alice = card(page, "h7").locator(".adminlist li").nth(0);
  const bob = card(page, "h7").locator(".adminlist li").nth(1);
  await expect(alice.locator('[data-hh="clearname"]')).toHaveText("Clear Name");
  await expect(bob.locator('[data-hh="clearname"]')).toHaveCount(0);
  await expect(alice.locator('[data-hh="remove"]')).toBeVisible();          // beside Remove
  let asked = null;
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });       // Cancel: nothing sent
  await alice.locator('[data-hh="clearname"]').click();
  expect(asked).toBe("Clear Alice's name? They'll be asked for a name on their next visit.");
  expect(writes(calls, "jc_admin_member_name_clear")).toEqual([]);
  page.once("dialog", (d) => d.accept());
  await alice.locator('[data-hh="clearname"]').click();
  await expect(page.locator("#msg")).toHaveText("Name cleared.");
  expect(writes(calls, "jc_admin_member_name_clear")).toEqual([{ p_user: "u-secret-alice" }]);
  const after = card(page, "h7").locator(".adminlist li").nth(0);
  await expect(after.locator("span[dir=auto]").first()).toHaveText("a•••@example.com");
  await expect(after.locator('[data-hh="clearname"]')).toHaveCount(0);
});

test("SN-2 Arabic: Clear Name beside Remove, masked email LTR inside the RTL row", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const hb = hhBackend({ homes: snHomes(), pending: [] });
  const ab = adminBackend({ scopes: ["community"], rpc: hb.rpc });
  await stubBackend(page, { rpc: ab.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#hhOpen").click();
  const alice = card(page, "h7").locator(".adminlist li").nth(0);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(alice.locator('[data-hh="clearname"]')).toHaveText("مسح الاسم");
  await expect(alice.locator(".hhEmail")).toHaveAttribute("dir", "ltr");
  await alice.evaluate((e) => e.scrollIntoView({ block: "center" }));
});

// HLF row 8: the search × (tests/e2e/specs/hlf-x.js)
test("HLF: search × on hhSearch (Organizer Tools, households)", async ({ page }) => {
  const { searchX } = require("./hlf-x");
  await openHouseholds(page);
  await expect(page.locator("[data-home]").first()).toBeVisible();
  await searchX(page, "hhSearch", "carol", page.locator("[data-home]"));
  await page.locator("#langBtn").click();                                    // row 8: the Arabic label too
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await searchX(page, "hhSearch", "carol", page.locator("[data-home]"), "مسح البحث");
});
