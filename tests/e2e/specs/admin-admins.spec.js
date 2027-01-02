// R4b-1a — Admins at every level (server R4a-2 / R4a-3): the Admins screen (named people, Invited / Code / idle
// chips, one-time invite links, Remove, LAST_ADMIN), the invite landing (#admininvite=… fragment, dropped from the
// URL, kept per tab across sign-in), and a courts-only admin getting in. Plan: docs/plans/R4b-1-admins-courts.md.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise } = require("./stub");
const { adminBackend, signIn } = require("./backends");

const TOKEN = "INVITEtoken_abcdefghij12";
const lastCall = (calls, name) => calls.filter((c) => c.name === name).pop();
const OMAR = { user_id: "u-7", name: "Omar", village: "ain-al-maha", type: "villa", building: null, number: "7",
               granted_at: "2026-11-01T10:00:00Z", last_used_at: "2026-11-07T10:00:00Z", via: ["invite"], idle: false };
const ME = { user_id: "u-me", name: "a***@example.com", village: "ain-al-maha", type: "villa", building: null, number: "12",
             granted_at: "2026-11-02T10:00:00Z", last_used_at: "2026-11-08T10:00:00Z", via: ["code"], idle: false };
const SARA = { user_id: "u-9", name: "Sara", village: "ain-al-maha", type: "villa", building: null, number: "9",
               granted_at: "2026-06-01T10:00:00Z", last_used_at: "2026-07-01T10:00:00Z", via: ["code", "invite"], idle: true };

// adminBackend + the R4a-3 admin RPCs, shaped like jc_admins_payload. Who holds what lives in st.lists.
function backend(opts = {}) {
  const ab = adminBackend({ scopes: opts.scopes || ["community"] });
  const st = ab.st;
  st.lists = Object.assign({ community: [ME], events: [OMAR], bookings: [], pets: [], cats: [], cats_vol: [], marketplace: [] }, opts.lists || {});
  st.mlinks = { community: [], events: [], bookings: [], pets: [], cats: [], cats_vol: [], marketplace: [] };   // CC-1: the Cats lists are always read
  st.acceptable = opts.acceptable || {};          // token → scope
  let n = 0;
  const community = () => st.scopes.includes("community");
  const payload = (s) => ok({ scope: s, admins: st.lists[s], links: st.mlinks[s].map((l) => ({ id: l.id, created_at: "2026-11-08T09:00:00Z", expires_at: l.expires_at })) });
  const rpc = Object.assign({}, ab.rpc, {
    jc_module_admins_list: (a) => (opts.listFails && opts.listFails(a) ? raise("NETWORK_X")
      : community() ? payload(a.p_scope) : raise("NOT_ADMIN")),
    jc_module_admin_link_create: (a) => {
      if (!community()) return raise("NOT_ADMIN");
      if (opts.tooMany) return raise("TOO_MANY_LINKS");
      n += 1;
      const l = { id: "link-" + n, expires_at: a.p_scope === "community" ? "2026-11-09T10:00:00Z" : "2026-11-11T10:00:00Z" };
      st.mlinks[a.p_scope].push(l);
      return ok({ token: "TOKEN_" + a.p_scope + "_" + n + "abcdefghijklm", scope: a.p_scope, expires_at: l.expires_at });
    },
    jc_module_admin_revoke: (a) => {
      if (!community()) return raise("NOT_ADMIN");
      const s = a.p_scope;
      if (a.p_user) {
        if (opts.gone) return raise("NOT_FOUND");
        if (!st.lists[s].some((x) => x.user_id === a.p_user)) return raise("NOT_FOUND");
        if (s === "community" && st.lists.community.length === 1) return raise("LAST_ADMIN");
        st.lists[s] = st.lists[s].filter((x) => x.user_id !== a.p_user);
        if (s === "community" && a.p_user === "u-me") st.scopes = st.scopes.filter((x) => x !== "community");
      } else {
        const before = st.mlinks[s].length;
        st.mlinks[s] = st.mlinks[s].filter((l) => l.id !== a.p_link);
        if (st.mlinks[s].length === before) return raise("NOT_FOUND");
      }
      return payload(s);
    },
    jc_module_admin_accept: (a) => {
      const s = st.acceptable[a.p_token];
      if (!s) return raise("BAD_LINK");
      if (st.scopes.includes(s)) return raise("ALREADY_ADMIN");
      delete st.acceptable[a.p_token];
      st.scopes = st.scopes.concat([s]);
      return ok({ scope: s });
    },
  });
  return { st, rpc };
}

