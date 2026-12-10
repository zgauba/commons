// AG-1b — "You're now one of the Pets admins.": a role given by email is said once, on the Commons home, with Got It
// and Step Down (contract docs/plans/AG-1b-contract.md rows 4–5). Server: AG-1a new_roles / jc_admin_roles_seen /
// jc_admin_step_down, all answering jc_me_get.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER, CONFIG } = require("./stub");
const { signIn } = require("./backends");

const EVENTS_ON = { events: { enabled: true }, bookings: { enabled: false }, pets: { enabled: true } };
const START_EVENTS = { shell: { v: 1, tabs: ["events", "commons"], start: "events", known: ["commons", "events"] } };
function roleBackend(opts = {}) {
  const st = { me: Object.assign({}, MEMBER, { admin_scopes: opts.scopes || [], new_roles: opts.newRoles || [] }) };
  if (opts.prefs) st.me.account = Object.assign({}, st.me.account, { prefs: opts.prefs });
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: EVENTS_ON })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_pets_alerts: () => ok({ missing: [], seen_out: [] }),
    jc_events_list: () => ok([]),
    jc_admin_roles_seen: (a) => {
      st.me = Object.assign({}, st.me, { new_roles: st.me.new_roles.filter((s) => a.p_scopes.indexOf(s) < 0) });
      return ok(st.me);
    },
    jc_admin_step_down: (a) => {
      if (opts.stepErr) return raise(opts.stepErr);
      st.me = Object.assign({}, st.me, { new_roles: st.me.new_roles.filter((s) => s !== a.p_scope),
                                         admin_scopes: st.me.admin_scopes.filter((s) => s !== a.p_scope) });
      return ok(st.me);
    },
  };
  return { st, rpc };
}
const notes = (page) => page.locator("#roleNotes .rolenote");

test("a role given by email: one notice per role; Got It acknowledges that role only, for good", async ({ page }) => {
  const b = roleBackend({ scopes: ["pets", "events"], newRoles: ["events", "pets"] });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect(notes(page)).toHaveCount(2);
  await expect(page.locator('[data-role="pets"] .rnmsg')).toHaveText("You're now one of the Pets admins.");
  await expect(page.locator('[data-role="events"] .rnmsg')).toHaveText("You're now one of the Event organizers.");
  await expect(page.locator('[data-role="pets"] button')).toHaveText(["Got It", "Step Down"]);
  await page.locator('[data-rnok="pets"]').click();
  await expect(notes(page)).toHaveCount(1);
  expect(calls.filter((c) => c.name === "jc_admin_roles_seen").map((c) => c.args)).toEqual([{ p_scopes: ["pets"] }]);
  await page.reload();
  await expect(page.locator("#hub")).toBeVisible();
  await expect(notes(page)).toHaveCount(1);                                   // pets never comes back
  await expect(page.locator('[data-role="events"]')).toBeVisible();
});

test("Step Down asks first, then removes the role and its notice", async ({ page }) => {
  const b = roleBackend({ scopes: ["pets"], newRoles: ["pets"] });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  let asked = null;
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });
  await page.locator('[data-rnleave="pets"]').click();
  await expect.poll(() => asked).toBe("Step down from Pets admins?");
  expect(calls.filter((c) => c.name === "jc_admin_step_down")).toHaveLength(0);   // No → nothing happens
  await expect(notes(page)).toHaveCount(1);
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-rnleave="pets"]').click();
  await expect(notes(page)).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_admin_step_down").map((c) => c.args)).toEqual([{ p_scope: "pets" }]);
  expect(b.st.me.admin_scopes).toEqual([]);
});

for (const [code, want] of [
  ["LAST_ADMIN", "You're the last community admin. Add another one first."],
  ["NETWORK_X", null],
]) {
  test(`a refused Step Down (${code}) keeps the notice and says why; the role is kept`, async ({ page }) => {
    const b = roleBackend({ scopes: ["community"], newRoles: ["community"], stepErr: code });
    await stubBackend(page, { rpc: b.rpc });
    await signIn(page);
    page.on("dialog", (d) => d.accept());
    await page.locator('[data-rnleave="community"]').click();
    const err = page.locator('[data-role="community"] .rnerr');
    if (want) await expect(err).toHaveText(want);
    else await expect(err).not.toBeEmpty();
    await expect(notes(page)).toHaveCount(1);
    await expect(page.locator('[data-rnok="community"]')).toBeEnabled();
    expect(b.st.me.admin_scopes).toEqual(["community"]);
  });
}

test("in Arabic: the notice names the role in Arabic", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const b = roleBackend({ scopes: ["pets"], newRoles: ["pets"] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect(page.locator('[data-role="pets"] .rnmsg')).toHaveText("أصبحت الآن ضمن: مشرفو الحيوانات الأليفة.");
  await expect(page.locator('[data-role="pets"] button')).toHaveText(["حسناً", "التنحي"]);
});

test("a new role skips the start page on that visit; with none, the start page opens as before", async ({ context, page }) => {
  const b = roleBackend({ scopes: ["pets"], newRoles: ["pets"], prefs: START_EVENTS });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  const p1 = await context.newPage();
  await stubBackend(p1, { rpc: b.rpc });
  await p1.goto("./");
  await expect(p1.locator("#hub")).toBeVisible();
  await expect(p1).toHaveURL(/\/commons\/$/);
  await expect(p1.locator('[data-role="pets"]')).toBeVisible();
  await p1.locator('[data-rnok="pets"]').click();
  await expect(p1.locator("#roleNotes .rolenote")).toHaveCount(0);
  const p2 = await context.newPage();
  await stubBackend(p2, { rpc: b.rpc });
  await p2.goto("./");
  await expect(p2).toHaveURL(/\/commons\/events\/$/);                     // no new roles: the start page again
});

test("a member with no new roles sees no notice", async ({ page }) => {
  const b = roleBackend({ scopes: ["pets"] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect(page.locator("#cards .card").first()).toBeVisible();
  await expect(notes(page)).toHaveCount(0);
  await expect(page.locator("#roleNotes")).toBeHidden();
});

test("an answer without a role list drops only the notice tapped, never the others", async ({ page }) => {
  const b = roleBackend({ scopes: ["pets", "events"], newRoles: ["events", "pets"] });
  b.rpc.jc_admin_roles_seen = () => ok({});
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.locator('[data-rnok="pets"]').click();
  await expect(notes(page)).toHaveCount(1);
  await expect(page.locator('[data-role="events"]')).toBeVisible();
});

test("a refusal is reworded when the language changes", async ({ page }) => {
  const b = roleBackend({ scopes: ["community"], newRoles: ["community"], stepErr: "LAST_ADMIN" });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  page.on("dialog", (d) => d.accept());
  await page.locator('[data-rnleave="community"]').click();
  await expect(page.locator('[data-role="community"] .rnerr')).toHaveText("You're the last community admin. Add another one first.");
  await page.locator("#langBtn").click();
  await expect(page.locator('[data-role="community"] .rnerr')).toHaveText("أنت آخر مشرف للمجتمع. أضف مشرفاً آخر أولاً.");
});