async function openAdmins(page) {
  await page.goto("admin/?tab=community");
  await page.locator("#adOpen").click();
  await expect(page.locator("h1")).toHaveText("Admins");
  // the heading is drawn with "One moment…" before the lists arrive: wait for them, or a test that changes the
  // backend next races the reads still in flight (the flake on PR #3)
  await expect(page.locator("#view")).not.toContainText("One moment");
}

test("community admin: Admins lists every level with chips (Pets too, R5d-1); two-admin warning", async ({ page }) => {
  const b = backend({ lists: { bookings: [SARA] } });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await expect(page.locator("h2.group")).toHaveText(["Community admins", "Event organizers", "Bookings admins", "Pets admins"]);
  expect(calls.filter((c) => c.name === "jc_module_admins_list").map((c) => c.args.p_scope).sort())
    .toEqual(["bookings", "cats", "cats_vol", "community", "events", "marketplace", "pets"]);
  const community = page.locator('[data-scope="community"]');
  await expect(community.locator('[data-admin="u-me"] .chip')).toHaveText(["Code"]);
  await expect(page.locator('[data-scope="events"] [data-admin="u-7"]')).toContainText("Villa 7");
  await expect(page.locator('[data-scope="events"] [data-admin="u-7"] .chip')).toHaveText(["Invited"]);
  await expect(page.locator('[data-scope="bookings"] [data-admin="u-9"] .chip')).toHaveText(["Invited", "Code", "Unused 90+ days"]);
  await expect(page.locator("#adWarn")).toContainText("Fewer than two community admins are added by name");
});

test("two community admins added by invite: no warning", async ({ page }) => {
  const b = backend({ lists: { community: [Object.assign({}, ME, { via: ["invite"] }), Object.assign({}, OMAR, { user_id: "u-8" })] } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await expect(page.locator('[data-scope="community"] .adminlist li')).toHaveCount(2);
  await expect(page.locator("#adWarn")).toHaveCount(0);
});

test("one invited community admin (plus a code holder) still warns", async ({ page }) => {
  const b = backend({ lists: { community: [ME, Object.assign({}, OMAR, { user_id: "u-8" })] } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await expect(page.locator('[data-scope="community"] .adminlist li')).toHaveCount(2);
  await expect(page.locator("#adWarn")).toBeVisible();
});

test("community invite link: fragment URL, shown once, says 24 h + full control; survives a language switch", async ({ page, baseURL }) => {
  const b = backend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await page.locator('[data-admake="community"]').click();
  await expect(page.locator('[data-adurl="community"]')).toHaveText(baseURL + "admin/#admininvite=TOKEN_community_1abcdefghijklm");
  expect(lastCall(calls, "jc_module_admin_link_create").args).toEqual({ p_scope: "community" });
  const box = page.locator('[data-scope="community"] .codebox');
  await expect(box).toContainText("24 hours");
  await expect(box).toContainText("full control of the community");
  await expect(page.locator('[data-scope="community"] .adminlist li')).toHaveCount(2);   // + the unused link
  await page.locator("#langBtn").click();
  await expect(page.locator('[data-adurl="community"]')).toContainText("#admininvite=TOKEN_community_1");
  await page.locator("#langBtn").click();
  await page.locator("#jcBackBtn").click();                                   // leaving drops it: it is never shown again
  await page.locator("#adOpen").click();
  await expect(page.locator('[data-scope="community"] .adminlist li')).toHaveCount(2);
  await expect(page.locator("[data-adurl]")).toHaveCount(0);
});

test("an events link says 3 days; shown even when the list refresh fails", async ({ page }) => {
  let made = false;
  const b = backend({ listFails: (a) => made && a.p_scope === "events" });
  const rpc = Object.assign({}, b.rpc, { jc_module_admin_link_create: (a, c) => { made = true; return b.rpc.jc_module_admin_link_create(a, c); } });
  await stubBackend(page, { rpc });
  await signIn(page);
  await openAdmins(page);
  await page.locator('[data-admake="events"]').click();
  await expect(page.locator('[data-adurl="events"]')).toContainText("#admininvite=TOKEN_events_1");
  await expect(page.locator('[data-scope="events"] .codebox')).toContainText("for 3 days");
});

test("remove asks first (names the role), cancels a link, explains LAST_ADMIN and too many links", async ({ page }) => {
  const b = backend(), revoke = b.rpc.jc_module_admin_revoke;
  let runs = false;                                                         // RMV: the person who runs Commons
  b.rpc.jc_module_admin_revoke = (a) => (runs ? raise("RUNS_COMMONS") : revoke(a));
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  let asked = "";
  page.once("dialog", (d) => { asked = d.message(); d.accept(); });
  await page.locator('[data-adrm="events"][data-user="u-7"]').click();
  await expect(page.locator("#msg")).toHaveText("Removed.");
  expect(asked).toBe("Remove Omar from Event organizers?");
  expect(lastCall(calls, "jc_module_admin_revoke").args).toEqual({ p_scope: "events", p_user: "u-7", p_link: null });
  await expect(page.locator('[data-scope="events"] #adNone_events')).toContainText("Admins for this section show up here.");

  page.once("dialog", (d) => { asked = d.message(); d.accept(); });
  await page.locator('[data-adrm="community"][data-user="u-me"]').click();
  await expect(page.locator("#msg")).toHaveText("That's the last community admin. Invite another one first, then remove this one.");
  expect(asked).toContain("Any invite links they made are cancelled too.");
  await expect(page.locator('[data-scope="community"] [data-admin="u-me"]')).toHaveCount(1);

  runs = true;
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-adrm="community"][data-user="u-me"]').click();
  await expect(page.locator("#msg")).toHaveText("This person runs Commons. Another admin can't remove them or take away their roles.");
  await expect(page.locator('[data-scope="community"] [data-admin="u-me"]')).toHaveCount(1);
  runs = false;

  await page.locator('[data-admake="bookings"]').click();
  await page.locator('[data-adcancel="bookings"]').click();
  await expect(page.locator('[data-scope="bookings"] #adNone_bookings')).toContainText("Admins for this section show up here.");   // UI first: the call has landed
  expect(lastCall(calls, "jc_module_admin_revoke").args).toEqual({ p_scope: "bookings", p_user: null, p_link: "link-1" });
});

test("too many unused links: says so for this role (not 'for this event')", async ({ page }) => {
  const b = backend({ tooMany: true });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await page.locator('[data-admake="community"]').click();
  await expect(page.locator("#msg")).toHaveText("Too many unused links for this role. Cancel one first.");
});

test("someone else changed it: NOT_FOUND re-reads the lists and says so", async ({ page }) => {
  const b = backend({ gone: true });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  const before = calls.filter((c) => c.name === "jc_module_admins_list").length;
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-adrm="events"][data-user="u-7"]').click();
  await expect(page.locator("#msg")).toHaveText("That changed in the meantime. The list below is up to date.");
  expect(calls.filter((c) => c.name === "jc_module_admins_list").length).toBe(before + 7);   // 4 levels + the 2 Cats lists (CC-1) + Marketplace (AG-1)
});

test("removing yourself while another community admin remains: re-reads who you are and leaves the Admins screen", async ({ page }) => {
  const b = backend({ lists: { community: [ME, Object.assign({}, OMAR, { user_id: "u-8" })] } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-adrm="community"][data-user="u-me"]').click();
  await expect(page.locator("#msg")).toHaveText("You're no longer a community admin.");
  await expect(page.locator("#code")).toBeVisible();                        // no admin right left → the code box
});

test("invite link: token dropped from the URL, asks first (names no level), accepts once and names it; a courts admin gets in", async ({ page }) => {
  const b = backend({ scopes: [], acceptable: { [TOKEN]: "bookings" } });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/#admininvite=" + TOKEN);
  await expect(page.locator("h1")).toHaveText("Help Run Your Community");
  await expect(page.locator(".acclist")).toContainText("You'll see it named as soon as you accept");
  await expect(page.locator(".acclist")).not.toContainText("Bookings");
  await expect(page.locator(".acclist li")).toHaveCount(3);
  expect(new URL(page.url()).hash).toBe("");
  expect(calls.some((c) => c.name === "jc_module_admin_accept")).toBe(false);
  await page.locator("#invYes").click();
  await expect(page.locator("#msg")).toHaveText("Done. You've joined the Bookings admins.");
  expect(calls.filter((c) => c.name === "jc_module_admin_accept").map((c) => c.args)).toEqual([{ p_token: TOKEN }]);
  await expect(page.locator(".sub")).toContainText("Bookings");
  await expect(page.locator("#code")).toHaveCount(0);                       // not sent to the lock
  await expect(page.locator("#newEv")).toHaveCount(0);
  await expect(page.locator("#adOpen")).toHaveCount(0);                     // invites are for community admins
  await page.reload();
  await expect(page.locator("h1")).not.toHaveText("Help Run Your Community");   // the invite is forgotten
});

test("invite link used / expired: explained, no second Accept, forgotten; Arabic keeps the question", async ({ page }) => {
  const b = backend({ scopes: [] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/#admininvite=" + TOKEN);
  await page.locator("#langBtn").click();
  await expect(page.locator("h1")).toHaveText("ساعد في إدارة مجتمعك");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("#langBtn").click();
  await page.locator("#invYes").click();
  await expect(page.locator("#msg")).toHaveText("This link has been used, has expired, or was cancelled — ask for a new one.");
  await expect(page.locator("#invYes")).toHaveCount(0);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();                        // no invite question again
});

test("invite while signed out: the token never reaches the sign-in URL; back to the question after signing in", async ({ page }) => {
  const b = backend({ scopes: [], acceptable: { [TOKEN]: "events" } });
  await stubBackend(page, { rpc: b.rpc });
  await page.goto("admin/#admininvite=" + TOKEN);
  await expect(page).toHaveURL(/\/commons\/account\/\?next=/);
  expect(page.url()).not.toContain(TOKEN);
  expect(new URL(page.url()).searchParams.get("next")).toBe("../admin/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/admin\/$/);
  await expect(page.locator("#invYes")).toBeVisible();
  await page.locator("#invYes").click();
  await expect(page.locator("#msg")).toHaveText("Done. You've joined the Event organizers.");
});

test("a malformed invite fragment (incl. a role hint) is dropped and ignored", async ({ page }) => {
  const b = backend({ scopes: [] });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/#admininvite=" + TOKEN + "&role=community");   // the old role hint: not a valid link
  await expect(page.locator("#code")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(calls.some((c) => c.name === "jc_module_admin_accept")).toBe(false);
});

test("changing a code says who loses access and that invited admins keep theirs", async ({ page }) => {
  const b = backend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#codesOpen").click();
  let asked = "";
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });
  await page.locator('[data-rotate="community"]').click();
  await expect.poll(() => asked).toContain("everyone else who unlocked with it loses access. Admins added by email or invite keep theirs.");
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });
  await page.locator('[data-rotate="join"]').click();                     // the join code unlocks nothing: nobody loses access
  await expect.poll(() => asked).toBe("Change the join code? The old one stops working now. Everyone who already joined stays.");
});

// axe on the two new screens, EN + AR (serious / critical only, as a11y.spec.js)
const AxeBuilder = require("./axe").AxeBuilder;
async function axeClean(page) {
  await page.waitForLoadState("networkidle");
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}
for (const lang of ["en", "ar"]) {
  test(`axe ${lang}: Admins (with a new link) and the invite question`, async ({ page }) => {
    const b = backend({ lists: { bookings: [SARA] } });
    await stubBackend(page, { rpc: b.rpc });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await signIn(page);
    await page.goto("admin/?tab=community");
    await page.locator("#adOpen").click();
    await page.locator('[data-admake="community"]').click();
    await expect(page.locator('[data-adurl="community"]')).toBeVisible();
    expect(await axeClean(page)).toEqual([]);
    await page.goto("admin/#admininvite=" + TOKEN);
    await expect(page.locator("#invYes")).toBeVisible();
    expect(await axeClean(page)).toEqual([]);
  });
}

// ── review fixes (docs/qa/R4b-1a-review-2026-11-08.md) ──
test("code review M1: a shown link survives another level's Make and Remove; leaving drops both", async ({ page }) => {
  const b = backend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await page.locator('[data-admake="community"]').click();
  await expect(page.locator('[data-adurl="community"]')).toBeVisible();
  await page.locator('[data-admake="bookings"]').click();
  await expect(page.locator('[data-adurl="bookings"]')).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-adrm="events"][data-user="u-7"]').click();
  await expect(page.locator("#msg")).toHaveText("Removed.");
  await expect(page.locator('[data-adurl="community"]')).toContainText("TOKEN_community_1");
  await expect(page.locator('[data-adurl="bookings"]')).toContainText("TOKEN_bookings_2");
  await page.locator("#jcBackBtn").click();
  await page.locator("#adOpen").click();
  await expect(page.locator('[data-scope="bookings"] .adminlist li')).toHaveCount(1);
  await expect(page.locator("[data-adurl]")).toHaveCount(0);
});

test("a double tap on Make makes one link", async ({ page }) => {
  const b = backend();
  let release;
  const gate = new Promise((r) => { release = r; });
  const rpc = Object.assign({}, b.rpc, { jc_module_admin_link_create: async (a, c) => { await gate; return b.rpc.jc_module_admin_link_create(a, c); } });
  const { calls } = await stubBackend(page, { rpc });
  await signIn(page);
  await openAdmins(page);
  await page.locator('[data-admake="events"]').dblclick();
  await page.locator('[data-admake="community"]').click({ force: true });   // another level while one is in flight
  release();
  await expect(page.locator('[data-adurl="events"]')).toBeVisible();
  expect(calls.filter((c) => c.name === "jc_module_admin_link_create").length).toBe(1);
});

test("code review L1: lists that can't be read say so, with Try Again", async ({ page }) => {
  let fails = true;
  const b = backend({ listFails: () => fails });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#adOpen").click();
  await expect(page.locator("#adRetry")).toBeVisible();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again in a moment.");
  await expect(page.locator("#view")).not.toContainText("One moment");
  fails = false;
  await page.locator("#adRetry").click();
  await expect(page.locator("h2.group")).toHaveCount(4);
});

test("NOT_ADMIN while on Admins goes back through the re-check (no stale screen)", async ({ page }) => {
  const b = backend();
  // one level's list answers late (as on a slow network): the grant must end only after the screen has loaded
  const list = b.rpc.jc_module_admins_list;
  b.rpc.jc_module_admins_list = (a) => (a.p_scope === "cats_vol"
    ? new Promise((resolve) => setTimeout(() => resolve(list(a)), 300)) : list(a));
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  b.st.scopes = [];                                                       // the grant ended elsewhere
  await page.locator('[data-admake="events"]').click();
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator("#msg")).toContainText(/./);
});

test("removing another community admin stays on Admins and re-reads every level", async ({ page }) => {
  const b = backend({ lists: { community: [ME, Object.assign({}, OMAR, { user_id: "u-8" })] } });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  const before = calls.filter((c) => c.name === "jc_module_admins_list").length;
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-adrm="community"][data-user="u-8"]').click();
  await expect(page.locator("#msg")).toHaveText("Removed.");
  await expect(page.locator("h1")).toHaveText("Admins");
  expect(calls.filter((c) => c.name === "jc_module_admins_list").length).toBe(before + 7);   // 4 levels + the 2 Cats lists (CC-1) + Marketplace (AG-1)
});

test("R5d-1: accepting a Pets admin invite lands on Organizer Tools → Pets (it has screens now)", async ({ page }) => {
  const b = backend({ scopes: [], acceptable: { [TOKEN]: "pets" } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/#admininvite=" + TOKEN);
  await page.locator("#invYes").click();
  await expect(page.locator("#msg")).toHaveText("Done. You've joined the Pets admins.");
  await expect(page.locator('[role="tab"]')).toHaveText(["Pets", "Community"]);
  await expect(page.locator("#atab-pets")).toHaveAttribute("aria-selected", "true");
});

test("code review L2: No Thanks is off while the answer is on its way", async ({ page }) => {
  const b = backend({ scopes: [], acceptable: { [TOKEN]: "events" } });
  let release;
  const gate = new Promise((r) => { release = r; });
  const rpc = Object.assign({}, b.rpc, { jc_module_admin_accept: async (a, c) => { await gate; return b.rpc.jc_module_admin_accept(a, c); } });
  await stubBackend(page, { rpc });
  await signIn(page);
  await page.goto("admin/#admininvite=" + TOKEN);
  await page.locator("#invYes").click();
  await expect(page.locator("#invNo")).toBeDisabled();
  release();
  await expect(page.locator("#msg")).toHaveText("Done. You've joined the Event organizers.");
});

test("security L3: a kept invite older than an hour is forgotten; signing out forgets it too", async ({ page }) => {
  const b = backend({ scopes: [], acceptable: { [TOKEN]: "events" } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.evaluate((t) => sessionStorage.setItem("jc_admin_invite", JSON.stringify({ token: t, at: Date.now() - 3601e3 })), TOKEN);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("jc_admin_invite"))).toBeNull();
  await page.evaluate((t) => sessionStorage.setItem("jc_admin_invite", JSON.stringify({ token: t, at: Date.now() })), TOKEN);
  await page.goto("account/");
  await page.locator("#signOut").click();
  await expect(page.locator("#email")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("jc_admin_invite"))).toBeNull();
});

// Zee 2026-11-17: a Done button beside Copy / Share closes the shown link so another can be made. The link can't be
// shown again, so Done asks first only if it was never copied or shared; the link itself stays pending in the list.
test("Done closes an admin link: no question once copied, asks first if not; the pending link stays listed", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { configurable: true,
    value: { writeText: () => Promise.resolve() } }); });
  const b = backend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  const box = page.locator('[data-scope="community"]');
  await page.locator('[data-admake="community"]').click();
  await expect(box.locator('[data-addone="community"]')).toHaveText("Done");
  if (process.env.SHOT_DIR) {
    await page.evaluate(() => window.scrollBy(0, 200));
    await page.screenshot({ path: process.env.SHOT_DIR + "/admins-link-done.png" });
  }
  // not copied: asks; dismissing keeps the link on screen
  let asked = null;
  page.once("dialog", (d) => { asked = d.message(); d.dismiss(); });
  await box.locator('[data-addone="community"]').click();
  expect(asked).toContain("can't be shown again");
  await expect(box.locator('[data-adurl="community"]')).toBeVisible();
  // accepted: closed, the Make button is back, the unused link is still listed (cancel it there)
  page.once("dialog", (d) => d.accept());
  await box.locator('[data-addone="community"]').click();
  await expect(box.locator("[data-adurl]")).toHaveCount(0);
  await expect(box.locator('[data-admake="community"]')).toBeVisible();
  await expect(box.locator(".adminlist li")).toHaveCount(2);
  // a second link: copied first, so Done closes without asking
  await page.locator('[data-admake="community"]').click();
  await box.locator('[data-adcopy="community"]').click();
  await expect(box.locator('[data-adcopy="community"]')).toHaveText("Copied");
  let asks = 0;
  const count = (d) => { asks++; d.dismiss(); };
  page.on("dialog", count);
  await box.locator('[data-addone="community"]').click();
  page.off("dialog", count);
  expect(asks, "Done asked after the link was copied").toBe(0);
  await expect(box.locator("[data-adurl]")).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_module_admin_link_create").length).toBe(2);
});

test("Done on one link keeps another scope's open link; cancelling Share counts as not sent", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { configurable: true,
      value: () => Promise.reject(new DOMException("cancelled", "AbortError")) });
  });
  const b = backend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await page.locator('[data-admake="community"]').click();
  await page.locator('[data-admake="events"]').click();
  await expect(page.locator("[data-adurl]")).toHaveCount(2);
  await page.locator('[data-adshare="events"]').click();                  // the share sheet was cancelled
  let asked = 0;
  page.once("dialog", (d) => { asked++; d.accept(); });
  await page.locator('[data-addone="events"]').click();
  expect(asked, "a cancelled Share is not 'sent': Done still asks").toBe(1);
  await expect(page.locator('[data-adurl="events"]')).toHaveCount(0);
  await expect(page.locator('[data-adurl="community"]')).toBeVisible();     // the other scope's link stays
});

// ---------- AG-1b: Add an Admin (find by email, tick roles, Give Access) ----------
const RANA = { user_id: "u-21", name: "Rana", named: true, email_masked: "r•••@example.com",
               village: "ain-al-maha", type: "villa", building: null, number: "21", roles: ["events"] };
const ROLE_ORDER = ["community", "events", "bookings", "pets", "marketplace", "cats", "cats_vol"];
// the find / give RPCs over backend(): who is found and what each answer is
function addBackend(opts = {}) {
  const b = backend(opts);
  const st = b.st;
  st.found = opts.found === undefined ? RANA : opts.found;
  b.rpc.jc_admin_member_find = (a) => {
    if (opts.findErr) return opts.findErr === "NOT_FOUND" ? ok({ error: "NOT_FOUND" }) : raise(opts.findErr);
    return a.p_email.trim().toLowerCase() === "rana@example.com" && st.found ? ok(st.found) : ok({ error: "NOT_FOUND" });
  };
  b.rpc.jc_admin_roles_give = (a) => {
    if (opts.giveErr) return raise(opts.giveErr);
    a.p_scopes.forEach((s) => { st.lists[s] = st.lists[s].concat([Object.assign({}, st.found, { via: ["invite"], idle: false })]); });
    return ok({ added: a.p_scopes.slice().sort() });
  };
  return b;
}
async function findRana(page, email = "  Rana@Example.com ") {
  await page.locator("#adFindEmail").fill(email);
  await page.locator("#adFindGo").click();
}

test("Add an Admin: find by email, every role as a tick box (held ones locked), Give Access adds them without a reload", async ({ page }) => {
  const b = addBackend();
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  // above the role lists
  const head = page.locator("#adAddHead");
  await expect(head).toHaveText("Add an Admin");
  expect(await page.locator("#adAddHead, h2.group").evaluateAll((n) => n.map((x) => x.id || x.textContent))).toEqual(
    ["adAddHead", "Community admins", "Event organizers", "Bookings admins", "Pets admins"]);
  await expect(page.locator("#adFound")).toHaveCount(0);
  await findRana(page);
  const card = page.locator("#adFound");
  await expect(card).toContainText("Rana");                                // drawn from the answer: the call is logged by now
  expect(lastCall(calls, "jc_admin_member_find").args).toEqual({ p_email: "Rana@Example.com" });
  await expect(card.locator(".adEmail")).toHaveText("r•••@example.com");
  await expect(card).toContainText("Villa 21");
  // every role, always — Cats and the Marketplace are off in this community
  expect(await card.locator("[data-adpick]").evaluateAll((n) => n.map((x) => x.dataset.adpick))).toEqual(ROLE_ORDER);
  await expect(card.locator("label.check span")).toHaveText(["Community admins", "Event organizers", "Bookings admins", "Pets admins",
    "Marketplace admins", "Cats coordinators", "Cats volunteers"]);
  const held = card.locator('[data-adpick="events"]');
  await expect(held).toBeChecked();
  await expect(held).toBeDisabled();
  await expect(page.locator("#adGive")).toBeDisabled();                     // nothing new ticked yet
  await card.locator('[data-adpick="pets"]').check();
  await card.locator('[data-adpick="marketplace"]').check();
  await expect(page.locator("#adGive")).toBeEnabled();
  await card.locator('[data-adpick="marketplace"]').uncheck();
  await expect(page.locator("#adGive")).toBeEnabled();
  await page.locator("#adGive").click();
  await expect(page.locator("#msg")).toHaveText("Access given to Rana.");    // the answer is in: the call is logged
  expect(lastCall(calls, "jc_admin_roles_give").args).toEqual({ p_user: "u-21", p_scopes: ["pets"] });
  await expect(page.locator('[data-scope="pets"] [data-admin="u-21"]')).toContainText("Rana");   // no reload
  await expect(page.locator("#adFound")).toHaveCount(0);
  await expect(page.locator("#adFindEmail")).toHaveValue("");
});

test("Add an Admin in Arabic: the panel, the role names and the answer", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
  const b = addBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#adOpen").click();
  await expect(page.locator("#view")).not.toContainText("لحظة");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#adAddHead")).toHaveText("إضافة مشرف");
  await findRana(page);
  await expect(page.locator('#adFound [data-adpick="marketplace"] + span')).toHaveText("مشرفو السوق");
  await expect(page.locator('#adFound [data-adpick="pets"] + span')).toHaveText("مشرفو الحيوانات الأليفة");
  await page.locator('#adFound [data-adpick="pets"]').check();
  await page.locator("#adGive").click();
  await expect(page.locator("#msg")).toHaveText("مُنحت الصلاحية لـ Rana.");
});

for (const [code, opts, email, want] of [
  ["NOT_FOUND", {}, "nobody@example.com", "No member with that email in this community."],
  ["RATE_LIMITED", { findErr: "RATE_LIMITED" }, "rana@example.com", "Too many attempts. Try again later."],
]) {
  test(`Add an Admin: a lookup answered ${code} says so, and nothing else`, async ({ page }) => {
    const b = addBackend(opts);
    await stubBackend(page, { rpc: b.rpc });
    await signIn(page);
    await openAdmins(page);
    await findRana(page, email);
    await expect(page.locator("#msg")).toHaveText(want);
    await expect(page.locator("#adFound")).toHaveCount(0);
    await expect(page.locator("#adFindGo")).toBeEnabled();
  });
}

// FBR (S2-H1): a shared-code admin can't add admins; the server says NAMED_ADMIN_REQUIRED and the screen says why
for (const [code, want] of [["ALREADY_ADMIN", "They already have that role."],
                            ["NAMED_ADMIN_REQUIRED", "Only admins added by name can add admins."]]) {
  test(`Add an Admin: a give answered ${code} says so; the found card stays`, async ({ page }) => {
    const b = addBackend({ giveErr: code });
    await stubBackend(page, { rpc: b.rpc });
    await signIn(page);
    await openAdmins(page);
    await findRana(page);
    await page.locator('#adFound [data-adpick="bookings"]').check();
    await page.locator("#adGive").click();
    await expect(page.locator("#msg")).toHaveText(want);
    await expect(page.locator("#adFound")).toBeVisible();
    await expect(page.locator("#adGive")).toBeEnabled();
  });
}

test("every admin row shows the masked email under the name (two people with one name told apart)", async ({ page }) => {
  const A = Object.assign({}, OMAR, { user_id: "u-31", name: "Ali", email_masked: "a•••@gmail.com" });
  const B = Object.assign({}, OMAR, { user_id: "u-32", name: "Ali", email_masked: "a•••@outlook.com" });
  const b = backend({ lists: { events: [A, B], community: [Object.assign({}, ME, { email_masked: "a***@example.com" })] } });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await expect(page.locator('[data-admin="u-31"] .adEmail')).toHaveText("a•••@gmail.com");
  await expect(page.locator('[data-admin="u-32"] .adEmail')).toHaveText("a•••@outlook.com");
  await expect(page.locator('[data-admin="u-me"] .adEmail')).toHaveCount(0);   // an unnamed admin's name already is the masked email
  if (process.env.SHOT_DIR) await page.locator('[data-admin="u-31"]').locator("xpath=ancestor::div[contains(@class,'adminsbox')]").screenshot({ path: process.env.SHOT_DIR + "/me-ref-admins-en.png" });   // ME row 5 reference
});

test("Marketplace admins: while Marketplace and Borrow are off, listed (Remove, Make Invite Link) only once someone holds it or a link is open", async ({ page }) => {
  const b = backend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await expect(page.locator('[data-scope="marketplace"]')).toHaveCount(0);
  b.st.lists.marketplace = [Object.assign({}, OMAR, { user_id: "u-41", name: "Mona" })];
  await page.locator("#jcBackBtn").click();
  await page.locator("#adOpen").click();
  const box = page.locator('[data-scope="marketplace"]');
  await expect(box).toBeVisible();
  await expect(page.locator("h2.group").last()).toHaveText("Marketplace admins");
  await expect(box.locator('[data-adrm="marketplace"][data-user="u-41"]')).toBeVisible();
  await expect(box.locator('[data-admake="marketplace"]')).toBeVisible();
});

test("Marketplace admins: with Marketplace and Borrow off and nobody holding the role, an open invite link alone keeps the box listed", async ({ page }) => {
  const b = backend();
  b.st.mlinks.marketplace = [{ id: "l-41", expires_at: "2099-01-01T00:00:00Z" }];
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  const box = page.locator('[data-scope="marketplace"]');
  await expect(box).toBeVisible();
  await expect(box.locator("[data-adrm]")).toHaveCount(0);
  await expect(box.locator("p.help").first()).toHaveText("Marketplace and Borrow: hide, show again or remove reported listings, on the Marketplace page. No Organizer Tools.");
});

test("a member whose only role is Marketplace admin gets no Organizer Tools", async ({ page }) => {
  const b = backend({ scopes: ["marketplace"] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await expect(page.locator("#hub")).toBeVisible();
  await expect(page.locator('#tabbar [data-tab="admin"]')).toHaveCount(0);
  await page.goto("admin/");
  await expect(page.locator("#adOpen")).toHaveCount(0);
  await expect(page.locator("#view")).not.toContainText("Admins");
});

test("Add an Admin: leaving Admins and coming back starts a fresh lookup", async ({ page }) => {
  const b = addBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await openAdmins(page);
  await findRana(page);
  await expect(page.locator("#adFound")).toBeVisible();
  await page.locator("#jcBackBtn").click();
  await page.locator("#adOpen").click();
  await expect(page.locator("#view")).not.toContainText("One moment");
  await expect(page.locator("#adFound")).toHaveCount(0);
  await expect(page.locator("#adFindEmail")).toHaveValue("");
});

// MK-c (shared changes A4, A5): Marketplace admins are listed while Marketplace or Borrow is on, with what the role does
for (const [label, mods] of [["Marketplace", { marketplace: { enabled: true } }], ["Borrow only", { borrow: { enabled: true } }]]) {
  test(`Marketplace admins listed while ${label} is on, nobody holding it; the can line says what the role does`, async ({ page }) => {
    const b = backend();
    const { CONFIG } = require("./stub");
    const base = b.rpc.jc_config_get || (() => ok(CONFIG));
    b.rpc.jc_config_get = (a, c) => { const r = base(a, c); return ok(Object.assign({}, r.body, { modules: Object.assign({}, r.body.modules, mods) })); };
    await stubBackend(page, { rpc: b.rpc });
    await signIn(page);
    await openAdmins(page);
    const box = page.locator('[data-scope="marketplace"]');
    await expect(box).toBeVisible();
    await expect(box.locator("p.help").first()).toHaveText("Marketplace and Borrow: hide, show again or remove reported listings, on the Marketplace page. No Organizer Tools.");
    await expect(box.locator('[data-admake="marketplace"]')).toBeVisible();
  });
}
